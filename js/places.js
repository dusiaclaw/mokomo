// Arenas in real places. They are built from the kit in stadiums.js; the same camera rules apply.
import * as THREE from 'three';
import { rough, makeFlame } from './models.js';
import { Pile } from './arenas.js';
import { box, cyl, cone, rock, ball, ringOf, pickFrom, place, floor, land, decal, ringLine, drift, shining, water, house, inward, tree, pine, cypress, all } from './stadiums.js';

const { PI, sin, cos } = Math;
/** Keeps the side of the close-attack camera free. */
const blocked = (x, z, far = 25) => x > 0 && Math.abs(z) < 6 && x < far;
/** Makes everything added to a pile since `from` smaller and moves it, so that the camera sees tall landmarks whole. */
const resize = (p, from, [cx, cz], s, [x, z]) => p.parts.slice(from).forEach(g => { g.translate(-cx, 0.9, -cz); g.scale(s, s, s); g.translate(x, -0.9, z); });
/** Houses in a ring: from angle a0 to a1, at distance d. */
function row(p, w, { a0 = 0, a1 = PI * 2, n, d, colors, roof, h = [5, 8], width, y = -0.9, gable = true, rows = 3, cols = 2, win }) {
  for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5) / n * (a1 - a0), x = cos(a) * d, z = sin(a) * d; if (blocked(x, z)) continue; house(p, w, { x, z, w: width || d * (a1 - a0) / n * 0.96, h: h[0] + (i * 7 % 5) / 4 * (h[1] - h[0]), d: 4, color: pickFrom(colors)(i), roof: pickFrom([].concat(roof))(i), a: inward(x, z), y, gable, rows, cols, win }); }
}
const lamp = (p, w, x, z, y = -0.9, color = '#ffe2a0') => { p.add(cyl(0.06, 0.1, 2.2, 6), '#3a3f48', [x, y + 1.1, z]); w.add(ball(0.2, 8, 6), color, [x, y + 2.35, z]); };
const palm = (p, x, z, h, i = 0, y = -0.9) => { for (let k = 0; k < 5; k++) p.add(cyl(0.14, 0.19, h / 5 + 0.05, 7), k % 2 ? '#9a7a52' : '#8a6b46', [x + sin(k * 0.35) * 0.35, y + h * (k + 0.5) / 5, z]); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2 + i; p.add(cone(0.28, 2.2, 4), k % 2 ? '#5d9a45' : '#6fae4e', [x + 0.35 + cos(a) * 0.95, y + h + 0.05, z + sin(a) * 0.95], [0, -a, -PI / 2 - 0.35], [1, 1, 0.45]); } };
const boat = (scene, x, z, color, sail) => { const p = new Pile(); p.add(new THREE.CylinderGeometry(0.75, 0.4, 3, 8, 1, false, 0, PI), color, [0, 0.15, 0], [PI / 2, PI / 2, 0], [1, 1, 0.8]); p.add(box(1.2, 0.12, 2.9), '#e9dcc0', [0, 0.3, 0]); if (sail) { p.add(cyl(0.05, 0.07, 3.6, 5), '#8a6b46', [0, 2, 0]); p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.6, 0], [0, 2.8]].map(q => new THREE.Vector2(...q))), { depth: 0.04, bevelEnabled: false }), sail, [0, 0.8, 0], [0, PI / 2, 0]); } const m = p.mesh(null); m.position.set(x, -1, z); m.rotation.y = x + z; scene.add(m); return t => { m.position.y = -0.95 + sin(t * 1.2 + x) * 0.1; m.rotation.z = sin(t * 0.9 + z) * 0.07; }; };
const petal = (g, n, r, len, w, color) => { g.fillStyle = color; for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * PI * 2); g.beginPath(); g.ellipse(0, -r, w, len, 0, 0, PI * 2); g.fill(); g.restore(); } };

// ---------- Liguria: a harbour village with painted houses ----------
function liguria(scene) {
  place(scene, { fog: '#bfe0ee', near: 28, far: 100, view: 'liguria.webp', sky: [[-0.2, '#e8f3f4'], [0.05, '#cfe8f2'], [0.35, '#6fb7e2'], [1, '#2c76bd']], light: '#fff6e6', ground: '#b8a68c', sun: '#ffeec4' });
  const p = new Pile(), w = new Pile();
  floor(p, ['#d8cdb8', '#cabda5', '#e2d8c6'], { edge: '#b5a78f', step: '#9b8f7b' });
  p.add(cyl(17, 17.4, 1.2, 40), '#b9ab94', [0, -1.55, 0]);
  const paint = ['#f2a65a', '#e8705a', '#f6d27a', '#f3b9a0', '#d9574f', '#fbe3b0'], roof = ['#b0563c', '#a34c36'];
  // The hill with its terraces is on the -x side, the sea on the other
  [[20.5, -0.95], [26, 1.55], [32, 4.75], [38.5, 7.95]].forEach(([d, y], k) => { for (let i = 0; i < 24; i++) { const a = 1.68 + (i + 0.5) / 24 * 2.93, h = y + 2.4, x = cos(a) * (d + 1), z = sin(a) * (d + 1); p.add(box((d + 5) * 0.128, h, 7.4), k ? ['#a89a84', '#7f9b58', '#8aa560', '#748f50'][k] : '#b9ab94', [x, y - h / 2, z], [0, inward(x, z), 0]); } });
  for (const [k, d, y] of [[0, 20.5, -0.9], [1, 26, 1.6], [2, 32, 4.8], [3, 38.5, 8]]) row(p, w, { a0: 1.75 - k * 0.02, a1: 4.55 + k * 0.02, n: 11 + k, d, colors: paint.slice(k).concat(paint.slice(0, k)), roof, h: [5.5, 8.5], width: 4.1, y, win: '#5b8a6c' });
  for (const [x, z] of [[-13.6, 6.5], [-14.4, -5.5], [-9, 12.5], [-8, -13]]) { tree(p, x, z, 2.6, '#5c9444', '#7a5638', x); for (let i = 0; i < 7; i++) p.add(ball(0.12, 6, 5), '#ffd83a', [x + cos(i * 2.4) * 0.75, 0.85 + (i % 3) * 0.3, z + sin(i * 2.4) * 0.75]); }
  for (let i = 0; i < 12; i++) cypress(p, -20 - (i % 4) * 8, (i - 6) * 5.4, 5 + i % 3, '#476b3f', 1 + (i % 4) * 2.6);
  p.add(box(3, 0.7, 16), '#a89a84', [21, -1.2, 24], [0, 0.5, 0]); p.add(cyl(0.9, 1.25, 7, 12), '#f5efe2', [25, 2.4, 31]); p.add(cyl(1.02, 1.12, 1.3, 12), '#d9574f', [25, 2.6, 31]); w.add(cyl(0.65, 0.65, 0.9, 10), '#fff1a8', [25, 6.4, 31]); p.add(cone(1.05, 0.9, 12), '#d9574f', [25, 7.3, 31]);
  scene.add(p.mesh(null)); shining(scene, w);
  const boats = [[19.5, 9.5, '#3f7fc0'], [20, -10, '#d9574f'], [24, -17, '#f2f2ea', '#fffaf0'], [33, 9, '#e8a03a', '#ffe9c0'], [38, -9, '#4b9a78', '#ffffff'], [14, 19, '#f6d27a'], [15, -19, '#4b9a78']].map(b => boat(scene, ...b));
  decal(scene, 14, g => { ringLine(g, 495, 14, '#4a4a50'); ringLine(g, 440, 6, '#4a4a50'); petal(g, 24, 392, 34, 12, '#4a4a50'); ringLine(g, 340, 6, '#4a4a50'); petal(g, 8, 185, 125, 34, '#4a4a50'); petal(g, 8, 185, 90, 18, '#f3ecdd'); ringLine(g, 46, 12, '#4a4a50'); }, { opacity: 0.7 });
  return { update: all(water(scene, { color: '#2a93bd', y: -1.35 }), ...boats, drift(scene, { n: 40, color: '#ffffff', size: 0.08, fall: 0.1, sway: 2.5 })) };
}

