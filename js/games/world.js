// What all games for two share: the arena, the two Moki, walking, the camera and a steady 60 steps a second.
// A game extends World and has: setup() before every round, step(dt) while the round runs, think(i) for the computer, and calls finish(winner) with 0, 1 or -1 (draw).
import * as THREE from 'three';
import { makeMok } from '../models.js';
import { MOKI } from '../data.js';
import { buildArena } from '../stage.js';
import { FX } from '../fx.js';

export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const COLORS = ['#3fa7ff', '#ff6a5e']; // player 1 and 2
const STEP = 1 / 60;

/** A Mok in a game. All are made equally big and equally fast: only the player counts. */
export class Actor {
  // builder: true keeps the size set in the Moki-Builder (Safari); the games for two leave it out and make all Moki equally big.
  constructor(world, cid, i, size = 1.75, builder = false) {
    Object.assign(this, { world, cid, i, pos: V(), vel: V(), face: 0, r: 0.62, down: false });
    const rig = this.rig = makeMok(cid); rig.root.scale.setScalar(1); rig.update(1, 0);
    const b = new THREE.Box3().setFromObject(rig.root), h = b.max.y - Math.min(0, b.min.y), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    // With the builder's size the Mok is drawn as in the Moki-Builder: its own proportions, the size it was given there.
    this.scale = builder ? MOKI[cid].size || 1 : size / Math.max(h, w * 0.82); rig.root.scale.setScalar(this.scale);
    rig.pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sy: 1, lift: 0, nod: 0 };
    world.scene.add(rig.root);
    if (i < 2) { // a ring in the colour of the player
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.92, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLORS[i], transparent: true, opacity: 0.9, depthWrite: false }));
      this.ring.renderOrder = 2; world.scene.add(this.ring);
    }
  }
  place(x, y, z, face = 0) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.face = this.turn = face; this.down = false; this.rig.reset(); this.rig.root.visible = true; Object.assign(this.rig.pose, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sy: 1, lift: 0, nod: 0 }); this.floor = y; }
  /** Walks where the player points. */
  walk(inp, dt, speed = 5, grip = 12) {
    const k = 1 - Math.exp(-grip * dt); this.vel.x += (inp.x * speed - this.vel.x) * k; this.vel.z += (-inp.y * speed - this.vel.z) * k;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    if (inp.x || inp.y) this.face = Math.atan2(inp.x, -inp.y);
    this.moving = Math.min(1, Math.hypot(inp.x, inp.y));
  }
  show(t, dt) {
    const d = Math.atan2(Math.sin(this.face - this.turn), Math.cos(this.face - this.turn)); this.turn += d * (1 - Math.exp(-14 * dt));
    this.rig.pace = this.world.live && !this.down ? (this.moving || 0) : 0;
    this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.turn; this.rig.update(t, dt);
    if (this.ring) { this.ring.visible = this.rig.root.visible && this.pos.y > (this.floor ?? 0) - 0.3; this.ring.position.set(this.pos.x, (this.floor ?? 0) + 0.04, this.pos.z); }
  }
}

/** Keeps two round bodies apart and lets them bounce. Returns how hard they met (0 = no contact). */
export function bump(a, b, bounce = 0.6) {
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, over = a.r + b.r - d; if (over <= 0 || Math.abs(a.pos.y - b.pos.y) > 1.2) return 0;
  const nx = dx / d, nz = dz / d; a.pos.x -= nx * over / 2; a.pos.z -= nz * over / 2; b.pos.x += nx * over / 2; b.pos.z += nz * over / 2;
  const v = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz; if (v <= 0) return 0.01;
  const j = v * (1 + bounce) / 2; a.vel.x -= j * nx; a.vel.z -= j * nz; b.vel.x += j * nx; b.vel.z += j * nz; return v;
}
/** Keeps a Mok on a rectangle, w and d from the middle. */
export function fence(a, w, d) { for (const [k, m] of [['x', w - a.r], ['z', d - a.r]]) if (Math.abs(a.pos[k]) > m) { a.pos[k] = Math.sign(a.pos[k]) * m; if (a.vel[k] * a.pos[k] > 0) a.vel[k] = 0; } }
/** Points like a stick from a towards a place; null when it is there. */
export const toward = (a, x, z, near = 0.25) => { const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz); return d < near ? { x: 0, y: 0 } : { x: dx / d, y: -dz / d }; };
export const solid = (geo, color, more) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more })); m.castShadow = m.receiveShadow = true; return m; };

export class World {
  constructor(stage, o) {
    Object.assign(this, { stage, o, t: 0, acc: 0, live: false, paused: false, shake: 0, time: null, fov: 40 });
    this.scene = new THREE.Scene(); this.arena = o.arena ? buildArena(o.arena, this.scene) : null; this.fx = new FX(this.scene);
    this.cam = new THREE.PerspectiveCamera(this.fov, 1, 0.1, 260); this.eye = V(0, 11, 13); this.aim = V(0, 0, 0); this.radius = 7;
    this.a = o.cids.map((c, i) => new Actor(this, c, i, this.size));
  }
  /** Everything the players do comes through here, also what the computer decides. */
  input(i, dt) { return this.o.cpu[i] ? { x: 0, y: 0, act: false, hit: false, ...this.think(i, dt) } : this.o.input.read(i); }
  think() { return {}; }
  setup() {} step() {} update() {}
  finish(winner) { if (!this.live) return; this.live = false; this.done?.(winner); }
  kick(v) { if (!this.stage.reduced.matches) this.shake = Math.max(this.shake, v); }
  tick(raw) {
    if (this.paused) return;
    const n = this.o.rate || 1, dt = Math.min(0.1, raw);
    for (let k = 0; k < n; k++) {
      if (this.live) { this.acc += dt; while (this.acc >= STEP && this.live) { this.acc -= STEP; this.step(STEP); } } else this.acc = 0;
      this.t += dt; this.update(dt);
    }
    this.a.forEach(a => a.show(this.t, dt)); this.arena?.update(this.t); this.fx.update(dt);
  }
  /** One picture for both, or one half of the screen for each player (views). The camera steps back until `radius` around the middle fits. */
  views(w, h) {
    const s = this.strip || 0; h -= s; // strip: room under the picture for the buttons of two players side by side
    const c = this.cam; c.aspect = w / h; c.fov = this.fov;
    const half = Math.tan(this.fov * Math.PI / 360), dir = this.eye.clone().sub(this.aim), need = this.radius / Math.sin(Math.atan(half * Math.min(1.25, c.aspect)));
    c.position.copy(this.aim).add(dir.setLength(need)); const f = this.scene.fog; if (f) { this.mist ??= [f.near, f.far]; const more = Math.max(0, need - 17); f.near = this.mist[0] + more; f.far = this.mist[1] + more; } // tall screens look from further away
    if (this.shake > 0.004) { c.position.x += (Math.random() - 0.5) * this.shake; c.position.y += (Math.random() - 0.5) * this.shake; this.shake *= 0.9; }
    c.lookAt(this.aim); return [{ cam: c, x: 0, y: s, w, h }];
  }
  dispose() {
    this.live = false; this.fx.clear(); this.a.forEach(a => a.rig.dispose()); this.close?.();
    this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); o.shadow?.map?.dispose(); });
  }
}
