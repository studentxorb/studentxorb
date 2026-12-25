import { useEffect, useState } from 'react';
import { sitePath } from '../../../../utils/sitePath';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { sanitizeArticleHtml } from '../../../../utils/articleWorkflow';

type ArticlePreview = { id: string; title: string; author: string; category: string; readTime: string; imageUrl: string; excerpt?: string; content?: string; status?: string };

export default function AdminArticlePreviewPage() {
  const router = useRouter();
  const id = typeof router.query.id === 'string' ? router.query.id : '';
  const [article, setArticle] = useState<ArticlePreview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!id) return;
    let active = true;
    void fetch(sitePath(`/api/admin/articles/${encodeURIComponent(id)}/preview`), { cache: 'no-store' }).then(async (response) => {
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Private preview is unavailable.');
      if (active) setArticle(body as ArticlePreview);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Private preview is unavailable.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  if (loading) return <div className="admin-table-loading">Loading private preview…</div>;
  if (!article) return <div className="admin-empty-state" role="alert"><h1>Preview unavailable</h1><p>{error || 'Article not found.'}</p><Link href="/admin/articles" className="admin-button admin-button-secondary">Back to articles</Link></div>;
  const safeContent = sanitizeArticleHtml(article.content || '');
  return <div className="admin-private-preview"><div className="admin-preview-toolbar"><Link href={`/admin/articles/${encodeURIComponent(id)}`} className="admin-back-link"><ArrowLeftIcon aria-hidden="true" /> Back to editor</Link><span className="admin-status-badge status-draft">Private preview · {article.status || 'invalid status'}</span></div><article><span className="admin-eyebrow">{article.category || 'Category not assigned'}</span><h1>{article.title || 'Untitled draft'}</h1><p className="admin-preview-byline">{article.author || 'Author not assigned'}{article.readTime ? ` · ${article.readTime}` : ''}</p>{article.excerpt && <p className="admin-preview-excerpt">{article.excerpt}</p>}{article.imageUrl && <Image src={article.imageUrl} alt="" width={1280} height={800} unoptimized />}{safeContent ? <div className="admin-preview-body" dangerouslySetInnerHTML={{ __html: safeContent }} /> : <p>Article body not provided.</p>}</article></div>;
}
