// Offline shell + push. BUILD is replaced on deploy; each build gets its own cache.
const BUILD = 'dev';
const CACHE = `comet-${BUILD}`;
const FILES = ['./', 'css/style.css', 'css/horde.css', 'levels.json', 'rooms.json', 'words.json', 'nines.json', 'app.webmanifest', 'link.webmanifest', 'fonts/dela.woff2', 'fonts/familjen.woff2',
  'icons/icon-180.png', 'icons/icon-192.png',
  ...['main', 'engine', 'art', 'play', 'builder', 'store', 'sound', 'config', 'ui', 'generate', 'generate-worker', 'eggs', 'room', 'room-engine', 'timed', 'make', 'words', 'word-engine', 'word-themes', 'once', 'once-view', 'once-engine', 'bump', 'bump-view', 'bump-engine', 'bump-words', 'machine', 'machine-view', 'machine-engine', 'nine', 'nine-view', 'nine-engine', 'nine-make', 'horde',
    ...['app', 'pages', 'trip', 'play', 'base', 'icons', 'audio', 'scene', 'models', 'trinkets', 'clay', 'gl', 'fight', 'skills', 'foes', 'bosses', 'road', 'run', 'save', 'rules', 'data', 'map', 'bouts', 'odd', 'week'].map((f) => 'horde/' + f)].map((f) => `js/${f}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('comet-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || BUILD === 'dev') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* show something regardless: iOS insists */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Comet Club', {
    body: m.body || 'Something happened at the club.', tag: m.tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: m.url },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const home = self.registration.scope;
  // Only ever open our own pages.
  let target = home;
  try { const u = new URL(e.notification.data?.url || home); target = home + u.hash; } catch { /* home */ }
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const mine = open.find((c) => c.url.startsWith(home));
    if (mine) { mine.postMessage({ go: new URL(target).hash }); return mine.focus(); }
    return self.clients.openWindow(target);
  })());
});
