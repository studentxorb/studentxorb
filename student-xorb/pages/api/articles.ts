import type { NextApiResponse } from 'next';
import path from 'path';
import fs from 'fs';
import { AdminApiRequest, withAdminAuth } from '../../utils/authMiddleware';
import { ARTICLE_AUTHORING_ROLES, ARTICLE_DELETE_ROLES } from '../../utils/articlePermissions';
import { isPublicArticle } from '../../utils/articleVisibility';
import { ArticleStoreError, createArticleDraft, toPublicArticle, withArticleMutation } from '../../utils/articleStore';
import { sanitizeArticleHtml } from '../../utils/articleWorkflow';
import type { Article } from '../../types';

const dataFilePath = path.join(process.cwd(), 'data', 'articles.json');

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const json = fs.readFileSync(dataFilePath, 'utf8');
    const articles: Article[] = JSON.parse(json);
    res.status(200).json(articles.filter(isPublicArticle).map((article) => ({
      ...toPublicArticle(article),
      content: article.content ? sanitizeArticleHtml(article.content) : article.content,
    })));
    return;
  }

  if (req.method === 'POST') {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body as Partial<Article> : {};
    const { title, category, author, readTime, imageUrl } = body;
    if ([title, category, author, readTime, imageUrl].some((value) => typeof value !== 'string' || !value.trim())) {
      res.status(400).json({ error: 'Missing fields' });
      return;
    }
    if ((title as string).length > 180 || (category as string).length > 100 || (author as string).length > 120 || (readTime as string).length > 80 || (imageUrl as string).length > 2000) {
      res.status(400).json({ error: 'One or more fields exceed the allowed length.' });
      return;
    }
    if (!isSafeImageUrl(imageUrl as string)) {
      res.status(400).json({ error: 'Image URL must use HTTPS or a site-relative path.' });
      return;
    }
    try {
      const created = await withArticleMutation((articles, workflow) => ({
        result: createArticleDraft({ title, category, author, readTime, imageUrl }, req.adminUser?.id || '', articles, workflow),
      }));
      return res.status(201).json(created);
    } catch (error) {
      const status = error instanceof ArticleStoreError ? error.statusCode : 500;
      return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to add article.' });
    }
  }

  if (req.method === 'DELETE') {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body as { id?: unknown } : {};
    if (typeof body.id !== 'string' || !body.id) {
      res.status(400).json({ error: 'Missing id' });
      return;
    }
    try {
      await withArticleMutation((articles, workflow) => {
        const index = articles.findIndex((article) => article.id === body.id);
        if (index < 0) throw new ArticleStoreError('Article not found', 404);
        if (articles[index].status !== 'draft') throw new ArticleStoreError('Only drafts can be deleted. Archive published or reviewed articles to preserve their editorial history.', 409);
        articles.splice(index, 1);
        delete workflow[body.id as string];
        return { result: true };
      });
      return res.status(200).json({ message: 'Deleted' });
    } catch (error) {
      const status = error instanceof ArticleStoreError ? error.statusCode : 500;
      return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to delete article.' });
    }
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}

export default withAdminAuth(handler, {
  POST: ARTICLE_AUTHORING_ROLES,
  DELETE: ARTICLE_DELETE_ROLES,
});

function isSafeImageUrl(value: string) {
  return (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value);
}

