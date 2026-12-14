import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery, withTransaction } from '@/lib/db';
import { isOfficerAssigned, requireApiRole } from '@/lib/routeGuards';
import { generateCode, getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';
import { finalizeAndPublishResults, notifyEligibleVoters } from '@/lib/lifecycle';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const id = Number(req.nextUrl.searchParams.get('id') || 0);
  const statusFilter = (req.nextUrl.searchParams.get('status') || '').trim();

  if (id > 0) {
    if (user.role_slug === 'election_officer' && !(await isOfficerAssigned(user.id, id))) {
      return jsonError('Not assigned to this election.', 403);
    }
    const rows = await dbQuery<RowDataPacket[]>('SELECT * FROM elections WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) return jsonError('Election not found.', 404);
    const candRows = await dbQuery<RowDataPacket[]>(
      'SELECT candidate_id FROM election_candidates WHERE election_id = ?',
      [id]
    );
    return jsonSuccess({
      election: rows[0],
      candidateIds: candRows.map((c) => Number(c.candidate_id)),
    });
  }

  let sql = `
    SELECT e.*, d.name AS dept_name,
           (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS part_count
    FROM elections e
    LEFT JOIN departments d ON d.id = e.eligible_department_id
  `;
  const params: unknown[] = [];
  if (user.role_slug === 'election_officer') {
    sql += ' INNER JOIN election_officers eo ON eo.election_id = e.id AND eo.officer_user_id = ?';
    params.push(user.id);
  }
  sql += ' WHERE 1=1';
  if (statusFilter) {
    sql += ' AND e.status = ?';
    params.push(statusFilter);
  }
  sql += ' ORDER BY e.created_at DESC';

  const elections = await dbQuery<RowDataPacket[]>(sql, params);
  const departments = await dbQuery<RowDataPacket[]>('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name');
  return jsonSuccess({ elections, departments });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const body = await req.json().catch(() => null);
  if (!body) return jsonError('Invalid payload.', 400);

  const action = String(body.action || '');
  const ip = getClientIp(req);

  // Create or update draft/scheduled election (Admin only)
  if (action === 'save') {
    if (user.role_slug !== 'admin') return jsonError('Only administrators can create or edit elections.', 403);

    const editId = Number(body.id || 0);
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const category = String(body.category || 'General').trim();
    const instructions = String(body.instructions || '').trim();
    const eligibleGroup = String(body.eligible_group || 'All Verified Voters').trim();
    const deptId = body.eligible_department_id ? Number(body.eligible_department_id) : null;
    const classGroup = String(body.eligible_class_group || '').trim() || null;
    const maxSelections = Math.max(1, Number(body.max_selections || 1));
    const startAt = String(body.start_at || '').trim();
    const endAt = String(body.end_at || '').trim();
    let status = String(body.status || 'draft');
    const resultPolicy = String(body.result_policy || 'after_close');
    const releaseAtRaw = String(body.results_release_at || '').trim() || null;
    const allowLive = body.allow_live_counts ? 1 : 0;
    const lowTurnout = Math.max(1, Math.min(100, Number(body.low_turnout_threshold || 30)));
    const candIds: number[] = Array.isArray(body.candidate_ids) ? body.candidate_ids.map(Number).filter((n: number) => n > 0) : [];
    const autoAssign = Boolean(body.auto_assign_voters);

    if (title.length < 4) return jsonError('Election title must be at least 4 characters.', 422);
    const startTs = Date.parse(startAt);
    const endTs = Date.parse(endAt);
    if (!startTs || !endTs || endTs <= startTs) {
      return jsonError('Invalid schedule: End date & time must be strictly after Start date & time.', 422);
    }

    if (!['draft', 'scheduled', 'active'].includes(status)) status = 'draft';
    if (['scheduled', 'active'].includes(status) && candIds.length < 1) {
      return jsonError('Select at least 1 approved candidate before publishing or scheduling.', 422);
    }
    if (candIds.length > 0 && maxSelections > candIds.length) {
      return jsonError('Maximum selections cannot exceed total assigned candidates.', 422);
    }

    let releaseAtSql: string | null = null;
    if (resultPolicy === 'scheduled_release') {
      const relTs = releaseAtRaw ? Date.parse(releaseAtRaw) : NaN;
      if (!relTs || relTs < endTs) {
        return jsonError('Scheduled release timestamp must be at or after election end time.', 422);
      }
      releaseAtSql = new Date(relTs).toISOString().slice(0, 19).replace('T', ' ');
    }

    const startSql = startAt.replace('T', ' ').slice(0, 19);
    const endSql = endAt.replace('T', ' ').slice(0, 19);
    const now = Date.now();
    if (status === 'active' && startTs > now) status = 'scheduled';
    if (status === 'scheduled' && startTs <= now && endTs > now) status = 'active';

    if (editId > 0) {
      const existing = await dbQuery<RowDataPacket[]>('SELECT status FROM elections WHERE id = ? LIMIT 1', [editId]);
      if (!existing.length) return jsonError('Election not found.', 404);
      if (!['draft', 'scheduled'].includes(String(existing[0].status))) {
        return jsonError('Ballot configuration cannot be edited after voting begins.', 422);
      }
    }

    const savedId = await withTransaction(async (conn) => {
      let eid = editId;
      if (editId > 0) {
        await conn.execute(
          `UPDATE elections
           SET title=?, description=?, category=?, instructions=?, eligible_group=?,
               eligible_department_id=?, eligible_class_group=?, max_selections=?,
               start_at=?, end_at=?, status=?, result_policy=?, results_release_at=?,
               allow_live_counts=?, low_turnout_threshold=?
           WHERE id=?`,
          [
            title, description, category, instructions, eligibleGroup,
            deptId, classGroup, maxSelections, startSql, endSql, status,
            resultPolicy, releaseAtSql, allowLive, lowTurnout, editId,
          ]
        );
        await conn.execute('DELETE FROM election_candidates WHERE election_id = ?', [eid]);
      } else {
        const code = generateCode('ELC', 6);
        const [res]: any = await conn.execute(
          `INSERT INTO elections (
             election_code, title, description, category, instructions,
             eligible_group, eligible_department_id, eligible_class_group,
             max_selections, start_at, end_at, status, result_policy,
             results_release_at, allow_live_counts, low_turnout_threshold, created_by
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            code, title, description, category, instructions,
            eligibleGroup, deptId, classGroup, maxSelections, startSql, endSql,
            status, resultPolicy, releaseAtSql, allowLive, lowTurnout, user.id,
          ]
        );
        eid = Number(res.insertId);
      }

      let order = 1;
      for (const cid of candIds) {
        await conn.execute(
          'INSERT INTO election_candidates (election_id, candidate_id, ballot_order) VALUES (?, ?, ?)',
          [eid, cid, order++]
        );
      }

      if (autoAssign) {
        let vSql = `
          SELECT u.id FROM users u
          INNER JOIN roles r ON r.id = u.role_id
          LEFT JOIN voter_profiles vp ON vp.user_id = u.id
          WHERE r.slug = 'voter' AND u.account_status = 'active' AND u.verification_status = 'verified'
            AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
        `;
        const vParams: (string | number)[] = [];
        if (deptId) {
          vSql += ' AND u.department_id = ?';
          vParams.push(deptId);
        }
        if (classGroup) {
          vSql += ' AND u.class_group = ?';
          vParams.push(classGroup);
        }
        const [voters] = await conn.execute<RowDataPacket[]>(vSql, vParams);
        for (const v of voters) {
          await conn.execute(
            `INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by)
             VALUES (?, ?, 1, ?)
             ON DUPLICATE KEY UPDATE is_eligible = 1`,
            [eid, Number(v.id), user.id]
          );
        }
      }

      return eid;
    });

    await logAudit({
      userId: user.id,
      actionType: editId > 0 ? 'ELECTION_UPDATED' : 'ELECTION_CREATED',
      entityType: 'election',
      entityId: String(savedId),
      details: `Saved election '${title}' (${status})`,
      ipAddress: ip,
    });
    if (status === 'active') {
      await notifyEligibleVoters(savedId, 'election_started', `Election Open: ${title}`, 'You are eligible to cast your ballot now.', 'info');
    }

    return jsonSuccess({ id: savedId }, 'Election saved successfully.');
  }

  // Lifecycle actions on existing election
  const electionId = Number(body.election_id || 0);
  if (electionId <= 0) return jsonError('Invalid election ID.', 400);

  const elRows = await dbQuery<RowDataPacket[]>('SELECT * FROM elections WHERE id = ? LIMIT 1', [electionId]);
  if (!elRows.length) return jsonError('Election not found.', 404);
  const election = elRows[0];

  if (user.role_slug === 'election_officer') {
    const assignRows = await dbQuery<RowDataPacket[]>(
      'SELECT can_pause_election FROM election_officers WHERE election_id = ? AND officer_user_id = ? LIMIT 1',
      [electionId, user.id]
    );
    if (!assignRows.length || !['pause', 'resume'].includes(action) || Number(assignRows[0].can_pause_election) !== 1) {
      return jsonError('You are not authorized to perform this lifecycle action.', 403);
    }
  }

  if (action === 'assign_voters') {
    const deptFilter = Number(body.department_id || 0);
    let vSql = `
      SELECT u.id FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      LEFT JOIN voter_profiles vp ON vp.user_id = u.id
      WHERE r.slug = 'voter' AND u.account_status = 'active' AND u.verification_status = 'verified'
        AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
    `;
    const vParams: unknown[] = [];
    if (deptFilter > 0) {
      vSql += ' AND u.department_id = ?';
      vParams.push(deptFilter);
    }
    const voters = await dbQuery<RowDataPacket[]>(vSql, vParams);
    for (const v of voters) {
      await dbExecute(
        `INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by)
         VALUES (?, ?, 1, ?)
         ON DUPLICATE KEY UPDATE is_eligible = 1, assigned_by = VALUES(assigned_by)`,
        [electionId, Number(v.id), user.id]
      );
    }
    await logAudit({
      userId: user.id,
      actionType: 'ELECTION_ELIGIBILITY_BULK_ASSIGNED',
      entityType: 'election',
      entityId: String(electionId),
      details: `Assigned ${voters.length} eligible voters`,
      ipAddress: ip,
    });
    return jsonSuccess({}, `Assigned ${voters.length} verified voter(s) to election.`);
  }

  if (action === 'publish' || action === 'schedule') {
    const cRows = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM election_candidates WHERE election_id = ? AND status = 'active'",
      [electionId]
    );
    if (Number(cRows[0]?.cnt || 0) < 1) {
      return jsonError('Add at least one approved candidate before publishing.', 422);
    }
    const now = Date.now();
    const startTs = new Date(election.start_at).getTime();
    const endTs = new Date(election.end_at).getTime();
    if (endTs <= startTs) return jsonError('End time must be after start time.', 422);
    const nextStatus = startTs <= now && endTs > now ? 'active' : startTs > now ? 'scheduled' : 'completed';
    await dbExecute('UPDATE elections SET status = ? WHERE id = ?', [nextStatus, electionId]);
    await logAudit({
      userId: user.id,
      actionType: 'ELECTION_PUBLISHED',
      entityType: 'election',
      entityId: String(electionId),
      details: `Transitioned to ${nextStatus}`,
      ipAddress: ip,
    });
    if (nextStatus === 'active') {
      await notifyEligibleVoters(electionId, 'election_started', `Election Open: ${election.title}`, 'Voting is now open.', 'info');
    }
    return jsonSuccess({ status: nextStatus }, `Election updated to ${nextStatus}.`);
  }

  if (action === 'pause') {
    if (election.status !== 'active') return jsonError('Only active elections can be paused.', 422);
    await dbExecute("UPDATE elections SET status = 'paused' WHERE id = ?", [electionId]);
    await logAudit({ userId: user.id, actionType: 'ELECTION_PAUSED', entityType: 'election', entityId: String(electionId), details: 'Election paused', ipAddress: ip, status: 'warning' });
    return jsonSuccess({ status: 'paused' }, 'Election paused.');
  }

  if (action === 'resume') {
    if (election.status !== 'paused') return jsonError('Only paused elections can be resumed.', 422);
    if (new Date(election.end_at).getTime() <= Date.now()) return jsonError('End time has passed; close election instead.', 422);
    await dbExecute("UPDATE elections SET status = 'active' WHERE id = ?", [electionId]);
    await logAudit({ userId: user.id, actionType: 'ELECTION_RESUMED', entityType: 'election', entityId: String(electionId), details: 'Election resumed', ipAddress: ip });
    return jsonSuccess({ status: 'active' }, 'Election resumed.');
  }

  if (action === 'close') {
    if (!['active', 'paused', 'scheduled'].includes(String(election.status))) {
      return jsonError('Election is already closed or archived.', 422);
    }
    await dbExecute("UPDATE elections SET status = 'completed' WHERE id = ?", [electionId]);
    await logAudit({ userId: user.id, actionType: 'ELECTION_CLOSED', entityType: 'election', entityId: String(electionId), details: 'Election manually closed', ipAddress: ip });
    if (election.result_policy === 'after_close') {
      await finalizeAndPublishResults(electionId);
    }
    return jsonSuccess({ status: 'completed' }, 'Election closed.');
  }

  if (action === 'publish_results') {
    if (election.status !== 'completed') return jsonError('Close election before publishing official results.', 422);
    if (Number(election.results_locked) === 1) return jsonError('Results are already finalized and locked.', 422);
    const ok = await finalizeAndPublishResults(electionId);
    if (!ok) return jsonError('Failed to compute and publish results.', 500);
    await logAudit({ userId: user.id, actionType: 'RESULTS_PUBLISHED', entityType: 'election', entityId: String(electionId), details: 'Official results tallied and locked', ipAddress: ip });
    await notifyEligibleVoters(electionId, 'results_published', `Results Published: ${election.title}`, 'Official election results are now available.', 'success');
    return jsonSuccess({ results_published: 1 }, 'Official results published and locked.');
  }

  if (action === 'archive') {
    await dbExecute("UPDATE elections SET status = 'archived' WHERE id = ?", [electionId]);
    await logAudit({ userId: user.id, actionType: 'ELECTION_ARCHIVED', entityType: 'election', entityId: String(electionId), details: 'Election archived', ipAddress: ip });
    return jsonSuccess({ status: 'archived' }, 'Election archived.');
  }

  if (action === 'duplicate') {
    const newCode = generateCode('ELC', 6);
    const newId = await withTransaction(async (conn) => {
      const [res]: any = await conn.execute(
        `INSERT INTO elections (
           election_code, title, description, category, instructions,
           eligible_group, eligible_department_id, eligible_class_group,
           max_selections, start_at, end_at, status, result_policy,
           allow_live_counts, low_turnout_threshold, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 8 DAY), 'draft', ?, ?, ?, ?)`,
        [
          newCode, `${election.title} (Copy)`, election.description, election.category, election.instructions,
          election.eligible_group, election.eligible_department_id, election.eligible_class_group,
          election.max_selections, election.result_policy, election.allow_live_counts, election.low_turnout_threshold, user.id,
        ]
      );
      const nid = Number(res.insertId);
      const [cands] = await conn.execute<RowDataPacket[]>('SELECT candidate_id, ballot_order, position_label FROM election_candidates WHERE election_id = ?', [electionId]);
      for (const c of cands) {
        await conn.execute('INSERT INTO election_candidates (election_id, candidate_id, ballot_order, position_label) VALUES (?, ?, ?, ?)', [nid, c.candidate_id, c.ballot_order, c.position_label]);
      }
      const [eligs] = await conn.execute<RowDataPacket[]>('SELECT user_id, is_eligible FROM election_voter_eligibility WHERE election_id = ?', [electionId]);
      for (const v of eligs) {
        await conn.execute('INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by) VALUES (?, ?, ?, ?)', [nid, v.user_id, v.is_eligible, user.id]);
      }
      return nid;
    });
    await logAudit({ userId: user.id, actionType: 'ELECTION_DUPLICATED', entityType: 'election', entityId: String(newId), details: `Duplicated from #${electionId}`, ipAddress: ip });
    return jsonSuccess({ new_election_id: newId }, 'Election configuration duplicated as draft.');
  }

  return jsonError('Unsupported election action.', 400);
}
