'use client';

import React, { useEffect, useState } from 'react';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import type { SessionUser } from '@/lib/auth';

export function AdminAuditLogsClient({ user }: { user: SessionUser }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [actionTypes, setActionTypes] = useState<string[]>([]);
  const [actionFilter, setActionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  function load() {
    const sp = new URLSearchParams();
    if (actionFilter) sp.set('action_type', actionFilter);
    if (statusFilter) sp.set('status', statusFilter);
    fetch(`/api/audit-logs?${sp.toString()}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setLogs(res.data.logs || []);
          setActionTypes(res.data.actionTypes || []);
        }
      });
  }

  useEffect(() => {
    load();
  }, [actionFilter, statusFilter]);

  const filtered = logs.filter((l) => !search || JSON.stringify(l).toLowerCase().includes(search.toLowerCase()));

  return (
    <AppShell user={user} onSearch={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">System Audit Trail</h1>
          <p className="card-subtitle">
            Append-only administrative &amp; security log. Passwords, session secrets, biometric data, and ballot selections are never recorded.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ minWidth: 220 }}>
            <label className="form-label">Action Type</label>
            <select className="form-select" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
              <option value="">All Actions</option>
              {actionTypes.map((at) => <option key={at} value={at}>{at}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 150 }}>
            <label className="form-label">Status</label>
            <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All</option>
              {['success', 'warning', 'failure'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-outline" onClick={() => { setActionFilter(''); setStatusFilter(''); }}>Reset</button>
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr><th>Log ID</th><th>Timestamp</th><th>User</th><th>Action Type</th><th>Entity</th><th>IP</th><th>Details</th><th>Status</th></tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td>#{l.id}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(l.created_at)}</td>
                  <td>{l.full_name || 'Guest/System'}<br /><small style={{ color: 'var(--vc-muted)' }}>{l.user_code || ''}</small></td>
                  <td><code>{l.action_type}</code></td>
                  <td>{(l.entity_type || '—') + (l.entity_id ? ` #${l.entity_id}` : '')}</td>
                  <td><code>{l.ip_address || '—'}</code></td>
                  <td>{l.details || '—'}</td>
                  <td><span className={`badge ${statusBadgeClass(l.status)}`}>{l.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
