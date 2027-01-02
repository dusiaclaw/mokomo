// The port on the south beach: a pier into the sea and the ticket office. The boat to the new island does not sail yet.
import { spread } from './scale.js';
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { cyl, box } from '../stadiums.js';
import { t } from '../i18n.js';
import { makePerson } from './person.js';
import { sign } from './museum.js';

const PI = Math.PI;
/** The ticket office on the shore. turn: where the window looks, out: where the player stands to talk. */
export const PORT = { at: spread([19.2, 93.5]), turn: -2.75, door: 2.2, out: 3.6 };
/** The pier beside it runs south from the sand: its middle line, both ends, half its width and the height of its planks. */
export const PIER = { x: PORT.at[0] + 4.8, from: PORT.at[1] + 1.5, to: PORT.at[1] + 21.5, half: 1.8, y: 0.85 };
export const onPier = (x, z) => Math.abs(x - PIER.x) < (z > PIER.to - 4 ? PIER.half + 1.4 : PIER.half) && z > PIER.from && z < PIER.to;
/** Where nothing else grows or lies. */
export const nearPort = (x, z) => Math.hypot(x - PORT.at[0], z - PORT.at[1]) < 6 || (Math.abs(x - PIER.x) < 6 && z > PIER.from - 5);

export function buildPort(y) {
  const g = new THREE.Group(), pier = new Pile(), hut = new Pile(), wood = '#b5793f', dark = '#7c4d22', cream = '#fff3d6', blue = '#2f7fb8', red = '#d2503c';
  // The planks, the posts in the water, the wider end with its bollards and a lamp
  const { x, from, to, half, y: top } = PIER, end = to - 4;
  for (let z = from + 0.25, i = 0; z < to; z += 0.5, i++) { const w = z > end ? (half + 1.4) * 2 : half * 2; pier.add(box(w, 0.14, 0.46), i % 2 ? '#c99a5c' : '#bb8b4e', [x, top - 0.08, z]); }
  for (let z = from + 2; z < to; z += 3) for (const s of [-1, 1]) { const dx = s * ((z > end ? half + 1.4 : half) - 0.12); pier.add(cyl(0.14, 0.17, 3.6, 7), dark, [x + dx, top - 1.75, z]); pier.add(cyl(0.17, 0.17, 0.5, 7), wood, [x + dx, top + 0.18, z]); }
  for (const s of [-1, 1]) pier.add(cyl(0.22, 0.28, 0.5, 9), '#33414a', [x + s * 2.4, top + 0.25, to - 0.6]);
  pier.add(cyl(0.07, 0.09, 2.8, 7), '#33414a', [x - 2.7, top + 1.4, to - 3.4]); pier.add(box(0.36, 0.42, 0.36), '#ffd75e', [x - 2.7, top + 2.95, to - 3.4]);
  // The ticket office: a small hut with an open window, a counter and a striped roof
  hut.add(box(3.6, 0.3, 2.9), '#cfc4ae', [0, 0, -0.1]); hut.add(box(3.4, 3, 0.16), cream, [0, 1.6, -1.35]);
  for (const s of [-1, 1]) { hut.add(box(0.16, 3, 2.3), cream, [s * 1.62, 1.6, -0.25]); hut.add(box(0.24, 3, 0.24), blue, [s * 1.62, 1.6, 0.92]); }
  hut.add(box(3.2, 1.05, 0.2), blue, [0, 0.62, 0.9]); hut.add(box(3.5, 0.14, 0.62), wood, [0, 1.2, 1.05]); hut.add(box(3.4, 0.62, 0.2), cream, [0, 2.85, 0.9]);
  hut.add(box(3.9, 0.2, 3), dark, [0, 3.2, -0.15]);
  for (let i = 0; i < 8; i++) hut.add(box(0.48, 0.1, 1), i % 2 ? cream : red, [-1.68 + i * 0.48, 3.02, 1.35], [0.34, 0, 0]);
  hut.add(box(0.7, 0.05, 0.42), '#fff8e8', [0.75, 1.3, 1.08]); hut.add(box(0.28, 0.06, 0.16), red, [0.62, 1.33, 1.1], [0, 0.3, 0]);
  const office = new THREE.Group(); office.position.set(PORT.at[0], y, PORT.at[1]); office.rotation.y = PORT.turn; office.add(hut.mesh(null));
  const plate = sign([[t('Tickets'), 0.52, 0.72]], 2.6, 0.62, { paper: '#fff8e8', frame: '#2f7fb8' }); plate.position.set(0, 3.62, 0.95); office.add(plate);
  const lady = makePerson({ face: 1, height: 5, build: 3, hair: 3, hairColor: 2, skin: 1, shirt: 5, legs: 0, legsColor: 0, cap: 1, capColor: 3 }); lady.root.position.set(0, 0.16, 0.2); office.add(lady.root);
  g.add(pier.mesh(null), office);
  return { g, lady, update(time, dt, d) { lady.update(time, Math.min(dt, 0.05), { wave: d > 3 && d < 11 }); } };
}
