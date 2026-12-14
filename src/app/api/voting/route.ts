import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery, withTransaction } from '@/lib/db';
import { isVoterEligible, requireApiRole } from '@/lib/routeGuards';
import { getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['voter']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const electionId = Number(req.nextUrl.searchParams.get('election_id') || 0);

  if (electionId > 0) {
    if (!(await isVoterEligible(user.id, electionId))) {
      return jsonError('You are not eligible to access this ballot.', 403);
    }

    const receiptRows = await dbQuery<RowDataPacket[]>(
      `SELECT vp.receipt_code, vp.participated_at, e.title, e.election_code, e.results_published
       FROM voter_participation vp
       INNER JOIN elections e ON e.id = vp.election_id
       WHERE vp.election_id = ? AND vp.user_id = ? LIMIT 1`,
      [electionId, user.id]
    );
    if (receiptRows.length) {
      return jsonSuccess({ alreadyVoted: true, receipt: receiptRows[0] });
    }

    const elRows = await dbQuery<RowDataPacket[]>('SELECT * FROM elections WHERE id = ? LIMIT 1', [electionId]);
    const el = elRows[0];
    if (!el || el.status !== 'active' || Date.now() < new Date(el.start_at).getTime() || Date.now() > new Date(el.end_at).getTime()) {
      return jsonError('This election is not currently open for voting.', 409);
    }

    const candidates = await dbQuery<RowDataPacket[]>(
      `SELECT cp.*, d.name AS dept_name
       FROM election_candidates ec
       INNER JOIN candidate_profiles cp ON cp.id = ec.candidate_id
       LEFT JOIN departments d ON d.id = cp.department_id
       WHERE ec.election_id = ? AND ec.status = 'active' AND cp.approval_status = 'approved'
       ORDER BY ec.ballot_order ASC, cp.full_name ASC`,
      [electionId]
    );

    return jsonSuccess({ alreadyVoted: false, election: el, candidates });
  }

  const eligibleElections = await dbQuery<RowDataPacket[]>(
    `SELECT e.*, vp.receipt_code, vp.participated_at,
            (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count
     FROM election_voter_eligibility eve
     INNER JOIN elections e ON e.id = eve.election_id
     LEFT JOIN voter_participation vp ON vp.election_id = e.id AND vp.user_id = eve.user_id
     WHERE eve.user_id = ? AND eve.is_eligible = 1 AND e.status <> 'archived'
     ORDER BY FIELD(e.status, 'active', 'scheduled', 'paused', 'completed', 'draft'), e.end_at ASC`,
    [user.id]
  );

  return jsonSuccess({ elections: eligibleElections });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole(['voter']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const ip = getClientIp(req);
  const body = await req.json().catch(() => null);
  const electionId = Number(body?.election_id || 0);
  const confirmed = Boolean(body?.confirmed);
  const rawSelections = Array.isArray(body?.candidate_ids) ? body.candidate_ids : [];

  if (electionId <= 0) return jsonError('Invalid election selected.', 400);
  if (!confirmed) return jsonError('Please explicitly confirm your ballot before submitting.', 422);

  const candidateIds: number[] = Array.from(
    new Set<number>(rawSelections.map((x: unknown) => Number(x)).filter((n: number) => n > 0))
  );
  if (candidateIds.length === 0) return jsonError('Please select at least one candidate.', 422);

  try {
    const receiptCode = await withTransaction(async (conn) => {
      // 1. Lock election row and validate server time window
      const [elRows] = await conn.execute<RowDataPacket[]>(
        'SELECT id, title, status, start_at, end_at, max_selections, NOW() AS db_now FROM elections WHERE id = ? LIMIT 1 FOR UPDATE',
        [electionId]
      );
      if (!elRows.length) throw Object.assign(new Error('Election not found.'), { statusCode: 404 });
      const el = elRows[0];

      const dbNow = new Date(el.db_now).getTime();
      if (el.status !== 'active') {
        throw Object.assign(new Error(`This election is not accepting ballots (status: ${el.status}).`), { statusCode: 409 });
      }
      if (dbNow < new Date(el.start_at).getTime() || dbNow > new Date(el.end_at).getTime()) {
        throw Object.assign(new Error('Voting is outside the official election schedule window.'), { statusCode: 409 });
      }

      // 2. Lock eligibility row
      const [eligRows] = await conn.execute<RowDataPacket[]>(
        `SELECT eve.id
         FROM election_voter_eligibility eve
         INNER JOIN users u ON u.id = eve.user_id
         LEFT JOIN voter_profiles vp ON vp.user_id = u.id
         WHERE eve.election_id = ?
           AND eve.user_id = ?
           AND eve.is_eligible = 1
           AND u.account_status = 'active'
           AND u.verification_status = 'verified'
           AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
         LIMIT 1 FOR UPDATE`,
        [electionId, user.id]
      );
      if (!eligRows.length) {
        throw Object.assign(new Error('You are not eligible to vote in this election.'), { statusCode: 403 });
      }

      // 3. Enforce unique participation (guards concurrent double submissions)
      const [partRows] = await conn.execute<RowDataPacket[]>(
        'SELECT id FROM voter_participation WHERE election_id = ? AND user_id = ? LIMIT 1 FOR UPDATE',
        [electionId, user.id]
      );
      if (partRows.length) {
        throw Object.assign(new Error('You have already cast your ballot for this election.'), { statusCode: 409 });
      }

      // 4. Enforce max_selections and valid active approved candidates
      const maxSel = Math.max(1, Number(el.max_selections));
      if (candidateIds.length > maxSel) {
        throw Object.assign(new Error(`You may select at most ${maxSel} candidate(s) for this election.`), { statusCode: 422 });
      }

      const placeholders = candidateIds.map(() => '?').join(',');
      const [validRows] = await conn.execute<RowDataPacket[]>(
        `SELECT ec.candidate_id
         FROM election_candidates ec
         INNER JOIN candidate_profiles cp ON cp.id = ec.candidate_id
         WHERE ec.election_id = ?
           AND ec.status = 'active'
           AND cp.approval_status = 'approved'
           AND ec.candidate_id IN (${placeholders})`,
        [electionId, ...candidateIds]
      );
      if (validRows.length !== candidateIds.length) {
        throw Object.assign(new Error('One or more selected candidates are not valid for this election.'), { statusCode: 422 });
      }

      // 5. Record participation receipt (NO candidate choices stored)
      const rcpt = `VC-RCPT-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const ipHash = crypto.createHash('sha256').update(`${ip}|${new Date().toISOString().slice(0, 10)}`).digest('hex');
      await conn.execute(
        'INSERT INTO voter_participation (election_id, user_id, receipt_code, ip_hash) VALUES (?, ?, ?, ?)',
        [electionId, user.id, rcpt, ipHash]
      );

      // 6. Record anonymous ballot & selections (NO user_id or receipt_code link)
      const ballotToken = crypto.randomBytes(32).toString('hex');
      const [bRes]: any = await conn.execute(
        'INSERT INTO ballots (election_id, ballot_token, is_valid) VALUES (?, ?, 1)',
        [electionId, ballotToken]
      );
      const ballotId = Number(bRes.insertId);
      for (const cid of candidateIds) {
        await conn.execute(
          'INSERT INTO ballot_selections (ballot_id, election_id, candidate_id) VALUES (?, ?, ?)',
          [ballotId, electionId, cid]
        );
      }

      return rcpt;
    });

    // 7. Audit participation only (zero ballot selection info)
    await logAudit({
      userId: user.id,
      actionType: 'BALLOT_CAST',
      entityType: 'election',
      entityId: String(electionId),
      details: 'Voter cast verified anonymous ballot',
      ipAddress: ip,
      status: 'success',
    });

    return jsonSuccess(
      { receipt_code: receiptCode, election_id: electionId, redirect_url: `/voter/confirmation?election_id=${electionId}` },
      'Your ballot has been securely cast.'
    );
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY' || err?.errno === 1062) {
      return jsonError('Duplicate ballot prevented: you have already participated in this election.', 409);
    }
    return jsonError(err?.message || 'Unable to submit ballot.', err?.statusCode || 500);
  }
}
