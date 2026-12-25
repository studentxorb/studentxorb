import type { NextApiResponse } from 'next';
import { ARTICLE_VIEW_ROLES } from '../../../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../../../utils/authMiddleware';
import { ArticleStoreError, assertLocalArticleStorage, readArticles, readWorkflow } from '../../../../../utils/articleStore';
import { canViewArticle } from '../../../../../utils/articleWorkflow';

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  try {
    assertLocalArticleStorage();
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    const [articles, workflow] = await Promise.all([readArticles(), readWorkflow()]);
    const article = articles.find((item) => item.id === id);
    if (!article || !canViewArticle(req.adminRoles || [], req.adminUser?.id || '', id, article.status, workflow[id]?.ownerId)) return res.status(404).json({ error: 'Article not found.' });
    const meta = workflow[id];
    return res.status(200).json({ revisions: meta?.revisions || [], reviews: meta?.reviews || [], events: meta?.events || [] });
  } catch (error) {
    const status = error instanceof ArticleStoreError ? error.statusCode : 500;
    return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to load article history.' });
  }
}

export default withAdminAuth(handler, { GET: ARTICLE_VIEW_ROLES });
