// The School on the island: its house, and the classroom inside, where the player sits down at a desk and trains the Moki with training points (rules.js).
import { spread } from './scale.js';
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cyl, box } from '../stadiums.js';
import { Actor } from '../games/world.js';
import { t } from '../i18n.js';
import { makePerson } from './person.js';
import { gable, glow, star } from './temples.js';
import { sign } from './museum.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Where it stands: at = its middle, turn = where the door looks, out = where the player stands after leaving. */
export const SCHOOL = { at: spread([-21, 2]), turn: 1.47, door: 3.9, out: 6.4 };
export const SCHOOL_WIDE = 3.8; // how much room its walls take

// ---------- the house on the island ----------
export function buildSchool(y) {
  const g = new THREE.Group(), p = new Pile(), brick = '#d9694a', cream = '#f6ecd8', roof = '#3f6f9c', gold = '#e6b33f'; g.position.set(SCHOOL.at[0], y, SCHOOL.at[1]); g.rotation.y = SCHOOL.turn;
  p.add(box(8.2, 1, 6.2), '#cfc4ae', [0, -0.4, 0]); p.add(box(7, 3.4, 5), brick, [0, 1.8, -0.2]); p.add(box(7.3, 0.25, 5.3), cream, [0, 3.55, -0.2]); p.add(gable(7.8, 5.8, 1.9), roof, [0, 3.65, -0.2]);
  p.add(box(1.7, 2.4, 0.12), cream, [0, 1.3, 2.32]); p.add(box(1.35, 2.15, 0.14), '#5a3418', [0, 1.18, 2.34]); p.add(rock(0.08, 0, 0, 1), gold, [0.42, 1.15, 2.46]);
  for (const s of [-1, 1]) { p.add(box(1.5, 1.35, 0.1), cream, [s * 2.3, 1.9, 2.32]); p.add(box(1.25, 1.1, 0.14), '#bfe6f2', [s * 2.3, 1.9, 2.33]); p.add(box(0.08, 1.1, 0.18), cream, [s * 2.3, 1.9, 2.33]); p.add(box(1.25, 0.08, 0.18), cream, [s * 2.3, 1.9, 2.33]); }
  // The little tower with the bell
  p.add(box(1.5, 1.5, 1.5), cream, [0, 5.6, -0.2]); p.add(new THREE.ConeGeometry(1.3, 1.2, 4, 1).rotateY(PI / 4), roof, [0, 6.95, -0.2]); p.add(cyl(0.22, 0.34, 0.45, 12), gold, [0, 5.55, 0.6]);
  g.add(p.mesh(null)); const name = sign([[t('School'), 0.52, 0.66]], 2.8, 0.62, { paper: '#fff8e8', frame: '#3f6f9c' }); name.position.set(0, 3.05, 2.36); g.add(name);
  return { g, x: SCHOOL.at[0], y, z: SCHOOL.at[1] };
}

// ---------- the classroom ----------
const LONG = 6.4, BROAD = 5.2; // half the length and width of the room
export const SEAT = { x: 0, z: -1.6 }; // the free desk in the front row, in the middle
/** Where the chairs stand: three rows on both sides, and in the middle only the player's desk, so that the way there is free. */
const DESKS = [...[-2.8, 2.8].flatMap(x => [-1.6, 0.9, 3.4].map(z => [x, z])), [SEAT.x, SEAT.z]];
const TEACHER = { face: 3, height: 7, build: 4, hair: 2, hairColor: 5, skin: 1, shirt: 4, legs: 1, legsColor: 5, cap: 0, capColor: 1 };

