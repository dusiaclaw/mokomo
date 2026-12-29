// Makes the stored files of every Mok: its small picture (img/moki/<id>.webp) and its finished 3D shapes (img/moki/<id>.bin), and js/stored.js, which says what they were made from.
// Run it after every change in js/models.js, js/parts.js or js/paint.js, or of a Mok's colours by hand. tests/moki-files.test.mjs tells when it is needed. Old files do no harm: the game then makes that Mok from the code, only slower.
// Run: EXE=<path of Chrome or Edge> node tools/moki-files/make.mjs   Needs: npm i playwright-core (MODULES = its folder)
import { createServer } from 'node:http'; import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises'; import { gzipSync } from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { MOKI } from '../../js/moki.js'; import { paintKey } from '../../js/fingerprint.js'; import { source, storedFile } from './stored.mjs';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)), OUT = path.join(ROOT, 'img/moki'), from = await source();
const { chromium } = createRequire(process.env.MODULES ? path.join(process.env.MODULES, 'x.js') : import.meta.url)('playwright-core');
const PAGE = '<!DOCTYPE html><canvas id="gl"></canvas><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js","three/addons/":"/vendor/"}}</script>';
const TYPES = { '.js': 'text/javascript', '.webp': 'image/webp' };
const server = createServer(async (q, a) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') return a.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  try { const d = await readFile(path.join(ROOT, p)); a.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'text/plain' }).end(d); } catch { a.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => console.error('ERROR', e.message));
await page.addInitScript(() => { Math.random = () => 0.5; }); // always the same pose, so that a picture only changes when its Mok does
await page.goto(`http://127.0.0.1:${server.address().port}/`);
// First all shapes, then the pictures: drawing a Mok puts its chosen colours on the shapes
const all = await page.evaluate(async ids => {
  const { packMok } = await import('/js/models.js'), { Stage } = await import('/js/stage.js'), text = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }, out = {};
  for (const id of ids) { const { key, bytes } = packMok(id); out[id] = { key, shapes: text(bytes) }; }
  const pictures = new Stage(document.querySelector('#gl')).portraits(ids); for (const id of ids) out[id].picture = pictures[id].split(',')[1];
  return out;
}, Object.keys(MOKI));
await browser.close(); server.close();
if (await source() !== from) throw Error('js/models.js, js/parts.js or js/paint.js was changed meanwhile. Please run this again.');
await mkdir(OUT, { recursive: true }); let sum = 0; const stored = {};
for (const [id, { key, shapes, picture }] of Object.entries(all)) {
  const bin = gzipSync(Buffer.from(shapes, 'base64'), { level: 9 }), webp = Buffer.from(picture, 'base64'); sum += bin.length + webp.length; stored[id] = [key, paintKey(MOKI[id].paint)];
  await writeFile(path.join(OUT, id + '.bin'), bin); await writeFile(path.join(OUT, id + '.webp'), webp); console.log(id.padEnd(12), `${Math.round(bin.length / 1024)} KB shapes, ${Math.round(webp.length / 1024)} KB picture`);
}
for (const f of await readdir(OUT)) if (!stored[path.parse(f).name]) await rm(path.join(OUT, f)); // of a Mok that has left the game
await writeFile(path.join(ROOT, 'js/stored.js'), storedFile(from, stored)); console.log(`${Object.keys(stored).length} Moki, ${(sum / 1048576).toFixed(1)} MB`);
