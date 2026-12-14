import React from 'react';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { requirePageRole } from '@/lib/routeGuards';
import AppShell, { formatDateTime, statusBadgeClass } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function CandidateElectionsPage() {
  const user = await requirePageRole('candidate');
  const elections = await dbQuery<RowDataPacket[]>(
    `SELECT e.*, ec.position_label, cp.position_title
     FROM candidate_profiles cp
     INNER JOIN election_candidates ec ON ec.candidate_id = cp.id
     INNER JOIN elections e ON e.id = ec.election_id
     WHERE cp.user_id = ? AND e.status <> 'archived'
     ORDER BY e.start_at DESC`,
    [user.id]
  );

  return (
    <AppShell user={user}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Assigned Elections</h1>
          <p className="card-subtitle">Schedule and status for elections featuring your candidacy.</p>
        </div>
      </div>

      <div className="candidates-grid">
        {elections.map((el: any) => (
          <div key={el.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <small style={{ color: 'var(--vc-muted)' }}>{el.election_code}</small>
              <span className={`badge ${statusBadgeClass(el.status)}`}>{el.status}</span>
            </div>
            <h3>{el.title}</h3>
            <p style={{ color: 'var(--vc-muted)', fontSize: '0.86rem' }}>{el.description || ''}</p>
            <div style={{ fontSize: '0.82rem', color: 'var(--vc-muted)' }}>
              Position: <strong>{el.position_label || el.position_title}</strong><br />
              Window: {formatDateTime(el.start_at)} – {formatDateTime(el.end_at)}
            </div>
            {Number(el.results_published) === 1 ? (
              <Link href={`/candidate/results?election_id=${el.id}`} className="btn btn-primary btn-sm" style={{ marginTop: '0.85rem' }}>
                View Published Results
              </Link>
            ) : null}
          </div>
        ))}
      </div>
    </AppShell>
  );
}
