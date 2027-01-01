// Tower Climb: two equal towers side by side, each player has one half of the screen. Lava rises below.
import { World, V, rnd, clamp, THREE, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';

const COL = 14, TOP = 42, WIDE = 3.4, G = 24, JUMP = 9.6; // distance of the towers from the middle
export default class Tower extends World {
  constructor(stage, o) {
    super(stage, o); this.fov = 44; this.cams = [0, 1].map(() => new THREE.PerspectiveCamera(this.fov, 1, 0.1, 260)); this.stuff = new THREE.Group(); this.scene.add(this.stuff); this.scene.fog = null;
    this.lava = new THREE.Mesh(new THREE.PlaneGeometry(120, 60, 60, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff6a1a', vertexColors: true })); const n = this.lava.geometry.attributes.position.count, c = new Float32Array(n * 3), q = new THREE.Color(); for (let i = 0; i < n; i++) c.set(q.set(['#ffd35a', '#ff9a2e', '#ff6a1a', '#e8430f'][Math.floor(rnd(4))]).toArray(), i * 3); this.lava.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.lava.material.color.set('#fff'); this.scene.add(this.lava);
    for (const s of [-1, 1]) for (let y = -2; y < TOP + 4; y += 2.2) { const m = solid(new THREE.CylinderGeometry(rnd(3.1, 3.4), rnd(3.1, 3.4), 2.16, 11), ['#6d5a58', '#7c6763', '#5f4f50'][Math.floor(rnd(3))], { flatShading: true }); m.position.set(s * COL, y, -4.6); m.rotation.y = rnd(3); this.scene.add(m); }
    const glow = this.glow = new THREE.PointLight('#ff7a2a', 60, 26, 1.4); this.scene.add(glow);
    for (const s of [-1, 1]) { const l = new THREE.DirectionalLight('#fff0dc', 1.6); l.position.set(s * COL + 4, 60, 30); l.target.position.set(s * COL, 20, 0); this.scene.add(l, l.target); }
  }
  setup() {
    this.stuff.clear(); this.steps = []; let x = 0, y = 0.2; this.steps.push({ x: 0, y, w: 6.4, kind: 'rock' });
    while (y < TOP - 2) { y += rnd(1.45, 1.75); const far = rnd(1.1, 2.6) * (Math.random() < 0.5 ? -1 : 1); x = Math.abs(x + far) > WIDE ? x - far : x + far; x = clamp(x, -WIDE, WIDE); const r = Math.random(), kind = y < 6 ? 'rock' : r < 0.13 ? 'spring' : r < 0.33 ? 'move' : r < 0.5 ? 'weak' : 'rock'; this.steps.push({ x, y, w: Math.max(1.35, 2.5 - y * 0.022) * (kind === 'move' ? 1.1 : 1), kind, k: rnd(6) }); }
    this.steps.push({ x: 0, y: TOP, w: 6.4, kind: 'top' });
    const tint = { rock: '#c9b18f', move: '#5fb3e6', weak: '#d98a62', spring: '#6fd65c', top: '#ffd76a' };
    this.boards = [-1, 1].map(s => this.steps.map(p => { const m = solid(new THREE.BoxGeometry(p.w, 0.36, 1.7), tint[p.kind], p.kind === 'spring' ? { emissive: '#2f9e2a', emissiveIntensity: 0.4 } : {}); m.position.set(s * COL + p.x, p.y - 0.18, 0); this.stuff.add(m); return { m, t: -1, gone: 0 }; }));
    for (const s of [-1, 1]) { const pole = solid(new THREE.CylinderGeometry(0.06, 0.06, 2.6), '#ffffff'), flag = solid(new THREE.BoxGeometry(1.2, 0.7, 0.05), '#f0542f', { emissive: '#f0542f', emissiveIntensity: 0.3 }); pole.position.set(s * COL + 2.2, TOP + 1.3, 0); flag.position.set(s * COL + 1.55, TOP + 2.2, 0); this.stuff.add(pole, flag); }
    this.hot = -3.5; this.clock = 0; this.a.forEach((a, i) => { a.place((i ? 1 : -1) * COL, 0.2, 0, 0); Object.assign(a, { x: 0, vx: 0, vy: 0, ground: true, on: 0, late: 0, soon: 0, seen: 1.5, plan: { t: 0, wait: 0 } }); });
  }
  where(k) { const p = this.steps[k]; return p.kind === 'move' ? clamp(p.x + Math.sin(this.clock * 1.1 + p.k) * 1.1, -WIDE - 0.4, WIDE + 0.4) : p.x; }
  step(dt) {
    this.clock += dt; this.hot += dt * Math.min(1.5, 0.35 + this.clock * 0.017); const far = Math.min(...this.a.map(a => a.pos.y)); if (this.hot < far - 13) this.hot = far - 13;
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt), jump = inp.hit || inp.act || inp.y > 0.6; a.vx += (inp.x * 5.2 - a.vx) * (1 - Math.exp(-(a.ground ? 14 : 8) * dt)); a.late = a.ground ? 0.1 : a.late - dt; a.soon = jump && !a.was ? 0.13 : a.soon - dt; a.was = jump;
      if (a.soon > 0 && a.late > 0) { a.vy = JUMP; a.soon = a.late = 0; a.ground = false; sfx.whoosh(); } if (!jump && a.vy > 4) a.vy -= 18 * dt; // a short press is a small jump
      const old = a.pos.y; a.vy = Math.max(-16, a.vy - G * dt); a.x = clamp(a.x + a.vx * dt, -5, 5); let y = old + a.vy * dt; a.ground = false;
      if (a.vy <= 0) for (let k = 0; k < this.steps.length; k++) { const p = this.steps[k], b = this.boards[i][k]; if (b.gone > 0 || p.y > old + 0.02 || p.y < y) continue; if (Math.abs(a.x - this.where(k)) > p.w / 2 + 0.28) continue; y = p.y; if (a.vy < -6) sfx.tap(); a.vy = 0; a.ground = true; a.on = k; a.floor = y; if (p.kind === 'move') a.x += this.where(k) - (this.clock > dt ? p.x + Math.sin((this.clock - dt) * 1.1 + p.k) * 1.1 : this.where(k)); if (p.kind === 'spring') { a.vy = JUMP * 1.5; a.ground = false; sfx.up(); this.fx.ring(V(a.pos.x, 0, 0), '#6fd65c', { r: 1.3, y: p.y + 0.1 }); } if (p.kind === 'weak' && b.t < 0) b.t = 0; break; }
      a.pos.set((i ? 1 : -1) * COL + a.x, y, 0.1); if (Math.abs(inp.x) > 0.2) a.face = Math.sign(inp.x) * 1.15; else a.face *= 0.9; a.moving = a.ground ? Math.abs(inp.x) : 0; a.rig.pose.lift = a.ground ? 0 : 0.9; a.rig.pose.sy = a.ground ? 1 : 1 + clamp(a.vy * 0.018, -0.1, 0.17); a.ring.visible = a.ground;
      this.o.hud.points(i, Math.max(0, Math.round(y)) + ' m');
      this.boards[i].forEach((b, k) => { if (b.t >= 0) { b.t += dt; if (b.t > 0.75 && !b.gone) { b.gone = 3; sfx.no(); } } if (b.gone > 0) { b.gone -= dt; if (b.gone <= 0) { b.gone = 0; b.t = -1; } } b.m.visible = b.gone <= 0; b.m.position.x = (i ? 1 : -1) * COL + this.where(k) + (b.t >= 0 ? Math.sin(b.t * 50) * 0.05 : 0); });
    });
    const [a, b] = this.a, up = p => p.ground && p.on === this.steps.length - 1; if (up(a) || up(b)) { for (const p of this.a) if (up(p)) this.fx.burst(p.pos.clone().add(V(0, 2, 0)), 'electric', { n: 40, speed: 5 }); return this.finish(up(a) && up(b) ? -1 : up(a) ? 0 : 1); }
    const burnt = this.a.filter(p => p.pos.y < this.hot + 0.1); if (burnt.length) { burnt.forEach(p => { this.fx.burst(p.pos.clone(), 'ember', { n: 40, speed: 5 }); p.rig.root.visible = false; sfx.burn(); sfx.cry(p.cid, 1.5); }); this.finish(burnt.length > 1 ? -1 : 1 - burnt[0].i); }
  }
  update(dt) { this.lava.position.y = this.hot + Math.sin(this.t * 2) * 0.06; const p = this.lava.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.9 + this.t * 2) * 0.12 + Math.cos(p.getZ(i) * 1.1 + this.t * 1.6) * 0.12); p.needsUpdate = true; this.glow.position.set(Math.sin(this.t) > 0 ? COL : -COL, this.hot + 1.5, 3); this.a.forEach(a => { a.seen += (a.pos.y + 1.6 - a.seen) * (1 - Math.exp(-6 * dt)); }); }
  views(w, h) { const ns = this.seat === 'ns', W = ns ? w : Math.floor(w / 2), H = ns ? Math.floor(h / 2) : h; return this.cams.map((c, i) => { c.fov = this.fov; c.aspect = W / H; c.up.set(0, ns && i ? -1 : 1, 0); /* the player at the north end sees it turned round */ const far = Math.max(12.5, 4.6 / (Math.tan(this.fov * Math.PI / 360) * c.aspect)); c.near = far > 20 ? far - 9 : 0.1; c.position.set((i ? 1 : -1) * COL, this.a[i].seen + 1.8, far); c.lookAt((i ? 1 : -1) * COL, this.a[i].seen + 0.4, 0); return { cam: c, x: ns ? 0 : i * W, y: ns ? i * H : 0, w: W, h: H }; }); }
  think(i, dt) {
    const a = this.a[i], p = a.plan, last = this.steps.length - 1; if (a.ground && p.on !== a.on) { p.on = a.on; p.wait = rnd(0.06, 0.4); } p.wait -= dt; let k = Math.min(last, (a.ground ? a.on : p.on ?? 0) + 1); while (k > 0 && k < last && this.boards[i][k].gone > 0.3 && this.boards[i][k - 1].gone <= 0) return { x: 0, y: 0 };
    while (k < last && a.pos.y > this.steps[k].y + 0.8 && a.vy > 2) k++; // thrown high by a spring
    const goal = this.where(k), here = this.where(a.on), room = this.steps[a.on].w / 2, dx = goal - a.x; if (!a.ground) return { x: Math.abs(dx) < 0.2 ? 0 : Math.sign(dx), y: 0, act: a.vy > 0 };
    const near = clamp(goal, here - room + 0.15, here + room - 0.15), go = near - a.x; if (p.wait > 0) return { x: 0, y: 0 }; if (Math.abs(dx) < 2.3 || Math.abs(go) < 0.2) return { x: Math.sign(dx) * (Math.abs(dx) > 0.3 ? 1 : 0), y: 0, act: true, hit: true }; return { x: Math.sign(go), y: 0 };
  }
}
