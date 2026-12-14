import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
}

loadEnv();

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`[PASS] ${label}`);
  } else {
    failed++;
    console.error(`[FAIL] ${label}`);
  }
}

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'votechain',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
});

console.log('=== VoteChain Next.js + MySQL Automated Test Suite ===\n');

// 1. Verify tables & ballot secrecy schema
const [tableRows] = await conn.query('SHOW TABLES');
const tableNames = tableRows.map((r) => Object.values(r)[0]);
for (const tbl of ['users', 'roles', 'departments', 'voter_profiles', 'candidate_profiles', 'elections', 'election_candidates', 'election_voter_eligibility', 'voter_participation', 'ballots', 'ballot_selections', 'notifications', 'audit_logs', 'election_results', 'system_settings', 'password_reset_tokens']) {
  assert(tableNames.includes(tbl), `Table '${tbl}' exists`);
}

const [bCols] = await conn.query('SHOW COLUMNS FROM ballots');
const [sCols] = await conn.query('SHOW COLUMNS FROM ballot_selections');
assert(!bCols.some((c) => ['user_id', 'voter_id'].includes(c.Field)), 'ballots table has no user_id/voter_id');
assert(!sCols.some((c) => ['user_id', 'voter_id'].includes(c.Field)), 'ballot_selections table has no user_id/voter_id');

// 2. Verify bcryptjs compatibility with seeded $2y$ hashes
const [uRows] = await conn.query("SELECT email, password_hash FROM users WHERE email = 'admin@votechain.edu' LIMIT 1");
const rawHash = String(uRows[0].password_hash);
const normHash = rawHash.startsWith('$2y$') ? '$2b$' + rawHash.slice(4) : rawHash;
assert(await bcrypt.compare('Admin@1234', normHash), 'bcryptjs verifies seeded admin password hash');

// 3. HTTP End-to-End API & Portal Checks against http://127.0.0.1:3000
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

async function req(urlPath, opts = {}) {
  const res = await fetch(`${base}${urlPath}`, { redirect: 'manual', ...opts });
  const setCookie = res.headers.get('set-cookie');
  const cookie = setCookie ? setCookie.split(';')[0] : null;
  return { res, cookie };
}

const home = await req('/');
assert(home.res.status === 200, 'GET / returns HTTP 200');

for (const p of ['/login', '/admin/login', '/voter/login', '/candidate/login', '/officer/login']) {
  const r = await req(p);
  const html = await r.res.text();
  assert(r.res.status === 200 && html.includes('One-Click Demo Login'), `GET ${p} renders HTTP 200 with Demo Login`);
}

// Admin demo login
const admLogin = await req('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ demoKey: 'admin', expectedRole: 'admin' }),
});
assert(admLogin.res.status === 200 && Boolean(admLogin.cookie), 'Demo Admin login succeeds with session cookie');

const monApi = await req('/api/monitoring?election_id=1', { headers: { Cookie: admLogin.cookie } });
assert(monApi.res.status === 200, 'Admin can access /api/monitoring');

// Cross-portal guard check: voter credentials on admin portal rejected
const crossGuard = await req('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ demoKey: 'voter_1', expectedRole: 'admin' }),
});
assert(crossGuard.res.status === 401, 'Cross-portal login (voter on admin portal) rejected');

// Voter demo login + RBAC 403 check + Ballot cast + Duplicate 409 check
const votLogin = await req('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ demoKey: 'voter_1', expectedRole: 'voter' }),
});
assert(votLogin.res.status === 200 && Boolean(votLogin.cookie), 'Demo Voter login succeeds');

const rbacCheck = await req('/api/audit-logs', { headers: { Cookie: votLogin.cookie } });
assert(rbacCheck.res.status === 403, 'Voter blocked (403) from admin /api/audit-logs');

const vote1 = await req('/api/voting', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: votLogin.cookie },
  body: JSON.stringify({ election_id: 1, candidate_ids: [1], confirmed: true }),
});
const vote1Json = await vote1.res.json();
assert(vote1.res.status === 200 && vote1Json.data?.receipt_code?.startsWith('VC-RCPT-'), 'Voter casts ballot and receives participation receipt');

const voteDup = await req('/api/voting', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: votLogin.cookie },
  body: JSON.stringify({ election_id: 1, candidate_ids: [1], confirmed: true }),
});
assert(voteDup.res.status === 409, 'Duplicate ballot submission blocked with HTTP 409');

// Clean up test vote from voter1 (user_id 3) on election 1 so demo state remains fresh
await conn.execute('DELETE FROM voter_participation WHERE election_id = 1 AND user_id = 3');
await conn.execute('DELETE FROM ballots WHERE election_id = 1 AND id > 1');
await conn.end();

console.log(`\n=== Test Summary: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
