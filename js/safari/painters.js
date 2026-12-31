// The first floor of the museum: the seven painters (MASTERS in rules.js), each with a picture and a television that plays the film, and in the middle the statues of the four artists with hidden faces (films.js).
// The place of a painter the player has not met yet is still being built (metPainter in rules.js). Never write a real name here.
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cyl, box } from '../stadiums.js';
import { sculpt, stick, egg, melt, carve, wedge } from '../models.js';
import { t } from '../i18n.js';
import { glow, picture, star } from './temples.js';
import { metPainter } from './rules.js';

const PI = Math.PI, WIDE = 7; // WIDE: room for one painter along the wall
export const portraitOf = el => `img/painters/${el}.webp`;
/** The four artists: their names as in the films, and one sentence about each. */
export const ARTISTS = {
  c1: { name: 'The Hat', mark: 'G', text: 'Tall, silent, and always in a long coat. Under the hat it is pitch dark.' },
  c2: { name: 'The Hood', mark: 'J', text: 'He draws faster than anybody can look, and then he is gone.' },
  c3: { name: 'The Umbrella', mark: 'L', text: 'You only ever see her yellow boots. And what she has drawn.' },
  c4: { name: 'The Scarf', mark: 'M', text: 'Her scarf is so long that its end arrives a little later.' },
};
/** The name of an artist's floor in the museum, such as "The Hat G". */
export const floorName = box => `${t(ARTISTS[box].name)} ${ARTISTS[box].mark}`;
/** How long the room is for so many painters: pairs along the walls, the last one at the end. */
export const roomFor = many => 0.4 + Math.ceil(Math.max(0, many - 1) / 2) * WIDE;

