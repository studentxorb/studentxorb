import { useEffect, useRef, useState, type SVGProps } from 'react';
import { useRouter } from 'next/router';
import { Bars3Icon, ChevronDownIcon, UserCircleIcon } from '@heroicons/react/24/outline';

type Props = {
  roles: string[];
  onOpenMobileNavigation: () => void;
  onToggleSidebar: () => void;
  onSignOut: () => void;
};

const pageTitles: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/analytics': 'Analytics',
};

export default function AdminTopbar({ roles, onOpenMobileNavigation, onToggleSidebar, onSignOut }: Props) {
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const pageTitle = pageTitles[router.pathname] || 'Editorial workspace';

  useEffect(() => {
    if (!profileOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileOpen]);

  return (
    <header className="admin-topbar">
      <div className="admin-topbar-left">
        <button type="button" className="admin-icon-button admin-desktop-collapse" onClick={onToggleSidebar} aria-label="Toggle sidebar" title="Toggle sidebar">
          <SidebarGlyph aria-hidden="true" />
        </button>
        <button type="button" className="admin-icon-button admin-mobile-menu-button" onClick={onOpenMobileNavigation} aria-label="Open navigation menu">
          <Bars3Icon aria-hidden="true" />
        </button>
        <div className="admin-breadcrumbs" aria-label="Breadcrumb">
          <span>Workspace</span>
          <span className="admin-breadcrumb-divider" aria-hidden="true">/</span>
          <h1>{pageTitle}</h1>
        </div>
      </div>

      <div className="admin-topbar-right">
        <span className="admin-topbar-edition">Student X&apos;Orb · Editorial</span>
        <div className="admin-profile-wrap" ref={profileRef}>
          <button
            type="button"
            className="admin-profile-trigger"
            aria-expanded={profileOpen}
            aria-controls="admin-profile-menu"
            onClick={() => setProfileOpen((open) => !open)}
          >
            <span className="admin-profile-avatar" aria-hidden="true"><UserCircleIcon /></span>
            <span className="admin-profile-name"><strong>Editorial account</strong><small>{roles.length ? roleLabel(roles[0]) : 'Verified workspace'}</small></span>
            <ChevronDownIcon className={`admin-profile-chevron${profileOpen ? ' is-open' : ''}`} aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="admin-profile-menu" id="admin-profile-menu" role="menu">
              <p className="admin-profile-menu-title">Verified access</p>
              <div className="admin-role-list">
                {roles.map((role) => <span className="admin-role-chip" key={role}>{roleLabel(role)}</span>)}
              </div>
              <button type="button" role="menuitem" className="admin-profile-signout" onClick={() => { setProfileOpen(false); onSignOut(); }}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function roleLabel(role: string) {
  return role.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function SidebarGlyph(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}><rect x="3.5" y="4" width="17" height="16" rx="1.5" /><path d="M9 4v16" /></svg>;
}
