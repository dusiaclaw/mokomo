// The player's own house in the village, with the name over the door, and the one room inside: kitchen, bed, living room, a mirror for new looks, a computer with the Mokopedia and a shelf for the medals.
import { spread } from './scale.js';
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cyl, box } from '../stadiums.js';
import { Actor } from '../games/world.js';
import { ELEMENTS } from '../data.js';
import { t } from '../i18n.js';
import { makePerson } from './person.js';
import { gable, glow, star, doors, medalOf, picture, DOOR_HEIGHT } from './temples.js';
import { sign } from './museum.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Where it stands, on the village square: at = its middle, turn = where the door looks, door = where one walks in, out = where the player stands after leaving. */
export const HOME = { at: spread([12, 21]), turn: -2.62, door: 2.9, out: 4.8 };

// ---------- the house on the island ----------
export function buildHome(y, name) {
  const g = new THREE.Group(), p = new Pile(), wall = '#ffe2a8', trim = '#fff8e8', roof = '#d2503c', wood = '#9a5a2c', gold = '#e6b33f';
  g.position.set(HOME.at[0], y, HOME.at[1]); g.rotation.y = HOME.turn;
  p.add(box(6, 0.9, 5), '#cfc4ae', [0, -0.36, 0]); p.add(box(5.4, 3.5, 4.2), wall, [0, 1.8, 0]); p.add(box(5.6, 0.22, 4.4), trim, [0, 3.62, 0]); p.add(gable(6.3, 5, 2), roof, [0, 3.72, 0]);
  p.add(box(0.6, 1.6, 0.6), '#a56b52', [1.7, 5.1, -0.7]); p.add(box(1.75, 2.55, 0.12), trim, [0, 1.3, 2.1]); p.add(box(1.4, 2.3, 0.14), '#2a1a20', [0, 1.18, 2.11]);
  p.add(box(2.4, 0.16, 1), roof, [0, 2.72, 2.55], [0.22, 0, 0]);
  for (const s of [-1, 1]) {
    p.add(box(1.3, 1.25, 0.1), trim, [s * 1.85, 1.9, 2.11]); p.add(box(1.05, 1, 0.14), '#bfe6f2', [s * 1.85, 1.9, 2.12]); p.add(box(0.07, 1, 0.18), trim, [s * 1.85, 1.9, 2.12]); p.add(box(1.05, 0.07, 0.18), trim, [s * 1.85, 1.9, 2.12]);
    p.add(box(1.3, 0.26, 0.3), wood, [s * 1.85, 1.14, 2.2]); for (let i = 0; i < 4; i++) p.add(rock(0.13, 0, 0, i), ['#f27fa5', '#ffd23f', '#e4573d', '#ffffff'][i], [s * 1.85 - 0.45 + i * 0.3, 1.36, 2.24]);
    p.add(box(0.12, 1, 1.1), '#bfe6f2', [s * 2.72, 1.9, 0]);
  }
  const house = p.mesh(null); g.add(house); const swing = doors(g, 1.4, 2.3, 1.18, 2.22, wood, gold); g.scale.y = DOOR_HEIGHT / 2.3; // the door is 2 m tall, as in a town
  const plate = sign([[name, 0.52, 0.72]], 3, 0.66, { paper: '#fff8e8', frame: '#d2503c' }); plate.position.set(0, 3.25, 2.19); g.add(plate);
  return { g, update(time, d) { swing(d, time); } };
}

// ---------- the room ----------
const LONG = 5, BROAD = 6; // half the length and width of the room
const MIRROR = { x: -1.3, w: 1.5, h: 2.5 };
/** The three things to walk up to: where the star floats, and where one stands to use it. */
const STATIONS = { mirror: [MIRROR.x, -LONG + 1.25], pc: [-4.45, 1.4], shelf: [1.75, -LONG + 1.35], board: [4.9, -0.9] };
/** What nobody walks through: [x, z, half width, half depth]. */
const SOLID = [[-4.3, -4.45, 1.75, 0.6], [4.75, -3.55, 1.25, 1.5], [2.7, 1.6, 1.25, 0.55], [2.7, -0.1, 0.65, 0.4], [-5.45, 1.4, 0.55, 1], [5.6, 0.7, 0.4, 1.2]];

