import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery, withTransaction } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const body = await req.json().catch(() => null);
  const token = String(body?.token || '').trim();
  const password = String(body?.password || '');
  const confirm = String(body?.confirm_password || '');

  if (!token) return jsonError('Reset token is missing.', 400);
  if (password.length < 8) return jsonError('Password must be at least 8 characters.', 422);
  if (password !== confirm) return jsonError('Password confirmation does not match.', 422);

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT id, user_id
     FROM password_reset_tokens
     WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );

  if (!rows.length) return jsonError('This password reset link is invalid or has expired.', 400);

  const tokenId = Number(rows[0].id);
  const userId = Number(rows[0].user_id);
  const passHash = await hashPassword(password);

  await withTransaction(async (conn) => {
    await conn.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passHash, userId]);
    await conn.execute('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [tokenId]);
  });

  await logAudit({
    userId,
    actionType: 'PASSWORD_RESET_COMPLETED',
    entityType: 'user',
    entityId: String(userId),
    details: 'Password updated via reset token',
    ipAddress: getClientIp(req),
    status: 'success',
  });

  return jsonSuccess({}, 'Password updated successfully. You may now sign in.');
}