// ---------- Sardinia: turquoise bay, white sand, a stone tower ----------
function sardinia(scene) {
  place(scene, { fog: '#c9eef0', near: 30, far: 105, view: 'sardinia.webp', sky: [[-0.2, '#eaf8f4'], [0.04, '#c4ecf0'], [0.35, '#58b7e6'], [1, '#1f6cc0']], light: '#ffffff', ground: '#d8c9a4', sun: '#fff3d0', power: 2.8 });
  const p = new Pile(), granite = pickFrom(['#e6cfb8', '#d9bda4', '#f0dcc8']), dark = pickFrom(['#8d7d70', '#7d6e63', '#9c8c7e']);
  p.add(rough(cyl(18, 22, 1.1, 40), 0.02), '#f4e6c4', [0, -1.5, 0]); floor(p, ['#f0dfbe', '#e7d3ae', '#f6e9cf'], { edge: '#dcc7a2', step: '#cdb58d' });
  ringOf(40, 14.5, 22, (x, z, i) => { if (blocked(x, z)) return; const s = 0.6 + (i % 5) * 0.35; p.add(rock(s, 1, 0.25, i), granite(i), [x, -0.9 + s * 0.2, z], [i, i, 0], [1.3, 0.9, 1]); if (i % 4 === 0) p.add(rock(s * 0.6, 1, 0.25, i + 2), granite(i + 1), [x + 0.3, -0.7 + s * 1.05, z]); });
  // Nuraghe: a round tower of big dark stones
  for (const [nx, nz, R, H] of [[-24, -9, 5, 9], [-19.5, -16, 2.8, 5]]) for (let l = 0; l < H; l++) { const r = R * (1 - l / H * 0.36), n = Math.round(r * 5); for (let i = 0; i < n; i++) { const a = (i + (l % 2) / 2) / n * PI * 2; if (l < 2 && Math.abs(a - 0.35) < 0.22) continue; p.add(box(1.25, 0.95, 0.9), dark(i * 3 + l), [nx + cos(a) * r, -0.4 + l * 0.93, nz + sin(a) * r], [0, PI / 2 - a, (i % 3 - 1) * 0.04]); } p.add(cyl(r * 0.94, r * 0.94, 0.9, 12), '#5d5049', [nx, -0.4 + l * 0.93 - 0.05, nz]); }
  ringOf(14, 15, 20, (x, z, i) => { if (blocked(x, z) || Math.hypot(x + 22, z + 12) < 9) return; p.add(rock(0.9, 1, 0.3, i), '#5f8f4c', [x + 1, -0.6, z], [0, 0, 0], [1.4, 0.8, 1.2]); for (let k = 0; k < 4; k++) p.add(ball(0.1, 5, 4), i % 2 ? '#e66fae' : '#ffffff', [x + 1 + cos(k * 1.6) * 0.8, -0.1, z + sin(k * 1.6) * 0.7]); });
  for (const [x, z, c] of [[-6, 15.5, '#e8604a'], [1.5, 16.6, '#3a8fc9'], [-11, -13, '#f2b23a'], [5, -16, '#e8604a']]) { p.add(cyl(0.05, 0.05, 2.4, 6), '#f5f0e4', [x, 0.2, z]); for (let k = 0; k < 8; k++) p.add(new THREE.ConeGeometry(1.5, 0.6, 3, 1, false, k * PI / 4, PI / 4), k % 2 ? '#ffffff' : c, [x, 1.5, z]); p.add(box(0.8, 0.1, 1.9), c, [x + 1.2, -0.85, z]); }
  for (const [x, z, h] of [[-58, 26, 12], [-50, 48, 15], [-62, -40, 13], [30, -60, 11]]) p.add(rough(cone(h * 1.7, h, 9), 0.14, h), '#b9b48e', [x, h / 2 - 2, z]);
  scene.add(p.mesh(null)); const boats = [[27, 12, '#ffffff', '#ffffff'], [36, -14, '#3a8fc9', '#fff4d8'], [12, 33, '#e8604a', '#ffffff'], [24, -24, '#ffffff']].map(b => boat(scene, ...b));
  water(scene, { color: '#8ff0e0', y: -1.28, r: 27, inner: 17, shine: 0.3, wave: 0.01 });
  decal(scene, 14, g => { ringLine(g, 480, 12, '#3a9fb5'); g.strokeStyle = '#3a9fb5'; g.lineWidth = 9; for (const r of [400, 350]) { g.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * PI * 2, q = r + sin(a * 20) * 16; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); g.stroke(); } petal(g, 5, 95, 105, 40, '#e8785a'); }, { opacity: 0.6 });
  return { update: all(water(scene, { color: '#1fb5c4', y: -1.42 }), ...boats) };
}

