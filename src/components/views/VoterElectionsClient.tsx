'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import type { SessionUser } from '@/lib/auth';

export function VoterElectionsClient({ user }: { user: SessionUser }) {
  const [elections, setElections] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/voting').then((r) => r.json()).then((res) => { if (res.success) setElections(res.data.elections || []); });
  }, []);

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Eligible Elections</h1>
          <p className="card-subtitle">Open an active election to inspect candidate manifestos and cast your secure ballot.</p>
        </div>
      </div>

      <div className="candidates-grid">
        {elections.map((el) => (
          <div key={el.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <small style={{ color: 'var(--vc-muted)', fontWeight: 600 }}>{el.election_code}</small>
              <span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span>
            </div>
            <h3 style={{ margin: 0 }}>{el.title}</h3>
            <p style={{ margin: 0, color: 'var(--vc-muted)', fontSize: '0.88rem' }}>{el.description || 'Institutional ballot.'}</p>
            <div style={{ fontSize: '0.8rem', color: 'var(--vc-muted)' }}>
              <div>Opens: {formatDateTime(el.start_at)}</div>
              <div>Closes: {formatDateTime(el.end_at)}</div>
              <div>Max Selections: <strong>{el.max_selections}</strong></div>
            </div>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              {el.receipt_code ? (
                <Link href={`/voter/confirmation?election_id=${el.id}`} className="btn btn-success btn-block">Ballot Cast — View Receipt</Link>
              ) : el.status === 'active' ? (
                <Link href={`/voter/ballot?election_id=${el.id}`} className="btn btn-primary btn-block">Proceed to Ballot</Link>
              ) : Number(el.results_published) === 1 ? (
                <Link href={`/voter/results?election_id=${el.id}`} className="btn btn-outline btn-block">View Published Results</Link>
              ) : (
                <button type="button" className="btn btn-outline btn-block" disabled>Voting Unavailable</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
