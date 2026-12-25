import { neon, neonConfig } from '@neondatabase/serverless';
import bank from '../../web/levels.json';
import rooms from '../../web/rooms.json';
import words from '../../web/words.json';
import nines from '../../web/nines.json';
import { createApp } from './app.js';

let app;
function getApp(env) {
  if (!app) {
    // Local development and tests point the Neon driver at a stand-in server.
    if (env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = env.NEON_FETCH_ENDPOINT;
    const fetcher = env.PUSH_PROXY
      ? (url, init) => fetch(env.PUSH_PROXY, { ...init, headers: { ...init.headers, 'X-Endpoint': url } })
      : (url, init) => fetch(url, init);
    app = createApp({ sql: neon(env.DATABASE_URL), bank, rooms, words, nines, siteUrl: env.SITE_URL, fetcher });
  }
  return app;
}

export default {
  fetch: (req, env, ctx) => getApp(env).handle(req, (p) => ctx.waitUntil(p)),
  scheduled: (event, env, ctx) => ctx.waitUntil(getApp(env).cron()),
};