// ---------- Kraków: the market square, with the dragon ----------
function krakow(scene) {
  place(scene, { fog: '#e8c9a8', near: 30, far: 105, view: 'krakow.webp', sky: [[-0.2, '#f6dcb4'], [0.05, '#f4c796'], [0.35, '#a99ac0'], [1, '#4a5f9e']], light: '#fff0de', ground: '#a08c80', sun: '#ffdcaa' });
  const p = new Pile(), w = new Pile(), brick = pickFrom(['#b4553c', '#a84c36', '#c06046']);
  land(p, '#b5a797'); floor(p, ['#c4b6a6', '#b3a595', '#d0c3b4'], { edge: '#9f9080', step: '#8d7f71' });
  ringOf(150, 11, 17, (x, z, i) => p.add(cyl(0.45, 0.45, 0.06, 6), pickFrom(['#a89a8b', '#c2b5a5'])(i), [x, -0.92, z]));
  // St Mary's: two towers of different height
  const M = -31, from = [p.parts.length, w.parts.length]; p.add(box(9, 11, 14), brick(0), [-4, 4.6, M - 8]); p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-5, 0], [5, 0], [0, 6]].map(q => new THREE.Vector2(...q))), { depth: 14, bevelEnabled: false }), '#5f8a78', [-4, 10, M - 15]);
  for (const [x, h, tall] of [[-8, 21, 1], [0.4, 17, 0]]) { p.add(box(4.4, h, 4.4), brick(tall), [x, h / 2 - 0.9, M]); for (let k = 0; k < 5; k++) { p.add(box(4.6, 0.22, 4.6), '#e6d3b4', [x, 2 + k * h / 5.4, M]); for (const u of [-0.95, 0.95]) w.add(box(0.75, 1.7, 0.1), '#ffdf9a', [x + u, 3.4 + k * h / 5.6, M + 2.22]); }
    if (tall) { p.add(cyl(1.7, 2.1, 2.6, 8), brick(2), [x, h + 0.3, M]); p.add(cone(1.7, 7, 8), '#54736b', [x, h + 5, M]); for (let k = 0; k < 8; k++) p.add(cone(0.45, 3, 6), '#54736b', [x + cos(k * PI / 4) * 1.9, h + 1.6, M + sin(k * PI / 4) * 1.9]); w.add(new THREE.TorusGeometry(1, 0.16, 6, 14), '#ffd34d', [x, h + 4.6, M], [PI / 2, 0, 0]); }
    else { p.add(ball(2.2, 10, 8), '#5f8a78', [x, h - 0.4, M], [0, 0, 0], [1, 0.8, 1]); p.add(cyl(0.7, 0.8, 1.6, 8), '#e6d3b4', [x, h + 1.7, M]); p.add(cone(0.95, 1.8, 8), '#5f8a78', [x, h + 3.3, M]); } }
  resize(p, from[0], [-4, M], 0.5, [-5, -40]); resize(w, from[1], [-4, M], 0.5, [-5, -40]);
  // Cloth Hall
  p.add(box(30, 5, 7), '#e8cf9c', [2, 1.6, 31]); p.add(box(24, 3.4, 5.4), '#dfc08a', [2, 5.6, 31]); for (let i = 0; i < 13; i++) { const x = -11.8 + i * 2.3; w.add(box(1.3, 2.4, 0.1), '#8a5a34', [x, 0.4, 27.48]); w.add(cyl(0.65, 0.65, 0.1, 12), '#8a5a34', [x, 1.6, 27.48], [PI / 2, 0, 0]); p.add(cone(0.4, 1.3, 5), '#e8cf9c', [x, 8, 28.6]); p.add(box(1.4, 0.7, 0.5), '#e8cf9c', [x, 7.4, 28.6]); }
  p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-3, 0], [3, 0], [0, 2.4]].map(q => new THREE.Vector2(...q))), { depth: 24, bevelEnabled: false }), '#a5493a', [-10, 7.2, 31], [0, PI / 2, 0]);
  const paint = ['#f0d49a', '#d98f6a', '#cfd8b0', '#e9b9a0', '#b8c9d6', '#f3e4c4'];
  row(p, w, { a0: 2.15, a1: 4.05, n: 9, d: 32, colors: paint, roof: ['#a5493a', '#8f4334'], h: [8, 11] }); row(p, w, { a0: -0.85, a1: 0.85, n: 8, d: 34, colors: paint, roof: ['#a5493a'], h: [8, 11] });
  ringOf(10, 15, 16, (x, z) => { if (!blocked(x, z)) lamp(p, w, x, z); });
  // The Wawel dragon on a rock
  const D = [-17.5, 6.5], g1 = '#5d8a52', g2 = '#74a463', at = (x, y, z) => [D[0] + x, y, D[1] + z];
  p.add(rock(2.9, 1, 0.22), '#b8ad9e', at(0, -1, 0)); p.add(ball(1, 12, 9), g1, at(-0.2, 2.7, 0), [0, 0, 0.35], [1.5, 1.25, 1.1]); p.add(ball(1, 10, 8), '#d8cf8a', at(0.35, 2.6, 0), [0, 0, 0.35], [1.15, 1, 0.85]);
  for (let k = 0; k < 7; k++) { const u = k / 6, x = 0.7 + sin(u * 2.6) * 0.75, y = 3.4 + u * 2.3; p.add(ball(0.62 - u * 0.24, 9, 7), g1, at(x, y, 0)); p.add(cone(0.15, 0.5, 4), '#e0b04a', at(x - 0.55 + u * 0.15, y + 0.1, 0), [0, 0, 1.1]); }
  p.add(box(1, 0.65, 0.8), g1, at(1.35, 5.95, 0)); p.add(box(1.1, 0.34, 0.62), g2, at(2.2, 5.95, 0)); p.add(box(0.95, 0.18, 0.55), g1, at(2.05, 5.58, 0), [0, 0, -0.25]);
  for (const s of [-1, 1]) { p.add(cone(0.13, 0.7, 5), '#e0b04a', at(0.95, 6.5, s * 0.28), [0, 0, 0.5]); w.add(ball(0.13, 7, 6), '#ffe25a', at(1.72, 6.2, s * 0.36)); p.add(cone(1.5, 3, 3), g2, at(-0.9, 4.6, s * 1.6), [s * 0.75, 0, 0.45], [1, 1, 0.12]); p.add(ball(0.5, 8, 6), g1, at(0.5, 1.5, s * 0.8), [0, 0, 0], [1.5, 0.7, 0.8]); }
  for (let k = 0; k < 8; k++) p.add(ball(0.6 - k * 0.06, 8, 6), g1, at(-1.4 - sin(k * 0.3) * 1.6, 2 - k * 0.12, k * 0.42 - 0.2)); p.add(cone(0.35, 0.8, 3), '#e0b04a', at(-2.6, 1.15, 3.2), [PI / 2, 0, 0]);
  scene.add(p.mesh(null)); shining(scene, w);
  const fire = makeFlame(0.35, 2); fire.position.set(D[0] + 2.7, 5.78, D[1]); fire.rotation.z = -1.55; scene.add(fire);
  // Pigeons walk about
  const birds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 7, 5).scale(1.5, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: '#8b93a6' }), 26), o = new THREE.Object3D(); birds.frustumCulled = false; scene.add(birds);
  decal(scene, 14, g => { ringLine(g, 490, 12, '#a5493a'); ringLine(g, 455, 5, '#e6b84e'); petal(g, 16, 390, 42, 13, '#a5493a'); ringLine(g, 320, 5, '#a5493a'); petal(g, 8, 150, 120, 30, '#3f6aa8'); petal(g, 8, 150, 80, 13, '#f3e4c4'); ringLine(g, 36, 14, '#e6b84e'); }, { opacity: 0.6 });
  return { update: t => { fire.tick(t); fire.visible = sin(t * 0.7) > 0.1; for (let i = 0; i < 26; i++) { const a = i * 2.4 + sin(t * 0.13 + i) * 0.25, d = 11.5 + (i * 0.618 % 1) * 4; o.position.set(cos(a) * d, -0.76 + Math.max(0, sin(t * 5 + i * 2)) * 0.05, sin(a) * d); o.rotation.y = -a + PI / 2; o.updateMatrix(); birds.setMatrixAt(i, o.matrix); } birds.instanceMatrix.needsUpdate = true; } };
}

