// More battle arenas, built from the kit at the top. The Moki stand at z = 3.5 and -3.5 on a round floor (y = 0).
// The camera circles up to 15 m from the middle and 1 to 5 m high: keep tall things further out than 17 m,
// and keep the +x side low (the camera for close attacks stands there).
import * as THREE from 'three';
import { rough, makeFlame } from './models.js';
import { Pile, picture, runeTexture } from './arenas.js';

const { PI, sin, cos } = Math;
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), rock = (r, d = 0, j = 0.35, s = 1) => rough(new THREE.IcosahedronGeometry(r, d), j, s);
const ball = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
/** Even but irregular places on a ring: n places between radius r0 and r1. */
const ringOf = (n, r0, r1, f) => { for (let i = 0; i < n; i++) { const a = i * 2.39996 + 0.35, d = r0 + (r1 - r0) * ((i * 0.618) % 1); f(cos(a) * d, sin(a) * d, i, a); } };
const pickFrom = list => i => list[Math.abs(Math.floor(i)) % list.length];

/** Sky, painted view all the way round, lights and shadows. */
function place(scene, { fog, near = 18, far = 72, sky, view, repeat = 4, high = 14, light, ground, amount = 2, sun, sunAt = [-9, 11, -7], power = 2.7, fill = '#9dbbd2', fillPower = 1.4 }) {
  scene.fog = new THREE.Fog(fog, near, far);
  const dome = new THREE.SphereGeometry(95, 24, 16), p = dome.attributes.position, col = [], stops = sky.map(([y, c]) => [y, new THREE.Color(c)]);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 95; let k = 1; while (k < stops.length - 1 && y > stops[k][0]) k++;
    const [y0, a] = stops[k - 1], [y1, b] = stops[k];
    col.push(...a.clone().lerp(b, Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))).toArray());
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  if (view) {
    const map = picture(view); map.repeat.set(repeat, 1);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 80, 48, 1, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
    wall.position.y = high; scene.add(wall);
  }
  scene.add(new THREE.HemisphereLight(light, ground, amount));
  const s = new THREE.DirectionalLight(sun, power); s.position.set(...sunAt); s.castShadow = true;
  s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0015; s.shadow.normalBias = 0.03;
  Object.assign(s.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 }); scene.add(s);
  const f = new THREE.DirectionalLight(fill, fillPower); f.position.set(6, 7, 10); scene.add(f);
}

/** Round battle floor made of rings of slabs on two steps. */
function floor(pile, colors, { slabs = true, edge = colors[0], step = colors[1] } = {}) {
  const pick = pickFrom(colors);
  pile.add(cyl(10.4, 10.6, 0.45, 44), step, [0, -0.7, 0]); pile.add(cyl(9.2, 9.35, 0.5, 44), edge, [0, -0.28, 0]);
  if (!slabs) return;
  for (let ring = 0; ring < 5; ring++) {
    const r0 = 1.5 + ring * 1.45, n = 8 + ring * 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i + (ring % 2) / 2) / n * PI * 2, gap = 0.035 / r0, s = new THREE.Shape();
      s.absarc(0, 0, r0 + 1.4, a0 + gap, a0 + PI * 2 / n - gap, false); s.absarc(0, 0, r0, a0 + PI * 2 / n - gap, a0 + gap, true);
      pile.add(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 3 }), pick(i * 7 + ring * 3), [0, -0.035 + (i * 13 % 5) * 0.004, 0], [-PI / 2, 0, 0]);
    }
  }
  pile.add(cyl(1.46, 1.46, 0.05, 20), pick(2), [0, 0, 0]);
}
const land = (pile, color, y = -0.95, r = 80) => pile.add(rough(new THREE.CircleGeometry(r, 40), 0.03), color, [0, y, 0], [-PI / 2, 0, 0]);

/** Paints a picture for a flat disc on the floor. draw(g) works from -512 to 512. */
function decal(scene, size, draw, { add = false, y = 0.045, opacity = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.translate(512, 512); g.lineCap = g.lineJoin = 'round'; draw(g);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), add
    ? new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    : new THREE.MeshStandardMaterial({ map, transparent: true, opacity, depthWrite: false, roughness: 0.9 }));
  m.rotation.x = -PI / 2; m.position.y = y; m.receiveShadow = !add; scene.add(m); return m;
}
const ringLine = (g, r, w, color) => { g.lineWidth = w; g.strokeStyle = color; g.beginPath(); g.arc(0, 0, r, 0, PI * 2); g.stroke(); };

