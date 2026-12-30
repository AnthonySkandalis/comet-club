// All sound is synthesised, so there is nothing to download.
import { store } from './store.js';
let ctx;
let out;
export const sound = {
  get on() { return store.get('sound', true); },
  set on(v) { store.set('sound', v); },
  /** iOS only lets audio start inside a touch. */
  unlock() {
    if (!this.on) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  },
  /** For a game that brings its own instruments: there should only ever be one of these. */
  get desk() { return ctx && { ctx, out }; },
};
function tone(freq, to, dur, { type = 'sine', vol = 0.3, at = 0 } = {}) {
  if (!ctx || !sound.on || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}
export const play = {
  launch: (p) => { tone(160, 420 + p * 500, 0.28, { type: 'triangle', vol: 0.35 }); },
  land: (v) => { tone(210, 70, 0.16, { vol: 0.25 + 0.3 * v }); tone(90, 45, 0.2, { type: 'triangle', vol: 0.3 }); },
  bounce: () => { tone(330, 780, 0.16, { type: 'square', vol: 0.09 }); tone(330, 780, 0.16, { vol: 0.2 }); },
  warp: () => { tone(900, 180, 0.2, { vol: 0.18 }); tone(180, 1100, 0.3, { vol: 0.18, at: 0.12 }); },
  burn: () => { tone(300, 40, 0.5, { type: 'sawtooth', vol: 0.12 }); },
  lost: () => { tone(520, 110, 0.7, { type: 'triangle', vol: 0.22 }); },
  grumble: () => { tone(150, 95, 0.16, { type: 'sawtooth', vol: 0.09 }); tone(130, 80, 0.2, { type: 'sawtooth', vol: 0.09, at: 0.13 }); },
  star: () => { [880, 1175, 1568].forEach((f, i) => tone(f, f, 0.22, { vol: 0.16, at: i * 0.06 })); },
  cup: (good) => { (good ? [392, 494, 587, 784, 988] : [392, 494, 587]).forEach((f, i) => { tone(f, f, 0.45, { type: 'triangle', vol: 0.2, at: i * 0.085 }); }); },
  tick: () => tone(700, 640, 0.04, { vol: 0.06 }),
  /** One note higher with every bump in the dark. */
  ping: (n) => { const f = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047][Math.min(n, 10)]; tone(f, f * 0.995, 0.5, { type: 'triangle', vol: 0.24 }); tone(f * 2, f * 2, 0.18, { vol: 0.07 }); },
  knock: (v) => { tone(190, 150, 0.07, { type: 'triangle', vol: 0.05 + 0.1 * v }); },
  /** Two stones meeting: harder is louder and higher. */
  clack: (v) => { tone(900 + 700 * v, 420, 0.07, { type: 'triangle', vol: 0.08 + 0.3 * v }); tone(240, 120, 0.09, { vol: 0.08 + 0.25 * v }); },
  slide: () => tone(130, 90, 0.35, { type: 'triangle', vol: 0.12 }),
  drop: () => tone(620, 90, 0.4, { vol: 0.12 }),
  /** Every cat has its own voice: the higher the number, the deeper. */
  meow: (n) => { const f = 1.3 - n * 0.06; tone(430 * f, 860 * f, 0.13, { type: 'sawtooth', vol: 0.07 }); tone(860 * f, 390 * f, 0.34, { type: 'sawtooth', vol: 0.07, at: 0.12 }); tone(860 * f, 390 * f, 0.34, { vol: 0.16, at: 0.12 }); },
  paw: () => tone(260, 150, 0.08, { vol: 0.22 }),
  whirr: () => { tone(92, 84, 0.2, { type: 'sawtooth', vol: 0.045, at: 0.04 }); tone(138, 126, 0.2, { type: 'square', vol: 0.02, at: 0.04 }); },
};
export const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };
