// Two browsers play a minigame together: one hosts, the other joins with the code, sees the picture and steers its Mok.
//   BROWSER=<path to Edge or Chrome> MODULES=<folder with playwright-core and peer> node tests/games-online.mjs [screenshot folder]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import assert from 'node:assert';
const need = createRequire((process.env.MODULES || process.cwd() + '/node_modules') + '/x.js'), { chromium } = need('playwright-core');
let PeerServer = null; try { ({ PeerServer } = need('peer')); } catch { /* without it the public PeerJS server introduces the two, as for real players */ }
const shots = process.argv[2], local = !!PeerServer && !!PeerServer({ port: 9195, path: '/' }), server = spawn(process.execPath, ['tools/play/server.mjs'], { env: { ...process.env, PORT: '9196' } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ executablePath: process.env.BROWSER, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const bad = [], open = async (name, first) => {
  const p = await (await browser.newContext({ viewport: { width: 1000, height: 600 }, locale: 'en-GB' })).newPage(); p.setDefaultTimeout(30000);
  p.on('pageerror', e => bad.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') bad.push(name + ': ' + m.text()); });
  await p.goto('http://localhost:9196/' + (local ? '?peer=localhost:9195' : '')); await p.click('#play'); await p.click(`.first [data-first=${first}]`); await p.waitForSelector('.home'); await p.click('nav [data-go=games]'); return p;
};
try {
  const a = await open('host', 'petarda'), b = await open('guest', 'mip');
  await a.click('#fhost'); const code = (await a.textContent('.friend .code').catch(async e => { console.log(await a.textContent('#friend')); throw e; })).trim();
  await b.fill('#fcode', code); await b.click('#fjoin button');
  await a.waitForSelector('text=Your friend is here'); await b.waitForSelector('text=Your friend chooses the game');
  await a.click('[data-game=sumo]'); await a.click('#begin'); await a.click('#letsgo');
  await b.waitForSelector('.remote .mirror .hud'); await b.waitForFunction(() => document.querySelector('.remote video').videoWidth > 300);
  await a.waitForFunction(() => window.__mokomo.match?.world.live);
  const at = () => a.evaluate(() => window.__mokomo.match.world.a[1].pos.x), from = await at();
  await b.keyboard.down('ArrowLeft'); await b.waitForTimeout(350); await b.keyboard.up('ArrowLeft'); await a.waitForTimeout(150);
  assert.ok(from - await at() > 0.3, 'the friend can steer: ' + from + ' -> ' + await at());
  if (shots) { await a.screenshot({ path: shots + '/online-host.png' }); await b.screenshot({ path: shots + '/online-guest.png' }); }
  await a.click('#quit'); await b.locator('.remote .mirror dialog #yes').click(); // the friend answers in the host's window
  await b.waitForSelector('text=Your friend chooses the game'); await a.click('#all');
  await a.click('[data-game=dance]'); await a.click('#begin'); await a.click('[data-pick="0"]'); await a.keyboard.press('Enter'); await b.waitForSelector('.remote .mirror', { timeout: 30000 });
  await b.locator('.remote .mirror #letsgo').click(); await a.waitForFunction(() => window.__mokomo.match?.world.live, null, { timeout: 40000 }); await b.waitForTimeout(5000); if (shots) await b.screenshot({ path: shots + '/online-dance.png' });
  await b.close(); await a.waitForSelector('text=The connection was lost');
  assert.deepEqual(bad, []); console.log('Two-device games are fine.');
} catch (e) { console.log(e.message); process.exitCode = 1; } finally { if (bad.length) console.log(bad); await browser.close(); server.kill(); process.exit(process.exitCode || 0); }
