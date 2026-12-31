// Attack effects: bursts, projectiles, rings, falling things. Everything removes itself when done.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rough, sculpt, melt, egg, stick, spun, PAW, henWhole } from './models.js';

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
  waterray: ['#e8fdff', '#4fc6f0', '#1f6fd0'], watercannon: ['#f2feff', '#5fcdf0', '#2386c4'], waterpump: ['#eafcff', '#66d2ee', '#2b8fd0'],
  speed: ['#ffffff', '#ffb27a', '#b06a9a'],
  sword: ['#ffffff', '#fff1dc', '#f2dfc2'],
  roll:  ['#fffaf0', '#f0dcb4', '#d9bd8a'],
  dough: ['#f3d59c', '#d9a255', '#e8c07e'],
  avalanche: ['#c4c7c9', '#85888b', '#55575a'],
  pampuch: ['#fffaf0', '#f3e3c4', '#fb8db0'],
  mud:   ['#8a5a36', '#6b4226', '#b98a5e'],
  acorn: ['#ffffff', '#fff0d8', '#f4dcc0'],
  coin:  ['#ffe27a', '#f4b92c', '#d99518'],
  petard: ['#fff3b0', '#ff8a2b', '#8d9298'],
  hypno: ['#ffd0f0', '#b06cf0', '#5fd0d8'],
  kick:  ['#ff9fdc', '#ffe27a', '#8fd36a'],
  sprinkle: ['#b03a74', '#86b95c', '#f4e08a'], pebble: ['#d6cdb8', '#9a8f7c', '#6f675a'], candy: ['#ff6fa8', '#62d2e8', '#ffe05a'], banana: ['#ffffff', '#fff3c0', '#ffe9a0'], bubble: ['#dff8ff', '#ffd6f2', '#d8ffe4'], snow: ['#ffffff', '#eaf6ff', '#cfe6f7'],
  glove: ['#ffd0c4', '#e23b3b', '#ffffff'], plunger: ['#ffb3a3', '#d8452f', '#c98f52'], boomerang: ['#f6c27a', '#c9803a', '#7a4a22'], rainbow: ['#ff5a5a', '#ffe04a', '#4ab8ff'], unseen: ['#ffffff', '#dfe8f0', '#c3d0dc'],
  charge: ['#f3e2c0', '#d8b98a', '#b8946a'], tornado: ['#f4fbff', '#bcd3e0', '#8aa7b8'], punches: ['#ffffff', '#ff6a5a', '#ffd24a'],
  claws: ['#ffffff', '#c3ccd8', '#8fb4d8'], zapclaws: ['#fffbd0', '#ffd21f', '#ff9a1a'], flop: ['#fffbd0', '#ffd21f', '#e6a93a'], teeth: ['#ffffff', '#c8e070', '#7fae3a'], sting: ['#ffffff', '#8f98ff', '#2a2f63'],
  flamesword: ['#c9f2ff', '#3fa4f2', '#1c62cf'], swordrain: ['#c9f2ff', '#3fa4f2', '#1c62cf'], nightgallop: ['#7fc4ff', '#2b3350', '#1c62cf'], neigh: ['#c9f2ff', '#3f7fe0', '#3a2f7a'], oath: ['#c9f2ff', '#3fa4f2', '#d9a04a'],
  bone: ['#fffdf4', '#e4dfd0', '#7fc4ff'], ghostclaws: ['#d6f1ff', '#58b0ff', '#2a6fe0'], blueflame: ['#c9f2ff', '#3fa4f2', '#1c62cf'], pile: ['#fffdf4', '#e4dfd0', '#cfc9ba'], lives: ['#eafaff', '#9fd6ff', '#5fb0f5'],
  hairball: ['#eaf8ff', '#a9d8ea', '#8f959c'], stare: ['#ffffff', '#a8e6f5', '#5aa8d8'], burp: ['#f0f59a', '#bfd04a', '#8fae3a'], stink: ['#d6e07a', '#a3bf3f', '#7b8f2e'], megastink: ['#e4e07a', '#9cbf3a', '#6f7f24'], paws: ['#ffe27a', '#f8b833', '#fff6c0'],
  chocokiss: ['#ff6f9f', '#7a4526', '#ff4f7e'], lovenote: ['#ffffff', '#fff3f6', '#ffe9ef'], hazelnut: ['#c98a4a', '#8a5426', '#e6c08a'], quack: ['#ffe27a', '#ffffff', '#7fb4f5'],
  bonbon: ['#c98048', '#f0b935', '#e4e9f0'], flock: ['#c98048', '#95522a', '#f1f5fa'], surpriseegg: ['#f0b935', '#ff6fa8', '#62d2e8'], wrapped: ['#f1f5fa', '#f0b935', '#5a62d8'],
  poisonray: ['#e9ff9a', '#8fd12e', '#9a54c8'], nosedive: ['#a95e47', '#87402e', '#5f4a9a'], powder: ['#cfe07a', '#a884c4', '#77717f'],
  injection: ['#dff8ff', '#7fd86a', '#ffffff'], pills: ['#ffffff', '#ffffff', '#fff2ea'], tea: ['#8fd36a', '#5fae4a', '#fff3d6'], reflexhammer: ['#ffd9a0', '#f0803c', '#c9d3dc'], lovespark: ['#ff7ab0', '#ffe04a', '#ff4f7e'], hug: ['#ff7ab0', '#ffe04a', '#ff4f7e'], thunderheart: ['#ffe04a', '#ff5a8c', '#ffb3cf'],
  venomclaws: ['#d8f26a', '#8fd12e', '#7a3fb0'], highthree: ['#ffe27a', '#ff7a1a', '#d92a1c'], pawprints: ['#ffe27a', '#ff7a1a', '#d92a1c'], pawstamp: ['#d8f26a', '#8fd12e', '#7a3fb0'],
  correfoc: ['#fff3b0', '#ff9a2b', '#e2341e'], tramuntana: ['#ffffff', '#cfe0ff', '#a48fe0'], bonfire: ['#ffe07a', '#ff7a1a', '#d92a1c'], siesta: ['#ffd24a', '#ff7a4a', '#ffffff'],
  wisps: ['#d9f6ff', '#3fa4f2', '#1c62cf'], boo: ['#ffffff', '#dfeaff', '#7fb4f5'], candle: ['#fff8e6', '#5fb8f8', '#f0e2c0'], snuff: ['#eef3fb', '#b9c8de', '#8296b8'],
  flares: ['#fff0c0', '#ff5a3a', '#e0182c'], firering: ['#ffd84a', '#ff7a1a', '#d92a1c'], firepunch: ['#ffe27a', '#ff7a1a', '#d92a1c'], darkray: ['#c79bff', '#5b2f96', '#1a1026'],
  piano: ['#ffffff', '#8a8794', '#26242c'], cake: ['#fff3e0', '#ff9fc0', '#b06a3c'], weight: ['#c9ced6', '#8d939b', '#4a4f57'],
  care: ['#8fe88a', '#ff7fa6', '#ffffff'], shields: ['#ffd98a', '#7fb4e8', '#ffffff'], smoke: ['#ffffff', '#dfe3ea', '#b9c0cc'], tunes: ['#ffd24a', '#ff7ab0', '#7ad0ff'],
  pickle: ['#ffffff', '#f3f8e2', '#e2eec8'], cheese: ['#ffd978', '#f0b84a', '#dc9a35'], cutlery: ['#ffffff', '#c3ccd8', '#8fa3b8'], flycutlery: ['#ffffff', '#e8eef8', '#f0d8ff'], friedegg: ['#ffffff', '#ffc42e', '#fff3d0'], breakfast: ['#ffffff', '#ffffff', '#fff6e6'], mayo: ['#fffaf0', '#f7ecd2', '#e8d5ac'],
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
/** Big Money: a coin as large as a cartwheel, with a dollar on both sides. */
const dollar = mergeGeometries([[[0.45, 0.5], [0.05, 0.72], [-0.42, 0.5], [-0.26, 0.12], [0.26, -0.12], [0.42, -0.5], [-0.05, -0.72], [-0.45, -0.5]], [[0, 1.02], [0, 0], [0, -1.02]]].map((p, i) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([x, y]) => V(x, y, 0))), i ? 6 : 40, i ? 0.1 : 0.13, 10)));
BIG.coin = [[new THREE.CylinderGeometry(1, 1, 1, 48).rotateX(Math.PI / 2), '#f4b92c', [0, 0, 0], [1.75, 1.75, 0.3]], [new THREE.TorusGeometry(1, 0.1, 12, 56), '#ffd24a', [0, 0, 0], [1.72, 1.72, 2.1]], ...[1, -1].map(s => [dollar, '#b06f10', [0, 0, s * 0.17], [s, 1, 1]])];
/** A flat spiral for Hypnosis. */
const spiral = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const a = i / 59 * Math.PI * 6, q = 0.05 + i / 59 * 0.95; return V(Math.cos(a) * q, Math.sin(a) * q, 0); })), 130, 0.055, 6);
/** An acorn with its cap. */
const acorn = spun([[0, -1, 0, 0], [0, -0.93, 0.1, 0.1], [0, -0.75, 0.4, 0.4], [0, -0.3, 0.62, 0.62], [0, 0.12, 0.62, 0.62], [0, 0.18, 0.76, 0.76], [0, 0.42, 0.7, 0.7], [0, 0.66, 0.4, 0.4], [0, 0.76, 0.1, 0.1], [0, 0.98, 0.09, 0.09], [0, 1, 0, 0]], 30, 14, (x, y) => (y > 0.15 ? '#6f4a24' : '#c98a3a'));
/** One of the many feet of Kick. */
const shoe = mergeGeometries([new THREE.CapsuleGeometry(0.3, 1.1, 5, 12).translate(0, 0.75, 0), new THREE.SphereGeometry(1, 16, 10).scale(0.36, 0.28, 0.5).translate(0, 0, 0.15)]);
// ---- Shapes for the animations in looks.js ----
const paintedPart = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const candy = mergeGeometries([new THREE.SphereGeometry(0.62, 18, 12), ...[-1, 1].map(s => new THREE.ConeGeometry(0.42, 0.6, 10).rotateZ(s * Math.PI / 2).translate(s * 0.85, 0, 0))]);
const banana = sculpt(melt(0.1, ...[-0.75, -0.25, 0.25].map((a, i) => stick([Math.sin(a) * 1.2, Math.cos(a) * 1.2 - 1, 0], i ? 0.27 : 0.17, [Math.sin(a + 0.5) * 1.2, Math.cos(a + 0.5) * 1.2 - 1, 0], i === 2 ? 0.17 : 0.27))), 0.1, x => (Math.abs(x) > 0.86 ? '#6b4a22' : '#ffd93a'));
const boomerang = sculpt(melt(0.12, stick([0, 0, 0], 0.2, [0.95, 0, -0.75], 0.14), stick([0, 0, 0], 0.2, [-0.95, 0, -0.75], 0.14)), 0.09, (x, y, z) => (Math.abs(Math.abs(x) - 0.62) < 0.13 ? '#f2e2bd' : '#b5682e'));
const cross = mergeGeometries([new THREE.BoxGeometry(0.55, 1.6, 0.45), new THREE.BoxGeometry(1.6, 0.55, 0.45)]);
const plate = (() => { const s = new THREE.Shape().moveTo(-0.8, 0.8).lineTo(0.8, 0.8).lineTo(0.8, 0).quadraticCurveTo(0.75, -0.75, 0, -1.1).quadraticCurveTo(-0.75, -0.75, -0.8, 0).lineTo(-0.8, 0.8); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }).translate(0, 0, -0.06); })();
/** A boxing glove that points to +z. */
const mitt = sculpt(melt(0.09, egg([0, 0.02, 0.12], [0.4, 0.36, 0.44]), egg([0.3, 0.16, 0.02], [0.15, 0.16, 0.27]), stick([0, 0, -0.32], 0.21, [0, 0, -0.55], 0.25)), 0.055, (x, y, z) => (z < -0.34 ? '#fff6ea' : '#dd3434'));
/** A plunger, cup first. */
const pump = mergeGeometries([paintedPart(new THREE.SphereGeometry(0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.85), '#d8452f'), paintedPart(new THREE.TorusGeometry(0.4, 0.05, 10, 32), '#a8301f'), paintedPart(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 12).rotateX(Math.PI / 2).translate(0, 0, -0.85), '#d9a566')]);
const [cubeB, ballB, tubeB, hoopB] = [new THREE.BoxGeometry(1, 1, 1), new THREE.SphereGeometry(1, 24, 16), new THREE.CylinderGeometry(1, 1, 1, 36), new THREE.TorusGeometry(1, 0.1, 10, 40)];
Object.assign(BIG, {
  piano: [[cubeB, '#26242c', [0, 0.5, -0.25], [3, 2.3, 0.85]], [cubeB, '#33303b', [0, 1.7, -0.2], [3.15, 0.14, 1.05]], [cubeB, '#26242c', [0, -0.05, 0.5], [3, 0.24, 0.85]], [cubeB, '#fffdf4', [0, 0.11, 0.56], [2.7, 0.1, 0.62]], ...Array.from({ length: 13 }, (_, i) => [cubeB, '#8d8a83', [-1.26 + i * 0.21, 0.165, 0.56], [0.018, 0.02, 0.62]]), ...[0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map(i => [cubeB, '#17161c', [-1.26 + i * 0.21, 0.2, 0.42], [0.12, 0.12, 0.36]]), ...[-1.35, 1.35].map(x => [tubeB, '#26242c', [x, -0.6, 0.72], [0.1, 1.1, 0.1]]), [cubeB, '#d9b45a', [0, 0.95, 0.2], [1.3, 0.06, 0.06]]],
  cake: [[tubeB, '#b06a3c', [0, -0.55, 0], [1.6, 0.9, 1.6]], [tubeB, '#fff3e0', [0, -0.02, 0], [1.66, 0.2, 1.66]], [tubeB, '#ff9fc0', [0, 0.45, 0], [1.1, 0.8, 1.1]], [tubeB, '#fffaf0', [0, 0.9, 0], [1.15, 0.16, 1.15]], ...Array.from({ length: 12 }, (_, i) => [ballB, i % 2 ? '#e23b4e' : '#ffffff', [Math.cos(i / 6 * Math.PI) * 1.42, 0.12, Math.sin(i / 6 * Math.PI) * 1.42], 0.16]), ...Array.from({ length: 5 }, (_, i) => [tubeB, ['#62c8e8', '#ffd94a', '#9ad06a', '#ff7ab0', '#b08af0'][i], [Math.cos(i * 1.2566) * 0.65, 1.3, Math.sin(i * 1.2566) * 0.65], [0.07, 0.7, 0.07]]), ...Array.from({ length: 5 }, (_, i) => [ballB, '#ffb52e', [Math.cos(i * 1.2566) * 0.65, 1.78, Math.sin(i * 1.2566) * 0.65], [0.09, 0.17, 0.09]])],
  weight: [[new THREE.CylinderGeometry(0.95, 1.65, 1.9, 4, 1).rotateY(Math.PI / 4), '#4a4f57', [0, -0.1, 0], 1.12], [hoopB, '#7d848e', [0, 1.35, 0], [0.55, 0.55, 1]], ...[0, 1, 2, 3].map(i => [ballB, '#ffd94a', [Math.sin(i * Math.PI / 2) * 1.15, -0.15, Math.cos(i * Math.PI / 2) * 1.15], [0.42, 0.42, 0.42]])],
});
/** Mim's candle, grown as big as a tower: it falls with its flame on top. */
BIG.candle = [[tubeB, '#fbf4e2', [0, -0.2, 0], [0.95, 2.9, 0.95]], [ballB, '#fffaf0', [0, 1.25, 0], [0.97, 0.22, 0.97]], ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.698, h = 0.35 + (i * 0.37 % 1) * 0.6; return [ballB, '#fffaf0', [Math.cos(a) * 0.93, 1.15 - h, Math.sin(a) * 0.93], [0.2, h, 0.2]]; }), [tubeB, '#2a2a33', [0, 1.6, 0], [0.06, 0.5, 0.06]], [ballB, '#2f86ea', [0, 2.15, 0], [0.5, 0.62, 0.5], 0, 0.55], [new THREE.ConeGeometry(1, 1, 20), '#2f86ea', [0, 2.95, 0], [0.42, 1.2, 0.42], 0, 0.55], [ballB, '#d9f6ff', [0, 2.05, 0], [0.26, 0.42, 0.26]]];
// ---- Breakfast: a slice of pickle, half an egg, a slice of toast, a string of cheese, fork and knife (pointing up), a fried egg ----
const pickleSlice = mergeGeometries([paintedPart(new THREE.CylinderGeometry(1, 1, 0.3, 28).rotateX(Math.PI / 2), '#3e6b26'), paintedPart(new THREE.CylinderGeometry(0.88, 0.88, 0.34, 28).rotateX(Math.PI / 2), '#cfe096'), ...Array.from({ length: 8 }, (_, i) => paintedPart(new THREE.SphereGeometry(1, 8, 6).scale(0.15, 0.07, 0.2).translate(0.48, 0, 0).rotateZ(i * Math.PI / 4), '#f6f3d0'))]);
const eggHalf = mergeGeometries([paintedPart(new THREE.SphereGeometry(1, 22, 14).scale(0.78, 1.05, 0.4), '#fffdf6'), paintedPart(new THREE.SphereGeometry(1, 18, 12).scale(0.46, 0.46, 0.46).translate(0, -0.1, 0), '#ffbe2a')]);
const toastSlice = (() => { const s = (k, d, color) => { const q = new THREE.Shape().moveTo(-0.8 * k, -k).lineTo(0.8 * k, -k).lineTo(0.8 * k, 0.35 * k).bezierCurveTo(1.15 * k, 0.5 * k, 1 * k, k, 0.6 * k, k).lineTo(-0.6 * k, k).bezierCurveTo(-k, k, -1.15 * k, 0.5 * k, -0.8 * k, 0.35 * k); return paintedPart(new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), color); }; return mergeGeometries([s(1, 0.4, '#a9622b'), s(0.87, 0.44, '#d6ad7c')]); })();
const cheeseString = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.3, -1.9, 0), V(0.35, -1.1, 0.2), V(-0.35, -0.2, -0.1), V(0.35, 0.7, 0.15), V(-0.1, 1.8, 0)]), 26, 0.19, 8);
const forkB = mergeGeometries([paintedPart(new THREE.CapsuleGeometry(0.09, 1.3, 4, 10).scale(1, 1, 0.6).translate(0, -0.5, 0), '#c9ced6'), paintedPart(new THREE.SphereGeometry(1, 18, 12).scale(0.27, 0.32, 0.09).translate(0, 0.42, 0), '#d6dbe2'), ...[-0.2, -0.067, 0.067, 0.2].map(x => paintedPart(new THREE.CapsuleGeometry(0.042, 0.62, 4, 8).translate(x, 0.88, 0), '#e4e8ee'))]);
const knifeB = mergeGeometries([paintedPart(new THREE.CapsuleGeometry(0.11, 0.95, 4, 10).scale(1, 1, 0.6).translate(0, -0.7, 0), '#c0c6cf'), paintedPart(new THREE.SphereGeometry(1, 20, 14).scale(0.17, 0.78, 0.045).translate(0.02, 0.5, 0), '#e8ecf2')]);
BIG.friedegg = [...[[0, 0, 1.75], [1.15, 0.5, 0.95], [-1.1, 0.65, 1], [0.35, -1.2, 0.9], [-0.95, -0.85, 0.85], [0.4, 1.25, 0.75]].map(([x, z, q], i) => [ballB, i % 2 ? '#fffaf0' : '#ffffff', [x, 0, z], [q, 0.2, q]]), [ballB, '#ffb81f', [0.05, 0.16, 0], [0.88, 0.62, 0.88]], [ballB, '#fff1c0', [-0.27, 0.68, 0.2], [0.17, 0.05, 0.12]]];
/** One scratch, a ball of fur, a paw print and a cone-shaped tooth. */
const scratch = (() => { const s = new THREE.Shape().moveTo(-1, 0).quadraticCurveTo(0, 0.62, 1, 0).quadraticCurveTo(0, 0.36, -1, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 24 }).translate(0, -0.2, -0.015); })();
const furball = (() => {
  const shade = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const hairs = Array.from({ length: 34 }, (_, i) => { const y = 1 - (i + 0.5) / 17, q = Math.sqrt(1 - y * y), a = i * 2.4, d = V(Math.cos(a) * q, y, Math.sin(a) * q), side = V(-d.z, 0.3, d.x).normalize(); return shade(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([d.clone().multiplyScalar(0.36), d.clone().multiplyScalar(0.5).addScaledVector(side, 0.08), d.clone().multiplyScalar(0.55).addScaledVector(side, 0.24)]), 6, 0.022, 5), i % 3 ? '#8f959c' : '#c9d2da'); });
  return mergeGeometries([shade(rough(new THREE.IcosahedronGeometry(0.42, 3), 0.1), '#a9b9c4'), ...hairs, ...[[0.35, 0.25, 0.1], [-0.3, 0.3, -0.15], [0.05, -0.35, 0.28], [-0.2, -0.1, 0.4], [0.2, 0.1, -0.4]].map(p => { const d = V(...p); return shade(new THREE.ConeGeometry(0.09, 0.34, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())).translate(...d.toArray()), '#dff6ff'); })]);
})();
const pawprint = mergeGeometries([new THREE.SphereGeometry(1, 18, 12).scale(0.62, 0.5, 0.22).translate(0, -0.32, 0), ...[[-0.66, 0.16], [-0.24, 0.55], [0.24, 0.55], [0.66, 0.16]].map(([x, y]) => new THREE.SphereGeometry(1, 14, 10).scale(0.22, 0.29, 0.18).translate(x, y, 0))]);
const fang = new THREE.ConeGeometry(0.17, 0.55, 14).translate(0, 0.275, 0);
const GLOWS = ['electric', 'psychic', 'fairy'];
/** Things with a shape are lit so that they look round; all other particles glow evenly. */
const LIT = { chocokiss: { roughness: 0.35, emissive: '#5a1a2a', emissiveIntensity: 0.4 }, lovenote: { roughness: 0.7, emissive: '#5a4a50', emissiveIntensity: 0.6, vertexColors: true, side: THREE.DoubleSide }, hazelnut: { roughness: 0.5, emissive: '#4a2a10', emissiveIntensity: 0.4 }, bonbon: { roughness: 0.2, metalness: 0.2, emissive: '#5a3010', emissiveIntensity: 0.45 }, surpriseegg: { roughness: 0.2, emissive: '#5a2a1a', emissiveIntensity: 0.45 }, pills: { roughness: 0.25, emissive: '#4a3a34', emissiveIntensity: 0.5, vertexColors: true }, lovespark: { roughness: 0.35, emissive: '#a03050', emissiveIntensity: 0.55 }, neigh: { roughness: 0.5, emissive: '#24489f', emissiveIntensity: 0.85, transparent: true, opacity: 0.88 }, wisps: { roughness: 0.5, emissive: '#1f6fe0', emissiveIntensity: 0.85, transparent: true, opacity: 0.85 }, blueflame: { roughness: 0.5, emissive: '#1f6fe0', emissiveIntensity: 0.85, transparent: true, opacity: 0.85 }, stare: { roughness: 0.15, emissive: '#3f8fb0', emissiveIntensity: 0.5 }, burp: { roughness: 0.4, emissive: '#5a6a10', emissiveIntensity: 0.5, transparent: true, opacity: 0.7 }, paws: { roughness: 0.4, emissive: '#8a5a00', emissiveIntensity: 0.6 }, heart: { roughness: 0.22, emissive: '#7a1230', emissiveIntensity: 0.55 }, alarm: { roughness: 0.25, emissive: '#8a4a00', emissiveIntensity: 0.6 }, food: { roughness: 0.55, emissive: '#3a2412', emissiveIntensity: 0.5, vertexColors: true },
  sword: { roughness: 0.6, emissive: '#3a2412', emissiveIntensity: 0.5, vertexColors: true }, dough: { roughness: 0.6, emissive: '#6b4417', emissiveIntensity: 0.45 },
  sprinkle: { roughness: 0.3, emissive: '#4a2a2a', emissiveIntensity: 0.45 }, pebble: { roughness: 0.9, flatShading: true, emissive: '#2a261f', emissiveIntensity: 0.5 }, candy: { roughness: 0.2, emissive: '#5a1a3a', emissiveIntensity: 0.4 }, banana: { roughness: 0.5, emissive: '#5a4200', emissiveIntensity: 0.5, vertexColors: true }, bubble: { roughness: 0.05, emissive: '#6f9fb0', emissiveIntensity: 0.35, transparent: true, opacity: 0.5 }, snow: { roughness: 0.8, emissive: '#8fb4cc', emissiveIntensity: 0.45 }, care: { roughness: 0.3, emissive: '#2a5a2a', emissiveIntensity: 0.4 }, tunes: { roughness: 0.25, emissive: '#6a4a00', emissiveIntensity: 0.4 },
  acorn: { roughness: 0.45, emissive: '#3a2412', emissiveIntensity: 0.5, vertexColors: true }, coin: { roughness: 0.25, metalness: 0.3, emissive: '#8a5a00', emissiveIntensity: 0.6 },
  pickle: { roughness: 0.28, emissive: '#2a3a14', emissiveIntensity: 0.5, vertexColors: true }, cheese: { roughness: 0.4, emissive: '#6b4417', emissiveIntensity: 0.45 }, flycutlery: { roughness: 0.25, metalness: 0.25, emissive: '#6a4a8a', emissiveIntensity: 0.45, vertexColors: true }, breakfast: { roughness: 0.5, emissive: '#4a3418', emissiveIntensity: 0.4, vertexColors: true }, mayo: { roughness: 0.2, emissive: '#8a7a5a', emissiveIntensity: 0.4 },
  pampuch: { roughness: 0.6, emissive: '#8a6a4a', emissiveIntensity: 0.4 },   waterray: { roughness: 0.1, emissive: '#1f6fa8', emissiveIntensity: 0.5 }, watercannon: { roughness: 0.08, emissive: '#1f6fa8', emissiveIntensity: 0.45 }, waterpump: { roughness: 0.08, emissive: '#1f6fa8', emissiveIntensity: 0.45 },
  mud: { roughness: 0.22, emissive: '#2a170b', emissiveIntensity: 0.5 } };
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
/** A bone, a tongue of flame and the head of a little ghost cat. */
const bone = sculpt(melt(0.09, stick([-0.75, 0, 0], 0.15, [0.75, 0, 0], 0.15), ...[-1, 1].flatMap(s => [-1, 1].map(q => egg([s * 0.86, q * 0.16, 0], [0.21, 0.2, 0.19])))), 0.085, (x, y, z, up) => up > 0 ? '#fbf8ee' : '#c9c3b4');
const tongue = sculpt(melt(0.18, egg([0, -0.45, 0], [0.42, 0.5, 0.42]), stick([0, -0.2, 0], 0.32, [0.1, 1.35, 0], 0.03), stick([0.1, -0.3, 0], 0.24, [0.5, 0.65, 0], 0.03), stick([-0.1, -0.3, 0], 0.24, [-0.46, 0.45, 0.05], 0.03)), 0.12, () => '#ffffff'); tongue.deleteAttribute('color');
const ghostcat = sculpt(melt(0.1, egg([0, 0, 0], [0.72, 0.6, 0.45]), ...[-1, 1].map(s => stick([s * 0.42, 0.35, 0], 0.22, [s * 0.58, 0.92, 0], 0.05)), stick([0, -0.3, 0], 0.4, [0.12, -1.15, 0], 0.06)), 0.1, () => '#ffffff'); ghostcat.deleteAttribute('color');
/** A big sword with a wooden cross and a blade of fire; the blade points up. */
const bladeB = sculpt(melt(0.07, stick([0, 0, 0], 0.13, [0, 1.05, 0], 0.17), stick([0, 1.05, 0], 0.17, [-0.05, 2.2, 0], 0.015), ...Array.from({ length: 8 }, (_, i) => { const s = i % 2 ? 1 : -1, y = 0.08 + i * 0.21, k = 1 - Math.max(0, i - 4) * 0.13; return stick([s * 0.08, y, 0], 0.1 * k, [s * 0.29 * k, y + 0.38, 0], 0.015); })), 0.05, () => '#ffffff').scale(1, 1, 0.6); bladeB.deleteAttribute('color');
const hiltB = sculpt(melt(0.05, stick([-0.42, -0.04, 0], 0.075, [0.42, -0.04, 0], 0.075), stick([0, -0.04, 0], 0.06, [0, -0.6, 0], 0.06), egg([0, -0.64, 0], [0.1, 0.085, 0.1])), 0.035, (x, y, z, up) => (up > 0 ? '#c08a3c' : '#8a5a22'));
/** A fat letter Z for the siesta. */
const zed = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.6, 0.75], [0.62, 0.75], [0.62, 0.42], [-0.12, -0.42], [0.62, -0.42], [0.62, -0.75], [-0.62, -0.75], [-0.62, -0.42], [0.12, 0.42], [-0.6, 0.42]].map(p => new THREE.Vector2(...p))), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }).translate(0, 0, -0.08);
/** For the doctor: two capsules, a tablet with a groove, and a tea leaf. */
const [pillA, pillB] = ['#e2453a', '#3f8fd6'].map(c => mergeGeometries([paintedPart(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 16, 1, true).translate(0, 0.35, 0), c), paintedPart(new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.7, 0), c), paintedPart(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 16, 1, true).translate(0, -0.35, 0), '#fff6e8'), paintedPart(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, -0.7, 0), '#fff6e8')]));
const pillC = mergeGeometries([paintedPart(new THREE.CylinderGeometry(0.72, 0.72, 0.3, 24), '#ffffff'), paintedPart(new THREE.BoxGeometry(1.2, 0.34, 0.07), '#c9d3dc')]);
const teaLeaf = new THREE.SphereGeometry(1, 12, 8).scale(0.42, 0.95, 0.12);
/** For the cadet: a note with a heart, a chocolate with a whole hazelnut on top, and the hazelnut itself. */
const noteCard = mergeGeometries([paintedPart(new THREE.BoxGeometry(1.9, 1.15, 0.04), '#ffffff'), ...[1, -1].map(s => paintedPart(heart.clone().scale(0.36, 0.36, 0.12).translate(-0.45 * s, 0, s * 0.05), '#f0446f')), ...[1, -1].flatMap(s => [0.24, 0, -0.24].map((y, i) => paintedPart(new THREE.BoxGeometry(i === 2 ? 0.45 : 0.75, 0.07, 0.02).translate((i === 2 ? 0.27 : 0.42) * s, y, s * 0.03), '#5a6fc0')))]);
const choco = spun([[0, -0.62, 0, 0], [0, -0.6, 0.6, 0.6], [0, -0.45, 0.8, 0.8], [0, -0.05, 0.78, 0.78], [0, 0.3, 0.58, 0.58], [0, 0.5, 0.38, 0.38], [0, 0.72, 0.33, 0.33], [0, 0.92, 0.17, 0.17], [0, 0.96, 0, 0]], 40, 32, (x, y, z) => (Math.sin(Math.atan2(z, x) * 7 + y * 6) > 0.72 && y < 0.45 ? '#8a5230' : '#4f2814'));
const nut = spun([[0, -0.72, 0, 0], [0, -0.7, 0.32, 0.32], [0, -0.5, 0.62, 0.62], [0, -0.1, 0.76, 0.76], [0, 0.3, 0.6, 0.6], [0, 0.62, 0.24, 0.24], [0, 0.8, 0, 0]], 34, 28, (x, y, z) => (y < -0.45 ? '#e6cfa4' : Math.sin(Math.atan2(z, x) * 9) > 0.8 ? '#8f5524' : '#b8743a'));
/** For the candy cat: a big wrapped candy (the ball and one twisted end) and the chicken, which is only made when it is needed. */
const twist = (() => { const g = new THREE.CylinderGeometry(0.5, 0.09, 0.62, 48, 6, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (y + 0.31) / 0.62, a = Math.atan2(z, x) + u * 0.5, q = Math.hypot(x, z) * (1 + 0.2 * u * Math.cos(a * 9)); p.setXYZ(i, Math.cos(a) * q, y + 0.31 + 0.05 * u * Math.cos(a * 9 + 1), Math.sin(a) * q); } g.computeVertexNormals(); return g.rotateZ(-Math.PI / 2); })(); // opens towards +x
const candyBall = new THREE.SphereGeometry(1, 36, 24), eggSide = new THREE.SphereGeometry(1, 28, 28, -Math.PI / 2, Math.PI).scale(1, 1.32, 1);
let hen; const henOf = () => { if (!hen) KEEP.add(hen = henWhole()); const m = new THREE.Mesh(hen, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15, emissive: '#4a2a14', emissiveIntensity: 0.35, side: THREE.DoubleSide })); m.castShadow = true; return m; };
const shinyFoil = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.25, emissive: color, emissiveIntensity: 0.22, side: THREE.DoubleSide, ...more });
/** Puts stars on a ball with the half sizes [x, y, z]; pick chooses the directions. */
const starry = (parent, [w, h, d], color, n, size, pick = () => true) => { for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), v = V(Math.cos(a) * q, y, Math.sin(a) * q); if (!pick(v)) continue; const m = new THREE.Mesh(star, shinyFoil(color)); m.position.set(v.x * w, v.y * h, v.z * d); m.quaternion.setFromUnitVectors(V(0, 0, 1), V(v.x / w, v.y / h, v.z / d).normalize()); m.rotateZ(i); m.scale.set(size, size, size * 0.25); parent.add(m); } };
const GEO = {
  chocokiss: heart, lovenote: noteCard, hazelnut: new THREE.TetrahedronGeometry(0.8), quack: teaLeaf, bonbon: candy, flock: teaLeaf, surpriseegg: [candy, star], wrapped: star,
  poisonray: new THREE.IcosahedronGeometry(0.8, 2), nosedive: teaLeaf, powder: new THREE.DodecahedronGeometry(0.55),
  injection: new THREE.SphereGeometry(0.7, 12, 8), pills: [pillA, pillB, pillC], tea: teaLeaf, reflexhammer: star, lovespark: [heart, flash], hug: [heart, flash], thunderheart: [heart, flash],
  venomclaws: new THREE.SphereGeometry(0.8, 14, 10).scale(0.8, 1.2, 0.8), highthree: tongue, pawprints: tongue, pawstamp: new THREE.SphereGeometry(0.85, 14, 10),
  correfoc: new THREE.OctahedronGeometry(0.9), tramuntana: new THREE.SphereGeometry(1, 10, 8).scale(1.5, 0.16, 0.6), bonfire: tongue, siesta: zed,
  flamesword: tongue, swordrain: tongue, nightgallop: [tongue, new THREE.IcosahedronGeometry(0.9, 2)], neigh: tongue, oath: tongue,
  pickle: pickleSlice, cheese: cheeseString, cutlery: star, flycutlery: [forkB, knifeB], friedegg: new THREE.IcosahedronGeometry(0.8, 2), breakfast: [toastSlice, eggHalf, pickleSlice], mayo: new THREE.SphereGeometry(0.85, 14, 10),
  wisps: tongue, boo: new THREE.IcosahedronGeometry(0.8, 2).scale(0.8, 1.2, 0.8), candle: [tongue, new THREE.IcosahedronGeometry(0.7, 2)], snuff: new THREE.IcosahedronGeometry(0.9, 2), flares: new THREE.OctahedronGeometry(0.9), firering: tongue, firepunch: tongue, darkray: new THREE.OctahedronGeometry(1).scale(0.5, 1.2, 0.5),
  bone, ghostclaws: tongue, blueflame: tongue, pile: bone, lives: ghostcat,
  claws: star, zapclaws: flash, flop: flash, teeth: new THREE.OctahedronGeometry(1).scale(1, 0.18, 0.55), sting: star, hairball: new THREE.OctahedronGeometry(1).scale(0.55, 1.3, 0.55), stare: new THREE.OctahedronGeometry(1).scale(0.4, 1.2, 0.4), burp: new THREE.SphereGeometry(0.9, 14, 10), stink: new THREE.SphereGeometry(0.8, 14, 10), megastink: new THREE.SphereGeometry(0.9, 14, 10), paws: pawprint,
  sprinkle: new THREE.CapsuleGeometry(0.3, 1.15, 4, 10), pebble: rough(new THREE.DodecahedronGeometry(0.95, 1), 0.2), candy, banana, bubble: new THREE.SphereGeometry(1, 20, 14), snow: rough(new THREE.IcosahedronGeometry(1, 2), 0.08),
  glove: star, plunger: new THREE.IcosahedronGeometry(0.8, 1), boomerang: new THREE.TetrahedronGeometry(0.9), rainbow: new THREE.IcosahedronGeometry(0.8, 1), unseen: new THREE.TorusGeometry(0.8, 0.12, 6, 18),
  charge: new THREE.IcosahedronGeometry(0.9, 1), tornado: new THREE.TetrahedronGeometry(1), punches: star, piano: note, cake: new THREE.IcosahedronGeometry(0.85, 1), weight: new THREE.DodecahedronGeometry(0.9),
  care: [heart, cross], shields: plate, smoke: new THREE.IcosahedronGeometry(0.9, 2), tunes: note,
  acorn, coin: new THREE.CylinderGeometry(0.9, 0.9, 0.2, 18).rotateX(Math.PI / 2), petard: new THREE.TetrahedronGeometry(1), hypno: spiral, kick: star,
  pampuch: new THREE.SphereGeometry(1, 16, 12).scale(1.1, 0.8, 1), mud: rough(new THREE.IcosahedronGeometry(0.95, 2), 0.12),
  speed: new THREE.SphereGeometry(1, 8, 6).scale(0.14, 0.14, 3.2), sword, roll: new THREE.IcosahedronGeometry(0.8, 2), dough: new THREE.IcosahedronGeometry(1, 2).scale(0.62, 1, 0.66), avalanche: new THREE.DodecahedronGeometry(0.95),
  heart, food, alarm: note, toilet: new THREE.IcosahedronGeometry(0.8, 1), plain: new THREE.IcosahedronGeometry(0.8, 1),
  waterray: new THREE.IcosahedronGeometry(0.8, 2), watercannon: new THREE.SphereGeometry(0.85, 14, 10), waterpump: new THREE.SphereGeometry(0.8, 12, 8).scale(0.8, 0.8, 1.5),
  waterfall: new THREE.IcosahedronGeometry(0.8, 1), ember: new THREE.TetrahedronGeometry(1), tide: new THREE.IcosahedronGeometry(0.8, 0),
  bloom: new THREE.OctahedronGeometry(1).scale(1, 0.18, 0.55), wild: new THREE.DodecahedronGeometry(0.8), brawl: new THREE.OctahedronGeometry(1), sky: new THREE.OctahedronGeometry(1.1).scale(1, 0.12, 0.35), drake: new THREE.TetrahedronGeometry(1), heal: new THREE.OctahedronGeometry(0.8),
  electric: flash, ice: new THREE.OctahedronGeometry(1).scale(0.55, 1.3, 0.55), poison: new THREE.IcosahedronGeometry(0.8, 2), ground: new THREE.DodecahedronGeometry(0.8), psychic: new THREE.TorusGeometry(0.7, 0.16, 8, 20), bug: new THREE.IcosahedronGeometry(0.8, 1).scale(0.6, 0.6, 1.1),
  rock: new THREE.DodecahedronGeometry(0.95), ghost: new THREE.IcosahedronGeometry(0.8, 2).scale(0.8, 1.2, 0.8), dark: new THREE.TetrahedronGeometry(1.1), steel: new THREE.CylinderGeometry(0.8, 0.8, 0.45, 6), fairy: star,
};

