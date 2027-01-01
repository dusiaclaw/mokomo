// The island of Safari: its shape, its three regions and everything that stands on it. Always the same island, so no map has to be saved.
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { tree, rock, cone, cyl, box } from '../stadiums.js';
import { palm } from '../places.js';
import { MASTERS } from './rules.js';
import { buildTemple, doorOf, WIDE } from './temples.js';
import { MUSEUM, WALLS, buildMuseum } from './museum.js';
import { SCHOOL, SCHOOL_WIDE, buildSchool } from './school.js';
import { HOME } from './house.js';
import { ARCADE, ARCADE_WIDE, nearArcade, buildArcade } from './arcade.js';
import { PIER, PORT, onPier, nearPort, buildPort } from './port.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const SIZE = 250, CELLS = 180, PEAK = [-12, -58], CRATER = 6;
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = ease(0, 1, x - X), v = ease(0, 1, z - Z); return mix(mix(hash(X, Z), hash(X + 1, Z), u), mix(hash(X, Z + 1), hash(X + 1, Z + 1), u), v) * 2 - 1; };
const wavy = (x, z) => noise(x, z) * 0.65 + noise(x * 2.1 + 7, z * 2.1) * 0.35;
export const SPRINGS = [[0, 7], [16, 57], [22, -34]]; // where the Moki are healed: village, beach, foot of the volcano
const PATHS = [[[0, 7], [5, 22], [-2, 36], [6, 50], [16, 57]], [[0, 0], [10, -14], [20, -24], [22, -34], [10, -40]], [[0, 0], [-18, 4], [-38, -2], [-56, 8]], [[0, 0], [20, 6], [42, 2], [60, 14]],
  // from there to the doors of the temples
  [[-56, 8], [-58, 10]], [[38, 2], [38, -6]], [[60, 14], [61.5, 17]], [[16, 57], [2, 62], [-10, 65]], [[16, 57], [24, 53], [32, 49.5]], [[22, -34], [24, -46], [25, -55]], [[-38, -2], [-38, -18]], [[0, 0], [-2, -6], [-4, -11]], [[0, 7], [-5, 12], [-10.5, 14.2]]]; // the last two: to the museum and to the School
const toPath = (x, z) => { let d = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], bx = p[i][0] - ax, bz = p[i][1] - az, k = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, Math.hypot(x - ax - bx * k, z - az - bz * k)); } return d + noise(x * 0.5, z * 0.5) * 0.4; };
const toPeak = (x, z) => Math.hypot(x - PEAK[0], z - PEAK[1]);
const TEMPLES = MASTERS.map(q => ({ q, x: q.at[0], z: q.at[1] }));
const [SX, SZ] = SCHOOL.at, toSchool = (x, z) => Math.hypot(x - SX, z - SZ);
const [MX, MZ] = MUSEUM.at, toMuseum = (x, z) => Math.hypot(x - MX, z - MZ);
function shape(x, z) { let h = wild(x, z); { const d = Math.hypot(x - ARCADE.at[0], z - ARCADE.at[1]); if (d < 9) h = mix(2.3, h, ease(5.5, 9, d)); } { const d = toSchool(x, z); if (d < 10) h = mix(2.4, h, ease(6, 10, d)); } { const d = toMuseum(x, z); if (d < 17) h = mix(3, h, ease(10, 17, d)); } // the museum stands a little higher than the village
  for (const s of TEMPLES) { const d = Math.hypot(x - s.x, z - s.z); if (d < 13) h = mix(s.y ??= Math.max(1, wild(s.x, s.z)), h, ease(7, 13, d)); } return h; } // every temple stands on a flat place
