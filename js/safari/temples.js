// The seven temples of the painters (MASTERS in rules.js): their houses on the island, and the hall inside, where the painter waits among drawings of the Moki of one type.
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cone, cyl, box } from '../stadiums.js';
import { Actor } from '../games/world.js';
import { MOKI, typesOf } from '../data.js';
import { makePerson } from './person.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const medalOf = el => `img/medals/${el}.webp`;
export const DOOR = 5, WIDE = 4.2; // from the middle of a temple to the place in front of its door, and how much room its walls take
/** The place in front of a door, d steps away from the middle. */
export const doorOf = (q, d = DOOR) => [q.at[0] + Math.sin(q.turn) * d, q.at[1] + Math.cos(q.turn) * d];
// wall, trim, two tones of the floor, carpet, light, darkness outside
const TONE = {
  bloom: ['#dcebc9', '#4f8f45', '#c9b083', '#bfa474', '#4fa85a', '#eaffd8', '#16301d'],
  brawl: ['#f1dfc0', '#a93a2a', '#c99a5c', '#bb8b4e', '#b5332b', '#ffe2b8', '#2e1510'],
  fairy: ['#f7d3e6', '#c274c8', '#f1e3f3', '#e4cfe9', '#e86fa8', '#ffe3f4', '#371b3c'],
  sky: ['#dcefff', '#4b93cf', '#e9e2cf', '#d9d0b8', '#3f8fd0', '#f2faff', '#14304a'],
  psychic: ['#7c70c4', '#e0b84e', '#4b4391', '#554ca0', '#a04cc0', '#d9d0ff', '#120f30'],
  ghost: ['#6d6880', '#3a3548', '#5a5260', '#4c4552', '#6b4a86', '#cfd2f5', '#0c0a14'],
  ember: ['#8a4335', '#e0a03c', '#4c3a38', '#594441', '#d8482a', '#ffd0a0', '#210a06'],
};
export const glow = (color, power = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: 0.4 });
const loader = new THREE.TextureLoader();
export const picture = (src, done) => { const x = loader.load(src, done); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; };
const disc = (el, r) => new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: picture(medalOf(el)), alphaTest: 0.5, roughness: 0.45, metalness: 0.1 }));
const flame = s => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.ConeGeometry(0.3 * s, 0.95 * s, 7), glow('#ff5a10', 0.75)), b = new THREE.Mesh(new THREE.ConeGeometry(0.17 * s, 0.62 * s, 6), glow('#ffd23f', 1)); a.position.y = 0.45 * s; a.material.transparent = true; a.material.opacity = 0.6; a.material.depthWrite = false; a.renderOrder = 1; b.position.y = 0.33 * s; g.add(b, a); return g; };
export const star = r => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, q = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: false }).translate(0, 0, -r * 0.15); };
export const gable = (w, d, h) => new THREE.CylinderGeometry(1, 1, d, 3, 1).rotateX(PI / 2).rotateZ(PI).translate(0, 0.5, 0).scale(w / 1.732, h / 1.5, 1); // a roof with its open side to the front, standing on y = 0
const tent = (w, d, h) => new THREE.ConeGeometry(0.7071, h, 4, 1).rotateY(PI / 4).scale(w, 1, d).translate(0, h / 2, 0); // four sloping sides

