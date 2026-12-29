// The copy of the whole game on this device, and the question to the server whether there is a newer version. No texts here.
const BASE = new URL('../', import.meta.url).href, STATE = 'mokomo-state', SMALL = 16;
/** Browsers allow a copy only on https and on the PC itself (localhost). */
export const canInstall = () => window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window;

/** a newer than b? '0.10' is newer than '0.9'. */
export function newer(a, b) {
  const [x, y] = [a, b].map(v => String(v).split('.').map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
const ask = async (file, ms) => {
  const r = await fetch(`${BASE}${file}?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw Error(`${file}: ${r.status}`);
  return r.json();
};
/** { version, build, changes, share } from the server, or null when it cannot be reached. */
export const askServer = () => ask('version.json', 3000).then(j => (typeof j?.version === 'string' && Array.isArray(j.changes) ? j : null), () => null);

/** The finished copy on this device: { cache, version, build, size }, or null. */
export async function current() {
  if (!canInstall()) return null;
  try { return await (await caches.open(STATE)).match('current').then(r => r?.json()) || null; } catch { return null; }
}

let running = null;
/** Downloads the newest version. Files that did not change are taken from the old copy. The old copy stays in use until the new one is complete. */
export function download(onProgress = () => {}) {
  running ??= fetchAll(p => running?.watch?.forEach(f => f(p))).finally(() => { running = null; });
  (running.watch ??= []).push(onProgress);
  return running;
}
async function fetchAll(onProgress) {
  await navigator.serviceWorker.register(BASE + 'sw.js');
  const list = await ask('files.json', 15000), old = await current(), name = 'mokomo-files-' + list.build;
  if (old?.cache === name) return old;
  await caches.delete(name);
  const to = await caches.open(name), from = old && await caches.open(old.cache), had = old?.files || {};
  const todo = Object.entries(list.files), size = todo.reduce((n, [, f]) => n + f.size, 0);
  let done = 0;
  const one = async ([file, f]) => {
    let r = had[file] === f.hash ? await from.match(BASE + file) : null;
    if (!r) {
      r = await fetch(`${BASE}${file}?fresh=${f.hash}`, { cache: 'no-store' }); if (!r.ok) throw Error(`${file}: ${r.status}`);
      const body = await r.arrayBuffer(), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, SMALL);
      if (hash !== f.hash) throw Error(`${file} arrived damaged or was just changed`);
      r = new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } });
    }
    await to.put(BASE + file, r); done += f.size; onProgress({ done, size });
  };
  try { await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) await one(todo.shift()); })); }
  catch (e) { todo.length = 0; await caches.delete(name); throw e; }
  const now = { cache: name, version: list.version, build: list.build, size, files: Object.fromEntries(Object.entries(list.files).map(([k, f]) => [k, f.hash])) };
  await (await caches.open(STATE)).put('current', new Response(JSON.stringify(now)));
  for (const k of await caches.keys()) if (k.startsWith('mokomo-files-') && k !== name) await caches.delete(k);
  navigator.storage?.persist?.().catch(() => {});
  return now;
}
