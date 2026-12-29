// Crumbling Floor: every tile somebody steps on falls away. There are two floors; whoever falls through the lower one loses.
import { World, V, rnd, THREE, bump, toward } from './world.js';
import { sfx } from '../audio.js';

const R = 0.72, N = 5, FLOORS = [4.4, 1.0], DX = R * Math.sqrt(3), DZ = R * 1.5; // hexagons
export default class Crumble extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12, 10); this.aim.set(0, 1.4, 0.3); this.radius = 7.9; this.m4 = new THREE.Matrix4(); this.color = new THREE.Color();
    this.spots = []; for (let q = -N; q <= N; q++) for (let r = Math.max(-N, -q - N); r <= Math.min(N, -q + N); r++) this.spots.push([DX * (q + r / 2), DZ * r]);
    this.mesh = FLOORS.map(() => { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(R * 0.96, R * 0.88, 0.34, 6), new THREE.MeshStandardMaterial({ roughness: 0.6 }), this.spots.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; });
  }
  setup() {
    const tint = [['#ffcf5c', '#ff9f4a', '#ffe08a'], ['#6fc6f5', '#58a5ee', '#9adcf8']];
    this.tiles = FLOORS.map((y, f) => this.spots.map(([x, z], k) => { this.mesh[f].setColorAt(k, this.color.set(tint[f][(k * 7) % 3])); return { x, z, y, t: -1, on: true }; })); this.mesh.forEach(m => { m.instanceColor.needsUpdate = true; }); this.clock = 0;
    this.a.forEach((a, i) => { a.place(i ? 3.7 : -3.7, FLOORS[0] + 0.17, 0, i ? -Math.PI / 2 : Math.PI / 2); a.f = 0; a.vy = 0; a.air = false; a.plan = { t: 0, x: 0, y: 0 }; }); this.paint(0);
  }
  tileAt(f, x, z) { let best = null, d = R * 0.98; for (const t of this.tiles[f]) { const e = Math.hypot(t.x - x, t.z - z); if (e < d) { d = e; best = t; } } return best; }
  step(dt) {
    this.clock += dt;
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt); a.walk(inp, dt, 4.9, a.air ? 4 : 14);
      if (inp.hit && !a.air) { a.vy = 7.4; a.air = true; sfx.whoosh(); }
      a.vy -= 19 * dt; a.pos.y += a.vy * dt; const y = FLOORS[a.f] + 0.17;
      if (a.f < FLOORS.length && a.pos.y <= y && a.vy <= 0) {
        const t = this.tileAt(a.f, a.pos.x, a.pos.z);
        if (t?.on && a.pos.y > y - 0.45) { if (a.air && a.vy < -5) sfx.thud(0.6); a.pos.y = y; a.vy = 0; a.air = false; a.floor = y; if (t.t < 0) t.t = 0; } else { a.air = true; if (a.pos.y < y - 0.5) { a.f++; a.floor = (FLOORS[a.f] ?? -9) + 0.17; sfx.cry(a.cid, 1.4); } }
      }
      a.rig.pose.lift = a.air ? 0.8 : 0; a.rig.mood = a.air ? 'dodge' : null;
    });
    // the longer it takes, the more tiles fall by themselves
    if (this.clock > 25 && Math.random() < dt * (this.clock - 20) * 0.12) { const f = this.tiles[0].some(t => t.on) && Math.random() < 0.5 ? 0 : 1, all = this.tiles[f].filter(t => t.t < 0); if (all.length) all[Math.floor(rnd(all.length))].t = 0; }
    bump(this.a[0], this.a[1], 0.4); this.paint(dt);
    for (const a of this.a) if (a.pos.y < -0.2) { a.down = true; this.fx.burst(V(a.pos.x, 0.2, a.pos.z), 'wild', { n: 26, speed: 4 }); sfx.thud(1.3); this.kick(0.4); a.rig.root.visible = false; return this.finish(1 - a.i); }
  }
  paint(dt) {
    this.tiles.forEach((list, f) => { list.forEach((t, k) => {
      if (t.t >= 0) { t.t += dt; if (t.on && t.t > 0.62) { t.on = false; if (Math.random() < 0.5) sfx.tap(); } }
      const wob = t.on && t.t >= 0 ? Math.sin(t.t * 60) * 0.05 : 0, fall = t.on ? (t.t >= 0 ? 0.05 : 0) : (t.t - 0.62) ** 2 * 11, s = fall > 14 ? 0.0001 : 1;
      this.m4.makeRotationX(t.on ? 0 : (t.t - 0.62) * 2); this.m4.scale(this.v ??= V(1, 1, 1)); this.m4.setPosition(t.x + wob, s === 1 ? t.y - fall : -50, t.z); this.mesh[f].setMatrixAt(k, this.m4);
    }); this.mesh[f].instanceMatrix.needsUpdate = true; });
  }
  update(dt) { if (!this.live && this.tiles) { this.paint(0); this.a.forEach(a => { a.rig.mood = null; }); } }
  think(i, dt) {
    const a = this.a[i], p = a.plan, f = Math.min(a.f, 1), ok = (x, z) => { const t = this.tileAt(f, x, z); return t && t.on && t.t < 0.2 ? 1 : 0; }; p.t -= dt;
    const blocked = !ok(a.pos.x + p.x * 0.9, a.pos.z - p.y * 0.9);
    if (p.t < 0 || (blocked && p.t < 0.24)) { // looks round and goes where most floor is left
      let best = -1; for (let k = 0; k < 12; k++) { const g = k / 12 * Math.PI * 2, x = Math.sin(g), y = Math.cos(g); let v = rnd(0.9); for (const d of [0.9, 1.7, 2.6, 3.6]) for (const o of [-0.5, 0, 0.5]) v += ok(a.pos.x + x * d + y * o, a.pos.z - y * d + x * o) * (d < 1 ? 1.6 : 1); v += (x * p.x + y * p.y) * 1.2; if (v > best) { best = v; p.nx = x; p.ny = y; } }
      p.x = p.nx; p.y = p.ny; p.t = rnd(0.28, 0.5);
    }
    return { x: p.x, y: p.y, hit: !a.air && !ok(a.pos.x + p.x * 0.75, a.pos.z - p.y * 0.75) && Math.random() < 0.35 };
  }
}
