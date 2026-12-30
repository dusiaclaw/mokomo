// Records the short clips for the Games page: the computer plays each game, and a few seconds become img/clips/<id>.mp4 (640 x 360, silent, the end fades into the beginning).
// Run: EXE=<path of Chrome or Edge> node tools/game-clips/make.mjs [game ...]   Needs: ffmpeg in the PATH, npm i playwright-core (MODULES = its folder).
import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process'; import { mkdtempSync, mkdirSync, writeFileSync, rmSync, statSync } from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { GAMES } from '../../js/games/list.js';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)), PORT = 8690 + Math.floor(Math.random() * 90), BASE = `http://localhost:${PORT}/`, FADE = 0.5, SEC = 5;
const { chromium } = createRequire(process.env.MODULES ? path.join(process.env.MODULES, 'x.js') : import.meta.url)('playwright-core');
/** after: seconds to wait until something happens; sec: length; the rest goes to the game. */
const HOW = { sumo: { after: 0.1, sec: 4 }, crumble: { after: 3 }, dance: { after: 9 }, kart: { after: 6 }, tower: { after: 4 }, flight: { after: 3 }, treasure: { after: 5 }, trails: { after: 4 }, spin: { after: 5 }, splat: { after: 7 }, snow: { after: 3 }, whack: { after: 3 }, catch: { after: 4 }, potato: { after: 3 }, memory: { after: 5, sec: 7 }, boss: { after: 5 }, egg: { after: 6 }, volley: { after: 3 }, hockey: { after: 3 }, penalty: { after: 1, sec: 7 }, maze: { after: 0.2, sec: 8, level: 1 }, hops: { after: 0.2, sec: 6.5, level: 2 }, garden: { after: 0.2, sec: 7, level: 1 }, math: { after: 2.5, sec: 7, level: 2 }, safari: { after: 1.5, sec: 6 } };
const PAIRS = [['kogut', 'brawlorian'], ['goran', 'pucik'], ['petarda', 'mip'], ['koko', 'frogopig'], ['dusia', 'kotem'], ['moskelekot', 'polmoki'], ['pampuch', 'wilga'], ['kelan', 'donatniko']];
// Words would need every language, so they are left out of the clips
const CSS = '.hud,.game .tools,.banner,.quiz .how,.quiz .word,.quiz .later,.aid .seg,.hops .word,.hops .how,.beds .word,.trip .map{display:none!important}.count1 span{visibility:hidden}';
/** Safari: a straight way through open land, with wild Moki on both sides of it; coming close starts no battle. */
async function walk() {
  const { ground, steep, regionAt } = await import('/js/safari/land.js'), w = __mokomo.trip.world, free = (x, z) => ground(x, z) > 0.5 && steep(x, z) < 0.45 && w.land.open(x, z, 1.4) && w.people.every(q => Math.hypot(q.x - x, q.z - z) > 5); w.grace = 999;
  for (let k = 0; k < 40000; k++) {
    const x = Math.random() * 160 - 80, z = Math.random() * 160 - 80, a = Math.random() * 6.28, s = Math.sin(a), c = Math.cos(a); if (regionAt(x, z) !== 'meadow' || !Array.from({ length: 23 }, (_, i) => i * 2).every(d => free(x + s * d, z + c * d))) continue;
    w.pos.set(x, ground(x, z), z); w.face = w.yaw = a; w.beside(); w.wild.slice(0, 5).forEach((m, i) => { const d = 11 + i * 7, o = i % 2 ? 2.4 : -2.4, X = x + s * d + c * o, Z = z + c * d - s * o; m.pos.set(X, ground(X, Z), Z); m.home = [X, Z]; m.goal = null; m.mood = 'calm'; m.rest = 9; m.face = a + Math.PI; }); return;
  }
}
const server = spawn(process.execPath, ['tools/play/server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const tmp = mkdtempSync(path.join(os.tmpdir(), 'clips-')); mkdirSync(path.join(ROOT, 'img/clips'), { recursive: true }); const bad = [];
const all = [...GAMES.map(g => g.id), 'safari'], ids = process.argv.slice(2).length ? process.argv.slice(2) : all;
async function one(id) {
  const how = { after: 3, sec: SEC, ...HOW[id] }, page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'en-GB' })).newPage(); page.setDefaultTimeout(30000);
  try {
    await page.goto(BASE); await page.click('#play'); await page.click('nav [data-go=games]');
    if (id === 'safari') { await page.click('#safari'); await page.click('#new'); await page.fill('#who', 'Moki'); await page.click('#next'); await page.click('[data-first=pucik]'); await page.click('#next'); await page.waitForSelector('dialog[open]'); await page.click('dialog[open] .btn.main'); await page.addStyleTag({ content: CSS + '.trip .mine{display:none!important}' }); await page.waitForFunction(() => __mokomo.trip.world.wild.length > 3); await page.evaluate(walk); await page.keyboard.down('KeyW'); }
    else {
      const cids = PAIRS[all.indexOf(id) % PAIRS.length]; await page.addStyleTag({ content: CSS });
      page.evaluate(([id, cids, l]) => import('/js/games/list.js').then(({ GAMES }) => __mokomo.play(GAMES.find(g => g.id === id), { cids, alone: true, solo: id === 'math', levels: [2, 2], steps: [l, l], mazeLevel: [l, l], hopsLevel: [l, l], gardenLevel: [l, l], song: 'waddle', track: 'liguria' }, { cpu: [true, true], again: true })), [id, cids, how.level ?? 2]).catch(() => {});
      await page.waitForFunction(() => __mokomo.match?.world.live); if (id === 'hops') await page.evaluate(() => { document.querySelector('.hops .here').textContent = '✓'; }); if (id === 'garden') await page.evaluate(() => { document.querySelector('.beds .main').textContent = '✓'; });
    }
    await page.waitForTimeout(how.after * 1000);
    const cdp = await page.context().newCDPSession(page), shots = []; cdp.on('Page.screencastFrame', f => { shots.push([f.metadata.timestamp, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    for (let go = 1; ; go++) { // when the graphics card stalls, once more: a clip must not stand still
      shots.length = 0; await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 960, maxHeight: 540 }); for (let k = 0; k < 120 && !(shots.length > 9 && shots.at(-1)[0] - shots[0][0] > how.sec + FADE + 0.15); k++) await page.waitForTimeout(250); await cdp.send('Page.stopScreencast');
      const gap = Math.max(...shots.slice(1).map((x, k) => x[0] - shots[k][0])); if (gap < 0.2) break; if (go === 4) throw Error(`the picture stood still for ${gap.toFixed(1)} seconds`);
    }
    const dir = path.join(tmp, id), long = how.sec + FADE; mkdirSync(dir); const list = shots.map(([at, data], i) => { writeFileSync(path.join(dir, `${i}.jpg`), Buffer.from(data, 'base64')); return `file '${i}.jpg'\nduration ${Math.max(0.001, (shots[i + 1]?.[0] ?? at + 0.05) - at).toFixed(4)}`; }); writeFileSync(path.join(dir, 'list.txt'), list.join('\n'));
    const out = path.join(ROOT, `img/clips/${id}.mp4`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', 'list.txt', '-filter_complex', `[0:v]fps=24,scale=640:360:flags=lanczos,format=yuv420p,trim=0:${long},setpts=PTS-STARTPTS,split[a][b];[a]trim=${FADE}:${long},setpts=PTS-STARTPTS,fps=24[x];[b]trim=0:${FADE},setpts=PTS-STARTPTS,fps=24[y];[x][y]xfade=transition=fade:duration=${FADE - 0.05}:offset=${how.sec - FADE}`, '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-threads', '4', out], { cwd: dir });
    const real = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out])); if (Math.abs(real - how.sec) > 0.3) throw Error(`the clip lasts ${real} seconds instead of ${how.sec}`);
    console.log(id, `${(shots.length / long).toFixed(0)} pictures a second, ${Math.round(statSync(out).size / 1024)} KB`);
  } catch (e) { bad.push(`${id}: ${e.message.slice(0, 400)}`); }
  await page.context().close();
}
const queue = [...ids]; while (queue.length) await one(queue.shift()); // one at a time: two games at once make the pictures jerky
await browser.close(); server.kill(); rmSync(tmp, { recursive: true, force: true }); console.log(bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'All clips are ready.'); process.exit(bad.length ? 1 : 0);
