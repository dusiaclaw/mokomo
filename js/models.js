// The Moki: low-poly bodies built from simple shapes, and the code that makes them move.
// Every Mok faces +z in its own space and is roughly 2 units tall.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOKI } from './data.js';

const { PI } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = x => x * x * (3 - 2 * x);
const span = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));

/** Knocks the corners of a shape about so it looks hand-cut. The same corner always moves the same way. */
export function rough(geo, amount, seed = 1) {
  const a = geo.attributes.position, v = V();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    const h = Math.sin(Math.round(v.x * 50) * 12.9898 + Math.round(v.y * 50) * 78.233 + Math.round(v.z * 50) * 37.719 + seed * 4.13) * 43758.5453;
    v.multiplyScalar(1 + (h - Math.floor(h) - 0.5) * amount);
    a.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const ico = (r, d = 1, j = 0.12, seed = 1) => rough(new THREE.IcosahedronGeometry(r, d), j, seed);
const cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
const limb = (a, b, h, n = 7) => cyl(a, b, h, n).translate(0, -h / 2, 0); // hangs down from its joint

/** A folded fan: used for fins and leaves. */
function fan(r, a0, a1, n, fold = 0.08) {
  const p = [], tip = i => {
    const a = a0 + (a1 - a0) * i / n, k = i % 2 ? 0.86 : 1;
    return [Math.cos(a) * r * k, Math.sin(a) * r * k, i % 2 ? fold : -fold];
  };
  for (let i = 0; i < n; i++) p.push(0, 0, 0, ...tip(i), ...tip(i + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

export function makeFlame(r, h) {
  const g = new THREE.Group();
  [['#e2431e', 1, 1], ['#ff9a2e', 0.68, 0.8], ['#ffe9a3', 0.36, 0.55]].forEach(([c, kr, kh], i) => {
    const m = new THREE.Mesh(cone(r * kr, h * kh, 6).translate(0, h * kh / 2, 0),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: [0.55, 0.8, 1][i], depthWrite: false, fog: false }));
    m.renderOrder = 3 + i; // the bright core is drawn last
    g.add(m);
  });
  g.userData.phase = Math.random() * 9;
  g.tick = t => g.children.forEach((m, i) => {
    const k = t * (7 + i * 2.3) + g.userData.phase;
    m.scale.set(1 + Math.sin(k) * 0.08, 1 + Math.sin(k * 1.37) * 0.16, 1 + Math.cos(k) * 0.08);
    m.rotation.set(Math.sin(k * 0.6) * 0.09, t * (1 + i), Math.cos(k * 0.5) * 0.09);
  });
  return g;
}

/** A bent, tapering tube through the given points; thick(u) is its radius from start (0) to end (1). */
function tube(points, thick, n = 18, sides = 9) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p))), g = new THREE.TubeGeometry(curve, n, 1, sides), a = g.attributes.position, v = V();
  for (let i = 0; i < a.count; i++) {
    const u = Math.floor(i / (sides + 1)) / n, c = curve.getPointAt(u);
    v.fromBufferAttribute(a, i).sub(c).multiplyScalar(thick(u)).add(c);
    a.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Splits a shape into [fur, patches]: facets whose middle lies in one of the balls [x, y, z, radius] belong to a patch. Corners close to a ball's edge (within snap) move onto it, for a round outline. */
function patches(geo, balls, snap) {
  const a = (geo.index ? geo.toNonIndexed() : geo).attributes.position, out = [[], []], m = V(), v = V(), c = V();
  for (let i = 0; i < a.count; i++) for (const [x, y, z, r] of balls) {
    const d = v.fromBufferAttribute(a, i).distanceTo(c.set(x, y, z));
    if (Math.abs(d - r) < snap) { v.sub(c).multiplyScalar(r / d).add(c); a.setXYZ(i, v.x, v.y, v.z); break; }
  }
  for (let i = 0; i < a.count; i += 3) {
    m.set(0, 0, 0);
    for (let k = 0; k < 3; k++) m.add(v.fromBufferAttribute(a, i + k));
    m.divideScalar(3);
    const to = out[balls.some(([x, y, z, r]) => m.distanceTo(v.set(x, y, z)) < r) ? 1 : 0];
    for (let k = 0; k < 3; k++) to.push(a.getX(i + k), a.getY(i + k), a.getZ(i + k));
  }
  return out.map(p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; });
}

