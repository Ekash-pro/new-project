import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { jsonSuccess } from '@/lib/security';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole();
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const isAdmin = user.role_slug === 'admin';
  const selectedIdParam = Number(req.nextUrl.searchParams.get('election_id') || 0);

  const elections = isAdmin
    ? await dbQuery<RowDataPacket[]>(
        "SELECT * FROM elections WHERE status IN ('completed', 'archived') OR results_published = 1 ORDER BY end_at DESC"
      )
    : await dbQuery<RowDataPacket[]>(
        `SELECT * FROM elections
         WHERE results_published = 1 AND (results_release_at IS NULL OR results_release_at <= NOW())
         ORDER BY results_published_at DESC, end_at DESC`
      );

  const selectedId = selectedIdParam > 0 ? selectedIdParam : Number(elections[0]?.id || 0);
  const selected = elections.find((e) => Number(e.id) === selectedId) || null;

  let results: RowDataPacket[] = [];
  const summary = { eligible: 0, participated: 0, valid_ballots: 0, invalid_ballots: 0, turnout: 0 };

  if (selected) {
    const eid = Number(selected.id);
    const [elig] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM election_voter_eligibility WHERE election_id = ? AND is_eligible = 1', [eid]);
    const [part] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM voter_participation WHERE election_id = ?', [eid]);
    const [validB] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM ballots WHERE election_id = ? AND is_valid = 1', [eid]);
    const [invB] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM ballots WHERE election_id = ? AND is_valid = 0', [eid]);

    summary.eligible = Number(elig?.cnt || 0);
    summary.participated = Number(part?.cnt || 0);
    summary.valid_ballots = Number(validB?.cnt || 0);
    summary.invalid_ballots = Number(invB?.cnt || 0);
    summary.turnout = summary.eligible > 0 ? Number(((summary.participated / summary.eligible) * 100).toFixed(1)) : 0;

    if (Number(selected.results_published) === 1) {
      results = await dbQuery<RowDataPacket[]>(
        `SELECT er.*, cp.full_name, cp.candidate_code, cp.position_title, cp.photo_path, d.name AS dept_name
         FROM election_results er
         INNER JOIN candidate_profiles cp ON cp.id = er.candidate_id
         LEFT JOIN departments d ON d.id = cp.department_id
         WHERE er.election_id = ?
         ORDER BY er.rank_order ASC`,
        [eid]
      );
    }
  }

  return jsonSuccess({ elections, selected, summary, results });
}
