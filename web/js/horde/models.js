// Everybody and everything on the road, made of clay. A model is only made when somebody asks for it.
import { Clay, GLOW } from './clay.js';
import { TRINKETS, STANDS, YARD, PIECES, star, hoop, strips } from './trinkets.js';

const INK = '#1D1430';
const SKIN = ['#F6C49A', '#C98A5B', '#8A5636', '#FFD9BC', '#E3A272', '#5F3A26'];

// ---- Heads. y is the middle of the head, r how big it is.

const HAIR = {
  none() {},
  short(k, y, r) { k.ball(0, y + 0.24 * r, 0.14 * r, 1.04 * r, 0.86 * r, 1.02 * r, 9, 5, 0, 0.62); },
  long(k, y, r) { HAIR.short(k, y, r); k.tube(0, y + 0.1 * r, 0.5 * r, 0, y - 1.35 * r, 0.62 * r, 0.86 * r, 0.7 * r, 7, 0.5); },
  pony(k, y, r) { HAIR.short(k, y, r); k.ball(0, y + 0.45 * r, 1.1 * r, 0.3 * r); k.tube(0, y + 0.45 * r, 1.15 * r, 0, y - 0.7 * r, 1.55 * r, 0.32 * r, 0.1 * r, 6); },
  bun(k, y, r) { HAIR.short(k, y, r); k.ball(0, y + 1.05 * r, 0.42 * r, 0.42 * r, 0.38 * r, 0.42 * r, 8, 5); },
  afro(k, y, r) { k.ball(0, y + 0.44 * r, 0.34 * r, 1.4 * r, 1.2 * r, 1.2 * r, 10, 7, 0, 0.62); },
  mohawk(k, y, r) { for (let i = 0; i < 5; i++) k.at(0, y + 0.72 * r * Math.cos((i - 1) * 0.55), 0.8 * r * Math.sin((i - 1) * 0.55), (i - 1) * 0.55).box(0, 0, 0, 0.24 * r, 0.75 * r, 0.5 * r, 0.6); k.home(); },
  curls(k, y, r) { for (const [a, b, c] of [[0, 0.9, 0], [-0.7, 0.55, 0.1], [0.7, 0.55, 0.1], [0, 0.6, 0.75], [-0.6, 0.1, 0.65], [0.6, 0.1, 0.65], [0, 0.75, -0.55]]) k.ball(a * r, y + b * r, c * r, 0.52 * r, 0.52 * r, 0.52 * r, 7, 4); },
  quiff(k, y, r) { HAIR.short(k, y, r); k.at(0, y + 0.85 * r, -0.62 * r, -0.5).ball(0, 0, 0, 0.72 * r, 0.36 * r, 0.62 * r, 8, 5).home(); },
  fringe(k, y, r) { k.tube(0, y + 0.05 * r, 0.12 * r, 0, y - 0.25 * r, 0.14 * r, 1.05 * r, 1 * r, 9, 1, false); },
};
const HAT = {
  cap(k, y, r, back) { const s = back ? 1 : -1; k.ball(0, y + 0.3 * r, 0, 1.08 * r, 0.92 * r, 1.08 * r, 9, 4, 0, 0.5); k.box(0, y + 0.28 * r, s * 1.35 * r, 1.25 * r, 0.12 * r, 0.95 * r); },
  beanie(k, y, r) { k.ball(0, y + 0.22 * r, 0.04 * r, 1.1 * r, 1.05 * r, 1.1 * r, 9, 5, 0, 0.52); k.tube(0, y + 0.12 * r, 0.04 * r, 0, y + 0.42 * r, 0.04 * r, 1.16 * r, 1.14 * r, 9); k.ball(0, y + 1.3 * r, 0.05 * r, 0.26 * r, 0.26 * r, 0.26 * r, 7, 4); },
  hard(k, y, r) { k.ball(0, y + 0.3 * r, 0, 1.18 * r, 1 * r, 1.22 * r, 9, 4, 0, 0.5); k.tube(0, y + 0.24 * r, -0.12 * r, 0, y + 0.36 * r, -0.12 * r, 1.42 * r, 1.36 * r, 10); k.box(0, y + 0.85 * r, 0, 0.3 * r, 0.52 * r, 1.7 * r, 0.8); },
  straw(k, y, r) { k.tube(0, y + 0.34 * r, 0, 0, y + 0.46 * r, 0, 2.1 * r, 2 * r, 11); k.tube(0, y + 0.45 * r, 0, 0, y + 1.15 * r, 0, 1.02 * r, 0.82 * r, 9); },
  bucket(k, y, r) { k.tube(0, y + 0.2 * r, 0, 0, y + 0.5 * r, 0, 1.6 * r, 1.12 * r, 9); k.tube(0, y + 0.5 * r, 0, 0, y + 1.05 * r, 0, 1.12 * r, 0.9 * r, 9); },
  chef(k, y, r) { k.tube(0, y + 0.42 * r, 0, 0, y + 1.25 * r, 0, 1.02 * r, 1.05 * r, 9); for (let i = 0; i < 5; i++) k.ball(Math.cos(i * 1.257) * 0.62 * r, y + 1.5 * r, Math.sin(i * 1.257) * 0.62 * r, 0.62 * r, 0.52 * r, 0.62 * r, 7, 4); k.ball(0, y + 1.75 * r, 0, 0.6 * r, 0.45 * r, 0.6 * r, 7, 4); },
  top(k, y, r) { k.tube(0, y + 0.62 * r, 0, 0, y + 0.72 * r, 0, 1.55 * r, 1.55 * r, 11); k.tube(0, y + 0.7 * r, 0, 0, y + 2.1 * r, 0, 0.95 * r, 1.08 * r, 10); },
  beret(k, y, r) { k.at(0.12 * r, y + 0.72 * r, 0.05 * r, 0.12, 0, -0.25).ball(0, 0, 0, 1.25 * r, 0.4 * r, 1.2 * r, 9, 5).home(); },
  boat(k, y, r) { k.box(0, y + 0.62 * r, 0, 1.0 * r, 0.75 * r, 1.9 * r, 0.6, 0.95); },
  headband(k, y, r) { k.tube(0, y + 0.3 * r, 0, 0, y + 0.58 * r, 0, 1.08 * r, 1 * r, 9); },
  phones(k, y, r) { for (const s of [-1, 1]) k.tube(s * 0.92 * r, y, 0, s * 1.3 * r, y, 0, 0.5 * r, 0.46 * r, 8); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI; k.tube(Math.cos(a) * 1.18 * r, y + Math.sin(a) * 1.28 * r, 0, Math.cos(b) * 1.18 * r, y + Math.sin(b) * 1.28 * r, 0, 0.14 * r, 0.14 * r, 5, 1, false); } },
  helmet(k, y, r) { k.ball(0, y + 0.18 * r, 0.02 * r, 1.22 * r, 1.15 * r, 1.26 * r, 9, 5, 0, 0.58); k.tube(0, y + 0.02 * r, 0, 0, y + 0.16 * r, 0, 1.34 * r, 1.26 * r, 10); },
  captain(k, y, r) { k.tube(0, y + 0.45 * r, 0, 0, y + 0.8 * r, 0, 1.08 * r, 1.12 * r, 9); k.tube(0, y + 0.78 * r, 0, 0, y + 1.1 * r, 0, 1.55 * r, 1.4 * r, 10); k.paint(INK).box(0, y + 0.42 * r, -1.2 * r, 1.4 * r, 0.12 * r, 0.7 * r).paint('#FFD33D').ball(0, y + 0.72 * r, -1.1 * r, 0.24 * r, 0.24 * r, 0.12 * r, 6, 4); },
};

/** Somebody. Every figure on the road starts out as one of these. */
function person(o = {}) {
  const k = new Clay();
  const { skin = SKIN[0], top = 'tint', legs = '#3A3F6B', shoes = '#2B2140', tall = 1, wide = 1, belly = 0, head = 1, arms = 'gun', sleeves = top, hands = skin, hair = 'short', hairC = '#4A2C1D', eyes = INK, hat, hatC = '#F0312B', skirt, lift = 0 } = o;
  const hip = 0.36 * tall + lift, neck = 0.79 * tall + lift, w = wide, foot = lift && 0.5;
  const paint = (c) => (c === 'dim' ? k.shade(0.72) : k.paint(c));
  k.on('legL', -0.1 * w, hip, 0).on('legR', 0.1 * w, hip, 0);
  for (const s of [-1, 1]) {
    k.on(s < 0 ? 'legL' : 'legR');
    paint(legs).tube(s * 0.1 * w, hip + 0.03, 0, s * 0.11 * w, foot + 0.07, 0, 0.1 * w, 0.082 * w, 6);
    paint(shoes).ball(s * 0.11 * w, foot + 0.06, -0.035, 0.088 * w, 0.062, 0.14, 6, 4);
  }
  k.on('body');
  if (skirt) paint(skirt).tube(0, hip - 0.12, 0, 0, hip + 0.16, 0, 0.27 * w, 0.17 * w, 9, 0.85);
  paint(top).tube(0, hip - 0.02, 0, 0, neck - 0.03, 0, 0.2 * w, 0.175 * w, 9, 0.78);
  k.ball(0, neck - 0.045, 0, 0.18 * w, 0.075, 0.135 * w, 8, 4);
  if (belly) k.ball(0, hip + 0.16 * tall, -0.05 * belly, 0.23 * w * belly, 0.21 * belly * (0.45 + 0.55 * w), 0.2 * w * belly, 9, 6);
  // Arms
  const sh = neck - 0.09, sx = 0.2 * w;
  if (arms === 'gun') for (const s of [-1, 1]) { paint(sleeves).tube(s * sx, sh, 0, s * 0.06, sh - 0.07, -0.33, 0.062, 0.05, 6); k.ball(s * sx, sh, 0, 0.074, 0.074, 0.074, 6, 4); paint(hands).ball(s * 0.055, sh - 0.075, -0.36, 0.055, 0.055, 0.055, 6, 4); }
  if (arms === 'swing') { k.on('armL', -sx, sh, 0).on('armR', sx, sh, 0); for (const s of [-1, 1]) { k.on(s < 0 ? 'armL' : 'armR'); paint(sleeves).tube(s * sx, sh, 0, s * (sx + 0.075), hip + 0.08, -0.03, 0.066, 0.052, 6); k.ball(s * sx, sh, 0, 0.075, 0.075, 0.075, 6, 4); paint(hands).ball(s * (sx + 0.08), hip + 0.04, -0.03, 0.058, 0.058, 0.058, 6, 4); } }
  if (arms === 'reach') { k.on('reachL', -sx, sh, 0).on('reachR', sx, sh, 0); for (const s of [-1, 1]) { k.on(s < 0 ? 'reachL' : 'reachR'); paint(sleeves).tube(s * sx, sh, 0, s * sx * 0.9, sh + 0.02, -0.2, 0.068, 0.06, 6); paint(hands).tube(s * sx * 0.9, sh + 0.02, -0.18, s * sx * 0.72, sh + 0.045, -0.4, 0.05, 0.042, 6); k.ball(s * sx * 0.7, sh + 0.04, -0.43, 0.06, 0.05, 0.065, 6, 4); } }
  if (arms === 'up') for (const s of [-1, 1]) { paint(sleeves).tube(s * sx, sh, 0, s * (sx + 0.1), sh + 0.34, -0.04, 0.064, 0.05, 6); paint(hands).ball(s * (sx + 0.1), sh + 0.37, -0.04, 0.06, 0.06, 0.06, 6, 4); }
  if (arms === 'right') { paint(sleeves).tube(sx, sh, 0, sx * 0.9, sh - 0.06, -0.3, 0.062, 0.05, 6); paint(hands).ball(sx * 0.9, sh - 0.06, -0.33, 0.056, 0.056, 0.056, 6, 4); k.on('armL', -sx, sh, 0); paint(sleeves).tube(-sx, sh, 0, -sx - 0.075, hip + 0.08, -0.03, 0.066, 0.052, 6); paint(hands).ball(-sx - 0.08, hip + 0.04, -0.03, 0.058, 0.058, 0.058, 6, 4); }
  // Head
  const r = 0.19 * head, y = neck + 0.165 * head + 0.02;
  k.on('head', 0, neck, 0);
  paint(skin).ball(0, y, 0, r, r * 1.04, r * 0.97, 10, 7);
  for (const s of [-1, 1]) k.ball(s * r * 0.99, y - r * 0.05, 0.01, r * 0.18, r * 0.26, r * 0.2, 6, 4);
  k.fine();
  if (eyes) for (const s of [-1, 1]) k.paint(eyes, o.glow ? GLOW : 255).ball(s * r * 0.38, y + r * 0.08, -r * 0.88, r * (o.glow ? 0.21 : 0.13), r * (o.glow ? 0.2 : 0.17), r * 0.12, 6, 4);
  k.fine(false);
  paint(hairC);
  HAIR[hair](k, y, r);
  if (hat) { paint(hatC); HAT[hat](k, y, r, o.back); }
  Object.assign(k, { hip, neck, r, y, sh, sx, w });
  k.o = o;
  return k;
}
const M = {};
/** Extras: glasses, beards and so on, on somebody's head. */
const glasses = (k, c = INK, big = 1) => { k.on('head').paint(c).fine(); for (const s of [-1, 1]) k.ball(s * k.r * 0.4, k.y + k.r * 0.08, -k.r * 0.97, k.r * 0.32 * big, k.r * 0.26 * big, k.r * 0.12, 7, 4); k.box(0, k.y + k.r * 0.04, -k.r * 1.0, k.r * 0.4, k.r * 0.09, k.r * 0.08).fine(false); };
const beard = (k, c, big = 1) => { k.on('head').paint(c).ball(0, k.y - k.r * 0.52 * big, -k.r * 0.42, k.r * 0.74, k.r * 0.6 * big, k.r * 0.68, 8, 5); };
const tash = (k, c) => { k.on('head').paint(c).fine(); for (const s of [-1, 1]) k.ball(s * k.r * 0.28, k.y - k.r * 0.28, -k.r * 0.95, k.r * 0.34, k.r * 0.15, k.r * 0.16, 6, 4); k.fine(false); };
const mouth = (k, c = '#4A1030', wide = 0.34, high = 0.2) => { k.on('head').paint(c).fine().ball(0, k.y - k.r * 0.42, -k.r * 0.84, k.r * wide, k.r * high, k.r * 0.16, 7, 4).fine(false); };
const pack = (k, c, s = 1) => k.on('body').paint(c).box(0, k.hip + 0.06, 0.2 * s, 0.3 * s, 0.34 * s, 0.17 * s, 0.86);
const straps = (k, c) => { k.on('body').paint(c).fine(); for (const s of [-1, 1]) k.at(s * 0.1 * k.w, k.hip + 0.02, 0).box(0, 0, 0, 0.055, k.neck - k.hip - 0.02, 0.335 * k.w, 0.95).home(); k.fine(false); };
const bib = (k, c) => k.on('body').paint(c).tube(0, k.hip - 0.03, 0, 0, k.hip + 0.24, 0, 0.21 * k.w, 0.2 * k.w, 9, 0.8);

// ---- The crowd: six ordinary people, in your colours

const FOLK = [
  { skin: SKIN[0], hairC: '#5A3420', legs: '#3A4A8C' }, { skin: SKIN[2], hair: 'pony', hairC: '#1E1418', legs: '#5B3A7A' }, { skin: SKIN[1], hair: 'afro', hairC: '#2A1712', legs: '#2F5D62' },
  { skin: SKIN[3], hair: 'none', hat: 'cap', hatC: 'dim', back: 1, legs: '#4A4A55' }, { skin: SKIN[4], hair: 'bun', hairC: '#D9D3DE', legs: '#7A3B52' }, { skin: SKIN[5], hair: 'none', hat: 'beanie', hatC: 'dim', legs: '#3B3F63' },
];
FOLK.forEach((o, i) => { M['folk' + i] = () => { const k = person(o); if (i === 0) pack(k, '#E8A33D', 0.85); if (i === 3) beard(k, '#C9622B', 0.8); if (i === 1) pack(k, '#3DB6A8', 0.8); return k; }; });
/** What the crowd holds: the same place for everybody. */
const held = (fn) => () => { const k = new Clay(); k.on('body').at(0, 0.645, -0.36); fn(k); k.home(); return k; };
const G1 = '#3B3550', G2 = '#8C86A6', WOOD = '#A8623A';
/** Where every barrel ends, and how high it is: that's where the parts go. */
const END = { pistol: [-0.22, 0.05], smg: [-0.4, 0.03], rifle: [-0.68, 0.04], sawnoff: [-0.38, 0.03], nailgun: [-0.36, 0.04], assault: [-0.6, 0.03], crossbow: [-0.44, 0.05], flare: [-0.36, 0.04], potato: [-0.58, 0.05] };
Object.assign(M, {
  gun_pistol: held((k) => k.paint(G1).box(0, -0.02, -0.08, 0.07, 0.085, 0.27).paint(G2).box(0, 0.045, -0.09, 0.06, 0.04, 0.25)),
  gun_smg: held((k) => k.paint(G1).box(0, -0.03, -0.1, 0.085, 0.11, 0.38).box(0, -0.18, -0.12, 0.06, 0.17, 0.08).paint(G2).tube(0, 0.03, -0.28, 0, 0.03, -0.4, 0.03)),
  gun_rifle: held((k) => k.paint(WOOD).box(0, -0.045, 0.05, 0.075, 0.1, 0.42, 0.9).paint(G1).tube(0, 0.04, -0.1, 0, 0.04, -0.68, 0.032, 0.026)),
  gun_sawnoff: held((k) => { k.paint(WOOD).box(0, -0.05, 0.06, 0.09, 0.1, 0.3); k.paint(G2); for (const s of [-1, 1]) k.tube(s * 0.035, 0.03, -0.06, s * 0.035, 0.03, -0.38, 0.042); }),
  gun_nailgun: held((k) => k.paint('#FFC23D').box(0, -0.03, -0.08, 0.13, 0.15, 0.3).paint(G1).box(0, -0.14, -0.2, 0.07, 0.14, 0.1).tube(0, 0.04, -0.2, 0, 0.04, -0.36, 0.028)),
  gun_assault: held((k) => k.paint(G1).box(0, -0.035, -0.06, 0.085, 0.12, 0.5).box(0, -0.2, -0.14, 0.06, 0.2, 0.09).paint('#6E8B4E').box(0, -0.02, -0.34, 0.095, 0.08, 0.2).paint(G2).tube(0, 0.03, -0.4, 0, 0.03, -0.6, 0.028)),
  gun_crossbow: held((k) => { k.paint(WOOD).box(0, -0.03, -0.06, 0.07, 0.08, 0.5); k.paint(G1); for (const s of [-1, 1]) k.tube(0, 0.03, -0.32, s * 0.3, 0.03, -0.16, 0.034, 0.024, 5); k.paint('#F7F2DF').tube(0, 0.06, -0.1, 0, 0.06, -0.5, 0.018, 0.012, 5); }),
  gun_flare: held((k) => k.paint('#FF5A2A').box(0, -0.03, -0.04, 0.09, 0.1, 0.2).tube(0, 0.04, -0.1, 0, 0.04, -0.36, 0.062, 0.07)),
  gun_potato: held((k) => k.paint('#F7F2DF').tube(0, 0.03, 0.12, 0, 0.03, -0.55, 0.08, 0.08, 8).paint('#8A7F6A').tube(0, 0.03, 0.3, 0, 0.03, 0.08, 0.11, 0.11, 8).paint('#C8904A').ball(0, 0.03, -0.55, 0.066, 0.066, 0.08, 6, 4)),
});

