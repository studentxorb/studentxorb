import type { NextApiResponse } from 'next';
import { ARTICLE_EDITOR_ROLES } from '../../../utils/articlePermissions';
import { AdminApiRequest, withAdminAuth } from '../../../utils/authMiddleware';
import { ArticleStoreError, withArticleMutation } from '../../../utils/articleStore';

async function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body as { id?: unknown } : {};
  if (typeof body.id !== 'string' || !body.id) return res.status(400).json({ error: 'Missing article id' });
  try {
    await withArticleMutation((articles) => {
      const article = articles.find((item) => item.id === body.id);
      if (!article) throw new ArticleStoreError('Article not found', 404);
      if (article.status !== 'draft') throw new ArticleStoreError('Status changes must use a validated workflow action.', 409);
      return { result: undefined, changed: false };
    });
    return res.status(200).json({ message: 'Article saved as a draft' });
  } catch (error) {
    const status = error instanceof ArticleStoreError ? error.statusCode : 500;
    return res.status(status).json({ error: error instanceof Error ? error.message : 'Unable to save the draft.' });
  }
}

export default withAdminAuth(handler, { POST: ARTICLE_EDITOR_ROLES });
