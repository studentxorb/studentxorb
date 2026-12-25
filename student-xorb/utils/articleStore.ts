import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import bundledArticles from '../data/articles.json';
import bundledWorkflow from '../data/article-workflow.json';
import type { Article } from '../types';
import { sanitizeArticleHtml, type ArticleRevision, type ArticleWorkflowMetadata, type WorkflowEvent } from './articleWorkflow';

const articlesPath = path.join(process.cwd(), 'data', 'articles.json');
const workflowPath = path.join(process.cwd(), 'data', 'article-workflow.json');

let pendingMutation: Promise<void> = Promise.resolve();

export class ArticleStoreError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'ArticleStoreError';
    this.statusCode = statusCode;
  }
}

export function assertLocalArticleStorage(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new ArticleStoreError('Article workflow storage is not configured. Connect a verified Supabase schema before enabling production mutations.', 503);
  }
}

export async function readArticles(): Promise<Article[]> {
  if (process.env.NODE_ENV === 'production') return bundledArticles as Article[];
  return readJson<Article[]>(articlesPath, []);
}

export async function readWorkflow(): Promise<Record<string, ArticleWorkflowMetadata>> {
  if (process.env.NODE_ENV === 'production') return bundledWorkflow as Record<string, ArticleWorkflowMetadata>;
  return readJson<Record<string, ArticleWorkflowMetadata>>(workflowPath, {});
}

export async function withArticleMutation<T>(operation: (articles: Article[], workflow: Record<string, ArticleWorkflowMetadata>) => Promise<{ result: T; changed?: boolean }> | { result: T; changed?: boolean }): Promise<T> {
  assertLocalArticleStorage();
  const previous = pendingMutation;
  let release!: () => void;
  pendingMutation = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  try {
    const articles = await readArticles();
    const workflow = await readWorkflow();
    const { result, changed = true } = await operation(articles, workflow);
    if (changed) {
      await writeJsonAtomic(articlesPath, articles);
      await writeJsonAtomic(workflowPath, workflow);
    }
    return result;
  } finally {
    release();
  }
}

export function newMetadata(ownerId: string, actorId: string, article: Article, now = new Date().toISOString()): ArticleWorkflowMetadata {
  return {
    ownerId,
    updatedAt: now,
    revisions: [createRevision(actorId, article, now)],
    reviews: [],
    events: [{ id: randomUUID(), actorId, action: 'created', createdAt: now } satisfies WorkflowEvent],
  };
}

export function createArticleDraft(input: Partial<Article>, ownerId: string, articles: Article[], workflow: Record<string, ArticleWorkflowMetadata>): Article {
  const numericIds = articles.map((item) => Number(item.id)).filter(Number.isSafeInteger);
  const id = String(Math.max(0, ...numericIds) + 1);
  const now = new Date().toISOString();
  const article: Article = {
    id,
    slug: input.title ? createSlug(input.title, articles) : undefined,
    title: input.title?.trim() || '',
    category: input.category?.trim() || '',
    author: input.author?.trim() || '',
    readTime: input.readTime?.trim() || '',
    imageUrl: input.imageUrl?.trim() || '',
    excerpt: input.excerpt?.trim() || '',
    content: input.content ? sanitizeArticleHtml(input.content) : '',
    status: 'draft',
    seoTitle: input.seoTitle?.trim(),
    seoDescription: input.seoDescription?.trim(),
    ogImage: input.ogImage?.trim(),
  };
  articles.push(article);
  workflow[id] = newMetadata(ownerId, ownerId, article, now);
  return article;
}

export function createRevision(actorId: string, article: Article, createdAt = new Date().toISOString()): ArticleRevision {
  const { title, category, author, readTime, imageUrl, excerpt, content, slug, seoTitle, seoDescription, ogImage } = article;
  return {
    id: randomUUID(),
    actorId,
    createdAt,
    snapshot: { title, category, author, readTime, imageUrl, excerpt, content, slug, seoTitle, seoDescription, ogImage },
  };
}

export function toPublicArticle(article: Article): Article {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    category: article.category,
    author: article.author,
    authorBio: article.authorBio,
    readTime: article.readTime,
    imageUrl: article.imageUrl,
    excerpt: article.excerpt,
    content: article.content,
    status: article.status,
    scheduledAt: article.scheduledAt,
    seoTitle: article.seoTitle,
    seoDescription: article.seoDescription,
    ogImage: article.ogImage,
  };
}

export function createSlug(title: string, articles: Article[], currentId?: string): string {
  const base = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'untitled';
  let slug = base;
  let suffix = 2;
  while (articles.some((article) => article.id !== currentId && (article.id === slug || article.slug === slug))) slug = `${base}-${suffix++}`;
  return slug;
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw new ArticleStoreError(`Unable to read article storage: ${(error as Error).message}`);
  }
}

async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
    await fs.rename(temporaryPath, filePath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => undefined);
    throw new ArticleStoreError(`Unable to save article storage: ${(error as Error).message}`);
  }
}