// ---- Specialists

Object.assign(M, {
  bouncer() {
    const k = person({ skin: SKIN[1], top: '#2A2438', legs: '#1E1A2B', wide: 1.4, tall: 1.12, hair: 'none', head: 0.95 });
    glasses(k, '#0E0A18', 1.15);
    k.on('body').paint('#F7F2DF').fine().box(0, k.hip + 0.12, -0.2, 0.13, 0.3, 0.05).paint('#D9112C').box(0, k.hip + 0.14, -0.235, 0.04, 0.24, 0.02).fine(false);
    k.paint(G1).box(0, k.sh - 0.2, -0.32, 0.17, 0.18, 0.3).on('drill', 0, k.sh - 0.11, 0).paint(G2);
    for (let i = 0; i < 6; i++) k.tube(Math.cos(i * 1.047) * 0.06, k.sh - 0.11 + Math.sin(i * 1.047) * 0.06, -0.46, Math.cos(i * 1.047) * 0.06, k.sh - 0.11 + Math.sin(i * 1.047) * 0.06, -0.95, 0.026, 0.026, 5);
    return k;
  },
  farmer() {
    const k = person({ top: '#E2483D', legs: '#3E63B5', hair: 'none', hat: 'straw', hatC: '#F4C95D', skin: SKIN[0] });
    bib(k, '#3E63B5'); straps(k, '#3E63B5'); beard(k, '#F2EDE2', 1.2);
    k.on('body').at(0, k.sh - 0.09, -0.3); k.paint(WOOD).box(0, -0.04, 0.08, 0.08, 0.11, 0.3).paint(G1); for (const s of [-1, 1]) k.tube(s * 0.032, 0.03, -0.05, s * 0.032, 0.03, -0.62, 0.036);
    return k.home();
  },
  birdwatcher() {
    const k = person({ top: '#8A9A5B', legs: '#C2A878', hair: 'pony', hairC: '#A9502A', hat: 'bucket', hatC: '#C2A878', skin: SKIN[3] });
    pack(k, '#6B4F35');
    k.on('body').paint(INK); for (const s of [-1, 1]) k.tube(s * 0.05, k.hip + 0.2, -0.15, s * 0.05, k.hip + 0.13, -0.24, 0.045, 0.055, 6);
    k.paint(WOOD).box(0, k.sh - 0.13, -0.22, 0.07, 0.1, 0.4).paint(G1).tube(0, k.sh - 0.05, -0.3, 0, k.sh - 0.05, -1.15, 0.03, 0.024).tube(0, k.sh + 0.05, -0.22, 0, k.sh + 0.05, -0.5, 0.042, 0.05);
    return k;
  },
  pitcher() {
    const k = person({ top: '#F7F2DF', legs: '#F7F2DF', sleeves: '#2F6BFF', hair: 'short', hairC: '#2B1A12', hat: 'cap', hatC: '#2F6BFF', skin: SKIN[2], arms: 'right' });
    k.on('body').paint('#2F6BFF').fine().box(0, k.hip + 0.12, -0.2 * 0.8, 0.2, 0.05, 0.02).box(0, k.hip - 0.02, 0, 0.42, 0.06, 0.34).fine(false);
    k.paint('#4E7A3A').ball(k.sx * 0.9, k.sh + 0.02, -0.38, 0.1, 0.12, 0.1, 8, 5).paint(G2).box(k.sx * 0.9, k.sh + 0.12, -0.38, 0.07, 0.06, 0.07);
    k.paint('#A8623A').ball(-k.sx - 0.09, k.hip + 0.03, -0.05, 0.11, 0.12, 0.09, 7, 5);
    return k;
  },
  chef() {
    const k = person({ top: '#FFFFFF', legs: '#4B4B5E', hair: 'short', hairC: '#2B1A12', hat: 'chef', hatC: '#FFFFFF', skin: SKIN[4], wide: 1.12, belly: 1 });
    tash(k, '#2B1A12');
    k.on('body').paint('#F0312B').tube(0, k.neck - 0.05, 0, 0, k.neck + 0.02, 0, 0.16, 0.14, 8);
    k.paint('#FF7A1F').tube(0, k.hip + 0.02, 0.24, 0, k.hip + 0.36, 0.24, 0.13, 0.13, 8).paint(G1).tube(0, k.hip + 0.36, 0.24, 0, k.hip + 0.44, 0.24, 0.05);
    k.paint(G2).tube(0, k.sh - 0.08, -0.24, 0, k.sh - 0.08, -0.72, 0.05, 0.04).paint('#FFB02E', GLOW).ball(0, k.sh - 0.08, -0.76, 0.055, 0.055, 0.07, 6, 4);
    return k;
  },
  nurse() {
    const k = person({ top: '#7FD8D0', legs: '#7FD8D0', hair: 'bun', hairC: '#7A2B1C', skin: SKIN[2], shoes: '#FFFFFF' });
    k.on('head').paint('#FFFFFF').box(0, k.y + k.r * 0.72, -k.r * 0.2, 0.24, 0.12, 0.2, 0.85).paint('#F0312B').fine().box(0, k.y + k.r * 0.8, -k.r * 0.2 - 0.1, 0.09, 0.03, 0.02).box(0, k.y + k.r * 0.65, -k.r * 0.2 - 0.1, 0.03, 0.09, 0.02).fine(false);
    k.on('body').paint('#FFFFFF').box(0, k.hip + 0.04, 0.2, 0.3, 0.26, 0.13).paint('#F0312B').fine().box(0, k.hip + 0.14, 0.27, 0.16, 0.05, 0.02).box(0, k.hip + 0.085, 0.27, 0.05, 0.16, 0.02).fine(false);
    k.paint('#FFFFFF').tube(0, k.sh - 0.07, -0.26, 0, k.sh - 0.07, -0.6, 0.05).paint('#3DDC84', GLOW).tube(0, k.sh - 0.07, -0.36, 0, k.sh - 0.07, -0.5, 0.058);
    return k;
  },
  electrician() {
    const k = person({ top: '#FFB02E', legs: '#3A4A8C', hair: 'short', hairC: '#1E1418', hat: 'hard', hatC: '#FFE03D', skin: SKIN[5] });
    bib(k, '#3A4A8C'); straps(k, '#3A4A8C');
    k.on('body').paint(INK).at(0.2, k.hip + 0.05, 0.12, 0, 1.2).spin(0, 0, 0, [[0.09, 0], [0.13, 0.04], [0.09, 0.08], [0.05, 0.04], [0.09, 0]], 9).home();
    k.paint(G1).tube(0, k.sh - 0.08, -0.2, 0, k.sh - 0.02, -0.7, 0.035).paint('#9BE8FF', GLOW); for (const s of [-1, 1]) k.tube(0, k.sh - 0.02, -0.7, s * 0.1, k.sh + 0.02, -0.86, 0.03, 0.02, 5);
    k.ball(0, k.sh, -0.82, 0.07, 0.07, 0.07, 6, 4);
    return k;
  },
  gamer() {
    const k = person({ top: '#7B4DFF', legs: '#2B2B3D', hair: 'curls', hairC: '#3A2218', skin: SKIN[0] });
    k.on('head').paint('#3DDC84'); HAT.phones(k, k.y, k.r * 1.05); glasses(k, '#FFFFFF', 0.9);
    k.on('body').paint('#5F36D9').ball(0, k.neck - 0.05, 0.14, 0.16, 0.12, 0.1, 7, 4);
    k.paint(INK).box(0, k.sh - 0.12, -0.38, 0.3, 0.07, 0.16, 0.9).paint('#FF4D6D', GLOW).fine().ball(0.09, k.sh - 0.04, -0.38, 0.025).paint('#9BE8FF', GLOW).ball(-0.09, k.sh - 0.04, -0.38, 0.03).fine(false);
    k.paint(G1).tube(0.13, k.neck, 0.18, 0.13, k.neck + 0.5, 0.2, 0.014, 0.01, 5).paint('#FF4D6D', GLOW).ball(0.13, k.neck + 0.52, 0.2, 0.035, 0.035, 0.035, 6, 4);
    return k;
  },
  dogwalker() {
    const k = person({ top: '#2E9E6B', legs: '#C2A878', hair: 'long', hairC: '#F4C95D', hat: 'beret', hatC: '#D9112C', skin: SKIN[3], arms: 'right' });
    k.on('body').paint('#F0312B').tube(k.sx * 0.9, k.sh - 0.06, -0.34, 0.1, 0.2, -0.85, 0.018, 0.018, 5).tube(k.sx * 0.9, k.sh - 0.06, -0.34, 0.35, 0.2, -0.85, 0.018, 0.018, 5).paint('#A8623A').box(-0.2, k.hip, 0.06, 0.13, 0.17, 0.13);
    return k;
  },
  icecream() {
    const k = person({ top: '#FFFFFF', legs: '#FF8FB1', sleeves: '#FF8FB1', hair: 'short', hairC: '#1E1418', hat: 'boat', hatC: '#FF8FB1', skin: SKIN[1] });
    k.on('body').paint('#FF8FB1').fine(); for (const x of [-0.12, 0, 0.12]) k.box(x, k.hip, 0, 0.045, 0.4, 0.33, 0.9); k.fine(false);
    k.paint('#9BE8FF').tube(0, k.hip + 0.04, 0.24, 0, k.hip + 0.36, 0.24, 0.14, 0.14, 8).paint('#E8B36A').tube(0, k.hip + 0.36, 0.24, 0, k.hip + 0.5, 0.24, 0.06, 0.13, 8).paint('#FFFFFF').ball(0, k.hip + 0.58, 0.24, 0.14, 0.12, 0.14, 8, 5).paint('#F0312B').ball(0, k.hip + 0.71, 0.24, 0.05, 0.05, 0.05, 6, 4);
    k.paint('#FF8FB1').tube(0, k.sh - 0.08, -0.22, 0, k.sh - 0.08, -0.66, 0.055, 0.075);
    return k;
  },
  carpenter() {
    const k = person({ top: '#C9622B', legs: '#4A6A9C', hair: 'short', hairC: '#8A3F1A', skin: SKIN[0], wide: 1.15 });
    beard(k, '#8A3F1A', 1.1);
    k.on('body').paint('#8A3F1A').fine().box(0, k.hip + 0.1, 0, 0.47, 0.05, 0.37).box(0, k.hip + 0.25, 0, 0.44, 0.05, 0.35).paint('#A8623A').box(0, k.hip - 0.03, 0, 0.5, 0.07, 0.4).fine(false);
    k.paint('#FFC23D').box(0, k.sh - 0.17, -0.34, 0.14, 0.17, 0.26).on('wheel', 0.02, k.sh - 0.08, -0.56).paint('#DAD6E8'); saw(k, 0.02, k.sh - 0.08, -0.56, 0.19);
    return k;
  },
  coach() {
    const k = person({ top: '#D9112C', legs: '#D9112C', hair: 'short', hairC: '#3A2218', hat: 'headband', hatC: '#FFFFFF', skin: SKIN[4], wide: 1.1, arms: 'right' });
    k.on('body').paint('#FFFFFF').fine(); for (const s of [-1, 1]) k.box(s * 0.2, k.hip, 0, 0.03, 0.4, 0.12); k.paint('#FFE03D').ball(0, k.hip + 0.24, -0.17, 0.035).fine(false); tash(k, '#3A2218');
    k.on('body').paint('#FF5A2A').ball(k.sx * 0.9, k.sh + 0.07, -0.38, 0.14, 0.14, 0.14, 9, 6);
    return k;
  },
  dj() {
    const k = person({ top: '#19C6D1', legs: '#2B2B3D', hair: 'mohawk', hairC: '#FF4DA6', skin: SKIN[2] });
    k.on('head').paint('#FFE03D'); HAT.phones(k, k.y, k.r * 1.08); glasses(k, '#FF4DA6', 1.2);
    k.on('body').paint('#2B2140').box(0, k.hip - 0.08, 0.28, 0.5, 0.62, 0.24).paint('#8C86A6').fine(); for (const [y, r] of [[0.12, 0.15], [0.42, 0.09]]) k.tube(0, k.hip - 0.08 + y + 0.05, 0.39, 0, k.hip - 0.08 + y + 0.05, 0.43, r, r * 0.92, 10).paint('#FF4DA6', GLOW).ball(0, k.hip - 0.08 + y + 0.05, 0.43, r * 0.4, r * 0.4, 0.03, 7, 4).paint('#8C86A6'); k.fine(false);
    k.paint('#2B2140').box(0, k.sh - 0.13, -0.36, 0.4, 0.06, 0.2).paint('#FFE03D', GLOW).tube(-0.1, k.sh - 0.07, -0.36, -0.1, k.sh - 0.04, -0.36, 0.07, 0.07, 9).tube(0.1, k.sh - 0.07, -0.36, 0.1, k.sh - 0.04, -0.36, 0.07, 0.07, 9);
    return k;
  },
  fireworks() {
    const k = person({ top: '#FFB02E', legs: '#6A2C91', sleeves: '#6A2C91', hair: 'afro', hairC: '#2A1712', hat: 'top', hatC: '#6A2C91', skin: SKIN[1] });
    k.on('body').paint('#8A5A3A').box(0, k.hip + 0.02, 0.22, 0.36, 0.26, 0.17);
    [['#F0312B', -0.11], ['#3E74FF', 0], ['#3DDC84', 0.11]].forEach(([c, x], i) => k.paint(c).tube(x, k.hip + 0.24, 0.22, x * 1.5, k.hip + 0.52 + (i % 2) * 0.06, 0.24, 0.05, 0.05, 6).paint('#FFFFFF').tube(x * 1.5, k.hip + 0.52 + (i % 2) * 0.06, 0.24, x * 1.62, k.hip + 0.66 + (i % 2) * 0.06, 0.245, 0.062, 0, 6));
    k.paint('#D9112C').tube(0, k.sh - 0.04, -0.12, 0, k.sh - 0.02, -0.68, 0.085, 0.1, 8);
    return k;
  },
  plumber() {
    const k = person({ top: '#E8EDF2', legs: '#2F7DB5', hair: 'short', hairC: '#6B4A2A', hat: 'cap', hatC: '#2F7DB5', skin: SKIN[4], wide: 1.12, belly: 0.9 });
    bib(k, '#2F7DB5'); straps(k, '#2F7DB5'); tash(k, '#6B4A2A');
    k.on('body').at(0.05, k.hip + 0.1, 0.22, 0, 0, 0.5).paint('#B87333').tube(0, -0.12, 0, 0, 0.6, 0, 0.055, 0.055, 7).tube(0, 0.6, 0, 0.18, 0.6, 0, 0.055).ball(0, 0.6, 0, 0.075, 0.075, 0.075, 6, 4).home();
    k.paint(WOOD).tube(0, k.sh - 0.08, -0.2, 0, k.sh - 0.06, -0.66, 0.028).paint('#D9112C').tube(0, k.sh - 0.06, -0.64, 0, k.sh - 0.05, -0.8, 0.05, 0.12, 8);
    return k;
  },
  beekeeper() {
    const k = person({ top: '#FFF6D6', legs: '#FFF6D6', sleeves: '#FFF6D6', hands: '#C9962B', hair: 'none', hat: 'straw', hatC: '#FFE9A8', skin: SKIN[0] });
    k.on('head').paint('#4A4258').tube(0, k.y - k.r * 1.1, 0, 0, k.y + k.r * 0.4, 0, k.r * 1.25, k.r * 1.32, 9, 1, false);
    k.on('body').paint('#E8A33D').spin(0, k.hip + 0.02, 0.24, [[0.12, 0], [0.17, 0.06], [0.15, 0.1], [0.18, 0.16], [0.15, 0.21], [0.15, 0.27], [0.1, 0.33], [0, 0.38]], 9).paint(INK).fine().ball(0, k.hip + 0.12, 0.41, 0.045, 0.045, 0.02, 6, 4).fine(false);
    k.paint(G2).tube(0, k.sh - 0.12, -0.36, 0, k.sh + 0.04, -0.36, 0.09, 0.08, 8).tube(0, k.sh + 0.04, -0.36, 0, k.sh + 0.12, -0.48, 0.08, 0.03, 8);
    return k;
  },
  lecturer() {
    const k = person({ top: '#8A6A44', legs: '#5A4A3A', hair: 'fringe', hairC: '#E8E3EE', skin: SKIN[3], arms: 'right' });
    glasses(k, '#2B2140', 0.95); beard(k, '#E8E3EE', 0.75);
    k.on('body').paint('#FFFFFF').fine().box(0, k.hip + 0.16, -0.15, 0.12, 0.24, 0.03).paint('#D9112C').box(0, k.hip + 0.32, -0.18, 0.13, 0.05, 0.03).fine(false);
    k.paint(G1).tube(k.sx * 0.9, k.sh - 0.05, -0.32, k.sx * 0.9, k.sh - 0.03, -0.62, 0.03).paint('#FF2B4A', GLOW).ball(k.sx * 0.9, k.sh - 0.03, -0.65, 0.05, 0.05, 0.05, 6, 4);
    k.on('armL').paint('#FFFFFF').box(-k.sx - 0.13, k.hip - 0.06, -0.03, 0.05, 0.26, 0.2);
    return k;
  },
  roadworker() {
    const k = person({ top: '#FF6A1F', legs: '#2F3E6B', hair: 'short', hairC: '#1E1418', hat: 'hard', hatC: '#FFFFFF', skin: SKIN[2], wide: 1.12, sleeves: '#2F3E6B' });
    k.on('body').paint('#F4FF5C', GLOW).fine().box(0, k.hip + 0.06, 0, 0.47, 0.055, 0.37).box(0, k.hip + 0.22, 0, 0.45, 0.055, 0.35).fine(false);
    k.paint('#4A4258').tube(0, k.hip + 0.0, 0.25, 0, k.hip + 0.34, 0.25, 0.14, 0.12, 8).paint(INK).ball(0, k.hip + 0.36, 0.25, 0.12, 0.05, 0.12, 8, 4);
    k.paint(G1).tube(0, k.sh - 0.08, -0.2, 0, k.sh - 0.08, -0.62, 0.05, 0.06).paint(INK).ball(0, k.sh - 0.08, -0.64, 0.075, 0.075, 0.06, 6, 4);
    return k;
  },
  cannonball() {
    const k = jumper({ skin: SKIN[4] });
    // He brings his own
    k.on('body').paint('#3E63D8').tube(0, k.hip + 0.02, 0.27, 0.03, k.neck + 0.34, 0.37, 0.15, 0.18, 10).paint('#FFD33D').tube(0.025, k.neck + 0.24, 0.355, 0.032, k.neck + 0.37, 0.372, 0.205, 0.205, 10).tube(0, k.hip, 0.265, 0.004, k.hip + 0.09, 0.277, 0.175, 0.178, 10).paint(INK).fine().ball(0.033, k.neck + 0.375, 0.373, 0.15, 0.03, 0.15, 9, 4).fine(false);
    k.paint('#FFFFFF').fine().at(0.01, k.hip + 0.3, 0.485, 0.14, Math.PI).plate(star(0, 0, 0.1), 0, 0.03).home().fine(false);
    return k;
  },
  fortune() {
    const k = person({ skin: SKIN[2], top: '#6A2C91', legs: '#4A1E5C', skirt: '#D9307A', hair: 'none', shoes: '#4A1E5C' }), { r, y } = k;
    k.fine(false).on('head').paint('#1E1418').tube(0, y + 0.3 * r, 0.42 * r, 0, y - 1.3 * r, 0.6 * r, 0.9 * r, 0.72 * r, 8, 0.6);
    k.at(0, y + 0.2 * r, 0.05 * r, 0.3).paint('#FFB02E').ball(0, 0, 0, 1.13 * r, 1.0 * r, 1.13 * r, 12, 5, 0, 0.5).paint('#FFD33D').fine(); for (let i = -3; i < 4; i++) k.ball(Math.sin(i * 0.42) * 1.13 * r, 0, -Math.cos(i * 0.42) * 1.13 * r, 0.026, 0.032, 0.018, 6, 4);
    k.fine(false).home().paint('#FFB02E').ball(0.55 * r, y - 0.1 * r, 1.02 * r, 0.3 * r, 0.24 * r, 0.24 * r, 7, 4).tube(0.55 * r, y - 0.1 * r, 1.05 * r, 0.85 * r, y - 1.3 * r, 1.25 * r, 0.12 * r, 0.3 * r, 6, 0.5).paint('#FFD33D');
    for (const s of [-1, 1]) hoop(k, s * 1.12 * r, y - 0.55 * r, 0, 0.26 * r, 0.014, 0, 1, 8);
    k.on('body').paint('#19A89A').tube(0, k.neck - 0.24, 0, 0, k.neck - 0.02, 0, 0.29, 0.15, 10, 0.85).paint('#FFD33D').fine().tube(0, k.neck - 0.26, 0, 0, k.neck - 0.225, 0, 0.3, 0.295, 10, 0.85).fine(false);
    k.tube(0, k.sh - 0.2, -0.44, 0, k.sh - 0.13, -0.44, 0.1, 0.065, 9).paint('#B9A6FF', GLOW).ball(0, k.sh - 0.02, -0.44, 0.13, 0.13, 0.13, 11, 8).paint('#FFFFFF', GLOW).fine().ball(-0.045, k.sh + 0.035, -0.54, 0.03, 0.03, 0.02, 6, 4).fine(false);
    return k;
  },
  magician() {
    const k = person({ skin: SKIN[0], top: '#2A2140', legs: '#2A2140', hands: '#FFFFFF', hair: 'quiff', hairC: '#14101E', shoes: '#14101E' });
    curled(k, '#14101E');
    k.on('body').paint('#FFFFFF').fine().box(0, k.hip + 0.1, -0.155, 0.14, 0.3, 0.03).paint('#F0312B'); for (const s of [-1, 1]) k.ball(s * 0.05, k.neck - 0.05, -0.18, 0.05, 0.04, 0.025, 6, 4); k.fine(false);
    cape(k, '#D9112C', '#2A2140', 0.62); k.paint('#FFD33D').fine().at(0, k.hip + 0.14, 0.245, 0.14, Math.PI).plate(star(0, 0, 0.11), 0, 0.03).home().fine(false);
    // The hat, and who lives in it
    const h = k.sh - 0.02, z = -0.44;
    k.paint('#2A2140').tube(0, h - 0.22, z, 0, h + 0.04, z, 0.115, 0.135, 11).tube(0, h + 0.03, z, 0, h + 0.06, z, 0.21, 0.21, 12).paint('#F0312B').fine().tube(0, h - 0.06, z, 0, h + 0.01, z, 0.136, 0.139, 11).fine(false).paint('#FFFFFF').ball(0, h + 0.07, z, 0.085, 0.07, 0.085, 7, 4);
    for (const s of [-1, 1]) k.paint('#FFFFFF').at(s * 0.035, h + 0.1, z, 0, 0, s * -0.2).tube(0, 0, 0, 0, 0.23, 0, 0.032, 0.026, 6).paint('#FF8FB1').fine().box(0, 0.04, -0.027, 0.024, 0.15, 0.012).fine(false).home();
    return k;
  },
});
/** White suit, helmet, goggles: somebody who does this for a living. */
function jumper(o) {
  const k = person({ top: '#F0312B', sleeves: '#F0312B', legs: '#FFFFFF', hands: '#FFFFFF', shoes: '#F0312B', hair: 'none', hat: 'helmet', hatC: '#FFFFFF', ...o });
  glasses(k, '#2B2140', 1.15);
  k.on('head').paint('#F0312B').ball(0, k.y + 0.2 * k.r, 0.02 * k.r, 0.34 * k.r, 1.19 * k.r, 1.3 * k.r, 7, 6, 0, 0.55).on('body').paint('#FFD33D').fine().at(0, k.hip + 0.24, -0.165).plate(star(0, 0, 0.085), 0, 0.04).home().fine(false);
  return k;
}
/** Hangs from the shoulders, with another colour on the inside. */
function cape(k, c, inside, long) {
  const line = [[-0.36, -long], [0.36, -long], [0.19, 0], [-0.19, 0]];
  k.on('body').at(0, k.neck - 0.03, 0.15, -0.14).paint(inside).plate(line, 0, 0.03).paint(c).plate(line, 0.03, 0.035).home();
}
/** A moustache that took all morning. */
function curled(k, c, big = 1) {
  const { r, y } = k;
  k.on('head').paint(c).fine();
  for (const s of [-1, 1]) k.tube(0, y - 0.3 * r, -1 * r, s * 0.5 * r * big, y - 0.36 * r, -0.95 * r, 0.1 * r, 0.085 * r, 5).tube(s * 0.5 * r * big, y - 0.36 * r, -0.95 * r, s * 0.78 * r * big, y - 0.08 * r, -0.82 * r, 0.085 * r, 0.045 * r, 5);
  k.fine(false);
}

