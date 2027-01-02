// The island of Safari: its shape, Moki City, the six areas around it and everything that stands on it. Always the same island, so no map has to be saved.
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { tree, rock, cone, cyl, box } from '../stadiums.js';
import { palm } from '../places.js';
import { MASTERS } from './rules.js';
import { t } from '../i18n.js';
import { buildTemple, doorOf, WIDE } from './temples.js';
import { MUSEUM, WALLS, buildMuseum, sign } from './museum.js';
import { SCHOOL, SCHOOL_WIDE, buildSchool } from './school.js';
import { HOME } from './house.js';
import { K, spread } from './scale.js';
import { FOUNTAIN_SIZE, buildFountain } from './fountains.js';
import { ARCADE, ARCADE_WIDE, nearArcade, buildArcade } from './arcade.js';
import { PIER, PORT, onPier, nearPort, buildPort } from './port.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const SIZE = 320 * K, CELLS = Math.round(230 * K), PEAK = spread([-48, -60]), CRATER = 6, CITY = 31 * K;
// The island is wider than long; SUMMITS are the snowy tops of the mountain: [x, z, how far it spreads, how high]
const RX = 122 * K, RZ = 110 * K, SUMMITS = [[68, -62, 22, 15], [34, -84, 18, 12]].map(([x, z, wide, high]) => [...spread([x, z]), wide * K, high]);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = ease(0, 1, x - X), v = ease(0, 1, z - Z); return mix(mix(hash(X, Z), hash(X + 1, Z), u), mix(hash(X, Z + 1), hash(X + 1, Z + 1), u), v) * 2 - 1; };
const wavy = (x, z) => noise(x, z) * 0.65 + noise(x * 2.1 + 7, z * 2.1) * 0.35;
export const SPRINGS = [[0, 7], [-8, 84], [-24, -46], [-72, -10], [30, -60]].map(spread), SPRING_HEIGHT = [2.4, 1.1, 3, 2.3, 3]; // where the Moki are healed: city, beach, volcano, forest, mountain
const PATHS = [[[0, 7], [0, 36], [2, 56], [0, 72], [-8, 84]], [[0, 72], [12, 78], [PORT.at[0] / K, PORT.at[1] / K]], [[2, 56], [-35, 51]], [[2, 56], [39, 52]],
  [[-10, 4], [-36, 12], [-66, 12], [-72, -10]], [[-66, 12], [-81, 34]], [[10, 4], [36, 6], [64, 6], [89, -1]], [[64, 6], [74, 39]],
  [[12, -8], [30, -22], [44, -36], [30, -60]], [[-12, -8], [-26, -24], [-32, -36], [-24, -46]], [[-32, -36], [-73, -36]],
  [[0, 0], [0, -14]], [[0, 0], [-17, 2]], [[0, 0], [17, 2]], [[0, 7], [10, 18]]].map(p => p.map(spread)); // the last four: to the doors in the city