// ---------- Jasło: Carpathian hills, vineyards, the wooden fort, oil lamps ----------
function jaslo(scene) {
  place(scene, { fog: '#d5e2c4', near: 28, far: 100, view: 'jaslo.webp', sky: [[-0.2, '#f3ecc8'], [0.05, '#e6ebcf'], [0.35, '#94c4dc'], [1, '#4583bd']], light: '#fff8e4', ground: '#8f9a66', sun: '#ffe9b4' });
  const p = new Pile(), w = new Pile(), wood = pickFrom(['#9a7048', '#8a623e', '#ab7f54']);
  land(p, '#86aa52'); floor(p, ['#b08a5e', '#a27d53', '#bd976a'], { edge: '#8a623e', step: '#77543a' });
  for (const [x, z, r, h] of [[-50, -30, 30, 11], [-58, 22, 34, 13], [20, -62, 36, 12], [44, 46, 34, 11], [-10, 66, 34, 12], [66, -14, 30, 9]]) p.add(rough(ball(1, 18, 10), 0.03, h), pickFrom(['#7ba04c', '#6d9446', '#8ab257'])(h), [x, -3, z], [0, 0, 0], [r, h, r]);
  // Vineyard rows
  for (let r = 0; r < 7; r++) for (let i = 0; i < 11; i++) { const x = -20 - r * 2.4, z = 6 + i * 1.7, y = -0.9 + r * 0.32; p.add(cyl(0.05, 0.06, 1.5, 4), '#7a5a3c', [x, y + 0.6, z]); p.add(rock(0.62, 0, 0.3, i + r), i % 2 ? '#5d8f3c' : '#6fa147', [x, y + 1.05, z], [0, i, 0], [0.7, 0.8, 1.3]); if ((i + r) % 2) p.add(cone(0.17, 0.45, 6), '#6a3f8a', [x + 0.42, y + 0.7, z], [PI, 0, 0]); }
  // The fort: palisade, gate with a roof, huts
  for (let i = 0; i < 46; i++) { const a = 3.55 + i / 46 * 1.75, d = 25; if (Math.abs(a - 4.5) < 0.09) continue; const x = cos(a) * d, z = sin(a) * d, h = 3.6 + (i % 3) * 0.2; p.add(cyl(0.36, 0.4, h, 7), wood(i), [x, h / 2 - 0.9, z]); p.add(cone(0.37, 0.7, 7), wood(i + 1), [x, h - 0.55, z]); }
  { const a = 4.5, x = cos(a) * 25, z = sin(a) * 25, q = inward(x, z), at = (u, y, k = 0) => [x + cos(q) * u + sin(q) * k, y, z - sin(q) * u + cos(q) * k]; for (const u of [-2.4, 2.4]) p.add(box(1.3, 6.4, 1.6), wood(2), at(u, 2.3), [0, q, 0]); p.add(box(6.6, 1.4, 2.2), wood(1), at(0, 5.2), [0, q, 0]); p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-4, 0], [4, 0], [0, 2.8]].map(v => new THREE.Vector2(...v))), { depth: 3, bevelEnabled: false }).translate(0, 0, -1.5), '#c9a559', at(0, 5.8), [0, q, 0]); }
  for (const [x, z] of [[-14, -31], [-3, -34], [8, -32]]) { p.add(box(5, 2.6, 4), wood(x), [x, 0.4, z]); p.add(cone(4.3, 3.8, 4), '#c9a559', [x, 3.5, z], [0, PI / 4, 0]); }
  // Church and houses of the town
  p.add(box(7, 6, 11), '#f3ead6', [9, 2, 35]); p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-4, 0], [4, 0], [0, 4]].map(v => new THREE.Vector2(...v))), { depth: 11, bevelEnabled: false }), '#a5503c', [9, 5, 29.5]); p.add(box(3.6, 12, 3.6), '#f3ead6', [9, 5, 28]); p.add(cone(2.9, 5, 4), '#5f7f78', [9, 13.4, 28], [0, PI / 4, 0]); w.add(cyl(0.8, 0.8, 0.1, 14), '#fff4c8', [9, 9.4, 26.15], [PI / 2, 0, 0]);
  row(p, w, { a0: 1.6, a1: 2.45, n: 5, d: 31, colors: ['#f0d08a', '#dfa88a', '#cfdcc0'], roof: '#a5503c', h: [4, 5.5], rows: 2 }); row(p, w, { a0: 0.4, a1: 1.05, n: 4, d: 31, colors: ['#cfdcc0', '#f0d08a', '#e6c0b0'], roof: '#a5503c', h: [4, 5.5], rows: 2 });
  ringOf(16, 17, 40, (x, z, i) => { if (!blocked(x, z) && !(x < -17 && z > 4) && z < 24 && z > -22) (i % 2 ? pine(p, x, z, 5, '#4f7f4a') : tree(p, x, z, 4, '#6b9a3f', '#7a5638', i)); });
  // Oil lamps: the first ones were invented by a chemist who also worked in Jasło
  const flames = []; for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI * 2, x = cos(a) * 11.4, z = sin(a) * 11.4; p.add(cyl(0.45, 0.6, 1, 8), '#8f877a', [x, -0.45, z]); p.add(ball(0.3, 10, 7), '#c9963a', [x, 0.25, z]); p.add(cyl(0.14, 0.22, 0.25, 8), '#c9963a', [x, 0.55, z]); const f = makeFlame(0.11, 0.42); f.position.set(x, 0.68, z); scene.add(f); flames.push(f); const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.9, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); glass.position.set(x, 1.08, z); scene.add(glass); }
  scene.add(p.mesh(null)); shining(scene, w);
  decal(scene, 14, g => { ringLine(g, 490, 12, '#7a2f3a'); petal(g, 12, 410, 48, 20, '#5d8f3c'); ringLine(g, 335, 6, '#7a2f3a'); g.fillStyle = '#6a3f8a'; for (const [r, n] of [[0, 4], [1, 3], [2, 2], [3, 1]]) for (let i = 0; i < n; i++) { g.beginPath(); g.arc((i - (n - 1) / 2) * 92, -90 + r * 80, 44, 0, PI * 2); g.fill(); } g.fillStyle = '#5d8f3c'; g.beginPath(); g.ellipse(60, -175, 85, 34, -0.4, 0, PI * 2); g.fill(); }, { opacity: 0.65 });
  return { update: all(drift(scene, { n: 60, color: '#fff6b0', size: 0.09, fall: 0.08, sway: 2.2 }), t => flames.forEach(f => f.tick(t))) };
}

// ---------- Swiss Alps ----------
function alps(scene) {
  place(scene, { fog: '#cfe4f2', near: 34, far: 120, view: 'alps.webp', sky: [[-0.2, '#eef6fa'], [0.05, '#d3e9f6'], [0.35, '#66aee4'], [1, '#2463b4']], light: '#f7fbff', ground: '#8fae70', sun: '#fff3d2' });
  const p = new Pile(), w = new Pile(); land(p, '#79b14c'); floor(p, ['#c8ccd0', '#b9bec4', '#d6d9dc'], { edge: '#a3a9b0', step: '#8d949c' });
  // The great crooked peak
  p.add(rough(cone(13, 19, 4), 0.05), '#8a93a3', [-12, 7.8, -72], [0.02, 0.5, -0.12]); p.add(rough(cone(6.1, 9, 4), 0.05), '#fbfdff', [-11.35, 13.1, -71.8], [0.02, 0.5, -0.12]);
  for (const [x, z, h] of [[-58, -44, 14], [26, -70, 13], [62, -36, 13], [-68, 16, 15], [-44, 62, 14], [10, 74, 16], [56, 50, 13]]) { p.add(rough(cone(h * 0.8, h, 6), 0.13, h), '#93a0b2', [x, h / 2 - 2, z]); p.add(rough(cone(h * 0.41, h * 0.5, 6), 0.1, h), '#fafdff', [x, h * 0.76 - 2, z]); }
  for (const [x, z, r] of [[-22, 7, 1], [-19, -14, 2], [15, 22, 3], [-8, 24, 4], [17, -20, 5]]) { const a = inward(x, z), at = (u, y, k = 0) => [x + cos(a) * u + sin(a) * k, y, z - sin(a) * u + cos(a) * k]; p.add(box(6, 1.8, 5), '#f0e9dc', at(0, 0), [0, a, 0]); p.add(box(6.3, 2.4, 5.2), '#9a6236', at(0, 2), [0, a, 0]); p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-4.6, 0], [4.6, 0], [0, 2.7]].map(v => new THREE.Vector2(...v))), { depth: 7, bevelEnabled: false }).translate(0, 0, -3.5), '#6b4630', at(0, 3), [0, a, 0]); p.add(box(6.2, 0.5, 0.7), '#7b4d2c', at(0, 1.3, 2.9), [0, a, 0]); for (let k = 0; k < 7; k++) p.add(ball(0.24, 6, 5), ['#e2433e', '#ff8fb0'][k % 2], at(-2.7 + k * 0.9, 1.7, 3)); for (const u of [-1.7, 0, 1.7]) w.add(box(0.9, 0.9, 0.1), '#ffe2a0', at(u, 2.4, 2.63), [0, a, 0]); }
  ringOf(44, 18, 44, (x, z, i) => { if (blocked(x, z) || i % 5 === 0) return; pine(p, x + 2, z, 4 + i % 4, pickFrom(['#3f7a4a', '#4a8a52'])(i)); });
  ringOf(60, 11, 20, (x, z, i) => p.add(ball(0.1, 5, 4), ['#ffffff', '#ffd84a', '#7a8ff0', '#ff8fb0'][i % 4], [x, -0.75, z]));
  const cow = (x, z, a, c) => { const at = (u, y, k = 0) => [x + cos(a) * u + sin(a) * k, y, z - sin(a) * u + cos(a) * k]; p.add(box(1.7, 0.9, 0.8), '#f7f2ea', at(0, 0.1), [0, a, 0]); p.add(box(0.7, 0.92, 0.82), c, at(-0.2, 0.11), [0, a, 0]); p.add(box(0.6, 0.55, 0.5), c, at(1.1, 0.5), [0, a, 0]); p.add(box(0.25, 0.3, 0.42), '#f0b8a8', at(1.45, 0.4), [0, a, 0]); p.add(ball(0.13, 6, 5), '#e0b040', at(0.95, 0.02), [0, a, 0]); for (const u of [-0.65, 0.65]) for (const k of [-0.28, 0.28]) p.add(cyl(0.09, 0.09, 0.65, 5), '#f7f2ea', at(u, -0.6, k)); };
  cow(-14.5, 1, 0.6, '#8a5a3a'); cow(-13.5, -7.5, 2.4, '#3a3634'); cow(3, 15.5, 4, '#8a5a3a'); cow(-6, -15.5, 5.3, '#3a3634');
  scene.add(p.mesh(null)); shining(scene, w);
  const cars = [0, 1].map(i => { const q = new Pile(); q.add(box(2, 1.7, 1.5), '#e2433e', [0, 0, 0]); q.add(box(2.05, 0.7, 1.55), '#cfe9f7', [0, 0.2, 0]); q.add(cyl(0.05, 0.05, 1.6, 5), '#444a55', [0, 1.6, 0]); const m = q.mesh(null); scene.add(m); return t => { const k = ((t * 0.02 + i / 2) % 1); m.position.set(-40 + k * 70, 7 + k * 12, -30 - k * 14); }; });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 72.4, 4), new THREE.MeshBasicMaterial({ color: '#444a55' })); line.position.set(-5, 15.4, -37); line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(70, 12, -14).normalize()); scene.add(line);
  decal(scene, 13.5, g => { g.fillStyle = '#d8393a'; g.beginPath(); g.arc(0, 0, 330, 0, PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(-62, -205, 124, 410); g.fillRect(-205, -62, 410, 124); ringLine(g, 490, 12, '#d8393a'); petal(g, 12, 412, 44, 16, '#ffffff'); }, { opacity: 0.8 });
  return { update: all(...cars, drift(scene, { n: 40, color: '#ffffff', size: 0.08, fall: 0.1, sway: 2.4 })) };
}

