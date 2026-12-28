// Moki-Builder: node tools/builder/server.mjs, then open http://127.0.0.1:8773
// Shows the editor and, on Build, checks the change, writes js/moki.js, runs the tests and commits to the local main branch.
// It listens on this PC only and never pushes.
import { createServer } from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url'; import path from 'node:path';
import { problems, mokiFile } from './check.mjs';
import { PARTS } from '../../js/parts.js';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))), FILE = path.join(ROOT, 'js', 'moki.js'), PORT = Number(process.env.PORT) || 8773;
const HERE = `127.0.0.1:${PORT}`, LOCAL = [HERE, `localhost:${PORT}`];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const run = (cmd, ...args) => new Promise(ok => execFile(cmd, args, { cwd: ROOT, windowsHide: true, timeout: 120000 }, (e, out, err) => ok({ ok: !e, out: `${out}${err}`.trim() })));
const load = async () => (await import(`${pathToFileURL(FILE)}?v=${Date.now()}`)).MOKI;

async function state() {
  const branch = (await run('git', 'branch', '--show-current')).out, dirty = (await run('git', 'status', '--porcelain', '--', 'js/moki.js')).out;
  return { branch, blocked: branch !== 'main' ? `The project is on branch "${branch}". The builder only works on main.` : dirty ? 'js/moki.js has changes that are not committed yet. Commit or undo them first.' : '' };
}

let busy = false;
async function build({ id, ...edit }) {
  const s = await state(); if (s.blocked) return { ok: false, problems: [s.blocked] };
  const all = await load(), wrong = problems(id, edit, all); if (wrong.length) return { ok: false, problems: wrong };
  const old = all[id], before = await readFile(FILE, 'utf8');
  const moves = edit.moves.map(({ id, p, a, u }) => ({ id, p, a, u }));
  const { name: _n, by, el: _e, el2: _e2, paint: was = {}, ...rest } = old, el2 = edit.el2 || null;
  const paint = Object.fromEntries(Object.keys(PARTS[id] || {}).filter(k => edit.paint?.[k]).map(k => [k, edit.paint[k]])), same = JSON.stringify(paint) === JSON.stringify(was);
  const next = { ...all, [id]: { name: edit.name, by, el: edit.el, ...(el2 && { el2 }), ...rest, extra: edit.extra, ...(Object.keys(paint).length && { paint }), build: { ...old.build, moves } } }, text = mokiFile(next);
  if (same && JSON.stringify({ ...next[id], paint: 0 }) === JSON.stringify({ ...old, paint: 0 })) return { ok: false, problems: ['Nothing has changed.'] };
  const what = [old.name !== edit.name && `name ${old.name} to ${edit.name}`, (old.el !== edit.el || (old.el2 || null) !== el2) && `type ${[old.el, old.el2].filter(Boolean).join('+')} to ${[edit.el, el2].filter(Boolean).join('+')}`, (JSON.stringify(old.build.moves) !== JSON.stringify(moves) || old.extra !== edit.extra) && 'attacks', !same && 'colours'].filter(Boolean).join(', ');
  try {
    await writeFile(FILE, text);
    const [rules, texts] = await Promise.all([run(process.execPath, 'tests/rules.test.mjs', `--mok=${id}`), run(process.execPath, 'tests/texts.test.mjs')]);
    if (!rules.ok || !texts.ok) throw Error('The game tests did not pass:\n' + (rules.ok ? texts : rules).out.slice(0, 800));
    const c = await run('git', 'commit', '-m', `Moki-Builder: ${edit.name} (${what})`, '--', 'js/moki.js');
    if (!c.ok) throw Error('The change could not be saved in git:\n' + c.out.slice(0, 500));
    return { ok: true, what, commit: (await run('git', 'rev-parse', '--short', 'HEAD')).out, winrate: Number(/WINRATE (\d+)/.exec(rules.out)?.[1]) };
  } catch (e) {
    await writeFile(FILE, before); // nothing half-done stays behind
    return { ok: false, problems: [e.message, 'Everything was put back as it was.'] };
  }
}

const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 20000) { no(Error('too big')); req.destroy(); } }); req.on('end', () => ok(s)); req.on('error', no); });
createServer(async (req, res) => {
  const send = (code, data, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type + (/^(text|app)/.test(type) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(data) : data); };
  try {
    if (!LOCAL.includes(req.headers.host)) return send(403, { error: 'local only' });
    const url = new URL(req.url, 'http://' + HERE);
    if (req.method === 'POST' && url.pathname === '/api/build') {
      // Only the builder page itself may build, not some other website open in the browser
      if (!LOCAL.some(h => req.headers.origin === 'http://' + h) || req.headers['content-type'] !== 'application/json') return send(403, { error: 'only from the builder page' });
      if (busy) return send(409, { ok: false, problems: ['Another build is still running.'] });
      busy = true;
      try { return send(200, await build(JSON.parse(await body(req)))); } finally { busy = false; }
    }
    if (req.method !== 'GET') return send(405, { error: 'not allowed' });
    if (url.pathname === '/api/state') return send(200, await state());
    const name = url.pathname === '/' ? '/tools/builder/index.html' : decodeURIComponent(url.pathname), file = path.resolve(ROOT, '.' + name), type = TYPES[path.extname(file)];
    if (!file.startsWith(ROOT + path.sep) || !type || path.relative(ROOT, file).startsWith('.git')) return send(404, { error: 'not found' });
    send(200, await readFile(file), type);
  } catch (e) { if (!res.headersSent) send(e.code === 'ENOENT' ? 404 : 400, { ok: false, problems: ['That did not work.'] }); }
}).on('error', e => { console.log(e.code === 'EADDRINUSE' ? `The Moki-Builder is already running: http://${HERE}` : e.message); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => console.log(`Moki-Builder is ready: http://${HERE}\nClose this window to stop it.`));