/** Small drifting things: snow, sparks, petals, fireflies. fall < 0 falls, > 0 rises. */
function drift(scene, { n = 130, color, size = 0.07, fall = 0.25, sway = 1.2, wide = 28, tall = 9, opacity = 0.8, glow = false }) {
  const pos = new Float32Array(n * 3), base = Array.from({ length: n }, () => [(Math.random() - 0.5) * wide, Math.random() * tall, (Math.random() - 0.5) * wide, Math.random() * 6]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
  pts.frustumCulled = false; scene.add(pts);
  return t => {
    base.forEach(([x, y, z, k], i) => pos.set([x + sin(t * 0.3 + k) * sway, (((y + t * fall) % tall) + tall) % tall, z + cos(t * 0.24 + k) * sway], i * 3));
    geo.attributes.position.needsUpdate = true;
  };
}
/** Shapes that shine by themselves (windows, lamps, lava). */
function shining(scene, pile) { const m = pile.mesh(null, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.castShadow = m.receiveShadow = false; scene.add(m); return m; }
/** Water (or lava) with slow waves. */
function water(scene, { color, y = -1, r = 80, wave = 0.12, inner = 0, shine = 0.25, glow = null, x = 0, z = 0 }) {
  const geo = inner ? new THREE.RingGeometry(inner, r, 64, 14) : new THREE.CircleGeometry(r, 48), flat = inner ? geo : new THREE.PlaneGeometry(r * 2, r * 2, 40, 40);
  const mat = glow ? new THREE.MeshBasicMaterial({ color, flatShading: false }) : new THREE.MeshStandardMaterial({ color, roughness: shine, metalness: 0.1, flatShading: true });
  const m = new THREE.Mesh(flat, mat); m.rotation.x = -PI / 2; m.position.set(x, y, z); m.receiveShadow = !glow; scene.add(m);
  const p = flat.attributes.position, n = p.count, xs = Float32Array.from({ length: n }, (_, i) => p.getX(i)), ys = Float32Array.from({ length: n }, (_, i) => p.getY(i));
  return t => { for (let i = 0; i < n; i++) p.setZ(i, (sin(xs[i] * 0.35 + t * 1.1) + sin(ys[i] * 0.42 + t * 0.8 + xs[i] * 0.1)) * wave); p.needsUpdate = true; };
}
/** Rows of small round spectators that hop in three groups. seats: [x, y, z]. */
function crowd(scene, seats, colors, size = 0.3) {
  const groups = [0, 1, 2].map(k => seats.filter((_, i) => i % 3 === k)), m4 = new THREE.Matrix4(), geo = new THREE.CapsuleGeometry(size, size * 0.9, 2, 7), c = new THREE.Color();
  const meshes = groups.map((g, k) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), g.length);
    g.forEach(([x, y, z], i) => { m.setMatrixAt(i, m4.makeTranslation(x, y, z)); m.setColorAt(i, c.set(colors[(i * 7 + k * 3) % colors.length])); });
    m.frustumCulled = false; scene.add(m); return m;
  });
  return t => meshes.forEach((m, k) => { m.position.y = Math.abs(sin(t * 3.2 + k * 1.1)) * 0.22; });
}
/** Faces of a house with lit or dark windows. */
function house(pile, wins, { x, z, w = 3, h = 5, d = 3, color, roof, a = 0, y = -0.9, win = '#ffd98a', gable = true, rows = 2, cols = 2 }) {
  const at = (u, v, k) => [x + cos(a) * u + sin(a) * k, y + v, z - sin(a) * u + cos(a) * k];
  pile.add(box(w, h, d), color, at(0, h / 2, 0), [0, a, 0]);
  if (gable) { const s = new THREE.Shape([[-w / 2 - 0.2, 0], [w / 2 + 0.2, 0], [0, w * 0.42]].map(q => new THREE.Vector2(...q))); pile.add(new THREE.ExtrudeGeometry(s, { depth: d + 0.4, bevelEnabled: false }).translate(0, 0, -(d + 0.4) / 2), roof, at(0, h, 0), [0, a, 0]); }
  else pile.add(box(w + 0.3, 0.25, d + 0.3), roof, at(0, h + 0.1, 0), [0, a, 0]);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const k of [-1, 1]) wins.add(box(w / cols * 0.36, h / rows * 0.4, 0.08), win, at((c + 0.5) / cols * w - w / 2, (r + 0.58) / rows * h, k * (d / 2 + 0.02)), [0, a, 0]);
}
/** Turns towards the middle. */
const inward = (x, z) => Math.atan2(-x, -z);
const tree = (pile, x, z, h, leaf, trunk = '#6b4a33', i = 0, y = -0.9) => { pile.add(cyl(0.12 * h / 3, 0.2 * h / 3, h * 0.55), trunk, [x, y + h * 0.27, z]); pile.add(rock(h * 0.3, 1, 0.2, i), leaf, [x, y + h * 0.68, z]); pile.add(rock(h * 0.2, 1, 0.2, i + 3), leaf, [x + h * 0.17, y + h * 0.55, z + h * 0.08]); };
const pine = (pile, x, z, h, leaf, snow = null, y = -0.9) => { pile.add(cyl(0.12, 0.2, h * 0.3, 6), '#5a4132', [x, y + h * 0.12, z]); for (let k = 0; k < 4; k++) { const r = h * (0.27 - k * 0.055), yy = y + h * (0.32 + k * 0.18); pile.add(cone(r, h * 0.3, 8), leaf, [x, yy, z], [0, k, 0]); if (snow) pile.add(cone(r * 0.72, h * 0.2, 8), snow, [x, yy + h * 0.065, z], [0, k, 0]); } };
const cypress = (pile, x, z, h, leaf = '#3f5f3a', y = -0.9) => { pile.add(rough(cone(h * 0.13, h, 8), 0.08), leaf, [x, y + h / 2 + 0.2, z]); pile.add(cyl(0.08, 0.1, 0.5, 5), '#5a4132', [x, y + 0.2, z]); };
const all = (...f) => t => f.forEach(g => g(t));

