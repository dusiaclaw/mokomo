// Moki Kart: three laps on a winding road, each player with one half of the screen. The kart drives by itself; the player steers and uses what is in the boxes.
import { World, V, rnd, clamp, THREE, solid, COLORS } from './world.js';
import { CIRCUITS, N, roadOf, outline } from './circuits.js';
import { SCENES, buildScenery, crosser } from './scenery.js';
import { sfx } from '../audio.js';
import { MOKI, ELEMENTS } from '../data.js';
import { GoKart } from './karts.js';

const LAPS = 3;
const ITEMS = { boost: '🚀', peel: '🍌', ball: '⚽' };
/** The colour of the Mok's type, or of its second type, as long as it is unlike the colours of both players; otherwise gold. */
const trimFor = m => { const far = c => COLORS.every(k => { const p = new THREE.Color(k), q = new THREE.Color(c); return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b) > 0.42; }); return [m.el, m.el2].filter(e => e && e !== 'plain').map(e => ELEMENTS[e].color).find(far) || '#ffc83d'; };
export default class Kart extends World {
  constructor(stage, o) {
    super(stage, o); const id = CIRCUITS[o.track] ? o.track : 'stadium', C = this.c = CIRCUITS[id], T = SCENES[id], ROAD = this.road = C.road, s = this.scene; this.cams = [0, 1].map(() => new THREE.PerspectiveCamera(62, 1, 0.1, 300));
    const { pts, len } = roadOf(id); this.pts = pts.map(([x, z]) => V(x, 0, z)); this.len = len; this.dir = this.pts.map((p, i) => this.pts[(i + 1) % N].clone().sub(this.pts[(i + N - 1) % N]).normalize());
    let seed = 11; const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647, to = i => Math.atan2(this.dir[i].x, this.dir[i].z); // always the same scenery
    this.world = buildScenery(s, id, { luck, free: (x, z) => this.near(x, z).d - ROAD - 0.7, face: (x, z) => { const p = this.pts[this.near(x, z).i]; return Math.atan2(p.x - x, p.z - z); }, gates: n => Array.from({ length: n }, (_, k) => { const i = Math.floor((k + 0.55) / n * N), p = this.pts[i]; return [p.x, p.z, to(i), ROAD * 2 + 1.8]; }) });
    const strip = (a, b, y, color, shine = 0.95) => { const pos = [], col = [], c = new THREE.Color(); for (let i = 0; i < N; i++) { const j = (i + 1) % N, q = [[i, a], [i, b], [j, a], [j, a], [i, b], [j, b]]; for (const [k, off] of q) { const p = this.pts[k], d = this.dir[k]; pos.push(p.x + d.z * off, y, p.z - d.x * off); col.push(...c.set(color(i)).toArray()); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: shine, side: THREE.DoubleSide })); s.add(m); return m; };
    strip(ROAD, -ROAD, 0.02, i => (i % 16 < 8 ? T.road : new THREE.Color(T.road).multiplyScalar(0.95)), T.shine); strip(ROAD + 0.6, ROAD, 0.05, i => T.edge[Math.floor(i / 4) % 2]); strip(-ROAD, -ROAD - 0.6, 0.05, i => T.edge[Math.floor(i / 4) % 2]); strip(0.09, -0.09, 0.035, i => (i % 8 < 4 ? '#ffffff' : T.road));
    const line = document.createElement('canvas'); line.width = 256; line.height = 64; const g = line.getContext('2d'); for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } const lm = new THREE.Mesh(new THREE.PlaneGeometry(ROAD * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(line) })); lm.position.copy(this.pts[0]).setY(0.05); lm.rotation.y = Math.atan2(this.dir[0].x, this.dir[0].z); s.add(lm);
    const gate = new THREE.Group(); for (const k of [-1, 1]) { const m = solid(new THREE.CylinderGeometry(0.22, 0.26, 5, 10), '#ffffff'); m.position.set(k * (ROAD + 0.9), 2.5, 0); gate.add(m); } const top = solid(new THREE.BoxGeometry(ROAD * 2 + 2.4, 1, 0.3), T.gate); top.position.y = 4.8; gate.add(top); gate.position.copy(this.pts[0]); gate.rotation.y = lm.rotation.y; s.add(gate);
    this.pads = [0.14, 0.41, 0.63, 0.86].map(k => { const i = Math.floor(k * N), m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#38e0ff', transparent: true, opacity: 0.85 })), off = rnd(-2, 2), p = this.at(i, off); m.position.set(p.x, 0.06, p.z); m.rotation.y = Math.atan2(this.dir[i].x, this.dir[i].z); s.add(m); return { m, x: p.x, z: p.z }; });
    this.crossers = (C.cross?.at || []).map((k, n) => { const c = crosser(C.cross.what); s.add(c.g); return { ...c, i: Math.floor(k * N), n, off: 0 }; });
    this.boxes = [0.09, 0.3, 0.52, 0.75].flatMap(k => [-ROAD * 0.6, 0, ROAD * 0.6].map(off => { const p = this.at(Math.floor(k * N), off), m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ff9d1e', emissiveIntensity: 0.5, transparent: true, opacity: 0.88 })); m.position.set(p.x, 0.85, p.z); s.add(m); return { m, x: p.x, z: p.z, off: 0 }; }));
    this.karts = this.a.map((a, i) => { a.ring.removeFromParent(); a.ring = null; a.rig.root.scale.multiplyScalar(0.8); a.rig.steer = 0; return new GoKart(s, COLORS[i], trimFor(MOKI[a.cid]), String(i + 1)); });
    this.shade = this.a.map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false })); s.add(m); return m; });
    this.things = []; this.ui = document.createElement('div'); this.ui.className = 'race'; this.ui.innerHTML = `<div class="item p0"></div><div class="item p1"></div><svg viewBox="-60 -60 120 120" aria-hidden="true"><polygon points="${outline(id)}" fill="none" stroke="#f5e6cc" stroke-width="6" stroke-linejoin="round"/>${COLORS.map(c => `<circle r="7" fill="${c}" stroke="#1d2a30" stroke-width="2"/>`).join('')}</svg>`; o.over.append(this.ui); this.icons = this.ui.querySelectorAll('.item'); this.dots = this.ui.querySelectorAll('circle');
  }
  /** Where something that crosses the road is after `more` seconds: metres from the middle. */
  swing(c, more = 0) { return Math.sin((this.t + more) * 0.95 + c.n * 2.1) * (this.road + 2.4); }
  at(i, off = 0) { i = ((i % N) + N) % N; const p = this.pts[i], d = this.dir[i]; return { x: p.x + d.z * off, z: p.z - d.x * off }; }
  /** The nearest place on the road; from = where it was, so that a crossing road is not mistaken for it. */
  near(x, z, from) { let best = 0, d = 1e9; const test = i => { const p = this.pts[(i + N) % N], e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) { d = e; best = (i + N) % N; } }; if (from === undefined) for (let i = 0; i < N; i++) test(i); else for (let i = from - 14; i <= from + 14; i++) test(i); return { i: best, d: Math.sqrt(d) }; }
  setup() {
    this.things.forEach(q => q.m.removeFromParent()); this.things = []; this.boxes.forEach(b => { b.off = 0; b.m.visible = true; });
    this.a.forEach((a, i) => { const p = this.at(N - 7, i ? -1.8 : 1.8), d = this.dir[N - 7]; a.place(p.x, 0, p.z, Math.atan2(d.x, d.z)); Object.assign(a, { yaw: a.face, go: a.face, speed: 0, i0: N - 7, way: -7, boost: 0, spin: 0, item: null, slide: 0, look: null, plan: { t: 0, off: rnd(-1.5, 1.5), wait: 2 } }); this.give(a, null); this.o.hud.points(i, `1/${LAPS}`); });
  }
  give(a, item) { a.item = item; this.icons[a.i].textContent = item ? ITEMS[item] : ''; this.icons[a.i].classList.toggle('on', !!item); }
  crash(a) { if (a.spin > 0 || a.safe > this.t) return; a.spin = 1.1; a.boost = 0; a.safe = this.t + 2.6; a.rig.play('hit'); sfx.hit(0.7); this.fx.burst(a.pos.clone().setY(0.8), 'electric', { n: 18 }); }
  step(dt) {
    const [p, q] = this.a;
    this.a.forEach((a, i) => {
      const inp = this.input(i, dt), foe = this.a[1 - i], road = this.near(a.pos.x, a.pos.z, a.i0); let di = road.i - a.i0; if (di > N / 2) di -= N; if (di < -N / 2) di += N; a.way += di; a.i0 = road.i; const off = a.off = road.d > this.road + 0.5; a.brake = inp.y < -0.5;
      a.boost -= dt; a.spin -= dt; const behind = clamp((foe.way - a.way) / 60, -0.3, 1), top = this.c.fast * (1 + behind * 0.1) * (off ? 0.5 : 1) * (a.boost > 0 ? 1.5 : 1) * (inp.y < -0.5 ? 0.35 : 1) * (a.spin > 0 ? 0.15 : 1) * (1 - Math.abs(inp.x) * 0.06);
      a.speed += (top - a.speed) * (1 - Math.exp(-(a.boost > 0 ? 4 : a.speed > top ? 3 : 1.5) * dt)); a.slide += (inp.x - a.slide) * (1 - Math.exp(-9 * dt)); if (a.spin <= 0) a.yaw -= a.slide * dt * 2 * Math.min(1, a.speed / 6);
      const lag = Math.atan2(Math.sin(a.yaw - a.go), Math.cos(a.yaw - a.go)); a.go += this.c.grip < 1 && !off ? lag * (1 - Math.exp(-8 * this.c.grip * dt)) : lag; // on ice the kart slides on for a moment
      a.pos.x += Math.sin(a.go) * a.speed * dt; a.pos.z += Math.cos(a.go) * a.speed * dt; a.face = a.turn = a.yaw + (a.spin > 0 ? a.spin * 11.4 : 0);
      if (road.d > 15 || (a.wrong > 2.5)) { const b = this.at(road.i), d = this.dir[road.i]; a.pos.set(b.x, 0, b.z); a.yaw = a.go = Math.atan2(d.x, d.z); a.speed = 4; a.wrong = 0; this.fx.ring(a.pos, COLORS[i], { r: 2 }); }
      const d = this.dir[road.i]; a.wrong = Math.sin(a.yaw) * d.x + Math.cos(a.yaw) * d.z < -0.3 ? (a.wrong || 0) + dt : 0; if (off && Math.random() < dt * 14) this.fx.burst(a.pos.clone().setY(0.2), 'ground', { n: 3, speed: 2, size: 0.12, life: 0.5 });
      if (a.boost > 0 && Math.random() < dt * 30) this.fx.burst(V(a.pos.x - Math.sin(a.yaw) * 1.2, 0.5, a.pos.z - Math.cos(a.yaw) * 1.2), 'ember', { n: 3, speed: 1.5, size: 0.14, life: 0.4 });
      for (const c of this.crossers) if (Math.hypot(c.g.position.x - a.pos.x, c.g.position.z - a.pos.z) < c.r + 0.75) this.crash(a);
      for (const b of this.pads) if (Math.hypot(b.x - a.pos.x, b.z - a.pos.z) < 1.9 && a.boost < 0.5) { a.boost = 1; sfx.whoosh(); }
      for (const b of this.boxes) if (!b.off && Math.hypot(b.x - a.pos.x, b.z - a.pos.z) < 1.35) { b.off = 5; b.m.visible = false; this.fx.burst(V(b.x, 0.9, b.z), 'electric', { n: 12 }); sfx.up(); if (!a.item) this.give(a, ['boost', 'peel', foe.way > a.way ? 'ball' : 'boost'][Math.floor(rnd(3))]); }
      if (inp.hit && a.item && a.spin <= 0) { const it = a.item; this.give(a, null); if (it === 'boost') { a.boost = 1.7; sfx.whoosh(); sfx.up(); } else { const back = it === 'peel' ? -2 : 2.4, m = it === 'peel' ? new THREE.Group() : solid(new THREE.SphereGeometry(0.5, 18, 12), '#ff5a4a', { emissive: '#ff5a4a', emissiveIntensity: 0.4 }); if (it === 'peel') for (let k = 0; k < 4; k++) { const l = solid(new THREE.ConeGeometry(0.16, 0.85, 6).translate(0, -0.35, 0), '#ffe14a', { emissive: '#ffd000', emissiveIntensity: 0.35 }); l.rotation.set(0, k * 1.57, 1.15, 'YXZ'); l.position.y = 0.34; m.add(l); } m.position.set(a.pos.x + Math.sin(a.yaw) * back, it === 'peel' ? 0.05 : 0.55, a.pos.z + Math.cos(a.yaw) * back); this.scene.add(m); this.things.push({ m, it, who: i, i0: a.i0, t: 0 }); sfx.shoot('food'); } }
      const lap = clamp(Math.floor(Math.max(0, a.way) / N) + 1, 1, LAPS); if (lap !== a.lap) { if (a.lap && lap > a.lap) { sfx.count(true); this.o.hud.banner(''); } a.lap = lap; } this.o.hud.points(i, `${lap}/${LAPS}`);
    });
    for (const c of this.crossers) { const off = this.swing(c), d = this.dir[c.i], p = this.at(c.i, off), v = off - c.off; c.off = off; c.g.position.set(p.x, c.rolls ? c.r : Math.abs(Math.sin(this.t * 6)) * 0.12, p.z); const side = Math.atan2(d.z * Math.sign(v || 1), -d.x * Math.sign(v || 1)); if (c.rolls) { c.g.rotation.y = Math.atan2(d.x, d.z); c.g.children[0].rotation.z -= v / c.r; } else c.g.rotation.y = side; }
    const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 0.1; if (d < 1.7) { const k = (1.7 - d) / 2 / d; p.pos.x -= dx * k; p.pos.z -= dz * k; q.pos.x += dx * k; q.pos.z += dz * k; for (const [m, n] of [[p, q], [q, p]]) if (m.boost > 0.2) this.crash(n); }
    for (const s of this.things) {
      s.t += dt; if (s.it === 'ball') { const foe = this.a[1 - s.who], close = Math.hypot(foe.pos.x - s.m.position.x, foe.pos.z - s.m.position.z) < 9, w = close ? foe.pos : this.at(s.i0 + 5), ax = w.x - s.m.position.x, az = w.z - s.m.position.z, l = Math.hypot(ax, az) || 1; s.m.position.x += ax / l * 29 * dt; s.m.position.z += az / l * 29 * dt; s.m.rotation.x += dt * 14; s.i0 = this.near(s.m.position.x, s.m.position.z, s.i0).i; if (s.t > 7) s.done = true; }
      for (const a of this.a) if ((a.i !== s.who || (s.it === 'peel' && s.t > 1.2)) && Math.hypot(a.pos.x - s.m.position.x, a.pos.z - s.m.position.z) < 1.25) { s.done = true; this.crash(a); this.o.hud.banner(''); } if (s.done) s.m.removeFromParent();
    } this.things = this.things.filter(s => !s.done);
    this.boxes.forEach(b => { if (b.off) { b.off -= dt; if (b.off <= 0) { b.off = 0; b.m.visible = true; } } });
    for (const a of this.a) if (a.way >= LAPS * N) return this.finish(a.i);
  }
  update(dt) {
    this.world(this.t);
    this.boxes.forEach((b, i) => { b.m.rotation.y += dt * 1.6; b.m.position.y = 0.9 + Math.sin(this.t * 3 + i) * 0.1; }); this.pads.forEach(p => { p.m.material.opacity = 0.6 + Math.sin(this.t * 9) * 0.3; });
    this.a.forEach((a, i) => { const k = this.karts[i]; k.root.position.copy(a.pos); k.root.rotation.y = a.turn; k.drive({ speed: this.live ? a.speed : 0, slide: a.slide, boost: a.boost, brake: a.brake, rough: a.off ? 1 : 0 }, this.t, dt); a.rig.steer = k.steer; a.moving = 0; const o = a.rig.pose; o.y = 0.42 / a.scale + k.body.position.y; o.z = -0.16 / a.scale; o.rz = k.steer * 0.1; this.shade[i].position.set(a.pos.x, 0.07, a.pos.z); this.dots[i].setAttribute('cx', a.pos.x.toFixed(1)); this.dots[i].setAttribute('cy', a.pos.z.toFixed(1)); });
  }
  close() { this.karts.forEach(k => k.dispose()); }
  views(w, h) {
    const ns = this.seat === 'ns', tall = ns || w < h, W = tall ? w : Math.floor(w / 2), H = tall ? Math.floor(h / 2) : h;
    return this.cams.map((c, i) => { const a = this.a[i], yaw = a.yaw ?? a.face; a.look = a.look === null || a.look === undefined ? yaw : a.look + Math.atan2(Math.sin(yaw - a.look), Math.cos(yaw - a.look)) * 0.12; a.wide = (a.wide || 0) + ((a.boost > 0 ? 9 : 0) - (a.wide || 0)) * 0.1; c.fov = 60 + a.wide; c.aspect = W / H; c.up.set(0, ns && i ? -1 : 1, 0); c.position.set(a.pos.x - Math.sin(a.look) * 6.4, 3.5, a.pos.z - Math.cos(a.look) * 6.4); c.lookAt(a.pos.x + Math.sin(a.look) * 5, 0.9, a.pos.z + Math.cos(a.look) * 5); return { cam: c, x: tall ? 0 : i * W, y: tall ? (ns ? i : 1 - i) * H : 0, w: W, h: H }; });
  }
  ending(w) { const a = this.a[w]; if (a) this.fx.burst(a.pos.clone().setY(2), 'heart', { n: 40, speed: 5 }); }
  think(i, dt) {
    const a = this.a[i], p = a.plan; if ((p.t -= dt) < 0) { p.t = rnd(1, 2.4); p.off = rnd(-0.55, 0.55) * this.road; } const peel = this.things.find(s => s.it === 'peel' && Math.hypot(s.m.position.x - a.pos.x, s.m.position.z - a.pos.z) < 9 && Math.random() < 0.9), step = this.len / N, c = this.crossers.find(c => { const n = (c.i - a.i0 + N) % N; return n > 1 && n < 30; }), aim = c ? -Math.sign(this.swing(c, (c.i - a.i0 + N) % N * step / Math.max(6, a.speed))) * this.road * 0.62 : peel ? p.off + 2 : p.off, w = this.at(a.i0 + Math.round((c ? 8 : 9.5) / step), aim), to = Math.atan2(w.x - a.pos.x, w.z - a.pos.z), off = Math.atan2(Math.sin(to - a.yaw), Math.cos(to - a.yaw));
    if (a.item && !p.has) { p.has = true; p.wait = rnd(0.8, 3); } p.wait -= dt; const use = a.item && p.wait < 0; if (use) p.has = false; return { x: clamp(-off * 2.6, -1, 1), y: 0, hit: use };
  }
}
