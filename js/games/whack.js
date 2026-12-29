// Whack-a-Mok: Moki peep out of their holes. Run there and bonk them before the other player does.
import { World, Actor, V, rnd, THREE, bump, fence, toward, solid } from './world.js';
import { sfx } from '../audio.js';

const W = 6.9, D = 4.5, TIME = 40, Y = 0.4, HOLES = [];
for (let z = 0; z < 3; z++) for (let x = 0; x < 4 - (z % 2 ? 1 : 0); x++) HOLES.push([(x - (z % 2 ? 1 : 1.5)) * 3.5, (z - 1) * 2.9]);
export default class Whack extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12, 9.5); this.aim.set(0, 0.3, 0.4); this.radius = 7.3; const s = this.scene;
    const base = solid(new THREE.BoxGeometry(W * 2 + 0.4, 0.5, D * 2 + 0.4), '#74b84f'); base.position.y = Y - 0.25; s.add(base);
    const pool = [...o.pool].sort(() => rnd() - 0.5); this.holes = HOLES.map(([x, z], k) => {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.78, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#23170f' })), rim = solid(new THREE.TorusGeometry(0.85, 0.16, 10, 32).rotateX(Math.PI / 2), '#8a5a33'); hole.position.set(x, Y + 0.02, z); rim.position.set(x, Y + 0.03, z); s.add(hole, rim); return { x, z, up: 0, who: null, k };
    });
    this.heads = Array.from({ length: 5 }, (_, k) => { const m = new Actor(this, pool[k % pool.length], 2 + k, 1.35); m.crown = solid(new THREE.ConeGeometry(0.34, 0.4, 5, 1, true), '#ffd23f', { emissive: '#ffb02e', emissiveIntensity: 0.6, side: THREE.DoubleSide }); m.crown.rotation.x = Math.PI; s.add(m.crown); m.hole = null; return m; }); this.a.push(...this.heads);
    this.bombs = Array.from({ length: 2 }, () => { const g = new THREE.Group(), b = solid(new THREE.SphereGeometry(0.5, 18, 12), '#d23a2a', { flatShading: true }); g.add(b); for (let i = 0; i < 9; i++) { const c = solid(new THREE.ConeGeometry(0.12, 0.35, 6), '#ffffff'), v = V(rnd(-1, 1), rnd(0.1, 1), rnd(-1, 1)).normalize(); c.position.copy(v).multiplyScalar(0.55); c.quaternion.setFromUnitVectors(V(0, 1, 0), v); g.add(c); } s.add(g); return { g, hole: null }; });
    this.hammers = [0, 1].map(() => { const g = new THREE.Group(), stick = solid(new THREE.CylinderGeometry(0.06, 0.06, 1), '#e8c58a'), head = solid(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 16).rotateZ(Math.PI / 2), '#f0542f'); stick.position.y = 0.5; head.position.y = 1.05; g.add(stick, head); s.add(g); return g; });
  }
  setup() {
    this.left = TIME; this.score = [0, 0]; this.next = 0.2; for (const x of [...this.heads, ...this.bombs]) { x.hole = null; x.t = 0; } this.holes.forEach(h => { h.who = null; }); this.heads.forEach(h => { h.place(0, -4, 0); h.rig.root.visible = h.crown.visible = false; }); this.bombs.forEach(b => { b.g.visible = false; });
    this.a.slice(0, 2).forEach((a, i) => { a.place(i ? 5.4 : -5.4, Y, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { rest: 0, stun: 0, swing: 0, plan: null }); this.o.hud.points(i, 0); });
  }
  rise() { const free = this.holes.filter(h => !h.who), h = free[Math.floor(rnd(free.length))]; if (!h) return; const bad = Math.random() < 0.17 && this.bombs.find(b => !b.hole), x = bad || this.heads.filter(m => !m.hole).sort(() => rnd() - 0.5)[0]; if (!x) return; x.hole = h; h.who = x; x.t = 0; x.bad = !!bad; x.stay = rnd(1.1, 2.2) * (0.65 + 0.35 * this.left / TIME) + 0.4; x.gold = !bad && Math.random() < 0.15; if (!bad) { x.face = x.turn = rnd(-0.5, 0.5); x.rig.root.visible = true; x.crown.visible = x.gold; } else x.g.visible = true; }
  down(x) { x.hole.who = null; x.hole = null; if (x.g) x.g.visible = false; else x.rig.root.visible = x.crown.visible = false; }
  step(dt) {
    this.left -= dt; this.o.hud.time(this.left); if ((this.next -= dt) < 0) { this.next = rnd(0.3, 0.75); this.rise(); }
    for (const x of [...this.heads, ...this.bombs]) if (x.hole) { x.t += dt; const u = x.hit ? Math.max(0, 1 - (x.t - x.hit) * 6) : Math.min(1, x.t * 6, (x.stay - x.t) * 6), y = Y - 1.5 + u * 1.45; if (x.g) x.g.position.set(x.hole.x, y + 0.55, x.hole.z); else { x.pos.set(x.hole.x, y, x.hole.z); x.crown.position.set(x.hole.x, y + 1.6, x.hole.z); x.crown.rotation.y += dt * 3; } if (u <= 0 && x.t > 0.2) { x.hit = 0; this.down(x); } }
    this.a.slice(0, 2).forEach((a, i) => {
      a.rest -= dt; a.stun -= dt; a.swing -= dt; const inp = a.stun > 0 ? { x: 0, y: 0 } : this.input(i, dt); a.walk(inp, dt, 6.2, a.stun > 0 ? 4 : 14); fence(a, W, D);
      if (inp.hit && a.rest <= 0) {
        a.rest = 0.38; a.swing = 0.22; sfx.whoosh(); const x = [...this.heads, ...this.bombs].filter(q => q.hole && !q.hit && q.t > 0.08).map(q => [q, Math.hypot(q.hole.x - a.pos.x, q.hole.z - a.pos.z)]).filter(q => q[1] < 1.75).sort((p, q) => p[1] - q[1])[0]?.[0];
        if (x) { x.hit = x.t; a.face = Math.atan2(x.hole.x - a.pos.x, x.hole.z - a.pos.z); const at = V(x.hole.x, 1.6, x.hole.z), n = x.bad ? -2 : x.gold ? 3 : 1; this.score[i] = Math.max(0, this.score[i] + n); this.o.hud.points(i, this.score[i]); this.o.hud.pop(at.clone().setY(2.4), (n > 0 ? '+' : '') + n, x.bad ? 'crit' : 'heal'); this.fx.burst(at, x.bad ? 'ember' : x.gold ? 'electric' : 'brawl', { n: 18, speed: 3.5 }); if (x.bad) { a.stun = 0.9; a.rig.play('hit'); a.rig.hurtFlash(); sfx.thud(1.4); this.kick(0.3); } else { sfx.hit(0.5); sfx.cry(x.cid, 1.6); if (x.gold) sfx.up(); } }
      }
    }); bump(this.a[0], this.a[1], 0.8);
    if (this.left <= 0) { const [x, y] = this.score; this.finish(x === y ? -1 : x > y ? 0 : 1); }
  }
  update() { this.hammers.forEach((g, i) => { const a = this.a[i]; g.position.set(a.pos.x + Math.cos(a.turn) * -0.62, a.pos.y + 0.75, a.pos.z + Math.sin(a.turn) * 0.62); const u = a.swing > 0 ? Math.sin(a.swing / 0.22 * Math.PI) : 0; g.rotation.set(0.25 + u * 1.4, a.turn, 0, 'YXZ'); }); }
  think(i, dt) {
    const a = this.a[i], p = a.plan; if (!p || !p.x.hole || p.x.hit || (p.t -= dt) < 0) { const all = this.heads.filter(x => x.hole && !x.hit && x.t > 0.3).map(x => [x, Math.hypot(x.hole.x - a.pos.x, x.hole.z - a.pos.z) - (x.gold ? 2 : 0) + rnd(1.5)]).sort((x, y) => x[1] - y[1]); a.plan = all.length ? { x: all[0][0], t: 1.6, slow: rnd(0.02, 0.22) } : null; }
    if (!a.plan) return toward(a, 0, 0, 1.5); const h = a.plan.x.hole, d = Math.hypot(h.x - a.pos.x, h.z - a.pos.z); if (d < 1.4) { a.plan.slow -= dt; return { hit: a.plan.slow < 0 && a.rest <= 0 }; } return toward(a, h.x, h.z);
  }
}
