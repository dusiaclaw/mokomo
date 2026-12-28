// Makes the small pictures for the arena choice (img/arenas/<id>.webp) from the 3D arenas.
// Run: EXE=<path of Chrome or Edge> node tools/arena-pictures/make.mjs [id ...]   Needs: npm i playwright-core
import { createServer } from 'node:http'; import { readFile, writeFile, mkdir } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(process.env.MODULES ? path.join(process.env.MODULES, 'x.js') : import.meta.url)('playwright-core');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer(async (q, a) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  try { const d = await readFile(path.join(ROOT, p === '/' ? 'index.html' : p)); a.writeHead(200, { 'content-type': TYPES[path.extname(p) || '.html'] || 'text/plain' }).end(d); } catch { a.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.error('ERROR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction(() => window.__mokomo);
await page.addStyleTag({ content: 'body>:not(#gl){display:none!important}' }); await page.evaluate(() => document.body.classList.add('fight'));
const ids = process.argv.length > 2 ? process.argv.slice(2) : await page.evaluate(async () => { const { ARENAS } = await import('/js/data.js'); return Object.keys(ARENAS).filter(id => ARENAS[id].ready); });
await mkdir(path.join(ROOT, 'img/arenas'), { recursive: true });
for (const id of ids) {
  await page.evaluate(id => { __mokomo.stage.bottom = 0; __mokomo.stage.preview(id); }, id); await page.waitForLoadState('networkidle');
  await page.waitForTimeout(250);
  const png = (await page.screenshot()).toString('base64');
  const webp = await page.evaluate(async b => { const m = new Image(); m.src = 'data:image/png;base64,' + b; await m.decode(); const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, 320, 200); return c.toDataURL('image/webp', 0.82).split(',')[1]; }, png);
  await writeFile(path.join(ROOT, 'img/arenas', id + '.webp'), Buffer.from(webp, 'base64')); console.log(id, Math.round(webp.length * 0.75 / 1024) + ' KB');
}
await browser.close(); server.close();
