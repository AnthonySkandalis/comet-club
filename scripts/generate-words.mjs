// Builds the bank of daily Star Words: node scripts/generate-words.mjs <days> <seed> <file>
// web/words.json is what people are playing: append to it, never regenerate it.
import { writeFileSync } from 'node:fs';
import { addDays } from '../web/js/engine.js';
import { rng } from '../web/js/generate.js';
import { tierOfDay } from '../web/js/room-engine.js';
import { drawWords, WORDS_EPOCH } from '../web/js/word-engine.js';
import { THEMES, SEASONS } from '../web/js/word-themes.js';

const [days, seed, file] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
if (!days || !seed || !file) throw new Error('Usage: node scripts/generate-words.mjs <days> <seed> <file>');
const season = (clue) => SEASONS.find(([c]) => c === clue);
const DATES = { '12-24': 'Wrapped up warm', '12-25': 'Ho ho ho', '12-31': 'Five, four, three', '02-14': 'Be mine', '2027-03-28': 'Eggs-traordinary', '10-31': 'Trick or treat' };
const rand = rng(seed);
const order = THEMES.map((t) => [rand(), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
const used = new Map(); // "clue/WORD" -> times seen
let turn = 0;
const out = [];
for (let i = 0; i < days; i++) {
  const day = addDays(WORDS_EPOCH, i);
  const theme = season(DATES[day] || DATES[day.slice(5)]) || order[turn++ % order.length];
  // Of several goes, keep the one with the least familiar words.
  let best; let least = Infinity;
  for (let k = 0; k < 10; k++) {
    const p = drawWords(rand, tierOfDay(day), theme);
    const seen = p.words.reduce((n, w) => n + (used.get(`${p.clue}/${w}`) || 0), 0) / p.words.length;
    if (seen < least) { best = p; least = seen; }
    if (!seen) break;
  }
  best.words.forEach((w) => used.set(`${best.clue}/${w}`, (used.get(`${best.clue}/${w}`) || 0) + 1));
  out.push(best);
}
writeFileSync(file, '[\n' + out.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`${out.length} skies written to ${file}`);
