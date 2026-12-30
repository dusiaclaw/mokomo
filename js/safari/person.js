// The player in Safari: a child with a backpack, made from choices (js/safari/rules.js, LOOKS). Everything is built here, no pictures are needed.
import * as THREE from 'three';
import { sculpt, stick, egg, melt, carve, wedge } from '../models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const HAIRS = ['Short', 'Messy', 'Ponytail', 'Long', 'Curls', 'Plaits'];
export const PAINTS = {
  hairColor: ['#3a2618', '#6b4226', '#a8672f', '#e2b04a', '#c4502a', '#1f2126', '#7d5bd0'],
  skin: ['#f7d3b5', '#eab98f', '#c98f62', '#94603c', '#5f3d29'],
  shirt: ['#e4573d', '#f0a92e', '#4fa85a', '#2f8fd0', '#7a62c9', '#ee7fa6', '#f3ead6'],
  legsColor: ['#3d5a80', '#55606b', '#7a5a3a', '#2f7a5f', '#a53f4a', '#d9c49a'],
  capColor: ['#e4573d', '#f0a92e', '#4fa85a', '#2f8fd0', '#7a62c9', '#ee7fa6', '#f3ead6'], // the same as the shirts
};
/** The colour itself: one of the paints, or a colour the player has mixed. */
export const colorOf = (look, k) => { const v = look[k] ?? look.shirt; return typeof v === 'string' ? v : PAINTS[k][v]; };
const made = new Map(); // shapes are worked out once
const once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
const white = () => '#ffffff', soft = (k, f, cell = 0.03) => once(k, () => sculpt(f(), cell, white));
/** Takes a round hole out of a shape. */
const without = (a, b, r = 0.03) => carve(r, a, (x, y, z) => -b(x, y, z));
const above = h => { const f = (x, y) => y - h; f.min = [-1, -1, -1]; f.max = [1, 1, 1]; return f; };

// Hair around the middle of the head; the face looks along +z
const FACE = egg([0, -0.1, 0.27], [0.25, 0.24, 0.25]);
const scalp = (low, more = 0) => without(without(egg([0, 0.035, -0.02], [0.305 + more, 0.3 + more, 0.3 + more]), FACE), above(low), 0.05);
const cutTop = low => { const s = egg([0, 0.035, -0.02], [0.305, 0.3, 0.3]), f = (x, y, z) => Math.max(s(x, y, z), low - y, -FACE(x, y, z)); f.min = s.min; f.max = s.max; return f; };
const HAIR = [
  () => melt(0.07, cutTop(-0.1), egg([0.1, 0.2, 0.2], [0.16, 0.08, 0.1]), egg([-0.1, 0.215, 0.19], [0.13, 0.075, 0.1])),
  () => melt(0.06, cutTop(-0.08), ...[[-0.2, 0.27, 0.1, -0.29, 0.38], [0, 0.3, 0.14, 0.03, 0.45], [0.19, 0.27, 0.08, 0.31, 0.36], [-0.08, 0.3, -0.1, -0.13, 0.45], [0.14, 0.28, -0.13, 0.22, 0.41], [-0.26, 0.12, -0.08, -0.38, 0.17], [0.26, 0.12, -0.08, 0.38, 0.15], [0.07, 0.22, 0.22, 0.13, 0.27]].map(([x, y, z, X, Y]) => stick([x, y, z], 0.1, [X, Y, z * 1.25], 0.022))),
  () => melt(0.06, cutTop(-0.08), egg([0.08, 0.2, 0.2], [0.18, 0.075, 0.1]), egg([0, 0.12, -0.34], [0.09, 0.09, 0.09]), stick([0, 0.1, -0.4], 0.085, [0, -0.12, -0.5], 0.1), stick([0, -0.12, -0.5], 0.1, [0, -0.36, -0.46], 0.03)),
  () => melt(0.08, cutTop(-0.12), egg([0.1, 0.2, 0.19], [0.17, 0.08, 0.1]), egg([-0.13, 0.19, 0.18], [0.13, 0.08, 0.1]), stick([-0.25, 0, -0.06], 0.1, [-0.24, -0.4, -0.08], 0.075), stick([0.25, 0, -0.06], 0.1, [0.24, -0.4, -0.08], 0.075), stick([0, 0, -0.2], 0.18, [0, -0.38, -0.19], 0.13)),
  () => melt(0.035, cutTop(-0.08), ...Array.from({ length: 26 }, (_, i) => { const y = 1 - (i + 0.5) / 26 * 1.25, a = i * 2.4, r = Math.sqrt(1 - y * y), p = [Math.cos(a) * r * 0.3, 0.05 + y * 0.29, Math.sin(a) * r * 0.29 - 0.03]; return p[2] > 0.12 && p[1] < 0.15 ? null : egg(p, [0.095, 0.095, 0.095]); }).filter(Boolean)),
  () => melt(0.06, cutTop(-0.08), egg([0.1, 0.2, 0.2], [0.15, 0.07, 0.09]), egg([-0.1, 0.2, 0.2], [0.15, 0.07, 0.09]), ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(k => egg([s * (0.29 + k * 0.012), -0.07 - k * 0.1, 0.0 + k * 0.01], [0.072 - k * 0.006, 0.068, 0.072 - k * 0.006])))),
];

