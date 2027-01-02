// The Arcade in the village: its house, and the hall inside, with one machine for every game. Use in front of a machine opens that game (js/games/party.js).
import { spread } from './scale.js';
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cyl, box } from '../stadiums.js';
import { Actor } from '../games/world.js';
import { GAMES, MINI, BIG, MATH } from '../games/list.js';
import { t } from '../i18n.js';
import { makePerson } from './person.js';
import { glow, star } from './temples.js';
import { sign } from './museum.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Where it stands: at = its middle, turn = where the door looks, out = where the player stands after leaving. */
export const ARCADE = { at: spread([21, 2]), turn: -1.47, door: 3.9, out: 6.2 };
export const ARCADE_WIDE = 3.6; // how much room its walls take
export const nearArcade = (x, z) => Math.hypot(x - ARCADE.at[0], z - ARCADE.at[1]) < 7.5;

// ---------- the house on the island ----------
export function buildArcade(y) {
  const g = new THREE.Group(), p = new Pile(), wall = '#5b4a9c', dark = '#2d2350', gold = '#ffd23f', pink = '#ee5f9f', blue = '#47c6e8'; g.position.set(ARCADE.at[0], y, ARCADE.at[1]); g.rotation.y = ARCADE.turn;
  p.add(box(7.4, 1, 6), '#cfc4ae', [0, -0.4, 0]); p.add(box(6.6, 3.6, 5), wall, [0, 1.9, -0.2]); p.add(box(7, 0.3, 5.4), gold, [0, 3.8, -0.2]); p.add(box(6.2, 0.7, 4.6), dark, [0, 4.25, -0.2]);
  p.add(box(2, 2.5, 0.12), gold, [0, 1.35, 2.32]); p.add(box(1.7, 2.3, 0.14), '#1a1430', [0, 1.25, 2.34]);
  for (const s of [-1, 1]) { p.add(box(1.5, 1.6, 0.1), pink, [s * 2.2, 2, 2.32]); p.add(box(1.25, 1.35, 0.14), blue, [s * 2.2, 2, 2.33]); p.add(box(0.5, 0.5, 0.18), gold, [s * 2.2, 2, 2.33], [0, 0, PI / 4]); }
  for (let i = 0; i < 12; i++) p.add(rock(0.13, 0, 0, i), i % 2 ? gold : pink, [-3.1 + i * 0.564, 3.5, 2.38]);
  p.add(cyl(0.08, 0.08, 1, 8), '#c9d2d8', [0, 5, -0.2]); p.add(rock(0.38, 1, 0, 1), pink, [0, 5.75, -0.2]); // a joystick on the roof
  g.add(p.mesh(null)); const name = sign([[t('Arcade'), 0.52, 0.72]], 3.4, 0.76, { paper: '#1a1430', frame: '#ffd23f', ink: '#ffd23f' }); name.position.set(0, 3.05, 2.4); g.add(name);
  return { g, x: ARCADE.at[0], y, z: ARCADE.at[1] };
}

// ---------- the hall ----------
const LONG = 8, BROAD = 7.8; // half the length and width of the room
const ORDER = [...BIG, ...MATH, ...MINI.flat()]; // the first eight stand in the front row
/** The machines: three rows of eight, with a way through the middle. [id, x, z] */
export const MACHINES = ORDER.map((id, i) => { const k = i % 8, x = (k < 4 ? -1 : 1) * (1.75 + (k < 4 ? 3 - k : k - 4) * 1.6); return [id, x, [2, -2.4, -6.8][Math.floor(i / 8)]]; });

