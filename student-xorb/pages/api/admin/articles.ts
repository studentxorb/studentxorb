import type { NextApiResponse } from 'next';
import { ARTICLE_AUTHORING_ROLES, ARTICLE_VIEW_ROLES } from '../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../utils/authMiddleware';
import { ArticleStoreError, assertLocalArticleStorage, createArticleDraft, readArticles, readWorkflow, withArticleMutation } from '../../../utils/articleStore';
import { canViewArticle, sanitizeArticleHtml } from '../../../utils/articleWorkflow';

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      assertLocalArticleStorage();
      const [articles, workflow] = await Promise.all([readArticles(), readWorkflow()]);
      const visible = articles.filter((article) => canViewArticle(req.adminRoles || [], req.adminUser?.id || '', article.id, article.status, workflow[article.id]?.ownerId));
      return res.status(200).json(visible.map((article) => ({
        ...article,
        content: article.content ? sanitizeArticleHtml(article.content) : article.content,
      })));
    } catch (error) {
      const status = error instanceof ArticleStoreError ? error.statusCode : 500;
      return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to read article records.' });
    }
  }

  if (req.method === 'POST') {
    const body = isRecord(req.body) ? req.body : {};
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 180) {
      return res.status(400).json({ error: 'A title between 1 and 180 characters is required.' });
    }
    const fieldLimits: Record<string, number> = { title: 180, category: 100, author: 120, readTime: 80, imageUrl: 2000, excerpt: 1000, content: 200000, seoTitle: 180, seoDescription: 320, ogImage: 2000 };
    for (const [field, limit] of Object.entries(fieldLimits)) {
      if (field in body && (typeof body[field] !== 'string' || (body[field] as string).length > limit)) {
        return res.status(400).json({ error: `${field} must be text no longer than ${limit} characters.` });
      }
    }
    if (typeof body.imageUrl === 'string' && body.imageUrl && !isSafeImageUrl(body.imageUrl)) return res.status(400).json({ error: 'Image URL must use HTTPS or a site-relative path.' });
    if (typeof body.ogImage === 'string' && body.ogImage && !isSafeImageUrl(body.ogImage)) return res.status(400).json({ error: 'Social image URL must use HTTPS or a site-relative path.' });
    try {
      const article = await withArticleMutation((articles, workflow) => {
        if (typeof body.imageUrl === 'string' && body.imageUrl && !isSafeImageUrl(body.imageUrl)) {
          throw new ArticleStoreError('Image URL must use HTTPS or a site-relative path.', 400);
        }
        return { result: createArticleDraft(body, req.adminUser?.id || '', articles, workflow) };
      });
      return res.status(201).json(article);
    } catch (error) {
      const status = error instanceof ArticleStoreError ? error.statusCode : 500;
      return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to create the article.' });
    }
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).end(`Method ${req.method} Not Allowed`);
}

function isSafeImageUrl(value: string) {
  return value.startsWith('/') && !value.startsWith('//') || /^https:\/\//i.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export default withAdminAuth(handler, { GET: ARTICLE_VIEW_ROLES, POST: ARTICLE_AUTHORING_ROLES });
