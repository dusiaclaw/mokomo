// Snowball Fight: five hearts each. Throw, hide behind snow walls, and build new ones.
import { World, V, rnd, THREE, bump, fence, toward, solid, COLORS } from './world.js';
import { rough } from '../models.js';
import { sfx } from '../audio.js';

const W = 7.4, D = 4.8, HEARTS = 5, TIME = 60;
export default class Snow extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12, 10); this.aim.set(0, 0.2, 0.4); this.radius = 7.4; this.balls = []; this.walls = [];
    this.ballGeo = new THREE.SphereGeometry(0.2, 14, 10); this.snow = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#9fc4e8', emissiveIntensity: 0.2 });
    this.wallGeo = rough(new THREE.BoxGeometry(0.62, 1.15, 1.5, 2, 3, 3), 0.05); const edge = solid(new THREE.BoxGeometry(W * 2 + 0.6, 0.3, 0.3), '#e8f3ff'); for (const [x, z, r] of [[0, D + 0.15, 0], [0, -D - 0.15, 0]]) { const m = edge.clone(); m.position.set(x, 0.12, z); m.rotation.y = r; this.scene.add(m); } for (const s of [-1, 1]) { const m = solid(new THREE.BoxGeometry(0.3, 0.3, D * 2 + 0.6), '#e8f3ff'); m.position.set(s * (W + 0.15), 0.12, 0); this.scene.add(m); }
  }
  wall(x, z, who = -1, turn = 0) { const m = new THREE.Mesh(this.wallGeo, this.snow.clone()); if (who >= 0) m.material.color.set(COLORS[who]).lerp(new THREE.Color('#fff'), 0.65); m.castShadow = m.receiveShadow = true; m.position.set(x, 0.55, z); m.rotation.y = turn; this.scene.add(m); this.walls.push({ m, x, z, who, turn, hp: 3 }); }
  setup() {
    for (const b of this.balls) b.m.removeFromParent(); for (const w of this.walls) w.m.removeFromParent(); this.balls = []; this.walls = []; this.left = TIME;
    for (const [x, z] of [[-2.6, -2.2], [-2.6, 2.2], [2.6, -2.2], [2.6, 2.2], [0, 0]]) this.wall(x, z);
    this.a.forEach((a, i) => { a.place(i ? 5.8 : -5.8, 0.05, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { hearts: HEARTS, rest: 0, stun: 0, held: 0, plan: null }); this.hearts(i); });
  }
  hearts(i) { this.o.hud.points(i, '♥'.repeat(this.a[i].hearts) || '–'); }
  /** Where a round body meets a wall; the wall is a turned rectangle. */
  meets(w, x, z, r) { const c = Math.cos(w.turn), s = Math.sin(w.turn), dx = x - w.x, dz = z - w.z, u = dx * c - dz * s, v = dx * s + dz * c, U = 0.31 + r - Math.abs(u), Q = 0.75 + r - Math.abs(v); if (U <= 0 || Q <= 0) return null; const [a, b] = U < Q ? [Math.sign(u) * U, 0] : [0, Math.sign(v) * Q]; return { x: a * c + b * s, z: -a * s + b * c }; }
  step(dt) {
    this.left -= dt; this.o.hud.time(this.left);
    this.a.forEach((a, i) => {
      a.rest -= dt; a.stun -= dt; const inp = a.stun > 0 ? { x: 0, y: 0 } : this.input(i, dt), b = this.a[1 - i];
      a.walk(a.held > 0.25 ? { x: inp.x * 0.3, y: inp.y * 0.3 } : inp, dt, 5.2, a.stun > 0 ? 4 : 13); fence(a, W, D); for (const w of this.walls) { const p = this.meets(w, a.pos.x, a.pos.z, 0.5); if (p) { a.pos.x += p.x; a.pos.z += p.z; } }
      // a short press throws, a long one builds a wall
      if (inp.act && a.stun <= 0) { a.held += dt; if (a.held > 0.75) { a.held = -9; if (this.walls.filter(w => w.who === i).length >= 2) { const k = this.walls.findIndex(w => w.who === i); this.walls[k].m.removeFromParent(); this.walls.splice(k, 1); } const f = a.face; this.wall(a.pos.x + Math.sin(f) * 1.15, a.pos.z + Math.cos(f) * 1.15, i, f - Math.PI / 2); this.fx.burst(V(a.pos.x + Math.sin(f) * 1.15, 0.4, a.pos.z + Math.cos(f) * 1.15), 'ice', { n: 20 }); sfx.thud(0.8); } }
      else { if (a.held > 0 && a.held <= 0.55 && a.rest <= 0) this.toss(a, b); a.held = 0; }
      a.rig.pose.sy = a.held > 0.2 ? 1 - Math.min(0.3, a.held * 0.4) : 1;
    });
    bump(this.a[0], this.a[1], 0.4);
    for (const s of this.balls) {
      s.t += dt; s.vel.y -= 9 * dt; s.m.position.addScaledVector(s.vel, dt); const p = s.m.position; let hit = p.y < 0.1 || Math.abs(p.x) > W + 1.5 || Math.abs(p.z) > D + 1.5;
      if (!hit && p.y < 1.15) { const w = this.walls.find(q => this.meets(q, p.x, p.z, 0.15)); if (w) { hit = true; w.hp--; w.m.scale.y = 0.45 + w.hp * 0.183; w.m.position.y = 0.55 * w.m.scale.y; if (w.hp <= 0) { this.fx.burst(V(w.x, 0.6, w.z), 'ice', { n: 34, speed: 4 }); w.m.removeFromParent(); this.walls.splice(this.walls.indexOf(w), 1); sfx.thud(1); } } }
      const b = this.a[1 - s.who]; if (!hit && b.stun <= 0 && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < 0.72 && p.y < 1.9) { hit = true; b.hearts--; this.hearts(b.i); b.stun = 0.55; b.rig.play('hit'); b.rig.hurtFlash('#cfe9ff'); b.vel.addScaledVector(V(s.vel.x, 0, s.vel.z).normalize(), 6); this.kick(0.2); sfx.hit(0.5); }
      if (hit) { s.done = true; s.m.removeFromParent(); this.fx.burst(p.clone(), 'ice', { n: 12, speed: 2.4, size: 0.09 }); }
    }
    this.balls = this.balls.filter(s => !s.done); const [a, b] = this.a; if (!a.hearts || !b.hearts) this.finish(a.hearts ? 0 : 1); else if (this.left <= 0) this.finish(a.hearts === b.hearts ? -1 : a.hearts > b.hearts ? 0 : 1);
  }
  toss(a, b) { // helps a little: a throw that is nearly right goes to the other Mok
    let f = a.face; const to = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z), off = Math.atan2(Math.sin(to - f), Math.cos(to - f)); if (Math.abs(off) < 0.5) f += off * 0.85;
    const m = new THREE.Mesh(this.ballGeo, this.snow); m.castShadow = true; m.position.set(a.pos.x + Math.sin(f) * 0.6, 1.05, a.pos.z + Math.cos(f) * 0.6); this.scene.add(m); this.balls.push({ m, who: a.i, t: 0, vel: V(Math.sin(f) * 12.5, 2.3, Math.cos(f) * 12.5) }); a.rest = 0.45; a.rig.play('cast', { dur: 0.4 }); sfx.shoot('ice');
  }
  think(i, dt) {
    const a = this.a[i], b = this.a[1 - i]; let p = a.plan; if (!p || (p.t -= dt) < 0) p = a.plan = { t: rnd(0.6, 1.4), x: Math.max(-W + 1, Math.min(W - 1, b.pos.x + (i ? 1 : -1) * rnd(3, 5.5))), z: rnd(-D + 0.8, D - 0.8), fire: rnd(0.3, 0.9), build: Math.random() < 0.12 ? 0.85 : 0 };
    const danger = this.balls.find(s => s.who !== i && Math.hypot(s.m.position.x - a.pos.x, s.m.position.z - a.pos.z) < 3); if (danger && !p.dodge && Math.random() < 0.05) { p.dodge = 0.35; p.side = Math.random() < 0.5 ? 1 : -1; }
    if (p.build > 0) { p.build -= dt; const t = toward(a, b.pos.x, b.pos.z); return { x: t.x * 0.1, y: t.y * 0.1, act: true }; } if (p.dodge > 0) { p.dodge -= dt; return { x: 0, y: p.side }; }
    p.fire -= dt; if (p.fire < 0) { const t = toward(a, b.pos.x, b.pos.z); if (p.fire < -0.2) { p.fire = rnd(0.55, 1.25); return { x: t.x * 0.2, y: t.y * 0.2 }; } return { x: t.x * 0.2, y: t.y * 0.2, act: true }; }
    return toward(a, p.x, p.z, 0.4);
  }
}
