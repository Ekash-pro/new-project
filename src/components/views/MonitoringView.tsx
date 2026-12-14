'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { LineChart } from '@/components/Charts';
import type { SessionUser } from '@/lib/auth';

export default function MonitoringView({
  user,
  initialElectionId = 0,
}: {
  user: SessionUser;
  initialElectionId?: number;
}) {
  const [elections, setElections] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number>(initialElectionId);
  const [data, setData] = useState<any>(null);
  const [remaining, setRemaining] = useState<number>(0);

  useEffect(() => {
    fetch('/api/monitoring')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          const list = res.data.elections || [];
          setElections(list);
          if (!selectedId && list.length) {
            setSelectedId(Number(list[0].id));
          }
        }
      });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const poll = () => {
      fetch(`/api/monitoring?election_id=${selectedId}`)
        .then((r) => r.json())
        .then((res) => {
          if (active && res.success) {
            setData(res.data);
            setRemaining(Number(res.data.election.seconds_remaining || 0));
          }
        })
        .catch(() => {});
    };
    poll();
    const pollTimer = setInterval(poll, 5000);
    const secTimer = setInterval(() => setRemaining((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => {
      active = false;
      clearInterval(pollTimer);
      clearInterval(secTimer);
    };
  }, [selectedId]);

  function fmtDur(secs: number) {
    if (secs <= 0) return 'Closed';
    const d = Math.floor(secs / 86400);
    const h = Math.floor((secs % 86400) / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }

  const trend = data?.trend || [];

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span className="live-dot" /> Real-Time Election Monitoring
          </h1>
          <p className="card-subtitle">
            Live turnout polling every 5 seconds. Candidate tallies remain sealed unless explicitly authorized.
          </p>
        </div>

        {elections.length > 0 ? (
          <select
            className="form-select"
            style={{ maxWidth: 420 }}
            value={selectedId}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            aria-label="Select election to monitor"
          >
            {elections.map((el) => (
              <option key={el.id} value={el.id}>
                {el.election_code} — {el.title} ({el.status})
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {!selectedId || !data ? (
        <div className="card empty-state">
          <h3>{elections.length ? 'Loading live monitoring telemetry...' : 'No Elections Available to Monitor'}</h3>
          <p>Create or assign an election to track live turnout.</p>
        </div>
      ) : (
        <>
          {data.metrics.low_turnout_warning ? (
            <div className="alert alert-warning">
              <AlertTriangle size={18} />
              <div>
                Low turnout warning: {data.metrics.turnout_pct}% is below the configured {data.election.low_turnout_threshold}% threshold.
              </div>
            </div>
          ) : null}

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Election Status</div>
              <div className="stat-value" style={{ fontSize: '1.35rem', textTransform: 'capitalize' }}>{data.election.status}</div>
              <div className="stat-meta">{data.election.code}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Eligible Voters</div>
              <div className="stat-value">{data.metrics.eligible}</div>
              <div className="stat-meta">Verified eligible roster</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Participated</div>
              <div className="stat-value">{data.metrics.participated}</div>
              <div className="stat-meta">{data.metrics.pending} yet to vote</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Turnout Percentage</div>
              <div className="stat-value">{data.metrics.turnout_pct}%</div>
              <div className="progress-bar-wrap">
                <div className="progress-bar-fill" style={{ width: `${Math.min(100, data.metrics.turnout_pct)}%` }} />
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Time Remaining</div>
              <div className="stat-value" style={{ fontSize: '1.35rem' }}>{fmtDur(remaining)}</div>
              <div className="stat-meta">Updated {data.server_time}</div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <div className="card-header">
              <div>
                <h2 className="card-title">{data.election.title}</h2>
                <p className="card-subtitle">Hourly ballot participation velocity</p>
              </div>
            </div>
            <LineChart
              labels={trend.length ? trend.map((t: any) => t.hour_bucket) : ['No ballots yet']}
              datasets={[
                {
                  label: 'Ballots Cast',
                  data: trend.length ? trend.map((t: any) => Number(t.votes)) : [0],
                  borderColor: '#4F46E5',
                  backgroundColor: 'rgba(79,70,229,0.12)',
                  fill: true,
                  tension: 0.35,
                },
              ]}
            />
          </div>

          {data.live_counts ? (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Authorized Live Candidate Count Preview</h2>
                <span className="badge badge-info">Admin Policy Enabled</span>
              </div>
              {data.live_counts.map((c: any) => (
                <div key={c.full_name} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.55rem 0', borderBottom: '1px solid var(--vc-border)' }}>
                  <strong>{c.full_name}</strong>
                  <span>{c.votes} vote(s)</span>
                </div>
              ))}
            </div>
          ) : null}
        </>
      )}
    </AppShell>
  );
}
