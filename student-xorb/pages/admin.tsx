import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { sitePath } from '../utils/sitePath';
import Link from 'next/link';
import {
  ArrowPathIcon,
  ArrowUpRightIcon,
  ClockIcon,
  DocumentTextIcon,
  EyeIcon,
  PencilSquareIcon,
  PlusIcon,
  Square2StackIcon,
} from '@heroicons/react/24/outline';
import { useAdminSession } from '../components/AdminLayout';
import type { Article } from '../types';
import { ARTICLE_EDITOR_ROLES } from '../utils/articlePermissions';

type AdminArticle = Article & {
  status?: string;
  updated_at?: string;
  updatedAt?: string;
};

type MessageState = { kind: 'success' | 'error'; text: string } | null;

export default function Admin() {
  const { status, roles, refreshSession } = useAdminSession();
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(true);
  const [articlesError, setArticlesError] = useState('');
  const [message, setMessage] = useState<MessageState>(null);
  const [busyArticleId, setBusyArticleId] = useState<string | null>(null);
  const [submittingArticle, setSubmittingArticle] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginMessage, setLoginMessage] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [author, setAuthor] = useState('');
  const [readTime, setReadTime] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const canReadArticles = ARTICLE_EDITOR_ROLES.some((role) => roles.includes(role));
  const canEditArticles = ARTICLE_EDITOR_ROLES.some((role) => roles.includes(role));

  const refreshArticles = useCallback(async () => {
    if (!canReadArticles) {
      setArticles([]);
      setLoadingArticles(false);
      setArticlesError('');
      return;
    }

    setLoadingArticles(true);
    setArticlesError('');
    try {
      const response = await fetch(sitePath('/api/admin/articles'), { cache: 'no-store' });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Unable to load article records.');
      }
      const result = await response.json();
      if (!Array.isArray(result)) throw new Error('The article service returned an unexpected response.');
      setArticles(result as AdminArticle[]);
    } catch (error) {
      setArticlesError(error instanceof Error ? error.message : 'Unable to load article records.');
      setArticles([]);
    } finally {
      setLoadingArticles(false);
    }
  }, [canReadArticles]);

  useEffect(() => {
    if (status === 'ready') void refreshArticles();
  }, [status, refreshArticles]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginMessage('');
    try {
      const response = await fetch(sitePath('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        setLoginMessage(result.error || 'Unable to sign in.');
        return;
      }
      setPassword('');
      await refreshSession();
    } catch {
      setLoginMessage('The sign-in service could not be reached. Please try again.');
    }
  };

  const handleCreateArticle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setSubmittingArticle(true);
    try {
      const response = await fetch(sitePath('/api/articles'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category, author, readTime, imageUrl }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to add article.');

      setTitle('');
      setCategory('');
      setAuthor('');
      setReadTime('');
      setImageUrl('');
      setMessage({ kind: 'success', text: 'Article added.' });
      await refreshArticles();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to add article.' });
    } finally {
      setSubmittingArticle(false);
    }
  };

  const handleArticleAction = async (article: AdminArticle) => {
    setMessage(null);
    setBusyArticleId(article.id);
    const endpoint = sitePath('/api/articles/duplicate');
    const method = 'POST';

    try {
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: article.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The article action could not be completed.');
      setMessage({ kind: 'success', text: 'Article duplicated as a draft.' });
      await refreshArticles();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The article action could not be completed.' });
    } finally {
      setBusyArticleId(null);
    }
  };

  if (status === 'signed-out') {
    return (
      <section className="admin-login-content" aria-labelledby="admin-login-title">
        <span className="admin-eyebrow">Welcome back</span>
        <h1 id="admin-login-title">Sign in to the editorial desk.</h1>
        <p className="admin-login-intro">Use your Student X&apos;Orb account to continue to the publishing workspace.</p>
        <form className="admin-login-form" onSubmit={handleLogin}>
          <label htmlFor="admin-email">Email address</label>
          <input id="admin-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          <button type="submit" className="admin-button admin-button-primary">Sign in <ArrowUpRightIcon aria-hidden="true" /></button>
          {loginMessage && <p className="admin-form-message is-error" role="alert">{loginMessage}</p>}
        </form>
        <p className="admin-login-footnote">Access is verified securely through Student X&apos;Orb authentication.</p>
      </section>
    );
  }

  const publishedCount = articles.filter((article) => article.status === 'published').length;
  const draftCount = articles.filter((article) => article.status === 'draft').length;
  const reviewCount = articles.filter((article) => article.status === 'in_review').length;

  return (
    <div className="admin-dashboard">
      <div className="admin-page-heading admin-dashboard-heading">
        <div>
          <span className="admin-eyebrow">The editorial desk</span>
          <h1>Dashboard</h1>
          <p>A clear view of the stories and work in your publication.</p>
        </div>
        {canEditArticles && <Link href="/admin/articles/new" className="admin-button admin-button-primary"><PlusIcon aria-hidden="true" /> New article</Link>}
      </div>

      <section className="admin-kpi-grid" aria-label="Article publishing overview">
        <KpiCard label="Total articles" value={canReadArticles && !loadingArticles && !articlesError ? String(articles.length) : '—'} note={getMetricNote(canReadArticles, loadingArticles, articlesError)} icon={DocumentTextIcon} />
        <KpiCard label="Published" value={canReadArticles && !loadingArticles && !articlesError ? String(publishedCount) : '—'} note={getMetricNote(canReadArticles, loadingArticles, articlesError)} icon={EyeIcon} />
        <KpiCard label="Drafts" value={canReadArticles && !loadingArticles && !articlesError ? String(draftCount) : '—'} note={getMetricNote(canReadArticles, loadingArticles, articlesError)} icon={PencilSquareIcon} />
        <KpiCard label="Awaiting review" value={canReadArticles && !loadingArticles && !articlesError ? String(reviewCount) : '—'} note={getMetricNote(canReadArticles, loadingArticles, articlesError)} icon={ClockIcon} />
      </section>

      {message && <div className={`admin-action-message is-${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</div>}

      <div className="admin-dashboard-grid">
        <section className="admin-panel admin-articles-panel" id="articles" aria-labelledby="article-records-title">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-eyebrow">The archive</span>
              <h2 id="article-records-title">Article records</h2>
            </div>
            {canReadArticles && <button type="button" className="admin-text-button" onClick={() => void refreshArticles()} disabled={loadingArticles}>
              <ArrowPathIcon aria-hidden="true" className={loadingArticles ? 'is-spinning' : ''} /> Refresh
            </button>}
          </div>
          <p className="admin-panel-description">Records returned by the protected article service. Update dates are not provided by the current API.</p>

          {!canReadArticles ? (
            <EmptyState title="Article access unavailable" text="Your verified role does not currently have access to the article-list endpoint." />
          ) : articlesError ? (
            <EmptyState title="Article records unavailable" text={articlesError} />
          ) : loadingArticles ? (
            <div className="admin-table-loading" role="status">Loading article records…</div>
          ) : articles.length === 0 ? (
            <EmptyState title="No article records" text="There are no records available from the article service." />
          ) : (
            <div className="admin-table-scroller">
              <table className="admin-article-table">
                <thead>
                  <tr>
                    <th scope="col">Article</th>
                    <th scope="col">Author</th>
                    <th scope="col">Category</th>
                    <th scope="col">Status</th>
                    <th scope="col">Updated</th>
                    <th scope="col"><span className="admin-visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {articles.map((article) => (
                    <tr key={article.id}>
                      <td className="admin-table-title-cell">
                        <strong>{article.title}</strong>
                        <span>{article.readTime || 'Reading time unavailable'}</span>
                      </td>
                      <td>{article.author || 'Not assigned'}</td>
                      <td>{article.category || 'Uncategorized'}</td>
                      <td><StatusBadge status={article.status} /></td>
                      <td><span className="admin-date-unavailable" title="The current article API does not return an update date">{formatUpdatedDate(article)}</span></td>
                      <td>
                        <div className="admin-row-actions" aria-label={`Actions for ${article.title}`}>
                          {article.status === 'published' && (
                            <Link href={`/articles/${article.slug || article.id}`} className="admin-row-action" aria-label={`View ${article.title}`} title="View published article">
                              <ArrowUpRightIcon aria-hidden="true" />
                            </Link>
                          )}
                          {canEditArticles && (article.status === 'draft' || article.status === 'in_review') && <Link href={`/admin/articles/${encodeURIComponent(article.id)}`} className="admin-row-action" aria-label={`Edit ${article.title}`} title="Edit article"><PencilSquareIcon aria-hidden="true" /></Link>}
                          {canEditArticles && <button type="button" className="admin-row-action" onClick={() => void handleArticleAction(article)} disabled={busyArticleId === article.id} aria-label={`Duplicate ${article.title}`} title="Duplicate as draft"><Square2StackIcon aria-hidden="true" /></button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel admin-activity-panel" aria-labelledby="recent-activity-title">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-eyebrow">Editorial history</span>
              <h2 id="recent-activity-title">Recent activity</h2>
            </div>
          </div>
          <div className="admin-unavailable-state">
            <span className="admin-unavailable-mark"><ClockIcon aria-hidden="true" /></span>
            <h3>Activity data unavailable</h3>
            <p>The current protected article API does not include an activity feed or update timestamps.</p>
          </div>
        </section>
      </div>

      {canEditArticles && (
        <section className="admin-panel admin-quick-add" id="new-article" aria-labelledby="quick-add-title">
          <div className="admin-panel-heading">
            <div>
            <span className="admin-eyebrow">Draft creation</span>
              <h2 id="quick-add-title">Quick add</h2>
            </div>
          </div>
          <div className="admin-existing-api-notice" role="note">
            <strong>Draft status:</strong> new articles are saved privately as drafts. Complete the story in the article editor and submit it for review when it is ready.
          </div>
          <form className="admin-quick-add-form" onSubmit={handleCreateArticle}>
            <div className="admin-form-grid">
              <label>Title<input type="text" required value={title} onChange={(event) => setTitle(event.target.value)} /></label>
              <label>Category<input type="text" required value={category} onChange={(event) => setCategory(event.target.value)} /></label>
              <label>Author<input type="text" required value={author} onChange={(event) => setAuthor(event.target.value)} /></label>
              <label>Reading time<input type="text" required placeholder="e.g. 5 min read" value={readTime} onChange={(event) => setReadTime(event.target.value)} /></label>
              <label className="admin-form-wide">Image URL<input type="url" required value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} /></label>
            </div>
            <div className="admin-form-actions">
              <span className="admin-form-footnote">Uses the existing article API and request format.</span>
              <button type="submit" className="admin-button admin-button-primary" disabled={submittingArticle}>
                <PlusIcon aria-hidden="true" /> {submittingArticle ? 'Adding…' : 'Add article'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

function KpiCard({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: typeof DocumentTextIcon }) {
  return (
    <article className="admin-kpi-card">
      <div className="admin-kpi-topline"><span>{label}</span><Icon aria-hidden="true" /></div>
      <strong className="admin-kpi-value">{value}</strong>
      <span className="admin-kpi-note">{note}</span>
    </article>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="admin-empty-state"><DocumentTextIcon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></div>;
}

function StatusBadge({ status }: { status?: string }) {
  const knownStatus = status || 'invalid';
  const label = knownStatus === 'in_review' ? 'In review' : ['draft', 'approved', 'scheduled', 'published', 'archived'].includes(knownStatus) ? knownStatus.charAt(0).toUpperCase() + knownStatus.slice(1) : 'Invalid status';
  return <span className={`admin-status-badge status-${knownStatus.replace(/[^a-z0-9-]/gi, '').toLowerCase()}`}>{label}</span>;
}

function getMetricNote(canRead: boolean, loading: boolean, error: string) {
  if (!canRead) return 'Unavailable for this role';
  if (loading) return 'Loading from article service';
  if (error) return 'Article service unavailable';
  return 'From protected article records';
}

function formatUpdatedDate(article: AdminArticle) {
  const timestamp = article.updated_at || article.updatedAt;
  if (!timestamp) return 'Not available';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
