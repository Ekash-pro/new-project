'use client';

import React, { useEffect, useState } from 'react';
import AppShell, { statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function OfficerVotersClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [voters, setVoters] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  function load() {
    fetch('/api/voters').then((r) => r.json()).then((res) => { if (res.success) setVoters(res.data.voters || []); });
  }
  useEffect(() => { load(); }, []);

  async function act(userId: number, action: string) {
    const res = await fetch('/api/voters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, action }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) { showToast(data.message || 'Action failed', 'error'); return; }
    showToast(data.message, 'success');
    load();
  }

  const filtered = voters.filter((v) => !search || `${v.full_name} ${v.email} ${v.user_code}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <AppShell user={user} onSearch={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Voter Eligibility Verification</h1>
          <p className="card-subtitle">Verify institutional voters and manage eligibility status.</p>
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead><tr><th>Voter ID</th><th>Full Name</th><th>Department / Class</th><th>Verification</th><th>Eligibility</th><th>Action</th></tr></thead>
            <tbody>
              {filtered.map((v) => (
                <tr key={v.id}>
                  <td><code>{v.user_code}</code></td>
                  <td><strong>{v.full_name}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{v.email}</small></td>
                  <td>{v.department_name || '—'} &middot; {v.class_group || '—'}</td>
                  <td><span className={`badge ${statusBadgeClass(v.verification_status)}`}>{v.verification_status}</span></td>
                  <td><span className={`badge ${statusBadgeClass(v.eligibility_status || 'pending_review')}`}>{v.eligibility_status || 'pending_review'}</span></td>
                  <td>
                    {v.verification_status !== 'verified' ? (
                      <button type="button" className="btn btn-success btn-sm" onClick={() => act(v.id, 'verify_and_activate')}>Verify</button>
                    ) : (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => act(v.id, 'toggle_eligibility')}>
                        {(v.eligibility_status || 'eligible') === 'eligible' ? 'Mark Ineligible' : 'Mark Eligible'}
                      </button>
                    )}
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