// ---- Leaders

Object.assign(M, {
  sarge() { const k = person({ top: '#5E7A3A', legs: '#4A5A2E', hair: 'short', hairC: '#C9C4D1', hat: 'beret', hatC: '#B3202A', skin: SKIN[0], wide: 1.22, tall: 1.08 }); tash(k, '#C9C4D1'); k.on('body').paint('#FFE03D').fine(); for (const x of [-0.14, -0.08, -0.02]) k.box(x, k.hip + 0.27, -0.18, 0.045, 0.05, 0.02); k.fine(false).at(0, k.sh - 0.09, -0.34).paint(G1).box(0, -0.04, 0, 0.1, 0.14, 0.6).box(0, -0.2, -0.08, 0.07, 0.2, 0.1).paint(G2).tube(0, 0.03, -0.3, 0, 0.03, -0.6, 0.034).home(); return k; },
  nana() { const k = person({ top: '#FF8FB1', legs: '#F3D3C1', hair: 'bun', hairC: '#E8E3EE', skin: SKIN[3], skirt: '#7B4DFF', tall: 0.94, shoes: '#7A3B52', arms: 'right' }); glasses(k, '#7A3B52', 0.95); k.on('body').paint('#FFFFFF').fine(); for (let i = 0; i < 5; i++) k.ball(-0.12 + i * 0.06, k.neck - 0.08 - Math.sin((i / 4) * 3.14) * 0.05, -0.16, 0.028, 0.028, 0.028, 6, 4); k.fine(false); k.paint('#E8B36A').tube(k.sx * 0.9, k.sh - 0.14, -0.34, k.sx * 0.9, k.sh + 0.34, -0.38, 0.055, 0.055, 7).paint('#A8623A').tube(k.sx * 0.9, k.sh + 0.34, -0.38, k.sx * 0.9, k.sh + 0.45, -0.39, 0.026); k.on('armL').paint('#D9112C').box(-k.sx - 0.11, k.hip - 0.13, -0.03, 0.09, 0.17, 0.24, 0.8); return k; },
  kiki() { const k = person({ top: '#19C6D1', legs: '#2B2140', hair: 'long', hairC: '#FF4DA6', skin: SKIN[1], shoes: '#FFFFFF', arms: 'right' }); k.on('head').paint('#FF4DA6').ball(-0.13, k.y + k.r * 0.95, 0.02, 0.085).ball(0.13, k.y + k.r * 0.95, 0.02, 0.085); k.on('body').paint(G1).tube(k.sx * 0.9, k.sh - 0.06, -0.34, k.sx * 0.9, k.sh + 0.34, -0.62, 0.018).paint(INK).box(k.sx * 0.9, k.sh + 0.3, -0.64, 0.14, 0.24, 0.03).paint('#FFFFFF', GLOW).fine().box(k.sx * 0.9, k.sh + 0.32, -0.62, 0.11, 0.19, 0.02).fine(false); return k; },
  tim() { const k = person({ top: '#FFFFFF', legs: '#3A3F6B', hair: 'curls', hairC: '#B5651D', skin: SKIN[0], tall: 0.97, arms: 'right' }); k.on('body').paint('#3E74FF').fine().box(0, k.hip + 0.06, -0.165, 0.06, 0.32, 0.03, 0.7).paint('#3DDC84').box(-0.09, k.hip + 0.1, -0.17, 0.09, 0.11, 0.02).fine(false); k.paint('#A8623A').box(k.sx * 0.7, k.sh - 0.05, -0.4, 0.3, 0.05, 0.2).paint('#FFFFFF'); for (const x of [-0.07, 0.07]) k.tube(k.sx * 0.7 + x, k.sh, -0.4, k.sx * 0.7 + x, k.sh + 0.15, -0.4, 0.045, 0.058, 7); k.paint('#5A3420'); for (const x of [-0.07, 0.07]) k.tube(k.sx * 0.7 + x, k.sh + 0.15, -0.4, k.sx * 0.7 + x, k.sh + 0.18, -0.4, 0.064, 0.055, 7); return k; },
  lolly() { const k = person({ top: '#E8FF3D', legs: '#2F3E6B', hair: 'curls', hairC: '#C9C4D1', hat: 'captain', hatC: '#2F3E6B', skin: SKIN[2], skirt: '#E8FF3D', arms: 'right' }); k.on('body').paint('#FFFFFF', GLOW).fine().box(0, k.hip + 0.05, 0, 0.42, 0.05, 0.34).box(0, k.hip + 0.22, 0, 0.4, 0.05, 0.32).fine(false).paint('#FFFFFF').tube(k.sx, 0.1, -0.34, k.sx, 1.35, -0.34, 0.026, 0.026, 6).paint('#F0312B').tube(k.sx, 1.58, -0.36, k.sx, 1.58, -0.32, 0.27, 0.27, 14).paint('#FFFFFF').fine().box(k.sx, 1.54, -0.34, 0.36, 0.08, 0.055).fine(false); return k; },
  rocco() { const k = person({ top: '#2A2438', legs: '#3E63B5', hair: 'quiff', hairC: '#1E1418', skin: SKIN[4], wide: 1.12, shoes: '#6B3A1E' }); glasses(k, '#0E0A18', 1.2); k.on('body').paint('#FFFFFF').fine().box(0, k.hip + 0.1, -0.165, 0.13, 0.3, 0.03).paint('#F0312B').box(0, k.hip + 0.12, 0.17, 0.24, 0.24, 0.02).paint('#FFE03D').ball(0, k.hip + 0.24, 0.18, 0.08, 0.08, 0.02, 7, 4).fine(false).paint('#F0312B').tube(0, k.neck - 0.04, 0, 0, k.neck + 0.02, 0, 0.15, 0.13, 8); k.at(0, k.sh - 0.08, -0.36).paint(G2).box(0, -0.03, -0.04, 0.09, 0.11, 0.42).home(); return k; },
  baron() { const k = person({ top: '#2A2438', legs: '#4B4B5E', hair: 'short', hairC: '#C9C4D1', hat: 'top', hatC: '#2A2438', skin: SKIN[3], wide: 1.18, belly: 1.25, arms: 'right' }); tash(k, '#C9C4D1'); k.on('head').paint('#FFD33D').fine().ball(k.r * 0.4, k.y + k.r * 0.08, -k.r * 0.98, 0.065, 0.065, 0.02, 8, 4).fine(false); k.on('body').paint('#D9112C').ball(0, k.hip + 0.16, -0.12, 0.17, 0.2, 0.2, 9, 6).paint('#FFD33D').fine(); for (let i = 0; i < 6; i++) k.ball(-0.14 + i * 0.056, k.hip + 0.12 - Math.sin((i / 5) * 3.14) * 0.06, -0.33, 0.024, 0.024, 0.024, 5, 4); k.fine(false).paint('#6B3A1E').tube(k.sx * 0.9, 0.04, -0.36, k.sx * 0.9, k.sh, -0.36, 0.026).paint('#FFD33D').ball(k.sx * 0.9, k.sh + 0.03, -0.36, 0.06, 0.06, 0.06, 7, 5); return k; },
  crook() { const k = person({ top: '#FFFFFF', sleeves: SKIN[1], legs: '#6B6478', hair: 'short', hairC: '#2A1712', skin: SKIN[1], tall: 0.94 }); beard(k, '#4A2C1D', 0.55); k.on('body').paint('#FFD33D').fine(); for (let i = 0; i < 6; i++) k.ball(-0.1 + i * 0.04, k.neck - 0.1 - Math.sin((i / 5) * 3.14) * 0.07, -0.15, 0.024, 0.024, 0.024, 5, 4); k.fine(false).at(0, k.sh - 0.08, -0.36).paint('#FFD33D').box(0, -0.03, -0.06, 0.08, 0.1, 0.32).home(); return k; },
  oops() { const k = person({ top: '#FFFFFF', legs: '#2F5D62', hair: 'afro', hairC: '#3DDC84', skin: SKIN[3], skirt: '#FFFFFF', arms: 'right' }); k.on('head').paint('#FFB02E', GLOW).fine(); for (const s of [-1, 1]) k.ball(s * k.r * 0.42, k.y + k.r * 0.15, -k.r * 0.95, 0.075, 0.075, 0.04, 8, 4); k.paint(INK).tube(0, k.y + k.r * 0.02, 0, 0, k.y + k.r * 0.3, 0, k.r * 1.04, k.r * 1.04, 9, 1, false).fine(false); k.on('body').paint('#DDF7FF').tube(k.sx * 0.9, k.sh + 0.06, -0.38, k.sx * 0.9, k.sh + 0.22, -0.38, 0.03, 0.03, 7).paint('#B6F02C', GLOW).ball(k.sx * 0.9, k.sh - 0.02, -0.38, 0.11, 0.1, 0.11, 8, 5); return k; },
  keith() { const k = person({ top: '#BFD7EA', legs: '#5A5A6B', hair: 'fringe', hairC: '#5A3420', skin: '#9BC86A', eyes: '#FFF27A', glow: 1 }); mouth(k); k.on('body').paint('#D9112C').fine().at(0.02, k.hip + 0.02, -0.17, 0, 0, 0.12).box(0, 0, 0, 0.07, 0.34, 0.03, 0.6).home().paint('#FFFFFF').box(-0.1, k.hip + 0.22, -0.17, 0.11, 0.07, 0.02).fine(false).at(0, k.sh - 0.08, -0.36).paint(G1).box(0, -0.03, -0.06, 0.08, 0.1, 0.3).home(); return k; },
});

// ---- Zombies

