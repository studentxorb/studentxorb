import type { NextApiResponse } from 'next';
import type { Article } from '../../../../types';
import { ARTICLE_AUTHORING_ROLES, ARTICLE_EDITOR_ROLES, ARTICLE_VIEW_ROLES } from '../../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../../utils/authMiddleware';
import { ArticleStoreError, assertLocalArticleStorage, createRevision, readArticles, readWorkflow, withArticleMutation } from '../../../../utils/articleStore';
import { canViewArticle, sanitizeArticleHtml } from '../../../../utils/articleWorkflow';

const editableFields = ['title', 'category', 'author', 'readTime', 'imageUrl', 'excerpt', 'content', 'seoTitle', 'seoDescription', 'ogImage'] as const;
type EditableField = (typeof editableFields)[number];

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!id) return res.status(400).json({ error: 'Article id is required.' });

  if (req.method === 'GET') {
    try {
      assertLocalArticleStorage();
      const [articles, workflow] = await Promise.all([readArticles(), readWorkflow()]);
      const article = articles.find((item) => item.id === id);
      if (!article) return res.status(404).json({ error: 'Article not found.' });
      if (!canViewArticle(req.adminRoles || [], req.adminUser?.id || '', id, article.status, workflow[id]?.ownerId)) return res.status(404).json({ error: 'Article not found.' });
      return res.status(200).json({
        article: { ...article, content: article.content ? sanitizeArticleHtml(article.content) : article.content },
        updatedAt: workflow[id]?.updatedAt || null,
        canEdit: canEdit(req.adminRoles || [], req.adminUser?.id || '', article, workflow[id]?.ownerId),
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  if (req.method === 'PATCH') {
    const body = isRecord(req.body) ? req.body : {};
    if ('status' in body || Object.keys(body).some((key) => !editableFields.includes(key as EditableField))) {
      return res.status(400).json({ error: 'Only article content and SEO fields can be edited here. Use the workflow action for status changes.' });
    }
    if (Object.keys(body).length === 0) return res.status(400).json({ error: 'Provide at least one article field to update.' });
    const validationError = validateEditableFields(body);
    if (validationError) return res.status(400).json({ error: validationError });

    try {
      const updated = await withArticleMutation((articles, workflow) => {
        const index = articles.findIndex((item) => item.id === id);
        if (index < 0) throw new ArticleStoreError('Article not found.', 404);
        const article = articles[index];
        const metadata = workflow[id] || { revisions: [], reviews: [], events: [] };
        const userId = req.adminUser?.id || '';
        const roles = req.adminRoles || [];
        if (!canEdit(roles, userId, article, metadata.ownerId)) throw new ArticleStoreError('You cannot edit this article.', 403);
        if (article.status !== 'draft' && !(ARTICLE_EDITOR_ROLES.some((role) => roles.includes(role)) && article.status === 'in_review')) {
          throw new ArticleStoreError('Only drafts can be edited by their author. Editors may also edit articles in review; return other statuses to Draft before editing.', 409);
        }
        const next = { ...article } as Article;
        for (const field of editableFields) {
          if (typeof body[field] !== 'string') continue;
          const value = body[field] as string;
          (next as unknown as Record<string, unknown>)[field] = field === 'content' ? sanitizeArticleHtml(value) : value.trim();
        }
        if (next.title && next.title.length > 180) throw new ArticleStoreError('Title must be 180 characters or fewer.', 400);
        if (next.imageUrl && !isSafeImageUrl(next.imageUrl)) throw new ArticleStoreError('Image URL must use HTTPS or a site-relative path.', 400);
        const changed = editableFields.some((field) => next[field] !== article[field]);
        if (!changed) return { result: article, changed: false };
        metadata.revisions = metadata.revisions || [];
        metadata.events = metadata.events || [];
        metadata.reviews = metadata.reviews || [];
        metadata.revisions.push(createRevision(userId, article));
        metadata.updatedAt = new Date().toISOString();
        metadata.events.push({ id: cryptoRandomId(), actorId: userId, action: 'edited', createdAt: metadata.updatedAt });
        workflow[id] = metadata;
        articles[index] = next;
        return { result: next };
      });
      return res.status(200).json(updated);
    } catch (error) {
      return handleError(res, error);
    }
  }

  res.setHeader('Allow', ['GET', 'PATCH']);
  return res.status(405).end(`Method ${req.method} Not Allowed`);
}

function canEdit(roles: string[], userId: string, article: Article, ownerId?: string) {
  if (ARTICLE_EDITOR_ROLES.some((role) => roles.includes(role)) && (article.status === 'draft' || article.status === 'in_review')) return true;
  return roles.includes('AUTHOR') && ownerId === userId && article.status === 'draft';
}

function validateEditableFields(body: Record<string, unknown>) {
  const limits: Partial<Record<EditableField, number>> = { title: 180, category: 100, author: 120, readTime: 80, imageUrl: 2000, excerpt: 1000, content: 200000, seoTitle: 180, seoDescription: 320, ogImage: 2000 };
  for (const field of editableFields) {
    if (field in body && typeof body[field] !== 'string') return `${field} must be text.`;
    if (typeof body[field] === 'string' && (body[field] as string).length > (limits[field] || 200000)) return `${field} exceeds its maximum length.`;
  }
  if (typeof body.title === 'string' && !body.title.trim()) return 'Title cannot be empty.';
  if (typeof body.imageUrl === 'string' && body.imageUrl && !isSafeImageUrl(body.imageUrl)) return 'Image URL must use HTTPS or a site-relative path.';
  if (typeof body.ogImage === 'string' && body.ogImage && !isSafeImageUrl(body.ogImage)) return 'Social image URL must use HTTPS or a site-relative path.';
  return '';
}

function isSafeImageUrl(value: string) {
  return (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function cryptoRandomId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function handleError(res: NextApiResponse, error: unknown) {
  const status = error instanceof ArticleStoreError ? error.statusCode : 500;
  return res.status(status).json({ error: error instanceof Error ? error.message : 'Article operation failed.' });
}

export default withAdminAuth(handler, { GET: ARTICLE_VIEW_ROLES, PATCH: ARTICLE_AUTHORING_ROLES });
