// Treasure Rush: carry gems home, and steal the ones the other player has already brought home.
import { World, V, rnd, THREE, bump, fence, toward, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const W = 7.4, D = 4.6, HOME = 5.9, NEAR = 1.5, TIME = 60, MANY = 7, TINT = ['#ff4fa0', '#38c7ff', '#ffc22e', '#7bdc4f', '#b07bff'];
export default class Treasure extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12.5, 9.5); this.aim.set(0, 0.2, 0.5); this.radius = 7.4;
    this.geo = new THREE.OctahedronGeometry(0.4).scale(1, 1.25, 1);
    this.homes = [0, 1].map(i => {
      const g = new THREE.Group(), disc = new THREE.Mesh(new THREE.CircleGeometry(NEAR, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLORS[i], transparent: true, opacity: 0.45, depthWrite: false })); disc.position.y = 0.07; g.add(disc);
      const box = solid(new THREE.BoxGeometry(1.15, 0.6, 0.8), '#8a5a33'); box.position.y = 0.35; const lid = solid(new THREE.CylinderGeometry(0.4, 0.4, 1.15, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), '#a36b3d'); lid.position.set(0, 0.7, -0.4); lid.rotation.x = -0.9; const band = solid(new THREE.BoxGeometry(0.2, 0.64, 0.84), '#f3b04b', { metalness: 0.5, roughness: 0.4 }); band.position.y = 0.35; g.add(box, lid, band); g.position.x = i ? HOME : -HOME; this.scene.add(g); return g;
    });
    this.gems = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(this.geo, new THREE.MeshStandardMaterial({ color: TINT[i % 5], emissive: TINT[i % 5], emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.1, flatShading: true })); m.castShadow = true; m.visible = false; this.scene.add(m); return { m, on: false, vel: V(), wait: 0, who: -1 }; });
  }
  setup() {
    this.left = TIME; this.score = [0, 0]; this.next = 0; this.gems.forEach(g => { g.on = false; g.who = -1; g.m.visible = false; }); this.a.forEach((a, i) => { a.place(i ? 3.6 : -3.6, 0.05, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { bag: [], rest: 0, stun: 0, thief: 0, plan: null }); this.o.hud.points(i, 0); });
    for (let k = 0; k < MANY; k++) this.drop(rnd(-3.2, 3.2), rnd(-D + 0.6, D - 0.6));
  }
  drop(x, z, vel) { const g = this.gems.find(q => !q.on); if (!g) return; g.on = true; g.who = -1; g.wait = vel ? 0.6 : 0; g.m.visible = true; g.m.position.set(x, vel ? 1.2 : 0.55, z); vel ? g.vel.copy(vel) : g.vel.set(0, 0, 0); return g; }
  home(i) { return i ? HOME : -HOME; }
  step(dt) {
    this.left -= dt; this.o.hud.time(this.left);
    if ((this.next -= dt) < 0) { this.next = rnd(0.7, 1.5); if (this.gems.filter(g => g.on && g.who < 0).length < MANY) { const g = this.drop(rnd(-3.6, 3.6), rnd(-D + 0.6, D - 0.6)); if (g) this.fx.ring(g.m.position, '#ffffff', { r: 0.8 }); } }
    for (const g of this.gems) if (g.on && g.who < 0) { g.wait -= dt; const p = g.m.position; p.addScaledVector(g.vel, dt); g.vel.y -= 14 * dt; if (p.y < 0.55) { p.y = 0.55; g.vel.set(g.vel.x * 0.4, Math.abs(g.vel.y) > 2 ? -g.vel.y * 0.4 : 0, g.vel.z * 0.4); } p.x = Math.max(-W + 0.4, Math.min(W - 0.4, p.x)); p.z = Math.max(-D + 0.4, Math.min(D - 0.4, p.z)); }
    this.a.forEach((a, i) => {
      a.rest -= dt; a.stun -= dt; const inp = a.stun > 0 ? { x: 0, y: 0 } : this.input(i, dt); a.walk(inp, dt, 5.7 - a.bag.length * 0.45, a.stun > 0 || a.dash > 0 ? 3 : 13); a.dash -= dt; fence(a, W, D);
      if (inp.hit && a.rest <= 0) { a.rest = 1.5; a.dash = 0.32; a.vel.x += Math.sin(a.face) * 9; a.vel.z += Math.cos(a.face) * 9; sfx.whoosh(); }
      a.rig.pose.rx = a.dash > 0 ? 0.4 : 0;
      if (a.bag.length < 3 && a.stun <= 0) for (const g of this.gems) if (g.on && g.who < 0 && g.wait <= 0 && a.bag.length < 3 && Math.hypot(g.m.position.x - a.pos.x, g.m.position.z - a.pos.z) < 0.95) { g.who = i; a.bag.push(g); sfx.count(true); }
      if (a.bag.length && Math.abs(a.pos.x - this.home(i)) < NEAR && Math.abs(a.pos.z) < NEAR) { const n = a.bag.length; a.bag.forEach(g => { g.on = false; g.who = -1; g.m.visible = false; }); a.bag = []; this.score[i] += n; this.o.hud.points(i, this.score[i]); this.o.hud.pop(V(this.home(i), 2, 0), '+' + n, 'heal'); sfx.heal(); this.fx.burst(V(this.home(i), 0.9, 0), 'electric', { n: 10 + n * 6, speed: 3 }); }
      // standing at the other chest takes one gem after the other out of it
      const j = 1 - i, there = Math.abs(a.pos.x - this.home(j)) < NEAR && Math.abs(a.pos.z) < NEAR && a.bag.length < 3 && this.score[j] > 0 && a.stun <= 0; a.thief = there ? a.thief + dt : 0;
      if (a.thief > 0.9) { a.thief = 0; const g = this.drop(a.pos.x, a.pos.z); if (g) { g.who = i; a.bag.push(g); this.score[j]--; this.o.hud.points(j, this.score[j]); this.o.hud.pop(V(this.home(j), 2, 0), t('Stolen!'), 'crit'); sfx.down(); } }
    });
    const [a, b] = this.a, v = bump(a, b, 0.5); if (v > 0) for (const [p, q] of [[a, b], [b, a]]) if (p.dash > 0 && q.stun <= 0) { p.dash = 0; q.stun = 0.8; q.rig.play('hit'); q.rig.hurtFlash(); q.vel.addScaledVector(q.pos.clone().sub(p.pos).setY(0).normalize(), 6); sfx.hit(0.6); this.kick(0.2); q.bag.forEach(g => { g.who = -1; g.wait = 0.6; g.vel.set(rnd(-4, 4), 6, rnd(-4, 4)); }); q.bag = []; }
    if (this.left <= 0) { const [x, y] = this.score; this.finish(x === y ? -1 : x > y ? 0 : 1); }
  }
  update(dt) {
    this.gems.forEach((g, k) => { if (!g.on) return; g.m.rotation.y += dt * 2; if (g.who >= 0) { const a = this.a[g.who], n = a.bag.indexOf(g); g.m.position.lerp(V(a.pos.x, a.pos.y + 2.15 + n * 0.55, a.pos.z), 1 - Math.exp(-16 * dt)); } else if (!g.vel.y) g.m.position.y = 0.6 + Math.sin(this.t * 3 + k) * 0.08; });
    this.a.forEach(a => { a.rig.pose.lift = a.bag?.length ? 0.9 : 0; });
  }
  think(i, dt) {
    const a = this.a[i], b = this.a[1 - i], free = this.gems.filter(g => g.on && g.who < 0 && g.wait <= 0), d = g => Math.hypot(g.m.position.x - a.pos.x, g.m.position.z - a.pos.z), near = free.sort((x, y) => d(x) - d(y))[0], full = a.bag.length === 3 || (a.bag.length && this.left < 7) || (a.bag.length === 2 && (!near || d(near) > 3));
    const p = a.plan; if (!p || (p.t -= dt) < 0) a.plan = { t: rnd(1.5, 3), chase: b.bag.length > 1 && Math.random() < 0.45, steal: !a.bag.length && this.score[1 - i] > this.score[i] && Math.random() < 0.3 };
    const go = full ? [this.home(i), 0] : a.plan.chase && b.bag.length ? [b.pos.x, b.pos.z] : a.plan.steal ? [this.home(1 - i), 0] : near ? [near.m.position.x, near.m.position.z] : [0, 0], ang = Math.abs(Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z) - a.face);
    return { ...toward(a, go[0], go[1], 0.15), hit: a.rest <= -0.5 && b.bag.length > 0 && a.pos.distanceTo(b.pos) < 2.4 && ang < 0.5 && Math.random() < 0.06 };
  }
}
