// Sky Flight: flap through the gaps between the pillars. The one who flies longer wins the round.
import { World, V, rnd, clamp, THREE, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';

const LOW = 13, HIGH = 21.5, STEP = 6.4, X = [-3.1, -1.3], G = 19;
export default class Flight extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(2.5, 17.6, 16); this.aim.set(2.5, 17.2, 0); this.radius = 6.4; this.scene.fog = null; const s = this.scene; this.stuff = new THREE.Group(); s.add(this.stuff);
    const l = new THREE.DirectionalLight('#fff3dc', 1.6); l.position.set(6, 34, 18); l.target.position.set(0, 17, 0); s.add(l, l.target);
    this.pillars = Array.from({ length: 6 }, (_, k) => { const g = new THREE.Group(), mk = () => { const h = new THREE.Group(), c = k % 2 ? '#c98f5a' : '#b5784a', m = solid(new THREE.CylinderGeometry(0.75, 0.75, 12, 14), c), rim = solid(new THREE.CylinderGeometry(0.98, 0.98, 0.5, 14), '#ffd76a'); m.position.y = -6; rim.position.y = -0.25; h.add(m, rim); return h; }; g.low = mk(); g.high = mk(); g.high.rotation.x = Math.PI; g.add(g.low, g.high); this.stuff.add(g); return { g }; });
    this.clouds = Array.from({ length: 9 }, () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.7, 1.3), 12, 9), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 })); m.position.set(i * 1.1 - 1.6, rnd(-0.3, 0.3), 0); m.scale.y = 0.6; g.add(m); } g.position.set(rnd(-22, 26), rnd(LOW - 2, HIGH + 3), rnd(-13, -5)); this.stuff.add(g); return g; });
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })); this.sea.position.set(0, LOW - 0.9, 0); s.add(this.sea);
  }
  gap(p, x) { p.x = x; p.size = Math.max(2.9, 4 - this.n * 0.035); p.mid = clamp((this.old ?? 17.2) + rnd(-2.3, 2.3), LOW + 2.4, HIGH - 2.2); this.old = p.mid; p.g.low.position.y = p.mid - p.size / 2; p.g.high.position.y = p.mid + p.size / 2; p.passed = false; this.n++; }
  setup() { this.n = 0; this.old = 17.2; this.speed = 4.1; this.count = 0; this.pillars.forEach((p, k) => { this.gap(p, 6 + k * STEP); p.g.position.x = p.x; }); this.a.forEach((a, i) => { a.place(X[i], 17.4, i ? -0.5 : 0.5, Math.PI / 2); a.rig.root.scale.setScalar(a.scale * 0.72); Object.assign(a, { vy: 0, out: 0, plan: { off: 0 } }); a.ring.visible = false; this.o.hud.points(i, 0); }); }
  begin() { this.a.forEach(a => { a.vy = 5; }); }
  step(dt) {
    this.speed = Math.min(7.6, this.speed + dt * 0.065); for (const p of this.pillars) { p.x -= this.speed * dt; if (p.x < -11) this.gap(p, Math.max(...this.pillars.map(q => q.x)) + STEP); p.g.position.x = p.x; if (!p.passed && p.x < X[0]) { p.passed = true; this.count++; this.a.forEach((a, i) => { if (!a.out) this.o.hud.points(i, this.count); }); sfx.tap(); } }
    this.a.forEach((a, i) => {
      if (a.out) return; const inp = this.input(i, dt), up = inp.act || inp.y > 0.5; if ((up && !a.was) || inp.hit) { a.vy = 6.5; a.flap = 0.25; sfx.whoosh(); } a.was = up; a.flap = (a.flap || 0) - dt; a.vy = Math.max(-10, a.vy - G * dt); a.pos.y = Math.min(HIGH + 0.6, a.pos.y + a.vy * dt); a.rig.pose.lift = a.flap > 0 ? 1 : 0.35; a.rig.pose.rx = clamp(-a.vy * 0.055, -0.4, 0.6); a.rig.mood = 'dodge';
      const y = a.pos.y + 0.6, hit = this.pillars.some(p => Math.abs(p.x - a.pos.x) < 1.1 && Math.abs(y - p.mid) > p.size / 2 - 0.42); if (hit || a.pos.y < LOW - 1) { a.out = this.t || 0.1; a.down = true; this.fx.burst(a.pos.clone().setY(y), i ? 'ember' : 'tide', { n: 36, speed: 5 }); a.rig.root.visible = false; sfx.hit(0.8); sfx.cry(a.cid, 1.4); this.kick(0.3); }
    });
    const [a, b] = this.a; if (a.out || b.out) this.finish(a.out && b.out ? -1 : a.out ? 1 : 0);
  }
  update(dt) { this.clouds.forEach((c, k) => { c.position.x -= dt * (0.6 + (k % 3) * 0.4); if (c.position.x < -24) c.position.x = 28; }); this.a.forEach((a, i) => { a.ring.visible = false; a.floor = 99; if (!this.live && !a.out) { a.pos.y += Math.sin(this.t * 3 + i) * dt * 0.4; a.rig.pose.lift = 0.6; } }); }
  think(i, dt) { const a = this.a[i], next = this.pillars.filter(p => p.x > a.pos.x - 1.2).sort((p, q) => p.x - q.x)[0]; if (a.plan.p !== next) { a.plan.p = next; a.plan.off = rnd(-0.35, 0.35) * (1 + this.count * 0.03); a.plan.slow = Math.random() < 0.05 + this.count * 0.006 ? 0.3 : 0; } if (a.plan.slow > 0 && next.x < a.pos.x + 2) { a.plan.slow -= dt; return {}; } return { hit: a.pos.y + 0.6 < next.mid - 0.62 + a.plan.off && a.vy < 1.5 }; }
}
