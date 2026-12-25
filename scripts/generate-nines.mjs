// Builds the bank of weekly Nine Lives grids: node scripts/generate-nines.mjs <weeks> <seed> <file>
// web/nines.json is what people are playing: append to it, never regenerate it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { rng } from '../web/js/generate.js';
import { DAYS } from '../web/js/nine-engine.js';
import { gridForDay } from '../web/js/nine-make.js';

if (isMainThread) {
  const [weeks, seed, file] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
  if (!weeks || !seed || !file) throw new Error('Usage: node scripts/generate-nines.mjs <weeks> <seed> <file>');
  const out = new Array(weeks * DAYS);
  const todo = [...out.keys()].sort((a, b) => (b % DAYS) - (a % DAYS)); // the slow ones first
  await Promise.all(cpus().map(() => new Promise((ok, no) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { seed } });
    const next = () => { if (todo.length) worker.postMessage(todo.shift()); else { worker.terminate(); ok(); } };
    worker.on('message', ({ i, grid }) => { out[i] = grid; next(); });
    worker.on('error', no);
    next();
  })));
  writeFileSync(file, '[\n' + out.map((g) => JSON.stringify(g)).join(',\n') + '\n]\n');
  console.log(`${out.length} grids written to ${file}, ${new Set(out.map((g) => g.g)).size} different`);
} else {
  parentPort.on('message', (i) => parentPort.postMessage({ i, grid: gridForDay(i % DAYS, rng(workerData.seed + i * 7919)) }));
}
