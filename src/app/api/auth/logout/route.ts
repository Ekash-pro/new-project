import { NextRequest } from 'next/server';
import { clearSessionCookie, getCurrentUser, roleLoginUrl } from '@/lib/auth';
import { getClientIp, jsonSuccess, logAudit } from '@/lib/security';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  const redirectUrl = roleLoginUrl(user?.role_slug);
  if (user) {
    await logAudit({
      userId: user.id,
      actionType: 'USER_LOGOUT',
      entityType: 'user',
      entityId: String(user.id),
      details: 'User signed out',
      ipAddress: getClientIp(req),
      userAgent: req.headers.get('user-agent') || 'NextJS',
      status: 'success',
    });
  }
  await clearSessionCookie();
  return jsonSuccess({ redirectUrl }, 'Signed out.');
}
