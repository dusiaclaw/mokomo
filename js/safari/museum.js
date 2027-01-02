// The museum in the village: the house on the island, and inside a reception, a floor for the seven painters (painters.js) and one gallery floor for every artist, joined by stairs and an elevator.
// Nothing here has to be changed for a new Mok: the floors come from galleriesIn (rules.js), so from the field `by` in js/moki.js, and every room grows with the number of its Moki.
import { spread } from './scale.js';
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cone, cyl, box } from '../stadiums.js';
import { Actor } from '../games/world.js';
import { makeMok, preload } from '../models.js';
import { MOKI } from '../data.js';
import { t } from '../i18n.js';
import { sfx } from '../audio.js';
import { makePerson } from './person.js';
import { gable, glow, picture, star, doors } from './temples.js';
import { galleriesIn, newestIn, mastersIn } from './rules.js';
import { buildPainters, roomFor } from './painters.js';
import { CHANGES } from '../changelog.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Where it stands: at = its middle, turn = where the door looks, out = where the player stands after leaving. */
export const MUSEUM = { at: spread([0, -20]), turn: 0, door: 5.2, out: 8 };
/** Round places nobody can walk through, [x, z, r] from the middle of the house. */
export const WALLS = [...[-4.5, -1.5, 1.5, 4.5].flatMap(x => [[x, -2, 2.7], [x, 1, 2.7]]), ...[-6, -3.9, -1.75, 1.75, 3.9, 6].map(x => [x, 5, 0.5])];

/** A sign with writing: drawn on a canvas, w and h in the size of the island. */
export function sign(lines, w, h, { ink = '#3a2412', paper = null, frame = null, dots = 110 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * dots); c.height = Math.round(h * dots); const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const paint = () => { g.clearRect(0, 0, c.width, c.height); if (paper) { g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height); } if (frame) { g.strokeStyle = frame; g.lineWidth = dots * 0.07; g.strokeRect(dots * 0.07, dots * 0.07, c.width - dots * 0.14, c.height - dots * 0.14); }
    g.textBaseline = 'middle'; for (const [text, y, size, how = 'center', x = how === 'left' ? 0.06 : how === 'right' ? 0.94 : 0.5, tone = ink] of lines) { let px = size * dots; g.textAlign = how; g.fillStyle = tone; do g.font = `800 ${px}px Grandstander, sans-serif`; while (g.measureText(text).width > c.width * 0.88 && (px *= 0.93) > 8); g.fillText(text, x * c.width, y * c.height); } map.needsUpdate = true; };
  paint(); document.fonts?.load('800 40px Grandstander', lines.map(l => l[0]).join('')).then(paint, () => {}); // once more when the letters have arrived
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: !paper, roughness: 0.6 }));
}

// ---------- the house on the island ----------
export function buildMuseum(y) {
  const g = new THREE.Group(), p = new Pile(), cream = '#f6ecd8', stone = '#e6d8bd', gold = '#e6b33f', blue = '#8fc9e6'; g.position.set(MUSEUM.at[0], y, MUSEUM.at[1]); g.rotation.y = MUSEUM.turn;
  p.add(box(15.4, 1.6, 13), '#cfc4ae', [0, -0.66, 0.4]); p.add(box(6.6, 1.4, 2), '#dccfb4', [0, -0.62, 7.4]);
  p.add(box(12.6, 5.6, 7.4), cream, [0, 2.9, -0.4]); p.add(box(13.1, 0.5, 7.9), stone, [0, 0.35, -0.4]); p.add(box(13.3, 0.45, 8.1), stone, [0, 5.75, -0.4]); p.add(box(12.9, 0.5, 7.7), cream, [0, 6.1, -0.4]);
  for (const s of [-1, 1]) { p.add(box(1.5, 6.4, 1.5), stone, [s * 6.2, 3.2, 3], [0, 0, 0]); p.add(new THREE.ConeGeometry(1.15, 1.5, 4, 1).rotateY(PI / 4), '#2f8f86', [s * 6.2, 7.1, 3]); p.add(rock(0.24, 1, 0, 1), gold, [s * 6.2, 8, 3]); for (const z of [-3, -1, 1]) { p.add(box(0.12, 2.9, 1.15), gold, [s * 6.32, 3.1, z]); p.add(box(0.16, 2.6, 0.85), blue, [s * 6.32, 3.1, z]); } }
  // Six columns carry the porch
  for (const x of [-6, -3.9, -1.75, 1.75, 3.9, 6]) { p.add(cyl(0.36, 0.43, 4.7, 14), '#fffaf0', [x, 2.6, 5]); p.add(box(1.05, 0.3, 1.05), stone, [x, 0.3, 5]); p.add(box(1.05, 0.32, 1.05), gold, [x, 5, 5]); }
  p.add(box(13.4, 0.75, 2.9), cream, [0, 5.5, 4.3]); p.add(box(13.7, 0.2, 3.2), gold, [0, 5.95, 4.3]); p.add(gable(13.8, 3, 2.3), '#2f8f86', [0, 6.05, 4.3]); p.add(gable(11.4, 0.14, 1.75), '#fffaf0', [0, 6.18, 5.85]);
  // Door, windows and banners in the colours of the floors
  p.add(box(3, 3.9, 0.3), gold, [0, 2, 3.4]); p.add(box(2.4, 3.5, 0.4), '#2a1a20', [0, 1.8, 3.42]); for (const s of [-1, 1]) { p.add(box(1.4, 3.1, 0.14), gold, [s * 2.95, 2.9, 3.36]); p.add(box(1.1, 2.8, 0.18), blue, [s * 2.95, 2.9, 3.37]); p.add(box(0.95, 3, 0.06), FLOORS[s > 0 ? 1 : 0].carpet, [s * 4.85, 3, 3.5]); p.add(box(0.95, 0.35, 0.07), gold, [s * 4.85, 1.7, 3.51]); }
  // The dome of glass
  p.add(cyl(2.9, 3.05, 1.1, 20), cream, [0, 6.8, -0.8]); p.add(cyl(3.1, 3.1, 0.22, 20), gold, [0, 7.35, -0.8]); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; p.add(box(0.75, 0.65, 0.1), blue, [Math.sin(a) * 2.98, 6.8, -0.8 + Math.cos(a) * 2.98], [0, a, 0]); } for (let i = 0; i < 6; i++) p.add(new THREE.TorusGeometry(2.86, 0.07, 5, 18, PI), gold, [0, 7.4, -0.8], [0, i * PI / 6, 0]); p.add(cyl(0.42, 0.55, 0.5, 12), gold, [0, 10.35, -0.8]);
  for (const s of [-1, 1]) for (const [x, z] of [[2.7, 7.6], [7.2, 6.4]]) { p.add(cyl(0.5, 0.38, 0.7, 10), '#fffaf0', [s * x, 0.4, z]); p.add(rock(0.62, 1, 0.08, x), '#4f9440', [s * x, 1.2, z]); p.add(rock(0.42, 1, 0.08, z), '#61a549', [s * x, 1.95, z]); }
  const house = p.mesh(null); g.add(house); const swing = doors(g, 2.4, 3.45, 1.8, 3.72, '#8a4f2a', gold);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(2.8, 24, 10, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: '#7fd6d0', emissive: '#2f8f96', emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.2 })); glass.position.set(0, 7.4, -0.8); glass.castShadow = true; g.add(glass);
  const top = new THREE.Mesh(star(0.95), glow('#ffd75e', 0.45)); top.position.set(0, 11.5, -0.8); g.add(top); const name = sign([[t('Moki Museum'), 0.52, 0.62]], 7.4, 0.72, { ink: '#8a5a12' }); name.position.set(0, 5.5, 5.78); g.add(name);
  const medal = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshStandardMaterial({ color: '#ffcf52', roughness: 0.3, metalness: 0.3 })); medal.position.set(0, 6.82, 5.95); g.add(medal); const brush = new THREE.Mesh(star(0.4), glow('#fff6dc', 0.3)); brush.position.set(0, 6.82, 5.98); g.add(brush);
  return { g, x: MUSEUM.at[0], y, z: MUSEUM.at[1], update(k, d = 99) { top.rotation.y = k * 0.8; swing(d, k); } };
}

