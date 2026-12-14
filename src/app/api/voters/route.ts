import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery, withTransaction } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { requireApiRole } from '@/lib/routeGuards';
import { generateCode, getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';
import { createNotification } from '@/lib/lifecycle';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  if (req.nextUrl.searchParams.get('template') === '1') {
    const csv = [
      'voter_id,full_name,email,department_code,class_group,password',
      'VOT-2001,Jordan Rivera,jordan.rivera@votechain.edu,CS,CS-2026-A,Voter@1234',
    ].join('\n');
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="votechain_voter_template.csv"',
      },
    });
  }

  const deptFilter = Number(req.nextUrl.searchParams.get('department_id') || 0);
  const statusFilter = (req.nextUrl.searchParams.get('status') || '').trim();
  const q = (req.nextUrl.searchParams.get('q') || '').trim();

  let sql = `
    SELECT u.id, u.user_code, u.full_name, u.email, u.class_group, u.account_status, u.verification_status, u.created_at,
           d.id AS department_id, d.name AS department_name,
           vp.eligibility_status, vp.registered_at,
           (SELECT COUNT(*) FROM voter_participation vpart WHERE vpart.user_id = u.id) AS elections_voted
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN voter_profiles vp ON vp.user_id = u.id
    WHERE r.slug = 'voter'
  `;
  const params: unknown[] = [];
  if (deptFilter > 0) {
    sql += ' AND u.department_id = ?';
    params.push(deptFilter);
  }
  if (statusFilter) {
    sql += ' AND u.account_status = ?';
    params.push(statusFilter);
  }
  if (q) {
    sql += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.user_code LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY u.created_at DESC';

  const voters = await dbQuery<RowDataPacket[]>(sql, params);
  const departments = await dbQuery<RowDataPacket[]>('SELECT id, code, name FROM departments WHERE is_active = 1 ORDER BY name');
  return jsonSuccess({ voters, departments });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const ip = getClientIp(req);
  const body = await req.json().catch(() => null);
  if (!body) return jsonError('Invalid payload.', 400);

  const action = String(body.action || '');

  if (action === 'add_voter') {
    if (user.role_slug !== 'admin') return jsonError('Only administrators can add voters.', 403);
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const voterCode = String(body.voter_code || '').trim().toUpperCase() || generateCode('VOT', 6);
    const deptId = body.department_id ? Number(body.department_id) : null;
    const classGroup = String(body.class_group || '').trim() || null;
    const password = String(body.password || 'Voter@1234');

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonError('Provide a valid full name and institutional email.', 422);
    }
    const dup = await dbQuery<RowDataPacket[]>('SELECT id FROM users WHERE LOWER(email) = ? OR UPPER(user_code) = ? LIMIT 1', [email, voterCode]);
    if (dup.length) return jsonError('A user with that email or Voter ID already exists.', 409);

    const passHash = await hashPassword(password);
    const newUid = await withTransaction(async (conn) => {
      const [rRows] = await conn.execute<RowDataPacket[]>("SELECT id FROM roles WHERE slug = 'voter' LIMIT 1");
      const roleId = Number(rRows[0].id);
      const [res]: any = await conn.execute(
        `INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, class_group, account_status, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 'verified')`,
        [roleId, deptId, voterCode, fullName, email, passHash, classGroup]
      );
      const uid = Number(res.insertId);
      await conn.execute(
        `INSERT INTO voter_profiles (user_id, voter_identifier, department_id, class_group, eligibility_status, registration_source, verified_by, verified_at)
         VALUES (?, ?, ?, ?, 'eligible', 'admin', ?, NOW())`,
        [uid, voterCode, deptId, classGroup, user.id]
      );
      return uid;
    });

    await logAudit({ userId: user.id, actionType: 'VOTER_CREATED', entityType: 'user', entityId: String(newUid), details: `Added voter ${voterCode}`, ipAddress: ip });
    return jsonSuccess({ id: newUid }, `Voter ${fullName} (${voterCode}) added and verified.`);
  }

  if (action === 'edit_voter') {
    if (user.role_slug !== 'admin') return jsonError('Only administrators can edit voters.', 403);
    const targetId = Number(body.user_id || 0);
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const deptId = body.department_id ? Number(body.department_id) : null;
    const classGroup = String(body.class_group || '').trim() || null;

    if (targetId <= 0 || !fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonError('Invalid voter fields.', 422);
    }
    await dbExecute('UPDATE users SET full_name = ?, email = ?, department_id = ?, class_group = ? WHERE id = ?', [fullName, email, deptId, classGroup, targetId]);
    await dbExecute('UPDATE voter_profiles SET department_id = ?, class_group = ? WHERE user_id = ?', [deptId, classGroup, targetId]);
    await logAudit({ userId: user.id, actionType: 'VOTER_UPDATED', entityType: 'user', entityId: String(targetId), details: 'Updated voter details', ipAddress: ip });
    return jsonSuccess({}, 'Voter details updated.');
  }

  if (action === 'csv_import') {
    if (user.role_slug !== 'admin') return jsonError('Only administrators can import voters.', 403);
    const csvText = String(body.csv_text || '').trim();
    if (!csvText) return jsonError('CSV content is empty.', 422);

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const rRows = await dbQuery<RowDataPacket[]>("SELECT id FROM roles WHERE slug = 'voter' LIMIT 1");
    const roleId = Number(rRows[0].id);
    const deptRows = await dbQuery<RowDataPacket[]>('SELECT id, UPPER(code) AS code FROM departments');
    const deptMap = new Map<string, number>();
    for (const d of deptRows) deptMap.set(String(d.code), Number(d.id));

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (i === 0 && cols[0]?.toLowerCase().includes('voter')) continue;

      const voterId = (cols[0] || '').toUpperCase();
      const name = cols[1] || '';
      const email = (cols[2] || '').toLowerCase();
      const deptCode = (cols[3] || '').toUpperCase();
      const classGroup = cols[4] || null;
      const rawPass = cols[5] || 'Voter@1234';

      if (!voterId || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push(`Row ${i + 1}: Missing valid voter_id, full_name, or email.`);
        continue;
      }

      const dup = await dbQuery<RowDataPacket[]>('SELECT id FROM users WHERE LOWER(email) = ? OR UPPER(user_code) = ? LIMIT 1', [email, voterId]);
      if (dup.length) {
        skipped++;
        continue;
      }

      const deptId = deptMap.get(deptCode) ?? null;
      const passHash = await hashPassword(rawPass);
      await withTransaction(async (conn) => {
        const [res]: any = await conn.execute(
          `INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, class_group, account_status, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 'verified')`,
          [roleId, deptId, voterId, name, email, passHash, classGroup]
        );
        const newUid = Number(res.insertId);
        await conn.execute(
          `INSERT INTO voter_profiles (user_id, voter_identifier, department_id, class_group, eligibility_status, registration_source, verified_by, verified_at)
           VALUES (?, ?, ?, ?, 'eligible', 'csv_import', ?, NOW())`,
          [newUid, voterId, deptId, classGroup, user.id]
        );
      });
      imported++;
    }

    await logAudit({ userId: user.id, actionType: 'VOTERS_CSV_IMPORTED', entityType: 'user', entityId: 'batch', details: `Imported ${imported}, skipped ${skipped}`, ipAddress: ip });
    return jsonSuccess({ imported, skipped, errors }, `Imported ${imported} voter(s), skipped ${skipped} duplicate(s).`);
  }

  const targetUserId = Number(body.user_id || 0);
  if (targetUserId <= 0) return jsonError('Invalid voter user ID.', 400);

  if (action === 'verify_and_activate') {
    await withTransaction(async (conn) => {
      await conn.execute("UPDATE users SET account_status = 'active', verification_status = 'verified' WHERE id = ?", [targetUserId]);
      await conn.execute("UPDATE voter_profiles SET eligibility_status = 'eligible', verified_by = ?, verified_at = NOW() WHERE user_id = ?", [user.id, targetUserId]);
    });
    await logAudit({ userId: user.id, actionType: 'VOTER_APPROVED', entityType: 'user', entityId: String(targetUserId), details: 'Voter verified and activated', ipAddress: ip });
    await createNotification({ userId: targetUserId, type: 'voter_approved', title: 'Voter Account Verified', message: 'Your VoteChain voter account has been verified and activated.', severity: 'success' });
    return jsonSuccess({}, 'Voter verified and activated.');
  }

  if (action === 'toggle_eligibility') {
    const cur = await dbQuery<RowDataPacket[]>('SELECT eligibility_status FROM voter_profiles WHERE user_id = ? LIMIT 1', [targetUserId]);
    const next = cur[0]?.eligibility_status === 'eligible' ? 'ineligible' : 'eligible';
    const acctNext = next === 'eligible' ? 'active' : 'inactive';
    await dbExecute('UPDATE voter_profiles SET eligibility_status = ? WHERE user_id = ?', [next, targetUserId]);
    await dbExecute('UPDATE users SET account_status = ? WHERE id = ?', [acctNext, targetUserId]);
    await logAudit({ userId: user.id, actionType: 'VOTER_ELIGIBILITY_UPDATED', entityType: 'user', entityId: String(targetUserId), details: `Changed eligibility to ${next}`, ipAddress: ip });
    return jsonSuccess({ eligibility_status: next }, `Voter eligibility set to ${next}.`);
  }

  return jsonError('Unsupported voter action.', 400);
}