const DEAD = ['#9BC86A', '#7DBBA0', '#B3C95A'];
const zombie = (o) => { const k = person({ skin: DEAD[0], arms: 'reach', eyes: '#FFF27A', glow: 1, head: 1.12, legs: '#5A5470', shoes: '#3A3248', hairC: '#3A3230', ...o }); mouth(k, '#3A0F26', 0.42, 0.26); k.on('head').paint('#F7F2DF').fine().box(0.03, k.y - k.r * 0.35, -k.r * 0.98, 0.03, 0.035, 0.02).box(-0.045, k.y - k.r * 0.58, -k.r * 0.94, 0.03, 0.03, 0.02).fine(false); return k; };
Object.assign(M, {
  shambler0() { const k = zombie({ hair: 'short' }); k.on('body').paint('#F7F2DF').fine().box(0, k.hip + 0.2, -0.15, 0.12, 0.2, 0.03).paint('#3A3F6B').at(0.03, k.hip + 0.03, -0.175, 0, 0, 0.2).box(0, 0, 0, 0.055, 0.3, 0.02, 0.7).home().fine(false); return k; },
  shambler1() { const k = zombie({ hair: 'long', hairC: '#6B3A2A', skirt: 'tint', skin: DEAD[1], legs: DEAD[1] }); return k; },
  shambler2() { const k = zombie({ hair: 'fringe', hairC: '#8C86A6', skin: DEAD[2], sleeves: DEAD[2], belly: 0.85 }); k.on('head').paint('#FFFFFF').fine().tube(0, k.y + k.r * 0.35, 0, 0, k.y + k.r * 0.62, 0, k.r * 1.0, k.r * 0.9, 9).paint('#D9112C').ball(0.08, k.y + k.r * 0.5, -k.r * 0.86, 0.05, 0.05, 0.02, 6, 4).fine(false); return k; },
  runner() { const k = zombie({ hair: 'short', hairC: '#8A3F1A', hat: 'headband', hatC: '#FF4DA6', legs: DEAD[1], skin: DEAD[1], sleeves: DEAD[1], shoes: '#FFFFFF', wide: 0.88, tall: 1.04, arms: 'swing' }); k.on('body').paint('#FF4DA6').tube(0, k.hip - 0.09, 0, 0, k.hip + 0.05, 0, 0.2, 0.18, 8, 0.85); return k; },
  bucket() { const k = zombie({ hair: 'none', wide: 1.08 }); k.on('head').paint('#B9BFD1').tube(0, k.y - k.r * 0.75, 0, 0, k.y + k.r * 1.15, 0, k.r * 1.4, k.r * 1.12, 10).paint('#8C93AB').tube(0, k.y - k.r * 0.8, 0, 0, k.y - k.r * 0.55, 0, k.r * 1.5, k.r * 1.48, 10).paint('#FFF27A', GLOW).fine(); for (const s of [-1, 1]) k.box(s * 0.09, k.y + 0.01, -k.r * 1.32, 0.09, 0.05, 0.04); return k.fine(false); },
  big() { const k = zombie({ wide: 1.95, tall: 1.35, belly: 1.12, head: 1.15, hair: 'mohawk', hairC: '#6A2C91', sleeves: DEAD[0], skin: DEAD[0] }); k.on('body').paint(DEAD[0]).ball(0, k.hip + 0.1, -0.2, 0.37, 0.25, 0.3, 10, 6).paint('#6E9A48').fine().ball(0, k.hip + 0.08, -0.5, 0.04, 0.04, 0.02).fine(false); return k; },
  spitter() { const k = zombie({ hair: 'none', skin: '#C5D94A', head: 1.05, top: 'tint' }); k.on('body').paint('#E4F06A').ball(0, k.neck + 0.0, -0.14, 0.2, 0.17, 0.18, 9, 6); k.on('head').paint('#6B7A12').ball(0, k.y - k.r * 0.3, -k.r * 0.92, 0.095, 0.095, 0.07, 8, 5).paint('#E8FF3D', GLOW).ball(0, k.y - k.r * 0.3, -k.r * 1.06, 0.06, 0.06, 0.05, 7, 4); return k; },
  dog() { return hound('#8C7A6B', '#5F5148', '#FFF27A', true); },
  crawler() {
    const k = new Clay();
    k.on('reachL', -0.16, 0.26, -0.1).on('reachR', 0.16, 0.26, -0.1);
    for (const s of [-1, 1]) k.on(s < 0 ? 'reachL' : 'reachR').paint(DEAD[2]).tube(s * 0.16, 0.26, -0.1, s * 0.26, 0.12, -0.34, 0.065, 0.055, 6).tube(s * 0.26, 0.12, -0.34, s * 0.16, 0.05, -0.56, 0.055, 0.045, 6).ball(s * 0.16, 0.05, -0.58, 0.07, 0.045, 0.08, 6, 4);
    k.on('body').paint('tint').tube(0, 0.24, -0.12, 0, 0.12, 0.34, 0.19, 0.16, 8, 0.8).paint('#D9112C').tube(0, 0.12, 0.33, 0, 0.09, 0.46, 0.13, 0.05, 7, 0.7);
    k.on('head', 0, 0.3, -0.1).paint(DEAD[2]).ball(0, 0.42, -0.2, 0.19, 0.19, 0.18, 9, 6).fine().paint('#FFF27A', GLOW); for (const s of [-1, 1]) k.ball(s * 0.075, 0.45, -0.36, 0.045, 0.045, 0.03, 6, 4);
    k.paint('#3A0F26').ball(0, 0.34, -0.35, 0.08, 0.05, 0.03, 6, 4).fine(false).paint('#3A3230').ball(0, 0.48, -0.17, 0.2, 0.15, 0.19, 8, 4, 0, 0.55);
    return k;
  },
  bloater() {
    const k = zombie({ hair: 'none', skin: '#C48AC9', wide: 1.3, head: 0.95, tall: 1.05, sleeves: '#C48AC9' });
    k.on('body').paint('#C48AC9').ball(0, k.hip + 0.24, -0.02, 0.47, 0.42, 0.43, 12, 8).paint('#E8FF6A', GLOW).fine(); for (const [a, b] of [[0.4, 0.3], [-0.5, 0.1], [0.1, -0.35], [-0.2, 0.55], [0.75, -0.2], [-0.9, -0.25]]) k.ball(Math.sin(a) * 0.45 * Math.cos(b), k.hip + 0.24 + Math.sin(b) * 0.4, -Math.cos(a) * 0.42 * Math.cos(b) - 0.02, 0.07, 0.07, 0.05, 6, 4);
    return k.fine(false);
  },
  riot() { const k = zombie({ hair: 'none', top: '#2F3650', sleeves: '#2F3650', legs: '#23283D', hat: 'helmet', hatC: '#2F3650', wide: 1.18, arms: 'right', hands: '#23283D' }); k.on('head').paint('#7FB8E8').fine().ball(0, k.y - 0.01, -k.r * 0.55, k.r * 0.98, k.r * 0.55, k.r * 0.72, 9, 5).fine(false); return k; },
  shield() { const k = new Clay(); k.paint('#3E74FF').box(0, 0.12, -0.5, 0.86, 1.02, 0.06).paint('#9BC8FF').fine().box(0, 0.72, -0.54, 0.6, 0.26, 0.02).paint('#FFFFFF').box(0, 0.42, -0.54, 0.62, 0.11, 0.02).fine(false); return k; },
  screamer() { const k = zombie({ hair: 'long', hairC: '#1E1418', skin: '#D8D3E0', top: '#F7F2DF', sleeves: '#D8D3E0', skirt: '#F7F2DF', legs: '#D8D3E0', shoes: '#D8D3E0', eyes: '#FF3B5C', arms: 'up', tall: 1.12, wide: 0.88 }); k.on('head').paint('#5A0A20').ball(0, k.y - k.r * 0.45, -k.r * 0.85, 0.1, 0.13, 0.06, 8, 5); return k; },
  leaper() { const k = zombie({ hair: 'none', hat: 'beanie', hatC: 'tint', legs: '#3A3F6B', tall: 1.12, wide: 0.86, skin: DEAD[1] }); k.on('body').shade(0.8).ball(0, k.neck - 0.04, 0.1, 0.17, 0.13, 0.13, 7, 4); return k; },
  doll() {
    const k = new Clay();
    k.paint('tint').spin(0, 0, 0, [[0, 0], [0.4, 0.01], [0.52, 0.16], [0.55, 0.4], [0.47, 0.64], [0.34, 0.8]], 12).paint('#FFD33D').tube(0, 0.6, 0, 0, 0.67, 0, 0.515, 0.475, 12);
    k.on('head', 0, 0.8, 0).paint('tint').ball(0, 1.02, 0, 0.37, 0.34, 0.36, 11, 7).fine().paint(DEAD[0]).ball(0, 1.0, -0.14, 0.27, 0.27, 0.25, 10, 6).paint('#FFF27A', GLOW); for (const s of [-1, 1]) k.ball(s * 0.1, 1.04, -0.36, 0.055, 0.055, 0.04, 6, 4);
    k.paint('#D9112C').ball(0, 0.9, -0.37, 0.07, 0.035, 0.03, 6, 4).on('body').paint('#FFFFFF').ball(0, 0.36, -0.5, 0.16, 0.16, 0.06, 8, 5).paint('#D9112C').ball(0, 0.36, -0.55, 0.075, 0.075, 0.05, 7, 4);
    return k.fine(false);
  },
  soldier() { const k = zombie({ hair: 'none', hat: 'helmet', hatC: '#6E7F45', top: '#7F8F55', legs: '#5E6E3E', sleeves: '#7F8F55', arms: 'gun', wide: 1.08 }); pack(k, '#5E6E3E', 0.9); k.at(0, k.sh - 0.08, -0.34).paint(G1).box(0, -0.04, 0, 0.09, 0.12, 0.6).tube(0, 0.03, -0.28, 0, 0.03, -0.55, 0.03).home(); return k; },
  charger() { const k = zombie({ wide: 1.8, tall: 1.28, head: 1.2, belly: 0.98, hair: 'none', hat: 'headband', hatC: '#FFFFFF', top: '#B3202A', sleeves: '#B3202A', legs: DEAD[0], arms: 'swing' }); k.on('body').paint('#FFFFFF').fine().tube(0, k.hip + 0.14, 0, 0, k.hip + 0.22, 0, 0.4, 0.395, 10, 0.8).tube(0, k.hip + 0.34, 0, 0, k.hip + 0.42, 0, 0.375, 0.36, 10, 0.8).fine(false); return k; },
  doctor() { const k = zombie({ hair: 'short', hairC: '#C9C4D1', top: '#F4F7FA', sleeves: '#F4F7FA', skirt: '#F4F7FA', skin: DEAD[1], arms: 'right' }); k.on('head').paint('#DAD6E8').tube(0, k.y + k.r * 0.62, -k.r * 0.75, 0, k.y + k.r * 0.7, -k.r * 1.02, 0.085, 0.085, 9); k.on('body').paint('#D9112C').fine().ball(0.08, k.hip + 0.1, -0.17, 0.07, 0.09, 0.03, 7, 4).fine(false).paint('#DDF7FF').tube(k.sx * 0.9, k.sh - 0.04, -0.34, k.sx * 0.9, k.sh + 0.24, -0.4, 0.05, 0.05, 7).paint('#3DDC84', GLOW).tube(k.sx * 0.9, k.sh - 0.02, -0.345, k.sx * 0.9, k.sh + 0.12, -0.375, 0.056, 0.056, 7).paint(G2).tube(k.sx * 0.9, k.sh + 0.24, -0.4, k.sx * 0.9, k.sh + 0.4, -0.43, 0.014, 0.006, 5); return k; },
  phantom() { const k = new Clay(); k.paint('#DCEBFF').spin(0, 0.1, 0, [[0.36, 0], [0.33, 0.25], [0.29, 0.55], [0.3, 0.8], [0.24, 1.0], [0.1, 1.12], [0, 1.14]], 12, 5); k.fine().paint('#2A2060'); for (const s of [-1, 1]) k.ball(s * 0.1, 0.96, -0.25, 0.06, 0.085, 0.05, 7, 5); k.ball(0, 0.76, -0.28, 0.065, 0.1, 0.05, 7, 5).fine(false); k.on('reachL', -0.26, 0.7, 0).on('reachR', 0.26, 0.7, 0); for (const s of [-1, 1]) k.on(s < 0 ? 'reachL' : 'reachR').paint('#DCEBFF').tube(s * 0.24, 0.72, 0, s * 0.2, 0.76, -0.38, 0.1, 0.05, 7); return k; },
  nest() { const k = new Clay(); k.paint('#7A4E8A').spin(0, 0, 0, [[1.15, 0], [1.05, 0.18], [0.8, 0.42], [0.62, 0.55], [0.5, 0.42], [0, 0.35]], 12); k.paint('#D9F06A', GLOW); for (const [x, z, r] of [[0, 0, 0.3], [-0.32, 0.12, 0.22], [0.3, 0.16, 0.24], [0.1, -0.3, 0.22]]) k.ball(x, 0.55, z, r, r * 1.35, r, 8, 6); k.paint('#5F3A6E'); for (let i = 0; i < 6; i++) k.tube(Math.cos(i * 1.05) * 0.8, 0.35, Math.sin(i * 1.05) * 0.8, Math.cos(i * 1.05 + 0.2) * 1.3, 0.03, Math.sin(i * 1.05 + 0.2) * 1.3, 0.12, 0.04, 6); return k; },
  clown() {
    const k = zombie({ skin: '#F1ECF5', hair: 'none', legs: '#FFD33D', shoes: '#F0312B', wide: 1.1, belly: 0.92 }), { r, y } = k;
    k.on('head').paint('#FF7A1F'); for (const s of [-1, 1]) k.ball(s * 0.95 * r, y + 0.36 * r, 0.2 * r, 0.5 * r, 0.46 * r, 0.46 * r, 7, 5).ball(s * 0.72 * r, y + 0.62 * r, 0.55 * r, 0.42 * r, 0.4 * r, 0.4 * r, 7, 4);
    k.paint('#F0312B').ball(0, y - 0.08 * r, -1.06 * r, 0.27 * r, 0.27 * r, 0.25 * r, 8, 5).paint('#3E74FF').at(0.3 * r, y + 0.86 * r, 0, 0, 0, -0.3).tube(0, 0, 0, 0, 0.9 * r, 0, 0.42 * r, 0.02, 8).paint('#FFFFFF').ball(0, 0.92 * r, 0, 0.15 * r, 0.15 * r, 0.15 * r, 6, 4).home();
    k.on('body').paint('#FFFFFF').tube(0, k.neck - 0.07, 0, 0, k.neck - 0.01, 0, 0.3, 0.24, 11, 0.9).paint('#3E74FF').fine(); for (const h of [0.08, 0.24]) k.ball(0, k.hip + h, -0.245, 0.05, 0.05, 0.03, 7, 4); k.fine(false);
    for (const s of [-1, 1]) k.on(s < 0 ? 'legL' : 'legR').paint('#F0312B').ball(s * 0.13, 0.07, -0.13, 0.1, 0.075, 0.17, 7, 4);
    return k;
  },
  mime() {
    const k = zombie({ skin: '#F6F3F9', top: '#F7F2DF', hands: '#FFFFFF', legs: '#2A2438', shoes: '#1E1A2B', hair: 'short', hairC: '#1E1418', hat: 'beret', hatC: '#2A2438', wide: 0.94 }), { r, y } = k;
    k.on('body').paint('#2A2438').fine(); for (let i = 0; i < 4; i++) { const h = k.hip + 0.03 + i * 0.1, w = 0.194 - i * 0.005; k.tube(0, h, 0, 0, h + 0.048, 0, w, w - 0.003, 10, 0.79); } k.fine(false).paint('#F0312B').tube(0, k.neck - 0.06, 0, 0, k.neck + 0.02, 0, 0.165, 0.13, 9);
    k.on('head').paint('#1E1418').fine(); for (const s of [-1, 1]) k.box(s * 0.38 * r, y - 0.4 * r, -0.93 * r, 0.035, 0.3 * r, 0.03).box(s * 0.38 * r, y + 0.38 * r, -0.9 * r, 0.04, 0.2 * r, 0.03); k.paint('#D9112C').ball(0, y - 0.42 * r, -0.97 * r, 0.05, 0.022, 0.02, 6, 4).fine(false);
    return k;
  },
  dodgem() {
    const k = zombie({ tall: 0.86, hair: 'short', hairC: '#6B3A2A', top: '#5A5470', arms: 'gun' });
    k.on('body').paint('#2B2438').ball(0, 0.2, 0, 0.76, 0.17, 0.94, 16, 5).paint('tint').ball(0, 0.24, 0, 0.64, 0.36, 0.82, 14, 7, 0, 0.5).box(0, 0.42, 0.42, 0.72, 0.34, 0.14, 0.86).paint('#FFFFFF').fine().ball(0, 0.27, -0.36, 0.16, 0.345, 0.49, 8, 6, 0, 0.5).fine(false);
    k.paint('#FFF6B8', GLOW); for (const s of [-1, 1]) k.ball(s * 0.33, 0.36, -0.7, 0.1, 0.1, 0.07, 7, 5); k.paint('#1E1418').at(0, k.sh - 0.13, -0.37, 0.9).tube(0, 0, 0, 0, 0.03, 0, 0.14, 0.14, 10).home();
    k.paint('#8C86A6').tube(0, 0.3, 0.62, 0, 2.25, 0.66, 0.026, 0.02, 5).box(0, 2.24, 0.66, 0.3, 0.05, 0.3).paint('#9BE8FF', GLOW).ball(0, 2.33, 0.66, 0.07, 0.07, 0.07, 6, 4);
    return k;
  },
  mascot() {
    const c = '#FFB02E', d = '#FFE8B0', k = person({ skin: c, top: c, legs: c, hands: d, shoes: d, wide: 1.5, tall: 1.05, belly: 1.05, head: 2.4, hair: 'none', arms: 'swing', eyes: null }), { r, y } = k;
    k.fine(false).on('body').paint(d).ball(0, k.hip + 0.16, -0.14, 0.25, 0.22, 0.2, 10, 6).paint('#3E74FF'); for (const s of [-1, 1]) k.ball(s * 0.11, k.neck - 0.07, -0.25, 0.11, 0.08, 0.05, 7, 4);
    k.on('head').paint(c); for (const s of [-1, 1]) k.ball(s * 0.72 * r, y + 0.78 * r, 0.1, 0.36 * r, 0.36 * r, 0.2 * r, 9, 6); k.paint(d); for (const s of [-1, 1]) k.ball(s * 0.72 * r, y + 0.78 * r, 0.02, 0.22 * r, 0.22 * r, 0.16 * r, 8, 5);
    k.ball(0, y - 0.16 * r, -0.84 * r, 0.44 * r, 0.32 * r, 0.32 * r, 10, 6).paint(INK).ball(0, y + 0.06 * r, -1.14 * r, 0.14 * r, 0.1 * r, 0.1 * r, 7, 5); for (const s of [-1, 1]) k.ball(s * 0.42 * r, y + 0.26 * r, -0.86 * r, 0.15 * r, 0.2 * r, 0.12 * r, 8, 6);
    // Somebody is in there
    k.fine().paint('#FFFFFF'); for (const s of [-1, 1]) k.ball(s * 0.38 * r, y + 0.35 * r, -0.97 * r, 0.05 * r, 0.06 * r, 0.03 * r, 6, 4); k.paint('#2A1030').ball(0, y - 0.58 * r, -0.76 * r, 0.4 * r, 0.17 * r, 0.2 * r, 10, 5).paint('#FFF27A', GLOW); for (const s of [-1, 1]) k.ball(s * 0.14 * r, y - 0.56 * r, -0.94 * r, 0.065 * r, 0.06 * r, 0.04 * r, 6, 4);
    return k.fine(false);
  },
  stilts() {
    const k = zombie({ lift: 1.05, tall: 0.96, wide: 0.92, legs: '#F7F2DF', hair: 'none', hat: 'top', hatC: '#7B4DFF', skin: DEAD[2] }), w = 0.92;
    for (const s of [-1, 1]) { k.on(s < 0 ? 'legL' : 'legR').paint(WOOD).tube(s * 0.11 * w, 0, 0, s * 0.11 * w, 0.52, 0, 0.034, 0.042, 5).paint('#F0312B').fine(); for (let i = 0; i < 4; i++) { const h = 0.64 + i * 0.2, r = (0.084 + i * 0.004) * w + 0.004; k.tube(s * 0.108 * w, h, 0, s * 0.107 * w, h + 0.1, 0, r, r, 7); } k.fine(false); }
    k.on('head').paint('#FFD33D').fine().tube(0, k.y + 0.74 * k.r, 0, 0, k.y + 1.02 * k.r, 0, 0.98 * k.r, 1 * k.r, 10).fine(false);
    return k;
  },
  clone() { return zeroMan(0.8); },
  crown() { const k = new Clay(); k.paint('#FFD33D').tube(0, 0, 0, 0, 0.1, 0, 0.2, 0.21, 10, 1, true); for (let i = 0; i < 6; i++) k.at(Math.cos(i * 1.047) * 0.18, 0.08, Math.sin(i * 1.047) * 0.18, 0, -i * 1.047).tube(0, 0, 0, 0.02, 0.17, 0, 0.055, 0.01, 4).home(); k.paint('#F0312B', GLOW).ball(0, 0.05, -0.21, 0.04); return k; },
});

