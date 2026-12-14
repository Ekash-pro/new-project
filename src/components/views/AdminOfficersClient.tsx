'use client';

import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import AppShell, { statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function AdminOfficersClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [officers, setOfficers] = useState<any[]>([]);
  const [elections, setElections] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newOfficer, setNewOfficer] = useState({ full_name: '', email: '', department_id: '', password: 'Officer@1234' });
  const [assign, setAssign] = useState({ officer_user_id: 0, election_id: 0, can_manage_voters: true, can_pause_election: false });

  function load() {
    fetch('/api/officers')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          const offs = res.data.officers || [];
          const els = res.data.elections || [];
          setOfficers(offs);
          setElections(els);
          setDepartments(res.data.departments || []);
          setAssign((a) => ({
            ...a,
            officer_user_id: a.officer_user_id || Number(offs[0]?.id || 0),
            election_id: a.election_id || Number(els[0]?.id || 0),
          }));
        }
      });
  }

  useEffect(() => {
    load();
  }, []);

  async function post(payload: any) {
    const res = await fetch('/api/officers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Action failed', 'error');
      return false;
    }
    showToast(data.message, 'success');
    load();
    return true;
  }

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Election Officers</h1>
          <p className="card-subtitle">Provision officers and delegate election monitoring and voter verification scopes.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Shield size={16} /> Add Officer
        </button>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Registered Election Officers</h2>
          <div className="table-responsive">
            <table className="table">
              <thead><tr><th>Officer</th><th>Department</th><th>Assigned Elections</th><th>Status</th></tr></thead>
              <tbody>
                {officers.map((off) => (
                  <tr key={off.id}>
                    <td><strong>{off.full_name}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{off.email} ({off.user_code})</small></td>
                    <td>{off.dept_name || '—'}</td>
                    <td>{off.assigned_list || 'None assigned'}</td>
                    <td><span className={`badge ${statusBadgeClass(off.account_status)}`}>{off.account_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Assign Officer to Election</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await post({ action: 'assign_election', ...assign });
            }}
          >
            <div className="form-group">
              <label className="form-label">Election Officer</label>
              <select className="form-select" value={assign.officer_user_id} onChange={(e) => setAssign({ ...assign, officer_user_id: Number(e.target.value) })}>
                {officers.map((o) => <option key={o.id} value={o.id}>{o.full_name} ({o.user_code})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Election</label>
              <select className="form-select" value={assign.election_id} onChange={(e) => setAssign({ ...assign, election_id: Number(e.target.value) })}>
                {elections.map((el) => <option key={el.id} value={el.id}>{el.election_code} — {el.title}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ display: 'grid', gap: '0.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" checked={assign.can_manage_voters} onChange={(e) => setAssign({ ...assign, can_manage_voters: e.target.checked })} />
                Can verify &amp; manage voter eligibility
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" checked={assign.can_pause_election} onChange={(e) => setAssign({ ...assign, can_pause_election: e.target.checked })} />
                Authorized to pause/resume election
              </label>
            </div>
            <button type="submit" className="btn btn-primary">Save Assignment</button>
          </form>
        </div>
      </div>

      {showAdd ? (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <h3 style={{ marginBottom: '1rem' }}>Create Election Officer</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await post({ action: 'create_officer', ...newOfficer })) {
                  setShowAdd(false);
                }
              }}
            >
              <div className="form-group"><label className="form-label">Full Name</label><input className="form-control" required value={newOfficer.full_name} onChange={(e) => setNewOfficer({ ...newOfficer, full_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Email</label><input className="form-control" type="email" required value={newOfficer.email} onChange={(e) => setNewOfficer({ ...newOfficer, email: e.target.value })} /></div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select className="form-select" value={newOfficer.department_id} onChange={(e) => setNewOfficer({ ...newOfficer, department_id: e.target.value })}>
                  <option value="">General</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Initial Password</label><input className="form-control" required value={newOfficer.password} onChange={(e) => setNewOfficer({ ...newOfficer, password: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Officer</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