// ---------- Night Stadium ----------
function stadium(scene) {
  place(scene, { fog: '#1b2350', near: 26, far: 95, view: 'stadium.webp', sky: [[-0.2, '#1a2148'], [0.05, '#35397a'], [0.3, '#1f2558'], [1, '#0b1030']], light: '#aebcff', ground: '#3a3f66', amount: 1.7, sun: '#f2f5ff', sunAt: [-8, 13, 6], power: 2.6, fill: '#ff9ad0', fillPower: 0.8 });
  const p = new Pile(), glow = new Pile(), seats = [];
  land(p, '#2f7a4a'); floor(p, ['#8f8aa8', '#9c97b4', '#837e9e'], { edge: '#e9edf7', step: '#c9d2ea' });
  for (let i = 0; i < 16; i++) p.add(new THREE.RingGeometry(10.8, 16.6, 6, 1, i / 16 * PI * 2, PI / 16), '#3b9159', [0, -0.88, 0], [-PI / 2, 0, 0]);
  const N = 40, rows = 8;
  for (let r = 0; r < rows; r++) for (let i = 0; i < N; i++) {
    const a = i / N * PI * 2, d = 17.6 + r * 1.35, x = cos(a) * d, z = sin(a) * d, w = d * PI * 2 / N + 0.05;
    p.add(box(w, 0.75, 1.4), ['#39406e', '#444c80'][r % 2], [x, -0.35 + r * 0.7, z], [0, PI / 2 - a, 0]);
    if (i % 10) for (const k of [-0.36, -0.12, 0.12, 0.36]) if ((i * 5 + r * 3 + k * 25) % 7 > 1) { const j = k + (r % 2) * 0.12 - 0.06; seats.push([x - sin(a) * j * w, 0.42 + r * 0.7, z + cos(a) * j * w]); }
  }
  for (let i = 0; i < N; i++) { const a = i / N * PI * 2; p.add(box(17 * PI * 2 / N, 0.9, 0.2), pickFrom(['#f3b04b', '#e8607a', '#3aa9c9', '#8dbb45'])(i / 2), [cos(a) * 16.8, -0.45, sin(a) * 16.8], [0, PI / 2 - a, 0]); }
  const beams = [];
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * PI / 2, x = cos(a) * 31, z = sin(a) * 31, yaw = inward(x, z);
    p.add(cyl(0.35, 0.6, 19, 8), '#7f89b8', [x, 8, z]); p.add(box(7, 3.6, 0.5), '#565f94', [x, 18, z], [0.3, yaw, 0]);
    for (let u = 0; u < 5; u++) for (let v = 0; v < 2; v++) { const k = (u - 2) * 1.3; glow.add(cyl(0.5, 0.5, 0.2, 10), '#fffbe0', [x * 0.985 + cos(yaw) * k, 17.3 + v * 1.4, z * 0.985 - sin(yaw) * k], [PI / 2 + 0.3, 0, -yaw]); }
    const b = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 9, 34, 20, 1, true).translate(0, -17, 0), new THREE.MeshBasicMaterial({ color: '#cdd9ff', transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    b.position.set(x, 18, z); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-x, -18, -z).normalize()); scene.add(b); beams.push(b);
  }
  scene.add(p.mesh(null)); shining(scene, glow);
  decal(scene, 13, g => { ringLine(g, 490, 12, '#ffffff'); ringLine(g, 130, 12, '#ffffff'); g.lineWidth = 12; g.beginPath(); g.moveTo(-490, 0); g.lineTo(-130, 0); g.moveTo(130, 0); g.lineTo(490, 0); g.stroke();
    g.fillStyle = '#f3b04b'; g.beginPath(); for (let i = 0; i < 10; i++) g.lineTo(cos(i * PI / 5 - PI / 2) * (i % 2 ? 40 : 95), sin(i * PI / 5 - PI / 2) * (i % 2 ? 40 : 95)); g.fill(); });
  const hop = crowd(scene, seats, ['#f3b04b', '#e8607a', '#3aa9c9', '#8dbb45', '#f5e6cc', '#a985e6']);
  // Camera flashes in the stands
  const flash = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 14), o = new THREE.Object3D(); flash.frustumCulled = false; scene.add(flash);
  return { update: all(hop, drift(scene, { n: 90, color: '#ffe08a', size: 0.1, fall: -0.5, tall: 10 }), t => {
    beams.forEach((b, i) => { b.material.opacity = 0.05 + sin(t * 0.8 + i) * 0.018; });
    for (let i = 0; i < 14; i++) { const step = Math.floor(t * 1.7 + i * 0.37), s = seats[(step * 131 + i * 977) % seats.length]; o.position.set(s[0], s[1] + 0.5, s[2]); o.scale.setScalar(Math.max(0.001, 1 - ((t * 1.7 + i * 0.37) % 1) * 5)); o.updateMatrix(); flash.setMatrixAt(i, o.matrix); } flash.instanceMatrix.needsUpdate = true;
  }) };
}

