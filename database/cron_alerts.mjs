import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
}

loadEnv();

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'votechain',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
});

// Run lifecycle sync & alert check via direct SQL
await conn.execute("UPDATE elections SET status = 'active' WHERE status = 'scheduled' AND start_at <= NOW() AND end_at > NOW()");
const [active] = await conn.execute("SELECT id, election_code, title, low_turnout_threshold FROM elections WHERE status = 'active'");
console.log(`[${new Date().toISOString()}] Cron check complete. Active elections scanned: ${Array.isArray(active) ? active.length : 0}`);
await conn.end();