function hound(c, d, eyes, bad) {
  const k = new Clay();
  k.on('legL', 0, 0.3, 0).on('legR', 0, 0.3, 0);
  for (const [x, z, p] of [[-0.11, -0.2, 'legL'], [0.11, -0.2, 'legR'], [-0.11, 0.22, 'legR'], [0.11, 0.22, 'legL']]) k.on(p).paint(d).tube(x, 0.3, z, x, 0.03, z, 0.055, 0.045, 6).ball(x, 0.035, z - 0.03, 0.055, 0.035, 0.07, 6, 4);
  k.on('body').paint(c).tube(0, 0.37, -0.26, 0, 0.36, 0.27, 0.15, 0.125, 8).ball(0, 0.37, -0.26, 0.155, 0.155, 0.13, 8, 5).ball(0, 0.36, 0.27, 0.13, 0.13, 0.1, 8, 5).paint(d).tube(0, 0.42, 0.33, 0, bad ? 0.5 : 0.66, 0.5, 0.045, 0.02, 5);
  if (bad) k.paint('#D9112C').fine().ball(0.12, 0.4, 0.02, 0.06, 0.08, 0.1, 6, 4).paint('#F7F2DF').box(0.15, 0.37, 0.0, 0.03, 0.02, 0.12).box(0.15, 0.42, 0.0, 0.03, 0.02, 0.12).fine(false);
  k.on('head', 0, 0.45, -0.3).paint(c).ball(0, 0.56, -0.38, 0.145, 0.14, 0.14, 8, 6).paint(bad ? c : '#FFF6D6').tube(0, 0.52, -0.46, 0, 0.5, -0.64, 0.085, 0.06, 7).paint(INK).ball(0, 0.53, -0.65, 0.035, 0.03, 0.03, 6, 4).paint(d);
  for (const s of [-1, 1]) k.at(s * 0.1, 0.66, -0.34, 0.2, 0, s * (bad ? -0.2 : 0.5)).tube(0, -0.02, 0, 0, bad ? 0.13 : 0.1, 0, 0.055, 0.015, 5).home();
  k.fine().paint(eyes, bad ? GLOW : 255); for (const s of [-1, 1]) k.ball(s * 0.06, 0.6, -0.5, 0.032, 0.032, 0.025, 6, 4);
  if (!bad) k.on('body').paint('#F0312B').tube(0, 0.44, -0.32, 0, 0.5, -0.27, 0.13, 0.12, 8);
  return k.fine(false);
}
function zeroMan(s = 1) {
  const k = person({ skin: '#B9E08A', top: '#DDF0F7', sleeves: '#B9E08A', legs: '#B9E08A', shoes: '#B9E08A', skirt: '#DDF0F7', arms: 'reach', eyes: '#FF3B5C', glow: 1, hair: 'none', head: 1.35, wide: 1.05, tall: 1.1 });
  mouth(k, '#3A0F26', 0.5, 0.3);
  k.on('head').paint('#FF7FB0', GLOW); for (const [x, y, z] of [[0, 0.95, 0.1], [-0.42, 0.78, 0.05], [0.42, 0.78, 0.05], [0, 0.72, 0.55], [-0.25, 0.88, -0.35], [0.25, 0.88, -0.35]]) k.ball(x * k.r, k.y + y * k.r, z * k.r, 0.42 * k.r, 0.36 * k.r, 0.42 * k.r, 7, 5);
  if (s >= 1) k.on('body').paint(G2).tube(-0.42, 0, 0.1, -0.42, 1.75, 0.1, 0.022, 0.022, 5).tube(-0.55, 1.7, 0.1, -0.29, 1.7, 0.1, 0.018, 0.018, 5).paint('#B6F02C', GLOW).ball(-0.52, 1.5, 0.1, 0.09, 0.15, 0.05, 8, 5);
  return k;
}
function saw(k, x, y, z, r) {
  const line = [];
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, q = i % 2 ? r * 0.82 : r; line.push([Math.cos(a) * q, Math.sin(a) * q]); }
  // Stands upright, along the way it rolls
  const { m } = k;
  k.at(x, y, z, 0, Math.PI / 2, 0).plate(line, 0, 0.04).fine().paint('#F0312B').tube(0, 0, -0.03, 0, 0, 0.03, r * 0.3, r * 0.3, 8).fine(false);
  k.m = m;
}

// ---- Bosses

Object.assign(M, {
  b_bus() {
    const k = new Clay();
    k.paint('#FFC21F').box(0, 0.55, 0.6, 2.7, 1.9, 4.6, 0.94, 0.98).box(0, 0.55, -2.1, 2.5, 1.0, 1.1, 0.92, 0.9);
    k.paint(INK).box(0, 0.5, 0.4, 2.8, 0.14, 5.4).box(0, 1.25, 0.6, 2.74, 0.1, 4.62);
    k.paint('#2A3A5E').box(0, 1.55, -1.72, 2.1, 0.72, 0.1); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(s * 1.31, 1.5, -1.0 + i * 1.02, 0.06, 0.6, 0.72);
    k.fine().paint('#9BC86A'); for (const s of [-0.5, 0.5]) k.ball(s, 1.85, -1.76, 0.26, 0.28, 0.1, 8, 5); k.paint('#FFF27A', GLOW); for (const s of [-0.5, 0.5]) for (const e of [-0.1, 0.1]) k.ball(s + e, 1.9, -1.86, 0.06, 0.06, 0.03, 6, 4); k.fine(false);
    // It is hard to look at the front of a bus and not see a face
    k.paint('#FFFFFF', GLOW); for (const s of [-1, 1]) k.ball(s * 0.82, 1.12, -2.66, 0.27, 0.27, 0.12, 9, 5); k.paint('#D9112C', GLOW); for (const s of [-1, 1]) k.ball(s * 0.78, 1.1, -2.76, 0.12, 0.12, 0.06, 7, 4);
    k.paint(INK).box(0, 0.62, -2.68, 1.5, 0.34, 0.1); k.paint('#FFFFFF').fine(); for (let i = 0; i < 6; i++) k.at(-0.62 + i * 0.25, 0.94, -2.74).tube(0, 0, 0, 0, -0.17, 0, 0.09, 0.01, 4).at(-0.5 + i * 0.25, 0.64, -2.74).tube(0, 0, 0, 0, 0.14, 0, 0.08, 0.01, 4); k.home().fine(false);
    k.paint(G2).box(0, 0.38, -2.7, 2.7, 0.2, 0.2); k.paint('#D9112C').box(-0.8, 2.42, -1.4, 0.4, 0.16, 0.24).box(0.8, 2.42, -1.4, 0.4, 0.16, 0.24);
    k.on('wheel', 0, 0.45, -1.7); wheels(k, 1.25, 0.45, -1.7, 0.46); k.on('body'); wheels(k, 1.25, 0.45, 1.9, 0.46);
    return k;
  },
  b_butcher() {
    const k = person({ skin: '#E39A8B', top: '#F7F2DF', legs: '#4B3B52', wide: 1.75, tall: 1.2, belly: 1.15, head: 1.1, hair: 'none', arms: 'up', eyes: '#FFF27A', glow: 1, sleeves: '#E39A8B' });
    k.on('body').paint('#D9112C').fine(); for (const [x, y, r] of [[0.1, 0.2, 0.12], [-0.18, 0.1, 0.09], [0.22, 0.02, 0.07], [-0.06, 0.32, 0.06]]) k.ball(x, k.hip + y, -0.45 + Math.abs(x) * 0.3 + Math.abs(y - 0.17) * 0.35, r, r, 0.05, 7, 4); k.fine(false);
    k.on('head').paint('#F2B3A6').tube(0, k.y - 0.03, -k.r * 0.8, 0, k.y - 0.04, -k.r * 1.45, 0.1, 0.11, 8).paint('#8A3A3A').fine(); for (const s of [-1, 1]) k.ball(s * 0.04, k.y - 0.03, -k.r * 1.5, 0.025, 0.035, 0.02, 5, 4); k.fine(false).paint('#E39A8B'); for (const s of [-1, 1]) k.at(s * 0.17, k.y + 0.15, 0, 0, 0, s * -0.6).tube(0, 0, 0, 0, 0.16, -0.02, 0.08, 0.02, 5).home();
    for (const s of [-1, 1]) k.on('body').at(s * (k.sx + 0.1), k.sh + 0.36, -0.06, -0.35).paint('#6B3A1E').tube(0, -0.05, 0, 0, 0.2, 0, 0.035).paint('#DAD6E8').box(0, 0.18, -0.12, 0.05, 0.36, 0.34).paint('#D9112C').fine().box(0, 0.2, -0.27, 0.056, 0.3, 0.06).fine(false).home();
    return k;
  },
  b_harbour() {
    const k = person({ skin: '#7DBBA0', top: '#26396B', legs: '#1C2A4F', sleeves: '#26396B', wide: 1.5, tall: 1.2, belly: 1.3, head: 1.15, hair: 'none', hat: 'captain', hatC: '#F7F2DF', eyes: '#FFE03D', glow: 1, arms: 'right' });
    k.on('head').paint('#3E8E6E'); for (let i = 0; i < 6; i++) { const x = -0.13 + i * 0.052; k.tube(x, k.y - k.r * 0.35, -k.r * 0.75, x * 1.5, k.y - k.r * (1.5 + (i % 2) * 0.4), -k.r * 0.85, 0.05, 0.02, 5); }
    k.on('body').paint('#FFD33D').fine(); for (const y of [0.06, 0.2, 0.34]) for (const s of [-1, 1]) k.ball(s * 0.09, k.hip + y, -0.3 + Math.abs(y - 0.16) * 0.4, 0.035); k.fine(false);
    k.paint(G2).tube(k.sx * 0.9, k.sh - 0.06, -0.34, 0.75, 0.55, -0.55, 0.035).paint('#6B7390').tube(0.75, 0.05, -0.55, 0.75, 0.75, -0.55, 0.06).tube(0.6, 0.62, -0.55, 0.9, 0.62, -0.55, 0.045); for (const s of [-1, 1]) k.tube(0.75, 0.08, -0.55, 0.75 + s * 0.27, 0.28, -0.55, 0.06, 0.045).tube(0.75 + s * 0.27, 0.22, -0.55, 0.75 + s * 0.27, 0.42, -0.55, 0.09, 0.01, 5);
    return k;
  },
  b_engine() {
    const k = new Clay();
    k.paint('#D9112C').box(0, 0.45, 0.2, 2.1, 1.9, 2.7, 0.94, 1).paint('#F7F2DF').box(0, 1.05, 0.2, 2.16, 0.22, 2.74).paint(INK).box(0, 0.36, 0.2, 2.2, 0.16, 2.8);
    k.paint('#2A3A5E').box(0, 1.45, -1.12, 1.6, 0.62, 0.1); k.fine().paint('#9BC86A').ball(0, 1.72, -1.16, 0.26, 0.28, 0.08, 8, 5).paint('#FFF27A', GLOW).ball(-0.1, 1.78, -1.25, 0.06, 0.06, 0.03, 6, 4).ball(0.1, 1.78, -1.25, 0.06, 0.06, 0.03, 6, 4).fine(false);
    k.paint('#FFF6D6', GLOW); for (const s of [-1, 1]) k.ball(s * 0.72, 0.86, -1.18, 0.2, 0.2, 0.1, 8, 5); k.paint(INK).box(0, 0.6, -1.2, 0.86, 0.3, 0.08).paint('#FFFFFF').fine(); for (let i = 0; i < 5; i++) k.box(-0.32 + i * 0.16, 0.66, -1.25, 0.1, 0.18, 0.04); k.fine(false).paint(G2).box(0, 0.3, -1.25, 2.2, 0.2, 0.18);
    wheels(k, 0.95, 0.3, -0.6, 0.3); wheels(k, 0.95, 0.3, 1, 0.3);
    return k;
  },
  b_car() {
    const k = new Clay();
    k.paint('#D9112C').box(0, 0.45, 0, 2.0, 1.75, 2.9, 0.95, 1).paint('#F7F2DF').box(0, 1.0, 0, 2.06, 0.2, 2.92).paint('#2A3A5E'); for (const s of [-1, 1]) for (const z of [-0.85, 0, 0.85]) k.box(s * 0.98, 1.3, z, 0.06, 0.55, 0.58); k.box(0, 1.35, -1.46, 1.2, 0.55, 0.06).paint('#9BC86A').fine(); for (const x of [-0.3, 0.25]) k.ball(x, 1.55, -1.5, 0.2, 0.22, 0.06, 7, 5); k.paint('#FFF27A', GLOW); for (const x of [-0.3, 0.25]) for (const e of [-0.07, 0.07]) k.ball(x + e, 1.6, -1.56, 0.045, 0.045, 0.02, 5, 4); k.fine(false);
    wheels(k, 0.9, 0.3, -0.8, 0.3); wheels(k, 0.9, 0.3, 0.8, 0.3);
    return k;
  },
  b_tank() {
    const k = new Clay();
    for (const s of [-1, 1]) { k.paint('#3A3F2E').box(s * 1.25, 0.05, 0, 0.72, 0.85, 3.9, 0.95, 0.88).paint('#6E7358').fine(); for (let i = 0; i < 5; i++) k.tube(s * 1.6, 0.42, -1.35 + i * 0.68, s * 1.64, 0.42, -1.35 + i * 0.68, 0.24, 0.24, 9); k.fine(false); }
    k.paint('#7F8F55').box(0, 0.5, 0, 2.1, 0.62, 3.6, 0.92, 0.86).paint('#8FA061').tube(0, 1.1, 0.25, 0, 1.75, 0.25, 0.98, 0.74, 10).paint('#5E6E3E').tube(0, 1.42, -0.5, 0, 1.45, -2.7, 0.15, 0.13, 8).tube(0, 1.45, -2.6, 0, 1.45, -2.95, 0.21, 0.21, 8);
    k.paint('#F0312B').fine().box(0, 0.86, -1.6, 0.9, 0.12, 0.3).paint('#FFFFFF').ball(0.6, 1.45, -0.52, 0.14, 0.14, 0.05, 5, 4).fine(false);
    k.paint('#5E6E3E').tube(0, 1.74, 0.4, 0, 1.85, 0.4, 0.4, 0.4, 9);
    k.at(0, 1.5, 0.4).on('head', 0, 1.8, 0.4).paint('#9BC86A').ball(0, 0.62, 0, 0.27, 0.28, 0.26, 9, 6).paint('#6E7F45'); HAT.helmet(k, 0.66, 0.26); k.fine().paint('#FFF27A', GLOW); for (const s of [-1, 1]) k.ball(s * 0.1, 0.64, -0.23, 0.055, 0.055, 0.04, 6, 4); k.fine(false).home();
    return k;
  },
  b_ringmaster() {
    const red = '#D9112C', gold = '#FFD33D';
    const k = person({ skin: DEAD[0], top: red, legs: '#F7F2DF', shoes: '#1E1418', hands: '#FFFFFF', wide: 1.28, tall: 1.22, belly: 0.9, head: 1.16, hair: 'short', hairC: '#1E1418', hat: 'top', hatC: '#231C36', eyes: '#FFF27A', glow: 1, arms: 'up' }), { r, y, w } = k;
    mouth(k, '#3A0F26', 0.4, 0.2); curled(k, '#1E1418', 1.35);
    k.on('head').paint(red).fine().tube(0, y + 0.76 * r, 0, 0, y + 1.08 * r, 0, 0.99 * r, 1.01 * r, 11).fine(false);
    k.on('body').paint('#F7F2DF').ball(0, k.hip + 0.17, -0.1, 0.19, 0.24, 0.185, 10, 7).paint(gold).fine(); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.ball(s * 0.07, k.hip + 0.06 + i * 0.11, -0.28, 0.026, 0.026, 0.02, 6, 4); k.fine(false);
    for (const s of [-1, 1]) k.paint(gold).ball(s * (k.sx + 0.03), k.sh + 0.05, 0, 0.13, 0.055, 0.12, 8, 4).paint(red).at(s * 0.12 * w, k.hip + 0.03, 0.17, 0.14).plate([[-0.1, -0.36], [0.1, -0.36], [0.12, 0], [-0.12, 0]], 0, 0.05).home(); k.paint('#231C36').ball(0, k.neck - 0.05, -0.17, 0.09, 0.05, 0.05, 7, 4);
    for (const s of [-1, 1]) k.on(s < 0 ? 'legL' : 'legR').paint('#1E1418').tube(s * 0.11 * w, 0.06, 0, s * 0.106 * w, 0.25, 0, 0.118, 0.122, 8);
    // A hoop in one hand, a whip in the other
    const hx = k.sx + 0.1, hy = k.sh + 0.37;
    k.on('body').paint('#FFD33D'); hoop(k, -hx - 0.1, hy + 0.36, -0.04, 0.36, 0.035, 0, 1, 14); k.paint('#FF8A2A', GLOW); for (let i = 0; i < 9; i++) { const a = i * 0.698; k.at(-hx - 0.1 + Math.cos(a) * 0.36, hy + 0.36 + Math.sin(a) * 0.36, -0.04, 0, 0, a - 1.57).tube(0, 0, 0, 0, 0.17, 0, 0.055, 0.005, 5).home(); }
    k.paint(WOOD).tube(hx, hy - 0.06, -0.04, hx + 0.03, hy + 0.2, -0.1, 0.03, 0.026, 6).paint('#1E1418'); let at = [hx + 0.03, hy + 0.2, -0.1]; [1.3, 0.9, 0.3, -0.5, -1.1, -1.35, -1.1, -0.4, 0.4, 1].forEach((a, i) => { const to = [at[0] + Math.cos(a) * 0.14, at[1] + Math.sin(a) * 0.14, at[2] - 0.03]; k.tube(...at, ...to, 0.026 - i * 0.0018, 0.024 - i * 0.0018, 5); at = to; });
    return k;
  },
  b_bigwheel() { const k = bigWheel(); k.q *= 0.7; for (let i = 0; i < 8; i++) { const a = i * 0.7854 - 0.0792; gondola(k.on('body'), 0, WHEEL.mid + Math.cos(a) * WHEEL.seat, Math.sin(a) * WHEEL.seat, CABINS[i % 4]); } return k; }, // for the pictures, where it never turns
  b_wheel() { return bigWheel(); },
  b_zero() { return zeroMan(1); },
  b_hand() {
    // The one from the tutorial
    const k = new Clay();
    k.paint('#FFFFFF').box(0, 0.62, 0, 0.86, 0.72, 0.42, 1.04, 1).ball(0, 0.68, 0, 0.44, 0.22, 0.24, 9, 5);
    k.tube(-0.28, 1.28, 0, -0.3, 2.12, -0.06, 0.16, 0.145, 8).ball(-0.3, 2.13, -0.06, 0.15, 0.15, 0.15, 8, 5);
    for (const [x, c] of [[0.02, 0], [0.25, 1], [0.44, 2]]) k.tube(x, 1.25, 0, x, 1.42 - c * 0.04, -0.24, 0.13, 0.125, 7).ball(x, 1.42 - c * 0.04, -0.24, 0.13, 0.13, 0.13, 7, 5).tube(x, 1.42 - c * 0.04, -0.26, x, 1.16, -0.34, 0.125, 0.11, 7);
    k.tube(-0.42, 0.8, -0.04, -0.66, 1.24, -0.16, 0.15, 0.13, 7).ball(-0.66, 1.25, -0.16, 0.135, 0.135, 0.135, 7, 5);
    k.paint('#2F6BFF').tube(0, 0.0, 0, 0, 0.52, 0, 0.42, 0.36, 9, 0.7).paint('#FFFFFF').tube(0, 0.48, 0, 0, 0.6, 0, 0.42, 0.42, 9, 0.66).paint('#FFD33D').ball(0.36, 0.3, -0.12, 0.05);
    return k;
  },
});
/** How big the Big Wheel is, and where the cabins hang. */
export const WHEEL = { r: 2.1, mid: 2.2, seat: 1.5 };
const CABINS = ['#F0312B', '#FFC21F', '#3E8BFF', '#3DBF7A'];
/** Stands upright, and rolls towards whoever it looks at. What doesn't roll is its face. */
function bigWheel() {
  const k = new Clay(), { r, mid, seat } = WHEEL, ring = (x, big, fat, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; k.tube(x, mid + Math.cos(a) * big, Math.sin(a) * big, x, mid + Math.cos(b) * big, Math.sin(b) * big, fat, fat, 6, 1, false); } };
  k.on('wheel', 0, mid, 0);
  for (const s of [-1, 1]) {
    k.paint('#F7F2DF'); ring(s * 0.5, r, 0.1, 24); k.paint('#F0312B'); ring(s * 0.5, seat, 0.05, 16);
    for (let i = 0; i < 8; i++) { const a = i * 0.7854; k.paint(i % 2 ? '#F7F2DF' : '#F0312B').tube(s * 0.5, mid, 0, s * 0.5, mid + Math.cos(a) * r, Math.sin(a) * r, 0.055, 0.045, 5); }
    for (let i = 0; i < 16; i++) { const a = i * 0.3927 + 0.196; k.paint(i % 2 ? '#FFE45C' : '#FF6FB5', GLOW).ball(s * 0.62, mid + Math.cos(a) * r, Math.sin(a) * r, 0.07, 0.1, 0.1, 6, 4); }
  }
  k.paint('#8C86A6'); for (let i = 0; i < 8; i++) { const a = i * 0.7854; k.tube(-0.5, mid + Math.cos(a) * seat, Math.sin(a) * seat, 0.5, mid + Math.cos(a) * seat, Math.sin(a) * seat, 0.035, 0.035, 5); }
  k.on('body').paint('#F0312B').tube(-0.62, mid, 0, 0.62, mid, 0, 0.74, 0.74, 18);
  for (const s of [-1, 1]) {
    // From here on x is how far away something is from you
    const on = (z, y, a, b, c = 0.04) => k.ball(s * 0.66, mid + y, z, c, a, b, 9, 5);
    k.paint('#FFE9A8').tube(s * 0.6, mid, 0, s * 0.68, mid, 0, 0.62, 0.62, 18).fine().paint('#FFFFFF', GLOW); for (const z of [-0.24, 0.24]) k.ball(s * 0.69, mid + 0.16, z, 0.05, 0.19, 0.16, 9, 6);
    k.paint('#D9112C'); for (const z of [-0.2, 0.2]) k.ball(s * 0.74, mid + 0.13, z, 0.03, 0.08, 0.07, 7, 4); k.paint('#2A1030'); for (const z of [-1, 1]) k.tube(s * 0.72, mid + 0.44, z * 0.42, s * 0.72, mid + 0.29, z * 0.08, 0.04, 0.045, 5);
    on(0, -0.27, 0.17, 0.4, 0.06); k.paint('#FFFFFF'); for (let i = 0; i < 5; i++) k.box(s * 0.72, mid - 0.25, -0.24 + i * 0.12, 0.04, 0.09, 0.085).box(s * 0.72, mid - 0.4 + Math.abs(i - 2) * 0.02, -0.24 + i * 0.12, 0.04, 0.07, 0.085); k.fine(false);
  }
  return k;
}
/** Hangs from x y z, with somebody in it who would like to get off. */
function gondola(k, x, y, z, c) {
  k.at(x, y, z).paint('#8C86A6').tube(0, 0.03, 0, 0, -0.1, 0, 0.03, 0.03, 5); for (const s of [-1, 1]) k.tube(s * 0.24, -0.16, 0, s * 0.24, -0.5, 0, 0.022, 0.022, 4);
  k.paint(c).tube(0, -0.2, 0, 0, -0.08, 0, 0.35, 0.05, 9).spin(0, -0.76, 0, [[0, 0], [0.24, 0.02], [0.32, 0.16], [0.33, 0.3]], 9).paint('#F7F2DF').fine().tube(0, -0.5, 0, 0, -0.45, 0, 0.345, 0.345, 9).fine(false);
  k.paint(DEAD[0]).ball(0, -0.38, 0, 0.14, 0.14, 0.14, 7, 5).paint('#FFF27A', GLOW).fine(); for (const [a, b] of [[0.13, 0.06], [0.13, -0.06], [-0.13, 0.06], [-0.13, -0.06]]) k.ball(a, -0.36, b, 0.02, 0.032, 0.03, 5, 4).ball(b, -0.36, a, 0.03, 0.032, 0.02, 5, 4);
  return k.fine(false).home();
}
function wheels(k, x, y, z, r) { for (const s of [-1, 1]) k.paint('#2B2438').tube(s * x - 0.14, y, z, s * x + 0.14, y, z, r, r, 11).paint('#B9BFD1').fine().tube(s * (x + 0.14), y, z, s * (x + 0.17), y, z, r * 0.5, r * 0.45, 8).box(s * (x + 0.16), y - 0.04, z, 0.05, 0.08, r * 1.5).fine(false); }

