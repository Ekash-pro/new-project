'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Vote } from 'lucide-react';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function AdminElectionsClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [elections, setElections] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [assignTarget, setAssignTarget] = useState<{ id: number; title: string } | null>(null);
  const [assignDept, setAssignDept] = useState(0);

  function load(status = statusFilter) {
    fetch(`/api/elections${status ? `?status=${encodeURIComponent(status)}` : ''}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setElections(res.data.elections || []);
          setDepartments(res.data.departments || []);
        }
      });
  }

  useEffect(() => {
    load(statusFilter);
  }, [statusFilter]);

  async function runAction(id: number, action: string) {
    if (!confirm(`Confirm action: ${action.replace(/_/g, ' ')}?`)) return;
    const res = await fetch('/api/elections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ election_id: id, action }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Action failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    load(statusFilter);
  }

  async function submitAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!assignTarget) return;
    const res = await fetch('/api/elections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ election_id: assignTarget.id, action: 'assign_voters', department_id: assignDept }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Assignment failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    setAssignTarget(null);
    load(statusFilter);
  }

  const filtered = elections.filter((el) =>
    !search || `${el.title} ${el.election_code} ${el.category}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell user={user} onSearch={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Election Management</h1>
          <p className="card-subtitle">Create, schedule, publish, pause, close, duplicate, and audit institutional elections.</p>
        </div>
        <Link href="/admin/create-election" className="btn btn-primary"><Plus size={16} /> New Election</Link>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem', padding: '0.9rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--vc-muted)', marginRight: '0.35rem' }}>Filter Status:</span>
          {['', 'draft', 'scheduled', 'active', 'paused', 'completed', 'archived'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'}`}
            >
              {st === '' ? 'All' : st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="icon-box"><Vote size={24} /></div>
            <h3>No elections match this filter</h3>
            <p>Create a new election or adjust your status filter.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr><th>Election</th><th>Schedule Window</th><th>Candidates</th><th>Turnout</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((el) => {
                  const elig = Number(el.eligible_count);
                  const part = Number(el.part_count);
                  const pct = elig > 0 ? ((part / elig) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={el.id}>
                      <td>
                        <strong>{el.title}</strong><br />
                        <small style={{ color: 'var(--vc-muted)' }}>{el.election_code} &middot; {el.category} &middot; Max {el.max_selections} choice(s)</small>
                      </td>
                      <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        <div>Start: {formatDateTime(el.start_at)}</div>
                        <div style={{ color: 'var(--vc-muted)' }}>End: {formatDateTime(el.end_at)}</div>
                      </td>
                      <td>{el.cand_count}</td>
                      <td><strong>{part} / {elig}</strong> <small style={{ color: 'var(--vc-muted)' }}>({pct}%)</small></td>
                      <td>
                        <span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span>
                        {Number(el.results_published) === 1 ? (
                          <span className="badge badge-success" style={{ marginLeft: '0.25rem' }}>Results Published</span>
                        ) : null}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {el.status === 'draft' ? (
                            <>
                              <Link href={`/admin/create-election?edit=${el.id}`} className="btn btn-outline btn-sm">Edit</Link>
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => runAction(el.id, 'publish')}>Publish</button>
                            </>
                          ) : null}
                          {el.status === 'scheduled' ? (
                            <>
                              <Link href={`/admin/create-election?edit=${el.id}`} className="btn btn-outline btn-sm">Edit</Link>
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => runAction(el.id, 'close')}>Close</button>
                            </>
                          ) : null}
                          {el.status === 'active' ? (
                            <>
                              <Link href={`/admin/monitoring?election_id=${el.id}`} className="btn btn-outline btn-sm">Monitor</Link>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => runAction(el.id, 'pause')}>Pause</button>
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => runAction(el.id, 'close')}>Close</button>
                            </>
                          ) : null}
                          {el.status === 'paused' ? (
                            <>
                              <button type="button" className="btn btn-success btn-sm" onClick={() => runAction(el.id, 'resume')}>Resume</button>
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => runAction(el.id, 'close')}>Close</button>
                            </>
                          ) : null}
                          {el.status === 'completed' ? (
                            <>
                              {Number(el.results_published) === 0 ? (
                                <button type="button" className="btn btn-success btn-sm" onClick={() => runAction(el.id, 'publish_results')}>Publish Results</button>
                              ) : (
                                <Link href={`/admin/results?election_id=${el.id}`} className="btn btn-outline btn-sm">Results</Link>
                              )}
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => runAction(el.id, 'archive')}>Archive</button>
                            </>
                          ) : null}
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => runAction(el.id, 'duplicate')}>Duplicate</button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setAssignTarget({ id: el.id, title: el.title })}>Assign Voters</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {assignTarget ? (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <h3 style={{ marginBottom: '0.4rem' }}>Assign Eligible Voters</h3>
            <p style={{ color: 'var(--vc-muted)', fontSize: '0.88rem', marginBottom: '1.25rem' }}>{assignTarget.title}</p>
            <form onSubmit={submitAssign}>
              <div className="form-group">
                <label className="form-label">Department Scope</label>
                <select className="form-select" value={assignDept} onChange={(e) => setAssignDept(Number(e.target.value))}>
                  <option value={0}>All Verified Active Voters</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setAssignTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Assign Eligible Voters</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
