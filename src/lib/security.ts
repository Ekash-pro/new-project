import { NextRequest, NextResponse } from 'next/server';
import { dbExecute } from './db';

export function getClientIp(req?: NextRequest): string {
  if (!req) return '127.0.0.1';
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 45);
  return req.headers.get('x-real-ip')?.slice(0, 45) || '127.0.0.1';
}

export function verifySameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin || !host) return true; // Same-origin curl/server calls without Origin header
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export function jsonSuccess(data: unknown = {}, message = 'OK', status = 200) {
  return NextResponse.json({ success: true, message, data }, { status });
}

export function jsonError(message: string, status = 400, errors: string[] = []) {
  return NextResponse.json({ success: false, message, errors }, { status });
}

export async function logAudit(params: {
  userId?: number | null;
  actionType: string;
  entityType?: string | null;
  entityId?: string | null;
  details?: string | null;
  ipAddress?: string;
  userAgent?: string;
  status?: 'success' | 'failure' | 'warning';
}) {
  try {
    await dbExecute(
      `INSERT INTO audit_logs
         (user_id, action_type, entity_type, entity_id, details, ip_address, user_agent, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.userId ?? null,
        params.actionType.toUpperCase().slice(0, 80),
        params.entityType?.slice(0, 60) ?? null,
        params.entityId?.slice(0, 64) ?? null,
        params.details ? params.details.slice(0, 490) : null,
        params.ipAddress ?? '127.0.0.1',
        (params.userAgent ?? 'NextJS').slice(0, 250),
        params.status ?? 'success',
      ]
    );
  } catch (err) {
    console.error('[VoteChain Audit Error]', err);
  }
}

export function generateCode(prefix: string, len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}
