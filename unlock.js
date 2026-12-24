/* The app is stored locked (AES-256-GCM). Every invite code opens its own copy of the key; the code itself is never stored or sent. */
const JRLOCK = (() => {
  const te = new TextEncoder(), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), aes = { name: 'AES-GCM' };
  const db = f => new Promise((ok, no) => { const r = indexedDB.open('jr-lock', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('k', 'readwrite'), q = f(t.objectStore('k')); t.oncomplete = () => { r.result.close(); ok(q && q.result); }; t.onerror = () => no(t.error); }; });
  const open = async (k, b, ad) => new Uint8Array(await crypto.subtle.decrypt({ ...aes, iv: b.subarray(0, 12), additionalData: te.encode(ad) }, k, b.subarray(12)));
  const info = async () => { const r = await fetch('keys.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('net'); return r.json(); };
  const own = async (code, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salt), iterations: 600000 }, await crypto.subtle.importKey('raw', te.encode(code.toUpperCase().replace(/[^A-Z0-9]/g, '')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  async function take(kek, I, tick) {
    let raw = null; for (const w of I.keys) try { raw = await open(kek, un(w), 'key'); break; } catch (e) {} if (!raw) throw new Error('code');
    const r = await fetch('app.bin?' + I.v, { cache: 'no-store' }); if (!r.ok) throw new Error('net'); let b; if (r.body) { const rd = r.body.getReader(), P = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); n += value.length; tick && tick(Math.min(1, n / I.size)); } b = new Uint8Array(n); let o = 0; for (const p of P) { b.set(p, o); o += p.length; } } else b = new Uint8Array(await r.arrayBuffer());
    const d = await open(await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b, 'app|' + I.v), hl = new DataView(d.buffer, d.byteOffset).getUint32(0), F = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + hl))), name = 'jr-app-' + I.v; await caches.delete(name); const c = await caches.open(name); let at = 4 + hl;
    await Promise.all(F.map(f => { const p = c.put(new URL(f.p, new URL('./', location.href)).href, new Response(d.slice(at, at + f.n), { headers: { 'Content-Type': f.t, 'Content-Length': f.n } })); at += f.n; return p; }));
    await (await caches.open('jr-meta')).put(new URL('cur', new URL('./', location.href)).href, new Response(name)); for (const k of await caches.keys()) if (k.startsWith('jr-app-') && k !== name && k !== 'jr-app-' + (window.JACKRABBIT_VERSION || '')) await caches.delete(k);
  }
  return {
    async enter(code, tick) { const I = await info(), k = await own(code, I.salt); await take(k, I, tick); await db(s => s.put(k, 'k')); },
    update(v) { return this.now || (this.now = this.look(v).finally(() => { this.now = null; })); }, /* never two at once */
    async look(v) { const I = await info(), cur = await (await caches.open('jr-meta')).match(new URL('cur', new URL('./', location.href)).href); if (I.v === v || cur && await cur.text() === 'jr-app-' + I.v) return false; const k = await db(s => s.get('k')); if (!k) return false; await take(k, I); return true; }
  };
})();
