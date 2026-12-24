/* once unlocked, everything comes from the unlocked copy on this phone, so it opens without internet too */
const cur = async () => { const m = await (await caches.open('jr-meta')).match(new URL('cur', self.registration.scope).href); return m ? caches.open(await m.text()) : null; };
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(keys\.json|app\.bin|sw\.js)$/.test(u.pathname)) return;
  e.respondWith((async () => { const c = await cur(), hit = c && (await c.match(u.origin + u.pathname) || (e.request.mode === 'navigate' ? await c.match(self.registration.scope) : null)); if (!hit) return fetch(e.request);
    const r = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get('range') || ''); if (!r) return hit; const b = await hit.blob(), a = +r[1], z = r[2] ? Math.min(+r[2], b.size - 1) : b.size - 1; return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${a}-${z}/${b.size}`, 'Content-Length': z - a + 1, 'Accept-Ranges': 'bytes' } }); })());
});
