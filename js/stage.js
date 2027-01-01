// The 3D side of the game: one canvas behind the page. It shows either a single Mok on a pedestal
// (inside the box of a page element) or a full-screen battle, and it directs the camera.
import * as THREE from 'three';
import { makeMok, rough, isHere, preload, pictureOf } from './models.js';
import { partAt } from './paint.js';
import { RUINS, runeTexture } from './arenas.js';
import { STADIUMS } from './stadiums.js';
import { PLACES } from './places.js';
import { makeHome } from './homes.js';
import { FX } from './fx.js';
import { ANIMATIONS } from './looks.js';
import { ARENAS, ELEMENTS, MOKI } from './data.js';
import { sfx } from './audio.js';
import { Caught } from './safari/caught.js';

const RUSHES = ['nosedive', 'hug', 'venomclaws', 'highthree', 'cutlery', 'charge', 'tornado', 'punches', 'claws', 'zapclaws', 'ghostclaws', 'flop', 'teeth', 'sting', 'firepunch', 'flamesword', 'nightgallop'], TOOTS = ['stink', 'megastink']; // animations that need more than the usual (looks.js)

const ARENA_BUILDERS = { ...RUINS, ...STADIUMS, ...PLACES };
/** Fills a scene with an arena; returns { update(t) }. */
export const buildArena = (id, scene) => ARENA_BUILDERS[id](scene);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SPOT = [V(0, 0, 3.5), V(0, 0, -3.5)]; // 0 = my Mok, near the camera; 1 = the opponent
const STATUS_COLOR = { burn: '#ff6a2b', slow: '#3aa9c9', weak: '#b48ad6', power: '#ffb545', guard: '#ffd591', tiny: '#b9e07a', hide: '#e8ecff' };

