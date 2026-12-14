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

const host = process.env.DB_HOST || '127.0.0.1';
const port = Number(process.env.DB_PORT || 3306);
const dbName = process.env.DB_NAME || 'votechain';
const user = process.env.DB_USER || 'root';
const password = process.env.DB_PASS || '';

const sqlPath = path.resolve(process.cwd(), 'database', 'database.sql');
let sql = fs.readFileSync(sqlPath, 'utf8');
if (dbName !== 'votechain' && /^[a-zA-Z0-9_]+$/.test(dbName)) {
  sql = sql.replace(/`votechain`/g, `\`${dbName}\``);
}

const conn = await mysql.createConnection({
  host,
  port,
  user,
  password,
  multipleStatements: true,
});

await conn.query(sql);
await conn.query(`USE \`${dbName}\``);
const [tables] = await conn.query('SHOW TABLES');
console.log(`VoteChain database '${dbName}' initialized successfully (${tables.length} tables verified).`);
await conn.end();
