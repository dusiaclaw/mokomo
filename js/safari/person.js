// The player in Safari: a child with a backpack, made from choices (js/safari/rules.js, LOOKS). Everything is built here, no pictures are needed.
import * as THREE from 'three';
import { sculpt, stick, egg, melt, carve, wedge } from '../models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const HAIRS = ['Short', 'Messy', 'Ponytail', 'Long', 'Curls', 'Plaits'];
/** The faces. lash: eyelashes; big: larger eyes; lid: half closed; thick: strong eyebrows; the rest is the mouth and the cheeks. */
export const FACES = [
  { name: 'Friendly' }, { name: 'Eyelashes', lash: true, lips: '#c4505a', small: true }, { name: 'Big grin', thick: true, grin: true }, { name: 'Sparkling eyes', lash: true, big: true, rosy: true, lips: '#c4505a' },
  { name: 'Cool', lid: true, thick: true, smirk: true }, { name: 'Freckles', freckles: true, grin: true }, { name: 'Glasses', glasses: true },
];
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

/** Joins the parts of every joint that move together into one shape, with the colours in its corners. It looks the same, but a person is drawn in about 15 steps instead of 60. */
function join(root, mats) {
  const groups = []; root.traverse(o => { if (o.isGroup) groups.push(o); });
  for (const g of groups) {
    const kinds = new Map(); for (const m of g.children) if (m.isMesh) { const r = m.material.roughness; kinds.has(r) ? kinds.get(r).push(m) : kinds.set(r, [m]); }
    for (const [r, list] of kinds) {
      let corners = 0, faces = 0; for (const m of list) { corners += m.geometry.attributes.position.count; faces += m.geometry.index?.count ?? m.geometry.attributes.position.count; }
      const pos = new Float32Array(corners * 3), nor = new Float32Array(corners * 3), col = new Float32Array(corners * 3), idx = new Uint32Array(faces), n = new THREE.Matrix3(), v = V(0, 0, 0); let at = 0, i = 0;
      for (const m of list) {
        m.updateMatrix(); n.getNormalMatrix(m.matrix); const { position: p, normal: q } = m.geometry.attributes, c = m.material.color, ix = m.geometry.index;
        for (let k = 0; k < p.count; k++) { const o = (at + k) * 3; v.fromBufferAttribute(p, k).applyMatrix4(m.matrix).toArray(pos, o); v.fromBufferAttribute(q, k).applyMatrix3(n).normalize().toArray(nor, o); c.toArray(col, o); }
        for (let k = 0, all = ix?.count ?? p.count; k < all; k++) idx[i++] = at + (ix ? ix.getX(k) : k); at += p.count; g.remove(m);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const one = new THREE.Mesh(geo, mats['joined' + r] ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r })); one.castShadow = true; g.add(one);
    }
  }
}

