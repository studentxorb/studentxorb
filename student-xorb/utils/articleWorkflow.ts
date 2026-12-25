import type { Article } from '../types';
import {
  ARTICLE_AUTHORING_ROLES,
  ARTICLE_PUBLISH_ROLES,
  ARTICLE_REVIEW_ROLES,
} from './articlePermissions';

export const ARTICLE_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'scheduled',
  'published',
  'archived',
] as const;

export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];
export type WorkflowAction = 'submit_review' | 'approve' | 'reject' | 'publish' | 'schedule' | 'unschedule' | 'archive' | 'restore';

export type ReviewEntry = {
  id: string;
  actorId: string;
  action: 'approved' | 'rejected';
  comment: string;
  createdAt: string;
};

export type WorkflowEvent = {
  id: string;
  actorId: string;
  action: WorkflowAction | 'created' | 'edited';
  comment?: string;
  createdAt: string;
};

export type ArticleRevision = {
  id: string;
  actorId: string;
  createdAt: string;
  snapshot: Pick<Article, 'title' | 'category' | 'author' | 'readTime' | 'imageUrl' | 'excerpt' | 'content' | 'slug' | 'seoTitle' | 'seoDescription' | 'ogImage'>;
};

export type ArticleWorkflowMetadata = {
  ownerId?: string;
  updatedAt?: string;
  revisions: ArticleRevision[];
  reviews: ReviewEntry[];
  events: WorkflowEvent[];
};

export function isArticleStatus(value: unknown): value is ArticleStatus {
  return typeof value === 'string' && (ARTICLE_STATUSES as readonly string[]).includes(value);
}

export function isScheduledAndDue(article: Pick<Article, 'status'> & Partial<Pick<Article, 'scheduledAt'>>, now = Date.now()): boolean {
  if (article.status !== 'scheduled' || !article.scheduledAt) return false;
  const scheduledTime = Date.parse(article.scheduledAt);
  return Number.isFinite(scheduledTime) && scheduledTime <= now;
}

export function canViewArticle(roles: string[], userId: string, articleId: string, status?: string, ownerId?: string): boolean {
  if (ARTICLE_AUTHORING_ROLES.some((role) => role !== 'AUTHOR' && roles.includes(role))) return true;
  if (roles.includes('REVIEWER')) return status === 'in_review';
  if (roles.includes('AUTHOR')) return ownerId === userId && status !== 'archived';
  return false;
}

export function validateWorkflowAction(input: {
  action: WorkflowAction;
  currentStatus: string;
  roles: string[];
  isOwner: boolean;
  comment?: string;
  scheduledAt?: string;
  now?: number;
}): { nextStatus: ArticleStatus; error?: never } | { nextStatus?: never; error: string } {
  const { action, currentStatus, roles, isOwner, comment = '', scheduledAt, now = Date.now() } = input;
  if (!isArticleStatus(currentStatus)) return { error: 'This article has an invalid status and cannot be changed through the workflow.' };

  if (action === 'submit_review') {
    const canSubmit = ARTICLE_AUTHORING_ROLES.some((role) => role !== 'AUTHOR' && roles.includes(role)) || (roles.includes('AUTHOR') && isOwner);
    if (!canSubmit) return { error: 'You cannot submit this article for review.' };
    if (currentStatus !== 'draft') return { error: 'Only a draft can be submitted for review.' };
    return { nextStatus: 'in_review' };
  }
  if (action === 'approve' || action === 'reject') {
    if (!ARTICLE_REVIEW_ROLES.some((role) => roles.includes(role))) return { error: 'You do not have permission to review articles.' };
    if (currentStatus !== 'in_review') return { error: 'Only articles in review can be approved or rejected.' };
    if (action === 'reject' && !comment.trim()) return { error: 'A comment is required when rejecting an article.' };
    return { nextStatus: action === 'approve' ? 'approved' : 'draft' };
  }
  if (action === 'publish' || action === 'schedule' || action === 'unschedule') {
    if (!ARTICLE_PUBLISH_ROLES.some((role) => roles.includes(role))) return { error: 'You do not have permission to publish or schedule articles.' };
    if (action === 'publish') {
      if (currentStatus !== 'approved' && currentStatus !== 'scheduled') return { error: 'Only an approved or scheduled article can be published.' };
      return { nextStatus: 'published' };
    }
    if (action === 'schedule') {
      if (currentStatus !== 'approved') return { error: 'Only an approved article can be scheduled.' };
      if (!scheduledAt || !Number.isFinite(Date.parse(scheduledAt)) || Date.parse(scheduledAt) <= now) return { error: 'Choose a valid future publication date and time.' };
      return { nextStatus: 'scheduled' };
    }
    if (currentStatus !== 'scheduled') return { error: 'Only a scheduled article can be returned to approval.' };
    return { nextStatus: 'approved' };
  }
  if (action === 'archive') {
    if (!ARTICLE_PUBLISH_ROLES.some((role) => roles.includes(role))) return { error: 'You do not have permission to archive articles.' };
    if (currentStatus !== 'published' && currentStatus !== 'approved' && currentStatus !== 'scheduled') return { error: 'Only published, approved, or scheduled articles can be archived.' };
    return { nextStatus: 'archived' };
  }
  if (action === 'restore') {
    if (!ARTICLE_PUBLISH_ROLES.some((role) => roles.includes(role))) return { error: 'You do not have permission to restore articles.' };
    if (currentStatus !== 'archived') return { error: 'Only archived articles can be restored.' };
    return { nextStatus: 'draft' };
  }
  return { error: 'Unsupported workflow action.' };
}

export function sanitizeArticleHtml(value: string): string {
  const allowedTags = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'h4', 'a']);
  const voidTags = new Set(['br']);
  const ignoredTags = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript']);
  const tokenPattern = /<!--[\s\S]*?-->|<[^>]*>/g;
  let output = '';
  let cursor = 0;
  let ignoredDepth = 0;
  for (const match of Array.from(value.matchAll(tokenPattern))) {
    const token = match[0];
    const offset = match.index ?? cursor;
    if (ignoredDepth === 0) output += value.slice(cursor, offset);
    cursor = offset + token.length;
    if (token.startsWith('<!--')) continue;
    const parsed = token.match(/^<\s*(\/?)\s*([a-z0-9-]+)([\s\S]*?)\s*\/?>$/i);
    if (!parsed) {
      if (ignoredDepth === 0) output += token.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      continue;
    }
    const closing = parsed[1] === '/';
    const tag = parsed[2].toLowerCase();
    if (ignoredTags.has(tag)) {
      if (closing) ignoredDepth = Math.max(0, ignoredDepth - 1);
      else ignoredDepth += 1;
      continue;
    }
    if (ignoredDepth > 0 || !allowedTags.has(tag)) continue;
    if (closing) {
      if (!voidTags.has(tag)) output += `</${tag}>`;
      continue;
    }
    if (tag === 'a') {
      const hrefMatch = parsed[3].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = (hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3] || '').trim();
      const safeHref = /^(https?:\/\/|mailto:|\/|#)/i.test(href) && !/^\/\//.test(href) ? href : '';
      output += safeHref ? `<a href="${safeHref.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">` : '<a>';
    } else {
      output += `<${tag}>`;
    }
  }
  if (ignoredDepth === 0) output += value.slice(cursor);
  return output;
}
