// What the server tells the game about itself: version.json (is there a newer version?) and files.json (everything an installed copy needs).
// Both are worked out from the real files at every request, so they are always right, also after a change with the Moki-Builder.
import { createHash } from 'node:crypto'; import { readFile, readdir, stat } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
const GAME = /^(index\.html|sw\.js|manifest\.webmanifest|(css|js|img|audio|vendor)\/[\w./-]+)$/;
/** Is this one of the game's own files? Nothing else is ever sent. */
export const isGame = name => GAME.test(name) && !name.includes('..') && !name.endsWith('.local.js') && Object.hasOwn(TYPES, path.extname(name));

const known = new Map(); // file -> its fingerprint, worked out again only when the file changes
export async function fingerprint(name) {
  const f = path.join(ROOT, name), s = await stat(f), key = `${s.mtimeMs} ${s.size}`, was = known.get(name);
  if (was?.key === key) return was.info;
  const info = { hash: createHash('sha256').update(await readFile(f)).digest('hex').slice(0, 16), size: s.size };
  known.set(name, { key, info }); return info;
}
const changes = async () => (await import(`${pathToFileURL(path.join(ROOT, 'js/changelog.js'))}?${(await fingerprint('js/changelog.js')).hash}`)).CHANGES;
export async function files() {
  const all = ['index.html', 'manifest.webmanifest'];
  for (const d of ['css', 'js', 'img', 'audio', 'vendor']) for (const e of await readdir(path.join(ROOT, d), { recursive: true, withFileTypes: true })) if (e.isFile() && !e.name.endsWith('.local.js')) all.push(path.relative(ROOT, path.join(e.parentPath ?? e.path, e.name)).replaceAll('\\', '/'));
  const list = {}; for (const f of all.filter(isGame).sort()) list[f] = await fingerprint(f);
  return { version: (await changes())[0][0], build: createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0, 16), files: list };
}
export async function version() { const { version, build } = await files(); return { version, build, changes: await changes() }; }
