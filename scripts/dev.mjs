// Runs the whole game locally: site, Worker, a stand-in for Neon's HTTP endpoint and a push receiver.
// Needs a throwaway Postgres: DATABASE_URL=postgres://user:pass@localhost/db npm run dev
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = fileURLToPath(new URL('..', import.meta.url));
const db = process.env.DATABASE_URL;
if (!db) throw new Error('Set DATABASE_URL to a local Postgres');
const PORT = { web: 8080, api: 8787, neon: 8788, push: 8789 };
const raw = { getTypeParser: () => (v) => v };
const pool = new pg.Pool({ connectionString: db, max: 8 });
const read = async (req) => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); };

export const pushes = [];
const servers = [
  http.createServer(async (req, res) => { // Neon's /sql protocol
    try {
      const { query, params } = JSON.parse(await read(req));
      const r = await pool.query({ text: query, values: params, rowMode: 'array', types: raw });
      res.end(JSON.stringify({ command: r.command, rowCount: r.rowCount, rows: r.rows, fields: r.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })) }));
    } catch (e) { res.statusCode = 400; res.end(JSON.stringify({ message: e.message, code: e.code })); }
  }).listen(PORT.neon),
  http.createServer(async (req, res) => { // push receiver: POST collects, GET lists
    if (req.method === 'GET') { res.end(JSON.stringify(pushes)); return; }
    const body = await read(req);
    pushes.push({ endpoint: req.headers['x-endpoint'], auth: req.headers.authorization, ttl: req.headers.ttl, body: body.toString('base64') });
    res.statusCode = (req.headers['x-endpoint'] || '').includes('gone') ? 410 : 201;
    res.end();
  }).listen(PORT.push),
  http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
    const file = path.endsWith('/') ? path + 'index.html' : path;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    if (file === '/js/config.js' && !process.env.SITE_DIR) { res.end(`export const API = 'http://localhost:${PORT.api}';\n`); return; }
    try { res.end(await readFile(join(root, process.env.SITE_DIR || 'web', file))); } catch { res.statusCode = 404; res.end('Not found'); }
  }).listen(PORT.web),
];

const env = { ...process.env, DATABASE_URL: db, NEON_FETCH_ENDPOINT: `http://localhost:${PORT.neon}/sql`, WRANGLER_SEND_METRICS: 'false' };
const wrangler = spawn(join(root, 'node_modules/.bin/wrangler'), ['dev', '--port', String(PORT.api), '--test-scheduled', '--show-interactive-dev-session=false',
  '--var', `DATABASE_URL:${db}`, '--var', `NEON_FETCH_ENDPOINT:${env.NEON_FETCH_ENDPOINT}`, '--var', `PUSH_PROXY:http://localhost:${PORT.push}`, '--var', `SITE_URL:http://localhost:${PORT.web}/`],
{ cwd: join(root, 'worker'), env, stdio: 'inherit' });
spawn(process.execPath, [join(root, 'scripts/migrate.mjs')], { env, stdio: 'inherit' });
const stop = () => { wrangler.kill(); servers.forEach((s) => s.close()); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
console.log(`Game: http://localhost:${PORT.web}`);
