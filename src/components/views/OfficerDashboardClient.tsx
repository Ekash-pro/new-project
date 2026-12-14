'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import type { SessionUser } from '@/lib/auth';

export default function OfficerDashboardClient({ user }: { user: SessionUser }) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch('/api/dashboard').then((r) => r.json()).then((res) => { if (res.success) setData(res.data); });
  }, []);

  const assigned = data?.assigned || [];
  const activeCount = assigned.filter((e: any) => e.status === 'active').length;

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Election Officer Dashboard</h1>
          <p className="card-subtitle">Monitor assigned elections, verify voter eligibility, and supervise live turnout.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <Link href="/officer/voters" className="btn btn-outline">Verify Voters</Link>
          <Link href="/officer/monitoring" className="btn btn-primary">Live Monitoring</Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-label">Assigned Elections</div><div className="stat-value">{assigned.length}</div></div>
        <div className="stat-card"><div className="stat-label">Active Now</div><div className="stat-value" style={{ color: 'var(--vc-success)' }}>{activeCount}</div></div>
        <div className="stat-card"><div className="stat-label">Voters Awaiting Verification</div><div className="stat-value" style={{ color: 'var(--vc-warning)' }}>{data?.pendingVoters ?? 0}</div></div>
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '1rem' }}>Assigned Elections</h2>
        {assigned.length === 0 ? (
          <p style={{ color: 'var(--vc-muted)' }}>No elections have been assigned to you yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead><tr><th>Election</th><th>Schedule</th><th>Turnout</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {assigned.map((el: any) => {
                  const elig = Number(el.eligible_count);
                  const part = Number(el.part_count);
                  const pct = elig > 0 ? ((part / elig) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={el.id}>
                      <td><strong>{el.title}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{el.election_code}</small></td>
                      <td style={{ fontSize: '0.82rem' }}>{formatDateTime(el.start_at)} – {formatDateTime(el.end_at)}</td>
                      <td>{part} / {elig} ({pct}%)</td>
                      <td><span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span></td>
                      <td><Link href={`/officer/monitoring?election_id=${el.id}`} className="btn btn-outline btn-sm">Monitor</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
