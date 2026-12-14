import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { getClientIp, logAudit } from '@/lib/security';

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const sp = req.nextUrl.searchParams;
  const scope = sp.get('scope') || 'analytics';
  const electionId = Number(sp.get('election_id') || 0);
  const deptId = Number(sp.get('department_id') || 0);
  const statusFilter = (sp.get('status') || '').trim();

  await logAudit({
    userId: user.id,
    actionType: 'REPORT_EXPORTED',
    entityType: scope,
    entityId: String(electionId),
    details: `Exported CSV report (${scope})`,
    ipAddress: getClientIp(req),
  });

  const lines: string[] = [];

  if (scope === 'results' && electionId > 0) {
    const elRows = await dbQuery<RowDataPacket[]>('SELECT * FROM elections WHERE id = ? AND results_published = 1 LIMIT 1', [electionId]);
    if (!elRows.length) {
      lines.push('Error,Results are not published or election not found');
    } else {
      const el = elRows[0];
      lines.push('Election Code,Election Title,Rank,Candidate Code,Candidate Name,Votes,Percentage,Winner');
      const rows = await dbQuery<RowDataPacket[]>(
        `SELECT er.*, cp.candidate_code, cp.full_name
         FROM election_results er
         INNER JOIN candidate_profiles cp ON cp.id = er.candidate_id
         WHERE er.election_id = ?
         ORDER BY er.rank_order ASC`,
        [electionId]
      );
      for (const r of rows) {
        lines.push([
          el.election_code,
          el.title,
          r.rank_order,
          r.candidate_code,
          r.full_name,
          r.vote_count,
          `${r.vote_percentage}%`,
          r.is_winner ? 'Yes' : 'No',
        ].map(csvCell).join(','));
      }
    }
  } else {
    lines.push('Election Code,Title,Category,Status,Start,End,Eligible Voters,Participants,Turnout %');
    let sql = `
      SELECT e.*,
             (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
             (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS participated_count
      FROM elections e
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (electionId > 0) {
      sql += ' AND e.id = ?';
      params.push(electionId);
    }
    if (deptId > 0) {
      sql += ' AND (e.eligible_department_id = ? OR e.eligible_department_id IS NULL)';
      params.push(deptId);
    }
    if (statusFilter) {
      sql += ' AND e.status = ?';
      params.push(statusFilter);
    }
    sql += ' ORDER BY e.start_at DESC';
    const rows = await dbQuery<RowDataPacket[]>(sql, params);
    for (const r of rows) {
      const elig = Number(r.eligible_count);
      const part = Number(r.participated_count);
      const pct = elig > 0 ? ((part / elig) * 100).toFixed(2) : '0.00';
      lines.push([
        r.election_code,
        r.title,
        r.category,
        r.status,
        r.start_at,
        r.end_at,
        elig,
        part,
        `${pct}%`,
      ].map(csvCell).join(','));
    }
  }

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="votechain_${scope}_${Date.now()}.csv"`,
    },
  });
}
