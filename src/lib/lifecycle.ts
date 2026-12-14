import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery, withTransaction } from './db';

export async function syncElectionStatuses(): Promise<void> {
  try {
    await dbExecute(`
      UPDATE elections
      SET status = 'active'
      WHERE status = 'scheduled'
        AND start_at <= NOW()
        AND end_at > NOW()
    `);

    const toClose = await dbQuery<RowDataPacket[]>(`
      SELECT id, result_policy
      FROM elections
      WHERE status = 'active'
        AND end_at <= NOW()
    `);

    for (const el of toClose) {
      await dbExecute("UPDATE elections SET status = 'completed' WHERE id = ?", [el.id]);
      if (el.result_policy === 'after_close') {
        await finalizeAndPublishResults(Number(el.id));
      }
    }

    const toRelease = await dbQuery<RowDataPacket[]>(`
      SELECT id
      FROM elections
      WHERE status = 'completed'
        AND results_published = 0
        AND result_policy = 'scheduled_release'
        AND results_release_at IS NOT NULL
        AND results_release_at <= NOW()
    `);

    for (const rel of toRelease) {
      await finalizeAndPublishResults(Number(rel.id));
    }
  } catch (err) {
    console.error('[VoteChain Lifecycle Sync]', err);
  }
}

export async function finalizeAndPublishResults(electionId: number): Promise<boolean> {
  const elRows = await dbQuery<RowDataPacket[]>(
    'SELECT id, results_locked FROM elections WHERE id = ? LIMIT 1',
    [electionId]
  );
  if (!elRows.length || Number(elRows[0].results_locked) === 1) {
    return false;
  }

  return withTransaction(async (conn) => {
    const [ballotRows] = await conn.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM ballots WHERE election_id = ? AND is_valid = 1',
      [electionId]
    );
    const totalBallots = Number(ballotRows[0]?.cnt || 0);

    const [tallyRows] = await conn.execute<RowDataPacket[]>(
      `SELECT ec.candidate_id, COUNT(bs.id) AS vote_count
       FROM election_candidates ec
       LEFT JOIN ballot_selections bs
         ON bs.election_id = ec.election_id
        AND bs.candidate_id = ec.candidate_id
       LEFT JOIN ballots b
         ON b.id = bs.ballot_id AND b.is_valid = 1
       WHERE ec.election_id = ? AND ec.status = 'active'
       GROUP BY ec.candidate_id
       ORDER BY vote_count DESC, ec.ballot_order ASC`,
      [electionId]
    );

    await conn.execute('DELETE FROM election_results WHERE election_id = ?', [electionId]);

    const totalVotesCast = tallyRows.reduce((sum, r) => sum + Number(r.vote_count), 0);
    const denom = Math.max(1, totalBallots > 0 ? totalVotesCast : 1);
    const topVotes = tallyRows.length > 0 ? Number(tallyRows[0].vote_count) : 0;

    let rank = 1;
    for (const row of tallyRows) {
      const votes = Number(row.vote_count);
      const pct = totalVotesCast > 0 ? Number(((votes / denom) * 100).toFixed(2)) : 0;
      const isWinner = topVotes > 0 && votes === topVotes ? 1 : 0;
      await conn.execute(
        `INSERT INTO election_results
           (election_id, candidate_id, vote_count, vote_percentage, rank_order, is_winner, published_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW())`,
        [electionId, Number(row.candidate_id), votes, pct, rank, isWinner]
      );
      rank++;
    }

    await conn.execute(
      `UPDATE elections
       SET results_published = 1,
           results_published_at = COALESCE(results_published_at, NOW()),
           results_locked = 1
       WHERE id = ?`,
      [electionId]
    );

    return true;
  });
}

