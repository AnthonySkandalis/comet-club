import { readFileSync } from 'node:fs';
import { Sim } from '../web/js/engine.js';

export const bank = JSON.parse(readFileSync(new URL('../web/levels.json', import.meta.url)));

export function rng(a) {
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Finds a one-shot solution by brute force, optionally after `waste` shots into space. */
export function ace(level, seed = 1) {
  const rand = rng(seed);
  for (let i = 0; i < 60000; i++) {
    const a = rand() * Math.PI * 2;
    const p = 50 + rand() * 149;
    const shot = [Math.trunc(Math.cos(a) * p), Math.trunc(Math.sin(a) * p)];
    const s = new Sim(level);
    if (!s.launch(...shot)) continue;
    while (s.flying) s.step();
    if (s.holed) return { shots: [shot], ticks: s.ticks, score: s.score };
  }
  throw new Error('no ace found');
}
/** A legal ten-stroke disaster: tiny hops that never go anywhere. */
export function flop(level) {
  const s = new Sim(level);
  const shots = [];
  while (!s.done) {
    const shot = [Math.round(s.lie.nx * 12), Math.round(s.lie.ny * 12)];
    if (!s.launch(...shot)) throw new Error('illegal hop');
    while (s.flying) s.step();
    shots.push(shot);
  }
  return shots;
}