/** The outside. The door looks along +z; everything that moves goes into `alive` as a function of time. */
const HOUSES = {
  bloom(p, g, alive) {
    p.add(cyl(3.5, 3.6, 2.5, 12), '#e6f2d5', [0, 1.6, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; p.add(box(0.2, 2.7, 0.2), '#ffffff', [Math.sin(a) * 3.55, 1.65, Math.cos(a) * 3.55]); if (i > 1 && i < 11) p.add(box(1.2, 1.3, 0.1), '#8fd3b4', [Math.sin(a + 0.26) * 3.5, 1.7, Math.cos(a + 0.26) * 3.5], [0, a + 0.26, 0]); }
    p.add(new THREE.SphereGeometry(3.55, 12, 6, 0, PI * 2, 0, PI / 2), '#8fdcae', [0, 2.9, 0]); for (let i = 0; i < 6; i++) p.add(new THREE.TorusGeometry(3.58, 0.07, 5, 14, PI), '#ffffff', [0, 2.9, 0], [0, i * PI / 6, 0]);
    p.add(cyl(0.7, 0.8, 0.5, 10), '#ffffff', [0, 6.6, 0]); for (let i = 0; i < 7; i++) p.add(rock(0.42, 0, 0.1, i), i % 2 ? '#f27fa5' : '#ffd23f', [Math.sin(i * 0.9) * 0.62, 7.05, Math.cos(i * 0.9) * 0.62]); p.add(rock(0.45, 0, 0.1, 3), '#ffb52e', [0, 7.2, 0]);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (1.9 + i * 0.75), z = 3.9 - i * 0.75; p.add(cyl(0.34, 0.25, 0.5, 8), '#c9704a', [x, 0.3, z]); p.add(rock(0.5, 0, 0.3, i), '#4f9440', [x, 0.9, z]); p.add(rock(0.17, 0, 0, i), ['#f27fa5', '#ffd23f', '#ffffff'][i], [x, 1.32, z + 0.2]); }
  },
  brawl(p, g, alive) {
    p.add(box(6.2, 2.8, 5), '#f4e3c3', [0, 1.7, 0]); for (const x of [-3.1, -1.6, 1.6, 3.1]) p.add(cyl(0.18, 0.2, 3, 8), '#b5332b', [x, 1.7, 2.65]); for (const x of [-2.35, 2.35]) p.add(box(0.95, 1.3, 0.1), '#fff8e2', [x, 1.8, 2.55]);
    p.add(tent(8.4, 7, 1.7), '#4b5a52', [0, 3.05, 0]); p.add(box(8.3, 0.16, 6.9), '#b5332b', [0, 3.05, 0]); p.add(box(3.8, 1.5, 3), '#f4e3c3', [0, 4.6, 0]); for (const x of [-1.85, 1.85]) p.add(cyl(0.13, 0.13, 1.6, 7), '#b5332b', [x, 4.6, 1.5]); p.add(tent(5.6, 4.7, 1.7), '#4b5a52', [0, 5.35, 0]); p.add(box(5.5, 0.14, 4.6), '#b5332b', [0, 5.35, 0]); p.add(rock(0.32, 1, 0, 1), '#f3b04b', [0, 7.25, 0]);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8).scale(1, 1.2, 1), glow('#ff6a3c', 0.8)); l.position.set(s * 2.3, 2.45, 3.3); g.add(l); alive.push(t => { l.rotation.z = Math.sin(t * 1.4 + s) * 0.12; }); }
  },
  fairy(p, g, alive) {
    p.add(cyl(2.7, 3.1, 4.4, 12), '#f9d6e8', [0, 2.4, 0]); p.add(cone(3.7, 3.9, 12), '#a86bd0', [0, 6.5, 0]); p.add(cyl(3.2, 3.2, 0.25, 12), '#fff3fa', [0, 4.6, 0]);
    for (const s of [-1, 1]) { p.add(cyl(1, 1.15, 4, 9), '#f3bfdb', [s * 3, 2.2, -0.3]); p.add(cone(1.45, 2.4, 9), '#ee7fb4', [s * 3, 5.4, -0.3]); p.add(box(0.5, 0.8, 0.12), '#fff0a8', [s * 3, 2.9, 0.75]); p.add(rock(0.24, 0, 0, 1), '#ffd75e', [s * 3, 6.7, -0.3]); }
    const top = new THREE.Mesh(star(0.75), glow('#ffd75e', 0.7)); top.position.y = 9.2; g.add(top); alive.push(t => { top.rotation.y = t * 0.9; });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(star(0.2), glow('#fff0a8', 0.9)); g.add(m); alive.push(t => { const a = t * 0.35 + i * 1.047; m.position.set(Math.cos(a) * 4.4, 5.2 + Math.sin(t + i * 2) * 0.6, Math.sin(a) * 4.4); m.rotation.y = t + i; }); }
  },
  sky(p, g, alive) {
    p.add(cyl(2, 3.4, 6.6, 9), '#fbf7ec', [0, 3.5, 0]); for (const y of [1.2, 4.7]) p.add(cyl(y > 2 ? 2.58 : 3.35, y > 2 ? 2.66 : 3.43, 0.24, 9), '#4b93cf', [0, y + 0.6, 0]); p.add(cone(2.6, 2.1, 9), '#2f78c0', [0, 7.8, 0]); for (const s of [-1, 1]) p.add(box(0.7, 0.9, 0.3), '#bfe6f2', [s * 1.5, 3.7, 2], [0, s * 0.6, 0]);
    const wheel = new THREE.Group(), sails = new Pile(); sails.add(cyl(0.3, 0.3, 0.6, 10).rotateX(PI / 2), '#7c4d22', [0, 0, 0]); for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = Math.cos(a), s = Math.sin(a); sails.add(box(0.16, 3.7, 0.12), '#7c4d22', [-s * 1.85, c * 1.85, 0], [0, 0, a]); sails.add(box(0.95, 2.7, 0.06), i % 2 ? '#ffffff' : '#8fc9f0', [-s * 2.2 + c * 0.5, c * 2.2 + s * 0.5, 0.02], [0, 0, a]); } wheel.add(sails.mesh(null)); wheel.position.set(0, 7, 2.75); g.add(wheel); alive.push(t => { wheel.rotation.z = -t * 0.7; });
    for (let i = 0; i < 3; i++) { const c = new Pile(); for (let k = 0; k < 4; k++) c.add(rock(0.6 - Math.abs(k - 1.5) * 0.12, 1, 0.1, k), '#ffffff', [k * 0.62 - 0.9, Math.sin(k * 1.7) * 0.14, 0]); const m = c.mesh(null); g.add(m); alive.push(t => { const a = t * 0.12 + i * 2.1; m.position.set(Math.cos(a) * 4.6, 5 + i * 1.3, Math.sin(a) * 4.6); m.rotation.y = -a; }); }
  },
  psychic(p, g, alive) {
    p.add(cyl(3.5, 3.6, 3.2, 14), '#5b54b0', [0, 1.8, 0]); p.add(cyl(3.7, 3.7, 0.3, 14), '#e0b84e', [0, 3.45, 0]); p.add(new THREE.SphereGeometry(3.4, 16, 7, 0, PI * 2, 0, PI / 2), '#8a6fd6', [0, 3.5, 0]); p.add(box(1, 0.5, 3.2), '#2c2760', [0.9, 6.1, 1], [0.75, 0.4, 0]); p.add(cyl(0.42, 0.6, 3.6, 12), '#d9d3f5', [1.5, 6.9, 2], [0.85, 0, -0.5]); p.add(cyl(0.7, 0.7, 0.3, 12), '#e0b84e', [2.2, 8, 3.25], [0.85, 0, -0.5]);
    for (let i = 0; i < 9; i++) { const a = 0.5 + i * 0.66; p.add(new THREE.OctahedronGeometry(0.2), '#ffe08a', [Math.sin(a) * 3.62, 2 + (i % 3) * 0.45, Math.cos(a) * 3.62]); }
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34).scale(0.7, 1.4, 0.7), glow(i % 2 ? '#ff8fd0' : '#8fd4ff', 0.7)); g.add(m); alive.push(t => { const a = t * 0.4 + i * 1.257; m.position.set(Math.cos(a) * 4.7, 4.6 + Math.sin(t * 1.2 + i) * 0.5, Math.sin(a) * 4.7); m.rotation.y = t; }); }
  },
  ghost(p, g, alive) {
    const w = '#6a6480', r = '#2f2a40', y = '#ffd75e'; p.add(box(5.4, 3.8, 4.4), w, [0.4, 2.1, 0], [0, 0, 0.03]); p.add(tent(6.6, 5.6, 2.6), r, [0.4, 3.95, 0], [0, 0, 0.05]); p.add(box(2, 6.4, 2.1), '#5a5470', [-2.7, 3.3, 0.3], [0, 0, 0.07]); p.add(tent(2.9, 3, 2.9), r, [-2.95, 6.4, 0.3], [0, 0, 0.12]); p.add(box(0.6, 1.9, 0.6), '#4c4658', [2.3, 6, -0.8], [0, 0, -0.14]);
    for (const [x, h, z, a] of [[2.3, 2.3, 2.24, 0.1], [-2.85, 5, 1.4, 0.07], [-2.65, 2.6, 1.4, -0.06]]) { p.add(box(0.95, 1.2, 0.1), r, [x, h, z], [0, 0, a]); p.add(box(0.7, 0.95, 0.14), y, [x, h, z], [0, 0, a]); p.add(box(0.07, 0.95, 0.18), r, [x, h, z], [0, 0, a]); }
    for (const [x, z] of [[3.7, 3.2], [-3.9, 3]]) { p.add(cyl(0.07, 0.15, 2.4, 6), '#2f2627', [x, 1.2, z], [0.1, 0, x > 0 ? -0.15 : 0.15]); for (let q = 0; q < 3; q++) p.add(cyl(0.025, 0.06, 1, 5), '#2f2627', [x + Math.cos(q * 2.1) * 0.3, 1.9 + q * 0.25, z + Math.sin(q * 2.1) * 0.3], [Math.sin(q * 2.1) * 0.9, 0, -Math.cos(q * 2.1) * 0.9]); }
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow('#8df0d0', 1.1)); g.add(m); alive.push(t => { const a = t * 0.3 + i * 1.571; m.position.set(Math.cos(a) * 4.5, 2.4 + Math.sin(t * 0.9 + i * 2) * 1.1, Math.sin(a) * 4.5); }); }
  },
  ember(p, g, alive) {
    p.add(box(6.6, 0.35, 6.4), '#6d4a40', [0, 0.5, 0]); p.add(box(5.4, 3.5, 4.2), '#8a3b2c', [0, 2.3, -0.4]); for (const x of [-2.8, -1.6, 1.6, 2.8]) { p.add(cyl(0.28, 0.34, 3.4, 9), '#f0d3a8', [x, 2.3, 2.7]); p.add(box(0.8, 0.22, 0.8), '#e0a03c', [x, 4.05, 2.7]); } for (const x of [-2.8, 2.8]) for (const z of [0.6, -1.6]) p.add(cyl(0.28, 0.34, 3.4, 9), '#f0d3a8', [x, 2.3, z]);
    p.add(box(6.8, 0.45, 6), '#e0a03c', [0, 4.35, 0.1]); p.add(gable(6.8, 6, 1.9), '#b5432b', [0, 4.55, 0.1]); p.add(gable(5.2, 0.2, 1.3), '#ffcf6b', [0, 4.75, 3.1]);
    for (const s of [-1, 1]) { p.add(cyl(0.55, 0.3, 0.9, 9), '#4c3a38', [s * 3.6, 0.6, 3.3]); const f = flame(1.3); f.position.set(s * 3.6, 1, 3.3); g.add(f); alive.push(t => { f.scale.set(1, 1 + Math.sin(t * 9 + s) * 0.14, 1); f.rotation.y = t * 2; }); }
    const top = flame(1.6); top.position.set(0, 6.4, 0.1); g.add(top); alive.push(t => { top.scale.set(1, 1 + Math.sin(t * 8) * 0.12, 1); top.rotation.y = -t * 1.6; });
  },
};
/** Two door leaves that swing out as the player comes near. Returns swing(d): d = how far the player is from the door. */
/** A door is 2 m tall. One unit of the 3D world is 0.6 m (check.mjs), so that is 3.33 units. */
export const DOOR_HEIGHT = 2 / 0.6;
export function doors(g, wide, high, y, z, wood, metal) {
  const leaf = wide / 2, eye = V(), sides = [-1, 1].map(s => {
    const p = new Pile(), x = -s * leaf / 2; // the hinge is at the outer edge
    p.add(box(leaf - 0.03, high, 0.12), wood, [x, 0, 0]); for (const k of [-0.3, 0, 0.3]) p.add(box(leaf - 0.14, 0.07, 0.17), metal, [x, k * high, 0]); p.add(rock(0.07, 0, 0, 1), metal, [x - s * (leaf / 2 - 0.16), -0.08 * high, 0.11]);
    const hinge = p.mesh(null); hinge.position.set(s * leaf, y, z); g.add(hinge);
    // Just outside, the camera is behind the open leaves and they would cover the view: not drawn then
    hinge.onBeforeRender = (r, sc, cam) => { const c = g.worldToLocal(eye.copy(cam.position)); hinge.geometry.setDrawRange(0, c.z < z + leaf + 0.4 && Math.abs(c.x) < wide ? 0 : Infinity); };
    return { s, hinge };
  });
  let open = 0, last;
  return (d, t) => { const to = clamp((4.6 - d) / 2.6, 0, 1), dt = Math.min(0.1, Math.max(0, t - (last ?? t))); last = t; open += (to - open) * (1 - Math.exp(-7 * dt)); for (const q of sides) q.hinge.rotation.y = q.s * open * 1.85; };
}
/** Puts a temple on the island. Returns { g, update(t, d) }, d = how far the player is from its door. */
export function buildTemple(q, y) {
  const g = new THREE.Group(), p = new Pile(), alive = [], [, trim, , , carpet] = TONE[q.el]; g.position.set(q.at[0], y, q.at[1]); g.rotation.y = q.turn;
  p.add(cyl(4.5, 4.8, 1.3, 20), '#cfc4ae', [0, -0.45, 0]); p.add(box(2.6, 1, 2.4), '#e2d8c2', [0, -0.42, 4.2]); HOUSES[q.el](p, g, alive);
  // The same porch everywhere: a door that stands open, two flags, and the medal above it
  p.add(box(2.7, 3, 1.4), TONE[q.el][0], [0, 1.6, 3.2]); p.add(gable(3.3, 1.7, 0.95), trim, [0, 3.05, 3.2]); p.add(box(1.8, 2.45, 0.12), trim, [0, 1.35, 3.9]); p.add(box(1.4, 2.2, 0.14), '#1c1620', [0, 1.25, 3.92]); for (const s of [-1, 1]) { p.add(cyl(0.06, 0.06, 3.6, 6), '#e0b84e', [s * 2, 1.9, 4.3]); p.add(box(0.7, 1.4, 0.05), carpet, [s * 2.4, 2.9, 4.3]); }
  const house = p.mesh(null); g.add(house); const m = disc(q.el, 0.85); m.position.set(0, 3.75, 4.12); g.add(m); const swing = doors(g, 1.4, 2.2, 1.25, 4.02, '#9a6434', '#e0b84e'); g.scale.y = DOOR_HEIGHT / 2.2; // the door is 2 m tall, as in a town
  return { g, update(t, d = 99) { swing(d, t); for (const f of alive) f(t); } };
}

