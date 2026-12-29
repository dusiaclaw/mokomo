// Splat Paint: everything a Mok walks over gets its colour. Whoever has painted more when the time is up wins.
import { World, V, rnd, clamp, THREE, bump, fence, toward, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const PAINT = ['#1273dc', '#f03528'];
const W = 6.4, D = 4.4, NX = 64, NZ = 44, TIME = 45, PX = 48; // half sizes in metres, cells, seconds, picture points per metre
export default class Splat extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 13, 8.5); this.aim.set(0, 0, 0.4); this.radius = 6.6;
    const c = this.pic = document.createElement('canvas'); c.width = W * 2 * PX; c.height = D * 2 * PX; this.g = c.getContext('2d', { willReadFrequently: true });
    this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.generateMipmaps = false; this.map.minFilter = THREE.LinearFilter;
    const base = solid(new THREE.BoxGeometry(W * 2 + 0.5, 0.5, D * 2 + 0.5), '#8a93a3'); base.position.y = 0.05; this.scene.add(base);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.9 })); top.position.y = 0.315; top.receiveShadow = true; this.scene.add(top);
    this.can = new THREE.Group(); const body = solid(new THREE.CylinderGeometry(0.34, 0.3, 0.6, 20), '#dfe6ee', { metalness: 0.4, roughness: 0.3 }), paint = solid(new THREE.CylinderGeometry(0.29, 0.29, 0.05, 20), '#7be06a', { emissive: '#7be06a', emissiveIntensity: 0.6 }); paint.position.y = 0.3; this.can.add(body, paint); this.scene.add(this.can);
  }
  setup() {
    const g = this.g; g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, this.pic.width, this.pic.height); g.strokeStyle = '#e3ddd0'; g.lineWidth = 2; for (let x = 0; x <= W * 2; x++) { g.beginPath(); g.moveTo(x * PX, 0); g.lineTo(x * PX, D * 2 * PX); g.stroke(); } for (let y = 0; y <= D * 2; y++) { g.beginPath(); g.moveTo(0, y * PX); g.lineTo(W * 2 * PX, y * PX); g.stroke(); }
    this.map.needsUpdate = true; this.cells = new Int8Array(NX * NZ).fill(-1); this.count = [0, 0]; this.left = TIME; this.nextCan = 7; this.can.visible = false;
    this.a.forEach((a, i) => { a.place(i ? 5 : -5, 0.32, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { rest: 0, big: 0, stun: 0, plan: null }); this.splat(i, a.pos.x, 0, 1); }); this.score();
  }
  splat(i, x, z, r, drops = 0) {
    const g = this.g, px = (x + W) * PX, pz = (z + D) * PX; g.fillStyle = PAINT[i]; g.beginPath(); g.arc(px, pz, r * PX, 0, 7); g.fill();
    for (let k = 0; k < drops; k++) { const a = rnd(6.28), d = r * rnd(0.85, 1.25); g.beginPath(); g.arc(px + Math.cos(a) * d * PX, pz + Math.sin(a) * d * PX, r * PX * rnd(0.06, 0.2), 0, 7); g.fill(); }
    const cw = W * 2 / NX, ch = D * 2 / NZ; for (let cz = Math.max(0, Math.floor((z + D - r) / ch)); cz <= Math.min(NZ - 1, (z + D + r) / ch); cz++) for (let cx = Math.max(0, Math.floor((x + W - r) / cw)); cx <= Math.min(NX - 1, (x + W + r) / cw); cx++) {
      if (Math.hypot((cx + 0.5) * cw - W - x, (cz + 0.5) * ch - D - z) > r) continue; const k = cz * NX + cx, was = this.cells[k]; if (was === i) continue; if (was >= 0) this.count[was]--; this.cells[k] = i; this.count[i]++; }
    this.map.needsUpdate = true;
  }
  cell(x, z) { return this.cells[clamp(Math.floor((z + D) / (D * 2) * NZ), 0, NZ - 1) * NX + clamp(Math.floor((x + W) / (W * 2) * NX), 0, NX - 1)]; }
  score() { this.count.forEach((n, i) => this.o.hud.points(i, Math.round(100 * n / (NX * NZ)) + '%')); }
  step(dt) {
    this.left -= dt; this.o.hud.time(this.left);
    if ((this.nextCan -= dt) < 0 && !this.can.visible) { this.can.visible = true; this.can.position.set(rnd(-W + 1, W - 1), 0.7, rnd(-D + 1, D - 1)); this.fx.ring(this.can.position, '#7be06a', { r: 1.6 }); sfx.up(); }
    this.a.forEach((a, i) => {
      a.rest -= dt; a.big -= dt; a.stun -= dt; const inp = a.stun > 0 ? { x: 0, y: 0 } : this.input(i, dt), slow = this.cell(a.pos.x, a.pos.z) === 1 - i ? 0.78 : 1;
      a.walk(inp, dt, 5.6 * slow, a.stun > 0 ? 3 : 12); fence(a, W, D); const r = a.big > 0 ? 1.05 : 0.55;
      if (Math.hypot(a.pos.x - (a.lx ?? 99), a.pos.z - (a.lz ?? 99)) > 0.12) { this.splat(i, a.pos.x, a.pos.z, r, Math.random() < 0.2 ? 2 : 0); a.lx = a.pos.x; a.lz = a.pos.z; }
      if (inp.hit && a.rest <= 0) { // a big splash that also washes the other Mok away
        a.rest = 4; this.splat(i, a.pos.x, a.pos.z, 1.75, 16); this.fx.ring(a.pos, COLORS[i], { r: 2.1, y: 0.4 }); this.fx.burst(a.pos.clone().add(V(0, 0.4, 0)), i ? 'ember' : 'tide', { n: 26, speed: 4.5 }); a.rig.play('aura', { dur: 0.5 }); sfx.fall('waterfall'); this.kick(0.15);
        const b = this.a[1 - i], d = b.pos.clone().sub(a.pos).setY(0); if (d.length() < 2.3) { b.vel.addScaledVector(d.normalize(), 10); b.stun = 0.6; b.rig.play('hit'); b.rig.hurtFlash(COLORS[i]); }
      }
      a.ring.material.opacity = a.rest <= 0 ? 0.95 : 0.35;
      if (this.can.visible && a.pos.distanceTo(this.can.position) < 1.05) { this.can.visible = false; this.nextCan = rnd(7, 11); a.big = 6; this.fx.burst(this.can.position, 'bloom', { n: 20 }); this.o.hud.pop(a.pos.clone().setY(2.2), t('Big brush!')); sfx.heal(); }
    });
    bump(this.a[0], this.a[1], 0.5); this.score();
    if (this.left <= 0) { const [a, b] = this.count; this.finish(a === b ? -1 : a > b ? 0 : 1); }
  }
  update(dt) { this.can.rotation.y += dt * 2; if (this.can.visible) this.can.position.y = 0.75 + Math.sin(this.t * 4) * 0.1; this.a.forEach(a => { a.ring.material.color.set('#ffffff'); }); }
  think(i, dt) {
    const a = this.a[i], b = this.a[1 - i], p = a.plan;
    if (!p || (p.t -= dt) < 0 || Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < 0.5) { let best = 99; const n = a.plan = { t: rnd(0.8, 1.6), x: 0, z: 0 }; for (let k = 0; k < 9; k++) { const x = rnd(-W + 0.4, W - 0.4), z = rnd(-D + 0.4, D - 0.4), c = this.cell(x, z); if (c === i) continue; const v = Math.hypot(x - a.pos.x, z - a.pos.z) - (c === 1 - i ? 0.8 : 0) + rnd(1); if (v < best) { best = v; n.x = x; n.z = z; } } if (this.can.visible && Math.random() < 0.5) { n.x = this.can.position.x; n.z = this.can.position.z; } }
    return { ...toward(a, a.plan.x, a.plan.z), hit: a.rest <= -0.6 && (a.pos.distanceTo(b.pos) < 1.9 || this.cell(a.pos.x, a.pos.z) === 1 - i) && Math.random() < 0.04 };
  }
}
