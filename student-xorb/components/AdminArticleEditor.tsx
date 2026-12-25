import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { sitePath } from '../utils/sitePath';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { ArrowLeftIcon, EyeIcon, CheckIcon, PaperAirplaneIcon, CalendarDaysIcon, ArchiveBoxIcon, ArrowUturnLeftIcon } from '@heroicons/react/24/outline';
import { useAdminSession } from './AdminLayout';
import { ARTICLE_AUTHORING_ROLES, ARTICLE_PUBLISH_ROLES, ARTICLE_REVIEW_ROLES } from '../utils/articlePermissions';
import { sanitizeArticleHtml } from '../utils/articleWorkflow';

type Fields = { title: string; category: string; author: string; readTime: string; imageUrl: string; excerpt: string; content: string; seoTitle: string; seoDescription: string; ogImage: string };
type History = { revisions: Array<{ id: string; actorId: string; createdAt: string }>; reviews: Array<{ id: string; actorId: string; action: 'approved' | 'rejected'; comment: string; createdAt: string }>; events: Array<{ id: string; actorId: string; action: string; comment?: string; createdAt: string }> };
const blank: Fields = { title: '', category: '', author: '', readTime: '', imageUrl: '', excerpt: '', content: '', seoTitle: '', seoDescription: '', ogImage: '' };

