import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { requireApiRole } from '@/lib/routeGuards';
import { generateCode, getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';

export async function GET() {
  const auth = await requireApiRole(['admin']);
  if ('error' in auth) return auth.error;

  const officers = await dbQuery<RowDataPacket[]>(`
    SELECT u.id, u.user_code, u.full_name, u.email, u.account_status, d.name AS dept_name,
           GROUP_CONCAT(CONCAT(e.election_code, IF(eo.can_pause_election=1, ' [Pause]', '')) SEPARATOR ', ') AS assigned_list
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN election_officers eo ON eo.officer_user_id = u.id
    LEFT JOIN elections e ON e.id = eo.election_id
    WHERE r.slug = 'election_officer'
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `);
  const elections = await dbQuery<RowDataPacket[]>("SELECT id, election_code, title FROM elections WHERE status <> 'archived' ORDER BY start_at DESC");
  const departments = await dbQuery<RowDataPacket[]>('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name');
  return jsonSuccess({ officers, elections, departments });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole(['admin']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const ip = getClientIp(req);
  const body = await req.json().catch(() => null);
  const action = String(body?.action || '');

  if (action === 'create_officer') {
    const name = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const deptId = body.department_id ? Number(body.department_id) : null;
    const password = String(body.password || 'Officer@1234');
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError('Valid name and email required.', 422);

    const dup = await dbQuery<RowDataPacket[]>('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    if (dup.length) return jsonError('Email already registered.', 409);

    const rRows = await dbQuery<RowDataPacket[]>("SELECT id FROM roles WHERE slug = 'election_officer' LIMIT 1");
    const roleId = Number(rRows[0].id);
    const code = generateCode('OFF', 5);
    const passHash = await hashPassword(password);
    const res = await dbExecute(
      `INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, account_status, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, 'active', 'verified')`,
      [roleId, deptId, code, name, email, passHash]
    );
    await logAudit({ userId: user.id, actionType: 'OFFICER_CREATED', entityType: 'user', entityId: String(res.insertId), details: `Created officer ${name}`, ipAddress: ip });
    return jsonSuccess({ id: Number(res.insertId) }, `Election Officer ${name} (${code}) created.`);
  }

  if (action === 'assign_election') {
    const officerId = Number(body.officer_user_id || 0);
    const electionId = Number(body.election_id || 0);
    const canManage = body.can_manage_voters ? 1 : 0;
    const canPause = body.can_pause_election ? 1 : 0;
    if (officerId <= 0 || electionId <= 0) return jsonError('Select officer and election.', 400);

    await dbExecute(
      `INSERT INTO election_officers (election_id, officer_user_id, can_manage_voters, can_pause_election)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE can_manage_voters = VALUES(can_manage_voters), can_pause_election = VALUES(can_pause_election)`,
      [electionId, officerId, canManage, canPause]
    );
    await logAudit({ userId: user.id, actionType: 'OFFICER_ASSIGNED', entityType: 'election', entityId: String(electionId), details: `Assigned officer #${officerId}`, ipAddress: ip });
    return jsonSuccess({}, 'Officer assigned to election.');
  }

  return jsonError('Unsupported action.', 400);
}
