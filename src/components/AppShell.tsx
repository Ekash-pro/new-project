'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  FileSearch,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Settings,
  Shield,
  UserCheck,
  UserCog,
  Users,
  Vote,
} from 'lucide-react';
import type { RoleSlug, SessionUser } from '@/lib/auth';

interface NavEntry {
  section?: string;
  key?: string;
  label?: string;
  href?: string;
  icon?: React.ReactNode;
  badge?: number;
}

function getNavForRole(role: RoleSlug, unread: number): NavEntry[] {
  if (role === 'admin') {
    return [
      { section: 'Overview' },
      { key: 'dashboard', label: 'Overview', href: '/admin/dashboard', icon: <LayoutDashboard size={18} /> },
      { key: 'elections', label: 'Elections', href: '/admin/elections', icon: <Vote size={18} /> },
      { key: 'create-election', label: 'Create Election', href: '/admin/create-election', icon: <PlusCircle size={18} /> },
      { key: 'monitoring', label: 'Live Monitoring', href: '/admin/monitoring', icon: <Activity size={18} /> },
      { section: 'Directory' },
      { key: 'voters', label: 'Voters', href: '/admin/voters', icon: <Users size={18} /> },
      { key: 'candidates', label: 'Candidates', href: '/admin/candidates', icon: <UserCheck size={18} /> },
      { key: 'officers', label: 'Election Officers', href: '/admin/officers', icon: <Shield size={18} /> },
      { section: 'Intelligence & Governance' },
      { key: 'results', label: 'Results', href: '/admin/results', icon: <Award size={18} /> },
      { key: 'analytics', label: 'Analytics & Reports', href: '/admin/analytics', icon: <BarChart3 size={18} /> },
      { key: 'notifications', label: 'Notifications', href: '/admin/notifications', icon: <Bell size={18} />, badge: unread },
      { key: 'audit-logs', label: 'Audit Logs', href: '/admin/audit-logs', icon: <FileSearch size={18} /> },
      { key: 'settings', label: 'System Settings', href: '/admin/settings', icon: <Settings size={18} /> },
      { key: 'profile', label: 'My Profile', href: '/admin/profile', icon: <UserCog size={18} /> },
    ];
  }
  if (role === 'election_officer') {
    return [
      { section: 'Operations' },
      { key: 'dashboard', label: 'Officer Overview', href: '/officer/dashboard', icon: <LayoutDashboard size={18} /> },
      { key: 'elections', label: 'Assigned Elections', href: '/officer/elections', icon: <Vote size={18} /> },
      { key: 'voters', label: 'Voter Eligibility', href: '/officer/voters', icon: <Users size={18} /> },
      { key: 'monitoring', label: 'Live Monitoring', href: '/officer/monitoring', icon: <Activity size={18} /> },
      { key: 'results', label: 'Published Results', href: '/officer/results', icon: <Award size={18} /> },
      { key: 'notifications', label: 'Notifications', href: '/officer/notifications', icon: <Bell size={18} />, badge: unread },
      { key: 'profile', label: 'My Profile', href: '/officer/profile', icon: <UserCog size={18} /> },
    ];
  }
  if (role === 'candidate') {
    return [
      { section: 'Candidate Portal' },
      { key: 'dashboard', label: 'Candidate Overview', href: '/candidate/dashboard', icon: <LayoutDashboard size={18} /> },
      { key: 'elections', label: 'My Elections', href: '/candidate/elections', icon: <Vote size={18} /> },
      { key: 'results', label: 'Published Results', href: '/candidate/results', icon: <Award size={18} /> },
      { key: 'notifications', label: 'Announcements', href: '/candidate/notifications', icon: <Bell size={18} />, badge: unread },
      { key: 'profile', label: 'Candidate Profile', href: '/candidate/profile', icon: <UserCog size={18} /> },
    ];
  }
  return [
    { section: 'Voter Portal' },
    { key: 'dashboard', label: 'Voter Overview', href: '/voter/dashboard', icon: <LayoutDashboard size={18} /> },
    { key: 'elections', label: 'Eligible Elections', href: '/voter/elections', icon: <Vote size={18} /> },
    { key: 'results', label: 'Published Results', href: '/voter/results', icon: <Award size={18} /> },
    { key: 'notifications', label: 'Notifications', href: '/voter/notifications', icon: <Bell size={18} />, badge: unread },
    { key: 'profile', label: 'My Profile', href: '/voter/profile', icon: <UserCog size={18} /> },
  ];
}