// ---------- Paris ----------
function paris(scene) {
  place(scene, { fog: '#e6c6d0', near: 30, far: 110, view: 'paris.webp', sky: [[-0.2, '#f9ddc8'], [0.05, '#f6c3b4'], [0.35, '#b89ac8'], [1, '#53609f']], light: '#fff0ec', ground: '#a39a90', sun: '#ffdcb8' });
  const p = new Pile(), w = new Pile(), iron = '#7d6253'; land(p, '#8fae6c'); floor(p, ['#ddd3c4', '#d0c5b4', '#e8dfd2'], { edge: '#bdb09d', step: '#a89b88' });
  p.add(new THREE.RingGeometry(10.8, 17, 48), '#d9c8a8', [0, -0.88, 0], [-PI / 2, 0, 0]);
  // The tower: four curved legs, three floors
  const from = [p.parts.length, w.parts.length], T = [-3, -40], half = y => 7.5 * Math.pow(1 - y / 40, 2.1) + 0.45;
  for (let k = 0; k < 20; k++) { const y0 = k * 1.95, y1 = y0 + 1.95, a = half(y0), b = half(y1), one = y0 > 17; for (const [sx, sz] of one ? [[0, 0]] : [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const from = new THREE.Vector3(T[0] + sx * a, y0 - 1, T[1] + sz * a), to = new THREE.Vector3(T[0] + sx * b, y1 - 1, T[1] + sz * b), d = to.clone().sub(from), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), t = one ? a * 2.2 : 1.9 - k * 0.1; p.add(box(t, d.length() + 0.1, t), k % 2 ? iron : '#8a6d5c', from.add(to).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]); if (!one) w.add(box(0.16, 0.16, 0.16), '#ffe9a0', [to.x, to.y, to.z + t / 2]); } }
  for (const [y, k] of [[6.6, 1.35], [15.4, 1.6], [33, 2.6]]) p.add(box(half(y + 1) * 2 * k, 0.9, half(y + 1) * 2 * k), '#6b5346', [T[0], y, T[1]]); p.add(cyl(0.05, 0.2, 4, 6), iron, [T[0], 40, T[1]]);
  for (const s of [0, 1]) p.add(new THREE.TorusGeometry(4.4, 0.3, 5, 16, PI), iron, [T[0], 1.4, T[1] + (s ? 6.2 : -6.2)]);
  resize(p, from[0], T, 0.38, [-5, -52]); resize(w, from[1], T, 0.38, [-5, -52]);
  const wall = ['#efe3cc', '#e6d8be', '#f4ead6'], opt = { colors: wall, roof: ['#6d7c92', '#7a899e'], h: [8, 9.5], gable: false, rows: 4, cols: 3, win: '#ffdc94' };
  row(p, w, { ...opt, a0: 0.75, a1: 4.05, n: 15, d: 33 }); row(p, w, { ...opt, a0: -0.85, a1: 0.7, n: 7, d: 36 });
  for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, x = cos(a) * 19, z = sin(a) * 19; if (blocked(x, z) || Math.abs(a - 4.65) < 0.35) continue; p.add(cyl(0.14, 0.18, 1.8, 6), '#6b4a33', [x, 0, z]); p.add(rock(1.25, 1, 0.1, i), i % 2 ? '#6f9f52' : '#7fae5c', [x, 1.9, z]); }
  ringOf(10, 14.5, 15.5, (x, z) => lamp(p, w, x, z)); for (const [x, z, c] of [[-13.4, 4, '#d8393a'], [-13, -4.5, '#3f6aa8'], [-5, 14, '#d8393a']]) { p.add(cyl(0.05, 0.05, 1.9, 5), '#444a55', [x, 0, z]); p.add(cone(1.25, 0.55, 10), c, [x, 1.1, z]); p.add(cyl(0.55, 0.55, 0.08, 12), '#f4ead6', [x, -0.15, z]); for (const s of [-1, 1]) p.add(box(0.4, 0.5, 0.4), '#b98a5c', [x + s * 0.85, -0.65, z]); }
  scene.add(p.mesh(null)); const lights = shining(scene, w);
  const balloons = [[-26, 17, 14, '#e8607a'], [22, 21, -26, '#f3b04b'], [18, 18, 30, '#3aa9c9']].map(([x, y, z, c], i) => { const q = new Pile(); for (let k = 0; k < 10; k++) q.add(new THREE.SphereGeometry(2.6, 2, 10, k * PI / 5, PI / 5), k % 2 ? '#fff4e0' : c, [0, 0, 0], [0, 0, 0], [1, 1.15, 1]); q.add(box(1, 0.8, 1), '#9a7048', [0, -4.3, 0]); for (const [u, v] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) q.add(cyl(0.03, 0.03, 1.8, 3), '#6b4a33', [u * 0.5, -3.2, v * 0.5]); const m = q.mesh(null); scene.add(m); return t => m.position.set(x + sin(t * 0.1 + i) * 2, y + sin(t * 0.35 + i * 2) * 0.8, z); });
  decal(scene, 14, g => { ringLine(g, 490, 10, '#5a6a94'); ringLine(g, 460, 4, '#c9a24a'); petal(g, 20, 400, 36, 11, '#5a6a94'); ringLine(g, 340, 4, '#c9a24a'); petal(g, 12, 170, 120, 24, '#e39aa6'); petal(g, 12, 120, 70, 12, '#fff4e0'); }, { opacity: 0.6 });
  return { update: all(...balloons, drift(scene, { n: 60, color: '#ffd0dc', size: 0.1, fall: -0.35 }), t => lights.material.color.setScalar(0.88 + Math.abs(sin(t * 2.3)) * 0.12)) };
}

