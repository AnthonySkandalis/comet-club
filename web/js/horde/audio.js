// Everything you hear. Nothing is recorded: it's all noise, a few oscillators, and a small band that never gets tired.
import { store } from '../store.js';
import { sound } from '../sound.js';
import { Dice } from './rules.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// ---- The band. Sixteen steps to a bar: a dot is a rest, a number is a step up from the chord's root. A waltz has twelve,
// and this one has a tune of its own: a letter is so many steps up, and a is none.

const SONGS = {
  title: { bpm: 112, root: 48, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], bass: '0..0..7.0.7.0.5.', chop: '....x.......x...', scale: [0, 2, 4, 7, 9], kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', lead: 0.8 },
  w0: { bpm: 122, root: 48, chords: [[0, 4, 7], [0, 4, 9], [5, 9, 12], [7, 11, 14]], bass: '0.0.7.0.0.0.7.5.', chop: '..x...x...x...x.', scale: [0, 2, 4, 7, 9], kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.', lead: 0.7 },
  w1: { bpm: 104, root: 45, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7]], bass: '0..0..0.7..5..3.', chop: '..xx..x...xx..x.', scale: [0, 3, 5, 7, 10], kick: 'x.........x.....', snare: '........x.......', hat: 'x..xx..xx..xx.x.', lead: 0.75 },
  w2: { bpm: 126, root: 50, chords: [[0, 3, 7], [0, 3, 8], [5, 8, 12], [7, 10, 14]], bass: '0...0.0.0...0.7.', chop: 'x.....x.....x...', scale: [0, 2, 3, 7, 8], kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', lead: 0.7 },
  w3: { bpm: 164, steps: 12, root: 43, chords: [[0, 3, 7], [-1, 2, 5], [5, 8, 12], [7, 11, 14]], bass: '0.......0...', chop: '....x...x...', scale: [0, 2, 3, 7, 11], kick: 'x...........', snare: '........x...', hat: '....x...x.x.', lead: 1.05, pipes: 1,
    tune: ['m...p...t...', 'r...o...l...', 'm...r...u...', 't.s.t...o...', 'y.x.y...t...', 'u.t.u...r...', 'r...p...m...', 'o...l...h...', 'm...m.p.t...', 'r...r.o.l...', 'm.p.r.u.y...', 'x.t.o.l.h...'] },
  boss: { bpm: 142, root: 40, chords: [[0, 3, 7], [0, 3, 7], [1, 5, 8], [0, 3, 6]], bass: '00.00.0.00.00.13', chop: 'x..x..x.x..x..x.', scale: [0, 1, 3, 7, 8], kick: 'x..x..x.x..x..x.', snare: '....x.......x.xx', hat: 'xxxxxxxxxxxxxxxx', lead: 1 },
};
const RHYTHM = ['x...x...x.x.x...', 'x..x..x...x.....', '..x.x.x.....x.x.', 'x.x.....x.x.x...', 'x.....x.x.....x.', '....x.x.x...x...'];

