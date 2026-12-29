// Egg Guard: both players together keep the grumpy blobs away from a big egg until it hatches.
import { World, Actor, V, rnd, clamp, THREE, bump, toward, solid } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';
import { MOKI } from '../data.js';

const R = 7.6, TIME = 70, SHELL = 6;
export default class Egg extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12, 11); this.aim.set(0, 0.4, 0.4); this.radius = 7.7; const s = this.scene; this.blobs = [];
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 46; i++) { g.fillStyle = ['#7cc6ff', '#ff9aa8', '#ffd76a', '#9ade8a'][i % 4]; g.beginPath(); g.arc(rnd(512), rnd(256), rnd(8, 22), 0, 7); g.fill(); } const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    this.egg = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), new THREE.MeshStandardMaterial({ map, roughness: 0.5 })); this.egg.castShadow = true; s.add(this.egg); const nest = solid(new THREE.TorusGeometry(1.15, 0.34, 8, 26).rotateX(Math.PI / 2), '#a5793f', { flatShading: true }); nest.position.y = 0.25; s.add(nest);
    const ids = o.pool.filter(id => !o.cids.includes(id)); this.baby = new Actor(this, ids[Math.floor(rnd(ids.length))] || o.pool[0], 2, 1.2); this.a.push(this.baby);
    this.body = new THREE.SphereGeometry(0.55, 18, 12); this.eyeGeo = new THREE.SphereGeometry(0.13, 10, 8);
    this.bar = document.createElement('div'); this.bar.className = 'giant good'; this.bar.innerHTML = `<b>${t('Egg')}</b><div class="meter"><i></i></div>`; o.over.append(this.bar);
  }
  setup() {
    this.blobs.forEach(b => b.g.removeFromParent()); this.blobs = []; this.left = TIME; this.shell = SHELL; this.next = 0.8; this.score = [0, 0]; this.egg.visible = true; this.wob = 0;
    this.a.slice(0, 2).forEach((a, i) => { a.place(i ? 2.6 : -2.6, 0.05, 2, 0); Object.assign(a, { rest: 0, spin: 0, plan: null }); this.o.hud.points(i, 0); }); this.baby.place(0, 0.3, 0, 0); this.baby.rig.root.visible = false;
  }
  blob() { const late = 1 - this.left / TIME, big = Math.random() < 0.08 + late * 0.14, fast = !big && Math.random() < late * 0.4, g = new THREE.Group(), c = big ? '#6b2f8a' : fast ? '#d8453a' : '#4b5a78', m = solid(this.body, c, { roughness: 0.4 }); g.add(m); for (const x of [-0.2, 0.2]) { const e = solid(this.eyeGeo, '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4 }), d = solid(this.eyeGeo, '#111'); e.position.set(x, 0.18, 0.46); d.position.set(x * 0.95, 0.17, 0.55); d.scale.setScalar(0.5); g.add(e, d); } const a = rnd(6.283); g.position.set(Math.cos(a) * (R + 1), 0.55, Math.sin(a) * (R + 1)); g.scale.setScalar(big ? 1.7 : fast ? 0.8 : 1); this.scene.add(g); this.blobs.push({ g, hp: big ? 3 : 1, big, v: big ? 1.1 : fast ? 3 : 1.7, push: V(), t: rnd(6) }); }
  step(dt) {
    this.left -= dt; this.o.hud.time(this.left); const late = 1 - this.left / TIME; if ((this.next -= dt) < 0 && this.left > 3) { this.next = rnd(0.9, 1.6) * (1.25 - late * 0.75); this.blob(); }
    this.a.slice(0, 2).forEach((a, i) => {
      const inp = this.input(i, dt); a.rest -= dt; a.spin -= dt; a.walk(inp, dt, 6); const d = Math.hypot(a.pos.x, a.pos.z) || 0.1; if (d > R) { a.pos.x *= R / d; a.pos.z *= R / d; } if (d < 1.9) { a.pos.x *= 1.9 / d; a.pos.z *= 1.9 / d; }
      if (inp.hit && a.rest <= 0) { a.rest = 0.5; a.spin = 0.25; sfx.whoosh(); this.fx.ring(a.pos, '#ffffff', { r: 1.9, life: 0.3 }); for (const b of this.blobs) { const p = b.g.position, dx = p.x - a.pos.x, dz = p.z - a.pos.z, l = Math.hypot(dx, dz) || 0.1; if (l < 1.95 + (b.big ? 0.4 : 0)) { b.hp--; b.push.set(dx / l * 9, 0, dz / l * 9); sfx.hit(0.4); this.fx.burst(p.clone(), 'brawl', { n: 12 }); if (b.hp <= 0) { this.score[i] += b.big ? 3 : 1; this.o.hud.points(i, this.score[i]); } } } }
      a.rig.pose.ry = a.spin > 0 ? a.spin / 0.25 * 6.283 : 0;
    }); bump(this.a[0], this.a[1], 0.3);
    for (const b of this.blobs) { const p = b.g.position, d = Math.hypot(p.x, p.z) || 0.1; b.t += dt; if (b.hp <= 0) { b.die = (b.die || 0) + dt; b.g.scale.multiplyScalar(1 - dt * 5); b.g.rotation.y += dt * 14; } else { p.x -= p.x / d * b.v * dt; p.z -= p.z / d * b.v * dt; b.g.rotation.y = Math.atan2(-p.x, -p.z); p.y = (0.5 + Math.abs(Math.sin(b.t * 6)) * 0.35) * (b.big ? 1.7 : 1); if (d < 1.55 + (b.big ? 0.4 : 0)) { b.done = true; this.shell -= b.big ? 2 : 1; this.wob = 0.7; this.fx.burst(V(p.x, 1, p.z), 'ember', { n: 24 }); sfx.thud(1.4); this.kick(0.3); } } p.addScaledVector(b.push, dt); b.push.multiplyScalar(Math.exp(-4 * dt)); if (b.die > 0.45) b.done = true; if (b.done) b.g.removeFromParent(); } this.blobs = this.blobs.filter(b => !b.done);
    this.bar.querySelector('i').style.width = clamp(this.shell / SHELL, 0, 1) * 100 + '%'; if (this.shell <= 0) { this.blobs.forEach(b => b.g.removeFromParent()); this.blobs = []; return this.finish(1); }
    if (this.left <= 0) { this.blobs.forEach(b => b.g.removeFromParent()); this.blobs = []; this.egg.visible = false; this.baby.rig.root.visible = true; this.baby.rig.play('win'); for (const e of ['electric', 'heart']) this.fx.burst(V(0, 1.4, 0), e, { n: 50, speed: 6 }); sfx.cry(this.baby.cid, 1.9); this.finish(0); }
  }
  update(dt) { this.wob = Math.max(0, this.wob - dt); const u = this.live ? 1 - this.left / TIME : 0; this.egg.scale.set(1, 1.3, 1).multiplyScalar(1 + u * 0.12); this.egg.position.y = 1.45; this.egg.rotation.z = Math.sin(this.t * 24) * 0.12 * this.wob + Math.sin(this.t * (3 + u * 9)) * 0.05 * u; }
  summary(w) { return w ? t('The blobs got the egg. Try again!') : t('{0} has hatched!', MOKI[this.baby.cid].name); }
  think(i, dt) {
    const a = this.a[i], b = this.a[1 - i]; const all = this.blobs.filter(q => q.hp > 0).map(q => { const p = q.g.position; return [q, Math.hypot(p.x, p.z) / q.v + Math.hypot(p.x - a.pos.x, p.z - a.pos.z) * 0.35 + (Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < 2 ? 1.5 : 0)]; }).sort((x, y) => x[1] - y[1]); if (!all.length) return toward(a, i ? 2.8 : -2.8, 1.5, 0.4);
    const p = all[0][0].g.position, d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z); let w = toward(a, p.x, p.z, 0.9); if (Math.hypot(a.pos.x, a.pos.z) < 2.3 && (a.pos.x * w.x - a.pos.z * w.y) < -0.8) { const s = Math.sign(a.pos.x * p.z - a.pos.z * p.x) || 1, l = Math.hypot(a.pos.x, a.pos.z); w = { x: -a.pos.z / l * s, y: -a.pos.x / l * s }; } return { x: w.x * 0.85, y: w.y * 0.85, hit: d < 1.7 && a.rest <= 0 && Math.random() < 0.09 };
  }
}
