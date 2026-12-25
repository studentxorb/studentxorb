import type { NextApiResponse } from 'next';
import { ARTICLE_EDITOR_ROLES } from '../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../utils/authMiddleware';
import { ArticleStoreError, createRevision, withArticleMutation } from '../../../utils/articleStore';
import { sanitizeArticleHtml } from '../../../utils/articleWorkflow';
import type { Article } from '../../../types';

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body as Record<string, unknown> : {};
  if (typeof body.id !== 'string' || !body.id) return res.status(400).json({ error: 'Missing article id' });
  try {
    const updated = await withArticleMutation((articles, workflow) => {
      const index = articles.findIndex((article) => article.id === body.id);
      if (index < 0) throw new ArticleStoreError('Article not found', 404);
      const article = articles[index];
      if (body.status !== undefined && body.status !== article.status) throw new ArticleStoreError('Status changes must use a validated workflow action.', 400);
      if (article.status !== 'draft' && article.status !== 'in_review') throw new ArticleStoreError('Only drafts and articles in review may be edited.', 409);
      const next = { ...article };
      const fields = ['title', 'category', 'author', 'readTime', 'imageUrl'] as const;
      for (const field of fields) {
        if (body[field] !== undefined) {
          if (typeof body[field] !== 'string') throw new ArticleStoreError(`${field} must be text.`, 400);
          (next as unknown as Record<string, unknown>)[field] = (body[field] as string).trim();
        }
      }
      if (body.title !== undefined && !next.title) throw new ArticleStoreError('Title cannot be empty.', 400);
      if (body.content !== undefined) {
        if (typeof body.content !== 'string' || body.content.length > 200000) throw new ArticleStoreError('Article content must be text up to 200,000 characters.', 400);
        next.content = sanitizeArticleHtml(body.content);
      }
      const changed = fields.some((field) => next[field] !== article[field]) || next.content !== article.content;
      if (!changed) return { result: article, changed: false };
      const meta = workflow[article.id] || { revisions: [], reviews: [], events: [] };
      meta.revisions = meta.revisions || [];
      meta.reviews = meta.reviews || [];
      meta.events = meta.events || [];
      const now = new Date().toISOString();
      meta.revisions.push(createRevision(req.adminUser?.id || '', article));
      meta.updatedAt = now;
      meta.events.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, actorId: req.adminUser?.id || '', action: 'edited', createdAt: now });
      workflow[article.id] = meta;
      articles[index] = next as Article;
      return { result: next };
    });
    return res.status(200).json(updated);
  } catch (error) {
    const status = error instanceof ArticleStoreError ? error.statusCode : 500;
    return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to edit article.' });
  }
}

export default withAdminAuth(handler, { PUT: ARTICLE_EDITOR_ROLES });
