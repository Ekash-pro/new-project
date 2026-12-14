import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery, getPool } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  if (req.nextUrl.searchParams.get('backup') === '1') {
    const pool = getPool();
    const [tables] = await pool.query<RowDataPacket[]>('SHOW TABLES');
    const lines: string[] = [
      `-- VoteChain Logical Data Backup (${new Date().toISOString()})`,
      'SET FOREIGN_KEY_CHECKS=0;',
    ];

    for (const tRow of tables) {
      const tableName = String(Object.values(tRow)[0]);
      const [rows] = await pool.query<RowDataPacket[]>(`SELECT * FROM \`${tableName}\``);
      lines.push(`\n-- Table: ${tableName} (${rows.length} rows)`);
      for (const row of rows) {
        const cols = Object.keys(row).map((c) => `\`${c}\``).join(',');
        const vals = Object.values(row)
          .map((v) => (v === null ? 'NULL' : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`))
          .join(',');
        lines.push(`INSERT INTO \`${tableName}\` (${cols}) VALUES (${vals});`);
      }
    }
    lines.push('SET FOREIGN_KEY_CHECKS=1;');

    await dbExecute(
      "UPDATE system_settings SET setting_value = DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s'), updated_by = ? WHERE setting_key = 'last_backup_at'",
      [user.id]
    );
    await logAudit({
      userId: user.id,
      actionType: 'DATABASE_BACKUP_EXPORTED',
      entityType: 'system',
      entityId: 'backup',
      details: 'Downloaded SQL data backup',
      ipAddress: getClientIp(req),
    });

    return new NextResponse(lines.join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="votechain_backup_${Date.now()}.sql"`,
      },
    });
  }

  const rows = await dbQuery<RowDataPacket[]>(
    'SELECT category, setting_key, setting_value, value_type, description FROM system_settings ORDER BY category, id'
  );
  const grouped: Record<string, RowDataPacket[]> = {};
  for (const r of rows) {
    const cat = String(r.category);
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(r);
  }
  return jsonSuccess({ grouped });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole(['admin']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  const body = await req.json().catch(() => null);
  const updates = body?.settings;
  if (!updates || typeof updates !== 'object') return jsonError('Invalid settings payload.', 400);

  const metaRows = await dbQuery<RowDataPacket[]>('SELECT setting_key, value_type FROM system_settings');
  const metaMap = new Map<string, string>();
  for (const m of metaRows) metaMap.set(String(m.setting_key), String(m.value_type));

  for (const [key, rawVal] of Object.entries(updates)) {
    const type = metaMap.get(key);
    if (!type || key === 'last_backup_at') continue;
    let val = String(rawVal ?? '').trim();
    if (type === 'boolean') val = rawVal === true || rawVal === '1' || rawVal === 1 ? '1' : '0';
    if (type === 'integer') val = String(Math.max(0, Number.parseInt(val, 10) || 0));
    await dbExecute('UPDATE system_settings SET setting_value = ?, updated_by = ? WHERE setting_key = ?', [val, user.id, key]);
  }

  await logAudit({
    userId: user.id,
    actionType: 'SETTINGS_UPDATED',
    entityType: 'system',
    entityId: 'system_settings',
    details: 'Updated platform configuration settings',
    ipAddress: getClientIp(req),
  });

  return jsonSuccess({}, 'System settings validated and saved.');
}
