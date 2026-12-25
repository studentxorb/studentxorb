import type { NextApiResponse } from 'next';
import { ARTICLE_EDITOR_ROLES } from '../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../utils/authMiddleware';
import { ArticleStoreError, createArticleDraft, withArticleMutation } from '../../../utils/articleStore';
import { sanitizeArticleHtml } from '../../../utils/articleWorkflow';

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body as { id?: unknown } : {};
  if (typeof body.id !== 'string' || !body.id) return res.status(400).json({ error: 'Missing article id' });
  try {
    const duplicate = await withArticleMutation((articles, workflow) => {
      const source = articles.find((article) => article.id === body.id);
      if (!source) throw new ArticleStoreError('Article not found', 404);
      const copy = createArticleDraft({
        ...source,
        title: source.title,
      }, req.adminUser?.id || '', articles, workflow);
      copy.slug = copy.slug ? `${copy.slug}-${copy.id}` : undefined;
      copy.content = source.content ? sanitizeArticleHtml(source.content) : '';
      const metadata = workflow[copy.id];
      metadata.revisions[0].snapshot.content = copy.content;
      return { result: copy };
    });
    return res.status(201).json(duplicate);
  } catch (error) {
    const status = error instanceof ArticleStoreError ? error.statusCode : 500;
    return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to duplicate article.' });
  }
}

export default withAdminAuth(handler, { POST: ARTICLE_EDITOR_ROLES });