export function statusBadgeClass(status: string): string {
  switch ((status || '').toLowerCase()) {
    case 'active':
    case 'approved':
    case 'verified':
    case 'eligible':
    case 'completed':
    case 'success':
    case 'published':
      return 'badge-success';
    case 'scheduled':
    case 'pending':
    case 'pending_review':
    case 'info':
      return 'badge-info';
    case 'paused':
    case 'warning':
    case 'unverified':
      return 'badge-warning';
    case 'rejected':
    case 'suspended':
    case 'ineligible':
    case 'failure':
    case 'withdrawn':
    case 'danger':
      return 'badge-danger';
    default:
      return 'badge-neutral';
  }
}

export function formatDateTime(dt?: string | null): string {
  if (!dt) return '—';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function AppShell({
  user,
  children,
  onSearch,
}: {
  user: SessionUser;
  children: React.ReactNode;
  onSearch?: (term: string) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success) setUnread(Number(d.data.unreadNotifications || 0));
      })
      .catch(() => {});
  }, [pathname]);

  async function handleLogout() {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    router.push(data?.data?.redirectUrl || '/login');
    router.refresh();
  }

  const navItems = getNavForRole(user.role_slug, unread);
  const rolePrefix =
    user.role_slug === 'admin'
      ? '/admin'
      : user.role_slug === 'election_officer'
      ? '/officer'
      : user.role_slug === 'candidate'
      ? '/candidate'
      : '/voter';

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <Link href={`${rolePrefix}/dashboard`} className="sidebar-brand">
            <img src="/images/logo.svg" alt="VoteChain" />
            <span>VoteChain</span>
          </Link>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, idx) =>
            item.section ? (
              <div key={idx} className="sidebar-label">
                {item.section}
              </div>
            ) : (
              <Link
                key={item.key}
                href={item.href!}
                onClick={() => setSidebarOpen(false)}
                className={`sidebar-link ${pathname === item.href ? 'active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? <span className="sidebar-badge">{item.badge}</span> : null}
              </Link>
            )
          )}
        </nav>

        <div className="sidebar-footer">
          <Link href="/help" className={`sidebar-link ${pathname === '/help' ? 'active' : ''}`}>
            <HelpCircle size={18} />
            <span>Help &amp; Support</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="sidebar-link"
            style={{ width: '100%', background: 'transparent', border: 'none', cursor: 'pointer', color: '#FCA5A5', textAlign: 'left' }}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="sidebar-toggle-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-search">
              <Search size={15} />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  onSearch?.(e.target.value);
                }}
                placeholder="Filter records..."
                aria-label="Filter current page"
              />
            </div>
          </div>

          <div className="topbar-right">
            <span className="topbar-date">
              {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </span>

            <Link href={`${rolePrefix}/notifications`} className="notif-btn" aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 ? <span className="notif-count">{unread}</span> : null}
            </Link>

            <Link href={`${rolePrefix}/profile`} className="user-chip" title="Account Profile">
              <span className="avatar-circle">
                {user.avatar_path ? (
                  <img src={user.avatar_path} alt={user.full_name} />
                ) : (
                  user.full_name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="user-chip-text" style={{ lineHeight: 1.2 }}>
                <strong style={{ display: 'block', fontSize: '0.82rem' }}>{user.full_name}</strong>
                <small style={{ color: 'var(--vc-muted)', fontSize: '0.72rem' }}>{user.role_name}</small>
              </span>
            </Link>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