// [x, z, where the reader comes from (x, z), [[name, x, z of the place], …]]
const CITY_WAY = ['Moki City', 0, 0];
const STREET_SIGNS = [
  [3.9, -1.5, 0, 16, [['Moki Museum', 0, -20], ['School', -21, 2], ['Arcade', 21, 2], ['Home', 12, 21]]],
  [3.6, 34.5, 0, 20, [['The Meadow', 0, 56], ['The Beach', 0, 80], ['Port', 19, 94]]],
  [-33, 7.6, -18, 6, [['The Forest', -66, 12], ['The Glass Garden', -84, 36]]],
  [34, 2.3, 18, 4, [['The Haunted Hollow', 64, 6], ['The Crooked House', 94, -2], ['The Star Observatory', 76, 44]]],
  [29.3, -17.3, 14, -10, [['The Snowy Mountain', 44, -36], ['The Windmill', 46, -40]]],
  [-27.5, -20.2, -14, -10, [['The Volcano', -32, -50], ['The Temple of Fire', -78, -36]]],
  [5, 52.4, 0, 36, [['The House of Strong Strokes', -40, 50], ['The Fairy Tower', 44, 52], ['The Beach', 0, 80], CITY_WAY]],
  [-3.6, 69, 1, 56, [['Port', 19, 94], ['Beach spring', -8, 84], CITY_WAY]],
  [-62.5, 16, -45, 12, [['The Glass Garden', -84, 36], ['Forest spring', -72, -10], CITY_WAY]],
  [61, 10, 45, 6, [['The Crooked House', 94, -2], ['The Star Observatory', 76, 44], CITY_WAY]],
  [-35.5, -32.6, -26, -24, [['The Temple of Fire', -78, -36], ['Volcano spring', -24, -46], CITY_WAY]],
].map(([x, z, fx, fz, ways]) => [...spread([x, z]), ...spread([fx, fz]), ways.map(([name, tx, tz]) => [name, ...spread([tx, tz])])]);
const BOARD = 3.1, HIGH = 0.62, TIP = 0.34;
/** A wooden board with a pointed end towards +x and the name written on both sides. */
function board(text, wood) {
  const g = new THREE.Group(), l = BOARD / 2, h = HIGH / 2, shape = new THREE.Shape([[-l, -h], [l - TIP, -h], [l, 0], [l - TIP, h], [-l, h]].map(q => new THREE.Vector2(...q)));
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05), wood); body.castShadow = true; g.add(body);
  for (const side of [1, -1]) { // on the back the point is on the left
    const dots = 128, c = document.createElement('canvas'); c.width = Math.round(BOARD * dots); c.height = Math.round(HIGH * dots);
    const d = c.getContext('2d'), W = c.width, H = c.height, T = TIP * dots;
    d.save(); if (side < 0) { d.translate(W, 0); d.scale(-1, 1); }
    d.beginPath(); d.moveTo(0, 0); d.lineTo(W - T, 0); d.lineTo(W, H / 2); d.lineTo(W - T, H); d.lineTo(0, H); d.closePath(); d.clip();
    d.fillStyle = '#a9743f'; d.fillRect(0, 0, W, H);
    for (let n = 0; n < 16; n++) { const v = (n + 0.5) / 16 * H; d.strokeStyle = n % 3 ? 'rgba(90,52,22,.28)' : 'rgba(230,185,130,.25)'; d.lineWidth = 2 + n % 4; d.beginPath(); d.moveTo(0, v); d.bezierCurveTo(W * 0.3, v + 7 * Math.sin(n * 2.3), W * 0.6, v - 7 * Math.sin(n * 1.7), W, v + 3 * Math.sin(n)); d.stroke(); }
    d.strokeStyle = '#5a3a20'; d.lineWidth = 12; d.stroke(); d.fillStyle = '#4a2f19'; for (const v of [0.28, 0.72]) { d.beginPath(); d.arc(22, v * H, 5, 0, 2 * PI); d.fill(); }
    d.restore();
    let px = H * 0.72; const room = W - T - 60; do d.font = `bold ${px}px Arial, Helvetica, sans-serif`; while (d.measureText(text).width > room && (px *= 0.95) > 8);
    d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillStyle = '#fff8e8'; d.shadowColor = 'rgba(40,20,5,.85)'; d.shadowOffsetX = 2; d.shadowOffsetY = 3; d.fillText(text, W / 2 - side * T * 0.4, H * 0.53);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(BOARD, HIGH), new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.5, roughness: 0.8 })); face.position.z = side * 0.056; face.rotation.y = side > 0 ? 0 : PI; g.add(face);
  }
  return g;
}
const toPath = (x, z) => { let d = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], bx = p[i][0] - ax, bz = p[i][1] - az, k = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, Math.hypot(x - ax - bx * k, z - az - bz * k)); } return d + noise(x * 0.5, z * 0.5) * 0.4; };
const toPeak = (x, z) => Math.hypot(x - PEAK[0], z - PEAK[1]);
const TEMPLES = MASTERS.map(q => ({ q, x: q.at[0], z: q.at[1] }));
const [SX, SZ] = SCHOOL.at, toSchool = (x, z) => Math.hypot(x - SX, z - SZ);
const [MX, MZ] = MUSEUM.at, toMuseum = (x, z) => Math.hypot(x - MX, z - MZ);
function shape(x, z) { let h = wild(x, z);
  for (const s of TEMPLES) { const d = Math.hypot(x - s.x, z - s.z); if (d < 13) h = mix(s.y ??= Math.max(1, wild(s.x, s.z)), h, ease(7, 13, d)); } return h; } // every temple stands on a flat place
function wild(x, z) {
  const a = Math.atan2(z / RZ, x / RX), r = Math.hypot(x / RX, z / RZ) / (1 + noise(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2) * 0.07), land = 1 - ease(0.8, 1.08, r);
  let h = 2.3 + wavy(x * 0.045 / K, z * 0.045 / K) * 2.1; h = mix(h, 2.4, 1 - ease(CITY + 2, CITY + 13 * K, Math.hypot(x, z))); // the city stands on flat ground
  h = mix(h, 0.95 + wavy(x * 0.06, z * 0.06) * 0.35, ease(64 * K, 82 * K, z)); h = mix(-3.4, h, land);
  for (const [mx, mz, wide, high] of SUMMITS) h += Math.pow(Math.max(0, 1 - Math.hypot(x - mx, z - mz) / wide), 1.35) * high;
  const v = toPeak(x, z); h += Math.pow(Math.max(0, 1 - v / (37 * K)), 1.35) * 21; if (v < CRATER + 3) h = Math.min(h, mix(14.15, 18, ease(CRATER + 1, CRATER + 2.6, v))); // a ledge around the lava, then the wall
  SPRINGS.forEach(([sx, sz], i) => { const d = Math.hypot(x - sx, z - sz); if (d < 7) h = mix(SPRING_HEIGHT[i], h, ease(3, 7, d)); }); return h;
}
// The heights are kept on a grid, so that feet stand exactly on the ground that is drawn
const grid = new Float32Array((CELLS + 1) ** 2), unit = SIZE / CELLS; for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) grid[j * (CELLS + 1) + i] = shape(i * unit - SIZE / 2, j * unit - SIZE / 2);
const G = (i, j) => grid[j * (CELLS + 1) + i];
export function ground(x, z) { const h = terrain(x, z); return onPier(x, z) ? Math.max(PIER.y, h) : h; } // the planks of the pier carry over the water
function terrain(x, z) {
  const u = clamp((x + SIZE / 2) / unit, 0, CELLS - 0.001), v = clamp((z + SIZE / 2) / unit, 0, CELLS - 0.001), i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, b = G(i, j + 1), d = G(i + 1, j);
  if (fx + fz < 1) { const a = G(i, j); return a + (d - a) * fx + (b - a) * fz; } const c = G(i + 1, j + 1); return c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}