export async function createNotification(params: {
  userId: number;
  type: string;
  title: string;
  message: string;
  severity?: 'info' | 'success' | 'warning' | 'danger';
  electionId?: number | null;
}) {
  await dbExecute(
    `INSERT INTO notifications (user_id, election_id, type, title, message, severity)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      params.userId,
      params.electionId ?? null,
      params.type.slice(0, 50),
      params.title.slice(0, 160),
      params.message,
      params.severity ?? 'info',
    ]
  );
}

export async function notifyRoleUsers(
  roleSlugs: string[],
  type: string,
  title: string,
  message: string,
  severity: 'info' | 'success' | 'warning' | 'danger' = 'info',
  electionId: number | null = null
): Promise<number> {
  const placeholders = roleSlugs.map(() => '?').join(',');
  const users = await dbQuery<RowDataPacket[]>(
    `SELECT u.id
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE r.slug IN (${placeholders}) AND u.account_status = 'active'`,
    roleSlugs
  );
  for (const u of users) {
    await createNotification({
      userId: Number(u.id),
      type,
      title,
      message,
      severity,
      electionId,
    });
  }
  return users.length;
}

export async function notifyEligibleVoters(
  electionId: number,
  type: string,
  title: string,
  message: string,
  severity: 'info' | 'success' | 'warning' | 'danger' = 'info'
): Promise<number> {
  const voters = await dbQuery<RowDataPacket[]>(
    `SELECT eve.user_id
     FROM election_voter_eligibility eve
     INNER JOIN users u ON u.id = eve.user_id
     WHERE eve.election_id = ? AND eve.is_eligible = 1 AND u.account_status = 'active'`,
    [electionId]
  );
  for (const v of voters) {
    await createNotification({
      userId: Number(v.user_id),
      type,
      title,
      message,
      severity,
      electionId,
    });
  }
  return voters.length;
}

export async function runAutomatedAlerts(): Promise<string[]> {
  const rulesRows = await dbQuery<RowDataPacket[]>('SELECT * FROM notification_rules');
  const rules = new Map<string, RowDataPacket>();
  for (const r of rulesRows) rules.set(String(r.rule_key), r);

  const dispatched: string[] = [];

  const claimAlert = async (electionId: number, ruleKey: string): Promise<boolean> => {
    try {
      await dbExecute('INSERT INTO alert_history (election_id, rule_key) VALUES (?, ?)', [
        electionId,
        ruleKey,
      ]);
      return true;
    } catch {
      return false;
    }
  };

  const activeElections = await dbQuery<RowDataPacket[]>(
    "SELECT * FROM elections WHERE status = 'active'"
  );
  for (const el of activeElections) {
    const eid = Number(el.id);

    if (rules.get('election_started')?.is_enabled && (await claimAlert(eid, 'election_started'))) {
      const cnt = await notifyEligibleVoters(
        eid,
        'election_started',
        `Election Now Open: ${el.title}`,
        `Voting is open until ${new Date(el.end_at).toLocaleString()}. Cast your ballot securely.`,
        'info'
      );
      dispatched.push(`election_started:${eid}(${cnt})`);
    }

    const hoursLeft = (new Date(el.end_at).getTime() - Date.now()) / 3600000;
    const endingHours = Number(rules.get('election_ending_soon')?.threshold_value ?? 24);
    if (
      rules.get('election_ending_soon')?.is_enabled &&
      hoursLeft > 0 &&
      hoursLeft <= endingHours &&
      (await claimAlert(eid, 'election_ending_soon'))
    ) {
      const pendingVoters = await dbQuery<RowDataPacket[]>(
        `SELECT eve.user_id
         FROM election_voter_eligibility eve
         INNER JOIN users u ON u.id = eve.user_id
         LEFT JOIN voter_participation vp ON vp.election_id = eve.election_id AND vp.user_id = eve.user_id
         WHERE eve.election_id = ? AND eve.is_eligible = 1 AND u.account_status = 'active' AND vp.id IS NULL`,
        [eid]
      );
      for (const pv of pendingVoters) {
        await createNotification({
          userId: Number(pv.user_id),
          type: 'election_ending_soon',
          title: 'Reminder: Election Closing Soon',
          message: `${el.title} closes soon. Please cast your vote before the deadline.`,
          severity: 'warning',
          electionId: eid,
        });
      }
      dispatched.push(`election_ending_soon:${eid}(${pendingVoters.length})`);
    }

    if (rules.get('low_turnout')?.is_enabled) {
      const [eligR] = await dbQuery<RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM election_voter_eligibility WHERE election_id = ? AND is_eligible = 1',
        [eid]
      );
      const [partR] = await dbQuery<RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM voter_participation WHERE election_id = ?',
        [eid]
      );
      const eligCount = Number(eligR?.cnt || 0);
      const partCount = Number(partR?.cnt || 0);
      const turnout = eligCount > 0 ? (partCount / eligCount) * 100 : 0;
      const threshold = Number(el.low_turnout_threshold || rules.get('low_turnout')?.threshold_value || 30);
      if (eligCount > 0 && turnout < threshold && (await claimAlert(eid, 'low_turnout'))) {
        const cnt = await notifyRoleUsers(
          ['admin', 'election_officer'],
          'low_turnout',
          `Low Turnout Alert: ${el.election_code}`,
          `Turnout for "${el.title}" is ${turnout.toFixed(1)}% (${partCount} of ${eligCount} eligible), below ${threshold.toFixed(1)}%.`,
          'warning',
          eid
        );
        dispatched.push(`low_turnout:${eid}(${cnt})`);
      }
    }
  }

  const completed = await dbQuery<RowDataPacket[]>(
    "SELECT * FROM elections WHERE status = 'completed'"
  );
  for (const el of completed) {
    const eid = Number(el.id);
    if (rules.get('election_completed')?.is_enabled && (await claimAlert(eid, 'election_completed'))) {
      const cnt = await notifyRoleUsers(
        ['admin', 'election_officer'],
        'election_completed',
        `Election Completed: ${el.title}`,
        `Voting window has closed for ${el.election_code}.`,
        'info',
        eid
      );
      dispatched.push(`election_completed:${eid}(${cnt})`);
    }
    if (
      Number(el.results_published) === 1 &&
      rules.get('results_published')?.is_enabled &&
      (await claimAlert(eid, 'results_published'))
    ) {
      const cnt = await notifyEligibleVoters(
        eid,
        'results_published',
        `Official Results Published: ${el.title}`,
        'Verified election results are now available to inspect in your Results Dashboard.',
        'success'
      );
      dispatched.push(`results_published:${eid}(${cnt})`);
    }
  }

  return dispatched;
}