export function makePerson(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // k: from thin (-1) to round (1); tall: how high the whole body is; everybody keeps nearly the same head
  const face = FACES[look.face] || FACES[0], k = ((look.build ?? 5) - 5) / 5, tall = 1 + ((look.height ?? 5) - 5) / 5 * 0.17, plump = Math.max(0, k), slim = Math.max(0, -k), limb = 1 + 0.42 * plump - 0.14 * slim, wide = 1 + 0.62 * plump - 0.12 * slim, deep = 1 + 0.95 * plump - 0.12 * slim; body.scale.setScalar(tall);
  const col = k => colorOf(look, k), mats = {}, M = (c, r = 0.75) => (mats[c + r] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r }));
  const put = (home, geo, color, [x, y, z] = [0, 0, 0], r) => { const m = new THREE.Mesh(geo, M(color, r)); m.position.set(x, y, z); m.castShadow = true; home.add(m); return m; }, joint = (home, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); home.add(g); return g; };
  const skin = col('skin'), shirt = col('shirt'), pants = col('legsColor'), hair = col('hairColor'), skirt = look.legs === 1, ball = once('ball', () => new THREE.SphereGeometry(1, 22, 16));
  const dot = (home, color, p, s, r) => { const m = put(home, ball, color, p, r); m.scale.set(...s); return m; };
  // Body
  put(body, soft('trunk' + k, () => melt(0.1, egg([0, 0.76 + 0.02 * plump, 0.025 * plump], [0.19 * wide, 0.15 + 0.05 * plump, 0.15 * deep]), stick([0, 0.84, 0], 0.17 * (1 + 0.35 * plump - 0.12 * slim), [0, 1.0, 0], 0.15 * (1 + 0.2 * plump - 0.1 * slim)), stick([-0.13, 1.03, 0], 0.075, [0.13, 1.03, 0], 0.075))), shirt); put(body, soft('neck', () => stick([0, 1.05, 0], 0.07, [0, 1.17, 0], 0.07)), skin);
  put(body, once('hem', () => new THREE.TorusGeometry(0.172, 0.022, 8, 28).rotateX(PI / 2).scale(1.08, 1, 0.88)), '#fff3d6', [0, 0.7, 0.02 * plump]).scale.set(wide, 1 + plump, deep);
  if (skirt) put(body, once('skirt', () => new THREE.LatheGeometry([[0.16, 0.06], [0.185, 0], [0.25, -0.13], [0.31, -0.24], [0.3, -0.25], [0.15, -0.05]].map(p => new THREE.Vector2(...p)), 28)), pants, [0, 0.72, 0.02 * plump]).scale.set(wide, 1, 1 + (deep - 1) * 0.85); else put(body, soft('hips', () => egg([0, 0.64, 0], [0.18, 0.12, 0.145])), pants, [0, 0, 0.02 * plump]).scale.set(wide * 0.98, 1, deep * 0.97);
  const legs = [-1, 1].map(s => { const j = joint(body, s * 0.095 * (1 + 0.45 * plump), 0.62, 0), thick = m => m.scale.set(limb, 1, limb); thick(put(j, soft('leg', () => stick([0, 0, 0], 0.085, [0, -0.5, 0], 0.065)), skirt ? skin : pants)); if (skirt) thick(put(j, soft('sock', () => stick([0, -0.36, 0], 0.075, [0, -0.5, 0], 0.072)), '#fff3d6')); put(j, soft('shoe', () => melt(0.05, egg([0, -0.555, 0.055], [0.085, 0.06, 0.145]), egg([0, -0.53, -0.02], [0.08, 0.075, 0.08]))), '#8a4b2a'); put(j, once('sole', () => new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20).scale(1, 1, 1.65)), '#fff3d6', [0, -0.605, 0.05]); return j; });
  const arms = [-1, 1].map(s => { const j = joint(body, s * (0.2 + 0.03 * plump - 0.015 * slim), 1.03, 0), thick = m => m.scale.set(limb, 1, limb); j.rotation.z = s * 0.2; thick(put(j, soft('sleeve', () => stick([0, 0, 0], 0.075, [0, -0.13, 0], 0.075)), shirt)); thick(put(j, soft('arm', () => stick([0, -0.12, 0], 0.052, [0, -0.33, 0.02], 0.046)), skin)); put(j, soft('hand', () => melt(0.03, egg([0, -0.38, 0.03], [0.055, 0.065, 0.06]), egg([0, -0.35, 0.085], [0.024, 0.03, 0.035])), 0.02), skin); return j; });
  // Backpack with the sketchbook looking out
  const pack = joint(body, 0, 0.9, -0.21 - 0.05 * plump); put(pack, soft('pack', () => melt(0.05, wedge([0, 0, 0], [0.19, 0.16], [0.1, 0.085], 0.2, 0.07), wedge([0, -0.08, -0.09], [0.13, 0.12], [0.06, 0.05], 0.09, 0.04))), '#c98a3c'); put(pack, once('flap', () => new THREE.BoxGeometry(0.27, 0.05, 0.03)), '#7c4d22', [0, 0.05, -0.105]);
  const book = put(pack, once('book', () => new THREE.BoxGeometry(0.21, 0.26, 0.045)), '#fff3d6', [0.03, 0.2, -0.01]); book.rotation.z = -0.16; const cover = put(pack, once('cover', () => new THREE.BoxGeometry(0.225, 0.27, 0.02)), '#2f8fd0', [0.03, 0.2, -0.04]); cover.rotation.z = -0.16; put(pack, once('pencil', () => new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6)), '#f3b04b', [-0.11, 0.24, 0]).rotation.z = 0.12;
  for (const s of [-1, 1]) put(body, once('strap' + s, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.12, 1.06, -0.15), V(s * 0.13, 1.115, 0), V(s * 0.135, 1.0, 0.15), V(s * 0.15, 0.85, 0.13), V(s * 0.17, 0.8, -0.05)]), 18, 0.022, 7)), '#7c4d22').scale.set(1 + 0.2 * plump - 0.06 * slim, 1, 1 + 0.42 * plump - 0.1 * slim);
  // Head
  const head = joint(body, 0, 1.38, 0), hs = 1 / Math.sqrt(tall); head.scale.set(hs * (1 + 0.07 * plump - 0.03 * slim), hs, hs * (1 + 0.03 * plump)); put(head, soft('head', () => melt(0.06, egg([0, 0, 0], [0.275, 0.28, 0.265]), egg([0, -0.13, 0.05], [0.2, 0.14, 0.18]), egg([-0.275, -0.03, 0], [0.045, 0.07, 0.05]), egg([0.275, -0.03, 0], [0.045, 0.07, 0.05]), egg([0, -0.055, 0.268], [0.032, 0.028, 0.035]))), skin);
  const style = HAIR[look.hair] || HAIR[0], flat = () => { const s = style(), f = (x, y, z) => Math.max(s(x, y, z), y - 0.11 - z * 0.15); f.min = s.min; f.max = s.max; return f; }; // under a cap only the lower hair shows
  put(head, look.cap ? soft('flat' + look.hair, flat, 0.026) : soft('hair' + look.hair, style, 0.026), hair, [0, 0, 0], 0.6); if (look.hair === 2 || look.hair === 5) for (const p of look.hair === 2 ? [[0, 0.12, -0.36]] : [[-0.325, -0.41, 0.03], [0.325, -0.41, 0.03]]) dot(head, shirt, p, look.hair === 2 ? [0.07, 0.07, 0.04] : [0.05, 0.035, 0.05]);
  const eyes = [-1, 1].map(s => { const e = joint(head, s * 0.105, 0.0, 0.232); if (face.big) e.scale.setScalar(1.2); dot(e, '#ffffff', [0, 0, 0], [0.058, 0.072, 0.026], 0.3); const p = joint(e, 0, 0, 0.012); dot(p, '#4a2f1d', [0, 0, 0.008], [0.036, 0.046, 0.014], 0.25); dot(p, '#14100d', [0, 0, 0.014], [0.021, 0.028, 0.0105], 0.2); dot(p, '#ffffff', [0.012, 0.018, 0.023], [0.009, 0.011, 0.005], 0.2); e.rotation.y = s * 0.33; e.pupil = p; e.big = face.big ? 1.2 : 1; if (face.big) dot(p, '#ffffff', [-0.012, -0.018, 0.022], [0.006, 0.007, 0.004], 0.2);
    if (face.lid) dot(e, skin, [0, 0.043, 0.004], [0.064, 0.04, 0.03]); if (face.lash) for (const [a, l] of [[0.35, 0.034], [0.75, 0.036], [1.15, 0.03]]) { const m = put(e, once('lash', () => new THREE.CapsuleGeometry(0.0062, 0.034, 3, 6).translate(0, 0.02, 0)), '#241a14', [s * Math.cos(a) * 0.055, Math.sin(a) * 0.068, 0.008]); m.rotation.z = -s * (PI / 2 - a * 0.75); m.scale.y = l / 0.034; }
    if (face.glasses) { const g = put(head, once('glass', () => new THREE.TorusGeometry(0.088, 0.0105, 8, 28)), '#2c4a6e', [s * 0.108, -0.002, 0.272]); g.rotation.y = s * 0.3; const bow = put(head, once('bow', () => new THREE.CylinderGeometry(0.009, 0.009, 0.24, 6).rotateX(PI / 2)), '#2c4a6e', [s * 0.243, 0.01, 0.14]); bow.rotation.y = -s * 0.36; } const b = put(head, once('brow', () => new THREE.CapsuleGeometry(0.013, 0.075, 4, 8).rotateZ(PI / 2)), hair, [s * 0.108, 0.108, 0.25]); b.rotation.set(-0.3, s * 0.36, face.lid ? s * 0.06 : -s * 0.12); if (face.thick) b.scale.set(1.12, 1.75, 1.2); if (face.lash) b.scale.set(0.9, 0.75, 0.9); if (face.big) b.position.y += 0.014; if (face.lid) b.position.y -= 0.012; return e; }); if (face.glasses) put(head, once('bridge', () => new THREE.CapsuleGeometry(0.0095, 0.03, 3, 6).rotateZ(PI / 2)), '#2c4a6e', [0, 0.005, 0.296]);
  const cheek = '#' + new THREE.Color(skin).lerp(new THREE.Color('#e8604c'), 0.38).getHexString(); for (const s of [-1, 1]) { const c = dot(head, cheek, [s * 0.165, -0.085, 0.196], face.rosy ? [0.052, 0.038, 0.013] : [0.042, 0.03, 0.012]); c.rotation.y = s * 0.62; if (face.freckles) for (const [x, y] of [[0.112, -0.088], [0.145, -0.072], [0.148, -0.102], [0.18, -0.078], [0.182, -0.106]]) dot(head, '#' + new THREE.Color(skin).lerp(new THREE.Color('#4a1c08'), 0.72).getHexString(), [s * x, y, Math.sqrt(Math.max(0, 1 - (x / 0.275) ** 2 - (y / 0.28) ** 2)) * 0.265 + 0.008], [0.0092, 0.0092, 0.007]); }
  if (face.grin) { // an open mouth with teeth, laid on the round face
    const half = (h, n) => once(n, () => new THREE.SphereGeometry(1, 26, 14, 0, PI * 2, PI / 2, PI / 2).scale(0.088, h, 0.03)); put(head, half(0.072, 'mouth'), '#8a3527', [0, -0.108, 0.236]).rotation.x = 0.2; const teeth = put(head, once('teeth', () => new THREE.CapsuleGeometry(0.011, 0.125, 4, 10).rotateZ(PI / 2).scale(1, 1, 0.9)), '#ffffff', [0, -0.117, 0.258], 0.4); teeth.rotation.x = 0.2;
  } else if (face.smirk) { const m = put(head, once('smile', () => new THREE.TorusGeometry(0.07, 0.0115, 8, 20, PI * 0.72).rotateZ(PI * 1.14)), '#8a3527', [0.022, -0.1, 0.252]); m.rotation.set(0.22, 0.08, 0.3); m.scale.set(0.95, 0.8, 1); }
  else { const m = put(head, once('smile', () => new THREE.TorusGeometry(0.07, 0.0115, 8, 20, PI * 0.72).rotateZ(PI * 1.14)), face.lips || '#8a3527', [0, face.small ? -0.105 : -0.09, 0.252]); m.rotation.x = 0.22; if (face.small) m.scale.set(0.72, 0.72, 1); if (face.lips) m.scale.z = 1.5; }
  if (look.cap === 1) { put(head, once('cap', () => new THREE.SphereGeometry(0.325, 28, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.92, 1)), col('capColor'), [0, 0.085, -0.02]).rotation.x = -0.1; const brim = put(head, once('brim', () => new THREE.CylinderGeometry(0.21, 0.23, 0.025, 28, 1, false, -PI / 2, PI).scale(1, 1, 1.15)), col('capColor'), [0, 0.125, 0.2]); brim.rotation.x = 0.2; dot(head, '#fff3d6', [0, 0.385, -0.05], [0.035, 0.025, 0.035]); }
  if (look.cap === 2) { const b = put(head, once('beret', () => new THREE.SphereGeometry(0.36, 28, 14).scale(1, 0.36, 1)), col('capColor'), [0.05, 0.235, -0.04]); b.rotation.set(-0.12, 0, -0.2); put(head, once('band', () => new THREE.CylinderGeometry(0.27, 0.285, 0.07, 28)), col('capColor'), [0, 0.155, -0.02]).rotation.x = -0.1; put(head, once('stalk', () => new THREE.CapsuleGeometry(0.015, 0.05, 4, 8)), col('capColor'), [0.075, 0.375, -0.05]); } // painters
  if (look.brush) { const h = joint(arms[1], 0, -0.39, 0.05); h.rotation.set(1.35, 0, 0.1); put(h, once('shaft', () => new THREE.CylinderGeometry(0.016, 0.024, 0.62, 8)), '#c98a3c', [0, 0.12, 0]); put(h, once('ferrule', () => new THREE.CylinderGeometry(0.034, 0.026, 0.1, 10)), '#d9dde2', [0, 0.46, 0], 0.35); put(h, once('tip', () => new THREE.SphereGeometry(0.048, 12, 10).scale(0.85, 1.9, 0.85)), col('capColor'), [0, 0.57, 0]); }
  join(root, mats); let pace = 0, step = 0, blink = 2, air = 0;
  return { root, head,
    /** Where the right hand is now. */
    hand() { arms[1].updateWorldMatrix(true, false); return arms[1].localToWorld(V(0, -0.4, 0.04)); },
    /** speed: 0 to 1; up: in the air; wave: greets with one hand; point: 0 to 1, shows the way forward; climb: on a ladder; bend: 0 to 1, picks something up; show: 0 to 1, holds something up high. */
    update(t, dt, { speed = 0, up = false, wave = false, point = 0, climb = false, bend = 0, show = 0, sit = false } = {}) {
      pace += (speed - pace) * (1 - Math.exp(-10 * dt)); air += ((up ? 1 : 0) - air) * (1 - Math.exp(-14 * dt)); step += dt * (6 + 7 * pace) * (pace > 0.03 ? 1 : 0); const q = Math.sin(step), idle = 1 - pace;
      legs.forEach((l, i) => { l.rotation.x = (i ? q : -q) * 0.85 * pace * (1 - air) + (i ? -0.7 : 0.45) * air; }); arms.forEach((a, i) => { a.rotation.x = (i ? -q : q) * 0.8 * pace * (1 - air) + Math.sin(t * 1.7 + i) * 0.04 * idle; a.rotation.z = (i ? 1 : -1) * (0.2 + 0.3 * plump + 1.5 * air + 0.05 * Math.sin(t * 2)); });
      if (wave) { arms[1].rotation.x = 0; arms[1].rotation.z = 2.45 + Math.sin(t * 9) * 0.35; }
      if (point > 0) { arms[1].rotation.x += (-1.62 - arms[1].rotation.x) * point; arms[1].rotation.z += (0.02 - arms[1].rotation.z) * point; }
      if (climb) for (const i of [0, 1]) { const k = Math.sin(t * 9 + i * PI); arms[i].rotation.set(-2.45 + k * 0.4, 0, (i ? 1 : -1) * 0.12); legs[i].rotation.x = -0.55 - k * 0.5; }
      body.position.y = Math.abs(Math.cos(step)) * 0.05 * pace + Math.sin(t * 2) * 0.004 * idle; body.rotation.x = pace * 0.1; body.rotation.z = q * 0.025 * pace; head.rotation.set(-pace * 0.07, Math.sin(t * 0.7) * 0.18 * idle, Math.sin(t * 0.9) * 0.03); pack.rotation.x = Math.cos(step * 2) * 0.05 * pace;
      if (bend > 0) { const b = 1.15 * bend, low = 0.24 * bend; body.rotation.x += b; body.position.z = -Math.sin(b) * 0.62 * tall; body.position.y += (0.62 * (1 - Math.cos(b)) - low) * tall; legs.forEach((l, i) => { l.rotation.x = -b + (i ? -0.9 : 0.9) * bend; }); arms[1].rotation.x = -b - 0.15 * bend; arms[1].rotation.z = 0.05; head.rotation.x -= 0.4 * bend; } else body.position.z = 0;
      if (show > 0) { arms[1].rotation.x += (0 - arms[1].rotation.x) * show; arms[1].rotation.z += (2.5 + Math.sin(t * 3) * 0.06 - arms[1].rotation.z) * show; }
      if (sit) { legs.forEach(l => { l.rotation.x = -1.5; }); arms.forEach((a, i) => { a.rotation.x = -0.75; a.rotation.z = (i ? 1 : -1) * 0.12; }); body.position.y = 0; body.rotation.x = 0; }
      if ((blink -= dt) < -0.12) blink = 1.5 + Math.random() * 3; eyes.forEach(e => { e.scale.y = blink < 0 ? 0.12 : e.big; e.pupil.position.x = Math.sin(t * 0.7) * 0.01 * idle; });
    },
    dispose() { root.removeFromParent(); root.traverse(o => { o.geometry?.dispose(); }); Object.values(mats).forEach(m => m.dispose()); } };
}