export default function AdminArticleEditor({ articleId }: { articleId?: string }) {
  const router = useRouter();
  const { roles } = useAdminSession();
  const [fields, setFields] = useState<Fields>(blank);
  const [status, setStatus] = useState('draft');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(!articleId);
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(Boolean(articleId));
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [comment, setComment] = useState('');
  const [scheduleLocal, setScheduleLocal] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const canCreate = ARTICLE_AUTHORING_ROLES.some((role) => roles.includes(role));
  const canReview = ARTICLE_REVIEW_ROLES.some((role) => roles.includes(role));
  const canPublish = ARTICLE_PUBLISH_ROLES.some((role) => roles.includes(role));

  const loadArticle = useCallback(async () => {
    if (!articleId) return;
    setLoading(true);
    setMessage(null);
    try {
      const [articleResponse, historyResponse] = await Promise.all([
        fetch(sitePath(`/api/admin/articles/${encodeURIComponent(articleId)}`), { cache: 'no-store' }),
        fetch(sitePath(`/api/admin/articles/${encodeURIComponent(articleId)}/history`), { cache: 'no-store' }),
      ]);
      const data = await articleResponse.json().catch(() => ({}));
      if (!articleResponse.ok) throw new Error(data.error || 'Article could not be loaded.');
      const article = data.article;
      setFields({
        title: article.title || '', category: article.category || '', author: article.author || '', readTime: article.readTime || '',
        imageUrl: article.imageUrl || '', excerpt: article.excerpt || '', content: article.content || '',
        seoTitle: article.seoTitle || '', seoDescription: article.seoDescription || '', ogImage: article.ogImage || '',
      });
      setStatus(article.status || 'invalid');
      setUpdatedAt(data.updatedAt || null);
      setCanEdit(Boolean(data.canEdit));
      if (historyResponse.ok) setHistory(await historyResponse.json() as History);
      else setHistory(null);
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Article could not be loaded.' });
    } finally {
      setLoading(false);
    }
  }, [articleId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadArticle(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadArticle]);
  useEffect(() => {
    if (!dirty) return;
    const preventClose = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', preventClose);
    return () => window.removeEventListener('beforeunload', preventClose);
  }, [dirty]);
  useEffect(() => {
    if (!dirty) return;
    const confirmRouteChange = (url: string) => {
      if (url === router.asPath || window.confirm('You have unsaved article changes. Leave without saving?')) return;
      const error = Object.assign(new Error('Article navigation cancelled because there are unsaved changes.'), { cancelled: true });
      router.events.emit('routeChangeError', error, url);
      throw error;
    };
    router.events.on('routeChangeStart', confirmRouteChange);
    return () => router.events.off('routeChangeStart', confirmRouteChange);
  }, [dirty, router]);

  const renderedContent = useMemo(() => sanitizeArticleHtml(fields.content), [fields.content]);
  const setField = (key: keyof Fields, value: string) => { setFields((current) => ({ ...current, [key]: value })); setDirty(true); };

  const save = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setMessage(null);
    if (!fields.title.trim()) {
      setMessage({ kind: 'error', text: 'Add a title before saving the article.' });
      return null;
    }
    setSaving(true);
    try {
      const response = await fetch(sitePath(articleId ? `/api/admin/articles/${encodeURIComponent(articleId)}` : '/api/admin/articles'), {
        method: articleId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Article could not be saved.');
      setDirty(false);
      setMessage({ kind: 'success', text: articleId ? 'Draft changes saved.' : 'Draft created. It is not publicly available.' });
      if (!articleId) {
        await router.replace(`/admin/articles/${encodeURIComponent(result.id)}`);
        return String(result.id);
      }
      await loadArticle();
      return articleId;
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Article could not be saved.' });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const performAction = async (action: string) => {
    if (action === 'reject' && !comment.trim()) {
      setMessage({ kind: 'error', text: 'Add an editorial comment before rejecting this article.' });
      return;
    }
    if (action === 'schedule') {
      const date = new Date(scheduleLocal);
      if (!scheduleLocal || !Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
        setMessage({ kind: 'error', text: 'Choose a future date and time to schedule publication.' });
        return;
      }
    }
    let id = articleId;
    if (!id || dirty) id = await save() || undefined;
    if (!id) return;
    setBusyAction(action);
    setMessage(null);
    try {
      const response = await fetch(sitePath(`/api/admin/articles/${encodeURIComponent(id)}/action`), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, comment: comment.trim(), scheduledAt: action === 'schedule' ? new Date(scheduleLocal).toISOString() : undefined }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Workflow action could not be completed.');
      setMessage({ kind: 'success', text: actionSuccess(action) });
      setComment('');
      setDirty(false);
      if (roles.includes('REVIEWER') && !ARTICLE_AUTHORING_ROLES.some((role) => role !== 'AUTHOR' && roles.includes(role))) {
        setStatus(result.article.status);
        setUpdatedAt(result.updatedAt || null);
        setCanEdit(false);
      } else {
        await loadArticle();
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Workflow action could not be completed.' });
    } finally {
      setBusyAction('');
    }
  };

  if (loading) return <div className="admin-table-loading" role="status">Loading article…</div>;
  if (!articleId && !canCreate) return <div className="admin-empty-state"><h2>Article authoring unavailable</h2><p>Your verified role cannot create articles.</p></div>;
  if (articleId && message?.kind === 'error' && !canEdit && !fields.title) return <div className="admin-empty-state" role="alert"><h2>Article unavailable</h2><p>{message.text}</p><Link href="/admin/articles" className="admin-button admin-button-secondary">Return to articles</Link></div>;

  return (
    <div className="admin-article-editor-page">
      <div className="admin-page-heading admin-editor-heading">
        <div><Link href="/admin/articles" className="admin-back-link"><ArrowLeftIcon aria-hidden="true" /> All articles</Link><span className="admin-eyebrow">Editorial workspace</span><h1>{articleId ? 'Edit article' : 'New article'}</h1><p>{articleId ? 'Edit story details, preview safely, and move it through review.' : 'New articles start as drafts and remain private until explicitly published.'}</p></div>
        {articleId && <span className={`admin-status-badge status-${safeStatus(status)}`}>{formatStatus(status)}</span>}
      </div>

      {message && <div className={`admin-action-message is-${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</div>}
      {articleId && !canEdit && <div className="admin-existing-api-notice" role="note">This account can review or preview this article but cannot edit its content.</div>}

      <div className="admin-editor-layout">
        <form className="admin-panel admin-editor-form" onSubmit={(event) => void save(event)}>
          <div className="admin-editor-section-heading"><div><span className="admin-eyebrow">Story content</span><h2>Article details</h2></div><span className="admin-form-footnote">Required fields are marked.</span></div>
          <label className="admin-editor-field admin-editor-full">Title <em>*</em><input required maxLength={180} value={fields.title} onChange={(event) => setField('title', event.target.value)} disabled={!canEdit || saving} /></label>
          <div className="admin-editor-two-col">
            <label className="admin-editor-field">Category<input maxLength={100} value={fields.category} onChange={(event) => setField('category', event.target.value)} disabled={!canEdit || saving} /></label>
            <label className="admin-editor-field">Author attribution<input maxLength={120} value={fields.author} onChange={(event) => setField('author', event.target.value)} disabled={!canEdit || saving} /><small>Enter the verified byline; it is not inferred from the signed-in account.</small></label>
            <label className="admin-editor-field">Reading time<input maxLength={80} placeholder="e.g. 5 min read" value={fields.readTime} onChange={(event) => setField('readTime', event.target.value)} disabled={!canEdit || saving} /></label>
            <label className="admin-editor-field">Featured image URL<input type="url" placeholder="https://…" value={fields.imageUrl} onChange={(event) => setField('imageUrl', event.target.value)} disabled={!canEdit || saving} /><small>Use a verified HTTPS image URL.</small></label>
          </div>
          <label className="admin-editor-field admin-editor-full">Summary<textarea rows={3} maxLength={1000} value={fields.excerpt} onChange={(event) => setField('excerpt', event.target.value)} disabled={!canEdit || saving} /></label>
          <label className="admin-editor-field admin-editor-full">Article body<textarea rows={16} maxLength={200000} value={fields.content} onChange={(event) => setField('content', event.target.value)} disabled={!canEdit || saving} aria-describedby="admin-content-help" /></label>
          <p className="admin-editor-help" id="admin-content-help">The current editor accepts text with limited safe HTML. Script, style, embedded media, and unsafe link attributes are removed before saving and previewing.</p>

          <details className="admin-seo-fields"><summary>Search and social metadata</summary><div className="admin-editor-two-col"><label className="admin-editor-field">SEO title<input maxLength={180} value={fields.seoTitle} onChange={(event) => setField('seoTitle', event.target.value)} disabled={!canEdit || saving} /></label><label className="admin-editor-field">Social image URL<input type="url" value={fields.ogImage} onChange={(event) => setField('ogImage', event.target.value)} disabled={!canEdit || saving} /></label><label className="admin-editor-field admin-editor-full">SEO description<textarea rows={2} maxLength={320} value={fields.seoDescription} onChange={(event) => setField('seoDescription', event.target.value)} disabled={!canEdit || saving} /></label></div></details>

          {previewOpen && <section className="admin-local-preview" aria-label="Article preview"><span className="admin-eyebrow">Private preview · unsaved changes</span><h2>{fields.title || 'Untitled draft'}</h2>{fields.excerpt && <p className="admin-preview-excerpt">{fields.excerpt}</p>}{fields.imageUrl && <Image src={fields.imageUrl} alt="" width={1280} height={800} unoptimized />}{fields.content ? <div className="admin-preview-body" dangerouslySetInnerHTML={{ __html: renderedContent }} /> : <p>No body content has been added.</p>}</section>}

          <div className="admin-editor-actions"><button type="submit" className="admin-button admin-button-primary" disabled={!canEdit || saving}>{saving ? 'Saving…' : 'Save draft'}</button><button type="button" className="admin-button admin-button-secondary" onClick={() => setPreviewOpen((open) => !open)}><EyeIcon aria-hidden="true" /> {previewOpen ? 'Hide preview' : 'Preview'}</button>{articleId && <Link href={`/admin/articles/${encodeURIComponent(articleId)}/preview`} className="admin-button admin-button-secondary">Open private preview</Link>}</div>
        </form>

        <aside className="admin-editor-aside">
          <section className="admin-panel admin-workflow-panel"><span className="admin-eyebrow">Publishing workflow</span><h2>{articleId ? formatStatus(status) : 'Draft'}</h2><p>{articleId && updatedAt ? `Last saved ${formatDate(updatedAt)}` : 'Not published. Save to keep this draft.'}</p>
            {articleId && status === 'draft' && canEdit && <button type="button" className="admin-button admin-button-primary admin-action-full" onClick={() => void performAction('submit_review')} disabled={Boolean(busyAction)}><PaperAirplaneIcon aria-hidden="true" /> {busyAction === 'submit_review' ? 'Submitting…' : 'Submit for review'}</button>}
            {articleId && status === 'in_review' && canReview && <><label className="admin-editor-field">Editorial comment<textarea rows={4} maxLength={5000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Required when rejecting" /></label><button type="button" className="admin-button admin-button-primary admin-action-full" onClick={() => void performAction('approve')} disabled={Boolean(busyAction)}><CheckIcon aria-hidden="true" /> Approve</button><button type="button" className="admin-button admin-button-danger admin-action-full" onClick={() => void performAction('reject')} disabled={Boolean(busyAction)}>Reject with comment</button></>}
            {articleId && status === 'approved' && canPublish && <><button type="button" className="admin-button admin-button-primary admin-action-full" onClick={() => void performAction('publish')} disabled={Boolean(busyAction)}><EyeIcon aria-hidden="true" /> Publish now</button><label className="admin-editor-field">Schedule publication<input type="datetime-local" value={scheduleLocal} onChange={(event) => setScheduleLocal(event.target.value)} /></label><button type="button" className="admin-button admin-button-secondary admin-action-full" onClick={() => void performAction('schedule')} disabled={Boolean(busyAction)}><CalendarDaysIcon aria-hidden="true" /> Schedule</button></>}
            {articleId && status === 'scheduled' && canPublish && <><button type="button" className="admin-button admin-button-primary admin-action-full" onClick={() => void performAction('publish')} disabled={Boolean(busyAction)}><EyeIcon aria-hidden="true" /> Publish now</button><button type="button" className="admin-button admin-button-secondary admin-action-full" onClick={() => void performAction('unschedule')} disabled={Boolean(busyAction)}>Return to Approved</button></>}
            {articleId && ['published', 'approved', 'scheduled'].includes(status) && canPublish && <button type="button" className="admin-button admin-button-danger admin-action-full" onClick={() => void performAction('archive')} disabled={Boolean(busyAction)}><ArchiveBoxIcon aria-hidden="true" /> Archive</button>}
            {articleId && status === 'archived' && canPublish && <button type="button" className="admin-button admin-button-secondary admin-action-full" onClick={() => void performAction('restore')} disabled={Boolean(busyAction)}><ArrowUturnLeftIcon aria-hidden="true" /> Restore to Draft</button>}
          </section>

          {articleId && <section className="admin-panel admin-history-panel"><span className="admin-eyebrow">Record history</span><h2>Revisions &amp; reviews</h2>{history ? <><p>{history.revisions.length} saved {history.revisions.length === 1 ? 'revision' : 'revisions'}</p>{history.reviews.length ? <ul>{history.reviews.slice().reverse().map((entry) => <li key={entry.id}><strong>{entry.action === 'approved' ? 'Approved' : 'Rejected'}</strong><time>{formatDate(entry.createdAt)}</time>{entry.comment && <p>{entry.comment}</p>}</li>)}</ul> : <p>No review decisions recorded.</p>}{history.events.length > 0 && <details><summary>Workflow events</summary><ul>{history.events.slice().reverse().map((entry) => <li key={entry.id}>{formatStatus(entry.action)} <time>{formatDate(entry.createdAt)}</time>{entry.comment && <p>{entry.comment}</p>}</li>)}</ul></details>}</> : <p>History is unavailable until the article service is connected.</p>}</section>}
        </aside>
      </div>
      <p className="admin-storage-note">This environment uses local development storage only. Production article persistence requires a verified Supabase schema and migration state.</p>
    </div>
  );
}

function formatStatus(value: string) { if (value === 'in_review') return 'In review'; if (!['draft', 'approved', 'scheduled', 'published', 'archived'].includes(value)) return 'Invalid status'; return value.charAt(0).toUpperCase() + value.slice(1); }
function safeStatus(value: string) { return ['draft', 'in_review', 'approved', 'scheduled', 'published', 'archived'].includes(value) ? value : 'invalid'; }
function formatDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'date unavailable' : new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date); }
function actionSuccess(action: string) { const labels: Record<string, string> = { submit_review: 'Submitted for editorial review.', approve: 'Article approved.', reject: 'Article rejected and returned to Draft.', publish: 'Article published.', schedule: 'Article scheduled.', unschedule: 'Article returned to Approved.', archive: 'Article archived.', restore: 'Article restored to Draft.' }; return labels[action] || 'Workflow updated.'; }
