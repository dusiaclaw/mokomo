// Moki Sumo: push the other Mok off a platform that gets smaller.
import { World, V, rnd, THREE, bump, toward, solid } from './world.js';
import { sfx } from '../audio.js';

const RINGS = [5.6, 4.6, 3.6, 2.6, 1.7], TOP = 1.3, FALLS = [14, 24, 34, 46]; // seconds until the outer ring drops
export default class Sumo extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 10, 11); this.aim.set(0, 0.6, 0.2); this.radius = 6.3;
    const tint = ['#e9c58a', '#d8a869', '#e9c58a', '#d8a869', '#f0d6a4'];
    this.rings = RINGS.map((r, i) => {
      const inner = RINGS[i + 1] || 0, s = new THREE.Shape().absarc(0, 0, r - 0.02, 0, Math.PI * 2); if (inner) s.holes.push(new THREE.Path().absarc(0, 0, inner + 0.02, 0, Math.PI * 2, true));
      const m = solid(new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 40 }).rotateX(-Math.PI / 2), tint[i]); this.scene.add(m); return m;
    });
    this.pole = solid(new THREE.CylinderGeometry(1.1, 1.5, TOP, 20), '#a8794c'); this.pole.position.y = TOP / 2 - 0.3; this.scene.add(this.pole);
  }
  setup() {
    this.size = RINGS[0]; this.gone = 0; this.clock = 0; this.rings.forEach(m => { m.position.y = TOP - 0.6; m.visible = true; m.material.emissive.set('#000'); });
    this.a.forEach((a, i) => { a.place(i ? 2.6 : -2.6, TOP, 0, i ? -Math.PI / 2 : Math.PI / 2); a.dash = a.rest = a.vy = 0; a.plan = { t: 0 }; });
  }
  step(dt) {
    this.clock += dt;
    if (this.gone < FALLS.length) {
      const left = FALLS[this.gone] - this.clock, m = this.rings[this.gone]; m.material.emissive.set(left < 3 && Math.sin(this.clock * 14) > 0 ? '#c22a10' : '#000');
      if (left < 3 && !m.warned) { m.warned = true; sfx.no(); } if (left <= 0) { m.warned = false; m.fall = 0.01; this.gone++; this.size = RINGS[this.gone]; sfx.thud(1.4); this.kick(0.25); }
    }
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt); a.rest -= dt; a.dash -= dt; if (a.down) { a.vy -= 20 * dt; a.pos.y += a.vy * dt; a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; a.rig.pose.rx -= dt * 5; return; }
      if (inp.hit && a.rest <= 0) { a.rest = 1.15; a.dash = 0.3; const l = Math.hypot(inp.x, inp.y), x = l ? inp.x / l : Math.sin(a.face), z = l ? -inp.y / l : Math.cos(a.face); a.vel.x += x * 8.5; a.vel.z += z * 8.5; sfx.whoosh(); this.fx.burst(a.pos.clone(), 'wild', { n: 8, speed: 1.6, size: 0.09, up: 0.4 }); }
      const drag = Math.exp(-2.6 * dt); a.vel.x = a.vel.x * drag + inp.x * 14 * dt; a.vel.z = a.vel.z * drag - inp.y * 14 * dt; a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt;
      if (inp.x || inp.y) a.face = Math.atan2(inp.x, -inp.y); a.moving = Math.hypot(inp.x, inp.y); a.rig.pose.rx = a.dash > 0 ? 0.45 : 0;
      if (Math.hypot(a.pos.x, a.pos.z) > this.size + 0.12) { a.down = true; a.vy = 1.5; a.rig.mood = 'dodge'; sfx.cry(a.cid, 1.5); }
    });
    const [a, b] = this.a;
    if (!a.down && !b.down) {
      const v = bump(a, b, 0.75);
      if (v > 1) { for (const [p, q] of [[a, b], [b, a]]) if (p.dash > 0) { const d = q.pos.clone().sub(p.pos).setY(0).normalize(); q.vel.addScaledVector(d, 5.5); p.dash = 0; q.rig.play('hit'); q.rig.hurtFlash(); } this.fx.burst(a.pos.clone().lerp(b.pos, 0.5).add(V(0, 0.9, 0)), 'brawl', { n: 6 + Math.min(16, v * 2 | 0), speed: 3 }); sfx.hit(Math.min(1, v / 14)); this.kick(Math.min(0.35, v * 0.03)); }
    }
    for (const m of this.a) if (m.pos.y < -0.4) { this.fx.burst(V(m.pos.x, 0.1, m.pos.z), 'wild', { n: 26, speed: 4 }); this.kick(0.4); sfx.thud(1.5); m.rig.root.visible = false; return this.finish(1 - m.i); }
  }
  update(dt) { this.rings.forEach(m => { if (m.fall) { m.fall += dt; m.position.y -= m.fall * 14 * dt; if (m.position.y < -3) { m.fall = 0; m.visible = false; } } }); if (!this.live) this.a.forEach(a => { a.rig.mood = null; }); }
  think(i, dt) {
    const a = this.a[i], b = this.a[1 - i], p = a.plan, d = a.pos.distanceTo(b.pos), edge = Math.hypot(a.pos.x, a.pos.z), out = Math.hypot(a.pos.x + a.vel.x * 0.45, a.pos.z + a.vel.z * 0.45);
    if ((p.t -= dt) < 0) { p.t = rnd(0.25, 0.6); p.off = rnd(-0.5, 0.5); p.go = Math.random() < 0.75; p.wait = rnd(0.1, 0.5); }
    p.wait -= dt; if (out > this.size - 0.5) return toward(a, 0, 0);
    // best place to push from: between the middle and the other Mok
    const bl = Math.hypot(b.pos.x, b.pos.z) || 1, k = p.go ? 0 : 1.4, t = toward(a, b.pos.x - b.pos.x / bl * k, b.pos.z - b.pos.z / bl * k, 0.1), c = Math.cos(p.off), s = Math.sin(p.off), x = t.x * c - t.y * s, y = t.x * s + t.y * c;
    const inside = edge < bl + 0.4; return { x, y, hit: d < 2.7 && inside && p.wait < 0 && a.rest <= -0.25 && p.go };
  }
}
