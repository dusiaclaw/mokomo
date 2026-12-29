// Beach Volley: seen from the side. Three touches at most, and the ball must not land on your own sand.
import { World, V, rnd, clamp, THREE, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const W = 7, NET = 2.35, R = 0.5, BODY = 0.85, G = 12, GOAL = 7;
export default class Volley extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 5.5, 14); this.aim.set(0, 2.5, 0); this.radius = 7.2; const s = this.scene;
    const sand = solid(new THREE.BoxGeometry(W * 2 + 1, 0.3, 4.4), '#f2d79a'); sand.position.y = 0; s.add(sand);
    for (const x of [-W, W]) { const l = solid(new THREE.BoxGeometry(0.12, 0.04, 4), '#ffffff'); l.position.set(x, 0.17, 0); s.add(l); }
    for (const z of [-2, 2]) { const p = solid(new THREE.CylinderGeometry(0.08, 0.08, NET + 0.2, 10), '#f0542f'); p.position.set(0, NET / 2 + 0.1, z); s.add(p); const l = solid(new THREE.BoxGeometry(W * 2, 0.04, 0.1), '#ffffff'); l.position.set(0, 0.17, z); s.add(l); }
    const pts = []; for (let i = 0; i <= 20; i++) pts.push(V(0, 0.9, -2 + i * 0.2), V(0, NET, -2 + i * 0.2)); for (let i = 0; i <= 7; i++) pts.push(V(0, 0.9 + i * (NET - 0.9) / 7, -2), V(0, 0.9 + i * (NET - 0.9) / 7, 2)); s.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffffff' })));
    const tape = solid(new THREE.BoxGeometry(0.1, 0.14, 4), '#ffffff'); tape.position.y = NET; s.add(tape);
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); ['#ffd23f', '#3fa7ff', '#ffffff', '#ff6a5e', '#ffd23f', '#3fa7ff', '#ffffff', '#ff6a5e'].forEach((k, i) => { g.fillStyle = k; g.fillRect(i * 32, 0, 32, 128); }); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18), new THREE.MeshStandardMaterial({ map, roughness: 0.6 })); this.ball.castShadow = true; s.add(this.ball); this.v = V();
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false })); s.add(this.spot);
  }
  setup() { this.score = [0, 0]; this.a.forEach((a, i) => this.o.hud.points(i, 0)); this.serve(Math.random() < 0.5 ? 0 : 1); }
  serve(who) {
    this.a.forEach((a, i) => { a.place(i ? 3.8 : -3.8, 0.15, 0, i ? -Math.PI / 2 : Math.PI / 2); Object.assign(a, { vy: 0, ground: true, touched: 0, was: false, smash: 0, off: rnd(-0.3, 0.3) }); });
    this.ball.position.set(who ? 3.6 : -3.6, 5.4, 0); this.v.set(0, 0, 0); this.touch = [0, 0]; this.pause = 0.9;
  }
  point(i) { this.score[i]++; this.o.hud.points(i, this.score[i]); this.fx.burst(this.ball.position.clone().setY(0.3), 'ground', { n: 24, speed: 3 }); sfx.thud(0.8); sfx.up(); this.a[i].rig.play('win'); if (this.score[i] >= GOAL) return this.finish(i); this.next = i; this.wait = 1.3; }
  step(dt) {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.serve(this.next); return; }
    const b = this.ball.position, v = this.v; if (this.pause > 0) this.pause -= dt; else { v.y -= G * dt; b.addScaledVector(v, dt); }
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt), side = i ? 1 : -1, up = inp.act || inp.y > 0.5; a.touched -= dt; a.smash -= dt;
      a.vel.x += (inp.x * 6.6 - a.vel.x) * (1 - Math.exp(-13 * dt)); a.pos.x += a.vel.x * dt; a.pos.x = side * clamp(a.pos.x * side, BODY * 0.8, W + 0.6);
      if (up && !a.was) { if (a.ground) { a.vy = 8.4; a.ground = false; sfx.whoosh(); } else a.smash = 0.28; } a.was = up;
      a.vy -= 21 * dt; a.pos.y += a.vy * dt; if (a.pos.y <= 0.15) { a.pos.y = 0.15; a.vy = 0; a.ground = true; }
      a.moving = a.ground ? Math.abs(inp.x) : 0; a.face = Math.abs(inp.x) > 0.2 ? Math.sign(inp.x) * 1.3 : -side * 1.1; a.rig.pose.lift = a.ground ? 0.35 : 1; a.rig.pose.rx = a.smash > 0 ? 0.5 : 0;
      const dx = b.x - a.pos.x, dy = b.y - (a.pos.y + 0.95), d = Math.hypot(dx, dy) || 0.01, reach = R + BODY + (a.smash > 0 ? 0.45 : 0);
      if (d < reach && a.touched <= 0) {
        a.touched = 0.22; this.pause = 0; this.touch[i]++; this.touch[1 - i] = 0; if (this.touch[i] > 3) { this.o.hud.pop(b.clone().setY(b.y + 1), t('Four touches!'), 'crit'); return this.point(1 - i); }
        const nx = dx / d, ny = dy / d;
        if (a.smash > 0 && b.y > NET - 0.2) { v.set(-side * 11.5, b.y > NET + 0.9 ? -3.2 : 1.2, 0); this.kick(0.2); sfx.hit(0.9); this.fx.burst(b.clone(), 'electric', { n: 18, speed: 4 }); this.o.hud.pop(b.clone(), t('Smash!')); }
        else { v.set(nx * 5.2 + a.vel.x * 0.42 - side * 1.1, Math.max(6.2, 8.3 * ny + 1.6 + Math.max(0, a.vy) * 0.25), 0); sfx.thud(0.5); this.fx.burst(b.clone(), 'ground', { n: 6, speed: 1.5, size: 0.08 }); }
        b.x = a.pos.x + nx * reach; b.y = a.pos.y + 0.95 + ny * reach;
      }
    });
    if (!this.live || this.wait > 0) return;
    if (b.y < NET && Math.abs(b.x) < R + 0.06 && b.y > 0.4) { const s = Math.sign(b.x - v.x * dt * 2) || 1; b.x = s * (R + 0.07); v.x = s * Math.abs(v.x) * 0.45; } else { const dy = b.y - NET, d = Math.hypot(b.x, dy); if (d < R && dy > 0) { const nx = b.x / d || 0.1, ny = dy / d, k = v.x * nx + v.y * ny; if (k < 0) { v.x -= 1.6 * k * nx; v.y -= 1.6 * k * ny; } b.x = nx * R; b.y = NET + ny * R; if (Math.abs(v.x) < 0.6) v.x = (Math.random() < 0.5 ? -1 : 1) * 1.2; } }
    if (Math.abs(b.x) > W + 1.2) { b.x = Math.sign(b.x) * (W + 1.2); v.x *= -0.7; } v.clampLength(0, 13.5);
    if (b.y < 0.15 + R) this.point(b.x < 0 ? 1 : 0);
  }
  update(dt) { this.ball.rotation.z -= this.v.x * dt * 1.4; this.ball.rotation.x = 0.5; this.spot.position.set(this.ball.position.x, 0.18, 0); this.spot.scale.setScalar(clamp(1.4 - this.ball.position.y * 0.12, 0.4, 1.4)); }
  think(i, dt) {
    const a = this.a[i], s = i ? 1 : -1, b = this.ball.position, v = this.v, h = b.y - 1.9, T = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * G * Math.max(0, h)))) / G, x = b.x + v.x * T, mine = x * s > -0.2 && (b.x * s > -0.5 || v.x * s > 0);
    if (!mine) { a.off = Math.random() < 0.24 ? rnd(0.9, 1.7) * (Math.random() < 0.5 ? -1 : 1) : rnd(-0.35, 0.35); return { x: clamp(s * 3.9 - a.pos.x, -1, 1) * 0.7, y: 0 }; }
    const goal = x + s * (0.38 + a.off), dx = goal - a.pos.x, near = Math.abs(b.x - a.pos.x) < 1.3, jump = near && b.y > 2.6 && b.y < 4 && v.y < 0 && (this.touch[i] > 0 || Math.abs(b.x) < 3.4);
    return { x: Math.abs(dx) < 0.12 ? 0 : clamp(dx * 2.4, -1, 1), y: 0, act: a.ground ? jump : Math.hypot(b.x - a.pos.x, b.y - a.pos.y - 0.95) < 1.9 && Math.random() < 0.12 };
  }
}
