import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';
import { runAutomatedAlerts } from '@/lib/lifecycle';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole();
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const type = (req.nextUrl.searchParams.get('type') || '').trim();
  let sql = 'SELECT * FROM notifications WHERE user_id = ?';
  const params: unknown[] = [user.id];
  if (type) {
    sql += ' AND type = ?';
    params.push(type);
  }
  sql += ' ORDER BY created_at DESC LIMIT 100';

  const notifications = await dbQuery<RowDataPacket[]>(sql, params);
  const [unread] = await dbQuery<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0',
    [user.id]
  );

  const rules =
    user.role_slug === 'admin'
      ? await dbQuery<RowDataPacket[]>('SELECT * FROM notification_rules ORDER BY id ASC')
      : [];

  return jsonSuccess({ notifications, unreadCount: Number(unread?.cnt || 0), rules });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole();
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const ip = getClientIp(req);
  const body = await req.json().catch(() => null);
  const action = String(body?.action || '');

  if (action === 'mark_read') {
    const nid = Number(body.notification_id || 0);
    await dbExecute('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?', [nid, user.id]);
    return jsonSuccess({}, 'Notification marked as read.');
  }

  if (action === 'mark_all_read') {
    await dbExecute('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0', [user.id]);
    return jsonSuccess({}, 'All notifications marked as read.');
  }

  if (action === 'save_rules') {
    if (user.role_slug !== 'admin') return jsonError('Forbidden.', 403);
    const rules = Array.isArray(body.rules) ? body.rules : [];
    for (const r of rules) {
      await dbExecute(
        'UPDATE notification_rules SET is_enabled = ?, email_enabled = ?, threshold_value = ? WHERE id = ?',
        [r.is_enabled ? 1 : 0, r.email_enabled ? 1 : 0, r.threshold_value === null || r.threshold_value === '' ? null : Number(r.threshold_value), Number(r.id)]
      );
    }
    await logAudit({ userId: user.id, actionType: 'ALERT_RULES_UPDATED', entityType: 'settings', entityId: 'notification_rules', details: 'Updated automated alert thresholds', ipAddress: ip });
    return jsonSuccess({}, 'Automated alert rules updated.');
  }

  if (action === 'run_alerts') {
    if (user.role_slug !== 'admin') return jsonError('Forbidden.', 403);
    const dispatched = await runAutomatedAlerts();
    await logAudit({ userId: user.id, actionType: 'ALERTS_EVALUATED', entityType: 'notifications', entityId: 'batch', details: `Dispatched: ${dispatched.length ? dispatched.join(', ') : 'none'}`, ipAddress: ip });
    return jsonSuccess({ dispatched }, dispatched.length ? `Alerts dispatched: ${dispatched.join(', ')}` : 'Alert check completed (no new alerts due).');
  }

  return jsonError('Unsupported notification action.', 400);
}