// ---------- Egypt ----------
function egypt(scene) {
  place(scene, { fog: '#f2d9a4', near: 34, far: 115, view: 'egypt.webp', sky: [[-0.2, '#f8e2ac'], [0.05, '#f7dca6'], [0.35, '#8fc6dc'], [1, '#2f7fb8']], light: '#fff4da', ground: '#c9a468', sun: '#ffe9b0', power: 2.9 });
  const p = new Pile(), w = new Pile(), stone = pickFrom(['#e2c184', '#d6b373', '#ecd097']); land(p, '#e6c583'); floor(p, ['#e0c48e', '#d3b57d', '#ead2a2'], { edge: '#c4a468', step: '#b0915a' });
  for (const [x, z, s] of [[-24, -52, 22], [12, -58, 18], [-56, -16, 17], [20, 56, 21], [-24, 54, 15]]) { const n = 13; for (let k = 0; k < n; k++) { const q = s * (1 - k / n); p.add(box(q, s * 0.64 / n + 0.02, q), k > n - 4 && s === 18 ? '#f8ecd0' : stone(k), [x, -1 + (k + 0.5) * s * 0.64 / n, z], [0, 0.35, 0]); } }
  { const X = -22, Z = 7, at = (u, y, k) => [X + u, y, Z + k], from = [p.parts.length, w.parts.length]; p.add(box(9, 3, 3.6), stone(0), at(-1, 0.6, 0)); for (const k of [-1.3, 1.3]) p.add(box(5, 1.2, 1), stone(1), at(5, -0.3, k)); p.add(box(2.6, 3.4, 2.6), stone(2), at(2.6, 3, 0)); p.add(box(1.9, 2.4, 2), stone(0), at(3.3, 5.3, 0)); for (const s of [-1, 1]) { p.add(box(1.2, 3.2, 0.7), '#3f7fae', at(2.7, 4.6, s * 1.3), [s * 0.12, 0, 0]); for (let i = 0; i < 4; i++) p.add(box(1.24, 0.25, 0.74), '#f0c04a', at(2.7, 3.4 + i * 0.75, s * 1.3), [s * 0.12, 0, 0]); w.add(box(0.08, 0.28, 0.42), '#2c2a30', at(4.28, 5.6, s * 0.48)); } p.add(box(2.1, 0.7, 2.6), '#3f7fae', at(3, 6.6, 0)); p.add(box(0.4, 0.9, 0.4), '#f0c04a', at(4.4, 3.9, 0)); resize(p, from[0], [X, Z], 0.8, [X, Z]); resize(w, from[1], [X, Z], 0.8, [X, Z]); }
  for (const [x, z] of [[-12.5, 11.5], [-12.5, -11.5], [12.5, 13], [12.5, -13]]) { p.add(box(1.7, 0.7, 1.7), stone(1), [x, -0.6, z]); p.add(cyl(0.42, 0.75, 7, 4), '#d8a878', [x, 3.1, z], [0, PI / 4, 0]); p.add(cone(0.45, 0.8, 4), '#ffd34d', [x, 7, z], [0, PI / 4, 0]); }
  p.add(cyl(5, 5, 0.05, 24), '#3f9fae', [-13, -0.88, 24]); ringOf(18, 17, 34, (x, z, i) => { if (!blocked(x, z) && !(x < -14 && Math.abs(z - 7) < 6)) palm(p, x, z, 4 + i % 3, i); });
  ringOf(26, 40, 70, (x, z, i) => p.add(rough(ball(1, 10, 6), 0.03, i), pickFrom(['#e9ca8a', '#dfbd79'])(i), [x, -1.6, z], [0, i, 0], [11, 2.6 + i % 3, 6]));
  const flames = [0, 1, 2, 3].map(i => { const a = PI / 4 + i * PI / 2 + 0.35, x = cos(a) * 11.5, z = sin(a) * 11.5; p.add(cyl(0.5, 0.25, 0.9, 8), '#3f7fae', [x, -0.35, z]); const f = makeFlame(0.32, 1); f.position.set(x, 0.1, z); scene.add(f); return f; });
  scene.add(p.mesh(null)); shining(scene, w);
  decal(scene, 14, g => { ringLine(g, 490, 12, '#2f6f9e'); ringLine(g, 455, 6, '#c8862a'); for (let i = 0; i < 28; i++) { g.save(); g.rotate(i / 28 * PI * 2); g.fillStyle = i % 2 ? '#2f6f9e' : '#b8452f'; g.beginPath(); g.moveTo(-30, -430); g.lineTo(30, -430); g.lineTo(0, -345); g.fill(); g.restore(); } ringLine(g, 325, 5, '#c8862a'); g.strokeStyle = '#2f6f9e'; g.lineWidth = 20; g.beginPath(); g.ellipse(0, 0, 185, 88, 0, 0, PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 60, 0, PI * 2); g.fillStyle = '#2f6f9e'; g.fill(); g.beginPath(); g.moveTo(-250, -125); g.quadraticCurveTo(0, -215, 250, -125); g.moveTo(-20, 90); g.lineTo(-45, 200); g.moveTo(60, 84); g.quadraticCurveTo(120, 200, 200, 165); g.stroke(); }, { opacity: 0.6 });
  return { update: all(drift(scene, { n: 110, color: '#fff0c4', size: 0.06, fall: 0.06, sway: 3 }), t => flames.forEach(f => f.tick(t))) };
}

// ---------- Kyoto ----------
function kyoto(scene) {
  place(scene, { fog: '#f0d3dc', near: 26, far: 95, view: 'kyoto.webp', sky: [[-0.2, '#fbe6df'], [0.05, '#f8d3d2'], [0.35, '#a9b8de'], [1, '#5672b4']], light: '#fff4f4', ground: '#93a57c', sun: '#ffe6cc' });
  const p = new Pile(), w = new Pile(), red = '#d9442f', dark = '#4a3a3a'; land(p, '#8fb268'); floor(p, ['#cfc9c2', '#c0bab3', '#dcd6cf'], { edge: '#a8a19a', step: '#928b85' });
  const gate = (x, z, a, s) => { const at = (u, y) => [x + cos(a) * u * s, -0.9 + y * s, z - sin(a) * u * s]; for (const u of [-2.2, 2.2]) { p.add(cyl(0.26 * s, 0.3 * s, 5 * s, 10), red, at(u, 2.5)); p.add(cyl(0.36 * s, 0.36 * s, 0.5 * s, 10), dark, at(u, 0.25)); } p.add(box(5.6 * s, 0.36 * s, 0.36 * s), red, at(0, 3.9), [0, a, 0]); p.add(box(6.8 * s, 0.42 * s, 0.6 * s), red, at(0, 5), [0, a, 0]); p.add(box(7.4 * s, 0.26 * s, 0.8 * s), dark, at(0, 5.33), [0, a, 0]); };
  for (let k = 0; k < 6; k++) { gate(2 + k * 0.5, -19 - k * 3.2, -0.15, 1.35); gate(-2 - k * 0.5, 19 + k * 3.2, -0.15, 1.35); } gate(-19, 0, PI / 2, 1.6);
  { const X = -27, Z = -15, from = p.parts.length; for (let k = 0; k < 5; k++) { const s = 6.4 - k * 0.75, y = -0.9 + k * 3.1; p.add(box(s, 2.2, s), '#f5ece0', [X, y + 1.1, Z]); for (const u of [-1, 0, 1]) { p.add(box(0.25, 2.2, s + 0.1), red, [X + u * s * 0.46, y + 1.1, Z]); p.add(box(s + 0.1, 2.2, 0.25), red, [X, y + 1.1, Z + u * s * 0.46]); } p.add(cyl(s * 0.42, s * 1.08, 1.1, 4), '#5a6a72', [X, y + 2.7, Z], [0, PI / 4, 0]); } p.add(cyl(0.08, 0.14, 4, 6), '#e0b040', [X, 16.3, Z]); resize(p, from, [X, Z], 0.62, [-27, -21]); }
  const blossom = pickFrom(['#ffb7cd', '#ff9fbe', '#ffd0de']), cherry = (x, z, h, i) => { p.add(cyl(0.16, 0.3, h * 0.6, 7), '#5f4438', [x, h * 0.3 - 0.9, z], [0.1, 0, 0.12]); for (let k = 0; k < 5; k++) p.add(rock(h * 0.25, 1, 0.22, i + k), blossom(i + k), [x + cos(k * 1.5 + i) * h * 0.26, h * (0.62 + (k % 2) * 0.13) - 0.9, z + sin(k * 1.5 + i) * h * 0.26]); };
  ringOf(26, 16.5, 38, (x, z, i) => { if (blocked(x, z) || (Math.abs(x) < 7 && Math.abs(z) > 15) || (x < -20 && z < -6 && z > -24) || (x < -16 && Math.abs(z) < 5)) return; cherry(x, z, 4.4 + i % 3, i); });
  ringOf(8, 12.8, 13.4, (x, z) => { p.add(box(0.7, 0.25, 0.7), '#9b958f', [x, -0.8, z]); p.add(cyl(0.14, 0.18, 0.9, 8), '#aaa49e', [x, -0.25, z]); p.add(box(0.62, 0.12, 0.62), '#9b958f', [x, 0.25, z]); w.add(box(0.4, 0.36, 0.4), '#ffdf9a', [x, 0.48, z]); p.add(cone(0.62, 0.42, 4), '#8d8781', [x, 0.86, z], [0, PI / 4, 0]); });
  p.add(cyl(5.5, 5.5, 0.05, 28), '#6fa9b8', [-15, -0.89, 14]); for (let k = 0; k < 9; k++) { const a = -0.55 + k * 0.1375; p.add(box(1.05, 0.2, 2.2), red, [-15 + sin(a) * 7.2, -6.6 + cos(a) * 7.2, 14], [0, 0, -a]); } for (let k = 0; k < 7; k++) p.add(cyl(0.4, 0.4, 0.04, 9), '#5f9a5a', [-15 + cos(k * 2.4) * (2.5 + k * 0.35), -0.84, 14 + sin(k * 2.4) * (2.5 + k * 0.35)]);
  scene.add(p.mesh(null)); shining(scene, w);
  decal(scene, 14, g => { ringLine(g, 490, 12, '#c23a3a'); petal(g, 5, 210, 150, 92, '#f08fae'); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 5 * PI * 2); g.beginPath(); g.moveTo(-26, -372); g.lineTo(0, -315); g.lineTo(26, -372); g.fill(); g.restore(); } g.globalCompositeOperation = 'source-over'; ringLine(g, 48, 14, '#c23a3a'); petal(g, 10, 100, 34, 5, '#c23a3a'); }, { opacity: 0.65 });
  return { update: drift(scene, { n: 200, color: '#ffc0d4', size: 0.13, fall: -0.6, sway: 2, tall: 10, opacity: 0.95 }) };
}