// ---------- statues ----------
const STONE = { marble: { metalness: 0, roughness: 0.3, envMapIntensity: 0.55 }, bronze: { metalness: 1, roughness: 0.34, envMapIntensity: 1.15 }, gold: { metalness: 1, roughness: 0.2, envMapIntensity: 1.25 } }, KINDS = Object.keys(STONE);
const SHADE = { marble: ['#6f7280', '#fbf7ef'], bronze: ['#1d3a30', '#c98048'], gold: ['#6e3c06', '#ffcb52'] }; // the dark and the light places
/** A Mok as a statue: all its parts in one piece. The colours of the Mok only stay as light and dark, so that eyes, mouths and patterns can still be seen. */
export function statue(cid, kind, size = 2.2) { const rig = makeMok(cid); rig.root.scale.setScalar(1); rig.update(1, 0); const g = cast(rig.root, kind, (h, w) => size / Math.max(h, w * 0.95)); rig.dispose(); return g; }
/** Any figure as a statue. fit(height, width) says how much larger it becomes. */
function cast(root, kind, fit) {
  const pos = [], nor = [], col = [], v = V(), n = V(), c = new THREE.Color(), dark = new THREE.Color(SHADE[kind][0]), light = new THREE.Color(SHADE[kind][1]), q = new THREE.Color(); root.updateMatrixWorld(true);
  root.traverseVisible(o => {
    if (!o.isMesh || !o.geometry.attributes.position) return; const m = [].concat(o.material)[0], g = o.geometry, at = g.index, N = at ? at.count : g.attributes.position.count, C = m.vertexColors && g.attributes.color, flat = m.flatShading || !g.attributes.normal, way = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), flip = o.matrixWorld.determinant() < 0; if (m.transparent && m.opacity < 0.15) return;
    o.skeleton?.update(); for (let i = 0; i + 2 < N; i += 3) { const first = pos.length;
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { const e = at ? at.getX(i + k) : i + k; o.getVertexPosition(e, v); v.applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); if (!flat) { n.fromBufferAttribute(g.attributes.normal, e).applyMatrix3(way).normalize(); nor.push(n.x, n.y, n.z); }
        c.copy(m.color || c.set('#ffffff')); if (C) c.multiply(q.fromBufferAttribute(C, e)); let k2 = clamp(0.08 + 1.05 * Math.pow(Math.max(0, c.r * 0.3 + c.g * 0.55 + c.b * 0.15), 0.42), 0, 1);
        if (kind === 'marble') { const w = Math.abs(Math.sin(v.x * 3.1 + v.y * 4.3 + Math.sin(v.y * 5 + v.z * 3) * 1.3 + Math.sin(v.x * 9 - v.z * 7) * 0.35)); k2 *= 0.8 + 0.2 * Math.min(1, w * 5); } q.copy(dark).lerp(light, k2); col.push(q.r, q.g, q.b); }
      if (flat) { const a = V().fromArray(pos, first), b = V().fromArray(pos, first + 3).sub(a), d = V().fromArray(pos, first + 6).sub(a); b.cross(d).normalize(); for (let k = 0; k < 3; k++) nor.push(b.x, b.y, b.z); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), k = fit(b.max.y - b.min.y, w); g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, -(b.max.z + b.min.z) / 2); g.scale(k, k, k); g.computeBoundingSphere(); return g;
}