// ---------- the four artists, modelled for a statue ----------
const plain = () => '#ffffff';
/** Only light and dark of the colours stay in a statue, so some are chosen for their contrast. */
function modeller() {
  const root = new THREE.Group(), put = (geo, color, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color })); m.position.set(...at); m.rotation.set(...turn); m.scale.set(...size); root.add(m); return m; };
  const soft = (f, color, cell = 0.026) => put(sculpt(f, cell, plain), color), limb = (points, r, color) => soft(melt(0.03, ...points.slice(1).map((p, i) => stick(points[i], r[i], p, r[i + 1]))), color);
  const both = f => { f(-1); f(1); }, boot = (x, z, color) => soft(melt(0.05, egg([x, 0.075, z + 0.06], [0.085, 0.075, 0.165]), stick([x, 0.1, z], 0.085, [x, 0.27, z], 0.088)), color);
  /** A striped scarf along a line of points. */
  const ribbon = (points, n, w) => { const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))); for (let i = 0; i < n; i++) { const a = c.getPointAt(i / n), b = c.getPointAt((i + 1) / n), m = put(new THREE.BoxGeometry(w, 0.035, a.distanceTo(b) * 1.12), i % 2 ? '#ffffff' : '#6a3fa0', a.clone().add(b).multiplyScalar(0.5).toArray()); m.lookAt(b); } };
  return { root, put, soft, limb, both, boot, ribbon };
}
const FIGURES = {
  c1({ root, put, soft, limb, both, boot }) {
    both(s => { limb([[s * 0.11, 0.8, 0], [s * 0.12, 0.2, 0]], [0.09, 0.08], '#4a4d55'); boot(s * 0.12, 0, '#5a3d2a'); });
    soft(melt(0.09, wedge([0, 0.93, 0], [0.32, 0.19], [0.21, 0.13], 0.5, 0.07), stick([-0.19, 1.4, 0], 0.1, [0.19, 1.4, 0], 0.1)), '#9a7650'); put(box(0.13, 0.95, 0.06), '#43352b', [0, 0.92, 0.165], [-0.075, 0, 0]);
    both(s => { put(box(0.11, 0.36, 0.035), '#b48c60', [s * 0.105, 1.28, 0.155], [-0.1, s * 0.3, s * 0.28]); for (const y of [1, 0.8]) put(cyl(0.02, 0.02, 0.03, 10).rotateX(PI / 2), '#2a1d14', [s * 0.11, y, 0.2]); });
    limb([[-0.25, 1.4, 0], [-0.43, 1.1, -0.02], [-0.29, 0.9, 0.17]], [0.095, 0.08, 0.07], '#9a7650'); limb([[0.25, 1.4, 0], [0.39, 1.1, 0], [0.42, 0.86, 0.05]], [0.095, 0.08, 0.075], '#9a7650'); soft(egg([0.42, 0.77, 0.06], [0.05, 0.07, 0.055]), '#d8a884');
    put(box(0.12, 0.27, 0.38), '#8a5230', [0.43, 0.5, 0.06]); put(new THREE.TorusGeometry(0.06, 0.013, 6, 14, PI).rotateY(PI / 2), '#e0b050', [0.43, 0.64, 0.06]); put(box(0.13, 0.05, 0.1), '#e0b050', [0.43, 0.52, 0.06]);
    soft(egg([0, 1.63, 0.01], [0.135, 0.18, 0.14]), '#060506'); soft(stick([0, 1.42, 0], 0.09, [0, 1.55, 0], 0.09), '#060506'); put(new THREE.TorusGeometry(0.135, 0.05, 8, 24).rotateX(PI / 2), '#b48c60', [0, 1.47, -0.01], [0.15, 0, 0]);
    const hat = new THREE.Group(); hat.position.set(0, 1.72, 0.01); hat.rotation.set(0.16, 0, -0.08); root.add(hat); const P = p => p.map(q => new THREE.Vector2(...q)), part = (geo, color, y = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color })); m.position.y = y; hat.add(m); };
    part(new THREE.LatheGeometry(P([[0.1, 0.03], [0.2, 0.025], [0.36, -0.01], [0.5, -0.065], [0.52, -0.055], [0.5, -0.03], [0.36, 0.03], [0.2, 0.06], [0.17, 0.07]]), 44), '#57504a'); part(new THREE.LatheGeometry(P([[0.185, 0.03], [0.175, 0.17], [0.155, 0.26], [0.1, 0.29], [0, 0.255]]), 36), '#57504a'); part(cyl(0.186, 0.19, 0.055, 36), '#17130f', 0.085);
  },
  c2({ put, soft, limb }) { // running, on one foot
    limb([[0.08, 0.56, 0], [0.09, 0.36, 0.2], [0.09, 0.13, 0.17]], [0.095, 0.085, 0.075], '#5b7fa6'); soft(egg([0.09, 0.065, 0.23], [0.075, 0.065, 0.15]), '#e4dccb'); limb([[-0.08, 0.56, -0.02], [-0.09, 0.33, -0.1], [-0.09, 0.4, -0.38]], [0.095, 0.085, 0.07], '#5b7fa6'); soft(egg([-0.09, 0.35, -0.5], [0.07, 0.145, 0.07]), '#e4dccb');
    soft(melt(0.08, stick([0, 0.62, -0.02], 0.16, [0, 0.9, 0.08], 0.165)), '#e8852a'); put(new THREE.TorusGeometry(0.155, 0.03, 8, 28).rotateX(PI / 2), '#b85f14', [0, 0.56, -0.03], [0.25, 0, 0]); put(box(0.02, 0.3, 0.02), '#fff0d0', [0, 0.77, 0.205], [0.3, 0, 0]);
    limb([[-0.17, 0.93, 0.08], [-0.31, 0.72, 0.12], [-0.22, 0.79, 0.36]], [0.08, 0.072, 0.062], '#e8852a'); soft(egg([-0.2, 0.82, 0.42], [0.055, 0.055, 0.055]), '#f0c8a4'); limb([[0.17, 0.93, 0.06], [0.33, 0.76, -0.1], [0.31, 0.56, 0.02]], [0.08, 0.072, 0.062], '#e8852a'); soft(egg([0.31, 0.51, 0.06], [0.055, 0.055, 0.055]), '#f0c8a4');
    put(cyl(0.014, 0.014, 0.4, 8), '#a8672f', [0.31, 0.48, 0.1], [1.1, 0, 0]); put(new THREE.SphereGeometry(0.035, 12, 8).scale(1, 2, 1), '#2f6fd0', [0.31, 0.385, -0.09], [1.1, 0, 0]);
    const hole = egg([0, 1.14, 0.42], [0.155, 0.185, 0.2]); soft(carve(0.02, melt(0.08, egg([0, 1.15, 0.13], [0.235, 0.25, 0.245]), stick([0, 1.28, 0.04], 0.13, [0, 1.42, -0.12], 0.035), stick([0, 0.95, 0.09], 0.14, [0, 1.05, 0.1], 0.16)), (x, y, z) => -hole(x, y, z)), '#f09a3a', 0.02); soft(egg([0, 1.14, 0.15], [0.165, 0.195, 0.14]), '#040303'); put(new THREE.TorusGeometry(0.152, 0.02, 8, 32).scale(1, 1.2, 1), '#b85f14', [0, 1.14, 0.315]);
    for (const s of [-1, 1]) put(cyl(0.01, 0.01, 0.17, 6), '#fff6e0', [s * 0.06, 0.9, 0.265], [0.15, 0, s * 0.1]);
  },
  c3({ put, soft, limb, both }) {
    both(s => { soft(melt(0.04, stick([s * 0.1, 0.09, 0], 0.08, [s * 0.1, 0.32, 0], 0.09), egg([s * 0.1, 0.065, 0.06], [0.085, 0.065, 0.14])), '#f6cc30'); limb([[s * 0.1, 0.3, 0], [s * 0.09, 0.56, 0]], [0.055, 0.06], '#5a5040'); limb([[s * 0.15, 0.96, 0], [s * 0.23, 0.79, 0.08], [s * 0.045, 0.79 + s * 0.05, 0.24]], [0.075, 0.066, 0.055], '#2c4a6c'); soft(egg([s * 0.02, 0.79 + s * 0.05, 0.26], [0.045, 0.045, 0.05]), '#f0c8a4'); });
    put(new THREE.LatheGeometry([[0.12, 0.27], [0.15, 0.2], [0.24, 0.06], [0.31, -0.06], [0.3, -0.07], [0.1, 0]].map(p => new THREE.Vector2(...p)), 32), '#1f3a58', [0, 0.56, 0]); soft(melt(0.06, egg([0, 0.86, 0], [0.155, 0.16, 0.12]), stick([-0.1, 0.96, 0], 0.075, [0.1, 0.96, 0], 0.075)), '#2c4a6c'); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.235 + (i % 3) * 0.028, y = 0.63 - (i % 3) * 0.05; put(rock(0.017, 0, 0, i), '#ffffff', [Math.sin(a) * r, y, Math.cos(a) * r]); }
    soft(melt(0.04, egg([0, 1.17, -0.01], [0.17, 0.185, 0.165]), ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(k => egg([s * (0.165 + k * 0.006), 1.1 - k * 0.075, -0.03], [0.055 - k * 0.005, 0.05, 0.055 - k * 0.005])))), '#150c08', 0.02); // only hair: nobody ever saw more
    const tilt = 0.34, R = 0.6, P = 8, C = [0, 0.93, 0.05], up = (a, th, r = R) => new THREE.Vector3(Math.sin(th) * Math.sin(a) * r, Math.cos(th) * r, Math.sin(th) * Math.cos(a) * r).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).add(new THREE.Vector3(...C));
    for (let i = 0; i < P; i++) { const g = new THREE.SphereGeometry(R, 8, 14, i / P * PI * 2, PI * 2 / P, 0, 1.36), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = (k % 9) / 8, v = Math.floor(k / 9) / 14, s = 1 - 0.055 * v * Math.sin(u * PI); p.setXYZ(k, p.getX(k) * s, p.getY(k) + 0.07 * v ** 4 * Math.sin(u * PI), p.getZ(k) * s); } g.computeVertexNormals(); put(g, i % 2 ? '#4a0c0c' : '#f0a09a', C, [tilt, 0, 0]);
      const a = i / P * PI * 2; put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.35, 0.7, 1.05, 1.36].map(th => up(a, th, R + 0.004))), 16, 0.011, 6), '#140202'); put(rock(0.024, 1, 0, i), '#140202', up(a, 1.38).toArray()); }
    put(cyl(0.016, 0.022, 0.13, 8), '#140202', up(0, 0, R + 0.05).toArray(), [tilt, 0, 0]); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([up(0, 0, R - 0.02), new THREE.Vector3(0, 0.98, 0.27), new THREE.Vector3(0, 0.66, 0.28)]), 14, 0.016, 8), '#7a3a20'); put(new THREE.TorusGeometry(0.045, 0.017, 8, 16, PI).rotateX(PI), '#7a3a20', [0.045, 0.66, 0.28]);
  },
  c4({ put, soft, limb, both, boot, ribbon }) {
    both(s => { limb([[s * 0.09, 0.5, 0], [s * 0.1, 0.2, 0]], [0.065, 0.06], '#4a4048'); boot(s * 0.1, 0, '#7a4a2c'); }); put(new THREE.LatheGeometry([[0.2, 0.2], [0.27, 0], [0.26, -0.01], [0.1, 0.05]].map(p => new THREE.Vector2(...p)), 30), '#5a4468', [0, 0.42, 0]);
    soft(melt(0.09, wedge([0, 0.9, 0], [0.28, 0.16], [0.21, 0.12], 0.42, 0.07), stick([-0.16, 1.3, 0], 0.095, [0.16, 1.3, 0], 0.095)), '#3f8a5c'); put(box(0.018, 0.75, 0.03), '#1f4a30', [0.01, 0.86, 0.195], [-0.09, 0, 0]); for (const y of [1.02, 0.84, 0.66]) put(cyl(0.022, 0.022, 0.03, 10).rotateX(PI / 2), '#1a2f20', [0.06, y, 0.2 + (1.02 - y) * 0.1]);
    limb([[0.21, 1.3, 0], [0.36, 1.03, -0.02], [0.27, 0.85, 0.15]], [0.09, 0.075, 0.068], '#3f8a5c'); limb([[-0.21, 1.3, 0], [-0.33, 1.03, 0], [-0.36, 0.8, 0.05]], [0.09, 0.075, 0.068], '#3f8a5c'); soft(egg([-0.36, 0.72, 0.06], [0.045, 0.065, 0.05]), '#f0c8a4');
    put(box(0.11, 0.3, 0.4), '#c08a4c', [-0.37, 0.44, 0.06]); for (const z of [-0.12, 0.24]) put(box(0.12, 0.31, 0.035), '#7a4a24', [-0.37, 0.44, z]); put(new THREE.TorusGeometry(0.055, 0.013, 6, 14, PI).rotateY(PI / 2), '#7a4a24', [-0.37, 0.59, 0.06]);
    soft(egg([0, 1.56, 0], [0.14, 0.17, 0.14]), '#7a5a48'); soft(melt(0.05, egg([0, 1.63, -0.015], [0.18, 0.155, 0.175]), egg([0, 1.6, 0.11], [0.15, 0.085, 0.075]), ...[-1, 1].flatMap(s => [stick([s * 0.13, 1.6, 0], 0.075, [s * 0.185, 1.46, 0.03], 0.03), stick([s * 0.07, 1.6, 0.13], 0.05, [s * 0.09, 1.52, 0.165], 0.02)]), stick([0, 1.6, -0.1], 0.1, [0, 1.42, -0.14], 0.07), stick([0.02, 1.6, 0.14], 0.045, [0.01, 1.52, 0.175], 0.02)), '#4a382e', 0.02); // the fringe covers the eyes
    for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) put(new THREE.TorusGeometry(0.155 + (k === 1 ? 0.022 : 0), 0.05, 8, 6, PI / 6 * 1.02).rotateX(PI / 2), (i + k) % 2 ? '#ffffff' : '#6a3fa0', [0, 1.36 + k * 0.066, 0.015], [0.08 * (k - 1), i * PI / 6 + k * 0.2, 0.06 * (1 - k)]);
    ribbon([[-0.08, 1.38, 0.17], [-0.1, 1.2, 0.215], [-0.105, 0.9, 0.235], [-0.11, 0.62, 0.275]], 11, 0.14); ribbon([[0.1, 1.38, -0.15], [0.2, 1.15, -0.23], [0.24, 0.7, -0.3], [0.34, 0.25, -0.36], [0.5, 0.04, -0.3], [0.62, 0.03, 0], [0.5, 0.03, 0.26], [0.36, 0.03, 0.42]], 26, 0.14);
  },
};
/** One of the artists, still in colours. */
export function artist(id) { const m = modeller(); FIGURES[id](m); return m.root; }