// ---------- Floating Island ----------
function island(scene) {
  place(scene, { fog: '#bfe3f2', near: 30, far: 110, view: 'island.webp', sky: [[-0.3, '#e9f6fb'], [0, '#cfeaf5'], [0.3, '#7cc3e6'], [1, '#2f7fc4']], light: '#eaf7ff', ground: '#8fae8a', amount: 2.1, sun: '#fff2cf', power: 2.8 });
  const p = new Pile(), grass = pickFrom(['#7dbb52', '#8cc75c', '#6fae4b']), stone = pickFrom(['#a08d78', '#8d7b68', '#b3a08a']);
  const islet = (x, y, z, r, i) => { p.add(rough(cyl(r, r * 0.92, r * 0.16, 12), 0.05, i), grass(i), [x, y, z]); p.add(rough(cone(r * 0.95, r * 1.35, 9), 0.18, i), stone(i), [x, y - r * 0.74, z], [PI, i, 0]); };
  p.add(rough(cyl(15, 14.2, 1.3, 26), 0.03), '#76b54e', [0, -1.55, 0]); p.add(rough(cone(14.3, 17, 14), 0.14), '#97836e', [0, -10.6, 0], [PI, 0, 0]);
  floor(p, ['#c9bda2', '#b8ab90', '#d6cbb2'], { edge: '#a89a80', step: '#8f836d' });
  ringOf(26, 11.2, 13.6, (x, z, i) => i % 3 ? p.add(rock(0.22 + (i % 4) * 0.09, 0, 0.35, i), stone(i), [x, -0.8, z]) : [0, 1, 2].forEach(k => p.add(ball(0.11, 6, 5), ['#ffd65c', '#ff8fb0', '#ffffff'][(i + k) % 3], [x + k * 0.25, -0.62, z + (k % 2) * 0.25])));
  for (const [a, h] of [[2.5, 3.4], [3.1, 4.2], [3.75, 3.1], [-1.9, 3.6]]) tree(p, cos(a) * 13.3, sin(a) * 13.3, h, '#4f9a48', '#7a5638', h);
  for (let i = 0; i < 6; i++) { const a = 1.9 + i * 0.12; p.add(rough(box(0.5, 1 + (i % 3) * 0.7, 0.5), 0.08, i), stone(i), [cos(a) * 12.4, -0.5, sin(a) * 12.4]); }
  const main = p.mesh(null); scene.add(main);
  // Neighbours that float up and down
  const far = [[-30, 3, -22, 6], [27, 7, -30, 5], [34, -3, 14, 7], [-33, 9, 16, 4.5], [4, 5, 40, 6], [-4, -4, -42, 8]].map(([x, y, z, r], i) => { const q = p; q.parts = []; islet(0, 0, 0, r, i); tree(q, r * 0.2, 0, r * 0.75, '#4f9a48', '#7a5638', i, 0.2); tree(q, -r * 0.4, r * 0.3, r * 0.5, '#62ad4e', '#7a5638', i + 2, 0.2); const m = q.mesh(null); m.position.set(x, y, z); m.userData = { y, k: i * 1.7 }; scene.add(m); return m; });
  // Sea of clouds
  const puff = new THREE.InstancedMesh(rock(1, 1, 0.18), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#9fc4d8', emissiveIntensity: 0.45 }), 120), o = new THREE.Object3D();
  ringOf(120, 14, 85, (x, z, i) => { o.position.set(x, -15 - (i % 5) * 1.4, z); o.scale.set(5 + i % 5, 2 + (i % 3) * 0.7, 5 + (i * 3) % 4); o.updateMatrix(); puff.setMatrixAt(i, o.matrix); }); puff.frustumCulled = false; scene.add(puff);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(2, 15, 1, 1), new THREE.MeshBasicMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.75, side: THREE.DoubleSide })); fall.position.set(-13.4, -8.4, -6.6); fall.rotation.y = 1.1; scene.add(fall);
  const runes = decal(scene, 11.6, g => { ringLine(g, 480, 9, '#4f9a48'); ringLine(g, 360, 6, '#4f9a48'); for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * PI * 2); g.translate(0, -420); g.fillStyle = '#4f9a48'; g.beginPath(); g.ellipse(0, 0, 14, 42, 0.5, 0, PI * 2); g.fill(); g.restore(); } }, { opacity: 0.75 });
  return { runes, update: all(drift(scene, { n: 70, color: '#ffffff', size: 0.09, fall: 0.12, sway: 2.4 }), t => { far.forEach(m => { m.position.y = m.userData.y + sin(t * 0.5 + m.userData.k) * 0.8; m.rotation.y = sin(t * 0.1 + m.userData.k) * 0.2; }); puff.rotation.y = t * 0.006; fall.material.opacity = 0.68 + sin(t * 9) * 0.06; }) };
}

