import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery } from '@/lib/db';
import { getSetting } from '@/lib/auth';
import { getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const body = await req.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError('Please enter a valid email address.', 422);
  }

  const users = await dbQuery<RowDataPacket[]>(
    'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
    [email]
  );

  let devResetLink: string | null = null;
  if (users.length) {
    const uid = Number(users[0].id);
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await dbExecute(
      'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))',
      [uid, tokenHash]
    );
    await logAudit({
      userId: uid,
      actionType: 'PASSWORD_RESET_REQUESTED',
      entityType: 'user',
      entityId: String(uid),
      details: 'Password reset token issued',
      ipAddress: getClientIp(req),
      status: 'success',
    });

    const mailOn = (await getSetting('email_notifications_enabled', '0')) === '1';
    if (process.env.APP_ENV === 'local' && !mailOn) {
      devResetLink = `/reset-password?token=${encodeURIComponent(rawToken)}`;
    }
  }

  return jsonSuccess(
    { devResetLink },
    'If an account matches that email, password reset instructions have been issued.'
  );
}
