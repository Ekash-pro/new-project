import { RowDataPacket } from 'mysql2/promise';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { jsonError, jsonSuccess } from '@/lib/security';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError('Not authenticated.', 401);

  const rows = await dbQuery<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0',
    [user.id]
  );
  return jsonSuccess({ user, unreadNotifications: Number(rows[0]?.cnt || 0) });
}