export function createAudio() {
  let bus, band, hall, noise, ctx;
  let song = null, mood = '', heat = 0, hushed = false, timer = 0, step = 0, at = 0, trim = 1;
  const music = () => store.get('horde.music', true);

  function ready() {
    if (!sound.on) return false;
    const { desk } = sound;
    if (!desk || desk.ctx.state !== 'running') return false;
    if (ctx === desk.ctx) return true;
    ctx = desk.ctx;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const press = ctx.createDynamicsCompressor(); // two hundred things may go off at once
    press.threshold.value = -16;
    press.ratio.value = 7;
    press.connect(desk.out);
    bus = gain(0.9, press);
    band = gain(0, desk.out);
    // A bit of room: one short echo
    hall = ctx.createDelay(0.5);
    hall.delayTime.value = 0.19;
    const back = gain(0.24, hall);
    hall.connect(back);
    hall.connect(gain(0.3, band));
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  const shape = (g, t, vol, dur, rise = 0.004) => {
    const v = Math.max(0.0002, vol);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + rise);
    g.gain.exponentialRampToValueAtTime(v * 0.02, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.015);
  };
  function tone(from, to, dur, vol = 0.2, type = 'sine', wait = 0, out = bus, rise) {
    const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(18, to), t + dur);
    shape(g, t, out === bus ? vol * trim : vol, dur, rise);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function hiss(from, to, dur, vol = 0.2, type = 'bandpass', wait = 0, q = 1, out = bus, rise) {
    const t = ctx.currentTime + wait, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise;
    n.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    if (to !== from) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    shape(g, t, out === bus ? vol * trim : vol, dur, rise);
    n.connect(f).connect(g).connect(out);
    n.start(t, Math.random() * 0.8);
    n.stop(t + dur + 0.02);
  }
  const chord = (list, gap, dur, vol, type = 'triangle', wait = 0) => list.forEach((n, i) => tone(hz(n), hz(n), dur, vol, type, wait + i * gap));
  /** Not more often than this: a hundred zombies should not sound like a hundred zombies. */
  const last = {};
  const every = (k, ms) => { const t = performance.now(); if (t - (last[k] || 0) < ms) return false; last[k] = t; return true; };

  // ---- Weapons

  const GUN = {
    pistol: [1700, 0.1, 0.55, 210, 90], smg: [2100, 0.075, 0.44, 240, 72], rifle: [1300, 0.14, 0.5, 170, 100], sawnoff: [800, 0.18, 0.55, 130, 130], nailgun: [3000, 0.05, 0.5, 420, 75],
    assault: [1800, 0.085, 0.5, 200, 74], crossbow: [2400, 0.07, 0.4, 520, 120], flare: [900, 0.18, 0.36, 300, 120], potato: [420, 0.16, 0.5, 110, 130],
  };
  function gunfire(f) {
    const [freq, dur, vol, low, ms] = GUN[f.b.gun] || GUN.pistol;
    if (!every('fire', ms * rnd(0.85, 1.2))) return;
    const k = Math.min(1, 0.55 + f.b.crew / 90), power = f.power?.k;
    hiss(freq * rnd(0.85, 1.15), freq * 0.5, dur, vol * k, 'bandpass', 0, 0.8);
    tone(low * rnd(0.92, 1.08), low * 0.45, dur * 1.3, vol * 0.55 * k, 'triangle');
    if (power === 'rocket' && every('rocket', 200)) hiss(500, 1800, 0.22, 0.09);
  }
  const boom = (r, vol = 1) => { hiss(900, 70, 0.22 + 0.09 * r, 0.2 * vol, 'lowpass', 0, 0.6); tone(115, 30, 0.24 + 0.08 * r, 0.32 * vol); };
  const crack = () => { hiss(2400, 700, 0.09, 0.22, 'bandpass', 0, 1.4); tone(330, 120, 0.09, 0.16, 'square'); };

  /** What each thing that happens in a fight sounds like. */
  const FIGHT = {
    fire: (e, f) => gunfire(f),
    shot: (e) => { if (e.who === 'farmer') { hiss(700, 140, 0.24, 0.26, 'lowpass'); tone(150, 45, 0.18, 0.24, 'triangle'); } else if (every('shot', 120)) hiss(700, 2600, 0.3, 0.07, 'bandpass', 0, 3); },
    beam: () => { if (every('beam', 90)) { hiss(3200, 500, 0.26, 0.2, 'bandpass', 0, 0.7); tone(900, 90, 0.16, 0.16, 'sawtooth'); } },
    zap: () => { if (every('zap', 85)) { tone(rnd(900, 1500), rnd(180, 400), 0.09, 0.05, 'sawtooth'); hiss(5200, 2600, 0.08, 0.09, 'highpass'); } },
    bolt: () => { if (every('bolt', 110)) { hiss(6000, 300, 0.24, 0.17, 'bandpass', 0, 0.5); tone(90, 40, 0.24, 0.2); } },
    boom: (e) => { if (every('boom', 55)) boom(Math.min(4, e.r), 0.55 + 0.12 * Math.min(4, e.r)); },
    pulse: (e) => { tone(e.r > 20 ? 120 : 95, 32, e.r > 20 ? 0.5 : 0.22, e.r > 20 ? 0.5 : 0.3); if (e.r > 20) hiss(300, 60, 0.6, 0.2, 'lowpass'); },
    dead: (e) => { if (e.h) { tone(190, 48, 0.3, 0.18, 'sawtooth'); hiss(700, 120, 0.25, 0.16, 'lowpass'); } else if (every('dead', 48)) { const p = rnd(0.8, 1.3); tone(230 * p, 90 * p, 0.11, 0.24, 'triangle'); hiss(900 * p, 300, 0.07, 0.2); } },
    bite: (e) => { if (every('bite', 90)) { tone(260, 80, 0.16, 0.2 + 0.03 * Math.min(5, e.n), 'square'); hiss(500, 160, 0.12, 0.2, 'lowpass'); } },
    spared: () => { if (every('spared', 90)) tone(1500, 1900, 0.07, 0.07, 'triangle'); },
    join: (e) => { if (every('join', 70)) { const n = Math.min(5, 1 + Math.ceil(e.n / 4)); for (let i = 0; i < n; i++) tone(hz(67 + i * 3), hz(70 + i * 3), 0.1, 0.12, 'triangle', i * 0.05); } },
    leave: () => { [64, 60, 57, 52].forEach((n, i) => tone(hz(n), hz(n - 1), 0.13, 0.15, 'square', i * 0.07)); },
    cash: (e) => { if (every('cash', 70)) { tone(1320, 1320, 0.05, 0.09, 'square'); tone(1980, 1980, 0.16, 0.09, 'square', 0.05); if (e.n > 9) tone(2640, 2640, 0.18, 0.07, 'square', 0.11); } },
    raise: (e) => { if (every('raise', 45)) { const n = 62 + Math.min(22, Math.max(-4, e.v)); tone(hz(n), hz(n + 1), 0.06, 0.09, 'square'); } },
    gate: (e) => { const good = !(e.g === 'crowd' || (e.g === 'people' && e.v < 0)); hiss(good ? 900 : 500, good ? 4000 : 90, 0.24, 0.13); if (good) chord([64, 67, 71, 76], 0.045, 0.28, 0.11); else { tone(150, 70, 0.4, 0.24, 'sawtooth'); tone(158, 74, 0.4, 0.16, 'square'); } },
    open: (e) => { crack(); if (e.what !== 'cross') chord([72, 76, 79], 0.05, 0.22, 0.1, 'triangle', 0.05); },
    smash: crack,
    wrecked: () => { boom(4, 0.9); tone(620, 210, 0.3, 0.1, 'square'); hiss(2600, 900, 0.35, 0.14, 'bandpass', 0.04, 3); },
    power: () => chord([60, 64, 67, 72, 76, 79], 0.045, 0.24, 0.12, 'square'),
    spent: () => { tone(500, 160, 0.22, 0.1, 'square'); },
    taught: () => chord([67, 71, 74, 79], 0.06, 0.3, 0.12),
    crit: () => { if (every('crit', 95)) tone(rnd(2100, 2500), 1500, 0.045, 0.06, 'square'); },
    ice: () => { if (every('ice', 110)) for (let i = 0; i < 3; i++) tone(rnd(2400, 4200), rnd(1800, 2400), 0.1, 0.045, 'triangle', i * 0.03); },
    frost: () => { hiss(400, 5200, 0.7, 0.2, 'bandpass', 0, 2); for (let i = 0; i < 6; i++) tone(rnd(1800, 4200), 1600, 0.2, 0.04, 'triangle', i * 0.06); },
    geyser: () => { if (every('geyser', 160)) hiss(600, 2400, 0.5, 0.15, 'bandpass', 0, 0.8); },
    clang: () => { if (every('clang', 100)) { tone(1240, 1180, 0.14, 0.06, 'square'); tone(1890, 1850, 0.1, 0.05, 'triangle'); } },
    bonk: () => { if (every('bonk', 60)) { tone(420, 210, 0.09, 0.16); hiss(1200, 500, 0.03, 0.08); } },
    vet: () => chord([76, 83], 0.07, 0.18, 0.1), cured: () => { if (every('cured', 500)) chord([72, 79], 0.06, 0.16, 0.07); },
    plane: () => { tone(55, 82, 2, 0.24, 'sawtooth', 0, bus, 0.9); hiss(200, 700, 2, 0.16, 'lowpass', 0, 1, bus, 1); },
    trick: (e) => { hiss(300, 3800, 0.34, 0.2); chord([55, 62, 67, 74], 0.03, 0.5, 0.15, 'sawtooth', 0.08); if (e.id === 'lolly') tone(2200, 2350, 0.7, 0.14, 'square'); },
    throw: (e) => { if (e.look === 'daredevil') { boom(3, 0.16); tone(500, 1500, 0.8, 0.012, 'sine', 0.1); } else if (every('throw', 110)) hiss(500, 1500, 0.24, 0.1, 'bandpass', 0, 2); },
    land: (e) => { if (!every('land', 60)) return; if (e.look === 'beam' || e.look === 'pinch') { tone(1400, 160, 0.4, 0.18, 'sawtooth'); hiss(3000, 400, 0.35, 0.16); } else if (e.look === 'gun') hiss(1800, 500, 0.1, 0.7); else if (e.look === 'knife') { hiss(5200, 1600, 0.09, 0.45, 'highpass'); tone(360, 150, 0.07, 0.5, 'triangle'); } else if (e.look === 'lights') { for (let i = 0; i < 4; i++) tone(1320 - i * 210, 1320 - i * 210, 0.07, 0.16, 'square', i * 0.05); hiss(3000, 500, 0.3, 0.2); } else if (e.look === 'spit' || e.look === 'ticket') hiss(900, 260, 0.16, 0.6, 'lowpass'); else boom(Math.min(3, e.r || 2), 0.8); },
    call: () => { tone(520, 900, 0.5, 0.13, 'sawtooth'); tone(531, 880, 0.5, 0.1, 'square'); },
    shield: () => { hiss(4200, 1800, 0.2, 0.16, 'highpass'); tone(700, 320, 0.12, 0.1, 'triangle'); }, shieldup: () => tone(200, 640, 0.35, 0.1, 'triangle'),
    slip: () => { if (every('slip', 200)) tone(500, 1500, 0.2, 0.07); },
    chew: () => { if (every('chew', 120)) hiss(700, 300, 0.09, 0.8); },
    roller: () => { hiss(160, 90, 1.4, 0.3, 'lowpass', 0, 1, bus, 0.3); tone(48, 42, 1.4, 0.2, 'sawtooth', 0, bus, 0.3); },
    down: () => { tone(300, 60, 0.45, 0.2, 'triangle'); hiss(400, 100, 0.2, 0.16, 'lowpass'); },
    rise: () => { chord([48, 55, 60, 64, 67, 72, 76], 0.07, 0.9, 0.12); hiss(400, 5000, 0.8, 0.1); },
    new: () => tone(880, 1100, 0.1, 0.08, 'triangle'),
    last: () => { [0, 0.11, 0.22, 0.3, 0.38, 0.46].forEach((t) => { hiss(1700, 900, 0.09, 0.16, 'bandpass', t); }); },
    elite: () => { chord([45, 51, 57], 0, 0.9, 0.16, 'sawtooth'); chord([44, 50, 56], 0, 1, 0.13, 'sawtooth', 0.34); },
    elitedown: () => { boom(3); chord([60, 64, 67, 72], 0.07, 0.4, 0.14, 'triangle', 0.15); },
    boss: () => { chord([33, 40, 45], 0, 1.5, 0.22, 'sawtooth'); chord([32, 39, 44], 0, 1.7, 0.2, 'sawtooth', 0.55); hiss(90, 60, 1.6, 0.3, 'lowpass'); },
    rev: (e) => { if (e.wheel) { hiss(120, 260, 1.1, 0.9, 'lowpass', 0, 1, bus, 0.3); for (let i = 0; i < 5; i++) tone(rnd(300, 420), rnd(200, 260), 0.14, 0.14, 'sawtooth', 0.1 + i * 0.2); return; } tone(60, 170, 0.8, 0.24, 'sawtooth', 0, bus, 0.1); tone(63, 178, 0.8, 0.16, 'square', 0, bus, 0.1); },
    doors: () => hiss(3400, 1400, 0.5, 0.16, 'highpass', 0, 1, bus, 0.05),
    horn: () => { for (const n of [41, 48, 53]) tone(hz(n), hz(n), 1.1, 0.15, 'sawtooth', 0, bus, 0.08); },
    whistle: () => { for (const n of [78, 81, 85]) tone(hz(n), hz(n) * 1.01, 0.7, 0.07, 'square', 0, bus, 0.05); },
    jump: () => tone(110, 420, 0.4, 0.2, 'triangle'), swing: (e) => { hiss(180, 620, 0.7, 0.26, 'bandpass', 0, 1.5, bus, 0.3); if (e.hoop) hiss(1100, 2800, 1, 0.1, 'bandpass', 0.1, 0.5, bus, 0.4); }, cargo: () => { hiss(300, 180, 0.5, 0.2, 'bandpass', 0, 6); tone(210, 150, 0.5, 0.09, 'sawtooth'); },
    'open hatch': () => { tone(520, 500, 0.3, 0.13, 'square'); tone(830, 810, 0.24, 0.09, 'square', 0.04); }, 'charge up': () => tone(80, 900, 0.9, 0.16, 'sawtooth', 0, bus, 0.3), 'rise up': () => tone(70, 120, 1, 0.24, 'sawtooth', 0, bus, 0.4),
    cough: () => { for (const t of [0, 0.3, 0.95, 1.2, 1.45, 2.2]) { hiss(1100, 420, 0.15, 0.34, 'bandpass', t, 1.6); tone(210, 110, 0.13, 0.16, 'sawtooth', t); } },
    split: () => { hiss(500, 1700, 0.3, 0.18); tone(140, 420, 0.3, 0.16, 'square'); },
    ad: () => { chord([72, 76, 79, 84, 79, 84], 0.1, 0.18, 0.12, 'square'); }, 'ad over': (e) => { if (e.skipped) chord([79, 84, 91], 0.05, 0.25, 0.13, 'square'); else tone(300, 90, 0.6, 0.2, 'square'); },
    angry: () => { tone(95, 210, 0.7, 0.28, 'sawtooth', 0, bus, 0.15); tone(99, 190, 0.7, 0.2, 'square', 0, bus, 0.15); }, car: () => boom(4, 1.1),
    honk: () => { if (every('honk', 210)) { const p = rnd(0.9, 1.15); tone(430 * p, 410 * p, 0.09, 0.12, 'square'); tone(330 * p, 300 * p, 0.15, 0.12, 'square', 0.1); } }, // and the mime makes no sound at all
    bump: () => { if (every('bump', 140)) { tone(150, 62, 0.16, 0.3, 'triangle'); hiss(900, 300, 0.07, 0.2); } },
    shatter: () => { if (every('shatter', 120)) { hiss(6800, 3600, 0.3, 0.24, 'highpass'); for (let i = 0; i < 6; i++) tone(rnd(2100, 5200), rnd(1900, 4200), rnd(0.06, 0.2), 0.05, 'triangle', i * 0.028); } },
    cannon: () => { if (every('cannon', 160)) { hiss(1200, 90, 0.26, 0.3, 'lowpass', 0, 0.7); tone(140, 38, 0.24, 0.34); tone(520, 1250, 0.4, 0.035, 'sine', 0.05); } },
    cards: () => { if (every('cards', 200)) for (let i = 0; i < 3; i++) hiss(3800, 1900, 0.045, 0.2, 'bandpass', i * 0.05); },
    doom: () => { if (every('doom', 120)) { const n = rnd() < 0.5 ? 57 : 60; tone(hz(n), hz(n) * 0.995, 0.5, 0.15, 'triangle'); tone(hz(n) * 2.76, hz(n) * 2.7, 0.24, 0.05); } },
    poof: () => { if (every('poof', 120)) { hiss(900, 3200, 0.22, 0.2, 'bandpass', 0, 0.7); chord([79, 84, 91], 0.035, 0.12, 0.06); } },
    clowncar: () => { for (const t of [0, 0.16, 0.5]) { tone(392, 380, 0.1, 0.16, 'square', t); tone(494, 480, 0.1, 0.1, 'square', t); } for (let i = 0; i < 7; i++) tone(rnd(70, 110), 48, 0.07, 0.24, 'sawtooth', 0.1 + i * 0.11); },
    drums: () => { for (let i = 0; i < 22; i++) hiss(1900, 1400, 0.05, 0.1 + i * 0.006, 'bandpass', i * 0.048, 0.8); },
    bow: () => { chord([55, 60, 64], 0, 0.14, 0.13, 'sawtooth'); chord([60, 64, 67, 72], 0, 0.8, 0.12, 'sawtooth', 0.2); hiss(6500, 5000, 0.7, 0.09, 'highpass', 0.2); },
    stuck: () => { tone(260, 90, 0.8, 0.16, 'sawtooth'); hiss(1400, 500, 0.7, 0.2, 'bandpass', 0, 7); for (const t of [0.35, 0.6, 0.95]) { tone(980, 930, 0.16, 0.08, 'square', t); hiss(2600, 1500, 0.08, 0.14, 'bandpass', t, 2); } },
    tune: () => { [67, 70, 74, 72, 69, 66, 67].forEach((n, i) => { tone(hz(n), hz(n), i === 6 ? 0.5 : 0.17, 0.08, 'square', i * 0.18); tone(hz(n + 12), hz(n + 12), 0.15, 0.05, 'triangle', i * 0.18); if (i % 3) tone(hz(50), hz(50), 0.1, 0.07, 'triangle', i * 0.18); }); },
    bossdown: () => { for (let i = 0; i < 6; i++) { hiss(1100, 60, 0.5, 0.24, 'lowpass', i * 0.13); tone(130 - i * 9, 28, 0.5, 0.28, 'sine', i * 0.13); } },
    clear: () => chord([60, 64, 67, 72, 76, 79, 84], 0.07, 0.42, 0.13),
  };
  const PLAY = {
    tick: () => tone(700, 640, 0.05, 0.26), pick: () => chord([67, 74], 0.06, 0.2, 0.2), gold: () => chord([60, 64, 67, 72, 76, 79, 84, 88], 0.045, 0.5, 0.13), strike: () => { hiss(1200, 300, 0.16, 0.4); tone(240, 110, 0.14, 0.24, 'square'); },
    roll: () => { for (let i = 0; i < 5; i++) hiss(2200, 1500, 0.05, 0.4, 'bandpass', i * 0.045); }, go: () => { hiss(300, 1600, 0.22, 0.36); tone(330, 440, 0.14, 0.32, 'triangle'); }, join: () => chord([67, 71, 74], 0.05, 0.16, 0.18), relic: () => chord([64, 71, 76, 83], 0.07, 0.42, 0.12),
    buy: () => { tone(1320, 1320, 0.05, 0.15, 'square'); tone(1760, 1760, 0.2, 0.15, 'square', 0.06); hiss(3000, 1800, 0.06, 0.3); }, cash: () => { tone(1320, 1320, 0.05, 0.15, 'square'); tone(1980, 1980, 0.18, 0.15, 'square', 0.05); },
    level: () => chord([67, 72, 76, 79, 84], 0.06, 0.4, 0.14), ready: () => chord([79, 86], 0.09, 0.4, 0.14), build: () => { for (let i = 0; i < 3; i++) hiss(1500, 700, 0.06, 0.24, 'bandpass', i * 0.13); chord([60, 67, 72, 76], 0.06, 0.4, 0.13, 'triangle', 0.42); },
    lost: () => { [58, 57, 56].forEach((n, i) => tone(hz(n), hz(n) * 0.985, 0.34, 0.17, 'sawtooth', i * 0.36, bus, 0.03)); tone(hz(55), hz(48), 1.3, 0.19, 'sawtooth', 1.08, bus, 0.04); },
    over: () => chord([55, 58, 62], 0.12, 0.9, 0.1), fanfare: () => { chord([60, 64, 67, 72], 0.11, 0.3, 0.15, 'square'); chord([72, 76, 79], 0, 1.1, 0.12, 'square', 0.5); }, won: () => { chord([48, 55, 60, 64, 67, 72, 76, 79, 84], 0.09, 1, 0.13); },
  };

  // How far each of them is turned up. Measured, not guessed.
  const TRIM = {
    zap: 3, bolt: 1.6, beam: 2.3, shot: 1.5, bite: 1.4, spared: 4.4, join: 1.6, cash: 1.4, raise: 3.7, gate: 1.4, open: 1.4, smash: 2.9, crit: 3.5, ice: 2.1, frost: 3, geyser: 2.8, clang: 2.2, bonk: 2.2, vet: 1.4,
    cured: 1.8, throw: 6.9, call: 1.3, shield: 1.6, shieldup: 1.8, slip: 2, new: 4, last: 2.7, jump: 1.3, swing: 3.3, cargo: 1.9, split: 1.3, spent: 2,
    drums: 2.6, poof: 2.2, cards: 1.8, stuck: 1.5, shatter: 1.5, bump: 1.5, cannon: 0.75,
  };
  // For how long the band makes way
  const DUCK = { tune: 1.3, bow: 0.8, boss: 1.9, elite: 1.2, bossdown: 1.6, angry: 0.8, trick: 0.5, rise: 0.9, power: 0.3, leave: 0.4, lost: 2.4, fanfare: 1.6, won: 1.6, gold: 0.7, level: 0.4 };
  const duck = (secs) => {
    if (!secs || hushed || !song) return;
    const t = ctx.currentTime;
    band.gain.cancelScheduledValues(t);
    band.gain.setTargetAtTime(level() * 0.35, t, 0.03);
    band.gain.setTargetAtTime(level(), t + secs, 0.3);
  };

  // ---- Playing along

  const pluck = (n, t, dur, vol, type = 'square', cut = 1700) => {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(n);
    f.type = 'lowpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(cut * 0.3, t + dur);
    shape(g, t, vol, dur, 0.006);
    o.connect(f).connect(g);
    g.connect(band);
    g.connect(hall);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
  /** What the tune does in a bar. The same bars come back, so that you can whistle it afterwards. */
  const tunes = {};
  function tune(name, bar) {
    const s = SONGS[name], form = [0, 1, 0, 2][Math.floor(bar / 4) % 4], key = `${name}${form}${bar % 4}`;
    if (tunes[key]) return tunes[key];
    if (s.tune) return (tunes[key] = [...s.tune[form * 4 + (bar % 4)]].map((c) => (c === '.' ? null : c.charCodeAt(0) - 97)));
    const d = new Dice([...key].reduce((n, c) => n * 31 + c.charCodeAt(0), 7)), beat = RHYTHM[d.int(0, RHYTHM.length - 1)], notes = [];
    let p = d.int(3, 7);
    for (let i = 0; i < 16; i++) {
      if (beat[i] === 'x') { p = Math.max(1, Math.min(10, p + d.pick([-2, -1, -1, 1, 1, 2]))); notes.push(s.scale[p % 5] + 12 * Math.floor(p / 5)); } else notes.push(null);
    }
    return (tunes[key] = notes);
  }
  function sixteenth(i, t) {
    const s = SONGS[song], steps = s.steps || 16, bar = Math.floor(i / steps), n = i % steps, c = s.chords[bar % 4], len = 15 / s.bpm, calm = mood === 'map' || mood === 'end';
    const out = band, wait = Math.max(0, t - ctx.currentTime), loud = calm ? 0.6 : 1;
    const b = s.bass[n];
    if (b !== '.' && (!calm || n % 4 === 0)) pluck(s.root + c[0] + Number(b) - 12, t, len * 1.8, 0.34 * loud, 'sawtooth', calm ? 380 : 620);
    if (s.chop[n] === 'x' && (!calm || n % 8 === 4)) for (const x of c) pluck(s.root + x + 12, t, calm ? len * 6 : len * 1.3, 0.055, calm ? 'triangle' : 'square', 1900);
    if (n === 0 && calm) for (const x of c) tone(hz(s.root + x + 12), hz(s.root + x + 12), len * (steps + 1), 0.06, 'triangle', wait, out, 0.4);
    if (mood !== 'end') {
      if (!calm && s.kick[n] === 'x') tone(135, 42, 0.15, 0.42, 'sine', wait, out);
      if (!calm && s.snare[n] === 'x') { hiss(1900, 1300, 0.11, 0.2, 'bandpass', wait, 0.7, out); tone(200, 120, 0.08, 0.12, 'triangle', wait, out); }
      if (s.hat[n] === 'x' && (calm ? n % 4 === 2 : heat > 0.25 || n % 4 === 2)) hiss(8200, 7600, 0.03, calm ? 0.05 : 0.075, 'highpass', wait, 1, out);
    }
    const lead = tune(song, bar)[n], plays = mood === 'boss' || mood === 'title' || (mood === 'map' && bar % 8 < 4) || (!calm && (heat > 0.5 || bar % 8 > 3));
    if (lead !== null && plays) {
      const at = s.root + 12 + lead + (c[0] === 1 ? 1 : 0), vol = 0.1 * s.lead * (calm ? 0.7 : 1);
      pluck(at, t, len * 2.6, vol, calm ? 'triangle' : 'square', calm ? 2600 : 2200);
      if (s.pipes) pluck(at + 12, t, len * 2.2, vol * 0.5, 'triangle', 5200);
    }
  }
  function conduct() {
    if (!song || hushed || !music() || !ready()) return;
    if (at < ctx.currentTime) at = ctx.currentTime + 0.06;
    for (; at < ctx.currentTime + 0.16; step++) { try { sixteenth(step, at); } catch { /* one note less */ } at += 15 / SONGS[song].bpm; }
  }
  const volume = (v, secs = 0.25) => { if (ctx) { band.gain.cancelScheduledValues(ctx.currentTime); band.gain.setTargetAtTime(v, ctx.currentTime, secs / 3); } };
  const level = () => (mood === 'title' ? 0.7 : mood === 'map' || mood === 'end' ? 0.9 : 0.75);

  return {
    /** One of the sounds a page makes. */
    play(name) { if (ready()) { duck(DUCK[name]); PLAY[name]?.(); } },
    hear(e, f) {
      if (!FIGHT[e.k] || !ready()) return;
      duck(DUCK[e.k]);
      trim = TRIM[e.k] || 1;
      FIGHT[e.k](e, f);
      trim = 1;
    },
    /** How exciting it is right now, so that the band knows. */
    watch(f) { const near = f.z.length ? Math.min(1, f.z.reduce((n, q) => n + (q.y < 24 ? 1 : 0), 0) / 26) : 0; heat += (Math.max(near, f.z.some((q) => q.boss || q.elite) ? 0.8 : 0) - heat) * 0.06; },
    /** title, map, road, elite, boss or end. */
    mood(name, w = 0) {
      const next = name === 'title' ? 'title' : name === 'boss' || name === 'elite' ? 'boss' : 'w' + w;
      if (next !== song) { song = next; step = 0; if (ctx) at = ctx.currentTime + 0.1; } else if (name !== mood) { const n = SONGS[song].steps || 16; step = Math.ceil(step / n) * n; }
      mood = name;
      heat = 0;
      if (!timer) timer = setInterval(conduct, 45);
      if (ready() && !hushed) volume(level());
    },
    /** While nobody is playing, nobody should play. */
    hush(yes) { hushed = yes; if (ready()) volume(yes ? 0 : level(), 0.12); },
    /** After a touch: only then is a browser allowed to make any noise at all. */
    wake() { sound.unlock(); setTimeout(() => { if (ready() && song && !hushed) volume(level()); }, 60); },
    stop() { clearInterval(timer); timer = 0; song = null; mood = ''; if (ctx) volume(0, 0.2); },
    get music() { return music(); },
    set music(v) { store.set('horde.music', v); if (ready()) volume(v && song && !hushed ? level() : 0, 0.1); },
  };
}
