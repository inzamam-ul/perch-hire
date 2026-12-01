'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

const navigation = [
  { href: '/', label: 'Overview', icon: 'overview' },
  { href: '/jobs', label: 'Jobs', icon: 'jobs' },
  { href: '/cvs', label: 'CV library', icon: 'cvs' },
  { href: '/shortlist', label: 'Shortlist', icon: 'shortlist' },
  { href: '/compare', label: 'Compare', icon: 'compare' },
  { href: '/analytics', label: 'Analytics', icon: 'analytics' },
] as const;

function NavigationIcon({ name }: { name: (typeof navigation)[number]['icon'] }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'overview' && <><path d="m3.5 10 8.5-6.5 8.5 6.5" /><path d="M5.5 9v11h13V9M9.5 20v-6h5v6" /></>}
      {name === 'jobs' && <><rect x="3.5" y="7" width="17" height="13" rx="2" /><path d="M8.5 7V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2M3.5 12h17M10 12v2h4v-2" /></>}
      {name === 'cvs' && <><path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" /><path d="M14 3.5V8h4M9 12h6M9 16h6" /></>}
      {name === 'shortlist' && <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9z" />}
      {name === 'compare' && <><rect x="3.5" y="5" width="7" height="14" rx="1.5" /><rect x="13.5" y="5" width="7" height="14" rx="1.5" /></>}
      {name === 'analytics' && <><path d="M4.5 19.5v-6" /><path d="M10 19.5V6.5" /><path d="M15.5 19.5v-9" /><path d="M21 19.5H3" /></>}
    </svg>
  );
}

function isActiveRoute(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`) || (href === '/cvs' && pathname.startsWith('/candidates/'));
}

export function AppSidebar({ recruiterName = 'Recruiter', recruiterEmail = '' }: { recruiterName?: string; recruiterEmail?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    setLogoutError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Sign out failed (${response.status})`);
      router.replace('/login');
      router.refresh();
    } catch (error) {
      setLogoutError((error as Error).message);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <aside className="sidebar">
      <Link href="/" className="brand" aria-label="PerchHire home">
        <span className="brand-mark" aria-hidden="true">P</span>
        <span className="brand-copy"><strong>PerchHire</strong><small>Hiring workspace</small></span>
      </Link>
      <p className="nav-section-label">Workspace</p>
      <nav className="nav-list" aria-label="Primary navigation">
        {navigation.map((item) => {
          const active = isActiveRoute(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item${active ? ' active' : ''}`}
              aria-current={active ? 'page' : undefined}
              title={item.label}
            >
              <NavigationIcon name={item.icon} />
              <span className="nav-label">{item.label}</span>
              {active && <span className="nav-active-mark" aria-hidden="true" />}
            </Link>
          );
        })}
        <button type="button" className="nav-item mobile-signout" onClick={signOut} disabled={signingOut} title="Sign out">
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 17l5-5-5-5M15 12H3M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
          </svg>
          <span className="nav-label">{signingOut ? 'Signing out' : 'Sign out'}</span>
        </button>
        {logoutError && <p className="mobile-logout-error" role="alert">{logoutError}</p>}
      </nav>
      <div className="sidebar-footer">
        <div className="avatar" title={recruiterName}>{recruiterName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
        <div className="sidebar-profile-copy" title={recruiterEmail || recruiterName}>
          <strong>{recruiterName}</strong>
          <span>{recruiterEmail || 'Recruiter account'}</span>
          {logoutError && <span className="sidebar-logout-error" role="alert">{logoutError}</span>}
        </div>
        <button type="button" className="sidebar-logout" onClick={signOut} disabled={signingOut} title="Sign out" aria-label="Sign out">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 17l5-5-5-5M15 12H3M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
          </svg>
          <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
        </button>
      </div>
    </aside>
  );
}
