// Photographs the island of Safari from above, exactly as the World Map shows it (onMap in js/safari/land.js).
// Run: EXE=<path of Chrome or Edge> node tools/world-map/make.mjs <file.jpg> [width]   Needs: npm i playwright-core (MODULES = its folder)
// The picture is the guide for painting img/worldmap.webp (4:3): whatever is painted must keep every building in its place, because the buttons of the map lie on top of it.
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)), PORT = 8600 + Math.floor(Math.random() * 90), [file, wide = '1600'] = process.argv.slice(2); if (!file) throw Error('Which file?');
const { chromium } = createRequire(process.env.MODULES ? path.join(process.env.MODULES, 'x.js') : import.meta.url)('playwright-core');
const server = spawn(process.execPath, ['tools/play/server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ executablePath: process.env.EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await browser.newPage(); await p.goto(`http://localhost:${PORT}/`);
  const url = await p.evaluate(async W => {
    const THREE = await import('three'), L = await import('/js/safari/land.js'), { wide, high, tilt } = L.MAP, s = new THREE.Scene(); s.background = new THREE.Color('#2fa9c9'); s.add(new THREE.HemisphereLight('#ffffff', '#8a9a6a', 2));
    const sun = new THREE.DirectionalLight('#fff3d8', 2.8); sun.position.set(-60, 110, 50); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.3; Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 1, far: 400 }); s.add(sun); L.buildLand(s).update(1);
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, W * high / wide, false); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; const c = new THREE.OrthographicCamera(-wide / 2, wide / 2, high / 2, -high / 2, 1, 600); c.position.set(0, Math.sin(tilt) * 250, Math.cos(tilt) * 250); c.lookAt(0, 0, 0); r.render(s, c); return r.domElement.toDataURL('image/jpeg', 0.92);
  }, Number(wide));
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log('Written:', file);
} finally { await browser.close(); server.kill(); }
