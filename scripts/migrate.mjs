// Applies db/schema.sql to Neon. Usage: DATABASE_URL=... node scripts/migrate.mjs
import { readFileSync } from 'node:fs';
import { neon, neonConfig } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
const sql = neon(process.env.DATABASE_URL);
const statements = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8')
  .replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean);
for (const s of statements) await sql.query(s);
console.log(`Schema is up to date (${statements.length} statements)`);
