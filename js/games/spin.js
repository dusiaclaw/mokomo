// Spinning Log: jump over the turning logs and stay on the stage.
import { World, V, rnd, THREE, bump, toward, solid } from './world.js';
import { sfx } from '../audio.js';

const R = 4.9, TOP = 1.2;
export default class Spin extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 9.5, 11.5); this.aim.set(0, 0.9, 0.2); this.radius = 6.2; const s = this.scene;
    const base = solid(new THREE.CylinderGeometry(R, R - 0.5, TOP, 48), '#e9d3a6'); base.position.y = TOP / 2; s.add(base); [1.7, 3.3, R - 0.12].forEach((r, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.1, r + 0.1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ['#e2725b', '#e2a23b', '#e2725b'][i] })); m.position.y = TOP + 0.01; s.add(m); });
    const hub = solid(new THREE.CylinderGeometry(0.55, 0.7, 1, 24), '#b5452f'); hub.position.y = TOP + 0.5; s.add(hub);
    const log = (color, both) => { const g = new THREE.Group(); for (const k of both ? [1, -1] : [1]) { const m = solid(new THREE.CylinderGeometry(0.24, 0.24, R - 0.4, 14).rotateZ(Math.PI / 2), color); m.position.x = k * (R / 2 + 0.2); g.add(m); for (const x of [1.4, 2.8, 4.2]) { const b = solid(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 14).rotateZ(Math.PI / 2), '#ffffff'); b.position.x = k * x; g.add(b); } } g.position.y = TOP + 0.34; s.add(g); return g; };
    this.logs = [{ g: log('#8a5a33', true), arms: 2 }, { g: log('#c23b2a', false), arms: 1 }];
  }
  setup() {
    this.clock = 0; this.logs[0].a = 0; this.logs[1].a = Math.PI / 2; this.logs[0].v = 1.15; this.logs[1].v = 0; this.logs[1].g.visible = false;
    this.a.forEach((a, i) => { a.place(i ? 3 : -3, TOP, 1.2, 0); Object.assign(a, { vy: 0, ground: true, stun: 0, safe: 0, plan: { late: rnd(0.1), t: 0 } }); }); this.logs.forEach(l => { l.g.rotation.y = l.a; });
  }
  step(dt) {
    this.clock += dt; const [p, q] = this.logs; p.v = Math.min(3.3, 1.15 + this.clock * 0.045); if (this.clock > 16) { if (!q.g.visible) { q.g.visible = true; sfx.charge('drake'); q.a = p.a + Math.PI / 2; } q.v = -Math.min(2.5, (this.clock - 16) * 0.09 + 0.5); } this.logs.forEach(l => { l.a += l.v * dt; l.g.rotation.y = l.a; });
    this.a.forEach((a, i) => {
      const inp = a.stun > 0 || a.down ? { x: 0, y: 0 } : this.input(i, dt); a.stun -= dt; a.safe -= dt; if (!a.down) a.walk(inp, dt, 4.4, a.stun > 0 ? 1.6 : a.ground ? 12 : 5); else { a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; a.rig.pose.rx -= dt * 5; }
      if (inp.hit && a.ground) { a.vy = 6.9; a.ground = false; sfx.whoosh(); } a.vy -= 17.5 * dt; a.pos.y += a.vy * dt; const d = Math.hypot(a.pos.x, a.pos.z), on = d < R + 0.1 && !a.down; if (on && a.pos.y <= TOP) { a.pos.y = TOP; a.vy = 0; a.ground = true; } if (!on && a.pos.y < TOP) a.down = true; a.rig.pose.lift = a.ground ? 0 : 1; if (d < 1.2 && on) { a.pos.x *= 1.2 / (d || 1); a.pos.z *= 1.2 / (d || 1); }
      if (a.down) return; for (const l of this.logs) if (l.g.visible && a.safe <= 0 && a.pos.y < TOP + 0.5) for (let k = 0; k < l.arms; k++) { const g = l.a + k * Math.PI, x = Math.cos(g), z = -Math.sin(g), along = a.pos.x * x + a.pos.z * z, off = a.pos.x * z - a.pos.z * x; if (along > 0.5 && Math.abs(off) < 0.5) { const s = Math.sign(l.v); a.vel.set((-Math.sin(g) * s) * 7 + x * 5, 0, (-Math.cos(g) * s) * 7 + z * 5); a.vy = 4.5; a.ground = false; a.stun = 0.75; a.safe = 0.6; a.rig.play('hit'); a.rig.hurtFlash(); sfx.hit(0.8); this.kick(0.3); this.fx.burst(a.pos.clone().setY(TOP + 0.8), 'brawl', { n: 18 }); } }
    }); if (!this.a[0].down && !this.a[1].down) bump(this.a[0], this.a[1], 0.9);
    const gone = this.a.filter(a => a.pos.y < 0); if (gone.length) { gone.forEach(a => { this.fx.burst(V(a.pos.x, 0.2, a.pos.z), 'wild', { n: 26 }); a.rig.root.visible = false; sfx.cry(a.cid, 1.5); }); sfx.thud(1.3); this.finish(gone.length > 1 ? -1 : 1 - gone[0].i); }
  }
  think(i, dt) {
    const a = this.a[i], g = Math.atan2(-a.pos.z, a.pos.x), d = Math.hypot(a.pos.x, a.pos.z); let soon = 9; for (const l of this.logs) if (l.g.visible) for (let k = 0; k < l.arms; k++) { let w = (g - l.a - k * Math.PI) * Math.sign(l.v); w = ((w % 6.283) + 6.283) % 6.283; soon = Math.min(soon, w / Math.abs(l.v || 0.1)); }
    if (soon < 0.27 - a.plan.late && a.ground) { a.plan.late = Math.random() < 0.1 + this.clock * 0.004 ? 0.26 : rnd(0.13); return { hit: true }; } if ((a.plan.t -= dt) < 0) a.plan.t = rnd(1, 2); const k = 2.7 / (d || 1); return a.ground && Math.abs(d - 2.7) > 0.5 ? toward(a, a.pos.x * k, a.pos.z * k, 0.2) : {};
  }
}
