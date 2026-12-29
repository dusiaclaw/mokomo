// Boss Buddies: both players together against one giant Mok.
import { World, Actor, V, rnd, clamp, THREE, bump, toward, COLORS } from './world.js';
import { MOKI } from '../data.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const R = 8, HP = 170, HEARTS = 4;
export default class Boss extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 11.5, 12); this.aim.set(0, 0.8, 0.6); this.radius = 8; this.zones = []; this.shots = [];
    const ids = o.pool.filter(id => !o.cids.includes(id)), cid = ids[Math.floor(rnd(ids.length))] || o.pool[0]; this.b = new Actor(this, cid, 2, 4.4); this.b.r = 1.7; this.a.push(this.b);
    this.starGeo = new THREE.OctahedronGeometry(0.24, 0); this.starMat = [0, 1].map(i => new THREE.MeshBasicMaterial({ color: COLORS[i] }));
    this.bar = document.createElement('div'); this.bar.className = 'giant'; this.bar.innerHTML = `<b>${MOKI[cid].name}</b><div class="meter"><i></i></div>`; o.over.append(this.bar);
    this.stars = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(this.starGeo, new THREE.MeshBasicMaterial({ color: '#ffd76a' })); m.position.set(Math.cos(i * 1.257) * 1.3, 0, Math.sin(i * 1.257) * 1.3); this.stars.add(m); } this.scene.add(this.stars);
  }
  setup() {
    this.zones.forEach(z => z.g.removeFromParent()); this.shots.forEach(s => s.m.removeFromParent()); this.zones = []; this.shots = []; this.hp = HP; this.mode = 'rest'; this.wait = 1.6; this.turnNo = 0;
    this.b.place(0, 0.05, -3.6, 0); this.a.slice(0, 2).forEach((a, i) => { a.place(i ? 2.4 : -2.4, 0.05, 4, Math.PI); Object.assign(a, { hearts: HEARTS, safe: 0, stun: 0, rest: 0, out: false, wake: 0, plan: { side: i ? 1 : -1, t: 0 } }); this.hearts(a); });
  }
  hearts(a) { this.o.hud.points(a.i, '♥'.repeat(a.hearts) || '…'); }
  /** A place that explodes after `wait` seconds: a circle, or a lane from the boss (long, angle). */
  zone(x, z, r, wait, lane) {
    const g = new THREE.Group(), geo = () => (lane ? new THREE.PlaneGeometry(r * 2, lane.long).rotateX(-Math.PI / 2).translate(0, 0, lane.long / 2) : new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2));
    const base = new THREE.Mesh(geo(), new THREE.MeshBasicMaterial({ color: '#ff3b20', transparent: true, opacity: 0.32, depthWrite: false })), grow = new THREE.Mesh(geo(), new THREE.MeshBasicMaterial({ color: '#ff3b20', transparent: true, opacity: 0.5, depthWrite: false })); grow.position.y = 0.01; g.add(base, grow); g.position.set(x, 0.09, z); if (lane) g.rotation.y = lane.a; this.scene.add(g);
    this.zones.push({ g, grow, x, z, r, t: 0, wait, lane });
  }
  inside(q, p, more = 0) { if (!q.lane) return Math.hypot(p.x - q.x, p.z - q.z) < q.r + more; const dx = p.x - q.x, dz = p.z - q.z, s = Math.sin(q.lane.a), c = Math.cos(q.lane.a), along = dx * s + dz * c, off = Math.abs(dx * c - dz * s); return along > -more && along < q.lane.long + more && off < q.r + more; }
  hurt(a) { if (a.safe > 0 || a.out) return; a.hearts--; a.safe = 1.5; a.stun = 0.4; a.rig.hurtFlash('#ff5a3a'); a.rig.play('hit'); sfx.hit(0.8); this.kick(0.3); if (a.hearts <= 0) { a.out = true; a.wake = 0; sfx.cry(a.cid, 0.6); } this.hearts(a); }
  step(dt) {
    const us = this.a.slice(0, 2), b = this.b, wild = this.hp < HP * 0.45;
    us.forEach((a, i) => {
      a.safe -= dt; a.stun -= dt; a.rest -= dt; const p = a.rig.pose; if (a.out) { a.moving = 0; p.rz = 1.4; p.y = 0.3; const f = us[1 - i]; a.wake = !f.out && f.pos.distanceTo(a.pos) < 1.7 ? a.wake + dt : Math.max(0, a.wake - dt); if (a.wake > 1.8) { a.out = false; a.hearts = 2; a.safe = 2; p.rz = 0; p.y = 0; this.hearts(a); sfx.heal(); this.fx.aura?.(a.pos, 'heal'); } return; }
      const inp = a.stun > 0 ? { x: 0, y: 0 } : this.input(i, dt); a.walk(inp, dt, 5.6); const d = Math.hypot(a.pos.x, a.pos.z); if (d > R - 0.5) { a.pos.x *= (R - 0.5) / d; a.pos.z *= (R - 0.5) / d; }
      const bx = a.pos.x - b.pos.x, bz = a.pos.z - b.pos.z, bd = Math.hypot(bx, bz) || 1; if (bd < 2.2) { a.pos.x = b.pos.x + bx / bd * 2.2; a.pos.z = b.pos.z + bz / bd * 2.2; if (this.mode === 'dash') this.hurt(a); }
      if (inp.act && a.rest <= 0) { a.rest = 0.42; const m = new THREE.Mesh(this.starGeo, this.starMat[i]); m.position.set(a.pos.x, 1.1, a.pos.z); this.scene.add(m); this.shots.push({ m, t: 0 }); if (!inp.x && !inp.y) a.face = Math.atan2(-bx, -bz); sfx.tap(); }
      a.rig.root.visible = a.safe <= 0 || Math.floor(a.safe * 12) % 2 === 0;
    }); bump(us[0], us[1], 0.3);
    for (const s of this.shots) { const to = V(b.pos.x, 2, b.pos.z).sub(s.m.position), d = to.length(); s.m.position.addScaledVector(to, Math.min(1, 15 * dt / d)); s.m.rotation.x += dt * 12; if (d < 1.2) { s.done = true; s.m.removeFromParent(); this.hp -= this.mode === 'dizzy' ? 2 : 1; if (Math.random() < 0.35) this.fx.burst(s.m.position.clone(), 'electric', { n: 6, speed: 2.5, size: 0.1 }); b.rig.hurtFlash(this.mode === 'dizzy' ? '#ffe08a' : '#ffffff'); b.rig.flash = 0.35; } } this.shots = this.shots.filter(s => !s.done);
    for (const z of this.zones) { z.t += dt; const u = Math.min(1, z.t / z.wait); z.lane ? z.grow.scale.set(u, 1, 1) : z.grow.scale.setScalar(u); if (z.t >= z.wait) { z.done = true; z.g.removeFromParent(); if (!z.lane) { us.forEach(a => { if (this.inside(z, a.pos, 0.15)) this.hurt(a); }); this.fx.burst(V(z.x, 0.4, z.z), 'ember', { n: 20, speed: 4.5 }); sfx.thud(1.1); this.kick(0.16); } } } this.zones = this.zones.filter(z => !z.done);
    // what the giant does
    this.wait -= dt; const alive = us.filter(a => !a.out), prey = alive[Math.floor(rnd(alive.length))];
    if (this.mode === 'dash') { const v = 17 * dt; b.pos.x += Math.sin(b.face) * v; b.pos.z += Math.cos(b.face) * v; this.run -= v; b.moving = 1; if (this.run <= 0) { this.mode = 'dizzy'; this.wait = 2.9; b.moving = 0; sfx.thud(2); this.kick(0.5); b.rig.play('hit'); } }
    else if (this.wait <= 0 && prey) {
      if (this.mode === 'aim') { this.mode = 'dash'; b.rig.play('aura', { dur: 0.6 }); sfx.whoosh(); }
      else {
        this.turnNo++; const quick = wild ? 0.75 : 1;
        if (this.turnNo % 3 === 0) { const a = Math.atan2(prey.pos.x - b.pos.x, prey.pos.z - b.pos.z), s = Math.sin(a), c = Math.cos(a), k = b.pos.x * s + b.pos.z * c, long = -k + Math.sqrt(Math.max(1, k * k - b.pos.lengthSq() + (R - 1.6) ** 2)); b.face = a; this.zone(b.pos.x, b.pos.z, 1.9, 1.15 * quick, { a, long: long + 1 }); this.run = long; this.mode = 'aim'; this.wait = 1.15 * quick; sfx.cry(b.cid, 0.5); }
        else if (this.turnNo % 3 === 1) { this.mode = 'rest'; alive.forEach(a => this.zone(a.pos.x, a.pos.z, 1.8, 1.05 * quick)); this.again = wild ? 2 : 1; this.wait = 0.9 * quick; this.mode = 'stomp'; b.rig.play('aura', { dur: 0.9 }); }
        else { for (let i = 0; i < (wild ? 11 : 8); i++) { const a = rnd(6.28), d = Math.sqrt(rnd()) * (R - 1); this.zone(Math.cos(a) * d, Math.sin(a) * d, 1.35, rnd(1.2, 2) * quick); } this.mode = 'rest'; this.wait = 2.5 * quick; b.rig.play('cast'); sfx.charge('drake'); }
        if (this.mode === 'stomp' && this.again-- <= 0) this.mode = 'rest'; else if (this.mode === 'stomp') { this.turnNo--; if (this.again < 0) { this.turnNo++; this.mode = 'rest'; this.wait = 1.5; } }
      }
    }
    if (this.mode === 'rest' && prey) { const d = Math.atan2(prey.pos.x - b.pos.x, prey.pos.z - b.pos.z); b.face = d; }
    this.bar.querySelector('i').style.width = clamp(this.hp / HP, 0, 1) * 100 + '%';
    if (this.hp <= 0) { sfx.cry(b.cid, 0.5); b.rig.play('faint'); this.kick(0.6); this.zones.forEach(z => z.g.removeFromParent()); this.zones = []; return this.finish(0); } if (!alive.length) return this.finish(1);
  }
  update(dt) { this.stars.visible = this.live && this.mode === 'dizzy'; this.stars.position.set(this.b.pos.x, 4.8, this.b.pos.z); this.stars.rotation.y += dt * 4; this.b.rig.pose.rz = this.mode === 'dizzy' && this.live ? Math.sin(this.t * 6) * 0.14 : 0; if (!this.live) this.a.slice(0, 2).forEach(a => { a.rig.root.visible = true; }); }
  summary(w) { return w ? t('The giant was stronger. Try again!') : t('{0} is beaten.', MOKI[this.b.cid].name); }
  think(i, dt) {
    const a = this.a[i], f = this.a[1 - i], p = a.plan, bad = this.zones.find(z => this.inside(z, a.pos, 0.7)); if ((p.t -= dt) < 0) { p.t = rnd(1.5, 3); p.side = Math.random() < 0.3 ? -p.side : p.side; p.sleepy = rnd(0.1, 0.45); }
    if (bad && bad.t > p.sleepy) { if (bad.lane) { const s = Math.sin(bad.lane.a), c = Math.cos(bad.lane.a), off = (a.pos.x - bad.x) * c - (a.pos.z - bad.z) * s, k = off >= 0 ? 1 : -1; return { x: c * k, y: s * k, act: true }; } const dx = a.pos.x - bad.x || 0.1, dz = a.pos.z - bad.z || 0.1, d = Math.hypot(dx, dz), l = Math.hypot(a.pos.x, a.pos.z) > R - 1.6 ? 1 : 0, x = dx / d - l * a.pos.x / R, z = dz / d - l * a.pos.z / R, m = Math.hypot(x, z) || 1; return { x: x / m, y: -z / m, act: true }; }
    if (f.out) return { ...toward(a, f.pos.x, f.pos.z, 1.1), act: true };
    const g = Math.atan2(a.pos.x - this.b.pos.x, a.pos.z - this.b.pos.z) + p.side * 0.5, x = this.b.pos.x + Math.sin(g) * 5.2, z = this.b.pos.z + Math.cos(g) * 5.2, l = Math.hypot(x, z), k = l > R - 1.4 ? (R - 1.4) / l : 1, w = toward(a, x * k, z * k, 0.5); return { x: w.x * 0.8, y: w.y * 0.8, act: true };
  }
}
