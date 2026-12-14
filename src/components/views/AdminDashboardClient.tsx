'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, CheckCircle2, Plus, TrendingUp, UserCheck, UserPlus, Users, Vote } from 'lucide-react';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import { BarChart, LineChart } from '@/components/Charts';
import type { SessionUser } from '@/lib/auth';

export default function AdminDashboardClient({ user }: { user: SessionUser }) {
  const [data, setData] = useState<any>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setData(res.data);
      });
  }, []);

  const stats = data?.stats || {};
  const turnoutSeries = data?.turnoutSeries || [];
  const deptSeries = data?.deptSeries || [];
  const activeList = data?.activeList || [];
  const upcomingList = data?.upcomingList || [];
  const recentActivity = (data?.recentActivity || []).filter((l: any) =>
    !search || JSON.stringify(l).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell user={user} onSearch={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administrative Overview</h1>
          <p className="card-subtitle">Real-time institutional voting governance, turnout metrics, and audit activity.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link href="/admin/create-election" className="btn btn-primary"><Plus size={16} /> Create Election</Link>
          <Link href="/admin/voters" className="btn btn-outline"><UserPlus size={16} /> Manage Voters</Link>
          <Link href="/admin/monitoring" className="btn btn-outline"><Activity size={16} /> Live Monitor</Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top"><span className="stat-label">Registered Voters</span><Users size={18} color="var(--vc-indigo)" /></div>
          <div className="stat-value">{stats.totalVoters ?? '—'}</div>
          <div className="stat-meta">Verified &amp; pending institutional voters</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span className="stat-label">Total Elections</span><Vote size={18} color="var(--vc-blue)" /></div>
          <div className="stat-value">{stats.totalElections ?? '—'}</div>
          <div className="stat-meta">{stats.activeElections ?? 0} active &middot; {stats.completedElections ?? 0} completed</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span className="stat-label">Active Elections</span><span className="live-dot" /></div>
          <div className="stat-value">{stats.activeElections ?? '—'}</div>
          <div className="stat-meta">Currently accepting ballots</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span className="stat-label">Completed Elections</span><CheckCircle2 size={18} color="var(--vc-success)" /></div>
          <div className="stat-value">{stats.completedElections ?? '—'}</div>
          <div className="stat-meta">Closed &amp; archived cycles</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span className="stat-label">Total Candidates</span><UserCheck size={18} color="var(--vc-warning)" /></div>
          <div className="stat-value">{stats.totalCandidates ?? '—'}</div>
          <div className="stat-meta">Across institutional nominations</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span className="stat-label">Overall Turnout</span><TrendingUp size={18} color="var(--vc-success)" /></div>
          <div className="stat-value">{stats.overallTurnout ?? 0}%</div>
          <div className="stat-meta">{stats.partTotal ?? 0} of {stats.eligTotal ?? 0} eligible assignments</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Election Participation Activity</h2>
              <p className="card-subtitle">Eligible vs. participated voters across recent elections</p>
            </div>
          </div>
          <BarChart
            labels={turnoutSeries.map((r: any) => r.election_code)}
            datasets={[
              { label: 'Eligible Voters', data: turnoutSeries.map((r: any) => Number(r.eligible)), backgroundColor: '#CBD5E1', borderRadius: 6 },
              { label: 'Ballots Cast', data: turnoutSeries.map((r: any) => Number(r.participated)), backgroundColor: '#4F46E5', borderRadius: 6 },
            ]}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Department Voter Participation</h2>
              <p className="card-subtitle">Registered voters and ballots cast per department</p>
            </div>
          </div>
          <LineChart
            labels={deptSeries.map((d: any) => d.name)}
            datasets={[
              { label: 'Registered Voters', data: deptSeries.map((d: any) => Number(d.voters)), borderColor: '#3B82F6', backgroundColor: 'rgba(59,130,246,0.12)', fill: true, tension: 0.35 },
              { label: 'Participations', data: deptSeries.map((d: any) => Number(d.participations)), borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,0.1)', fill: true, tension: 0.35 },
            ]}
          />
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Active Election Status</h2>
            <Link href="/admin/monitoring" className="btn btn-outline btn-sm">Open Monitor</Link>
          </div>
          {activeList.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.5rem' }}><p>No elections are currently active.</p></div>
          ) : (
            <div style={{ display: 'grid', gap: '0.9rem' }}>
              {activeList.map((el: any) => {
                const elig = Number(el.eligible);
                const part = Number(el.participated);
                const pct = elig > 0 ? Number(((part / elig) * 100).toFixed(1)) : 0;
                return (
                  <div key={el.id} style={{ padding: '1rem', border: '1px solid var(--vc-border)', borderRadius: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--vc-navy)' }}>{el.title}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--vc-muted)' }}>{el.election_code} &middot; Ends {formatDateTime(el.end_at)}</div>
                      </div>
                      <span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '0.35rem' }}>
                      <span>Turnout: <strong>{part}/{elig}</strong></span>
                      <strong>{pct}%</strong>
                    </div>
                    <div className="progress-bar-wrap"><div className="progress-bar-fill" style={{ width: `${Math.min(100, pct)}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Upcoming &amp; Draft Elections</h2>
            <Link href="/admin/elections" className="btn btn-outline btn-sm">View All</Link>
          </div>
          {upcomingList.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.5rem' }}><p>No upcoming or draft elections queued.</p></div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead><tr><th>Election</th><th>Starts</th><th>Candidates</th><th>Status</th></tr></thead>
                <tbody>
                  {upcomingList.map((up: any) => (
                    <tr key={up.id}>
                      <td><strong>{up.title}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{up.election_code}</small></td>
                      <td>{formatDateTime(up.start_at)}</td>
                      <td>{up.cand_count}</td>
                      <td><span className={`badge ${statusBadgeClass(up.status)}`}>{up.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Governance &amp; Audit Activity</h2>
            <p className="card-subtitle">Latest append-only events recorded across VoteChain</p>
          </div>
          <Link href="/admin/audit-logs" className="btn btn-outline btn-sm">Full Audit Trail</Link>
        </div>
        <div className="table-responsive">
          <table className="table">
            <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Details</th><th>Status</th></tr></thead>
            <tbody>
              {recentActivity.map((log: any) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.created_at)}</td>
                  <td>{log.full_name || 'System'}</td>
                  <td><code>{log.action_type}</code></td>
                  <td>{log.details || '—'}</td>
                  <td><span className={`badge ${statusBadgeClass(log.status)}`}>{log.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
