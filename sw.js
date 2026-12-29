// Lets the installed game start without the server. js/offline.js downloads a complete copy of one version and then
// names it in the 'mokomo-state' cache; everything is answered from that copy, so files of two versions never mix.
// Without a copy, every request goes to the server as usual.
const BASE = new URL('./', self.location).href;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), name = (url.origin + url.pathname).slice(BASE.length) || 'index.html';
  if (e.request.method !== 'GET' || !url.href.startsWith(BASE) || name === 'version.json' || name === 'files.json' || url.searchParams.has('fresh')) return;
  e.respondWith((async () => {
    const now = await (await caches.open('mokomo-state')).match('current').then(r => r?.json());
    return (now && await (await caches.open(now.cache)).match(BASE + name)) || fetch(e.request);
  })());
});
