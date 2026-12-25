// Plantilla del service worker de Card Studio. vite.config.ts la completa y la escribe en tarjetas/sw.js.
const V = 'card-studio-__VERSION__';
const FILES = __FILES__;
const ART = 'tarjetas-arte';
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('card-studio-') && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  const root = new URL(registration.scope).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(root)) return;
  // Los diseños privados solo están en este dispositivo; no existen en el servidor.
  if (u.pathname.startsWith(`${root}img/`)) {
    e.respondWith(caches.open(ART).then((c) => c.match(u.pathname)).then((r) => r || new Response('', { status: 404 })));
    return;
  }
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.open(V).then((c) => c.match('./'))));
    return;
  }
  e.respondWith(caches.open(V).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