// ---------- Volcano ----------
function volcano(scene) {
  place(scene, { fog: '#5a1f1c', near: 16, far: 75, view: 'volcano.webp', sky: [[-0.2, '#ff7a30'], [0.05, '#c2391f'], [0.3, '#5e1c22'], [1, '#1d0f1a']], light: '#ffe6d6', ground: '#b0654c', amount: 2.2, sun: '#ffd2a8', sunAt: [-7, 10, -9], power: 2.7, fill: '#ffc0a0', fillPower: 1.5 });
  const p = new Pile(), hot = new Pile(), black = pickFrom(['#4a3d40', '#3d3236', '#574649']), lava = pickFrom(['#ff8a24', '#ffb23a', '#ff6417']);
  floor(p, ['#5b4b4e', '#4c3e42', '#66555a'], { edge: '#3d3236', step: '#33282c' });
  ringOf(46, 11.3, 15, (x, z, i) => p.add(rock(0.3 + (i % 5) * 0.16, 0, 0.4, i), black(i), [x, -0.95, z]));
  ringOf(34, 18, 40, (x, z, i, a) => { const h = 3 + (i * 5 % 7) * 1.1; if (x > 0 && Math.abs(z) < 7) return; p.add(rough(cone(1 + h * 0.16, h, 5), 0.12, i), black(i), [x, h / 2 - 1.6, z], [sin(a) * 0.16, i, -cos(a) * 0.16]); hot.add(cyl(1.3 + h * 0.17, 1.3 + h * 0.17, 0.06, 9), lava(i), [x, -1.14, z]); });
  for (const [x, z, h] of [[-38, -34, 24], [36, -40, 19], [-30, 42, 21]]) { p.add(rough(cyl(3, h * 0.8, h, 12), 0.08, h), '#46353a', [x, h / 2 - 2, z]); hot.add(cyl(2.7, 2.9, 0.4, 12), '#ffb23a', [x, h - 1.9, z]); for (const [k, w] of [[-0.35, 0.16], [0.1, 0.24], [0.5, 0.1]]) hot.add(new THREE.CylinderGeometry(3.3, h * 0.8 + 0.5, h, 2, 1, true, inward(x, z) + k, w), lava(k * 9 + 9), [x, h / 2 - 1.8, z]); }
  scene.add(p.mesh(picture('stone.webp'))); const glow = shining(scene, hot);
  const waves = water(scene, { color: '#f0560f', y: -1.25, wave: 0.07, glow: true });
  const flames = [0, 1, 2, 3, 4, 5].map(i => { const a = (i + 0.5) / 6 * PI * 2, f = makeFlame(0.42, 1.3); f.position.set(cos(a) * 11, -0.65, sin(a) * 11); scene.add(f); return f; });
  const lights = [[-9, -9], [9, 9]].map(([x, z]) => { const l = new THREE.PointLight('#ff6a24', 26, 16, 1.7); l.position.set(x, 1.2, z); scene.add(l); return l; });
  const cracks = decal(scene, 17.5, g => { let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; g.shadowColor = '#ff5a14'; g.shadowBlur = 22; g.strokeStyle = '#ff9a3a';
    for (let i = 0; i < 11; i++) { let a = i / 11 * PI * 2 + rnd() * 0.3, r = 110; g.lineWidth = 9; g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); while (r < 480) { r += 30 + rnd() * 40; a += (rnd() - 0.5) * 0.34; g.lineTo(cos(a) * r, sin(a) * r); if (rnd() > 0.7) { g.lineTo(cos(a + 0.12) * (r + 30), sin(a + 0.12) * (r + 30)); g.moveTo(cos(a) * r, sin(a) * r); } } g.stroke(); } ringLine(g, 108, 9, '#ff9a3a'); }, { add: true });
  return { runes: cracks, update: all(waves, drift(scene, { n: 170, color: '#ffb04a', size: 0.09, fall: 0.9, glow: true, opacity: 1 }), t => { flames.forEach(f => f.tick(t)); cracks.material.opacity = 0.72 + sin(t * 1.8) * 0.22; glow.material.color.setScalar(0.9 + sin(t * 1.3) * 0.1); lights.forEach((l, i) => { l.intensity = 25 + sin(t * 7 + i * 2) * 4; }); }) };
}