export const steep = (x, z) => Math.hypot(ground(x + 0.7, z) - ground(x - 0.7, z), ground(x, z + 0.7) - ground(x, z - 0.7)) / 1.4;
/** Down in the crater, on the ledge around the lava: walking is always possible here, but the wall is too steep. */
export const inCrater = (x, z) => toPeak(x, z) < CRATER + 1.15;
/** The way out of the crater: foot, top edge and the place where the player steps off, each [x, y, z]; turn: the direction out. */
export const LADDER = (() => { const turn = -0.55, on = r => [PEAK[0] + Math.sin(turn) * r, PEAK[1] + Math.cos(turn) * r], y = r => ground(...on(r)), at = (r, up = 0) => { const [x, z] = on(r); return [x, y(r) + up, z]; }; let edge = CRATER + 1.5; for (let r = edge; r < CRATER + 4; r += 0.1) if (y(r) > y(edge) + 0.02) edge = r; return { turn, foot: at(CRATER + 0.75), edge: at(edge, 0.1), off: at(edge + 0.9) }; })();
// Which area a place belongs to: the city in the middle, the beach along the south, and around them whichever heart is nearest
const HEARTS = Object.fromEntries(Object.entries({ meadow: [0, 54], forest: [-74, 14], hollow: [76, 12], mountain: [48, -62], volcano: [-50, -62] }).map(([r, at]) => [r, spread(at)]));
export function regionAt(x, z) {
  if (Math.hypot(x, z) < CITY) return 'city';
  const wx = x + noise(x * 0.07, z * 0.07) * 5, wz = z + noise(z * 0.07 + 3, x * 0.07) * 5; if (wz > 70 * K) return 'beach';
  let best = 'meadow', d = 1e9; for (const [r, [hx, hz]] of Object.entries(HEARTS)) { const e = Math.hypot(wx - hx, wz - hz); if (e < d) { d = e; best = r; } } return best;
}

const TONES = { city: ['#d9d3c6', '#cfc8ba', '#e2ddd1'], meadow: ['#86bf55', '#74ae48', '#98cb62'], forest: ['#4d8f45', '#43803f', '#5a9b4c'], beach: ['#f0dba6', '#e8cf95', '#f5e4b8'], hollow: ['#8a7d9c', '#7d7090', '#968aa8'], mountain: ['#eef5fa', '#e0ebf4', '#f8fbfd'], volcano: ['#5b4a47', '#4b3d3d', '#6b5650'] };
const ROADS = { forest: '#c9a870', hollow: '#b3a48c', mountain: '#c4d2dd', volcano: '#83695c' };
export function toneAt(x, z, y = ground(x, z)) {
  const region = regionAt(x, z), n = hash(Math.round(x * 3), Math.round(z * 3)), path = toPath(x, z), pick = () => TONES[region][n < 0.45 ? 0 : n < 0.75 ? 1 : 2];
  if (onPier(x, z) && y >= PIER.y - 0.06) return '#a8743c'; if (y < 0.12) return '#c9b27c';
  if (region === 'city') { const d = Math.hypot(x, z - 7 * K); return path < 1.7 || (d > 7 && d < 8.6) || Math.hypot(x, z) > CITY - 1.4 ? '#b9b0a0' : pick(); }
  if (toPeak(x, z) < CRATER) return '#ff7a2a'; if (region !== 'beach' && path < 1.5) return ROADS[region] ?? '#d9bd86';
  for (const s of TEMPLES) if (Math.hypot(x - s.x, z - s.z) < 6.3 + noise(x, z) * 0.5) return n > 0.5 ? '#d8c6a2' : '#cbb78f';
  if (region !== 'beach' && region !== 'volcano' && y < 0.8) return TONES.beach[n < 0.5 ? 0 : 1]; // the shore
  if (region === 'volcano' && noise(x * 0.35, z * 0.35) > 0.74) return '#b5432b'; return pick();
}