// ---------- New York ----------
function newyork(scene) {
  place(scene, { fog: '#e8a98c', near: 34, far: 110, view: 'newyork.webp', sky: [[-0.2, '#ffc98a'], [0.05, '#ffad78'], [0.32, '#c77a98'], [1, '#3a3f80']], light: '#ffe8dc', ground: '#8a7f8c', sun: '#ffcf98' });
  const p = new Pile(), w = new Pile(), wall = pickFrom(['#7d6f86', '#93808c', '#6b6480', '#a58a8a', '#5f6a8a', '#b0765f']); land(p, '#6f6a78'); floor(p, ['#b9b2b8', '#aaa3ab', '#c7c0c6'], { edge: '#8f8894', step: '#7b7482' });
  p.add(new THREE.RingGeometry(12, 17.4, 48), '#4f4c5a', [0, -0.88, 0], [-PI / 2, 0, 0]); for (let i = 0; i < 30; i += 1) { const a = i / 30 * PI * 2; p.add(box(0.18, 0.03, 1.3), '#ffd34d', [cos(a) * 14.7, -0.86, sin(a) * 14.7], [0, -a, 0]); }
  const tower = (x, z, s, h, i) => { const a = inward(x, z), at = (u, y, k) => [x + cos(a) * u + sin(a) * k, y, z - sin(a) * u + cos(a) * k]; p.add(box(s, h, s), wall(i), at(0, h / 2 - 0.9, 0), [0, a, 0]); if (i % 3 === 0) { p.add(box(s * 0.7, h * 0.18, s * 0.7), wall(i + 1), at(0, h * 1.09 - 0.9, 0), [0, a, 0]); p.add(cyl(0.06, 0.2, 4, 5), '#d8d2dc', at(0, h * 1.18 + 1, 0)); } else if (i % 3 === 1) { p.add(cyl(0.9, 0.9, 1.5, 9), '#8a6044', at(s * 0.2, h + 0.4, 0)); p.add(cone(1.05, 0.7, 9), '#6b4a36', at(s * 0.2, h + 1.5, 0)); } for (let v = 0; v < h / 2.1 - 1; v++) for (let u = 0; u < 4; u++) if ((u * 7 + v * 5 + i * 3) % 5 > 1) w.add(box(s * 0.13, 0.95, 0.08), (u + v + i) % 4 ? '#ffe0a0' : '#bfe4f5', at((u - 1.5) * s * 0.23, 0.9 + v * 2.1, s / 2 + 0.02), [0, a, 0]); };
  for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2 + 0.1, x = cos(a) * 26, z = sin(a) * 26; if (!blocked(x, z, 30)) tower(x, z, 5.6, 11 + (i * 7 % 6) * 2.6, i); } for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; tower(cos(a) * 39, sin(a) * 39, 8, 24 + (i * 5 % 7) * 3.2, i + 5); }
  // Tall building with steps, and the statue
  for (const [s, h, y] of [[9, 26, 0], [6.6, 10, 26], [4.4, 6, 36], [2, 4, 42]]) p.add(box(s, h, s), '#c9b8b0', [-10, y + h / 2 - 1, -46]); p.add(cone(0.9, 9, 6), '#e8e0dc', [-10, 49, -46]);
  { const x = -19.5, z = 2, g = pickFrom(['#7fc0a8', '#6fb09a']); p.add(box(3, 2.4, 3), '#c9b49a', [x, 0.3, z]); p.add(cyl(0.6, 1.1, 3.6, 9), g(0), [x, 3.3, z]); p.add(ball(0.5, 9, 7), g(1), [x, 5.6, z]); for (let k = 0; k < 7; k++) p.add(cone(0.07, 0.6, 4), g(0), [x, 6 + sin(k * PI / 6) * 0.45, z + cos(k * PI / 6) * 0.55], [PI / 2 - k * PI / 6, 0, 0]); p.add(cyl(0.17, 0.2, 2, 7), g(1), [x + 0.1, 5.8, z - 0.95], [-0.25, 0, 0]); p.add(cyl(0.28, 0.12, 0.35, 8), '#e0b040', [x + 0.1, 6.9, z - 1.2]); w.add(cone(0.22, 0.6, 7), '#ffd34d', [x + 0.1, 7.35, z - 1.2]); }
  // Bright signs
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + 0.36, x = cos(a) * 22.6, z = sin(a) * 22.6; if (!blocked(x, z)) { w.add(box(2.6, 1.7, 0.2), ['#ff5f8a', '#3fd0e8', '#ffd34d', '#8be36a'][i % 4], [x, 2 + (i % 3) * 1.2, z], [0, inward(x, z), 0]); w.add(box(1.6, 0.35, 0.24), '#ffffff', [x, 2 + (i % 3) * 1.2, z], [0, inward(x, z), 0]); } }
  scene.add(p.mesh(null)); const glow = shining(scene, w);
  const taxis = [0, 1, 2, 3, 4].map(i => { const q = new Pile(), c = i === 3 ? '#4f8fd0' : '#ffc72e'; q.add(box(1, 0.45, 2.3), c, [0, 0.4, 0]); q.add(box(0.86, 0.42, 1.2), '#3a3f55', [0, 0.8, -0.05]); q.add(box(0.8, 0.08, 1), c, [0, 1.04, -0.05]); q.add(box(0.36, 0.16, 0.2), '#fff6d0', [0, 1.16, -0.05]); for (const x of [-0.5, 0.5]) for (const z of [-0.7, 0.7]) q.add(cyl(0.24, 0.24, 0.16, 9), '#22222c', [x, 0.22, z], [0, 0, PI / 2]); const m = q.mesh(null); scene.add(m); return t => { const d = i % 2 ? 1 : -1, r = i % 2 ? 13.5 : 15.9, a = i * 1.3 + t * 0.16 * d; m.position.set(cos(a) * r, -0.88, sin(a) * r); m.rotation.y = -a + (d > 0 ? 0 : PI); }; });
  decal(scene, 14, g => { ringLine(g, 490, 14, '#ffc72e'); for (let i = 0; i < 48; i++) { g.save(); g.rotate(i / 48 * PI * 2); g.fillStyle = i % 2 ? '#33333f' : '#ffc72e'; g.fillRect(-28, -462, 56, 26); g.fillRect(-28 + (i % 2 ? 0 : 0), -436, 56, 0); g.restore(); } g.fillStyle = '#d8443a'; g.beginPath(); g.moveTo(0, 190); g.bezierCurveTo(-290, -20, -150, -240, 0, -90); g.bezierCurveTo(150, -240, 290, -20, 0, 190); g.fill(); }, { opacity: 0.75 });
  return { update: all(...taxis, t => glow.material.color.setScalar(0.9 + sin(t * 3) * 0.1)) };
}

