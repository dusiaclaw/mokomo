// Air Hockey: each Mok is the bat on its own half of the table.
import { World, V, rnd, clamp, THREE, toward, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const W = 7.2, D = 4.1, MOUTH = 1.9, R = 0.48, GOALS = 5, Y = 0.35;
export default class Hockey extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 13, 9); this.aim.set(0, 0, 0.4); this.radius = 7.6; const s = this.scene, glow = (c, k = 0.9) => ({ emissive: c, emissiveIntensity: k });
    const table = solid(new THREE.BoxGeometry(W * 2, 0.5, D * 2), '#16243f', { roughness: 0.4 }); table.position.y = Y - 0.25; s.add(table);
    const line = (w, d, x, z, c = '#4fe0ff') => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, Y + 0.01, z); s.add(m); }; line(0.1, D * 2, 0, 0);
    const ring = (r, x, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.06, r + 0.06, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, Y + 0.015, 0); s.add(m); }; ring(1.4, 0, '#4fe0ff');
    for (const k of [-1, 1]) {
      const c = COLORS[k < 0 ? 0 : 1], rail = solid(new THREE.BoxGeometry(W * 2 + 0.6, 0.55, 0.3), '#e9eef6'); rail.position.set(0, Y + 0.1, k * (D + 0.15)); s.add(rail);
      for (const z of [-1, 1]) { const l = D - MOUTH, m = solid(new THREE.BoxGeometry(0.3, 0.55, l), c, glow(c, 0.5)); m.position.set(k * (W + 0.15), Y + 0.1, z * (MOUTH + l / 2)); s.add(m); }
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, MOUTH * 2), new THREE.MeshBasicMaterial({ color: '#05080f' })); hole.position.set(k * (W + 0.35), Y - 0.04, 0); s.add(hole); line(0.12, MOUTH * 2, k * (W - 0.1), 0, c);
    }
    this.puck = solid(new THREE.CylinderGeometry(R, R, 0.22, 32), '#fff27a', glow('#ffd23f', 0.8)); s.add(this.puck); this.v = V();
  }
  setup() { this.score = [0, 0]; this.a.forEach((a, i) => { this.o.hud.points(i, 0); a.r = 0.62; }); this.drop(0); this.a.forEach((a, i) => { a.place(i ? 4.8 : -4.8, Y, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { rest: 0, dash: 0, plan: { off: 0, t: 0 } }); }); }
  drop(side) { this.puck.visible = true; this.puck.position.set(side * 1.6, Y + 0.12, rnd(-1, 1)); this.v.set(0, 0, 0); this.wait = 0.5; this.still = 0; }
  step(dt) {
    const p = this.puck.position, v = this.v; this.wait -= dt; if (this.scored && this.wait <= 0) { this.drop(this.scored); this.scored = 0; }
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt), s = i ? 1 : -1; a.rest -= dt; a.dash -= dt; a.walk(inp, dt, a.dash > 0 ? 11 : 6.8, 15);
      if (inp.hit && a.rest <= 0) { a.rest = 0.9; a.dash = 0.2; sfx.whoosh(); } a.rig.pose.rx = a.dash > 0 ? 0.4 : 0;
      a.pos.x = s * clamp(a.pos.x * s, a.r * 0.6, W - a.r); a.pos.z = clamp(a.pos.z, -D + a.r, D - a.r);
      if (this.scored) return; const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, m = a.r + R;
      if (d < m) { const nx = dx / d, nz = dz / d, k = (v.x - a.vel.x) * nx + (v.z - a.vel.z) * nz; p.x = a.pos.x + nx * m; p.z = a.pos.z + nz * m; if (k < 0) { v.x -= 1.85 * k * nx; v.z -= 1.85 * k * nz; if (a.dash > 0) v.multiplyScalar(1.25); sfx.hit(Math.min(1, -k / 16)); this.fx.burst(p.clone(), 'electric', { n: 6 + Math.min(14, -k | 0), speed: 2.5, size: 0.08 }); this.kick(Math.min(0.2, -k * 0.012)); } }
    });
    if (this.scored) return; v.multiplyScalar(Math.exp(-0.25 * dt)); v.clampLength(0, 17); p.addScaledVector(v, dt);
    if (Math.abs(p.z) > D - R) { p.z = Math.sign(p.z) * (D - R); if (v.z * p.z > 0) { v.z *= -0.92; sfx.tap(); } }
    if (Math.abs(p.x) > W - R) { if (Math.abs(p.z) < MOUTH - 0.1) { if (Math.abs(p.x) > W + 0.3) return this.goal(p.x > 0 ? 0 : 1); } else { p.x = Math.sign(p.x) * (W - R); if (v.x * p.x > 0) { v.x *= -0.92; sfx.tap(); } } }
    this.still = v.length() < 0.5 ? this.still + dt : 0; if (this.still > 4) { this.still = 0; v.set(rnd(-3, 3), 0, rnd(-3, 3)); }
  }
  goal(i) { this.score[i]++; this.o.hud.points(i, this.score[i]); this.o.hud.pop(V(i ? -5 : 5, 2, 0), t('Goal!')); this.fx.burst(this.puck.position.clone(), 'heart', { n: 30, speed: 5 }); sfx.win(); this.kick(0.3); this.puck.visible = false; this.a[i].rig.play('win'); if (this.score[i] >= GOALS) return this.finish(i); this.scored = i ? -1 : 1; this.wait = 1.1; }
  think(i, dt) {
    const a = this.a[i], s = i ? 1 : -1, p = this.puck.position, v = this.v, q = a.plan; if ((q.t -= dt) < 0) { q.t = rnd(0.25, 0.6); q.off = rnd(-0.9, 0.9); } const mine = p.x * s > -0.3;
    if (mine && v.x * s < 5) { const behind = p.x * s < a.pos.x * s - 0.2; if (behind) return { ...toward(a, p.x + s * 0.2, p.z + q.off * 0.6, 0.05), hit: a.rest < -0.7 && a.pos.distanceTo(p) < 1.8 && Math.random() < 0.05 }; return toward(a, p.x + s * 1.6, p.z + (p.z > 0 ? -1.2 : 1.2)); }
    const w = toward(a, s * (W - 1.7), clamp(p.z + q.off, -1.6, 1.6), 0.15); return { x: w.x * 0.62, y: w.y * 0.62 };
  }
}
