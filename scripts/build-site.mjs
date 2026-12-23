// Copies web/ to dist/ and stamps in what only the deploy knows.
// API_URL (the Worker, empty for solo play), SITE_URL and BUILD_ID come from the environment.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const { API_URL = '', SITE_URL = '', BUILD_ID = String(Date.now()) } = process.env;
if (API_URL && !/^https?:\/\/[\w.:-]+$/.test(API_URL)) throw new Error(`API_URL looks wrong: ${API_URL}`);
rmSync('dist', { recursive: true, force: true });
cpSync('web', 'dist', { recursive: true });
const edit = (file, from, to) => {
  const s = readFileSync(file, 'utf8');
  if (!s.includes(from)) throw new Error(`${file} no longer contains ${from}`);
  writeFileSync(file, s.replace(from, () => to));
};
edit('dist/js/config.js', "API = ''", `API = ${JSON.stringify(API_URL)}`);
edit('dist/sw.js', "BUILD = 'dev'", `BUILD = ${JSON.stringify(BUILD_ID.slice(0, 12))}`);
if (SITE_URL) edit('dist/index.html', 'content="icons/share.png"', `content="${SITE_URL}icons/share.png"`);
writeFileSync('dist/.nojekyll', '');
console.log(`dist/ ready. Clubhouse: ${API_URL || 'none (solo play)'}`);
