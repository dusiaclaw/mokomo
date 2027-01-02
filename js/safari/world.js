// Walking around the island: the player, the Mok that comes along, the wild Moki and the camera. The stage draws it like one of the park games.
import { K } from './scale.js';
import * as THREE from 'three';
import { Actor } from '../games/world.js';
import { FX } from '../fx.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';
import { MOKI } from '../data.js';
import { makePerson } from './person.js';
import { buildLand, ground, steep, regionAt, inCrater, LADDER, SPRINGS } from './land.js';
import { pickWild, wildLevel, trainersIn, mastersIn } from './rules.js';
import { doorOf } from './temples.js';
import { MUSEUM } from './museum.js';
import { SCHOOL } from './school.js';
import { HOME, buildHome } from './house.js';
import { PORT, onPier } from './port.js';
import { ARCADE } from './arcade.js';
import { TREASURES, FOLK, RIVAL, rivalAt } from './quests.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const AIR = { meadow: ['#d3ebf2', '#8ec9ec', '#3f8fd2', '#fff3d8', 2.7], beach: ['#dff3f4', '#7fd0ee', '#2c86cf', '#fff6dc', 3], city: ['#d6eaf4', '#93c9ee', '#3f86cf', '#fff3d8', 2.7], forest: ['#cfe6d2', '#86bcc8', '#37709f', '#eaf6cf', 2.3], hollow: ['#a99fbf', '#6f6798', '#2c2650', '#d9ccff', 2], mountain: ['#eef6fb', '#b9d9f2', '#6aa3d8', '#eef6ff', 2.6], volcano: ['#c98468', '#8a5560', '#38304a', '#ffc79a', 2.4] }; // haze, sky, top of the sky, sunlight and its strength
const RUN = 6.4;
// Settings: how much is drawn. shadow: sharpness, reach: how far around the player there are shadows, haze: where the mist begins and ends, people: how far away trainers are drawn, trees: do they have shadows, hide: leave out what is behind the mist, calm: from how far away Moki move only in every second picture, shadows: 2 = new shadows only in every second picture
const DETAIL = {
  low: { shadow: 512, reach: 14, haze: [24, 72], people: 42, trees: false, hide: true, calm: 12, shadows: 2 },
  normal: { shadow: 1024, reach: 24, haze: [38, 118], people: 60, trees: true, calm: 26 },
  high: { shadow: 2048, reach: 32, haze: [55, 170], people: 95, trees: true, calm: 45 },
};

