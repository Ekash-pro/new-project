'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import AppShell, { formatDateTime } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function VoterBallotClient({ user, electionId }: { user: SessionUser; electionId: number }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [election, setElection] = useState<any>(null);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [step, setStep] = useState<'select' | 'review'>('select');
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!electionId) {
      setErrorMsg('No election specified.');
      return;
    }
    fetch(`/api/voting?election_id=${electionId}`)
      .then((r) => r.json())
      .then((res) => {
        if (!res.success) {
          setErrorMsg(res.message || 'Unable to load ballot.');
          return;
        }
        if (res.data.alreadyVoted) {
          router.replace(`/voter/confirmation?election_id=${electionId}`);
          return;
        }
        setElection(res.data.election);
        setCandidates(res.data.candidates || []);
      })
      .catch(() => setErrorMsg('Failed to load ballot.'));
  }, [electionId, router]);

  const maxSel = Math.max(1, Number(election?.max_selections || 1));

  function toggleChoice(cid: number) {
    if (maxSel === 1) {
      setSelectedIds([cid]);
      return;
    }
    if (selectedIds.includes(cid)) {
      setSelectedIds(selectedIds.filter((x) => x !== cid));
    } else {
      if (selectedIds.length >= maxSel) {
        showToast(`You may select at most ${maxSel} candidates.`, 'warning');
        return;
      }
      setSelectedIds([...selectedIds, cid]);
    }
  }

  async function submitBallot() {
    setSubmitting(true);
    try {
      const res = await fetch('/api/voting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ election_id: electionId, candidate_ids: selectedIds, confirmed: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.message || 'Submission failed', 'error');
        setSubmitting(false);
        return;
      }
      showToast(data.message, 'success');
      router.push(data.data.redirect_url);
    } catch {
      showToast('Network error submitting ballot.', 'error');
      setSubmitting(false);
    }
  }

  const chosenCandidates = candidates.filter((c) => selectedIds.includes(Number(c.id)));

  return (
    <AppShell user={user}>
      {errorMsg ? (
        <div className="card empty-state">
          <h3>Ballot Unavailable</h3>
          <p>{errorMsg}</p>
          <Link href="/voter/elections" className="btn btn-primary">Back to Elections</Link>
        </div>
      ) : !election ? (
        <div className="card">Loading official ballot...</div>
      ) : (
        <>
          <div className="page-header">
            <div>
              <span className="badge badge-info" style={{ marginBottom: '0.4rem' }}>Privacy-Preserving Ballot</span>
              <h1 className="page-title">{election.title}</h1>
              <p className="card-subtitle">{election.election_code} &middot; Closes {formatDateTime(election.end_at)}</p>
            </div>
            <Link href="/voter/elections" className="btn btn-outline">Exit Ballot</Link>
          </div>

          <div className="alert alert-info" style={{ marginBottom: '1.25rem' }}>
            <ShieldCheck size={20} style={{ flexShrink: 0 }} />
            <div>
              <strong>Instructions:</strong> {election.instructions || 'Select your preferred candidate(s) below.'}{' '}
              Select up to <strong>{maxSel}</strong> candidate{maxSel > 1 ? 's' : ''}.
              Your ballot selections are stored anonymously without any link to your Voter ID.
            </div>
          </div>

          {step === 'select' ? (
            <>
              <div className="candidates-grid" style={{ marginBottom: '1.5rem' }}>
                {candidates.map((cand) => {
                  const cid = Number(cand.id);
                  const isSel = selectedIds.includes(cid);
                  return (
                    <label
                      key={cid}
                      className={`candidate-card ${isSel ? 'selected' : ''}`}
                      style={{ cursor: 'pointer' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                          {cand.photo_path ? (
                            <img src={cand.photo_path} alt={cand.full_name} className="candidate-avatar" />
                          ) : (
                            <div className="candidate-avatar">{cand.full_name.slice(0, 1).toUpperCase()}</div>
                          )}
                          <div>
                            <strong style={{ fontSize: '1.05rem', color: 'var(--vc-navy)', display: 'block' }}>{cand.full_name}</strong>
                            <span style={{ fontSize: '0.82rem', color: 'var(--vc-indigo)', fontWeight: 600 }}>{cand.position_title}</span><br />
                            <small style={{ color: 'var(--vc-muted)' }}>{cand.dept_name || 'General'}</small>
                          </div>
                        </div>
                        <input
                          type={maxSel === 1 ? 'radio' : 'checkbox'}
                          name="ballot_choice"
                          checked={isSel}
                          onChange={() => toggleChoice(cid)}
                          style={{ width: 20, height: 20, accentColor: 'var(--vc-indigo)', cursor: 'pointer' }}
                        />
                      </div>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>{cand.short_bio || ''}</p>
                      {cand.manifesto ? (
                        <details onClick={(e) => e.stopPropagation()}>
                          <summary style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--vc-indigo)', cursor: 'pointer' }}>Read Manifesto</summary>
                          <p style={{ fontSize: '0.83rem', color: 'var(--vc-muted)', whiteSpace: 'pre-line', margin: '0.45rem 0 0' }}>{cand.manifesto}</p>
                        </details>
                      ) : null}
                    </label>
                  );
                })}
              </div>

              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ fontWeight: 600, color: 'var(--vc-navy)' }}>{selectedIds.length} of {maxSel} selected</div>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={selectedIds.length === 0 || selectedIds.length > maxSel}
                  onClick={() => {
                    setStep('review');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Review Ballot <ArrowRight size={17} />
                </button>
              </div>
            </>
          ) : (
            <div className="card" style={{ maxWidth: 680, margin: '0 auto' }}>
              <h2 style={{ marginBottom: '0.35rem' }}>Review Your Ballot</h2>
              <p style={{ color: 'var(--vc-muted)', marginBottom: '1.25rem' }}>
                Please verify your selection(s) carefully. Once submitted, your vote cannot be changed.
              </p>

              <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.25rem' }}>
                {chosenCandidates.map((c) => (
                  <div key={c.id} style={{ padding: '0.85rem 1rem', border: '1px solid var(--vc-indigo)', background: 'var(--vc-indigo-soft)', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong>{c.full_name}</strong>
                      <div style={{ fontSize: '0.82rem', color: 'var(--vc-muted)' }}>{c.position_title}</div>
                    </div>
                    <span className="badge badge-success">Selected</span>
                  </div>
                ))}
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '0.9rem', background: 'var(--vc-bg)', border: '1px solid var(--vc-border)', borderRadius: 10, marginBottom: '1.25rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ marginTop: '0.2rem', width: 18, height: 18 }} />
                <span style={{ fontSize: '0.9rem' }}>I confirm this is my final ballot selection for <strong>{election.title}</strong>.</span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline" onClick={() => { setConfirmed(false); setStep('select'); }}>
                  Back to Candidates
                </button>
                <button type="button" className="btn btn-success btn-lg" disabled={!confirmed || submitting} onClick={submitBallot}>
                  <Lock size={16} /> {submitting ? 'Recording Ballot...' : 'Submit Secure Ballot'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