// ---------- Frozen Lake ----------
function lake(scene) {
  place(scene, { fog: '#8fb4d6', near: 22, far: 85, view: 'lake.webp', sky: [[-0.2, '#dbeaf5'], [0.04, '#a9c6e4'], [0.3, '#4c6fae'], [1, '#141d4a']], light: '#dcebff', ground: '#8ea6c8', amount: 1.9, sun: '#fff0dc', power: 2.3, fill: '#8ad8ff', fillPower: 1.4 });
  const p = new Pile(), ice = new Pile(), snow = pickFrom(['#eef5fc', '#dfeaf6', '#f8fbff']), blue = pickFrom(['#8fd0ee', '#b4e4f7', '#6fbbe2']);
  p.add(rough(new THREE.RingGeometry(15, 80, 48, 3), 0.02), '#e6eff8', [0, -0.55, 0], [-PI / 2, 0, 0]);
  p.add(new THREE.CircleGeometry(17, 48), '#8cbcdc', [0, -0.72, 0], [-PI / 2, 0, 0]);
  p.add(cyl(9.2, 9.5, 0.7, 44), '#b9def0', [0, -0.36, 0]);
  ringOf(44, 15, 18.5, (x, z, i) => p.add(rock(0.8 + (i % 4) * 0.3, 1, 0.15, i), snow(i), [x, -0.75, z], [0, 0, 0], [1.4, 0.6, 1.4]));
  ringOf(20, 10.6, 13.5, (x, z, i) => { for (let k = 0; k < 3; k++) ice.add(cone(0.16 + k * 0.05, 0.7 + (i + k) % 3 * 0.32, 5), blue(i + k), [x + k * 0.27, -0.42, z + (k % 2) * 0.22], [(k - 1) * 0.3, i, (k - 1) * 0.25]); });
  ringOf(64, 20, 48, (x, z, i) => { if (!(x > 0 && Math.abs(z) < 5 && x < 24)) pine(p, x, z, 4 + (i * 3 % 5), pickFrom(['#3f6f6a', '#356059', '#4a7d74'])(i), snow(i), -0.6); });
  for (const [x, z, h] of [[-52, -36, 26], [-30, -58, 32], [44, -48, 28], [58, 10, 22], [30, 56, 30], [-48, 40, 25]]) { p.add(rough(cone(h * 0.75, h, 7), 0.12, h), '#8298bb', [x, h / 2 - 2, z]); p.add(rough(cone(h * 0.36, h * 0.48, 7), 0.1, h), '#f4f9ff', [x, h * 0.77 - 1.9, z]); }
  // A snowman watches
  const [sx, sz] = [-12.6, -3]; [[0.75, 0], [0.55, 1.05], [0.38, 1.85]].forEach(([r, y]) => p.add(ball(r, 12, 9), '#f8fbff', [sx, y - 0.1, sz])); p.add(cone(0.08, 0.5, 6), '#f08a3a', [sx + 0.55, 1.75, sz + 0.1], [0, 0, -PI / 2]); p.add(cyl(0.3, 0.3, 0.45, 10), '#3a4660', [sx, 2.3, sz]); p.add(cyl(0.5, 0.5, 0.06, 12), '#3a4660', [sx, 2.08, sz]); for (const z of [-0.13, 0.15]) p.add(ball(0.05, 6, 5), '#1c2433', [sx + 0.34, 1.95, sz + z]); p.add(new THREE.TorusGeometry(0.42, 0.1, 6, 14), '#e8607a', [sx, 1.45, sz], [PI / 2, 0, 0]);
  scene.add(p.mesh(null)); const m = ice.mesh(null); m.material.roughness = 0.2; m.material.emissive.set('#2c7fa8'); m.material.emissiveIntensity = 0.35; scene.add(m);
  const rink = decal(scene, 18.2, g => { const f = g.createRadialGradient(0, 0, 60, 0, 0, 510); f.addColorStop(0, '#d6f1fc'); f.addColorStop(1, '#8fcbe8'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 508, 0, PI * 2); g.fill();
    let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; g.strokeStyle = '#ffffffb0'; for (let i = 0; i < 34; i++) { let x = (rnd() - 0.5) * 900, y = (rnd() - 0.5) * 900, a = rnd() * 6; g.lineWidth = 1.5 + rnd() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 0.9; x += cos(a) * 60; y += sin(a) * 60; if (Math.hypot(x, y) < 495) g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = '#4f9fd0'; ringLine(g, 330, 8, '#5aa8d6'); g.lineWidth = 9; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -270); for (const y of [-110, -190]) { g.moveTo(-50, y - 50); g.lineTo(0, y); g.lineTo(50, y - 50); } g.stroke(); g.restore(); } }, { y: 0.005 });
  rink.material.roughness = 0.22;
  const lights = ['#5affc0', '#6fb8ff', '#b88aff'].map((c, i) => { const geo = new THREE.CylinderGeometry(76 - i * 4, 76 - i * 4, 15, 60, 8, true, i * 2.1, 2.2), col = [], soft = [0, 0.3, 0.75, 1, 0.8, 0.55, 0.3, 0.1, 0]; // fades out on all sides
    for (let k = 0; k < geo.attributes.position.count; k++) { const q = soft[Math.round((geo.attributes.position.getY(k) / 15 + 0.5) * 8)] * sin(geo.attributes.uv.getX(k) * PI), cc = new THREE.Color(c).multiplyScalar(q); col.push(cc.r, cc.g, cc.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const a = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); a.position.y = 34 + i * 3; scene.add(a); return a; });
  return { update: all(drift(scene, { n: 240, color: '#ffffff', size: 0.1, fall: -0.8, tall: 11, opacity: 0.95 }), t => lights.forEach((a, i) => { a.rotation.y = sin(t * 0.07 + i * 2) * 0.5; a.material.opacity = 0.4 + sin(t * 0.6 + i * 1.7) * 0.16; })) };
}

