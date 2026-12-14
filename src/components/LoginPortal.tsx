'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import type { RoleSlug } from '@/lib/auth';

export interface LoginPortalConfig {
  role: RoleSlug | null;
  key: 'all' | 'voter' | 'candidate' | 'admin' | 'officer';
  title: string;
  subtitle: string;
  portalBadge: string;
  showcaseBadge: string;
  showcaseTitle: string;
  showcaseDesc: string;
  identifierPlaceholder: string;
  accentGradient?: string;
}

const PORTAL_TABS = [
  { key: 'all', label: 'All Portals', href: '/login' },
  { key: 'voter', label: 'User / Voter', href: '/voter/login' },
  { key: 'candidate', label: 'Candidate', href: '/candidate/login' },
  { key: 'admin', label: 'Admin', href: '/admin/login' },
  { key: 'officer', label: 'Officer', href: '/officer/login' },
];

const DEMO_ACCOUNTS: Array<{
  key: string;
  role: RoleSlug;
  label: string;
  badge: string;
  identifier: string;
}> = [
  { key: 'voter_1', role: 'voter', label: 'Demo Voter (Aarav)', badge: 'Voter', identifier: 'voter1@votechain.edu' },
  { key: 'voter_2', role: 'voter', label: 'Demo Voter 2 (Sofia)', badge: 'Voter', identifier: 'voter2@votechain.edu' },
  { key: 'candidate', role: 'candidate', label: 'Demo Candidate (Dr. Priya)', badge: 'Candidate', identifier: 'candidate1@votechain.edu' },
  { key: 'admin', role: 'admin', label: 'Demo Administrator', badge: 'Admin', identifier: 'admin@votechain.edu' },
  { key: 'election_officer', role: 'election_officer', label: 'Demo Election Officer', badge: 'Officer', identifier: 'officer@votechain.edu' },
];

export default function LoginPortal({ config }: { config: LoginPortalConfig }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const visibleDemos = DEMO_ACCOUNTS.filter(
    (d) => config.role === null || d.role === config.role
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, expectedRole: config.role }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Sign in failed.');
        return;
      }
      router.push(data.data.redirectUrl);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoKey: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoKey, expectedRole: config.role }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Demo sign in failed.');
        return;
      }
      router.push(data.data.redirectUrl);
      router.refresh();
    } catch {
      setError('Network error during demo login.');
    } finally {
      setLoading(false);
    }
  }

  const isLocal = process.env.NEXT_PUBLIC_APP_ENV !== 'production';

  return (
    <div className="auth-page">
      <section className="auth-showcase" style={config.accentGradient ? { background: config.accentGradient } : undefined}>
        <div>
          <Link href="/" className="brand" style={{ color: '#fff' }}>
            <img src="/images/logo.svg" alt="VoteChain" />
            <span>VoteChain</span>
          </Link>
        </div>

        <div style={{ maxWidth: 440 }}>
          <div className="badge badge-info" style={{ background: 'rgba(59,130,246,0.22)', color: '#BFDBFE', marginBottom: '1rem' }}>
            {config.showcaseBadge}
          </div>
          <h1 style={{ color: '#fff', fontSize: '2.15rem', marginBottom: '1rem' }}>{config.showcaseTitle}</h1>
          <p style={{ color: '#CBD5E1', fontSize: '0.98rem' }}>{config.showcaseDesc}</p>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#94A3B8' }}>
          Need help? Visit <Link href="/help" style={{ color: '#93C5FD' }}>Help &amp; Support</Link> or switch portals anytime.
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <Link href="/" style={{ fontSize: '0.85rem', color: 'var(--vc-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <ArrowLeft size={15} /> Home
            </Link>
            <span className="badge badge-neutral">{config.portalBadge}</span>
          </div>

          <nav className="portal-tabs" aria-label="Select login portal">
            {PORTAL_TABS.map((tab) => (
              <Link
                key={tab.key}
                href={tab.href}
                className={`portal-tab ${config.key === tab.key ? 'active' : ''}`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.3rem' }}>{config.title}</h2>
          <p style={{ color: 'var(--vc-muted)', fontSize: '0.88rem', marginBottom: '1.2rem' }}>{config.subtitle}</p>

          {error ? <div className="alert alert-danger" role="alert">{error}</div> : null}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="identifier">Email or Institutional ID</label>
              <input
                className="form-control"
                type="text"
                id="identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={config.identifierPlaceholder}
                required
                autoComplete="username"
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label className="form-label" htmlFor="loginPassword" style={{ margin: 0 }}>Password</label>
                <Link href="/forgot-password" style={{ fontSize: '0.82rem' }}>Forgot password?</Link>
              </div>
              <div className="password-wrap">
                <input
                  className="form-control"
                  type={showPass ? 'text' : 'password'}
                  id="loginPassword"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          {config.role === null || config.role === 'voter' ? (
            <p style={{ textAlign: 'center', margin: '1.15rem 0 0', fontSize: '0.88rem', color: 'var(--vc-muted)' }}>
              New eligible voter? <Link href="/register" style={{ fontWeight: 600 }}>Create voter account</Link>
            </p>
          ) : null}

          {isLocal ? (
            <div className="demo-login-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--vc-navy)' }}>One-Click Demo Login</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--vc-muted)' }}>Local Evaluation Mode</span>
              </div>
              <div className="demo-grid">
                {visibleDemos.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(d.key)}
                    className="btn btn-outline demo-btn"
                    title={d.identifier}
                  >
                    <span>{d.label}</span>
                    <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{d.badge}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
