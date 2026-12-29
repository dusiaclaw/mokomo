// Two separate browsers meet through a room code and play a whole battle, then a rematch, then one leaves.
// Needs: the game on http://127.0.0.1:8771 (PORT=8771 node tools/play/server.mjs), `npm i playwright-core peer`, and EXE = path of Chrome or Edge.
const { chromium } = require('playwright-core'), { PeerServer } = require('peer');
const assert = require('node:assert/strict'), out = process.env.OUT || '.';
const TABLE = '2'.repeat(17) + 'h' + '1'.repeat(306); // the host's own table of strong types; the guest keeps the original
(async () => {
  const ps = PeerServer({ port: 9000, path: '/' });
  const launch = () => chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const [b1, b2] = await Promise.all([launch(), launch()]), errs = [];
  const open = async (b, name, vp, save) => {
    const c = await b.newContext({ viewport: vp }); await c.addInitScript(s => { if (!localStorage['mokomo-save-1']) localStorage['mokomo-save-1'] = s; }, JSON.stringify(save));
    const p = await c.newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(name + ': ' + m.text() + ' ' + (m.location().url || '')));
    await p.goto((process.env.BASE || 'http://127.0.0.1:8771/') + '?peer=localhost:9000'); await p.click('#play'); await p.click('nav [data-go=lobby]'); return p;
  };
  const [A, B] = await Promise.all([open(b1, 'host', { width: 1100, height: 720 }, { name: 'Host <b>', active: 'petalynx', lang: 'en', chart: TABLE }), open(b2, 'guest', { width: 390, height: 844 }, { name: 'Guest', active: 'quillfin', lang: 'pl' })]);
  // A wrong code gives a clear message
  await B.fill('#code', 'zzzz'); await B.click('#jf .btn'); await B.waitForSelector('.err'); console.log('wrong code ->', await B.textContent('.err'));
  await A.click('#host'); const code = (await A.waitForSelector('#roomcode').then(e => e.textContent())).trim();
  await B.fill('#code', code.toLowerCase()); await B.click('#jf .btn');
  // The host chooses the arena; the guest sees every step but cannot choose
  const looks = (p, id) => p.waitForFunction(i => __mokomo.choice?.arena === i, id);
  await Promise.all([A, B].map(p => p.waitForSelector('.maps'))); await A.hover('[data-arena=sardinia]'); await Promise.all([looks(A, 'sardinia'), looks(B, 'sardinia')]);
  assert.equal(await B.locator('.maps button:not(:disabled)').count(), 0); assert.equal(await B.$('#go'), null); assert.match(await B.textContent('.choice p'), /Host <b> wybiera/);
  await A.waitForTimeout(600); await B.screenshot({ path: out + '/duel-choice-phone.png' }); await A.click('[data-arena=krakow]'); console.log('arena chosen by the host');
  const free = p => p.waitForFunction(() => __mokomo.fight && (!__mokomo.fight.busy || __mokomo.fight.over), null, { timeout: 25000 });
  await Promise.all([free(A), free(B)]);
  // Same battle, own Mok at the front on both sides, no injected HTML
  const view = p => p.evaluate(() => ({ me: __mokomo.fight.me.cid, foe: __mokomo.fight.foe.cid, chart: __mokomo.fight.st.chart, own: __mokomo.save.chart, arena: __mokomo.fight.arena, song: __mokomo.musicName(), foeName: document.querySelector('.plate.foe header span').textContent, place: __mokomo.musicPlace(), wall: Date.now(), nav: document.querySelector('nav').textContent }));
  const [va, vb] = await Promise.all([view(A), view(B)]);
  assert.equal(va.me, vb.foe); assert.equal(va.foe, vb.me); assert.equal(vb.foeName, 'Host <b>'); for (const v of [va, vb]) assert.deepEqual([v.arena, v.song, v.chart], ['krakow', 'krakow', TABLE]);
  assert.notEqual(vb.own, TABLE); console.log('both use the table of the host');
  const gap = Math.abs((va.place - vb.place) * 1000 - (va.wall - vb.wall)); // both run on this computer, so its clock is a fair judge
  console.log('music difference between devices:', gap.toFixed(1), 'ms'); assert.ok(va.place > 1 && gap < 45);
  assert.match(va.nav, /Training/); assert.match(vb.nav, /Trening/);
  // The host must not learn or leak a choice early
  await A.click('.moves button:not(:disabled)'); await B.waitForTimeout(500);
  assert.deepEqual(await B.evaluate(() => [__mokomo.fight.picks, __mokomo.fight.busy]), [[null, null], false]);
  assert.match(await A.textContent('.say'), /Waiting/);
  await A.waitForTimeout(1400); await A.screenshot({ path: out + '/duel-wait.png' });
  // Both devices must show every move at the same moment
  await Promise.all([A, B].map(p => p.evaluate(() => { window.seen = []; for (const k of ['act', 'hit', 'dodge', 'faint']) { const f = __mokomo.stage[k].bind(__mokomo.stage); __mokomo.stage[k] = (...a) => { seen.push([k, performance.timeOrigin + performance.now()]); return f(...a); }; } })));
  let turns = 0; const t0 = Date.now();
  const play = async p => { while (Date.now() - t0 < 100000) { await free(p); if (await p.evaluate(() => !!__mokomo.fight.over)) return;
    const n = p.locator('.moves button:not(:disabled)'); const c = await n.count(); if (c) { await n.nth(Math.floor(Math.random() * c)).click({ timeout: 2000 }).catch(() => {}); if (p === A) turns++; } await p.waitForTimeout(150); } throw Error('battle did not end'); };
  setTimeout(() => B.screenshot({ path: out + '/duel-phone.png' }).catch(() => {}), 9000);
  await Promise.all([play(A), play(B)]);
  const [sa, sb] = await Promise.all([A, B].map(p => p.evaluate(() => seen))); assert.deepEqual(sa.map(x => x[0]), sb.map(x => x[0]));
  const late = Math.max(...sa.map((x, i) => Math.abs(x[1] - sb[i][1]))); console.log('moves', sa.length, '| largest difference between devices:', Math.round(late), 'ms'); assert.ok(late < 150);
  assert.equal(await B.evaluate(() => __mokomo.fight.st.chart), TABLE);
  const end = p => p.evaluate(() => [document.querySelector('.banner strong').textContent, __mokomo.fight.queue.length]);
  await Promise.all([A, B].map(p => p.waitForSelector('#again'))); const [ea, eb] = await Promise.all([end(A), end(B)]);
  console.log('turns', turns, '| host:', ea[0], '| guest:', eb[0], '| seconds', Math.round((Date.now() - t0) / 1000));
  assert.ok([['You win!', 'Przegrywasz'], ['You lose', 'Wygrywasz!'], ['Draw!', 'Remis!']].some(([x, y]) => x === ea[0] && y === eb[0]));
  await B.waitForTimeout(700); await Promise.all([A.screenshot({ path: out + '/duel-end.png' }), B.screenshot({ path: out + '/duel-end-phone.png' })]);
  await B.click('#again'); await A.waitForFunction(() => /rematch/.test(document.querySelector('.banner').textContent)); await A.click('#again');
  await Promise.all([looks(A, 'krakow'), looks(B, 'krakow')]); await A.waitForTimeout(600); await A.hover('[data-arena=lake]'); await looks(B, 'lake'); await A.click('#go');
  await Promise.all([A, B].map(p => p.waitForFunction(() => __mokomo.fight && !__mokomo.fight.over && !__mokomo.fight.busy, null, { timeout: 25000 }))); console.log('rematch started on both');
  await B.click('#quit'); await B.click('#yes'); await A.waitForFunction(() => /no longer connected/.test(document.querySelector('.banner').textContent)); await A.click('#back'); await A.waitForSelector('#host'); console.log('leaving is noticed, host returns to the lobby');
  assert.deepEqual(errs, []); console.log('Two-player test passed.');
  await Promise.all([b1.close(), b2.close()]); ps.close?.(); process.exit(0);
})().catch(e => { console.error('FAILED', e.message.slice(0, 900)); process.exit(1); });
