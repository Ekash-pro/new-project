'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
  const [requireApproval, setRequireApproval] = useState(true);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    voter_code: '',
    department_id: '',
    class_group: '',
    password: '',
    confirm_password: '',
  });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/register')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setDepartments(d.data.departments || []);
          setRequireApproval(Boolean(d.data.requireApproval));
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Registration failed.');
        return;
      }
      setSuccessMsg(data.message);
      setForm({ full_name: '', email: '', voter_code: '', department_id: '', class_group: '', password: '', confirm_password: '' });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-showcase">
        <div>
          <Link href="/" className="brand" style={{ color: '#fff' }}>
            <img src="/images/logo.svg" alt="VoteChain" />
            <span>VoteChain</span>
          </Link>
        </div>
        <div style={{ maxWidth: 440 }}>
          <h1 style={{ color: '#fff', fontSize: '2.1rem', marginBottom: '1rem' }}>Institutional Voter Enrollment</h1>
          <p style={{ color: '#CBD5E1', fontSize: '0.96rem' }}>
            Register with your institutional details to receive verified access to upcoming elections.{' '}
            {requireApproval
              ? 'Institutional policy requires administrator verification before casting a ballot.'
              : 'Accounts are activated immediately upon valid registration.'}
          </p>
        </div>
        <div style={{ fontSize: '0.82rem', color: '#94A3B8' }}>Protected by VoteChain Identity Governance</div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card" style={{ maxWidth: 540 }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.35rem' }}>Create Voter Account</h2>
          <p style={{ color: 'var(--vc-muted)', fontSize: '0.88rem', marginBottom: '1.25rem' }}>Enter your institutional details below.</p>

          {error ? <div className="alert alert-danger" role="alert">{error}</div> : null}
          {successMsg ? (
            <div className="alert alert-success" role="status">
              <div>
                {successMsg} <Link href="/voter/login" style={{ fontWeight: 700 }}>Go to Voter Login</Link>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group full">
                <label className="form-label" htmlFor="full_name">Full Name</label>
                <input className="form-control" id="full_name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="email">Institutional Email</label>
                <input className="form-control" id="email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="voter_code">Voter / Student ID (optional)</label>
                <input className="form-control" id="voter_code" placeholder="Auto-generated if blank" value={form.voter_code} onChange={(e) => setForm({ ...form, voter_code: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="department_id">Department</label>
                <select className="form-select" id="department_id" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                  <option value="">Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="class_group">Class / Group</label>
                <input className="form-control" id="class_group" placeholder="e.g. CS-2026-A" value={form.class_group} onChange={(e) => setForm({ ...form, class_group: e.target.value })} />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="regPassword">Password</label>
                <div className="password-wrap">
                  <input className="form-control" id="regPassword" type={showPass ? 'text' : 'password'} required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <button type="button" className="password-toggle" onClick={() => setShowPass((v) => !v)} aria-label="Show password">
                    {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <span className="form-hint">Min 8 chars with letters &amp; numbers.</span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="regConfirm">Confirm Password</label>
                <input className="form-control" id="regConfirm" type="password" required minLength={8} value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? 'Creating Account...' : 'Register Account'}
            </button>
          </form>

          <p style={{ textAlign: 'center', margin: '1.25rem 0 0', fontSize: '0.88rem', color: 'var(--vc-muted)' }}>
            Already registered? <Link href="/voter/login" style={{ fontWeight: 600 }}>Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
