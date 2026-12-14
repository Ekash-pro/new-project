'use client';

import React, { useEffect, useState } from 'react';
import { BellOff, CheckCheck } from 'lucide-react';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function NotificationsView({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [typeFilter, setTypeFilter] = useState('');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);

  function load(type = typeFilter) {
    fetch(`/api/notifications${type ? `?type=${encodeURIComponent(type)}` : ''}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setNotifications(res.data.notifications || []);
          setRules(res.data.rules || []);
        }
      });
  }

  useEffect(() => {
    load(typeFilter);
  }, [typeFilter]);

  async function postAction(payload: any) {
    const res = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Action failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    load(typeFilter);
  }

  const filterChips = [
    { k: '', lbl: 'All' },
    { k: 'election_started', lbl: 'Election Started' },
    { k: 'election_ending_soon', lbl: 'Ending Soon' },
    { k: 'low_turnout', lbl: 'Low Turnout' },
    { k: 'results_published', lbl: 'Results Published' },
    { k: 'candidate_approved', lbl: 'Candidate Updates' },
  ];

  return (
    <AppShell user={user}>
      {user.role_slug === 'admin' && rules.length > 0 ? (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Automated Alert Rules &amp; Thresholds</h2>
              <p className="card-subtitle">Configure deduplicated alerts triggered by lifecycle events or <code>database/cron_alerts.mjs</code>.</p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => postAction({ action: 'run_alerts' })}>
              Run Alert Sweep Now
            </button>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead><tr><th>Rule</th><th>Threshold</th><th>In-App</th><th>Email (SMTP)</th></tr></thead>
              <tbody>
                {rules.map((r, idx) => (
                  <tr key={r.id}>
                    <td><strong>{r.rule_name}</strong><br /><small style={{ color: 'var(--vc-muted)' }}><code>{r.rule_key}</code></small></td>
                    <td style={{ width: 130 }}>
                      {r.threshold_value !== null ? (
                        <input
                          className="form-control"
                          type="number"
                          value={r.threshold_value}
                          onChange={(e) => {
                            const copy = [...rules];
                            copy[idx] = { ...r, threshold_value: e.target.value };
                            setRules(copy);
                          }}
                        />
                      ) : (
                        <span style={{ color: 'var(--vc-muted)' }}>Event-based</span>
                      )}
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(r.is_enabled)}
                        onChange={(e) => {
                          const copy = [...rules];
                          copy[idx] = { ...r, is_enabled: e.target.checked ? 1 : 0 };
                          setRules(copy);
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(r.email_enabled)}
                        onChange={(e) => {
                          const copy = [...rules];
                          copy[idx] = { ...r, email_enabled: e.target.checked ? 1 : 0 };
                          setRules(copy);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.85rem' }}>
            <button type="button" className="btn btn-primary" onClick={() => postAction({ action: 'save_rules', rules })}>
              Save Alert Rules
            </button>
          </div>
        </div>
      ) : null}

      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications Center</h1>
          <p className="card-subtitle">Election status updates, alerts, and official announcements.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => postAction({ action: 'mark_all_read' })}>
          <CheckCheck size={16} /> Mark All Read
        </button>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem', padding: '0.9rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {filterChips.map((c) => (
            <button
              key={c.k}
              type="button"
              onClick={() => setTypeFilter(c.k)}
              className={`btn btn-sm ${typeFilter === c.k ? 'btn-primary' : 'btn-outline'}`}
            >
              {c.lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {notifications.length === 0 ? (
          <div className="empty-state">
            <div className="icon-box"><BellOff size={24} /></div>
            <h3>You&apos;re all caught up</h3>
            <p>No notifications match this filter.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '1rem',
                  border: '1px solid var(--vc-border)',
                  borderRadius: 12,
                  background: Number(n.is_read) === 0 ? '#F8FAFF' : '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span className={`badge ${statusBadgeClass(n.severity)}`}>{String(n.type).replace(/_/g, ' ')}</span>
                    {Number(n.is_read) === 0 ? <span className="badge badge-info">Unread</span> : null}
                    <small style={{ color: 'var(--vc-muted)' }}>{formatDateTime(n.created_at)}</small>
                  </div>
                  <strong style={{ display: 'block', color: 'var(--vc-navy)' }}>{n.title}</strong>
                  <p style={{ margin: '0.25rem 0 0', color: 'var(--vc-muted)', fontSize: '0.9rem' }}>{n.message}</p>
                </div>
                {Number(n.is_read) === 0 ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => postAction({ action: 'mark_read', notification_id: n.id })}
                  >
                    Mark Read
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