// ---- On the road

Object.assign(M, {
  gate() { const k = new Clay(); k.paint('#F7F2DF'); k.tube(0, 0, 0, 0, 2.75, 0, 0.13, 0.13, 8).paint('#FFD33D').ball(0, 2.8, 0, 0.19, 0.19, 0.19, 8, 5); return k; },
  bar(w) { const k = new Clay(); k.paint('tint').box(0, 2.42, 0, w, 0.24, 0.16).box(0, 0.02, 0, w, 0.1, 0.16); return k; },
  pane(w) { const k = new Clay(); k.w = 0; k.paint('tint').box(0, 0.1, 0, w, 2.34, 0.05); return k; },
  crate() { const k = new Clay(); crate(k, '#D08A4A', '#A8623A'); return k; },
  c_cage() {
    const k = new Clay();
    k.paint('#8A5A3A').box(0, 0, 0, 1.56, 0.16, 1.3).box(0, 1.5, 0, 1.56, 0.16, 1.3).paint('#DAD6E8'); for (let i = 0; i < 5; i++) for (const z of [-0.56, 0.56]) k.tube(-0.68 + i * 0.34, 0.12, z, -0.68 + i * 0.34, 1.55, z, 0.035, 0.035, 5);
    for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) k.tube(s * 0.68, 0.12, z, s * 0.68, 1.55, z, 0.035, 0.035, 5);
    k.paint('#FFD33D').box(0, 0.68, 0.6, 0.3, 0.26, 0.1);
    return k;
  },
  c_cash() { const k = new Clay(); crate(k, '#3DAF6B', '#2A7A4B'); k.paint('#FFE98A').box(0, 1.0, 0, 0.8, 0.16, 0.5).paint('#3DAF6B').box(0, 1.16, 0, 0.8, 0.12, 0.5); return k; },
  c_power() { const k = new Clay(); crate(k, '#F0512B', '#A62A1A'); k.paint('#FFE03D', GLOW).plate([[-0.1, 1.02], [0.16, 1.4], [0.02, 1.4], [0.14, 1.78], [-0.2, 1.3], [-0.04, 1.3]], 0, 0.12); return k; },
  c_xp() { const k = new Clay(); [['#3E74FF', 1.1, 0], ['#FF8FB1', 1.0, 0.12], ['#FFD33D', 0.94, -0.1]].forEach(([c, w, r], i) => k.at(0, i * 0.34, 0, 0, r).paint(c).box(0, 0, 0, w, 0.32, 0.86).paint('#FFFFFF').fine().box(0, 0.05, 0.03, w * 1.01, 0.22, 0.83).fine(false).home()); return k; },
  c_level() { const k = new Clay(); k.paint('#FFC21F').box(0, 0, 0, 1.5, 0.75, 1.05).paint('#FFE98A').tube(-0.75, 0.75, 0, 0.75, 0.75, 0, 0.525, 0.525, 10).paint('#A8623A').box(0, 0.62, 0, 1.56, 0.14, 1.12).paint('#F0312B', GLOW).ball(0, 0.7, 0.58, 0.13, 0.13, 0.08, 8, 5); return k; },
  barrel() { const k = new Clay(); k.paint('#E8322B').spin(0, 0, 0, [[0, 0], [0.4, 0], [0.4, 0.3], [0.44, 0.33], [0.4, 0.36], [0.4, 0.68], [0.44, 0.71], [0.4, 0.74], [0.4, 1.04], [0.36, 1.08], [0, 1.06]], 11).paint('#FFE03D').fine().tube(0, 0.4, 0, 0, 0.64, 0, 0.412, 0.412, 11, 1, false).fine(false); return k; },
  mine() { const k = new Clay(); k.paint('#4A4560').spin(0, 0, 0, [[0.36, 0], [0.36, 0.08], [0.22, 0.17], [0, 0.19]], 10).paint('#FF2B4A', GLOW).ball(0, 0.2, 0, 0.09, 0.08, 0.09, 7, 4); return k; },
  wreck0() { return car('#3E9BD9'); },
  wreck1() { return car('#E8B53D', 1); },
  wreck2() { return car('#D94B7A'); },
  wreck3() { return car('#EDEAF2', 1); },
  wreck4() { const k = new Clay(); k.paint('#E8702B').box(0, 0, 0, 2.5, 2.1, 3.9).shade(1).paint('#B8501A').fine(); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(s * 1.26, 0.1, -1.7 + i * 0.42, 0.06, 1.9, 0.16); for (let i = 0; i < 6; i++) k.box(-1.0 + i * 0.4, 0.1, 1.96, 0.16, 1.9, 0.06); return k.fine(false); },
  wreck5() { // far too small for all of them
    const k = new Clay();
    k.paint('#FF6FB5').ball(0, 0.62, 0, 0.92, 0.48, 1.3, 14, 7).paint('#FFD33D').ball(0, 0.88, 0.22, 0.72, 0.66, 0.78, 12, 6, 0, 0.5).paint('#2A3A5E').fine().ball(0, 0.96, 0.1, 0.66, 0.44, 0.74, 12, 6, 0.05, 0.5).fine(false);
    k.paint('#FFFFFF').fine(); for (const [x, y, z] of [[-0.86, 0.66, 0.3], [0.86, 0.66, 0.3], [-0.84, 0.66, -0.4], [0.84, 0.66, -0.4], [-0.35, 0.98, -0.8], [0.35, 0.98, -0.8]]) k.ball(x, y, z, 0.11, 0.11, 0.11, 7, 4); k.fine(false);
    k.paint('#FFFFFF', GLOW); for (const s of [-1, 1]) k.ball(s * 0.42, 0.86, -1.08, 0.22, 0.24, 0.14, 9, 6); k.paint(INK).fine(); for (const s of [-1, 1]) k.ball(s * 0.38, 0.84, -1.22, 0.08, 0.1, 0.04, 7, 4); k.fine(false).paint('#F0312B').ball(0, 0.64, -1.34, 0.2, 0.2, 0.18, 9, 6).paint('#8C86A6').box(0, 0.26, -1.22, 1.3, 0.14, 0.16);
    k.paint('#FFD33D').tube(0.72, 1.1, 0.5, 0.95, 1.34, 0.2, 0.05, 0.16, 8).paint('#1E1418').ball(0.68, 1.06, 0.56, 0.12, 0.12, 0.12, 7, 5);
    for (const z of [-0.72, 0.78]) for (const s of [-1, 1]) k.paint('#2B2438').tube(s * 0.66, 0.32, z, s * 0.94, 0.32, z, 0.32, 0.32, 11).paint('#3DDC84').fine().tube(s * 0.94, 0.32, z, s * 0.97, 0.32, z, 0.2, 0.18, 8).fine(false);
    return k;
  },
  shine() { const k = new Clay(); k.paint('#FFFFFF', GLOW).fine(); for (const [x, y, l] of [[-0.9, 1.15, 0.7], [-0.62, 1.0, 1.1], [0.75, 1.5, 0.6]]) k.at(x, y, 0.05, 0, 0, -0.6).box(0, -l / 2, 0, 0.07, l, 0.02).home(); return k.fine(false); },
  cannon() { const k = new Clay(); k.paint('#3E63D8').tube(0, 0.26, 0.3, 0, 0.74, -0.34, 0.17, 0.2, 11).ball(0, 0.26, 0.3, 0.17, 0.17, 0.17, 9, 6).paint('#FFD33D').tube(0, 0.66, -0.24, 0, 0.775, -0.39, 0.225, 0.225, 11).paint(INK).fine().tube(0, 0.78, -0.395, 0, 0.785, -0.4, 0.17, 0.17, 10).fine(false); wheels(k, 0.24, 0.22, 0.08, 0.22); return k; },
  cross() { const k = new Clay(); k.paint('#FFFFFF').tube(0, 1.6, -0.06, 0, 1.6, 0.06, 0.56, 0.56, 14).paint('#3A3550'); for (const s of [-1, 1]) k.at(0, 1.6, 0.05, 0, 0, s * 0.785).box(0, -0.36, 0, 0.13, 0.72, 0.1).home(); return k; },
  ad() { const k = new Clay(); k.paint('#FFFFFF').box(0, 0.3, 0, 9.4, 4.2, 0.12).paint('#FF4DA6').box(0, 0.42, 0.04, 9.1, 3.95, 0.1); return k; },
});
function crate(k, c, d) { k.paint(c).box(0, 0.02, 0, 1.36, 0.98, 1.06).paint(d); for (const y of [0, 0.86]) k.box(0, y, 0, 1.46, 0.16, 1.16); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * 0.66, 0.08, t * 0.52, 0.16, 0.86, 0.14); k.fine().at(0, 0.51, 0.545, 0, 0, 0.75).box(0, -0.5, 0, 0.13, 1.0, 0.04).home().fine(false); }
function car(c, van) {
  const k = new Clay();
  k.paint(c).box(0, 0.28, 0, 1.9, 0.62, 3.7, 0.97, 0.98);
  if (van) k.box(0, 0.88, 0.35, 1.84, 0.92, 2.9, 0.94, 0.98).paint('#2A3A5E').box(0, 0.98, -1.12, 1.5, 0.55, 0.08); else k.box(0, 0.88, 0.15, 1.72, 0.62, 1.9, 0.82, 0.7).paint('#2A3A5E').fine().box(0, 0.94, 0.15, 1.76, 0.4, 1.3, 0.84, 0.8).box(0, 0.94, 0.15, 1.3, 0.42, 1.94, 0.84, 0.74).fine(false);
  k.paint(G2).box(0, 0.24, -1.86, 1.86, 0.2, 0.16).box(0, 0.24, 1.86, 1.86, 0.2, 0.16).paint('#D9112C', GLOW); for (const s of [-1, 1]) k.box(s * 0.68, 0.56, 1.84, 0.32, 0.16, 0.08); k.paint(INK).fine().ball(0.3, 0.92, -1.3, 0.3, 0.05, 0.4, 7, 4).fine(false);
  wheels(k, 0.86, 0.3, -1.15, 0.32); wheels(k, 0.86, 0.3, 1.15, 0.32);
  return k;
}

