import type { NextApiResponse } from 'next';
import { isArticleStatus, sanitizeArticleHtml, canViewArticle } from '../../../../utils/articleWorkflow';
import { ARTICLE_EDITOR_ROLES, ARTICLE_PUBLISH_ROLES, ARTICLE_REVIEW_ROLES, ARTICLE_VIEW_ROLES } from '../../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../../utils/authMiddleware';
import { ArticleStoreError, assertLocalArticleStorage, readArticles, readWorkflow } from '../../../../utils/articleStore';

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  try {
    assertLocalArticleStorage();
    const [articles, workflow] = await Promise.all([readArticles(), readWorkflow()]);
    const roles = req.adminRoles || [];
    const userId = req.adminUser?.id || '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const category = typeof req.query.category === 'string' ? req.query.category : 'all';
    const page = parsePositiveInteger(req.query.page, 1);
    const pageSize = Math.min(parsePositiveInteger(req.query.pageSize, 10), 50);
    if (status !== 'all' && status !== 'invalid' && !isArticleStatus(status)) {
      return res.status(400).json({ error: 'Unsupported article status filter.' });
    }
    const accessible = articles.filter((article) => canViewArticle(roles, userId, article.id, article.status, workflow[article.id]?.ownerId));
    const categories = Array.from(new Set(accessible.map((article) => article.category).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    const filtered = accessible.filter((article) => {
      const articleStatus = article.status;
      if (status === 'invalid' ? isArticleStatus(articleStatus) : status !== 'all' && articleStatus !== status) return false;
      if (category !== 'all' && article.category !== category) return false;
      return !q || [article.title, article.author, article.category, article.excerpt].some((value) => value?.toLowerCase().includes(q));
    }).sort((a, b) => {
      const aDate = workflow[a.id]?.updatedAt || '';
      const bDate = workflow[b.id]?.updatedAt || '';
      return bDate.localeCompare(aDate) || a.title.localeCompare(b.title);
    });
    const total = filtered.length;
    const items = filtered.slice((page - 1) * pageSize, page * pageSize).map((article) => ({
      ...article,
      content: article.content ? sanitizeArticleHtml(article.content) : article.content,
      updatedAt: workflow[article.id]?.updatedAt || null,
      canEdit: (ARTICLE_EDITOR_ROLES.some((role) => roles.includes(role)) && (article.status === 'draft' || article.status === 'in_review')) || (roles.includes('AUTHOR') && workflow[article.id]?.ownerId === userId && article.status === 'draft'),
      canManageWorkflow: (ARTICLE_REVIEW_ROLES.some((role) => roles.includes(role)) && article.status === 'in_review') || (ARTICLE_PUBLISH_ROLES.some((role) => roles.includes(role)) && ['approved', 'scheduled', 'published', 'archived'].includes(article.status || '')),
    }));
    return res.status(200).json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize), categories });
  } catch (error) {
    const status = error instanceof ArticleStoreError ? error.statusCode : 500;
    return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to load articles.' });
  }
}

function parsePositiveInteger(value: string | string[] | undefined, fallback: number) {
  const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : NaN;
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export default withAdminAuth(handler, { GET: ARTICLE_VIEW_ROLES });
