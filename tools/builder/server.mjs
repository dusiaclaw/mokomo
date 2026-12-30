// Moki-Builder: node tools/builder/server.mjs, then open http://127.0.0.1:8773
// Shows the editor and, on Build, starts build.mjs, which checks the change, writes js/moki.js, runs the tests and commits to the local main branch.
// It listens on this PC only and never pushes.
import { createServer } from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url'; import path from 'node:path';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))), PORT = Number(process.env.PORT) || 8773;
const HERE = `127.0.0.1:${PORT}`, LOCAL = [HERE, `localhost:${PORT}`];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream' };
const CODE = fileURLToPath(import.meta.url), started = (await stat(CODE)).mtimeMs;
/** Runs build.mjs in a new process. Loading it here instead would keep the code from the moment this window was opened. */
const work = (what, input = '', step) => new Promise(ok => { // step(line): called for every step of a build
  const p = spawn(process.execPath, [path.join(ROOT, 'tools/builder/build.mjs'), what, ...(step ? ['live'] : [])], { cwd: ROOT, windowsHide: true, timeout: 280000 }); let out = '', err = '', rest = '';
  const take = line => { if (step && line.startsWith('{"step"')) step(line); else out += line; };
  p.stdout.setEncoding('utf8').on('data', d => { const lines = (rest + d).split('\n'); rest = lines.pop(); lines.forEach(take); });
  p.stderr.setEncoding('utf8').on('data', d => { err += d; }); p.on('error', e => { err += e.message; });
  p.on('close', () => { take(rest); try { ok(JSON.parse(out)); } catch { ok({ ok: false, blocked: 'The Moki-Builder could not start its program.', problems: ['The build program stopped:\n' + (err || out).trim().slice(0, 600)] }); } });
  p.stdin.on('error', () => {}); p.stdin.end(input);
});
/** Empty when this file itself is newer than the running program; the page then asks for a restart. */
async function state() { return (await stat(CODE)).mtimeMs === started ? work('state') : {}; }

let busy = false;
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 120000) { no(Error('too big')); req.destroy(); } }); req.on('end', () => ok(s)); req.on('error', no); });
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
      try { // one line per step, the last line is the result
        const order = await body(req); res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
        const r = await work('build', order, line => res.write(line + '\n')); return res.end(JSON.stringify(r) + '\n');
      } finally { busy = false; }
    }
    if (req.method !== 'GET') return send(405, { error: 'not allowed' });
    if (url.pathname === '/api/state') return send(200, await state());
    const name = url.pathname === '/' ? '/tools/builder/index.html' : decodeURIComponent(url.pathname), file = path.resolve(ROOT, '.' + name), type = TYPES[path.extname(file)];
    if (!file.startsWith(ROOT + path.sep) || !type || path.relative(ROOT, file).startsWith('.git')) return send(404, { error: 'not found' });
    send(200, await readFile(file), type);
  } catch (e) { if (!res.headersSent) send(e.code === 'ENOENT' ? 404 : 400, { ok: false, problems: ['That did not work.'] }); }
}).on('error', e => { console.log(e.code === 'EADDRINUSE' ? `The Moki-Builder is already running: http://${HERE}` : e.message); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => console.log(`Moki-Builder is ready: http://${HERE}\nClose this window to stop it.`));