class Rig {
  constructor(cid) {
    this.cid = cid;
    this.root = new THREE.Group();   // placed by the stage
    this.mount = new THREE.Group();  // moved by actions
    this.body = new THREE.Group();   // breathes
    this.root.add(this.mount); this.mount.add(this.body);
    Object.assign(this, { head: null, legs: [], arms: [], tail: [], flames: [], eyes: [], spin: [], mats: new Map() });
    this.float = false; this.weight = 1; this.mouth = V(0, 1.4, 1);
    this.phase = Math.random() * 6; this.flash = 0; this.flashColor = new THREE.Color('#fff'); this.act = null; this.nextBlink = 2;
  }
  mat(color, glow = 0, extra) {
    const key = color + glow + (extra ? JSON.stringify(extra) : '');
    if (!this.mats.has(key)) {
      const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.82, side: THREE.DoubleSide, ...extra });
      m.emissive.set(color).multiplyScalar(glow);
      m.userData.base = m.emissive.clone();
      this.mats.set(key, m);
    }
    return this.mats.get(key);
  }
  add(parent, geo, color, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], scale = [1, 1, 1], glow = 0, extra) {
    const m = new THREE.Mesh(geo, this.mat(color, glow, extra));
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(...scale);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  joint(parent, x, y, z, list) {
    const g = new THREE.Group();
    g.position.set(x, y, z); parent.add(g);
    if (list) list.push(g);
    return g;
  }
  eye(parent, x, y, z, r, iris, turn = 0) {
    const g = this.joint(parent, x, y, z, this.eyes);
    g.rotation.y = turn;
    const ball = new THREE.SphereGeometry(r, 12, 9);
    this.add(g, ball, '#fbf4e4', [], [], [1, 1.12, 0.7], 0.25);
    this.add(g, ball, iris, [0, 0, r * 0.32], [], [0.68, 0.8, 0.5], 0.5);
    this.add(g, ball, '#17110f', [0, 0, r * 0.5], [], [0.36, 0.55, 0.4]);
    this.add(g, ball, '#ffffff', [r * 0.2, r * 0.32, r * 0.66], [], [0.16, 0.16, 0.12], 1);
  }
  flame(parent, x, y, z, r, h) {
    const f = makeFlame(r, h);
    f.position.set(x, y, z); parent.add(f); this.flames.push(f);
    return f;
  }

  /** Starts a movement. Resolves when it has finished. */
  play(name, opts = {}) {
    if (this.act?.done) this.act.done();
    const dur = opts.dur || { enter: 0.9, lunge: 0.95, cast: 0.9, aura: 1.1, hit: 0.6, dodge: 0.65, faint: 1.5, win: 1e9 }[name];
    if (this.mixer) this.clip(name);
    return new Promise(done => { this.act = { name, t: 0, dur, dist: opts.dist || 0, done }; });
  }
  hurtFlash(color = '#ffffff') { this.flash = 1; this.flashColor.set(color); }

  reset() {
    this.act = null; this.flash = 0;
    this.mount.position.set(0, 0, 0); this.mount.rotation.set(0, 0, 0); this.mount.scale.set(1, 1, 1);
    this.root.visible = true;
  }

  update(t, dt) {
    const k = t + this.phase, slow = 1 / this.weight, m = this.mount;
    let run = 0, lift = 0, nod = 0;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);

    if (this.act) {
      const a = this.act; a.t += dt;
      const p = Math.min(1, a.t / a.dur), arc = Math.sin(p * PI);
      if (a.name === 'enter') {
        const fall = span(p, 0, 0.5), land = Math.sin(span(p, 0.5, 1) * PI);
        m.position.y = (1 - fall * fall) * 5;
        m.scale.set(1 + land * 0.16, 1 - land * 0.24, 1 + land * 0.16);
      } else if (a.name === 'lunge') {
        const back = Math.sin(span(p, 0, 0.3) * PI) * 0.55, go = span(p, 0.26, 0.46), home = ease(span(p, 0.58, 1));
        m.position.z = -back + a.dist * (go * go - home);
        m.position.y = Math.sin(go * PI) * 0.35 + Math.sin(home * PI) * 0.7;
        m.rotation.x = -back * 0.4 + Math.sin(span(p, 0.3, 0.6) * PI) * 0.35;
        run = go < 1 ? go * 1.2 : 0; lift = arc;
      } else if (a.name === 'cast') {
        const pull = Math.sin(span(p, 0, 0.5) * PI), push = Math.sin(span(p, 0.42, 1) * PI);
        m.rotation.x = -pull * 0.26 + push * 0.24; m.position.z = -pull * 0.3 + push * 0.4;
        nod = -pull * 0.35 + push * 0.3; lift = pull;
      } else if (a.name === 'aura') {
        m.position.y = arc * 0.35; m.scale.setScalar(1 + arc * 0.12); nod = -arc * 0.45; lift = arc;
      } else if (a.name === 'hit') {
        const s = (1 - p) ** 2;
        m.position.set(Math.sin(p * 34) * 0.16 * s, 0, -Math.sin(Math.min(1, p * 1.6) * PI) * 0.7 / this.weight);
        m.rotation.x = -arc * 0.24; nod = arc * 0.3;
      } else if (a.name === 'dodge') {
        m.position.set(arc * 1.3, arc * 0.35, 0); m.rotation.z = -arc * 0.3;
      } else if (a.name === 'faint') {
        const tip = span(p, 0.15, 0.6), sink = span(p, 0.72, 1);
        m.rotation.z = tip * tip * 1.45; m.position.y = Math.sin(tip * PI) * 0.18 + tip * 0.35 - sink * 0.9;
        m.scale.setScalar(1 - sink * 0.98); nod = 0.4 * p;
      } else if (a.name === 'win') {
        const hop = Math.abs(Math.sin(a.t * 4.6));
        m.position.y = hop * 0.5; m.rotation.y = Math.sin(a.t * 1.5) * 0.45; lift = 0.6 + hop * 0.4; nod = -0.2;
      }
      if (p >= 1) {
        a.done?.(); a.done = null;
        if (a.name !== 'faint') this.act = null; // a fainted Mok stays down
      }
    }

    const breath = Math.sin(k * 2.1 * slow);
    this.body.position.y = breath * 0.035 + (this.float ? Math.sin(k * 1.3) * 0.12 : 0);
    this.body.scale.set(1 + breath * 0.012, 1 + breath * 0.02, 1 + breath * 0.012);
    if (this.head) this.head.rotation.set(nod + Math.sin(k * 1.1) * 0.05, Math.sin(k * 0.63) * 0.16, Math.sin(k * 0.9) * 0.03);
    this.legs.forEach((l, i) => { l.rotation.x = run * Math.sin(t * 30 + (i % 3 ? PI : 0)) * 0.8; });
    this.arms.forEach((a, i) => {
      const side = i ? 1 : -1, b = a.userData;
      a.rotation.z = side * ((b.rest ?? 0.15) + Math.sin(k * (b.beat ?? 1.7) + i * 0.3) * (b.swing ?? 0.06) + lift * (b.raise ?? 1.6));
      a.rotation.x = -run * 0.9 - lift * (b.punch ?? 0);
    });
    this.tail.forEach((s, i) => {
      s.rotation.y = Math.sin(k * 2.2 - i * 0.55) * 0.13 * (1 + lift);
      s.rotation.x = (s.userData.bend ?? 0) + Math.sin(k * 1.5 - i * 0.6) * 0.06;
    });
    this.spin.forEach(s => { s.rotation.z = Math.sin(k * 1.4) * 0.05; });
    this.flames.forEach(f => f.tick(t));

    this.nextBlink -= dt;
    if (this.nextBlink < -0.13) this.nextBlink = 1.6 + Math.random() * 3.5;
    const shut = this.nextBlink < 0 || this.act?.name === 'hit' || this.act?.name === 'faint';
    this.eyes.forEach(e => { e.scale.y = shut ? 0.12 : 1; });

    if (this.flash > 0 || this.wasFlash) {
      this.flash = Math.max(0, this.flash - dt * 3.4);
      for (const mt of this.mats.values()) mt.emissive.copy(mt.userData.base).lerp(this.flashColor, this.flash * 0.75);
      this.wasFlash = this.flash > 0;
    }
    this.mixer?.update(dt);
  }

  /** Point in the world where breath attacks start. */
  mouthWorld() { this.root.updateWorldMatrix(true, true); return this.mount.localToWorld(this.mouth.clone()); }

  clip(name) {
    const want = { lunge: 'attack', enter: 'idle', aura: 'cast', dodge: 'idle' }[name] || name;
    const c = this.clips.find(x => x.name.toLowerCase() === want);
    if (!c) return;
    const a = this.mixer.clipAction(c).reset().setLoop(want === 'win' ? THREE.LoopRepeat : THREE.LoopOnce);
    a.clampWhenFinished = want === 'faint'; a.fadeIn(0.12).play();
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
  }
}

