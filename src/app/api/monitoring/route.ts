import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { isOfficerAssigned, requireApiRole } from '@/lib/routeGuards';
import { jsonError, jsonSuccess } from '@/lib/security';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const electionId = Number(req.nextUrl.searchParams.get('election_id') || 0);

  // Return selector list if no election_id specified
  if (electionId <= 0) {
    const elections =
      user.role_slug === 'admin'
        ? await dbQuery<RowDataPacket[]>(
            "SELECT id, election_code, title, status FROM elections WHERE status <> 'archived' ORDER BY FIELD(status,'active','paused','scheduled','completed','draft'), start_at DESC"
          )
        : await dbQuery<RowDataPacket[]>(
            `SELECT e.id, e.election_code, e.title, e.status
             FROM elections e
             INNER JOIN election_officers eo ON eo.election_id = e.id
             WHERE eo.officer_user_id = ? AND e.status <> 'archived'
             ORDER BY FIELD(e.status,'active','paused','scheduled','completed','draft'), e.start_at DESC`,
            [user.id]
          );
    return jsonSuccess({ elections });
  }

  if (user.role_slug === 'election_officer' && !(await isOfficerAssigned(user.id, electionId))) {
    return jsonError('You are not assigned to monitor this election.', 403);
  }

  const elRows = await dbQuery<RowDataPacket[]>('SELECT * FROM elections WHERE id = ? LIMIT 1', [electionId]);
  if (!elRows.length) return jsonError('Election not found.', 404);
  const el = elRows[0];

  const [eligR] = await dbQuery<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM election_voter_eligibility WHERE election_id = ? AND is_eligible = 1',
    [electionId]
  );
  const [partR] = await dbQuery<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM voter_participation WHERE election_id = ?',
    [electionId]
  );

  const eligible = Number(eligR?.cnt || 0);
  const participated = Number(partR?.cnt || 0);
  const turnoutPct = eligible > 0 ? Number(((participated / eligible) * 100).toFixed(1)) : 0;
  const secondsRemaining = Math.max(0, Math.floor((new Date(el.end_at).getTime() - Date.now()) / 1000));

  const trend = await dbQuery<RowDataPacket[]>(
    `SELECT DATE_FORMAT(participated_at, '%Y-%m-%d %H:00') AS hour_bucket, COUNT(*) AS votes
     FROM voter_participation
     WHERE election_id = ?
     GROUP BY hour_bucket
     ORDER BY hour_bucket ASC
     LIMIT 24`,
    [electionId]
  );

  const lowTurnoutWarning = el.status === 'active' && eligible > 0 && turnoutPct < Number(el.low_turnout_threshold);

  let liveCounts: RowDataPacket[] | null = null;
  if (Number(el.allow_live_counts) === 1 && user.role_slug === 'admin') {
    liveCounts = await dbQuery<RowDataPacket[]>(
      `SELECT cp.full_name, COUNT(bs.id) AS votes
       FROM election_candidates ec
       INNER JOIN candidate_profiles cp ON cp.id = ec.candidate_id
       LEFT JOIN ballot_selections bs ON bs.election_id = ec.election_id AND bs.candidate_id = ec.candidate_id
       WHERE ec.election_id = ?
       GROUP BY cp.id, cp.full_name
       ORDER BY votes DESC`,
      [electionId]
    );
  }

  return jsonSuccess({
    election: {
      id: Number(el.id),
      code: el.election_code,
      title: el.title,
      status: el.status,
      start_at: el.start_at,
      end_at: el.end_at,
      seconds_remaining: secondsRemaining,
      low_turnout_threshold: Number(el.low_turnout_threshold),
    },
    metrics: {
      eligible,
      participated,
      pending: Math.max(0, eligible - participated),
      turnout_pct: turnoutPct,
      low_turnout_warning: lowTurnoutWarning,
    },
    trend,
    live_counts: liveCounts,
    server_time: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });
}
