'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

export default function ProfileView({ user }: { user: SessionUser }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user.full_name);
  const [classGroup, setClassGroup] = useState(user.class_group || '');
  const [shortBio, setShortBio] = useState('');
  const [manifesto, setManifesto] = useState('');
  const [isCandidate, setIsCandidate] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [pwd, setPwd] = useState({ current_password: '', new_password: '', confirm_password: '' });

  useEffect(() => {
    fetch('/api/profile')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setBiometricEnabled(Boolean(res.data.biometricEnabled));
          if (res.data.candidateProfile) {
            setIsCandidate(true);
            setShortBio(res.data.candidateProfile.short_bio || '');
            setManifesto(res.data.candidateProfile.manifesto || '');
          }
        }
      });
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append('full_name', fullName);
    fd.append('class_group', classGroup);
    if (isCandidate) {
      fd.append('short_bio', shortBio);
      fd.append('manifesto', manifesto);
    }
    if (avatarFile) fd.append('avatar', avatarFile);

    const res = await fetch('/api/profile', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Update failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    router.refresh();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'change_password', ...pwd }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Password update failed', 'error');
      return;
    }
    showToast(data.message, 'success');
    setPwd({ current_password: '', new_password: '', confirm_password: '' });
  }

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Profile &amp; Security</h1>
          <p className="card-subtitle">Manage your personal details, password security, and verification status.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
            <div className="avatar-circle" style={{ width: 60, height: 60, fontSize: '1.35rem' }}>
              {user.avatar_path ? <img src={user.avatar_path} alt="" /> : user.full_name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 style={{ margin: 0 }}>{user.full_name}</h2>
              <div style={{ color: 'var(--vc-muted)', fontSize: '0.86rem' }}>
                <code>{user.user_code}</code> &middot; {user.role_name}
              </div>
              <div style={{ marginTop: '0.35rem', display: 'flex', gap: '0.4rem' }}>
                <span className={`badge ${statusBadgeClass(user.account_status)}`}>{user.account_status}</span>
                <span className={`badge ${statusBadgeClass(user.verification_status)}`}>{user.verification_status}</span>
              </div>
            </div>
          </div>

          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-control" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-control" value={user.email} disabled />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Department</label>
                <input className="form-control" value={user.department_name || 'General'} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Class / Group</label>
                <input className="form-control" value={classGroup} onChange={(e) => setClassGroup(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Profile Photograph</label>
              <input className="form-control" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setAvatarFile(e.target.files?.[0] || null)} />
            </div>

            {isCandidate ? (
              <>
                <div className="form-group">
                  <label className="form-label">Candidate Short Biography</label>
                  <textarea className="form-control" rows={2} value={shortBio} onChange={(e) => setShortBio(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Candidate Manifesto</label>
                  <textarea className="form-control" rows={3} value={manifesto} onChange={(e) => setManifesto(e.target.value)} />
                </div>
              </>
            ) : null}

            <button type="submit" className="btn btn-primary">Update Profile</button>
          </form>
        </div>

        <div style={{ display: 'grid', gap: '1.25rem', alignContent: 'start' }}>
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '1rem' }}>Change Password</h2>
            <form onSubmit={changePassword}>
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input className="form-control" type="password" required value={pwd.current_password} onChange={(e) => setPwd({ ...pwd, current_password: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input className="form-control" type="password" required minLength={8} value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input className="form-control" type="password" required minLength={8} value={pwd.confirm_password} onChange={(e) => setPwd({ ...pwd, confirm_password: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-navy">Update Password</button>
            </form>
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Account Security Summary</h2>
            <div style={{ display: 'grid', gap: '0.5rem', fontSize: '0.88rem', color: 'var(--vc-muted)' }}>
              <div>Last Sign In: <strong style={{ color: 'var(--vc-navy)' }}>{formatDateTime(user.last_login_at)}</strong></div>
              <div>Account Created: <strong style={{ color: 'var(--vc-navy)' }}>{formatDateTime(user.created_at)}</strong></div>
              <div>
                Biometric / Passkey Integration:{' '}
                <strong style={{ color: 'var(--vc-navy)' }}>
                  {biometricEnabled ? 'Enabled (WebAuthn Provider)' : 'Disabled (Password Auth Active)'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