/** o: { save, input, pool, at: the game of a machine to stand in front of, on: { near, play, leave } } */
export class Arcade {
  constructor(stage, o) {
    Object.assign(this, { stage, o, q: ARCADE, t: 0, live: true, paused: false, at: null, sharp: stage.detail, a: [] });
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#14102a'); this.cam = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
    s.add(new THREE.HemisphereLight('#efe8ff', '#5a4a80', 2)); const sun = new THREE.DirectionalLight('#fff0e0', 1.9); sun.position.set(4, 12, 8); sun.castShadow = true; const size = stage.detail === 'low' ? 512 : 1536; sun.shadow.mapSize.set(size, size); sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 }); s.add(sun);
    const p = new Pile(), H = 5, wall = '#4a3d85';
    for (let i = -8; i < 8; i++) for (let j = -8; j < 9; j++) p.add(box(1, 0.3, 1), (i + j) % 2 ? '#3a2f68' : '#463a7c', [i + 0.5, -0.15, j]);
    p.add(box(2 * BROAD + 0.8, H, 0.4), wall, [0, H / 2, -LONG - 0.4]); for (const x of [-1, 1]) { p.add(box(0.4, H, 2 * LONG + 2), wall, [x * (BROAD + 0.6), H / 2, 0]); p.add(box(0.5, 0.18, 2 * LONG + 2), '#ee5f9f', [x * (BROAD + 0.55), 2.6, 0]); p.add(box(0.5, 0.18, 2 * LONG + 2), '#47c6e8', [x * (BROAD + 0.55), 3.1, 0]); }
    p.add(box(1.8, 0.05, 0.9), '#ffd23f', [0, 0.04, LONG - 0.1]); // the mat: the way out
    const covers = new THREE.TextureLoader(), colors = ['#e4573d', '#2f8fd0', '#4fa85a', '#f0a92e', '#a86bd0', '#ee5f9f'];
    MACHINES.forEach(([id, x, z], i) => {
      const c = colors[i % colors.length];
      p.add(box(1.3, 1, 0.8), c, [x, 0.5, z]); p.add(box(1.3, 0.14, 0.5), '#2a2d33', [x, 1.02, z + 0.42], [0.25, 0, 0]); p.add(cyl(0.025, 0.025, 0.2, 6), '#c9d2d8', [x - 0.3, 1.18, z + 0.45]); p.add(rock(0.07, 0, 0, i), '#e4573d', [x - 0.3, 1.3, z + 0.45]); for (const k of [0.2, 0.42]) p.add(cyl(0.065, 0.065, 0.05, 8), '#ffd23f', [x + k, 1.11, z + 0.45], [0.25, 0, 0]);
      p.add(box(1.3, 0.95, 0.4), c, [x, 1.55, z - 0.2]); p.add(box(1.4, 0.42, 0.55), '#1a1430', [x, 2.22, z - 0.12]);
      const map = covers.load(`img/games/${id}.webp`); map.colorSpace = THREE.SRGBColorSpace;
      const picture = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.7), new THREE.MeshBasicMaterial({ map, color: '#dddddd' })); picture.position.set(x, 1.6, z + 0.011); s.add(picture);
      const name = sign([[t(GAMES.find(g => g.id === id).name), 0.52, 0.7]], 1.36, 0.36, { paper: '#fff8e8', frame: c }); name.position.set(x, 2.22, z + 0.17); s.add(name);
    });
    s.add(p.mesh(null));
    const name = sign([[t('Arcade'), 0.52, 0.76]], 4.6, 1.1, { paper: '#1a1430', frame: '#ffd23f', ink: '#ffd23f' }); name.position.set(0, 3.9, -LONG - 0.17); s.add(name);
    this.star = new THREE.Mesh(star(0.2), glow('#ffd75e', 0.9)); s.add(this.star);
    const was = MACHINES.find(m => m[0] === o.at); this.pos = was ? V(was[1], 0, was[2] + 1.15) : V(0, 0, LONG - 1); this.face = PI; this.speed = 0; this.kid = makePerson(o.save.look); s.add(this.kid.root); this.follow(o.save.team[0]); this.watch = this.unwatch = () => {};
  }
  follow(cid) { if (this.pal?.cid === cid) return; if (this.pal) this.pal.rig.dispose(); this.pal = new Actor(this, cid, 2, 1.1, true); this.pal.place(this.pos.x + 0.9, 0, this.pos.z + 0.4, PI); }
  resume(o) { Object.assign(this.o, o); this.live = true; this.paused = false; }
  /** The machine the player stands in front of, or null. */
  machine() { const p = this.pos; let best = null, d = 1.25; for (const m of MACHINES) { const e = Math.hypot(p.x - m[1], p.z - (m[2] + 1)); if (e < d && p.z > m[2]) { d = e; best = m; } } return best; }
  step(dt) {
    const p = this.pos, inp = this.o.input.read(0), go = Math.min(1, Math.hypot(inp.x, inp.y));
    if (go > 0.05) this.face += turnTo(this.face, Math.atan2(inp.x, -inp.y)) * (1 - Math.exp(-12 * dt)); this.speed += (go - this.speed) * (1 - Math.exp(-10 * dt));
    p.x = clamp(p.x + inp.x * 5 * dt, -BROAD, BROAD); p.z = clamp(p.z - inp.y * 5 * dt, -LONG + 0.4, LONG + 0.6);
    for (const [, x, z] of MACHINES) { const dx = p.x - x, dz = p.z - z, ox = 0.9 - Math.abs(dx), oz = 0.72 - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; } }
    const m = this.machine(); if ((m?.[0] ?? null) !== this.at) { this.at = m?.[0] ?? null; if (m) this.o.on.near(m[0]); }
    if (inp.hit && m) { this.speed = 0; this.face = PI; return this.o.on.play(m[0]); }
    if (p.z > LONG + 0.3) this.o.on.leave();
  }
  tick(raw) {
    const dt = Math.min(0.05, raw), busy = this.paused || !this.live, p = this.pos; this.t += dt; if (!busy) this.step(dt); if (!this.live) return;
    this.kid.root.position.copy(p); this.kid.root.rotation.y = this.face; this.kid.update(this.t, dt, { speed: busy ? 0 : this.speed });
    const a = this.pal, tx = p.x + Math.sin(this.face + 1.9), tz = p.z + Math.cos(this.face + 1.9), dx = tx - a.pos.x, dz = tz - a.pos.z, e = Math.hypot(dx, dz), v = e > (this.chase ? 0.3 : 1.2) ? Math.min(6, e * 5) : 0; this.chase = v > 0;
    if (v && !busy) { a.moving = Math.min(1, v / 4); a.pos.x = clamp(a.pos.x + dx / e * v * dt, -BROAD, BROAD); a.pos.z = clamp(a.pos.z + dz / e * v * dt, -LONG + 0.4, LONG + 0.4); a.face = Math.atan2(dx, dz); } else { a.moving = 0; a.face = Math.atan2(p.x - a.pos.x, p.z - a.pos.z); }
    a.show(this.t, dt);
    const m = MACHINES.find(q => q[0] === this.at); this.star.visible = !!m; if (m) { this.star.position.set(m[1], 2.75 + Math.sin(this.t * 3) * 0.08, m[2]); this.star.rotation.y = this.t * 1.5; }
  }
  views(w, h) { const c = this.cam, p = this.pos, tall = w < h; c.aspect = w / h; c.fov = tall ? 66 : 46; const far = tall ? 8 : 6.4; this.eye ??= p.z; this.eye += (p.z - this.eye) * 0.12; c.position.set(p.x * 0.75, 5.4, this.eye + far); c.lookAt(p.x * 0.8, 1, this.eye - 1.6); c.updateMatrixWorld(); c.updateProjectionMatrix(); return [{ cam: c, x: 0, y: 0, w, h }]; }
  dispose() { this.live = false; this.pal.rig.dispose(); this.kid.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); o.shadow?.map?.dispose(); }); }
}