// ---------- the room ----------
/** A television picture: the last scene of the film with a sign to press, or nothing yet. */
function screenOf(el) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 432; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; g.fillStyle = '#0d1216'; g.fillRect(0, 0, 768, 432);
  if (el) { const img = new Image(); img.onload = () => { g.drawImage(img, 0, 0, 768, 432); g.fillStyle = '#0009'; g.beginPath(); g.arc(384, 216, 62, 0, 7); g.fill(); g.strokeStyle = '#ffd75e'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#ffd75e'; g.beginPath(); g.moveTo(364, 180); g.lineTo(364, 252); g.lineTo(424, 216); g.fill(); map.needsUpdate = true; }; img.src = `img/films/${el}-7.webp`; }
  else { g.strokeStyle = '#26323a'; g.lineWidth = 5; g.beginPath(); g.moveTo(90, 330); g.lineTo(250, 100); g.moveTo(140, 350); g.lineTo(260, 178); g.stroke(); } // only a reflection of the window
  return new THREE.Mesh(new THREE.PlaneGeometry(2.72, 1.53), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
}
/** A cloth over a picture that nobody may see yet. */
function cloth(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 36, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), low = 0.5 - y / h, side = Math.abs(x) / (w / 2), edge = Math.max(0, side - 0.84) / 0.16; p.setXYZ(i, x * (1 + 0.05 * low) + Math.sin(y * 3) * 0.02, y - low ** 6 * 0.14 * Math.sin(x * 5 + 1), 0.24 - 0.17 * edge ** 2 - 0.16 * Math.max(0, 1 - low * 12) + low * (0.05 * Math.sin(x * 11 + y) + 0.035 * Math.sin(x * 19 - y * 2)) + 0.02 * Math.sin(y * 7 + x * 4)); }
  g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#e9e0cb', roughness: 1, side: THREE.DoubleSide }));
}
/** Builds everything that is special on this floor. h: { masters, save, S (colours), p (Pile), add, touch, plaque, sign, cast } */
export async function buildPainters(museum, h) {
  const { masters, save, S, add, touch, plaque, sign, cast, p } = h, { room, end } = museum, last = masters.length - 1, half = 9;
  masters.forEach((q, i) => {
    const s = i % 2 ? 1 : -1, back = i === last, turn = back ? PI : -s * PI / 2, at = back ? [0, end] : [s * half, 0.4 + (Math.floor(i / 2) + 0.5) * WIDE], [c, d] = [Math.cos(turn), Math.sin(turn)], W = (x, z) => [at[0] + x * c + z * d, at[1] - x * d + z * c];
    const g = new THREE.Group(), b = new Pile(), put = (m, x, y, z, r = 0) => { m.position.set(x, y, z); m.rotation.y = r; g.add(m); return m; }, press = (w, H, D, x, y, z, act) => { const [X, Z] = W(x, z); touch(back ? w : D, H, back ? D : w, X, y, Z, act); }; g.position.set(at[0], 0, at[1]); g.rotation.y = turn; room.add(g);
    const open = metPainter(save, q), gold = '#e6b33f', tone = new THREE.Color(q.look.capColor), pale = '#' + tone.clone().lerp(new THREE.Color(S.wall), 0.55).getHexString();
    b.add(box(6.5, 4.15, 0.06), open ? pale : '#cfc8b8', [0, 2.95, 0.03]); b.add(box(6.6, 0.09, 0.1), open ? gold : '#a89f8c', [0, 5.03, 0.05]); b.add(box(6.6, 0.09, 0.1), open ? gold : '#a89f8c', [0, 0.87, 0.05]);
    // The television
    b.add(box(2.98, 1.79, 0.16), '#1b1f24', [1.5, 2.75, 0.16]); b.add(box(1.1, 0.1, 0.12), '#2c3239', [1.5, 1.8, 0.17]); put(screenOf(open && q.el), 1.5, 2.75, 0.245); const lamp = put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), glow(open ? '#7dff8a' : '#6a2a22', open ? 1 : 0.2)), 2.86, 1.8, 0.24); lamp.scale.z = 0.5;
    if (open) {
      b.add(box(2.36, 3.36, 0.14), gold, [-1.75, 3, 0.1]); b.add(box(2.14, 3.14, 0.16), '#fffaf0', [-1.75, 3, 0.11]); const paper = put(new THREE.Mesh(new THREE.PlaneGeometry(1.98, 2.97), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })), -1.75, 3, 0.2); paper.material.map = picture(portraitOf(q.el)); put(plaque(q.name, 1.9, 0.36), -1.75, 1.1, 0.075); b.add(cyl(0.06, 0.06, 1.4, 8).rotateZ(PI / 2), gold, [-1.75, 4.86, 0.45]); b.add(box(0.05, 0.05, 0.4), gold, [-1.75, 4.88, 0.24]);
      put(sign([[t(q.temple), 0.54, 0.34]], 3, 0.5, { ink: '#2a1a14' }), 1.5, 4.35, 0.075); put(sign([[t('The story of {0}', q.name), 0.54, 0.26]], 3, 0.4, { ink: '#2a1a14' }), 1.5, 1.42, 0.075);
      // The round carpet in front of the television: whoever stands on it sees the film
      b.add(cyl(1.02, 1.02, 0.04, 40), gold, [1.5, 0.02, 1.75]); b.add(cyl(0.93, 0.93, 0.05, 40), q.look.capColor, [1.5, 0.025, 1.75]); const play = put(sign([['▶', 0.54, 0.7]], 1, 1, { ink: '#fff3c8' }), 1.5, 0.062, 1.75); play.rotation.x = -PI / 2;
      press(3, 1.9, 0.5, 1.5, 2.75, 0.2, 'film:' + q.el); press(2.4, 3.4, 0.5, -1.75, 3, 0.2, 'painter:' + q.el); const [x, z] = W(1.5, 1.75); museum.points.push({ act: 'film:' + q.el, x, z, near: 1, away: 1.9 });
    } else {
      b.add(box(2.36, 3.36, 0.12), '#8a7a60', [-1.75, 3, 0.09]); const sheet = put(cloth(2.75, 3.75), -1.75, 2.92, 0.1); sheet.castShadow = true; b.add(cyl(0.025, 0.025, 2.8, 6).rotateZ(PI / 2), '#b9a37a', [-1.75, 4.62, 0.22]); put(sign([['?', 0.56, 0.75]], 0.9, 0.9, { ink: '#a5977c' }), -1.75, 3.1, 0.4);
      // A stepladder, pots of paint, a roller and a loose cable
      const wood = '#b98045'; for (const k of [-1, 1]) { b.add(box(0.07, 2.3, 0.08), wood, [k * 0.3 - 0.1, 1.12, 1.02], [-0.2, 0, -k * 0.05]); b.add(box(0.06, 2.25, 0.06), '#96642f', [k * 0.3 - 0.1, 1.1, 0.56], [0.2, 0, -k * 0.05]); } for (let k = 0; k < 5; k++) b.add(box(0.62 - k * 0.04, 0.05, 0.16), wood, [-0.1, 0.35 + k * 0.42, 1.18 - k * 0.085]); b.add(box(0.5, 0.06, 0.32), wood, [-0.1, 2.26, 0.79]);
      [['#e4573d', 1.15, 0.8], ['#2f8fd0', 1.6, 1.05], ['#ffd23f', 1.95, 0.7]].forEach(([k, x, z]) => { b.add(cyl(0.2, 0.18, 0.36, 16), '#d3d8da', [x, 0.18, z]); b.add(cyl(0.175, 0.175, 0.03, 16), k, [x, 0.36, z]); }); b.add(box(0.75, 0.55, 0.6), '#c99b62', [2.75, 0.28, 0.75], [0, 0.3, 0]); b.add(box(0.12, 0.56, 0.61), '#e2c08a', [2.75, 0.285, 0.75], [0, 0.3, 0]); b.add(cyl(0.02, 0.02, 1.3, 6), '#1b1f24', [1.5, 1.15, 0.12], [0, 0, 0.06]);
      b.add(box(6.3, 0.02, 2.1), '#ddd3bd', [0, 0.012, 1.2]);
      // The barrier
      const z = 2.45; for (const k of [-2.7, 0, 2.7]) { b.add(box(0.1, 1.1, 0.1), '#6b5a48', [k, 0.55, z]); b.add(box(0.5, 0.08, 0.55), '#6b5a48', [k, 0.04, z]); } for (let k = 0; k < 14; k++) b.add(box(0.429, 0.26, 0.07), k % 2 ? '#fff8ea' : '#d8412f', [-2.79 + k * 0.429, 1, z + 0.06]); put(sign([[t('Exhibit in preparation'), 0.53, 0.3]], 3.1, 0.6, { ink: '#4a2a10', paper: '#ffd75e', frame: '#4a2a10' }), 0, 1.48, z + 0.05); b.add(box(3.1, 0.6, 0.05), '#6b5a48', [0, 1.48, z + 0.01]);
      for (let k = -3; k <= 3; k++) museum.solid.push([...W(k * 0.95, z - 0.1), 0.72]); press(6.3, 4.2, 0.4, 0, 2.6, 0.3, 'soon:' + q.el); press(6, 1.5, 0.3, 0, 0.9, z, 'soon:' + q.el); const [x, w] = W(0, z); museum.points.push({ act: 'soon:' + q.el, x, z: w, near: 1.5, away: 3 });
    }
    g.add(b.mesh(null));
  });
  // The four artists back to back around a golden star
  const mid = museum.heart = masters.length > 3 ? roomFor(masters.length) / 2 + 0.4 : 4; p.add(cyl(2.95, 3.05, 0.18, 56), S.trim, [0, 0.09, mid]); p.add(cyl(2.7, 2.8, 0.34, 56), '#f1eadc', [0, 0.3, mid]); p.add(cyl(2.74, 2.74, 0.07, 56), '#e6b33f', [0, 0.47, mid]); p.add(cyl(2.35, 2.4, 0.3, 48), '#fbf6ea', [0, 0.62, mid]);
  p.add(cyl(0.26, 0.34, 3, 20), '#fffaf0', [0, 2.2, mid]); for (const y of [0.85, 3.68]) p.add(cyl(0.42, 0.42, 0.16, 20), '#e6b33f', [0, y, mid]); const top = new THREE.Mesh(star(0.5), glow('#ffd75e', 0.5)); add(top, 0, 4.35, mid); museum.alive.push(k => { top.rotation.y = k * 0.7; }); museum.solid.push([0, mid, 3.35]);
  for (const [i, id] of Object.keys(ARTISTS).entries()) {
    const a = [PI * 0.75, -PI * 0.75, PI * 0.25, -PI * 0.25][i], kind = ['bronze', 'bronze', 'marble', 'gold'][i], [s, c] = [Math.sin(a), Math.cos(a)], root = artist(id), m = new THREE.Mesh(cast(root, kind, () => 1.28), museum.mats[kind]); root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); m.castShadow = m.receiveShadow = !museum.low; add(m, s * 1.45, 0.77, mid + c * 1.45, a);
    add(plaque(t(ARTISTS[id].name), 1.7, 0.27), s * 2.775, 0.305, mid + c * 2.775, a); touch(1.5, 2.8, 1.5, s * 1.5, 1.9, mid + c * 1.5, 'artist:' + id); museum.points.push({ act: 'artist:' + id, x: s * 3.6, z: mid + c * 3.6, near: 1.1, away: 1.9 });
    await new Promise(ok => setTimeout(ok)); if (museum.gone || museum.room !== room) return false;
  }
  return true;
}
