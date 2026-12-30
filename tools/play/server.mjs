// Shares the game with phones and PCs on the home network: node tools/play/server.mjs (or double-click Mokomo.bat).
// Only the game's own files are served: no project history, tools, tests or notes. Nothing goes on the internet;
// only the short handshake that connects two players uses the public PeerJS server.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { createSocket } from 'node:dgram';
import { execFile } from 'node:child_process'; import path from 'node:path';
import { promisify } from 'node:util'; import { gzip } from 'node:zlib';
import { ROOT, TYPES, isGame, files, fingerprint, version } from './files.mjs';

const PORT = Number(process.env.PORT) || 8770;

/** This PC's address on the home network. Picking a route sends nothing. */
const homeAddress = () => new Promise(ok => {
  const s = createSocket('udp4'); s.on('error', () => { s.close(); ok(null); });
  s.connect(9, '192.0.2.1', () => { const a = s.address().address; s.close(); ok(a); });
});

// Every file has a fingerprint. A browser that has the file already asks if it is still the same, and gets a short yes instead of the file. Code and shapes travel packed.
const pack = promisify(gzip), packed = new Map(), PACKS = ['.html', '.js', '.css', '.bin', '.webmanifest'];
async function sendGame(req, res, name) {
  const ext = path.extname(name), { hash } = await fingerprint(name), small = PACKS.includes(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), tag = `"${hash}${small ? '-z' : ''}"`;
  const head = { 'Content-Type': TYPES[ext], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ETag: tag, ...(PACKS.includes(ext) && { Vary: 'Accept-Encoding' }) };
  if ((req.headers['if-none-match'] || '').split(/,\s*/).some(x => x.replace(/^W\//, '') === tag)) { res.writeHead(304, head); return res.end(); }
  let body; if (small) { const was = packed.get(name); if (was?.hash === hash) body = was.body; else { body = await pack(await readFile(path.join(ROOT, name))); packed.set(name, { hash, body }); } head['Content-Encoding'] = 'gzip'; } else body = await readFile(path.join(ROOT, name));
  res.writeHead(200, { ...head, 'Content-Length': body.length }); res.end(req.method === 'HEAD' ? undefined : body);
}

const server = createServer(async (req, res) => {
  const end = (code, body, type = 'text/plain') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); res.end(req.method === 'HEAD' ? undefined : body); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Not allowed');
  let name; try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return end(400, 'Bad address'); }
  name = name.slice(1) || 'index.html';
  try {
    if (name === 'version.json') return end(200, JSON.stringify({ ...await version(), share: url }), 'application/json');
    if (name === 'files.json') return end(200, JSON.stringify(await files()), 'application/json');
    if (isGame(name)) return await sendGame(req, res, name);
  } catch (e) { if (e.code !== 'ENOENT') console.log(e.message); }
  end(404, 'Not found');
});
const home = await homeAddress(), url = `http://${home || 'localhost'}:${PORT}/`;
const open = () => { if (process.argv.includes('--open') && process.platform === 'win32') execFile('rundll32', ['url.dll,FileProtocolHandler', url]); };
const line = '  ' + '-'.repeat(48);
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') { console.log(e.message); process.exit(1); }
  console.log(`\n  Mokomo is already running:  ${url}\n`); open(); setTimeout(() => process.exit(0), 500);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  MOKOMO is ready\n${line}\n  Open this on every phone, tablet or PC:\n\n      ${url}\n\n${line}`);
  console.log(home ? '  - All devices must be on the same home Wi-Fi.\n  - If Windows asks about Node.js, choose Allow.\n  - Close this window to stop the game.\n' : '  This PC is not on a network, so only this PC can play.\n');
  open();
});