export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.debug.checkShaderErrors = /[?&]check\b/.test(location.search); // asking the graphics chip for errors makes the game stop for a moment whenever something new appears
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
    this.mode = 'none'; this.t = 0; this.last = performance.now(); this.shake = 0; this.bottom = 0; this.side = 0; this.left = 0; this.under = 0;
    this.pos = V(0, 3, 9); this.look = V(0, 1, 0); this.fov = 42; this.shot = null; this.spinBy = 0; this.room = 1;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)'); this.warm = new Set(); // the Moki that can be shown without a wait
    this.buildShowcase();
    this.resize(); addEventListener('resize', () => this.resize());
    this.slow = 0; this.scale = Math.min(devicePixelRatio || 1, 2);
    const loop = () => { requestAnimationFrame(loop); this.frame(); };
    loop();
  }

  /** Safari with low details is drawn with fewer pixels on sharp screens, with high details always with all of them (js/safari/world.js). */
  resize() {
    this.w = innerWidth - this.left; this.h = innerHeight - this.under;
    const s = this.r.domElement.style, cut = this.left || this.under; s.left = cut ? this.left + 'px' : ''; s.width = cut ? this.w + 'px' : ''; s.height = cut ? this.h + 'px' : '';
    const full = Math.min(devicePixelRatio || 1, 2), sharp = this.world?.sharp; this.r.setPixelRatio(sharp === 'low' ? Math.min(1, full) : sharp === 'high' ? full : this.scale || full);
    this.r.setSize(this.w, this.h, false);
  }

  // ---------- single Mok ----------
  buildShowcase() {
    const s = this.show = new THREE.Scene();
    s.add(new THREE.HemisphereLight('#ffe9cf', '#4a4650', 1.6));
    const key = new THREE.DirectionalLight('#ffe0b4', 2.8); key.position.set(3, 6, 4); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2 });
    const rim = new THREE.DirectionalLight('#79c4d8', 1.8); rim.position.set(-4, 3, -4);
    s.add(key, rim);
    const base = new THREE.Mesh(rough(new THREE.CylinderGeometry(1.75, 1.95, 0.4, 14), 0.03), new THREE.MeshStandardMaterial({ color: '#b1967a', flatShading: true, roughness: 0.95 }));
    base.position.y = -0.21; base.receiveShadow = true; s.add(base); this.base = base;
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.3), new THREE.MeshBasicMaterial({ map: runeTexture('#ffffff', 512), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.disc.rotation.x = -Math.PI / 2; this.disc.position.y = 0.012; s.add(this.disc);
  }

  /** Shows one Mok inside the page element `box` (its place is followed while scrolling). at: the type whose world is behind it (js/homes.js). */
  showcase(cid, box, at = null) {
    this.box = box;
    if ((this.home?.el ?? null) !== at) { this.home?.dispose(); this.home = at && makeHome(at); this.show.fog = at ? this.home.fog : null; if (at) this.show.add(this.home.group); }
    if (this.mode === 'show' && this.model?.cid === cid) return;
    this.endBattle(); this.mode = 'show';
    this.turn = null; // sways by itself until somebody turns it
    this.model?.dispose(); this.model = null; box.style.background = '';
    if (this.warm.has(cid)) return this.stand(cid);
    // The first time: a still picture until the shapes are here and the graphics card is ready for them
    const wait = this.wait1 = {}, still = this.stills?.[cid]; if (still) box.style.background = `url("${still}") center / auto 74% no-repeat`;
    preload([cid]).then(async () => {
      const now = () => this.wait1 === wait && this.mode === 'show' && !this.model; if (!now()) return;
      const m = makeMok(cid); await Promise.race([this.r.compileAsync(m.root, this.cam, this.show).catch(() => {}), new Promise(ok => setTimeout(ok, 1500))]);
      this.warm.add(cid); if (now()) this.stand(cid, m); else m.dispose();
    });
  }
  stand(cid, m = makeMok(cid)) {
    this.model = m; this.show.add(m.root); this.box.style.background = '';
    this.disc.material.color.set(ELEMENTS[MOKI[cid].el].color);
    this.model.play('enter', { dur: 0.7 });
  }
  /** Another size for the shown Mok, 1 = as it was built (Moki-Builder). */
  sizeUp(v) { if (this.mode === 'show' && this.model) this.model.root.scale.setScalar(v); }
  /** Turning the shown Mok by hand: yaw all the way round, tilt from a little below to well above. It rolls on for a moment after letting go. */
  turnBy(yaw, tilt, dt = 0) {
    if (this.mode !== 'show' || !this.model) return;
    const u = this.turn ??= { yaw: this.model.root.rotation.y, tilt: 0, speed: 0 };
    u.held = true; u.yaw += yaw; u.tilt = Math.max(-0.12, Math.min(0.85, u.tilt + tilt));
    if (dt > 0) u.speed = u.speed * 0.5 + Math.max(-9, Math.min(9, yaw / dt)) * 0.5; u.moved = this.t;
  }
  letGo() { if (this.turn) { this.turn.held = false; if (this.reduced.matches || this.t - this.turn.moved > 0.08) this.turn.speed = 0; } }
  /** The small pictures of all these Moki: stored ones, and drawn now where none is stored that fits. */
  pictures(ids) { const known = ids.map(id => [id, pictureOf(id)]), rest = known.filter(x => !x[1]).map(x => x[0]); return this.stills = { ...Object.fromEntries(known), ...(rest.length && this.portraits(rest)) }; }
  /** Draws pictures of Moki. */
  portraits(ids, W = 220, H = 180) {
    const { r, cam } = this, out = {}, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); r.setPixelRatio(1); r.setSize(W, H, false); r.setScissorTest(false); if (this.home) { this.home.dispose(); this.home = this.show.fog = null; } this.disc.visible = false; this.show.children[3].visible = false;
    cam.clearViewOffset(); cam.aspect = W / H; cam.fov = 28; cam.position.set(2.4, 2.2, 5.6); cam.lookAt(0, 1.15, 0); cam.updateProjectionMatrix();
    for (const id of ids) {
      const m = makeMok(id); m.root.scale.setScalar(1); this.show.add(m.root); m.update(1, 0); r.setClearColor(0, 0); r.clear(); r.render(this.show, cam);
      g.clearRect(0, 0, W, H); g.drawImage(r.domElement, 0, 0, W, H); out[id] = c.toDataURL('image/webp', 0.85); m.dispose(); if (W === 220) this.warm.add(id);
    }
    cam.clearViewOffset(); this.disc.visible = this.show.children[3].visible = true; this.resize();
    return out;
  }
  poke() { if (this.mode === 'show' && this.model && !this.model.act) { this.model.play(Math.random() < 0.5 ? 'cast' : 'aura'); sfx.cry(this.model.cid); } }
  /** The part of the shown Mok (js/parts.js) at a place on the page, or null. */
  partAt(x, y) {
    if (this.mode !== 'show' || !this.box || !this.model) return null;
    const b = this.box.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), this.cam);
    const seen = o => !o || (o.visible && seen(o.parent)), hit = ray.intersectObject(this.model.root, true).find(h => h.object.material.isMeshStandardMaterial && seen(h.object));
    return hit ? partAt(this.model, hit) : null;
  }
  /** A column of buttons on the left and a bar below (a battle on a phone): the picture is drawn only in the rest. */
  between(left = 0, under = 0) { if (left === this.left && under === this.under) return; this.left = left; this.under = under; this.resize(); }
  hide() { this.endBattle(); this.between(); this.mode = 'none'; }

  // ---------- battle ----------
  enter(arena) {
    this.endBattle(); this.mode = 'battle'; this.model?.dispose(); this.model = null;
    const s = this.scene = new THREE.Scene();
    this.arena = ARENA_BUILDERS[arena](s);
    this.fx = new FX(s); this.m = []; this.folk = []; this.page = null;
    return s;
  }
  /** Shows an empty arena from its best side. */
  preview(arena) { this.enter(arena); this.setShot('view', true); this.spinBy = ARENAS[arena].side; }
  startBattle(mine, foe, arena) {
    const s = this.enter(arena);
    this.m = [makeMok(mine), makeMok(foe)];
    this.m.forEach((m, i) => { m.root.position.copy(SPOT[i]); m.root.rotation.y = i ? 0 : Math.PI; m.root.visible = false; s.add(m.root); });
    this.setShot('orbit', true);
  }
  /** A game for two (js/games/world.js): it moves by itself, the stage only draws it. */
  startGame(world) { this.endBattle(); this.between(); this.model?.dispose(); this.model = null; this.mode = 'game'; this.world = world; if (world.sharp) this.resize(); }
  endBattle() {
    if (this.world) { const { sharp } = this.world; this.world.dispose(); this.world = null; if (sharp) this.resize(); }
    if (!this.scene) return;
    this.fx.clear(); this.m.forEach(m => m.dispose()); this.folk.forEach(f => f?.person.dispose()); this.folk = []; this.page?.finish(); this.page = null;
    this.scene.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); o.shadow?.map?.dispose(); });
    this.scene = null; this.m = null;
  }

  /** step(ms) waits until that much later in the battle's timetable. */
  async intro(step) {
    for (const i of [1, 0]) {
      if (!this.scene) return;
      this.setShot(i ? 'foe' : 'mine', true);
      const m = this.m[i]; m.root.visible = true;
      this.fx.ring(SPOT[i], ELEMENTS[MOKI[m.cid].el].color, { r: 2.6, life: 0.9 });
      setTimeout(() => { if (!this.scene) return; this.kick(0.22 * m.weight); sfx.thud(m.weight); this.fx.burst(V(0, 0.2, SPOT[i].z), 'wild', { n: 24, speed: 3.4, up: 1 }); }, 460);
      m.play('enter'); await step(930); if (!this.scene) return;
      sfx.cry(m.cid); m.play('aura'); await step(1150);
    }
  }

  // ---------- Safari ----------
  /** Another Mok takes the place of the one on this side. */
  swap(side, cid) {
    if (!this.scene) return; this.m[side].dispose(); const m = this.m[side] = makeMok(cid); m.root.position.copy(SPOT[side]); m.root.rotation.y = side ? 0 : Math.PI; this.scene.add(m.root); this.setShot(side ? 'foe' : 'mine', true);
    this.fx.ring(SPOT[side], ELEMENTS[MOKI[cid].el].color, { r: 2.6, life: 0.9 }); m.play('enter'); setTimeout(() => { if (this.m?.[side] === m) { sfx.thud(m.weight); sfx.cry(cid); } }, 460);
  }
  /** Somebody (js/safari/person.js) stands behind the Mok on this side, a little to the outside, so that both can be seen. */
  bring(side, person) {
    if (!this.scene) return person.dispose(); const s = side ? -1 : 1; person.root.position.set(-1.9 * s, 0, 5.7 * s); person.root.rotation.y = Math.atan2(1.9 * s, -9 * s); this.scene.add(person.root); this.folk[side] = { person, y: 0, wave: this.t + 7, point: 0, glad: false };
  }
  /** They wave at the start, point when their Mok attacks and jump for joy when it wins. */
  cheer(t, dt) { this.page?.update(dt); const near = this.w / this.h < 0.8 ? 1.3 : 1.9; for (const [i, f] of this.folk.entries()) if (f) { if (this.page && !i && !f.back) { f.person.update(t, dt, f); continue; } f.person.root.position.x = i ? near : -near; // closer on upright phones
      const hop = f.glad ? Math.abs(Math.sin(t * 5)) * 0.32 : 0, want = t < f.until ? 1 : 0; f.point += (want - f.point) * (1 - Math.exp(-12 * dt)); f.person.root.position.y = hop; f.person.update(t, dt, { up: hop > 0.08, wave: !f.glad && t < f.wave, point: f.point, show: f.show }); if (f.back) this.page.hold(f); } }
  wonder(side) { this.m?.[side].play('cast', { dur: 0.6 }); this.fx?.ring(SPOT[side], '#fff3d6', { r: 1.8, life: 0.5, y: 0.4 }); }
  /** A wild Mok becomes the drawn page (a canvas) and the player picks it up (js/safari/caught.js). */
  caught(side, picture) { this.page = new Caught(this, side, picture); return this.page.ended; }

  wait(s) { return new Promise(r => setTimeout(r, s * 1000)); }
  kick(v) { if (!this.reduced.matches) this.shake = Math.max(this.shake, v); }

  /** Named camera positions. cut = jump there; otherwise glide. */
  setShot(name, cut = false) {
    this.shot = name; this.shotT = 0; this.cut = cut;
    if (name === 'orbit') this.spinBy = cut ? Math.random() * 6 : Math.atan2(this.pos.x, this.pos.z); // carry on from where the camera is
  }
  /** How big the Mok on one side is (field size in js/moki.js). */
  sizeOf(side) { return this.m?.[side]?.root.scale.x ?? 1; }
  /** How much further away the camera stands for a close-up: by how big the Mok really is, not by how much its model was enlarged. */
  away(side) { const m = this.m?.[side]; if (!m) return 1; const { h, w } = this.bulk(m), s = this.sizeOf(side); return Math.max(1, h * s / 2.4, w * s / 1.9); }
  /** Height and half the width of a Mok, measured once. */
  bulk(m) { if (!m.bulk) { const b = new THREE.Box3(), one = new THREE.Box3(), v = V(0, 0, 0); m.root.updateWorldMatrix(true, true); m.root.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); b.union(one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }); b.getSize(v); const s = m.root.scale.x || 1; m.bulk = { h: Math.min(3.4, Math.max(1.6, v.y / s)), w: Math.min(1.5, Math.max(0.7, v.x / s / 2)) }; } return m.bulk; }
  /** From p, looking at l: are both Moki above the buttons, inside the picture and not behind the signs with their names? */
  bothSeen(p, l, fov) {
    const eye = this.eye ??= new THREE.PerspectiveCamera(), v = V(0, 0, 0), up = this.h - this.bottom; eye.fov = fov; eye.aspect = this.w / this.h; eye.position.copy(p); eye.lookAt(l); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
    return this.m.every((m, i) => {
      const { h, w } = this.bulk(m), z = this.sizeOf(i), at = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }, c = Math.cos(Math.atan2(p.x, p.z)), s = Math.sin(Math.atan2(p.x, p.z));
      for (const side of [-1, 1]) for (const y of [0, h * z]) { v.set(side * w * z * c, y, SPOT[i].z - side * w * z * s).project(eye); const x = (v.x + 1) / 2 * this.w, q = (1 - v.y) / 2 * this.h - this.bottom / 2; at.l = Math.min(at.l, x); at.r = Math.max(at.r, x); at.t = Math.min(at.t, q); at.b = Math.max(at.b, q); }
      if (at.l < 4 || at.r > this.w - 4 || at.t < 4 || at.b > up - 8) return false; const g = this.signs?.[i];
      return !g?.width || at.r < g.left || at.l > g.right || at.b < g.top || at.t > g.bottom;
    });
  }
  aim(dt) {
    this.shotT += dt;
    const t = this.shotT, tall = this.w / this.h < 0.8, calm = this.reduced.matches ? 0 : 1;
    const back = tall ? 1.28 : 1; // step back on upright phones
    let p, l, f = tall ? 52 : 42, k = 3.2;
    switch (this.shot) {
      case 'choose': { // behind my Mok, looking at the opponent, drifting gently from side to side
        const a = 0.42 + Math.sin(t * 0.32) * 0.17 * calm, d = 10.6 * back;
        p = V(Math.sin(a) * d * 0.72, 3.5 + Math.sin(t * 0.21) * 0.25 * calm + (tall ? 1.1 : 0), Math.cos(a) * d * 0.94); l = V(tall ? (this.folk[1] ? -0.35 : -0.95) : -0.25, 1.15, -0.9);
        for (let i = 0; i < 40 && !this.bothSeen(p, l, f); i++) { if (i < 24) { p.x *= 1.02; p.z *= 1.02; p.y += 0.09; } else f += 1; } break; // step back until both Moki are in the picture
      }
      case 'orbit': { const a = this.spinBy + t * 0.24 * calm; p = V(Math.sin(a) * 11.5 * back, 4.2 + Math.sin(t * 0.2), Math.cos(a) * 11.5 * back); l = V(0, 1, 0); k = 1.8; break; }
      case 'view': { // wide enough for the part of the screen above the buttons
        const a = this.spinBy + Math.sin(t * 0.16) * 0.5 * calm; p = V(Math.sin(a) * 11, 3.4, Math.cos(a) * 11); l = V(0, 3, 0);
        f = Math.min(96, 2 * Math.atan(0.445 * this.h / Math.max(1, this.h - this.bottom)) * 180 / Math.PI); break;
      }
      case 'mine': { const a = -0.55 + t * 0.2 * calm, z = this.away(0), d = 5.2 * back * z; p = V(Math.sin(a) * d, 1.7 * z, 3.5 - Math.cos(a) * d); l = V(tall && this.folk[0] ? -0.55 : 0, 1.15 * z, 3.5); break; }
      case 'foe':  { const a = 0.5 - t * 0.2 * calm, z = this.away(1), d = 5.2 * back * z; p = V(Math.sin(a) * d, 1.7 * z, -3.5 + Math.cos(a) * d); l = V(tall && this.folk[1] ? 0.55 : 0, 1.15 * z, -3.5); break; }
      case 'pick': { // low, beside the page on the ground: the player comes running towards the camera
        const d = tall ? 1.35 : 1; p = V(1.5 * d, 1.75, SPOT[1].z - 2.6 * d); l = V(0.1, 1.15, SPOT[1].z + 1); f = tall ? 58 : 50; break;
      }
      case 'side': { const far = tall ? 1 : Math.max(1, ...[0, 1].map(i => (this.m?.[i] ? this.bulk(this.m[i]).h * this.sizeOf(i) / 2.9 : 1))); p = V(tall ? 17 : 9.4 * far, tall ? 3.8 : 2.6 * far, 0.6 + Math.sin(t) * 0.4 * calm); l = V(0, 1.1 * far, 0); k = 4; f = tall ? 70 : 46; break; }
      case 'sky':  { p = V(6.4, 1.1, 5.4); l = V(0, 3.2 - Math.min(1, t) * 1.6, this.skyZ); f = 58; k = 6; break; }
      default: return;
    }
    if (this.cut) { this.pos.copy(p); this.look.copy(l); this.fov = f; this.cut = false; }
    const s = 1 - Math.exp(-k * dt);
    this.pos.lerp(p, s); this.look.lerp(l, s); this.fov += (f - this.fov) * s;
  }

  // ---------- showing battle events (side 0 = me, 1 = opponent) ----------
  /** Milliseconds from the start of a move to its impact. Keep in step with act(). */
  actTime(ev) {
    if (ev.fx === 'aura') return 700;
    if (ev.fx === 'melee') return (ev.el !== 'wild' || ev.power >= 34 ? 400 : 0) + 480;
    if (ev.fx === 'sky') return 850 + (ev.el === 'waterfall' ? 600 : 1050) + 40;
    return TOOTS.includes(ev.el) ? 1160 : 960;
  }
  async act(ev) { // a Mok uses a move; ends at the moment of impact
    if (this.folk[ev.side]) this.folk[ev.side].until = this.t + 1.1;
    const me = ev.side, you = 1 - me, a = this.m[me], z = SPOT[you].z, big = ev.power >= 34;
    const target = V(0, 1.2 * this.sizeOf(you), z), dir = me ? 1 : -1; a.trick = ev.el; // some Moki have a movement of their own for an attack (Mim)
    if (ev.fx === 'aura') {
      this.setShot(me ? 'foe' : 'mine', true);
      sfx.aura(ev.el); this.fx.aura(SPOT[me], ev.el); a.play(ev.el === 'pile' ? 'crumble' : 'aura');
      if (ev.el in ANIMATIONS.aura) this.fx.around(SPOT[me], ev.el, Math.max(1, this.sizeOf(me)));
      return this.wait(0.7);
    }
    if (ev.fx === 'melee') {
      this.setShot('side', true);
      if (ev.el !== 'wild' || big) { sfx.charge(ev.el); await this.fx.burst(V(0, 1, SPOT[me].z), ev.el, { n: 22, speed: 1.6, life: 0.4, grav: 1 }); }
      if (!this.scene) return;
      a.play(ev.el === 'roll' ? 'roll' : 'lunge', { dist: 5.2 / this.sizeOf(me) }); sfx.whoosh();
      if (RUSHES.includes(ev.el)) { this.fx.rush(SPOT[me], SPOT[you], ev.el); sfx.shoot(ev.el); }
      if (ev.el === 'kick') setTimeout(() => { if (this.scene) this.fx.feet(SPOT[you], SPOT[me]); }, 170);
      if (ev.el === 'speed') { this.fx.spray(V(0, 1.1, SPOT[me].z), target, 'speed'); sfx.shoot('speed'); }
      return this.wait(0.44);
    }
    if (ev.fx === 'sky') {
      this.setShot(me ? 'foe' : 'mine', true);
      a.play('cast'); sfx.charge(ev.el); this.fx.aura(SPOT[me], ev.el);
      await this.wait(0.85); if (!this.scene) return;
      this.skyZ = z; this.setShot('sky', true); sfx.fall(ev.el);
      return this.fx.sky(SPOT[you], ev.el);
    }
    this.setShot(me ? 'foe' : 'mine', true); sfx.charge(ev.el);
    const toot = TOOTS.includes(ev.el); a.play(toot ? 'toot' : 'cast'); await this.wait(toot ? 0.62 : 0.42); if (!this.scene) return;
    const from = toot ? a.rearWorld() : a.mouthWorld(); from.z += dir * 0.2;
    this.setShot('side'); sfx.shoot(ev.el);
    if (ev.fx === 'spray') { this.fx.spray(from, target, ev.el); if (ev.el === 'megastink' || ev.el === 'neigh') this.kick(0.4); if (ev.el === 'mud') setTimeout(() => { if (this.scene) this.fx.puddle(SPOT[you]); }, 330); return this.wait(0.5); }
    if (['glove', 'plunger', 'boomerang', 'rainbow', 'unseen', 'hairball', 'bone'].includes(ev.el)) return this.fx.fly(from, target, ev.el);
    if (ev.el === 'injection') return this.fx.injection(from, target);
    if (ev.el === 'chocokiss' || ev.el === 'hazelnut') return this.fx.treat(from, target, ev.el);
    if (ev.el === 'bonbon') return this.fx.bonbon(from, target);
    if (ev.el === 'mayo') return this.fx.blob(from, target);
    if (ev.el === 'darkray' || ev.el === 'poisonray' || ev.el === 'waterray') return this.fx.ray(from, target, ev.el);
    if (ev.el === 'petard') { const flown = this.fx.petard(from, target); flown.then(() => { if (this.scene) sfx.thud(0.8); }); return flown; }
    return this.fx.bolt(from, target, ev.el, big ? 0.5 : 0.24);
  }

  hit(ev) {
    const m = this.m[ev.side], at = V(0, 1.2 * this.sizeOf(ev.side), SPOT[ev.side].z);
    if (ev.burn) { m.hurtFlash('#ff5a1f'); this.fx.burst(at, 'ember', { n: 22, speed: 2, grav: 2 }); sfx.burn(); m.play('hit'); return; }
    const force = Math.min(1, ev.amount / 55);
    m.hurtFlash(); m.play('hit');
    if (ev.guard) this.fx.shield(SPOT[ev.side]);
    this.fx.burst(at, ev.el || 'wild', { n: 18 + Math.round(force * 40), speed: 3 + force * 5, size: 0.1 + force * 0.09 });
    this.kick(0.12 + force * 0.4 + (ev.crit ? 0.2 : 0)); sfx.hit(force, ev.crit);
  }
  /** Shows one attack from js/data.js, without a battle (Moki-Builder). Ends early when the stage is closed. */
  async demo(move, mine, foe, arena = 'ruins') {
    this.startBattle(mine, foe, arena); const s = this.scene, el = move.look || move.el, ev = { side: 0, fx: move.fx, el, power: move.power || 0 }, gone = async t => { await this.wait(t); return this.scene !== s; };
    this.m.forEach(m => { m.root.visible = true; }); this.setShot(move.kind === 'hit' ? 'side' : 'mine', true);
    if (await gone(0.7)) return; this.act(ev); if (await gone(this.actTime(ev) / 1000)) return;
    if (move.kind === 'hit') { this.hit({ side: 1, amount: Math.min(55, ev.power), el }); if (move.effect === 'drain') this.heal(0); else if (move.effect && move.effect !== 'recoil') this.status(1, move.effect); }
    else if (move.heal) this.heal(0); else this.status(0, move.effect);
    await gone(2);
  }
  dodge(side) { this.m[side].play('dodge'); sfx.whoosh(); }
  heal(side) { this.m[side].hurtFlash('#8df08a'); this.fx.aura(SPOT[side], 'heal'); sfx.heal(); }
  status(side, s) {
    this.m[side].hurtFlash(STATUS_COLOR[s]); this.fx.ring(SPOT[side], STATUS_COLOR[s], { r: 2.4, life: 0.8, y: 0.8 });
    if (s === 'guard') this.fx.shield(SPOT[side]);
    if (s === 'tiny') this.m[side].small = true;
    if (s === 'hide') this.m[side].unseen = true;
    s === 'tiny' ? sfx.shrink() : s === 'power' || s === 'guard' || s === 'hide' ? sfx.up() : sfx.down();
  }
  /** After a turn: a Mok is small only while it is tiny, and nobody stays invisible. */
  settle(side, f) { const m = this.m?.[side]; if (m) { m.small = f.tiny > 0; m.unseen = false; } }
  faint(side) { this.setShot(side ? 'foe' : 'mine', true); sfx.cry(this.m[side].cid, 0.62); this.m[side].play('faint'); }
  victory(side) { this.setShot(side ? 'foe' : 'mine', true); this.m[side].play('win'); sfx.cry(this.m[side].cid, 1.15); if (this.folk[side]) this.folk[side].glad = true; }

  /** Where to put floating numbers, in page pixels. */
  screenPoint(side) {
    const v = V(0, 2.3 * this.sizeOf(side), SPOT[side].z).project(this.cam);
    return { x: this.left + Math.max(50, Math.min(this.w - 50, (v.x + 1) / 2 * this.w)), y: Math.max(90, Math.min(this.h - 60, (1 - v.y) / 2 * this.h)) };
  }

  // ---------- drawing ----------
  frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.05, raw);
    // In a battle a slow device skips pictures but keeps to real time, so that both players see the same moment
    const battle = this.mode === 'battle' && this.scene, steps = battle ? Math.max(1, Math.ceil(Math.min(0.6, raw) / 0.05)) : 1, bit = battle ? Math.min(0.6, raw) / steps : dt, from = this.t;
    this.last = now; this.t += bit * steps;
    // Slow device: draw fewer pixels
    if (raw < 0.5) this.slow = this.slow * 0.97 + raw * 0.03;
    if ((this.mode === 'battle' || this.mode === 'game') && this.slow > 0.034 && this.scale > 1 && !(this.world?.sharp && this.world.sharp !== 'normal')) { this.scale = Math.max(1, this.scale - 0.35); this.slow = 0; this.resize(); }

    const { r, cam } = this;
    // three.js marks shapes drawn with shadows as sent for the next picture, too. If their Mok was disposed in between, a new one with the same shapes stayed invisible: so skip a number
    r.info.render.frame++;
    if (this.mode === 'game' && this.world) {
      this.world.tick(raw); if (!this.world) return;
      r.setClearColor('#1c3046', 1); r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); r.clear();
      const views = this.world.views(this.w, this.h); r.setScissorTest(views.length > 1);
      for (const v of views) { v.off ? v.cam.setViewOffset(v.w, v.h, 0, v.off * v.h, v.w, v.h) : v.cam.clearViewOffset(); v.cam.updateProjectionMatrix(); r.setViewport(v.x, v.y, v.w, v.h); r.setScissor(v.x, v.y, v.w, v.h); r.render(this.world.scene, v.cam); }
      this.after?.(); // the two-device game copies the picture while it is still there
      return;
    }
    if (battle) {
      this.arena.update(this.t);
      for (let i = 1; i <= steps; i++) { this.m.forEach(m => m.update(from + bit * i, bit)); this.fx.update(bit); this.aim(bit); this.cheer(from + bit * i, bit); }
      cam.fov = this.fov; cam.aspect = this.w / this.h; cam.position.copy(this.pos);
      if (this.shake > 0.002) { cam.position.add(V((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, 0)); this.shake *= Math.exp(-6 * bit * steps); }
      cam.lookAt(this.look);
      cam.setViewOffset(this.w, this.h, this.side / 2, this.bottom / 2, this.w, this.h); // keep the action above the buttons and beside the sketchbook
      r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); r.setClearColor('#1c3046', 1); r.clear();
      r.render(this.scene, cam);
      return;
    }
    r.setScissorTest(false); r.setClearColor(0, 0); r.clear();
    if (this.mode !== 'show' || !this.model) return;
    const b = this.box?.isConnected && this.box.getBoundingClientRect();
    if (!b || b.width < 10 || b.bottom < 0 || b.top > this.h) return;
    this.model.update(this.t, dt); this.home?.update(this.reduced.matches ? 1 : this.t);
    const u = this.turn;
    if (u && !u.held) { u.yaw += u.speed * dt; u.speed *= Math.exp(-3.5 * dt); }
    this.model.root.rotation.y = this.base.rotation.y = u ? u.yaw : this.reduced.matches ? 0.5 : Math.sin(this.t * 0.45) * 0.95 + 0.2;
    this.disc.rotation.z = this.t * 0.12;
    cam.clearViewOffset(); cam.aspect = b.width / b.height; cam.fov = 30;
    const z = Math.max(this.room, this.model.root.scale.x), d = 7.4 * Math.max(1, 1.02 / cam.aspect) * z, mid = 1.12 * z; // a bigger Mok: step back
    const up = (this.home ? 0.6 : 0.98) * z, lift = Math.atan2(up, d) + (u ? u.tilt : 0), far = Math.hypot(up, d); // in front of a landscape: lower, so that the sky can be seen
    cam.position.set(0, mid + Math.sin(lift) * far, Math.cos(lift) * far); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix();
    r.setViewport(b.left, this.h - b.bottom, b.width, b.height); r.setScissor(b.left, this.h - b.bottom, b.width, b.height); r.setScissorTest(true);
    r.render(this.show, cam);
  }
}
