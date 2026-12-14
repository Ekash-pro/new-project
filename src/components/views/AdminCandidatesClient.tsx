'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import AppShell, { statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function AdminCandidatesClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [candidates, setCandidates] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [draftElections, setDraftElections] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  function load() {
    fetch('/api/candidates')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setCandidates(res.data.candidates || []);
          setDepartments(res.data.departments || []);
          setDraftElections(res.data.draftElections || []);
        }
      });
  }

  useEffect(() => {
    load();
  }, []);

  async function saveCandidate(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append('candidate_id', String(editing.id || 0));
    fd.append('full_name', editing.full_name || '');
    fd.append('position_title', editing.position_title || '');
    fd.append('department_id', editing.department_id ? String(editing.department_id) : '');
    fd.append('class_group', editing.class_group || '');
    fd.append('short_bio', editing.short_bio || '');
    fd.append('manifesto', editing.manifesto || '');
    fd.append('election_id', String(editing.election_id || 0));
    if (photoFile) fd.append('photo', photoFile);

    const res = await fetch('/api/candidates', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Save failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    setEditing(null);
    setPhotoFile(null);
    load();
  }

  async function candAction(id: number, action: string) {
    const res = await fetch('/api/candidates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate_id: id, action }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Action failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    load();
  }

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Candidate Management</h1>
          <p className="card-subtitle">Manage candidate profiles, photographs, manifestos, approvals, and ballot assignments.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setEditing({ id: 0, full_name: '', position_title: '', department_id: '', class_group: '', short_bio: '', manifesto: '', election_id: 0 })}
        >
          <UserPlus size={16} /> Add Candidate
        </button>
      </div>

      <div className="candidates-grid">
        {candidates.map((c) => (
          <article key={c.id} className="candidate-card" style={{ borderWidth: 1 }}>
            <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
              {c.photo_path ? (
                <img src={c.photo_path} alt={c.full_name} className="candidate-avatar" />
              ) : (
                <div className="candidate-avatar">{c.full_name.slice(0, 1).toUpperCase()}</div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.35rem' }}>
                  <strong style={{ fontSize: '1rem', color: 'var(--vc-navy)' }}>{c.full_name}</strong>
                  <span className={`badge ${statusBadgeClass(c.approval_status)}`}>{c.approval_status}</span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--vc-indigo)', fontWeight: 600 }}>{c.position_title}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--vc-muted)' }}>{c.candidate_code} &middot; {c.dept_name || 'General'}</div>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem' }}>{c.short_bio || 'No biography provided.'}</p>
            <div style={{ fontSize: '0.78rem', color: 'var(--vc-muted)' }}>
              <strong>Elections:</strong> {c.assigned_elections || 'Unassigned'}
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '0.5rem', borderTop: '1px solid var(--vc-border)' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing({ ...c })}>Edit</button>
              {c.approval_status !== 'approved' ? (
                <button type="button" className="btn btn-success btn-sm" onClick={() => candAction(c.id, 'approve')}>Approve</button>
              ) : null}
              {c.approval_status !== 'rejected' ? (
                <button type="button" className="btn btn-danger btn-sm" onClick={() => candAction(c.id, 'reject')}>Reject</button>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {editing ? (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <h3 style={{ marginBottom: '1rem' }}>{editing.id ? 'Edit Candidate' : 'Add Candidate'}</h3>
            <form onSubmit={saveCandidate}>
              <div className="form-grid">
                <div className="form-group full"><label className="form-label">Candidate Name</label><input className="form-control" required value={editing.full_name} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Election Position</label><input className="form-control" required value={editing.position_title} onChange={(e) => setEditing({ ...editing, position_title: e.target.value })} /></div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <select className="form-select" value={editing.department_id || ''} onChange={(e) => setEditing({ ...editing, department_id: e.target.value })}>
                    <option value="">General</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Class / Cohort</label><input className="form-control" value={editing.class_group || ''} onChange={(e) => setEditing({ ...editing, class_group: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Profile Photo (max 2MB)</label><input className="form-control" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} /></div>
                {!editing.id ? (
                  <div className="form-group full">
                    <label className="form-label">Assign to Draft/Scheduled Election (optional)</label>
                    <select className="form-select" value={editing.election_id || 0} onChange={(e) => setEditing({ ...editing, election_id: Number(e.target.value) })}>
                      <option value={0}>None</option>
                      {draftElections.map((el) => <option key={el.id} value={el.id}>{el.election_code} — {el.title}</option>)}
                    </select>
                  </div>
                ) : null}
                <div className="form-group full"><label className="form-label">Short Biography</label><textarea className="form-control" rows={2} value={editing.short_bio || ''} onChange={(e) => setEditing({ ...editing, short_bio: e.target.value })} /></div>
                <div className="form-group full"><label className="form-label">Manifesto</label><textarea className="form-control" rows={3} value={editing.manifesto || ''} onChange={(e) => setEditing({ ...editing, manifesto: e.target.value })} /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Candidate</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