// ---------- Mushroom Forest ----------
function mushroom(scene) {
  place(scene, { fog: '#3a4a78', near: 16, far: 66, view: 'mushroom.webp', sky: [[-0.2, '#5a6a9a'], [0.05, '#6d6fae'], [0.35, '#3a3d7c'], [1, '#15183f']], light: '#c9d4ff', ground: '#4e6f62', amount: 1.9, sun: '#ffdcf0', sunAt: [-8, 12, -5], power: 2.1, fill: '#66e0d0', fillPower: 1.5 });
  const p = new Pile(), glow = new Pile(), caps = pickFrom(['#d9486a', '#7a5fd0', '#e8863a', '#3f9fb8']), stem = '#efe3cf';
  land(p, '#45705a'); p.add(rough(cyl(9.2, 9.9, 0.95, 40), 0.015), '#7a5237', [0, -0.5, 0]);
  const shroom = (x, z, h, r, i, y = -0.95) => {
    p.add(rough(cyl(r * 0.2, r * 0.32, h, 10), 0.05, i), stem, [x, y + h / 2, z]);
    p.add(new THREE.SphereGeometry(r, 16, 7, 0, PI * 2, 0, PI / 2), caps(i), [x, y + h - r * 0.12, z], [0, i, 0], [1, 0.72, 1]);
    p.add(cyl(r * 0.98, r * 0.4, r * 0.18, 16), '#f6d9c4', [x, y + h - r * 0.2, z]);
    for (let k = 0; k < 9; k++) { const a = k * 2.4 + i, e = 0.25 + (k % 3) * 0.38, s = sin(e); p.add(ball(r * (0.1 + (k % 2) * 0.05), 8, 5), '#fff6e6', [x + cos(a) * s * r * 0.98, y + h - r * 0.12 + cos(e) * r * 0.71, z + sin(a) * s * r * 0.98]); }
  };
  ringOf(26, 18, 42, (x, z, i) => { if (x > 0 && Math.abs(z) < 5.5 && x < 26) return; shroom(x, z, 5 + (i * 7 % 6) * 1.3, 2.4 + (i * 5 % 4) * 0.65, i); });
  ringOf(20, 10.7, 14.5, (x, z, i) => shroom(x, z, 0.6 + (i % 3) * 0.25, 0.32 + (i % 4) * 0.09, i));
  ringOf(44, 10.6, 24, (x, z, i) => { const h = 0.3 + (i % 4) * 0.13; glow.add(cyl(0.035, 0.05, h, 5), '#9df5e4', [x + 0.6, -0.95 + h / 2, z]); glow.add(new THREE.SphereGeometry(0.17, 8, 4, 0, PI * 2, 0, PI / 2), pickFrom(['#5ff5d8', '#8ad0ff', '#f59df0'])(i), [x + 0.6, -0.95 + h, z]); });
  ringOf(60, 11, 32, (x, z, i) => { for (let k = 0; k < 5; k++) p.add(cone(0.07, 0.7 + k * 0.1, 3), '#5f9a6a', [x, -0.7, z], [sin(k * 1.25) * 0.6, 0, cos(k * 1.25) * 0.6]); });
  scene.add(p.mesh(null)); const g = shining(scene, glow);
  decal(scene, 18.3, g2 => { g2.fillStyle = '#d8ab72'; g2.beginPath(); g2.arc(0, 0, 508, 0, PI * 2); g2.fill(); for (let r = 24, i = 0; r < 500; r += 15 + (i * 7 % 13), i++) { g2.strokeStyle = i % 3 ? '#b9854f' : '#a06f3f'; g2.lineWidth = 3 + i % 4; g2.beginPath(); for (let a = 0; a <= 64; a++) { const b = a / 64 * PI * 2, q = r + sin(b * 3 + r * 0.01) * 6 + sin(b * 7) * 3; g2.lineTo(cos(b) * q, sin(b) * q); } g2.closePath(); g2.stroke(); } g2.strokeStyle = '#8a5c33'; g2.lineWidth = 6; for (const a of [0.4, 2.2, 3.9, 5.3]) { g2.beginPath(); g2.moveTo(cos(a) * 500, sin(a) * 500); g2.lineTo(cos(a + 0.05) * 330, sin(a + 0.05) * 330); g2.stroke(); } }, { y: 0.004 });
  return { update: all(drift(scene, { n: 120, color: '#c8ff9a', size: 0.13, fall: 0.1, sway: 2, glow: true, opacity: 1 }), t => g.material.color.setScalar(0.85 + sin(t * 1.6) * 0.15)) };
}

export { box, cyl, cone, rock, ball, ringOf, pickFrom, place, floor, land, decal, ringLine, drift, shining, water, crowd, house, inward, tree, pine, cypress, all };
export const STADIUMS = { stadium, island, volcano, lake, mushroom };