// ---- In the air, and at your heels

Object.assign(M, {
  a_grenade() { const k = new Clay(); k.paint('#4E7A3A').ball(0, 0, 0, 0.17, 0.2, 0.17, 8, 6).paint(G2).box(0, 0.16, 0, 0.12, 0.1, 0.12); return k; },
  a_bit() { const k = new Clay(); k.paint('#FFB02E').ball(0, 0, 0, 0.11, 0.11, 0.11, 7, 5); return k; },
  a_bomb() { const k = new Clay(); k.paint('#2B2438').ball(0, 0, 0, 0.17, 0.17, 0.17, 8, 6).paint('#FF4D6D', GLOW).ball(0, 0.17, 0, 0.06); return k; },
  a_pipe() { const k = new Clay(); k.paint('#B87333').tube(-0.24, 0.09, 0, 0.24, 0.09, 0, 0.09, 0.09, 8).paint('#8A5226').tube(-0.28, 0.09, 0, -0.2, 0.09, 0, 0.115, 0.115, 8).tube(0.2, 0.09, 0, 0.28, 0.09, 0, 0.115, 0.115, 8).paint('#FF4D6D', GLOW).ball(0, 0.19, 0, 0.055); return k; },
  a_tar() { const k = new Clay(); k.paint('#2B2036').ball(0, 0, 0, 0.24, 0.2, 0.24, 8, 6); return k; },
  a_rocket() { const k = new Clay(); k.paint('#F0312B').tube(0, 0, 0.22, 0, 0, -0.14, 0.075, 0.075, 7).paint('#FFFFFF').tube(0, 0, -0.14, 0, 0, -0.34, 0.09, 0, 7).paint('#3E74FF').box(0, -0.12, 0.17, 0.03, 0.24, 0.1).box(0, -0.015, 0.17, 0.24, 0.03, 0.1); return k; },
  a_saw() { const k = new Clay(); k.on('wheel', 0, 0, 0).paint('#E4E0F0'); saw(k, 0, 0, 0, 1); return k; },
  a_ball() { const k = new Clay(); k.paint('#FF5A2A').ball(0, 0, 0, 0.2, 0.2, 0.2, 9, 6); return k; },
  a_spit() { const k = new Clay(); k.paint('#C9F03D', GLOW).ball(0, 0, 0, 0.2, 0.2, 0.2, 8, 5).ball(0, 0.12, 0.16, 0.11); return k; },
  a_cleaver() { const k = new Clay(); k.on('wheel', 0, 0, 0).paint('#6B3A1E').tube(0, -0.5, 0, 0, -0.1, 0, 0.06).paint('#DAD6E8').box(0, -0.1, -0.1, 0.07, 0.62, 0.52); return k; },
  a_anchor() { const k = new Clay(); k.paint('#6B7390').tube(0, -0.6, 0, 0, 0.6, 0, 0.11).tube(-0.3, 0.42, 0, 0.3, 0.42, 0, 0.08); for (const s of [-1, 1]) k.tube(0, -0.56, 0, s * 0.5, -0.2, 0, 0.11, 0.08).tube(s * 0.5, -0.3, 0, s * 0.5, 0.1, 0, 0.16, 0.01, 5); return k; },
  a_shell() { const k = new Clay(); k.paint('#8A7A3A').tube(0, 0, 0.3, 0, 0, -0.15, 0.15, 0.15, 8).paint('#D9112C').tube(0, 0, -0.15, 0, 0, -0.42, 0.15, 0, 8); return k; },
  a_tyre() { const k = new Clay(); k.paint('#2B2438').spin(0, -0.14, 0, [[0.26, 0], [0.42, 0], [0.48, 0.14], [0.42, 0.28], [0.26, 0.28], [0.24, 0.14], [0.26, 0]], 11); return k; },
  a_ticket() { const k = new Clay(); k.on('wheel', 0, 0, 0).paint('#FFF6D6').box(0, -0.2, 0, 0.62, 0.36, 0.05).paint('#D9112C').fine().box(0, -0.06, 0, 0.4, 0.08, 0.07).fine(false); return k; },
  a_rock() { const k = new Clay(); k.paint('#8C86A6').ball(0, 0, 0, 0.36, 0.3, 0.33, 6, 4); return k; },
  a_fire() { const k = new Clay(); k.paint('#FF7A1F', GLOW).ball(0, 0, 0, 0.3, 0.3, 0.3, 7, 5); return k; },
  a_man() { const k = jumper({ skin: SKIN[4], arms: 'up' }); cape(k, '#3E63D8', '#FFD33D', 0.7); return k; },
  a_daredevil() { const k = jumper({ skin: DEAD[0], arms: 'up', eyes: '#FFF27A', top: '#7B4DFF', sleeves: '#7B4DFF', wide: 1.25, belly: 0.8 }); mouth(k, '#3A0F26', 0.42, 0.26); cape(k, '#F0312B', '#FFD33D', 0.75); return k; },
  a_stilts() { return M.stilts(); },
  a_cabin() { const k = new Clay(); return gondola(k, 0, 0.45, 0, CABINS[0]); },
  a_knife() { const k = new Clay(); k.paint('#E8E4F2').plate([[-0.05, -0.1], [0.07, -0.1], [0.07, 0.3], [-0.05, 0.56]], 0, 0.03).paint('#6B3A1E').box(0.01, -0.42, 0, 0.09, 0.32, 0.06).paint('#FFD33D').box(0.01, -0.12, 0, 0.2, 0.05, 0.08); return k; },
  a_tarot() { const k = new Clay(); k.paint('#FFD33D').box(0, -0.3, 0, 0.42, 0.6, 0.04).paint('#6A2C91').box(0, -0.265, 0, 0.35, 0.53, 0.05).paint('#FFD33D', GLOW).fine(); for (const s of [-1, 1]) k.at(0, 0, s * 0.03, 0, s > 0 ? 0 : Math.PI).plate(star(0, 0.02, 0.14), 0, 0.02).home(); return k.fine(false); },
  a_ace() { const k = new Clay(); k.paint('#FFFFFF').box(0, -0.02, 0, 0.26, 0.04, 0.36).paint('#F0312B').fine().at(0, 0.03, 0, 0, 0.785).box(0, 0, 0, 0.1, 0.01, 0.1).home(); return k.fine(false); },
  a_hoop() { const k = new Clay(); for (let i = 0; i < 20; i++) { const a = i * 0.3142, b = a + 0.3142; k.paint(i % 2 ? '#F7F2DF' : '#F0312B').tube(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), 0.045, 0.045, 6, 1, false); if (i % 2) k.paint('#FF8A2A', GLOW).tube(Math.cos(a), 0.02, Math.sin(a), Math.cos(a) * 1.06, 0.3, Math.sin(a) * 1.06, 0.07, 0.005, 5); } return k; },
  gondola() { const k = new Clay(); return gondola(k, 0, 0, 0, 'tint'); },
  rabbit() {
    const k = new Clay();
    k.paint('#FFFFFF').ball(0, 0.24, 0.06, 0.17, 0.18, 0.24, 9, 6).ball(0, 0.42, -0.18, 0.135, 0.13, 0.14, 8, 6).ball(0, 0.26, 0.31, 0.08, 0.08, 0.08, 6, 4); for (const s of [-1, 1]) { k.paint('#FFFFFF').ball(s * 0.09, 0.06, 0.1, 0.07, 0.06, 0.15, 6, 4).ball(s * 0.07, 0.05, -0.16, 0.05, 0.05, 0.08, 6, 4).at(s * 0.06, 0.5, -0.14, 0.25, 0, s * -0.16).tube(0, 0, 0, 0, 0.3, 0, 0.045, 0.03, 6).paint('#FF8FB1').fine().box(0, 0.05, -0.04, 0.035, 0.19, 0.015).home().fine(false); }
    k.fine().paint('#D9112C'); for (const s of [-1, 1]) k.ball(s * 0.07, 0.45, -0.29, 0.022, 0.028, 0.02, 5, 4); k.paint('#FF8FB1').ball(0, 0.405, -0.315, 0.025, 0.02, 0.02, 5, 4);
    return k.fine(false);
  },
  a_mine() { return M.mine(); },
  a_roller() { const k = new Clay(); k.on('wheel', 0, 0.75, -1.3).paint('#8C86A6').tube(-1.25, 0.75, -1.3, 1.25, 0.75, -1.3, 0.75, 0.75, 14).paint('#6B6478').fine(); for (let i = 0; i < 6; i++) k.box(0, 0.7 + Math.sin(i * 1.047) * 0.745, -1.3 + Math.cos(i * 1.047) * 0.745, 2.52, 0.09, 0.09); k.fine(false).on('body').paint('#FFC21F').box(0, 0.6, 0.5, 1.5, 0.9, 1.8, 0.95).box(0, 1.5, 0.9, 1.3, 0.12, 1.1).paint(G1); for (const s of [-1, 1]) k.tube(s * 0.55, 1.5, 1.3, s * 0.55, 2.3, 1.3, 0.05).tube(s * 0.55, 1.5, 0.5, s * 0.55, 2.3, 0.5, 0.05); k.paint('#FFC21F').box(0, 2.3, 0.9, 1.4, 0.12, 1.2); wheels(k, 0.85, 0.5, 1.1, 0.5); return k; },
  a_bike() { const k = new Clay(); for (const z of [-0.62, 0.62]) k.on('body').paint('#2B2438').tube(-0.08, 0.32, z, 0.08, 0.32, z, 0.32, 0.32, 11).paint('#DAD6E8').fine().tube(-0.09, 0.32, z, 0.09, 0.32, z, 0.17, 0.17, 8).fine(false); k.paint('#F0312B').box(0, 0.42, 0, 0.3, 0.3, 1.0, 0.8).paint('#2B2438').box(0, 0.7, 0.28, 0.28, 0.1, 0.6).paint('#DAD6E8').tube(0, 0.4, -0.6, 0, 0.95, -0.42, 0.045).tube(-0.3, 0.98, -0.4, 0.3, 0.98, -0.4, 0.035).tube(0.18, 0.3, 0.2, 0.2, 0.34, 0.85, 0.07); return k; },
  drone() { const k = new Clay(); k.paint('#3B3550').box(0, 0, 0, 0.3, 0.13, 0.34, 0.8).paint('#3DDC84', GLOW).ball(0, 0.03, -0.18, 0.05).paint('#8C86A6'); for (const s of [-1, 1]) for (const t of [-1, 1]) k.tube(0, 0.08, 0, s * 0.26, 0.11, t * 0.26, 0.026, 0.02, 4); for (const s of [-1, 1]) for (const t of [-1, 1]) k.fine().paint('#DDF7FF').tube(s * 0.26, 0.14, t * 0.26, s * 0.26, 0.155, t * 0.26, 0.16, 0.16, 8).fine(false); return k; },
  pup() { return hound('#D9964A', '#8A5226', INK, false); },
  bee() { const k = new Clay(); k.paint('#FFD33D').ball(0, 0, 0.02, 0.12, 0.11, 0.16, 7, 5).paint(INK).tube(0, 0, 0.02, 0, 0, 0.08, 0.125, 0.12, 7).ball(0, 0.02, -0.15, 0.07, 0.07, 0.06, 6, 4).fine(); k.on('flap', -0.05, 0.08, 0).paint('#FFFFFF').ball(-0.16, 0.12, 0.02, 0.13, 0.02, 0.08, 6, 4); k.on('top', 0, 0, 0); k.on('body').ball(0.16, 0.14, 0.02, 0.12, 0.02, 0.08, 6, 4); return k.fine(false); },
});

// ---- Along the road

