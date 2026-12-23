// Spoilers! Hand-made holes hiding behind special words in free play.
// Like everything a code points at, they stay as they are once shared.
const B = (r, ...pts) => pts.map(([x, y]) => ({ k: 'bumper', x, y, r }));
const P = (x, y, r, g, orbit) => ({ k: 'planet', x, y, r, g, ...(orbit ? { orbit } : {}) });
const S = (x, y, r, g) => ({ k: 'sun', x, y, r, g });
const O = (x, y, x2, y2) => ({ k: 'worm', x, y, x2, y2, r: 14 });
const UP = [0, -100];

export const EGGS = {
  XMAS: { name: 'O Tannenbaum', theme: 'mint', fx: 'snow', par: 4, tee: UP, cup: [180, 95], star: [236, 210],
    bodies: [P(180, 545, 26, 140), ...B(13, [84, 445], [276, 445]), P(148, 440, 15, 200), P(212, 440, 15, 200), P(116, 350, 15, 200), P(244, 350, 15, 200), P(148, 260, 15, 200), P(212, 260, 15, 200), P(180, 170, 16, 220)] },
  LOVE: { name: 'Aim for the Heart', theme: 'flamingo', fx: 'hearts', par: 3, tee: UP, cup: [180, 285], star: [118, 240],
    bodies: [P(180, 540, 26, 140), ...B(14, [180, 425], [122, 372], [78, 312], [60, 245], [86, 186], [138, 172], [180, 208], [222, 172], [274, 186], [300, 245], [282, 312])] },
  PINBALL: { name: 'Tilt', theme: 'cobalt', fx: 'disco', par: 3, tee: UP, cup: [62, 100], star: [245, 330],
    bodies: [P(300, 540, 22, 130), ...B(20, [180, 180], [110, 250], [250, 250]), ...B(14, [60, 350], [180, 330], [300, 350], [120, 430], [235, 430], [180, 90])] },
  1969: { name: 'One Small Step', theme: 'night', par: 3, tee: [40, -100], cup: [262, 112], star: [160, 260],
    bodies: [P(90, 510, 52, 170), P(262, 160, 30, 190), P(70, 250, 12, 160)] },
  SOLAR: { name: "There's No Place Like Home", theme: 'cobalt', par: 3, tee: UP, cup: [180, 60], star: [60, 160],
    bodies: [P(180, 428, 13, 120, [180, 300, 260]), S(180, 300, 28, 160), P(240, 300, 10, 80, [180, 300, 700]), P(88, 300, 12, 110, [180, 300, 420]), P(180, 138, 11, 90, [180, 300, 170])] },
  NEWTON: { name: 'Not a Suggestion', theme: 'butter', par: 2, tee: UP, cup: [180, 60], star: [40, 300],
    bodies: [P(180, 545, 14, 160), P(180, 300, 60, 330)] },
  GOLF: { name: 'A Nice Normal Golf Hole', theme: 'mint', par: 1, tee: UP, cup: [180, 90], star: [180, 300], bodies: [P(180, 520, 30, 60)] },
  SMILE: { name: 'Say Cheese', theme: 'butter', par: 2, tee: UP, cup: [180, 300], star: [120, 330],
    bodies: [P(70, 540, 24, 140), P(112, 210, 26, 190), P(248, 210, 26, 190), ...B(14, [72, 352], [104, 402], [152, 430], [208, 430], [256, 402], [288, 352])] },
  DOOM: { name: 'This Is Fine', theme: 'tangerine', par: 5, tee: UP, cup: [180, 80], star: [180, 300],
    bodies: [P(180, 545, 24, 130), S(80, 430, 17, 70), S(280, 430, 17, 70), S(180, 395, 14, 60), S(50, 290, 16, 70), S(310, 290, 16, 70), S(105, 180, 16, 70), S(255, 180, 16, 70), P(180, 235, 13, 160)] },
  LAIKA: { name: 'Good Girl', theme: 'sky', fx: 'dog', par: 3, tee: UP, cup: [300, 90], star: [70, 150],
    bodies: [P(130, 480, 54, 200), P(180, 230, 30, 200), P(180, 162, 11, 90, [180, 230, 380])] },
  42: { name: "Don't Panic", theme: 'night', par: 2, tee: UP, cup: [180, 90], star: [180, 255],
    bodies: [P(180, 530, 26, 140), ...B(15, [65, 200], [65, 258], [128, 200], [128, 258], [128, 316], [226, 200], [290, 200], [290, 258], [226, 258], [226, 316], [290, 316])] },
  AUSTRALIA: { name: 'Down Under', theme: 'tangerine', par: 2, tee: [0, 100], cup: [180, 540], star: [262, 380],
    bodies: [P(180, 60, 28, 140), P(180, 300, 46, 230), ...B(16, [70, 210], [290, 210], [110, 470], [250, 470])] },
  WORMHOLE: { name: 'Wrong Door', theme: 'sky', par: 2, tee: UP, cup: [180, 80], star: [245, 285],
    bodies: [P(180, 540, 26, 140), O(60, 420, 300, 200), O(140, 400, 60, 90), O(220, 400, 60, 250), O(300, 420, 120, 170), P(180, 280, 34, 220)] },
};

const ALIASES = {
  CHRISTMAS: 'XMAS', MERRYCHRISTMAS: 'XMAS', SANTA: 'XMAS', ΧΡΙΣΤΟΥΓΕΝΝΑ: 'XMAS', HEART: 'LOVE', ILOVEYOU: 'LOVE', ΑΓΑΠΗ: 'LOVE',
  DISCO: 'PINBALL', TILT: 'PINBALL', APOLLO: '1969', APOLLO11: '1969', MOON: '1969', SOLARSYSTEM: 'SOLAR', HOME: 'SOLAR', APPLE: 'NEWTON', GRAVITY: 'NEWTON',
  SMILEY: 'SMILE', CHEESE: 'SMILE', THISISFINE: 'DOOM', DOG: 'LAIKA', DONTPANIC: '42', DOWNUNDER: 'AUSTRALIA', PORTAL: 'WORMHOLE',
};
/** The secret a seed unlocks, or null. */
export const eggFor = (seed) => (Object.hasOwn(EGGS, seed) ? seed : Object.hasOwn(ALIASES, seed) ? ALIASES[seed] : null);
export const EGG_COUNT = Object.keys(EGGS).length;
