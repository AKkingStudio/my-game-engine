/* Keeps a copy of the engine, so it also opens without internet. With internet you always get the newest files. */
const KEEP = 'my-game-engine-1', FILES = ["./", "index.html", "shell.txt", "manifest.webmanifest", "icon-192.png", "icon-512.png", "editor.js", "engine.js", "export.js", "flow.js", "icons.js", "matter.min.js", "model-maker.js", "particle-maker.js", "pictures.js", "puppet-maker.js", "qrcode.js", "recorder.js", "rooms.js", "server.js", "site-maker.js", "sound-maker.js", "sprite-maker.js", "three3d.js", "tips.js", "transform.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(KEEP).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('my-game-engine-') && k !== KEEP).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(KEEP).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.open(KEEP).then(k => k.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? k.match('index.html') : Response.error())))));
});