function wild(x, z) {
  const a = Math.atan2(z, x), edge = 92 + noise(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2) * 13, r = Math.hypot(x, z) / edge, land = 1 - ease(0.8, 1.08, r);
  let h = 2.3 + wavy(x * 0.045, z * 0.045) * 2.1; h = mix(h, 2.2, 1 - ease(13, 24, Math.hypot(x, z))); // a flat place for the village
  h = mix(h, 0.95 + wavy(x * 0.06, z * 0.06) * 0.35, ease(38, 54, z)); h = mix(-3.4, h, land);
  const v = toPeak(x, z); h += Math.pow(Math.max(0, 1 - v / 37), 1.35) * 21; if (v < CRATER + 3) h = Math.min(h, mix(14.15, 18, ease(CRATER + 1, CRATER + 2.6, v))); // a ledge around the lava, then the wall
  for (const [sx, sz] of SPRINGS) { const d = Math.hypot(x - sx, z - sz); if (d < 7) h = mix(sz === 57 ? 1.1 : sz < 0 ? 3 : 2.2, h, ease(3, 7, d)); } return h;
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
export function regionAt(x, z) { if (toPeak(x, z) < 40 + noise(x * 0.1, z * 0.1) * 3) return 'volcano'; return z > 43 + noise(x * 0.08, 3) * 4 || ground(x, z) < 0.75 ? 'beach' : 'meadow'; }

const TONES = { meadow: ['#86bf55', '#74ae48', '#98cb62'], beach: ['#f0dba6', '#e8cf95', '#f5e4b8'], volcano: ['#5b4a47', '#4b3d3d', '#6b5650'] };
export function toneAt(x, z, y = ground(x, z)) {
  const region = regionAt(x, z), n = hash(Math.round(x * 3), Math.round(z * 3)), path = toPath(x, z); if (onPier(x, z) && y >= PIER.y - 0.06) return '#a8743c'; if (y < 0.12) return '#c9b27c';
  if (toMuseum(x, z) < 9.6 + noise(x, z) * 0.5) return n > 0.5 ? '#e2d2ae' : '#d5c39b'; if (toPeak(x, z) < CRATER) return '#ff7a2a'; if (region !== 'beach' && path < 1.5) return region === 'volcano' ? '#83695c' : '#d9bd86'; if (Math.hypot(x, z - 3) < 9.5 && region === 'meadow') return n > 0.5 ? '#d9bd86' : '#cfb27c';
  for (const s of TEMPLES) if (Math.hypot(x - s.x, z - s.z) < 6.3 + noise(x, z) * 0.5) return n > 0.5 ? '#d8c6a2' : '#cbb78f'; if (region === 'volcano' && noise(x * 0.35, z * 0.35) > 0.74) return '#b5432b'; return TONES[region][n < 0.45 ? 0 : n < 0.75 ? 1 : 2];
}

export function buildLand(scene) {
  let seed = 77; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); }, blocks = [], glowing = [], c = new THREE.Color();
  // Ground: one colour for each triangle
  { const pos = [], col = [], P = (i, j) => [i * unit - SIZE / 2, G(i, j), j * unit - SIZE / 2];
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { if (Math.max(G(i, j), G(i + 1, j), G(i, j + 1), G(i + 1, j + 1)) < -2.6) continue; for (const t of [[P(i, j), P(i, j + 1), P(i + 1, j)], [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]]) { const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3, mz = (t[0][2] + t[1][2] + t[2][2]) / 3; c.set(toneAt(mx, mz, my)); for (const p of t) { pos.push(...p); col.push(c.r, c.g, c.b); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })); m.receiveShadow = true; scene.add(m); }
  const sea = new THREE.Mesh(new THREE.CircleGeometry(260, 64).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#2fa9c9', roughness: 0.25, transparent: true, opacity: 0.86 })); scene.add(sea);
  // Things are gathered in tiles, so that only the ones in view are drawn
  const piles = new Map(), spare = new Pile(), at = (x, z) => { if (nearPort(x, z) || nearArcade(x, z)) return spare; const k = `${Math.floor(x / 42)},${Math.floor(z / 42)}`; // spare: never drawn, so that the port is clear and everything else stays where it was
    if (!piles.has(k)) piles.set(k, new Pile()); return piles.get(k); }, block = (x, z, r, tall = 0) => blocks.push([x, z, r, tall]); // tall: how wide it is above, where the camera would be
  const free = (x, z, r) => blocks.every(b => Math.hypot(b[0] - x, b[1] - z) > b[2] + r) && SPRINGS.every(s => Math.hypot(s[0] - x, s[1] - z) > 5 + r) && TEMPLES.every(s => Math.hypot(s.x - x, s.z - z) > 7.5 + r) && toMuseum(x, z) > 11.5 + r && toSchool(x, z) > 7 + r && Math.hypot(x, z) > 15;
  // Village: four houses around the place and the player's own (house.js, put up by world.js because it bears the name), a signpost for each way
  block(...HOME.at, 2.9, 3.1);
  for (const [x, z, a, wall, roof] of [[-10, -5, 0.9, '#f4e3c3', '#c9543a'], [-10.5, 7, 1.9, '#f0c9a0', '#4d7ea8'], [8.5, -8.5, -0.6, '#f6d8d0', '#6d8f4e'], [14.5, -2.2, -1.3, '#dfe9ef', '#a8672f']]) {
    const y = ground(x, z), p = at(x, z), w = 4.4, d = 3.8, sin = Math.sin(a), cos = Math.cos(a), put = (geo, color, dx, dy, dz, r = [0, 0, 0], s) => p.add(geo, color, [x + dx * cos + dz * sin, y + dy, z - dx * sin + dz * cos], [r[0], a + r[1], r[2]], s);
    put(box(w, 3, d), wall, 0, 1.4, 0); const roofShape = new THREE.CylinderGeometry(2.75, 2.75, w + 0.9, 3, 1).rotateZ(PI / 2).rotateX(-PI / 2).scale(1, 0.62, 1); put(roofShape, roof, 0, 3.72, 0); put(box(1, 1.9, 0.12), '#7c4d22', -0.8, 0.9, d / 2 + 0.04); put(box(1.1, 0.95, 0.12), '#bfe6f2', 1, 1.65, d / 2 + 0.04); put(box(1.3, 0.14, 0.24), '#fff3d6', 1, 1.12, d / 2 + 0.08); put(box(0.55, 1.5, 0.55), '#a56b52', 1.2, 4.6, -0.5); for (const k of [-1, 1]) put(box(0.12, 0.95, 1.1), '#bfe6f2', k * (w / 2 + 0.03), 1.65, 0);
    block(x, z, 2.9, 3.1);
  }
  for (const [x, z, way] of [[3.2, 13.5, 0.2], [6.5, -11, 2.5], [-14.5, 1.5, -1.7]]) { const y = ground(x, z), p = at(x, z); p.add(cyl(0.09, 0.11, 1.9, 7), '#7c4d22', [x, y + 0.95, z]); p.add(box(1.5, 0.42, 0.1), '#e2b877', [x + Math.sin(way) * 0.5, y + 1.6, z + Math.cos(way) * 0.5], [0, way - PI / 2, 0]); block(x, z, 0.35); }
  // The temples of the seven painters
  const temples = TEMPLES.map(s => { const m = buildTemple(s.q, ground(s.x, s.z)), [x, z] = doorOf(s.q); scene.add(m.g); block(s.x, s.z, WIDE, WIDE); return { ...m, q: s.q, x: s.x, z: s.z, y: ground(s.x, s.z), door: [x, z] }; });
  const museum = buildMuseum(ground(MX, MZ)); scene.add(museum.g); for (const [x, z, r] of WALLS) block(MX + x * Math.cos(MUSEUM.turn) + z * Math.sin(MUSEUM.turn), MZ - x * Math.sin(MUSEUM.turn) + z * Math.cos(MUSEUM.turn), r, r > 1 ? r : 0);
  // Plants and rocks
  for (let i = 0; i < 1500; i++) {
    const x = rnd(-105, 105), z = rnd(-105, 105), y = ground(x, z), r = regionAt(x, z), k = rnd(); if (y < 0.35 || toPath(x, z) < 3) continue;
    if (r === 'meadow') {
      const wood = noise(x * 0.05 + 9, z * 0.05) > 0.05; // the trees stand together in small woods
      if (k < (wood ? 0.5 : 0.07) && free(x, z, 1.6)) { const h = rnd(3.2, 5.8); tree(at(x, z), x, z, h, ['#4f9440', '#61a549', '#3f8450', '#7db24b'][i % 4], '#6b4a33', i, y - 0.1); block(x, z, 0.5, h * 0.36 + 0.3); }
      else if (k > 0.86 && free(x, z, 1)) { const s = rnd(0.35, 0.95); at(x, z).add(rock(s, 0, 0.3, i), i % 2 ? '#9aa19a' : '#aab0a4', [x, y + s * 0.3, z], [rnd(3), rnd(3), 0]); if (s > 0.55) block(x, z, s * 0.9); }
      else if (free(x, z, 0.2)) { if (i % 3) for (let q = 0; q < 4; q++) { const X = x + rnd(-0.8, 0.8), Z = z + rnd(-0.8, 0.8), Y = ground(X, Z); at(x, z).add(cyl(0.02, 0.03, 0.34, 4), '#4f9440', [X, Y + 0.16, Z]); at(x, z).add(rock(0.11, 0, 0, i + q), ['#ffffff', '#ffd23f', '#f27fa5', '#8f7be8', '#ff7a5a'][(i + (q >> 1)) % 5], [X, Y + 0.36, Z]); } else for (let q = 0; q < 5; q++) at(x, z).add(cone(0.07, rnd(0.35, 0.65), 4), '#5f9f42', [x + Math.cos(q * 1.3) * 0.2, y + 0.22, z + Math.sin(q * 1.3) * 0.2], [Math.sin(q * 1.3) * 0.35, 0, -Math.cos(q * 1.3) * 0.35]); }
    } else if (r === 'beach') {
      if (k < 0.13 && y > 0.6 && free(x, z, 2.4)) { palm(at(x, z), x, z, rnd(3.6, 5.6), i, y - 0.1); block(x, z, 0.4); }
      else if (k > 0.93 && y > 0.7 && free(x, z, 2)) { const p = at(x, z), tone = ['#e4573d', '#2f8fd0', '#f0a92e', '#4fa85a'][i % 4]; p.add(cyl(0.05, 0.05, 2.3, 6), '#fff3d6', [x, y + 1.15, z]); for (let q = 0; q < 8; q++) p.add(new THREE.ConeGeometry(1.5, 0.6, 2, 1, true, q / 8 * PI * 2, PI / 4), q % 2 ? '#fff3d6' : tone, [x, y + 2.25, z]); p.add(box(0.9, 0.06, 1.9), tone, [x + 1.1, y + 0.06, z], [0, 0.2, 0]); block(x, z, 0.3); }
      else if (k > 0.72) { const s = rnd(0.12, 0.22); at(x, z).add(cone(s, s * 2.2, 6), ['#f7b8a0', '#fff3d6', '#e99bb5'][i % 3], [x, y + 0.08, z], [1.4, rnd(6), 0]); } else if (k > 0.66 && free(x, z, 1.4)) { const s = rnd(0.5, 1.3); at(x, z).add(rock(s, 0, 0.3, i), '#c9bda2', [x, y + s * 0.25, z], [rnd(3), rnd(3), 0]); block(x, z, s * 0.9); }
    } else if (toPeak(x, z) > CRATER + 4) {
      if (k < 0.3 && free(x, z, 1.6)) { const s = rnd(0.5, 1.9); at(x, z).add(rock(s, 0, 0.38, i), ['#3d3233', '#54433f', '#6d5550'][i % 3], [x, y + s * 0.3, z], [rnd(3), rnd(3), 0]); if (s > 0.6) block(x, z, s * 0.9); }
      else if (k < 0.36 && free(x, z, 1.4)) { const p = at(x, z), h = rnd(2, 3.4); p.add(cyl(0.08, 0.2, h, 6), '#2f2627', [x, y + h / 2 - 0.1, z], [0.08, 0, 0.1]); for (let q = 0; q < 3; q++) p.add(cyl(0.03, 0.07, 1.1, 5), '#2f2627', [x + Math.cos(q * 2.1) * 0.35, y + h * (0.55 + q * 0.13), z + Math.sin(q * 2.1) * 0.35], [Math.sin(q * 2.1) * 0.9, 0, -Math.cos(q * 2.1) * 0.9]); block(x, z, 0.35); }
      else if (k > 0.965 && free(x, z, 3) && steep(x, z) < 0.35) { const m = new THREE.Mesh(new THREE.CircleGeometry(rnd(1, 1.9), 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a1e' })); m.position.set(x, y + 0.14, z); scene.add(m); glowing.push(m); for (let q = 0; q < 9; q++) at(x, z).add(rock(0.45, 0, 0.3, q), '#3d3233', [x + Math.cos(q * 0.7) * 1.9, y + 0.1, z + Math.sin(q * 0.7) * 1.9]); block(x, z, 2.1); }
    }
  }
  for (const [x, z, a, tone] of [[-32, 72, 0.6, '#e4573d'], [44, 66, -0.8, '#2f8fd0']]) { const p = at(x, z), y = Math.max(0.1, ground(x, z)); p.add(new THREE.CylinderGeometry(1, 0.5, 4, 8, 1, false, 0, PI), tone, [x, y + 0.35, z], [PI / 2, 0, a], [1, 1, 0.8]); p.add(box(1.6, 0.12, 3.8), '#e9dcc0', [x, y + 0.55, z], [0, -a, 0]); block(x, z, 1.7); }
  // The ladder out of the crater, taller than the wall so that it can be seen from everywhere inside
  { const { turn, foot, edge } = LADDER, p = at(foot[0], foot[2]), A = new THREE.Vector3(...foot), B = new THREE.Vector3(...edge), way = B.clone().sub(A), long = way.length() + 1.1, dir = way.normalize(), lift = new THREE.Vector3(-Math.sin(turn) * 0.6, 0.1, -Math.cos(turn) * 0.6), side = [Math.cos(turn), -Math.sin(turn)], q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)), on = (d, s) => [A.x + dir.x * d + lift.x + side[0] * s, A.y + dir.y * d + lift.y, A.z + dir.z * d + lift.z + side[1] * s];
    for (const s of [-0.42, 0.42]) p.add(cyl(0.07, 0.08, long + 0.3, 7), '#e2b877', on(long / 2 - 0.15, s), [q.x, q.y, q.z]); for (let d = 0.3; d < long; d += 0.42) p.add(cyl(0.05, 0.05, 0.86, 6).rotateZ(PI / 2), '#fff3d6', on(d, 0), [0, turn, 0]);
    for (const s of [-0.42, 0.42]) p.add(rock(0.13, 0, 0, 1), '#e4573d', on(long + 0.02, s)); }
  const school = buildSchool(ground(SX, SZ)); scene.add(school.g); block(SX, SZ, SCHOOL_WIDE, SCHOOL_WIDE);
  const arcade = buildArcade(ground(...ARCADE.at)); scene.add(arcade.g);
  const things = [...piles.values()].map(p => p.mesh(null)); scene.add(...things);
  // Springs: a stone ring with shining water
  const springs = SPRINGS.map(([x, z]) => { const y = ground(x, z), p = new Pile(); for (let q = 0; q < 11; q++) p.add(rock(0.42, 0, 0.25, q), q % 2 ? '#b9b2a4' : '#cfc8b8', [x + Math.cos(q / 11 * PI * 2) * 1.45, y + 0.14, z + Math.sin(q / 11 * PI * 2) * 1.45]); p.add(rock(0.5, 0, 0.2, 3), '#cfc8b8', [x, y + 0.35, z]); p.add(cyl(0.3, 0.4, 0.5, 9), '#b9b2a4', [x, y + 0.75, z]); scene.add(p.mesh(null)); const w = new THREE.Mesh(new THREE.CircleGeometry(1.35, 26).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#58e0ff', emissive: '#21a8e0', emissiveIntensity: 0.6, roughness: 0.15 })); w.position.set(x, y + 0.22, z); scene.add(w); block(x, z, 1.75); return { x, y, z, w }; });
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
    update(t, x = 0, z = 0, far = 999) { for (const s of temples) if (s.g.visible = Math.hypot(s.x - x, s.z - z) < far + 6) s.update(t, Math.hypot(s.door[0] - x, s.door[1] - z)); if (museum.g.visible = toMuseum(x, z) < far + 12) museum.update(t, Math.hypot(MX + Math.sin(MUSEUM.turn) * MUSEUM.door - x, MZ + Math.cos(MUSEUM.turn) * MUSEUM.door - z)); school.g.visible = toSchool(x, z) < far + 8; arcade.g.visible = Math.hypot(ARCADE.at[0] - x, ARCADE.at[1] - z) < far + 8; port.g.visible = Math.hypot(PORT.at[0] - x, PORT.at[1] - z) < far + 24; sea.position.y = Math.sin(t * 0.7) * 0.07; glowing.forEach((m, i) => m.material.color.setHSL(0.055 + Math.sin(t * 1.3 + i) * 0.012, 1, 0.55 + Math.sin(t * 2 + i * 2) * 0.05)); springs.forEach((s, i) => { s.w.material.emissiveIntensity = 0.6 + Math.sin(t * 2.4 + i) * 0.25; }); for (const m of smoke) { const k = (m.k + t * 0.035) % 1; m.position.set(px + Math.sin(m.k * 20) * 2 + k * k * 14, 16 + k * 26, pz + Math.cos(m.k * 14) * 2 - k * 4); m.scale.setScalar(0.9 + k * 3); m.material.opacity = 0.62 * (1 - k) * Math.min(1, k * 6); } } };
}
/** The World Map (img/worldmap.webp): the island seen from the south, high up. wide and high: how much of the world fits into the picture, tilt: how steeply it looks down. */
export const MAP = { wide: 224, high: 168, tilt: 55 * PI / 180 };
/** Where a place lies on it, in percent from the top left corner. up: metres above the ground. */
export const onMap = (x, z, up = 0) => [50 + x / MAP.wide * 100, 50 + (z * Math.sin(MAP.tilt) - (Math.max(0, ground(x, z)) + up) * Math.cos(MAP.tilt)) / MAP.high * 100];
/** A small map: north (the volcano) is up. Returns a function that turns a place into pixels. */
export function drawMap(canvas) { const n = canvas.width = canvas.height = 125, g = canvas.getContext('2d'), k = SIZE / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * k - SIZE / 2, z = (j + 0.5) * k - SIZE / 2, y = ground(x, z); g.fillStyle = y < 0 ? '#2b7f9b' : toneAt(x, z, y); g.fillRect(i, j, 1, 1); } return (x, z) => [(x / SIZE + 0.5) * 100, (z / SIZE + 0.5) * 100]; }
