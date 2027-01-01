// The places where the Moki are healed: one fountain for each area, built to suit it.
import * as THREE from 'three';
import { Pile } from '../arenas.js';
import { rock, cone, cyl, box } from '../stadiums.js';

const PI = Math.PI, ring = (n, r, f) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; f(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
/** How far from the middle each fountain stands in the way: city, beach, volcano, forest, mountain. */
export const FOUNTAIN_SIZE = [2.9, 2, 2, 2, 2];

export function buildFountain(i, x, y, z) {
  const g = new THREE.Group(), p = new Pile(), moving = []; g.position.set(x, y, z);
  const pool = (r, h, color, glow = color) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 0.45, roughness: 0.15 })); m.position.y = h; g.add(m); moving.push(t => { m.material.emissiveIntensity = 0.45 + Math.sin(t * 2.4 + i) * 0.15; }); };
  const rim = (r, h, thick, color) => p.add(new THREE.TorusGeometry(r, thick, 6, 28).rotateX(PI / 2), color, [0, h, 0]);
  // Drops that fly from (r0, h0) out to r1, h1, over a crest of height up
  const jets = (n, each, r0, h0, r1, h1, up, color, size = 0.05) => { const mat = new THREE.MeshBasicMaterial({ color }), geo = new THREE.IcosahedronGeometry(size, 0); for (let k = 0; k < n; k++) for (let j = 0; j < each; j++) { const a = k / n * PI * 2, m = new THREE.Mesh(geo, mat); g.add(m); moving.push(t => { const u = (j / each + t * 0.8) % 1, r = r0 + (r1 - r0) * u; m.position.set(Math.cos(a) * r, h0 + (h1 - h0) * u + up * 4 * u * (1 - u), Math.sin(a) * r); }); } };
  if (i === 0) { // the great fountain of Moki City: two basins, a column, a golden star and sixteen jets
    p.add(cyl(2.75, 2.85, 0.5, 28), '#d9cfba', [0, 0.25, 0]); rim(2.65, 0.55, 0.2, '#f6ecd8'); pool(2.5, 0.53, '#58d0f0', '#1f8fc8');
    p.add(cyl(0.45, 0.65, 1.5, 12), '#e6dccb', [0, 1.2, 0]); p.add(cyl(1.35, 0.6, 0.35, 24), '#f6ecd8', [0, 1.95, 0]); rim(1.3, 2.13, 0.1, '#e6b33f'); pool(1.22, 2.15, '#6fdcf5', '#1f8fc8');
    p.add(cyl(0.16, 0.28, 0.9, 10), '#e6dccb', [0, 2.55, 0]); p.add(cyl(0.6, 0.25, 0.2, 18), '#f6ecd8', [0, 3.05, 0]); p.add(rock(0.34, 0, 0, 1), '#ffcf52', [0, 3.55, 0]);
    ring(4, 0.34, (X, Z, a) => p.add(cone(0.12, 0.4, 5), '#ffcf52', [X, 3.55, Z], [PI / 2, 0, a - PI / 2]));
    ring(8, 2.65, (X, Z) => p.add(rock(0.22, 1, 0, 2), '#e6b33f', [X, 0.72, Z]));
    jets(8, 7, 0.4, 3.2, 1.15, 2.2, 0.7, '#cff4ff'); jets(8, 7, 1.35, 2.15, 2.2, 0.6, 0.5, '#bdeeff'); jets(8, 6, 2.5, 0.7, 1.7, 0.55, 0.9, '#e8fbff', 0.045);
  } else if (i === 1) { // the beach: a great open shell on the sand
    p.add(cyl(1.75, 1.95, 0.3, 22), '#f3dfb4', [0, 0.13, 0]); rim(1.6, 0.3, 0.16, '#fff3d6'); pool(1.5, 0.31, '#5fe6d8', '#1fb0a8');
    for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.36; p.add(cone(0.44, 2.1, 5), k % 2 ? '#f2867a' : '#ffb39c', [Math.sin(a) * 1.05, 0.4 + Math.cos(a) * 1.05, -0.8], [PI, 0, a], [1, 1, 0.35]); p.add(rock(0.24, 1, 0, 2), k % 2 ? '#f2867a' : '#ffb39c', [Math.sin(a) * 2.05, 0.4 + Math.cos(a) * 2.05, -0.8], [0, 0, 0], [1, 1, 0.4]); }
    p.add(rock(0.34, 1, 0, 1), '#fffaf0', [0, 0.52, -0.5]);
    ring(9, 1.78, (X, Z, a, k) => p.add(k % 2 ? cone(0.16, 0.36, 6) : rock(0.17, 0, 0.3, k), ['#e99bb5', '#fff3d6', '#f0a92e'][k % 3], [X, 0.3, Z], [k % 2 ? 1.4 : 0, a, 0]));
    jets(5, 8, 0.05, 0.75, 1.05, 0.34, 0.75, '#e8fbff');
  } else if (i === 2) { // the volcano: a hot pool among black rocks, with cracks that glow and steam
    ring(11, 1.6, (X, Z, a, k) => p.add(rock(0.52, 0, 0.4, k), k % 2 ? '#3d3233' : '#54433f', [X, 0.22, Z], [k, k * 2, 0]));
    pool(1.5, 0.26, '#8fe8dc', '#2f9f98');
    const lava = new THREE.MeshBasicMaterial({ color: '#ff7a1e' }); ring(6, 2.05, (X, Z, a, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.13), lava); m.position.set(X, 0.04, Z); m.rotation.y = -a + (k % 2 ? 0.4 : -0.3); g.add(m); });
    for (const [X, Z, s] of [[-1.45, -0.7, 0.8], [-1.15, -1.15, 0.55]]) p.add(cone(s * 0.6, s * 2, 5), '#2f2627', [X, s * 0.9, Z]);
    for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false })); g.add(m); moving.push(t => { const u = (k / 14 + t * 0.22) % 1; m.position.set(Math.cos(k * 2.4) * 0.8 + u * u * 0.8, 0.35 + u * 3.4, Math.sin(k * 2.4) * 0.8); m.scale.setScalar(0.6 + u * 1.8); m.material.opacity = 0.6 * (1 - u) * Math.min(1, u * 5); }); }
  } else if (i === 3) { // the forest: a mossy pool fed by a hollow log, with toadstools and fireflies
    ring(12, 1.6, (X, Z, a, k) => { p.add(rock(0.4, 0, 0.3, k), '#8a8f7c', [X, 0.16, Z]); p.add(rock(0.27, 0, 0.35, k + 3), k % 2 ? '#4f9440' : '#61a549', [X, 0.42, Z], [0, 0, 0], [1, 0.45, 1]); });
    pool(1.5, 0.24, '#6fd8b0', '#1f8f6f');
    p.add(cyl(0.34, 0.42, 1.9, 9), '#6b4a33', [-1.75, 0.95, -0.3]); p.add(cyl(0.22, 0.24, 1.5, 9), '#7c5a3c', [-1.1, 1.55, -0.2], [0, 0, PI / 2 - 0.18]); p.add(cyl(0.3, 0.3, 0.06, 10), '#c9a06a', [-1.75, 1.93, -0.3]);
    for (const [X, Z, s, c] of [[1.75, -0.9, 1, '#e4573d'], [2, -0.3, 0.6, '#e4573d'], [0.9, -1.8, 0.75, '#c78be0']]) { p.add(cyl(0.1 * s, 0.15 * s, 0.8 * s, 8), '#f6ecd8', [X, 0.4 * s, Z]); p.add(cone(0.5 * s, 0.45 * s, 10), c, [X, 0.95 * s, Z]); }
    jets(1, 14, 0, 0, 0, 0, 0, '#d9fff4'); moving.pop(); const drops = g.children.slice(-14); drops.forEach((m, j) => moving.push(t => { const u = (j / 14 + t * 0.9) % 1; m.position.set(-0.38 + u * 0.35, 1.42 - u * u * 1.15, -0.18); }));
    const fly = new THREE.MeshBasicMaterial({ color: '#fff27a' }); for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), fly); g.add(m); moving.push(t => m.position.set(Math.cos(t * 0.4 + k * 0.9) * (1.2 + k % 3 * 0.35), 1.1 + Math.sin(t * 1.3 + k) * 0.45, Math.sin(t * 0.4 + k * 0.9) * (1.2 + k % 3 * 0.35))); }
  } else { // the mountain: ice and snow around a spring that never freezes
    ring(11, 1.6, (X, Z, a, k) => { p.add(rock(0.45, 0, 0.3, k), '#9db4c8', [X, 0.16, Z]); p.add(rock(0.3, 1, 0.2, k + 1), '#ffffff', [X, 0.44, Z], [0, 0, 0], [1, 0.55, 1]); });
    pool(1.5, 0.26, '#bfeeff', '#4fa8d8');
    for (const [X, Z, s, tilt] of [[0, 0, 1.5, 0], [0.36, 0.1, 0.9, -0.4], [-0.34, -0.1, 1.05, 0.35], [0.05, -0.36, 0.8, 0.1]]) { p.add(cyl(0.02, s * 0.2, s, 6), '#d6f4ff', [X, 0.26 + s / 2, Z], [0, 0, tilt]); p.add(cyl(s * 0.2, 0.02, s * 0.25, 6), '#a8def5', [X + Math.sin(tilt) * s * 0.4, 0.3, Z]); }
    jets(6, 6, 0.05, 1.75, 1.1, 0.3, 0.45, '#ffffff', 0.055);
  }
  g.add(p.mesh(null));
  return { g, update(t) { for (const f of moving) f(t); } };
}