const LONG = 8.2, BROAD = 6.1; // half the length and width of the hall
/** The hall of a painter: the player walks in at the front, the painter waits at the back. o: { save, input, box, pool, on: { talk, leave } } */
export class Hall {
  constructor(stage, q, o) {
    Object.assign(this, { stage, q, o, t: 0, live: true, paused: false, met: false, sharp: stage.detail, alive: [], a: [] });
    const s = this.scene = new THREE.Scene(), [wall, trim, f1, f2, carpet, light, dark] = TONE[q.el], gloomy = q.el === 'ghost' || q.el === 'psychic'; s.background = new THREE.Color(dark); this.cam = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
    s.add(new THREE.HemisphereLight(light, '#8a7a66', gloomy ? 1.35 : 1.9)); const sun = new THREE.DirectionalLight(light, gloomy ? 1.7 : 2.4); sun.position.set(5, 11, 8); sun.castShadow = true; sun.shadow.mapSize.set(stage.detail === 'low' ? 512 : 1536, stage.detail === 'low' ? 512 : 1536); sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 11, bottom: -11, near: 1, far: 32 }); s.add(sun);
    const p = new Pile(), H = 6.4; for (let i = -4; i < 4; i++) for (let k = -5; k < 6; k++) p.add(box(1.68, 0.3, 1.68), (i + k) % 2 ? f1 : f2, [(i + 0.5) * 1.7, -0.15, k * 1.7]); p.add(box(2.3, 0.06, 12), carpet, [0, 0.02, 2.4]); for (const x of [-1.2, 1.2]) p.add(box(0.14, 0.07, 12), '#f3cf6b', [x, 0.02, 2.4]);
    p.add(box(13.9, H, 0.4), wall, [0, H / 2, -LONG - 0.6]); for (const x of [-1, 1]) { p.add(box(0.4, H, 2 * LONG + 2), wall, [x * 6.9, H / 2, 0]); p.add(box(0.5, 0.9, 2 * LONG + 2), trim, [x * 6.85, 0.45, 0]); p.add(box(0.6, 0.3, 2 * LONG + 2), trim, [x * 6.8, H, 0]); for (const z of [-6.6, -1.1, 4.4]) { p.add(cyl(0.34, 0.4, H, 10), light, [x * 6.2, H / 2, z]); p.add(box(1, 0.35, 1), trim, [x * 6.2, H - 0.2, z]); p.add(box(1.05, 0.35, 1.05), trim, [x * 6.2, 0.17, z]); } } p.add(box(13.9, 0.9, 0.5), trim, [0, 0.45, -LONG - 0.55]); p.add(box(13.9, 0.3, 0.6), trim, [0, H, -LONG - 0.5]);
    p.add(cyl(3.1, 3.3, 0.24, 28), trim, [0, 0.12, -5.6]); p.add(cyl(2.8, 2.8, 0.06, 28), light, [0, 0.25, -5.6]);
    // Where the painter works: an easel with an unfinished picture, and pots of paint
    p.add(box(0.1, 2.5, 0.1), '#9a6434', [-2.25, 1.35, -6.55], [-0.12, 0, 0.12]); p.add(box(0.1, 2.5, 0.1), '#9a6434', [-1.45, 1.35, -6.55], [-0.12, 0, -0.12]); p.add(box(1.35, 0.1, 0.25), '#9a6434', [-1.85, 0.95, -6.35]); p.add(box(1.4, 1.1, 0.07), '#fffaf0', [-1.85, 1.58, -6.36], [-0.12, 0, 0]); for (let i = 0; i < 4; i++) p.add(box(0.5 - i * 0.07, 0.09, 0.03), [carpet, trim, '#f3b04b', carpet][i], [-2.05 + (i % 2) * 0.4, 1.9 - i * 0.22, -6.33 + i * 0.03], [-0.12, 0, (i % 2 ? 1 : -1) * 0.35]);
    for (let i = 0; i < 4; i++) { const x = 1.6 + (i % 2) * 0.55, z = -6.7 + i * 0.28; p.add(cyl(0.2, 0.17, 0.36, 10), '#d8dde0', [x, 0.42, z]); p.add(cyl(0.17, 0.17, 0.05, 10), [carpet, '#ffd23f', '#3f8fd0', '#ffffff'][i], [x, 0.61, z]); p.add(cyl(0.02, 0.02, 0.6, 5), '#c98a3c', [x + 0.05, 0.8, z], [0.2, 0, -0.25]); }
    this.props(q.el, p); s.add(p.mesh(null)); const m = disc(q.el, 1.35); m.position.set(0, 4.1, -LONG - 0.36); s.add(m);
    // The drawings of the Moki of this type, just as they were drawn
    const all = o.pool.filter(c => typesOf(MOKI[c]).includes(q.el)), spots = [[-6.62, 1.65, 1], [6.62, 1.65, -1], [-6.62, -3.85, 1], [6.62, -3.85, -1], [-6.62, 6.6, 1], [6.62, 6.6, -1], [-4.1, 0, 0], [4.1, 0, 0]];
    all.slice(0, spots.length).forEach((c, i) => { const [x, z, side] = spots[i], f = new THREE.Group(), back = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.12), new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.4 })), paper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); const size = w => { const k = Math.min(2.5 / w, 2.1); paper.scale.set(w * k, k, 1); back.scale.set(w * k + 0.26, k + 0.26, 1); }; size(1); paper.position.z = 0.07; f.add(back, paper); f.position.set(x, 2.75, side ? z : -LONG - 0.34); f.rotation.y = side * PI / 2; s.add(f); paper.material.map = picture(MOKI[c].drawing || `img/moki/${c}.webp`, x => size(x.image.width / x.image.height)); });
    this.master = makePerson({ ...q.look, brush: true }); this.master.root.position.set(0, 0.28, -5.4); s.add(this.master.root); this.turn = 0;
    this.pos = V(0, 0, LONG - 1.6); this.face = PI; this.speed = 0; this.kid = makePerson(o.save.look); s.add(this.kid.root); this.follow(o.save.team[0]); this.watch = this.unwatch = () => {};
  }
  /** What stands around, different for every type. */
  props(el, p) {
    const both = f => { for (const s of [-1, 1]) for (const z of [3, -2.6]) f(s * 4.9, z, s); }, float = (geo, mat, n, y) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat[i % mat.length]), x = (i % 2 ? 1 : -1) * (2.6 + (i * 1.7) % 2.6), z = -6 + i * 12 / n; this.scene.add(m); this.alive.push(t => { m.position.set(x, y + Math.sin(t * 0.9 + i * 1.9) * 0.35, z); m.rotation.y = t * 0.6 + i; }); } };
    if (el === 'bloom') { both((x, z) => { p.add(cyl(0.55, 0.4, 0.75, 10), '#c9704a', [x, 0.37, z]); for (let i = 0; i < 6; i++) p.add(cone(0.3, 1.7, 5), i % 2 ? '#4f9440' : '#61a549', [x + Math.cos(i) * 0.35, 1.35, z + Math.sin(i) * 0.35], [Math.sin(i) * 0.5, 0, -Math.cos(i) * 0.5]); p.add(rock(0.3, 0, 0.1, 1), '#f27fa5', [x, 2.1, z]); }); float(new THREE.IcosahedronGeometry(0.09, 0), [glow('#fff0a8', 0.8), glow('#ffb0cf', 0.7)], 12, 3.6); }
    if (el === 'brawl') both((x, z) => { p.add(cyl(0.05, 0.05, 1.4, 5), '#55433a', [x, 5.6, z]); p.add(cyl(0.42, 0.42, 1.7, 12), '#a93a2a', [x, 4, z]); p.add(cyl(0.44, 0.44, 0.2, 12), '#f3cf6b', [x, 4.2, z]); p.add(box(1.9, 0.12, 1.9), '#5f7f58', [x, 0.05, z]); });
    if (el === 'fairy') { both((x, z, s) => { p.add(cyl(0.2, 0.32, 1.3, 9), '#fff3e2', [x, 0.65, z]); p.add(new THREE.SphereGeometry(0.85, 12, 6, 0, PI * 2, 0, PI / 2), s > 0 ? '#ee6fa8' : '#a86bd0', [x, 1.2, z]); for (let i = 0; i < 5; i++) p.add(rock(0.12, 0, 0, i), '#ffffff', [x + Math.cos(i * 1.26) * 0.55, 1.82, z + Math.sin(i * 1.26) * 0.55]); }); float(star(0.24), [glow('#ffe08a', 0.8), glow('#ffb0e0', 0.6)], 12, 4); }
    if (el === 'sky') { const c = new Pile(); for (let k = 0; k < 4; k++) c.add(rock(0.55 - Math.abs(k - 1.5) * 0.12, 1, 0.1, k), '#ffffff', [k * 0.55 - 0.8, Math.sin(k * 1.7) * 0.12, 0]); const m = c.mesh(null); float(m.geometry, [m.material], 8, 4.6); both((x, z, s) => { p.add(cyl(0.05, 0.07, 2.3, 6), '#9a6434', [x, 1.15, z]); for (let i = 0; i < 4; i++) p.add(box(0.8, 0.3, 0.05), i % 2 ? '#ffffff' : '#4b93cf', [x + Math.cos(i * PI / 2) * 0.42, 2.3 + Math.sin(i * PI / 2) * 0.42, z + 0.08], [0, 0, i * PI / 2]); }); }
    if (el === 'psychic') { both((x, z) => { p.add(cyl(0.35, 0.55, 0.9, 8), '#e0b84e', [x, 0.45, z]); const m = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 14), glow('#b58cff', 0.55)); m.position.set(x, 1.4, z); this.scene.add(m); this.alive.push(t => { m.material.emissiveIntensity = 0.5 + Math.sin(t * 1.6 + x + z) * 0.25; }); }); float(new THREE.OctahedronGeometry(0.24).scale(0.7, 1.4, 0.7), [glow('#8fd4ff', 0.8), glow('#ff8fd0', 0.8), glow('#ffe08a', 0.8)], 14, 4); }
    if (el === 'ghost') { both((x, z) => { for (let i = 0; i < 3; i++) { const X = x + (i - 1) * 0.4, h = 0.6 + (i % 2) * 0.5; p.add(cyl(0.11, 0.13, h, 8), '#efe6d2', [X, h / 2, z + (i % 2) * 0.2]); const f = flame(0.32); f.position.set(X, h, z + (i % 2) * 0.2); this.scene.add(f); this.alive.push(t => { f.scale.set(1, 1 + Math.sin(t * 8 + i * 2 + x) * 0.2, 1); }); } }); float(new THREE.SphereGeometry(0.16, 10, 8), [glow('#8df0d0', 1)], 9, 3.4); }
    if (el === 'ember') both((x, z, s) => { p.add(cyl(0.75, 0.35, 0.8, 10), '#4c3a38', [x, 0.9, z]); p.add(cyl(0.2, 0.4, 0.6, 8), '#4c3a38', [x, 0.3, z]); const f = flame(1.25); f.position.set(x, 1.2, z); this.scene.add(f); this.alive.push(t => { f.scale.set(1, 1 + Math.sin(t * 9 + x + z) * 0.15, 1); f.rotation.y = t * 1.8; }); if (z > 0) { const l = new THREE.PointLight('#ff8a3a', 26, 13); l.position.set(x, 2.4, 0); this.scene.add(l); } });
  }
  follow(cid) { if (this.pal?.cid === cid) return; if (this.pal) this.pal.rig.dispose(); this.pal = new Actor(this, cid, 2, 1.25, true); this.pal.place(this.pos.x + 1.1, 0, this.pos.z + 0.7, PI); }
  resume(o) { Object.assign(this.o, o); this.live = true; this.paused = false; this.met = true; }
  step(dt) {
    const p = this.pos, inp = this.o.input.read(0), go = Math.min(1, Math.hypot(inp.x, inp.y)), a = this.pal; if (go > 0.05) this.face += turnTo(this.face, Math.atan2(inp.x, -inp.y)) * (1 - Math.exp(-12 * dt)); this.speed += (go - this.speed) * (1 - Math.exp(-10 * dt));
    p.x = clamp(p.x + inp.x * 5.4 * dt, -BROAD, BROAD); p.z = clamp(p.z - inp.y * 5.4 * dt, -LONG + 0.5, LONG + 0.6);
    const off = (x, z, r) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r) { p.x = x + dx / d * r; p.z = z + dz / d * r; } return d; }; for (const s of [-1, 1]) for (const z of [3, -2.6]) off(s * 4.9, z, 1.15); off(-1.85, -6.4, 1.1); off(1.9, -6.3, 0.9);
    const d = off(0, -5.4, 0.95), dx = p.x + Math.sin(this.face + 1.9) * 1.3 - a.pos.x, dz = p.z + Math.cos(this.face + 1.9) * 1.3 - a.pos.z, e = Math.hypot(dx, dz), v = e > (this.chase ? 0.3 : 1.4) ? Math.min(7, e * 5) : 0; this.chase = v > 0; a.moving = Math.min(1, v / 4); if (v) { a.pos.x += dx / e * v * dt; a.pos.z += dz / e * v * dt; a.face = Math.atan2(dx, dz); } a.pos.y = a.floor = this.high(a.pos); p.y = this.high(p);
    if (d > 3.4) this.met = false; if (d < 4 && inp.hit) { this.met = true; return this.o.on.talk(); } if (d < 2.4 && !this.met) { this.met = true; return this.o.on.talk(); } if (p.z > LONG + 0.3) this.o.on.leave();
  }
  high(p) { return Math.hypot(p.x, p.z + 5.6) < 3.1 ? 0.28 : 0.02; }
  tick(raw) {
    const dt = Math.min(0.05, raw), busy = this.paused || !this.live, p = this.pos; this.t += dt; if (!busy) this.step(dt); if (!this.live) return; const far = Math.hypot(p.x, p.z + 5.4);
    this.kid.root.position.copy(p); this.kid.root.rotation.y = this.face; this.kid.update(this.t, dt, { speed: busy ? 0 : this.speed }); this.turn += (clamp(Math.atan2(p.x, p.z + 5.4), -1.3, 1.3) - this.turn) * (1 - Math.exp(-5 * dt)); this.master.root.rotation.y = this.turn; this.master.update(this.t + 3, dt, { wave: far > 3 && this.t < 4 });
    if (busy) this.pal.moving = 0; this.pal.show(this.t, dt); for (const f of this.alive) f(this.t);
  }
  views(w, h) { const c = this.cam, p = this.pos, tall = w < h; c.aspect = w / h; c.fov = tall ? 60 : 46; const far = tall ? 8 : 6.8; this.eye ??= p.z; this.eye += (p.z - this.eye) * 0.15; c.position.set(p.x * 0.55, 3.5, this.eye + far); c.lookAt(p.x * 0.7, 1.75, this.eye - 2.6); c.updateMatrixWorld(); c.updateProjectionMatrix(); return [{ cam: c, x: 0, y: 0, w, h }]; }
  dispose() { this.live = false; this.pal.rig.dispose(); this.kid.dispose(); this.master.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); o.shadow?.map?.dispose(); }); }
}