const builders = {
  cindram(r) {
    const coal = '#3a3233', coal2 = '#2a2425', ash = '#d8c4aa', hot = '#ff7a2b';
    r.add(r.body, ico(0.62, 1, 0.15), coal2, [0, 1.12, -0.05], [], [0.98, 0.9, 1.32]);
    // Fleece: curls around the back and flanks, every third one glowing
    for (let i = 0; i < 34; i++) {
      const u = i / 34, a = i * 2.4, y = 1 - u * 1.25, w = Math.sqrt(Math.max(0, 1 - y * y));
      const z = Math.sin(a) * w * 0.86 - 0.08;
      if (z > 0.72) continue;
      r.add(r.body, ico(0.21, 0, 0.3, i), i % 3 ? coal : hot, [Math.cos(a) * w * 0.62, 1.15 + y * 0.52, z], [i, i * 2, 0], [1, 1, 1], i % 3 ? 0 : 0.75);
    }
    const neck = r.head = r.joint(r.body, 0, 1.42, 0.72);
    r.add(neck, ico(0.3, 1, 0.1), ash, [0, 0.12, 0.2], [0.25, 0, 0], [0.92, 1, 1.05]);
    r.add(neck, ico(0.2, 1, 0.08), '#e9d9c1', [0, -0.04, 0.47], [0.2, 0, 0], [0.92, 0.8, 1.05]);
    r.add(neck, ico(0.07, 0, 0), '#5a3a34', [0, 0.03, 0.66], [], [1.3, 0.8, 0.7]);
    for (let i = 0; i < 5; i++) r.add(neck, ico(0.14, 0, 0.3, i), i % 2 ? hot : coal, [(i - 2) * 0.12, 0.42 - Math.abs(i - 2) * 0.03, 0.08], [i, 0, i], [1, 1, 1], i % 2 ? 0.75 : 0);
    for (const s of [-1, 1]) {
      r.eye(neck, s * 0.2, 0.18, 0.4, 0.088, '#ff8a2a', s * 0.42);
      // Horns curl out, back and round, heating up towards the tip
      for (let i = 0; i < 13; i++) {
        const u = i / 12, a = 1.9 - u * 5.4, R = 0.34 - u * 0.17;
        const c = new THREE.Color('#5b463e').lerp(new THREE.Color('#ff8b32'), u * u);
        r.add(neck, ico(0.125 - u * 0.075, 0, 0.1, i), '#' + c.getHexString(), [s * (0.3 + u * 0.24), 0.2 + Math.sin(a) * R, -0.02 + Math.cos(a) * R], [0, 0, i], [1, 1, 1], u * u * 0.9);
      }
      r.add(neck, cone(0.08, 0.24, 4), ash, [s * 0.36, 0.02, 0.12], [0, 0, -s * 1.9]);
      for (const z of [0.5, -0.58]) {
        const l = r.joint(r.mount, s * 0.32, 0.86, z, r.legs);
        r.add(l, limb(0.15, 0.09, 0.66), coal2);
        r.add(l, cyl(0.12, 0.15, 0.2, 6), ash, [0, -0.76, 0.02]);
      }
    }
    const t = r.joint(r.body, 0, 1.25, -0.88, r.tail);
    r.add(t, ico(0.17, 0, 0.3), hot, [0, 0, -0.06], [], [1, 1, 1], 0.7);
    r.mouth.set(0, 1.45, 1.4);
  },

  brazork(r) {
    const stone = '#9a8d7c', dark = '#6d6256', bronze = '#c58a3d', hot = '#ff7a2b';
    const prof = [[0.02, 0], [0.42, 0.02], [0.66, 0.2], [0.8, 0.5], [0.84, 0.82], [0.93, 0.88], [0.93, 1.02], [0.74, 1.02], [0.68, 0.86]].map(p => new THREE.Vector2(...p));
    r.add(r.body, rough(new THREE.LatheGeometry(prof, 11), 0.03), stone, [0, 0.55, 0]);
    r.add(r.body, new THREE.TorusGeometry(0.85, 0.055, 5, 22), bronze, [0, 1.3, 0], [PI / 2, 0, 0], [1, 1, 1], 0.12, { metalness: 0.5, roughness: 0.45 });
    for (let i = 0; i < 9; i++) r.add(r.body, ico(0.2, 0, 0.35, i), i % 2 ? hot : '#352b29', [Math.cos(i * 2.4) * 0.45, 1.47, Math.sin(i * 2.4) * 0.45], [i, i, 0], [1, 0.8, 1], i % 2 ? 0.9 : 0);
    const head = r.head = r.joint(r.body, 0, 1.5, 0);
    r.flame(head, 0, 0, 0, 0.5, 1.15); r.flame(head, 0.27, -0.03, 0.1, 0.24, 0.6); r.flame(head, -0.28, -0.03, -0.06, 0.26, 0.7);
    // Face carved into the bowl
    for (const s of [-1, 1]) {
      r.eye(r.body, s * 0.27, 1.13, 0.77, 0.13, '#ff9d2f', s * 0.3);
      r.add(r.body, new THREE.BoxGeometry(0.34, 0.09, 0.14), dark, [s * 0.28, 1.3, 0.83], [0, s * 0.3, s * -0.22]);
      const l = r.joint(r.mount, s * 0.36, 0.66, 0, r.legs);
      r.add(l, limb(0.2, 0.17, 0.44), dark);
      r.add(l, rough(new THREE.BoxGeometry(0.42, 0.22, 0.56), 0.1), stone, [0, -0.55, 0.08]);
      const a = r.joint(r.body, s * 0.86, 1.22, 0, r.arms);
      a.userData = { rest: 0.35, raise: 1.5, swing: 0.07 };
      r.add(a, limb(0.11, 0.09, 0.5), dark);
      r.add(a, new THREE.TorusGeometry(0.21, 0.07, 5, 12), bronze, [0, -0.7, 0], [0, PI / 2, 0], [1, 1, 1], 0.12, { metalness: 0.5, roughness: 0.45 });
    }
    r.add(r.body, new THREE.BoxGeometry(0.52, 0.17, 0.1), hot, [0, 0.83, 0.71], [0.42, 0, 0], [1, 1, 1], 0.9);
    for (let i = 0; i < 5; i++) r.add(r.body, cone(0.055, 0.16, 4), stone, [(i - 2) * 0.115, 0.83 + (i % 2 ? 0.04 : -0.04), 0.77], [i % 2 ? PI : 0, 0, 0]);
    r.weight = 1.5; r.mouth.set(0, 0.95, 1);
  },

  tarnox(r) {
    const hide = '#4f8790', dark = '#38666f', pale = '#a9c9bd', stone = '#8a8576';
    r.add(r.body, ico(0.85, 2, 0.07), hide, [0, 1.08, -0.1], [], [0.98, 0.78, 1.22]);
    r.add(r.body, ico(0.72, 1, 0.06), pale, [0, 0.86, 0], [], [0.96, 0.66, 1.18]);
    // The pond
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * PI * 2;
      r.add(r.body, ico(0.19, 0, 0.3, i), i % 3 ? stone : '#6f7d55', [Math.cos(a) * 0.64, 1.68, Math.sin(a) * 0.8 - 0.15], [i, i, 0], [1.1, 0.9, 1.1]);
    }
    r.add(r.body, cyl(0.62, 0.5, 0.12, 14), '#3cc0dd', [0, 1.7, -0.15], [], [1, 1, 1.25], 0.35, { roughness: 0.15 });
    r.add(r.body, cyl(0.2, 0.2, 0.03, 9), '#7fb04a', [0.2, 1.78, 0.1]);
    r.add(r.body, cyl(0.14, 0.14, 0.03, 9), '#93c257', [-0.18, 1.78, -0.42]);
    r.add(r.body, ico(0.075, 0, 0.2), '#f4a3c0', [0.2, 1.84, 0.1], [], [1, 0.9, 1], 0.3);
    for (let i = 0; i < 7; i++) {
      const s = r.joint(r.body, -0.42 + (i % 3) * 0.12, 1.7, -0.5 - (i % 2) * 0.2 + i * 0.03, r.tail);
      s.userData.bend = (i % 3 - 1) * 0.1;
      const h = 0.6 + (i * 37 % 10) / 22;
      r.add(s, cyl(0.018, 0.026, h, 4), '#7c9a45', [0, h / 2, 0]);
      if (i % 2) r.add(s, cyl(0.05, 0.05, 0.22, 6), '#7a4a2c', [0, h, 0]);
    }
    const head = r.head = r.joint(r.body, 0, 1.2, 0.82);
    r.add(head, ico(0.46, 1, 0.08), hide, [0, 0.06, 0.16], [], [1.05, 0.85, 0.95]);
    r.add(head, ico(0.42, 1, 0.07), '#6fa6a6', [0, -0.12, 0.48], [], [1.2, 0.66, 0.86]);
    r.add(head, ico(0.34, 1, 0.06), pale, [0, -0.28, 0.42], [], [1.2, 0.5, 0.9]);
    for (const s of [-1, 1]) {
      r.eye(head, s * 0.29, 0.25, 0.42, 0.1, '#f3c14a', s * 0.35);
      r.add(head, new THREE.BoxGeometry(0.26, 0.07, 0.1), dark, [s * 0.3, 0.38, 0.45], [0, s * 0.3, s * 0.12]);
      r.add(head, ico(0.05, 0, 0), dark, [s * 0.14, 0.03, 0.83]);
      r.add(head, cone(0.07, 0.3, 5), '#f3ead2', [s * 0.36, -0.14, 0.68], [0.25, 0, -s * 0.3]);
      r.add(head, ico(0.13, 0, 0.1), dark, [s * 0.42, 0.33, -0.02], [], [1, 0.9, 0.5]);
      for (const z of [0.55, -0.72]) {
        const l = r.joint(r.mount, s * 0.5, 0.74, z, r.legs);
        r.add(l, limb(0.27, 0.24, 0.62, 8), dark);
        r.add(l, cyl(0.26, 0.3, 0.14, 8), pale, [0, -0.67, 0.03]);
      }
    }
    r.weight = 1.7; r.mouth.set(0, 1.15, 1.75);
  },

  quillfin(r) {
    const deep = '#1f6d92', mid = '#3596b4', pale = '#cdeee6', coral = '#ff9f80';
    const sheet = { transparent: true, opacity: 0.93 };
    // A chain of segments: chest first, then an S-curve down into the tail
    let j = r.joint(r.body, 0, 1.5, 0), y = 0;
    const bends = [0.1, 0.35, 0.4, 0.3, 0, -0.45, -0.6, -0.65, -0.6, -0.5];
    bends.forEach((b, i) => {
      const s = r.joint(j, 0, y, 0, r.tail), R = 0.34 * (1 - i * 0.082);
      s.userData.bend = b;
      r.add(s, ico(R, 1, 0.05, i), i % 2 ? mid : deep, [0, -R * 0.5, 0], [], [0.95, 1.05, 1]);
      r.add(s, ico(R * 0.8, 1, 0.04, i), pale, [0, -R * 0.5, R * 0.34], [], [0.8, 1, 0.8]);
      if (i < 8) r.add(s, fan(0.3 - i * 0.02, 0.5, 2.1, 4, 0.03), coral, [0, -R * 0.4, -R * 0.75], [0, PI / 2, 0], [1, 1, 1], 0.15, sheet);
      j = s; y = -R * 1.05;
    });
    r.add(j, fan(0.62, -2.5, -0.64, 8), coral, [0, -0.05, 0], [], [1, 1, 1], 0.2, sheet);
    const head = r.head = r.joint(r.body, 0, 1.62, 0.06);
    r.add(head, ico(0.33, 1, 0.06), deep, [0, 0.17, 0.05], [], [0.95, 0.95, 1.1]);
    r.add(head, ico(0.2, 1, 0.05), mid, [0, 0.06, 0.42], [0.1, 0, 0], [0.9, 0.62, 1.3]);
    r.add(head, ico(0.17, 1, 0.04), pale, [0, -0.02, 0.38], [0.1, 0, 0], [0.9, 0.5, 1.3]);
    r.add(head, fan(0.66, 0.75, 2.5, 7), coral, [0, 0.25, -0.05], [0, PI / 2, 0], [1, 1, 1], 0.2, sheet);
    for (const s of [-1, 1]) {
      r.eye(head, s * 0.22, 0.22, 0.27, 0.105, '#ffd35c', s * 0.55);
      r.add(head, fan(0.32, -0.6, 0.9, 5, 0.04), coral, [s * 0.26, 0.12, -0.08], [0, s > 0 ? 0.5 : PI - 0.5, 0], [1, 1, 1], 0.2, sheet);
      const a = r.joint(r.body, s * 0.26, 1.34, 0, r.arms);
      a.userData = { rest: 0.1, swing: 0.32, beat: 3.1, raise: 0.5 };
      r.add(a, fan(1.05, -0.75, 0.6, 9, 0.06), coral, [0, 0, 0], [0.1, s > 0 ? 0.35 : PI - 0.35, 0], [1, 1, 1], 0.18, sheet);
      r.add(a, fan(0.55, -0.7, 0.5, 6, 0.08), mid, [0, 0, 0.03], [0.1, s > 0 ? 0.35 : PI - 0.35, 0]);
    }
    r.float = true; r.weight = 0.9; r.mouth.set(0, 1.7, 0.85);
  },

  mossgnarl(r) {
    const bark = '#7a5638', dark = '#53381f', wood = '#e0b981', moss = '#7fa53d';
    r.add(r.body, rough(cyl(0.6, 0.74, 1.35, 10), 0.07), bark, [0, 1.2, 0]);
    for (let i = 0; i < 11; i++) { const a = PI / 2 + (i + 1.6) / 13.2 * PI * 2; r.add(r.body, cyl(0.06, 0.1, 1.2, 4), dark, [Math.cos(a) * 0.66, 1.12, Math.sin(a) * 0.66], [Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1]); }
    // Sawn top with year rings
    r.add(r.body, cyl(0.6, 0.6, 0.05, 10), wood, [0, 1.89, 0]);
    for (const R of [0.18, 0.33, 0.47]) r.add(r.body, new THREE.TorusGeometry(R, 0.016, 4, 16), '#b0803f', [0, 1.92, 0], [PI / 2, 0, 0]);
    const head = r.head = r.joint(r.body, 0.08, 1.9, -0.05);
    r.add(head, cyl(0.025, 0.05, 0.5, 5), '#7c9a45', [0, 0.25, 0]);
    r.add(head, fan(0.36, 0.1, 1.3, 4, 0.05), '#a6d14e', [0, 0.45, 0], [0, 0.4, 0], [1, 1, 1], 0.2);
    r.add(head, fan(0.32, 1.9, 3, 4, 0.05), '#8dbb45', [0, 0.38, 0], [0, -0.3, 0], [1, 1, 1], 0.2);
    r.add(r.body, ico(0.2, 1, 0.1), bark, [0, 1.36, 0.72], [], [0.85, 1.1, 1]);
    for (const s of [-1, 1]) {
      r.eye(r.body, s * 0.26, 1.53, 0.62, 0.115, '#c8ec4f', s * 0.35);
      r.add(r.body, ico(0.2, 0, 0.2), moss, [s * 0.27, 1.72, 0.64], [0, 0, -s * 0.25], [1.15, 0.4, 0.6]);
      const l = r.joint(r.mount, s * 0.35, 0.62, 0, r.legs);
      r.add(l, limb(0.26, 0.24, 0.5), dark);
      for (let i = -1; i < 2; i++) r.add(l, cone(0.1, 0.36, 5), dark, [i * 0.15, -0.54, 0.24], [PI / 2 + 0.15, 0, -i * 0.35]);
      const a = r.joint(r.body, s * 0.7, 1.6, 0, r.arms);
      a.userData = { rest: 0.3, raise: 1.9, swing: 0.06 };
      r.add(a, ico(0.3, 1, 0.15), moss, [s * 0.03, 0.03, 0], [], [1, 0.72, 1]);
      r.add(a, limb(0.16, 0.2, 0.62), bark);
      r.add(a, rough(limb(0.25, 0.34, 0.62, 8), 0.07), bark, [0, -0.52, 0.05], [-0.25, 0, 0]);
      for (let i = -1; i < 2; i++) r.add(a, ico(0.13, 0, 0.15, i), wood, [i * 0.17, -1.14, 0.26]);
      // Shoulder mushrooms
      [[0, 0.2, 0, 1], [0.17, 0.12, 0.13, 0.65], [-0.12, 0.14, -0.14, 0.75]].forEach(([x, yy, z, q]) => {
        r.add(a, cyl(0.045, 0.06, 0.24, 5), '#f3e6cb', [s * x, yy + 0.06 * q, z], [], [q, q, q]);
        r.add(a, new THREE.SphereGeometry(0.17, 8, 4, 0, PI * 2, 0, PI / 2), '#e87a4a', [s * x, yy + 0.15 * q, z], [], [q, q, q], 0.25);
      });
    }
    r.add(r.body, new THREE.BoxGeometry(0.56, 0.13, 0.1), '#2b1a10', [0, 1.08, 0.69]);
    for (let i = 0; i < 4; i++) r.add(r.body, cone(0.06, 0.14, 4), wood, [(i - 1.5) * 0.14, i % 2 ? 1.12 : 1.04, 0.75], [i % 2 ? PI : 0, 0, 0]);
    r.weight = 1.5; r.mouth.set(0, 1.1, 1.1);
  },

  petalynx(r) {
    const fur = '#8fae5c', dark = '#5f7d3d', cream = '#f1ecc6', petal = '#c766b4', petal2 = '#e59ad0';
    r.add(r.body, ico(0.42, 1, 0.08), fur, [0, 1.02, 0.22], [], [0.9, 1, 1]);
    r.add(r.body, ico(0.4, 1, 0.08), fur, [0, 1, -0.4], [], [0.86, 0.92, 1.1]);
    r.add(r.body, ico(0.34, 1, 0.05), cream, [0, 0.92, 0.3], [], [0.8, 1, 1]);
    for (let i = 0; i < 4; i++) r.add(r.body, fan(0.22, 0.5, 2.6, 4, 0.04), dark, [0, 1.33 - i * 0.02, -0.1 - i * 0.19], [0, PI / 2, 0]);
    const head = r.head = r.joint(r.body, 0, 1.4, 0.48);
    // Thistle collar
    const collar = r.joint(head, 0, -0.03, 0.02, r.spin);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * PI * 2, k = i % 2;
      r.add(collar, cone(0.075, k ? 0.52 : 0.4, 4), k ? petal : petal2, [Math.cos(a) * 0.4, Math.sin(a) * 0.4, k ? -0.07 : 0.02], [0, 0, a - PI / 2], [1, 1, 0.5], 0.22);
    }
    r.add(head, ico(0.33, 1, 0.05), fur, [0, 0.08, 0.16], [], [1.06, 0.92, 0.95]);
    r.add(head, ico(0.17, 1, 0.04), cream, [0, -0.03, 0.42], [], [1.2, 0.78, 0.8]);
    r.add(head, ico(0.05, 0, 0), '#8c3f72', [0, 0.04, 0.56], [], [1.2, 0.8, 0.8]);
    for (const s of [-1, 1]) {
      r.eye(head, s * 0.16, 0.16, 0.4, 0.09, '#ffbe3d', s * 0.3);
      // Leaf ears
      r.add(head, fan(0.48, 1.05, 2.1, 4, 0.04), dark, [s * 0.21, 0.24, 0.1], [0, 0, -s * 0.32]);
      r.add(head, fan(0.3, 1.15, 2, 2, 0.02), petal2, [s * 0.21, 0.27, 0.15], [0, 0, -s * 0.32]);
      r.add(head, cone(0.06, 0.24, 4), cream, [s * 0.34, -0.06, 0.24], [0, 0, s * 2.1]);
      for (const z of [0.34, -0.56]) {
        const l = r.joint(r.mount, s * 0.23, 0.86, z, r.legs);
        r.add(l, limb(0.13, 0.075, 0.76), fur);
        r.add(l, ico(0.12, 0, 0.06), cream, [0, -0.78, 0.06], [], [1, 0.65, 1.35]);
      }
    }
    // Vine tail ending in a thistle head
    let j = r.joint(r.body, 0, 1.12, -0.78, r.tail); j.userData.bend = -0.75;
    for (let i = 0; i < 7; i++) {
      r.add(j, limb(0.055, 0.045, 0.26, 5), dark, [0, 0, 0], [PI / 2, 0, 0]);
      if (i % 2) r.add(j, fan(0.17, 0.2, 1.3, 3, 0.03), fur, [0, 0.03, -0.1], [0, i, 0]);
      const n = r.joint(j, 0, 0, -0.24, r.tail); n.userData.bend = i < 3 ? 0.42 : -0.2; j = n;
    }
    r.add(j, ico(0.14, 1, 0.1), dark, [0, 0, -0.06]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; r.add(j, cone(0.05, 0.3, 4), i % 2 ? petal : petal2, [Math.cos(a) * 0.08, Math.sin(a) * 0.08, -0.24], [-PI / 2 + Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35], [1, 1, 1], 0.25); }
    r.weight = 0.8; r.mouth.set(0, 1.4, 1.15);
  },

  // Follows a child's pen drawing: small head, huge round body, uneven ears, dot eyes, W mouth, patches where they were drawn.
  brawlorian(r) {
    const fur = '#f2e4cb', ink = '#474c8c', line = '#2b2d52', pink = '#e59aa2';
    const coat = (parent, geo, balls, pos, snap = 0.035) => patches(geo, balls, snap).forEach((g, i) => r.add(parent, g, i ? ink : fur, pos));
    coat(r.body, ico(1, 9, 0.018).scale(0.7, 0.76, 0.66),
      [[-0.45, 0.54, 0.19, 0.19], [0.45, 0.4, 0.38, 0.25], [0.3, -0.52, 0.4, 0.2], [-0.38, -0.54, 0.3, 0.17], [-0.2, 0.25, -0.6, 0.27]], [0, 0.75, 0]);

    const head = r.head = r.joint(r.body, 0, 1.46, 0.08);
    coat(head, ico(1, 7, 0.018).scale(0.31, 0.35, 0.29), [[-0.14, 0.29, 0.1, 0.14], [0.22, -0.08, 0.19, 0.12]], [0, 0.29, 0], 0.02);
    // One ear flops outwards, the other stands tall
    for (const [x, y, tilt, h] of [[-0.23, 0.53, 0.8, 0.34], [0.17, 0.6, -0.08, 0.38]]) {
      const ear = r.joint(head, x, y, 0); ear.rotation.z = tilt;
      r.add(ear, cone(0.14, h, 4), fur, [0, h * 0.3, 0], [0, PI / 4, 0], [1, 1, 0.75]);
      r.add(ear, cone(0.085, h * 0.68, 4), pink, [0, h * 0.24, 0.045], [0, PI / 4, 0], [1, 1, 0.75]);
    }
    for (const [x, y] of [[-0.14, 0.35], [0.1, 0.39]]) {
      const e = r.joint(head, x, y, 0.262, r.eyes);
      r.add(e, new THREE.SphereGeometry(0.042, 10, 8), line, [], [], [0.85, 1.15, 0.6]);
      r.add(e, new THREE.SphereGeometry(0.012, 6, 5), '#ffffff', [0.012, 0.02, 0.024], [], [1, 1, 1], 1);
    }
    for (const x of [-0.075, 0.015]) r.add(head, new THREE.TorusGeometry(0.045, 0.011, 4, 9, PI), line, [x, 0.15, 0.262], [0.4, 0, PI]);
    for (const [s, y, turn] of [[-1, 0.3, 0.6], [-1, 0.27, 0.25], [-1, 0.23, 0.1], [1, 0.27, 0.14], [1, 0.23, -0.1], [1, 0.19, -0.5]]) {
      r.add(head, cyl(0.005, 0.009, 0.32, 4).translate(0, 0.16, 0), line, [s * 0.27, y, 0.12], [0, 0, -s * (PI / 2 - turn)]);
    }

    // Two long front legs resting on the belly; they are the fists
    for (const s of [-1, 1]) {
      const a = r.joint(r.body, s * 0.21, 1.17, 0.47, r.arms);
      a.userData = { rest: 0, swing: 0.015, raise: 0.18, punch: 1.35 };
      coat(a, tube([[0, 0, 0], [0, -0.35, 0.15], [0, -0.75, 0.19], [0, -1.02, 0.2]], u => u > 0.98 ? 0.02 : 0.115 + Math.sin(u * PI) * 0.015 + (u > 0.72 ? 0.02 : 0), 16, 10), s < 0 ? [[-0.12, -0.48, 0.2, 0.13]] : []);
      for (const x of [-0.045, 0.045]) r.add(a, cyl(0.011, 0.011, 0.17, 4), line, [x, -0.87, 0.343], [-0.02, 0, 0]);
    }

    // Thick tail, curling up at one side to a point
    const t = r.joint(r.body, 0.42, 0.24, -0.12, r.tail);
    coat(t, tube([[0, 0, 0], [0.3, 0.08, -0.02], [0.55, 0.42, 0], [0.62, 0.8, 0], [0.5, 1.12, 0]], u => 0.012 + 0.145 * Math.sqrt(Math.max(0, 1 - ((u - 0.35) / 0.65) ** 2 * (u > 0.35 ? 1 : 0))), 22, 10),
      [[0.45, 1.02, 0.05, 0.24], [0.5, 0.2, 0.05, 0.17]]);
    r.weight = 1.25; r.mouth.set(0, 1.65, 0.8);
  },

  // Follows a child's drawing: drooping head with spiral eyes, two different fan wings, red triangles, fringed tail, brown fluffy feet.
  goran(r) {
    const blue = '#41629c', blue2 = '#365387', yellow = '#f5d32b', red = '#dc3f24', brown = '#7d4238', grey = '#6c6a66', orange = '#ee6a2c';
    const ball = new THREE.SphereGeometry(1, 14, 10);
    // Bumpy body, thin where the tail begins
    r.add(r.body, rough(tube([[0, 1.42, 0.62], [0, 1.4, 0.15], [0, 1.33, -0.4], [0, 1.3, -0.85], [0, 1.38, -1.15]], u => 0.29 + Math.sin(u * 9.4 + 0.5) * 0.045 - u ** 5 * 0.24, 20, 9), 0.015), blue);
    for (const [y, z] of [[1.7, 0.36], [1.68, 0], [1.58, -0.4], [1.58, -0.78]]) r.add(r.body, cone(0.13, 0.24, 4), red, [0, y + 0.03, z], [0, PI / 4, 0], [1, 1, 1], 0.2);

    const head = r.head = r.joint(r.body, 0, 1.46, 0.66);
    r.add(head, ico(1, 3, 0.03).scale(0.42, 0.38, 0.5), blue, [0, 0.02, 0.32], [0.2, 0, 0]);
    // Wide orange mouth low on the face, a little spike at each end
    r.add(head, tube([[-0.39, -0.06, 0.52], [-0.24, -0.13, 0.75], [0, -0.16, 0.83], [0.24, -0.13, 0.75], [0.39, -0.06, 0.52]], () => 0.04, 14, 6), orange, [], [], [1, 1, 1], 0.2);
    for (const s of [-1, 1]) {
      r.add(head, cone(0.035, 0.18, 4), grey, [s * 0.45, -0.05, 0.52], [0, 0, -s * 1.9]);
      const e = r.joint(head, s * 0.19, 0.22, 0.63, r.eyes); e.rotation.set(-0.45, s * 0.3, 0);
      const g = r.joint(e, 0, 0, 0); g.rotation.z = -s * 0.35;
      r.add(g, ball, '#fbf8ee', [], [], [0.125, 0.16, 0.06], 0.25);
      for (const [R, y] of [[0.095, -0.02], [0.062, -0.03], [0.032, -0.035]]) r.add(g, new THREE.TorusGeometry(R, 0.009, 4, 16), grey, [0, y, 0.062 - R * 0.12]);
      r.add(g, ball, '#1d1b1a', [0, -0.035, 0.06], [], [0.016, 0.016, 0.01]);
    }

    // A fan with a scalloped edge, from angle a0 to a1
    const frill = (R, a0, a1, n) => {
      const p = [], at = i => { const a = a0 + (a1 - a0) * i / (n * 4), k = R * (0.9 + 0.1 * Math.sqrt(Math.abs(Math.sin(i / 4 * PI)))); return [Math.cos(a) * k, Math.sin(a) * k, Math.floor(i / 4) % 2 ? 0.04 : -0.04]; };
      for (let i = 0; i < n * 4; i++) p.push(0, 0, 0, ...at(i), ...at(i + 1));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
    };
    const bone = (parent, len, a, w0, w1, color) => r.add(parent, rough(cyl(w1, w0, len, 6).translate(0, len / 2, 0), 0.03), color, [], [0, 0, a - PI / 2], [1, 1, 0.8]);
    // As drawn, the wings differ: one has a blue edge on both sides, the other only along the back
    for (const s of [-1, 1]) {
      const a = r.joint(r.body, s * 0.2, 1.46, 0.02, r.arms);
      a.userData = { rest: 0.3, swing: 0.24, beat: 2.6, raise: 0.55 };
      const w = r.joint(a, 0, 0, 0); w.rotation.set(-0.55, s < 0 ? PI : 0, 0); if (s < 0) w.rotation.x = 0.55;
      bone(w, 0.56, 0.12, 0.17, 0.12, blue);
      const f = r.joint(w, 0.5, 0.06, 0);
      r.add(f, frill(1.05, s < 0 ? -0.42 : -0.55, s < 0 ? 0.72 : 0.85, 12), yellow, [], [], [1, 1, 1], 0.22);
      bone(f, 0.98, s < 0 ? -0.46 : -0.6, 0.1, 0.05, blue2);
      if (s < 0) bone(f, 1.02, 0.76, 0.1, 0.06, blue);
      for (const q of s < 0 ? [0.15] : [-0.15, 0.35, 0.85]) bone(f, 0.92, q, 0.014, 0.01, grey);
    }

    // Broad tail with a fringe
    const t = r.joint(r.body, 0, 1.38, -1.1, r.tail); t.userData.bend = 0.5;
    const fan2 = r.joint(t, 0, 0, 0); fan2.rotation.set(-PI / 2, 0, 0);
    r.add(fan2, frill(0.85, PI / 2 - 0.62, PI / 2 + 0.62, 9), blue2, [], [], [1, 1, 1], 0.08);
    for (let i = 0; i < 9; i++) { const q = PI / 2 + (i - 4) * 0.135; r.add(fan2, cone(0.055, 0.2, 5), blue, [Math.cos(q) * 0.84, Math.sin(q) * 0.84, 0], [0, 0, q - PI / 2]); }

    // Thin legs, close together, with brown fluff for feet
    for (const s of [-1, 1]) {
      const l = r.joint(r.body, s * 0.14, 1.14, -0.32, r.legs), k = r.joint(l, 0, 0, 0); k.rotation.set(0.32, 0, s * 0.12);
      r.add(k, limb(0.075, 0.06, 0.62, 6), blue2);
      for (let i = 0; i < 9; i++) r.add(k, ico(0.105, 0, 0.25, i + s), brown, [Math.cos(i * 2.4) * 0.09, -0.68 + (i % 3 - 1) * 0.06, 0.05 + Math.sin(i * 2.4) * 0.13], [i, i, 0]);
    }
    r.float = true; r.weight = 0.95; r.mouth.set(0, 1.35, 1.5);
  },
};