// ---------- inside ----------
const FLOORS = [ // wall, strip along the wall, two tones of the floor, carpet
  { wall: '#f3dfb8', trim: '#a8432f', f1: '#b98350', f2: '#ad7746', carpet: '#b8392f' }, { wall: '#cfe3da', trim: '#2f7d74', f1: '#c39a63', f2: '#b78d57', carpet: '#2f8f86' }, { wall: '#cddcf0', trim: '#3a5d9c', f1: '#b98f62', f2: '#ad8356', carpet: '#3f68b0' },
  { wall: '#ecd3e2', trim: '#8a3f7c', f1: '#bd8a5c', f2: '#b17f51', carpet: '#8f4a94' }, { wall: '#f6e2a8', trim: '#b5782a', f1: '#a97848', f2: '#9d6d3f', carpet: '#d08a2a' }, { wall: '#d9e4bd', trim: '#5c7f35', f1: '#bd9560', f2: '#b18954', carpet: '#5f8f3c' }], PAINTERS = { wall: '#f4e6cf', trim: '#5b3a8a', f1: '#b88a5a', f2: '#ac7e4f', carpet: '#6a4a9c' }, LOBBY = { wall: '#f8efdc', trim: '#8a2f3c', f1: '#fbf8f0', f2: '#5d6b78', carpet: '#a62f3f' };
