'use client';

import React, { useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/ToastProvider';
import type { SessionUser } from '@/lib/auth';

const CATEGORY_TITLES: Record<string, string> = {
  general: 'General Settings',
  institution: 'Institution Information',
  branding: 'Branding',
  security: 'Security Policies',
  authentication: 'Authentication & Biometrics',
  notifications: 'Notifications',
  election_defaults: 'Election Defaults',
  result_publication: 'Result Publication',
  backup: 'Backup Configuration',
};

export function AdminSettingsClient({ user }: { user: SessionUser }) {
  const { showToast } = useToast();
  const [grouped, setGrouped] = useState<Record<string, any[]>>({});
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          const g = res.data.grouped || {};
          setGrouped(g);
          const map: Record<string, string> = {};
          Object.values(g).flat().forEach((item: any) => {
            map[item.setting_key] = String(item.setting_value ?? '');
          });
          setValues(map);
        }
      });
  }, []);

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: values }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      showToast(data.message || 'Save failed', 'error');
      return;
    }
    showToast(data.message, 'success');
  }

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">System Settings</h1>
          <p className="card-subtitle">Configure institutional governance, security thresholds, defaults, and database backup policies.</p>
        </div>
        <a href="/api/settings?backup=1" className="btn btn-outline"><Database size={16} /> Download SQL Backup</a>
      </div>

      <form onSubmit={saveAll}>
        <div className="grid-2">
          {Object.entries(CATEGORY_TITLES).map(([catKey, catLabel]) => {
            const items = grouped[catKey] || [];
            if (!items.length) return null;
            return (
              <div key={catKey} className="card">
                <h2 className="card-title" style={{ marginBottom: '1rem' }}>{catLabel}</h2>
                {items.map((item) => {
                  const k = item.setting_key;
                  const val = values[k] ?? '';
                  return (
                    <div key={k} className="form-group">
                      {item.value_type === 'boolean' ? (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', fontWeight: 600, color: 'var(--vc-navy)' }}>
                          <input
                            type="checkbox"
                            checked={val === '1'}
                            onChange={(e) => setValues({ ...values, [k]: e.target.checked ? '1' : '0' })}
                          />
                          {item.description || k}
                        </label>
                      ) : (
                        <>
                          <label className="form-label">{item.description || k}</label>
                          <input
                            className="form-control"
                            type={item.value_type === 'integer' ? 'number' : 'text'}
                            value={val}
                            readOnly={k === 'last_backup_at'}
                            onChange={(e) => setValues({ ...values, [k]: e.target.value })}
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
          <button type="submit" className="btn btn-primary btn-lg">Save All Settings</button>
        </div>
      </form>
    </AppShell>
  );
}