export function makePerson(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const col = k => colorOf(look, k), mats = {}, M = (c, r = 0.75) => (mats[c + r] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r }));
  const put = (home, geo, color, [x, y, z] = [0, 0, 0], r) => { const m = new THREE.Mesh(geo, M(color, r)); m.position.set(x, y, z); m.castShadow = true; home.add(m); return m; }, joint = (home, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); home.add(g); return g; };
  const skin = col('skin'), shirt = col('shirt'), pants = col('legsColor'), hair = col('hairColor'), skirt = look.legs === 1, ball = once('ball', () => new THREE.SphereGeometry(1, 22, 16));
  const dot = (home, color, p, s, r) => { const m = put(home, ball, color, p, r); m.scale.set(...s); return m; };
  // Body
  put(body, soft('trunk', () => melt(0.1, egg([0, 0.76, 0], [0.19, 0.15, 0.15]), stick([0, 0.84, 0], 0.17, [0, 1.0, 0], 0.15), stick([-0.13, 1.03, 0], 0.075, [0.13, 1.03, 0], 0.075))), shirt); put(body, soft('neck', () => stick([0, 1.05, 0], 0.07, [0, 1.17, 0], 0.07)), skin);
  put(body, once('hem', () => new THREE.TorusGeometry(0.172, 0.022, 8, 28).rotateX(PI / 2).scale(1.08, 1, 0.88)), '#fff3d6', [0, 0.7, 0]);
  if (skirt) put(body, once('skirt', () => new THREE.LatheGeometry([[0.16, 0.06], [0.185, 0], [0.25, -0.13], [0.31, -0.24], [0.3, -0.25], [0.15, -0.05]].map(p => new THREE.Vector2(...p)), 28)), pants, [0, 0.72, 0]); else put(body, soft('hips', () => egg([0, 0.64, 0], [0.18, 0.12, 0.145])), pants);
  const legs = [-1, 1].map(s => { const j = joint(body, s * 0.095, 0.62, 0); put(j, soft('leg', () => stick([0, 0, 0], 0.085, [0, -0.5, 0], 0.065)), skirt ? skin : pants); if (skirt) put(j, soft('sock', () => stick([0, -0.36, 0], 0.075, [0, -0.5, 0], 0.072)), '#fff3d6'); put(j, soft('shoe', () => melt(0.05, egg([0, -0.555, 0.055], [0.085, 0.06, 0.145]), egg([0, -0.53, -0.02], [0.08, 0.075, 0.08]))), '#8a4b2a'); put(j, once('sole', () => new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20).scale(1, 1, 1.65)), '#fff3d6', [0, -0.605, 0.05]); return j; });
  const arms = [-1, 1].map(s => { const j = joint(body, s * 0.2, 1.03, 0); j.rotation.z = s * 0.2; put(j, soft('sleeve', () => stick([0, 0, 0], 0.075, [0, -0.13, 0], 0.075)), shirt); put(j, soft('arm', () => stick([0, -0.12, 0], 0.052, [0, -0.33, 0.02], 0.046)), skin); put(j, soft('hand', () => melt(0.03, egg([0, -0.38, 0.03], [0.055, 0.065, 0.06]), egg([0, -0.35, 0.085], [0.024, 0.03, 0.035])), 0.02), skin); return j; });
  // Backpack with the sketchbook looking out
  const pack = joint(body, 0, 0.9, -0.21); put(pack, soft('pack', () => melt(0.05, wedge([0, 0, 0], [0.19, 0.16], [0.1, 0.085], 0.2, 0.07), wedge([0, -0.08, -0.09], [0.13, 0.12], [0.06, 0.05], 0.09, 0.04))), '#c98a3c'); put(pack, once('flap', () => new THREE.BoxGeometry(0.27, 0.05, 0.03)), '#7c4d22', [0, 0.05, -0.105]);
  const book = put(pack, once('book', () => new THREE.BoxGeometry(0.21, 0.26, 0.045)), '#fff3d6', [0.03, 0.2, -0.01]); book.rotation.z = -0.16; const cover = put(pack, once('cover', () => new THREE.BoxGeometry(0.225, 0.27, 0.02)), '#2f8fd0', [0.03, 0.2, -0.04]); cover.rotation.z = -0.16; put(pack, once('pencil', () => new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6)), '#f3b04b', [-0.11, 0.24, 0]).rotation.z = 0.12;
  for (const s of [-1, 1]) put(body, once('strap' + s, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.12, 1.06, -0.15), V(s * 0.13, 1.115, 0), V(s * 0.135, 1.0, 0.15), V(s * 0.15, 0.85, 0.13), V(s * 0.17, 0.8, -0.05)]), 18, 0.022, 7)), '#7c4d22');
  // Head
  const head = joint(body, 0, 1.38, 0); put(head, soft('head', () => melt(0.06, egg([0, 0, 0], [0.275, 0.28, 0.265]), egg([0, -0.13, 0.05], [0.2, 0.14, 0.18]), egg([-0.275, -0.03, 0], [0.045, 0.07, 0.05]), egg([0.275, -0.03, 0], [0.045, 0.07, 0.05]), egg([0, -0.055, 0.268], [0.032, 0.028, 0.035]))), skin);
  const style = HAIR[look.hair] || HAIR[0], flat = () => { const s = style(), f = (x, y, z) => Math.max(s(x, y, z), y - 0.11 - z * 0.15); f.min = s.min; f.max = s.max; return f; }; // under a cap only the lower hair shows
  put(head, look.cap === 1 ? soft('flat' + look.hair, flat, 0.026) : soft('hair' + look.hair, style, 0.026), hair, [0, 0, 0], 0.6); if (look.hair === 2 || look.hair === 5) for (const p of look.hair === 2 ? [[0, 0.12, -0.36]] : [[-0.325, -0.41, 0.03], [0.325, -0.41, 0.03]]) dot(head, shirt, p, look.hair === 2 ? [0.07, 0.07, 0.04] : [0.05, 0.035, 0.05]);
  const eyes = [-1, 1].map(s => { const e = joint(head, s * 0.105, 0.0, 0.232); dot(e, '#ffffff', [0, 0, 0], [0.058, 0.072, 0.026], 0.3); const p = joint(e, 0, 0, 0.012); dot(p, '#4a2f1d', [0, 0, 0.008], [0.036, 0.046, 0.014], 0.25); dot(p, '#14100d', [0, 0, 0.014], [0.021, 0.028, 0.0105], 0.2); dot(p, '#ffffff', [0.012, 0.018, 0.023], [0.009, 0.011, 0.005], 0.2); e.rotation.y = s * 0.33; e.pupil = p; const b = put(head, once('brow', () => new THREE.CapsuleGeometry(0.013, 0.075, 4, 8).rotateZ(PI / 2)), hair, [s * 0.108, 0.108, 0.25]); b.rotation.set(-0.3, s * 0.36, -s * 0.12); return e; });
  const cheek = '#' + new THREE.Color(skin).lerp(new THREE.Color('#e8604c'), 0.38).getHexString(); for (const s of [-1, 1]) { const c = dot(head, cheek, [s * 0.165, -0.085, 0.196], [0.042, 0.03, 0.012]); c.rotation.y = s * 0.62; }
  put(head, once('smile', () => new THREE.TorusGeometry(0.07, 0.0115, 8, 20, PI * 0.72).rotateZ(PI * 1.14)), '#8a3527', [0, -0.09, 0.252]).rotation.x = 0.22;
  if (look.cap === 1) { put(head, once('cap', () => new THREE.SphereGeometry(0.325, 28, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.92, 1)), col('capColor'), [0, 0.085, -0.02]).rotation.x = -0.1; const brim = put(head, once('brim', () => new THREE.CylinderGeometry(0.21, 0.23, 0.025, 28, 1, false, -PI / 2, PI).scale(1, 1, 1.15)), col('capColor'), [0, 0.125, 0.2]); brim.rotation.x = 0.2; dot(head, '#fff3d6', [0, 0.385, -0.05], [0.035, 0.025, 0.035]); }
  let pace = 0, step = 0, blink = 2, air = 0;
  return { root, head,
    /** Where the right hand is now. */
    hand() { arms[1].updateWorldMatrix(true, false); return arms[1].localToWorld(V(0, -0.4, 0.04)); },
    /** speed: 0 to 1; up: in the air; wave: greets with one hand; point: 0 to 1, shows the way forward; climb: on a ladder; bend: 0 to 1, picks something up; show: 0 to 1, holds something up high. */
    update(t, dt, { speed = 0, up = false, wave = false, point = 0, climb = false, bend = 0, show = 0 } = {}) {
      pace += (speed - pace) * (1 - Math.exp(-10 * dt)); air += ((up ? 1 : 0) - air) * (1 - Math.exp(-14 * dt)); step += dt * (6 + 7 * pace) * (pace > 0.03 ? 1 : 0); const q = Math.sin(step), idle = 1 - pace;
      legs.forEach((l, i) => { l.rotation.x = (i ? q : -q) * 0.85 * pace * (1 - air) + (i ? -0.7 : 0.45) * air; }); arms.forEach((a, i) => { a.rotation.x = (i ? -q : q) * 0.8 * pace * (1 - air) + Math.sin(t * 1.7 + i) * 0.04 * idle; a.rotation.z = (i ? 1 : -1) * (0.2 + 1.5 * air + 0.05 * Math.sin(t * 2)); });
      if (wave) { arms[1].rotation.x = 0; arms[1].rotation.z = 2.45 + Math.sin(t * 9) * 0.35; }
      if (point > 0) { arms[1].rotation.x += (-1.62 - arms[1].rotation.x) * point; arms[1].rotation.z += (0.02 - arms[1].rotation.z) * point; }
      if (climb) for (const i of [0, 1]) { const k = Math.sin(t * 9 + i * PI); arms[i].rotation.set(-2.45 + k * 0.4, 0, (i ? 1 : -1) * 0.12); legs[i].rotation.x = -0.55 - k * 0.5; }
      body.position.y = Math.abs(Math.cos(step)) * 0.05 * pace + Math.sin(t * 2) * 0.004 * idle; body.rotation.x = pace * 0.1; body.rotation.z = q * 0.025 * pace; head.rotation.set(-pace * 0.07, Math.sin(t * 0.7) * 0.18 * idle, Math.sin(t * 0.9) * 0.03); pack.rotation.x = Math.cos(step * 2) * 0.05 * pace;
      if (bend > 0) { const b = 1.15 * bend, low = 0.24 * bend; body.rotation.x += b; body.position.z = -Math.sin(b) * 0.62; body.position.y += 0.62 * (1 - Math.cos(b)) - low; legs.forEach((l, i) => { l.rotation.x = -b + (i ? -0.9 : 0.9) * bend; }); arms[1].rotation.x = -b - 0.15 * bend; arms[1].rotation.z = 0.05; head.rotation.x -= 0.4 * bend; } else body.position.z = 0;
      if (show > 0) { arms[1].rotation.x += (0 - arms[1].rotation.x) * show; arms[1].rotation.z += (2.5 + Math.sin(t * 3) * 0.06 - arms[1].rotation.z) * show; }
      if ((blink -= dt) < -0.12) blink = 1.5 + Math.random() * 3; eyes.forEach(e => { e.scale.y = blink < 0 ? 0.12 : 1; e.pupil.position.x = Math.sin(t * 0.7) * 0.01 * idle; });
    },
    dispose() { root.removeFromParent(); root.traverse(o => { o.geometry?.dispose(); }); Object.values(mats).forEach(m => m.dispose()); } };
}
