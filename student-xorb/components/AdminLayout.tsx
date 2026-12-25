import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { sitePath } from '../utils/sitePath';
import Link from 'next/link';
import { useRouter } from 'next/router';
import AdminSidebar from './AdminSidebar';
import AdminTopbar from './AdminTopbar';

type SessionStatus = 'loading' | 'signed-out' | 'ready' | 'forbidden' | 'unavailable';

type AdminSessionContextValue = {
  status: SessionStatus;
  roles: string[];
  message: string;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AdminSessionContext = createContext<AdminSessionContextValue | null>(null);

async function readAdminSession(): Promise<{ status: SessionStatus; roles: string[]; message: string }> {
  try {
    const response = await fetch(sitePath('/api/admin/session'), { cache: 'no-store' });
    if (response.status === 401) return { status: 'signed-out', roles: [], message: '' };
    if (response.status === 403) return { status: 'forbidden', roles: [], message: '' };
    if (!response.ok) {
      return {
        status: 'unavailable',
        roles: [],
        message: 'The admin session could not be verified. Check the Supabase server configuration and try again.',
      };
    }

    const session = (await response.json()) as { roles?: unknown };
    const roles = Array.isArray(session.roles)
      ? session.roles.filter((role): role is string => typeof role === 'string')
      : [];
    return { status: 'ready', roles, message: '' };
  } catch {
    return { status: 'unavailable', roles: [], message: 'The admin session service could not be reached. Please try again.' };
  }
}

export function useAdminSession() {
  const context = useContext(AdminSessionContext);
  if (!context) throw new Error('useAdminSession must be used inside AdminLayout');
  return context;
}

type Props = {
  children: ReactNode;
};

export default function AdminLayout({ children }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [roles, setRoles] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  const refreshSession = useCallback(async () => {
    setMessage('');
    const result = await readAdminSession();
    setRoles(result.roles);
    setStatus(result.status);
    setMessage(result.message);
  }, []);

  useEffect(() => {
    let active = true;
    void readAdminSession().then((result) => {
      if (!active) return;
      setRoles(result.roles);
      setStatus(result.status);
      setMessage(result.message);
    });
    return () => { active = false; };
  }, []);

  const signOut = useCallback(async () => {
    setMessage('');
    try {
      const response = await fetch(sitePath('/api/admin/logout'), { method: 'POST' });
      if (!response.ok) {
        setMessage('Sign out could not be confirmed. Please try again.');
        return;
      }
      setRoles([]);
      setStatus('signed-out');
      setMobileNavigationOpen(false);
      if (router.pathname !== '/admin') void router.replace('/admin');
    } catch {
      setMessage('Sign out could not be confirmed. Please try again.');
    }
  }, [router]);

  const value = useMemo(
    () => ({ status, roles, message, refreshSession, signOut }),
    [status, roles, message, refreshSession, signOut],
  );
  const isLoginRoute = router.pathname === '/admin';

  let content: ReactNode;
  if (status === 'loading') {
    content = <AdminGate title="Checking your session" message="Verifying your editorial access…" />;
  } else if (status !== 'ready') {
    if (isLoginRoute && status === 'signed-out') {
      content = <div className="admin-login-frame">{children}</div>;
    } else {
      const title = status === 'forbidden'
        ? 'Access not available'
        : status === 'signed-out'
          ? 'Sign in to continue'
          : 'Admin service unavailable';
      const gateMessage = status === 'forbidden'
        ? 'This account does not have an admin role.'
        : status === 'signed-out'
          ? 'Your session is not active. Sign in to access the editorial workspace.'
          : message || 'The admin session could not be verified.';
      content = (
        <AdminGate title={title} message={gateMessage}>
          {status !== 'unavailable' && <Link href="/admin" className="admin-button admin-button-primary">Go to sign in</Link>}
          {status === 'unavailable' && (
            <button type="button" className="admin-button admin-button-secondary" onClick={() => void refreshSession()}>
              Try again
            </button>
          )}
        </AdminGate>
      );
    }
  } else {
    content = (
      <div className="admin-frame">
        <AdminSidebar
          roles={roles}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileNavigationOpen}
          onToggleCollapsed={() => setSidebarCollapsed((collapsed) => !collapsed)}
          onNavigate={() => setMobileNavigationOpen(false)}
          onSignOut={() => void signOut()}
        />
        {mobileNavigationOpen && (
          <button
            type="button"
            className="admin-mobile-scrim"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavigationOpen(false)}
          />
        )}
        <div className="admin-workspace">
          <AdminTopbar
            roles={roles}
            onOpenMobileNavigation={() => setMobileNavigationOpen(true)}
            onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
            onSignOut={() => void signOut()}
          />
          {message && <div className="admin-session-message" role="alert">{message}</div>}
          <main className="admin-main" id="admin-main" tabIndex={-1}>
            {children}
          </main>
          <footer className="admin-footer">
            <span>Student X&apos;Orb Editorial</span>
            <span>Publishing workspace</span>
          </footer>
        </div>
      </div>
    );
  }

  return (
    <AdminSessionContext.Provider value={value}>
      <div className="admin-app">
        <a href="#admin-main" className="admin-skip-link">Skip to workspace</a>
        {content}
      </div>
    </AdminSessionContext.Provider>
  );
}

function AdminGate({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return (
    <main className="admin-gate">
      <Link href="/admin" className="admin-login-brand">Student X&apos;Orb <span>CMS</span></Link>
      <div className="admin-gate-card">
        <span className="admin-eyebrow">Editorial workspace</span>
        <h1>{title}</h1>
        <p>{message}</p>
        {children && <div className="admin-gate-actions">{children}</div>}
      </div>
      <p className="admin-gate-footer">Student X&apos;Orb · Publishing with purpose</p>
    </main>
  );
}
