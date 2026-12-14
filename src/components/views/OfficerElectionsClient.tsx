'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export function OfficerElectionsClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [elections, setElections] = useState<any[]>([]);

  function load() {
    fetch('/api/dashboard').then((r) => r.json()).then((res) => { if (res.success) setElections(res.data.assigned || []); });
  }
  useEffect(() => { load(); }, []);

  async function act(id: number, action: string) {
    const res = await fetch('/api/elections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ election_id: id, action }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) { showToast(data.message || 'Action failed', 'error'); return; }
    showToast(data.message, 'success');
    load();
  }

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Assigned Elections</h1>
          <p className="card-subtitle">Manage permitted operations for elections assigned to your commission profile.</p>
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead><tr><th>Election</th><th>Schedule</th><th>Candidates</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {elections.map((el) => (
                <tr key={el.id}>
                  <td><strong>{el.title}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{el.election_code}</small></td>
                  <td style={{ fontSize: '0.82rem' }}>{formatDateTime(el.start_at)} – {formatDateTime(el.end_at)}</td>
                  <td>{el.cand_count}</td>
                  <td><span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span></td>
                  <td style={{ display: 'flex', gap: '0.4rem' }}>
                    <Link href={`/officer/monitoring?election_id=${el.id}`} className="btn btn-outline btn-sm">Monitor</Link>
                    {Number(el.can_pause_election) === 1 && el.status === 'active' ? (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => act(el.id, 'pause')}>Pause</button>
                    ) : null}
                    {Number(el.can_pause_election) === 1 && el.status === 'paused' ? (
                      <button type="button" className="btn btn-success btn-sm" onClick={() => act(el.id, 'resume')}>Resume</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