const loader = new GLTFLoader();

/** Swaps in a GLB file: scaled to 2 units tall, feet on the ground. Uses clips named idle, attack, cast, hit, faint, win if present. */
export async function useGLB(rig, url) {
  const g = await loader.loadAsync(url), obj = g.scene;
  const size = new THREE.Box3().setFromObject(obj), h = size.max.y - size.min.y || 1;
  obj.scale.multiplyScalar(2 / h); obj.position.y = -size.min.y * 2 / h;
  for (const l of ['legs', 'arms', 'tail', 'flames', 'eyes', 'spin']) rig[l] = [];
  rig.head = null; rig.float = false; rig.mats.clear();
  rig.body.clear(); [...rig.mount.children].forEach(c => { if (c !== rig.body) rig.mount.remove(c); });
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    for (const m of [].concat(o.material)) if (m.emissive) { m.userData.base = m.emissive.clone(); rig.mats.set(m.uuid, m); }
  });
  rig.body.add(obj);
  rig.clips = g.animations; rig.mixer = new THREE.AnimationMixer(obj);
  const idle = g.animations.find(c => c.name.toLowerCase() === 'idle');
  if (idle) rig.mixer.clipAction(idle).play();
}

export function makeMok(cid) {
  const r = new Rig(cid);
  builders[cid](r);
  if (MOKI[cid].glb) useGLB(r, MOKI[cid].glb).catch(e => console.warn('Could not load 3D model for', cid, e));
  return r;
}