/** The print that Łapka leaves: a heart and three toes. */
const threeprint = mergeGeometries([heart.clone().scale(0.44, 0.44, 0.2).rotateZ(-0.12).translate(-0.06, -0.3, 0), ...[[-0.6, 0.42, 0.22, 0.27], [0.12, 0.52, 0.18, 0.22], [0.6, 0.38, 0.15, 0.19]].map(([x, y, w, h]) => new THREE.SphereGeometry(1, 18, 12).scale(w, h, 0.12).translate(x, y, 0))].map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; }));

const ease01 = v => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
BIG.thunderheart = [[heart, '#ff4f7e', [0, 0.4, 0], [1.55, 1.55, 1.5]], ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return [flash, '#ffe04a', [Math.cos(a) * 2.25, 0.4 + Math.sin(a) * 2.1, 0.1], [0.62, 0.62, 0.62], [0, 0, a - Math.PI / 2]]; })];

const KEEP = new Set([choco, nut, twist, candyBall, eggSide, star, teaLeaf, pillA, pillB, pillC, threeprint, bladeB, hiltB, ...Object.values(GEO).flat(), scratch, furball, fang, shoe, mitt, pump, boomerang, ballB, ...Object.values(BIG).flat().map(p => p[0])]); // used again and again

export class FX {
  static has(el) { return el in PALETTE && el in GEO; }
  constructor(scene) { this.scene = scene; this.live = new Set(); this.alive = true; this.dummy = new THREE.Object3D(); }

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
  clear() { this.alive = false; for (const e of this.live) { this.drop(e.obj); e.done(); } this.live.clear(); }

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
    if (el === 'watercannon') return this.waterball(from, to);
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
    if (el === 'flock') return this.flock(from, to); if (el === 'waterpump') return this.pump(from, to);
    const dir = to.clone().sub(from), far = dir.length(), shaped = !!LIT[el], n = el === 'hypno' ? 14 : el === 'alarm' || el === 'sword' || el === 'flycutlery' || el === 'burp' || el === 'quack' || el === 'lovenote' ? 26 : el === 'stink' || el === 'stare' ? 34 : el === 'sprinkle' ? 110 : shaped ? 44 : 70; dir.normalize();
    if (el === 'alarm' || el === 'hypno' || el === 'burp' || el === 'neigh' || el === 'quack') this.waves(from, to, el); if (el === 'stink' || el === 'megastink' || el === 'powder') this.gas(from, to, el); if (el === 'stare') this.beams(from, to); if (el === 'boo') this.boo(from, to); if (el === 'wisps') return this.wisps(from, to); if (el === 'flares') return this.flares(from, to); if (el === 'correfoc') return this.correfoc(from, to); if (el === 'pawprints') return this.pawprints(from, to); if (el === 'tramuntana') return this.tramuntana(from, to);
    const m = cloud(el, n);
    const ps = Array.from({ length: n }, () => { return { d: Math.random() * 0.5, x: Math.random() - 0.5, y: Math.random() - 0.5, s: 0.07 + Math.random() * 0.1, r: Math.random() * 9 }; });
    const side = V(dir.z, 0, -dir.x);
    return this.run(m, 0.95, (p, dt, s) => {
      ps.forEach((q, i) => {
        const u = (s - q.d) / 0.45, on = u > 0 && u < 1;
        this.dummy.position.copy(from).addScaledVector(dir, far * u).addScaledVector(side, q.x * u * 1.9 + Math.sin(s * 14 + q.r) * 0.1);
        this.dummy.position.y += q.y * u * 1.6; if (el === 'heart' || el === 'alarm' || el === 'lovespark') this.dummy.rotation.set(0, Math.PI / 2 + Math.sin(s * 5 + q.r) * 0.95, Math.sin(s * 5 + q.r) * 0.35); // upright, so that they read as hearts
        else if (el === 'speed') this.dummy.rotation.set(0, 0, 0);
        else if (el === 'sword' || el === 'flycutlery') this.dummy.rotation.set(Math.sign(dir.z) * Math.PI / 2, s * 9 + q.r, 0, 'YXZ'); // point first
        else this.dummy.rotation.set(q.r + s * 7, q.r, s * 5);
        this.dummy.scale.setScalar(on ? q.s * (0.6 + u) * (el === 'sword' ? 2.3 : el === 'flycutlery' ? 3.6 : el === 'pickle' ? 1.9 : shaped ? 1.65 : 1) : 0);
        this.dummy.updateMatrix(); m.put(i, this.dummy.matrix);
      });
      m.done();
    });
  }

  /** A cloud that rolls over to the target and hangs around it for a while. */
  gas(from, to, el) {
    const mega = el === 'megastink', g = new THREE.Group(), N = mega ? 46 : 26, col = PALETTE[el], puffs = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(ballB, new THREE.MeshStandardMaterial({ color: col[i % 3], transparent: true, opacity: 0, roughness: 1, depthWrite: false, emissive: col[2], emissiveIntensity: 0.45 })), a = i * 2.4; g.add(m); return { m, a, d: i / N * (mega ? 0.42 : 0.34), r: 0.25 + (i * 0.37 % 1) * (mega ? 1.7 : 1.05), y: (i * 0.61 % 1) * (mega ? 2.2 : 1.5) - 0.7, s: (0.3 + (i * 0.23 % 1) * 0.3) * (mega ? 1.55 : 1) }; });
    if (mega) { const away = Math.sign(to.z - from.z); for (let i = 0; i < 3; i++) setTimeout(() => { if (this.alive) this.ring(V(from.x, 0, from.z + away * 0.4 * i), col[i], { r: 2.6 + i, life: 0.7 }); }, i * 110); }
    return this.run(g, mega ? 2.1 : 1.8, (p, dt, s) => puffs.forEach(q => {
      const u = Math.max(0, s - q.d), k = 1 - (1 - Math.min(1, u / 0.5)) ** 2, a = q.a + s * 0.9; q.m.visible = u > 0; q.m.position.lerpVectors(from, to, k); q.m.position.x += Math.cos(a) * q.r * k; q.m.position.z += Math.sin(a) * q.r * k * 0.8; q.m.position.y = Math.max(0.25, q.m.position.y + q.y * k + Math.sin(s * 5 + q.a) * 0.08);
      q.m.scale.setScalar(Math.max(0.001, q.s * (0.25 + k * 0.75 + p * 0.35))); q.m.material.opacity = 0.62 * Math.min(1, u / 0.1) * Math.min(1, (1 - p) * 2.4);
    }));
  }
  /** A burning tongue in three layers for the attacks with flames. */
  /** A sword with a blade of fire (see bladeB). tick(s) makes it flicker. */
  swordOf(colors) {
    const g = new THREE.Group(), wood = new THREE.Mesh(hiltB, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: '#5a3a12', emissiveIntensity: 0.4 })); wood.castShadow = true; g.add(wood);
    const fire = [[1, 1, 0.55], [0.64, 0.86, 0.8], [0.3, 0.68, 1]].map(([w, h, o], i) => { const m = new THREE.Mesh(bladeB, new THREE.MeshBasicMaterial({ color: colors[2 - i], transparent: true, opacity: o, depthWrite: false, fog: false })); m.renderOrder = 3 + i; g.add(m); return { m, w, h, i }; });
    g.tick = s => fire.forEach(({ m, w, h, i }) => { const q = s * (11 + i * 3) + i * 1.7; m.scale.set(w * (1 + Math.sin(q * 1.3) * 0.1), h * (1 + Math.sin(q) * 0.06), w); }); g.tick(0);
    return g;
  }
  flameOf(colors) { const g = new THREE.Group(); [[1, 1, 0.5], [0.68, 0.78, 0.75], [0.38, 0.55, 1]].forEach(([w, h, o], i) => { const m = new THREE.Mesh(tongue, new THREE.MeshBasicMaterial({ color: colors[2 - i], transparent: true, opacity: o, depthWrite: false, fog: false })); m.scale.set(w, h, w); m.position.y = (h - 1) * 0.6; m.renderOrder = 3 + i; g.add(m); }); return g; }
  /** Five little blue flames swarm out in wide bows and all meet on the target. */
  wisps(from, to) {
    const g = new THREE.Group(), side = V(1, 0, 0), list = Array.from({ length: 5 }, (_, i) => { const m = this.flameOf(PALETTE.wisps); g.add(m); return { m, x: (i - 2) * 1.25, y: 1.5 - Math.abs(i - 2) * 0.45, d: Math.abs(i - 2) * 0.05, hit: false }; }), last = V(); let trail = 0;
    return this.run(g, 0.95, (p, dt, s) => { const puff = (trail += dt) > 0.05; if (puff) trail = 0; list.forEach((q, i) => {
      const u = Math.max(0, (s - q.d) / 0.42), bow = Math.sin(Math.min(1, u) * Math.PI); q.m.visible = u > 0 && u < 1; if (!q.m.visible) { if (u >= 1 && !q.hit) { q.hit = true; this.burst(to, 'wisps', { n: 10, speed: 3, life: 0.6, size: 0.11, grav: 1 }); } return; }
      last.copy(q.m.position); q.m.position.lerpVectors(from, to, u * u * 0.5 + u * 0.5).addScaledVector(side, q.x * bow + Math.sin(s * 22 + i * 2) * 0.12); q.m.position.y += q.y * bow; q.m.scale.setScalar(0.3 + Math.sin(s * 30 + i) * 0.03); q.m.rotation.set((to.z > from.z ? -1 : 1) * 0.7, 0, Math.sin(s * 18 + i) * 0.35);
      if (puff) this.burst(q.m.position, 'wisps', { n: 2, speed: 0.6, life: 0.35, size: 0.05, up: 0.4, grav: 0 });
    }); });
  }
  /** BOO! A see-through ghost face with a wide open mouth races at the target and grows. */
  boo(from, to) {
    this.waves(from, to, 'boo'); const g = new THREE.Group(), part = (geo, color, at, size, o = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(...at); m.scale.set(...size); m.userData.o = o; m.renderOrder = 4 + g.children.length; g.add(m); return m; };
    part(ballB, '#cfe2ff', [0, 0, 0], [1, 1.15, 0.6], 0.5); for (const s of [-1, 1]) { part(ballB, '#24408f', [s * 0.4, 0.42, 0.52], [0.24, 0.27, 0.05]); part(ballB, '#ffffff', [s * 0.4, 0.42, 0.55], [0.17, 0.2, 0.05]); part(ballB, '#24408f', [s * 0.4, 0.42, 0.6], [0.07, 0.08, 0.04]); }
    const lip = part(ballB, '#24408f', [0, -0.35, 0.56], [0.46, 0.4, 0.05]), hole = part(ballB, '#141c48', [0, -0.35, 0.6], [0.38, 0.32, 0.05]), tip = part(ballB, '#4f9fee', [0, -0.52, 0.64], [0.22, 0.13, 0.04]); g.rotation.y = to.z > from.z ? 0 : Math.PI;
    return this.run(g, 0.85, (p, dt, s) => { const u = Math.min(1, s / 0.5); g.position.lerpVectors(from, to, u).add(V(0, u * 0.35, 0)); g.position.z -= Math.sign(to.z - from.z) * 0.8 * u; g.scale.setScalar(0.25 + u * 1.15 + Math.max(0, p - 0.6) * 1.2); const wide = 0.55 + u * 0.6 + Math.sin(s * 45) * 0.05; lip.scale.y = 0.4 * wide; hole.scale.y = 0.32 * wide; tip.position.y = -0.35 - 0.17 * wide; g.children.forEach(m => { m.material.opacity = m.userData.o * Math.min(1, (1 - p) * 3); }); });
  }
  /** Fala Rac: a whole row of burning red flares rises in a wave, one after another, and comes down on the target in sparks and red smoke. */
  flares(from, to) {
    const N = 11, g = new THREE.Group(), away = Math.sign(to.z - from.z), stickGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.5, 12), list = Array.from({ length: N }, (_, i) => { const j = new THREE.Group(), body = new THREE.Mesh(i ? stickGeo : stickGeo, new THREE.MeshStandardMaterial({ color: '#c81e2c', roughness: 0.5, emissive: '#7a0d18', emissiveIntensity: 0.6 })), light = new THREE.Mesh(ballB, new THREE.MeshBasicMaterial({ color: '#fff0c0', fog: false })), halo = new THREE.Mesh(ballB, new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.45, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); light.position.y = halo.position.y = 0.3; j.add(body, light, halo); g.add(j); const x = (i / (N - 1) - 0.5) * 3.4; return { j, light, halo, x, d: i * 0.032, hit: false }; }), a = V(), b = V(), tip = V(); let trail = 0;
    this.run(g, 1.05, (p, dt, s) => { const puff = (trail += dt) > 0.045; if (puff) trail = 0; list.forEach((q, i) => {
      const u = Math.max(0, (s - q.d) / 0.42); q.j.visible = u > 0 && u < 1; if (u >= 1 && !q.hit) { q.hit = true; this.burst(V(to.x + q.x * 0.45, 0.9, to.z), 'flares', { n: 9, speed: 3.6, life: 0.6, size: 0.1, grav: -4 }); } if (!q.j.visible) return;
      const at = (w, v) => { v.lerpVectors(from, to, w); v.x += q.x * (0.35 + 0.65 * Math.sin(w * Math.PI)) * (1 - w * 0.4); v.y += Math.sin(w * Math.PI) * (1.5 + Math.sin(i * 1.1) * 0.45) - w * 0.2; return v; }; at(u, a); at(Math.min(1, u + 0.04), b); q.j.position.copy(a); q.j.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize());
      const k = 1 + Math.sin(s * 80 + i * 2) * 0.25; q.light.scale.setScalar(0.1 * k); q.halo.scale.setScalar(0.3 * k); if (puff) this.burst(q.j.localToWorld(tip.set(0, -0.2, 0)), 'flares', { n: 2, speed: 0.6, life: 0.45, size: 0.06, up: 0.2, grav: -1 });
    }); }).then(() => stickGeo.dispose());
    const smoke = new THREE.Group(), puffs = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(ballB, new THREE.MeshStandardMaterial({ color: i % 3 ? '#e8485a' : '#ffb0a0', transparent: true, opacity: 0, roughness: 1, depthWrite: false, emissive: '#a01424', emissiveIntensity: 0.5 })); smoke.add(m); return { m, a: i * 2.4, d: 0.42 + i * 0.02, r: 0.4 + (i * 0.37 % 1) * 1.1, s: 0.32 + (i * 0.23 % 1) * 0.35 }; });
    return this.run(smoke, 1.7, (p, dt, s) => puffs.forEach(q => { const u = Math.max(0, s - q.d); q.m.visible = u > 0; q.m.position.set(to.x + Math.cos(q.a + s * 0.6) * q.r, 0.4 + u * 1.3 + q.s, to.z + Math.sin(q.a + s * 0.6) * q.r - away * 0.2); q.m.scale.setScalar(Math.max(0.001, q.s * Math.min(1, u * 4) * (1 + u * 0.6))); q.m.material.opacity = 0.5 * Math.min(1, u * 8) * Math.min(1, (1 - p) * 2.5); }));
  }
  /** Correfoc: a wheel of fireworks rolls to the target, throws sparks in all directions and burns out over it. */
  correfoc(from, to) {
    const g = new THREE.Group(), wheel = new THREE.Group(), N = 6, dir = Math.sign(to.z - from.z), rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 40), new THREE.MeshStandardMaterial({ color: '#7a4422', roughness: 0.6, emissive: '#5a2408', emissiveIntensity: 0.6 })), halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.17, 10, 40), new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0.4, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); wheel.add(rim, halo);
    const jets = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, j = new THREE.Group(), spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8).translate(0, 0.31, 0), rim.material), fire = this.flameOf(PALETTE.correfoc); j.rotation.z = a; fire.position.y = 0.68; fire.rotation.z = Math.PI * 0.62; j.add(spoke, fire); wheel.add(j); return { fire, i }; });
    wheel.rotation.y = Math.PI / 2; g.add(wheel); const S = 90, sparks = cloud('correfoc', S), ps = Array.from({ length: S }, () => ({ t: 9, p: V(), v: V(), s: 0 })), out = new THREE.Group(); out.add(g, sparks); let next = 0, trail = 0, hit = false;
    return this.run(out, 1.55, (p, dt, s) => {
      const u = Math.min(1, s / 0.48), k = Math.max(0.001, Math.min(1, s / 0.1) * Math.min(1, Math.max(0, 1.2 - s) / 0.25)), spin = s * 17; g.position.lerpVectors(from, to, u); g.position.y += Math.abs(Math.sin(u * Math.PI * 2)) * 0.4 + Math.max(0, s - 0.48) * 0.5; g.position.z -= dir * 0.5 * u; g.scale.setScalar(k * (0.62 + u * 0.45)); wheel.rotation.z = -dir * spin;
      jets.forEach(({ fire, i }) => { const q = 0.27 + Math.sin(s * 40 + i * 2) * 0.05; fire.scale.set(q, q * 1.3, q); });
      if (s < 1.1 && (trail += dt) > 0.016) { trail = 0; for (let i = 0; i < 3; i++) { const q = ps[next = (next + 1) % S], a = i / 3 * Math.PI * 2 + spin * 1.3, c = Math.cos(a), n = Math.sin(a); q.t = 0; q.s = 0.05 + Math.random() * 0.06; q.p.set(g.position.x, g.position.y + n * 0.7, g.position.z + c * 0.7); q.v.set((Math.random() - 0.5) * 2, c * 4.5 * dir + n * 1.5, -n * 4.5 * dir + c * 1.5); } }
      ps.forEach((q, i) => { q.t += dt; if (q.t < 0.45) { q.v.y -= 7 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < 0.05) { q.p.y = 0.05; q.v.y *= -0.4; } } this.dummy.position.copy(q.p); this.dummy.rotation.set(q.t * 9, i, 0); this.dummy.scale.setScalar(q.t < 0.45 ? q.s * (1 - q.t / 0.45) : 0); this.dummy.updateMatrix(); sparks.put(i, this.dummy.matrix); }); sparks.done();
      if (u >= 1 && !hit) { hit = true; this.ring(to, '#ff9a2b', { r: 4, life: 0.6, y: 0.9 }); this.burst(to, 'correfoc', { n: 34, speed: 6, life: 0.8, size: 0.1, up: 1.5, grav: -6 }); }
    });
  }
  /** Tramuntana: long ribbons of wind race over to the target, turn a loop around it and carry leaves along. */
  tramuntana(from, to) {
    const g = new THREE.Group(), away = Math.sign(to.z - from.z), M = 72, R = 6, list = Array.from({ length: 11 }, (_, i) => {
      const x = (i / 10 - 0.5) * 3, h = (i * 0.37 % 1) * 1.7 - 0.7, r = 0.75 + (i * 0.61 % 1) * 0.7, a0 = i * 1.9, pts = [];
      for (let k = 0; k <= 7; k++) { const u = k / 7, v = V().lerpVectors(from, to, u); v.x += x * Math.min(1, u * 2) * (1 - u * 0.6) + Math.sin(u * 7 + a0) * 0.18; v.y = Math.max(0.2, v.y + h * u + Math.sin(u * 6 + a0) * 0.2); v.z -= away * r * u; pts.push(v); }
      const end = pts.at(-1), a1 = Math.atan2(end.z - to.z, end.x - to.x); for (let k = 1; k <= 9; k++) { const a = a1 + (i % 2 ? 1 : -1) * k * 0.72; pts.push(V(to.x + Math.cos(a) * r, end.y + k * 0.07, to.z + Math.sin(a) * r)); }
      for (let k = 1; k <= 2; k++) pts.push(V(end.x * 0.6 + (i % 2 ? 1 : -1) * k, end.y + 0.7 + k * 0.35, to.z + away * (1 + k * 1.6)));
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), M, 0.03 + (i % 3) * 0.018, R), new THREE.MeshBasicMaterial({ color: PALETTE.tramuntana[i % 3], transparent: true, opacity: 0.85, depthWrite: false, fog: false })); m.frustumCulled = false; g.add(m); return { m, d: i * 0.022 };
    });
    const L = 26, leaves = cloud('tramuntana', L), ps = Array.from({ length: L }, (_, i) => ({ d: (i * 0.37 % 1) * 0.4, x: (i * 0.61 % 1) * 2.6 - 1.3, y: (i * 0.23 % 1) * 1.7 - 0.7, a: i * 2.4, r: 0.8 + (i * 0.47 % 1) })); g.add(leaves); let hit = false;
    return this.run(g, 1.45, (p, dt, s) => {
      list.forEach(({ m, d }) => { const u = Math.max(0, (s - d) / 1.05), head = Math.min(1, u * 1.25), tail = Math.max(0, Math.min(1, u * 1.25 - 0.36)), a = Math.floor(tail * M), b = Math.ceil(head * M); m.visible = b > a; m.geometry.setDrawRange(a * R * 6, (b - a) * R * 6); m.material.opacity = 0.85 * Math.min(1, (1 - p) * 4); });
      ps.forEach((q, i) => { const u = Math.max(0, (s - q.d) / 0.45), w = Math.min(1, u), turn = q.a + Math.max(0, u - 1) * 5, on = u > 0 ? Math.min(1, (1 - p) * 4) : 0; this.dummy.position.lerpVectors(from, to, w); this.dummy.position.x += q.x * w * (1 - w) * 3 + Math.cos(turn) * q.r * w; this.dummy.position.y = Math.max(0.1, this.dummy.position.y + q.y * w + Math.max(0, u - 1) * 0.6); this.dummy.position.z += Math.sin(turn) * q.r * w; this.dummy.rotation.set(s * 11 + q.a, s * 7, q.a); this.dummy.scale.setScalar(0.1 * on); this.dummy.updateMatrix(); leaves.put(i, this.dummy.matrix); }); leaves.done();
      if (s > 0.48 && !hit) { hit = true; this.ring(to, '#cfe0ff', { r: 4, life: 0.7, y: 0.5 }); }
    });
  }
  /** Ciemny Promień: a thick black and violet ray with rings around it. Resolves at the impact; the ray goes on for a moment. */
  ray(from, to, el = 'darkray') {
    const [wide, mid, core, hoopA, hoopB] = el === 'waterray' ? ['#4fc6f0', '#2386c4', '#e8fdff', '#d9fbff', '#7fdcf5'] : el === 'poisonray' ? ['#8fd12e', '#5fa01c', '#f0ffb0', '#c98be6', '#9a54c8'] : ['#7a3fd0', '#4a1f86', '#0d0716', '#c79bff', '#8a4fe0'];
    const g = new THREE.Group(), far = to.distanceTo(from), glow = (geo, color, o, add) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.userData.o = o; g.add(m); return m; }, pipe = q => new THREE.CylinderGeometry(q, q, 1, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const rays = [glow(pipe(0.42), wide, 0.35), glow(pipe(0.27), mid, 0.75), glow(pipe(0.15), core, 1)], hoops = Array.from({ length: 8 }, (_, i) => glow(new THREE.TorusGeometry(0.5, 0.035, 8, 32), i % 2 ? hoopA : hoopB, 0.9)), ball = [glow(ballB, wide, 0.4), glow(ballB, core, 1)]; rays.forEach((m, i) => { m.renderOrder = 3 + i; });
    g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, 0, 1), to.clone().sub(from).normalize()); let landed, struck = false; const hit = new Promise(ok => { landed = ok; });
    this.run(g, 1.15, (p, dt, s) => {
      const gather = Math.min(1, s / 0.2), u = Math.max(0.001, Math.min(1, (s - 0.18) / 0.26)), off = Math.min(1, (1.15 - s) / 0.25), beat = 1 + Math.sin(s * 55) * 0.12;
      rays.forEach(m => { m.visible = s > 0.18; m.scale.set(beat * off, beat * off, far * u); }); ball.forEach((m, i) => { m.scale.setScalar((i ? 0.3 : 0.52) * gather * beat * off); });
      hoops.forEach((m, i) => { const w = (i / 8 + s * 2.2) % 1; m.visible = s > 0.18 && w < u; m.position.z = w * far; m.scale.setScalar((0.8 + 0.35 * Math.sin(s * 12 + i)) * off); });
      if (s >= 0.46 && !struck) { struck = true; this.burst(to, el, { n: 34, speed: 5, life: 0.9, size: 0.16, grav: -2 }); this.ring(to, hoopB, { r: 4, life: 0.7, y: 1.1 }); }
      if (s >= 0.5) landed();
    }).then(() => landed());
    return hit;
  }
  /** Two cold beams from the eyes; ice crystals grow where they land. */
  beams(from, to) {
    const g = new THREE.Group(), far = to.distanceTo(from), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize()), rays = [-0.2, 0.2].flatMap(x => [[0.022, '#e8fbff', 0.9], [0.06, '#4fb8e0', 0.4]].map(([r, color, o]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 2.2, r * 0.8, 1, 14, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); m.position.set(from.x + x, from.y + 0.18, from.z); m.quaternion.copy(turn); g.add(m); return { m, o }; }));
    const ice = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, m = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? '#c9f1f5' : '#8fd3e8', roughness: 0.2, transparent: true, opacity: 0.9, emissive: '#5aa8d8', emissiveIntensity: 0.3 })); m.position.set(to.x + Math.cos(a) * 1.05, 0, to.z + Math.sin(a) * 1.05); m.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); m.castShadow = true; g.add(m); return { m, h: 0.6 + (i * 0.37 % 1) * 0.7, i }; });
    return this.run(g, 1.9, (p, dt, s) => { const u = Math.min(1, s / 0.28), off = Math.max(0, 1 - Math.max(0, s - 0.65) / 0.2); rays.forEach(({ m, o }) => { m.scale.set(1 + Math.sin(s * 60) * 0.15, Math.max(0.01, far * u), 1 + Math.sin(s * 60) * 0.15); m.material.opacity = o * off; }); ice.forEach(({ m, h, i }) => { const k = Math.min(1, Math.max(0, (s - 0.42 - i * 0.02) / 0.2)) * Math.min(1, (1.9 - s) / 0.25); m.scale.set(Math.max(0.01, k), Math.max(0.01, k * h), Math.max(0.01, k)); }); });
  }

  /** Mayo Splat: a wobbly blob flies over in a bow and bursts. */
  blob(from, to) {
    const g = new THREE.Group(), m = new THREE.Mesh(ballB, new THREE.MeshStandardMaterial({ color: '#fbf3df', roughness: 0.2, emissive: '#8a7a5a', emissiveIntensity: 0.35 })); m.castShadow = true; g.add(m); let trail = 0;
    return this.run(g, 0.5, (p, dt, s) => { const w = Math.sin(s * 38) * 0.16; g.position.lerpVectors(from, to, p); g.position.y += Math.sin(p * Math.PI) * 0.9; m.scale.set(0.42 * (1 + w), 0.42 * (1 - w), 0.46 * (1 + w)); if ((trail += dt) > 0.05) { trail = 0; this.burst(g.position, 'mayo', { n: 3, speed: 0.8, life: 0.45, size: 0.09, up: 0.1, grav: -4 }); } })
      .then(() => { if (this.alive) { this.burst(to, 'mayo', { n: 34, speed: 5, life: 0.9, size: 0.17, grav: -9 }); this.puddle(to, '#f7ecd2'); } });
  }
  /** Water Cannon: a big wobbling ball of water flies over, bursts and leaves a puddle. */
  waterball(from, to) {
    const g = new THREE.Group(), glass = (r, color, opacity) => { const m = new THREE.Mesh(ballB, new THREE.MeshStandardMaterial({ color, roughness: 0.08, transparent: true, opacity, emissive: '#1f6fa8', emissiveIntensity: 0.4 })); m.scale.setScalar(r); g.add(m); return m; };
    glass(0.62, '#2b9bd8', 0.75); glass(0.4, '#a9ecff', 0.8).position.set(0.08, 0.1, 0.05); let trail = 0;
    return this.run(g, 0.6, (p, dt, s) => { const w = Math.sin(s * 34) * 0.13; g.position.lerpVectors(from, to, p); g.position.y += Math.sin(p * Math.PI) * 0.6; g.scale.set((0.4 + p * 0.8) * (1 + w), (0.4 + p * 0.8) * (1 - w), 0.4 + p * 0.8); if ((trail += dt) > 0.03) { trail = 0; this.burst(g.position, 'watercannon', { n: 6, speed: 1.6, life: 0.45, size: 0.1, up: 0.2, grav: -5 }); } })
      .then(() => { if (this.alive) { this.burst(to, 'watercannon', { n: 90, speed: 7, life: 1.1, size: 0.16, up: 3, grav: -11 }); this.ring(to, '#7fdcf5', { r: 5, life: 0.7, y: 1.0 }); this.ring(to, '#d9fbff', { r: 3, life: 0.6 }); this.puddle(to, '#3aa8de'); } });
  }
  /** Water Pump: three gushes, one after another. Resolves when the last one arrives. */
  pump(from, to) {
    const N = 210, m = cloud('waterpump', N), dir = to.clone().sub(from), far = dir.length(); dir.normalize();
    const side = V(dir.z, 0, -dir.x), ps = Array.from({ length: N }, (_, i) => ({ d: (i % 3) * 0.33 + (i / N) * 0.2, a: Math.random() * 6.3, q: Math.random(), s: 0.08 + Math.random() * 0.09 })); let splashed = 0, landed; const hit = new Promise(ok => { landed = ok; });
    const end = this.run(m, 1.35, (p, dt, s) => {
      if (splashed < 3 && s > 0.36 + splashed * 0.33) { splashed++; this.burst(to, 'waterpump', { n: 30, speed: 5, life: 0.7, size: 0.13, up: 2.5, grav: -10 }); this.ring(to, '#7fdcf5', { r: 2 + splashed, life: 0.5, y: 0.9 }); if (splashed === 3) landed(); }
      ps.forEach((q, i) => {
        const u = (s - q.d) / 0.34, on = u > 0 && u < 1;
        this.dummy.position.copy(from).addScaledVector(dir, far * u).addScaledVector(side, Math.cos(q.a) * q.q * (0.14 + u * 0.3)); this.dummy.position.y += Math.sin(q.a) * q.q * (0.14 + u * 0.3) + Math.sin(u * Math.PI) * 0.45;
        this.dummy.rotation.set(0, Math.atan2(dir.x, dir.z), 0); this.dummy.scale.setScalar(on ? q.s * 1.5 : 0); this.dummy.updateMatrix(); m.put(i, this.dummy.matrix);
      });
      m.done();
    }).then(() => landed());
    return Promise.race([end, hit]);
  }
  /** A puddle that spreads under the target and dries up again: mud, or something from the kitchen. */
  puddle(at, color = '#6b4226') {
    const g = new THREE.Group(), geo = rough(new THREE.SphereGeometry(1, 40, 10), 0.03);
    for (const [x, z, r] of [[0, 0, 1.7], [1.2, 0.5, 0.75], [-1.1, 0.7, 0.85], [0.4, -1.3, 0.7], [-0.8, -1, 0.6]]) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.12, transparent: true })); m.position.set(x, 0, z); m.scale.set(r, 0.07, r); m.receiveShadow = true; g.add(m); }
    g.position.set(at.x, 0.03, at.z);
    return this.run(g, 2.6, (p, dt, s) => { const k = 0.05 + 0.95 * (1 - (1 - Math.min(1, s / 0.45)) ** 3); g.scale.set(k, 1, k); g.children.forEach(m => { m.material.opacity = Math.min(1, (1 - p) * 3); }); }).then(() => geo.dispose());
  }

  /** Big Bang: a lit firecracker flies over in a high bow, turning over and over. Resolves when it blows up. */
  petard(from, to) {
    const g = new THREE.Group(), part = (geo, color, y, glow) => { const m = new THREE.Mesh(geo, glow ? new THREE.MeshBasicMaterial({ color, fog: false }) : new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.25 })); m.position.y = y; m.castShadow = true; g.add(m); return m; };
    part(new THREE.CylinderGeometry(0.2, 0.2, 0.8, 20), '#d8392c', 0); for (const y of [-0.38, 0.38]) part(new THREE.TorusGeometry(0.2, 0.045, 8, 24).rotateX(Math.PI / 2), '#8d9298', y); part(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 8), '#e8dcc0', 0.52); const spark = part(new THREE.OctahedronGeometry(0.13), '#fff3b0', 0.68, true);
    let trail = 0; const tip = V();
    return this.run(g, 0.5, (p, dt, s) => {
      g.position.lerpVectors(from, to, p); g.position.y += Math.sin(p * Math.PI) * 1.5; g.rotation.set(s * 13, 0, 0.5); spark.scale.setScalar(0.8 + Math.sin(s * 70) * 0.4);
      if ((trail += dt) > 0.03) { trail = 0; g.updateWorldMatrix(true, true); this.burst(spark.getWorldPosition(tip), 'ember', { n: 5, speed: 1.1, life: 0.35, size: 0.06, up: 0.4, grav: 0 }); }
    }).then(() => { if (this.scene) this.blast(to); });
  }
  blast(at) {
    const g = new THREE.Group(), balls = [['#ffffff', 1.1, 0.95], ['#ffd76a', 1.7, 0.7], ['#ff7a2b', 2.3, 0.45]].map(([color, size, o]) => { const m = new THREE.Mesh(rough(new THREE.IcosahedronGeometry(1, 2), 0.16, size * 9), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); g.add(m); return { m, size, o }; });
    g.position.copy(at); this.ring(at, '#ffd76a', { r: 5, life: 0.6 }); this.ring(at, '#ff8a2b', { r: 3.4, life: 0.75, y: 1.2 }); this.burst(at, 'ember', { n: 50, speed: 8, life: 0.9, size: 0.17, up: 2.5 });
    return this.run(g, 0.5, p => balls.forEach(({ m, size, o }, i) => { m.scale.setScalar(size * (0.15 + 0.85 * (1 - (1 - Math.min(1, p * 1.6)) ** 3))); m.rotation.y = p * (1 + i); m.material.opacity = o * (1 - p) ** 0.7; }));
  }

  /** Kick: a whole row of little feet, one after another. from is the side they come from. */
  feet(at, from) {
    const g = new THREE.Group(), dir = Math.sign(at.z - from.z) || 1, N = 9, list = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(shoe, new THREE.MeshStandardMaterial({ color: i < 4 ? '#b2344a' : i < 7 ? '#de7a2c' : '#cddc39', roughness: 0.45, emissive: i < 4 ? '#6d1a2b' : i < 7 ? '#7a3a0a' : '#6d7a12', emissiveIntensity: 0.5 })); m.castShadow = true; g.add(m); return { m, x: (i / (N - 1) - 0.5) * 2.3, y: 0.7 + (i * 0.37 % 1) * 1.1, hit: false }; });
    return this.run(g, 0.85, (p, dt, s) => list.forEach((q, i) => {
      const u = (s - i * 0.055) / 0.32, on = u > 0 && u < 1; q.m.visible = on; if (!on) return;
      const out = Math.sin(u * Math.PI); q.m.position.set(at.x + q.x * (1 - out * 0.45), q.y, at.z - dir * (2 - out * 1.55)); q.m.rotation.set(-dir * Math.PI / 2 * (0.35 + out * 0.65), 0, 0); q.m.scale.setScalar(0.42 + out * 0.12);
      if (u > 0.5 && !q.hit) { q.hit = true; this.burst(V(at.x + q.x * 0.55, q.y, at.z - dir * 0.4), 'kick', { n: 6, speed: 2.6, life: 0.45, size: 0.1, grav: -3 }); }
    }));
  }

  /** Things that fly over by themselves (looks.js, "bolt"): glove, plunger, boomerang, rainbow, unseen, hairball, bone. Resolves at the impact; what comes after it goes on alone. */
  fly(from, to, el) {
    const g = new THREE.Group(), dir = to.clone().sub(from), far = dir.length(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
    const solid = (geo, more = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: !!geo.attributes.color, roughness: 0.42, emissive: '#5a2418', emissiveIntensity: 0.25, side: THREE.DoubleSide, ...more })); m.castShadow = !more.transparent; g.add(m); return m; };
    if (el === 'rainbow') {
      const top = from.clone().lerp(to, 0.5).setY(from.y + 3.2), stripes = ['#ff5a5a', '#ff9d3c', '#ffe04a', '#6fd66a', '#4ab8ff', '#a978f0'].map((color, i) => {
        const d = V(0, -i * 0.13, 0), geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from.clone().addScaledVector(d, 0.4), top.clone().addScaledVector(d, 1.9), to.clone().addScaledVector(d, 0.4)), 60, 0.085, 8), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, fog: false })); m.userData.n = geo.index.count; g.add(m); return m;
      });
      let landed; const hit = new Promise(ok => { landed = ok; });
      this.run(g, 1.25, (p, dt, s) => { const u = Math.min(1, s / 0.5); stripes.forEach(m => { m.geometry.setDrawRange(0, Math.floor(u * m.userData.n / 48) * 48); m.material.opacity = Math.min(1, (1 - p) * 2.6); }); if (u >= 1) landed(); }).then(() => landed());
      return hit;
    }
    if (el === 'glove') {
      const fist = solid(mitt), coil = solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => V(Math.cos(i * 0.7) * 0.17, Math.sin(i * 0.7) * 0.17, i / 89))), 260, 0.03, 6), { color: '#c3c9d2', metalness: 0.4, emissive: '#5a616b' });
      g.position.copy(from); g.quaternion.copy(turn); fist.scale.setScalar(1.25); let landed; const hit = new Promise(ok => { landed = ok; });
      this.run(g, 1.05, (p, dt, s) => { const out = s < 0.5 ? (s / 0.5) ** 2.2 : Math.max(0, 1 - ((s - 0.5) / 0.55) ** 0.8), z = Math.max(0.05, out * (far - 0.35)); fist.position.z = z; coil.scale.set(1, 1, Math.max(0.05, z - 0.5)); fist.rotation.z = Math.sin(s * 40) * 0.08 * (s > 0.5 ? 1 : 0); if (s >= 0.5) landed(); }).then(() => landed());
      return hit;
    }
    const back = el === 'boomerang' || el === 'bone', arrow = el === 'unseen' ? solid(mitt, { vertexColors: false, color: '#ffffff', transparent: true, opacity: 0.13, depthWrite: false, emissive: '#ffffff', emissiveIntensity: 0.4 }) : solid(el === 'plunger' ? pump : el === 'hairball' ? furball : el === 'bone' ? bone : boomerang, el === 'bone' ? { emissive: '#2f6fb0', emissiveIntensity: 0.3 } : el === 'hairball' ? { roughness: 0.35, emissive: '#4f7f95', emissiveIntensity: 0.35 } : {});
    arrow.scale.setScalar(back ? 0.62 : 1.15); if (!back) arrow.quaternion.copy(turn);
    const side = V(dir.z, 0, -dir.x).normalize(); let trail = 0;
    return this.run(g, 0.5, (p, dt, s) => {
      g.position.lerpVectors(from, to, p); g.position.y += Math.sin(p * Math.PI) * (el === 'plunger' ? 0.55 : 0.2);
      if (back) { g.position.addScaledVector(side, Math.sin(p * Math.PI) * 1.9); arrow.rotation.set(0.25, s * 26, 0.2); } else if (el === 'hairball') { arrow.rotation.set(s * 15, s * 9, 0); g.position.y += Math.sin(p * Math.PI) * 0.6; } else if (el === 'plunger') { arrow.quaternion.copy(turn); arrow.rotateX((p - 0.5) * 0.5); arrow.rotateZ(s * 8); }
      if ((trail += dt) > (el === 'unseen' ? 0.09 : 0.04)) { trail = 0; if (el === 'unseen') this.ripple(g.position, turn); else this.burst(g.position, el, { n: 3, speed: 0.7, life: 0.35, size: 0.06, up: 0.2, grav: 0 }); }
    }).then(() => {
      if (!this.scene || !this.alive) return;
      if (el === 'plunger') { // it sticks and wobbles
        const m = new THREE.Mesh(pump, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide })), way = dir.clone().normalize(); m.castShadow = true;
        this.run(m, 0.95, (p, dt, s) => { const off = Math.max(0, p - 0.8) / 0.2; m.position.copy(to).addScaledVector(way, -0.75 - off * 0.8); m.position.y -= off * off * 1.1; m.quaternion.copy(turn); m.rotateX(Math.sin(s * 34) * 0.4 * (1 - p) + off * 1.2); m.scale.setScalar(1.15); });
      }
      if (back) { // and back it comes
        const m = new THREE.Mesh(el === 'bone' ? bone : boomerang, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })); m.scale.setScalar(0.62); m.castShadow = true;
        this.run(m, 0.6, (p, dt, s) => { m.position.lerpVectors(to, from, p).addScaledVector(side, -Math.sin(p * Math.PI) * 1.9); m.rotation.set(0.25, s * 26, 0.2); });
      }
      if (el === 'unseen') this.burst(to, 'punches', { n: 16, speed: 4.5, life: 0.6, size: 0.17, grav: -2 }); // only the stars give it away
    });
  }
  /** A faint ring in the air, where something invisible passes. */
  ripple(at, turn) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 36), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false })); m.position.copy(at); m.quaternion.copy(turn);
    return this.run(m, 0.45, p => { m.scale.setScalar(0.15 + p * 0.75); m.material.opacity = 0.5 * (1 - p); });
  }

  /** What goes along with a Mok that runs up (looks.js, "melee"): charge, tornado, punches, claws, zapclaws, ghostclaws, flop, teeth, sting. */
  rush(from, to, el) {
    const dir = to.clone().sub(from); dir.y = 0; const far = dir.length(); dir.normalize();
    if (el === 'charge') {
      for (let i = 0; i < 9; i++) setTimeout(() => { if (this.alive) this.burst(V(from.x, 0.15, from.z).addScaledVector(dir, far * i / 9), 'charge', { n: 12, speed: 1.6, life: 0.75, size: 0.24, up: 1.1, grav: -1 }); }, i * 45);
      setTimeout(() => { if (this.alive) { this.ring(to, '#ffd59a', { r: 4.5, life: 0.6 }); this.ring(to, '#ff8a4a', { r: 3, life: 0.5, y: 1 }); } }, 420);
      return;
    }
    if (el === 'claws' || el === 'zapclaws' || el === 'ghostclaws') { // two swipes, crosswise, with four claws each
      const g = new THREE.Group(), zap = el === 'zapclaws', list = [0, 1].flatMap(n => [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(scratch, new THREE.MeshBasicMaterial({ color: PALETTE[el][zap ? i % 2 : i % 3], transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.position.set(to.x - dir.z * 0.1, 1.15 + (i - 1.5) * 0.3, to.z - dir.z * (0.55 + n * 0.1)); m.rotation.set(0, Math.PI / 2 - 0.55, (n ? -1 : 1) * 0.75, 'YXZ'); g.add(m); return { m, n, i }; })), done = [false, false];
      return this.run(g, 1.05, (p, dt, s) => list.forEach(({ m, n, i }) => {
        const u = (s - 0.34 - n * 0.16 - i * 0.015) / 0.1; m.visible = u > 0; const k = Math.max(0.01, Math.min(1, u)); m.scale.set(1.25 * k, 1.25 * (0.6 + 0.4 * k), 1); m.material.opacity = Math.max(0, 1 - Math.max(0, u - 1) / 3.2) * (zap ? 0.75 + 0.25 * Math.sin(s * 70 + i) : 1);
        if (u > 0.5 && !done[n]) { done[n] = true; this.burst(V(to.x, 1.2, to.z - dir.z * 0.6), el, { n: zap ? 16 : 10, speed: 4, life: 0.5, size: zap ? 0.15 : 0.1, grav: -3 }); }
      }));
    }
    if (el === 'nosedive') { // comes down out of the clouds in a trail of wind, and feathers fly
      const g = new THREE.Group(), N = 16, list = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(ballB, new THREE.MeshBasicMaterial({ color: i % 3 ? '#ffffff' : '#e6d4f2', transparent: true, depthWrite: false, fog: false })); g.add(m); return { m, i, x: Math.sin(i * 2.4) * 0.75, y: Math.cos(i * 1.9) * 0.55 }; }), a = V(from.x, 2.9, from.z).addScaledVector(dir, far * 0.35), b = V(to.x, 1.1, to.z).addScaledVector(dir, -0.4), way = b.clone().sub(a).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), way); let done = false;
      return this.run(g, 1.0, (p, dt, s) => {
        list.forEach(({ m, i, x, y }) => { const u = (s - 0.16 - (i % 5) * 0.03) / 0.3; m.visible = u > 0 && u < 1; if (!m.visible) return; m.position.lerpVectors(a, b, u); m.position.x += x; m.position.y += y; m.quaternion.copy(turn); m.scale.set(0.022, 0.022, 0.75 * Math.sin(u * Math.PI)); m.material.opacity = 0.75 * Math.sin(u * Math.PI); });
        if (s > 0.46 && !done) { done = true; this.ring(to, '#ffffff', { r: 4.2, life: 0.6 }); this.burst(V(to.x, 1.2, to.z - dir.z * 0.4), 'nosedive', { n: 30, speed: 4.5, life: 1.3, size: 0.17, up: 2.6, grav: -2.2 }); }
      });
    }
    if (el === 'hug') { // hearts and lightning close in from all sides, like two long arms
      const g = new THREE.Group(), N = 14, list = Array.from({ length: N }, (_, i) => { const z = i % 2, m = new THREE.Mesh(z ? flash : heart, z ? new THREE.MeshBasicMaterial({ color: '#ffe04a', transparent: true, fog: false }) : new THREE.MeshStandardMaterial({ color: i % 4 ? '#ff7ab0' : '#ff4f7e', roughness: 0.35, emissive: '#a03050', emissiveIntensity: 0.5, transparent: true })); g.add(m); return { m, z, a: i / N * Math.PI * 2 }; }); g.position.set(to.x, 0, to.z); let done = false;
      return this.run(g, 1.35, (p, dt, s) => {
        const u = Math.max(0, Math.min(1, (s - 0.12) / 0.36)), close = 2.5 - 1.45 * u * u * (3 - 2 * u) - 0.1 * Math.sin(Math.max(0, s - 0.5) * 22) * Math.max(0, 1 - (s - 0.5) * 2.2) * (s > 0.5 ? 1 : 0), off = Math.min(1, s / 0.12) * Math.max(0, Math.min(1, (1.35 - s) / 0.35));
        list.forEach(({ m, z, a }, i) => { const q = a + u * 2.2 * (i % 2 ? 1 : -1); m.position.set(Math.sin(q) * close, 1.15 + Math.sin(a * 3 + s * 5) * 0.4, Math.cos(q) * close); m.rotation.set(0, Math.PI / 2 + Math.sin(s * 5 + i) * 0.5, Math.sin(s * 6 + i) * 0.3); m.scale.setScalar(Math.max(0.001, off * (z ? 0.34 : 0.27))); m.material.opacity = z ? off * (0.6 + 0.4 * Math.sin(s * 60 + i * 2)) : off; });
        if (u >= 1 && !done) { done = true; this.ring(to, '#ff7ab0', { r: 4, life: 0.6, y: 1 }); this.ring(to, '#ffe04a', { r: 2.8, life: 0.5, y: 0.6 }); this.burst(V(to.x, 1.4, to.z), 'hug', { n: 34, speed: 4.5, life: 1, size: 0.13, up: 2.4, grav: -2 }); }
      });
    }
    if (el === 'venomclaws') { // three claws scratch twice, crosswise, and the scratches drip
      const g = new THREE.Group(), list = [0, 1].flatMap(n => [0, 1, 2].map(i => { const m = new THREE.Mesh(scratch, new THREE.MeshBasicMaterial({ color: PALETTE.venomclaws[(i + n) % 2], transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.position.set(to.x - dir.z * 0.1, 1.15 + (i - 1) * 0.42, to.z - dir.z * (0.55 + n * 0.1)); m.rotation.set(0, Math.PI / 2 - 0.55, (n ? -1 : 1) * 0.75, 'YXZ'); g.add(m); return { m, n, i }; })), done = [false, false]; let drip = 0;
      return this.run(g, 1.2, (p, dt, s) => {
        list.forEach(({ m, n, i }) => { const u = (s - 0.34 - n * 0.16 - i * 0.02) / 0.1, k = Math.max(0.01, Math.min(1, u)); m.visible = u > 0; m.scale.set(1.35 * k, 1.8 * (0.6 + 0.4 * k), 1); m.material.opacity = Math.max(0, 1 - Math.max(0, u - 1) / 6); if (u > 0.5 && !done[n]) { done[n] = true; this.burst(V(to.x, 1.2, to.z - dir.z * 0.6), 'venomclaws', { n: 14, speed: 3.6, life: 0.7, size: 0.1, grav: -8 }); } });
        if (s > 0.5 && s < 0.95 && (drip += dt) > 0.05) { drip = 0; this.burst(V(to.x + (Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 0.8, to.z - dir.z * 0.65), 'venomclaws', { n: 2, speed: 0.3, life: 0.5, size: 0.085, up: 0, grav: -7 }); }
      });
    }
    if (el === 'highthree') { // the slap leaves a glowing print on the target
      const g = new THREE.Group(), glow = new THREE.Mesh(threeprint, new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, depthWrite: false, fog: false })), core = new THREE.Mesh(threeprint, new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, depthWrite: false, fog: false })), fire = Array.from({ length: 8 }, (_, i) => { const m = this.flameOf(PALETTE.highthree), a = i / 8 * Math.PI * 2; m.position.set(Math.cos(a) * 1.05, Math.sin(a) * 0.95, 0); g.add(m); return m; }); core.position.z = 0.09; glow.renderOrder = 7; core.renderOrder = 8; g.add(glow, core); g.rotation.set(0, (dir.z > 0 ? Math.PI : 0) + dir.z * 0.6, 0.12, 'YXZ'); g.position.set(to.x - dir.z * 0.1, 1.2, to.z - dir.z * 0.85); let done = false;
      return this.run(g, 1.3, (p, dt, s) => {
        const u = Math.max(0, (s - 0.4) / 0.12), pop = Math.min(1, u) + Math.max(0, 0.35 - Math.abs(u - 1) * 0.35), off = Math.min(1, Math.max(0, 1.3 - s) / 0.4); g.visible = u > 0; g.scale.setScalar(Math.max(0.001, pop * 0.92)); glow.scale.setScalar(1.16); core.scale.setScalar(0.95); glow.material.opacity = 0.85 * off; core.material.opacity = off;
        fire.forEach((m, i) => { const k = Math.max(0.001, (0.3 + Math.sin(s * 34 + i * 2) * 0.07) * off); m.scale.set(k, k * 1.35, k); });
        if (u >= 1 && !done) { done = true; this.ring(to, '#ff7a1a', { r: 4, life: 0.6, y: 1 }); this.burst(V(to.x, 1.2, to.z - dir.z * 0.6), 'highthree', { n: 26, speed: 5, life: 0.75, size: 0.13, grav: 1 }); }
      });
    }
    if (el === 'cutlery') { // a giant fork comes down on the target, then the knife cuts across
      const g = new THREE.Group(), steel = geo => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.35, emissive: '#5a6472', emissiveIntensity: 0.4, side: THREE.DoubleSide })); m.castShadow = true; g.add(m); return m; }, f = steel(forkB), k = steel(knifeB), z = to.z - dir.z * 0.75, done = [false, false];
      return this.run(g, 1.15, (p, dt, s) => {
        const u = Math.max(0, Math.min(1, (s - 0.12) / 0.2)), v = Math.max(0, Math.min(1, (s - 0.4) / 0.2)), off = Math.min(1, Math.max(0.001, (1.15 - s) / 0.25)), ease = v * v * (3 - 2 * v);
        f.visible = s > 0.12; f.position.set(to.x - 0.45, 4.6 - u * u * 2.5 + Math.sin(Math.max(0, s - 0.32) * 50) * 0.06 * off, z); f.rotation.set(0, 0, Math.PI - 0.22); f.scale.setScalar(1.25 * off);
        k.visible = s > 0.34; k.position.set(to.x + 1.75 - ease * 2.6, 2.3 - ease * 1.1, z - dir.z * 0.12); k.rotation.set(0, 0, -0.3 + ease * 2.1); k.scale.setScalar(1.25 * off);
        [[u, 0], [v, 1]].forEach(([w, i]) => { if (w >= (i ? 0.5 : 1) && !done[i]) { done[i] = true; this.burst(V(to.x, 1.2, z), 'cutlery', { n: 14, speed: 4.2, life: 0.5, size: 0.13, grav: -2 }); } });
      });
    }
    if (el === 'firepunch') { // a fist on fire flies ahead of the puncher and bursts into flames
      const g = new THREE.Group(), fist = new THREE.Mesh(mitt, new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.5, emissive: '#7a2a08', emissiveIntensity: 0.45 })), fire = Array.from({ length: 7 }, (_, i) => { const m = this.flameOf(PALETTE.firepunch), a = i / 7 * Math.PI * 2; m.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, -0.62); g.add(m); return m; }); fist.castShadow = true; g.add(fist); g.quaternion.setFromUnitVectors(V(0, 0, 1), dir); let trail = 0, hit = false;
      return this.run(g, 0.8, (p, dt, s) => {
        const u = Math.min(1, Math.max(0, (s - 0.12) / 0.3)), end = Math.max(0, (s - 0.5) / 0.3); g.visible = s > 0.06; g.position.set(from.x, 1.15, from.z).addScaledVector(dir, 0.8 + (far - 1.5) * u * u); g.scale.setScalar(Math.max(0.001, (0.7 + u * 0.75) * Math.min(1, s / 0.15) * (1 - end)));
        fire.forEach((m, i) => { m.rotation.set(-Math.PI / 2 + Math.sin(s * 25 + i) * 0.2, 0, 0); m.scale.setScalar(0.42 + Math.sin(s * 40 + i * 2) * 0.09); });
        if ((trail += dt) > 0.035 && !hit) { trail = 0; this.burst(g.position, 'firepunch', { n: 4, speed: 1.4, life: 0.45, size: 0.1, up: 0.8, grav: 1 }); }
        if (u >= 1 && !hit) { hit = true; this.ring(to, '#ff7a1a', { r: 4, life: 0.6, y: 1 }); this.burst(V(to.x, 1.15, to.z - dir.z * 0.5), 'firepunch', { n: 30, speed: 5.5, life: 0.8, size: 0.17, grav: 1 }); }
      });
    }
    if (el === 'flamesword') { // a giant sword of fire swings down on the target and leaves a glowing bow in the air
      const g = new THREE.Group(), blade = this.swordOf(PALETTE.flamesword), way = Math.sign(dir.z) || 1, R = 2.5, bows = [[1.0, 2.55, 0], [1.5, 2.4, 1], [1.9, 2.25, 2]].map(([a, b, i]) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48, 1, 0, 2.3), new THREE.MeshBasicMaterial({ color: PALETTE.flamesword[2 - i], transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.position.x = 0.02 * i; m.rotation.set(0, -Math.PI / 2, 0); m.renderOrder = 3 + i; return m; }), arc = new THREE.Group(); arc.add(...bows); arc.rotation.y = way > 0 ? 0 : Math.PI; g.add(arc, blade); g.position.set(to.x, 0.95, to.z - way * R); let done = false;
      return this.run(g, 1.15, (p, dt, s) => {
        const u = Math.max(0, Math.min(1, (s - 0.24) / 0.2)), e = u * u * (3 - 2 * u), off = Math.max(0.001, Math.min(1, s / 0.16) * Math.min(1, (1.15 - s) / 0.25)), after = Math.max(0, (s - 0.44) / 0.5);
        blade.rotation.set(way * (-0.55 + e * 2.15 + Math.sin(after * 14) * 0.05 * (1 - Math.min(1, after))), 0, 0); blade.scale.setScalar(1.2 * off); blade.tick(s);
        bows.forEach((m, i) => { m.geometry.setDrawRange(0, 0); const n = Math.floor(48 * e) * 6; m.geometry.setDrawRange(48 * 6 - n, n); m.material.opacity = Math.max(0, [0.45, 0.6, 0.85][i] * (1 - after)); });
        if (u >= 1 && !done) { done = true; const at = V(to.x, 1, to.z - way * 0.4); this.burst(at, 'flamesword', { n: 40, speed: 5.5, life: 0.85, size: 0.16, grav: 1.5 }); this.ring(to, '#3fa4f2', { r: 4.2, life: 0.6 }); this.ring(to, '#c9f2ff', { r: 2.6, life: 0.5, y: 1 }); }
      });
    }
    if (el === 'nightgallop') { // blue flames shoot up from every hoofprint
      const g = new THREE.Group(), N = 14, side = V(dir.z, 0, -dir.x), list = Array.from({ length: N }, (_, i) => { const m = this.flameOf(PALETTE.blueflame); m.position.set(from.x, 0, from.z).addScaledVector(dir, 0.3 + (far - 0.6) * i / (N - 1)).addScaledVector(side, (i % 2 ? 1 : -1) * 0.32); g.add(m); return { m, i, puffed: false }; });
      setTimeout(() => { if (this.alive) { this.ring(to, '#3fa4f2', { r: 4.6, life: 0.6 }); this.ring(to, '#2b3350', { r: 3.2, life: 0.55, y: 0.9 }); this.burst(V(to.x, 0.9, to.z), 'nightgallop', { n: 34, speed: 5, life: 0.8, size: 0.17, up: 1.5, grav: -1 }); } }, 430);
      return this.run(g, 1.5, (p, dt, s) => list.forEach(q => { const u = s - 0.1 - q.i * 0.025, k = Math.max(0.001, Math.min(1, Math.max(0, u) / 0.12) * Math.max(0, Math.min(1, (1.0 - u) / 0.45))), h = k * (0.42 + Math.sin(s * 19 + q.i * 2.1) * 0.06); q.m.scale.set(0.34 * k + 0.001, h, 0.34 * k + 0.001); q.m.position.y = h * 0.9; if (u > 0 && !q.puffed) { q.puffed = true; this.burst(V(q.m.position.x, 0.12, q.m.position.z), 'nightgallop', { n: 6, speed: 1.6, life: 0.6, size: 0.14, up: 1, grav: -1 }); } }));
    }
    if (el === 'flop') { // the ground shakes, and everything the belly has saved up jumps out
      setTimeout(() => { if (!this.alive) return; this.ring(to, '#fff3b0', { r: 5.5, life: 0.7 }); this.ring(to, '#ffd21f', { r: 3.6, life: 0.55, y: 0.6 }); this.burst(V(to.x, 0.15, to.z), 'charge', { n: 34, speed: 5, life: 0.9, size: 0.26, up: 1.2, grav: -2 }); }, 400);
      const g = new THREE.Group(), list = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(flash, new THREE.MeshBasicMaterial({ color: PALETTE.flop[i % 2], transparent: true, fog: false })), a = i / 10 * Math.PI * 2; m.rotation.set(0, -a, 0); g.add(m); return { m, a, i }; }); g.position.set(to.x, 0, to.z);
      return this.run(g, 1.15, (p, dt, s) => list.forEach(({ m, a, i }) => { const u = (s - 0.4 - (i % 3) * 0.05) / 0.5; m.visible = u > 0 && u < 1 && Math.sin(s * 90 + i * 2) > -0.5; const r = 0.9 + u * 1.5; m.position.set(Math.cos(a) * r, 0.9 + Math.sin(i * 2.1) * 0.4, Math.sin(a) * r); m.scale.setScalar(0.55 + (i % 3) * 0.14); }));
    }
    if (el === 'teeth') { // two rows of teeth close around the target
      const g = new THREE.Group(), white = () => new THREE.MeshStandardMaterial({ color: '#fffdf2', roughness: 0.25, emissive: '#8a8a70', emissiveIntensity: 0.3 }), rows = [1, -1].map(up => { const j = new THREE.Group(), gum = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.13, 10, 30, Math.PI).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c94a63', roughness: 0.4, emissive: '#5a1626', emissiveIntensity: 0.4 })); gum.castShadow = true; j.add(gum); for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI, m = new THREE.Mesh(fang, white()); m.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95); m.rotation.x = up > 0 ? Math.PI : 0; m.scale.setScalar(i === 2 || i === 6 ? 1.3 : 0.95); m.castShadow = true; j.add(m); } j.rotation.y = dir.z > 0 ? Math.PI : 0; g.add(j); return { j, up }; }); let shut = false; g.position.set(to.x, 1.15, to.z);
      return this.run(g, 0.95, (p, dt, s) => { const open = s < 0.28 ? 1 : s < 0.42 ? 1 - ((s - 0.28) / 0.14) ** 2 : s < 0.55 ? 0 : (s - 0.55) / 0.4, grow = Math.min(1, s / 0.18) * Math.min(1, (0.95 - s) / 0.2); g.scale.setScalar(Math.max(0.01, grow * 1.15)); rows.forEach(({ j, up }) => { j.position.y = up * (0.27 + open * 0.95); }); if (s > 0.42 && !shut) { shut = true; this.burst(V(to.x, 1.15, to.z - dir.z * 0.5), 'teeth', { n: 22, speed: 4, life: 0.7, size: 0.12, grav: -5 }); } });
    }
    if (el === 'sting') { // a needle of light, in and out again
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.ConeGeometry(0.13, 2.1, 16).rotateX(Math.PI / 2 * Math.sign(dir.z)), new THREE.MeshStandardMaterial({ color: '#2f3680', roughness: 0.15, metalness: 0.3, emissive: '#5a66ff', emissiveIntensity: 0.55 })); m.castShadow = true; g.add(m); let stuck = false;
      return this.run(g, 0.85, (p, dt, s) => { const u = Math.max(0, (s - 0.26) / 0.16), out = Math.max(0, (s - 0.56) / 0.2), k = Math.min(1, u) ** 2 - Math.min(1, out); m.visible = u > 0 && out < 1; g.position.set(to.x, 1 + (1 - k) * 0.25, to.z - dir.z * (2.6 - k * 1.5)); if (k > 0.95 && !stuck) { stuck = true; this.burst(V(to.x, 1.1, to.z - dir.z * 0.35), 'sting', { n: 14, speed: 4.5, life: 0.5, size: 0.14, grav: -2 }); this.ring(V(to.x, 0, to.z), '#8f98ff', { r: 2.2, life: 0.5, y: 1.1 }); } });
    }
    if (el === 'punches') {
      const g = new THREE.Group(), N = 10, list = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(mitt, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#5a1414', emissiveIntensity: 0.3 })), a = i * 2.4; m.castShadow = true; g.add(m); return { m, at: V(Math.sin(a) * 1.9, 0.5 + (i * 0.37 % 1) * 1.5, -dir.z * (0.6 + 1.1 * Math.abs(Math.cos(a)))), hit: false }; });
      const aim = V(), mid = V(to.x, 1.15, to.z);
      return this.run(g, 1, (p, dt, s) => list.forEach((q, i) => {
        const u = (s - 0.1 - i * 0.06) / 0.3; q.m.visible = u > 0 && u < 1; if (!q.m.visible) return;
        const k = Math.sin(u * Math.PI); q.m.position.set(to.x + q.at.x, q.at.y, to.z + q.at.z).lerp(mid, k * 0.62); q.m.lookAt(aim.copy(mid).setY(q.at.y * 0.4 + 0.7)); q.m.scale.setScalar(0.75 + k * 0.3);
        if (u > 0.5 && !q.hit) { q.hit = true; this.burst(q.m.position, 'punches', { n: 5, speed: 2.6, life: 0.4, size: 0.12, grav: -1 }); }
      }));
    }
    const g = new THREE.Group(), N = 11, hoops = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.28 + (i / N) ** 1.3 * 1.25, 0.085 + i * 0.006, 8, 40), new THREE.MeshStandardMaterial({ color: PALETTE.tornado[i % 3], transparent: true, opacity: 0.78, roughness: 0.6, emissive: '#7f98a5', emissiveIntensity: 0.4 })); m.position.y = 0.12 + i * 0.27; g.add(m); return m; });
    let trail = 0;
    return this.run(g, 1.15, (p, dt, s) => {
      const u = Math.min(1, s / 0.5); g.position.set(from.x, 0, from.z).addScaledVector(dir, far * u); const k = Math.min(1, s / 0.15) * Math.min(1, (1.15 - s) / 0.3); g.scale.set(k, k, k);
      hoops.forEach((m, i) => { m.position.x = Math.sin(s * 9 - i * 0.55) * 0.07 * i; m.position.z = Math.cos(s * 9 - i * 0.55) * 0.07 * i; m.rotation.set(Math.PI / 2 + Math.sin(s * 15 + i) * 0.14, Math.cos(s * 15 + i) * 0.14, 0); });
      if ((trail += dt) > 0.05) { trail = 0; this.burst(V(g.position.x, 0.4 + Math.random() * 1.8, g.position.z), 'tornado', { n: 5, speed: 3, life: 0.5, size: 0.09, up: 1.5, grav: -1 }); }
    });
  }

  /** What appears around a Mok that helps itself (looks.js, "aura"): care, shields, smoke, tunes, paws, bones, nine lives. */
  around(at, el, big = 1) { // big: the size of the Mok
    if (el === 'oath') { // seven swords rise from the ground, turn around him and lean together over his head
      const g = new THREE.Group(), N = 7, list = Array.from({ length: N }, (_, i) => { const m = this.swordOf(PALETTE.swordrain), j = new THREE.Group(); j.add(m); g.add(j); return { j, m, i }; }); g.position.set(at.x, 0, at.z); g.scale.setScalar(big);
      return this.run(g, 1.75, (p, dt, s) => list.forEach(({ j, m, i }) => { const k = Math.max(0.001, Math.min(1, Math.max(0, s - i * 0.04) / 0.28) * Math.min(1, (1.75 - s) / 0.3)), e = Math.max(0, Math.min(1, (s - 0.55) / 0.4)), lean = e * e * (3 - 2 * e); j.rotation.y = i / N * Math.PI * 2 + s * 1.5; m.position.set(0, 0.15 + k * 0.75 + lean * 0.35, 1.75); m.rotation.x = -lean * 0.62; m.scale.setScalar(0.62 * k); m.tick(s + i); }));
    }
    if (el === 'wrapped') return this.wrapped(at, big);
    if (el === 'tea') { // a big steaming cup in front of the Mok; tea leaves turn around it
      const g = new THREE.Group(), cup = new THREE.Group(), lit = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.2, side: THREE.DoubleSide, ...more }), part = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, lit(color)); m.position.set(x, y, z); m.castShadow = true; cup.add(m); return m; }, front = at.z > 0 ? -1 : 1;
      part(new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.46, 0.12], [0.52, 0.4], [0.54, 0.75], [0.49, 0.75], [0.46, 0.4], [0, 0.3]].map(q => new THREE.Vector2(...q)), 36), '#fffaf0', 0, 0, 0); part(new THREE.TorusGeometry(0.21, 0.06, 10, 24), '#fffaf0', 0.68, 0.4, 0); part(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 30), '#a8b43c', 0, 0.63, 0); part(cross.clone().scale(0.2, 0.2, 0.2), '#4fae48', 0, 0.38, front * 0.52); g.add(cup);
      const leaves = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(teaLeaf, lit(PALETTE.tea[i % 2])); g.add(m); return { m, i }; }), steam = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(ballB, lit('#ffffff', { transparent: true, opacity: 0, depthWrite: false })); g.add(m); return { m, i }; }); g.position.set(at.x, 0, at.z); g.scale.setScalar(big);
      return this.run(g, 1.9, (p, dt, s) => { const k = Math.max(0.001, Math.min(1, s / 0.25) * Math.min(1, (1.9 - s) / 0.25)), sip = ease01((s - 0.75) / 0.4) * (1 - ease01((s - 1.4) / 0.3)); cup.position.set(0, 0.35 + sip * 0.75, front * (1.15 - sip * 0.2)); cup.rotation.set(-front * sip * 0.55, 0.5 * front, 0); cup.scale.setScalar(0.62 * k);
        leaves.forEach(({ m, i }) => { const a = i / 9 * Math.PI * 2 + s * 3; m.position.set(Math.cos(a) * 1.35, 0.5 + ((i * 0.37 + s * 0.7) % 1) * 1.7, Math.sin(a) * 1.35); m.rotation.set(s * 3 + i, a, s * 2); m.scale.setScalar(0.17 * k); });
        steam.forEach(({ m, i }) => { const u = (s * 0.9 + i / 7) % 1; m.position.set(Math.sin(s * 3 + i * 2) * 0.16, cup.position.y + 0.5 + u * 0.9, cup.position.z); m.scale.setScalar(0.07 + u * 0.13); m.material.opacity = 0.5 * Math.sin(u * Math.PI) * k; }); });
    }
    if (el === 'siesta') { // a striped parasol opens, and big letters Z rise from under it
      const g = new THREE.Group(), shade = new THREE.Group(), N = 12, lit = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.25, side: THREE.DoubleSide, ...more }), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 12).translate(0, 1.55, 0), lit('#f3e6cc')), knob = new THREE.Mesh(ballB, lit('#ffd24a')); knob.scale.setScalar(0.11); knob.position.y = 0.5;
      for (let i = 0; i < N; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.55, 3, 1, true, i / N * Math.PI * 2, Math.PI * 2 / N).translate(0, 0.16, 0), lit(i % 2 ? '#fff6e2' : '#f0532d')); m.castShadow = true; shade.add(m); } shade.add(knob); g.add(pole, shade);
      const zs = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(zed, lit(PALETTE.siesta[i % 3], { transparent: true })); g.add(m); return { m, i }; }); const back = at.z > 0 ? 1 : -1; pole.position.set(0.25, 0, back * 0.6); pole.geometry.scale(1, 0.87, 1); shade.position.set(0.25, 2.6, back * 0.6); g.position.set(at.x, 0, at.z); g.scale.setScalar(big);
      return this.run(g, 2, (p, dt, s) => { const k = Math.max(0.001, Math.min(1, s / 0.28) * Math.min(1, (2 - s) / 0.25)), open = Math.max(0.05, Math.min(1, Math.max(0, s - 0.12) / 0.25) * Math.min(1, (2 - s) / 0.3)); pole.scale.set(1, k, 1); shade.position.y = 2.6 * k; shade.scale.set(open, 1.6 - open * 0.6, open); shade.rotation.set(0.08, s * 0.35, Math.sin(s * 2) * 0.05);
        zs.forEach(({ m, i }) => { const u = (s - 0.25 - i * 0.24) / 1.05; m.visible = u > 0 && u < 1; if (!m.visible) return; const side = i % 2 ? 1 : -1; m.position.set(side * (0.75 + u * 0.75) + Math.sin(s * 5 + i) * 0.12, 1.45 + u * 1.4, -back * 0.3); m.rotation.set(0, (back > 0 ? Math.PI : 0) + Math.sin(s * 3 + i) * 0.3, Math.sin(s * 4 + i) * 0.25); m.scale.setScalar(0.14 + u * 0.2); m.material.opacity = Math.min(1, (1 - u) * 3); }); });
    }
    if (el === 'firering') { // a wall of fire rises in a circle; nobody comes near
      const g = new THREE.Group(), N = 12, list = Array.from({ length: N }, (_, i) => { const m = this.flameOf(PALETTE.firering); g.add(m); return { m, a: i / N * Math.PI * 2, i }; }); g.position.set(at.x, 0, at.z); g.scale.setScalar(big);
      return this.run(g, 1.7, (p, dt, s) => list.forEach(({ m, a, i }) => { const k = Math.max(0.001, Math.min(1, Math.max(0, s - i * 0.02) / 0.3) * Math.min(1, (1.7 - s) / 0.35)), b = a + s * 1.8, h = 0.62 + Math.sin(s * 17 + i * 2.3) * 0.12; m.position.set(Math.cos(b) * 1.55, 0.75 * h * k, Math.sin(b) * 1.55); m.scale.set(0.55 * k, h * k, 0.55 * k); m.rotation.y = -b; }));
    }
    if (el === 'smoke' || el === 'snuff') {
      const g = new THREE.Group(), puffs = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, m = new THREE.Mesh(ballB, new THREE.MeshStandardMaterial({ color: PALETTE[el][i % 3], transparent: true, roughness: 1, emissive: '#aab2c0', emissiveIntensity: 0.35 })); g.add(m); return { m, a, r: 0.25 + (i * 0.37 % 1) * 0.95, y: 0.3 + (i * 0.61 % 1) * 1.8, s: (0.5 + (i * 0.23 % 1) * 0.45) * (el === 'snuff' ? 0.42 : 1), d: i * 0.012 + (el === 'snuff' ? 0.42 : 0) }; }); // first he blows, then it smokes
      g.position.set(at.x, 0, at.z); g.scale.setScalar(big);
      return this.run(g, 1.5, (p, dt, s) => puffs.forEach(q => { const u = Math.max(0, s - q.d), k = 1 - (1 - Math.min(1, u / 0.25)) ** 3; q.m.position.set(Math.cos(q.a + s * 0.5) * q.r * (0.4 + k * 0.6 + p * 0.5), q.y + p * 0.7, Math.sin(q.a + s * 0.5) * q.r * (0.4 + k * 0.6 + p * 0.5)); q.m.scale.setScalar(Math.max(0.001, q.s * k * (1 - p * 0.35))); q.m.material.opacity = Math.min(0.96, (1 - p) * 2); }));
    }
    const g = new THREE.Group(), N = el === 'shields' ? 6 : el === 'lives' ? 9 : 14, shapes = [].concat(GEO[el]);
    const list = Array.from({ length: N }, (_, i) => { const color = el === 'care' ? PALETTE.care[i % 2] : PALETTE[el][i % (el === 'shields' ? 2 : 3)], m = new THREE.Mesh(shapes[(i + (el === 'care' ? 1 : 0)) % shapes.length], new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: el === 'shields' ? 0.25 : 0, emissive: color, emissiveIntensity: 0.3, side: THREE.DoubleSide, ...(el === 'breakfast' && { ...LIT.breakfast }) })); m.castShadow = true; g.add(m); return m; });
    g.position.set(at.x, 0, at.z); g.scale.setScalar(big);
    return this.run(g, 1.7, (p, dt, s) => list.forEach((m, i) => {
      const a = i / N * Math.PI * 2 + s * (el === 'shields' ? 2.6 : 3.2), grow = Math.min(1, s / 0.3) * Math.min(1, (1.7 - s) / 0.3);
      if (el === 'shields') { const r = 2.3 - 0.75 * Math.min(1, s / 0.45); m.position.set(Math.cos(a) * r, 1.15, Math.sin(a) * r); m.rotation.y = Math.PI / 2 - a; m.scale.setScalar(Math.max(0.001, 0.62 * grow)); return; }
      const u = (s * 0.75 + i / N) % 1, r = 1.35 - u * 0.35; m.position.set(Math.cos(a) * r, 0.15 + u * 2.5, Math.sin(a) * r); m.rotation.set(0, -a + Math.PI / 2 + Math.sin(s * 5 + i) * 0.4, Math.sin(s * 6 + i) * 0.25); m.scale.setScalar(Math.max(0.001, (el === 'lives' ? 0.36 : el === 'breakfast' ? 0.27 : el === 'tunes' ? 0.3 : 0.23) * grow * Math.sin(u * Math.PI) ** 0.5));
    }));
  }

  /** Rings of sound that grow on their way to the target. */
  waves(from, to, el = 'alarm') {
    const g = new THREE.Group(), n = 6, hypno = el === 'hypno', dir = to.clone().sub(from);
    for (let i = 0; i < n; i++) g.add(new THREE.Mesh(hypno ? spiral : new THREE.TorusGeometry(1, 0.045, 8, 40), new THREE.MeshBasicMaterial({ color: PALETTE[el][i % 3], transparent: true, depthWrite: false, fog: false })));
    const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
    return this.run(g, 1, (p, dt, s) => g.children.forEach((m, i) => {
      const u = (s - i * 0.09) / 0.5; m.visible = u > 0 && u < 1; if (!m.visible) return;
      m.position.copy(from).addScaledVector(dir, u); m.quaternion.copy(turn); m.scale.setScalar(0.15 + u * 1.15 + Math.sin(s * 40 + i) * 0.03); m.material.opacity = 0.95 * Math.min(1, (1 - u) * 3); if (hypno) m.rotateZ(s * 9 + i); // the spirals turn
    }));
  }

  /** The big finishers: a small sun, a wave or an old tree drops on the target. */
  sky(to, el) {
    if (el === 'waterfall') return this.waterfall(to);
    if (el === 'avalanche') return this.avalanche(to);
    if (el === 'swordrain') return this.swordrain(to);
    if (el === 'bonfire') return this.bonfire(to);
    if (el === 'surpriseegg') return this.surprise(to);
    if (el === 'pawstamp') return this.pawstamp(to);
    if (el === 'reflexhammer') return this.hammer(to);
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
      if (el === 'bloom') g.rotation.z = f * 1.2; else if (el === 'friedegg') g.rotation.set(Math.sin(s * 7) * 0.22 + 0.35 * (1 - f), s * 1.6, Math.sin(s * 9) * 0.16); else if (el === 'toilet') g.rotation.set(0.25 - f * 0.25, s * 2.2 - 0.6, Math.sin(s * 9) * 0.12); else if (el === 'thunderheart' || el === 'ghost' || el === 'bug' || el === 'steel' || el === 'ice') g.rotation.set(0, Math.PI * (to.z < 0 ? 0 : 1) + Math.sin(s * 6) * 0.35, Math.sin(s * 8) * 0.12); else if (el === 'piano') g.rotation.set(0, (to.z < 0 ? 0.35 : 0.9) + Math.sin(s * 5) * 0.2, Math.sin(s * 7) * 0.16); else if (el === 'pampuch') { g.rotation.set(0, 1.15 + Math.sin(s * 5) * 0.25, Math.sin(s * 7) * 0.08); for (const m of g.children) if (m.userData.runs) m.rotation.z = m.userData.from + s * m.userData.runs * Math.PI * 2; } else if (el === 'fairy') g.rotation.set(0, Math.sin(s * 4) * 0.5, s * 2); else if (el !== 'brawl') g.rotation.y = s * 5;
    }).then(() => {
      this.ring(to, PALETTE[el][1], { r: 6, life: 0.8 }); this.ring(to, PALETTE[el][0], { r: 4, life: 0.6 });
      if (el === 'friedegg' && this.alive) this.puddle(to, '#ffc42e');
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

  /** Eight burning swords fall around the target and stay stuck in the ground; the ninth is the biggest. Resolves when that one lands. */
  swordrain(to) {
    const g = new THREE.Group(), N = 9, list = Array.from({ length: N }, (_, i) => { const last = i === N - 1, a = i * 2.4, r = last ? 0 : 1.25 + (i * 0.37 % 1) * 0.8, m = this.swordOf(PALETTE.swordrain); g.add(m); return { m, last, i, x: Math.cos(a) * r, z: Math.sin(a) * r, size: last ? 1.9 : 0.95 + (i * 0.61 % 1) * 0.25, land: last ? 1.05 : 0.42 + i * 0.065, tip: [Math.sin(a) * 0.16, a * 1.3, Math.cos(a) * 0.16], done: false }; });
    g.position.set(to.x, 0, to.z); let landed; const hit = new Promise(ok => { landed = ok; });
    const end = this.run(g, 1.95, (p, dt, s) => {
      if (s >= 1.05) landed();
      list.forEach(q => {
        const u = s - q.land, fall = Math.max(0, -u / 0.38), k = Math.max(0.001, Math.min(1, (1.95 - s) / 0.25)), wob = u > 0 ? Math.sin(u * 45) * 0.1 * Math.max(0, 1 - u * 2.5) : 0; q.m.visible = u > -0.38;
        q.m.position.set(q.x, (q.last ? 1.5 : 1.75) * q.size + fall * 10, q.z); q.m.rotation.set(Math.PI + q.tip[0] * (q.last ? 0 : 1) + wob, q.last ? Math.PI / 2 : q.tip[1], q.last ? 0 : q.tip[2]); q.m.scale.setScalar(q.size * k); q.m.tick(s + q.i);
        if (u > 0 && !q.done) { q.done = true; if (!q.last) this.burst(V(to.x + q.x, 0.2, to.z + q.z), 'swordrain', { n: 9, speed: 2.6, life: 0.5, size: 0.11, up: 2, grav: -4 }); }
      });
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, PALETTE.swordrain[1], { r: 6, life: 0.8 }); this.ring(to, PALETTE.swordrain[0], { r: 4, life: 0.6 });
      this.burst(V(to.x, 0.8, to.z), 'swordrain', { n: 70, speed: 7, life: 1.1, size: 0.2, up: 4, grav: -7 });
    });
  }

  /** A giant candy in starry foil; both ends are twisted. */
  candyOf(foil, ends, dots, w = 0.62, h = 0.5) {
    const g = new THREE.Group(), ball = new THREE.Mesh(candyBall, shinyFoil(foil)); ball.scale.set(w, h, h); g.add(ball); starry(g, [w, h, h], dots, 26, h * 0.19, v => Math.abs(v.x) < 0.85);
    g.tails = [-1, 1].map(s => { const j = new THREE.Group(), m = new THREE.Mesh(twist, shinyFoil(ends)); m.scale.setScalar(h * 1.35); j.position.x = s * w * 0.93; j.rotation.y = s > 0 ? 0 : Math.PI; j.add(m); g.add(j); return m; });
    g.traverse(m => { m.castShadow = true; }); return g;
  }
  /** Candy Cannon: a giant candy tumbles over in a bow and bursts into sweets. */
  bonbon(from, to) {
    const g = new THREE.Group(), sweet = this.candyOf('#a65f33', '#d3d9e2', '#f0b935'); g.add(sweet); let trail = 0; this.burst(from, 'smoke', { n: 14, speed: 2, life: 0.5, size: 0.14, grav: 1 });
    return this.run(g, 0.5, (p, dt, s) => {
      g.position.lerpVectors(from, to, p); g.position.y += Math.sin(p * Math.PI) * 1.1; g.scale.setScalar(0.5 + Math.min(1, p * 3) * 0.6); sweet.rotation.set(s * 9, 0.5, s * 11); sweet.tails.forEach(m => { m.rotation.x = Math.sin(s * 40) * 0.3; });
      if ((trail += dt) > 0.05) { trail = 0; this.burst(g.position, 'wrapped', { n: 3, speed: 0.8, life: 0.4, size: 0.07, up: 0.2, grav: -2 }); }
    }).then(() => { if (this.alive) { this.burst(to, 'bonbon', { n: 40, speed: 6, life: 1.2, size: 0.2, up: 3, grav: -9 }); this.ring(to, '#f0b935', { r: 4, life: 0.6, y: 1 }); } });
  }
  /** Chocolate Kiss and Hazelnut Shot: a big chocolate that lands with a kiss, or a nut that bounces off. */
  treat(from, to, el) {
    const kiss = el === 'chocokiss', geo = kiss ? choco : nut, make = () => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#4a2410', emissiveIntensity: 0.35 })); m.castShadow = true; return m; }, m = make(), dir = Math.sign(to.z - from.z) || 1; let trail = 0;
    return this.run(m, 0.5, (p, dt, s) => {
      m.position.lerpVectors(from, to, kiss ? p : p * p * 0.4 + p * 0.6); m.position.y += Math.sin(p * Math.PI) * (kiss ? 1.2 : 0.15); m.scale.setScalar((0.35 + Math.min(1, p * 3) * 0.65) * (kiss ? 0.8 : 0.62)); m.rotation.set(dir * s * (kiss ? 12 : 26), 0, kiss ? s * 4 : 0.3);
      if ((trail += dt) > 0.045) { trail = 0; this.burst(m.position, el, { n: 3, speed: 0.8, life: 0.45, size: 0.09, up: 0.3, grav: kiss ? 1 : -2 }); }
    }).then(() => {
      if (!this.alive) return; this.ring(to, PALETTE[el][0], { r: 4, life: 0.6, y: 1 }); this.burst(to, el, { n: 30, speed: 5, life: 1, size: kiss ? 0.17 : 0.13, up: 2, grav: kiss ? -1.5 : -8 });
      if (kiss) { const g = new THREE.Group(); for (const [color, k, o] of [['#ff9fbd', 1.18, 0.5], ['#ff3f74', 1, 1]]) { const h = new THREE.Mesh(heart, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, fog: false })); h.scale.setScalar(k); h.userData.o = o; g.add(h); } g.position.set(to.x, to.y + 0.3, to.z - dir * 0.9); g.rotation.y = -dir * Math.PI / 2 + dir * 0.6; this.run(g, 0.95, (p, dt, s) => { const k = Math.min(1, s / 0.12); g.scale.setScalar(0.001 + 0.85 * k * (1 + 0.25 * Math.sin(s * 14) * (1 - p))); g.position.y = to.y + 0.3 + p * 0.9; g.children.forEach(h => { h.material.opacity = h.userData.o * Math.min(1, (1 - p) * 2.5); }); }); }
      else { const n = make(); this.run(n, 1.1, (p, dt, s) => { const hop = s < 0.55 ? 1.2 + s * 3.4 - s * s * 8.2 : Math.abs(Math.sin((s - 0.55) * 7)) * 0.4 * (1 - p); n.position.set(to.x + s * 1.1, Math.max(0.42, 0.42 + hop), to.z - dir * (0.5 + s * 2.2)); n.rotation.set(-dir * s * 11, 0, 0.3); n.scale.setScalar(0.62 * Math.max(0.001, Math.min(1, (1 - p) * 5))); }); }
    });
  }
  /** Chicken Alarm: the whole henhouse runs over, pecks the target from all sides and flutters off again. */
  flock(from, to) {
    const g = new THREE.Group(), dir = Math.sign(to.z - from.z) || 1, N = 9, list = Array.from({ length: N }, (_, i) => { const m = henOf(), a = i / N * Math.PI * 2 + 0.3; g.add(m); return { m, i, x: ((i * 4 % N) / (N - 1) - 0.5) * 2.6, ex: to.x + Math.sin(a) * 1.15, ez: to.z + Math.cos(a) * 1.15, a, t: (i * 5 % N) * 0.028, big: 1.75 + (i % 3) * 0.28, n: 0 }; });
    return this.run(g, 1.9, (p, dt, s) => list.forEach(q => {
      const u = Math.max(0, Math.min(1, (s - q.t) / 0.42)), off = Math.max(0, (s - 1.4 - q.t * 0.6) / 0.35), k = Math.max(0.001, Math.min(1, (s - q.t) / 0.08) * (1 - Math.min(1, off))), run = u < 1, w = s * 9 + q.i;
      q.m.position.set(from.x + q.x + (q.ex - from.x - q.x) * u * u, run ? Math.abs(Math.sin(s * 26 + q.i)) * 0.2 : 0.02 + off * off * 2.4, from.z + dir * 0.5 + (q.ez - from.z - dir * 0.5) * u); q.m.scale.setScalar(q.big * k);
      const beat = run ? 0 : Math.max(0, Math.sin(w * 2)); q.m.rotation.set(run ? 0.18 : beat * 0.75 - off * 0.5, run ? (dir > 0 ? 0 : Math.PI) + Math.sin(s * 13 + q.i) * 0.25 : q.a + Math.PI, run ? Math.sin(s * 26 + q.i) * 0.22 : Math.sin(off * 20) * 0.3, 'YXZ');
      const n = run || off ? q.n : Math.floor(w / Math.PI); if (n !== q.n) { q.n = n; if (n % 2) this.burst(V(to.x + (q.ex - to.x) * 0.5, 0.75, to.z + (q.ez - to.z) * 0.5), 'flock', { n: 3, speed: 1.6, life: 0.8, size: 0.09, up: 1.6, grav: -2 }); }
    }));
  }
  /** Surprise Egg: an egg in starry foil falls down and breaks in two. Sweets fly out, and a cross chicken. Resolves when it lands. */
  surprise(to) {
    const g = new THREE.Group(), shell = [-1, 1].map(s => { const j = new THREE.Group(), out = new THREE.Mesh(eggSide, shinyFoil('#d3d9e2')), inside = new THREE.Mesh(eggSide, shinyFoil('#6b3a1c', { roughness: 0.5, metalness: 0 })); inside.scale.setScalar(0.93); j.add(out, inside); starry(j, [1, 1.32, 1], '#2b2f86', 34, 0.15, v => v.z > 0.12); j.rotation.y = s * Math.PI / 2; const h = new THREE.Group(); h.add(j); h.traverse(m => { m.castShadow = true; }); g.add(h); return { h, s }; }), bird = henOf(); g.add(bird);
    let landed, done = false; const T = 1.05, hit = new Promise(ok => { landed = ok; }), way = to.z > 0 ? Math.PI : 0;
    const end = this.run(g, 2.75, (p, dt, s) => {
      const f = Math.max(0, Math.min(1, (s / T - 0.3) / 0.7)), u = Math.max(0, s - T), off = Math.max(0.001, Math.min(1, (2.75 - s) / 0.3)), y = 11 - f * f * 9; g.position.set(to.x, 0, to.z);
      shell.forEach(({ h, s: d }) => { h.position.set(d * u * 2.6, Math.max(0.55, y + u * 3.4 - u * u * 8.5), 0); h.rotation.set(u ? 0 : Math.sin(s * 7) * 0.12, u ? 0 : s * 1.5, u ? -d * Math.min(1.9, u * 3.2) : Math.sin(s * 9) * 0.12); h.scale.setScalar((0.3 + Math.min(1, s / 0.3) * 0.7) * off); });
      const drop = Math.min(1, u / 0.75); bird.visible = u > 0; bird.position.set(0, 2.5 + Math.sin(drop * Math.PI) * 0.9 - drop * 0.25 + Math.abs(Math.sin(s * 11)) * 0.08, 0); bird.rotation.set(drop < 1 ? -0.2 : Math.max(0, Math.sin(s * 19)) * 0.8, way + Math.PI + Math.sin(s * 5) * 0.3, drop < 1 ? Math.sin(s * 34) * 0.2 : 0); bird.scale.setScalar(2.5 * Math.min(1, u / 0.12) * off + 0.001);
      if (s >= T && !done) { done = true; landed(); }
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, '#f0b935', { r: 6, life: 0.8 }); this.ring(to, '#ff6fa8', { r: 4, life: 0.6 }); this.burst(V(to.x, 2, to.z), 'surpriseegg', { n: 80, speed: 6.5, life: 1.4, size: 0.22, up: 4, grav: -9 });
    });
  }
  /** Candy Wrapper: starry foil closes around the Mok, both ends are twisted tight, and it comes off again in a shower of stars. */
  wrapped(at, big) {
    const g = new THREE.Group(), sweet = this.candyOf('#d3d9e2', '#a65f33', '#2b2f86', 1.25, 1.2); g.add(sweet); g.position.set(at.x, 1.2 * big, at.z); let done = false;
    return this.run(g, 1.75, (p, dt, s) => {
      const k = ease01(s / 0.32), pop = Math.max(0, (s - 1.4) / 0.3), wob = Math.sin(s * 24) * 0.07 * Math.max(0, 1 - Math.abs(s - 0.75) * 1.8); g.scale.setScalar(Math.max(0.001, big * (0.2 + 0.8 * k) * (1 + pop * 0.35))); sweet.rotation.set(wob, (at.z < 0 ? Math.PI : 0) + (1 - k) * 4, wob * 1.4);
      sweet.tails.forEach((m, i) => { m.rotation.x = (i ? 1 : -1) * ease01((s - 0.3) / 0.45) * 5; }); sweet.traverse(m => { if (m.material) { m.material.transparent = pop > 0; m.material.opacity = 1 - Math.min(1, pop); } });
      if (s > 1.4 && !done) { done = true; this.burst(V(at.x, 1.2 * big, at.z), 'wrapped', { n: 44, speed: 5, life: 0.9, size: 0.15, up: 2, grav: -5 }); }
    });
  }
  /** Hot paw prints: something invisible hops to the target, and every print it leaves catches fire. The last ones go around the target. */
  pawprints(from, to) {
    const g = new THREE.Group(), dir = Math.sign(to.z - from.z), far = Math.abs(to.z - from.z), N = 13, list = Array.from({ length: N }, (_, i) => {
      const j = new THREE.Group(), lay = new THREE.Group(), m = new THREE.Mesh(threeprint, new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, depthWrite: false, fog: false })), fire = this.flameOf(PALETTE.pawprints), walk = i < 7, a = (i - 7) / 6 * Math.PI * 2; m.scale.set(0.5, 0.5, 0.12); lay.rotation.x = -Math.PI / 2; lay.add(m); j.add(lay, fire);
      if (walk) { j.position.set(from.x + (i % 2 ? 0.24 : -0.24), 0.05, from.z + dir * (0.5 + (far - 1.7) * i / 6)); j.rotation.y = (dir > 0 ? Math.PI : 0) + (i % 2 ? -0.2 : 0.2); } else { j.position.set(to.x + Math.sin(a) * 1.25, 0.05, to.z + Math.cos(a) * 1.25); j.rotation.y = a; }
      g.add(j); return { j, m, fire, i, t: walk ? i * 0.065 : 0.45 + (i - 7) * 0.025, done: false }; });
    return this.run(g, 1.7, (p, dt, s) => list.forEach(q => {
      const u = s - q.t, k = Math.max(0.001, Math.min(1, u / 0.07)), off = Math.max(0, Math.min(1, (1.7 - s) / 0.4)); q.j.visible = u > 0; q.j.scale.setScalar(k * (1 + Math.max(0, 0.18 - u) * 1.6)); q.m.material.opacity = off; const h = Math.max(0.001, Math.min(1, Math.max(0, u - 0.05) / 0.14) * off * (0.34 + Math.sin(s * 23 + q.i * 2.3) * 0.06)); q.fire.scale.set(h * 0.8, h, h * 0.8); q.fire.position.y = h * 0.9;
      if (u > 0 && !q.done) { q.done = true; this.burst(V(q.j.position.x, 0.15, q.j.position.z), 'correfoc', { n: 5, speed: 1.8, life: 0.5, size: 0.06, up: 1.6, grav: -4 }); }
    }));
  }
  /** Injection: a giant syringe flies over, pricks the target and is squeezed empty. Resolves with the prick. */
  injection(from, to) {
    const g = new THREE.Group(), tool = new THREE.Group(), lit = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.25, emissive: color, emissiveIntensity: 0.2, ...more }), rod = (r0, r1, h, color, z, more) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 28).rotateX(Math.PI / 2), lit(color, more)); m.position.z = z; m.castShadow = true; tool.add(m); return m; };
    rod(0.012, 0.03, 0.75, '#c9d3dc', 0.95, { metalness: 0.4 }); rod(0.06, 0.13, 0.2, '#f4f7fa', 0.5); const juice = rod(0.225, 0.225, 1, '#6fd05a', 0), plug = rod(0.23, 0.23, 0.1, '#3a4048', 0), push = rod(0.055, 0.055, 1.05, '#f4f7fa', 0), knob = rod(0.25, 0.25, 0.07, '#f4f7fa', 0); rod(0.36, 0.36, 0.06, '#f4f7fa', -0.62); const glass = rod(0.26, 0.26, 1.05, '#dff4ff', -0.1, { transparent: true, opacity: 0.32, depthWrite: false }); glass.renderOrder = 5; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.009, 6, 28, Math.PI), lit('#3a4048')); m.position.z = 0.25 - i * 0.17; tool.add(m); }
    const dir = to.clone().sub(from).normalize(); tool.quaternion.setFromUnitVectors(V(0, 0, 1), dir); g.add(tool); let landed, hitDone = false; const end = to.clone().addScaledVector(dir, -1.65), start = from.clone().addScaledVector(dir, 0.3), hit = new Promise(ok => { landed = ok; });
    const all = this.run(g, 1.35, (p, dt, s) => {
      const u = Math.min(1, s / 0.36), e = u * u, full = 1 - Math.max(0, Math.min(1, (s - 0.42) / 0.36)), out = Math.max(0, (s - 0.95) / 0.4), k = Math.max(0.001, Math.min(1, s / 0.12) * (1 - out)); g.position.lerpVectors(start, end, e).addScaledVector(dir, -out * 1.2); g.position.y += Math.sin(u * Math.PI) * 0.35 + out * 0.5; tool.scale.setScalar(1.25 * k);
      const back = 0.4 - 0.85 * full; juice.scale.z = Math.max(0.01, 0.85 * full); juice.position.z = 0.41 - 0.425 * full; plug.position.z = back - 0.04; push.position.z = back - 0.6; knob.position.z = back - 1.12;
      if (u >= 1 && !hitDone) { hitDone = true; landed(); }
      if (s > 0.45 && s < 0.85 && Math.random() < 0.4) this.burst(to, 'injection', { n: 3, speed: 2, life: 0.6, size: 0.09, up: 1, grav: -6 });
    });
    return Promise.race([all, hit]).then(() => { if (!this.live.size) return; this.ring(to, '#7fd86a', { r: 3, life: 0.5, y: 1 }); });
  }
  /** Reflex Hammer: the doctor's hammer, as big as a house, swings down once. Resolves when it hits. */
  hammer(to) {
    const g = new THREE.Group(), arm = new THREE.Group(), lit = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: color, emissiveIntensity: 0.2, ...more }), way = to.z > 0 ? 1 : -1;
    const wedge = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 1.05], [-0.62, -0.72], [0.62, -0.72]].map(q => new THREE.Vector2(...q))), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 5 }).translate(0, 0, -0.25), part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; arm.add(m); return m; };
    part(new THREE.CylinderGeometry(0.1, 0.13, 3.4, 18), lit('#d5dde4', { roughness: 0.2, metalness: 0.35 }), 0, 1.7, 0); part(new THREE.CapsuleGeometry(0.2, 0.9, 6, 18), lit('#3a4048'), 0, 0.3, 0); part(wedge.rotateY(Math.PI / 2).rotateX(Math.PI / 2), lit('#ee7a36'), 0, 3.5, 0); part(new THREE.CylinderGeometry(0.3, 0.3, 1.02, 24).rotateZ(Math.PI / 2), lit('#d5dde4', { roughness: 0.2, metalness: 0.35 }), 0, 3.45, 0);
    arm.position.set(0, 1.5, -way * 3.45); g.add(arm); g.position.set(to.x, 0, to.z); let landed, done = false; const hit = new Promise(ok => { landed = ok; });
    const end = this.run(g, 2.1, (p, dt, s) => {
      const lift = ease01(s / 0.45), u = Math.max(0, Math.min(1, (s - 0.62) / 0.33)), e = u * u * u, bounce = s > 0.95 ? Math.abs(Math.sin((s - 0.95) * 9)) * 0.28 * Math.max(0, 1 - (s - 0.95) * 1.8) : 0, off = Math.max(0.001, Math.min(1, s / 0.2) * Math.min(1, (2.1 - s) / 0.3));
      arm.rotation.x = way * (-0.35 * lift * (1 - e) + e * 1.5 - bounce); arm.position.y = 1.5 + e * 0.35; arm.scale.setScalar(off); if (s >= 0.95 && !done) { done = true; landed(); }
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, PALETTE.reflexhammer[1], { r: 6, life: 0.8 }); this.ring(to, PALETTE.reflexhammer[0], { r: 4, life: 0.6, y: 1 }); this.burst(V(to.x, 1.5, to.z), 'reflexhammer', { n: 46, speed: 6.5, life: 1, size: 0.17, up: 3, grav: -5 });
    });
  }
  /** Poison Stamp: a giant paw falls pads first, stays for a moment and comes off again; its print stays behind. Resolves when it lands. */
  pawstamp(to) {
    const g = new THREE.Group(), paw = new THREE.Group(), lit = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: color, emissiveIntensity: 0.22, ...more }), shape = k => new THREE.Shape(new THREE.CatmullRomCurve3(PAW.edge.map(([x, y]) => V(x * k, (y - 0.95) * k, 0)), true).getPoints(90).map(q => new THREE.Vector2(q.x, q.y))), cushion = (k, d, round) => new THREE.ExtrudeGeometry(shape(k), { depth: d, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.6, bevelSegments: 5 }).translate(0, 0, -d / 2), part = (geo, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, lit(color)); m.position.set(x, y, z); m.castShadow = true; paw.add(m); return m; };
    part(cushion(0.99, 0.2, 0.06), '#96594a'); part(cushion(0.86, 0.3, 0.17), '#ecdfc0'); part(heart.clone().scale(0.36, 0.34, 0.24), '#5fae2a', -0.03, -0.32, 0.3); PAW.toes.forEach(([x, y, w, h]) => part(new THREE.SphereGeometry(1, 20, 14).scale(w, h, 0.13), '#5fae2a', x * 0.95, (y - 0.95) * 0.95, 0.31));
    const side = to.z > 0 ? 1 : -1, ink = new THREE.Mesh(threeprint, lit('#8fd12e', { transparent: true, roughness: 0.2 })), lay = new THREE.Group(); lay.rotation.x = -Math.PI / 2; lay.add(ink); const floor = new THREE.Group(); floor.rotation.y = side > 0 ? Math.PI : 0; floor.position.y = 0.04; floor.add(lay); g.add(paw, floor); g.position.set(to.x, 0, to.z); ink.scale.set(2.1, 2.1, 0.12); let landed, drip = 0, done = false; const hit = new Promise(ok => { landed = ok; });
    const end = this.run(g, 2.4, (p, dt, s) => {
      const f = Math.min(1, Math.max(0, s - 0.2) / 0.7), up = Math.max(0, (s - 1.4) / 0.5), press = s > 0.9 ? Math.max(0, 1 - (s - 0.9) / 0.3) : 0, low = 2.25 - 0.5 * Math.sin(Math.min(1, Math.max(0, s - 0.9) / 0.5) * Math.PI); if (s >= 0.9) landed();
      paw.position.y = low + (1 - f * f) * 8.5 + up * up * 9; paw.scale.set(2 * (1 + press * 0.16), 2 * (1 + press * 0.16), 2 * (1 - press * 0.45)); paw.rotation.set(Math.PI / 2 - 0.75 * (1 - f) - Math.min(1, up) * 0.6, 0, 0); paw.rotation.order = 'YXZ'; paw.rotation.y = side > 0 ? Math.PI : 0; paw.visible = up < 1;
      ink.material.opacity = Math.max(0, Math.min(1, (2.4 - s) / 0.35)); floor.visible = s > 0.9;
      if (s < 0.85 && (drip += dt) > 0.06) { drip = 0; this.burst(V(to.x + (Math.random() - 0.5) * 2, paw.position.y - 0.4, to.z + (Math.random() - 0.5) * 2), 'pawstamp', { n: 2, speed: 0.4, life: 0.5, size: 0.11, up: 0, grav: -5 }); }
      if (up > 0 && !done) { done = true; this.burst(V(to.x, 0.4, to.z), 'pawstamp', { n: 26, speed: 3.5, life: 0.9, size: 0.12, up: 4, grav: -9 }); }
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, PALETTE.pawstamp[1], { r: 6, life: 0.8 }); this.ring(to, PALETTE.pawstamp[2], { r: 4, life: 0.6 });
      this.burst(V(to.x, 0.3, to.z), 'pawstamp', { n: 60, speed: 7, life: 1.1, size: 0.17, up: 2.5, grav: -8 });
    });
  }
  /** Saint John's Fire: logs fall into a pile around the target, a burning torch lands on top, and the whole bonfire flares up. Resolves when it catches fire. */
  bonfire(to) {
    const g = new THREE.Group(), N = 8, log = new THREE.CylinderGeometry(0.15, 0.18, 2.5, 12), core = new THREE.CylinderGeometry(0.115, 0.14, 2.52, 12), bark = new THREE.MeshStandardMaterial({ color: '#7a4a28', roughness: 0.85, emissive: '#3a1c08', emissiveIntensity: 0.5 }), cut = new THREE.MeshStandardMaterial({ color: '#e0b27a', roughness: 0.7, emissive: '#5a3a14', emissiveIntensity: 0.4 });
    const logs = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(log, bark), a = i / N * Math.PI * 2, j = new THREE.Group(); m.castShadow = true; m.add(new THREE.Mesh(core, cut)); m.position.set(0, 1.0, 1.0); m.rotation.x = -0.62; j.rotation.y = a; j.add(m); g.add(j); return { j, i, land: 0.36 + (i * 3 % N) * 0.075, done: false }; }), torch = this.flameOf(PALETTE.bonfire); g.add(torch);
    const fires = Array.from({ length: 10 }, (_, i) => { const m = this.flameOf(PALETTE.bonfire), last = i === 9, a = i * 2.4, r = last ? 0 : 0.45 + (i * 0.37 % 1) * 0.75; g.add(m); return { m, i, x: Math.cos(a) * r, z: Math.sin(a) * r, size: last ? 1.75 : 0.75 + (i * 0.61 % 1) * 0.45 }; });
    g.position.set(to.x, 0, to.z); let landed, lit = 0; const hit = new Promise(ok => { landed = ok; });
    const end = this.run(g, 2.5, (p, dt, s) => {
      if (s >= 1.05) landed(); const off = Math.max(0.001, Math.min(1, (2.5 - s) / 0.35));
      logs.forEach(q => { const u = s - q.land, fall = Math.max(0, -u / 0.36); q.j.visible = u > -0.36; q.j.position.y = fall * fall * 10 + (u > 0 ? Math.abs(Math.sin(u * 14)) * 0.18 * Math.max(0, 1 - u * 4) : 0); q.j.scale.setScalar(off); if (u > 0 && !q.done) { q.done = true; const a = q.j.rotation.y; this.burst(V(to.x + Math.sin(a) * 1.4, 0.15, to.z + Math.cos(a) * 1.4), 'charge', { n: 5, speed: 1.6, life: 0.5, size: 0.12, up: 0.8, grav: -1 }); } });
      torch.visible = s > 0.55 && s < 1.05; torch.position.y = 2 + (1 - Math.min(1, Math.max(0, s - 0.55) / 0.5) ** 2) * 9; torch.scale.setScalar(0.55); torch.rotation.z = s * 14;
      const up = Math.max(0, s - 1.03); fires.forEach(q => { const k = Math.max(0.001, Math.min(1, up / 0.16) * off) * (1 + Math.max(0, 0.35 - up) * 1.1), h = q.size * k * (1 + Math.sin(s * 19 + q.i * 2.3) * 0.13); q.m.visible = up > 0; q.m.position.set(q.x, h * 0.9 + 0.1, q.z); q.m.scale.set(q.size * k * 0.85, h, q.size * k * 0.85); q.m.rotation.y = s * 1.5 + q.i; });
      if (up > 0 && s < 2.1 && (lit += dt) > 0.09) { lit = 0; this.burst(V(to.x, 1.6, to.z), 'correfoc', { n: 6, speed: 1.8, life: 0.9, size: 0.06, up: 3.2, grav: 0.8 }); }
    });
    return Promise.race([end, hit]).then(() => { if (!this.live.size) return; // the battle was closed
      this.ring(to, PALETTE.bonfire[1], { r: 6, life: 0.8 }); this.ring(to, PALETTE.bonfire[0], { r: 4, life: 0.6 });
      this.burst(V(to.x, 0.9, to.z), 'correfoc', { n: 70, speed: 7, life: 1.2, size: 0.13, up: 4.5, grav: -6 });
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
