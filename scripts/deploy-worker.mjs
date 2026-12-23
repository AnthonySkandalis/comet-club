// Run by GitHub Actions: sets up Neon and deploys the Worker, starting from a brand-new Cloudflare account.
// Needs CLOUDFLARE_API_TOKEN, DATABASE_URL and SITE_URL. CLOUDFLARE_ACCOUNT_ID is optional.
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { CLOUDFLARE_API_TOKEN: token, SITE_URL, GITHUB_REPOSITORY_ID = '0' } = process.env;
const API = process.env.CLOUDFLARE_API_BASE_URL || 'https://api.cloudflare.com/client/v4';
const die = (m) => { console.log(`::error::${m}`); process.exit(1); };
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...env } });
  if (r.status !== 0) die(`${args[0]} failed. The log above says why.`);
};
async function cf(method, path, body) {
  const res = await fetch(API + path, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.success !== false, result: data.result, why: (data.errors || []).map((e) => e.message).join('; ') || `HTTP ${res.status}` };
}

// Neon's copy button can give you a whole psql command; take the address out of it.
const db = /postgres(?:ql)?:\/\/[^\s'"]+/.exec(process.env.DATABASE_URL || '')?.[0];
if (!db) die('The DATABASE_URL secret is not a Postgres address. Copy the connection string from Neon; it starts with postgresql://');
console.log(`::add-mask::${db}`);

let account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
if (!account) {
  const r = await cf('GET', '/accounts?per_page=5');
  if (!r.ok) die(`Cloudflare did not accept the token (${r.why}). Make a new one from the "Edit Cloudflare Workers" template and update the CLOUDFLARE_API_TOKEN secret.`);
  if (r.result?.length !== 1) die(`The token can see ${r.result?.length || 0} accounts. Add a CLOUDFLARE_ACCOUNT_ID secret to say which one to use.`);
  account = r.result[0].id;
}

// New accounts have no workers.dev address yet.
let sub = (await cf('GET', `/accounts/${account}/workers/subdomain`)).result?.subdomain;
if (!sub) {
  const want = `comet-club-${Number(GITHUB_REPOSITORY_ID).toString(36)}`;
  const r = await cf('PUT', `/accounts/${account}/workers/subdomain`, { subdomain: want });
  if (!r.ok) die(`Could not set up a workers.dev address (${r.why}). Open Workers & Pages once in the Cloudflare dashboard, then run this again.`);
  sub = r.result.subdomain;
}

run(process.execPath, ['scripts/migrate.mjs'], { DATABASE_URL: db });

const dir = mkdtempSync(join(tmpdir(), 'comet-'));
const secrets = join(dir, 'secrets.json');
try {
  writeFileSync(secrets, JSON.stringify({ DATABASE_URL: db }), { mode: 0o600 });
  run('node_modules/.bin/wrangler', ['deploy', '--config', 'worker/wrangler.toml', '--secrets-file', secrets, '--var', `SITE_URL:${SITE_URL}`, ...(process.env.DRY_RUN ? ['--dry-run'] : [])],
    { CLOUDFLARE_ACCOUNT_ID: account, DATABASE_URL: '' });
} finally { rmSync(dir, { recursive: true, force: true }); }

const url = `https://comet-club.${sub}.workers.dev`;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `url=${url}\n`);
console.log(`Worker: ${url}`);
if (!process.env.DRY_RUN) {
  let last = '';
  for (let i = 0; i < 30; i++) {
    try { const r = await fetch(`${url}/api/health`); last = `${r.status} ${await r.text()}`; if (r.ok) { console.log('Healthy:', last); process.exit(0); } } catch (e) { last = e.message; }
    await new Promise((ok) => setTimeout(ok, 5000));
  }
  console.log(`::warning::The Worker is deployed but not answering yet (${last.slice(0, 200)}). A brand-new workers.dev address can take a few minutes.`);
}
