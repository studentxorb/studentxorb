import { useCallback, useEffect, useState } from 'react';
import { sitePath } from '../../../utils/sitePath';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ArrowUpRightIcon, MagnifyingGlassIcon, PlusIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { useAdminSession } from '../../../components/AdminLayout';
import { ARTICLE_AUTHORING_ROLES } from '../../../utils/articlePermissions';

type ArticleRow = {
  id: string;
  slug?: string;
  title: string;
  author: string;
  category: string;
  status?: string;
  updatedAt?: string | null;
  canEdit?: boolean;
  canManageWorkflow?: boolean;
};
type ListResponse = { items: ArticleRow[]; total: number; page: number; pageSize: number; totalPages: number; categories: string[] };
const statuses = ['draft', 'in_review', 'approved', 'scheduled', 'published', 'archived', 'invalid'];

export default function AdminArticlesPage() {
  const router = useRouter();
  const { roles } = useAdminSession();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const canCreate = ARTICLE_AUTHORING_ROLES.some((role) => roles.includes(role));

  useEffect(() => {
    if (!router.isReady) return;
    if (typeof router.query.status === 'string' && (statuses.includes(router.query.status) || router.query.status === 'all')) {
      const requestedStatus = router.query.status;
      const timer = window.setTimeout(() => setStatus(requestedStatus), 0);
      return () => window.clearTimeout(timer);
    }
  }, [router.isReady, router.query.status]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ q: query, status, category, page: String(page), pageSize: '10' });
    try {
      const response = await fetch(sitePath(`/api/admin/articles/list?${params}`), { cache: 'no-store', signal });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Article records could not be loaded.');
      setResult(body as ListResponse);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setResult(null);
      setError(cause instanceof Error ? cause.message : 'Article records could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [query, status, category, page]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), query ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [load, query, reload]);

  const changeFilter = (setter: (value: string) => void) => (event: React.ChangeEvent<HTMLSelectElement>) => {
    setter(event.target.value);
    setPage(1);
  };

  return (
    <div className="admin-dashboard admin-articles-page">
      <div className="admin-page-heading admin-dashboard-heading">
        <div><span className="admin-eyebrow">Editorial desk</span><h1>Articles</h1><p>Find stories, review their status, and continue editorial work.</p></div>
        {canCreate && <Link href="/admin/articles/new" className="admin-button admin-button-primary"><PlusIcon aria-hidden="true" /> New article</Link>}
      </div>

      <section className="admin-panel admin-list-panel" aria-label="Article management">
        <div className="admin-article-filters">
          <label className="admin-search-field"><span className="admin-visually-hidden">Search articles</span><MagnifyingGlassIcon aria-hidden="true" /><input type="search" placeholder="Search title, author or excerpt" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
          <label><span className="admin-visually-hidden">Filter by status</span><select value={status} onChange={changeFilter(setStatus)}><option value="all">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{value === 'invalid' ? 'Invalid status' : formatStatus(value)}</option>)}</select></label>
          <label><span className="admin-visually-hidden">Filter by category</span><select value={category} onChange={changeFilter(setCategory)}><option value="all">All categories</option>{(result?.categories || []).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <button type="button" className="admin-button admin-button-secondary admin-refresh-button" onClick={() => setReload((value) => value + 1)} disabled={loading}><ArrowPathIcon aria-hidden="true" className={loading ? 'is-spinning' : ''} /><span>Refresh</span></button>
        </div>

        {error ? <div className="admin-empty-state admin-list-state" role="alert"><h2>Article service unavailable</h2><p>{error}</p><button type="button" className="admin-button admin-button-secondary" onClick={() => setReload((value) => value + 1)}>Try again</button></div> : loading && !result ? <div className="admin-table-loading" role="status">Loading article records…</div> : result?.items.length ? (
          <>
            <div className="admin-table-scroller"><table className="admin-article-table"><thead><tr><th scope="col">Article</th><th scope="col">Author</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Updated</th><th scope="col"><span className="admin-visually-hidden">Open</span></th></tr></thead><tbody>
              {result.items.map((article) => <tr key={article.id}>
                <td className="admin-table-title-cell"><strong>{article.title || 'Untitled draft'}</strong><span>/articles/{article.slug || article.id}</span></td>
                <td>{article.author || 'Not assigned'}</td><td>{article.category || 'Uncategorized'}</td>
                <td><span className={`admin-status-badge status-${safeStatus(article.status)}`}>{formatStatus(article.status)}</span></td>
                <td>{article.updatedAt ? formatDate(article.updatedAt) : <span className="admin-date-unavailable">Not available</span>}</td>
                <td><Link className="admin-row-action" href={article.canEdit || article.canManageWorkflow ? `/admin/articles/${encodeURIComponent(article.id)}` : `/admin/articles/${encodeURIComponent(article.id)}/preview`} aria-label={`${article.canEdit ? 'Edit' : article.canManageWorkflow ? 'Manage workflow for' : 'Preview'} ${article.title}`}><ArrowUpRightIcon aria-hidden="true" /></Link></td>
              </tr>)}
            </tbody></table></div>
            <div className="admin-pagination"><span>{result.total} {result.total === 1 ? 'article' : 'articles'} · Page {result.page} of {Math.max(result.totalPages, 1)}</span><div><button type="button" className="admin-button admin-button-secondary" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button><button type="button" className="admin-button admin-button-secondary" disabled={page >= result.totalPages || loading} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>
          </>
        ) : <div className="admin-empty-state admin-list-state"><h2>{loading ? 'Loading articles…' : 'No matching articles'}</h2><p>{loading ? 'Refreshing the protected article service.' : 'Adjust your search or filters to see other records.'}</p></div>}
      </section>
      <p className="admin-storage-note">Article workflow data is not connected to a verified production database in this environment.</p>
    </div>
  );
}

function formatStatus(value?: string) {
  if (!value || !statuses.includes(value)) return 'Invalid status';
  if (value === 'in_review') return 'In review';
  return value.charAt(0).toUpperCase() + value.slice(1);
}
function safeStatus(value?: string) { return value && statuses.includes(value) ? value.replace(/[^a-z0-9-]/gi, '').toLowerCase() : 'invalid'; }
function formatDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Not available' : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date); }
