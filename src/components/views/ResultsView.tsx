'use client';

import React, { useEffect, useState } from 'react';
import { Award, Download, Printer } from 'lucide-react';
import AppShell, { formatDateTime } from '@/components/AppShell';
import { BarChart, DoughnutChart } from '@/components/Charts';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function ResultsView({
  user,
  initialElectionId = 0,
}: {
  user: SessionUser;
  initialElectionId?: number;
}) {
  const { showToast } = useToast();
  const [selectedId, setSelectedId] = useState(initialElectionId);
  const [payload, setPayload] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  function loadResults(eid: number) {
    setLoading(true);
    const qs = eid > 0 ? `?election_id=${eid}` : '';
    fetch(`/api/results${qs}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setPayload(res.data);
          if (res.data.selected && !selectedId) {
            setSelectedId(Number(res.data.selected.id));
          }
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadResults(selectedId);
  }, [selectedId]);

  async function publishResults(eid: number) {
    if (!confirm('Publishing finalizes the tally and locks results against modification. Continue?')) return;
    const res = await fetch('/api/elections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ election_id: eid, action: 'publish_results' }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Publish failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    loadResults(eid);
  }

  const elections = payload?.elections || [];
  const selected = payload?.selected || null;
  const results = payload?.results || [];
  const summary = payload?.summary || {};
  const isAdminOrOfficer = user.role_slug === 'admin' || user.role_slug === 'election_officer';
  const palette = ['#4F46E5', '#3B82F6', '#16A34A', '#F59E0B', '#0EA5E9', '#8B5CF6'];

  const winners = results.filter((r: any) => Number(r.is_winner) === 1);

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Election Results</h1>
          <p className="card-subtitle">Verified institutional tallies released according to official publication policy.</p>
        </div>
        {selected && Number(selected.results_published) === 1 ? (
          <div className="no-print" style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              <Printer size={16} /> Print Report
            </button>
            {isAdminOrOfficer ? (
              <a href={`/api/export?scope=results&election_id=${selected.id}`} className="btn btn-primary">
                <Download size={16} /> Export CSV
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="card">Loading results...</div>
      ) : elections.length === 0 ? (
        <div className="card empty-state">
          <div className="icon-box"><Award size={26} /></div>
          <h3>No Published Results Available Yet</h3>
          <p>Results appear here only after an election closes and official publication is authorized.</p>
        </div>
      ) : (
        <>
          <div className="card no-print" style={{ marginBottom: '1.25rem', padding: '0.95rem 1.25rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="form-label" htmlFor="resSelect" style={{ margin: 0 }}>Select Election:</label>
              <select
                id="resSelect"
                className="form-select"
                style={{ maxWidth: 460 }}
                value={selected?.id || ''}
                onChange={(e) => setSelectedId(Number(e.target.value))}
              >
                {elections.map((el: any) => (
                  <option key={el.id} value={el.id}>
                    {el.election_code} — {el.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selected && Number(selected.results_published) === 0 ? (
            <div className="card empty-state">
              <h3>Results Pending Official Publication</h3>
              <p>This election is <strong>{selected.status}</strong> and results have not been published yet.</p>
              {user.role_slug === 'admin' && selected.status === 'completed' ? (
                <button type="button" className="btn btn-success" onClick={() => publishResults(Number(selected.id))}>
                  Publish &amp; Lock Official Results Now
                </button>
              ) : null}
            </div>
          ) : selected ? (
            <>
              <div className="card" style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <span className="badge badge-success" style={{ marginBottom: '0.5rem' }}>Official Published Results</span>
                    <h2 style={{ margin: 0 }}>{selected.title}</h2>
                    <p className="card-subtitle">
                      {selected.election_code} &middot; Published {formatDateTime(selected.results_published_at)}
                    </p>
                  </div>
                  {winners.length > 0 ? (
                    <div style={{ background: 'var(--vc-success-soft)', border: '1px solid #86EFAC', borderRadius: 12, padding: '0.8rem 1.15rem' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#15803D' }}>Certified Winner</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#14532D' }}>
                        {winners.map((w: any) => w.full_name).join(', ')}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card"><div className="stat-label">Eligible Voters</div><div className="stat-value">{summary.eligible}</div></div>
                <div className="stat-card"><div className="stat-label">Valid Ballots</div><div className="stat-value">{summary.valid_ballots}</div></div>
                <div className="stat-card"><div className="stat-label">Turnout</div><div className="stat-value">{summary.turnout}%</div></div>
                <div className="stat-card"><div className="stat-label">Invalid / Rejected</div><div className="stat-value">{summary.invalid_ballots}</div></div>
              </div>

              <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
                <div className="card">
                  <h3 className="card-title" style={{ marginBottom: '1rem' }}>Vote Distribution (Bar Chart)</h3>
                  <BarChart
                    labels={results.map((r: any) => r.full_name)}
                    datasets={[{
                      label: 'Votes',
                      data: results.map((r: any) => Number(r.vote_count)),
                      backgroundColor: results.map((_: any, i: number) => palette[i % palette.length]),
                      borderRadius: 6,
                    }]}
                  />
                </div>
                <div className="card">
                  <h3 className="card-title" style={{ marginBottom: '1rem' }}>Vote Share (Doughnut)</h3>
                  <DoughnutChart
                    labels={results.map((r: any) => r.full_name)}
                    datasets={[{
                      data: results.map((r: any) => Number(r.vote_count)),
                      backgroundColor: results.map((_: any, i: number) => palette[i % palette.length]),
                      borderWidth: 2,
                    }]}
                  />
                </div>
              </div>

              <div className="card">
                <h3 className="card-title" style={{ marginBottom: '1rem' }}>Candidate-Wise Tally</h3>
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr><th>Rank</th><th>Candidate</th><th>Department</th><th>Votes</th><th>Share</th><th>Outcome</th></tr>
                    </thead>
                    <tbody>
                      {results.map((r: any) => (
                        <tr key={r.id}>
                          <td><strong>#{r.rank_order}</strong></td>
                          <td>
                            <strong>{r.full_name}</strong><br />
                            <small style={{ color: 'var(--vc-muted)' }}>{r.candidate_code} &middot; {r.position_title}</small>
                          </td>
                          <td>{r.dept_name || 'General'}</td>
                          <td><strong>{r.vote_count}</strong></td>
                          <td>{r.vote_percentage}%</td>
                          <td>
                            {Number(r.is_winner) === 1 ? (
                              <span className="badge badge-success">Winner</span>
                            ) : (
                              <span className="badge badge-neutral">Candidate</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </>
      )}
    </AppShell>
  );
}
