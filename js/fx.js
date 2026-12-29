// Attack effects: bursts, projectiles, rings, falling things. Everything removes itself when done.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rough, sculpt, melt, egg, stick, spun } from './models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PALETTE = {
  ember: ['#ffd76a', '#ff8a2b', '#e2431e'],
  tide:  ['#d9fbff', '#4fc6e6', '#2386c4'],
  bloom: ['#e4f59a', '#9acb45', '#e08ac6'],
  brawl: ['#fff0ea', '#e0665c', '#8f2f2f'],
  sky:   ['#ffffff', '#c4baff', '#7f86e0'],
  electric: ['#fffbd0', '#f8d233', '#f09a1a'],
  ice:     ['#ffffff', '#96dcda', '#5aa8d8'],
  poison:  ['#ecc6f0', '#b054b4', '#7bc043'],
  ground:  ['#f3dfa8', '#c9964a', '#7d5a34'],
  psychic: ['#ffe0ea', '#fb6b98', '#a04ce0'],
  bug:     ['#f0f59a', '#a9bb20', '#5d6d16'],
  rock:    ['#ded0a0', '#a08a4a', '#6b6258'],
  ghost:   ['#f2ecff', '#8f78c8', '#4b3a86'],
  dark:    ['#b9a6d0', '#4f4060', '#231c2e'],
  steel:   ['#ffffff', '#b4b8d0', '#6e7690'],
  fairy:   ['#fff4c0', '#f58fd0', '#ffffff'],
  drake: ['#ffe08a', '#ff7a2b', '#c9304f'],
  plain: ['#ffffff', '#b9c4d6', '#f2d85c'],
  heart: ['#ff9db8', '#ff4f7d', '#e01440'],
  alarm: ['#fff1b0', '#ffc02e', '#ff7a2b'],
  food:  ['#ffffff', '#fff4e6', '#ffffff'],
  toilet: ['#7fd0ea', '#a0672f', '#e8f6fb'],
  waterfall: ['#ffffff', '#7fdcf5', '#2f9fd8'],
  speed: ['#ffffff', '#ffb27a', '#b06a9a'],
  sword: ['#ffffff', '#fff1dc', '#f2dfc2'],
  roll:  ['#fffaf0', '#f0dcb4', '#d9bd8a'],
  dough: ['#f3d59c', '#d9a255', '#e8c07e'],
  avalanche: ['#c4c7c9', '#85888b', '#55575a'],
  pampuch: ['#fffaf0', '#f3e3c4', '#fb8db0'],
  mud:   ['#8a5a36', '#6b4226', '#b98a5e'],
  wild:  ['#fff3d6', '#d9bf92', '#a48a66'],
  heal:  ['#f3ffd0', '#a9f08a', '#5fd3a0'],
};
/** A puffy heart, like a balloon: a ball whose outline is stretched into a heart. */
const heart = (() => {
  const edge = new THREE.Shape().moveTo(0, 0.5).bezierCurveTo(0.25, 1.25, 1.2, 1.15, 1.2, 0.4).bezierCurveTo(1.2, -0.2, 0.5, -0.65, 0, -1.15).getPoints(40).map(q => [Math.atan2(q.x, q.y), Math.hypot(q.x, q.y)]);
  const far = a => { const k = Math.max(1, edge.findIndex(q => q[0] >= a - 1e-6)), [a0, r0] = edge[k - 1], [a1, r1] = edge[k]; return r0 + (r1 - r0) * Math.min(1, (a - a0) / (a1 - a0 || 1)); };
  const N = 24, M = 10, pos = [], tri = []; // N steps around, starting at the notch; M from front to back
  for (let m = 0; m <= M; m++) for (let n = 0; n < N; n++) {
    const a = n / N * Math.PI * 2, b = m / M * Math.PI, r = far(a > Math.PI ? Math.PI * 2 - a : a) * Math.sin(b);
    pos.push(Math.sin(a) * r, Math.cos(a) * r, Math.cos(b) * 0.62);
    if (m < M) { const o = m * N + n, q = m * N + (n + 1) % N; tri.push(o, q, o + N, q, q + N, o + N); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const nor = g.attributes.normal; for (let n = 0; n < N; n++) { nor.setXYZ(n, 0, 0, 1); nor.setXYZ(M * N + n, 0, 0, -1); }
  return g;
})();
/** A music note for the alarm. */
const note = mergeGeometries([new THREE.SphereGeometry(0.42, 14, 10).scale(1.15, 0.85, 0.75).translate(-0.3, -0.75, 0), new THREE.CylinderGeometry(0.09, 0.09, 1.7, 8).translate(0.1, 0.05, 0),
  new THREE.CapsuleGeometry(0.13, 0.55, 4, 8).rotateZ(0.8).translate(0.35, 0.7, 0)]);
/** Pierogi, sausages and gherkins, each with its own colours. */
const food = (() => {
  const mix = (p, q, k) => new THREE.Color(p).lerp(new THREE.Color(q), Math.max(0, Math.min(1, k))), rim = Array.from({ length: 9 }, (_, i) => { const a = (0.04 + i / 8 * 0.92) * Math.PI; return egg([Math.cos(a) * 1.05, Math.sin(a) * 0.85, 0], [0.17, 0.17, 0.1]); });
  const half = melt(0.12, egg([0, 0.05, 0], [0.98, 0.78, 0.45]), ...rim), pierog = (x, y, z) => Math.max(half(x, y, z), -y); pierog.min = [half.min[0], -0.1, half.min[2]]; pierog.max = half.max;
  const arc = (R, r) => melt(0.1, ...[-0.7, -0.25, 0.2].map(a => stick([Math.sin(a) * R, Math.cos(a) * R - R, 0], r, [Math.sin(a + 0.5) * R, Math.cos(a + 0.5) * R - R, 0], r)));
  return [sculpt(pierog, 0.13, (x, y, z) => mix('#e8bd74', '#fff0cf', Math.hypot(x, y * 1.2) < 0.75 ? 1 : 0.35)), sculpt(arc(1.5, 0.3), 0.13, (x, y, z, up) => mix('#8e2f1a', '#cf5a30', 0.5 + up * 0.5)),
    sculpt(arc(2.6, 0.36), 0.13, (x, y, z, up) => mix('#3f7a2a', '#8fc04a', 0.4 + up * 0.4 + Math.sin(x * 14) * Math.sin(z * 13) * 0.3))];
})();
const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.48 : 1.1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15); })();
const flash = (() => { const s = new THREE.Shape(); [[0.25, 1.3], [-0.55, -0.1], [-0.05, -0.1], [-0.3, -1.3], [0.6, 0.25], [0.1, 0.25], [0.55, 1.3]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }).translate(0, 0, -0.11); })();
/** The finishers of the newer types: pieces [shape, colour, position, scale, turn, see-through]. */
const BIG = (() => {
  const ball = new THREE.IcosahedronGeometry(1, 3), low = rough(new THREE.IcosahedronGeometry(1, 1), 0.18), tube = new THREE.CylinderGeometry(1, 1, 1, 20), cone = new THREE.ConeGeometry(1, 1, 7), box = new THREE.BoxGeometry(1, 1, 1), hoop = new THREE.TorusGeometry(1, 0.09, 10, 44), dome = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const all = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * Math.PI * 2)), eyes = (y, z, x, r, color = '#1c1826') => [-x, x].map(q => [ball, color, [q, y, z], r]);
  return {
    electric: [[ball, '#fff6b0', [0, 0, 0], 1], [ball, '#f8d233', [0, 0, 0], 1.45, 0, 0.35], ...all(7, (i, a) => [flash, '#ffd21f', [Math.cos(a) * 1.75, Math.sin(i * 2.4) * 0.8, Math.sin(a) * 1.75], 0.8, [0, -a, i]])],
    ice: [[low, '#c9f1f5', [0, 0.2, 0], [1.7, 1.2, 1.5]], [cone, '#8fd3e8', [0, -1.3, 0], [1.4, -2.4, 1.3]], [cone, '#f4fdff', [0.2, 1.5, 0], [1, 1.5, 0.9]], [cone, '#e2f8ff', [-0.9, 1, 0.3], [0.6, 1.1, 0.6]]],
    poison: [[ball, '#9f49a8', [0, 0, 0], [1.5, 1.3, 1.5], 0, 0.88], ...all(9, (i, a) => [ball, i % 2 ? '#8ccf4a' : '#c779cc', [Math.cos(a) * 1.25, Math.sin(i * 2.1) * 0.8, Math.sin(a) * 1.25], 0.22 + i % 3 * 0.12]), ...all(5, (i, a) => [ball, '#9f49a8', [Math.cos(a) * 0.8, -1.4 - i % 2 * 0.4, Math.sin(a) * 0.8], [0.22, 0.5, 0.22]])],
    ground: [[dome, '#7fae4a', [0, 0, 0], [2, 1.5, 2]], [dome, '#8d6335', [0, 0.05, 0], [1.95, -1.5, 1.95]], ...all(5, (i, a) => [low, '#6e4b28', [Math.cos(a) * 1.3, -0.9, Math.sin(a) * 1.3], 0.5]), [tube, '#7a5638', [0.3, 1.8, 0], [0.12, 0.8, 0.12]], [low, '#5f9a3a', [0.3, 2.4, 0], 0.55]],
    psychic: [[ball, '#fb6b98', [0, 0, 0], 0.9], [ball, '#ffd0e0', [0, 0, 0], 1.25, 0, 0.35], ...all(4, i => [hoop, i % 2 ? '#b06cf0' : '#ff9fc0', [0, 0, 0], 1.5 + i * 0.16, [i * 0.8, i * 1.1, 0]])],
    bug: [[dome, '#a3b61f', [0, 0, -0.1], [1.35, 1.25, 1.75]], [box, '#4f5c14', [0, 0.62, -0.15], [0.07, 1.26, 3.1]], [ball, '#3a4412', [0, 0.2, 1.75], [0.75, 0.6, 0.6]], [cone, '#2b330e', [0, 0.75, 2.35], [0.22, 1.5, 0.22], [0.7, 0, 0]], ...eyes(0.42, 2.12, 0.36, 0.17, '#ffffff'), ...eyes(0.42, 2.26, 0.36, 0.08), ...all(6, i => [tube, '#2b330e', [i % 2 ? 1.45 : -1.45, -0.25, (i >> 1) * 1 - 1], [0.09, 1.1, 0.09], [0, 0, i % 2 ? 0.8 : -0.8]])],
    rock: [[low, '#a08a5a', [0, 0, 0], [1.7, 1.5, 1.6]], [low, '#857650', [0.9, 0.7, 0.4], 0.75], [low, '#b8a672', [-0.9, -0.4, 0.6], 0.8], [low, '#7a6d4c', [0.1, -0.8, -0.9], 0.8]],
    ghost: [[dome, '#f6f2ff', [0, 0.4, 0], [1.3, 1.4, 1.3], 0, 0.92], [new THREE.CylinderGeometry(1.3, 1.6, 1.7, 26, 1, true), '#f1ecff', [0, -0.45, 0], 1, 0, 0.92], ...all(8, (i, a) => [ball, '#e4dcfa', [Math.cos(a) * 1.4, -1.3, Math.sin(a) * 1.4], [0.42, 0.4, 0.42]]), ...eyes(0.75, 1.12, 0.42, [0.2, 0.3, 0.14]), [ball, '#1c1826', [0, 0.05, 1.3], [0.24, 0.36, 0.12]], ...[-1, 1].map(q => [ball, '#f6f2ff', [q * 1.5, 0, 0.5], [0.55, 0.3, 0.3], [0, 0, q * 0.6]])],
    dark: [[ball, '#2a2236', [0, 0, 0], 1.55], [ball, '#7a5fa8', [0, 0, 0], 1.85, 0, 0.3], ...all(6, (i, a) => [ball, '#1a1424', [Math.cos(a) * 1.3, Math.sin(i * 2.3) * 0.85, Math.sin(a) * 1.3], [0.34, 0.34, 0.34]])],
    steel: [[box, '#8f97ad', [0, 0.75, 0], [2.7, 0.75, 1.15]], [cone, '#a9b0c4', [1.9, 0.78, 0], [0.4, 1.3, 0.55], [0, 0, -Math.PI / 2]], [box, '#747c92', [0, 0.05, 0], [1.1, 0.8, 0.8]], [box, '#8f97ad', [0, -0.55, 0], [1.9, 0.5, 1.2]]],
    fairy: [[star, '#ffe27a', [0, 0, 0], 1.7], [star, '#ffffff', [0, 0, 0], [1, 1, 1.5]], ...all(6, (i, a) => [star, i % 2 ? '#ff9fdc' : '#fff2b0', [Math.cos(a) * 2, Math.sin(a) * 1.7, 0.2], 0.35, [0, 0, i]])],
  };
})();
/** Pampuch Time: a giant steamed bun with a clock on both sides. The seventh value makes a hand run, in turns per second. */
BIG.pampuch = (() => {
  const ball = new THREE.SphereGeometry(1, 36, 24), disc = new THREE.CylinderGeometry(1, 1, 1, 40).rotateX(Math.PI / 2), hoop = new THREE.TorusGeometry(1, 0.08, 10, 48), hand = new THREE.CapsuleGeometry(0.07, 0.8, 4, 10).translate(0, 0.4, 0), out = [[ball, '#fbf0da', [0, 0, 0], [2, 1.5, 1.55]], [ball, '#fffaf0', [0, 1.36, 0], [0.34, 0.14, 0.34]]];
  for (const s of [1, -1]) out.push([disc, '#ffffff', [0, 0.02, s * 1.5], [1.05, 1.05, 0.12]], [hoop, '#fb6b98', [0, 0.02, s * 1.55], 1.07], ...Array.from({ length: 12 }, (_, i) => [ball, '#5b3b8c', [Math.sin(i / 6 * Math.PI) * 0.86, 0.02 + Math.cos(i / 6 * Math.PI) * 0.86, s * 1.57], i % 3 ? 0.045 : 0.085]), [hand, '#3b2a5e', [0, 0.02, s * 1.62], [1, 0.95, 0.6], [0, 0, 0], 1, -s * 1.6], [hand, '#3b2a5e', [0, 0.02, s * 1.62], [1.3, 0.62, 0.6], [0, 0, 2], 1, -s * 0.3], [ball, '#fb6b98', [0, 0.02, s * 1.66], 0.1]);
  return out;
})();
const GLOWS = ['electric', 'psychic', 'fairy'];
/** Things with a shape are lit so that they look round; all other particles glow evenly. */
const LIT = { heart: { roughness: 0.22, emissive: '#7a1230', emissiveIntensity: 0.55 }, alarm: { roughness: 0.25, emissive: '#8a4a00', emissiveIntensity: 0.6 }, food: { roughness: 0.55, emissive: '#3a2412', emissiveIntensity: 0.5, vertexColors: true },
  sword: { roughness: 0.6, emissive: '#3a2412', emissiveIntensity: 0.5, vertexColors: true }, dough: { roughness: 0.6, emissive: '#6b4417', emissiveIntensity: 0.45 },
  pampuch: { roughness: 0.6, emissive: '#8a6a4a', emissiveIntensity: 0.4 }, mud: { roughness: 0.22, emissive: '#2a170b', emissiveIntensity: 0.5 } };
