// Chooses the first Mok, opens the home page and every tab from it, then the Training page and the Safari sketchbook on a PC and a phone and checks that their attacks can be seen: styles of one page once squashed those of another.
// Run: EXE=<path of Chrome or Edge> node tests/pages.mjs   Needs: npm i playwright-core (MODULES = its folder), OUT = folder for pictures.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = 8990 + Math.floor(Math.random() * 9), OUT = process.env.OUT;
const { chromium } = createRequire(process.env.MODULES ? path.join(process.env.MODULES, 'x.js') : import.meta.url)('playwright-core');
const server = spawn(process.execPath, ['tools/play/server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const [name, width, height] of [['pc', 1366, 700], ['small', 1366, 600], ['phone', 390, 800]]) {
    const p = await (await browser.newContext({ viewport: { width, height }, locale: 'en-GB' })).newPage(), size = q => p.$$eval(q, l => l.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(e).position]; })); p.setDefaultTimeout(20000);
    await p.goto(`http://localhost:${PORT}/`); await p.click('#play'); await p.waitForSelector('.first'); await p.waitForTimeout(500); if (OUT) await p.screenshot({ path: `${OUT}/first-${name}.png` });
    await p.click('.first [data-first=petarda]'); await p.waitForSelector('.home'); const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('mokomo-save-1'))); assert.ok(kept.active === 'petarda' && kept.bench[0] === 'petarda' && !kept.first, 'the first Mok was not saved');
    await p.reload(); await p.click('#play'); await p.waitForSelector('.home'); await p.waitForTimeout(700); if (OUT) await p.screenshot({ path: `${OUT}/home-${name}.png` });
    if (name !== 'phone') assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${name}: the home page does not fit on one screen`);
    for (const to of await p.$$eval('[data-tile]', l => l.map(e => e.dataset.tile))) { await p.click(`[data-tile=${to}]`); assert.equal(await p.getAttribute('nav [aria-current]', 'data-go'), to); if (OUT && to === 'games') { await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/games-${name}.png` }); } await p.click('nav [data-go=home]'); await p.waitForSelector('.home'); }
    await p.click('nav [data-go=train]'); await p.waitForTimeout(700); if (OUT) await p.screenshot({ path: `${OUT}/train-${name}.png` });
    const [own] = await size('.trainer .own'), cards = await size('.trainer .own .card'); assert.ok(own[0] > 300 && own[1] > 150, `${name}: the attacks panel is only ${own}`); assert.equal(cards.length, 4); assert.ok(cards.every(c => c[0] > 120 && c[1] > 40), `${name}: attack cards ${cards.join(' / ')}`);
    await p.click('nav [data-go=games]'); await p.click('#safari'); await p.click('#new'); const dots = await size('.dots .own'); assert.ok(dots.length && dots.every(d => d[0] === d[1] && d[0] < 50), `${name}: the colour buttons are ${dots}`);
    await p.fill('#who', 'Moki'); await p.click('#next'); assert.equal(await p.locator('[data-first=kotem]').count(), 0, 'a grown Mok cannot be the first one'); await p.click('[data-first=mip]'); await p.click('#next'); await p.click('dialog[open] .btn.main'); await p.click('#book'); await p.waitForSelector('li.later', { state: 'attached' }); if (OUT) await p.screenshot({ path: `${OUT}/book-${name}.png` });
    for (const l of await size('li.later')) assert.ok(l[2] !== 'absolute' && l[0] > 100, `${name}: a locked attack in the sketchbook is ${l}`); console.log('OK', name); await p.context().close();
  }
} finally { await browser.close(); server.kill(); }
console.log('Training and the sketchbook show their attacks.');
