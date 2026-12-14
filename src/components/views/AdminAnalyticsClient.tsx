'use client';

import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { BarChart } from '@/components/Charts';
import type { SessionUser } from '@/lib/auth';

export default function AdminAnalyticsClient({ user }: { user: SessionUser }) {
  const [filters, setFilters] = useState({ from: '', to: '', election_id: '0', department_id: '0', class_group: '', status: '' });
  const [data, setData] = useState<any>(null);

  function load(f = filters) {
    const sp = new URLSearchParams(f);
    fetch(`/api/analytics?${sp.toString()}`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setData(res.data); });
  }

  useEffect(() => {
    load(filters);
  }, []);

  const elRows = data?.electionRows || [];
  const deptRows = data?.deptTurnout || [];
  const classRows = data?.classTurnout || [];
  const candPerf = data?.candPerf || [];
  const allElections = data?.allElections || [];
  const departments = data?.departments || [];

  const totalElig = elRows.reduce((s: number, r: any) => s + Number(r.eligible_count), 0);
  const totalPart = elRows.reduce((s: number, r: any) => s + Number(r.part_count), 0);
  const avgTurnout = totalElig > 0 ? ((totalPart / totalElig) * 100).toFixed(1) : '0.0';
  const completedCount = elRows.filter((r: any) => r.status === 'completed').length;

  const exportUrl = `/api/export?scope=analytics&election_id=${filters.election_id}&department_id=${filters.department_id}&status=${encodeURIComponent(filters.status)}`;

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics &amp; Report Generation</h1>
          <p className="card-subtitle">Privacy-preserving institutional turnout, demographic participation, and exportable reports.</p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={16} /> Print / Save PDF</button>
          <a href={exportUrl} className="btn btn-primary"><Download size={16} /> Export CSV</a>
        </div>
      </div>

      <div className="card no-print" style={{ marginBottom: '1.25rem', padding: '1rem 1.25rem' }}>
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', alignItems: 'end' }}>
          <div className="form-group" style={{ margin: 0 }}><label className="form-label">From Date</label><input className="form-control" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></div>
          <div className="form-group" style={{ margin: 0 }}><label className="form-label">To Date</label><input className="form-control" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Election</label>
            <select className="form-select" value={filters.election_id} onChange={(e) => setFilters({ ...filters, election_id: e.target.value })}>
              <option value="0">All Elections</option>
              {allElections.map((ae: any) => <option key={ae.id} value={ae.id}>{ae.election_code}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Department</label>
            <select className="form-select" value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}>
              <option value="0">All Departments</option>
              {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ margin: 0 }}><label className="form-label">Class / Group</label><input className="form-control" value={filters.class_group} onChange={(e) => setFilters({ ...filters, class_group: e.target.value })} placeholder="e.g. CS-2026" /></div>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Status</label>
            <select className="form-select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">All</option>
              {['active', 'scheduled', 'paused', 'completed', 'draft'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-primary" onClick={() => load(filters)}>Filter</button>
            <button type="button" className="btn btn-outline" onClick={() => {
              const reset = { from: '', to: '', election_id: '0', department_id: '0', class_group: '', status: '' };
              setFilters(reset);
              load(reset);
            }}>Reset</button>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-label">Filtered Elections</div><div className="stat-value">{elRows.length}</div></div>
        <div className="stat-card"><div className="stat-label">Total Participations</div><div className="stat-value">{totalPart}</div></div>
        <div className="stat-card"><div className="stat-label">Average Turnout</div><div className="stat-value">{avgTurnout}%</div></div>
        <div className="stat-card"><div className="stat-label">Completed Elections</div><div className="stat-value">{completedCount}</div></div>
      </div>

      <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Election-Wise Turnout (%)</h2>
          <BarChart
            labels={elRows.map((r: any) => r.election_code)}
            datasets={[{
              label: 'Turnout %',
              data: elRows.map((r: any) => (Number(r.eligible_count) > 0 ? Number(((Number(r.part_count) / Number(r.eligible_count)) * 100).toFixed(1)) : 0)),
              backgroundColor: '#4F46E5',
              borderRadius: 6,
            }]}
          />
        </div>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Department-Wise Turnout</h2>
          <BarChart
            labels={deptRows.map((d: any) => d.dept_name)}
            datasets={[
              { label: 'Voters', data: deptRows.map((d: any) => Number(d.total_voters)), backgroundColor: '#CBD5E1', borderRadius: 6 },
              { label: 'Votes Cast', data: deptRows.map((d: any) => Number(d.total_votes)), backgroundColor: '#3B82F6', borderRadius: 6 },
            ]}
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Class / Cohort Participation</h2>
          <div className="table-responsive">
            <table className="table">
              <thead><tr><th>Class / Group</th><th>Voters</th><th>Participations</th></tr></thead>
              <tbody>
                {classRows.map((ct: any) => (
                  <tr key={ct.class_label}><td><strong>{ct.class_label}</strong></td><td>{ct.voters}</td><td>{ct.votes}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Published Candidate Performance</h2>
          <div className="table-responsive">
            <table className="table">
              <thead><tr><th>Election</th><th>Candidate</th><th>Votes</th><th>Share</th></tr></thead>
              <tbody>
                {candPerf.map((cp: any, idx: number) => (
                  <tr key={idx}>
                    <td><code>{cp.election_code}</code></td>
                    <td><strong>{cp.full_name}</strong> {Number(cp.is_winner) === 1 ? <span className="badge badge-success">Winner</span> : null}</td>
                    <td>{cp.vote_count}</td>
                    <td>{cp.vote_percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