const particle = el => LIT[el] ? new THREE.MeshStandardMaterial({ fog: false, ...LIT[el] }) : new THREE.MeshBasicMaterial({ fog: false });
/** n particles; types with several shapes take turns. */
const cloud = (el, n) => {
  const g = new THREE.Group(), shapes = [].concat(GEO[el]), k = shapes.length, c = new THREE.Color();
  const parts = shapes.map((s, j) => { const m = new THREE.InstancedMesh(s, particle(el), Math.ceil((n - j) / k)); m.frustumCulled = false; g.add(m); return m; });
  for (let i = 0; i < n; i++) parts[i % k].setColorAt(Math.floor(i / k), c.set(PALETTE[el][i % 3]));
  g.put = (i, matrix) => parts[i % k].setMatrixAt(Math.floor(i / k), matrix); g.done = () => parts.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  return g;
};
/** A wooden toy sword. */
const sword = sculpt(melt(0.04, egg([0, 0.5, 0], [0.24, 1.05, 0.1]), stick([-0.45, -0.35, 0], 0.1, [0.45, -0.35, 0], 0.1), stick([0, -0.4, 0], 0.11, [0, -0.95, 0], 0.13)), 0.09, (x, y) => (y < -0.2 ? '#8a5a32' : '#d3a567'));
const GEO = {
  pampuch: new THREE.SphereGeometry(1, 16, 12).scale(1.1, 0.8, 1), mud: rough(new THREE.IcosahedronGeometry(0.95, 2), 0.12),
  speed: new THREE.SphereGeometry(1, 8, 6).scale(0.14, 0.14, 3.2), sword, roll: new THREE.IcosahedronGeometry(0.8, 2), dough: new THREE.IcosahedronGeometry(1, 2).scale(0.62, 1, 0.66), avalanche: new THREE.DodecahedronGeometry(0.95),
  heart, food, alarm: note, toilet: new THREE.IcosahedronGeometry(0.8, 1), plain: new THREE.IcosahedronGeometry(0.8, 1),
  waterfall: new THREE.IcosahedronGeometry(0.8, 1), ember: new THREE.TetrahedronGeometry(1), tide: new THREE.IcosahedronGeometry(0.8, 0),
  bloom: new THREE.OctahedronGeometry(1).scale(1, 0.18, 0.55), wild: new THREE.DodecahedronGeometry(0.8), brawl: new THREE.OctahedronGeometry(1), sky: new THREE.OctahedronGeometry(1.1).scale(1, 0.12, 0.35), drake: new THREE.TetrahedronGeometry(1), heal: new THREE.OctahedronGeometry(0.8),
  electric: flash, ice: new THREE.OctahedronGeometry(1).scale(0.55, 1.3, 0.55), poison: new THREE.IcosahedronGeometry(0.8, 2), ground: new THREE.DodecahedronGeometry(0.8), psychic: new THREE.TorusGeometry(0.7, 0.16, 8, 20), bug: new THREE.IcosahedronGeometry(0.8, 1).scale(0.6, 0.6, 1.1),
  rock: new THREE.DodecahedronGeometry(0.95), ghost: new THREE.IcosahedronGeometry(0.8, 2).scale(0.8, 1.2, 0.8), dark: new THREE.TetrahedronGeometry(1.1), steel: new THREE.CylinderGeometry(0.8, 0.8, 0.45, 6), fairy: star,
};

