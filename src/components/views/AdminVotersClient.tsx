'use client';

import React, { useEffect, useState } from 'react';
import { Download, Upload, UserPlus } from 'lucide-react';
import AppShell, { statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function AdminVotersClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [voters, setVoters] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [deptFilter, setDeptFilter] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showCsv, setShowCsv] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [csvResult, setCsvResult] = useState<any>(null);
  const [newVoter, setNewVoter] = useState({ full_name: '', email: '', voter_code: '', department_id: '', class_group: '', password: 'Voter@1234' });

  function load() {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (deptFilter) params.set('department_id', String(deptFilter));
    if (statusFilter) params.set('status', statusFilter);
    fetch(`/api/voters?${params.toString()}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setVoters(res.data.voters || []);
          setDepartments(res.data.departments || []);
        }
      });
  }

  useEffect(() => {
    load();
  }, [deptFilter, statusFilter]);

  async function apiCall(payload: any) {
    const res = await fetch('/api/voters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Operation failed', 'error');
      return null;
    }
    showToast(data.message, 'success');
    load();
    return data;
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const out = await apiCall({ action: 'add_voter', ...newVoter });
    if (out) {
      setShowAdd(false);
      setNewVoter({ full_name: '', email: '', voter_code: '', department_id: '', class_group: '', password: 'Voter@1234' });
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const out = await apiCall({
      action: 'edit_voter',
      user_id: editTarget.id,
      full_name: editTarget.full_name,
      email: editTarget.email,
      department_id: editTarget.department_id || null,
      class_group: editTarget.class_group || '',
    });
    if (out) setEditTarget(null);
  }

  async function handleCsvUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fileInput = e.currentTarget.elements.namedItem('csv_file') as HTMLInputElement;
    const file = fileInput?.files?.[0];
    if (!file) return;
    const csv_text = await file.text();
    const out = await apiCall({ action: 'csv_import', csv_text });
    if (out) {
      setCsvResult(out.data);
      setShowCsv(false);
    }
  }

  return (
    <AppShell user={user} onSearch={setQ}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Voter Management</h1>
          <p className="card-subtitle">Enroll individual voters, bulk import CSV rosters, verify eligibility, and filter rosters.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <a href="/api/voters?template=1" className="btn btn-outline"><Download size={16} /> CSV Template</a>
          <button type="button" className="btn btn-outline" onClick={() => setShowCsv(true)}><Upload size={16} /> Bulk CSV Import</button>
          <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}><UserPlus size={16} /> Add Voter</button>
        </div>
      </div>

      {csvResult ? (
        <div className="alert alert-info">
          <div>
            <strong>CSV Import Summary:</strong> {csvResult.imported} imported, {csvResult.skipped} duplicate(s) skipped, {csvResult.errors?.length || 0} error(s).
          </div>
        </div>
      ) : null}

      <div className="card" style={{ marginBottom: '1.25rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label className="form-label">Search</label>
            <input className="form-control" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, or Voter ID" />
          </div>
          <div style={{ minWidth: 190 }}>
            <label className="form-label">Department</label>
            <select className="form-select" value={deptFilter} onChange={(e) => setDeptFilter(Number(e.target.value))}>
              <option value={0}>All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div style={{ minWidth: 150 }}>
            <label className="form-label">Status</label>
            <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {['active', 'pending', 'inactive', 'suspended'].map((st) => (
                <option key={st} value={st}>{st.charAt(0).toUpperCase() + st.slice(1)}</option>
              ))}
            </select>
          </div>
          <button type="button" className="btn btn-primary" onClick={load}>Apply Filters</button>
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr><th>Voter ID</th><th>Full Name &amp; Email</th><th>Department / Class</th><th>Account</th><th>Verification</th><th>Participation</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {voters.map((v) => (
                <tr key={v.id}>
                  <td><code>{v.user_code}</code></td>
                  <td><strong>{v.full_name}</strong><br /><small style={{ color: 'var(--vc-muted)' }}>{v.email}</small></td>
                  <td>{v.department_name || '—'}<br /><small style={{ color: 'var(--vc-muted)' }}>{v.class_group || '—'}</small></td>
                  <td><span className={`badge ${statusBadgeClass(v.account_status)}`}>{v.account_status}</span></td>
                  <td><span className={`badge ${statusBadgeClass(v.verification_status)}`}>{v.verification_status}</span></td>
                  <td>{v.elections_voted} ballot(s)</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {v.account_status === 'pending' || v.verification_status !== 'verified' ? (
                        <button type="button" className="btn btn-success btn-sm" onClick={() => apiCall({ action: 'verify_and_activate', user_id: v.id })}>Approve</button>
                      ) : (
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => apiCall({ action: 'toggle_eligibility', user_id: v.id })}>
                          {(v.eligibility_status || 'eligible') === 'eligible' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditTarget({ ...v })}>Edit</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd ? (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <h3 style={{ marginBottom: '1rem' }}>Add Individual Voter</h3>
            <form onSubmit={handleAdd}>
              <div className="form-grid">
                <div className="form-group full"><label className="form-label">Full Name</label><input className="form-control" required value={newVoter.full_name} onChange={(e) => setNewVoter({ ...newVoter, full_name: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Email</label><input className="form-control" type="email" required value={newVoter.email} onChange={(e) => setNewVoter({ ...newVoter, email: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Voter ID (optional)</label><input className="form-control" value={newVoter.voter_code} onChange={(e) => setNewVoter({ ...newVoter, voter_code: e.target.value })} placeholder="Auto-generated" /></div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <select className="form-select" value={newVoter.department_id} onChange={(e) => setNewVoter({ ...newVoter, department_id: e.target.value })}>
                    <option value="">None</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Class / Group</label><input className="form-control" value={newVoter.class_group} onChange={(e) => setNewVoter({ ...newVoter, class_group: e.target.value })} /></div>
                <div className="form-group full"><label className="form-label">Initial Password</label><input className="form-control" required value={newVoter.password} onChange={(e) => setNewVoter({ ...newVoter, password: e.target.value })} /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Voter</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {editTarget ? (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <h3 style={{ marginBottom: '1rem' }}>Edit Voter Details</h3>
            <form onSubmit={handleEdit}>
              <div className="form-group"><label className="form-label">Full Name</label><input className="form-control" required value={editTarget.full_name} onChange={(e) => setEditTarget({ ...editTarget, full_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Email</label><input className="form-control" type="email" required value={editTarget.email} onChange={(e) => setEditTarget({ ...editTarget, email: e.target.value })} /></div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select className="form-select" value={editTarget.department_id || ''} onChange={(e) => setEditTarget({ ...editTarget, department_id: e.target.value })}>
                  <option value="">None</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Class / Group</label><input className="form-control" value={editTarget.class_group || ''} onChange={(e) => setEditTarget({ ...editTarget, class_group: e.target.value })} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showCsv ? (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <h3 style={{ marginBottom: '0.4rem' }}>Bulk Import Voters (CSV)</h3>
            <p style={{ color: 'var(--vc-muted)', fontSize: '0.86rem', marginBottom: '1rem' }}>Columns: <code>voter_id, full_name, email, department_code, class_group, password</code></p>
            <form onSubmit={handleCsvUpload}>
              <div className="form-group"><input className="form-control" type="file" name="csv_file" accept=".csv,text/csv" required /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowCsv(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Import Voters</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
