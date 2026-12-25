import Link from 'next/link';
import type { ComponentType, SVGProps } from 'react';
import { useRouter } from 'next/router';
import {
  ArrowRightOnRectangleIcon,
  Bars3BottomLeftIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ClockIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  HomeIcon,
  MagnifyingGlassIcon,
  PhotoIcon,
  PlusIcon,
  RectangleGroupIcon,
  ShieldCheckIcon,
  SwatchIcon,
  TagIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { ANALYTICS_ROLES, ARTICLE_AUTHORING_ROLES, ARTICLE_DELETE_ROLES, ARTICLE_EDITOR_ROLES, ARTICLE_PUBLISH_ROLES, ARTICLE_REVIEW_ROLES } from '../utils/articlePermissions';

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

type MenuItem = {
  label: string;
  href?: string;
  icon: IconComponent;
  roles?: readonly string[];
  comingSoon?: boolean;
  action?: 'signout';
};

type MenuGroup = {
  label: string;
  items: MenuItem[];
};

const menuGroups: MenuGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin', icon: HomeIcon },
      { label: 'Analytics', href: '/admin/analytics', icon: ChartBarIcon, roles: ANALYTICS_ROLES },
    ],
  },
  {
    label: 'Editorial',
    items: [
      { label: 'All Articles', href: '/admin/articles', icon: DocumentTextIcon, roles: ARTICLE_AUTHORING_ROLES },
      { label: 'New Article', href: '/admin/articles/new', icon: PlusIcon, roles: ARTICLE_AUTHORING_ROLES },
      { label: 'Drafts', href: '/admin/articles?status=draft', icon: ClockIcon, roles: ARTICLE_AUTHORING_ROLES },
      { label: 'Review Queue', href: '/admin/articles?status=in_review', icon: CheckCircleIcon, roles: ARTICLE_REVIEW_ROLES },
      { label: 'Scheduled', href: '/admin/articles?status=scheduled', icon: CalendarDaysIcon, roles: ARTICLE_PUBLISH_ROLES },
      { label: 'Published', href: '/admin/articles?status=published', icon: GlobeAltIcon, roles: ARTICLE_AUTHORING_ROLES },
    ],
  },
  {
    label: 'Content',
    items: [
      { label: 'Media Library', icon: PhotoIcon, roles: ARTICLE_EDITOR_ROLES, comingSoon: true },
      { label: 'Categories', icon: TagIcon, roles: ARTICLE_EDITOR_ROLES, comingSoon: true },
      { label: 'Tags', icon: TagIcon, roles: ARTICLE_EDITOR_ROLES, comingSoon: true },
      { label: 'Authors', icon: UserCircleIcon, roles: ARTICLE_EDITOR_ROLES, comingSoon: true },
    ],
  },
  {
    label: 'Audience',
    items: [
      { label: 'Newsletter', icon: EnvelopeIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
      { label: 'Comments', icon: ChatBubbleLeftRightIcon, roles: ['SUPER_ADMIN', 'ADMINISTRATOR', 'MODERATOR'], comingSoon: true },
    ],
  },
  {
    label: 'Website',
    items: [
      { label: 'Pages', icon: RectangleGroupIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
      { label: 'Homepage Manager', icon: HomeIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
      { label: 'SEO Settings', icon: MagnifyingGlassIcon, roles: ['SUPER_ADMIN', 'ADMINISTRATOR', 'EDITOR_IN_CHIEF'], comingSoon: true },
      { label: 'Navigation', icon: Bars3BottomLeftIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
      { label: 'Branding', icon: SwatchIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Team & Permissions', icon: ShieldCheckIcon, roles: ['SUPER_ADMIN'], comingSoon: true },
      { label: 'Activity Logs', icon: DocumentTextIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
      { label: 'Settings', icon: Cog6ToothIcon, roles: ARTICLE_DELETE_ROLES, comingSoon: true },
    ],
  },
  {
    label: 'Account',
    items: [
      { label: 'Profile', icon: UserCircleIcon, comingSoon: true },
      { label: 'Sign Out', icon: ArrowRightOnRectangleIcon, action: 'signout' },
    ],
  },
];

type Props = {
  roles: string[];
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
  onSignOut: () => void;
};

export default function AdminSidebar({
  roles,
  collapsed,
  mobileOpen,
  onToggleCollapsed,
  onNavigate,
  onSignOut,
}: Props) {
  const router = useRouter();
  const isCollapsed = collapsed && !mobileOpen;
  const visibleGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.some((role) => roles.includes(role))),
    }))
    .filter((group) => group.items.length > 0);

  const isActive = (href: string) => {
    if (href === '/admin') return router.asPath === '/admin';
    const [pathname, fragment] = href.split('#');
    if (fragment) return router.asPath === href;
    const hrefPath = pathname.split('?')[0];
    return router.pathname === hrefPath || router.pathname.startsWith(`${hrefPath}/`);
  };

  return (
    <aside className={`admin-sidebar${isCollapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`} aria-label="Admin navigation">
      <div className="admin-sidebar-brand-row">
        <Link href="/admin" className="admin-sidebar-brand" onClick={onNavigate} aria-label="Student X'Orb CMS dashboard">
          <span className="admin-brand-mark" aria-hidden="true">X</span>
          {!isCollapsed && <span className="admin-brand-wordmark">Student X&apos;Orb <small>EDITORIAL CMS</small></span>}
        </Link>
        <button type="button" className="admin-sidebar-collapse" onClick={onToggleCollapsed} aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {isCollapsed ? <SidebarExpandIcon aria-hidden="true" /> : <SidebarCollapseIcon aria-hidden="true" />}
        </button>
      </div>

      <nav className="admin-sidebar-nav">
        {visibleGroups.map((group) => (
          <section className="admin-nav-group" key={group.label} aria-label={group.label}>
            {!isCollapsed && <h2 className="admin-nav-group-title">{group.label}</h2>}
            <ul>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    {item.action === 'signout' ? (
                      <button type="button" className="admin-nav-item" onClick={() => { onNavigate(); onSignOut(); }} title={isCollapsed ? item.label : undefined}>
                        <Icon aria-hidden="true" />
                        {!isCollapsed && <span className="admin-nav-label">{item.label}</span>}
                        {isCollapsed && <span className="admin-visually-hidden">{item.label}</span>}
                      </button>
                    ) : item.comingSoon ? (
                      <div className="admin-nav-item is-disabled" title={`${item.label} — coming soon`} aria-disabled="true">
                        <Icon aria-hidden="true" />
                        {!isCollapsed && <><span className="admin-nav-label">{item.label}</span><span className="admin-coming-soon">Soon</span></>}
                        {isCollapsed && <span className="admin-visually-hidden">{item.label} — coming soon</span>}
                      </div>
                    ) : (
                      <Link
                        href={item.href || '/admin'}
                        className={`admin-nav-item${isActive(item.href || '') ? ' is-active' : ''}`}
                        onClick={onNavigate}
                        aria-current={isActive(item.href || '') ? 'page' : undefined}
                        title={isCollapsed ? item.label : undefined}
                      >
                        <Icon aria-hidden="true" />
                        {!isCollapsed && <span className="admin-nav-label">{item.label}</span>}
                        {isCollapsed && <span className="admin-visually-hidden">{item.label}</span>}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="admin-sidebar-footer">{!isCollapsed && <span>Student X&apos;Orb · Editorial desk</span>}</div>
    </aside>
  );
}

function SidebarCollapseIcon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}><rect x="3.5" y="4" width="17" height="16" rx="1.5" /><path d="M9 4v16M14 9l-3 3 3 3" /></svg>;
}

function SidebarExpandIcon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}><rect x="3.5" y="4" width="17" height="16" rx="1.5" /><path d="M9 4v16m2-7 3 3-3 3" /></svg>;
}
