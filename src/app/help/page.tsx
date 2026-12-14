import React from 'react';
import Link from 'next/link';
import { getCurrentUser, getSetting } from '@/lib/auth';
import AppShell from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function HelpPage() {
  const user = await getCurrentUser();
  const supportEmail = await getSetting('support_email', 'elections@votechain.edu');
  const institution = await getSetting('institution_name', 'VoteChain Institution');
  const timeoutMins = await getSetting('session_timeout_minutes', '45');

  const content = (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Help &amp; Support Center</h1>
          <p className="card-subtitle">Guides, troubleshooting, and governance policies for {institution}.</p>
        </div>
        <a href={`mailto:${supportEmail}`} className="btn btn-primary">Contact Election Helpdesk</a>
      </div>

      <div className="grid-3" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <h3 className="card-title">1. Voter Eligibility</h3>
          <p style={{ color: 'var(--vc-muted)', fontSize: '0.9rem' }}>
            Accounts must be verified and marked eligible for an election before the ballot opens. Contact your Election Officer if an eligible election is missing.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title">2. Ballot Privacy</h3>
          <p style={{ color: 'var(--vc-muted)', fontSize: '0.9rem' }}>
            Receipts confirm only participation. Candidate selections are written into anonymous ballot tables without any link to your User ID.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title">3. Results Release</h3>
          <p style={{ color: 'var(--vc-muted)', fontSize: '0.9rem' }}>
            Results are published strictly according to each election&apos;s configured policy (after close, scheduled release, or manual admin release).
          </p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Support Channels</h2>
        <p style={{ color: 'var(--vc-muted)', margin: 0 }}>
          Official Helpdesk Email: <strong>{supportEmail}</strong><br />
          Session Security Policy: Idle sessions expire automatically after <strong>{timeoutMins} minutes</strong>.
        </p>
      </div>
    </>
  );

  if (user) {
    return <AppShell user={user}>{content}</AppShell>;
  }

  return (
    <>
      <header className="landing-nav">
        <div className="container landing-nav-inner">
          <Link href="/" className="brand">
            <img src="/images/logo.svg" alt="VoteChain" />
            <span>VoteChain</span>
          </Link>
          <div className="nav-actions">
            <Link href="/login" className="btn btn-primary">Sign In</Link>
          </div>
        </div>
      </header>
      <main className="container" style={{ padding: '2.5rem 1.25rem' }}>{content}</main>
    </>
  );
}
