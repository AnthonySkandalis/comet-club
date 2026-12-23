// Builds a bank of daily holes, three per day: node scripts/generate-levels.mjs <days> <seed> <file>
// web/levels.json is what people are playing. Replacing it rewrites past scores, so extend it
// (append new days) rather than regenerating it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { makeHole, rng, NAMES } from '../web/js/generate.js';

if (isMainThread) {
  const [days, seed, file] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
  if (!days || !seed || !file) throw new Error('Usage: node scripts/generate-levels.mjs <days> <seed> <file>');
  const n = cpus().length;
  const out = new Array(days * 3);
  await Promise.all([...Array(n)].map((_, w) => new Promise((ok, no) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { days, seed, w, n } });
    worker.on('message', ({ i, level }) => { out[i] = level; });
    worker.on('error', no);
    worker.on('exit', ok);
  })));
  out.forEach((l, i) => { l.name = NAMES[(i * 37 + Math.floor(i / NAMES.length)) % NAMES.length]; });
  writeFileSync(file, '[\n' + out.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n');
  console.log(`${out.length} holes written to ${file}`);
} else {
  const { days, seed, w, n } = workerData;
  for (let i = w; i < days * 3; i += n) parentPort.postMessage({ i, level: makeHole(rng(seed + i * 7919), i % 3) });
}
