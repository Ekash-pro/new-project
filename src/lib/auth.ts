import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery } from './db';
import { logAudit } from './security';

export type RoleSlug = 'admin' | 'election_officer' | 'voter' | 'candidate';

export interface SessionUser {
  id: number;
  role_id: number;
  department_id: number | null;
  user_code: string;
  full_name: string;
  email: string;
  class_group: string | null;
  avatar_path: string | null;
  account_status: string;
  verification_status: string;
  biometric_enabled: number;
  last_login_at: string | null;
  created_at: string;
  role_slug: RoleSlug;
  role_name: string;
  department_name: string | null;
}

export const SESSION_COOKIE = 'vc_session';

function getAuthSecret(): Uint8Array {
  const raw = process.env.AUTH_SECRET || 'votechain-local-dev-session-secret-change-in-prod-2026';
  return new TextEncoder().encode(raw);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  // bcryptjs handles $2y$ (PHP) and $2a$/$2b$ hashes identically
  const normalized = hash.startsWith('$2y$') ? '$2b$' + hash.slice(4) : hash;
  return bcrypt.compare(password, normalized);
}

export async function getSetting(key: string, fallback = ''): Promise<string> {
  try {
    const rows = await dbQuery<RowDataPacket[]>(
      'SELECT setting_value FROM system_settings WHERE setting_key = ? LIMIT 1',
      [key]
    );
    if (rows.length && rows[0].setting_value !== null) {
      return String(rows[0].setting_value);
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function signSessionToken(payload: { userId: number; role: RoleSlug }): Promise<string> {
  const timeoutMins = Math.max(5, Number(await getSetting('session_timeout_minutes', '45')) || 45);
  return new SignJWT({ sub: String(payload.userId), role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${timeoutMins}m`)
    .sign(getAuthSecret());
}

export async function verifySessionToken(token: string): Promise<{ userId: number; role: RoleSlug } | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (!payload.sub || !payload.role) return null;
    return {
      userId: Number(payload.sub),
      role: payload.role as RoleSlug,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number, role: RoleSlug) {
  const token = await signSessionToken({ userId, role });
  const timeoutMins = Math.max(5, Number(await getSetting('session_timeout_minutes', '45')) || 45);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: timeoutMins * 60,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT u.id, u.role_id, u.department_id, u.user_code, u.full_name, u.email,
            u.class_group, u.avatar_path, u.account_status, u.verification_status,
            u.biometric_enabled, u.last_login_at, u.created_at,
            r.slug AS role_slug, r.name AS role_name,
            d.name AS department_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN departments d ON d.id = u.department_id
     WHERE u.id = ? AND u.account_status = 'active'
     LIMIT 1`,
    [decoded.userId]
  );

  if (!rows.length) return null;
  return rows[0] as unknown as SessionUser;
}

export function roleHomeUrl(role?: string | null): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'election_officer':
      return '/officer/dashboard';
    case 'voter':
      return '/voter/dashboard';
    case 'candidate':
      return '/candidate/dashboard';
    default:
      return '/login';
  }
}

export function roleLoginUrl(role?: string | null): string {
  switch (role) {
    case 'admin':
      return '/admin/login';
    case 'election_officer':
      return '/officer/login';
    case 'voter':
      return '/voter/login';
    case 'candidate':
      return '/candidate/login';
    default:
      return '/login';
  }
}

export async function checkLoginThrottle(identifier: string, ip: string) {
  const maxAttempts = Math.max(3, Number(await getSetting('max_login_attempts', '5')) || 5);
  const lockoutMins = Math.max(1, Number(await getSetting('lockout_minutes', '15')) || 15);

  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT COUNT(*) AS fail_count
     FROM login_attempts
     WHERE (identifier = ? OR ip_address = ?)
       AND is_success = 0
       AND attempted_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [identifier.toLowerCase(), ip, lockoutMins]
  );

  const fails = Number(rows[0]?.fail_count || 0);
  if (fails >= maxAttempts) {
    return {
      blocked: true,
      message: `Too many failed login attempts. Please wait ${lockoutMins} minutes before trying again.`,
    };
  }
  return { blocked: false };
}

export async function attemptLogin(params: {
  identifier: string;
  password: string;
  expectedRole?: RoleSlug | null;
  ip?: string;
  userAgent?: string;
}): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  const idClean = params.identifier.trim();
  const ip = params.ip || '127.0.0.1';
  if (!idClean || !params.password) {
    return { ok: false, error: 'Please enter both your email/ID and password.' };
  }

  const throttle = await checkLoginThrottle(idClean, ip);
  if (throttle.blocked) {
    await logAudit({
      actionType: 'LOGIN_THROTTLED',
      entityType: 'auth',
      entityId: idClean,
      details: 'Blocked due to repeated failed attempts',
      ipAddress: ip,
      userAgent: params.userAgent,
      status: 'warning',
    });
    return { ok: false, error: throttle.message! };
  }

  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT u.*, r.slug AS role_slug, r.name AS role_name, d.name AS department_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN departments d ON d.id = u.department_id
     WHERE LOWER(u.email) = LOWER(?) OR UPPER(u.user_code) = UPPER(?)
     LIMIT 1`,
    [idClean, idClean]
  );

  const user = rows[0] as (SessionUser & { password_hash: string }) | undefined;
  const valid = user ? await verifyPassword(params.password, user.password_hash) : false;

  if (!user || !valid) {
    await dbExecute(
      'INSERT INTO login_attempts (identifier, ip_address, is_success) VALUES (?, ?, 0)',
      [idClean.toLowerCase(), ip]
    );
    await logAudit({
      userId: user?.id ?? null,
      actionType: 'USER_LOGIN_FAILED',
      entityType: 'user',
      entityId: idClean,
      details: 'Invalid credentials supplied',
      ipAddress: ip,
      userAgent: params.userAgent,
      status: 'failure',
    });
    return { ok: false, error: 'Invalid email/ID or password.' };
  }

  if (params.expectedRole && user.role_slug !== params.expectedRole) {
    await logAudit({
      userId: user.id,
      actionType: 'ROLE_MISMATCH_LOGIN',
      entityType: 'user',
      entityId: String(user.id),
      details: `Attempted ${params.expectedRole} login with ${user.role_slug} account`,
      ipAddress: ip,
      userAgent: params.userAgent,
      status: 'warning',
    });
    return {
      ok: false,
      error: `This account belongs to the ${user.role_name} portal. Please switch to the matching sign-in tab above.`,
    };
  }

  if (user.account_status === 'pending') {
    return { ok: false, error: 'Your account is pending administrator approval.' };
  }

  if (user.account_status !== 'active') {
    return {
      ok: false,
      error: `Your account is currently ${user.account_status}. Contact an administrator.`,
    };
  }

  await dbExecute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  await dbExecute(
    'INSERT INTO login_attempts (identifier, ip_address, is_success) VALUES (?, ?, 1)',
    [idClean.toLowerCase(), ip]
  );
  await setSessionCookie(user.id, user.role_slug);
  await logAudit({
    userId: user.id,
    actionType: 'USER_LOGIN',
    entityType: 'user',
    entityId: String(user.id),
    details: `Authenticated successfully as ${user.role_slug}`,
    ipAddress: ip,
    userAgent: params.userAgent,
    status: 'success',
  });

  return { ok: true, user };
}

export interface DemoAccountInfo {
  key: string;
  role: RoleSlug;
  label: string;
  badge: string;
  identifier: string;
  password: string;
}

export function demoAccountsCatalog(): DemoAccountInfo[] {
  return [
    {
      key: 'voter_1',
      role: 'voter',
      label: 'Demo Voter (Aarav)',
      badge: 'Voter',
      identifier: 'voter1@votechain.edu',
      password: 'Voter@1234',
    },
    {
      key: 'voter_2',
      role: 'voter',
      label: 'Demo Voter 2 (Sofia)',
      badge: 'Voter',
      identifier: 'voter2@votechain.edu',
      password: 'Voter@1234',
    },
    {
      key: 'candidate',
      role: 'candidate',
      label: 'Demo Candidate (Dr. Priya)',
      badge: 'Candidate',
      identifier: 'candidate1@votechain.edu',
      password: 'Candidate@1234',
    },
    {
      key: 'admin',
      role: 'admin',
      label: 'Demo Administrator',
      badge: 'Admin',
      identifier: 'admin@votechain.edu',
      password: 'Admin@1234',
    },
    {
      key: 'election_officer',
      role: 'election_officer',
      label: 'Demo Election Officer',
      badge: 'Officer',
      identifier: 'officer@votechain.edu',
      password: 'Officer@1234',
    },
  ];
}