const KEEP = new Set([...Object.values(GEO).flat(), ...Object.values(BIG).flat().map(p => p[0])]); // used again and again

export class FX {
  constructor(scene) { this.scene = scene; this.live = new Set(); this.dummy = new THREE.Object3D(); }

  /** tick(age 0..1, dt, seconds) runs every frame for dur seconds; resolves at the end. */
  run(obj, dur, tick) {
    tick(0, 0, 0); // put everything in place before it is first drawn
    this.scene.add(obj);
    return new Promise(done => this.live.add({ obj, dur, tick, t: 0, done }));
  }
  update(dt) {
    for (const e of [...this.live]) {
      e.t += dt;
      const p = Math.min(1, e.t / e.dur);
      e.tick(p, dt, e.t);
      if (p >= 1) { this.live.delete(e); this.drop(e.obj); e.done(); }
    }
  }
  drop(obj) {
    obj.removeFromParent();
    obj.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !KEEP.has(o.geometry)) o.geometry.dispose(); o.material?.dispose(); });
  }
  clear() { for (const e of this.live) { this.drop(e.obj); e.done(); } this.live.clear(); }

  burst(at, el, { n = 26, speed = 4, life = 0.8, size = 0.12, grav = -5, up = 1.5, dir = null, spread = 1 } = {}) {
    const m = cloud(el, n);
    const ps = Array.from({ length: n }, () => {
      const v = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.35 + Math.random() * 0.65) * spread);
      v.y += up; if (dir) v.addScaledVector(dir, speed);
      return { p: at.clone(), v, s: size * (0.5 + Math.random()), r: Math.random() * 9 };
    });
    return this.run(m, life, (p, dt) => {
      ps.forEach((q, i) => {
        q.v.y += grav * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < 0.06) { q.p.y = 0.06; q.v.multiplyScalar(0.6); }
        this.dummy.position.copy(q.p); this.dummy.rotation.set(q.r + p * 8, q.r * 2, p * 6); this.dummy.scale.setScalar(q.s * (1 - p * p));
        this.dummy.updateMatrix(); m.put(i, this.dummy.matrix);
      });
      m.done();
    });
  }

  ring(at, color, { r = 3, life = 0.6, y = 0.1 } = {}) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, y, at.z);
    return this.run(m, life, p => { m.scale.setScalar(0.3 + r * (1 - (1 - p) ** 3)); m.material.opacity = 1 - p; });
  }

  bolt(from, to, el, size = 0.35) {
    const g = new THREE.Group(), col = PALETTE[el];
    g.add(new THREE.Mesh(rough(new THREE.IcosahedronGeometry(size, 1), 0.25), new THREE.MeshBasicMaterial({ color: col[0], fog: false })));
    g.add(new THREE.Mesh(rough(new THREE.IcosahedronGeometry(size * 1.5, 1), 0.3, 3), new THREE.MeshBasicMaterial({ color: col[1], transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    let trail = 0; const dir = to.clone().sub(from).normalize();
    return this.run(g, 0.5, (p, dt, s) => {
      g.position.lerpVectors(from, to, p * p * 0.6 + p * 0.4); g.position.y += Math.sin(p * Math.PI) * 0.5;
      g.rotation.set(s * 9, s * 13, 0);
      if ((trail += dt) > 0.035) { trail = 0; this.burst(g.position, el, { n: 5, speed: 1.2, life: 0.4, size: size * 0.35, up: 0.3, grav: 0, dir: dir.clone().multiplyScalar(-0.6) }); }
    });
  }

  spray(from, to, el) {
    const dir = to.clone().sub(from), far = dir.length(), shaped = !!LIT[el], n = el === 'alarm' || el === 'sword' ? 26 : shaped ? 44 : 70; dir.normalize();
    if (el === 'alarm') this.waves(from, to);
    const m = cloud(el, n);
    const ps = Array.from({ length: n }, () => { return { d: Math.random() * 0.5, x: Math.random() - 0.5, y: Math.random() - 0.5, s: 0.07 + Math.random() * 0.1, r: Math.random() * 9 }; });
    const side = V(dir.z, 0, -dir.x);
    return this.run(m, 0.95, (p, dt, s) => {
      ps.forEach((q, i) => {
        const u = (s - q.d) / 0.45, on = u > 0 && u < 1;
        this.dummy.position.copy(from).addScaledVector(dir, far * u).addScaledVector(side, q.x * u * 1.9 + Math.sin(s * 14 + q.r) * 0.1);
        this.dummy.position.y += q.y * u * 1.6; if (el === 'heart' || el === 'alarm') this.dummy.rotation.set(0, Math.PI / 2 + Math.sin(s * 5 + q.r) * 0.95, Math.sin(s * 5 + q.r) * 0.35); // upright, so that they read as hearts
        else if (el === 'speed') this.dummy.rotation.set(0, 0, 0);
        else if (el === 'sword') this.dummy.rotation.set(Math.sign(dir.z) * Math.PI / 2, s * 9 + q.r, 0, 'YXZ'); // point first
        else this.dummy.rotation.set(q.r + s * 7, q.r, s * 5);
        this.dummy.scale.setScalar(on ? q.s * (0.6 + u) * (el === 'sword' ? 2.3 : shaped ? 1.65 : 1) : 0);
        this.dummy.updateMatrix(); m.put(i, this.dummy.matrix);
      });
      m.done();
    });
  }

  /** A puddle of mud that spreads under the target and dries up again. */
  puddle(at) {
    const g = new THREE.Group(), geo = rough(new THREE.SphereGeometry(1, 40, 10), 0.03);
    for (const [x, z, r] of [[0, 0, 1.7], [1.2, 0.5, 0.75], [-1.1, 0.7, 0.85], [0.4, -1.3, 0.7], [-0.8, -1, 0.6]]) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.12, transparent: true })); m.position.set(x, 0, z); m.scale.set(r, 0.07, r); m.receiveShadow = true; g.add(m); }
    g.position.set(at.x, 0.03, at.z);
    return this.run(g, 2.6, (p, dt, s) => { const k = 0.05 + 0.95 * (1 - (1 - Math.min(1, s / 0.45)) ** 3); g.scale.set(k, 1, k); g.children.forEach(m => { m.material.opacity = Math.min(1, (1 - p) * 3); }); }).then(() => geo.dispose());
  }

  /** Rings of sound that grow on their way to the target. */
  waves(from, to) {
    const g = new THREE.Group(), n = 6, dir = to.clone().sub(from);
    for (let i = 0; i < n; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 40), new THREE.MeshBasicMaterial({ color: PALETTE.alarm[i % 3], transparent: true, depthWrite: false, fog: false })));
    const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
    return this.run(g, 1, (p, dt, s) => g.children.forEach((m, i) => {
      const u = (s - i * 0.09) / 0.5; m.visible = u > 0 && u < 1; if (!m.visible) return;
      m.position.copy(from).addScaledVector(dir, u); m.quaternion.copy(turn); m.scale.setScalar(0.15 + u * 1.15 + Math.sin(s * 40 + i) * 0.03); m.material.opacity = 0.95 * Math.min(1, (1 - u) * 3);
    }));
  }

  /** The big finishers: a small sun, a wave or an old tree drops on the target. */
  sky(to, el) {
    if (el === 'waterfall') return this.waterfall(to);
    if (el === 'avalanche') return this.avalanche(to);
    const g = new THREE.Group(), glow = (geo, color, o = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: o < 1, opacity: o, depthWrite: o === 1, fog: false })); g.add(m); return m; };
    if (el === 'ember' || el === 'drake') { glow(rough(new THREE.IcosahedronGeometry(1.15, 2), 0.16), '#ffe08a'); glow(rough(new THREE.IcosahedronGeometry(1.5, 1), 0.25), '#ff7a2b', 0.45); glow(rough(new THREE.IcosahedronGeometry(1.9, 1), 0.3), '#e2431e', 0.25); }
    else if (el === 'tide') { glow(rough(new THREE.SphereGeometry(1.5, 12, 8), 0.2).scale(1.1, 1.3, 1.1), '#2a93c9', 0.85); glow(rough(new THREE.SphereGeometry(1.2, 10, 7), 0.25).scale(1, 1.5, 1), '#a9f0ff', 0.6); }
    else if (BIG[el]) for (const [geo, color, at, size, turn, o = 1, runs] of BIG[el]) {
      const side = THREE.DoubleSide, clear = o < 1, look = { color, side, transparent: clear, opacity: o, depthWrite: !clear };
      const m = new THREE.Mesh(geo, GLOWS.includes(el) ? new THREE.MeshBasicMaterial({ ...look, fog: false }) : new THREE.MeshStandardMaterial({ ...look, roughness: el === 'steel' || el === 'ice' ? 0.3 : 0.75, emissive: color, emissiveIntensity: 0.18 }));
      m.position.set(...at); m.scale.set(...[].concat(size, size, size).slice(0, 3)); if (turn) m.rotation.set(...turn); m.castShadow = !clear; m.userData.runs = runs; m.userData.from = m.rotation.z; g.add(m);
    }
    else if (el === 'toilet') {
      const china = new THREE.MeshStandardMaterial({ color: '#fbfcff', roughness: 0.16, emissive: '#8f9fb5', emissiveIntensity: 0.22 }), part = (geo, x, y, z, color) => { const m = new THREE.Mesh(geo, color ? new THREE.MeshStandardMaterial({ color, roughness: 0.35 }) : china.clone()); m.position.set(x, y, z); g.add(m); return m; };
      const bowl = spun([[0, -1.1, 0, 0], [0, -1.08, 0.62, 0.72], [0, -0.8, 0.5, 0.58], [0, -0.4, 0.48, 0.55], [0, 0, 0.8, 0.98, 0.12], [0, 0.35, 0.98, 1.2, 0.2], [0, 0.45, 0.98, 1.2, 0.2], [0, 0.46, 0.75, 0.95, 0.2], [0, 0.2, 0.62, 0.78, 0.2], [0, 0.12, 0, 0, 0.2]], 40, 36, () => '#ffffff');
      part(bowl, 0, 0, 0).material.side = THREE.DoubleSide; part(new THREE.CylinderGeometry(1, 1, 0.05, 32).scale(0.7, 1, 0.9), 0, 0.3, 0.2, '#8a5a2b'); // well and truly clogged
      part(new THREE.TorusGeometry(0.86, 0.13, 12, 40).rotateX(Math.PI / 2).scale(1, 0.8, 1.22), 0, 0.52, 0.2); part(new THREE.CylinderGeometry(1, 1, 0.12, 36).rotateX(Math.PI / 2).scale(0.92, 1.1, 1), 0, 1.6, -0.86).rotation.x = -0.12;
      part(new THREE.BoxGeometry(1.7, 1.35, 0.6), 0, 1.15, -1.3); part(new THREE.BoxGeometry(1.84, 0.16, 0.74), 0, 1.88, -1.3); part(new THREE.CapsuleGeometry(0.07, 0.28, 4, 10).rotateZ(Math.PI / 2), -0.55, 1.5, -0.95, '#c9a53a');
      g.children.forEach(m => { m.castShadow = true; });
    }
    else if (el === 'brawl') { // a giant paw, pads down
      const part = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, flatShading: true, emissive: color, emissiveIntensity: 0.2 })); m.position.set(x, y, z); g.add(m); };
      part(rough(new THREE.CylinderGeometry(0.8, 0.95, 4, 10), 0.05), '#f2e4cb', 0, 2.2, 0); part(rough(new THREE.IcosahedronGeometry(1.35, 2), 0.05).scale(1, 0.6, 1), '#f2e4cb', 0, 0.2, 0);
      part(new THREE.IcosahedronGeometry(0.6, 1).scale(1.1, 0.4, 0.9), '#e59aa2', 0, -0.5, -0.2);
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.62, z = 1.05 - Math.abs(i - 1.5) * 0.25; part(rough(new THREE.IcosahedronGeometry(0.46, 1), 0.05, i), '#f2e4cb', x, 0, z); part(new THREE.IcosahedronGeometry(0.22, 1).scale(1, 0.5, 1), '#e59aa2', x, -0.38, z); }
    }
    else {
      const wood = new THREE.MeshStandardMaterial({ color: '#7a5638', flatShading: true }), leaf = new THREE.MeshStandardMaterial({ color: '#7fae3a', flatShading: true });
      g.add(new THREE.Mesh(rough(new THREE.CylinderGeometry(0.4, 0.6, 4.4, 9), 0.08), wood));
      for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(rough(new THREE.IcosahedronGeometry(0.95, 1), 0.25, i), leaf.clone()); m.position.set(Math.cos(i * 0.9) * 0.9, 2 + (i % 3) * 0.5, Math.sin(i * 0.9) * 0.9); g.add(m); }
    }
    return this.run(g, 1.05, (p, dt, s) => {
      const f = Math.max(0, (p - 0.3) / 0.7);
      g.position.set(to.x, 11 - f * f * 10, to.z); g.scale.setScalar(0.25 + Math.min(1, p / 0.3) * 0.75);
      if (el === 'bloom') g.rotation.z = f * 1.2; else if (el === 'toilet') g.rotation.set(0.25 - f * 0.25, s * 2.2 - 0.6, Math.sin(s * 9) * 0.12); else if (el === 'ghost' || el === 'bug' || el === 'steel' || el === 'ice') g.rotation.set(0, Math.PI * (to.z < 0 ? 0 : 1) + Math.sin(s * 6) * 0.35, Math.sin(s * 8) * 0.12); else if (el === 'pampuch') { g.rotation.set(0, 1.15 + Math.sin(s * 5) * 0.25, Math.sin(s * 7) * 0.08); for (const m of g.children) if (m.userData.runs) m.rotation.z = m.userData.from + s * m.userData.runs * Math.PI * 2; } else if (el === 'fairy') g.rotation.set(0, Math.sin(s * 4) * 0.5, s * 2); else if (el !== 'brawl') g.rotation.y = s * 5;
    }).then(() => {
      this.ring(to, PALETTE[el][1], { r: 6, life: 0.8 }); this.ring(to, PALETTE[el][0], { r: 4, life: 0.6 });
      this.burst(V(to.x, 0.8, to.z), el, { n: 80, speed: 8, life: 1.2, size: 0.22, up: 4, grav: -9 });
    });
  }

  /** A curtain of water pours down on the target and foams at the bottom. Resolves when it lands; the water runs on for a moment. */
  waterfall(to) {
    const g = new THREE.Group(), TOP = 10, sheets = [[1.35, '#2b93cf', 0.55], [1.12, '#5fcdf0', 0.5], [0.85, '#d6f7ff', 0.45]].map(([w, color, opacity], n) => {
      const geo = new THREE.CylinderGeometry(w, w * 1.15, TOP, 28, 24, true).translate(0, -TOP / 2, 0), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      m.renderOrder = 3 + n; g.add(m); return { m, base: geo.attributes.position.array.slice(), n };
    });
    const N = 110, streaks = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.05, 1, 3, 6), new THREE.MeshBasicMaterial({ fog: false }), N), F = 46, foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3, 2), new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#7fb8d0', emissiveIntensity: 0.5, fog: false }), F), c = new THREE.Color();
    for (const [m, n] of [[streaks, N], [foam, F]]) { m.frustumCulled = false; g.add(m); for (let i = 0; i < n; i++) m.setColorAt(i, c.set(m === foam ? (i % 3 ? '#ffffff' : '#c9f2ff') : PALETTE.waterfall[i % 3])); }
    const drops = Array.from({ length: N }, () => ({ a: Math.random() * 6.3, r: 0.9 + Math.random() * 0.62, d: Math.random(), v: 1.5 + Math.random() * 0.8, l: 0.5 + Math.random() }));
    const puffs = Array.from({ length: F }, () => ({ a: Math.random() * 6.3, r: 0.9 + Math.random() * 1.5, s: 0.5 + Math.random() * 0.8, d: Math.random() }));
    g.position.set(to.x, 0, to.z);
    let landed; const hit = new Promise(ok => { landed = ok; });
    const end = this.run(g, 1.75, (p, dt, s) => {
      if (s >= 0.6) landed();
      const land = Math.min(1, s / 0.6), head = TOP * (1 - land * land), tail = TOP * (1 - Math.max(0, (s - 1.2) / 0.5) ** 2), high = Math.max(0.001, tail - head); // the water lies between head and tail
      sheets.forEach(({ m, base, n }) => {
        const q = m.geometry.attributes.position;
        for (let i = 0; i < q.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], w = 1 + 0.09 * Math.sin(Math.atan2(z, x) * (5 + n * 2) + n) + 0.05 * Math.sin(y * 2.4 + s * 26 + n * 2); q.setXYZ(i, x * w, y, z * w); }
        q.needsUpdate = true; m.position.y = tail; m.scale.y = high / TOP;
      });
      drops.forEach((q, i) => {
        const y = TOP * (1 - (s * q.v + q.d) % 1), on = y > head && y < tail;
        this.dummy.position.set(Math.cos(q.a) * q.r, y, Math.sin(q.a) * q.r); this.dummy.rotation.set(0, 0, 0); this.dummy.scale.set(on ? 1 : 0, on ? q.l : 0, on ? 1 : 0); this.dummy.updateMatrix(); streaks.setMatrixAt(i, this.dummy.matrix);
      });
      const out = Math.max(0, Math.min(1, (s - 0.55) / 0.25)) * (1 - Math.max(0, (s - 1.35) / 0.4));
      puffs.forEach((q, i) => {
        const u = (s * 1.9 + q.d) % 1, r = q.r * (0.75 + u * 0.7);
        this.dummy.position.set(Math.cos(q.a) * r, 0.1 + Math.sin(u * Math.PI) * 0.65 * q.s, Math.sin(q.a) * r); this.dummy.scale.setScalar(Math.max(0, out) * q.s * Math.sin(u * Math.PI)); this.dummy.updateMatrix(); foam.setMatrixAt(i, this.dummy.matrix);
      });
      streaks.instanceMatrix.needsUpdate = foam.instanceMatrix.needsUpdate = true;
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, PALETTE.waterfall[1], { r: 6, life: 0.9 }); this.ring(to, PALETTE.waterfall[0], { r: 4, life: 0.7 });
      this.burst(V(to.x, 0.6, to.z), 'waterfall', { n: 80, speed: 7, life: 1.2, size: 0.17, up: 5, grav: -11 });
    });
  }

  /** Stones of all sizes tumble down one after another, bounce off and roll away. Resolves with the biggest one. */
  avalanche(to) {
    const g = new THREE.Group(), N = 20, shapes = [1, 2, 3].map(n => rough(new THREE.IcosahedronGeometry(1, 1), 0.3, n));
    const stones = Array.from({ length: N }, (_, i) => {
      const last = i === N - 1, size = last ? 1.25 : 0.32 + (i * 0.37 % 1) * 0.5, m = new THREE.Mesh(shapes[i % 3], new THREE.MeshStandardMaterial({ color: PALETTE.avalanche[i % 3], flatShading: true, roughness: 0.9, emissive: PALETTE.avalanche[2], emissiveIntensity: 0.25 }));
      m.castShadow = true; m.scale.set(size, size * 0.8, size * 0.9); g.add(m);
      return { m, size, land: last ? 1.05 : 0.4 + i / N * 0.68, x: last ? 0 : (Math.random() - 0.5) * 1.9, z: last ? 0 : (Math.random() - 0.5) * 1.9, a: Math.random() * 6.3, v: 1.6 + Math.random() * 2.4, r: 3 + Math.random() * 6 };
    });
    g.position.set(to.x, 0, to.z);
    let landed; const hit = new Promise(ok => { landed = ok; }), base = 1.5; // where they meet the target
    const end = this.run(g, 1.9, (p, dt, s) => {
      if (s >= 1.05) landed();
      for (const q of stones) {
        const u = s - q.land, down = Math.max(0, 1 + u / 0.4); let y = 11 - (11 - base) * down * down, out = 0;
        if (u > 0) { out = u * q.v; y = Math.max(q.size * 0.7, base + 2.4 * u - 9 * u * u); }
        q.m.visible = u > -0.4; q.m.position.set(q.x + Math.cos(q.a) * out, y, q.z + Math.sin(q.a) * out); q.m.rotation.set(s * q.r, q.a, s * q.r * 0.6);
        const k = Math.min(1, (1.9 - s) / 0.25); q.m.scale.set(q.size * k, q.size * 0.8 * k, q.size * 0.9 * k);
      }
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, PALETTE.avalanche[0], { r: 6, life: 0.8 }); this.burst(V(to.x, 0.6, to.z), 'avalanche', { n: 70, speed: 7, life: 1.1, size: 0.17, up: 4, grav: -11 });
    });
  }

  aura(at, el) {
    this.ring(at, PALETTE[el][1], { r: 2.2, life: 0.9 });
    setTimeout(() => this.ring(at, PALETTE[el][0], { r: 2.8, life: 0.8 }), 220);
    return this.burst(V(at.x, 0.3, at.z), el, { n: 44, speed: 1.8, life: 1.25, size: 0.1, grav: 2.2, up: 1.6 });
  }

  shield(at) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), new THREE.MeshBasicMaterial({ color: '#ffd591', wireframe: true, transparent: true, fog: false }));
    m.position.set(at.x, 1.2, at.z);
    return this.run(m, 1, (p, dt, s) => { m.scale.setScalar(0.6 + Math.min(1, p * 4) * 0.4); m.rotation.y = s; m.material.opacity = Math.sin(p * Math.PI) * 0.9; });
  }
}
