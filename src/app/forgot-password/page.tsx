'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setError(data.message || 'Unable to process request.');
      return;
    }
    setMessage(data.message);
    setDevLink(data.data?.devResetLink || null);
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div className="auth-card">
        <h2 style={{ marginBottom: '0.4rem' }}>Reset Your Password</h2>
        <p style={{ color: 'var(--vc-muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
          Enter your account email to generate a secure 1-hour reset link.
        </p>

        {error ? <div className="alert alert-danger">{error}</div> : null}
        {message ? <div className="alert alert-info">{message}</div> : null}
        {devLink ? (
          <div className="alert alert-warning" style={{ wordBreak: 'break-all' }}>
            <div>
              <strong>Local Dev Reset Link (SMTP off):</strong><br />
              <Link href={devLink}>{devLink}</Link>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Institutional Email</label>
            <input className="form-control" id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@votechain.edu" />
          </div>
          <button type="submit" className="btn btn-primary btn-block">Generate Reset Link</button>
        </form>

        <p style={{ textAlign: 'center', margin: '1.25rem 0 0', fontSize: '0.86rem' }}>
          <Link href="/login">Back to Login</Link>
        </p>
      </div>
    </div>
  );
}
