import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { jsonSuccess } from '@/lib/security';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const sp = req.nextUrl.searchParams;
  const from = (sp.get('from') || '').trim();
  const to = (sp.get('to') || '').trim();
  const electionId = Number(sp.get('election_id') || 0);
  const deptId = Number(sp.get('department_id') || 0);
  const classGroup = (sp.get('class_group') || '').trim();
  const status = (sp.get('status') || '').trim();

  const where = ['1=1'];
  const params: unknown[] = [];
  if (from) {
    where.push('e.start_at >= ?');
    params.push(`${from} 00:00:00`);
  }
  if (to) {
    where.push('e.end_at <= ?');
    params.push(`${to} 23:59:59`);
  }
  if (electionId > 0) {
    where.push('e.id = ?');
    params.push(electionId);
  }
  if (deptId > 0) {
    where.push('(e.eligible_department_id = ? OR e.eligible_department_id IS NULL)');
    params.push(deptId);
  }
  if (status) {
    where.push('e.status = ?');
    params.push(status);
  }

  const electionRows = await dbQuery<RowDataPacket[]>(
    `SELECT e.*,
            (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
            (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS part_count
     FROM elections e
     WHERE ${where.join(' AND ')}
     ORDER BY e.start_at DESC`,
    params
  );

  const deptTurnout = await dbQuery<RowDataPacket[]>(
    `SELECT d.name AS dept_name,
            COUNT(DISTINCT u.id) AS total_voters,
            COUNT(DISTINCT vp.id) AS total_votes
     FROM departments d
     LEFT JOIN users u ON u.department_id = d.id AND u.role_id = (SELECT id FROM roles WHERE slug='voter' LIMIT 1)
     LEFT JOIN voter_participation vp ON vp.user_id = u.id
     ${deptId > 0 ? 'WHERE d.id = ?' : ''}
     GROUP BY d.id, d.name
     ORDER BY total_voters DESC`,
    deptId > 0 ? [deptId] : []
  );

  let classSql = `
    SELECT COALESCE(NULLIF(u.class_group,''), 'Unassigned') AS class_label,
           COUNT(DISTINCT u.id) AS voters,
           COUNT(DISTINCT vp.id) AS votes
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN voter_participation vp ON vp.user_id = u.id
    WHERE r.slug = 'voter'
  `;
  const classParams: unknown[] = [];
  if (classGroup) {
    classSql += ' AND u.class_group LIKE ?';
    classParams.push(`%${classGroup}%`);
  }
  classSql += ' GROUP BY class_label ORDER BY voters DESC LIMIT 10';
  const classTurnout = await dbQuery<RowDataPacket[]>(classSql, classParams);

  const candPerf = await dbQuery<RowDataPacket[]>(`
    SELECT e.election_code, cp.full_name, er.vote_count, er.vote_percentage, er.is_winner
    FROM election_results er
    INNER JOIN elections e ON e.id = er.election_id
    INNER JOIN candidate_profiles cp ON cp.id = er.candidate_id
    WHERE e.results_published = 1
    ORDER BY e.results_published_at DESC, er.rank_order ASC
    LIMIT 12
  `);

  const allElections = await dbQuery<RowDataPacket[]>('SELECT id, election_code, title FROM elections ORDER BY start_at DESC');
  const departments = await dbQuery<RowDataPacket[]>('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name');

  return jsonSuccess({ electionRows, deptTurnout, classTurnout, candPerf, allElections, departments });
}
