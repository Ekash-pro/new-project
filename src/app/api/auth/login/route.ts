import { NextRequest } from 'next/server';
import { attemptLogin, demoAccountsCatalog, roleHomeUrl, RoleSlug } from '@/lib/auth';
import { getClientIp, jsonError, jsonSuccess, verifySameOrigin } from '@/lib/security';

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return jsonError('Invalid request origin.', 403);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return jsonError('Invalid request payload.', 400);
  }

  const expectedRole = (body.expectedRole || null) as RoleSlug | null;
  const ip = getClientIp(req);
  const ua = req.headers.get('user-agent') || 'NextJS';

  if (body.demoKey) {
    if (process.env.APP_ENV !== 'local') {
      return jsonError('Demo login is disabled in this environment.', 403);
    }
    const demo = demoAccountsCatalog().find((d) => d.key === body.demoKey);
    if (!demo) {
      return jsonError('Invalid demo account selected.', 400);
    }
    const res = await attemptLogin({
      identifier: demo.identifier,
      password: demo.password,
      expectedRole,
      ip,
      userAgent: ua,
    });
    if (!res.ok) {
      return jsonError(res.error, 401);
    }
    return jsonSuccess({ user: res.user, redirectUrl: roleHomeUrl(res.user.role_slug) }, 'Signed in.');
  }

  const res = await attemptLogin({
    identifier: String(body.identifier || ''),
    password: String(body.password || ''),
    expectedRole,
    ip,
    userAgent: ua,
  });

  if (!res.ok) {
    return jsonError(res.error, 401);
  }

  return jsonSuccess({ user: res.user, redirectUrl: roleHomeUrl(res.user.role_slug) }, 'Signed in.');
}
