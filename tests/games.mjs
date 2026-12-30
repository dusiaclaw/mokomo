// Plays the games for two in a real browser, the computer against itself at four times the speed, until somebody wins.
// Run: EXE=<path of Chrome or Edge> node tests/games.mjs [game ...]   Needs: npm i playwright-core (MODULES = its folder), OUT = folder for pictures.
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { GAMES, MATH } from '../js/games/list.js';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = 8790 + Math.floor(Math.random() * 100), BASE = `http://localhost:${PORT}/`, OUT = process.env.OUT || '.';
const { chromium } = createRequire(process.env.MODULES ? path.join(process.env.MODULES, 'x.js') : import.meta.url)('playwright-core');
const server = spawn(process.execPath, ['tools/play/server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : GAMES.map(g => g.id), bad = [];
async function one(id) {
  const errs = [], p = await (await browser.newContext({ viewport: { width: 1100, height: 660 }, locale: 'en-GB' })).newPage(); p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(e.stack || e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text() + ' ' + (m.location().url || '')));
  try {
    await p.goto(BASE); await p.click('#play'); await p.click('nav [data-go=games]'); await p.click(`[data-game=${id}]`); await p.waitForSelector('#begin'); await p.screenshot({ path: `${OUT}/${id}-setup.png` });
    const wins = {}; let last = '';
    for (let n = 0; n < (['dance', 'splat', 'treasure', 'volley', 'hockey', 'whack', 'catch', 'memory', 'egg', 'math', ...MATH].includes(id) ? 1 : 2); n++) {
      p.evaluate(([id, n, MATHS]) => import('/js/games/list.js').then(({ GAMES }) => __mokomo.play(GAMES.find(g => g.id === id), { cids: n ? ['goran', 'mip'] : MATHS.includes(id) ? ['brawlorian', 'kogut'] : ['kogut', 'brawlorian'], alone: true, levels: [1, 1], song: 'waddle' }, { cpu: [true, true], rate: 4 })), [id, n, MATH]).catch(() => {});
      await p.waitForFunction(() => __mokomo.match?.world.live && __mokomo.match.result === undefined, null, { timeout: 15000 });
      // The Mokopedia has just shown this Mok: its shapes must have reached the graphics card again (once they had not, and only its eyes were left)
      if (!n && await p.evaluate(() => new Promise(ok => {
        const gl = __mokomo.stage.r.getContext(); let m; setTimeout(ok, 3000, false); __mokomo.match.world.a.find(a => a.cid === 'brawlorian').rig.root.traverse(q => { if (q.geometry?.name === 'brawlorian-skin') m = q; });
        m.onAfterRender = () => { m.onAfterRender = () => {}; ok(!gl.getVertexAttrib(gl.getAttribLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'position'), gl.VERTEX_ATTRIB_ARRAY_ENABLED)); };
      }))) throw Error('a Mok has lost its body');
      for (let k = 1, t0 = Date.now(); Date.now() - t0 < 100000; k++) { if (!n && k < 6) await p.screenshot({ path: `${OUT}/${id}-${k}.png` }); await p.waitForTimeout(1200); if (await p.evaluate(() => __mokomo.match.result !== undefined)) break; }
      const r = await p.evaluate(() => [__mokomo.match.result, __mokomo.match.wins, (document.querySelector('dialog.results') || document.querySelector('.banner')).innerText.split('\n').slice(0, 3).join(' | ')]); if (r[0] === undefined) throw Error('did not end');
      wins[r[0]] = (wins[r[0]] || 0) + 1; last = r; await p.waitForTimeout(500);
    }
    await p.screenshot({ path: `${OUT}/${id}-end.png` }); await p.click('#games'); await p.waitForSelector('.games');
    console.log('OK', id, JSON.stringify(last));
  } catch (e) { bad.push(`${id}: ${e.message.slice(0, 500)}`); }
  bad.push(...errs.map(e => `${id}: ${e.slice(0, 600)}`)); await p.context().close();
}
const queue = [...ids]; await Promise.all([1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
await browser.close(); server.kill(); console.log(bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'All games were played to the end.'); process.exit(bad.length ? 1 : 0);