// ---------- Savanna in Kenya ----------
function savanna(scene) {
  place(scene, { fog: '#f2c48c', near: 32, far: 110, view: 'savanna.webp', sky: [[-0.2, '#ffd98c'], [0.05, '#ffc274'], [0.33, '#f08e62'], [1, '#6a5a90']], light: '#fff0d8', ground: '#a8854e', sun: '#ffd594', power: 2.9 });
  const p = new Pile(), rocks = pickFrom(['#b5653f', '#a65a38', '#c5754b']); land(p, '#cfa452'); floor(p, ['#c98b5a', '#bb7d4e', '#d69a68'], { edge: '#a5653c', step: '#8f5632' });
  // Snow-topped mountain
  p.add(rough(cyl(9, 40, 12, 14), 0.04), '#8d7f98', [-20, 4, -76]); p.add(rough(cyl(9.2, 18.5, 3.7, 14), 0.05), '#fbf6f2', [-20, 8.5, -76]);
  const acacia = (x, z, h, i) => { p.add(cyl(0.16, 0.3, h * 0.75, 6), '#7a5638', [x, h * 0.37 - 0.9, z], [0, 0, 0.1]); for (const s of [-1, 1]) p.add(cyl(0.09, 0.13, h * 0.45, 5), '#7a5638', [x + s * h * 0.13, h * 0.74 - 0.9, z], [0, 0, -s * 0.75]); for (const [u, v, r] of [[0, 0.98, 0.52], [-0.33, 0.88, 0.3], [0.36, 0.9, 0.32]]) p.add(rough(cyl(h * r, h * r * 0.8, h * 0.13, 11), 0.12, i), i % 2 ? '#7f9a3f' : '#8fa848', [x + u * h, h * v - 0.9, z + u * h * 0.3]); };
  ringOf(20, 18, 46, (x, z, i) => { if (!blocked(x, z)) acacia(x, z, 5 + i % 4, i); });
  ringOf(90, 11, 34, (x, z, i) => { for (let k = 0; k < 4; k++) p.add(cone(0.07, 0.8 + k * 0.14, 3), k % 2 ? '#e0bd62' : '#c9a24a', [x + k * 0.12, -0.6, z + (k % 2) * 0.14], [(k - 1.5) * 0.2, k, 0.12]); });
  for (const [x, z, s] of [[-30, 17, 4.5], [27, -28, 5], [-15, 38, 4]]) [[0, 0, 1], [0.8, 0.5, 0.7], [-0.6, 0.7, 0.75], [0.1, 0.1, 0.8]].forEach(([u, v, r], k) => p.add(rock(s * r, 1, 0.22, k), rocks(k), [x + u * s, -0.4 + (k === 3 ? s * 1.1 : 0.4), z + v * s]));
  for (const [x, z] of [[20, 24], [15, 29], [-19, -13]]) { p.add(cyl(1.9, 2, 2.2, 12), '#c98f5e', [x, 0.2, z]); p.add(cone(2.9, 2.3, 12), '#d9b766', [x, 2.4, z]); }
  scene.add(p.mesh(null));
  const giraffe = (x, z, a, s) => { const g = new THREE.Group(), q = new Pile(), y = '#f0bd5c', b = '#a8662f'; q.add(box(0.9, 1.1, 2), y, [0, 3, 0], [-0.12, 0, 0]); for (const u of [-0.3, 0.3]) for (const v of [-0.75, 0.75]) q.add(cyl(0.12, 0.13, 2.7, 6), y, [u, 1.3, v]); for (let i = 0; i < 12; i++) q.add(box(0.94, 0.26, 0.28), b, [0, 2.75 + (i % 3) * 0.28, -0.8 + (i * 0.618 % 1) * 1.6]); const body = q.mesh(null), n = new Pile(); n.add(cyl(0.2, 0.34, 3.2, 7), y, [0, 1.5, 0.35], [0.22, 0, 0]); for (let i = 0; i < 5; i++) n.add(box(0.5 - i * 0.04, 0.24, 0.5), b, [0, 0.6 + i * 0.52, 0.14 + i * 0.11], [0.22, 0, 0]); n.add(box(0.42, 0.42, 0.95), y, [0, 3.15, 0.95], [0.25, 0, 0]); for (const u of [-0.13, 0.13]) { n.add(cyl(0.04, 0.04, 0.35, 5), b, [u, 3.5, 0.65]); n.add(ball(0.06, 5, 4), '#22222c', [u * 1.7, 3.25, 0.95]); } const neck = n.mesh(null); neck.position.set(0, 3.3, 0.8); g.add(body, neck); g.position.set(x, -0.95, z); g.rotation.y = a; g.scale.setScalar(s); scene.add(g); return t => { neck.rotation.x = 0.1 + sin(t * 0.5 + x) * 0.14; neck.rotation.y = sin(t * 0.33 + z) * 0.35; }; };
  const herd = [giraffe(-20, 6, 1.4, 1.25), giraffe(-23, 1, 1.9, 0.95), giraffe(-6, -22, 0.3, 1.2), giraffe(5, 23, 3.4, 1.15)];
  decal(scene, 14, g => { ringLine(g, 490, 14, '#6b2f1f'); for (let i = 0; i < 32; i++) { g.save(); g.rotate(i / 32 * PI * 2); g.fillStyle = ['#6b2f1f', '#f0c050', '#3f7a5a', '#f6ead2'][i % 4]; g.beginPath(); g.moveTo(-38, -385); g.lineTo(0, -460); g.lineTo(38, -385); g.fill(); g.restore(); } ringLine(g, 370, 8, '#6b2f1f'); petal(g, 12, 215, 90, 14, '#6b2f1f'); g.fillStyle = '#6b2f1f'; g.beginPath(); g.arc(0, 0, 100, 0, PI * 2); g.fill(); g.fillStyle = '#f0c050'; g.beginPath(); g.arc(0, 0, 72, 0, PI * 2); g.fill(); }, { opacity: 0.7 });
  return { update: all(...herd, drift(scene, { n: 90, color: '#ffe6a8', size: 0.07, fall: 0.12, sway: 2.4 })) };
}

export { palm };
export const PLACES = { liguria, sardinia, krakow, jaslo, alps, paris, egypt, kyoto, newyork, savanna };
