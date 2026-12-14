import React from 'react';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { CheckCircle2 } from 'lucide-react';
import { dbQuery } from '@/lib/db';
import { requirePageRole } from '@/lib/routeGuards';
import AppShell, { formatDateTime } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function VoterConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ election_id?: string }>;
}) {
  const user = await requirePageRole('voter');
  const sp = await searchParams;
  const electionId = Number(sp.election_id || 0);

  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT vp.receipt_code, vp.participated_at, e.title, e.election_code, e.results_published
     FROM voter_participation vp
     INNER JOIN elections e ON e.id = vp.election_id
     WHERE vp.election_id = ? AND vp.user_id = ?
     LIMIT 1`,
    [electionId, user.id]
  );
  const receipt = rows[0] || null;

  return (
    <AppShell user={user}>
      {!receipt ? (
        <div className="card empty-state">
          <h3>No Voting Receipt Found</h3>
          <p>No participation record was found for that election.</p>
          <Link href="/voter/elections" className="btn btn-primary">Back to Elections</Link>
        </div>
      ) : (
        <div className="card" style={{ maxWidth: 620, margin: '2rem auto', textAlign: 'center', padding: '2.5rem' }}>
          <div className="icon-box" style={{ margin: '0 auto 1.25rem', width: 64, height: 64, background: 'var(--vc-success-soft)', color: 'var(--vc-success)' }}>
            <CheckCircle2 size={34} />
          </div>
          <span className="badge badge-success" style={{ marginBottom: '0.75rem' }}>Participation Confirmed</span>
          <h1 style={{ marginBottom: '0.5rem' }}>Your Vote Has Been Recorded</h1>
          <p style={{ color: 'var(--vc-muted)', marginBottom: '1.5rem' }}>
            Thank you for participating in <strong>{receipt.title}</strong> ({receipt.election_code}).
            To protect ballot secrecy, this receipt verifies participation without revealing your candidate choices.
          </p>

          <div style={{ background: 'var(--vc-bg)', border: '1px solid var(--vc-border)', borderRadius: 14, padding: '1.25rem', textAlign: 'left', marginBottom: '1.5rem', display: 'grid', gap: '0.6rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--vc-muted)' }}>Receipt Code</span>
              <code style={{ fontWeight: 700, color: 'var(--vc-navy)' }}>{receipt.receipt_code}</code>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--vc-muted)' }}>Voter ID</span>
              <strong>{user.user_code}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--vc-muted)' }}>Timestamp</span>
              <strong>{formatDateTime(receipt.participated_at)}</strong>
            </div>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {Number(receipt.results_published) === 1 ? (
              <Link href={`/voter/results?election_id=${electionId}`} className="btn btn-primary">View Results</Link>
            ) : null}
            <Link href="/voter/dashboard" className="btn btn-navy">Back to Dashboard</Link>
          </div>
        </div>
      )}
    </AppShell>
  );
}
