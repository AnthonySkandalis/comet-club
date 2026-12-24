// Builds the bank of daily Elbow Room puzzles: node scripts/generate-rooms.mjs <days> <seed> <file>
// web/rooms.json is what people are playing: append to it, never regenerate it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { addDays } from '../web/js/engine.js';
import { rng } from '../web/js/generate.js';
import { drawRoom, tierOfDay, ROOM_EPOCH } from '../web/js/room-engine.js';

if (isMainThread) {
  const [days, seed, file] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
  if (!days || !seed || !file) throw new Error('Usage: node scripts/generate-rooms.mjs <days> <seed> <file>');
  const n = cpus().length;
  const out = new Array(days);
  await Promise.all([...Array(n)].map((_, w) => new Promise((ok, no) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { days, seed, w, n } });
    worker.on('message', ({ i, map }) => { out[i] = map; });
    worker.on('error', no);
    worker.on('exit', ok);
  })));
  writeFileSync(file, '[\n' + out.map((m) => JSON.stringify(m)).join(',\n') + '\n]\n');
  console.log(`${out.length} puzzles written to ${file}, ${new Set(out).size} different`);
} else {
  const { days, seed, w, n } = workerData;
  for (let i = w; i < days; i += n) parentPort.postMessage({ i, map: drawRoom(rng(seed + i * 7919), tierOfDay(addDays(ROOM_EPOCH, i))).map });
}
