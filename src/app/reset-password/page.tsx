'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function ResetPasswordForm() {
  const sp = useSearchParams();
  const token = sp.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password, confirm_password: confirm }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setError(data.message || 'Reset failed.');
      return;
    }
    setDone(true);
  }

  return (
    <div className="auth-card">
      <h2 style={{ marginBottom: '0.4rem' }}>Choose a New Password</h2>
      {error ? <div className="alert alert-danger">{error}</div> : null}
      {done ? (
        <>
          <div className="alert alert-success">Password updated successfully. You may now sign in.</div>
          <Link href="/login" className="btn btn-primary btn-block">Sign In</Link>
        </>
      ) : !token ? (
        <>
          <div className="alert alert-warning">Reset token is missing or invalid.</div>
          <Link href="/forgot-password" className="btn btn-primary btn-block">Request a New Link</Link>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="password">New Password</label>
            <input className="form-control" id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="confirm">Confirm Password</label>
            <input className="form-control" id="confirm" type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-block">Update Password</button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <Suspense fallback={<div className="auth-card">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
