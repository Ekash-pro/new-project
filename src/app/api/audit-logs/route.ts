import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { jsonSuccess } from '@/lib/security';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if ('error' in auth) return auth.error;

  const actionType = (req.nextUrl.searchParams.get('action_type') || '').trim();
  const status = (req.nextUrl.searchParams.get('status') || '').trim();

  let sql = `
    SELECT a.*, u.full_name, u.user_code
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE 1=1
  `;
  const params: unknown[] = [];
  if (actionType) {
    sql += ' AND a.action_type = ?';
    params.push(actionType);
  }
  if (status) {
    sql += ' AND a.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY a.created_at DESC LIMIT 200';

  const logs = await dbQuery<RowDataPacket[]>(sql, params);
  const actionTypes = await dbQuery<RowDataPacket[]>('SELECT DISTINCT action_type FROM audit_logs ORDER BY action_type ASC');

  return jsonSuccess({
    logs,
    actionTypes: actionTypes.map((r) => String(r.action_type)),
  });
}
