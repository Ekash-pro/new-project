'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import type { SessionUser } from '@/lib/auth';

export default function CandidateDashboardClient({ user }: { user: SessionUser }) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch('/api/dashboard').then((r) => r.json()).then((res) => { if (res.success) setData(res.data); });
  }, []);

  const cand = data?.candidate;
  const elections = data?.assignedElections || [];

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Candidate Portal</h1>
          <p className="card-subtitle">Manage your official biography, manifesto, and assigned elections.</p>
        </div>
        <Link href="/candidate/profile" className="btn btn-primary">Edit Candidate Profile</Link>
      </div>

      {!cand ? (
        <div className="card empty-state">
          <h3>{data ? 'Candidate Profile Pending Linkage' : 'Loading Candidate Portal...'}</h3>
          <p>Contact an administrator if your candidate profile is not linked yet.</p>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Approval Status</div>
              <div className="stat-value" style={{ fontSize: '1.35rem' }}>
                <span className={`badge ${statusBadgeClass(cand.approval_status)}`}>{cand.approval_status}</span>
              </div>
              <div className="stat-meta">Candidate ID: <code>{cand.candidate_code}</code></div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Nominated Position</div>
              <div className="stat-value" style={{ fontSize: '1.15rem' }}>{cand.position_title}</div>
              <div className="stat-meta">{cand.dept_name || 'General'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Assigned Elections</div>
              <div className="stat-value">{elections.length}</div>
              <div className="stat-meta">Active, scheduled &amp; historical</div>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '1rem' }}>Assigned Elections</h2>
            <div className="table-responsive">
              <table className="table">
                <thead><tr><th>Election</th><th>Position</th><th>Schedule</th><th>Status</th><th>Results</th></tr></thead>
                <tbody>
                  {elections.map((el: any) => (
                    <tr key={el.id}>
                      <td><strong>{el.title}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{el.election_code}</small></td>
                      <td>{el.position_label || cand.position_title}</td>
                      <td style={{ fontSize: '0.82rem' }}>{formatDateTime(el.start_at)} – {formatDateTime(el.end_at)}</td>
                      <td><span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span></td>
                      <td>
                        {Number(el.results_published) === 1 ? (
                          <Link href={`/candidate/results?election_id=${el.id}`} className="btn btn-outline btn-sm">View Results</Link>
                        ) : (
                          <span style={{ color: 'var(--vc-muted)', fontSize: '0.82rem' }}>Pending</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
