// As Advertised: the game from the fake ads, only this one exists. This is just the front door, with what the front page
// needs to know. The game itself lives in horde/, and is only fetched when somebody opens it.
import { store, api, signedIn } from './store.js';
import { COLORS, drawComet } from './art.js';
import { parseCode, randomCode } from './generate.js';
import { h, toast, act } from './ui.js';

const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}m` : n >= 9950 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const num = (n) => Math.round(n).toLocaleString('en-GB');

/** The card on the front page: a crowd on its way to the wrong gate. */
function drawCard(c, color) {
  const S = 354, g = c.getContext('2d'), ink = '#1C1033';
  c.width = c.height = S;
  g.scale(S / 118, S / 118);
  const quad = (fill, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  g.fillStyle = '#8ED1F5'; g.fillRect(0, 0, 118, 40);
  g.fillStyle = '#74C463'; g.fillRect(0, 38, 118, 80);
  for (const [x, r] of [[10, 9], [25, 6], [96, 7], [110, 10]]) { g.beginPath(); g.arc(x, 38, r, 0, 7); g.fillStyle = '#4C9E5A'; g.fill(); }
  quad('#565070', [47, 38], [71, 38], [124, 118], [-6, 118]);
  quad('#F7F2DF', [57.6, 44], [60.4, 44], [60.8, 51], [57.2, 51]);
  quad('#F7F2DF', [56.4, 92], [61.6, 92], [62.4, 110], [55.6, 110]);
  // What they should be shooting at
  for (const [x, y, r] of [[52, 40, 3.4], [59, 39, 3.6], [66, 40.5, 3.4], [55.500, 43.500, 3.8], [63, 44, 3.8]]) drawComet(g, x, y, '#7FBF5A', ink, { r, look: 1.6, mood: 'cross' });
  const gate = (x, w, top, bottom, fill, text) => {
    g.globalAlpha = 0.82; quad(fill, [x, top], [x + w, top], [x + w, bottom], [x, bottom]); g.globalAlpha = 1;
    g.fillStyle = ink; g.fillRect(x - 2.4, top - 3, 3.4, bottom - top + 5); g.fillRect(x + w - 1, top - 3, 3.4, bottom - top + 5); g.fillRect(x - 2.4, top - 4, w + 4.800, 4);
    g.font = '17px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4.5; g.strokeStyle = ink; g.strokeText(text, x + w / 2, (top + bottom) / 2 + 1); g.fillStyle = '#fff'; g.fillText(text, x + w / 2, (top + bottom) / 2 + 1);
  };
  gate(20, 37, 50, 76, '#3E8BFF', '+5');
  gate(61, 37, 50, 76, '#FF4B5C', '\u221210');
  for (const [x, y] of [[68, 84], [81, 85], [94, 86], [62, 94], [75, 95], [88, 96], [101, 97], [70, 106], [84, 107], [97, 108]]) drawComet(g, x, y, color, ink, { r: 6.6, look: -1.25, mood: 'happy' });
}

export function createHorde(kit) {
  const { go, today, color, BASE, inviteUrl } = kit;
  const day = (d = today()) => store.get('horde.day.' + d);
  const half = (s) => Boolean(s?.st && !s.books);
  const dare = (code) => act(async () => {
    const text = `Try ${code} in As Advertised. Same road, same cards, one go.`, url = `${BASE}#horde/${encodeURIComponent(code)}`;
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  });

  let game;
  const paint = () => new Promise((ok, no) => {
    if (document.querySelector('link[data-horde]')) { ok(); return; }
    const l = h('link', { rel: 'stylesheet', href: 'css/horde.css', 'data-horde': '1', onload: () => ok(), onerror: () => { l.remove(); no(new Error('no style')); } });
    document.head.append(l);
  });
  const load = () => {
    game ??= Promise.all([import('./horde/app.js'), paint()]).then(([m]) => m.createApp({ ...kit, dare }));
    game.catch(() => { game = null; });
    return game;
  };
  /** The run you're on, in a few words. */
  const at = () => store.get('horde.at');
  const code = (text, tier) => parseCode(text, tier, false);

  return {
    id: 'horde', name: 'As Advertised', short: 'Horde', start: 'Play', more: 'Play more', code, dare, surprise: randomCode,
    done: () => Boolean(day()?.result),
    begun: () => Boolean(at()) || half(day()),
    play: () => go(at() ? (half(day()) ? 'horde' : 'horde/run') : half(day()) ? 'horde/today/play' : 'horde'),
    line: () => (at() ? `Still on the road: ${at()}.` : half(day()) ? 'You\u2019re halfway up today\u2019s road.' : 'You know the ads. This one is an actual game: grow a crowd, pick the right gate, survive.'),
    finished: () => `${num(day().result.score)} points on today\u2019s road.${at() ? ` And still going: ${at()}.` : ''}`,
    counted: (d) => store.get('horde.days', []).includes(d),
    show: short,
    art: () => { const c = h('canvas', { 'aria-hidden': 'true' }); return [c, () => drawCard(c, COLORS[color()] || COLORS[0])]; },
    /** If you played today's road on another device, that was your go. */
    hear(d) {
      const mine = d.players.find((p) => p.id === store.get('me')?.id)?.horde;
      if (!mine?.done || day()) return false;
      store.set('horde.day.' + today(), { result: { score: mine.result ?? 0, elsewhere: 1 } });
      return true;
    },
    /** What was built on this phone on its own. The game needn't be open for the clubhouse to hear about it. */
    async flush() {
      const save = store.get('horde.meta'), played = store.get('horde.played', []);
      if (!signedIn() || !save) return;
      try { await api('POST', 'crew', { save, played }); } catch { return; } // next time
      store.set('horde.played', store.get('horde.played', []).filter((d) => !played.includes(d)));
    },
    page: async (id, what) => {
      const wait = setTimeout(() => kit.show(h('div.page', { role: 'status' }, h('h1', {}, 'Loading'), h('p', {}, 'The ad starts in a moment.'))), 350);
      const was = location.hash;
      let g;
      try { g = await load(); } catch (e) { console.error(e); throw new Error('As Advertised didn\u2019t load. Check your connection.'); } finally { clearTimeout(wait); }
      if (location.hash === was) await g.page(id, what);
    },
    codes: () => store.get('horde.codes', []).map((c) => { const s = store.get('horde.code.' + c), r = s?.result; return { code: c, note: r ? (r.won ? 'Won it' : `Got to stop ${r.stops}`) : half(s) ? 'Halfway' : 'Not started', num: r ? short(r.score) : '', share: dare(c) }; }),
  };
}