Object.assign(M, {
  house0: () => house('#FFD9A0', '#D9543D'), house1: () => house('#BFE3D0', '#7A5BB5'), house2: () => house('#F7B7C4', '#3E74A8'),
  tree() { const k = new Clay(); k.paint('#8A5A3A').tube(0, 0, 0, 0, 1.3, 0, 0.2, 0.15, 6).paint('#4FB35A').ball(0, 2.2, 0, 1.15, 1.1, 1.15, 8, 6).paint('#6FCB6B').ball(-0.45, 2.75, 0.2, 0.75, 0.7, 0.75, 7, 5).ball(0.6, 2.45, -0.1, 0.65, 0.6, 0.65, 7, 5); return k; },
  bush() { const k = new Clay(); k.paint('#3F9E58').ball(0, 0.4, 0, 0.7, 0.55, 0.6, 8, 5).paint('#5FBF63').ball(0.5, 0.32, 0.1, 0.5, 0.42, 0.45, 7, 4); return k; },
  fence() { const k = new Clay(); k.paint('#FFFFFF').box(0, 0.3, 0, 0.07, 0.1, 3).box(0, 0.62, 0, 0.07, 0.1, 3); for (let i = 0; i < 6; i++) k.box(0.04, 0, -1.25 + i * 0.5, 0.09, 0.92, 0.26, 1, 0.5); return k; },
  mailbox() { const k = new Clay(); k.paint('#8A5A3A').box(0, 0, 0, 0.12, 0.85, 0.12).paint('#3E74FF').box(0, 0.85, 0, 0.34, 0.24, 0.55).tube(0, 1.09, -0.275, 0, 1.09, 0.275, 0.17, 0.17, 8).paint('#F0312B').box(0.2, 1.05, 0, 0.05, 0.3, 0.12); return k; },
  lamp() { const k = new Clay(); k.paint('#4A4560').tube(0, 0, 0, 0, 3.7, 0, 0.09, 0.06, 6).tube(0, 3.65, 0, -0.9, 3.85, 0, 0.05, 0.05, 5).paint('#FFF3B0', GLOW).ball(-0.95, 3.75, 0, 0.24, 0.12, 0.2, 7, 4); return k; },
  board() { const k = new Clay(); k.paint('#6B4F35'); for (const x of [-1.5, 1.5]) k.box(x, 0, -0.1, 0.2, 2.2, 0.2); k.paint('#2B2140').box(0, 1.5, 0, 4.7, 2.5, 0.2); return k; },
  stack() { const k = new Clay(); [['#D9543D', 0, 0, 0], ['#3E74A8', 0, 2.1, 0.15], ['#E8B53D', 2.7, 0, 0], ['#3DAF6B', 2.55, 2.1, -0.1]].forEach(([c, x, y, r]) => { k.at(x, y, 0, 0, r).paint(c).box(0, 0, 0, 2.4, 2.05, 5).shade(0.7).paint(INK).fine(); for (let i = 0; i < 5; i++) k.box(-0.9 + i * 0.45, 0.15, 2.52, 0.06, 1.75, 0.04); k.fine(false).home(); }); return k; },
  crane() { const k = new Clay(); k.paint('#E8702B'); for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) k.box(x, 0, z, 0.4, 7.5, 0.4); k.box(0, 7.4, 0, 4, 0.7, 4).box(-3.5, 8.0, 0, 11, 0.6, 0.8).paint('#F7F2DF').box(0.6, 8.1, 0, 1.5, 1.3, 1.5).paint('#4A4560').tube(-7, 8, 0, -7, 5, 0, 0.05, 0.05, 4).box(-7, 4.4, 0, 0.9, 0.6, 0.6); return k; },
  bollard() { const k = new Clay(); k.paint('#3B3550').spin(0, 0, 0, [[0.3, 0], [0.24, 0.1], [0.2, 0.5], [0.34, 0.62], [0.3, 0.78], [0, 0.82]], 9); return k; },
  boat() { const k = new Clay(); k.paint('#D9543D').box(0, -0.2, 0, 2.6, 1.1, 6.4, 1.15, 1.1).paint('#F7F2DF').box(0, 0.9, 1, 2, 1.3, 2.4, 0.92).paint('#2A3A5E').box(0, 1.4, -0.18, 1.5, 0.5, 0.1).paint('#3B3550').tube(0, 2.2, 1.6, 0, 3.2, 1.6, 0.28, 0.24, 8); return k; },
  pile() { const k = new Clay(); for (const [x, y, z, r] of [[-0.6, 0, 0, 0.1], [0.75, 0, 0.1, -0.15], [0.05, 1, 0, 0.3]]) { k.at(x, y, z, 0, r); crate(k, '#D08A4A', '#A8623A'); k.home(); } return k; },
  pine() { const k = new Clay(); k.paint('#6B4F35').tube(0, 0, 0, 0, 0.8, 0, 0.18, 0.15, 6).paint('#2F6B62').tube(0, 0.6, 0, 0, 2, 0, 1.15, 0.45, 8).tube(0, 1.6, 0, 0, 2.9, 0, 0.9, 0.3, 8).tube(0, 2.5, 0, 0, 3.8, 0, 0.62, 0, 8).paint('#F2F7FF').tube(0, 1.45, 0, 0, 2.02, 0, 0.7, 0.44, 8).tube(0, 2.42, 0, 0, 2.93, 0, 0.5, 0.29, 8).tube(0, 3.3, 0, 0, 3.84, 0, 0.27, 0, 8); return k; },
  cabin() { const k = new Clay(); k.paint('#8A5A3A').box(0, 0, 0, 3.6, 1.9, 3.2).paint('#6B4028').fine(); for (let i = 0; i < 4; i++) k.box(0, 0.3 + i * 0.45, 0, 3.64, 0.07, 3.24); k.fine(false).paint('#F2F7FF').at(0, 1.85, 0).plate([[-2.2, 0], [2.2, 0], [0.2, 1.7], [-0.2, 1.7]], 0, 3.9).home().paint('#FFD87A', GLOW).box(-0.9, 0.8, 1.6, 0.7, 0.7, 0.08).box(0.9, 0.8, 1.6, 0.7, 0.7, 0.08).paint('#4A2C1D').box(0, 0, 1.6, 0.75, 1.35, 0.08); return k; },
  snowman() { const k = new Clay(); k.paint('#F7FBFF').ball(0, 0.5, 0, 0.62, 0.56, 0.62, 9, 6).ball(0, 1.25, 0, 0.45, 0.42, 0.45, 9, 6).ball(0, 1.82, 0, 0.32, 0.31, 0.32, 8, 6).paint('#FF8A3D').tube(0, 1.82, 0.28, 0, 1.8, 0.66, 0.07, 0, 5).paint(INK).fine(); for (const s of [-1, 1]) k.ball(s * 0.11, 1.9, 0.28, 0.04); k.fine(false).tube(0, 2.05, 0, 0, 2.1, 0, 0.42, 0.42, 9).tube(0, 2.1, 0, 0, 2.5, 0, 0.27, 0.27, 8).paint('#F0312B').tube(0, 1.5, 0, 0, 1.62, 0, 0.34, 0.32, 8); return k; },
  rock() { const k = new Clay(); k.paint('#7C86B5').ball(0, 0.35, 0, 1, 0.75, 0.85, 6, 4).paint('#F2F7FF').ball(-0.05, 0.62, 0, 0.78, 0.52, 0.68, 6, 4, 0, 0.6); return k; },
  tent0: () => tent('#E8323C', '#FFF6E4'), tent1: () => tent('#3E74D8', '#FFE08A'), tent2: () => tent('#2FA37C', '#FFF6E4'),
  stall0: () => stall('#E8323C', '#FFF6E4', '#FFC21F'), stall1: () => stall('#7B4DFF', '#FFE08A', '#FF6FB5'),
  helter() { // a helter-skelter: up on the inside, down on the outside
    const k = new Clay();
    strips(k, 0, 0, 0, [[1.35, 0], [1.2, 2.2], [1.02, 4.4]], 12, ['#F0312B', '#FFF6E4']);
    k.paint('#FFC21F'); let was; for (let i = 0; i <= 26; i++) { const a = i * 0.56, h = 4 - i * 0.145, r = 1.24 + (1 - h / 4.4) * 0.4, at = [Math.cos(a) * r, h, Math.sin(a) * r]; if (was) k.tube(...was, ...at, 0.24, 0.24, 6, 0.4, false); was = at; }
    k.paint('#8A5A3A').tube(0, 4.35, 0, 0, 4.5, 0, 1.3, 1.3, 12).paint('#FFF6E4'); for (let i = 0; i < 6; i++) k.tube(Math.cos(i * 1.047) * 1.1, 4.5, Math.sin(i * 1.047) * 1.1, Math.cos(i * 1.047) * 1.1, 5.2, Math.sin(i * 1.047) * 1.1, 0.05, 0.05, 5);
    strips(k, 0, 5.15, 0, [[1.45, 0], [0.5, 0.95], [0.04, 1.7]], 12, ['#3E74D8', '#FFE08A']); k.paint('#FFD33D').ball(0, 6.95, 0, 0.16, 0.16, 0.16, 8, 5);
    return k;
  },
  carousel() {
    const k = new Clay();
    k.paint('#FFF6E4').tube(0, 0, 0, 0, 0.3, 0, 2.5, 2.4, 18).paint('#FFC21F').tube(0, 0.3, 0, 0, 2.7, 0, 0.42, 0.42, 10);
    for (let i = 0; i < 6; i++) { const a = i * 1.047, h = i % 2 ? 0.95 : 0.7, c = Math.cos(a) * 1.8, d = Math.sin(a) * 1.8; k.home().paint('#FFD33D').tube(c, 0.3, d, c, 2.7, d, 0.035, 0.035, 5).at(c, h, d, 0, -a).paint(['#FFFFFF', '#FF8FB1', '#8FD0FF'][i % 3]).tube(0, 0.16, -0.3, 0, 0.16, 0.32, 0.17, 0.16, 8).tube(0, 0.22, -0.3, 0, 0.62, -0.5, 0.11, 0.09, 7).tube(0, 0.62, -0.46, 0, 0.5, -0.74, 0.09, 0.06, 6); for (const [x, z, r] of [[-0.09, -0.26, 0.5], [0.09, -0.26, 0.1], [-0.09, 0.28, -0.2], [0.09, 0.28, -0.5]]) k.tube(x, 0.08, z, x, -0.24, z - r * 0.4, 0.045, 0.035, 5); k.paint('#D9112C').box(0, 0.3, 0, 0.26, 0.07, 0.26); }
    k.home(); strips(k, 0, 2.6, 0, [[2.7, -0.28], [2.75, 0.05], [1.4, 0.85], [0.06, 1.4]], 18, ['#E8323C', '#FFF6E4']); k.paint('#FFE9A0', GLOW); for (let i = 0; i < 18; i++) k.ball(Math.cos(i * 0.349) * 2.76, 2.5, Math.sin(i * 0.349) * 2.76, 0.08, 0.08, 0.08, 6, 4); k.paint('#FFD33D').ball(0, 4.1, 0, 0.16, 0.16, 0.16, 7, 5);
    return k;
  },
  coaster() { // one hill of it. They join up.
    const k = new Clay(), at = (z) => 3.3 + Math.cos((z / 24) * 6.2832) * -1.9;
    for (let i = 0; i < 12; i++) { const z = -12 + i * 2, a = at(z), b = at(z + 2); k.paint('#F0312B'); for (const s of [-1, 1]) k.tube(s * 0.45, a, z, s * 0.45, b, z + 2, 0.07, 0.07, 5, 1, false); k.paint('#FFF6E4').tube(0, a - 0.22, z, 0, b - 0.22, z + 2, 0.1, 0.1, 5, 1, false).tube(-0.45, a, z, 0.45, a, z, 0.05, 0.05, 4); if (i % 2 === 0) { k.tube(-0.9, 0, z, 0, a - 0.2, z, 0.08, 0.07, 5).tube(0.9, 0, z, 0, a - 0.2, z, 0.08, 0.07, 5); if (a > 2.4) k.tube(-0.5, a * 0.42, z, 0.5, a * 0.42, z, 0.05, 0.05, 4); } }
    return k;
  },
  cart() { const k = new Clay(); k.paint('tint').box(0, 0.12, 0, 0.9, 0.5, 1.4, 1.08, 1.02).paint('#FFD33D').box(0, 0.5, 0, 1.0, 0.1, 1.5).paint('#2B2438').box(0, 0, 0, 0.8, 0.14, 1.2); for (const z of [-0.34, 0.32]) { k.paint(DEAD[z > 0 ? 1 : 0]).ball(0, 0.92, z, 0.2, 0.2, 0.2, 8, 5).tube(-0.16, 0.66, z, -0.34, 1.2, z - 0.06, 0.06, 0.05, 5).tube(0.16, 0.66, z, 0.34, 1.2, z - 0.06, 0.06, 0.05, 5).paint('#3E74FF').tube(0, 0.5, z, 0, 0.78, z, 0.2, 0.15, 7).paint('#FFF27A', GLOW).fine(); for (const s of [-1, 1]) k.ball(s * 0.08, 0.95, z - 0.18, 0.045, 0.045, 0.03, 5, 4); k.fine(false); } return k; },
  teacup() { const k = new Clay(); k.paint('#FFF6E4').spin(0, 0, 0, [[0, 0], [1.1, 0.02], [1.5, 0.2]], 14).paint('#8FD0FF').spin(0, 0.14, 0, [[0.5, 0], [0.95, 0.25], [1.15, 0.7], [1.2, 1.1], [1.08, 1.1], [0.9, 0.5]], 14).paint('#FF6FB5').fine().tube(0, 0.78, 0, 0, 0.95, 0, 1.19, 1.21, 14, 1, false).fine(false).paint('#8FD0FF'); hoop(k, 1.28, 0.72, 0, 0.3, 0.085, -0.3, 0.3, 8); k.paint('#FFD33D').tube(0, 0.5, 0, 0, 1.2, 0, 0.06, 0.06, 6).tube(0, 1.18, 0, 0, 1.24, 0, 0.34, 0.34, 10); return k; },
  balloons() { const k = new Clay(); k.paint('#8C86A6').box(0, 0, 0, 0.3, 0.2, 0.3); [[-0.42, 2.5, 0.1, '#F0312B'], [0.34, 2.7, 0.12, '#FFC21F'], [0, 3.25, 0, '#3E8BFF'], [-0.1, 2.3, -0.36, '#FF6FB5'], [0.5, 2.15, -0.14, '#3DBF7A'], [-0.5, 3.1, -0.1, '#9B5CFF']].forEach(([x, y, z, c]) => k.paint('#F7F2DF').tube(0, 0.2, 0, x, y - 0.35, z, 0.012, 0.012, 3, 1, false).paint(c).ball(x, y, z, 0.31, 0.37, 0.31, 9, 7).tube(x, y - 0.42, z, x, y - 0.33, z, 0.07, 0.02, 5)); return k; },
  popcorn() { const k = new Clay(); k.paint('#E8323C').box(0, 0.42, 0, 1.3, 0.7, 0.8).paint('#CFEFF7').box(0, 1.1, 0, 1.14, 0.72, 0.7).paint('#FFF0B8'); for (let i = 0; i < 9; i++) k.ball(-0.44 + (i % 5) * 0.22, 1.2 + (i > 4 ? 0.16 : 0), -0.3 + (i % 3) * 0.12, 0.15, 0.13, 0.15, 6, 4); strips(k, 0, 1.8, 0, [[0.98, -0.12], [0.98, 0.04], [0.05, 0.5]], 10, ['#E8323C', '#FFF6E4']); k.paint('#FFE08A', GLOW).box(0, 0.62, 0.42, 0.8, 0.24, 0.03); wheels(k, 0.7, 0.34, 0, 0.34); return k; },
  booth() { const k = new Clay(); k.paint('#7B4DFF').box(0, 0, 0, 1.6, 2.3, 1.5).paint('#2A1030').box(0, 1.05, 0.74, 1, 0.85, 0.06).paint('#FFD33D').box(0, 0.94, 0.84, 1.24, 0.1, 0.3).fine().paint(DEAD[0]).ball(0, 1.4, 0.78, 0.2, 0.22, 0.05, 8, 5).paint('#FFF27A', GLOW); for (const s of [-1, 1]) k.ball(s * 0.08, 1.44, 0.83, 0.045, 0.045, 0.02, 5, 4); k.fine(false); strips(k, 0, 2.3, 0, [[1.3, -0.06], [1.3, 0.1], [0.06, 0.95]], 12, ['#E8323C', '#FFF6E4']); k.paint('#FFE9A0', GLOW); for (let i = 0; i < 5; i++) k.ball(-0.6 + i * 0.3, 2.08, 0.79, 0.065, 0.065, 0.05, 6, 4); return k; },
  bulbs() { // a pole, and lights all the way to the next one
    const k = new Clay();
    k.paint('#4A4560').tube(0, 0, 0, 0, 3.5, 0, 0.075, 0.05, 6).paint('#FFD33D').ball(0, 3.56, 0, 0.11, 0.11, 0.11, 7, 5);
    const at = (i) => [3.42 - Math.sin((i / 8) * Math.PI) * 0.75, -i]; k.paint('#4A4560'); for (let i = 0; i < 8; i++) { const [a, z] = at(i), [b, y] = at(i + 1); k.tube(0, a, z, 0, b, y, 0.02, 0.02, 3, 1, false); }
    for (let i = 1; i < 8; i++) { const [a, z] = at(i); k.paint(['#FFE45C', '#FF6FB5', '#7FE8FF', '#FFB04C'][i % 4], GLOW).ball(0, a - 0.12, z, 0.1, 0.13, 0.1, 6, 4); }
    return k;
  },
  frame() { // the Big Wheel used to be here
    const k = new Clay();
    k.paint('#E8EDF7'); for (const x of [-1, 1]) k.tube(x * 1.1, 0, -2.6, x * 0.8, 6.2, 0, 0.2, 0.16, 6).tube(x * 1.1, 0, 2.6, x * 0.8, 6.2, 0, 0.2, 0.16, 6).tube(x * 1, 2.4, -1.6, x * 1, 2.4, 1.6, 0.11, 0.11, 5);
    k.paint('#8C86A6').tube(-1.1, 6.2, 0, -0.2, 6.2, 0, 0.26, 0.24, 9).tube(1.1, 6.2, 0, 0.5, 6.15, 0, 0.26, 0.2, 9).paint('#FFD33D').box(0, 0, 0, 2.9, 0.35, 6).paint('#FFFFFF').box(0, 1.15, 3, 1.7, 0.85, 0.1).paint('#F0312B').fine().box(0, 1.68, 3.07, 1.3, 0.14, 0.02).box(0, 1.36, 3.07, 1, 0.14, 0.02).fine(false);
    return k;
  },
  sign() { const k = new Clay(); k.paint('#8C86A6').tube(0, 0, 0, 0, 1.9, 0, 0.05, 0.05, 5).paint('#FFD33D').at(0, 2.1, 0.02, 0, 0, 0.785).box(0, -0.45, 0, 0.9, 0.9, 0.06).home().paint(INK).fine().box(0, 1.92, 0.08, 0.1, 0.42, 0.03).box(0, 1.75, 0.08, 0.1, 0.1, 0.03).fine(false); return k; },
  home() { const k = new Clay(); k.paint('#6E7390').box(0, 0, 0, 14, 5.6, 1).paint('#8A90AD').box(0, 5.4, 0, 14.6, 0.6, 1.4).paint('#3DDC84', GLOW).box(0, 0, 0.5, 5.4, 4.2, 0.1).paint('#FFFFFF').box(0, 4.4, 0.52, 5.8, 0.24, 0.2); return k; },
});
function tent(c, d) {
  const k = new Clay();
  strips(k, 0, 0, 0, [[3, 0], [3, 1.9], [3.3, 1.85], [1.6, 3.2], [0.12, 4.5]], 16, [c, d]);
  k.paint('#2A1030').at(0, 0, 2.93).plate([[-0.75, 0], [0.75, 0], [0, 1.9]], 0, 0.14).home().paint('#8A5A3A').tube(0, 4.4, 0, 0, 5.3, 0, 0.06, 0.05, 5).paint('#FFD33D').plate([[0, 4.75], [0.95, 5], [0, 5.25]], 0, 0.05);
  return k;
}
/** A counter, a roof, and prizes that nobody ever wins. The good side is towards z. */
function stall(c, d, e) {
  const k = new Clay();
  k.paint('#8A5A3A').box(0, 0, 0.7, 3.4, 0.95, 0.5).paint(e).box(0, 0.95, 0.74, 3.6, 0.12, 0.7).paint('#5A3A6E').box(0, 0, -0.9, 3.4, 2.6, 0.2).paint('#8A5A3A'); for (const x of [-1.6, 1.6]) k.box(x, 0, 0.8, 0.14, 2.55, 0.14);
  for (let i = 0; i < 8; i++) k.paint(i % 2 ? d : c).at(-1.575 + i * 0.45, 2.55, 0.1, 0.24).box(0, 0, 0, 0.45, 0.1, 2.5).box(0, -0.24, 1.22, 0.45, 0.28, 0.06).home();
  // A shelf of bears
  [['#FFB02E', -1.1], ['#8FD0FF', -0.35], ['#FF8FB1', 0.4], ['#9BE0A0', 1.1]].forEach(([p, x]) => { k.paint(p).ball(x, 1.55, -0.62, 0.22, 0.26, 0.18, 7, 5).ball(x, 1.92, -0.62, 0.19, 0.18, 0.17, 7, 5); for (const s of [-1, 1]) k.ball(x + s * 0.14, 2.08, -0.62, 0.07, 0.07, 0.05, 5, 4); });
  k.paint('#8A5A3A').box(0, 1.22, -0.64, 3, 0.07, 0.4).paint('#FFE9A0', GLOW); for (let i = 0; i < 7; i++) k.ball(-1.5 + i * 0.5, 2.06, 1.32, 0.075, 0.075, 0.075, 6, 4);
  return k;
}
function house(c, d) {
  const k = new Clay();
  k.paint(c).box(0, 0, 0, 4.4, 2.6, 4.2).paint(d).at(0, 2.55, 0).plate([[-2.7, 0], [2.7, 0], [0, 1.9]], 0, 4.7).home();
  k.paint('#FFFFFF').box(-1.2, 1.0, 2.08, 0.95, 1.0, 0.08).box(1.2, 1.0, 2.08, 0.95, 1.0, 0.08).paint('#8FD0FF').box(-1.2, 1.1, 2.1, 0.75, 0.8, 0.08).box(1.2, 1.1, 2.1, 0.75, 0.8, 0.08).paint(d).box(0, 0, 2.1, 0.8, 1.6, 0.1).paint('#B5543D').box(1.4, 3.4, -0.6, 0.6, 1.5, 0.6);
  return k;
}

for (const id in TRINKETS) M['r_' + id] = () => { const k = new Clay(); TRINKETS[id](k); return k; };
for (const id in STANDS) M['e_' + id] = () => { const k = new Clay(); STANDS[id](k); return k; };
for (const id in PIECES) M['p_' + id] = () => { const k = new Clay(); k.at(0, 0.5, 0, 0, 0, 0, 3); PIECES[id](k, -0.2, 0); k.home(); return k; };
for (const id in YARD) M['y_' + id] = () => { const k = new Clay(); YARD[id](k); return k; };

/** Makes one. 'bar:5' is a bar of five wide, and 'gun_smg+bell' has a bell on it. Throws when there is no such thing, because that is a typing mistake. */
export function model(name, fine = 1) {
  const [whole, size] = name.split(':'), [what, ...parts] = whole.split('+');
  if (!M[what]) throw new Error('no model called ' + name);
  Clay.fine = fine;
  const k = M[what](Number(size) || 1);
  // A hundred people carry these, so from afar they are as simple as they can be.
  if (parts.length) { if (fine < 1) k.q = 0.4; k.on('body').at(0, 0.645, -0.36); for (const p of parts) PIECES[p]?.(k.fine(false), ...END[what.slice(4)]); }
  const m = k.home().bake({ pane: { line: 0, shadow: 0 }, ad: { shadow: 0 }, shield: { shadow: 0 } }[what]);
  Clay.fine = 1;
  return m;
}
export const MODELS = Object.keys(M);
export const FOLKS = FOLK.length;