export function buildLand(scene) {
  let seed = 77; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); }, blocks = [], glowing = [], c = new THREE.Color();
  // Ground: one colour for each triangle
  { const pos = [], col = [], P = (i, j) => [i * unit - SIZE / 2, G(i, j), j * unit - SIZE / 2];
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { if (Math.max(G(i, j), G(i + 1, j), G(i, j + 1), G(i + 1, j + 1)) < -2.6) continue; for (const t of [[P(i, j), P(i, j + 1), P(i + 1, j)], [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]]) { const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3, mz = (t[0][2] + t[1][2] + t[2][2]) / 3; c.set(toneAt(mx, mz, my)); for (const p of t) { pos.push(...p); col.push(c.r, c.g, c.b); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })); m.receiveShadow = true; scene.add(m); }
  const sea = new THREE.Mesh(new THREE.CircleGeometry(320 * K, 64).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#2fa9c9', roughness: 0.25, transparent: true, opacity: 0.86 })); scene.add(sea);
  // Things are gathered in tiles, so that only the ones in view are drawn
  const piles = new Map(), spare = new Pile(), at = (x, z) => { if (nearPort(x, z) || nearArcade(x, z)) return spare; const k = `${Math.floor(x / 42)},${Math.floor(z / 42)}`; // spare: never drawn, so that the port is clear and everything else stays where it was
    if (!piles.has(k)) piles.set(k, new Pile()); return piles.get(k); }, block = (x, z, r, tall = 0) => blocks.push([x, z, r, tall]); // tall: how wide it is above, where the camera would be
  const free = (x, z, r) => blocks.every(b => Math.hypot(b[0] - x, b[1] - z) > b[2] + r) && Math.hypot(x, z) > CITY + r && SPRINGS.every(s => Math.hypot(s[0] - x, s[1] - z) > 5 + r) && TEMPLES.every(s => Math.hypot(s.x - x, s.z - z) > 7.5 + r);
  // Moki City: houses around the ring (the player's own is put up by world.js because it bears the name), lamps, benches and signposts
  block(...HOME.at, 2.9, 3.1);
  const HOUSES = [[-15, -20, '#f4e3c3', '#c9543a'], [15, -20, '#f0c9a0', '#4d7ea8'], [-25, -8, '#f6d8d0', '#6d8f4e'], [25, -8, '#dfe9ef', '#a8672f'], [-23, 15, '#fff0c8', '#7a5ba8'], [23, 15, '#e3f0d8', '#c9543a'], [-11, 25, '#f6d8d0', '#4d7ea8']].map(([x, z, ...rest]) => [...spread([x, z]), ...rest]);
  for (const [x, z, wall, roof] of HOUSES) {
    const a = Math.atan2(-x, -z), y = ground(x, z), p = at(x, z), w = 4.4, d = 3.8, sin = Math.sin(a), cos = Math.cos(a), put = (geo, color, dx, dy, dz, r = [0, 0, 0], s) => p.add(geo, color, [x + dx * cos + dz * sin, y + dy, z - dx * sin + dz * cos], [r[0], a + r[1], r[2]], s);
    put(box(w, 3, d), wall, 0, 1.4, 0); const roofShape = new THREE.CylinderGeometry(2.75, 2.75, w + 0.9, 3, 1).rotateZ(PI / 2).rotateX(-PI / 2).scale(1, 0.62, 1); put(roofShape, roof, 0, 3.72, 0); put(box(1, 1.9, 0.12), '#7c4d22', -0.8, 0.9, d / 2 + 0.04); put(box(1.1, 0.95, 0.12), '#bfe6f2', 1, 1.65, d / 2 + 0.04); put(box(1.3, 0.14, 0.24), '#fff3d6', 1, 1.12, d / 2 + 0.08); put(box(0.55, 1.5, 0.55), '#a56b52', 1.2, 4.6, -0.5); for (const k of [-1, 1]) put(box(0.12, 0.95, 1.1), '#bfe6f2', k * (w / 2 + 0.03), 1.65, 0);
    block(x, z, 2.9, 3.1);
  }
  for (const [x, z] of [[-6, -6], [6, -6], [-9, 14], [6.5, 16], [-4, 28], [4.5, 28], [-27, 9], [27, 9], [16, -12], [-16, -12]].map(spread)) { const y = ground(x, z), p = at(x, z); p.add(cyl(0.08, 0.13, 3, 7), '#3f4750', [x, y + 1.5, z]); p.add(rock(0.3, 1, 0, 1), '#ffe9a8', [x, y + 3.15, z]); p.add(cone(0.42, 0.28, 8), '#3f4750', [x, y + 3.5, z]); block(x, z, 0.3); }
  for (const [x, z] of [[-7.5, 5], [7.5, 5], [-5, 13.5], [5, 13.5]].map(spread)) { const y = ground(x, z), p = at(x, z), a = Math.atan2(-x, 7 * K - z); p.add(box(1.9, 0.14, 0.6), '#a8743c', [x, y + 0.55, z], [0, a, 0]); for (const k of [-0.75, 0.75]) { const X = x + Math.cos(a) * k, Z = z - Math.sin(a) * k; p.add(box(0.14, 0.62, 0.56), '#3f4750', [X, y + 0.24, Z], [0, a, 0]); p.add(box(0.14, 0.75, 0.1), '#3f4750', [X - Math.sin(a) * 0.31, y + 0.85, Z - Math.cos(a) * 0.31], [0, a, 0]); } p.add(box(1.9, 0.6, 0.12), '#a8743c', [x - Math.sin(a) * 0.32, y + 0.95, z - Math.cos(a) * 0.32], [0, a, 0]); block(x, z, 0.8); }
  // Wooden fingerposts at every gate of the city and at the main crossings: each board points towards its place
  const wood = new THREE.MeshStandardMaterial({ color: '#6d4526', roughness: 0.85 });
  const posts = STREET_SIGNS.map(([x, z, fx, fz, ways]) => {
    const y = ground(x, z), g = new THREE.Group(), top = 1.35 + ways.length * 0.7; g.position.set(x, y, z);
    const see = Math.atan2(-(z - fz), x - fx); // the way the reader looks
    ways.forEach(([name, tx, tz], k) => {
      // A board seen end on cannot be read, so it is turned at least 50 degrees away from the reader's eye
      let a = Math.atan2(-(tz - z), tx - x) - see; a = Math.atan2(Math.sin(a), Math.cos(a)); a = (a < 0 ? -1 : 1) * clamp(Math.abs(a), 0.87, PI - 0.87);
      const yaw = see + a, m = board(t(name), wood); m.position.set(Math.cos(yaw) * (BOARD / 2 - 0.2), top - 0.4 - k * 0.7, -Math.sin(yaw) * (BOARD / 2 - 0.2)); m.rotation.y = yaw; g.add(m); });
    const p = at(x, z); p.add(cyl(0.11, 0.14, top, 8), '#5a3a20', [x, y + top / 2, z]); p.add(cone(0.19, 0.24, 8), '#4a2f19', [x, y + top + 0.11, z]); block(x, z, 0.35); scene.add(g); return g; });
  // The city wall, open wherever a road goes through, with a tower on each side of the gate
  { const R = CITY - 0.6, n = Math.round(76 * K), long = 2 * PI * R / n, spot = i => [Math.sin(i / n * 2 * PI) * R, Math.cos(i / n * 2 * PI) * R], gate = i => toPath(...spot((i + n) % n)) < 2.9;
    for (let i = 0; i < n; i++) { if (gate(i)) continue; const a = i / n * 2 * PI, [x, z] = spot(i), y = ground(x, z), p = at(x, z);
      p.add(box(long + 0.06, 1.5, 0.6), '#cfc4ae', [x, y + 0.65, z], [0, a, 0]); p.add(box(long + 0.1, 0.22, 0.8), '#e6dccb', [x, y + 1.5, z], [0, a, 0]);
      for (const k of [-0.33, 0, 0.33]) block(x + Math.cos(a) * long * k, z - Math.sin(a) * long * k, 0.5);
      for (const s of [-1, 1]) if (gate(i + s)) { const X = x + Math.cos(a) * long * 0.5 * s, Z = z - Math.sin(a) * long * 0.5 * s; p.add(box(1, 2.6, 1), '#cfc4ae', [X, y + 1.2, Z], [0, a, 0]); p.add(cone(0.85, 0.8, 4), '#b5563f', [X, y + 2.9, Z], [0, a + PI / 4, 0]); block(X, Z, 0.6); } } }
  // The temples of the seven painters
  const temples = TEMPLES.map(s => { const m = buildTemple(s.q, ground(s.x, s.z)), [x, z] = doorOf(s.q); scene.add(m.g); block(s.x, s.z, WIDE, WIDE); return { ...m, q: s.q, x: s.x, z: s.z, y: ground(s.x, s.z), door: [x, z] }; });
  const museum = buildMuseum(ground(MX, MZ)); scene.add(museum.g); for (const [x, z, r] of WALLS) block(MX + x * Math.cos(MUSEUM.turn) + z * Math.sin(MUSEUM.turn), MZ - x * Math.sin(MUSEUM.turn) + z * Math.cos(MUSEUM.turn), r, r > 1 ? r : 0);
  // Plants and rocks
  const pine = (p, x, z, h, y) => { p.add(cyl(0.16, 0.22, h * 0.3, 7), '#6b4a33', [x, y + h * 0.15, z]); for (let q = 0; q < 3; q++) { p.add(cone(h * (0.34 - q * 0.08), h * 0.36, 8), '#33725f', [x, y + h * (0.38 + q * 0.22), z]); p.add(cone(h * (0.17 - q * 0.04), h * 0.16, 8), '#ffffff', [x, y + h * (0.48 + q * 0.22), z]); } };
  const bare = (p, x, z, h, y, tone) => { p.add(cyl(0.08, 0.2, h, 6), tone, [x, y + h / 2 - 0.1, z], [0.08, 0, 0.1]); for (let q = 0; q < 3; q++) p.add(cyl(0.03, 0.07, 1.1, 5), tone, [x + Math.cos(q * 2.1) * 0.35, y + h * (0.55 + q * 0.13), z + Math.sin(q * 2.1) * 0.35], [Math.sin(q * 2.1) * 0.9, 0, -Math.cos(q * 2.1) * 0.9]); };
  const boulder = (x, z, y, i, s, tones) => { at(x, z).add(rock(s, 0, 0.36, i), tones[i % tones.length], [x, y + s * 0.3, z], [rnd(3), rnd(3), 0]); if (s > 0.55) block(x, z, s * 0.9); };
  for (let i = 0; i < Math.round(2600 * K * K); i++) {
    const x = rnd(-128 * K, 128 * K), z = rnd(-118 * K, 118 * K), y = ground(x, z), r = regionAt(x, z), k = rnd(); if (r === 'city' || y < 0.35 || toPath(x, z) < 3) continue;
    if (r === 'meadow') {
      const wood = noise(x * 0.05 + 9, z * 0.05) > 0.25;
      if (k < (wood ? 0.35 : 0.03) && free(x, z, 1.6)) { const h = rnd(3.2, 5.2); tree(at(x, z), x, z, h, ['#4f9440', '#61a549', '#7db24b'][i % 3], '#6b4a33', i, y - 0.1); block(x, z, 0.5, h * 0.36 + 0.3); }
      else if (free(x, z, 0.2)) { if (i % 3) for (let q = 0; q < 4; q++) { const X = x + rnd(-0.8, 0.8), Z = z + rnd(-0.8, 0.8), Y = ground(X, Z); at(x, z).add(cyl(0.02, 0.03, 0.34, 4), '#4f9440', [X, Y + 0.16, Z]); at(x, z).add(rock(0.11, 0, 0, i + q), ['#ffffff', '#ffd23f', '#f27fa5', '#8f7be8', '#ff7a5a'][(i + (q >> 1)) % 5], [X, Y + 0.36, Z]); } else for (let q = 0; q < 5; q++) at(x, z).add(cone(0.07, rnd(0.35, 0.65), 4), '#5f9f42', [x + Math.cos(q * 1.3) * 0.2, y + 0.22, z + Math.sin(q * 1.3) * 0.2], [Math.sin(q * 1.3) * 0.35, 0, -Math.cos(q * 1.3) * 0.35]); }
    } else if (r === 'forest') {
      if (k < 0.5 && free(x, z, 1.4)) { const h = rnd(4, 7); tree(at(x, z), x, z, h, ['#2f6f38', '#3f8445', '#2b6046'][i % 3], '#5a3f2c', i, y - 0.1); block(x, z, 0.5, h * 0.36 + 0.3); }
      else if (k < 0.58 && free(x, z, 1)) { const s = rnd(0.5, 1.4), p = at(x, z); p.add(cyl(0.14 * s, 0.2 * s, 0.8 * s, 8), '#f6ecd8', [x, y + 0.4 * s, z]); p.add(cone(0.62 * s, 0.55 * s, 10), i % 2 ? '#e4573d' : '#c78be0', [x, y + 0.98 * s, z]); block(x, z, 0.3 * s); }
      else if (k > 0.8 && free(x, z, 0.2)) for (let q = 0; q < 5; q++) at(x, z).add(cone(0.09, rnd(0.4, 0.8), 4), '#3f8445', [x + Math.cos(q * 1.3) * 0.25, y + 0.25, z + Math.sin(q * 1.3) * 0.25], [Math.sin(q * 1.3) * 0.5, 0, -Math.cos(q * 1.3) * 0.5]);
    } else if (r === 'hollow') {
      if (k < 0.2 && free(x, z, 1.6)) { bare(at(x, z), x, z, rnd(2.6, 4.6), y, '#3a2c3f'); block(x, z, 0.4); }
      else if (k < 0.3 && free(x, z, 1.1)) { const p = at(x, z), a = rnd(-0.5, 0.5); p.add(box(0.75, 0.9, 0.2), '#c4bdd0', [x, y + 0.4, z], [0.06, a, 0.08]); p.add(new THREE.CylinderGeometry(0.375, 0.375, 0.2, 12).rotateX(PI / 2), '#c4bdd0', [x, y + 0.85, z], [0.06, a, 0.08]); block(x, z, 0.5); }
      else if (k > 0.94 && free(x, z, 1.4)) boulder(x, z, y, i, rnd(0.4, 1.1), ['#5d5370', '#6f6484']);
      else if (k > 0.86 && free(x, z, 0.4)) for (let q = 0; q < 3; q++) at(x, z).add(rock(0.12, 0, 0, i + q), '#ff8a1e', [x + rnd(-0.6, 0.6), y + 0.12, z + rnd(-0.6, 0.6)]);
    } else if (r === 'mountain') {
      if (k < 0.24 && free(x, z, 1.8) && steep(x, z) < 0.8) { const h = rnd(3, 5.6); pine(at(x, z), x, z, h, y - 0.1); block(x, z, 0.5, h * 0.34 + 0.3); }
      else if (k < 0.34 && free(x, z, 1.4)) boulder(x, z, y, i, rnd(0.5, 1.6), ['#9db4c8', '#c3d2de', '#8496a8']);
    } else if (r === 'beach') {
      if (k < 0.13 && y > 0.6 && free(x, z, 2.4)) { palm(at(x, z), x, z, rnd(3.6, 5.6), i, y - 0.1); block(x, z, 0.4); }
      else if (k > 0.93 && y > 0.7 && free(x, z, 2)) { const p = at(x, z), tone = ['#e4573d', '#2f8fd0', '#f0a92e', '#4fa85a'][i % 4]; p.add(cyl(0.05, 0.05, 2.3, 6), '#fff3d6', [x, y + 1.15, z]); for (let q = 0; q < 8; q++) p.add(new THREE.ConeGeometry(1.5, 0.6, 2, 1, true, q / 8 * PI * 2, PI / 4), q % 2 ? '#fff3d6' : tone, [x, y + 2.25, z]); p.add(box(0.9, 0.06, 1.9), tone, [x + 1.1, y + 0.06, z], [0, 0.2, 0]); block(x, z, 0.3); }
      else if (k > 0.72) { const s = rnd(0.12, 0.22); at(x, z).add(cone(s, s * 2.2, 6), ['#f7b8a0', '#fff3d6', '#e99bb5'][i % 3], [x, y + 0.08, z], [1.4, rnd(6), 0]); } else if (k > 0.66 && free(x, z, 1.4)) { const s = rnd(0.5, 1.3); at(x, z).add(rock(s, 0, 0.3, i), '#c9bda2', [x, y + s * 0.25, z], [rnd(3), rnd(3), 0]); block(x, z, s * 0.9); }
    } else if (toPeak(x, z) > CRATER + 4) {
      if (k < 0.3 && free(x, z, 1.6)) boulder(x, z, y, i, rnd(0.5, 1.9), ['#3d3233', '#54433f', '#6d5550']);
      else if (k < 0.36 && free(x, z, 1.4)) { bare(at(x, z), x, z, rnd(2, 3.4), y, '#2f2627'); block(x, z, 0.35); }
      else if (k > 0.965 && free(x, z, 3) && steep(x, z) < 0.35) { const m = new THREE.Mesh(new THREE.CircleGeometry(rnd(1, 1.9), 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a1e' })); m.position.set(x, y + 0.14, z); scene.add(m); glowing.push(m); for (let q = 0; q < 9; q++) at(x, z).add(rock(0.45, 0, 0.3, q), '#3d3233', [x + Math.cos(q * 0.7) * 1.9, y + 0.1, z + Math.sin(q * 0.7) * 1.9]); block(x, z, 2.1); }
    }
  }
  for (const [x, z, a, tone] of [[...spread([-34, 92]), 0.6, '#e4573d'], [...spread([46, 86]), -0.8, '#2f8fd0']]) { const p = at(x, z), y = Math.max(0.1, ground(x, z)); p.add(new THREE.CylinderGeometry(1, 0.5, 4, 8, 1, false, 0, PI), tone, [x, y + 0.35, z], [PI / 2, 0, a], [1, 1, 0.8]); p.add(box(1.6, 0.12, 3.8), '#e9dcc0', [x, y + 0.55, z], [0, -a, 0]); block(x, z, 1.7); }
  // The ladder out of the crater, taller than the wall so that it can be seen from everywhere inside
  { const { turn, foot, edge } = LADDER, p = at(foot[0], foot[2]), A = new THREE.Vector3(...foot), B = new THREE.Vector3(...edge), way = B.clone().sub(A), long = way.length() + 1.1, dir = way.normalize(), lift = new THREE.Vector3(-Math.sin(turn) * 0.6, 0.1, -Math.cos(turn) * 0.6), side = [Math.cos(turn), -Math.sin(turn)], q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)), on = (d, s) => [A.x + dir.x * d + lift.x + side[0] * s, A.y + dir.y * d + lift.y, A.z + dir.z * d + lift.z + side[1] * s];
    for (const s of [-0.42, 0.42]) p.add(cyl(0.07, 0.08, long + 0.3, 7), '#e2b877', on(long / 2 - 0.15, s), [q.x, q.y, q.z]); for (let d = 0.3; d < long; d += 0.42) p.add(cyl(0.05, 0.05, 0.86, 6).rotateZ(PI / 2), '#fff3d6', on(d, 0), [0, turn, 0]);
    for (const s of [-0.42, 0.42]) p.add(rock(0.13, 0, 0, 1), '#e4573d', on(long + 0.02, s)); }
  const school = buildSchool(ground(SX, SZ)); scene.add(school.g); block(SX, SZ, SCHOOL_WIDE, SCHOOL_WIDE);
  const arcade = buildArcade(ground(...ARCADE.at)); scene.add(arcade.g);
  const things = [...piles.values()].map(p => p.mesh(null)); scene.add(...things);
  // The fountains, each one made for its area
  const springs = SPRINGS.map(([x, z], i) => { const y = ground(x, z), f = buildFountain(i, x, y, z); scene.add(f.g); block(x, z, FOUNTAIN_SIZE[i]); return { x, y, z, ...f, reach: FOUNTAIN_SIZE[i] + 1.15 }; });
  // The volcano's own fire and smoke
  const [px, pz] = PEAK, lava = new THREE.Mesh(new THREE.CircleGeometry(CRATER, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a26' })); lava.position.set(px, 13.9, pz); scene.add(lava); glowing.push(lava); block(px, pz, CRATER - 0.4); const lamp = new THREE.PointLight('#ff7a2a', 260, 46); lamp.position.set(px, 19, pz); scene.add(lamp);
  const smoke = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), new THREE.MeshStandardMaterial({ color: '#6f6468', transparent: true, opacity: 0.6, flatShading: true, depthWrite: false })); m.k = i / 9; scene.add(m); return m; });
  const port = buildPort(ground(...PORT.at)); scene.add(port.g);
  const near = new Map(); for (const b of [...blocks.filter(b => !nearPort(b[0], b[1]) && !nearArcade(b[0], b[1])), [...PORT.at, 1.9, 2], [...ARCADE.at, ARCADE_WIDE, ARCADE_WIDE]]) { const R = Math.max(b[2], b[3]) + 1; for (let X = Math.floor((b[0] - R) / 5); X <= Math.floor((b[0] + R) / 5); X++) for (let Z = Math.floor((b[1] - R) / 5); Z <= Math.floor((b[1] + R) / 5); Z++) { const k = X + ',' + Z; near.has(k) ? near.get(k).push(b) : near.set(k, [b]); } }
  return { springs, things, temples, museum, school, port, arcade,
    /** Pushes something round out of trees, houses and rocks. */
    push(p, r) { for (const [x, z, R] of near.get(Math.floor(p.x / 5) + ',' + Math.floor(p.z / 5)) || []) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01, over = R + r - d; if (over > 0) { p.x += dx / d * over; p.z += dz / d * over; } } },
    /** How far the camera can go back before a tree or a house is in the way. */
    sight(x, z, dx, dz, far) { for (let d = 1.2; d <= far; d += 0.4) for (const b of near.get(Math.floor((x + dx * d) / 5) + ',' + Math.floor((z + dz * d) / 5)) || []) if (b[3] && Math.hypot(b[0] - x - dx * d, b[1] - z - dz * d) < b[3]) return Math.max(2.4, d - 0.3); return far; },
    open: (x, z, r = 0.8) => !(near.get(Math.floor(x / 5) + ',' + Math.floor(z / 5)) || []).some(b => Math.hypot(b[0] - x, b[1] - z) < b[2] + r),
    update(t, x = 0, z = 0, far = 999) { for (const s of temples) if (s.g.visible = Math.hypot(s.x - x, s.z - z) < far + 6) s.update(t, Math.hypot(s.door[0] - x, s.door[1] - z)); if (museum.g.visible = toMuseum(x, z) < far + 12) museum.update(t, Math.hypot(MX + Math.sin(MUSEUM.turn) * MUSEUM.door - x, MZ + Math.cos(MUSEUM.turn) * MUSEUM.door - z)); school.g.visible = toSchool(x, z) < far + 8; for (const g of posts) g.visible = Math.hypot(g.position.x - x, g.position.z - z) < far + 4; arcade.g.visible = Math.hypot(ARCADE.at[0] - x, ARCADE.at[1] - z) < far + 8; port.g.visible = Math.hypot(PORT.at[0] - x, PORT.at[1] - z) < far + 24; sea.position.y = Math.sin(t * 0.7) * 0.07; glowing.forEach((m, i) => m.material.color.setHSL(0.055 + Math.sin(t * 1.3 + i) * 0.012, 1, 0.55 + Math.sin(t * 2 + i * 2) * 0.05)); for (const s of springs) if (s.g.visible = Math.hypot(s.x - x, s.z - z) < far + 5) s.update(t); for (const m of smoke) { const k = (m.k + t * 0.035) % 1; m.position.set(px + Math.sin(m.k * 20) * 2 + k * k * 14, 16 + k * 26, pz + Math.cos(m.k * 14) * 2 - k * 4); m.scale.setScalar(0.9 + k * 3); m.material.opacity = 0.62 * (1 - k) * Math.min(1, k * 6); } } };
}
/** The World Map (img/worldmap.webp): the island seen from the south, high up. wide and high: how much of the world fits into the picture, tilt: how steeply it looks down. */
export const MAP = { wide: 284 * K, high: 213 * K, tilt: 55 * PI / 180 };
/** Where a place lies on it, in percent from the top left corner. up: metres above the ground. */
export const onMap = (x, z, up = 0) => [50 + x / MAP.wide * 100, 50 + (z * Math.sin(MAP.tilt) - (Math.max(0, ground(x, z)) + up) * Math.cos(MAP.tilt)) / MAP.high * 100];
/** A small map: north (the volcano) is up. Returns a function that turns a place into pixels. */
export function drawMap(canvas) { const n = canvas.width = canvas.height = 125, g = canvas.getContext('2d'), k = SIZE / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * k - SIZE / 2, z = (j + 0.5) * k - SIZE / 2, y = ground(x, z); g.fillStyle = y < 0 ? '#2b7f9b' : toneAt(x, z, y); g.fillRect(i, j, 1, 1); } return (x, z) => [(x / SIZE + 0.5) * 100, (z / SIZE + 0.5) * 100]; }