export class Safari {
  /** o: { save, input, pool, many, box, tags, on: { meet, region, spring, step } } */
  constructor(stage, o) {
    Object.assign(this, { stage, o, t: 0, live: true, paused: false, a: [], wild: [], grace: 3, near: null });
    const D = this.detail = { id: stage.detail, ...(DETAIL[stage.detail] || DETAIL.normal) }, R = D.reach; this.sharp = stage.detail; const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#d3ebf2', ...D.haze); this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
    s.add(this.fill = new THREE.HemisphereLight('#ffffff', '#8a9a6a', 1.9)); const sun = this.sun = new THREE.DirectionalLight('#fff3d8', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(D.shadow, D.shadow); sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 90 }); s.add(sun, sun.target);
    const u = this.air = { low: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, top: { value: new THREE.Color() } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(240, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vWay; uniform vec3 low, mid, top; void main() { float h = normalize(vWay).y; vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.28, h)), top, smoothstep(0.2, 0.9, h)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.sky.renderOrder = -1; s.add(this.sky);
    this.clouds = new THREE.Group(); const puff = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, fog: false }); for (let i = 0; i < 9; i++) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(5, 9), 1), puff); m.position.set(k * 7 - 10, Math.sin(k * 1.3) * 2, rnd(-3, 3)); m.scale.y = 0.55; g.add(m); } const a = i / 9 * 6.283; g.position.set(Math.cos(a) * 180, rnd(55, 95), Math.sin(a) * 180); g.rotation.y = -a + Math.PI / 2; this.clouds.add(g); } s.add(this.clouds);
    this.land = buildLand(s); if (!D.trees) this.land.things.forEach(m => { m.castShadow = false; }); if (D.hide) this.land.things.forEach(m => m.geometry.computeBoundingSphere()); this.fx = new FX(s);
    const p = this.pos = V(...(o.save.at ? [o.save.at[0], 0, o.save.at[1]] : [2.5, 0, 12 * K])); p.y = ground(p.x, p.z); if (p.y < -0.3 || !this.land.open(p.x, p.z, 0.2)) this.toSpring(0);
    this.kid = makePerson(o.save.look); s.add(this.kid.root); this.face = Math.PI; this.yaw = Math.PI; this.pitch = 0.3; this.far = 7; this.vy = 0; this.speed = 0;
    this.people = trainersIn(o.pool).map(tr => this.stand(tr));
    const open = mastersIn(o.pool); this.temples = this.land.temples.filter(s => open.includes(s.q)).map(s => { const tag = document.createElement('div'); tag.className = 'wildtag temple'; tag.dataset.el = s.q.el; tag.innerHTML = `<b>${t(s.q.temple)}</b>`; tag.classList.toggle('have', !!o.save.medals[s.q.el]); o.tags.append(tag); return { temple: s.q, x: s.x, y: s.y + 7, z: s.z, door: s.door, tag }; });
    { const m = this.land.museum, tag = document.createElement('div'); tag.className = 'wildtag temple museum'; tag.innerHTML = `<b>${t('Moki Museum')}</b>`; o.tags.append(tag); this.museum = { museum: true, x: m.x, y: m.y + 10.6, z: m.z, door: doorOf(MUSEUM, MUSEUM.door), tag }; }
    { const m = buildHome(ground(...HOME.at), o.save.name), tag = document.createElement('div'); s.add(m.g); tag.className = 'wildtag temple home'; tag.innerHTML = `<b>${t('Home')}</b>`; o.tags.append(tag); this.home = { home: true, x: HOME.at[0], y: m.g.position.y + 6, z: HOME.at[1], door: doorOf(HOME, HOME.door), tag, house: m }; }
    { const m = this.land.school, tag = document.createElement('div'); tag.className = 'wildtag temple school'; o.tags.append(tag); this.school = { school: true, x: m.x, y: m.y + 7, z: m.z, door: doorOf(SCHOOL, SCHOOL.door), tag }; this.points(); }
    { const tag = document.createElement('div'); tag.className = 'wildtag temple port'; tag.innerHTML = `<b>${t('Port')}</b>`; o.tags.append(tag); const [x, z] = PORT.at; this.port = { port: true, x, y: ground(x, z) + 4.6, z, door: doorOf(PORT, PORT.door), tag, told: false }; }
    { const m = this.land.arcade, tag = document.createElement('div'); tag.className = 'wildtag temple arcade'; tag.innerHTML = `<b>${t('Arcade')}</b>`; o.tags.append(tag); this.arcade = { arcade: true, x: m.x, y: m.y + 7, z: m.z, door: doorOf(ARCADE, ARCADE.door), tag }; }
    this.treasures = TREASURES.filter(q => !o.save.found.includes(q.id)).map(q => this.drop(q));
    for (const f of FOLK) this.people.push(this.stand({ ...f, folk: true }));
    this.placeRival();
    this.follow(o.save.team[0]); this.region = regionAt(p.x, p.z); this.breathe(1); this.watch(); this.ready();
  }
  /** The sign above the School also says when there are training points to use. */
  points() { const n = this.o.save.points; this.school.tag.innerHTML = `<b>${t('School')}${n ? ` ★ ${n}` : ''}</b>`; }
  /** Draws everything once, very small, before the walk begins: otherwise the game stops for a moment whenever something comes into view for the first time. */
  ready() {
    const r = this.stage.r, all = []; this.scene.traverse(o => { if (o.isMesh && (o.frustumCulled || !o.visible)) { all.push([o, o.frustumCulled]); o.frustumCulled = false; } }); this.sun.target.position.copy(this.pos); this.sun.position.set(this.pos.x - 16, this.pos.y + 30, this.pos.z + 14);
    r.setScissorTest(true); r.setScissor(0, 0, 2, 2); r.setViewport(0, 0, 2, 2); this.cam.position.copy(this.pos).y += 3; this.cam.updateMatrixWorld(); r.render(this.scene, this.cam); r.setScissorTest(false); for (const [o, c] of all) o.frustumCulled = c;
  }
  // ---------- camera by hand: drag, wheel ----------
  watch() {
    const b = this.o.box; let from = null; this.unwatch?.();
    const down = e => { if (e.target.closest('button,.zone,dialog') || e.button) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { b.setPointerCapture(e.pointerId); } catch { /* already gone */ } }, up = e => { if (from?.id === e.pointerId) from = null; }, wheel = e => { this.far = clamp(this.far + Math.sign(e.deltaY) * 0.7, 3.6, 12); };
    const move = e => { if (from?.id !== e.pointerId) return; this.yaw -= (e.clientX - from.x) * 0.0055; this.pitch = clamp(this.pitch + (e.clientY - from.y) * 0.0035, 0.06, 1.1); from.x = e.clientX; from.y = e.clientY; };
    b.addEventListener('pointerdown', down); b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('wheel', wheel, { passive: true });
    this.unwatch = () => { b.removeEventListener('pointerdown', down); b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); b.removeEventListener('wheel', wheel); };
  }
  /** In front of the door of a temple, looking away from it. */
  outside(q) { const [x, z] = doorOf(q, q.out || 7.4); this.pos.set(x, ground(x, z), z); this.yaw = this.face = q.turn; this.back = this.look = undefined; this.beside(); }
  /** To a place of the World Map: { q: a temple or the museum } or { person } or { spring }. The player looks at it. */
  jump({ q, person, spring }) {
    if (q) { const [x, z] = doorOf(q, (q.out || 7.4) + 1.6); this.pos.set(x, ground(x, z), z); this.yaw = this.face = q.turn + Math.PI; }
    else if (person) { let best = null; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, x = person.x + Math.sin(a) * 3.8, z = person.z + Math.cos(a) * 3.8, bad = (this.land.open(x, z, 0.6) ? 0 : 9) + (ground(x, z) < 0.2 ? 9 : 0) + Math.abs(ground(x, z) - person.y) + (1 - Math.cos(a)) * 0.2; if (!best || bad < best.bad) best = { x, z, a, bad }; } this.pos.set(best.x, ground(best.x, best.z), best.z); this.yaw = this.face = best.a + Math.PI; person.met = true; }
    else this.toSpring(spring);
    this.climb = undefined; this.vy = 0; this.grace = 2; this.back = this.look = undefined; this.beside(); for (const p of [this.pos, this.pal.pos]) this.fx.ring(p.clone().setY(p.y + 0.15), '#ffd75e', { r: 2.4, life: 0.9 });
  }
  toSpring(i) { const [x, z] = SPRINGS[i] || SPRINGS[0]; this.pos.set(x + 0.4, 0, z + this.land.springs[SPRINGS[i] ? i : 0].reach); this.pos.y = ground(this.pos.x, this.pos.z); this.yaw = this.face = Math.PI; if (this.pal) this.beside(); }
  // ---------- the Mok that comes along ----------
  follow(cid) {
    if (this.pal?.cid === cid) return; if (this.pal) { this.pal.rig.dispose(); this.a = this.a.filter(a => a !== this.pal); }
    this.pal = new Actor(this, cid, 2, 1.25); this.pal.r = 0.5; this.a.push(this.pal); this.beside(); this.fx.ring(this.pal.pos.clone().setY(this.pal.pos.y + 0.12), '#fff3d6', { r: 1.6 });
  }
  beside() { const p = this.pos, x = p.x - Math.sin(this.face) * 1.7 + Math.cos(this.face) * 0.7, z = p.z - Math.cos(this.face) * 1.7 - Math.sin(this.face) * 0.7; this.pal.place(x, ground(x, z), z, this.face); }
  // ---------- trainers ----------
  /** Puts a trainer on the nearest free, dry and flat place. */
  stand(tr) {
    let [x, z] = tr.at; for (let k = 0; k < 160; k++) { const a = k * 2.4, d = Math.sqrt(k) * 0.75, X = tr.at[0] + Math.cos(a) * d, Z = tr.at[1] + Math.sin(a) * d; if (ground(X, Z) > 0.5 && this.land.open(X, Z, 1.1) && (tr.last || steep(X, Z) < 0.4)) { x = X; z = Z; break; } }
    const kid = makePerson(tr.look), q = { tr, kid, region: regionAt(x, z), x, y: ground(x, z), z, face: 0, met: false, tag: document.createElement('div') }; kid.root.position.set(x, q.y, z); this.scene.add(kid.root); q.tag.className = 'wildtag person'; q.tag.dataset.el = tr.el; q.tag.innerHTML = `<b>${tr.name}</b>`; this.o.tags.append(q.tag); q.tag.classList.toggle('have', !!this.o.save.badges[tr.el]); return q;
  }
  crowd(dt) { // they turn to the player and wave; coming close starts a talk
    for (const q of this.people) { const dx = this.pos.x - q.x, dz = this.pos.z - q.z, d = Math.hypot(dx, dz) || 0.01; q.far = d; if (d < 0.85) { this.pos.x = q.x + dx / d * 0.85; this.pos.z = q.z + dz / d * 0.85; } if (d < 12) q.face += turnTo(q.face, Math.atan2(dx, dz)) * (1 - Math.exp(-6 * dt)); if (d > 3.6) q.met = false; if (d < 1.9 && !q.met && this.live && this.grace <= 0) { q.met = true; this.o.on.trainer(q); return; } }
  }
  /** The rival waits in another place after every battle. */
  placeRival() {
    const old = this.rival; if (old) { old.tag.remove(); old.kid.dispose(); this.scene.remove(old.kid.root); this.people = this.people.filter(q => q !== old); }
    const { at } = rivalAt(this.o.save); this.rival = this.stand({ ...RIVAL, at }); this.rival.met = true; this.people.push(this.rival);
  }
  /** The player has new clothes. */
  redress() { this.scene.remove(this.kid.root); this.kid.dispose(); this.kid = makePerson(this.o.save.look); this.scene.add(this.kid.root); }
  // ---------- treasures ----------
  /** A tube of paint or a page, turning above a golden ring. */
  drop(q) {
    const [x, z] = q.at, g = new THREE.Group(), y = ground(x, z), paint = (geo, color, at, turn) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.25 })); m.position.set(...at); if (turn) m.rotation.set(...turn); g.add(m); return m; };
    if (q.kind === 'tube') { const c = ['#e4573d', '#2f8fd0', '#4fa85a', '#a462d0'][Math.abs(Math.round(x + z)) % 4]; paint(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 14), '#f4f1ea', [0, 0, 0]); paint(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 14), c, [0, -0.04, 0]); paint(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10), c, [0, 0.45, 0]); paint(new THREE.BoxGeometry(0.5, 0.08, 0.1), '#c9d2d6', [0, -0.4, 0]); }
    else { paint(new THREE.BoxGeometry(0.62, 0.78, 0.05), '#fff3d6', [0, 0, 0]); for (let i = 0; i < 3; i++) paint(new THREE.BoxGeometry(0.4, 0.04, 0.07), '#7c6a45', [0, 0.18 - i * 0.18, 0]); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); ring.rotation.x = Math.PI / 2; ring.position.set(x, y + 0.12, z); this.scene.add(ring); g.position.set(x, y + 0.9, z); this.scene.add(g); return { q, g, ring, y };
  }
  pick(dt) {
    const p = this.pos; for (const it of this.treasures) {
      const [x, z] = it.q.at, d = Math.hypot(x - p.x, z - p.z); it.g.visible = it.ring.visible = d < this.detail.haze[1]; if (!it.g.visible) continue; it.g.rotation.y = this.t * 1.6; it.g.position.y = it.y + 0.95 + Math.sin(this.t * 2.4 + x) * 0.14;
      if (d < 1.3 && Math.abs(it.y - p.y) < 2) { this.treasures = this.treasures.filter(o => o !== it); for (const m of [it.g, it.ring]) { this.scene.remove(m); m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } this.fx.ring(V(x, it.y + 0.15, z), '#ffd75e', { r: 2.2, life: 0.9 }); this.fx.burst(V(x, it.y + 1, z), 'heart', { n: 18, speed: 2 }); return this.o.on.treasure(it.q); }
    }
  }
  // ---------- wild Moki ----------
  spawn() {
    for (let k = 0; k < 14; k++) {
      const a = rnd(0, 6.283), d = rnd(this.wild.length < 2 ? 15 : 22, 44), x = this.pos.x + Math.sin(a) * d, z = this.pos.z + Math.cos(a) * d, y = ground(x, z);
      if (y < 0.45 || onPier(x, z) || Math.hypot(PORT.at[0] - x, PORT.at[1] - z) < 10 || Math.hypot(ARCADE.at[0] - x, ARCADE.at[1] - z) < 10 || steep(x, z) > 0.7 || !this.land.open(x, z, 1.2) || SPRINGS.some(s => Math.hypot(s[0] - x, s[1] - z) < 9) || this.people.some(q => Math.hypot(q.x - x, q.z - z) < 7) || this.temples.some(q => Math.hypot(q.x - x, q.z - z) < 10)) continue;
      const region = regionAt(x, z); if (region !== this.region) continue; const { save, pool } = this.o, cid = pickWild(region, pool, save.caught, this.wild.map(w => w.cid)); if (!cid) return;
      const lv = wildLevel(region, Math.max(...save.team.map(c => save.caught[c].lv)), cid), w = new Actor(this, cid, 2, 1.3 * Math.sqrt(MOKI[cid].size || 1)); w.place(x, y, z, rnd(0, 6.28));
      Object.assign(w, { lv, region, home: [x, z], mood: ['calm', 'calm', 'curious', 'shy'][Math.floor(rnd(0, 4))], goal: null, rest: rnd(0, 3), r: 0.6 });
      w.tag = document.createElement('div'); w.tag.className = 'wildtag'; w.tag.innerHTML = `<b>${MOKI[cid].name}</b><span></span>`; this.o.tags.append(w.tag); this.label(w); this.a.push(w); this.wild.push(w); return;
    }
  }
  label(w) { const have = !!this.o.save.caught[w.cid]; w.tag.lastChild.textContent = t('Lv {0}', w.lv); w.tag.classList.toggle('have', have); }
  remove(w) { w.tag.remove(); w.rig.dispose(); this.wild = this.wild.filter(x => x !== w); this.a = this.a.filter(x => x !== w); }
  roam(w, dt) {
    const dx = this.pos.x - w.pos.x, dz = this.pos.z - w.pos.z, d = Math.hypot(dx, dz); if (d > 66) return this.remove(w);
    let gx = 0, gz = 0, v = 1.5;
    if (d < 8 && w.mood === 'curious' && this.grace <= 0) { gx = dx / d; gz = dz / d; v = 2.4; } else if (d < 7 && w.mood === 'shy') { gx = -dx / d; gz = -dz / d; v = 3.6; }
    else if (w.goal) { const hx = w.goal[0] - w.pos.x, hz = w.goal[1] - w.pos.z, h = Math.hypot(hx, hz); if (h < 0.5 || (w.rest += dt) > 7) { w.goal = null; w.rest = rnd(1, 4); } else { gx = hx / h; gz = hz / h; } } else if ((w.rest -= dt) < 0) { const a = rnd(0, 6.28), r = rnd(2, 6); w.goal = [w.home[0] + Math.sin(a) * r, w.home[1] + Math.cos(a) * r]; w.rest = 0; }
    w.moving = gx || gz ? Math.min(1, v / 2.6) : 0; if (w.moving) { const x = w.pos.x + gx * v * dt, z = w.pos.z + gz * v * dt; if (ground(x, z) > 0.3 && steep(x, z) < 0.95) { w.pos.x = x; w.pos.z = z; } else { w.goal = null; w.moving = 0; } w.face = Math.atan2(gx, gz); } else if (d < 9) w.face = Math.atan2(dx, dz);
    this.land.push(w.pos, w.r); w.pos.y = ground(w.pos.x, w.pos.z);
    if (d < 1.55 && this.grace <= 0 && this.pos.y - w.pos.y < 1.2 && this.live) this.o.on.meet(w);
  }
  // ---------- every moment ----------
  step(dt) {
    const p = this.pos, inp = this.o.input.read(0), f = [Math.sin(this.yaw), Math.cos(this.yaw)]; let mx = f[0] * inp.y - f[1] * inp.x, mz = f[1] * inp.y + f[0] * inp.x; const go = Math.min(1, Math.hypot(inp.x, inp.y)); this.grace -= dt;
    if (this.climb !== undefined) this.climbing(dt); else {
    if (go > 0.05) { this.face += turnTo(this.face, Math.atan2(mx, mz)) * (1 - Math.exp(-12 * dt)); this.yaw -= inp.x * dt * 1.35; }
    this.speed += (go - this.speed) * (1 - Math.exp(-10 * dt)); const y0 = ground(p.x, p.z), v = RUN * (y0 < 0.1 ? 0.6 : 1) * dt; mx *= v; mz *= v;
    const ok = (x, z) => { const h = ground(x, z); return inCrater(x, z) || h > -0.4 && (h - y0 < 0.02 || steep(x, z) < 1.25); }; if (ok(p.x + mx, p.z + mz)) { p.x += mx; p.z += mz; } else if (ok(p.x + mx, p.z)) p.x += mx; else if (ok(p.x, p.z + mz)) p.z += mz;
    this.land.push(p, 0.35); const y = ground(p.x, p.z), air = p.y > y + 0.03; this.vy -= 15 * dt; p.y += this.vy * dt; if (p.y <= y || (!air && this.vy < 0)) { if (this.vy < -3 && air) sfx.tap(); p.y = y; this.vy = 0; }
    const pit = inCrater(p.x, p.z), [lx, , lz] = LADDER.foot; if (pit && !this.pit) this.o.on.crater?.(); this.pit = pit; if (pit && go > 0.05 && Math.hypot(p.x - lx, p.z - lz) < 1.1 && mx * Math.sin(LADDER.turn) + mz * Math.cos(LADDER.turn) > v * go * 0.3) { this.climb = 0; sfx.tap(); }
    }
    // The Mok keeps up: slowly when it is near, faster when it falls behind
    const a = this.pal, side = this.face + 1.9, tx = p.x + Math.sin(side) * 1.35, tz = p.z + Math.cos(side) * 1.35, dx = tx - a.pos.x, dz = tz - a.pos.z, d = Math.hypot(dx, dz); if (d > 15) this.beside(); else { const want = d > (this.chase ? 0.3 : 1.5) ? Math.min(RUN * 1.3, d * 5) : 0; this.chase = want > 0; a.moving = Math.min(1, want / 4); if (want) { a.pos.x += dx / d * want * dt; a.pos.z += dz / d * want * dt; a.face = Math.atan2(dx, dz); } else if (!go) a.face = Math.atan2(p.x - a.pos.x, p.z - a.pos.z); const q = Math.hypot(a.pos.x - p.x, a.pos.z - p.z); if (q < 0.95 && q > 0.01) { a.pos.x = p.x + (a.pos.x - p.x) / q * 0.95; a.pos.z = p.z + (a.pos.z - p.z) / q * 0.95; } this.land.push(a.pos, 0.3); a.pos.y = ground(a.pos.x, a.pos.z); }
    if (inp.hit && this.climb === undefined && this.use()) return;
    this.pick(dt); if (this.paused) return;
    this.crowd(dt); if (this.paused) return;
    for (const w of [...this.wild]) { this.roam(w, dt); if (!this.live) return; }
    if (this.wild.length < this.o.many && (this.wait = (this.wait || 0) - dt) < 0) { this.wait = 0.9; this.spawn(); }
    const r = regionAt(p.x, p.z); if (r !== this.region) { if ((this.other = (this.other || 0) + dt) > 0.6) { this.region = r; this.other = 0; for (const w of [...this.wild]) if (w.region !== r && Math.hypot(w.pos.x - p.x, w.pos.z - p.z) > 8) this.remove(w); this.o.on.region(r); } } else this.other = 0;
    if (this.grace <= 0) for (const q of this.temples) if (Math.hypot(q.door[0] - p.x, q.door[1] - p.z) < 1.25) return this.o.on.temple(q.temple);
    if (this.grace <= 0 && Math.hypot(this.museum.door[0] - p.x, this.museum.door[1] - p.z) < 1.2) return this.o.on.museum();
    if (this.grace <= 0 && Math.hypot(this.school.door[0] - p.x, this.school.door[1] - p.z) < 1.2) return this.o.on.school();
    if (this.grace <= 0 && Math.hypot(this.home.door[0] - p.x, this.home.door[1] - p.z) < 1.2) return this.o.on.home();
    if (this.grace <= 0 && Math.hypot(this.arcade.door[0] - p.x, this.arcade.door[1] - p.z) < 1.2) return this.o.on.arcade();
    { const d = Math.hypot(this.port.door[0] - p.x, this.port.door[1] - p.z); if (d > 4) this.port.told = false; else if (this.grace <= 0 && d < 1.4 && !this.port.told) { this.port.told = true; return this.o.on.port(); } }
    const s = this.land.springs.findIndex(q => Math.hypot(q.x - p.x, q.z - p.z) < q.reach); if (s !== this.at) { this.at = s; if (s >= 0) this.o.on.spring(s); } this.o.on.step?.(dt, go);
  }
  /** The Use / Talk button: whatever is nearest and within reach. Walking into it still works too. */
  use() {
    const p = this.pos, on = this.o.on, found = [], near = (x, z, reach, go) => { const d = Math.hypot(x - p.x, z - p.z); if (d < reach) found.push([d / reach, go]); };
    for (const w of this.wild) if (Math.abs(w.pos.y - p.y) < 1.5) near(w.pos.x, w.pos.z, 4.5, () => on.meet(w));
    for (const q of this.people) near(q.x, q.z, 3.8, () => { q.met = true; on.trainer(q); });
    for (const q of this.temples) near(...q.door, 3.2, () => on.temple(q.temple));
    near(...this.museum.door, 3.2, () => on.museum()); near(...this.school.door, 3.2, () => on.school()); near(...this.home.door, 3.2, () => on.home()); near(...this.arcade.door, 3.2, () => on.arcade()); near(...this.port.door, 3.2, () => { this.port.told = true; on.port(); });
    this.land.springs.forEach((q, i) => near(q.x, q.z, q.reach + 1.6, () => { this.at = i; on.spring(i, true); }));
    if (!found.length) { on.nothing?.(); return false; }
    found.sort((a, b) => a[0] - b[0])[0][1](); return true;
  }
  /** Up the ladder by itself: from the foot to the edge, then one step onto the rim. */
  climbing(dt) {
    const { foot, edge, off, turn } = LADDER, was = Math.floor(this.climb * 7), k = this.climb += dt / 1.9, a = k < 0.85 ? foot : edge, b = k < 0.85 ? edge : off, u = clamp(k < 0.85 ? k / 0.85 : (k - 0.85) / 0.15, 0, 1); this.face += turnTo(this.face, turn) * (1 - Math.exp(-12 * dt)); this.speed = 0; this.vy = 0; const out = 0.9 * (k < 0.85 ? 1 : 1 - u); this.pos.lerp(V(a[0] + (b[0] - a[0]) * u - Math.sin(turn) * out, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u - Math.cos(turn) * out), 1 - Math.exp(-14 * dt));
    if (Math.floor(k * 7) !== was) sfx.tap(); if (k >= 1.12) { this.climb = undefined; this.pos.set(...off); }
  }
  healed() { for (const q of [this.pal.pos, this.pos]) { this.fx.ring(q.clone().setY(q.y + 0.15), '#8df08a', { r: 2.2, life: 0.9 }); this.fx.burst(q.clone().setY(q.y + 0.4), 'heal', { n: 36, speed: 1.8, life: 1.2, size: 0.1, grav: 2.2, up: 1.6 }); } }
  breathe(k) { const [low, mid, top, sun, power] = AIR[this.region], c = new THREE.Color(); this.air.low.value.lerp(c.set(low), k); this.scene.fog.color.copy(this.air.low.value); this.air.mid.value.lerp(c.set(mid), k); this.air.top.value.lerp(c.set(top), k); this.sun.color.lerp(c.set(sun), k); this.sun.intensity += (power - this.sun.intensity) * k; }
  tick(raw) {
    const dt = Math.min(0.05, raw); this.t += dt; if (!this.paused && this.live) { let left = Math.min(0.2, raw); while (left > 0.0001 && this.live && !this.paused) { const q = Math.min(1 / 40, left); this.step(q); left -= q; } }
    if (this.detail.hide) for (const m of this.land.things) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - this.pos.x, b.center.z - this.pos.z) - b.radius < this.detail.haze[1] + 8; }
    if (this.detail.shadows) { const w = this.sun.shadow; w.autoUpdate = false; if (this.odd = !this.odd) w.needsUpdate = true; }
    const p = this.pos, busy = this.paused || !this.live; this.kid.root.position.copy(p); this.kid.root.rotation.y = this.face; this.kid.update(this.t, dt, { speed: busy ? 0 : this.speed, up: this.climb === undefined && p.y > ground(p.x, p.z) + 0.12, climb: this.climb !== undefined });
    for (const q of this.people) { const on = Math.hypot(p.x - q.x, p.z - q.z) < this.detail.people; q.kid.root.visible = on; if (on) { q.kid.root.rotation.y = q.face; q.kid.update(this.t + q.x, dt, { wave: q.far > 2.2 && q.far < 9 }); } }
    if (busy) this.a.forEach(a => { a.moving = 0; }); this.a.forEach(a => { a.floor = a.pos.y; this.move(a, dt); }); this.land.update(this.t, p.x, p.z, this.detail.haze[1]); this.land.port.update(this.t, dt, Math.hypot(this.port.door[0] - p.x, this.port.door[1] - p.z)); this.home.house.update(this.t, Math.hypot(this.home.door[0] - p.x, this.home.door[1] - p.z)); this.breathe(1 - Math.exp(-1.6 * dt)); this.fx.update(dt); this.clouds.rotation.y = this.t * 0.004; this.clouds.position.set(p.x, 0, p.z);
    if (this.region === 'volcano' && Math.random() < dt * 5) this.fx.burst(V(p.x + rnd(-12, 12), p.y + rnd(0, 1), p.z + rnd(-12, 12)), 'ember', { n: 1, speed: 0.5, size: 0.08, life: 2, grav: 0.7 });
    this.sun.target.position.copy(p); this.sun.position.set(p.x - 16, p.y + 30, p.z + 14); this.o.on.shown?.();
  }
  /** Moves a Mok on the screen. One that cannot be seen only changes its place, and one far away moves in every second picture. */
  move(a, dt) {
    const c = this.cam, dx = a.pos.x - c.position.x, dz = a.pos.z - c.position.z, d = Math.hypot(dx, dz), side = Math.acos(clamp((dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d || 1), -1, 1)), half = Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect);
    a.owed = (a.owed || 0) + dt; a.turnOff = !a.turnOff; // owed: the time that has passed since it last moved
    if (a !== this.pal && d > 9 && side > half + 0.35 || d > this.detail.calm && a.turnOff) { a.rig.root.position.copy(a.pos); return; }
    a.show(this.t, Math.min(a.owed, 0.1)); a.owed = 0;
  }
  /** How far the camera can go back before a wall of rock comes between it and the player. */
  hill(L, far) { const up = Math.tan(this.pitch); for (let d = 1.4; d < far; d += 0.35) if (ground(L.x - Math.sin(this.yaw) * d, L.z - Math.cos(this.yaw) * d) > L.y + 0.75 + up * d) return Math.max(1.6, d - 0.6); return far; }
  views(w, h) {
    const c = this.cam, p = this.pos; this.look ??= p.clone(); this.look.lerp(p, 0.3); if (this.look.distanceTo(p) > 6) this.look.copy(p); const L = this.look, free = this.hill(L, this.land.sight(L.x, L.z, -Math.sin(this.yaw), -Math.cos(this.yaw), this.far * (w < h ? 1.25 : 1) * Math.cos(this.pitch))) / Math.cos(this.pitch), far = this.back = this.back === undefined || free < this.back ? free : this.back + (free - this.back) * 0.06, x = L.x - Math.sin(this.yaw) * Math.cos(this.pitch) * far, z = L.z - Math.cos(this.yaw) * Math.cos(this.pitch) * far, y = Math.max(L.y + 1.3 + Math.sin(this.pitch) * far, ground(x, z) + 0.7, 0.8);
    c.aspect = w / h; c.fov = w < h ? 62 : 50; c.position.set(x, y, z); c.lookAt(L.x, L.y + 1.45, L.z); this.sky.position.copy(c.position); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const v = V(); for (const q of [...this.wild, ...this.people, ...this.temples, this.museum, this.school, this.home, this.port, this.arcade]) { v.copy(q.pos || q).setY((q.pos || q).y + 2.05); const d = v.distanceTo(c.position); v.project(c); const on = v.z < 1 && !(q.museum && d < 21) && d < (q.temple || q.museum || q.school || q.home || q.port || q.arcade ? 48 : 34) && Math.abs(v.x) < 1.1; q.tag.hidden = !on; if (on) q.tag.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${Math.max(q.temple || q.museum || q.school ? (w < 760 ? 142 : 74) : -99, (1 - v.y) / 2 * h).toFixed(1)}px) scale(${clamp(11 / d, 0.62, 1).toFixed(3)})`; }
    return [{ cam: c, x: 0, y: 0, w, h }];
  }
  /** Back on the screen after a battle, with new page elements. */
  resume(o) { Object.assign(this.o, o); this.wild.forEach(w => { this.o.tags.append(w.tag); this.label(w); }); this.people.forEach(q => { this.o.tags.append(q.tag); q.tag.classList.toggle('have', !!this.o.save.badges[q.tr.el]); }); this.o.tags.append(this.museum.tag, this.school.tag, this.home.tag, this.port.tag, this.arcade.tag); this.points(); this.temples.forEach(q => { this.o.tags.append(q.tag); q.tag.classList.toggle('have', !!this.o.save.medals[q.temple.el]); }); this.watch(); this.live = true; this.paused = false; this.grace = 2.5; }
  dispose() { this.live = false; this.unwatch?.(); this.fx.clear(); [...this.wild, ...this.people, ...this.temples, this.museum, this.school, this.home, this.port, this.arcade].forEach(w => w.tag.remove()); this.land.port.lady.dispose(); this.a.forEach(a => a.rig.dispose()); this.people.forEach(q => q.kid.dispose()); this.kid.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); o.shadow?.map?.dispose(); }); }
}

/** The dressing room: the player, and the first Mok once it is chosen, on a small round meadow. */
export class Wardrobe {
  constructor(look, box) {
    Object.assign(this, { t: 0, box }); const s = this.scene = new THREE.Scene(); s.add(new THREE.HemisphereLight('#ffffff', '#7a8f63', 2)); const k = new THREE.DirectionalLight('#fff0d0', 2.8); k.position.set(3, 6, 5); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.normalBias = 0.03; Object.assign(k.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); s.add(k);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.3, 40), new THREE.MeshStandardMaterial({ color: '#86bf55', roughness: 1 })); base.position.y = -0.15; base.receiveShadow = true; s.add(base); const back = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12), new THREE.MeshBasicMaterial({ color: '#8fc4e2', side: THREE.BackSide })); s.add(back); const hill = new THREE.Mesh(new THREE.SphereGeometry(9, 40, 20), new THREE.MeshStandardMaterial({ color: '#6fa84a', roughness: 1 })); hill.scale.y = 0.28; hill.position.set(-2, -1.9, -13); s.add(hill);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60); this.turn = 0.25; this.live = false; this.dress(look);
  }
  dress(look) { this.kid?.dispose(); this.kid = makePerson(look); this.scene.add(this.kid.root); }
  friend(cid) { this.pal?.rig.dispose(); this.pal = null; if (cid) { this.pal = new Actor(this, cid, 2, 1.3); this.pal.place(0.75, 0, 0.35, 0.1); this.pal.rig.play('aura'); this.hello = 2; } }
  tick(raw) { const dt = Math.min(0.05, raw); this.t += dt; this.hello = (this.hello || 0) - dt; this.kid.root.position.x += ((this.pal ? -0.55 : 0) - this.kid.root.position.x) * 0.12; this.kid.root.rotation.y = this.turn + (this.pal ? 0.15 : Math.sin(this.t * 0.6) * 0.35); this.kid.update(this.t, dt, { wave: this.hello > 0 }); this.pal?.show(this.t, dt); }
  views(w, h) { const b = this.box.isConnected ? this.box.getBoundingClientRect() : { left: 0, bottom: 0, width: 1, height: 1 }, c = this.cam, W = Math.max(1, b.width), H = Math.max(1, b.height); c.aspect = W / H; const d = 4.9 * Math.max(1, 0.95 / c.aspect); c.position.set(0, 1.3, d); c.lookAt(0, 0.95, 0); return [{ cam: c, x: b.left, y: h - b.bottom, w: W, h: H }]; }
  dispose() { this.kid.dispose(); this.pal?.rig.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.shadow?.map?.dispose(); }); }
}
