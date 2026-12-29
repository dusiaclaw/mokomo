// Fruit Catch: fruit falls from the sky, its shadow shows where. Golden apples count three, bombs make you dizzy.
import { World, V, rnd, THREE, bump, fence, toward, solid } from './world.js';
import { sfx } from '../audio.js';

const W = 7, D = 4.4, TIME = 45, KINDS = { apple: ['#e8402f', 1], orange: ['#ff9a2e', 1], plum: ['#8a4fd0', 1], melon: ['#4fae4a', 2], gold: ['#ffd23f', 3], bomb: ['#22262e', 0] };
export default class Catch extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 10, 12.5); this.aim.set(0, 1.4, 0.2); this.radius = 7.4; const s = this.scene; this.items = [];
    this.geo = new THREE.SphereGeometry(0.36, 20, 14); this.leaf = new THREE.ConeGeometry(0.13, 0.34, 5); this.dark = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2);
    this.baskets = this.a.map(() => { const g = new THREE.Group(), b = solid(new THREE.CylinderGeometry(0.62, 0.42, 0.5, 16, 1, true), '#b9813f', { side: THREE.DoubleSide }), r = solid(new THREE.TorusGeometry(0.62, 0.07, 8, 24).rotateX(Math.PI / 2), '#e0b06a'), f = solid(new THREE.CircleGeometry(0.44, 16).rotateX(-Math.PI / 2), '#7a5226'); r.position.y = 0.25; f.position.y = -0.2; g.add(b, r, f); s.add(g); return g; });
  }
  setup() { this.items.forEach(q => this.off(q)); this.items = []; this.left = TIME; this.score = [0, 0]; this.next = 0.2; this.a.forEach((a, i) => { a.place(i ? 3.5 : -3.5, 0.05, 0, 0); Object.assign(a, { stun: 0, rest: 0, dash: 0, plan: null }); this.o.hud.points(i, 0); }); }
  off(q) { q.m.removeFromParent(); q.s.removeFromParent(); }
  drop() {
    const r = Math.random(), kind = r < 0.17 ? 'bomb' : r < 0.25 ? 'gold' : r < 0.4 ? 'melon' : ['apple', 'orange', 'plum'][Math.floor(rnd(3))], c = KINDS[kind][0], m = new THREE.Group(), ball = solid(this.geo, c, { emissive: c, emissiveIntensity: kind === 'gold' ? 0.7 : 0.15, roughness: 0.4 }), top = solid(this.leaf, kind === 'bomb' ? '#ff7a2a' : '#4f8f3a', kind === 'bomb' ? { emissive: '#ff5a10', emissiveIntensity: 1 } : {}); top.position.y = 0.45; m.add(ball, top); m.scale.setScalar(kind === 'melon' ? 1.35 : 1.1);
    const s = new THREE.Mesh(this.dark, new THREE.MeshBasicMaterial({ color: kind === 'bomb' ? '#d01818' : '#000000', transparent: true, opacity: 0.3, depthWrite: false })); m.position.set(rnd(-W + 0.8, W - 0.8), 9.5, rnd(-D + 0.7, D - 0.7)); s.position.set(m.position.x, 0.08, m.position.z); this.scene.add(m, s); this.items.push({ m, s, kind, v: rnd(3.4, 4.6) + (TIME - this.left) * 0.05 });
  }
  step(dt) {
    this.left -= dt; this.o.hud.time(this.left); if ((this.next -= dt) < 0) { this.next = rnd(0.35, 0.8) * (0.5 + 0.5 * this.left / TIME); this.drop(); }
    this.a.forEach((a, i) => { a.stun -= dt; a.rest -= dt; a.dash -= dt; const inp = a.stun > 0 ? { x: 0, y: 0 } : this.input(i, dt); a.walk(inp, dt, 6, a.stun > 0 || a.dash > 0 ? 3 : 13); fence(a, W, D); if (inp.hit && a.rest <= 0) { a.rest = 1.2; a.dash = 0.25; a.vel.x += Math.sin(a.face) * 8; a.vel.z += Math.cos(a.face) * 8; sfx.whoosh(); } a.rig.pose.lift = 1; });
    bump(this.a[0], this.a[1], 0.7);
    for (const q of this.items) {
      const p = q.m.position; p.y -= q.v * dt; q.m.rotation.y += dt * 3; q.s.scale.setScalar(1.3 - p.y * 0.08); q.s.material.opacity = 0.55 - p.y * 0.04;
      for (const a of this.a) if (!q.done && p.y < 2.5 && p.y > 1.3 && Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < 0.95) { q.done = true; const at = p.clone(); if (q.kind === 'bomb') { a.stun = 1.1; this.score[a.i] = Math.max(0, this.score[a.i] - 2); a.rig.play('hit'); a.rig.hurtFlash(); this.fx.burst(at, 'ember', { n: 34, speed: 5 }); this.o.hud.pop(at, '-2', 'crit'); sfx.thud(1.6); this.kick(0.35); } else { const n = KINDS[q.kind][1]; this.score[a.i] += n; this.o.hud.pop(at, '+' + n, 'heal'); this.fx.burst(at, q.kind === 'gold' ? 'electric' : 'bloom', { n: 10, speed: 2.4 }); n > 2 ? sfx.heal() : sfx.count(n > 1); } this.o.hud.points(a.i, this.score[a.i]); }
      if (!q.done && p.y < 0.4) { q.done = true; this.fx.burst(p.clone(), q.kind === 'bomb' ? 'ember' : 'brawl', { n: 9, speed: 2 }); } if (q.done) this.off(q);
    } this.items = this.items.filter(q => !q.done); if (this.left <= 0) { const [x, y] = this.score; this.finish(x === y ? -1 : x > y ? 0 : 1); }
  }
  update() { this.baskets.forEach((g, i) => { const a = this.a[i]; g.position.set(a.pos.x, a.pos.y + 2.05, a.pos.z); g.rotation.z = a.stun > 0 ? Math.sin(this.t * 20) * 0.2 : 0; }); }
  think(i, dt) {
    const a = this.a[i], d = q => Math.hypot(q.m.position.x - a.pos.x, q.m.position.z - a.pos.z); let p = a.plan; if (!p || p.q.done || (p.t -= dt) < 0) { const all = this.items.filter(q => q.kind !== 'bomb' && q.m.position.y > 2 && d(q) / 5 < (q.m.position.y - 1.6) / q.v).sort((x, y) => x.m.position.y - KINDS[x.kind][1] - (y.m.position.y - KINDS[y.kind][1]) + rnd(-1, 1)); p = a.plan = all.length ? { q: all[0], t: 2.5, ox: rnd(-0.75, 0.75) } : null; }
    const bomb = this.items.find(q => q.kind === 'bomb' && q.m.position.y < 4.5 && d(q) < 1.3); if (bomb) { const w = toward(a, bomb.m.position.x, bomb.m.position.z, 0); return { x: -w.x || 1, y: -w.y }; } return p ? toward(a, p.q.m.position.x + p.ox, p.q.m.position.z, 0.15) : toward(a, i ? 2 : -2, 0, 1);
  }
}
