import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { jsonSuccess } from '@/lib/security';

export async function GET() {
  const auth = await requireApiRole();
  if ('error' in auth) return auth.error;

  const { user } = auth;

  if (user.role_slug === 'admin') {
    const [votersR] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'voter'");
    const [elTotalR] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM elections WHERE status <> 'archived'");
    const [elActiveR] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM elections WHERE status = 'active'");
    const [elCompR] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM elections WHERE status = 'completed'");
    const [candR] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM candidate_profiles');
    const [eligR] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM election_voter_eligibility WHERE is_eligible = 1');
    const [partR] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM voter_participation');

    const eligTotal = Number(eligR?.cnt || 0);
    const partTotal = Number(partR?.cnt || 0);

    const turnoutSeries = await dbQuery<RowDataPacket[]>(`
      SELECT e.election_code, e.title,
             (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible,
             (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS participated
      FROM elections e WHERE e.status <> 'archived' ORDER BY e.start_at DESC LIMIT 6
    `);
    const deptSeries = await dbQuery<RowDataPacket[]>(`
      SELECT d.name, COUNT(DISTINCT vp_u.id) AS voters, COUNT(DISTINCT vpart.id) AS participations
      FROM departments d
      LEFT JOIN voter_profiles vp_u ON vp_u.department_id = d.id
      LEFT JOIN voter_participation vpart ON vpart.user_id = vp_u.user_id
      GROUP BY d.id, d.name ORDER BY voters DESC
    `);
    const activeList = await dbQuery<RowDataPacket[]>(`
      SELECT e.*,
             (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible,
             (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS participated
      FROM elections e WHERE e.status IN ('active','paused') ORDER BY e.end_at ASC LIMIT 4
    `);
    const upcomingList = await dbQuery<RowDataPacket[]>(`
      SELECT e.*, (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id) AS cand_count
      FROM elections e WHERE e.status IN ('scheduled','draft') ORDER BY e.start_at ASC LIMIT 5
    `);
    const recentActivity = await dbQuery<RowDataPacket[]>(`
      SELECT a.*, u.full_name, u.user_code
      FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
      ORDER BY a.created_at DESC LIMIT 8
    `);

    return jsonSuccess({
      stats: {
        totalVoters: Number(votersR?.cnt || 0),
        totalElections: Number(elTotalR?.cnt || 0),
        activeElections: Number(elActiveR?.cnt || 0),
        completedElections: Number(elCompR?.cnt || 0),
        totalCandidates: Number(candR?.cnt || 0),
        overallTurnout: eligTotal > 0 ? Number(((partTotal / eligTotal) * 100).toFixed(1)) : 0,
        eligTotal,
        partTotal,
      },
      turnoutSeries,
      deptSeries,
      activeList,
      upcomingList,
      recentActivity,
    });
  }

  if (user.role_slug === 'election_officer') {
    const assigned = await dbQuery<RowDataPacket[]>(
      `SELECT e.*, eo.can_manage_voters, eo.can_pause_election,
              (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
              (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS part_count,
              (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count
       FROM election_officers eo
       INNER JOIN elections e ON e.id = eo.election_id
       WHERE eo.officer_user_id = ? AND e.status <> 'archived'
       ORDER BY FIELD(e.status, 'active', 'paused', 'scheduled', 'completed', 'draft'), e.end_at ASC`,
      [user.id]
    );
    const [pendingR] = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'voter' AND (u.account_status = 'pending' OR u.verification_status = 'unverified')"
    );
    return jsonSuccess({ assigned, pendingVoters: Number(pendingR?.cnt || 0) });
  }

  if (user.role_slug === 'candidate') {
    const cpRows = await dbQuery<RowDataPacket[]>(
      `SELECT cp.*, d.name AS dept_name
       FROM candidate_profiles cp
       LEFT JOIN departments d ON d.id = cp.department_id
       WHERE cp.user_id = ? LIMIT 1`,
      [user.id]
    );
    const candidate = cpRows[0] || null;
    const assignedElections = candidate
      ? await dbQuery<RowDataPacket[]>(
          `SELECT e.*, ec.position_label, ec.status AS ballot_status
           FROM election_candidates ec
           INNER JOIN elections e ON e.id = ec.election_id
           WHERE ec.candidate_id = ? AND e.status <> 'archived'
           ORDER BY e.start_at DESC`,
          [candidate.id]
        )
      : [];
    return jsonSuccess({ candidate, assignedElections });
  }

  // Voter overview
  const elections = await dbQuery<RowDataPacket[]>(
    `SELECT e.*, vp.receipt_code, vp.participated_at,
            (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count
     FROM election_voter_eligibility eve
     INNER JOIN elections e ON e.id = eve.election_id
     LEFT JOIN voter_participation vp ON vp.election_id = e.id AND vp.user_id = eve.user_id
     WHERE eve.user_id = ? AND eve.is_eligible = 1 AND e.status <> 'archived'
     ORDER BY FIELD(e.status, 'active', 'scheduled', 'paused', 'completed', 'draft'), e.end_at ASC`,
    [user.id]
  );
  return jsonSuccess({ elections });
}