/** o: { save, input, pool, temples: [{ el, won }], badges: [el], at: 'mirror' | 'pc' | 'shelf' | undefined, on: { mirror, pc, shelf, leave } } */
export class Home {
  constructor(stage, o) {
    Object.assign(this, { stage, o, q: HOME, t: 0, live: true, paused: false, sharp: stage.detail, a: [], met: o.at || null });
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#2b1d16'); this.cam = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
    s.add(new THREE.HemisphereLight('#fff6e6', '#8a7a66', 1.9)); const sun = new THREE.DirectionalLight('#fff0d0', 2.1); sun.position.set(4, 11, 8); sun.castShadow = true; const size = stage.detail === 'low' ? 512 : 1536; sun.shadow.mapSize.set(size, size); sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); s.add(sun);
    const p = new Pile(), H = 4.6, wall = '#f6e2c2', wood = '#b5793f', dark = '#7c4d22', white = '#f4f1ea';
    for (let i = -6; i < 6; i++) p.add(box(1, 0.3, 2 * LONG + 2), i % 2 ? '#c99a5c' : '#bb8b4e', [i + 0.5, -0.15, 0]);
    // The back wall, in pieces around the mirror, and the side walls with a window on the left
    const z = -LONG - 0.2, l = MIRROR.x - MIRROR.w / 2, r = MIRROR.x + MIRROR.w / 2, top = MIRROR.h + 0.15;
    p.add(box(l + BROAD + 0.4, H, 0.4), wall, [(l - BROAD - 0.4) / 2, H / 2, z]); p.add(box(BROAD + 0.4 - r, H, 0.4), wall, [(r + BROAD + 0.4) / 2, H / 2, z]); p.add(box(MIRROR.w, H - top, 0.4), wall, [MIRROR.x, (H + top) / 2, z]); p.add(box(MIRROR.w, 0.15, 0.4), wall, [MIRROR.x, 0.075, z]);
    for (const x of [-1, 1]) { p.add(box(0.4, H, 2 * LONG + 2), wall, [x * (BROAD + 0.3), H / 2, 0]); p.add(box(0.5, 0.35, 2 * LONG + 2), '#d9a878', [x * (BROAD + 0.25), 0.17, 0]); }
    p.add(box(0.1, 1.6, 2), white, [-BROAD - 0.08, 2.6, -1.8]); p.add(box(0.12, 1.35, 1.75), '#bfe6f2', [-BROAD - 0.07, 2.6, -1.8]); p.add(box(0.14, 1.35, 0.08), white, [-BROAD - 0.06, 2.6, -1.8]); for (const k of [-1.15, 1.15]) p.add(box(0.18, 1.75, 0.35), '#e4573d', [-BROAD, 2.65, -1.8 + k]);
    // Kitchen: cupboards, stove, sink, fridge and a table lamp of pots
    p.add(box(2.6, 0.9, 1), white, [-3.9, 0.45, -4.5]); p.add(box(2.7, 0.1, 1.1), dark, [-3.9, 0.95, -4.48]); for (const x of [-4.8, -3.9, -3]) { p.add(box(0.8, 0.66, 0.04), '#8fc2b4', [x, 0.45, -3.98]); p.add(box(0.22, 0.05, 0.05), dark, [x, 0.68, -3.95]); }
    p.add(box(0.9, 0.04, 0.8), '#2a2d33', [-4.6, 1.02, -4.45]); for (const [x, q] of [[-4.82, -4.65], [-4.38, -4.65], [-4.82, -4.25], [-4.38, -4.25]]) p.add(cyl(0.14, 0.14, 0.02, 12), '#d8482a', [x, 1.05, q]); p.add(cyl(0.22, 0.2, 0.26, 12), '#3f8fd0', [-4.6, 1.19, -4.5]);
    p.add(box(0.8, 0.04, 0.65), '#b9c4ca', [-3.2, 1.02, -4.45]); p.add(cyl(0.035, 0.035, 0.4, 7), '#b9c4ca', [-3.2, 1.2, -4.75]); p.add(box(0.07, 0.06, 0.28), '#b9c4ca', [-3.2, 1.39, -4.62]);
    p.add(box(2.6, 0.75, 0.5), white, [-3.9, 2.65, -4.75]); for (const x of [-4.75, -3.9, -3.05]) p.add(box(0.76, 0.6, 0.04), '#8fc2b4', [x, 2.65, -4.48]);
    p.add(box(0.85, 2.2, 0.85), '#dfe9ef', [-5.55, 1.1, -4.55]); p.add(box(0.83, 0.04, 0.04), '#9aa6ad', [-5.55, 1.45, -4.11]); for (const y of [1.75, 1.1]) p.add(box(0.06, 0.4, 0.07), '#7c8890', [-5.2, y, -4.09]);
    for (let i = 0; i < 3; i++) p.add(cyl(0.11, 0.13, 0.22, 10), ['#ffd23f', '#e4573d', '#4fa85a'][i], [-3.9 + i * 0.35 - 0.35, 1.11, -4.75]);
    // Bedroom: the bed with its blanket and pillow, a small table with a lamp
    p.add(box(2.3, 0.45, 3), dark, [4.75, 0.3, -3.55]); p.add(box(2.15, 0.3, 2.85), white, [4.75, 0.65, -3.55]); p.add(box(2.22, 0.18, 1.9), '#5b8fd0', [4.75, 0.82, -3.05]); p.add(box(2.24, 0.2, 0.35), '#ffd23f', [4.75, 0.84, -4.05]); p.add(box(1.3, 0.22, 0.6), '#fff8e8', [4.75, 0.9, -4.55]); p.add(box(2.35, 1.3, 0.2), dark, [4.75, 0.65, -5.05]);
    p.add(box(0.6, 0.65, 0.6), wood, [3.15, 0.33, -4.65]); p.add(cyl(0.05, 0.12, 0.45, 8), dark, [3.15, 0.88, -4.65]); p.add(cyl(0.18, 0.3, 0.32, 12), '#ffe9a8', [3.15, 1.25, -4.65]);
    // Living room: rug, sofa, low table, television, a plant
    p.add(cyl(2.1, 2.1, 0.04, 36), '#c65f4a', [2.6, 0.03, 0.6]); p.add(cyl(1.55, 1.55, 0.05, 36), '#e8a657', [2.6, 0.04, 0.6]);
    p.add(box(2.4, 0.45, 0.95), '#4f8f7a', [2.7, 0.35, 1.6]); p.add(box(2.4, 0.75, 0.3), '#3f7a68', [2.7, 0.8, 2.05]); for (const x of [1.4, 4]) p.add(box(0.28, 0.75, 1.05), '#3f7a68', [x, 0.5, 1.6]); for (const x of [2.1, 3.3]) p.add(box(0.55, 0.45, 0.18), '#ffd23f', [x, 0.8, 1.82], [0.25, 0, 0]);
    p.add(box(1.2, 0.08, 0.7), wood, [2.7, 0.5, -0.1]); for (const x of [2.2, 3.2]) p.add(box(0.08, 0.48, 0.55), dark, [x, 0.25, -0.1]); p.add(rock(0.13, 1, 0, 1), '#d93a34', [2.45, 0.67, -0.1]); p.add(box(0.45, 0.07, 0.3), '#3f8fd0', [3, 0.58, -0.05], [0, 0.3, 0]);
    p.add(box(0.55, 0.55, 2.2), dark, [5.7, 0.28, 0.7]); p.add(box(0.12, 1.15, 1.9), '#23252b', [5.75, 1.2, 0.7]); p.add(box(0.04, 0.98, 1.72), '#6fb7e8', [5.67, 1.2, 0.7]);
    p.add(cyl(0.32, 0.24, 0.55, 10), '#c9704a', [5.45, 0.28, 3.4]); for (let i = 0; i < 5; i++) p.add(rock(0.36, 0, 0.2, i), i % 2 ? '#4f9440' : '#61a549', [5.45 + Math.sin(i * 1.3) * 0.22, 0.85 + i * 0.17, 3.4 + Math.cos(i * 1.3) * 0.22]);
    // The computer on its desk, against the left wall
    p.add(box(1, 0.09, 1.9), wood, [-5.5, 0.92, 1.4]); for (const q of [0.55, 2.25]) p.add(box(0.85, 0.9, 0.08), dark, [-5.5, 0.45, q]);
    p.add(box(0.3, 0.05, 0.4), '#2a2d33', [-5.7, 0.99, 1.4]); p.add(box(0.07, 0.3, 0.1), '#2a2d33', [-5.75, 1.12, 1.4]); p.add(box(0.09, 0.78, 1.18), '#2a2d33', [-5.72, 1.62, 1.4]); p.add(box(0.35, 0.04, 0.8), '#d8dde0', [-5.3, 0.99, 1.4]); p.add(box(0.55, 0.09, 0.55), '#e4573d', [-4.7, 0.55, 2.35]); p.add(box(0.55, 0.6, 0.09), '#e4573d', [-4.7, 0.9, 2.62]); p.add(cyl(0.05, 0.05, 0.5, 7), dark, [-4.7, 0.27, 2.35]);
    // The frame of the mirror
    for (const x of [l - 0.06, r + 0.06]) p.add(box(0.16, top + 0.1, 0.16), '#e6b33f', [x, (top + 0.1) / 2, -LONG + 0.02]); p.add(box(MIRROR.w + 0.28, 0.16, 0.16), '#e6b33f', [MIRROR.x, top + 0.04, -LONG + 0.02]); p.add(rock(0.17, 1, 0, 1), '#e6b33f', [MIRROR.x, top + 0.24, -LONG + 0.02]); p.add(box(MIRROR.w + 0.28, 0.14, 0.18), '#e6b33f', [MIRROR.x, 0.14, -LONG + 0.02]);
    // Behind the glass: a little copy of the floor and the wall across, so that the player can be seen "in" the mirror
    p.add(box(MIRROR.w + 2, 0.1, 3), '#bb8b4e', [MIRROR.x, 0.1, -LONG - 1.9]); p.add(box(MIRROR.w + 2, H, 0.1), '#dceaf0', [MIRROR.x, H / 2, -LONG - 3.4]); for (const k of [-1, 1]) p.add(box(0.1, H, 3), '#cfe0e8', [MIRROR.x + k * (MIRROR.w / 2 + 1), H / 2, -LONG - 1.9]);
    // The shelf for the medals: two boards in a frame
    p.add(box(3, 2.1, 0.08), '#8a5a2c', [1.75, 2.35, -LONG + 0.04]); for (const y of [1.45, 2.35, 3.38]) p.add(box(3.1, 0.09, 0.42), wood, [1.75, y, -LONG + 0.2]); for (const x of [0.23, 3.27]) p.add(box(0.1, 2.05, 0.4), wood, [x, 2.4, -LONG + 0.2]);
    // The pin board for the poster, on the right wall, with a few papers on it
    p.add(box(0.1, 1.6, 2.2), '#8a5a2c', [5.96, 2.75, -0.9]); p.add(box(0.12, 1.42, 2.02), '#c99a63', [5.93, 2.75, -0.9]);
    for (const [q, y, k, c] of [[-1.55, 3.05, 0.1, '#fff8e8'], [-0.95, 2.6, -0.08, '#fff8e8'], [-0.35, 3.0, 0.12, '#eaf4ff']]) { p.add(box(0.04, 0.6, 0.5), c, [5.85, y, q], [k, 0, 0]); p.add(rock(0.06, 0, 0, 1), '#d93a34', [5.82, y + 0.24, q]); }
    // The door mat: the way out
    p.add(box(1.8, 0.05, 0.9), '#8a5a2c', [0, 0.04, LONG - 0.1]); p.add(box(1.5, 0.06, 0.65), '#c98a4a', [0, 0.05, LONG - 0.1]);
    const room = p.mesh(null); s.add(room);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(MIRROR.w, top - 0.15), new THREE.MeshStandardMaterial({ color: '#bfe2f2', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.4, depthWrite: false })); glass.position.set(MIRROR.x, (top + 0.15) / 2, -LONG + 0.01); s.add(glass);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.66), glow('#57c7ff', 0.55)); screen.rotation.y = PI / 2; screen.position.set(-5.665, 1.62, 1.4); s.add(screen);
    this.medals(o);
    const label = (text, x, y, z2, w, turn = 0) => { const m = sign([[text, 0.52, 0.62]], w, 0.4, { paper: '#fff8e8', frame: '#7c4d22' }); m.position.set(x, y, z2); m.rotation.y = turn; s.add(m); };
    label(t('Mirror'), MIRROR.x, 3.25, -LONG + 0.06, 1.3); label(t('Medals'), 1.75, 3.8, -LONG + 0.06, 1.6); label(t('Poster'), 5.9, 3.8, -0.9, 1.5, -PI / 2); label('Mokopedia', -5.95, 2.45, 1.4, 1.6, PI / 2);
    this.stars = Object.values(STATIONS).map(([x, q]) => { const m = new THREE.Mesh(star(0.18), glow('#ffd75e', 0.8)); m.position.set(x, 2, q); s.add(m); return m; });
    const [sx, sz] = STATIONS[o.at] || [0, LONG - 1]; this.pos = V(sx, 0, sz); this.face = PI; this.speed = 0; this.kid = makePerson(o.save.look); s.add(this.kid.root);
    this.twin = makePerson(o.save.look); this.twin.root.scale.x *= -1; s.add(this.twin.root); // the reflection
    this.follow(o.save.team[0]); this.watch = this.unwatch = () => {};
  }
  /** The seven medals of the temples (a dark disc while not won), and below them the badges of the trainers. */
  medals(o) {
    const s = this.scene, at = (m, x, y) => { m.position.set(x, y, -LONG + 0.3); s.add(m); };
    o.temples.forEach(({ el, won }, i) => { const row = i < 4 ? 0 : 1, n = row ? o.temples.length - 4 : Math.min(4, o.temples.length), x = 1.75 + ((row ? i - 4 : i) - (n - 1) / 2) * 0.7;
      at(new THREE.Mesh(new THREE.CircleGeometry(0.31, 32), won ? new THREE.MeshStandardMaterial({ map: picture(medalOf(el)), alphaTest: 0.5, roughness: 0.4, metalness: 0.2 }) : new THREE.MeshStandardMaterial({ color: '#5f4630', roughness: 0.9 })), x, row ? 2.72 : 3.02 - 0.0); });
    o.badges.forEach((el, i) => { const x = 1.75 + (i - (o.badges.length - 1) / 2) * Math.min(0.42, 2.7 / o.badges.length), m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 6).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: ELEMENTS[el].color, roughness: 0.35, metalness: 0.45 })); at(m, x, 1.66); });
  }
  follow(cid) { if (this.pal?.cid === cid) return; if (this.pal) this.pal.rig.dispose(); this.pal = new Actor(this, cid, 2, 1.1, true); this.pal.place(this.pos.x + 1.1, 0, this.pos.z + 0.3, PI); }
  resume(o) { Object.assign(this.o, o); this.live = true; this.paused = false; }
  step(dt) {
    const p = this.pos, inp = this.o.input.read(0), go = Math.min(1, Math.hypot(inp.x, inp.y));
    if (go > 0.05) this.face += turnTo(this.face, Math.atan2(inp.x, -inp.y)) * (1 - Math.exp(-12 * dt)); this.speed += (go - this.speed) * (1 - Math.exp(-10 * dt));
    p.x = clamp(p.x + inp.x * 4.6 * dt, -BROAD + 0.4, BROAD - 0.4); p.z = clamp(p.z - inp.y * 4.6 * dt, -LONG + 0.6, LONG + 0.6);
    for (const [x, z, w, d] of SOLID) { const dx = p.x - x, dz = p.z - z, ox = w + 0.3 - Math.abs(dx), oz = d + 0.3 - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; } }
    if (this.met && Math.hypot(p.x - STATIONS[this.met][0], p.z - STATIONS[this.met][1]) > 1.6) this.met = null;
    if (inp.hit) { const [name, [x, z]] = Object.entries(STATIONS).sort(([, a], [, b]) => Math.hypot(p.x - a[0], p.z - a[1]) - Math.hypot(p.x - b[0], p.z - b[1]))[0]; if (Math.hypot(p.x - x, p.z - z) < 2.2) { this.met = name; this.speed = 0; this.face = name === 'pc' ? -PI / 2 : name === 'board' ? PI / 2 : PI; return this.o.on[name](); } }
    for (const [name, [x, z]] of Object.entries(STATIONS)) if (this.met !== name && Math.hypot(p.x - x, p.z - z) < 0.85) { this.met = name; this.speed = 0; this.face = name === 'pc' ? -PI / 2 : name === 'board' ? PI / 2 : PI; return this.o.on[name](); }
    if (p.z > LONG + 0.3) this.o.on.leave();
  }
  tick(raw) {
    const dt = Math.min(0.05, raw), busy = this.paused || !this.live, p = this.pos; this.t += dt; if (!busy) this.step(dt); if (!this.live) return;
    const pose = { speed: busy ? 0 : this.speed }; this.kid.root.position.copy(p); this.kid.root.rotation.y = this.face; this.kid.update(this.t, dt, pose);
    const near = p.z < -LONG + 3 && Math.abs(p.x - MIRROR.x) < 1.6; this.twin.root.visible = near; if (near) { this.twin.root.position.set(p.x, 0.12, 2 * -LONG - p.z); this.twin.root.rotation.y = PI - this.face; this.twin.update(this.t, dt, pose); }
    const a = this.pal, tx = p.x + Math.sin(this.face + 1.9) * 1.1, tz = p.z + Math.cos(this.face + 1.9) * 1.1, dx = tx - a.pos.x, dz = tz - a.pos.z, e = Math.hypot(dx, dz), v = e > (this.chase ? 0.3 : 1.2) ? Math.min(6, e * 5) : 0; this.chase = v > 0; a.moving = Math.min(1, v / 4);
    if (v && !busy) { a.pos.x = clamp(a.pos.x + dx / e * v * dt, -BROAD + 0.4, BROAD - 0.4); a.pos.z = clamp(a.pos.z + dz / e * v * dt, -LONG + 0.6, LONG + 0.4); a.face = Math.atan2(dx, dz); } else { a.moving = 0; a.face = Math.atan2(p.x - a.pos.x, p.z - a.pos.z); }
    a.show(this.t, dt);
    this.stars.forEach((m, i) => { m.position.y = 2 + Math.sin(this.t * 2.5 + i) * 0.1; m.rotation.y = this.t * 1.5; m.visible = Object.keys(STATIONS)[i] !== this.met; });
  }
  views(w, h) { const c = this.cam, p = this.pos, tall = w < h; c.aspect = w / h; c.fov = tall ? 66 : 48; const far = tall ? 8 : 6.6; this.eye ??= p.z; this.eye += (p.z - this.eye) * 0.12; c.position.set(p.x * 0.35, 4.3, this.eye * 0.5 + far); c.lookAt(p.x * 0.55, 1.2, this.eye * 0.5 - 2); c.updateMatrixWorld(); c.updateProjectionMatrix(); return [{ cam: c, x: 0, y: 0, w, h }]; }
  dispose() { this.live = false; this.pal.rig.dispose(); this.kid.dispose(); this.twin.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); o.shadow?.map?.dispose(); }); }
}
