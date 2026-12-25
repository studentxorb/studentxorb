import type { Article } from '../types';
import { isScheduledAndDue } from './articleWorkflow';

/** Public visibility is opt-in: explicit published records and due scheduled stories only. */
export function isPublicArticle(article: Pick<Article, 'status'> & Partial<Pick<Article, 'scheduledAt'>>): boolean {
  return article.status === 'published' || isScheduledAndDue(article);
}
