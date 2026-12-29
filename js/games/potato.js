// Hot Potato: whoever holds the bomb when it goes off loses the round. Touch the other Mok to pass it on.
import { World, V, rnd, clamp, THREE, bump, toward, solid } from './world.js';
import { sfx } from '../audio.js';

const R = 7.2, POSTS = [[-3, -2.4], [3, -2.4], [-3, 2.4], [3, 2.4], [0, 0]];
export default class Potato extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12, 10); this.aim.set(0, 0.2, 0.4); this.radius = 7.4; const s = this.scene;
    for (const [x, z] of POSTS) { const m = solid(new THREE.CylinderGeometry(0.75, 0.85, 1.1, 18), '#b06a3c'), top = solid(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 18), '#e8b36a'); m.position.set(x, 0.55, z); top.position.set(x, 1.15, z); s.add(m, top); }
    const edge = new THREE.Mesh(new THREE.RingGeometry(R, R + 0.18, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 })); edge.position.y = 0.07; s.add(edge);
    const b = this.bomb = new THREE.Group(), ball = solid(new THREE.SphereGeometry(0.42, 24, 16), '#22262e', { roughness: 0.3 }); this.skin = ball.material; const cap = solid(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 12), '#6d737d'), fuse = solid(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 8), '#d8c08a'); cap.position.y = 0.45; fuse.position.set(0.05, 0.66, 0); fuse.rotation.z = -0.3; b.add(ball, cap, fuse); s.add(b);
  }
  setup() {
    this.a.forEach((a, i) => { a.place(i ? 5 : -5, 0.05, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { rest: 0, dash: 0, plan: { t: 0, side: 1 } }); });
    this.has = Math.random() < 0.5 ? 0 : 1; this.fuse = this.all = rnd(13, 21); this.safe = 0.8; this.beat = 0; this.bomb.visible = true;
  }
  step(dt) {
    this.fuse -= dt; this.safe -= dt; this.beat -= dt; const hot = 1 - this.fuse / this.all; if (this.beat < 0) { this.beat = clamp(this.fuse * 0.075, 0.09, 1); sfx.tap(); this.flash = 1; }
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt), it = this.has === i; a.rest -= dt; a.dash -= dt; a.walk(inp, dt, it ? 6.1 : 5.5, a.dash > 0 ? 3 : 12); if (inp.hit && a.rest <= 0) { a.rest = 2; a.dash = 0.28; a.vel.x += Math.sin(a.face) * 7.5; a.vel.z += Math.cos(a.face) * 7.5; sfx.whoosh(); } a.rig.pose.rx = a.dash > 0 ? 0.4 : 0; a.rig.pose.lift = it ? 1 : 0;
      for (const [x, z] of POSTS) { const dx = a.pos.x - x, dz = a.pos.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < 1.4) { a.pos.x = x + dx / d * 1.4; a.pos.z = z + dz / d * 1.4; } } const d = Math.hypot(a.pos.x, a.pos.z); if (d > R - 0.5) { a.pos.x *= (R - 0.5) / d; a.pos.z *= (R - 0.5) / d; }
    });
    if (bump(this.a[0], this.a[1], 0.4) > 0 && this.safe <= 0) { this.has = 1 - this.has; this.safe = 0.9; const b = this.a[this.has]; b.rig.play('hit'); b.rig.hurtFlash('#ffb02e'); sfx.hit(0.4); this.fx.ring(b.pos, '#ffb02e', { r: 1.8 }); const o = this.a[1 - this.has], d = o.pos.clone().sub(b.pos).setY(0).normalize(); o.vel.addScaledVector(d, 8); b.vel.multiplyScalar(0.2); }
    if (Math.random() < dt * (12 + hot * 30)) this.fx.burst(this.bomb.position.clone().add(V(0.1, 0.85, 0)), 'ember', { n: 2, speed: 1.2, size: 0.07, life: 0.35 });
    if (this.fuse <= 0) { const b = this.a[this.has]; this.fx.burst(b.pos.clone().setY(1.5), 'ember', { n: 80, speed: 8, size: 0.2 }); this.fx.ring(b.pos, '#ff7a2a', { r: 5 }); sfx.thud(2.4); sfx.cry(b.cid, 0.8); this.kick(0.7); this.bomb.visible = false; b.rig.hurtFlash('#22262e'); b.rig.play('faint'); this.finish(1 - this.has); }
  }
  update(dt) { this.flash = Math.max(0, (this.flash || 0) - dt * 5); this.skin.emissive.set('#ff2a10'); this.skin.emissiveIntensity = this.flash; const a = this.a[this.has ?? 0]; this.bomb.position.lerp(V(a.pos.x, a.pos.y + 2.25, a.pos.z), 1 - Math.exp(-18 * dt)); this.bomb.scale.setScalar(1 + this.flash * 0.18); }
  think(i, dt) {
    const a = this.a[i], b = this.a[1 - i], p = a.plan; if ((p.t -= dt) < 0) { p.t = rnd(0.5, 1.2); p.side = Math.random() < 0.5 ? 1 : -1; } let w; const d = a.pos.distanceTo(b.pos);
    if (this.has === i) w = toward(a, b.pos.x + b.vel.x * 0.25, b.pos.z + b.vel.z * 0.25, 0.05);
    else { const ax = a.pos.x - b.pos.x, az = a.pos.z - b.pos.z, l = Math.hypot(ax, az) || 1, k = Math.hypot(a.pos.x, a.pos.z) / R, away = d < 5 ? 1 : 0.2; let x = ax / l * away - a.pos.x / R * k * 1.7 - az / l * p.side * 0.7 * k, z = az / l * away - a.pos.z / R * k * 1.7 + ax / l * p.side * 0.7 * k; const m = Math.hypot(x, z) || 1; w = { x: x / m * 0.92, y: -z / m * 0.92 }; }
    for (const [x, z] of POSTS) { const dx = x - a.pos.x, dz = z - a.pos.z, q = Math.hypot(dx, dz); if (q < 2 && dx * w.x - dz * w.y > 0.3) { w = { x: (w.x - dz / q * p.side) * 0.75, y: (w.y - dx / q * p.side) * 0.75 }; } }
    return { ...w, hit: a.rest < -0.4 && (this.has === i ? d < 3 && d > 1.5 : d < 2.2) && Math.random() < 0.05 };
  }
}