/** o: { save, input, pool, on: { sit, leave } } */
export class Classroom {
  constructor(stage, o) {
    Object.assign(this, { stage, o, q: SCHOOL, t: 0, live: true, paused: false, sat: 0, rest: false, sharp: stage.detail, a: [] });
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#2b1d16'); this.cam = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
    s.add(new THREE.HemisphereLight('#fff6e6', '#8a7a66', 1.9)); const sun = new THREE.DirectionalLight('#fff0d0', 2.2); sun.position.set(5, 11, 8); sun.castShadow = true; const size = stage.detail === 'low' ? 512 : 1536; sun.shadow.mapSize.set(size, size); sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 32 }); s.add(sun);
    const p = new Pile(), H = 5, wall = '#f4e7c8', wood = '#b5793f', dark = '#7c4d22';
    for (let i = -6; i < 6; i++) p.add(box(1, 0.3, 2 * LONG + 2), i % 2 ? '#c99a5c' : '#bb8b4e', [i + 0.5, -0.15, 0]);
    p.add(box(12, H, 0.4), wall, [0, H / 2, -LONG - 0.2]); for (const x of [-1, 1]) { p.add(box(0.4, H, 2 * LONG + 2), wall, [x * 6.1, H / 2, 0]); p.add(box(0.5, 1, 2 * LONG + 2), '#6f9c6a', [x * 6.05, 0.5, 0]); for (const z of [-3.2, 0.4, 4]) { p.add(box(0.12, 2, 2.2), '#ffffff', [x * 5.88, 2.7, z]); p.add(box(0.16, 1.75, 1.95), '#9fd8f0', [x * 5.87, 2.7, z]); p.add(box(0.2, 1.75, 0.1), '#ffffff', [x * 5.86, 2.7, z]); } }
    // The blackboard and the desk of the teacher
    p.add(box(6.4, 2.6, 0.1), dark, [0, 2.6, -LONG + 0.05]); p.add(box(6.1, 2.3, 0.12), '#2f5a45', [0, 2.6, -LONG + 0.07]); p.add(box(6.1, 0.08, 0.28), wood, [0, 1.33, -LONG + 0.16]); for (const x of [-2.2, -1.9, -1.55]) p.add(box(0.22, 0.05, 0.05), '#ffffff', [x, 1.4, -LONG + 0.22]);
    p.add(box(2.1, 0.1, 0.9), wood, [-3.2, 0.95, -4.3]); p.add(box(1.9, 0.9, 0.08), dark, [-3.2, 0.45, -4.0]); for (const x of [-4.1, -2.3]) p.add(box(0.1, 0.9, 0.7), dark, [x, 0.45, -4.3]); p.add(rock(0.13, 1, 0, 1), '#d93a34', [-2.6, 1.13, -4.2]);
    for (let i = 0; i < 3; i++) p.add(box(0.55, 0.1, 0.4), ['#3f8fd0', '#e4573d', '#f3b04b'][i], [-3.75, 1.05 + i * 0.1, -4.35], [0, i * 0.25, 0]);
    for (const [x, z] of DESKS) { // a desk, and its chair behind it
      p.add(box(1.25, 0.09, 0.7), wood, [x, 0.84, z - 0.62]); for (const s of [-0.55, 0.55]) p.add(box(0.08, 0.82, 0.6), dark, [x + s, 0.41, z - 0.62]);
      p.add(box(0.62, 0.09, 0.56), '#d9a441', [x, 0.5, z]); p.add(box(0.62, 0.55, 0.08), '#d9a441', [x, 0.95, z + 0.3]); for (const a of [-0.25, 0.25]) for (const b of [-0.22, 0.22]) p.add(box(0.06, 0.48, 0.06), dark, [x + a, 0.24, z + b]);
      if (x) p.add(box(0.42, 0.04, 0.3), '#fff8e8', [x - 0.15, 0.91, z - 0.62], [0, 0.2, 0]);
    }
    p.add(box(0.5, 0.05, 0.36), '#2f8fd0', [SEAT.x, 0.91, SEAT.z - 0.62]); s.add(p.mesh(null));
    this.board = null; this.write();
    this.star = new THREE.Mesh(star(0.24), glow('#ffd75e', 0.8)); s.add(this.star);
    this.teacher = makePerson(TEACHER); this.teacher.root.position.set(-1.9, 0, -5.2); s.add(this.teacher.root);
    this.pos = V(0, 0, LONG - 0.9); this.face = PI; this.speed = 0; this.kid = makePerson(o.save.look); s.add(this.kid.root); this.follow(o.save.team[0]); this.watch = this.unwatch = () => {};
  }
  /** What the blackboard says: how many training points there are. */
  write() {
    if (this.board) { this.scene.remove(this.board); this.board.geometry.dispose(); this.board.material.map.dispose(); this.board.material.dispose(); }
    this.board = sign([[t('Training points'), 0.3, 0.55], [String(this.o.save.points), 0.7, 1]], 5.6, 2.1, { ink: '#f4fbe8' }); this.board.position.set(0, 2.6, -LONG + 0.15); this.scene.add(this.board);
  }
  follow(cid) { if (this.pal?.cid === cid) return; if (this.pal) this.pal.rig.dispose(); this.pal = new Actor(this, cid, 2, 1.1, true); this.pal.place(this.pos.x + 1.1, 0, this.pos.z + 0.3, PI); }
  resume(o) { Object.assign(this.o, o); this.live = true; this.paused = false; }
  step(dt) {
    const p = this.pos, inp = this.o.input.read(0), go = Math.min(1, Math.hypot(inp.x, inp.y));
    if (this.sat) { // on the chair: after a moment the lesson begins; walking or jumping stands up
      this.sat += dt; this.speed = 0;
      if (this.rest && (go > 0.3 || inp.hit)) { this.sat = 0; p.x = SEAT.x + 0.75; p.z = SEAT.z + 0.2; } else if (!this.rest && this.sat > 1.1) { this.rest = true; this.o.on.sit(); }
      return;
    }
    if (go > 0.05) this.face += turnTo(this.face, Math.atan2(inp.x, -inp.y)) * (1 - Math.exp(-12 * dt)); this.speed += (go - this.speed) * (1 - Math.exp(-10 * dt));
    p.x = clamp(p.x + inp.x * 4.6 * dt, -BROAD, BROAD); p.z = clamp(p.z - inp.y * 4.6 * dt, -3.4, LONG + 0.6);
    const d = Math.hypot(p.x - SEAT.x, p.z - SEAT.z);
    for (const [x, z] of DESKS) { const dx = p.x - x, dz = p.z - (z - 0.6), e = Math.hypot(dx, dz) || 0.01; if (e < 0.75) { p.x = x + dx / e * 0.75; p.z = z - 0.6 + dz / e * 0.75; } }
    if (d > 2) this.rest = false; if ((d < 0.8 && !this.rest) || (inp.hit && d < 2.4)) { this.sat = dt; this.face = PI; p.set(SEAT.x, 0, SEAT.z + 0.05); } else if (p.z > LONG + 0.3) this.o.on.leave();
  }
  tick(raw) {
    const dt = Math.min(0.05, raw), busy = this.paused || !this.live, p = this.pos; this.t += dt; if (!busy) this.step(dt); if (!this.live) return;
    this.kid.root.position.copy(p); this.kid.root.rotation.y = this.face; this.kid.update(this.t, dt, { speed: busy ? 0 : this.speed, sit: this.sat > 0 });
    this.teacher.update(this.t + 3, dt, { wave: this.t < 3, point: this.sat ? 1 : 0 }); this.teacher.root.rotation.y = this.sat ? 0.5 : Math.atan2(p.x + 1.9, p.z + 5.2);
    const a = this.pal, tx = this.sat ? SEAT.x + 1.35 : p.x + Math.sin(this.face + 1.9) * 1.1, tz = this.sat ? SEAT.z + 0.4 : p.z + Math.cos(this.face + 1.9) * 1.1, dx = tx - a.pos.x, dz = tz - a.pos.z, e = Math.hypot(dx, dz), v = e > (this.chase ? 0.2 : this.sat ? 0.2 : 1) ? Math.min(6, e * 5) : 0; this.chase = v > 0; a.moving = busy ? 0 : Math.min(1, v / 4); if (v) { a.pos.x += dx / e * v * dt; a.pos.z += dz / e * v * dt; a.face = Math.atan2(dx, dz); } else if (this.sat) a.face = PI; a.show(this.t, dt);
    this.star.visible = !this.sat; this.star.position.set(SEAT.x, 2.1 + Math.sin(this.t * 2.5) * 0.12, SEAT.z - 0.2); this.star.rotation.y = this.t * 1.5;
  }
  views(w, h) { const c = this.cam, p = this.pos, tall = w < h; c.aspect = w / h; c.fov = tall ? 62 : 46; const far = tall ? 7.4 : 6; this.eye ??= p.z; this.eye += (p.z - this.eye) * 0.12; c.position.set(p.x * 0.5, 3.6, this.eye + far); c.lookAt(p.x * 0.6, 1.3, this.eye - 2.4); c.updateMatrixWorld(); c.updateProjectionMatrix(); return [{ cam: c, x: 0, y: 0, w, h }]; }
  dispose() { this.live = false; this.pal.rig.dispose(); this.kid.dispose(); this.teacher.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); o.shadow?.map?.dispose(); }); }
}
