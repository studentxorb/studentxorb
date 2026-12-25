import type { NextApiResponse } from 'next';
import { randomUUID } from 'crypto';
import { ARTICLE_VIEW_ROLES } from '../../../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../../../utils/authMiddleware';
import { ArticleStoreError, assertLocalArticleStorage, createRevision, withArticleMutation } from '../../../../../utils/articleStore';
import { validateWorkflowAction, type WorkflowAction } from '../../../../../utils/articleWorkflow';

const actions: WorkflowAction[] = ['submit_review', 'approve', 'reject', 'publish', 'schedule', 'unschedule', 'archive', 'restore'];

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body as { action?: unknown; comment?: unknown; scheduledAt?: unknown } : {};
  const { action, comment, scheduledAt } = body;
  if (!id || typeof action !== 'string' || !actions.includes(action as WorkflowAction)) return res.status(400).json({ error: 'A valid article id and workflow action are required.' });
  if (comment !== undefined && (typeof comment !== 'string' || comment.length > 5000)) return res.status(400).json({ error: 'Review comments must be text and no longer than 5,000 characters.' });
  if (scheduledAt !== undefined && typeof scheduledAt !== 'string') return res.status(400).json({ error: 'Scheduled time must be a date string.' });

  try {
    assertLocalArticleStorage();
    const result = await withArticleMutation((articles, workflow) => {
      const article = articles.find((item) => item.id === id);
      if (!article) throw new ArticleStoreError('Article not found.', 404);
      if (action === 'submit_review' && (!article.title.trim() || !article.author.trim() || !article.category.trim() || !article.content?.trim())) {
        throw new ArticleStoreError('Add a title, author byline, category, and article body before submitting for review.', 422);
      }
      if (action === 'approve' && (!article.title.trim() || !article.author.trim() || !article.category.trim() || !article.content?.trim())) {
        throw new ArticleStoreError('This article is missing required editorial content and cannot be approved.', 422);
      }
      const metadata = workflow[id] || { revisions: [], reviews: [], events: [] };
      const userId = req.adminUser?.id || '';
      const roles = req.adminRoles || [];
      const isOwner = metadata.ownerId === userId;
      if (!isOwner && !roles.some((role) => ARTICLE_VIEW_ROLES.includes(role as (typeof ARTICLE_VIEW_ROLES)[number]))) throw new ArticleStoreError('You cannot access this article.', 404);
      const decision = validateWorkflowAction({
        action: action as WorkflowAction,
        currentStatus: String(article.status ?? ''),
        roles,
        isOwner,
        comment: typeof comment === 'string' ? comment : '',
        scheduledAt: typeof scheduledAt === 'string' ? scheduledAt : undefined,
      });
      if (!decision.nextStatus) {
        const reason = decision.error || 'The workflow action is invalid.';
        const statusCode = /permission|cannot submit|cannot access|cannot review/i.test(reason) ? 403 : /comment is required/i.test(reason) ? 400 : 409;
        throw new ArticleStoreError(reason, statusCode);
      }

      const now = new Date().toISOString();
      const previous = { ...article };
      article.status = decision.nextStatus;
      if (action === 'schedule') article.scheduledAt = scheduledAt as string;
      else if (action === 'publish') {
        article.publicationDate = now;
        article.scheduledAt = undefined;
      } else if (action === 'unschedule' || action === 'archive' || action === 'restore' || action === 'reject') {
        article.scheduledAt = undefined;
      }
      metadata.revisions = metadata.revisions || [];
      metadata.reviews = metadata.reviews || [];
      metadata.events = metadata.events || [];
      metadata.revisions.push(createRevision(userId, previous));
      metadata.updatedAt = now;
      metadata.events.push({ id: randomUUID(), actorId: userId, action: action as WorkflowAction, comment: typeof comment === 'string' ? comment.trim() : undefined, createdAt: now });
      if (action === 'approve' || action === 'reject') {
        metadata.reviews.push({ id: randomUUID(), actorId: userId, action: action === 'approve' ? 'approved' : 'rejected', comment: typeof comment === 'string' ? comment.trim() : '', createdAt: now });
      }
      workflow[id] = metadata;
      return { result: { article, updatedAt: now } };
    });
    return res.status(200).json(result);
  } catch (error) {
    const status = error instanceof ArticleStoreError ? error.statusCode : 500;
    return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to apply the workflow action.' });
  }
}

export default withAdminAuth(handler, { POST: ARTICLE_VIEW_ROLES });