const HALF = 9, BACK = -7.5, HIGH = 5.8, BAY = 5.2, UP = [-8.75, -6.25], DOWN = [-5.75, -3.25], LIFT = 5.4, FOOT = -3, RISE = 2.7; // half the width; the wall with the stairs and the elevator; height; room for one Mok; where the stairs are
export class Museum {
  /** o: { save, input, box, pool, name(box), on: { show(cid), film(el), painter(el), soon(el), artist(id), desk, lift, floor(n, how), leave } } */
  constructor(stage, o) {
    Object.assign(this, { stage, o, q: MUSEUM, t: 0, floor: 0, live: true, paused: true, sharp: stage.detail, a: [], met: new Set() }); this.galleries = galleriesIn(o.pool); this.masters = mastersIn(o.pool); this.first = this.masters.length ? 1 : 0; this.top = this.first + this.galleries.length; // first: how many floors are below the galleries
    const s = this.scene = new THREE.Scene(), low = stage.detail === 'low'; s.background = new THREE.Color('#1c1512'); this.cam = new THREE.PerspectiveCamera(52, 1, 0.1, 120); s.add(new THREE.HemisphereLight('#ffffff', '#d9c4a4', 2.7)); { const fill = new THREE.DirectionalLight('#fff4e0', 0.9); fill.position.set(-6, 7, -9); s.add(fill); }
    const sun = this.sun = new THREE.DirectionalLight('#fff0d4', 1.7); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 512 : 1536); sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 }); s.add(sun, sun.target); this.low = low;
    // What the gold and the bronze reflect: a warm room with bright windows
    const e = new THREE.Scene(), panel = (x, y, z, w, h, tone, power) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tone).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; e.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: '#6e5a48', side: THREE.BackSide })));
    panel(0, 5.8, 0, 9, 9, '#fff4dc', 5); panel(-9, 2, 3, 4, 7, '#e8f2ff', 6); panel(9, 1, -3, 3, 8, '#ffe2b0', 5); panel(2, 1, 9, 5, 6, '#ffffff', 3); panel(0, -5.8, 0, 16, 16, '#7a4a2c', 0.8); const pm = new THREE.PMREMGenerator(stage.r); this.env = pm.fromScene(e, 0.03); pm.dispose(); e.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); });
    this.mats = Object.fromEntries(KINDS.map(k => [k, new THREE.MeshStandardMaterial({ ...STONE[k], vertexColors: true, side: THREE.DoubleSide, envMap: this.env.texture })]));
    this.pos = V(0, 0, 8); this.face = this.yaw = PI; this.pitch = 0.26; this.far = 6.2; this.speed = 0; this.kid = makePerson(o.save.look); s.add(this.kid.root); this.follow(o.save.team[0]); this.watch();
  }
  // ---------- one floor ----------
  /** Builds a floor (0: the reception) and puts the player there. how: door, up, down (which way on the stairs), lift. */
  async load(n, how) {
    this.paused = true; const hall = this.first && n === 1, at = n - 1 - this.first, all = hall ? [] : n ? this.galleries[at].ids : [...new Set([this.o.pool[0], newestIn(this.o.pool, CHANGES)])]; await preload(all); if (this.gone) return false;
    this.empty(); this.floor = n; const S = hall ? PAINTERS : n ? FLOORS[at % FLOORS.length] : LOBBY, room = this.room = new THREE.Group(), p = new Pile(), rows = Math.ceil(all.length / 2), top = this.top, end = this.end = hall ? roomFor(this.masters.length) + 1.5 : n ? 1 + rows * BAY + 2.5 : 10.5, long = end - BACK, mid = (end + BACK) / 2;
    this.works = []; this.solid = []; this.alive = []; this.spots = []; this.points = []; this.up = n < top; this.down = n > 0; this.doors = null; const add = (m, x, y, z, turn = 0) => { m.position.set(x, y, z); m.rotation.y = turn; room.add(m); return m; }, touch = (w, h, d, x, y, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.visible = false; m.act = act; add(m, x, y, z); this.spots.push(m); };
    // Floor with a hole for the stairs down, walls, skylight
    const T = 1.5; for (let x = -HALF; x < HALF; x += T) for (let z = BACK; z < end; z += T) { if (this.down && x >= -6 && x < -3 && z < FOOT) continue; const k = Math.round((x + z) / T) % 2; if (n) for (let i = 0; i < 3; i++) p.add(box(0.49, 0.3, 1.49), (k + i) % 2 ? S.f1 : S.f2, [x + 0.25 + i * 0.5, -0.15, z + T / 2]); else p.add(box(1.49, 0.3, 1.49), k ? S.f1 : S.f2, [x + T / 2, -0.15, z + T / 2]); }
    const bar = (w, h, d, tone, x, y, z) => p.add(box(w, h, d), tone, [x, y, z]); for (const s of [-1, 1]) { bar(0.4, HIGH, long, S.wall, s * (HALF + 0.2), HIGH / 2, mid); bar(0.16, 0.75, long, S.trim, s * (HALF - 0.05), 0.38, mid); bar(0.2, 0.1, long, '#e6b33f', s * (HALF - 0.07), 0.8, mid); bar(0.4, 0.4, long, '#fff8ea', s * (HALF - 0.1), HIGH - 0.2, mid); }
    const wallUp = (x0, x1, z, y0 = 0, y1 = HIGH) => { if (x1 > x0) bar(x1 - x0, y1 - y0, 0.4, S.wall, (x0 + x1) / 2, (y0 + y1) / 2, z); }, B = BACK - 0.2;
    { let x = -HALF; const hole = (a, b, y0, y1) => { wallUp(x, a, B); wallUp(a, b, B, y1); if (y0 > 0) wallUp(a, b, B, 0, y0); x = b; }; if (this.up) hole(-9, -6, 0, 4.5); if (this.down) hole(-6, -3, 0, 2.6); hole(LIFT - 1.2, LIFT + 1.2, 0, 3.1); wallUp(x, HALF, B); }
    bar(LIFT + 1.8, 0.75, 0.16, S.trim, (LIFT - 1.2 - 3) / 2, 0.38, BACK + 0.06); bar(HALF - LIFT - 1.2, 0.75, 0.16, S.trim, (HALF + LIFT + 1.2) / 2, 0.38, BACK + 0.06); bar(2 * HALF, 0.4, 0.4, '#fff8ea', 0, HIGH - 0.2, BACK + 0.1);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, long).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: '#fff6e4', roughness: 1 })); add(roof, 0, HIGH, mid); for (let z = BACK + 4; z < end - 2; z += 5) add(new THREE.Mesh(new THREE.PlaneGeometry(6, 3).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' })), 0, HIGH - 0.03, z);
    this.stairs(p, S); this.lift(p, S, add, touch); const plaque = (text, w, h, more) => sign([[text, 0.54, h * 0.66]], w, h, { ink: '#3a2412', paper: '#e9bf55', ...more });
    if (this.up) { add(plaque('↑ ' + this.label(n + 1), 2.8, 0.52), -7.5, 4.95, BACK + 0.04); touch(2.6, 4, 4, -7.5, 2, -5.2, 'up'); } if (this.down) { add(plaque('↓ ' + this.label(n - 1), 2.8, 0.52), -4.5, 2.95, BACK + 0.04); touch(2.6, 2.6, 3, -4.5, 1.2, -6, 'down'); }
    // Statues on plinths; behind each the drawing it was made from
    const places = n ? all.map((c, i) => [c, i % 2 ? 1 : -1, 1.4 + Math.floor(i / 2) * BAY, KINDS[(i + at + 1) % 3]]) : all.map((c, i) => [c, i ? 1 : -1, 1.6, i ? 'gold' : 'marble']);
    for (const [c, s, z, kind] of places) {
      const x = s * (n ? 6.1 : 5.6), g = statue(c, kind, n ? 2.2 : 2.7), m = new THREE.Mesh(g, this.mats[kind]), h = n ? 0.95 : 0.8, r = n ? 0.95 : 1.25; m.castShadow = !this.low; m.receiveShadow = !this.low; add(m, x, h + 0.1, z, -s * PI / 2); this.works.push({ cid: c, x, z, r, m, k: this.works.length * 1.3 }); this.solid.push([x, z, r + 0.3]);
      p.add(cyl(r * 0.86, r * 0.92, h, 24), '#f1eadc', [x, h / 2, z]); p.add(cyl(r, r * 1.04, 0.16, 24), S.trim, [x, 0.08, z]); p.add(cyl(r * 0.95, r * 0.9, 0.14, 24), '#e6b33f', [x, h, z]); const nm = plaque(MOKI[c].name, 1.5, 0.36); add(nm, x - s * (r * 0.95 + 0.03), h * 0.52, z, -s * PI / 2); touch(r * 2, 3.6, r * 2, x, 1.8, z, c);
      if (n) this.hang(c, s, z + BAY * 0.47, p, plaque, add, touch); else { const w = sign([[t(s < 0 ? 'The first Mok' : 'The newest Mok'), 0.55, 0.36]], 4, 0.6, { ink: S.trim }); add(w, s * (HALF - 0.12), 4.6, z, -s * PI / 2); }
      await new Promise(ok => setTimeout(ok)); if (this.gone || this.room !== room) return false; // the elevator keeps moving while the statues are made
    }
    // The end of the room
    if (hall) {
      wallUp(-HALF, HALF, end + 0.2); bar(2 * HALF, 0.75, 0.16, S.trim, 0, 0.38, end - 0.06); add(sign([[this.label(1), 0.52, 0.6]], 6.4, 0.9, { ink: S.trim }), 0.55, 4.55, BACK + 0.04); for (const s of [-1, 1]) this.plant(p, s * 8.1, end - 1);
      if (!await buildPainters(this, { masters: this.masters, save: this.o.save, S, p, add, touch, plaque, sign, cast })) return false;
    } else if (n) {
      wallUp(-HALF, HALF, end + 0.2); bar(2 * HALF, 0.75, 0.16, S.trim, 0, 0.38, end - 0.06); p.add(box(3.2, 0.05, end - 3.4), S.carpet, [0, 0.02, (end - 1.6) / 2]); for (const x of [-1.68, 1.68]) p.add(box(0.12, 0.06, end - 3.4), '#e6b33f', [x, 0.02, (end - 1.6) / 2]);
      const name = this.o.name(this.galleries[at].box); add(sign([[name, 0.4, 1.25], [t('{0} Moki in this gallery', all.length), 0.83, 0.42]], 10, 2.4, { ink: S.trim }), 0, 3.3, end - 0.02, PI); add(sign([[`${n} · ${name}`, 0.52, 0.6]], 6.4, 0.9, { ink: S.trim }), 0.55, 4.55, BACK + 0.04);
      for (let z = 4; z < end - 3; z += BAY * 2) { p.add(box(2.1, 0.16, 0.75), '#8a4f2a', [0, 0.52, z]); p.add(box(2, 0.12, 0.65), S.carpet, [0, 0.64, z]); for (const x of [-0.85, 0.85]) p.add(box(0.14, 0.46, 0.6), '#e6b33f', [x, 0.24, z]); this.solid.push([-0.6, z, 0.75], [0.6, z, 0.75]); }
      for (const s of [-1, 1]) this.plant(p, s * 8, end - 1);
    } else this.reception(p, S, wallUp, add, touch, end);
    if (!this.up) { this.plant(p, -7.5, -5.6); this.plant(p, -7.5, -3.9); } if (!n) this.plant(p, -4.6, -6.3); this.plant(p, 8.1, -6.6); this.plant(p, 2.9, -6.7);
    room.add(p.mesh(null)); this.scene.add(room);
    const [x, z, yaw] = { door: [0, end - 2.6, PI], lift: [LIFT, -3, 0], up: [-1.4, -1.5, 0.05], down: [-1.4, -1.5, 0.05] }[how]; this.pos.set(x, 0, z); this.face = this.yaw = yaw; this.look = null; this.back = undefined; this.pal.place(x + 1.2, 0, z + (yaw === PI ? 0.8 : -0.3), yaw); this.met = new Set([how, ...(how === 'up' ? ['down'] : how === 'down' ? ['up'] : [])]); this.speed = 0; this.open = how === 'lift' ? 1 : 0; this.lane = null; return true;
  }
  /** What is on a floor: the seven painters, the name of an artist, or the reception. */
  title(n) { return !n ? t('Reception') : this.first && n === 1 ? t('The seven painters') : this.o.name(this.galleries[n - 1 - this.first].box); }
  /** The same with the number of the floor in front. */
  label(n) { return n ? `${n} · ${this.title(n)}` : this.title(n); }
  plant(p, x, z) { p.add(cyl(0.42, 0.3, 0.62, 12), '#fffaf0', [x, 0.31, z]); p.add(cyl(0.44, 0.44, 0.1, 12), '#e6b33f', [x, 0.6, z]); for (let i = 0; i < 9; i++) { const a = i * 2.4, b = 0.25 + (i % 3) * 0.2; p.add(cone(0.16, 1.5, 4), i % 2 ? '#3f8450' : '#61a549', [x + Math.cos(a) * b * 0.9, 1.25, z + Math.sin(a) * b * 0.9], [Math.sin(a) * b, 0, -Math.cos(a) * b]); } this.solid.push([x, z, 0.62]); }
  /** The real drawing on the wall, in a golden frame, with a lamp and the name. */
  hang(c, s, z, p, plaque, add, touch) {
    const f = new THREE.Group(), back = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), new THREE.MeshStandardMaterial({ color: '#e0a93a', roughness: 0.32, metalness: 0.75, envMap: this.env.texture })), rim = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.12), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.9 })), paper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    const size = w => { const k = Math.min(2.55 / w, 2.5); paper.scale.set(w * k, k, 1); rim.scale.set(w * k + 0.22, k + 0.22, 1); back.scale.set(w * k + 0.46, k + 0.46, 1); }; size(1); paper.position.z = 0.075; back.castShadow = true; f.add(back, rim, paper); add(f, s * (HALF - 0.08), 2.95, z, -s * PI / 2); paper.material.map = picture(MOKI[c].drawing || `img/moki/${c}.webp`, x => { if (!this.gone) size(x.image.width / x.image.height); });
    p.add(cyl(0.07, 0.07, 1.5, 8).rotateX(PI / 2), '#e6b33f', [s * (HALF - 0.55), 4.75, z]); p.add(box(0.5, 0.05, 0.05), '#e6b33f', [s * (HALF - 0.3), 4.78, z]); add(plaque(MOKI[c].name, 1.7, 0.34), s * (HALF - 0.04), 1.28, z, -s * PI / 2); touch(0.5, 3.2, 3, s * (HALF - 0.1), 2.8, z, c);
  }
  stairs(p, S) {
    const n = 12, run = (FOOT - BACK) / n, flight = ([a, b], way) => { const x = (a + b) / 2, w = 3 - 0.1; for (let i = 0; i < n + 5; i++) { const y = way * RISE * (i + (way > 0 ? 1 : 0)) / n, z = FOOT - run * (i + 0.5); if (i >= n && way < 0) break; p.add(box(w, 0.24, run + 0.02), i % 2 ? '#f4ecdc' : '#e9dec8', [x, y - 0.12, z]); p.add(box(1.7, 0.05, run + 0.04), S.carpet, [x, y + 0.02, z]); if (way > 0) p.add(box(w, Math.max(0.1, y - 0.2), run), '#dccfb4', [x, y / 2 - 0.12, z]); }
      for (const X of [x - w / 2, x + w / 2]) { const L = Math.hypot(FOOT - BACK, RISE), tilt = Math.atan2(RISE, FOOT - BACK) * way; p.add(box(0.12, 0.12, L), '#e6b33f', [X, way * RISE / 2 + 1, (FOOT + BACK) / 2], [tilt, 0, 0]); for (let i = 0; i <= 6; i++) p.add(cyl(0.035, 0.035, 1, 6), '#e6b33f', [X, way * RISE * i / 6 + 0.5, FOOT - (FOOT - BACK) * i / 6]); p.add(rock(0.16, 1, 0, 1), '#e6b33f', [X, 1.12, FOOT]); } };
    if (this.up) { flight(UP, 1); for (const x of [-9.1, -5.9]) p.add(box(0.2, 5.1, 3), S.wall, [x, 2.55, BACK - 1.7]); p.add(box(3.2, 5.4, 0.2), '#fff3d0', [-7.5, 2.7, BACK - 3]); p.add(box(3.2, 0.2, 3), S.wall, [-7.5, 5.2, BACK - 1.6]); }
    if (this.down) { flight(DOWN, -1); for (const x of [-6, -3]) p.add(box(0.16, 3.2, 4.6), S.wall, [x, -1.62, (FOOT + BACK) / 2]); p.add(box(3, 0.2, 7), S.f2, [-4.5, -RISE - 0.1, BACK + 1]); p.add(box(3.2, 5.6, 0.2), '#ffe9bd', [-4.5, 0, BACK - 1.6]); for (const x of [-6.1, -2.9]) p.add(box(0.2, 5.6, 1.6), S.wall, [x, 0, BACK - 0.9]); }
  }
  /** The cabin behind two sliding doors. */
  lift(p, S, add, touch) {
    const z = BACK - 0.2, gold = '#e6b33f'; for (const s of [-1, 1]) { p.add(box(0.24, 3.3, 0.6), gold, [LIFT + s * 1.3, 1.65, z + 0.05]); p.add(box(0.1, 3, 2), '#8a4f2a', [LIFT + s * 1.2, 1.5, z - 1.2]); } p.add(box(2.84, 0.26, 0.6), gold, [LIFT, 3.2, z + 0.05]); p.add(box(2.4, 3, 0.1), '#a5683a', [LIFT, 1.5, z - 2.1]); p.add(box(1.6, 1.5, 0.08), '#dff0f5', [LIFT, 1.75, z - 2.03]); p.add(box(2.4, 0.2, 2.1), S.carpet, [LIFT, -0.1, z - 1.1]); p.add(box(2.4, 0.1, 2.1), '#fff6dc', [LIFT, 3.02, z - 1.1]);
    const steel = new THREE.MeshStandardMaterial({ color: '#d9c08a', metalness: 0.9, roughness: 0.3, envMap: this.env.texture }); this.doors = [-1, 1].map(s => { const d = add(new THREE.Mesh(new THREE.BoxGeometry(1.18, 3.05, 0.08), steel), LIFT + s * 0.6, 1.53, z + 0.05); d.side = s; return d; });
    add(sign([[String(this.floor || 'P'), 0.55, 0.5]], 0.9, 0.6, { ink: '#ffb52e', paper: '#2a1a20', frame: gold }), LIFT, 3.72, BACK + 0.06); add(sign([[t('Elevator'), 0.54, 0.36]], 2.2, 0.5, { ink: S.trim }), LIFT, 4.3, BACK + 0.04); add(sign([['▲', 0.3, 0.2], ['▼', 0.72, 0.2]], 0.34, 0.6, { ink: '#ffb52e', paper: '#2a1a20', frame: gold }), LIFT + 1.75, 1.5, BACK + 0.05); touch(2.8, 3.4, 0.6, LIFT, 1.7, BACK, 'lift');
  }
  reception(p, S, wallUp, add, touch, end) {
    wallUp(-HALF, -1.5, end + 0.2); wallUp(1.5, HALF, end + 0.2); wallUp(-1.5, 1.5, end + 0.2, 3.7); p.add(box(3, 3.7, 0.1), '#dff3ff', [0, 1.85, end + 0.5]); for (const s of [-1, 1]) { p.add(box(0.26, 3.9, 0.6), '#e6b33f', [s * 1.6, 1.95, end + 0.1]); this.plant(p, s * 3, end - 1); } p.add(box(3.5, 0.26, 0.6), '#e6b33f', [0, 3.85, end + 0.1]); add(sign([[t('Exit'), 0.55, 0.42]], 2, 0.6, { ink: S.trim }), 0, 4.5, end - 0.02, PI);
    p.add(box(3, 0.05, end - 0.3), S.carpet, [0, 0.02, end / 2 - 0.2]); for (const x of [-1.58, 1.58]) p.add(box(0.12, 0.06, end - 0.3), '#e6b33f', [x, 0.02, end / 2 - 0.2]);
    // The desk, somebody behind it, and the board that tells what is on which floor
    p.add(box(4, 1.05, 0.9), '#8a4f2a', [0, 0.53, -3]); p.add(box(4.3, 0.14, 1.15), '#fffaf0', [0, 1.12, -3]); for (const x of [-1.3, 0, 1.3]) p.add(box(1, 0.7, 0.05), '#a5683a', [x, 0.55, -2.53]); p.add(box(4, 0.12, 0.95), '#e6b33f', [0, 0.1, -3]); p.add(cone(0.16, 0.16, 12), '#e6b33f', [1.3, 1.27, -2.8]); for (let i = 0; i < 4; i++) p.add(box(0.5, 0.04, 0.36), ['#b8392f', '#2f8f86', '#3f68b0', '#fffaf0'][i], [-1.3, 1.21 + i * 0.04, -2.9], [0, i * 0.12, 0]); this.solid.push([-1.5, -3, 0.95], [-0.5, -3, 0.95], [0.5, -3, 0.95], [1.5, -3, 0.95]);
    const top = this.top, gap = Math.min(0.52, 2.85 / top), H = Math.min(4, 1.15 + (top + 1) * gap), row = (i, a, b) => { const y = (0.98 + i * gap) / H; return [[a, y, 0.36, 'left', 0.07, '#ffcf52'], [b, y, 0.33, 'left', 0.2, '#fff6e0']]; };
    add(sign([[t('Moki Museum'), 0.42 / H, 0.46, 'center', 0.5, '#ffcf52'], ...Array.from({ length: top }, (_, i) => { const n = top - i, g = this.galleries[n - 1 - this.first]; return row(i, String(n), this.title(n) + (g ? ` · ${g.ids.length} Moki` : '')); }).flat(), ...row(top, 'P', t('Reception'))], 6, H, { paper: '#4a1f2a', frame: '#e6b33f' }), 0.55, 1.45 + H / 2, BACK + 0.06);
    this.guide = makePerson({ face: 1, height: 6, build: 4, hair: 2, hairColor: 3, skin: 1, shirt: 0, legs: 1, legsColor: 1, cap: 0, capColor: 0 }); this.guide.root.position.set(0, 0, -4.3); this.room.add(this.guide.root); touch(4.2, 2.6, 2.4, 0, 1.3, -3.6, 'desk');
  }
  empty() { const r = this.room; if (!r) return; this.guide?.dispose(); this.guide = null; this.scene.remove(r); const keep = new Set(Object.values(this.mats)); r.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { if (keep.has(m)) return; m.map?.dispose(); m.dispose(); }); }); this.room = null; this.works = []; }
  // ---------- by hand: drag, wheel, and a tap on a statue or a drawing ----------
  watch() {
    const b = this.o.box; this.unwatch?.(); let from = null, tap = null; const ray = new THREE.Raycaster(), hit = e => { if (!this.room || this.paused) return null; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), this.cam); ray.far = 26; return ray.intersectObjects(this.spots, false)[0]?.object.act || null; }, hear = {
      pointerdown: e => { if (e.target.closest('button,dialog') || e.button) return; tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; if (e.target.closest('.zone')) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY }; },
      pointermove: e => { if (from?.id === e.pointerId) { this.yaw -= (e.clientX - from.x) * 0.0055; this.pitch = clamp(this.pitch + (e.clientY - from.y) * 0.0035, -0.1, 0.8); from.x = e.clientX; from.y = e.clientY; } else if (e.pointerType === 'mouse') b.style.cursor = !e.target.closest('button') && hit(e) ? 'pointer' : ''; },
      pointerup: e => { if (from?.id === e.pointerId) from = null; if (tap?.id !== e.pointerId) return; const q = tap; tap = null; if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 9 && e.timeStamp - q.t < 450) { const act = hit(e); if (act) this.act(act); } },
      pointercancel: () => { from = tap = null; }, wheel: e => { this.far = clamp(this.far + Math.sign(e.deltaY) * 0.6, 3, 9); } };
    for (const k in hear) b.addEventListener(k, hear[k], { passive: true }); this.unwatch = () => { b.style.cursor = ''; for (const k in hear) b.removeEventListener(k, hear[k]); };
  }
  act(what) { const { on } = this.o; if (what === 'lift') on.lift(); else if (what === 'desk') on.desk(); else if (what === 'up') on.floor(this.floor + 1, 'up'); else if (what === 'down') on.floor(this.floor - 1, 'down'); else { const [kind, id] = what.split(':'); id ? on[kind](id) : on.show(what); } }
  /** Coming close does the same as a tap, once until the player goes away again. */
  close(what, d, near, away = near + 1.1) { if (d > away) this.met.delete(what); else if (d < near && !this.met.has(what) && !this.paused) { this.met.add(what); this.act(what); } }
  follow(cid) { if (this.pal?.cid === cid) return; const was = this.pal?.pos.clone(); this.pal?.rig.dispose(); if (this.pal?.ring) { this.scene.remove(this.pal.ring); } this.pal = new Actor(this, cid, 2, 1.25, true); const p = was || this.pos; this.pal.place(p.x, p.y, p.z, this.face); }
  high(p) { if (p.z >= FOOT) return 0; const k = clamp((FOOT - p.z) / (FOOT - BACK), 0, 1.4) * RISE; return this.up && p.x < -6 ? k : this.down && p.x >= -6 && p.x < -3 ? -k : 0; }
  step(dt) {
    const p = this.pos, inp = this.o.input.read(0), f = [Math.sin(this.yaw), Math.cos(this.yaw)], mx = f[0] * inp.y - f[1] * inp.x, mz = f[1] * inp.y + f[0] * inp.x, go = Math.min(1, Math.hypot(inp.x, inp.y)); if (go > 0.05) { this.face += turnTo(this.face, Math.atan2(mx, mz)) * (1 - Math.exp(-12 * dt)); this.yaw -= inp.x * dt * 1.5; } this.speed += (go - this.speed) * (1 - Math.exp(-10 * dt));
    // Behind the front edge of the stairs the room is divided: stairs up, stairs down, the rest
    const lanes = [...(this.up ? [[UP, BACK - 0.6]] : [[[-8.6, -6.2], BACK + 0.4]]), ...(this.down ? [[DOWN, BACK - 0.3]] : [[[-6.2, -2.9], BACK + 0.4]]), [[-2.7, HALF - 0.45], BACK + 0.4]]; let x = clamp(p.x + mx * 5.8 * dt, -HALF + 0.45, HALF - 0.45), z = p.z + mz * 5.8 * dt;
    if (z < FOOT) { if (p.z >= FOOT || !this.lane) { this.lane = lanes.find(([[a, b]]) => x >= a && x <= b) || null; if (!this.lane) z = FOOT; } if (this.lane) { x = clamp(x, ...this.lane[0]); z = Math.max(z, this.lane[1]); } } else this.lane = null;
    const way = !this.floor && Math.abs(x) < 1.4 ? this.end + 0.4 : this.end - 0.5; p.x = x; p.z = Math.min(z, way); for (const [a, b, r] of this.solid) { const dx = p.x - a, dz = p.z - b, d = Math.hypot(dx, dz) || 0.01; if (d < r) { p.x = a + dx / d * r; p.z = b + dz / d * r; } } p.y = this.high(p);
    const a = this.pal, dx = p.x + Math.sin(this.face + 1.9) * 1.3 - a.pos.x, dz = p.z + Math.cos(this.face + 1.9) * 1.3 - a.pos.z, e = Math.hypot(dx, dz), v = e > (this.chase ? 0.3 : 1.4) ? Math.min(7.5, e * 5) : 0; this.chase = v > 0; a.moving = Math.min(1, v / 4); if (v) { a.pos.x += dx / e * v * dt; a.pos.z = Math.max(a.pos.z + dz / e * v * dt, p.z < BACK + 0.4 ? p.z : BACK + 0.6); a.face = Math.atan2(dx, dz); } for (const [X, Z, r] of this.solid) { const u = a.pos.x - X, w = a.pos.z - Z, d = Math.hypot(u, w) || 0.01; if (d < r) { a.pos.x = X + u / d * r; a.pos.z = Z + w / d * r; } } a.pos.y = a.floor = this.high(a.pos);
    if (!this.floor && p.z > this.end) return this.o.on.leave(); if (this.up && p.x < -6 && p.z < BACK + 0.15) return this.act('up'); if (this.down && p.x > -6 && p.x < -3 && p.z < BACK + 0.5) return this.act('down');
    if (inp.hit) { // the Use / Talk button looks again at what is nearest, also when it was looked at just now
      const all = [['lift', Math.hypot(p.x - LIFT, p.z - BACK), 2.4], ...(this.floor ? [] : [['desk', Math.hypot(Math.max(0, Math.abs(p.x) - 1.5), p.z + 3), 2.6]]), ...this.works.map(w => [w.cid, Math.hypot(p.x - w.x, p.z - w.z), w.r + 1.8]), ...this.points.map(w => [w.act, Math.hypot(p.x - w.x, p.z - w.z), w.near + 1.2])].filter(([, d, r]) => d < r).sort((a, b) => a[1] - b[1]);
      if (all.length) { this.met.add(all[0][0]); return this.act(all[0][0]); }
    }
    this.close('lift', Math.hypot(p.x - LIFT, p.z - BACK), 1.35, 2.2); if (!this.floor) this.close('desk', Math.hypot(Math.max(0, Math.abs(p.x) - 1.5), p.z + 3), p.z > -3 ? 1.35 : 0, 2.4); for (const w of this.works) this.close(w.cid, Math.hypot(p.x - w.x, p.z - w.z), w.r + 0.55, w.r + 1.5); for (const w of this.points) this.close(w.act, Math.hypot(p.x - w.x, p.z - w.z), w.near, w.away);
  }
  tick(raw) {
    const dt = Math.min(0.05, raw); this.t += dt; if (!this.room || !this.live) return; if (!this.paused) this.step(dt); if (!this.live || !this.room) return; const busy = this.paused, p = this.pos;
    this.kid.root.position.copy(p); this.kid.root.rotation.y = this.face; this.kid.update(this.t, dt, { speed: busy ? 0 : this.speed }); if (busy) this.pal.moving = 0; this.pal.show(this.t, dt); if (this.guide) { const d = Math.hypot(p.x, p.z + 4.3); this.guide.root.rotation.y = clamp(Math.atan2(p.x, p.z + 4.3), -1, 1); this.guide.update(this.t, dt, { wave: d > 3 && d < 14 }); }
    for (const f of this.alive) f(this.t); for (const w of this.works) w.m.rotation.y = w.k + this.t * 0.4; const near = Math.hypot(p.x - LIFT, p.z - BACK) < 3.2; if (near !== this.wide) { this.wide = near; if (!busy) sfx.count?.(near); } this.open += ((near ? 1 : 0) - this.open) * (1 - Math.exp(-5 * dt)); for (const d of this.doors) d.position.x = LIFT + d.side * (0.6 + this.open * 1.08);
    const z = clamp(p.z, BACK + 6, Math.max(BACK + 6, this.end - 5)); this.sun.target.position.set(0, 0, z); this.sun.position.set(5, 17, z + 7);
  }
  views(w, h) {
    const c = this.cam, tall = w < h, L = this.look ??= this.pos.clone(); L.lerp(this.pos, 0.3); const sx = -Math.sin(this.yaw), sz = -Math.cos(this.yaw), k = Math.cos(this.pitch), room = [sx > 0 ? (HALF - 0.4 - L.x) / sx : sx < 0 ? (-HALF + 0.4 - L.x) / sx : 99, sz > 0 ? ((this.end || 9) - 0.4 - L.z) / sz : sz < 0 ? (BACK + 0.4 - L.z) / sz : 99], free = clamp(Math.min(...room), 1.5, this.far * (tall ? 1.15 : 1) * k);
    this.back = this.back === undefined || free < this.back ? free : this.back + (free - this.back) * 0.06; const far = this.back, y = Math.min(L.y + 1.55 + Math.tan(this.pitch) * far + Math.max(0, 3.4 - far) * 0.35, Math.max(HIGH - 0.3, L.y + 2)); c.aspect = w / h; c.fov = tall ? 66 : 54; c.position.set(L.x + sx * far, y, L.z + sz * far); c.lookAt(L.x - sx * 1.5, L.y + 1.6, L.z - sz * 1.5); c.updateMatrixWorld(); c.updateProjectionMatrix(); return [{ cam: c, x: 0, y: 0, w, h }];
  }
  resume(o) { Object.assign(this.o, o); this.live = true; this.paused = false; this.watch(); }
  dispose() { this.live = false; this.gone = true; this.unwatch?.(); this.empty(); this.pal.rig.dispose(); this.kid.dispose(); this.env.dispose(); Object.values(this.mats).forEach(m => m.dispose()); this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); o.shadow?.map?.dispose(); }); }
}
