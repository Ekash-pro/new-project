import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery } from '@/lib/db';
import { getSetting, hashPassword, verifyPassword } from '@/lib/auth';
import { requireApiRole } from '@/lib/routeGuards';
import { getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';

export async function GET() {
  const auth = await requireApiRole();
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const biometricEnabled = (await getSetting('biometric_provider_enabled', '0')) === '1';
  let candidateProfile: RowDataPacket | null = null;
  if (user.role_slug === 'candidate') {
    const rows = await dbQuery<RowDataPacket[]>(
      'SELECT * FROM candidate_profiles WHERE user_id = ? LIMIT 1',
      [user.id]
    );
    candidateProfile = rows[0] || null;
  }

  return jsonSuccess({ user, biometricEnabled, candidateProfile });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole();
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const ip = getClientIp(req);
  const contentType = req.headers.get('content-type') || '';

  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    const fullName = String(form.get('full_name') || '').trim();
    const classGroup = String(form.get('class_group') || '').trim() || null;
    const shortBio = String(form.get('short_bio') || '').trim();
    const manifesto = String(form.get('manifesto') || '').trim();

    if (fullName.length < 2) return jsonError('Full name must be at least 2 characters.', 422);

    let avatarPath = user.avatar_path;
    const file = form.get('avatar');
    if (file && file instanceof File && file.size > 0) {
      if (file.size > 2 * 1024 * 1024) return jsonError('Image exceeds 2 MB limit.', 422);
      const extMap: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
      const ext = extMap[file.type];
      if (!ext) return jsonError('Only JPG, PNG, and WEBP images are allowed.', 422);

      const dir = path.join(process.cwd(), 'public', 'uploads', 'profiles');
      await fs.mkdir(dir, { recursive: true });
      const filename = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
      await fs.writeFile(path.join(dir, filename), Buffer.from(await file.arrayBuffer()));
      avatarPath = `/uploads/profiles/${filename}`;
    }

    await dbExecute('UPDATE users SET full_name = ?, class_group = ?, avatar_path = ? WHERE id = ?', [
      fullName,
      classGroup,
      avatarPath,
      user.id,
    ]);

    if (user.role_slug === 'candidate') {
      await dbExecute('UPDATE candidate_profiles SET full_name = ?, short_bio = ?, manifesto = ? WHERE user_id = ?', [
        fullName,
        shortBio,
        manifesto,
        user.id,
      ]);
    }

    await logAudit({ userId: user.id, actionType: 'PROFILE_UPDATED', entityType: 'user', entityId: String(user.id), details: 'Updated profile details', ipAddress: ip });
    return jsonSuccess({}, 'Profile updated successfully.');
  }

  const body = await req.json().catch(() => null);
  if (body?.action === 'change_password') {
    const curr = String(body.current_password || '');
    const nextP = String(body.new_password || '');
    const conf = String(body.confirm_password || '');

    const rows = await dbQuery<RowDataPacket[]>('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [user.id]);
    const valid = rows.length ? await verifyPassword(curr, String(rows[0].password_hash)) : false;
    if (!valid) return jsonError('Current password is incorrect.', 422);
    if (nextP.length < 8) return jsonError('New password must be at least 8 characters.', 422);
    if (nextP !== conf) return jsonError('New password confirmation does not match.', 422);

    const newHash = await hashPassword(nextP);
    await dbExecute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
    await logAudit({ userId: user.id, actionType: 'PASSWORD_CHANGED', entityType: 'user', entityId: String(user.id), details: 'Changed account password', ipAddress: ip });
    return jsonSuccess({}, 'Password changed securely.');
  }

  return jsonError('Unsupported profile action.', 400);
}
