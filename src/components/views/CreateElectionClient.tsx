'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function CreateElectionClient({ user, editId = 0 }: { user: SessionUser; editId?: number }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [departments, setDepartments] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: '',
    category: 'Student Governance',
    max_selections: 1,
    description: '',
    instructions: 'Select your preferred candidate(s), review carefully, and submit. Ballots are final once cast.',
    start_date: today,
    start_time: '08:00',
    end_date: nextWeek,
    end_time: '18:00',
    eligible_group: 'All Verified Voters',
    eligible_department_id: '',
    eligible_class_group: '',
    low_turnout_threshold: 30,
    status: 'draft',
    result_policy: 'after_close',
    results_release_at: '',
    allow_live_counts: false,
    auto_assign_voters: true,
    candidate_ids: [] as number[],
  });

  useEffect(() => {
    fetch('/api/candidates')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setDepartments(res.data.departments || []);
          setCandidates((res.data.candidates || []).filter((c: any) => c.approval_status === 'approved'));
        }
      });

    if (editId > 0) {
      fetch(`/api/elections?id=${editId}`)
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.data.election) {
            const el = res.data.election;
            const st = new Date(el.start_at);
            const en = new Date(el.end_at);
            setForm((prev) => ({
              ...prev,
              title: el.title || '',
              category: el.category || 'General',
              max_selections: Number(el.max_selections || 1),
              description: el.description || '',
              instructions: el.instructions || '',
              start_date: st.toISOString().slice(0, 10),
              start_time: st.toISOString().slice(11, 16),
              end_date: en.toISOString().slice(0, 10),
              end_time: en.toISOString().slice(11, 16),
              eligible_group: el.eligible_group || 'All Verified Voters',
              eligible_department_id: el.eligible_department_id ? String(el.eligible_department_id) : '',
              eligible_class_group: el.eligible_class_group || '',
              low_turnout_threshold: Number(el.low_turnout_threshold || 30),
              status: el.status,
              result_policy: el.result_policy,
              results_release_at: el.results_release_at ? new Date(el.results_release_at).toISOString().slice(0, 16) : '',
              allow_live_counts: Boolean(el.allow_live_counts),
              candidate_ids: res.data.candidateIds || [],
            }));
          }
        });
    }
  }, [editId]);

  function toggleCand(id: number) {
    setForm((prev) => ({
      ...prev,
      candidate_ids: prev.candidate_ids.includes(id)
        ? prev.candidate_ids.filter((c) => c !== id)
        : [...prev.candidate_ids, id],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/elections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save',
        id: editId,
        ...form,
        start_at: `${form.start_date} ${form.start_time}:00`,
        end_at: `${form.end_date} ${form.end_time}:00`,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setError(data.message || 'Could not save election.');
      return;
    }
    showToast(data.message, 'success');
    router.push('/admin/elections');
  }

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">{editId > 0 ? 'Edit Election Configuration' : 'Create Election'}</h1>
          <p className="card-subtitle">Configure ballot rules, schedule window, eligible voter group, and publication policy.</p>
        </div>
        <Link href="/admin/elections" className="btn btn-outline">Back to Elections</Link>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <form onSubmit={handleSubmit} className="card">
        <div className="form-grid">
          <div className="form-group full">
            <label className="form-label">Election Title</label>
            <input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. 2026 Faculty Senate Election" />
          </div>
          <div className="form-group">
            <label className="form-label">Election Category</label>
            <input className="form-control" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Maximum Permitted Selections</label>
            <input className="form-control" type="number" min={1} max={20} value={form.max_selections} onChange={(e) => setForm({ ...form, max_selections: Number(e.target.value) })} />
          </div>
          <div className="form-group full">
            <label className="form-label">Election Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="form-group full">
            <label className="form-label">Voter Ballot Instructions</label>
            <textarea className="form-control" rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Start Date</label>
            <input className="form-control" type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Start Time</label>
            <input className="form-control" type="time" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">End Date</label>
            <input className="form-control" type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">End Time</label>
            <input className="form-control" type="time" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Eligible Voter Group Label</label>
            <input className="form-control" value={form.eligible_group} onChange={(e) => setForm({ ...form, eligible_group: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Restrict to Department (optional)</label>
            <select className="form-select" value={form.eligible_department_id} onChange={(e) => setForm({ ...form, eligible_department_id: e.target.value })}>
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Restrict to Class / Group (optional)</label>
            <input className="form-control" value={form.eligible_class_group} onChange={(e) => setForm({ ...form, eligible_class_group: e.target.value })} placeholder="e.g. CS-2026-A" />
          </div>
          <div className="form-group">
            <label className="form-label">Low Turnout Alert Threshold (%)</label>
            <input className="form-control" type="number" step="0.5" min={1} max={100} value={form.low_turnout_threshold} onChange={(e) => setForm({ ...form, low_turnout_threshold: Number(e.target.value) })} />
          </div>
          <div className="form-group">
            <label className="form-label">Initial Status</label>
            <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="draft">Draft (Save for review)</option>
              <option value="scheduled">Scheduled (Open at Start Time)</option>
              <option value="active">Publish Active Now</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Result Publication Policy</label>
            <select className="form-select" value={form.result_policy} onChange={(e) => setForm({ ...form, result_policy: e.target.value })}>
              <option value="after_close">Auto-publish immediately after close</option>
              <option value="manual_publish">Manual Administrator publication</option>
              <option value="scheduled_release">Scheduled release date/time</option>
            </select>
          </div>

          {form.result_policy === 'scheduled_release' ? (
            <div className="form-group full">
              <label className="form-label">Scheduled Results Release Timestamp</label>
              <input className="form-control" type="datetime-local" value={form.results_release_at} onChange={(e) => setForm({ ...form, results_release_at: e.target.value })} />
            </div>
          ) : null}

          <div className="form-group full">
            <label className="form-label">Select Approved Candidates for Ballot</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: '0.75rem', padding: '0.85rem', border: '1px solid var(--vc-border)', borderRadius: 10, background: 'var(--vc-bg)' }}>
              {candidates.map((c) => (
                <label key={c.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', padding: '0.6rem', background: '#fff', border: '1px solid var(--vc-border)', borderRadius: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.candidate_ids.includes(Number(c.id))} onChange={() => toggleCand(Number(c.id))} style={{ marginTop: '0.25rem' }} />
                  <span>
                    <strong style={{ display: 'block', fontSize: '0.88rem' }}>{c.full_name}</strong>
                    <small style={{ color: 'var(--vc-muted)' }}>{c.position_title} &middot; {c.dept_name || 'General'}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group full" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
              <input type="checkbox" checked={form.auto_assign_voters} onChange={(e) => setForm({ ...form, auto_assign_voters: e.target.checked })} />
              Automatically assign matching verified eligible voters
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
              <input type="checkbox" checked={form.allow_live_counts} onChange={(e) => setForm({ ...form, allow_live_counts: e.target.checked })} />
              Authorize admin live tally preview during voting (disabled by default)
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
          <Link href="/admin/elections" className="btn btn-outline">Cancel</Link>
          <button type="submit" className="btn btn-primary btn-lg">Save Election</button>
        </div>
      </form>
    </AppShell>
  );
}
