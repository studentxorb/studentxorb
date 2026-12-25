import AdminArticleEditor from '../../../components/AdminArticleEditor';
import { useRouter } from 'next/router';

export default function EditArticlePage() {
  const router = useRouter();
  const id = typeof router.query.id === 'string' ? router.query.id : undefined;
  return id ? <AdminArticleEditor articleId={id} /> : <div className="admin-table-loading">Loading article…</div>;
}
