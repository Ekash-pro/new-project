import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery, withTransaction } from '@/lib/db';
import { getSetting, hashPassword } from '@/lib/auth';
import { generateCode, getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';
import { notifyRoleUsers } from '@/lib/lifecycle';

export async function GET() {
  const departments = await dbQuery<RowDataPacket[]>(
    'SELECT id, code, name FROM departments WHERE is_active = 1 ORDER BY name'
  );
  const requireApproval = (await getSetting('require_admin_approval', '1')) === '1';
  return jsonSuccess({ departments, requireApproval });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid request origin.', 403);

  const body = await req.json().catch(() => null);
  if (!body) return jsonError('Invalid payload.', 400);

  const fullName = String(body.full_name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const voterCodeInput = String(body.voter_code || '').trim().toUpperCase();
  const deptId = body.department_id ? Number(body.department_id) : null;
  const classGroup = String(body.class_group || '').trim() || null;
  const password = String(body.password || '');
  const confirm = String(body.confirm_password || '');

  if (fullName.length < 2) return jsonError('Full name must be at least 2 characters.', 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError('Please provide a valid institutional email.', 422);
  if (voterCodeInput && !/^[A-Z0-9_-]{4,32}$/.test(voterCodeInput)) {
    return jsonError('Voter ID must be 4-32 characters (letters, digits, hyphens, underscores).', 422);
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return jsonError('Password must be at least 8 characters and include letters and numbers.', 422);
  }
  if (password !== confirm) return jsonError('Password confirmation does not match.', 422);

  const voterCode = voterCodeInput || generateCode('VOT', 6);
  const dup = await dbQuery<RowDataPacket[]>(
    'SELECT id FROM users WHERE LOWER(email) = ? OR UPPER(user_code) = ? LIMIT 1',
    [email, voterCode]
  );
  if (dup.length) return jsonError('An account with that email or Voter ID already exists.', 409);

  const requireApproval = (await getSetting('require_admin_approval', '1')) === '1';
  const accountStatus = requireApproval ? 'pending' : 'active';
  const verStatus = requireApproval ? 'unverified' : 'verified';
  const eligStatus = requireApproval ? 'pending_review' : 'eligible';
  const passHash = await hashPassword(password);

  const newUserId = await withTransaction(async (conn) => {
    const [roleRows] = await conn.execute<RowDataPacket[]>(
      "SELECT id FROM roles WHERE slug = 'voter' LIMIT 1"
    );
    const roleId = Number(roleRows[0].id);

    const [insRes]: any = await conn.execute(
      `INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, class_group, account_status, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [roleId, deptId, voterCode, fullName, email, passHash, classGroup, accountStatus, verStatus]
    );
    const uid = Number(insRes.insertId);

    await conn.execute(
      `INSERT INTO voter_profiles (user_id, voter_identifier, department_id, class_group, eligibility_status, registration_source)
       VALUES (?, ?, ?, ?, ?, 'self')`,
      [uid, voterCode, deptId, classGroup, eligStatus]
    );
    return uid;
  });

  await logAudit({
    userId: newUserId,
    actionType: 'VOTER_REGISTERED',
    entityType: 'user',
    entityId: String(newUserId),
    details: `Self-registration submitted (${accountStatus})`,
    ipAddress: getClientIp(req),
    status: 'success',
  });

  if (requireApproval) {
    await notifyRoleUsers(
      ['admin', 'election_officer'],
      'voter_registration_pending',
      'New Voter Registration Pending Review',
      `${fullName} (${voterCode}) registered and awaits verification.`,
      'info'
    );
  }

  return jsonSuccess(
    { voterCode, requiresApproval: requireApproval },
    requireApproval
      ? `Registration submitted! Your Voter ID is ${voterCode}. An administrator will verify your account shortly.`
      : `Account created! Your Voter ID is ${voterCode}. You may now sign in.`
  );
}
