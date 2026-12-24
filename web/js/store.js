import { API } from './config.js';

const mem = {};
export const store = {
  get(k, d = null) {
    try { const v = localStorage.getItem('cc.' + k); return v === null ? (mem[k] ?? d) : JSON.parse(v); } catch { return mem[k] ?? d; }
  },
  set(k, v) { mem[k] = v; try { localStorage.setItem('cc.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem('cc.' + k); } catch { /* private mode */ } },
};

export const online = Boolean(API);
export const signedIn = () => online && Boolean(store.get('token'));

export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`${API}/api/${path}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(store.get('token') ? { Authorization: `Bearer ${store.get('token')}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw Object.assign(new Error("Can't reach the clubhouse. Check your connection."), { offline: true }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) store.del('token');
    throw Object.assign(new Error(data.error || 'Something went wrong'), { status: res.status });
  }
  return data;
}

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Free play scores wait here too. Only your best for each code is worth sending. */
export function queueCode(code, run) {
  const q = store.get('codeQueue', {});
  const old = q[code];
  if (old && (old.score < run.score || (old.score === run.score && old.ticks <= run.ticks))) return;
  store.set('codeQueue', { ...q, [code]: run });
}
export async function flushCodes() {
  if (!signedIn()) return {};
  const done = {};
  for (const [code, run] of Object.entries(store.get('codeQueue', {}))) {
    const { shots, draw, star } = run;
    try { done[code] = await api('POST', `codes/${encodeURIComponent(code)}`, { shots, draw, star }); } catch (e) { if (e.offline || e.status === 401 || e.status >= 500) return done; }
    const q = store.get('codeQueue', {});
    if (q[code]?.ticks === run.ticks && q[code]?.score === run.score) { delete q[code]; store.set('codeQueue', q); }
  }
  return done;
}

/** Solved puzzles from the games played against the clock, by date or code. */
export const TIMED = ['room', 'words'];
export function queueTimed(game, id, run) { store.set(`${game}Queue`, { ...store.get(`${game}Queue`, {}), [id]: run }); }
/** Resolves to what the server said about each. */
export async function flushTimed(game) {
  if (!signedIn()) return {};
  const done = {};
  for (const [id, run] of Object.entries(store.get(`${game}Queue`, {}))) {
    try { done[id] = await api('POST', `${game}/${encodeURIComponent(id)}`, run); } catch (e) { if (e.offline || e.status === 401 || e.status >= 500) return done; }
    const q = store.get(`${game}Queue`, {});
    delete q[id];
    store.set(`${game}Queue`, q);
  }
  return done;
}
export const flushPuzzles = () => Promise.all(TIMED.map(flushTimed));

/** Finished rounds wait here until the server has them, so a tunnel never costs you a score. */
export async function flushRounds() {
  if (!signedIn()) return;
  const queue = store.get('queue', {});
  for (const [day, shots] of Object.entries(queue)) {
    try { await api('POST', `day/${day}`, { shots }); } catch (e) { if (e.offline || e.status === 401 || e.status >= 500) return; }
    const q = store.get('queue', {});
    delete q[day];
    store.set('queue', q);
  }
}

/**
 * Everything else waits in one outbox, in the order it happened, and leaves as soon as there is a connection.
 * send() resolves to the server's answer. It throws if the server said no, or with `offline` set if it has to wait.
 */
let posting = Promise.resolve();
const answers = new Map();
export function send(path, body, { replace = false } = {}) {
  const id = `${Date.now()}-${Math.random()}`;
  store.set('outbox', [...store.get('outbox', []).filter((x) => !(replace && x.path === path)), { id, path, body }]);
  return flushOutbox().then(() => {
    const got = answers.get(id);
    answers.delete(id);
    if (got?.error) throw got.error;
    if (!got) throw Object.assign(new Error("You're offline. It will be sent as soon as you're back."), { offline: true });
    return got.data;
  });
}
export function flushOutbox() {
  posting = posting.then(async () => {
    if (!signedIn()) return;
    for (let next; (next = store.get('outbox', [])[0]);) {
      let answer;
      try { answer = { data: await api('POST', next.path, next.body) }; } catch (error) {
        if (error.offline || error.status === 401 || error.status >= 500) return;
        answer = { error };
      }
      answers.set(next.id, answer);
      if (answers.size > 40) answers.delete(answers.keys().next().value);
      store.set('outbox', store.get('outbox', []).filter((x) => x.id !== next.id));
    }
  });
  return posting;
}
