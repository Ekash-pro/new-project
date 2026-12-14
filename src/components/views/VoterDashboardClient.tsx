'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Inbox, Vote } from 'lucide-react';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import type { SessionUser } from '@/lib/auth';

export default function VoterDashboardClient({ user }: { user: SessionUser }) {
  const [elections, setElections] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/dashboard').then((r) => r.json()).then((res) => { if (res.success) setElections(res.data.elections || []); });
  }, []);

  const activePending = elections.filter((el) => el.status === 'active' && !el.receipt_code);
  const votedCount = elections.filter((el) => Boolean(el.receipt_code)).length;
  const publishedCount = elections.filter((el) => Number(el.results_published) === 1).length;

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user.full_name}</h1>
          <p className="card-subtitle">Voter ID: <code>{user.user_code}</code> &middot; {user.department_name || 'General'}</p>
        </div>
        <Link href="/voter/elections" className="btn btn-primary"><Vote size={16} /> View Eligible Elections</Link>
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-label">Eligible Elections</div><div className="stat-value">{elections.length}</div><div className="stat-meta">Assigned to your voter profile</div></div>
        <div className="stat-card"><div className="stat-label">Action Required</div><div className="stat-value" style={{ color: 'var(--vc-indigo)' }}>{activePending.length}</div><div className="stat-meta">Active ballots awaiting your vote</div></div>
        <div className="stat-card"><div className="stat-label">Ballots Cast</div><div className="stat-value" style={{ color: 'var(--vc-success)' }}>{votedCount}</div><div className="stat-meta">Verified participation receipts</div></div>
        <div className="stat-card"><div className="stat-label">Published Results</div><div className="stat-value">{publishedCount}</div><div className="stat-meta">Available to inspect</div></div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Your Elections</h2>
          <Link href="/voter/results" className="btn btn-outline btn-sm">Results Portal</Link>
        </div>

        {elections.length === 0 ? (
          <div className="empty-state">
            <div className="icon-box"><Inbox size={24} /></div>
            <h3>No Elections Assigned Yet</h3>
            <p>You will see eligible elections here once published by your institution.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.9rem' }}>
            {elections.map((el) => (
              <div key={el.id} style={{ padding: '1.1rem', border: '1px solid var(--vc-border)', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span>
                    {el.receipt_code ? <span className="badge badge-success">Voted</span> : null}
                    <small style={{ color: 'var(--vc-muted)' }}>{el.election_code}</small>
                  </div>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--vc-navy)' }}>{el.title}</strong>
                  <div style={{ fontSize: '0.84rem', color: 'var(--vc-muted)' }}>
                    Window: {formatDateTime(el.start_at)} – {formatDateTime(el.end_at)} &middot; {el.cand_count} candidate(s)
                  </div>
                </div>
                <div>
                  {el.receipt_code ? (
                    <Link href={`/voter/confirmation?election_id=${el.id}`} className="btn btn-outline btn-sm">View Receipt</Link>
                  ) : el.status === 'active' ? (
                    <Link href={`/voter/ballot?election_id=${el.id}`} className="btn btn-primary">Open Ballot</Link>
                  ) : Number(el.results_published) === 1 ? (
                    <Link href={`/voter/results?election_id=${el.id}`} className="btn btn-outline btn-sm">View Results</Link>
                  ) : (
                    <span className="btn btn-outline btn-sm" style={{ opacity: 0.65, cursor: 'default' }}>Not Open</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
