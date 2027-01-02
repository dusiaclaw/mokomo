// The Moki: smooth, painted bodies built from simple shapes, and the code that makes them move.
// Every Mok faces +z in its own space and is roughly 2 units tall.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOKI } from './data.js';
import { repaint } from './paint.js';
import { STORED, SOURCE } from './stored.js';
import { hash, paintKey } from './fingerprint.js';
import { readShapes, pack } from './shapes.js';

const { PI } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = x => x * x * (3 - 2 * x);
const aimed = V(), shift3 = V(), turned = new THREE.Quaternion(); // used again and again by the arms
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

// --- Sculpting: soft shapes that melt into each other, turned into one faceted skin ---
/** A rounded stick from point a (radius ra) to point b (radius rb). */
export const stick = (a, ra, b, rb) => {
  const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, R = Math.max(ra, rb);
  const f = (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.max(0, Math.min(1, (px * d[0] + py * d[1] + pz * d[2]) / l));
    return Math.hypot(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - ra - (rb - ra) * h;
  };
  f.min = a.map((v, i) => Math.min(v, b[i]) - R); f.max = a.map((v, i) => Math.max(v, b[i]) + R);
  return f;
};
/** An egg around point c with a radius for each direction. */
export const egg = (c, r) => {
  const f = (x, y, z) => {
    const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2], k = Math.hypot(px, py, pz);
    return k < 1e-6 ? -Math.min(...r) : k * (k - 1) / Math.hypot(px / r[0], py / r[1], pz / r[2]);
  };
  f.min = c.map((v, i) => v - r[i]); f.max = c.map((v, i) => v + r[i]);
  return f;
};
/** Melts shapes together; soft is how wide the joins are. */
export const melt = (soft, ...shapes) => {
  const f = (x, y, z) => {
    let d = shapes[0](x, y, z);
    for (let i = 1; i < shapes.length; i++) { const e = shapes[i](x, y, z), h = Math.max(soft - Math.abs(d - e), 0) / soft; d = Math.min(d, e) - h * h * soft / 4; }
    return d;
  };
  f.min = [0, 1, 2].map(i => Math.min(...shapes.map(s => s.min[i])) - soft / 2); f.max = [0, 1, 2].map(i => Math.max(...shapes.map(s => s.max[i])) + soft / 2);
  return f;
};
/** A petal or finger: an egg lying in direction a, a little wider towards its end. */
const petal = (a, long, w = 0.029) => {
  const c = Math.cos(a), s = Math.sin(a), e = egg([long * 0.54, 0, 0], [long * 0.48, w, w * 0.72]), m = w + 0.006, f = (x, y, z) => { const u = x * c + y * s, k = 0.8 + 0.3 * u / long; return e(u, (y * c - x * s) / k, z / k); };
  f.min = [Math.min(0, c * long) - m, Math.min(0, s * long) - m, -m]; f.max = [Math.max(0, c * long) + m, Math.max(0, s * long) + m, m]; return f;
};
/** A bent soft rope through points, for tails and limbs without knots; thick(u) is its radius from start (0) to end (1). */
const rope = (points, thick, n = 12) => { const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))), q = Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n).toArray()), s = q.slice(1).map((p, i) => stick(q[i], thick(i / n), p, thick((i + 1) / n))), f = (x, y, z) => { let d = 9; for (const g of s) d = Math.min(d, g(x, y, z)); return d; }; f.min = [0, 1, 2].map(i => Math.min(...s.map(g => g.min[i]))); f.max = [0, 1, 2].map(i => Math.max(...s.map(g => g.max[i]))); return f; };
/** The point where a line from `from` in direction `dir` leaves the shape. */
const skin = (f, from, dir) => {
  const v = V(...from), d = V(...dir).normalize();
  for (let i = 0; i < 60; i++) { const s = f(v.x, v.y, v.z); if (s > -0.001) break; v.addScaledVector(d, Math.max(0.002, -s * 0.7)); }
  return v.toArray();
};
/** Covers a shape with a smooth skin, detailed to about `cell` in size. paint(x, y, z, up) gives the colour at a point; bones(x, y, z), if given, the four bone weights. */
export function sculpt(f, cell, paint, bones) {
  const lo = f.min.map(v => v - cell * 1.5), n = f.max.map((v, i) => Math.ceil((v + cell * 1.5 - lo[i]) / cell) + 1), [nx, ny, nz] = n;
  const id = (i, j, k) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz), at = new Map(), pos = [], nor = [], col = [], tri = [], c = new THREE.Color();
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const e = cell * 0.1, slope = (x, y, z, d) => { const g = [f(x + e, y, z) - d, f(x, y + e, z) - d, f(x, y, z + e) - d], l = Math.hypot(...g) || 1; return g.map(v => v / l); };
  // One corner in every cell that the surface passes through: the middle of its crossings, then pulled exactly onto the surface
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k), first = val[o] < 0;
    if ([1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1].every(s => val[o + s] < 0 === first)) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let q = 0; q < 12; q++) {
      const ax = q >> 2, u = q & 1, w = q >> 1 & 1, p = ax === 0 ? [0, u, w] : ax === 1 ? [u, 0, w] : [u, w, 0], g = p.slice(); g[ax] = 1;
      const a = val[id(i + p[0], j + p[1], k + p[2])], b = val[id(i + g[0], j + g[1], k + g[2])];
      if (a < 0 === b < 0) continue;
      p[ax] = a / (a - b); sx += p[0]; sy += p[1]; sz += p[2]; m++;
    }
    const p = [lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell];
    for (let q = 0; q < 2; q++) { const d = f(...p), g = slope(...p, d), s = Math.max(-cell / 2, Math.min(cell / 2, d)); g.forEach((v, x) => { p[x] -= v * s; }); }
    const g = slope(...p, f(...p));
    at.set(o, pos.length / 3); pos.push(...p); nor.push(...g); c.set(paint(...p, g[1])); col.push(c.r, c.g, c.b);
  }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let ax = 0; ax < 3; ax++) {
    const o = id(i, j, k), a = val[o] < 0, b = val[o + step[ax]] < 0;
    if (a === b) continue;
    const s = step[(ax + 1) % 3], t = step[(ax + 2) % 3], q = [at.get(o - s - t), at.get(o - t), at.get(o), at.get(o - s)];
    if (b) q.reverse();
    tri.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(tri);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (bones) {
    const ids = [], w = [];
    for (let i = 0; i < pos.length; i += 3) { const l = bones(pos[i], pos[i + 1], pos[i + 2]).map((v, k) => [v, k]).sort((x, y) => y[0] - x[0]).slice(0, 4), sum = l.reduce((s, x) => s + x[0], 0); l.forEach(([v, k]) => { ids.push(k); w.push(v / sum); }); }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
  }
  return g;
}
/** Paints an existing smooth shape. */
function tint(geo, paint) {
  const p = geo.attributes.position, n = geo.attributes.normal, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.set(paint(p.getX(i), p.getY(i), p.getZ(i), n.getY(i))); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
/** Paints round patches with crisp edges on a sculpted skin: every triangle is cut along the balls [x, y, z, radius]. outside and inside are the two paints, bones as in sculpt. */
function cutOut(geo, balls, outside, inside, bones) {
  const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index.array, pos = [], nor = [], col = [], tri = [], seen = new Map(), c = new THREE.Color();
  const corner = i => ({ key: String(i), p: [p.getX(i), p.getY(i), p.getZ(i)], n: [n.getX(i), n.getY(i), n.getZ(i)] });
  const between = (a, b, k, ball) => { const [u, v, t] = a.key < b.key ? [a, b, k] : [b, a, 1 - k]; return { key: `${u.key}_${v.key}_${ball}`, p: u.p.map((x, i) => x + (v.p[i] - x) * t), n: V(...u.n.map((x, i) => x + (v.n[i] - x) * t)).normalize().toArray() }; };
  const put = (list, patch) => tri.push(...list.map(q => { const key = q.key + (patch ? 'p' : ''); if (!seen.has(key)) { seen.set(key, pos.length / 3); pos.push(...q.p); nor.push(...q.n); c.set((patch ? inside : outside)(...q.p, q.n[1])); col.push(c.r, c.g, c.b); } return seen.get(key); }));
  for (let i = 0; i < ix.length; i += 3) {
    const t = [corner(ix[i]), corner(ix[i + 1]), corner(ix[i + 2])]; let done = false;
    for (let b = 0; b < balls.length && !done; b++) {
      const [x, y, z, q] = balls[b], d = t.map(o => Math.hypot(o.p[0] - x, o.p[1] - y, o.p[2] - z) - q), inn = d.filter(v => v < 0).length; if (!inn) continue;
      done = true; if (inn === 3) { put(t, true); continue; }
      const o = d.findIndex(v => (v < 0) === (inn === 1)), [A, B, C] = [0, 1, 2].map(k => t[(o + k) % 3]), [da, db, dc] = [0, 1, 2].map(k => d[(o + k) % 3]), P = between(A, B, da / (da - db), b), Q = between(A, C, da / (da - dc), b); // A is alone on its side
      put([A, P, Q], inn === 1); put([P, B, C], inn !== 1); put([P, C, Q], inn !== 1);
    }
    if (!done) put(t, false);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(tri);
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  if (bones) { const w = []; for (let i = 0; i < pos.length; i += 3) w.push(...bones(pos[i], pos[i + 1], pos[i + 2])); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(w.map((_, i) => i % 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); }
  return g;
}
/** An upright shape made of flat rings, for bodies, heads and hats with crisp stripes. Each key is [x, y, half width, half depth, z] from bottom to top; a width of 0 closes the end. paint(x, y, z) gives the colour. */
export function spun(keys, n, sides, paint) {
  const line = i => new THREE.CatmullRomCurve3(keys.map(i), false, 'catmullrom', 0.5), mid = line(k => V(k[0], k[1], k[4] || 0)), wide = line(k => V(k[2], k[3], 0));
  const at = (u, a) => { const c = mid.getPoint(u), w = wide.getPoint(u); return V(c.x + Math.sin(a) * Math.max(0, w.x), c.y, c.z + Math.cos(a) * Math.max(0, w.y)); }, pos = [], nor = [], tri = [], e = 0.0015;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) {
    const a = j / sides * PI * 2, u = i / n, v = Math.max(e, Math.min(1 - e, u)); // the slope of a closed end is taken just beside it
    pos.push(...at(u, a).toArray()); nor.push(...at(v, a + 0.01).sub(at(v, a - 0.01)).cross(at(v + e, a).sub(at(v - e, a))).normalize().toArray());
    if (i < n && j < sides) { const o = i * (sides + 1) + j, q = o + sides + 1; tri.push(o, o + 1, q + 1, o, q + 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(tri);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return tint(g, paint);
}
/** Triangles with a colour per corner, shaded smoothly except over sharp edges. */
function painted(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return toCreasedNormals(g, 0.9);
}
/** Mixes two colours. */
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k)));
/** A thin sheet with two sides. at(u, v) gives a point, thick(u, v) its thickness, paint(u, v) its colour; nu and nv are the number of steps. */
function sheet(at, nu, nv, thick, paint) {
  const pos = [], col = [], c = new THREE.Color(), P = [], N = [], a = V(), b = V(), e = 0.002;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, p = V(...at(u, v));
    a.set(...at(Math.min(1, u + e), v)).sub(V(...at(Math.max(0, u - e), v))); b.set(...at(u, Math.min(1, v + e))).sub(V(...at(u, Math.max(0, v - e))));
    P.push(p); N.push(a.clone().cross(b).normalize().multiplyScalar(thick(u, v) / 2));
  }
  const k = (i, j) => i * (nv + 1) + j, put = (i, j, side) => { const q = k(i, j), p = P[q], n = N[q]; pos.push(p.x + n.x * side, p.y + n.y * side, p.z + n.z * side); c.set(paint(i / nu, j / nv)); col.push(c.r, c.g, c.b); };
  const quad = (...q) => { for (const x of [0, 1, 2, 0, 2, 3]) put(...q[x]); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { quad([i, j, 1], [i + 1, j, 1], [i + 1, j + 1, 1], [i, j + 1, 1]); quad([i, j, -1], [i, j + 1, -1], [i + 1, j + 1, -1], [i + 1, j, -1]); }
  for (let i = 0; i < nu; i++) { quad([i, 0, -1], [i + 1, 0, -1], [i + 1, 0, 1], [i, 0, 1]); quad([i, nv, 1], [i + 1, nv, 1], [i + 1, nv, -1], [i, nv, -1]); }
  for (let j = 0; j < nv; j++) { quad([0, j, 1], [0, j + 1, 1], [0, j + 1, -1], [0, j, -1]); quad([nu, j, -1], [nu, j + 1, -1], [nu, j + 1, 1], [nu, j, 1]); }
  return painted(pos, col);
}
/** A pleated fan with finger-shaped ends, from angle a0 to a1. cup bends it, straight gives it a straight end instead of a round one. paint(u, v, w): u across, v from root to tip, w is 0 in a fold and 1 on top of a finger. */
const pleats = (R, a0, a1, fingers, { thick = 0.03, pleat = 0.035, cup = 0, deep = 0.12, straight = 0, paint }) => {
  const w = u => Math.abs(Math.sin(u * fingers * PI)), out = v => 0.05 + 0.95 * (1 - (1 - v) ** 1.6);
  return sheet((u, v) => {
    const a = a0 + (a1 - a0) * u, r = out(v), q = (u - 0.5) * 2, len = R * r / (straight ? Math.cos((u - 0.5) * (a1 - a0)) : 1) * (1 - deep * r ** 8 * (1 - Math.sqrt(1 - (1 - w(u)) ** 2)));
    return [Math.cos(a) * len, Math.sin(a) * len, pleat * r * (w(u) - 0.5) + cup * r * q * q];
  }, fingers * 8, 9, (u, v) => thick * (1 - 0.55 * v) * (0.35 + 0.65 * w(u)), (u, v) => paint(u, out(v), w(u)));
};
/** Rounds off the end of a tube: use as thick = u => blunt(u) * radius. */
const blunt = (u, at = 0.93) => u < at ? 1 : Math.sqrt(Math.max(0, 1 - ((u - at) / (1 - at)) ** 2));

/** One small picture with everything the painted skins need, repeating without seams: red = little scales, green = crayon strokes, blue = spots. */
let skinMap;
function skinTexture() {
  if (skinMap) return skinMap;
  const S = 256, data = new Uint8Array(S * S * 4), rnd = (x, y, k) => { const h = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); };
  const cells = (x, y, n, k) => { // distance to the nearest and the second nearest dot, and which dot it is
    const gx = Math.floor(x * n), gy = Math.floor(y * n); let a = 9, b = 9, who = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const cx = (gx + i + n) % n, cy = (gy + j + n) % n, d = Math.hypot(gx + i + 0.15 + 0.7 * rnd(cx, cy, k) - x * n, gy + j + 0.15 + 0.7 * rnd(cx, cy, k + 1) - y * n);
      if (d < a) { b = a; a = d; who = rnd(cx, cy, k + 2); } else if (d < b) b = d;
    }
    return [a, b, who];
  };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i / S, y = j / S, [a, b, tone] = cells(x, y, 16, 1), [s, , big] = cells(x, y, 5, 7), o = (j * S + i) * 4;
    const line = (x * 2 + y) % 1; // strokes run at a slant, like on paper
    let c = 0; for (const [n, k] of [[32, 3], [64, 4]]) { const t = line * n, q = Math.floor(t), f = t - q; c += (rnd(q % n, 0, k) * (1 - f) + rnd((q + 1) % n, 0, k) * f) / 2; }
    data[o] = 255 * Math.min(1, (b - a) * 2.6) * (0.8 + 0.2 * tone); data[o + 1] = 255 * c;
    data[o + 2] = 255 * Math.max(0, Math.min(1, ((0.12 + 0.26 * big) - s) * 14 + 0.5)) * (big > 0.3 ? 1 : 0); data[o + 3] = 255;
  }
  skinMap = new THREE.DataTexture(data, S, S); skinMap.wrapS = skinMap.wrapT = THREE.RepeatWrapping;
  skinMap.minFilter = THREE.LinearMipmapLinearFilter; skinMap.magFilter = THREE.LinearFilter; skinMap.generateMipmaps = true; skinMap.anisotropy = 4; skinMap.needsUpdate = true;
  return skinMap;
}
/** Lets a material show painted details that stick to the body: size of the scales, and how strong scales, relief, crayon strokes and spots are. */
function paintSkin(m, { size = 1, scales = 0.3, relief = 0.012, crayon = 0.15, spots = 0 }) {
  const n = v => v.toFixed(4);
  m.customProgramCacheKey = () => 'skin' + [size, scales, relief, crayon, spots];
  m.onBeforeCompile = s => {
    s.uniforms.skinMap = { value: skinTexture() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSkinP; varying vec3 vSkinN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkinP = position; vSkinN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D skinMap; varying vec3 vSkinP; varying vec3 vSkinN;
      vec3 skinAt(float k, vec3 w) { vec3 p = vSkinP * k; return texture2D(skinMap, p.zy).rgb * w.x + texture2D(skinMap, p.xz).rgb * w.y + texture2D(skinMap, p.xy).rgb * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 skinW = pow(abs(normalize(vSkinN)), vec3(5.0)); skinW /= skinW.x + skinW.y + skinW.z;
      vec3 skinA = skinAt(${n(size)}, skinW), skinB = skinAt(${n(0.62)}, skinW);
      diffuseColor.rgb *= 1.0 + ${n(scales)} * (skinA.r - 0.75) + ${n(crayon)} * (skinB.g - 0.5) * 2.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.56, 0.7), ${n(spots)} * skinB.b * smoothstep(-0.1, 0.45, normalize(vSkinN).y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float h = skinA.r * ${n(relief)}; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
        float d = dot(px, r1) * faceDirection; normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
  };
}
/** Sculpted parts are made once and then reused, because they take a moment on a phone. Mostly they are not even made, but come from a file: see preload() at the end. */
let used = null; // the names of all parts asked for, while the files are being made
const made = {}, once = (name, make) => { used?.add(name); if (!made[name]) { made[name] = make(); for (const g of [made[name]].flat()) g.name = name; } return made[name]; }; // the name also finds the part in js/parts.js

/** A piece of thin cloth that moves: at(u, v, time, lift) gives a point, paint(u, v) its colour. */
function cloth3d(r, parent, nu, nv, at, paint, extra) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array((nu + 1) * (nv + 1) * 3), col = [], tri = [], c = new THREE.Color();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { c.set(paint(i / nu, j / nv)); col.push(c.r, c.g, c.b); const o = i * (nv + 1) + j, q = o + nv + 1; if (i < nu && j < nv) tri.push(o, q, q + 1, o, q + 1, o + 1); }
  geo.setIndex(tri); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const move = (k, lift) => { let o = 0; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = at(i / nu, j / nv, k, lift); pos[o++] = p[0]; pos[o++] = p[1]; pos[o++] = p[2]; } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  move(0, 0); r.ticks.push(move);
  const m = r.add(parent, geo, '#ffffff', [], [], [1, 1, 1], 0, extra); m.frustumCulled = false; return m;
}
/** A small picture of a bright sky over dark ground: metal parts mirror it. */
let skyMap;
function metalSky() {
  if (skyMap) return skyMap;
  const W = 64, H = 32, d = new Uint8Array(W * H * 4), c = new THREE.Color();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const y = j / (H - 1), lamp = Math.max(0, 1 - Math.hypot((i % 32 - 12) / 5, (y - 0.74) * 9)), o = (j * W + i) * 4;
    c.set(y < 0.48 ? '#4c4a50' : '#9fb6cf').lerp(new THREE.Color(y < 0.48 ? '#17181d' : '#f4f8fc'), y < 0.48 ? 1 - y * 2 : (y - 0.48) * 1.6).lerp(new THREE.Color('#ffffff'), lamp);
    d.set([c.r * 255, c.g * 255, c.b * 255, 255], o);
  }
  skyMap = new THREE.DataTexture(d, W, H); skyMap.mapping = THREE.EquirectangularReflectionMapping; skyMap.magFilter = skyMap.minFilter = THREE.LinearFilter; skyMap.needsUpdate = true;
  return skyMap;
}

/** A mouth that changes shape: two lips, with teeth and a tongue behind them. on(x, y) gives a point of the face, half is half its width; cat makes the upper lip hang down in two bows. Returns a function that takes the mood. */
function lips(r, parent, on, half, color, { teeth = '#ffffff', gap = 0, tongue = '#ef7f8d', dark = '#3a0d16', deep = 1, fat = 1, cat = 0 } = {}) {
  const N = 28, M = 6, S = 8, L = N * 2, inside = new THREE.BufferGeometry(), rim = new THREE.BufferGeometry(), a = new Float32Array((N + 1) * (M + 1) * 3), b = new Float32Array(L * S * 3), col = [], ti = [], tr = [], c = new THREE.Color();
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const x = i / N * 2 - 1; c.set(j < (gap ? 3 : 2) && Math.abs(x) < 0.86 && Math.abs(x) >= gap ? teeth : j > (gap ? 2 : 3) && Math.abs(x) < 0.55 ? tongue : dark); col.push(c.r, c.g, c.b);
    if (i < N && j < M) { const o = i * (M + 1) + j, q = o + M + 1; ti.push(o, o + 1, q + 1, o, q + 1, q); }
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) { const o = i * S + j, p = i * S + (j + 1) % S, q = (i + 1) % L * S + j, w = (i + 1) % L * S + (j + 1) % S; tr.push(o, p, w, o, w, q); }
  inside.setIndex(ti); inside.setAttribute('position', new THREE.BufferAttribute(a, 3)); inside.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  rim.setIndex(tr); rim.setAttribute('position', new THREE.BufferAttribute(b, 3));
  for (const [g, tone, extra] of [[inside, '#ffffff', { vertexColors: true }], [rim, color, {}]]) r.add(parent, g, tone, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.45, ...extra }).frustumCulled = false;
  return f => {
    const w = half * f.wide, edge = (x, up) => { const h = f.open * 0.13 * deep * Math.max(0, 1 - x * x) ** 0.55, y = f.corner * 0.085 * (x * x - 0.4) + f.skew * 0.035 * x; const pad = cat && cat * Math.sin(Math.abs(x) * PI); return [w * x, y + (up ? h * (cat ? 0.1 : 0.5) - pad : -h * (cat ? 1.6 : 1.3) - pad * Math.max(0, 1 - f.open * 2))]; };
    let o = 0;
    for (let i = 0; i <= N; i++) { const x = i / N * 2 - 1, u = edge(x, true), l = edge(x, false); for (let j = 0; j <= M; j++) { const p = on(u[0], u[1] + (l[1] - u[1]) * j / M); a[o++] = p[0]; a[o++] = p[1]; a[o++] = p[2] + 0.006; } }
    const path = i => { const k = (i + L) % L; return k <= N ? edge(k / N * 2 - 1, true) : edge(1 - (k - N) / N * 2, false); }; o = 0;
    for (let i = 0; i < L; i++) {
      const p = path(i), q = path(i + 1), z = path(i - 1), x = Math.abs(p[0] / w), t = 0.025 * fat * (1 - 0.35 * x * x), tx = q[0] - z[0], ty = q[1] - z[1], l = Math.hypot(tx, ty), nx = l > 1e-5 ? -ty / l : i ? 1 : -1, ny = l > 1e-5 ? tx / l : 0, m = on(p[0], p[1]);
      for (let j = 0; j < S; j++) { const e = j / S * PI * 2, d = Math.cos(e) * t; b[o++] = m[0] + nx * d; b[o++] = m[1] + ny * d; b[o++] = m[2] + 0.008 + Math.sin(e) * t; }
    }
    for (const g of [inside, rim]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
  };
}
/** Faces. cross: angry eyebrows (below 0: worried or friendly), up: raised eyebrows, open: mouth, corner: corners of the mouth up or down, skew: smile on one side, wide: width of the mouth. */
const MOODS = {
  roll: { cross: 1.6, up: 0, open: 0.4, corner: -0.3, skew: 0, wide: 0.95 },
  smirk: { cross: 0.45, up: 0, open: 0, corner: 0.55, skew: 1, wide: 1 }, calm: { cross: -0.35, up: 0.3, open: 0, corner: 0.05, skew: 0, wide: 0.72 }, happy: { cross: -0.9, up: 0.9, open: 0.4, corner: 1.1, skew: 0, wide: 0.95 },
  grumpy: { cross: 1.4, up: 0, open: 0, corner: -0.85, skew: 0.2, wide: 0.75 }, surprised: { cross: -1.1, up: 1.3, open: 0.6, corner: 0, skew: 0, wide: 0.36 },
  cast: { cross: 1.3, up: 0, open: 0.1, corner: 0.1, skew: 0, wide: 0.8 }, lunge: { cross: 1.6, up: 0, open: 0.4, corner: -0.3, skew: 0, wide: 0.95 }, hit: { cross: -2, up: 0.9, open: 0.55, corner: -1.2, skew: 0.4, wide: 0.7 },
  faint: { cross: -2.1, up: 0.2, open: 0.15, corner: -1.1, skew: 0, wide: 0.6 }, dodge: { cross: -1.1, up: 1.3, open: 0.6, corner: 0, skew: 0, wide: 0.4 }, toot: { cross: 1.1, up: 0.5, open: 0, corner: 0.7, skew: 0.6, wide: 0.9 }, crumble: { cross: -1.4, up: 1.2, open: 0.7, corner: 0, skew: 0, wide: 0.5 }, aura: { cross: -0.7, up: 1.1, open: 0.6, corner: 1, skew: 0, wide: 1 }, win: { cross: -0.9, up: 1.2, open: 0.6, corner: 1.2, skew: 0, wide: 1.05 },
};

// --- Helpers for the horses (kelan, deneliks), the brick tower (karan) and the dough Moki (komet, kotem) ---
/** Cuts one shape with another; soft rounds the edge. */
export const carve = (soft, a, b) => { const f = (x, y, z) => { const p = a(x, y, z), q = b(x, y, z), h = Math.max(soft - Math.abs(p - q), 0) / soft; return Math.max(p, q) + h * h * soft / 4; }; f.min = a.min; f.max = a.max; return f; };
/** A box that gets narrower upwards: hx and hz are [bottom, top] half widths, hy half the height, round its edges. */
export const wedge = ([cx, cy, cz], hx, hz, hy, round) => {
  const f = (x, y, z) => { const k = Math.max(0, Math.min(1, (y - cy + hy) / hy / 2)), d = [Math.abs(x - cx) - hx[0] - (hx[1] - hx[0]) * k + round, Math.abs(y - cy) - hy + round, Math.abs(z - cz) - hz[0] - (hz[1] - hz[0]) * k + round]; return Math.hypot(...d.map(v => Math.max(v, 0))) + Math.min(Math.max(...d), 0) - round; };
  const X = Math.max(...hx), Z = Math.max(...hz); f.min = [cx - X, cy - hy, cz - Z]; f.max = [cx + X, cy + hy, cz + Z]; return f;
};
/** A brick with rounded edges and slightly uneven faces. */
const brick = (w, h, d, round, seed = 1) => {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = V();
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)].map((q, k) => Math.abs(q) > 0.4 ? Math.sign(q) * half[k] : Math.sign(q) * (half[k] - round)), inner = at.map((q, k) => Math.max(round - half[k], Math.min(half[k] - round, q)));
    v.set(...at.map((q, k) => q - inner[k])).normalize(); n.setXYZ(i, v.x, v.y, v.z); const bump = round * (1 + 0.22 * Math.sin(at[0] * 31 + at[1] * 47 + at[2] * 29 + seed * 2.3)); p.setXYZ(i, inner[0] + v.x * bump, inner[1] + v.y * bump, inner[2] + v.z * bump);
  }
  return g;
};
const COAT = { flatShading: false, vertexColors: true, roughness: 0.55, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.16, spots: 0 } };
const painted3 = (r, parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, COAT);
const horseLegs = (s, ...legs) => legs.flatMap(([a, ra, k, rk, f, rf]) => { const m = p => [s * p[0], p[1], p[2]]; return [stick(m(a), ra, m(k), rk), stick(m(k), rk, m(f), rf)]; });
/** The skin of a horse with bones for its heads, tail and four legs, and its hooves. turn(x, y, z) gives the weight of every head; hips: front and back joint; low: where the legs begin. */
function steed(r, id, whole, cell, necks, turn, hips, tailAt, low) {
  const b = r.joint(r.body, 0, 0, 0), geo = once(id + '-skin', () => sculpt(whole, cell, (x, y, z, up) => up > 0 ? mix('#ab6231', '#c98650', up * 0.8) : mix('#ab6231', '#74401f', -up * 0.8), (x, y, z) => {
    const h = turn(x, y, z), l = ease(span(-y, -low, -low + 0.26)) * ease(span(Math.abs(z), 0.06, 0.24)) * ease(span(Math.abs(x), 0.0, 0.1)) * (h.some(v => v > 0) ? 0 : 1), i = (z > 0 ? 0 : 2) + (x < 0 ? 0 : 1), legs = [0, 0, 0, 0]; legs[i] = l;
    return [Math.max(0, 1 - h.reduce((p, q) => p + q, 0) - l), ...h, ...legs];
  }));
  const bone = (parent, [x, y, z], list) => { const j = new THREE.Bone(); j.position.set(x, y, z); parent.add(j); list?.push(j); return j; };
  const root = bone(b, [0, 0, 0]), heads = necks.map(p => bone(root, p)), legs = hips.flatMap(([x, y, z]) => [-1, 1].map(s => bone(root, [s * x, y, z], r.legs)));
  const mesh = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0, COAT)); mesh.castShadow = true; mesh.frustumCulled = false; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton([root, ...heads, ...legs]));
  // Hooves sit where the lowest part of each leg ends
  const hoof = once(id + '-hoof', () => spun([[0, 0, 0, 0], [0, 0.002, 0.07, 0.08, 0.012], [0, 0.01, 0.096, 0.112, 0.014], [0, 0.07, 0.088, 0.1, 0.008], [0, 0.135, 0.076, 0.082, 0], [0, 0.15, 0.06, 0.066, 0], [0, 0.152, 0, 0, 0]], 20, 24, (x, y) => mix('#1b1b1e', '#3a393d', y / 0.14)));
  const k = id === 'kelan' ? 1 : 0.86, ends = id === 'kelan' ? [[0.2, 0.46], [0.2, -0.38]] : [[0.175, 0.41], [0.175, -0.35]];
  legs.forEach((l, i) => { const [x, z] = ends[i >> 1], s = i % 2 ? 1 : -1; r.add(l, hoof, '#ffffff', [s * x - l.position.x, -l.position.y, z - l.position.z], [], [k, k, k], 0, { flatShading: false, vertexColors: true, roughness: 0.4 }); });
  return { b, heads, tail: r.joint(b, ...tailAt, r.tail) };
}
/** Eyes at the sides, ears, nostrils and a mouth line for a horse's head. p is the joint of the head, x the middle of the head. */
function horseFace(r, head, whole, p, { eye: [ex, ey, ez, er], snout, ear: [ax, ay, az, aw, al, lean = 0.25], x, name }) {
  const at = q => q.map((v, i) => v - p[i]), dark = { flatShading: false, roughness: 0.5 };
  for (const s of [-1, 1]) {
    r.livelyEye(head, ...at([x + s * (ex - er * 0.42), ey, ez]), er, ['#3a2a22', '#120d0b'], '#a55f30', s * 0.95, -s * 0.55);
    const e = r.joint(head, ...at([x + s * ax, ay, az])); e.rotation.set(-0.12, s * 0.35, -s * lean);
    painted3(r, e, once(name + '-ear', () => tint(tube([[0, -0.05, 0], [0, al * 0.4, 0], [0, al, 0]], u => aw * (0.75 + 1.5 * u * (1 - u)) * Math.sqrt(1 - u ** 3 * 0.995), 16, 16).scale(1.15, 1, 0.75), (px, y, z) => z > 0.012 && y > 0.02 && y < al * 0.85 && Math.abs(px) < aw * 0.7 ? '#8a4520' : mix('#ab6231', '#c27a45', y / al))));
    r.add(head, new THREE.SphereGeometry(1, 14, 10), '#4a2412', at(skin(whole, snout, [s * 0.45, -0.05, 0.9])), [0, s * 0.45, s * 0.3], [0.021, 0.03, 0.014], 0, dark);
    // half a mouth: from under the nose round to the side
    r.add(head, tube([0.02, 0.35, 0.75, 1.1, 1.35].map((a, i) => at(skin(whole, snout, [s * Math.sin(a), -0.66 + i * 0.02 + (i === 4 ? 0.12 : 0), Math.cos(a)]))), u => 0.0085 * blunt(u, 0.8), 22, 8), '#4a2412', [], [], [1, 1, 1], 0, dark);
  }
  const m = r.joint(head, ...at(skin(whole, snout, [0, -0.66, 0.85])), r.mouths); r.add(m, new THREE.SphereGeometry(1, 18, 12), '#43131a', [], [0.65, 0, 0], [0.058, 0.042, 0.026], 0, dark); r.add(m, new THREE.SphereGeometry(1, 14, 10), '#e2707c', [0, -0.014, 0.01], [0.65, 0, 0], [0.034, 0.017, 0.017], 0, dark);
}
const plum = u => mix('#5a2347', '#93527c', u), lock = (pts, R) => tint(tube(pts, u => R * (0.75 + 0.6 * u * (1 - u) * 2) * Math.sqrt(Math.max(0.0004, 1 - u ** 2.2)), 9, 7), () => '#ffffff');
/** Pointed locks along the crest of the neck, plus a fringe that ends at the given points. */
function mane(crest, n, long, R, fringe) {
  const c = new THREE.CatmullRomCurve3(crest.map(q => V(...q))), list = [], paint = (g, a) => tint(g, (x, y, z, up) => plum(0.35 + a + up * 0.4));
  for (let i = 0; i < n; i++) for (const s of [-1, 0, 1]) {
    const u = (i + (s ? 0.5 : 0)) / n, q = c.getPointAt(Math.min(1, u)), t = c.getTangentAt(Math.min(1, u)), out = V(0, -t.z, t.y).multiplyScalar(-1); if (out.z > 0 && out.y < 0) out.negate(); if (out.y < 0 && out.z > 0) out.negate();
    const l = long * (s ? 0.85 : 1) * (0.9 + 0.2 * Math.sin(i * 2.3 + s)), step = (a, d, w) => q.clone().addScaledVector(t, a * l).addScaledVector(out, d * l).add(V(s * w, 0, 0)).toArray();
    list.push(paint(lock([step(-0.15, -0.2, 0.02), step(0.2, 0.16, 0.05), step(0.65, 0.26, 0.075), step(1.05, 0.34, 0.07)], R), s ? 0 : 0.15));
  }
  const top = V(...crest[0]); fringe.forEach((e, i) => { const q = V(...e), m = top.clone().lerp(q, 0.5).add(V(0, 0.05, 0.05)); list.push(paint(lock([top.clone().add(V((e[0] - top.x) * 0.25, 0, -0.06)).toArray(), m.toArray(), e], R * 0.85), i % 2 * 0.15)); });
  return mergeGeometries(list);
}
/** A heavy tail of five strands; the middle one is the longest. */
const horseTail = (pts, R, wide) => mergeGeometries([-1, -0.5, 0, 0.5, 1].map((s, i) => {
  const short = 1 - Math.abs(s) * 0.12 - (i % 2) * 0.05, end = pts.length - 1;
  return tint(tube(pts.map(([x, y, z], j) => [x + s * wide * Math.min(1, j * 0.55 + 0.25), y * (j === end ? short : 1), z + (j ? Math.abs(s) * 0.035 : 0)]), u => R * (0.7 + 0.45 * Math.sin(Math.min(1, u * 1.25) * PI)) * Math.sqrt(Math.max(0.0004, 1 - u ** 6)) * (1 - 0.45 * u ** 3), 26, 10), (x, y, z, up) => plum(0.42 + up * 0.35 + (i % 2 ? -0.14 : 0.1)));
}));
/** A blunt wooden blade, pointing up. */
const bladeUp = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w * 0.7, 0).lineTo(-w, h * 0.72).lineTo(0, h).lineTo(w, h * 0.72).lineTo(w * 0.7, 0).lineTo(-w * 0.7, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelSize: 0.007, bevelThickness: 0.01, bevelSegments: 2 }).translate(0, 0, -0.004); };

const doughCoat = (base, light, dark) => (x, y, z, up) => { const k = 0.5 + 0.5 * Math.sin(x * 6.3 + Math.sin(y * 5.1) * 1.6 + z * 4.2), c = mix(base, light, k * 0.35); return up > 0 ? c.lerp(new THREE.Color(light), up * 0.55) : c.lerp(new THREE.Color(dark), -up * 0.6); };
const dough = r => (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, { flatShading: false, vertexColors: true, roughness: 0.62, skin: { size: 1.3, scales: 0, relief: 0, crayon: 0.1, spots: 0 } });
/** Short arms with three fingers and a thumb, and legs with round feet. */
function doughLimbs(r, put, shade, id, { arm, reach, leg: [lx, ly, lz], thick }) {
  const t = thick, hand = -reach - 0.02;
  const a = once(id + '-arm', () => sculpt(melt(0.05, stick([-0.04, 0.03, 0], 0.095 * t, [0.05, -reach * 0.5, 0], 0.08 * t), stick([0.05, -reach * 0.5, 0], 0.08 * t, [0.03, hand, 0.02], 0.068 * t), egg([0.025, hand - 0.03, 0.02], [0.07, 0.08, 0.085]), ...[-0.05, 0.005, 0.06].map(z => stick([0.02, hand - 0.06, z + 0.015], 0.032, [-0.005, hand - 0.135, z * 1.15 + 0.02], 0.028)), stick([0, hand, 0.08], 0.03, [-0.05, hand - 0.06, 0.11], 0.026)), 0.026, shade));
  const l = once(id + '-leg', () => { const w = melt(0.07, stick([0, 0.05, 0], 0.13 * t, [0, 0.12 - ly, 0], 0.115 * t), egg([0, 0.075 - ly, 0.05], [0.145 * t, 0.085, 0.185 * t])); return sculpt(carve(0.03, w, (x, y) => -ly - y), 0.034, shade); });
  for (const s of [-1, 1]) {
    const j = r.joint(r.body, s * arm[0], arm[1], arm[2], r.arms); j.userData = { rest: 0.16, swing: 0.1, beat: 2.2, shift: 1.6, raise: 1.5, punch: 0.4 }; const m = r.joint(j, 0, 0, 0); m.scale.x = s; put(m, a); r.limber(j, [0.05, -reach * 0.5, 0], [0.03, hand, 0.02], { root: m, ahead: id === 'kotem' ? 1.1 : 0.2, idle: ['drawn', 'down', 'wave', 'open'] });
    put(r.joint(r.mount, s * lx, ly, lz, r.legs), l, [], [0, s * 0.14, 0]);
  }
}

// --- The bones of Moskelekot, on his own feet and on his horse ---
const BONES = { flatShading: false, vertexColors: true, roughness: 0.5, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.1, spots: 0 } }, ivory = (x, y, z, up) => up > 0 ? mix('#e4dfd0', '#fbf8ee', up * 0.8) : mix('#e4dfd0', '#a5a19b', -up * 0.85);
/** Takes holes out of a shape; soft rounds their edges. */
const hollow = (a, soft, ...holes) => { const f = (x, y, z) => { let p = a(x, y, z); for (const h of holes) { const q = -h(x, y, z), k = Math.max(soft - Math.abs(p - q), 0) / soft; p = Math.max(p, q) + k * k * soft / 4; } return p; }; f.min = a.min; f.max = a.max; return f; };
/** One long bone from a to b with two knobs at each end. */
const knobby = (a, b, t, knob = 1.45) => { const d = V(...b).sub(V(...a)).normalize(), s = V(d.y, -d.x, 0); if (s.lengthSq() < 0.01) s.set(1, 0, 0); s.normalize().multiplyScalar(t * 0.95); const e = [a, b].flatMap(p => [-1, 1].map(q => egg([p[0] + s.x * q, p[1] + s.y * q, p[2]], [t * knob, t * knob, t * knob]))); return melt(t * 0.9, stick(a, t, b, t), ...e); };
/** The skeleton cat without its movements; HIP is the height of its hips in b; coarse above 1 makes it with fewer triangles. Every bone is a piece of its own, so everything can bend, rattle and turn. */
function boneCat(r, b, id, HIP, coarse = 1) {
  const plain = [[], [], [1, 1, 1]], blue = ['#1c62cf', '#3fa4f2', '#c9f2ff'], cut = hollow, bone = knobby, shape = (f, cell, paint) => sculpt(f, cell * coarse, paint), put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, BONES);
  const pelvis = r.joint(b, 0, HIP, 0);
  const basin = cut(melt(0.07, ...[-1, 1].flatMap(s => [egg([s * 0.135, 0.075, -0.01], [0.115, 0.105, 0.075]), stick([s * 0.15, 0, 0], 0.055, [s * 0.15, -0.055, 0], 0.052), stick([s * 0.13, -0.065, 0.02], 0.036, [0, -0.085, 0.045], 0.036)]), egg([0, 0.05, -0.05], [0.09, 0.12, 0.06])), 0.03, ...[-1, 1].map(s => egg([s * 0.115, 0.03, 0.02], [0.046, 0.032, 0.3])));
  put(pelvis, once(id + '-pelvis', () => shape(basin, 0.024, ivory)));

  // The spine: three free vertebrae, the chest, the neck. Each carries the next one, so that he can bend.
  const ring = once(id + '-vertebra', () => shape(melt(0.02, egg([0, 0, 0], [0.062, 0.03, 0.055]), stick([0, 0, -0.04], 0.02, [0, -0.012, -0.09], 0.012), stick([-0.05, 0, -0.02], 0.016, [-0.085, 0.004, -0.03], 0.01), stick([0.05, 0, -0.02], 0.016, [0.085, 0.004, -0.03], 0.01)), 0.018, ivory));
  const chain = (from, n, step, z = 0) => { const list = []; let j = from; for (let i = 0; i < n; i++) { j = r.joint(j, 0, i ? step : 0, i ? z : 0); put(j, ring); list.push(j); } return list; };
  const start = r.joint(pelvis, 0, 0.165, -0.05), low = chain(start, 3, 0.062), chest = r.joint(low[2], 0, 0.055, 0), back = (y) => -0.028 - 0.05 * Math.sin(span(y, 0, 0.44) * PI);
  for (let i = 0; i < 7; i++) { const y = 0.012 + i * 0.064; put(chest, ring, [0, y, back(y)]); }
  // Six pairs of ribs; the lowest two pairs do not reach the breastbone
  const cage = r.joint(chest, 0, 0, 0), RIBS = [[0.41, 0.15, 0.13], [0.35, 0.205, 0.175], [0.285, 0.24, 0.2], [0.22, 0.255, 0.205], [0.155, 0.245, 0.185], [0.095, 0.21, 0.15]];
  put(cage, once(id + '-ribs', () => mergeGeometries(RIBS.flatMap(([y, w, d], i) => [-1, 1].map(s => {
    const far = i > 3 ? 0.76 - (i - 4) * 0.12 : 1, pts = Array.from({ length: 10 }, (_, q) => { const u = q / 9 * far, a = u * PI * 0.93, x = Math.sin(a) ** 0.85 * w + 0.02; return [s * x, y + 0.035 * Math.sin(u * PI * 0.5) - 0.075 * u * u, 0.055 - Math.cos(a) * d * (u < 0.5 ? 0.72 : 1) + (u < 0.5 ? 0 : 0)]; });
    return tint(tube(pts, u => 0.0245 * (1 - 0.12 * Math.abs(u - 0.5)) * (i > 3 ? blunt(u, 0.88) : 1), 22, 8), ivory);
  })))));
  put(cage, once(id + '-sternum', () => shape(melt(0.04, egg([0, 0.385, 0.185], [0.062, 0.042, 0.028]), stick([0, 0.36, 0.195], 0.034, [0, 0.2, 0.25], 0.03), stick([0, 0.2, 0.25], 0.03, [0, 0.125, 0.245], 0.016)), 0.018, ivory)));
  const SH = [0.225, 0.41, 0.0]; put(cage, once(id + '-collar', () => mergeGeometries([-1, 1].map(s => shape(melt(0.02, stick([s * 0.03, 0.41, 0.17], 0.022, [s * 0.13, 0.445, 0.12], 0.02), stick([s * 0.13, 0.445, 0.12], 0.02, [s * SH[0], SH[1] + 0.01, SH[2]], 0.032), egg([s * 0.15, 0.32, -0.12], [0.072, 0.1, 0.022]), stick([s * 0.17, 0.38, -0.11], 0.026, [s * SH[0], SH[1], SH[2]], 0.03)), 0.02, ivory))))); // collar bones and shoulder blades
  const neck = chain(r.joint(chest, 0, 0.475, -0.03), 2, 0.06, 0.005);

  // Skull: a cat's ears, deep sockets with a blue light in each, and a jaw that opens
  const head = r.head = r.joint(neck[1], 0, 0.03, 0.01), hold = r.joint(head, 0, 0, 0);
  const socket = s => egg([s * 0.128, 0.285, 0.24], [0.098, 0.092, 0.13]), hole = melt(0.012, stick([0, 0.205, 0.32], 0.012, [-0.026, 0.165, 0.32], 0.017), stick([0, 0.205, 0.32], 0.012, [0.026, 0.165, 0.32], 0.017));
  const solid = melt(0.07, egg([0, 0.33, -0.01], [0.305, 0.235, 0.27]), egg([0, 0.175, 0.13], [0.185, 0.085, 0.135]), ...[-1, 1].map(s => egg([s * 0.2, 0.2, 0.1], [0.085, 0.06, 0.12]))), flat = [-1, 1].map(s => melt(0.035, stick([s * 0.12, 0.49, -0.01], 0.05, [s * 0.265, 0.715, -0.01], 0.014), stick([s * 0.265, 0.42, -0.01], 0.05, [s * 0.265, 0.715, -0.01], 0.014), stick([s * 0.19, 0.46, -0.015], 0.055, [s * 0.262, 0.7, -0.015], 0.016)));
  const sockets = [-1, 1].map(socket), skull = cut(melt(0.035, solid, ...flat), 0.05, ...sockets, (() => { const f = (x, y, z) => Math.max(hole(x, y, 0.32), Math.abs(z - 0.27) - 0.075); return f; })());
  put(hold, once(id + '-skull', () => shape(skull, 0.025, (x, y, z, up) => { const deep = Math.min(sockets[0](x, y, z), sockets[1](x, y, z)), nose = Math.abs(x) < 0.07 && z > 0.17 ? hole(x, y, 0.32) : 1; return mix(mix(ivory(x, y, z, up), '#0d2450', span(-0.002 - deep, 0, 0.03)), '#2b2d38', span(0.014 - nose, 0, 0.016)); })));
  for (const s of [-1, 1]) {
    const at = r.joint(hold, s * 0.128, 0.283, 0.165); at.rotation.y = s * 0.22; r.livelyEye(at, 0, 0, 0, 0.074, [], '#0d2450', 0, -s * 0.2, '#2b86f0', 0.42, { pupil: blue[2] });
  }
  // Teeth stand on a bow; the two fangs are the biggest
  const enamel = { flatShading: false, roughness: 0.28 }, fang = (x, y, h, w, down, bow) => { const a = Math.asin(Math.max(-1, Math.min(1, x / bow))), g = new THREE.ConeGeometry(w, h, 10).translate(0, h / 2 - 0.006, 0); if (down) g.rotateX(PI); return g.scale(1, 1, 0.75).rotateY(a).translate(x, y, 0.105 + Math.cos(a) * bow * 0.85); };
  r.add(hold, once(id + '-teeth-up', () => mergeGeometries([[-0.142, 0.045], [-0.045, 0.045], [-0.015, 0.04], [0.015, 0.04], [0.045, 0.045], [0.142, 0.045]].map(([x, h]) => fang(x, 0.118, h, 0.019, true, 0.17)).concat([-1, 1].map(s => fang(s * 0.092, 0.122, 0.115, 0.03, true, 0.17))))), '#fffdf4', ...plain, 0, enamel);
  const jaw = r.joint(hold, 0, 0.165, 0.0, r.jaws); jaw.userData.open = 0.6;
  put(jaw, once(id + '-jaw', () => shape(melt(0.03, rope([[-0.215, 0.02, 0.0], [-0.2, -0.09, 0.03], [-0.13, -0.155, 0.16], [0, -0.17, 0.235], [0.13, -0.155, 0.16], [0.2, -0.09, 0.03], [0.215, 0.02, 0.0]], u => 0.036 + 0.014 * Math.sin(u * PI), 18), egg([0, -0.165, 0.215], [0.085, 0.045, 0.045])), 0.021, ivory)));
  r.add(jaw, once(id + '-teeth-down', () => mergeGeometries([-0.11, -0.066, -0.022, 0.022, 0.066, 0.11].map((x, i) => fang(x, -0.135, i === 0 || i === 5 ? 0.062 : 0.044, 0.019, false, 0.16)))), '#fffdf4', ...plain, 0, enamel);
  r.add(hold, new THREE.SphereGeometry(1, 20, 14), '#23242e', [0, 0.1, 0.035], [], [0.14, 0.06, 0.1], 0, { flatShading: false, roughness: 0.9 });

  // Arms, raised as in the drawing. The hands have three fingers and a thumb.
  const EL = [0.2, 0.165, 0.02], HA = [0.295, 0.42, 0.05], fore = HA.map((v, i) => v - EL[i]);
  const hand = once(id + '-hand', () => shape(melt(0.014, egg([0, 0.035, 0], [0.058, 0.045, 0.03]), ...[[-0.04, -0.075], [0, 0.0], [0.04, 0.075]].flatMap(([x, w]) => [stick([x, 0.06, 0], 0.016, [(x + w) / 2 * 1.05, 0.105, 0], 0.014), egg([w * 0.86, 0.125, 0.0], [0.022, 0.03, 0.021]), egg([w * 1.08, 0.175 - Math.abs(w) * 0.12, 0.006], [0.02, 0.027, 0.019])]), stick([-0.045, 0.02, 0], 0.016, [-0.09, 0.05, 0.012], 0.014), egg([-0.112, 0.075, 0.016], [0.021, 0.027, 0.02])), 0.0135, ivory));
  const hands = [-1, 1].map(s => {
    const a = r.joint(cage, s * SH[0], SH[1], SH[2], r.arms), m = r.joint(a, 0, 0, 0); m.scale.x = s; const up = r.joint(m, 0, 0, 0), e = r.joint(up, ...EL); put(up, once(id + '-upper-arm', () => shape(bone([0.01, 0.005, 0], EL.map(v => v * 0.93), 0.03), 0.018, ivory)));
    put(e, once(id + '-forearm', () => shape(bone(fore.map(v => v * 0.07), fore.map(v => v * 0.93), 0.027), 0.018, ivory))); const h = r.joint(e, ...fore); h.rotation.z = -0.12; const wave = r.joint(h, 0, 0, 0, r.hands); put(wave, hand); r.limber(a, EL, HA, { root: up, elbowJoint: e, idle: ['drawn', 'drawn', 'wave', 'drawn', 'open', 'drawn', 'wave'] }); return wave;
  });

  // Legs with real knees and ankles
  const T = 0.3, S = 0.265, thigh = once(id + '-thigh', () => shape(bone([0, -0.012, 0], [0, -T + 0.03, 0], 0.036), 0.021, ivory)), shin = once(id + '-shin', () => shape(melt(0.02, bone([0, -0.028, 0], [0, -S + 0.025, 0], 0.031), egg([0, 0.004, 0.026], [0.037, 0.037, 0.028])), 0.02, ivory));
  const foot = once(id + '-foot', () => shape(melt(0.018, egg([0, -0.028, -0.02], [0.05, 0.036, 0.055]), ...[-0.058, 0, 0.058].flatMap(x => [stick([x * 0.4, -0.03, 0.01], 0.024, [x * 0.9, -0.036, 0.075], 0.022), egg([x * 1.12, -0.038, 0.115 - Math.abs(x) * 0.25], [0.033, 0.03, 0.046])])), 0.018, ivory));
  const legs = [-1, 1].map(s => { const h = r.joint(pelvis, s * 0.152, -0.065, 0), k = r.joint(h, 0, -T, 0), f = r.joint(k, 0, -S, 0); put(h, thigh); put(k, shin); put(f, foot, [], [0, s * 0.22, 0]); return { h, k, f, s }; });

  // The tail: ten vertebrae and a blue flame that never goes out
  const root = r.joint(pelvis, 0.035, 0.05, -0.1); root.rotation.set(-1.85, -1.1, 0, 'YXZ'); const link = once(id + '-link', () => shape(melt(0.016, egg([0, 0.028, 0], [0.04, 0.033, 0.04]), egg([0, 0.028, 0], [0.047, 0.014, 0.047])), 0.0155, ivory)), links = []; for (let i = 0, j = root; i < 10; i++) { j = r.joint(j, 0, i ? 0.057 * (1 - (i - 1) * 0.02) : 0, 0); const q = 1.12 - i * 0.03; put(j, link, [], [], [q, 1, q]); links.push(j); }
  const fire = r.joint(links[9], 0, 0.05, 0), tongues = [[1, 0], [0.7, 1], [0.42, 2]].map(([k, i]) => { const j = r.joint(fire, 0, 0, 0); r.add(j, once(id + '-flame' + i, () => shape(melt(0.05, egg([0, 0.1, 0], [0.092, 0.1, 0.092]), stick([0, 0.12, 0], 0.07, [0.012, 0.33, 0], 0.007), ...[0, 1, 2, 3, 4].map(n => { const a = n * 1.257 + 0.4, c = Math.cos(a), d = Math.sin(a), h = 0.21 + (n * 0.37 % 1) * 0.07; return stick([c * 0.05, 0.1, d * 0.05], 0.042, [c * 0.1, h, d * 0.1], 0.006); })), 0.022, () => '#ffffff').scale(k, k * (1 - i * 0.04), k)), blue[i], ...plain, 0.85, { flatShading: false, roughness: 0.6, transparent: true, opacity: [0.5, 0.72, 1][i], depthWrite: i === 2 }).renderOrder = 3 + i; return j; });
  return { pelvis, low, cage, neck, hold, hands, legs, root, links, tongues };
}

class Rig {
  constructor(cid) {
    this.cid = cid;
    this.root = new THREE.Group();   // placed by the stage
    this.mount = new THREE.Group();  // moved by actions
    this.body = new THREE.Group();   // breathes
    this.root.add(this.mount); this.mount.add(this.body);
    Object.assign(this, { head: null, legs: [], arms: [], hands: [], wings: [], brows: [], jaws: [], mouths: [], lips: [], ticks: [], tail: [], eyes: [], lids: [], gaze: [], spin: [], mats: new Map() });
    this.float = false; this.weight = 1; this.mouth = V(0, 1.4, 1);
    this.phase = Math.random() * 6; this.flash = 0; this.flashColor = new THREE.Color('#fff'); this.act = null; this.nextBlink = 2;
    this.small = this.unseen = false; this.size = this.fade = 1; // tiny or invisible in a battle
    this.look = { x: 0, y: 0, toX: 0, toY: 0, next: 1.5 }; // where the pupils point
  }
  mat(color, glow = 0, extra) {
    const key = color + glow + (extra ? JSON.stringify(extra) : '');
    if (!this.mats.has(key)) {
      const { skin, ...rest } = extra || {}, m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.82, side: THREE.DoubleSide, ...rest });
      if (skin) paintSkin(m, skin);
      m.emissive.set(color).multiplyScalar(glow);
      m.userData.base = m.emissive.clone(); m.userData.glow = glow; m.userData.see = m.opacity; // below 1: glass
      this.mats.set(key, m);
    }
    return this.mats.get(key);
  }
  add(parent, geo, color, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], scale = [1, 1, 1], glow = 0, extra) {
    const m = new THREE.Mesh(geo, this.mat(color, glow, extra));
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(...scale);
    m.castShadow = true; m.userData.color = color;
    parent.add(m);
    return m;
  }
  /** Names a mesh for js/parts.js. */
  tag(mesh, name) { mesh.userData.tag = name; return mesh; }
  joint(parent, x, y, z, list) {
    const g = new THREE.Group();
    g.position.set(x, y, z); parent.add(g);
    if (list) list.push(g);
    return g;
  }
  /** A lifelike eye that looks around and blinks with real eyelids. toe turns the pupil back to the front when the eye itself points sideways. */
  livelyEye(parent, x, y, z, r, iris, lid, turn = 0, toe = 0, white = '#fdfaf2', dot = 0, { pupil = '#0b0c10', rim = '#1d2433', big = 1 } = {}) { // dot: only a pupil of this size, no iris; big: a larger iris
    const e = this.joint(parent, x, y, z), soft = { flatShading: false, roughness: 0.18 }; e.rotation.y = turn;
    this.tag(this.add(e, new THREE.SphereGeometry(r, 28, 20), white, [], [], [1, 1, 1], 0.16, soft), 'white');
    const g = this.joint(e, 0, 0, 0, this.gaze); g.userData.toe = toe;
    const cap = (k, a, b, c0, c1) => { // a round patch that lies on the eyeball, coloured from its middle to its edge
      const s = new THREE.SphereGeometry(r * k, 28, 5, 0, PI * 2, a, b - a).rotateX(PI / 2);
      return tint(s, (px, py, pz) => mix(c0, c1, (Math.acos(Math.min(1, pz / r / k)) - a) / (b - a)));
    };
    const cs = { ...soft, vertexColors: true };
    if (!dot) this.tag(this.add(g, cap(1.012, 0.22 * big, 0.5 * big, iris[0], iris[1]), '#ffffff', [], [], [1, 1, 1], 0, cs), 'iris');
    if (!dot) this.tag(this.add(g, cap(1.013, 0.5 * big, 0.57 * big, iris[1], rim), '#ffffff', [], [], [1, 1, 1], 0, cs), 'iris');
    this.tag(this.add(g, cap(1.016, 0, dot || 0.27 * big, pupil, pupil), '#ffffff', [], [], [1, 1, 1], 0, cs), 'pupil');
    // Two reflections: they stay where the light is while the pupil moves
    for (const [a, b, k] of [[-0.3, 0.36, 0.17], [0.3, -0.26, 0.08]]) this.tag(this.add(e, new THREE.SphereGeometry(r * k, 10, 8), '#ffffff', V(Math.sin(a), Math.sin(b), 1).setLength(r * 1.0).toArray(), [0, a, 0], [1, 1, 0.15], 1, soft), 'light');
    const l = { ...soft, roughness: 0.6 };
    for (const up of [1, -1]) {
      const d = this.joint(e, 0, 0, 0, this.lids); d.userData.up = up;
      this.tag(this.add(d, new THREE.SphereGeometry(r * 1.07, 28, 10, 0, PI * 2, 0, PI / 2).scale(1, up, 1), lid, [], [], [1, 1, 1], 0, l), 'lid');
      this.tag(this.add(d, new THREE.TorusGeometry(r * 1.045, r * 0.045, 6, 32).rotateX(PI / 2), lid, [], [], [1, 1, 1], 0, l), 'lid');
    }
    return e;
  }

  /** Gives an arm a shoulder and an elbow, so that it can move freely (see gesture()). It keeps its drawn shape as one of its poses.
      elbow, hand: where they are now, seen from the shoulder. out: which way is outwards, 1 or -1. hands: joints that go along with the lower arm.
      root: the group that holds the shapes. elbowJoint: for arms already built in two pieces. stiff: one straight piece. idle: what it does while it waits. */
  limber(arm, elbow, hand, { out = 1, root = arm, hands = [], elbowJoint = null, stiff = false, upright = null, ahead = 0, idle = ['drawn', 'drawn', 'down', 'wave', 'open', 'hip', 'think'] } = {}) {
    const E = V(...elbow), H = V(...hand), L = arm.userData.limber = { out, stiff, idle, ahead, u0: E.clone().normalize(), f0: H.clone().sub(E).normalize() };
    L.u = L.u0.clone(); L.f = L.f0.clone();
    if (elbowJoint || stiff) { L.S = root; L.F = elbowJoint; if (upright) { upright.parent.updateMatrix(); L.up = { j: upright, base: upright.parent.quaternion.clone(), want: upright.parent.quaternion.clone().multiply(upright.quaternion), own: upright.quaternion.clone() }; } return; }
    const meshes = []; root.traverse(o => { if (o.isMesh && !hands.some(h => { let q = o; while (q && q !== h) q = q.parent; return q; })) meshes.push(o); });
    const S = L.S = new THREE.Bone(), F = L.F = new THREE.Bone(); root.add(S); S.add(F); F.position.copy(E); hands.forEach(h => { h.position.sub(E); F.add(h); });
    root.updateWorldMatrix(true, true); const bones = new THREE.Skeleton([S, F]), back = root.matrixWorld.clone().invert(), n = L.u0.clone().add(L.f0).normalize(), v = V(), rel = new THREE.Matrix4();
    for (const m of meshes) {
      const g = m.geometry, a = g.attributes.position; rel.multiplyMatrices(back, m.matrixWorld);
      if (!g.attributes.skinIndex) { // how much every corner follows the lower arm: soft around the elbow
        const id = new Uint16Array(a.count * 4), w = new Float32Array(a.count * 4);
        for (let i = 0; i < a.count; i++) { const q = ease(span(v.fromBufferAttribute(a, i).applyMatrix4(rel).sub(E).dot(n), -0.055, 0.055)); id[i * 4 + 1] = 1; w[i * 4] = 1 - q; w[i * 4 + 1] = q; }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
      }
      const k = new THREE.SkinnedMesh(g, m.material); k.position.copy(m.position); k.quaternion.copy(m.quaternion); k.scale.copy(m.scale); k.castShadow = m.castShadow; k.receiveShadow = m.receiveShadow; k.userData = m.userData; k.frustumCulled = false;
      const home = m.parent; home.remove(m); home.add(k); k.updateWorldMatrix(true, false); k.bind(bones);
    }
  }
  /** What the arms do, depending on what the Mok does. Directions of the upper and the lower arm: [outwards, up, forwards]. */
  gesture(i, L, k, run, lift) {
    const a = this.act, n = a?.name, p = a ? Math.min(1, a.t / a.dur) : 0, lead = i === this.fist, w = Math.sin(k * 8 + i * 2);
    if (n === 'lunge') return p < 0.28 ? (lead ? [[0.6, -0.2, -0.9], [0.1, 0.35, 0.9], 20] : [[0.35, -0.5, 0.7], [-0.25, 0.8, 0.5], 14]) : p < 0.62 ? (lead ? [[0.12, 0.08, 1], [-0.05, 0.08, 1], 32] : [[0.5, -0.5, -0.4], [0.1, 0.4, 0.9], 18]) : [[0.35, -0.9, 0.2], [0.05, -0.2, 1], 8];
    if (n === 'roll') return [[0.3, -0.5, 0.7], [-0.5, -0.3, 0.7], 16];
    if (n === 'cast') return p < 0.42 ? [[0.75, -0.35, -0.35], [-0.25, 0.5, 0.8], 14] : [[0.3, 0.12, 1], [0.08, 0.2 + w * 0.05, 1], 24]; // gathers strength, then throws it forward
    if (n === 'aura') return [[0.6, 0.35 + p, 0.2], [-0.15 + w * 0.12, 1, 0.1], 10];
    if (n === 'crumble') return p < 0.72 ? [[1, this.loose ? 0.1 : -0.4, 0.1], [this.loose ? 1 : -0.3, 0.15, this.loose ? 0.3 : 1], 16] : [[0.6, 0.6, 0.2], [0.1, 1, 0.1], 12];
    if (n === 'hit') return p < 0.6 ? [[0.8, 0.35, 0.5], [-0.55 + w * 0.2, 0.9, 0.4], 26] : [[0.5, -0.7, 0.4], [-0.2, 0.2, 0.9], 9]; // hands to the face
    if (n === 'dodge') return [[1, 0.25 + w * 0.3, 0], [0.8, 0.7, 0], 18];
    if (n === 'faint') return [[0.8, -0.35 + p * 0.5, 0.1], [0.9, -0.5, 0], 6];
    if (n === 'enter') return [[0.75, 0.75 - p, 0], [0.55, 1 - p * 1.6, 0.2], 14];
    if (n === 'win') { const h = Math.abs(Math.sin(a.t * 4.6)); return [[0.7, 0.25 + h * 0.8, 0.15], [-0.05, 1, 0.1 + (1 - h) * 0.4], 16]; }
    if (this.steer !== undefined) { const q = this.steer * (i ? -0.45 : 0.45) * L.out * (i ? 1 : -1); return [[0.42, -0.75, 0.6], [-0.3, 0.2 + q, 1], 14]; } // hands on the steering wheel
    if (run > 0.05) { const q = Math.sin(this.now * 15 + (i ? PI : 0)); return [[0.28, -1, q * 1.1], [-0.05, -0.15 + q * 0.5, 1], 16]; } // against the legs
    if (lift > 0.25) return [[0.6, 0.3 + lift * 0.6, 0.15], [w * 0.4, 1, 0.1], 10]; // cheering or dancing in a game
    // Waiting: every few seconds each arm finds something else to do
    const slot = Math.floor(k / 3.7 + i * 0.47), h = Math.sin(slot * 91.7 + i * 37.3 + this.phase * 5) * 43758.5453, what = L.idle[Math.floor((h - Math.floor(h)) * L.idle.length)], y = Math.sin(k * 2.1 + i * 1.7) * 0.1, z = Math.sin(k * 1.5 + i * 2.4) * 0.12;
    return { drawn: null, down: [[0.32, -1, z], [0.08, -1, 0.3 + z], 5], wave: [[0.85, 0.15, 0.15], [0.15 + Math.sin(k * 9) * 0.5, 1, 0.15], 8], open: [[0.8, -0.45 + y, 0.35], [0.6, 0.35 + y, 0.8], 5], hip: [[0.95, -0.65 + y * 0.3, -0.2], [-0.8, -0.5, 0.55], 5], think: [[0.3, -0.85, 0.5], [-0.42, 1, 0.5 + y * 0.4], 5] }[what] || [null, null, 5, y, z];
  }
  limbs(k, dt, run, lift) {
    this.arms.forEach((arm, i) => {
      const L = arm.userData.limber; if (!L) return;
      const [u, f, fast, y = 0, z = 0] = this.gesture(i, L, k, run, lift), soft = dt ? 1 - Math.exp(-dt * fast) : 1;
      for (const [now, own, want] of [[L.u, L.u0, u], [L.f, L.f0, f]]) { want ? aimed.set(want[0] * L.out, want[1], want[2] + (want[1] > 0 ? L.ahead : 0)) : aimed.copy(own).add(shift3.set(0, L.still ? 0 : y, L.still ? 0 : z)); now.lerp(aimed.normalize(), soft); if (now.lengthSq() < 0.05) now.z += 0.3; now.normalize(); }
      if (L.stiff) { L.S.quaternion.setFromUnitVectors(L.u0, aimed.copy(L.u).add(L.f).normalize()); if (L.up) L.up.j.quaternion.copy(L.S.quaternion).multiply(L.up.base).invert().multiply(L.up.want).slerp(L.up.own, ['lunge', 'cast', 'win'].includes(this.act?.name) ? 0.85 : 0.15); return; }
      L.S.quaternion.setFromUnitVectors(L.u0, L.u); L.F.quaternion.copy(L.S.quaternion).invert().multiply(turned.setFromUnitVectors(L.f0, L.f));
    });
  }

  /** Starts a movement. Resolves when it has finished. */
  play(name, opts = {}) {
    if (this.act?.done) this.act.done();
    const dur = opts.dur || { enter: 0.9, lunge: 0.95, roll: 0.95, cast: 0.9, aura: 1.1, toot: 1.7, crumble: 1.9, hit: 0.6, dodge: 0.65, faint: 1.5, win: 1e9 }[name];
    if (this.mixer) this.clip(name);
    if (name === 'lunge') this.fist = this.fist ? 0 : 1; // left and right take turns
    return new Promise(done => { this.act = { name, t: 0, dur, dist: opts.dist || 0, done }; });
  }
  hurtFlash(color = '#ffffff') { this.flash = 1; this.flashColor.set(color); }

  reset() {
    this.act = null; this.flash = 0; this.small = this.unseen = false;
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
      } else if (a.name === 'roll') { // a lunge as a ball: rolls there and back around its own middle
        const go = span(p, 0.2, 0.46), home = ease(span(p, 0.56, 1)), way = go * go - home, th = way * PI * 4, c = this.core ?? 1;
        m.position.set(0, c - c * Math.cos(th) + Math.sin(span(p, 0, 0.2) * PI) * 0.3 + Math.sin(home * PI) * 0.25, a.dist * way - c * Math.sin(th)); m.rotation.x = th; lift = arc * 0.5;
      } else if (a.name === 'cast') {
        const pull = Math.sin(span(p, 0, 0.5) * PI), push = Math.sin(span(p, 0.42, 1) * PI);
        m.rotation.x = -pull * 0.26 + push * 0.24; m.position.z = -pull * 0.3 + push * 0.4;
        nod = -pull * 0.35 + push * 0.3; lift = pull;
      } else if (a.name === 'toot') { // turns its back, pushes, and turns round again
        const turn = ease(span(p, 0, 0.24)) + ease(span(p, 0.8, 1)), push = Math.sin(span(p, 0.26, 0.8) * PI);
        m.rotation.y = turn * PI; m.rotation.x = push * 0.3; m.position.y = Math.sin(span(p, 0, 0.24) * PI) * 0.12; m.scale.set(1 + push * 0.06, 1 - push * 0.07, 1 + push * 0.06);
        if (push) { m.position.x = Math.sin(k * 55) * 0.018 * push; nod = -push * 0.4; }
      } else if (a.name === 'aura') {
        m.position.y = arc * 0.35; m.scale.setScalar(1 + arc * 0.12); nod = -arc * 0.45; lift = arc;
      } else if (a.name === 'crumble') { // only Moki with loose bones fall apart; all others make themselves small
        const s = this.loose ? 0 : ease(span(p, 0.04, 0.22)) - ease(span(p, 0.72, 0.95)); m.scale.set(1 + s * 0.18, 1 - s * 0.42, 1 + s * 0.18); m.position.y = Math.sin(span(p, 0.74, 1) * PI) * 0.25; nod = s * 0.3;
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

    if (this.pace) { run = Math.max(run, this.pace * 0.8); m.position.y += Math.abs(Math.sin(t * 11)) * 0.16 * this.pace; m.rotation.z += Math.sin(t * 11) * 0.07 * this.pace; } // walking in a game
    const o = this.pose; // set by a game: dancing, spinning, flying off
    if (o) { m.position.x += o.x; m.position.y += o.y; m.position.z += o.z; m.rotation.x += o.rx; m.rotation.y += o.ry; m.rotation.z += o.rz; m.scale.multiplyScalar(o.s); m.scale.y *= o.sy; if (o.sy !== 1) { const k = 1 / Math.sqrt(o.sy); m.scale.x *= k; m.scale.z *= k; } lift = Math.max(lift, o.lift); nod += o.nod; }

    const soft = dt ? 1 - Math.exp(-dt * 7) : 1;
    this.size += ((this.small ? 0.45 : 1) - this.size) * soft; m.scale.multiplyScalar(this.size);
    const seen = this.fade + ((this.unseen ? 0.07 : 1) - this.fade) * soft, clear = seen < 0.995;
    if (clear || this.fade < 1) { // only the shadow stays behind
      this.fade = clear ? seen : 1;
      for (const mt of this.mats.values()) { const see = mt.userData.see ?? 1, thin = clear || see < 1; if (mt.transparent !== thin) { mt.transparent = thin; mt.needsUpdate = true; } mt.opacity = this.fade * see; }
    }

    const breath = Math.sin(k * 2.1 * slow);
    this.body.position.y = breath * 0.035 + (this.float ? Math.sin(k * 1.3) * 0.12 : 0);
    this.body.scale.set(1 + breath * 0.012, 1 + breath * 0.02, 1 + breath * 0.012);
    if (this.head) this.head.rotation.set(nod + Math.sin(k * 1.1) * 0.05, Math.sin(k * 0.63) * 0.16, Math.sin(k * 0.9) * 0.03);
    this.legs.forEach((l, i) => { l.rotation.x = run * Math.sin(t * (this.pace ? 15 : 30) + (i % 3 ? PI : 0)) * 0.8; });
    this.now = t; this.limbs(k, dt, run, lift);
    this.arms.forEach((a, i) => {
      if (a.userData.limber) return;
      const side = i ? 1 : -1, b = a.userData;
      a.rotation.z = side * ((b.rest ?? 0.15) + Math.sin(k * (b.beat ?? 1.7) + i * (b.shift ?? 0.3)) * (b.swing ?? 0.06) + lift * (b.raise ?? 1.6));
      a.rotation.x = -run * 0.9 - lift * (b.punch ?? 0);
    });
    // Hands wave from the wrist: a few big waves, then a calmer moment
    this.hands.forEach((h, i) => { h.rotation.z = Math.sin(k * 7 + i * 1.3) * (0.1 + 0.32 * Math.max(lift, ease(span(Math.sin(k * 0.9 + i * 1.6), -0.3, 0.5)))); });
    this.tail.forEach((s, i) => {
      s.rotation.y = Math.sin(k * 2.2 - i * 0.55) * 0.13 * (1 + lift);
      s.rotation.x = (s.userData.bend ?? 0) + Math.sin(k * 1.5 - i * 0.6) * 0.06;
    });
    this.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.05 + 0.05 * Math.sin(k * 1.9) + lift * (0.35 + 0.3 * Math.sin(t * 22))); });
    if (this.brows.length || this.jaws.length || this.mouths.length || this.lips.length) this.feel(k, t, dt);
    this.ticks.forEach(f => f(k, lift));
    this.spin.forEach(s => { s.rotation.z = Math.sin(k * 1.4) * 0.05; });

    this.nextBlink -= dt;
    if (this.nextBlink < -0.13) this.nextBlink = 1.6 + Math.random() * 3.5;
    const shut = this.nextBlink < 0 || this.act?.name === 'hit' || this.act?.name === 'faint';
    this.eyes.forEach(e => { e.scale.y = shut ? 0.12 : 1; });
    if (this.gaze.length) this.watch(t, dt);

    if (this.flash > 0 || this.wasFlash) {
      this.flash = Math.max(0, this.flash - dt * 3.4);
      for (const mt of this.mats.values()) mt.emissive.copy(mt.userData.base).lerp(this.flashColor, this.flash * 0.75);
      this.wasFlash = this.flash > 0;
    }
    this.mixer?.update(dt);
  }

  /** Eyebrows, beaks and mouths: they change now and then while waiting, and follow every action in a battle. */
  feel(k, t, dt) {
    const a = this.act?.name || this.mood, p = this.act ? this.act.t / this.act.dur : 0, f = this.face ??= { ...MOODS.smirk }, waiting = [MOODS.smirk, MOODS.calm, MOODS.happy, MOODS.grumpy, MOODS.surprised];
    const to = { ...(MOODS[a] || waiting[Math.floor(k / 2.3) % waiting.length]) };
    if (a === 'cast') to.open = p > 0.38 && p < 0.95 ? 0.9 + Math.sin(t * 30) * 0.1 : 0.1;
    if (a === 'aura' || a === 'win') to.open = 0.6 + Math.sin(t * 9) * 0.35;
    const s = dt ? 1 - Math.exp(-dt * (a ? 16 : 9)) : 1; for (const i in to) f[i] += (to[i] - f[i]) * s;
    this.brows.forEach((b, i) => { // the two never move exactly alike
      b.rotation.z = (i ? 1 : -1) * ((b.userData.tilt ?? 0) + (f.cross - 0.45) * 0.42 + Math.sin(k * 1.7 + i * 2.4) * 0.1);
      b.position.y = b.userData.y + f.up * 0.045 - Math.max(0, f.cross - 0.5) * 0.03 + Math.max(0, Math.sin(k * 0.9 + i * 2.6)) * 0.022;
    });
    this.jaws.forEach(j => { j.rotation.x = f.open * (j.userData.open ?? 0.5); });
    this.mouths.forEach(m => { m.visible = f.open > 0.06; m.scale.set(0.75 + f.open * 0.25, Math.max(0.01, f.open), 1); });
    this.lips.forEach(shape => shape(f));
  }

  /** Moves pupils and eyelids: they wander while waiting, fix on the opponent in an attack, spin after a hit. */
  watch(t, dt) {
    const l = this.look, a = this.act?.name, p = this.act ? this.act.t / this.act.dur : 0;
    let lid = 0.88, quick = 18; // how far the upper lid is open, how fast the pupils move
    if ((l.next -= dt) < 0) {
      const foe = Math.random() < 0.45;
      l.toX = foe ? 0 : (Math.random() - 0.5) * 1.1; l.toY = foe ? 0 : (Math.random() - 0.45) * 0.55; l.next = 0.5 + Math.random() * 1.5;
    }
    let x = l.toX, y = l.toY;
    if (a === 'lunge' || a === 'cast' || a === 'roll') { x = y = 0; lid = 0.42; }
    else if (a === 'aura' || a === 'win') { x *= 0.5; y = 0.18; lid = 1.05; }
    else if (a === 'dodge') { x = -0.5; y = 0; lid = 1.05; }
    else if (a === 'crumble') { x = Math.sin(t * 7) * 0.5; y = 0.2; lid = 1.05; }
    else if (a === 'hit') { x = Math.sin(t * 22) * 0.4; y = Math.cos(t * 22) * 0.35; lid = p < 0.35 ? -0.45 : 0.6; quick = 40; }
    else if (a === 'faint') { x = 0; y = 0.5; lid = 0.5 - span(p, 0.1, 0.5) * 0.95; }
    if (this.nextBlink < 0) lid = -0.45;
    const k = dt ? 1 - Math.exp(-dt * quick) : 1; l.x += (x - l.x) * k; l.y += (y - l.y) * k;
    this.gaze.forEach(g => { g.rotation.set(-l.y + (g.userData.rise || 0), l.x + g.userData.toe, 0); });
    const m = dt ? 1 - Math.exp(-dt * 30) : 1, lift = this.act ? lid : Math.min(lid, this.lidMax ?? 9); l.lid = (l.lid ?? lift) + (lift - (l.lid ?? lift)) * m; // lidMax: how far eyes with heavy lids open
    this.lids.forEach(d => { d.rotation.x = d.userData.up > 0 ? -l.lid : Math.max(0.42, Math.min(0.85, 0.45 + (l.lid + 0.45) * 0.4)); });
  }

  /** Point in the world where a toot comes out. */
  rearWorld() { this.root.updateWorldMatrix(true, true); return this.mount.localToWorld((this.rear || V(0, 0.6, -0.7)).clone()); }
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
    this.root.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
  }
}

/** A flame that burns: the same shape three times, one inside the other, from dark to bright. Its name starts with the id of the Mok. Returns a function that moves it: time, size (0 = out). */
function blaze(r, parent, name, shape, cell, colors, see = [0.5, 0.72, 1]) {
  const geo = once(name, () => sculpt(shape, cell, () => '#ffffff')), layers = [[1, 1], [0.7, 0.78], [0.42, 0.56]].map(([w, h], i) => { const j = r.joint(parent, 0, 0, 0); r.add(j, geo, colors[i], [0, 0.004 * i, 0], [], [w, h, w], 0.85, { flatShading: false, roughness: 0.6, transparent: true, opacity: see[i], depthWrite: i === 2 }).renderOrder = 3 + i; return j; });
  return (k, size = 1) => layers.forEach((j, i) => { const q = k * (7.5 + i * 2.1) + i * 1.9; j.visible = size > 0.02; j.scale.set(size * (1 + Math.sin(q * 1.2) * 0.07), size * (1 + Math.sin(q) * 0.13), size * (1 + Math.cos(q * 1.1) * 0.07)); j.rotation.set(Math.sin(q * 0.5) * 0.08, 0, Math.cos(q * 0.6) * 0.09); });
}

/** A soft arm like a rubber hose, bent anew through its points on every frame: no kink at the elbow. Returns a function that takes the points. */
function hose(r, parent, color, thick, name, n = 26, sides = 11) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) * (sides + 1) * 3), nor = new Float32Array(pos.length), tri = [], curve = new THREE.CatmullRomCurve3([V(), V(), V(), V()]), p = V(), q = V(), t = V(), a = V(), c = V();
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const o = i * (sides + 1) + j, w = o + sides + 1; tri.push(o, o + 1, w + 1, o, w + 1, w); }
  geo.setIndex(tri); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.name = name;
  r.add(parent, geo, color, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.55 }).frustumCulled = false;
  return points => {
    curve.points = points; a.set(0, 0, 1); let o = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n; curve.getPoint(u, p); curve.getPoint(Math.min(1, u + 0.01), q); curve.getPoint(Math.max(0, u - 0.01), t); t.subVectors(q, t).normalize(); a.addScaledVector(t, -a.dot(t)).normalize(); c.crossVectors(t, a); const w = thick(u);
      for (let j = 0; j <= sides; j++, o += 3) { const e = j / sides * PI * 2, x = Math.cos(e), y = Math.sin(e); for (const [k, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { nor[o + k] = a[ax] * x + c[ax] * y; pos[o + k] = p[ax] + nor[o + k] * w; } }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  };
}

// --- Helpers for the breakfast (sniadanko, breakfast): toast, eggs, pickles, cutlery ---
/** The colours of the bread: crust (middle, light, dark), crumb (light, dark, holes, rim) and eyelids. Breakfast has been in the toaster for a while. */
const BREAD = {
  sniadanko: { crust: ['#a9622b', '#c07c3e', '#7d431b'], crumb: ['#d6ad7c', '#c39a68', '#93622f', '#c39a68'], lid: '#b97a45' },
  breakfast: { crust: ['#7a4119', '#96592c', '#4e270f'], crumb: ['#b9793a', '#9a5d28', '#4a260f', '#6e3b17'], lid: '#96592c' },
};
const bark = (id, up) => { const [c, l, d] = BREAD[id].crust; return up > 0 ? mix(c, l, up * 0.7) : mix(c, d, -up * 0.7); };
/** A flat shape with rounded edges: d2(x, y) is its outline, T half its thickness. */
const slab = (d2, T, round, [x0, y0, x1, y1]) => { const f = (x, y, z) => { const a = d2(x, y) + round, c = Math.abs(z) - T + round; return Math.hypot(Math.max(a, 0), Math.max(c, 0)) + Math.min(Math.max(a, c), 0) - round; }; f.min = [x0, y0, -T]; f.max = [x1, y1, T]; return f; };
/** A flat piece cut out along an outline of points, t half as thick, with a small bevel. */
const plate2 = (pts, t, bevel) => { const g = toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 2 * (t - bevel), bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }).translate(0, 0, bevel - t), 0.5); g.deleteAttribute('uv'); return g; };
// --- Helpers for the grandparents (tomoko, kasioko): a ghost body that bends, open hands, round glasses ---
const SMOOTH = { flatShading: false, vertexColors: true, roughness: 0.45 }, shades = (base, light, dark) => (x, y, z, up) => up > 0 ? mix(base, light, up) : mix(base, dark, -up);
// --- Helpers for the candy cat (kapitanmok): crumpled foil, stars that lie on a shape, and his chicken ---
/** The fold of the foil at a point: [how far it lies from the edge of its fold, which fold it is (0 to 1), its slanting height]. */
const fold = (x, y, z, size) => {
  const X = x / size, Y = y / size, Z = z / size, gx = Math.floor(X), gy = Math.floor(Y), gz = Math.floor(Z), rnd = (a, b, c, k) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + k * 53.3) * 43758.5453; return h - Math.floor(h); }; let d1 = 9, d2 = 9, who = 0, slant = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const a = gx + i, b = gy + j, c = gz + k, px = X - a - rnd(a, b, c, 1), py = Y - b - rnd(a, b, c, 2), pz = Z - c - rnd(a, b, c, 3), d = Math.hypot(px, py, pz);
    if (d < d1) { d2 = d1; d1 = d; who = rnd(a, b, c, 4); slant = px * (rnd(a, b, c, 5) - 0.5) + py * (rnd(a, b, c, 6) - 0.5) + pz * (rnd(a, b, c, 7) - 0.5); } else if (d < d2) d2 = d;
  }
  return [d2 - d1, who, slant * 2];
};
/** Crumples a shape like foil: flat slanting folds with creases between them. */
const crumple = (f, deep = 0.012, fine = 1) => { const size = 0.125 / fine, g = (x, y, z) => { const d = f(x, y, z); if (Math.abs(d) > 0.07) return d; const [edge, , slant] = fold(x, y, z, size), k = Math.min(1, edge * 3.2); return d + deep * (slant * 1.5 * k + 0.5 * (1 - k)); }; g.min = f.min.map(v => v - deep); g.max = f.max.map(v => v + deep); return g; };
/** Paints folded foil: every fold catches the light a little differently. */
const foiled = (base, light, dark, fine = 1) => (x, y, z, up) => { const [edge, who] = fold(x, y, z, 0.125 / fine), k = up * 0.55 + (who - 0.55) * 1.1 - Math.max(0, 0.16 - edge) * 1.6; return k > 0 ? mix(base, light, k) : mix(base, dark, -k); };
const STAR5 = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI * 2, q = i % 2 ? 0.43 : 1; return [Math.sin(a) * q, Math.cos(a) * q]; });
/** Flat shapes that lie on the skin of f. list: [a point inside, direction outwards, size, turn, outline (a star if left out)]. */
function stickers(f, list, lift = 0.006) {
  const pos = [], nor = [], tri = [], e = 0.004, slope = p => V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
  for (const [from, dir, size, turn = 0, shape = STAR5] of list) {
    const c = V(...skin(f, from, dir)), n = V(...dir).normalize().add(slope(c)).normalize(), x = V(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), o = pos.length / 3, N = shape.length, cs = Math.cos(turn), sn = Math.sin(turn);
    for (const [px, py] of [[0, 0], ...shape.map(([u, v]) => [u / 2, v / 2]), ...shape]) {
      const q = c.clone().addScaledVector(x, (px * cs - py * sn) * size).addScaledVector(y, (px * sn + py * cs) * size), s = q.clone().addScaledVector(n, -0.045);
      if (f(s.x, s.y, s.z) < 0) q.set(...skin(f, s.toArray(), n.toArray())); for (let i = 0; i < 6; i++) q.addScaledVector(slope(q), -0.8 * f(q.x, q.y, q.z)); // bends around edges
      const m = slope(q); pos.push(...q.addScaledVector(n, lift).toArray()); nor.push(...m.toArray());
    }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = o + 1 + i, b = o + 1 + j; tri.push(o, b, a, a, b, b + N, a, b + N, a + N); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
/** Lets every corner of a shape follow the first or the second bone: follow(x, y, z) is the share of the second. */
const boned = (g, follow) => { const p = g.attributes.position, id = new Uint16Array(p.count * 4), w = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const k = follow(p.getX(i), p.getY(i), p.getZ(i)); id[i * 4 + 1] = 1; w[i * 4] = 1 - k; w[i * 4 + 1] = k; } g.setAttribute('skinIndex', new THREE.BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return g; };
const FOIL = foiled('#c6ccd6', '#f6f9fd', '#7a8292', 1.05), COPPER = foiled('#95522a', '#c98048', '#5a2d12', 1.05), YOLK = shades('#e8b23a', '#ffd970', '#a8751a');
/** The mouth of the candy cats: a thick cord of twisted brown foil. It is a big grin at rest, opens for shouting and hangs down when he is hit.
    face(x, y) gives the front of the face, y0 the height of the middle of the grin, half its half width, size the thickness (1 = kapitanmok). */
function cordMouth(r, parent, id, face, y0, half, size, look) {
  const N = 44, S = 7, put = (side, geo) => ({ side, geo, m: r.add(parent, geo, '#ffffff', [], [], [1, 1, 1], 0, look) });
  // Every corner of the cord remembers where it is along the mouth and how far from its middle line
  const spots = [], tri = [], col = [], c = new THREE.Color();
  for (let n = 0; n < 3; n++) for (let i = 0; i <= N; i++) for (let j = 0; j < S; j++) {
    const u = i / N, thin = Math.sqrt(Math.max(0.03, Math.sin(Math.max(0.012, Math.min(0.988, u)) * PI))), w = u * 15 + n * PI * 2 / 3, a = j / S * PI * 2, q = 0.0225 * size * thin ** 0.8, k = 0.0165 * size * thin, ox = Math.cos(w) * k + Math.cos(a) * q, oz = Math.sin(w) * k + Math.sin(a) * q;
    spots.push([u * 2 - 1, ox, oz]); c.set(COPPER(u * 0.5, n * 0.3, 0, Math.cos(a) * 0.7 + 0.15)); col.push(c.r, c.g, c.b);
    if (i < N) { const o = (n * (N + 1) + i) * S, p = o + j, z = o + (j + 1) % S; tri.push(p, z, z + S, p, z + S, p + S); }
  }
  const lip = side => { const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spots.length * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.name = id + '-mouth'; return put(side, g); }, both = [lip(1), lip(-1)];
  const M = 5, inside = new THREE.BufferGeometry(), it = []; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const o = i * (M + 1) + j, q = o + M + 1; it.push(o, o + 1, q + 1, o, q + 1, q); }
  inside.setIndex(it); inside.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * (M + 1) * 3), 3)); const hole = r.add(parent, inside, '#3a120c', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.6 }); for (const m of [hole, ...both.map(b => b.m)]) m.frustumCulled = false;
  r.lips.push(f => {
    const sad = r.act && f.corner < 0, bend = sad ? Math.max(-0.8, f.corner * 0.8) : Math.max(0.5, Math.min(1.12, 0.74 + f.corner * 0.33)), open = r.act ? Math.min(1, f.open * 1.15) : Math.max(0, f.open - 0.3) * 0.7, wide = half * (0.86 + 0.14 * Math.min(1, f.wide) - open * 0.1), k = r.now || 0;
    const line = (t, side) => { const round = Math.max(0, 1 - t * t) ** 0.6, x = wide * Math.sin(t * 1.25) / Math.sin(1.25), y = y0 + half * (bend > 0 ? 0.42 * (1 - bend) + 0.78 * bend * t * t : 0.42 - 0.1 * bend + 0.55 * bend * t * t) + side * size * (0.009 * round + open * (side > 0 ? (sad ? 0.03 : 0.075) : sad ? 0.055 : 0.03) * round) + (r.act ? Math.sin(k * 23 + t * 4) * 0.003 : Math.sin(k * 1.4) * 0.004 * t); return [x, y]; };
    for (const { side, geo } of both) {
      const a = geo.attributes.position.array, mid = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 - 1, [x, y] = line(t, side), [x1, y1] = line(t + 0.02, side), [x2, y2] = line(t - 0.02, side), l = Math.hypot(x1 - x2, y1 - y2) || 1; return [x, y, face(x, y) + 0.016 * size, -(y1 - y2) / l, (x1 - x2) / l]; });
      spots.forEach(([t, ox, oz], n) => { const m = mid[Math.round((t + 1) / 2 * N)]; a[n * 3] = m[0] + m[3] * ox; a[n * 3 + 1] = m[1] + m[4] * ox; a[n * 3 + 2] = m[2] + oz; }); geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    }
    const a = inside.attributes.position.array; let o = 0; hole.visible = open > 0.04; if (hole.visible) { for (let i = 0; i <= N; i++) { const t = (i / N * 2 - 1) * 0.97, u = line(t, 1), l = line(t, -1); for (let j = 0; j <= M; j++) { const y = u[1] + (l[1] - u[1]) * j / M; a[o++] = u[0]; a[o++] = y; a[o++] = face(u[0], y) + 0.012; } } inside.attributes.position.needsUpdate = true; inside.computeVertexNormals(); }
  });
}
/** Reads the front of a face from a small table, which is much faster than feeling for the skin every time. f is the smooth shape, moved: where its own origin lies in the head. */
const faceTable = (f, [x0, x1], [y0, y1], dy) => { const X = 20, Y = 14, t = Array.from({ length: X + 1 }, (_, i) => Array.from({ length: Y + 1 }, (_, j) => skin(f, [x0 + (x1 - x0) * i / X, y0 + (y1 - y0) * j / Y, 0], [0, 0, 1])[2])); return (x, y) => { const a = Math.max(0, Math.min(X - 0.001, (x - x0) / (x1 - x0) * X)), b = Math.max(0, Math.min(Y - 0.001, (y + dy - y0) / (y1 - y0) * Y)), i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return (t[i][j] * (1 - p) + t[i + 1][j] * p) * (1 - q) + (t[i][j + 1] * (1 - p) + t[i + 1][j + 1] * p) * q; }; };
/** The head of the candy cats: silver foil with blue stars, two pointed ears, golden-brown eyes and the mouth of twisted foil. Measured on kapitanmok, whose head sits at 1.84; low is the height of the joint there, stem his neck. */
function candyHead(r, head, id, low, stem, more, foil, plain) {
  r.head = head; const ears = [-1, 1].flatMap(s => [[0.085, 1.985], [0.135, 1.97], [0.185, 1.925]].map(([x, y]) => stick([s * x, y, -0.005], 0.045, [s * 0.205, 2.118, -0.01], 0.009)));
  const smooth = melt(0.05, egg([0, 1.838, 0], [0.232, 0.222, 0.19]), stick([0, 1.7, 0], 0.13, [0, 1.58, 0], 0.066), stick(...stem), ...ears), skull = crumple(smooth, 0.014, 1.05);
  r.add(head, once(id + '-head', () => sculpt(skull, 0.0265, FOIL).translate(0, -low, 0)), '#ffffff', [], [], [1, 1, 1], 0, foil);
  r.add(head, once(id + '-navy-head', () => stickers(skull, [[-0.55, 0.62, 1], [0.05, 0.75, 1], [0.6, 0.5, 1], [1, 0.05, 0.75], [-1, 0.05, 0.75], [-0.8, -0.5, 0.8], [0.75, -0.55, 0.85], [1, 0.5, 0], [-1, 0.45, -0.1], [1, -0.35, -0.2], [-1, -0.4, -0.15], [0.5, 0.45, -1], [-0.1, 0.5, -1], [-0.65, 0.3, -1], [0.75, -0.05, -1], [0.1, 0, -1], [-0.45, -0.25, -1], [0.4, -0.5, -1], [-0.05, -0.75, -1]].map((d, i) => [[0, 1.83, 0], d, 0.036, Math.sin(i * 2.1) * 0.5]).concat([[[0.17, 2.03, 0], [0.1, 0, 1], 0.027, 0.3]], more)).translate(0, -low, 0)), '#2b2f86', [], [], [1, 1, 1], 0, plain);
  for (const s of [-1, 1]) { const x = s * 0.079, y = 1.885, e = r.joint(head, x, y - low, skin(skull, [x, y, 0], [0, 0, 1])[2] - 0.012); e.scale.set(1, 1.32, 0.9); e.rotation.y = s * 0.16; r.livelyEye(e, 0, 0, 0, 0.053, ['#ffd968', '#d98f22'], '#8a4a24', 0, -s * 0.12, '#b06a34', 0, { pupil: '#170d08', rim: '#4a2410', big: 1.1 }); }
  cordMouth(r, head, id, faceTable(smooth, [-0.21, 0.21], [1.665, 1.9], low), 1.668 - low, 0.196, 1.02, foil);
}
const HEN_NECK = [0, 0.235, 0.065];
/** The pieces of the little chicken, facing +z with its feet on the ground: body, head (seen from the neck), one wing (seen from its joint) and legs. */
const henLeg = s => mergeGeometries([[[s * 0.036, 0.1, 0], [s * 0.036, 0.05, 0.002], [s * 0.036, 0.008, 0.004]], ...[-0.55, 0, 0.55, PI].map(a => [[s * 0.036, 0.012, 0.004], [s * 0.036 + Math.sin(a) * 0.02, 0.009, 0.004 + Math.cos(a) * 0.02], [s * 0.036 + Math.sin(a) * 0.045, 0.006, 0.004 + Math.cos(a) * 0.045]])].map(p => { const g = tint(tube(p, u => 0.0085 * (1 - u * 0.3), 5, 7), YOLK); g.deleteAttribute('uv'); return g; }));
/** Paint for a shape that is built small and shown big: the folds of the foil stay small. */
const finer = (paint, k) => (x, y, z, up) => paint(x * k, y * k, z * k, up);
/** fine: how much finer the foil is crumpled, for the big bacimok. */
const henParts = (cell, fine = 1) => {
  const FOIL2 = finer(FOIL, fine), COPPER2 = finer(COPPER, fine), deep = fine > 1 ? 0.65 : 1, folds = fine > 1 ? fine * 0.4 : 1;
  const comb = melt(0.012, egg([0, 0.362, 0.125], [0.011, 0.022, 0.017]), egg([0, 0.372, 0.1], [0.012, 0.027, 0.018]), egg([0, 0.36, 0.073], [0.011, 0.022, 0.017])), wattle = egg([0, 0.272, 0.148], [0.012, 0.021, 0.012]), red = shades('#a83a24', '#d4603c', '#6d2012');
  const body = crumple(melt(0.045, egg([0, 0.165, 0], [0.088, 0.086, 0.115]), stick([0, 0.19, 0.05], 0.066, [0, 0.25, 0.075], 0.048), ...[[0, 0.325, -0.165], [0, 0.275, -0.2], [0, 0.225, -0.195]].map(p => stick([0, 0.19, -0.075], 0.045, p, 0.021))), 0.006 * deep, 2.6 * folds), skull = melt(0.02, stick([0, 0.22, 0.06], 0.047, [0, 0.3, 0.095], 0.043), egg([0, 0.313, 0.103], [0.043, 0.044, 0.048]));
  const head = melt(0.008, skull, comb, wattle), beak = new THREE.ConeGeometry(0.018, 0.052, 12).rotateX(PI / 2).translate(0, 0.308, 0.168); beak.deleteAttribute('uv');
  const face = sculpt(head, cell * 0.8, (x, y, z, up) => (Math.min(comb(x, y, z), wattle(x, y, z)) < skull(x, y, z) ? red : COPPER2)(x, y, z, up));
  return {
    body: sculpt(body, cell, (x, y, z, up) => (Math.hypot(x, (y - 0.15) * 0.85, z - 0.125) < 0.062 ? FOIL2 : COPPER2)(x, y, z, up)),
    head: mergeGeometries([face, tint(beak, YOLK)]).translate(...HEN_NECK.map(v => -v)),
    wing: sculpt(crumple(melt(0.02, egg([0.008, -0.022, -0.035], [0.02, 0.045, 0.062]), stick([0.008, -0.025, -0.05], 0.022, [0.012, -0.005, -0.118], 0.01)), 0.004 * deep, 3 * folds), cell * 0.85, FOIL2),
    legs: mergeGeometries([-1, 1].map(henLeg)), face: face.clone().translate(...HEN_NECK.map(v => -v)), shape: body,
  };
};
/** The duck of plain foil: bacinka, small on the shoulders of kadetmok or as a Mok of her own. TOP is where her head is joined on. */
const DUCK_TOP = [0, 0.15, 0.045], duckBody = (cell, fine = 1) => sculpt(crumple(melt(0.035, stick([0, 0.045, 0.02], 0.064, [0, 0.052, -0.12], 0.05), stick([0, 0.05, -0.12], 0.04, [0, 0.085, -0.31], 0.01), stick([0, 0.05, 0.025], 0.055, [0, 0.17, 0.045], 0.037)), fine > 1 ? 0.0055 : 0.004, fine > 1 ? 2.7 : 2), cell, finer(FOIL, fine > 1 ? 2 : 1));
const duckHead = (cell, fine = 1) => sculpt(crumple(melt(0.025, stick([0, 0.14, 0.045], 0.037, [0, 0.2, 0.05], 0.036), egg([0, 0.232, 0.06], [0.047, 0.045, 0.055])), 0.004, fine > 1 ? 3 : 2.6), cell, finer(FOIL, fine > 1 ? 2 : 1)).translate(...DUCK_TOP.map(v => -v));
const duckBill = () => { const g = new THREE.SphereGeometry(1, 16, 10); g.scale(0.024, 0.0085, 0.043).translate(0, 0, 0.032); return g; };
/** The whole chicken in one piece, for the attacks in fx.js. */
export const henWhole = () => { const p = henParts(0.021), w = [-1, 1].map(s => { const g = p.wing.clone(); if (s < 0) { g.scale(-1, 1, 1); g.setIndex([...g.index.array].reverse()); } return g.translate(s * 0.08, 0.195, 0.03); }), eyes = [-1, 1].map(s => { const g = tint(new THREE.SphereGeometry(0.009, 8, 6).translate(s * 0.04, 0.322, 0.122), () => '#15120f'); g.deleteAttribute('uv'); return g; }); return mergeGeometries([p.body, p.head.translate(...HEN_NECK), ...w, p.legs, ...eyes]); };

/** Value at y in a list of [y, value, value, ...] that runs from high to low. */
const along = (list, y) => { let i = 1; while (i < list.length - 1 && list[i][0] > y) i++; const a = list[i - 1], b = list[i], k = Math.max(0, Math.min(1, (a[0] - y) / (a[0] - b[0]))); return a.map((v, n) => v + (b[n] - v) * k); };
/** Joins painted shapes into one body that follows a spine of four bones, bent around the heights in at. */
const joined = (parts, at) => {
  parts.forEach(q => q.deleteAttribute('uv')); const g = mergeGeometries(parts), p = g.attributes.position, id = [], w = [];
  for (let i = 0; i < p.count; i++) { const [a, c, d] = at.map(h => ease(span(p.getY(i), h + 0.16, h - 0.16))); id.push(0, 1, 2, 3); w.push(1 - a, a - a * c, a * c * (1 - d), a * c * d); }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); return g;
};
function ghostBody(r, b, geo, joints, roughness) {
  const top = r.joint(b, 0, 0, 0), spine = []; joints.forEach((p, i) => { const q = new THREE.Bone(), o = joints[i - 1] || [0, 0, 0]; q.position.set(...p.map((v, n) => v - o[n])); (spine[i - 1] || top).add(q); spine.push(q); });
  const m = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0, { ...SMOOTH, roughness })); m.castShadow = true; m.frustumCulled = false; top.add(m); b.updateWorldMatrix(true, true); m.bind(new THREE.Skeleton(spine));
  let last = null, lag = 0, whirl = 0, turn = 0;
  r.ticks.push(k => { // the tail follows a little later and swings the widest; it whirls round when there is something to celebrate
    const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), sm = v => first ? 1 : 1 - Math.exp(-dt * v), arc = Math.sin(p * PI); last = k;
    lag += ((a === 'lunge' ? 0.5 * arc : a === 'cast' ? 0.22 * Math.sin(p * PI * 2) : a === 'hit' ? -0.3 * arc : 0) + (r.pace || 0) * 0.25 - lag) * sm(8); whirl += ((a === 'aura' || a === 'win' || a === 'roll' ? 1 : 0) - whirl) * sm(6); turn += dt * whirl * 11; if (whirl < 0.12) turn += (Math.round(turn / PI / 2) * PI * 2 - turn) * sm(4);
    top.rotation.y = turn; const cy = Math.cos(turn), sy = Math.sin(turn);
    spine.forEach((q, i) => { if (!i) return; const n = [0, 0.4, 0.8, 1.5][i], z = Math.sin(k * 1.6 - i * 0.8) * 0.035 * n, x = Math.cos(k * 1.2 - i * 0.8) * 0.02 * n + lag * 0.42 * n; q.rotation.set(x * cy - z * sy, 0, z * cy + x * sy); }); const puff = 1 + Math.sin(k * 2.2) * 0.008; top.scale.set(puff, 1, puff);
  });
  return top;
}
/** Two thin raised arms with open hands. arms: [shoulder, elbow, wrist, tilt of the hand], as they are on the design sheet, left one first. */
function openArms(r, b, id, tone, arms, idle) {
  arms.forEach(([SH, EL, HA, tilt], i) => {
    const s = i ? 1 : -1, off = p => p.map((v, n) => v - SH[n]), E = off(EL), H = off(HA), a = r.joint(b, ...SH, r.arms), wear = (parent, geo) => r.add(parent, geo, '#ffffff', [], [], [1, 1, 1], 0, SMOOTH);
    wear(a, once(id + '-arm' + i, () => tint(tube([[-0.07 * s, -0.06, 0], [0, 0, 0], E, H], u => 0.044 - 0.018 * u, 24, 14), tone)));
    const h = r.joint(a, ...H), w = r.joint(h, 0, 0, 0, r.hands), t = r.joint(w, 0, 0, 0); t.rotation.z = -s * tilt;
    const finger = (x, y, turn, long) => stick([x * s, y, 0], 0.0145, [(x + Math.sin(turn) * long) * s, y + Math.cos(turn) * long, 0.012], 0.011);
    wear(t, once(id + '-hand' + i, () => sculpt(melt(0.02, stick([0, -0.012, 0], 0.026, [0, 0.035, 0], 0.032), egg([0.002 * s, 0.06, 0], [0.047, 0.05, 0.021]), finger(0.036, 0.085, 0.5, 0.085), finger(0.014, 0.1, 0.2, 0.1), finger(-0.01, 0.1, -0.03, 0.098), finger(-0.032, 0.092, -0.24, 0.082), stick([-0.03 * s, 0.035, 0.004], 0.017, [-0.082 * s, 0.092, 0.018], 0.012)), 0.0125, tone)));
    r.limber(a, E, H, { out: s, hands: [h], ahead: 0.35, idle });
  });
}
/** Round glasses: two rings, a bridge and the side pieces that go back to the ears. */
function roundGlasses(r, head, id, lenses, R, back, color, bridge) {
  r.add(head, once(id + '-glasses', () => { const [a, c] = lenses, parts = lenses.map(([x, y, z, turn]) => new THREE.TorusGeometry(R, 0.0078, 10, 36).rotateY(turn).translate(x, y, z)); parts.push(tube([[a[0] + R * 0.94, a[1] + bridge, a[2] + 0.008], [(a[0] + c[0]) / 2, a[1] + bridge + 0.008, a[2] + 0.014], [c[0] - R * 0.94, c[1] + bridge, c[2] + 0.008]], () => 0.0078, 8, 8)); lenses.forEach(([x, y, z], i) => { const s = i ? 1 : -1; parts.push(tube([[x + s * R * 0.95, y + 0.008, z - 0.012], [back[0] * s * 0.97, y + 0.008, z - 0.07], [back[0] * s, back[1], back[2]]], () => 0.0066, 10, 8)); }); parts.forEach(g => g.deleteAttribute('uv')); return mergeGeometries(parts); }), color, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.35 });
}
/** A mouth that always comes back to the same smile. */
function kindMouth(r, head, on, half, color, home, look) {
  const F = (open, wide, corner, skew = 0) => ({ open, wide, corner, skew }), base = F(...home), now = { ...base }, say = lips(r, head, on, half, color, look); let last = null; const c = base.corner;
  r.lips.push(() => {
    const k = r.now + r.phase, a = r.act?.name || r.mood, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, dt = last === null ? 9 : Math.max(0, Math.min(0.1, k - last)); last = k; let f = [base, F(0.3, 1, c + 0.2), base, F(0, 1.06, c + 0.25), F(0, 0.92, c, 0.8)][((Math.floor(k / 2.7) * 7) % 5 + 5) % 5];
    if (a === 'cast') f = p < 0.38 ? F(0.05, 0.8, c) : F(0.9, 0.8, 0.3); else if (a === 'aura') f = F(0.5 + Math.sin(k * 9) * 0.25, 1, c + 0.2); else if (a === 'win') f = F(0.75 + Math.sin(k * 13) * 0.2, 1.05, c + 0.3); else if (a === 'lunge' || a === 'roll') f = F(0.5, 1, 0.6); else if (a === 'hit' || a === 'crumble') f = F(0.6, 0.6, -0.9); else if (a === 'dodge') f = F(0.65, 0.45, 0); else if (a === 'faint') f = F(0.05, 0.7, -0.9);
    const q = 1 - Math.exp(-dt * (r.act ? 20 : 9)); for (const i in f) now[i] += (f[i] - now[i]) * q; say(now);
  });
}

/** Łapka's outline, its heart-shaped pad and its toe pads [x, y, half width, half height, tilt]; the giant paw in fx.js uses them too. */
export const PAW = { edge: [[0, 1.63], [0.116, 1.733], [0.247, 1.785], [0.382, 1.797], [0.519, 1.781], [0.642, 1.725], [0.753, 1.647], [0.84, 1.544], [0.899, 1.416], [0.928, 1.284], [0.928, 1.148], [0.909, 1.021], [0.867, 0.901], [0.808, 0.794], [0.753, 0.703], [0.683, 0.616], [0.632, 0.549], [0.589, 0.487], [0.553, 0.427], [0.522, 0.365], [0.494, 0.299], [0.464, 0.229], [0.432, 0.155], [0.385, 0.085], [0.316, 0.035], [0.237, 0.01], [0.12, 0.004], [0, 0.003], [-0.13, 0.004], [-0.243, 0.008], [-0.328, 0.022], [-0.406, 0.057], [-0.47, 0.114], [-0.51, 0.193], [-0.542, 0.271], [-0.562, 0.35], [-0.582, 0.423], [-0.602, 0.493], [-0.627, 0.561], [-0.66, 0.629], [-0.703, 0.703], [-0.755, 0.788], [-0.821, 0.891], [-0.877, 1.01], [-0.92, 1.146], [-0.935, 1.291], [-0.917, 1.434], [-0.863, 1.566], [-0.779, 1.68], [-0.663, 1.764], [-0.527, 1.8], [-0.379, 1.786], [-0.231, 1.716], [-0.115, 1.615], [-0.072, 1.588]], heart: [[-0.012, 0.866], [0.024, 0.868], [0.103, 0.945], [0.201, 0.992], [0.285, 0.983], [0.345, 0.936], [0.378, 0.868], [0.388, 0.791], [0.384, 0.719], [0.357, 0.651], [0.316, 0.593], [0.28, 0.547], [0.236, 0.507], [0.195, 0.477], [0.153, 0.452], [0.112, 0.43], [0.074, 0.403], [0.036, 0.372], [0.004, 0.335], [-0.02, 0.275], [-0.047, 0.226], [-0.113, 0.236], [-0.17, 0.271], [-0.218, 0.316], [-0.259, 0.36], [-0.296, 0.402], [-0.332, 0.446], [-0.36, 0.492], [-0.386, 0.541], [-0.404, 0.595], [-0.415, 0.651], [-0.418, 0.709], [-0.41, 0.769], [-0.391, 0.826], [-0.361, 0.879], [-0.316, 0.92], [-0.265, 0.95], [-0.207, 0.964], [-0.149, 0.963], [-0.094, 0.942], [-0.047, 0.905]], toes: [[-0.512, 1.328, 0.198, 0.242, 0.08], [0.181, 1.36, 0.163, 0.197, -0.2], [0.593, 1.257, 0.138, 0.168, -0.22]] };
/** The distance to a closed outline through the given points, negative inside. */
const flatShape = points => { const l = new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)), true).getPoints(110); return (x, y) => { let d = 9, w = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j], ex = b.x - a.x, ey = b.y - a.y, px = x - a.x, py = y - a.y, k = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(px - ex * k, py - ey * k)); if (a.y > y !== b.y > y && x < ex * (y - a.y) / ey + a.x) w = !w; } return w ? -d : d; }; };
/** The outline of a slice of bread. */
const loaf = (() => {
  const crown = egg([0, 1.55, 0], [0.55, 0.455, 9]), lobes = stick([-0.36, 1.63, 0], 0.245, [0.36, 1.63, 0], 0.245), join = (a, b, s) => { const h = Math.max(s - Math.abs(a - b), 0) / s; return Math.min(a, b) - h * h * s / 4; };
  return (x, y) => { const qx = Math.abs(x) - 0.45, qy = Math.abs(y - 0.97) - 0.53, box = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.11; return join(join(box, lobes(x, y, 0), 0.06), crown(x, y, 0), 0.08); };
})();
/** The body: a crust, and on both sides the crumb with its little holes. */
function toast(r, id) {
  const b = r.joint(r.body, 0, 0, 0), T = 0.18, [light, dark, hole, rim] = BREAD[id].crumb, dry = { flatShading: false, vertexColors: true, roughness: 0.8, skin: { size: 1.6, scales: 0, relief: 0, crayon: 0.14, spots: 0 } };
  r.add(b, once(id + '-crust', () => sculpt(slab(loaf, T, 0.06, [-0.63, 0.32, 0.63, 2.02]), 0.05, (x, y, z, up) => bark(id, up))), '#ffffff', [], [], [1, 1, 1], 0, dry);
  r.add(b, once(id + '-crumb', () => {
    const part = v => v - Math.floor(v), holes = Array.from({ length: 150 }, (_, i) => [(part(i * 0.7549 + 0.3) - 0.5) * 1.1, 0.41 + part(i * 0.5698 + 0.1) * 1.52, (i % 2 ? 1 : -1) * (T + 0.016), 0.01 + 0.017 * part(i * 0.367) ** 2, 0.8 + 0.5 * part(i * 0.217)]); // spread evenly, but not in rows
    const near = (x, y, z) => { let d = 9; for (const [a, c, e, q, w] of holes) d = Math.min(d, Math.hypot((x - a) / w, (y - c) * w, z - e) - q); return d; };
    const plain = slab((x, y) => loaf(x, y) + 0.058, T + 0.012, 0.045, [-0.6, 0.36, 0.6, 1.98]), f = (x, y, z) => { const p = plain(x, y, z); return p < -0.05 || p > 0.06 ? p : Math.max(p, -near(x, y, z)); }; f.min = plain.min; f.max = plain.max;
    return sculpt(f, 0.029, (x, y, z) => mix(mix(light, dark, 0.5 + 0.5 * Math.sin(x * 9 + Math.sin(y * 7) * 2)).lerp(new THREE.Color(rim), 0.85 * (1 - span(-loaf(x, y), 0.07, 0.24))), hole, 1 - span(near(x, y, z), 0.002, 0.018)));
  }), '#ffffff', [], [], [1, 1, 1], 0, dry);
  return b;
}
/** Half a boiled egg as an eye: the yolk is the pupil and slides about, eyelids of bread close over it. rx, ry: half its size; yr: the yolk; home: where the yolk rests. */
function eggEye(r, parent, id, [x, y, z], tilt, rx, ry, yr, home) {
  const e = r.joint(parent, x, y, z + 0.045), T = 0.075, soft = { flatShading: false, roughness: 0.22 }; e.rotation.z = tilt;
  const oval = egg([0, 0, 0], [rx, ry, 9]), line = (px, py) => oval(px / (1 - 0.13 * py / ry), py, 0);
  r.tag(r.add(e, once(id + '-egg', () => { const g = sculpt(slab(line, T, 0.06, [-rx * 1.12, -ry, rx * 1.12, ry]), 0.032, () => '#ffffff'); g.deleteAttribute('color'); return g; }), '#fffdf6', [], [], [1, 1, 1], 0.1, soft), 'white');
  const yolk = r.joint(e, home[0], home[1], T - 0.006); r.tag(r.add(yolk, once(id + '-yolk', () => tint(new THREE.SphereGeometry(1, 32, 20).rotateX(PI / 2).scale(yr, yr, 0.05), (px, py) => mix('#ffc42e', '#f3a413', span(Math.hypot(px, py) / yr, 0.45, 1)))), '#ffffff', [], [], [1, 1, 1], 0, { ...soft, vertexColors: true, roughness: 0.3 }), 'iris');
  r.tag(r.add(yolk, new THREE.SphereGeometry(1, 12, 8), '#ffffff', [-yr * 0.32, yr * 0.38, 0.044], [], [yr * 0.17, yr * 0.13, 0.008], 1, soft), 'light');
  const box = r.joint(e, 0, 0, 0); box.scale.set(rx * 1.14, ry * 1.07, T + 0.06); // inside, the lids are parts of a ball
  const lids = [1, -1].map(up => { const j = r.joint(box, 0, 0, 0); r.tag(r.add(j, new THREE.SphereGeometry(1, 28, 10, 0, PI * 2, 0, PI / 2).scale(1, up, 1), BREAD[id].lid, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.7 }), 'lid'); return j; });
  return { e, yolk, home, lids, tilt, rx, ry, yr };
}
/** Two halves of a slice of pickle as a mouth. smile bends the cut, base: how far it is always open, hinge: opens like a beak instead of straight. */
function pickleMouth(r, parent, id, { at: [x, y, z], R, smile = 0, roll = 0, base = 0, hinge = false }) {
  const m = r.joint(parent, x, y, z + 0.05), T = 0.06, cut = px => smile * (px * px - R * R * 0.35), wet = { flatShading: false, vertexColors: true, roughness: 0.25 }; m.rotation.z = roll;
  let hole = null;
  if (!hinge) { hole = r.joint(m, 0, cut(0), -0.025); r.add(hole, new THREE.SphereGeometry(1, 28, 16), '#3a1512', [], [], [R * 0.8, R * 0.5, 0.03], 0, { flatShading: false, roughness: 0.6 }); r.add(hole, new THREE.SphereGeometry(1, 20, 12), '#e2707c', [0, -R * 0.24, 0.018], [], [R * 0.42, R * 0.2, 0.025], 0, { flatShading: false, roughness: 0.4 }); }
  const halves = [1, -1].map(up => {
    const j = r.joint(m, hinge ? -R * 0.95 : 0, 0, 0), g = r.joint(j, hinge ? R * 0.95 : 0, 0, 0), n = up > 0 ? '0' : '1';
    r.add(g, once(id + '-pickle' + n, () => {
      const half = (q, t, color) => { // from one end of the cut round to the other, and back along the cut
        const line = px => cut(px) + (q < R ? up * 0.006 : 0); let lo = -0.6, hi = 1; for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; q * Math.sin(c) < line(q * Math.cos(c)) ? lo = c : hi = c; }
        const from = up > 0 ? lo : PI - lo, to = up > 0 ? PI - lo : PI * 2 + lo, end = q * Math.cos(lo) * up, pts = [...Array.from({ length: 41 }, (_, i) => { const c = from + (to - from) * i / 40; return [q * Math.cos(c), q * Math.sin(c)]; }), ...Array.from({ length: 15 }, (_, i) => { const px = end * ((i + 1) / 8 - 1); return [px, line(px)]; })];
        return tint(plate2(pts, t, 0.01), color);
      };
      return mergeGeometries([half(R, T - 0.008, (px, py, pz) => mix('#2f5a20', '#4c7a2c', (pz + T) / T / 2)), half(R - 0.024, T, (px, py) => mix('#c3d98a', '#e0ecb4', span(Math.hypot(px, py), R * 0.35, R * 0.85)))]);
    }), '#ffffff', [], [], [1, 1, 1], 0, wet);
    r.add(g, once(id + '-seeds' + n, () => mergeGeometries(Array.from({ length: 14 }, (_, i) => { const a = i < 10 ? i / 10 * PI * 2 + 0.2 : i / 4 * PI * 2 + 0.7, q = R * (i < 10 ? 0.52 : 0.2); return [a, q * Math.cos(a), q * Math.sin(a)]; }).filter(([, px, py]) => up * (py - cut(px)) > 0.028).map(([a, px, py]) => new THREE.SphereGeometry(1, 12, 8).scale(R * 0.14, R * 0.062, 0.012).rotateZ(a).translate(px, py, T)))), '#f3f1cd', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.3 });
    return { j, up };
  });
  r.lips.push(f => {
    const o = base + f.open * (hinge ? 0.75 : 1);
    halves.forEach(({ j, up }) => { if (hinge) j.rotation.z = up * 0.27 * o; else { j.position.y = up > 0 ? 0.05 * o : -0.17 * o; j.rotation.z = up * f.skew * 0.05; } });
    if (hole) { hole.visible = o > 0.05; hole.position.y = cut(0) - 0.06 * o; hole.scale.set(1, Math.max(0.01, Math.min(1, o * 0.75)), 1); }
    const w = 0.93 + 0.08 * f.wide; m.scale.set(w, 2 - w, 1); m.rotation.z = roll + f.skew * 0.06 + (f.corner < 0 ? f.corner * 0.05 : 0);
  });
  return m;
}
/** Short arms: the first hand holds a fork, the second a knife. Both stay upright, except when he stabs. */
function cutleryArms(r, id, thick, { reach = 0, big = 1, lean: out = 0.1 } = {}) { // reach: longer arms, big: size of the cutlery, lean: how far it leans outwards
  const metal = { flatShading: false, roughness: 0.26, metalness: 0.72 }, q = new THREE.Quaternion(), lean = new THREE.Quaternion(), turn = new THREE.Euler();
  const fork = () => sculpt(melt(0.03, stick([0, -0.37, 0], 0.036, [0, 0.36, 0], 0.024), egg([0, 0.5, 0], [0.088, 0.12, 0.034]), ...[-0.069, -0.023, 0.023, 0.069].map(x => stick([x, 0.54, 0], 0.0165, [x, 0.84, 0], 0.013))), 0.016, () => '#ffffff');
  const knife = () => { const right = new THREE.CatmullRomCurve3([[0.04, -0.36], [0.036, 0.1], [0.032, 0.2], [0.055, 0.27], [0.062, 0.4], [0.062, 0.6], [0.045, 0.76], [0.008, 0.86]].map(([x, y]) => V(x, y, 0)), false, 'catmullrom', 0.35).getPoints(40).map(p => [p.x, p.y]); return plate2([[-0.03, -0.395], [0.03, -0.395], ...right, [-0.03, 0.82], [-0.05, 0.7], [-0.055, 0.27], [-0.032, 0.2], [-0.036, 0.1], [-0.04, -0.36]], 0.016, 0.01); };
  const hands = [-1, 1].map((s, i) => {
    const a = r.joint(r.body, s * 0.55, 0.93, 0, r.arms), E = [s * (0.17 + reach * 0.7), -0.14, 0], H = [s * (0.21 + reach), -0.05, 0.19];
    r.add(a, once(id + '-arm' + i, () => tint(tube([[-s * 0.06, 0.03, 0], [s * 0.08, -0.05, 0], E, [s * (0.21 + reach), -0.11, 0.1], H], u => thick * (1.05 - 0.12 * u), 24, 14), (x, y, z, up) => bark(id, up))), '#ffffff', [], [], [1, 1, 1], 0, COAT);
    const h = r.joint(a, ...H); r.add(h, once(id + '-hand', () => sculpt(melt(0.03, egg([0, 0, 0], [thick * 1.3, thick * 1.35, thick * 1.35]), ...[-0.045, 0, 0.045].map(y => stick([-0.03, y, thick * 1.1], thick * 0.36, [0.03, y, thick * 1.1], thick * 0.36))), 0.026, (x, y, z, up) => bark(id, up))), '#ffffff', [], [], [1, 1, 1], 0, COAT);
    const hold = r.joint(h, 0, 0, thick * 0.55), tool = r.add(hold, once(id + (i ? '-knife' : '-fork'), () => { const g = (i ? knife() : fork()).scale(1, 1, i ? 1 : 0.6); g.deleteAttribute('color'); return g; }), '#c9ced6', [], [], [big, big, big], 0, metal); tool.material.envMap = metalSky(); tool.material.envMapIntensity = 1.1;
    r.limber(a, E, H, { out: s, hands: [h], idle: ['drawn', 'drawn', 'open', 'wave', 'down'] }); return { h, a, s, i, point: 0 };
  });
  r.ticks.push(k => {
    const n = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0;
    hands.forEach(o => {
      const L = o.a.userData.limber, stab = n === 'lunge' && p > 0.18 && p < 0.7 && (o.i === r.fist || r.trick === 'cutlery') ? 1.45 : n === 'roll' ? 1.45 : n === 'cast' && p > 0.35 ? 0.9 : 0; o.point += (stab - o.point) * 0.35;
      const clink = n === 'win' ? Math.sin(k * 14) * 0.25 : Math.max(0, Math.sin(k * 0.7 + o.i * 0.4) - 0.8) * Math.sin(k * 16) * 0.6; // now and then he waves the cutlery: when is there something to eat?
      const high = big > 1 ? span(L.u.y * 0.33 + L.f.y * 0.21, -0.08, 0.2) : 0, away = out + high * 0.33 + (high ? Math.max(0, clink) : clink); // raised cutlery leans away from the hair
      q.copy(L.S.quaternion).multiply(L.F.quaternion).invert(); o.h.quaternion.copy(q).multiply(lean.setFromEuler(turn.set(o.point + Math.sin(k * 1.5 + o.i) * 0.04, 0, -o.s * away)));
    });
  });
}
function toastLegs(r, id, thick) {
  for (const s of [-1, 1]) r.add(r.joint(r.mount, s * 0.22, 0.4, 0, r.legs), once(id + '-leg', () => { const w = melt(0.05, stick([0, 0, 0], thick, [0, -0.3, 0], thick * 0.95), egg([0, -0.33, 0.045], [thick * 1.25, 0.085, thick * 1.25 + 0.05])); return sculpt(carve(0.02, w, (x, y) => -0.4 - y), 0.028, (x, y, z, up) => bark(id, up)); }), '#ffffff', [], [0, s * 0.12, 0], [1, 1, 1], 0, COAT);
}
/** What both have in common: sliding yolks, eyelids, and a slice of toast that sways, bows and jumps out of the toaster. */
function breakfastLife(r, b, eyes) {
  r.joint(b, 0, 0, 0, r.gaze).userData.toe = 0; // so that r.look says where to look
  r.ticks.push((k, lift) => {
    const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, l = r.look, lid = l.lid ?? 0.88; if (!r.act) r.trick = null;
    const wob = a === 'hit' || a === 'lunge' ? Math.sin(p * 28) * (1 - p) : 0; b.rotation.set(0, 0, Math.sin(k * 1.3) * 0.025 + wob * 0.05); b.scale.set(1 - wob * 0.03, 1 + wob * 0.03, 1);
    if (a === 'enter') b.scale.y *= 1 + Math.sin(p * PI) * 0.08;
    const dizzy = a === 'aura' || (a === 'cast' && r.trick === 'flycutlery') ? 1 : 0;
    eyes.forEach((o, i) => {
      const X = o.rx - o.yr * 0.78, Y = o.ry - o.yr * 0.95, s = i ? -1 : 1, x = dizzy ? Math.cos(k * 9) * X * 0.8 : Math.max(-X, Math.min(X, o.home[0] + l.x * 0.13)), y = dizzy ? Math.sin(k * 9) * X * 0.8 : Math.max(-Y, Math.min(Y, o.home[1] + l.y * 0.2)); // the eyes roll when he thinks hard
      o.yolk.position.x = x; o.yolk.position.y = y; const big = 1 + (a === 'dodge' || a === 'win' ? 0.08 : 0) + lift * 0.03; o.e.scale.set(big, big, 1); o.e.rotation.z = o.tilt + wob * 0.12 * s;
      const shut = span(lid, 0.8, -0.35); o.lids.forEach((j, n) => { j.visible = shut > 0.12; j.rotation.x = n ? 1.35 - shut * 1.35 : -1.35 + shut * 1.35; }); if (shut > 0.12 && shut < 0.6) o.lids[1].visible = false;
    });
  });
}

// ---- Moro, Ormo and Romo, after their design sheets: a water family with blue tentacle hair that always points up ----
const POND = { green: '#57a45a', pale: '#83c072', olive: '#6c7c36', clay: '#56662f', blue: '#86a8d8', teal: '#2b6468', cream: '#efebdc', ink: '#2a2618' };
const TOY = { flatShading: false, vertexColors: true, roughness: 0.45, skin: { size: 1.2, scales: 0, relief: 0, crayon: 0.09, spots: 0 } };
const CLAY = { ...TOY, roughness: 0.6, skin: { size: 1.3, scales: 0, relief: 0, crayon: 0.22, spots: 0 } };
/** One tentacle (or feeler, with a leaf shaped thick) on its own joint, so that it can sway. points are seen from the parent. */
function strand(r, parent, name, points, thick, color, flat = 1) {
  const [x, y, z] = points[0], j = r.joint(parent, x, y, z);
  r.add(j, once(name, () => tube(points.map(p => [p[0] - x, p[1] - y, (p[2] - z) / flat]), thick, 36, 16).scale(1, 1, flat)), color, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.4 });
  return j;
}
const tentacle = w => u => w * (1 - 0.22 * u) * blunt(u, 0.85);
const leafy = (w, from = 0) => u => (0.026 * (1 - u) + w * Math.sin(PI * span(u, from, 1)) ** 1.25) * blunt(u, 0.97);
/** They sway while waiting, stream back in an attack and stand on end when the Mok is hit. */
const sway = (r, list) => r.ticks.push((k, lift) => { const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, arc = Math.sin(p * PI); list.forEach((j, i) => {
  j.rotation.z = Math.sin(k * 1.7 + i * 1.9) * 0.06 * (1 + lift * 2) + (a === 'hit' ? Math.sin(p * 30 + i * 2) * (1 - p) * 0.25 : 0);
  j.rotation.x = Math.sin(k * 1.3 + i * 2.7) * 0.05 + (a === 'lunge' || a === 'roll' ? -arc * 0.45 : a === 'cast' ? arc * 0.4 : a === 'faint' ? -p * 0.6 : 0);
}); });
/** A webbed flipper with n toes, lying flat and pointing along +z from its ankle. */
function flipper(n, long) {
  const toes = Array.from({ length: n }, (_, i) => { const a = (i / (n - 1) - 0.5) * 1.25; return [Math.sin(a) * long, Math.cos(a) * long]; });
  const f = melt(0.035, egg([0, 0.006, 0], [0.082, 0.062, 0.09]), ...toes.map(([x, z]) => stick([0, -0.005, 0.01], 0.05, [x, -0.022, z], 0.033)), egg([0, -0.022, long * 0.45], [long * 0.36, 0.028, long * 0.42]));
  return sculpt(f, 0.019, () => POND.teal);
}

const builders = {
  // Follows a child's pen drawing: small head on a huge round body, uneven ears, small eyes at different heights, W mouth, patches where they were drawn.
  // One smooth skin covers body, head and tail, and bones bend it. The two long front legs are the fists.
  brawlorian(r) {
    const fur = '#f2e4cb', ink = '#474c8c', line = '#2b2d52', pink = '#e59aa2', plain = { flatShading: false, roughness: 0.5 };
    const put = (parent, geo, ...at) => painted3(r, parent, geo, ...at);
    // A patch is a ball [x, y, z, radius]: whatever lies inside it is violet
    const coat = (balls = []) => (x, y, z, up) => {
      const k = balls.some(([a, b, c, q]) => Math.hypot(x - a, y - b, z - c) < q + 0.002) ? 1 : 0;
      return (up > 0 ? mix(fur, '#fdf6e6', up * 0.6) : mix(fur, '#cdb594', -up * 0.75)).lerp(up > 0 ? mix(ink, '#656bb0', up * 0.6) : mix(ink, '#30346a', -up * 0.7), k);
    };
    const patched = (shape, cell, balls, bones) => cutOut(sculpt(shape, cell, coat()), balls, coat(), coat([[0, 0, 0, 99]]), bones);
    const HEAD = [0, 1.46, 0.08], TAIL = [0.42, 0.24, -0.12], TIP = [1.02, 0.78, -0.12];
    const trunk = egg([0, 0.75, 0], [0.7, 0.76, 0.66]), skull = egg([0, 1.75, 0.08], [0.315, 0.35, 0.295]);
    const tail = rope([[0.4, 0.27, -0.12], [0.72, 0.32, -0.14], [0.97, 0.66, -0.12], [1.04, 1.04, -0.12], [0.93, 1.35, -0.12]], u => 0.02 + 0.125 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.4) / 0.6) ** 2.4)), 30);
    const b = r.joint(r.body, 0, 0, 0), geo = once('brawlorian-skin', () => patched(melt(0.1, trunk, skull, tail), 0.036, [
      [-0.45, 1.29, 0.19, 0.2], [0.45, 1.15, 0.38, 0.26], [0.3, 0.23, 0.4, 0.21], [-0.38, 0.21, 0.3, 0.18], [-0.2, 1, -0.6, 0.28], // body
      [-0.14, 2.04, 0.18, 0.15], [0.25, 1.67, 0.27, 0.125], // head
      [0.87, 1.28, -0.07, 0.25], [0.92, 0.44, -0.07, 0.17], // tail
    ], (x, y, z) => {
      const h = ease(span(y, 1.42, 1.6)) * (x < 0.6 ? 1 : 0), t = x > 0.4 && !h ? ease(span(trunk(x, y, z), -0.02, 0.14)) : 0, e = t * ease(span(y, 0.62, 0.95));
      return [1 - h - t, h, t - e, e];
    }));
    const bone = (parent, p, from = [0, 0, 0]) => { const j = new THREE.Bone(); j.position.set(...p.map((v, i) => v - from[i])); parent.add(j); return j; };
    const root = bone(b, [0, 0, 0]), head = r.head = bone(root, HEAD), wag = bone(root, TAIL), tip = bone(wag, TIP, TAIL); r.tail.push(wag);
    const mesh = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0, COAT)); mesh.castShadow = true; mesh.frustumCulled = false; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton([root, head, wag, tip]));

    // One ear flops outwards, the other stands tall
    const ears = [[-0.225, 0.5, 0.75, 0.34], [0.17, 0.57, -0.1, 0.42]].map(([x, y, tilt, h], i) => {
      const j = r.joint(head, x, y, 0); j.rotation.z = tilt; j.userData.tilt = tilt;
      const flap = melt(0.03, ...[-0.085, 0, 0.085].map(q => stick([q, -0.05, 0], 0.045, [0, h, 0], 0.014)));
      put(j, once('brawlorian-ear' + i, () => sculpt(flap, 0.02, coat())));
      put(j, once('brawlorian-lining' + i, () => sculpt(flap, 0.02, () => pink).scale(0.62, 0.72, 0.5).translate(0, 0.035, 0.03)));
      return j;
    });

    // The face lies on the skin of the head; the eyes sit at different heights, as drawn
    const on = (x, y, out = 0) => { const p = skin(skull, [x, y + HEAD[1], HEAD[2]], [0, 0, 1]); return [x, y, p[2] - HEAD[2] + out]; };
    for (const [x, y] of [[-0.135, 0.345], [0.105, 0.385]]) r.livelyEye(head, ...on(x, y, -0.03), 0.062, ['#4a4f96', '#2b2d52'], '#e6d5b8', x * 1.6, -x * 1.6, '#fdfaf2', 0, { big: 1.45 });
    r.lips.push(lips(r, head, (x, y) => on(x - 0.03, y + 0.155), 0.1, line, { cat: 0.035, fat: 0.45, deep: 0.75 }));
    const whiskers = [[-1, [[0.3, 0.6], [0.26, 0.28], [0.22, 0.1]]], [1, [[0.27, 0.12], [0.23, -0.1], [0.19, -0.45]]]].map(([s, list]) => {
      const j = r.joint(head, s * 0.27, 0.23, 0.1);
      for (const [y, turn] of list) r.add(j, tube([[-s * 0.03, y - 0.23, 0], [s * 0.15 * Math.cos(turn), y - 0.23 + 0.15 * Math.sin(turn) + 0.012, 0.02], [s * 0.33 * Math.cos(turn), y - 0.23 + 0.33 * Math.sin(turn), 0]], u => 0.0095 * (1 - u * 0.7), 12, 8), line, [], [], [1, 1, 1], 0, plain);
      return j;
    });

    // Two long front legs resting on the belly, each with two lines on the paw
    const leg = rope([[0, 0, 0], [0, -0.35, 0.13], [0, -0.72, 0.17], [0, -0.94, 0.19]], u => 0.112 + Math.sin(u * PI) * 0.012 + 0.02 * ease(span(u, 0.65, 0.95)), 14), paw = melt(0.05, leg, egg([0, -0.93, 0.22], [0.135, 0.125, 0.15]));
    for (const s of [-1, 1]) {
      const a = r.joint(r.body, s * 0.21, 1.17, 0.47, r.arms); a.userData = { rest: 0, swing: 0.015, raise: 0.18, punch: 1.35 };
      put(a, once('brawlorian-leg' + (s < 0 ? 0 : 1), () => patched(paw, 0.028, s < 0 ? [[-0.12, -0.42, 0.24, 0.14]] : [], (x, y) => { const q = ease(span(-y, 0.27, 0.63)); return [1 - q, q, 0, 0]; })));
      for (const x of [-0.045, 0.045]) r.add(a, tube([-0.76, -0.83, -0.9, -0.97].map(y => { const p = skin(paw, [x, y, 0.2], [0, 0, 1]); return [x, y, p[2]]; }), u => 0.0105 * blunt(u, 0.8), 14, 8), line, [], [], [1, 1, 1], 0, plain);
      r.limber(a, [0, -0.45, 0.145], [0, -0.92, 0.2], { out: s, idle: ['drawn', 'drawn', 'drawn', 'drawn', 'drawn', 'wave'] });
    }

    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0;
      // The big belly wobbles when he is hit or lands a punch
      const wob = a === 'hit' || a === 'lunge' ? Math.sin(p * 26) * (1 - p) * 0.05 : 0; root.scale.set(1 + wob, 1 - wob, 1 + wob);
      tip.rotation.set(0, 0, Math.sin(k * 1.6) * 0.14 + lift * Math.sin(k * 7) * 0.2);
      ears.forEach((e, i) => { const flick = Math.max(0, Math.sin(k * 0.8 + i * 2.4) - 0.88) * Math.sin(k * 28); e.rotation.z = e.userData.tilt + (i ? -1 : 1) * (a === 'hit' || a === 'faint' ? 0.4 : 0) + flick * 1.1; });
      whiskers.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (Math.sin(k * 2.3) * 0.05 + lift * 0.1); });
    });
    r.weight = 1.25; r.mouth.set(0, 1.65, 0.8);
  },

  // Follows a child's drawing, by way of a design sheet: big drooping head, fan wings, red triangles, fringed tail, thin legs with brown fluffy feet.
  // Smooth and painted. One skin covers head, body, tail root and legs, and bones bend it.
  goran(r) {
    const deep = '#2f5a9e', blue = '#4a7ec2', pale = '#a9c8e6', lips = '#f0642f';
    const hide = { flatShading: false, vertexColors: true, roughness: 0.62, skin: { size: 1.15, scales: 0.26, relief: 0.007, crayon: 0.2, spots: 0.85 } };
    const web = { ...hide, roughness: 0.7, skin: { size: 1.6, scales: 0.16, relief: 0.004, crayon: 0.3, spots: 0 } };
    const wool = { ...hide, roughness: 1, skin: { size: 0.8, scales: 0.12, relief: 0.01, crayon: 0.9, spots: 0 } };
    const shiny = { flatShading: false, roughness: 0.32 }, plain = [[], [], [1, 1, 1]];
    const b = r.joint(r.body, 0, 0.26, 0); // hovers a little above the ground
    const coat = (x, y, z, up) => up > 0 ? mix(blue, deep, up * 0.95) : mix(blue, pale, up * -1.25);

    // Head, body, tail root and legs melt into one shape
    const HY = 1.28, HZ = 0.44, body = melt(0.16, egg([0, 1.2, 0.06], [0.33, 0.34, 0.42]), egg([0, 1.0, -0.38], [0.29, 0.29, 0.4]),
      stick([0, 1.25, 0.2], 0.29, [0, HY, HZ], 0.28), stick([0, 0.93, -0.6], 0.19, [0, 0.76, -1.0], 0.07), stick([-0.24, 1.36, -0.04], 0.13, [0.24, 1.36, -0.04], 0.13));
    const skull = melt(0.16, egg([0, HY, HZ + 0.42], [0.43, 0.4, 0.45]), egg([0, HY - 0.15, HZ + 0.66], [0.41, 0.24, 0.3]),
      stick([-0.25, HY + 0.2, HZ + 0.56], 0.15, [-0.25, HY + 0.18, HZ + 0.62], 0.15), stick([0.25, HY + 0.2, HZ + 0.56], 0.15, [0.25, HY + 0.18, HZ + 0.62], 0.15));
    const leg = s => [stick([s * 0.23, 0.95, -0.06], 0.16, [s * 0.265, 0.55, 0.04], 0.085), stick([s * 0.265, 0.55, 0.04], 0.085, [s * 0.27, 0.16, -0.05], 0.058)];
    const whole = melt(0.1, melt(0.2, body, skull), ...leg(-1), ...leg(1));
    const ramp = (v, a, c) => ease(span(v, a, c));
    const geo = once('goran-skin', () => sculpt(whole, 0.045, coat, (x, y, z) => {
      const h = ramp(z, 0.24, 0.62), t = ramp(-z, 0.76, 1.0), l = ramp(-y, -0.88, -0.62) * ramp(-Math.abs(z), -0.45, -0.25);
      return [Math.max(0, 1 - h - t - l), h, t, x < 0 ? l : 0, x < 0 ? 0 : l];
    }));
    const bone = (parent, x, y, z, list) => { const j = new THREE.Bone(); j.position.set(x, y, z); parent.add(j); list?.push(j); return j; };
    const hips = bone(b, 0, 0, 0), head = r.head = bone(hips, 0, HY, HZ), tail = bone(hips, 0, 0.79, -0.9, r.tail), legs = [-1, 1].map(s => bone(hips, s * 0.24, 0.9, -0.06, r.legs));
    const skinMesh = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0, hide));
    skinMesh.castShadow = true; skinMesh.frustumCulled = false; b.add(skinMesh);
    b.updateWorldMatrix(true, true); skinMesh.bind(new THREE.Skeleton([hips, head, tail, ...legs]));

    // Four red triangles with rounded edges
    const plate = once('goran-plate', () => sculpt(stick([0, -0.04, 0], 0.17, [0, 0.3, 0], 0.02), 0.035, (x, y) => mix('#b3201a', '#f2452c', (y + 0.05) / 0.3)).scale(0.4, 1, 1));
    [[0.27, 1, 0], [-0.08, 0.95, -0.15], [-0.42, 0.95, -0.4], [-0.7, 0.75, -0.5]].forEach(([z, k, tilt]) =>
      r.add(b, plate, '#ffffff', skin(body, [0, 1.2 + Math.min(0, z) * 0.45, z], [0, 1, 0]), [tilt, 0, 0], [k, k, k], 0, { ...shiny, roughness: 0.5, vertexColors: true }));

    // Two thick lips that droop at the corners, with a little spike at each end
    const on = (from, dir) => { const p = skin(skull, [from[0], from[1] + HY, from[2] + HZ], dir); return [p[0], p[1] - HY, p[2] - HZ]; };
    const lip = dy => [-1.45, -1.1, -0.7, -0.25, 0.25, 0.7, 1.1, 1.45].map(a => on([0, -0.12 - 0.13 * (a / 1.45) ** 2 + dy, 0.6], [Math.sin(a), 0, Math.cos(a)]));
    for (const dy of [0.032, -0.032]) r.add(head, tube(lip(dy), u => 0.004 + 0.045 * Math.sqrt(Math.sin(Math.min(1, Math.max(0, u)) * PI)), 48, 14), lips, ...plain, 0.1, shiny);
    for (const s of [-1, 1]) {
      const c = lip(0)[s < 0 ? 0 : 7];
      r.add(head, cone(0.036, 0.16, 14), '#d9dade', [c[0] + s * 0.02, c[1] - 0.05, c[2] - 0.01], [0, 0, -s * 2.6], [1, 1, 1], 0, shiny);
      r.add(head, new THREE.SphereGeometry(0.022, 12, 8), '#1f3b66', on([0, 0, 0.6], [s * 0.1, 0.04, 0.35]), [], [1.1, 0.7, 0.5], 0, shiny);
      r.livelyEye(head, s * 0.235, 0.185, 0.665, 0.17, ['#ffc02e', '#c85a0c'], '#3f70b3', s * 0.3, -s * 0.24);
    }

    // Wings, built for the left side and mirrored: shoulder, elbow, front tip and back tip.
    // The drawing has two slightly different wings; Goran's family chose equal ones, with a blue edge on both sides of the fan.
    const E = V(0.32, 0.7, 0.08), T = V(0.94, 1.32, -0.4), L = V(0.74, 0.38, -0.74), S = V(0, 0, 0);
    const ax = T.clone().sub(E), ay = L.clone().sub(E), spread = ax.angleTo(ay), nz = ax.clone().cross(ay).normalize(); ax.normalize();
    const place = new THREE.Matrix4().makeBasis(ax, nz.clone().cross(ax), nz).setPosition(E), along = (p, q, k) => p.clone().lerp(q, k).toArray();
    const fan = once('goran-fan', () => pleats(1.02, 0.02, spread - 0.02, 10, { cup: 0.05, pleat: 0.05, deep: 0.17, thick: 0.05,
      paint: (u, v, w) => mix(mix('#f39a1f', '#ffe23d', v * 1.5), v > 0.93 ? '#fff3a0' : '#c98a12', v > 0.93 ? (v - 0.93) * 12 : (1 - w) ** 3 * 0.75) }).applyMatrix4(place));
    const limbs = once('goran-arm', () => [tube([along(S, E, -0.1), along(S, E, 0.45), along(S, E, 0.92), along(E, T, 0.1), along(E, T, 0.55), along(E, T, 1.05)], u => blunt(u) * (0.155 - 0.115 * u), 34, 14),
      tube([along(E, L, -0.04), along(E, L, 0.5), along(E, L, 1.07)], u => blunt(u, 0.9) * (0.075 - 0.035 * u), 18, 12)].map(g => tint(g, coat)));
    // Webbing between the back bar and the body, hanging a little, with veins
    const B = V(0.1, -0.08, -0.38), sail = once('goran-sail', () => sheet((u, v) => {
      const p = E.clone().lerp(L, u * 0.98).lerp(S.clone().lerp(B, u), v), sag = Math.sin(v * PI) * u; p.x += 0.05 * sag; p.z += 0.13 * sag * u; return p.toArray();
    }, 24, 14, () => 0.035, (u, v) => mix(mix('#3f70b3', '#8db4de', u * 0.8), '#2b5290', Math.max(0, 1 - Math.abs(((v * 4 + u * 0.4) % 1) - 0.5) * 9) * 0.7)));
    for (const s of [-1, 1]) {
      const a = r.joint(b, s * 0.25, 1.37, -0.04, r.arms); a.userData = { rest: -0.12, swing: 0.17, beat: 2.6, raise: 0.4 };
      const w = r.joint(a, 0, 0, 0); w.scale.x = s;
      for (const g of limbs) r.add(w, g, '#ffffff', ...plain, 0, hide);
      r.add(w, sail, '#ffffff', ...plain, 0, web); r.add(w, fan, '#ffffff', ...plain, 0.015, web);
    }

    // Broad tail fan with a fringe
    const fin = r.joint(tail, 0, 0, 0); fin.rotation.x = -0.42;
    r.add(fin, once('goran-fin', () => pleats(0.74, PI / 2 - 0.72, PI / 2 + 0.72, 10, { deep: 0.18, pleat: 0.045, cup: -0.07, thick: 0.1, straight: 1,
      paint: (u, v, w) => mix(mix(blue, deep, v * 1.1), v > 0.9 ? '#9cc3ea' : '#1f4179', v > 0.9 ? (v - 0.9) * 8 : (1 - w) ** 3 * 0.6) }).rotateX(-PI / 2)), '#ffffff', ...plain, 0, web);

    // Brown fluff for feet
    const foot = once('goran-foot', () => {
      const fluff = [egg([0, 0, 0], [0.15, 0.09, 0.2])];
      for (let i = 0; i < 46; i++) { const y = 0.95 - i / 45 * 1.7, q = Math.sqrt(1 - Math.min(1, y * y)), a = i * 2.4; fluff.push(egg([Math.cos(a) * q * 0.145, y * 0.08, Math.sin(a) * q * 0.2], [0.046, 0.042, 0.046])); }
      return sculpt(melt(0.012, ...fluff), 0.021, (x, y, z, up) => mix('#5d2f24', '#b0694c', 0.45 + up * 0.55));
    });
    legs.forEach((l, i) => r.add(l, foot, '#ffffff', [i ? 0.03 : -0.03, -0.79, 0.05], [], [1, 1, 1], 0, wool));
    r.float = true; r.weight = 0.95; r.mouth.set(0, 1.4, 1.45);
  },

  // Follows a drawing, by way of a design sheet: very tall striped hat, long beak-like nose, bell-shaped body, wire arms, flower hands, clown shoes.
  // The drawing wins over the sheet: nose to one side, body leaning a little, two different arms and hands, legs close together.
  dziwak(r) {
    const skinTone = '#e6d334', red = '#a83a2a', blue = '#3f62a8', violet = '#74408f', green = '#4f8a35', black = '#1b1a1f';
    const paint = { flatShading: false, vertexColors: true, roughness: 0.6, skin: { size: 1.4, scales: 0, relief: 0, crayon: 0.17, spots: 0 } };
    const shiny = { flatShading: false, roughness: 0.4 }, plain = [[], [], [1, 1, 1]];
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, paint);

    // Body: a slightly crooked bell. The edge between green and violet slopes, as drawn.
    const bell = once('dziwak-body', () => spun([[0, 0.375, 0, 0], [0, 0.378, 0.1, 0.09], [0, 0.405, 0.19, 0.17], [0, 0.47, 0.237, 0.21], [0, 0.56, 0.25, 0.225], [0, 0.68, 0.25, 0.225], [0, 0.79, 0.232, 0.21], [0.01, 0.9, 0.19, 0.175],
      [0.03, 1.02, 0.12, 0.115], [0.045, 1.09, 0.083, 0.083], [0.05, 1.112, 0.07, 0.07], [0.05, 1.1, 0.045, 0.045]], 110, 36, (x, y) => y > 0.775 + x * 0.12 + Math.sin(x * 9) * 0.008 ? green : y > 0.695 ? violet : y > 0.597 ? blue : y > 0.5 ? violet : blue));
    put(r.body, bell);

    // Long neck and small head in one piece, turning at the collar
    const J = [0.05, 1.08, 0], head = r.head = r.joint(r.body, ...J);
    const shape = [[0, -0.05, 0.06], [0, 0.04, 0.052], [-0.006, 0.14, 0.043], [-0.008, 0.24, 0.046], [-0.004, 0.32, 0.07], [0, 0.39, 0.115], [0, 0.46, 0.15], [0, 0.54, 0.163], [0, 0.62, 0.15], [0, 0.68, 0.09], [0, 0.7, 0]];
    put(head, once('dziwak-head', () => spun(shape.map(([x, y, w]) => [x, y, w, w * 0.98]), 70, 36, (x, y) => mix('#d9c42a', skinTone, (y - 0.1) / 0.3))));
    const wide = y => { const i = Math.max(1, shape.findIndex(k => k[1] >= y)), a = shape[i - 1], b = shape[i]; return a[2] + (b[2] - a[2]) * ease((y - a[1]) / (b[1] - a[1])); };
    const on = (a, y, out = 0) => [Math.sin(a) * (wide(y) + out), y, Math.cos(a) * (wide(y) + out)];
    // Round eyes with a black outline
    for (const [x, y] of [[-0.068, 0.538], [0.07, 0.548]]) {
      const e = r.livelyEye(head, x, y, 0.124, 0.052, ['#17151a', '#17151a'], '#d8c42c', x * 5.6, -x * 5);
      r.add(e, new THREE.TorusGeometry(0.0525, 0.0065, 8, 32), black, [0, 0, 0.024], [], [1, 1, 1], 0, shiny);
    }
    // The nose points forward, down and to one side
    const nose = once('dziwak-nose', () => tint(tube([[0, 0.475, 0.12], [-0.07, 0.42, 0.245], [-0.15, 0.35, 0.37], [-0.235, 0.265, 0.495]], u => 0.004 + 0.036 * (1 - u) ** 0.85, 30, 18), (x, y, z) => mix('#e8c02e', '#e89a26', (z - 0.13) / 0.3)));
    put(head, nose);
    // Open violet smile, a little fuller in the middle
    const smile = [-0.62, -0.4, -0.15, 0.12, 0.38, 0.66].map(a => on(a, 0.383 + 0.055 * (a / 0.66) ** 2, 0.001));
    r.add(head, tube(smile, u => 0.002 + 0.017 * Math.sin(Math.min(1, Math.max(0, u)) * PI) ** 0.8, 30, 12), '#7b2f86', ...plain, 0.05, shiny);

    // The hat sways on its black band. It leans to one side and a little back.
    const hat = r.joint(head, 0.004, 0.612, 0, r.tail);
    put(hat, once('dziwak-hat', () => spun([[0, -0.01, 0.13, 0.13], [0, 0, 0.158, 0.155], [0.018, 0.09, 0.143, 0.14], [0.055, 0.2, 0.128, 0.122], [0.115, 0.31, 0.124, 0.107], [0.195, 0.42, 0.12, 0.093], [0.285, 0.52, 0.113, 0.08], [0.375, 0.62, 0.1, 0.066],
      [0.462, 0.72, 0.075, 0.047], [0.515, 0.785, 0.045, 0.029], [0.533, 0.808, 0.02, 0.014], [0.536, 0.813, 0, 0]].map(([x, y, a, b]) => [x, y, a, b, -0.26 * (y / 0.813) ** 1.6]), 120, 32,
    (x, y) => [[0.2, 0.03], [0.41, 0.031], [0.605, 0.027], [0.735, 0.023]].some(([m, h]) => Math.abs(y - m) < h) ? blue : red)));
    r.add(hat, new THREE.TorusGeometry(0.15, 0.025, 12, 40).rotateX(PI / 2), black, [0, 0.006, 0], [], [1, 0.95, 1], 0, shiny);

    // Arms like bent wire and hands like flowers. The two sides differ, as drawn.
    [{ at: [-0.15, 0.945, 0], wire: [[0.03, -0.02, 0], [-0.075, 0.07, 0.015], [-0.155, 0.17, 0.03], [-0.2, 0.28, 0.035], [-0.205, 0.38, 0.03]], fingers: [[70, 0.18], [112, 0.155], [146, 0.165], [180, 0.18], [226, 0.155]] },
      { at: [0.185, 0.965, 0], wire: [[-0.03, -0.02, 0], [0.085, 0.055, 0.015], [0.17, 0.15, 0.03], [0.215, 0.25, 0.035], [0.225, 0.31, 0.03]], fingers: [[101, 0.18], [70, 0.21], [37, 0.215], [6, 0.195], [-31, 0.185]] }].forEach(({ at, wire, fingers }, i) => {
      const a = r.joint(r.body, ...at, r.arms); a.userData = { rest: -0.12, swing: 0.24, beat: 2.4, shift: 1.9, raise: 0.3, punch: -0.75 }; // hands swing forward to blow kisses
      r.add(a, tube(wire, () => 0.0135, 26, 10), black, ...plain, 0, shiny);
      const hand = once('dziwak-hand' + i, () => sculpt(melt(0.014, egg([0, 0, 0], [0.036, 0.036, 0.024]), ...fingers.map(([d, l]) => petal(d * PI / 180, l))), 0.0135, () => skinTone));
      const palm = r.joint(a, ...wire[4], r.hands); put(palm, hand); r.limber(a, wire[2], wire[4], { out: i ? 1 : -1, hands: [palm] });
    });

    // Thin legs close together, black cuffs, big shoes pointing outwards
    const shoe = once('dziwak-shoe', () => {
      const whole = melt(0.07, stick([0, 0.045, -0.02], 0.045, [0, 0.055, 0.06], 0.06), egg([0, 0.055, 0.15], [0.085, 0.09, 0.125])), flat = (x, y, z) => Math.max(whole(x, y, z), -y);
      flat.min = [...whole.min]; flat.max = whole.max; return sculpt(flat, 0.018, (x, y) => mix('#7d2a20', red, y / 0.04));
    });
    for (const s of [-1, 1]) {
      const l = r.joint(r.mount, 0.005 + s * 0.05, 0.47, 0, r.legs);
      put(l, once('dziwak-leg', () => tint(tube([[0, 0, 0], [0, -0.2, 0], [0, -0.39, 0]], () => 0.023, 6, 14), () => skinTone)));
      r.add(l, new THREE.TorusGeometry(0.027, 0.015, 10, 24).rotateX(PI / 2), black, [0, -0.372, 0], [], [1, 1.1, 1], 0, shiny);
      put(l, shoe, [s * 0.012, -0.47, 0], [0, s * 1.12, 0]);
    }
    r.weight = 0.9; r.mouth.set(0, 1.47, 0.35);
  },

  // Follows a drawing seen from the side: white head, spiky comb, scarf in the wind, colourful wings, and two enormous arms that flex.
  // The artist then asked for a metal beak, a light scarf, a T-shirt, arms in the colour of the legs, and fluffy feathers with a real rooster tail.
  kogut(r) {
    const navy = '#27407f', navy2 = '#182a5c', white = '#f6f3ea', orange = '#f58a1f', flame = '#f2491d', violet = '#7b2cb0', pink = '#f07fce', red = '#ee3b4b', gold = '#ffa11f';
    const paint = { flatShading: false, vertexColors: true, roughness: 0.6, skin: { size: 1.4, scales: 0, relief: 0, crayon: 0.14, spots: 0 } };
    const shiny = { flatShading: false, roughness: 0.45 }, plain = [[], [], [1, 1, 1]];
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, paint);

    const cutOff = (a, b) => { const h = Math.max(0.035 - Math.abs(a - b), 0) / 0.035; return Math.max(a, b) + h * h * 0.035 / 4; }; // cuts a shape with a rounded edge
    const trunk = melt(0.2, egg([0, 0.7, 0], [0.295, 0.42, 0.28]), stick([0, 0.68, -0.15], 0.27, [0, 0.54, -0.6], 0.14), stick([0, 0.95, 0.07], 0.17, [0, 1.3, 0.07], 0.12));
    put(r.body, once('kogut-body', () => sculpt(trunk, 0.056, (x, y, z, up) => mix(navy, up > 0 ? '#3a5aa6' : navy2, Math.abs(up) * 0.8))));
    // T-shirt: a thin layer over the body, with red hems. The sleeves belong to the arms.
    const hem = (y, z) => y - 0.6 + Math.min(0, z + 0.1) * 0.75;
    put(r.body, once('kogut-shirt', () => { const f = (x, y, z) => cutOff(trunk(x, y, z) - 0.026, Math.max(-hem(y, z) * 0.8, y - 1.2)); f.min = [-0.4, 0.5, -0.65]; f.max = [0.4, 1.22, 0.4]; return sculpt(f, 0.03, (x, y, z, up) => hem(y, z) < 0.062 ? '#d8283a' : mix('#ffffff', '#c3cce0', -up * 0.7)); }));

    // Feathers: soft leaves with a pale quill, darker at the root and lighter at the frayed tip
    const leaf = (long, w, colour, at) => { const g = sheet((u, v) => at(u, (v - 0.5) * 2 * w * (0.12 + 0.88 * Math.sin(Math.min(1, 0.1 + u * 0.9) * PI) ** 0.62) * (1 - 0.06 * Math.abs(Math.sin(u * 19)))), 10, 4, (u, v) => 0.022 * (1 - 0.6 * u) * (1.15 - Math.abs(v - 0.5) * 1.6),
      (u, v) => mix(mix(colour, '#1d1238', 0.5 - u * 1.2), '#ffffff', Math.abs(v - 0.5) < 0.05 ? 0.16 : Math.max(0, u - 0.7) * 0.5)); g.userData.runs = [[g.attributes.position.count, colour]]; return g; }; // runs: the colour of every feather, for js/paint.js
    const wing = once('kogut-wing', () => {
      const parts = [], row = (n, y, x, a0, a1, l0, l1, w, colours) => { for (let i = 0; i < n; i++) {
        const k = i / (n - 1), a = a0 + (a1 - a0) * k, long = l0 + (l1 - l0) * k, d = V(0, -Math.cos(a), -Math.sin(a)), q = V(1, 0, 0), m = new THREE.Matrix4().makeBasis(d.clone().cross(q), d, q).setPosition(x + i * 0.004, y - k * 0.03, 0.02 - k * 0.3);
        parts.push(leaf(long, w, colours[i % colours.length], (u, p) => [p, u * long, 0.05 * Math.sin(u * PI) + 0.07 * u * u - p * p * 2.2]).applyMatrix4(m));
      } };
      row(7, -0.13, 0, 0.12, 1.22, 0.42, 0.76, 0.092, [violet, pink, red, violet, pink, gold, violet]); // the seven colours of the drawing
      row(6, -0.06, 0.026, 0.16, 1.2, 0.29, 0.5, 0.086, [pink, red, violet, pink, gold, red]);
      row(6, 0.0, 0.05, 0.2, 1.2, 0.18, 0.3, 0.082, ['#9a4bd0', '#f59ad9', '#9a4bd0', '#f4606c', '#9a4bd0', '#f59ad9']);
      const all = mergeGeometries(parts); all.userData = { runs: parts.flatMap(g => g.userData.runs) }; return all;
    });
    const down = once('kogut-down', () => sculpt(melt(0.02, ...Array.from({ length: 11 }, (_, i) => { const k = i / 10; return egg([0.035 + (i % 2) * 0.012, 0.035 - k * 0.06 + (i % 3) * 0.014, 0.05 - k * 0.36], [0.05, 0.06, 0.055]); })), 0.028, (x, y, z, up) => mix('#8a3cc4', '#f3b4e6', 0.3 + up * 0.5)));
    for (const s of [-1, 1]) { const w = r.joint(r.body, s * 0.285, 1.0, -0.02, r.wings), m = r.joint(w, 0, 0, 0); m.scale.x = s; m.rotation.y = s * 0.13; put(m, wing); put(m, down); }

    // A rooster's tail: long feathers that rise from the back and curl down again
    for (let i = 0; i < 11; i++) {
      const side = i - 5, far = Math.abs(side), long = 1.2 - far * 0.09, rise = 1.62 - far * 0.13, bend = 2.35 - far * 0.08, roll = (side < 0 ? -1 : 1) * (0.95 - far * 0.09);
      const base = r.joint(r.body, side * 0.018, 0.66 - far * 0.012, -0.62 + far * 0.012), j = r.joint(base, 0, 0, 0, r.tail); base.rotation.y = side * -0.17;
      put(j, once('kogut-tail' + i, () => leaf(long, 0.105, [violet, gold, pink, '#3a5fc4', red, violet, red, '#3a5fc4', pink, gold, violet][i], (u, p) => {
        const a = rise - bend * u, y = long / bend * (Math.cos(a) - Math.cos(rise)), z = -long / bend * (Math.sin(rise) - Math.sin(a)); return [p * Math.cos(roll), y + p * Math.sin(roll) * Math.cos(a), z + p * Math.sin(roll) * Math.sin(a)];
      })));
    }

    // Scarf of thin cloth: loose folds around the neck, a knot, and two ends that flutter
    const silk = { flatShading: false, vertexColors: true, roughness: 0.55 }, cloth = (v, u) => mix('#e23446', '#a81426', 0.5 + 0.5 * Math.sin(v * 15 + u * 5));
    r.add(r.body, once('kogut-scarf', () => sheet((u, v) => { const a = u * PI * 2, q = 0.178 - 0.026 * v + 0.013 * Math.sin(v * 15 + Math.sin(a) * 1.6) + 0.006 * Math.sin(a * 5 + v * 4); return [-Math.sin(a) * q, 1.165 + v * 0.215 + 0.018 * Math.cos(a + 0.6), 0.07 - Math.cos(a) * q]; }, 36, 10, () => 0.01, (u, v) => cloth(v, u))), '#ffffff', ...plain, 0, silk);
    r.add(r.body, new THREE.SphereGeometry(0.052, 16, 12), '#c2202f', [0.02, 1.27, -0.12], [], [1, 1.1, 0.75], 0, shiny);
    for (const [long, w, y, speed] of [[0.72, 0.17, 0.42, 5], [0.5, 0.14, 0.12, 5.8]]) cloth3d(r, r.joint(r.body, 0.02, 1.27, -0.13), 22, 5, (u, v, k, lift) => {
      const p = (v - 0.5) * w * (0.55 + 0.45 * Math.min(1, u * 4)), b = u * (0.07 + lift * 0.04); return [0.4 * p + b * Math.sin(u * 5 - k * speed), y * u - 0.13 * u * u + b * Math.sin(u * 6.5 - k * speed + 1) + p * 0.92, -long * u + p * 0.1];
    }, (u, v) => cloth(v, u), silk).geometry.name = 'kogut-cloth';

    // Head with a beak that opens
    const head = r.head = r.joint(r.body, 0, 1.3, 0.07);
    put(head, once('kogut-head', () => sculpt(melt(0.1, egg([0, 0.31, 0.05], [0.185, 0.195, 0.195]), stick([0, -0.02, 0], 0.11, [0, 0.2, 0.03], 0.13)), 0.035, (x, y, z, up) => mix(white, '#cfd6e6', -up * 0.7))));
    const half = (k, lo) => once('kogut-beak' + lo, () => { const f = melt(0.03, stick([0, 0, 0], 0.092 * k, [0, -0.035 * k, 0.16], 0.055 * k), stick([0, -0.035 * k, 0.16], 0.055 * k, [0, -0.075 * k, 0.27], 0.012)), c = (x, y, z) => Math.max(f(x, y, z), lo ? y + 0.018 : -y - 0.018 - z * 0.25); c.min = f.min; c.max = f.max; return sculpt(c, 0.02, (x, y, z, up) => mix('#8f98a6', '#eef3f8', 0.5 + up * 0.5)); });
    const steel = { flatShading: false, vertexColors: true, roughness: 0.2, metalness: 0.92 }, shine = mesh => { mesh.material.envMap = metalSky(); mesh.material.envMapIntensity = 1.5; };
    shine(r.add(head, half(1, 0), '#ffffff', [0, 0.275, 0.2], [], [1, 1, 1], 0, steel));
    for (const s of [-1, 1]) shine(r.add(head, new THREE.SphereGeometry(0.0125, 12, 8), '#ffffff', [s * 0.083, 0.287, 0.235], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.25, metalness: 0.9 })); // rivets
    const jaw = r.joint(head, 0, 0.262, 0.2, r.jaws); jaw.userData.open = 0.6;
    shine(r.add(jaw, half(0.92, 1), '#ffffff', [0, 0.012, 0], [], [1, 1, 1], 0, steel));
    r.add(jaw, new THREE.SphereGeometry(0.05, 14, 10), '#e2566a', [0, -0.012, 0.07], [], [0.9, 0.35, 1.7], 0, shiny);
    r.add(jaw, once('kogut-wattle', () => sculpt(melt(0.03, egg([0, -0.1, 0.02], [0.045, 0.06, 0.05]), egg([0, -0.17, 0.045], [0.05, 0.055, 0.055]), egg([0.01, -0.21, 0], [0.045, 0.05, 0.05]), egg([-0.01, -0.15, -0.025], [0.04, 0.05, 0.045])), 0.022, () => flame)), '#ffffff', [0, 0, 0.03], [], [1, 1, 1], 0, paint);
    for (const s of [-1, 1]) {
      const a = s * 0.78, e = r.livelyEye(head, Math.sin(a) * 0.135, 0.355, 0.05 + Math.cos(a) * 0.135, 0.084, ['#7fa3c4', '#3d6288'], '#dcdde4', a, -s * 0.42);
      r.add(e, new THREE.TorusGeometry(0.0855, 0.0095, 8, 32), '#2b3f8c', [0, 0, 0.04], [], [1, 1, 1], 0, shiny);
    }
    const comb = r.joint(head, 0, 0.44, 0.03, r.tail);
    put(comb, once('kogut-comb', () => sculpt(melt(0.035, ...[0.78, 0.55, 0.34, 0.13, -0.08, -0.3, -0.53, -0.78, -1.05].map((a, i) => { const l = 0.3 + (i % 2) * 0.035; return stick([0, Math.cos(a) * 0.05, Math.sin(a) * 0.09], 0.045, [0, Math.cos(a) * l, Math.sin(a) * l], 0.008); })), 0.024, (x, y) => mix('#d92a16', '#ff7a1f', y / 0.3))));

    // The arms: the elbow pumps and the biceps swells
    const flesh = (x, y, z, up) => mix(orange, '#c4600c', -up * 0.75), biceps = melt(0.06, stick([-0.06, -0.01, 0], 0.115, [0.2, 0.03, 0], 0.115), stick([0.2, 0.03, 0], 0.115, [0.44, 0.08, 0], 0.095), egg([0.25, 0.12, 0.01], [0.15, 0.095, 0.11]));
    const upper = once('kogut-upper', () => sculpt(biceps, 0.032, flesh));
    const sleeve = once('kogut-sleeve', () => { const cuff = (x, y) => x + y * 0.25 - 0.2, f = (x, y, z) => cutOff(biceps(x, y, z) - 0.028, cuff(x, y)); f.min = [-0.25, -0.2, -0.2]; f.max = [0.3, 0.26, 0.2]; return sculpt(f, 0.028, (x, y, z, up) => cuff(x, y) > -0.052 ? '#d8283a' : mix('#ffffff', '#c3cce0', -up * 0.7)); });
    const fore = once('kogut-fore', () => sculpt(melt(0.05, stick([0, 0, 0], 0.095, [0.015, 0.17, 0], 0.13), stick([0.015, 0.17, 0], 0.13, [0, 0.4, 0], 0.07), egg([0, 0.49, 0], [0.105, 0.09, 0.085])), 0.032, flesh));
    const fist = once('kogut-fist', () => sculpt(melt(0.012, ...[-0.084, -0.028, 0.028, 0.084].map((x, i) => egg([x, 0.555 - Math.abs(i - 1.4) * 0.008, 0.025], [0.033, 0.062, 0.085])), stick([-0.1, 0.46, 0.05], 0.036, [0.015, 0.485, 0.1], 0.034)), 0.02, () => '#ff9c35'));
    const elbows = [-1, 1].map((s, i) => {
      const a = r.joint(r.body, s * 0.22, 1.02, 0.06, r.arms); a.userData = { rest: i ? 0.2 : -0.02, swing: 0.09, beat: 2.2, shift: 1.2, raise: 0.15, punch: -0.45 };
      const m = r.joint(a, 0, 0, 0); m.scale.x = s;
      const S = r.joint(m, 0, 0, 0), up = r.joint(S, 0, 0, 0), e = r.joint(S, 0.44, 0.08, 0); r.limber(a, [0.44, 0.08, 0], [0.34, 0.57, 0], { root: S, elbowJoint: e, idle: ['drawn', 'drawn', 'drawn', 'wave', 'open', 'hip'] }); put(up, upper); put(up, sleeve); put(e, fore); put(e, fist); return [e, up];
    });
    r.ticks.push((k, lift) => elbows.forEach(([, up], i) => { const f = Math.max(lift, ease(span(Math.sin(k * 2.2 + i * 2.4), -0.2, 0.8))); up.scale.y = 1 + f * 0.13; }));

    // Chicken legs with three toes in front and one behind
    const foot = once('kogut-foot', () => [tube([[0, 0.05, -0.02], [0, -0.12, 0], [0, -0.33, 0]], () => 0.026, 8, 10), ...[[-0.6, 0.17], [0, 0.2], [0.6, 0.17], [PI, 0.12]].map(([a, l]) => tube([[0, -0.32, 0], [Math.sin(a) * l * 0.5, -0.335, Math.cos(a) * l * 0.5], [Math.sin(a) * l, -0.352, Math.cos(a) * l]], u => 0.026 - 0.019 * u, 8, 8))]);
    for (const s of [-1, 1]) { const l = r.joint(r.mount, s * 0.13, 0.36, 0, r.legs); for (const g of foot) r.add(l, g, orange, ...plain, 0, shiny); }
    r.weight = 1; r.mouth.set(0, 1.55, 0.55);
  },

  // Follows a drawing, by way of a design sheet: four soft rings, a curled tip, spring arms and legs, and a plunger carried like a sword.
  mokakka(r) {
    const brown = '#96602c', dark = '#5e3716', light = '#b87d40', limb = '#7d4a70', ink = '#1a1412', shiny = { flatShading: false, roughness: 0.38 }, gloss = { ...shiny, vertexColors: true }, plain = [[], [], [1, 1, 1]];
    const soft = (x, y, z, up) => up > 0 ? mix(brown, light, up * 0.8) : mix(brown, dark, -up), put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, gloss);
    // Four rings that wobble like jelly
    const rings = [[0.7, 0.77, 0.165, 0.012], [0.945, 0.62, 0.13, -0.015], [1.145, 0.49, 0.11, 0.015], [1.31, 0.375, 0.1, -0.01]].map(([y, w, h, tilt], n) => {
      const g = r.joint(r.body, 0, y, 0); g.rotation.z = tilt;
      put(g, once('mokakka-ring' + n, () => spun([[0, 0], [0.5, 0], [0.82, 0], [0.94, 0], ...[-90, -65, -40, -15, 15, 40, 65, 90].map(d => [1, d]), [0.94, 1], [0.82, 1], [0.5, 1], [0, 1]].map(([k, d], i) => { const flat = i < 4 ? -90 : i > 11 ? 90 : d, q = (w - h) * k + h * Math.cos(flat * PI / 180); return [0, h * Math.sin(flat * PI / 180), q, q * 0.84]; }), 38, 32, soft)));
      return g;
    });
    // A small star of thin lines on the lowest ring
    const star = r.joint(rings[0], -0.555, 0.045, 0.437); star.rotation.set(-0.27, -0.727, 0, 'YXZ');
    for (let i = 0; i < 4; i++) r.add(star, new THREE.CapsuleGeometry(0.008, 0.11, 3, 6), dark, [], [0, 0, i * PI / 4 + 0.1], [1, 1, 1], 0, shiny);

    const head = r.head = r.joint(r.body, 0, 1.385, 0);
    const drop = melt(0.045, melt(0.12, egg([0.075, 0.28, 0], [0.285, 0.28, 0.28]), egg([0, 0.08, 0], [0.275, 0.14, 0.26]), stick([0.08, 0.42, 0], 0.18, [-0.09, 0.545, 0], 0.115)), stick([-0.09, 0.545, 0], 0.115, [-0.27, 0.565, 0], 0.075), stick([-0.27, 0.565, 0], 0.075, [-0.385, 0.49, 0], 0.045), stick([-0.385, 0.49, 0], 0.045, [-0.385, 0.385, 0], 0.014));
    put(head, once('mokakka-head', () => sculpt(drop, 0.033, soft)));
    const on = (x, y, out = 0) => { const p = skin(drop, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    // The artist asked for natural eyes without black outlines, a round nose, and a curled Spanish moustache with the smile below it
    for (const x of [-0.068, 0.142]) r.livelyEye(head, x, 0.36, on(x, 0.36)[2] - 0.028, 0.085, ['#b98545', '#5f3a17'], '#a5682f', x * 0.7, -x * 0.6);
    const nz = on(0.037, 0.26)[2];
    put(head, once('mokakka-nose', () => sculpt(melt(0.04, stick([0, 0.075, -0.02], 0.022, [0, 0.02, 0.03], 0.036), egg([0, -0.005, 0.045], [0.052, 0.048, 0.052]), egg([-0.043, -0.012, 0.012], [0.03, 0.03, 0.034]), egg([0.043, -0.012, 0.012], [0.03, 0.03, 0.034])), 0.018, (x, y, z, up) => up > 0 ? mix('#a66a33', '#cf9455', up * 0.8) : mix('#a66a33', dark, -up * 0.8))), [0.037, 0.262, nz]);
    const whisker = [-1, 1].map(q => {
      const g = r.joint(head, 0.037, 0.2, nz + 0.012), z = x => on(0.037 + q * Math.min(x, 0.15), 0.19)[2] - nz + 0.012;
      const pts = [[-0.012, 0.004], [0.05, -0.012], [0.11, -0.03], [0.17, -0.018], [0.215, 0.028], [0.215, 0.078], [0.178, 0.09], [0.162, 0.066]].map(([x, y]) => [q * x, y, z(Math.max(0, x))]);
      r.add(g, tube(pts, u => 0.006 + 0.03 * Math.sin(Math.min(1, Math.max(0, 0.16 + u * 0.84)) * PI) ** 1.3 * (1 - u * 0.55), 44, 14), '#2b1a12', ...plain, 0, { flatShading: false, roughness: 0.5 }); return g;
    });
    const smile = [[-0.1, 0.142], [-0.07, 0.112], [0.0, 0.094], [0.075, 0.094], [0.145, 0.112], [0.175, 0.142]];
    r.add(head, tube(smile.map(p => on(p[0], p[1], 0.001)), u => 0.0095 * blunt(u, 0.93) * blunt(1 - u, 0.93), 30, 10), ink, ...plain, 0, shiny);
    const m = r.joint(head, ...on(0.037, 0.098, -0.014), r.mouths); r.add(m, new THREE.SphereGeometry(1, 24, 16), '#4a1620', [], [], [0.115, 0.07, 0.036], 0, shiny); r.add(m, new THREE.SphereGeometry(1, 16, 12), '#e2707c', [0, -0.03, 0.018], [], [0.065, 0.025, 0.023], 0, shiny);

    // Springs: rings on a stretchy core
    const spring = (parent, n, R, t, long) => {
      const coil = new THREE.TorusGeometry(R, t, 9, 22).rotateX(PI / 2), core = r.add(parent, new THREE.CylinderGeometry(R * 0.8, R * 0.8, long, 14).translate(0, long / 2, 0), '#54304b', ...plain, 0, shiny);
      const c = Array.from({ length: n }, (_, i) => r.add(parent, coil, limb, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0, shiny));
      return st => { core.scale.y = st; c.forEach((x, i) => { x.position.y = (i + 0.5) / n * long * st; }); };
    };
    const hold = once('mokakka-fist', () => sculpt(melt(0.018, egg([0, 0, -0.01], [0.075, 0.1, 0.07]), ...[-0.066, -0.022, 0.022, 0.066].map(y => stick([-0.065, y, 0.045], 0.027, [0.06, y, 0.058], 0.025)), stick([0.06, 0.05, 0.02], 0.03, [0.03, 0.125, 0.05], 0.026)), 0.02, () => limb));
    const open = once('mokakka-hand', () => sculpt(melt(0.018, egg([0, 0.09, 0], [0.088, 0.1, 0.045]), ...[-0.06, -0.02, 0.02, 0.06].map((x, i) => stick([x, 0.14, 0], 0.027, [x * 1.7, 0.285 - Math.abs(i - 1.5) * 0.02, 0], 0.024)), stick([-0.055, 0.06, 0], 0.03, [-0.15, 0.17, 0.02], 0.025)), 0.02, () => limb));
    const cup = once('mokakka-cup', () => spun([[0, 0, 0], [0, 0.005, 0.045], [0, 0.05, 0.06], [0, 0.09, 0.14], [0, 0.18, 0.205], [0, 0.3, 0.22], [0, 0.325, 0.245], [0, 0.355, 0.245], [0, 0.365, 0.22], [0, 0.33, 0.195], [0, 0.2, 0.17], [0, 0.12, 0.09], [0, 0.11, 0]].map(([x, y, w]) => [x, y, w, w]), 48, 32, (x, y, z) => mix('#d9480f', '#ff8a2b', y / 0.36)));
    const parts = [{ at: [-0.42, 1.17, 0.04], tilt: 1.0, long: 0.36 }, { at: [0.42, 1.17, 0.04], tilt: -0.88, long: 0.4 }].map(({ at, tilt, long }, i) => {
      const a = r.joint(r.body, ...at, r.arms); a.userData = { rest: 0, swing: 0.15, beat: 2.2, shift: 1.7, raise: 0.4, punch: -0.6 };
      const g = r.joint(a, 0, 0, 0); g.rotation.z = tilt; const stretch = spring(g, 7, 0.062, 0.028, long);
      const wrist = r.joint(g, 0, long, 0); wrist.rotation.z = (i ? -0.62 : 0.06) - tilt; const h = r.joint(wrist, 0, 0, 0, i ? r.hands : null); // the plunger stays upright
      if (i) put(h, open);
      else { put(h, hold, [-0.03, 0.02, 0]); r.add(h, new THREE.CylinderGeometry(0.03, 0.033, 0.84, 16).translate(-0.03, -0.12, 0.01), '#5b3320', ...plain, 0, { ...shiny, roughness: 0.7 }); put(h, cup, [-0.03, 0.28, 0.01]); }
      r.limber(a, [-Math.sin(tilt) * long / 2, Math.cos(tilt) * long / 2, 0], [-Math.sin(tilt) * long, Math.cos(tilt) * long, 0], { out: i ? 1 : -1, stiff: true, upright: i ? null : wrist, idle: i ? ['drawn', 'drawn', 'wave', 'open'] : ['drawn', 'drawn', 'open'] });
      return [stretch, wrist, long];
    });
    const shoe = once('mokakka-foot', () => { const w = melt(0.06, egg([0, 0.07, 0.13], [0.115, 0.085, 0.24]), stick([0, 0.07, 0], 0.09, [0, 0.13, 0], 0.09)), f = (x, y, z) => Math.max(w(x, y, z), -y); f.min = [...w.min]; f.max = w.max; return sculpt(f, 0.026, (x, y) => mix('#5a3350', limb, y / 0.06)); });
    for (const s of [-1, 1]) { const l = r.joint(r.mount, s * 0.22, 0.6, 0, r.legs), g = r.joint(l, 0, -0.46, 0); spring(g, 6, 0.1, 0.038, 0.44)(1); put(l, shoe, [0, -0.6, 0], [0, s * 1.05, 0]); }
    r.ticks.push((k, lift) => {
      rings.forEach((g, i) => { g.position.x = Math.sin(k * 2.6 - i * 0.7) * 0.012 * (i + 1) * (1 + lift); g.scale.set(1 + Math.sin(k * 5.2 - i) * 0.008, 1, 1); });
      whisker.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (0.05 * Math.sin(k * 3.1) + 0.1 * Math.max(0, Math.sin(k * 0.8)) * Math.sin(k * 14) + lift * 0.22); }); // the moustache twitches
      head.position.x = Math.sin(k * 2.6 - 2.8) * 0.055 * (1 + lift);
      parts.forEach(([stretch, wrist, long], i) => { const st = 1 + Math.sin(k * 4.4 + i * 1.9) * 0.13 + lift * 0.45; stretch(st); wrist.position.y = long * st; });
    });
    r.weight = 1.3; r.mouth.set(0, 1.5, 0.45);
  },

  // Follows a drawing, by way of a design sheet: a flag that is alive. It hovers, and its sides flutter all the time while the face stays still.
  polmoki(r) {
    const white = '#fbfaf6', red = '#dc143c', blue = '#2c4596', ink = '#1b1a20', shiny = { flatShading: false, roughness: 0.45 }, plain = [[], [], [1, 1, 1]];
    const b = r.joint(r.body, 0, 0.18, 0), CY = 1.38, H = 0.61, W = 0.775, LINE = -0.105; // LINE: where white meets red
    const swell = q => (1 - Math.abs(q) ** 3.2) ** 0.55, bulge = (u, v) => 0.165 * swell(u) * swell(v);
    const wave = (u, v, k, lift) => ease(span(Math.abs(u), 0.64, 1)) * (0.085 + lift * 0.06) * Math.sin(u * 4.4 - k * 3.6 + v * 0.8);
    const us = Array.from({ length: 37 }, (_, i) => Math.sin((i / 18 - 1) * PI / 2)), vs = [...Array.from({ length: 23 }, (_, i) => Math.sin((i / 11 - 1) * PI / 2)).filter(v => Math.abs(v - LINE) > 0.03), LINE - 0.003, LINE + 0.003].sort((x, y) => x - y);
    const geo = new THREE.BufferGeometry(), nu = us.length, nv = vs.length, pos = new Float32Array(nu * nv * 6), col = [], tri = [], c = new THREE.Color();
    for (const side of [0, 1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      c.set(vs[j] < LINE ? red : white); col.push(c.r, c.g, c.b);
      if (i < nu - 1 && j < nv - 1) { const o = side * nu * nv + i * nv + j, q = [o, o + nv, o + nv + 1, o + 1]; if (side) q.reverse(); tri.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    }
    geo.setIndex(tri); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const flutter = (k, lift) => {
      let o = 0;
      for (const side of [1, -1]) for (const u of us) for (const v of vs) {
        const y = CY + v * H; pos[o++] = u * (W + 0.03 * Math.sin(y * 13 + (u > 0 ? 1.4 : 0) + Math.sin(k * 1.8) * 0.5)); pos[o++] = y + 0.014 * Math.sin(u * 6 - k * 2) * Math.abs(v); pos[o++] = side * bulge(u, v) + wave(u, v, k, lift);
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    };
    geo.name = 'polmoki-flag'; flutter(0, 0); geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.2;
    r.add(b, geo, '#ffffff', ...plain, 0, { flatShading: false, vertexColors: true, roughness: 0.75 });

    const front = (x, y, out = 0) => [x, y, bulge(x / W, (y - CY) / H) + out];
    for (const s of [-1, 1]) {
      const x = s * 0.285, e = r.livelyEye(b, ...front(x, 1.585, -0.062), 0.148, ['#5b8fd6', '#24509c'], '#eceef3');
      r.add(e, new THREE.TorusGeometry(0.1475, 0.015, 10, 44), blue, [0, 0, 0.08], [], [1, 1, 1], 0, shiny);
      const w = r.joint(b, ...front(s * 0.25, 1.835, 0.03), r.brows); w.userData = { tilt: 0.4, y: 1.835 };
      r.add(w, new THREE.CapsuleGeometry(0.034, 0.15, 6, 14).rotateZ(PI / 2), ink, [], [], [1, 1.05, 0.75], 0, shiny);
    }
    // The drawing shows one face: a smirk with a cross-stroke. The mouth sits on the line between white and red and changes with the mood.
    const my = CY + LINE * H; r.lips.push(lips(r, b, (x, y) => front(x + 0.01, my - 0.02 + y), 0.29, ink));
    const nick = r.joint(b, ...front(-0.285, my, 0.008)); r.add(nick, new THREE.CapsuleGeometry(0.018, 0.13, 5, 12), ink, [], [0, 0, -0.42], [1, 1, 0.8], 0, shiny);
    r.ticks.push(() => { const f = r.face, q = f ? ease(span(f.skew, 0.35, 0.95)) : 1; nick.visible = q > 0.02; nick.scale.setScalar(Math.max(0.01, q)); });

    // Wire arms with three petal fingers, wire legs with knees
    const arms = [{ wire: [[0, 0, 0], [-0.09, -0.05, 0.02], [-0.165, -0.17, 0.03], [-0.165, -0.3, 0.03], [-0.13, -0.38, 0.03]], fingers: [[-135, 0.16], [-95, 0.17], [-40, 0.14]] },
      { wire: [[0, 0, 0], [0.11, -0.03, 0.02], [0.195, -0.12, 0.03], [0.205, -0.27, 0.03], [0.135, -0.4, 0.03]], fingers: [[-150, 0.14], [-95, 0.17], [-45, 0.16]] }].map(({ wire, fingers }, i) => {
      const a = r.joint(b, (i ? 1 : -1) * 0.76, my, 0, r.arms); a.userData = { rest: 0.22, swing: 0.24, beat: 2.3, shift: 2, raise: 1.05, punch: 0.3 };
      r.add(a, tube(wire, () => 0.021, 26, 10), blue, ...plain, 0, shiny); r.add(a, new THREE.SphereGeometry(0.03, 14, 10), blue, ...plain, 0, shiny);
      const palm = r.joint(a, ...wire[4], r.hands); r.add(palm, once('polmoki-hand' + i, () => sculpt(melt(0.014, egg([0, 0, 0], [0.036, 0.036, 0.028]), ...fingers.map(([d, l]) => petal(d * PI / 180, l, 0.034))), 0.015, () => '#4a68c4')), '#ffffff', [], [], [1, 1, 1], 0, { ...shiny, vertexColors: true });
      r.limber(a, wire[2], wire[4], { out: i ? 1 : -1, hands: [palm], idle: ['drawn', 'down', 'wave', 'open', 'hip'] });
      return a;
    });
    [[-0.28, -0.5, -0.33], [0.24, 0.42, 0.23]].forEach(([hip, knee, heel]) => {
      const l = r.joint(b, hip, 0.82, 0, r.legs), K = [knee - hip, -0.3, 0.03], A = [heel - hip, -0.64, 0];
      for (const [p, q] of [[[0, 0, 0], K], [K, A]]) r.add(l, tube([p, p.map((v, i) => (v + q[i]) / 2), q], () => 0.021, 6, 10), blue, ...plain, 0, shiny);
      r.add(l, new THREE.SphereGeometry(0.03, 14, 10), blue, K, [], [1, 1, 1], 0, shiny);
      r.add(l, new THREE.SphereGeometry(1, 20, 14), '#4a68c4', [A[0] + Math.sign(hip) * 0.03, -0.67, 0.05], [0, Math.sign(hip) * 0.6, 0], [0.075, 0.05, 0.125], 0, shiny);
    });
    r.ticks.push((k, lift) => { flutter(k, lift); arms.forEach((a, i) => { a.position.z = wave(i ? 0.97 : -0.97, LINE, k, lift); }); });
    r.float = true; r.weight = 0.8; r.mouth.set(0, 1.45, 0.4);
  },

  // Follows the design sheet made from a child's drawing: a sitting cat with a pear-shaped body, light belly, uneven ears, small feet and a thick tail that rises behind it.
  pucik(r) {
    const brown = '#75503a', dark = '#40291c', high = '#8f684d', light = '#b48c68', pink = '#eb9db0', ink = '#1d120d', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.35 };
    const fur = { flatShading: false, vertexColors: true, roughness: 0.6, skin: { size: 1.2, scales: 0, relief: 0, crayon: 0.14, spots: 0 } };
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, fur), shade = (x, y, z, up) => up > 0 ? mix(brown, high, up * 0.8) : mix(brown, dark, -up * 0.8);
    // Body, thighs and hind feet are one piece
    const round = melt(0.3, egg([0, 0.53, -0.03], [0.53, 0.55, 0.43]), egg([0, 0.9, -0.03], [0.39, 0.42, 0.33])), foot = s => melt(0.03, stick([s * 0.4, 0.065, 0], 0.065, [s * 0.41, 0.065, 0.3], 0.062), egg([s * 0.41, 0.07, 0.34], [0.105, 0.07, 0.1]));
    const whole = melt(0.05, melt(0.07, round, egg([-0.39, 0.38, 0.03], [0.19, 0.31, 0.31]), egg([0.39, 0.38, 0.03], [0.19, 0.31, 0.31])), foot(-1), foot(1)), sits = (x, y, z) => { const a = whole(x, y, z), b = 0.004 - y, h = Math.max(0.05 - Math.abs(a - b), 0) / 0.05; return Math.max(a, b) + h * h * 0.0125; };
    sits.min = [...whole.min]; sits.max = whole.max;
    put(r.body, once('pucik-body', () => sculpt(sits, 0.043, (x, y, z, up) => mix(shade(x, y, z, up), light, z > 0.1 ? (1.04 - Math.hypot(x / 0.32, (y - 0.63) / 0.48)) / 0.13 : 0))));
    const toes = (parent, shape, x0, y0, z0) => { for (const x of [-0.032, 0.032]) r.add(parent, tube([0.8, 0.35, -0.05].map(e => skin(shape, [x0 + x, y0, z0], [0, Math.sin(e), Math.cos(e)])), u => 0.0085 * blunt(u, 0.85) * blunt(1 - u, 0.85), 12, 8), ink, ...plain, 0, shiny); };
    for (const s of [-1, 1]) toes(r.body, foot(s), s * 0.41, 0.07, 0.34);

    // Slim front legs in front of the belly. They are also the paws that strike.
    const JY = 1.0, JZ = 0.2, chest = y => skin(round, [0.167, y, 0], [0, 0, 1])[2], path = [[0, 0, chest(1.0) - JZ - 0.05], ...[0.88, 0.74, 0.6].map(y => [0, y - JY, chest(y) - JZ + 0.012]), [0, 0.4 - JY, 0.49 - JZ], [0, 0.2 - JY, 0.51 - JZ], [0, 0.07 - JY, 0.51 - JZ]];
    const limb = melt(0.05, stick([0, 0.14 - JY, 0.51 - JZ], 0.06, [0, 0.07 - JY, 0.515 - JZ], 0.062), egg([0, 0.066 - JY, 0.565 - JZ], [0.088, 0.066, 0.11])), paw = once('pucik-paw', () => sculpt(limb, 0.028, shade));
    const leg = once('pucik-leg', () => tint(tube(path, u => (0.078 - 0.015 * u) * blunt(1 - u, 0.88), 40, 18), (x, y, z) => mix(brown, high, 0.35 + (z - 0.1) * 1.2)));
    for (const s of [-1, 1]) { const a = r.joint(r.body, s * 0.167, JY, JZ, r.arms); a.userData = { rest: 0, swing: 0.012, raise: 0.16, punch: 1.35 }; put(a, leg); put(a, paw); toes(a, limb, 0, 0.066 - JY, 0.565 - JZ); }

    const head = r.head = r.joint(r.body, 0, 1.25, -0.01), skull = melt(0.1, egg([0, 0.34, 0], [0.25, 0.295, 0.24]), egg([0, 0.24, 0.02], [0.235, 0.215, 0.225]));
    put(head, once('pucik-head', () => sculpt(skull, 0.036, shade)));
    // One ear leans far out, the other stands up. Both are pink inside.
    const flap = melt(0.03, stick([-0.062, 0, 0], 0.046, [0, 0.29, 0], 0.014), stick([0.062, 0, 0], 0.046, [0, 0.29, 0], 0.014), stick([0, 0, 0], 0.046, [0, 0.27, 0], 0.014)), ear = once('pucik-ear', () => sculpt(flap, 0.02, shade).scale(1, 1, 0.7)), lining = once('pucik-lining', () => sculpt(flap, 0.02, () => pink).scale(0.68, 0.76, 0.3).translate(0, 0.02, 0.026));
    for (const at of [[[-0.2, 0.485, 0], [0, 0.15, 0.98], [1, 1.02, 1]], [[0.15, 0.55, 0], [0, -0.1, -0.22], [1, 1, 1]]]) { put(head, ear, ...at); put(head, lining, ...at); }
    const on = (x, y, out = 0) => { const p = skin(skull, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    for (const [x, y] of [[-0.125, 0.345], [0.125, 0.367]]) r.livelyEye(head, x, y, on(x, y)[2] - 0.027, 0.055, ['#7a4a22', '#2c170c'], '#61412e', x * 2.6, -x * 2.2);
    // A small dark nose, and the smile right below it
    r.add(head, once('pucik-nose', () => sculpt(melt(0.03, stick([-0.026, 0.01, 0], 0.017, [0.026, 0.01, 0], 0.017), egg([0, -0.006, 0.004], [0.022, 0.022, 0.02])), 0.009, (x, y, z, up) => mix('#3a241d', '#7a5a4e', up))), '#ffffff', on(0, 0.243, 0.004), [], [1, 1, 1], 0, { ...shiny, vertexColors: true });
    const line = pts => r.add(head, tube(pts.map(([x, y]) => on(x, y, 0.001)), u => 0.0085 * blunt(u, 0.9) * blunt(1 - u, 0.9), 22, 8), ink, ...plain, 0, shiny);
    line([[0, 0.222], [0, 0.2], [0, 0.174]]); for (const s of [-1, 1]) line([[0, 0.178], [s * 0.012, 0.158], [s * 0.04, 0.144], [s * 0.068, 0.15], [s * 0.084, 0.17]]);
    const m = r.joint(head, ...on(0, 0.118, -0.012), r.mouths); r.add(m, new THREE.SphereGeometry(1, 20, 14), '#4a1620', [], [], [0.05, 0.042, 0.036], 0, shiny); r.add(m, new THREE.SphereGeometry(1, 14, 10), '#e2707c', [0, -0.016, 0.02], [], [0.03, 0.017, 0.02], 0, shiny);

    const t = r.joint(r.body, 0, 0.22, -0.36, r.tail);
    put(t, once('pucik-tail', () => tint(tube([[-0.04, -0.03, 0.06], [0.1, 0.03, -0.09], [0.28, 0.24, -0.17], [0.42, 0.55, -0.19], [0.53, 0.82, -0.18], [0.63, 1.06, -0.17]], u => 0.09 * blunt(u, 0.92), 48, 20), (x, y) => mix(dark, high, 0.4 + y * 0.6))));
    r.weight = 1.2; r.mouth.set(0, 1.4, 0.6);
  },

  // Follows the design sheet made from a child's drawing: a pink mouse in one piece, pointed at the nose, with green edges and a waving green tail.
  mip(r) {
    const pink = '#f4a0ac', deep = '#d9707f', green = '#9dbb58', dark = '#2f5a30', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.4 };
    const fur = { flatShading: false, vertexColors: true, roughness: 0.6, skin: { size: 1.2, scales: 0, relief: 0, crayon: 0.1, spots: 0 } };
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, fur), shade = (x, y, z, up) => up > 0 ? mix(pink, '#fbbcc4', up * 0.8) : mix(pink, deep, -up * 0.8);
    const b = r.head = r.joint(r.body, 0, 0.535, 0); // the whole body looks around: it has no neck
    const f = melt(0.25, egg([0, 0, -0.2], [0.455, 0.455, 0.585]), stick([0, -0.005, 0.28], 0.35, [0, -0.025, 0.91], 0.05));
    put(b, once('mip-body', () => sculpt(f, 0.046, shade)));
    // Green edges: one line over the back, and one on each side that dips along the belly and climbs up to the tail
    const back = () => { const p = []; for (let i = 0; i <= 26; i++) p.push(skin(f, [0, -0.015, -0.74 + i / 26 * 1.65], [0, 1, 0])); return p; };
    const side = s => [[-0.03, 0.9], [-0.075, 0.84], [-0.16, 0.633], [-0.26, 0.288], [-0.315, 0], [-0.315, -0.29], [-0.235, -0.56], [-0.125, -0.7], [-0.02, -0.765]].map(([y, z]) => skin(f, [0, y, z], [s, 0, 0]));
    [back, () => side(-1), () => side(1)].forEach((p, i) => r.add(b, once('mip-edge' + i, () => tube(p(), u => 0.004 + 0.0135 * Math.sin(Math.min(1, Math.max(0, u)) * PI) ** 0.3, 60, 8)), green, ...plain, 0.05, shiny));
    r.add(b, new THREE.SphereGeometry(0.06, 20, 14), dark, [0, -0.03, 0.945], [], [1, 1, 1], 0, shiny);

    // Round ears with a small tip: pink outside, a green rim, darker pink inside
    const flap = melt(0.07, egg([0, 0.11, 0], [0.115, 0.125, 0.045]), stick([0, 0.18, 0], 0.05, [0, 0.29, 0], 0.024)), layer = (name, colour, k, thick, z) => once(name, () => sculpt(flap, 0.02, colour).scale(k, k, thick).translate(0, (1 - k) * 0.13, z));
    const ears = [layer('mip-ear', shade, 1, 1, -0.03), layer('mip-rim', () => green, 1.04, 0.45, 0.004), layer('mip-lining', () => '#dd7383', 0.76, 0.3, 0.018)];
    for (const s of [-1, 1]) {
      const p = skin(f, [0, 0, 0.34], [s * 0.86, 0.8, 0]); for (const g of ears) put(b, g, [p[0], p[1] - 0.04, p[2]], [-0.08, s * 0.35, -s * 0.46], [1.12, 1.12, 1.12]);
      const q = skin(f, [0, 0.01, 0.6], [s, 0.42, 0.1]); r.livelyEye(b, q[0] - s * 0.03, q[1] - 0.008, q[2], 0.064, ['#5f9a33', '#24491a'], '#ee93a0', s * 0.95, -s * 0.55);
    }
    const m = r.joint(b, 0, -0.1, 0.84, r.mouths); r.add(m, new THREE.SphereGeometry(1, 18, 12), '#5a1a26', [], [], [0.05, 0.045, 0.06], 0, shiny);

    // Four short legs with green feet
    const leg = once('mip-leg', () => { const w = melt(0.04, stick([0, 0.05, 0], 0.11, [0, -0.1, 0], 0.075), egg([0, -0.158, 0.035], [0.082, 0.046, 0.108])), g = (x, y, z) => Math.max(w(x, y, z), -0.2 - y); g.min = w.min; g.max = w.max; return sculpt(g, 0.024, (x, y, z, up) => y < -0.108 ? green : shade(x, y, z, up)); });
    for (const [x, z] of [[-0.215, 0.2], [0.215, 0.2], [0.215, -0.42], [-0.215, -0.42]]) put(r.joint(r.mount, x, 0.2, z, r.legs), leg);

    // The tail waves like a snake; it begins with a small curl
    const N = 64, M = 9, pos = new Float32Array((N + 1) * M * 3), tri = [], geo = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const o = i * M + j, q = i * M + (j + 1) % M; tri.push(o, o + M, q, q, o + M, q + M); }
    geo.setIndex(tri); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const wave = (k, lift) => {
      const at = u => [Math.sin(u * 5 - k * 2.2) * 0.05 * u, Math.min(1, Math.max(0, u) * 4.5) * (-0.09 - 0.155 * (1 + lift * 0.5) * Math.cos(11.9 * (u - 0.29) - k * 3)), 0.04 - u * 0.95]; let o = 0;
      for (let i = 0; i <= N; i++) {
        const u = i / N, p = at(u), q = at(u + 0.004), v = at(u - 0.004), ty = q[1] - v[1], tz = q[2] - v[2], l = Math.hypot(ty, tz), t = (0.044 - 0.024 * u) * blunt(u, 0.96);
        for (let j = 0; j < M; j++) { const a = j / M * PI * 2, c = Math.cos(a) * t, s = Math.sin(a) * t; pos[o++] = p[0] + s; pos[o++] = p[1] - c * tz / l; pos[o++] = p[2] + c * ty / l; }
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    };
    wave(0, 0); r.ticks.push(wave); r.add(r.joint(b, 0, 0.01, -0.77), geo, green, ...plain, 0, shiny).frustumCulled = false;
    r.add(b, new THREE.TorusGeometry(0.06, 0.02, 10, 26, PI * 1.6).rotateY(PI), green, [-0.08, 0.04, -0.775], [0, 0, 0.4], [1, 1, 1], 0, shiny);
    r.weight = 0.75; r.mouth.set(0, 0.45, 1.0);
  },

  // Follows the design sheet made from a child's drawing: egg-shaped blue head, slim yellow body with five wavy lines and a shirt collar, and butterfly wings in two colours that fit like a puzzle. It has no legs and hovers.
  koko(r) {
    const yellow = '#f3cf2c', gold = '#c89412', blue = '#2590d0', navy = '#28305f', pinkish = '#f3a0ac', green = '#76bd55', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.4 };
    const paint = { flatShading: false, vertexColors: true, roughness: 0.5, skin: { size: 1.2, scales: 0, relief: 0, crayon: 0.1, spots: 0 } }, flat = { flatShading: false, roughness: 0.6, skin: { size: 1.2, scales: 0, relief: 0, crayon: 0.1, spots: 0 } };
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, paint), b = r.joint(r.body, 0, 0.14, 0), skinYellow = (x, y, z, up) => up > 0 ? mix(yellow, '#ffe36a', up) : mix(yellow, gold, -up);
    const belly = melt(0.3, egg([0, 0.53, 0], [0.375, 0.53, 0.345]), egg([0, 0.76, 0], [0.3, 0.4, 0.28]));
    put(b, once('koko-body', () => sculpt(belly, 0.046, skinYellow)));
    // Five thin wavy lines around the body
    [[0.9, 0.02, 2], [0.71, 0.03, 2], [0.503, 0.022, 4], [0.313, 0.016, 4], [0.143, 0.014, 2]].forEach(([y, w, n], i) => r.add(b, once('koko-line' + i, () => {
      const p = []; for (let j = 0; j <= 48; j++) { const a = PI + j / 48 * PI * 2, h = y + w * (n === 2 ? -Math.sin(2 * a) : Math.cos(4 * a)); p.push(skin(belly, [0, h, 0], [Math.sin(a), 0, Math.cos(a)])); } return tube(p, () => 0.0145, 120, 8);
    }), navy, ...plain, 0, shiny));
    // Shirt collar, open at the front with two points
    put(b, once('koko-collar', () => { const g = sheet((u, v) => {
      const a = 0.03 + u * (PI * 2 - 0.06), t = Math.min(a, PI * 2 - a), long = t < 0.5 ? 0.035 + t / 0.5 * 0.125 : 0.16 - 0.05 * ease(span(t, 0.5, 1.3)), y = 1.115 - v * long, q = skin(belly, [0, y, 0], [Math.sin(a), 0, Math.cos(a)]), d = Math.hypot(q[0], q[2]) + 0.022 + v * 0.02; return [Math.sin(a) * d, y, Math.cos(a) * d];
    }, 72, 6, () => 0.03, () => '#ffffff'); return tint(g, (x, y, z, up) => mix('#e0ad1c', '#ffe063', 0.55 + up * 0.5)); }));

    // Wings: a pink and a green piece in one outline, traced from the design sheet and mirrored
    const P = ([x, y]) => V((x - 252) * 0.0053, (447 - y) * 0.0053, 0), curve = p => new THREE.CatmullRomCurve3(p.map(P), false, 'centripetal').getPoints(p.length * 6);
    const topIn = curve([[240, 390], [262, 369], [285, 349], [307, 335]]), topOut = curve([[307, 335], [325, 327], [343, 326.5], [362, 338], [374, 362], [371, 390], [357, 415], [335, 435]]);
    const lowOut = curve([[335, 435], [352, 451], [365, 473], [367, 497], [356, 520], [337, 533], [318, 535]]), lowIn = curve([[318, 535], [300, 530], [281, 518], [258, 498]]);
    const seam = curve([[307, 335], [318, 342], [321.5, 352], [315, 363], [300, 371], [293, 382], [299, 393], [311, 393], [322, 397], [327, 407], [320, 419], [303, 427], [293.5, 438], [299, 450], [312, 455], [324, 462], [327, 473], [318, 484], [304, 486], [298, 496], [305, 506], [316, 513], [321, 523], [318, 535]]);
    const slab = (name, ...parts) => once(name, () => new THREE.ExtrudeGeometry(new THREE.Shape(parts.flat().map(p => new THREE.Vector2(p.x, p.y))), { depth: 0.034, bevelEnabled: false }).translate(0, 0, -0.017));
    const inner = slab('koko-pink', topIn, seam, lowIn), outer = slab('koko-green', topOut, lowOut, [...seam].reverse());
    const rim = (name, R, p) => once(name, () => tube(p.filter((_, i) => i % 2 === 0 || i === p.length - 1).map(v => v.toArray()), () => R, p.length, 8));
    const rims = [rim('koko-rim1', 0.027, [...topIn, ...topOut.slice(1)]), rim('koko-rim2', 0.027, [...lowOut, ...lowIn.slice(1)]), rim('koko-seam', 0.022, seam)];
    const wings = [-1, 1].map(s => {
      const w = r.joint(b, s * 0.24, 0.652, -0.17, r.wings), m = r.joint(w, 0, 0, 0); m.scale.x = s;
      r.add(m, inner, pinkish, ...plain, 0, flat); r.add(m, outer, green, ...plain, 0, flat); for (const g of rims) r.add(m, g, navy, ...plain, 0, shiny); return [m, s];
    });
    r.ticks.push((k, lift) => wings.forEach(([m, s]) => { m.rotation.y = s * (0.3 + (0.2 + lift * 0.2) * Math.sin(k * (8 + lift))); }));

    const head = r.head = r.joint(b, 0, 1.07, 0.01), skull = egg([0, 0.42, 0], [0.3, 0.425, 0.3]);
    put(head, once('koko-head', () => tint(new THREE.SphereGeometry(1, 40, 28).scale(0.3, 0.425, 0.3).translate(0, 0.42, 0), (x, y, z, up) => up > 0 ? mix(blue, '#52b6ec', up * 0.8) : mix(blue, '#14659f', -up))));
    const on = (x, y, out = 0) => { const p = skin(skull, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    for (const x of [-0.135, 0.135]) r.livelyEye(head, x, 0.456, on(x, 0.456)[2] - 0.034, 0.07, ['#3d4bb0', '#1b2064'], '#1f85c4', x * 2.6, -x * 2.2);
    const line = pts => r.add(head, tube(pts.map(([x, y]) => on(x, y, 0.002)), u => 0.012 * blunt(u, 0.92) * blunt(1 - u, 0.92), 26, 8), navy, ...plain, 0, shiny);
    // A round button nose, a short line and a W-shaped smile
    put(head, once('koko-nose', () => tint(new THREE.SphereGeometry(0.056, 24, 18), (x, y, z, up) => up > 0 ? mix('#2f9fdc', '#7accf2', up * 0.9) : mix('#2f9fdc', '#1676b0', -up))), on(0, 0.307, 0.012));
    line([[0, 0.27], [0, 0.235], [0, 0.192]]); for (const s of [-1, 1]) line([[0, 0.196], [s * 0.018, 0.164], [s * 0.062, 0.149], [s * 0.108, 0.17], [s * 0.128, 0.222]]);
    const m = r.joint(head, ...on(0, 0.118, -0.014), r.mouths); r.add(m, new THREE.SphereGeometry(1, 20, 14), '#3a1030', [], [], [0.062, 0.045, 0.036], 0, shiny); r.add(m, new THREE.SphereGeometry(1, 14, 10), '#e2707c', [0, -0.017, 0.02], [], [0.036, 0.018, 0.02], 0, shiny);
    // Feelers that rise a little and then bend down, and a single hair with a loop in it
    const rod = (parent, p, q) => { const d = V(...q).sub(V(...p)), o = r.add(parent, new THREE.CapsuleGeometry(0.018, d.length(), 4, 10), navy, V(...p).addScaledVector(d, 0.5).toArray(), [], [1, 1, 1], 0, shiny); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
    const feelers = [-1, 1].map(s => { const g = r.joint(head, s * 0.25, 0.615, 0), e = r.joint(g, s * 0.205, 0.075, 0); rod(g, [0, 0, 0], [s * 0.205, 0.075, 0]); rod(e, [0, 0, 0], [s * 0.064, -0.222, 0]); return [g, e, s]; });
    const hair = r.joint(head, 0, 0.84, 0); r.add(hair, tube([[-0.022, -0.02, 0], [-0.014, 0.09, 0], [0.012, 0.168, -0.012], [0.068, 0.197, -0.018], [0.124, 0.143, 0], [0.068, 0.086, 0.018], [0.014, 0.143, 0.022], [0.046, 0.23, 0.02], [0.127, 0.284, 0.02]], u => 0.0165 * blunt(u, 0.97), 80, 10), navy, ...plain, 0, shiny);
    r.ticks.push((k, lift) => { feelers.forEach(([g, e, s], i) => { g.rotation.z = s * (0.05 * Math.sin(k * 2.3 + i) + lift * 0.3); e.rotation.z = s * (0.1 * Math.sin(k * 3.1 + i * 2) + Math.max(0, Math.sin(k * 0.8 + i)) * 0.08 * Math.sin(k * 16)); }); hair.rotation.z = 0.06 * Math.sin(k * 2.7); });
    r.float = true; r.weight = 0.8; r.mouth.set(0, 1.4, 0.4);
  },

  // ---- Five Moki that follow the design sheets made from one child's drawings: kelan, deneliks, karan, komet, kotem ----
  // A brown horse with a plum mane and a colourful hill on its back.
  kelan(r) {
    const whole = melt(0.1, melt(0.2, egg([0, 1.06, 0.2], [0.31, 0.29, 0.33]), egg([0, 1.08, -0.2], [0.32, 0.29, 0.36]), stick([0, 1.2, 0.25], 0.24, [0, 1.6, 0.5], 0.19), egg([0, 1.62, 0.62], [0.185, 0.23, 0.23]), stick([0, 1.52, 0.72], 0.16, [0, 1.21, 0.86], 0.135)),
      ...[-1, 1].flatMap(s => horseLegs(s, [[0.17, 0.98, 0.32], 0.15, [0.2, 0.55, 0.4], 0.09, [0.2, 0.13, 0.46], 0.075], [[0.16, 1.0, -0.32], 0.19, [0.2, 0.57, -0.44], 0.095, [0.2, 0.13, -0.38], 0.075])));
    const turn = (x, y, z) => ease(span((y - 1.25) * 0.8 + (z - 0.35) * 0.6, 0, 0.22));
    const { b, heads: [head], tail } = steed(r, 'kelan', whole, 0.044, [[0, 1.25, 0.28]], (x, y, z) => [turn(x, y, z)], [[0.19, 0.9, 0.34], [0.19, 0.9, -0.34]], [0, 1.34, -0.44], 0.95);
    r.head = head;
    horseFace(r, head, whole, [0, 1.25, 0.28], { eye: [0.178, 1.585, 0.76, 0.084], snout: [0, 1.2, 0.84], ear: [0.1, 1.76, 0.6, 0.045, 0.27], x: 0, name: 'kelan' });
    const crest = [[0, 1.86, 0.7], [0, 1.86, 0.52], [0, 1.72, 0.36], [0, 1.55, 0.22], [0, 1.38, 0.1]];
    painted3(r, head, once('kelan-mane', () => mane(crest, 11, 0.24, 0.062, [[-0.09, 1.66, 0.84], [-0.045, 1.6, 0.89], [0.02, 1.55, 0.9], [0.06, 1.62, 0.88], [0.1, 1.7, 0.83]]).translate(0, -1.25, -0.28)));
    painted3(r, tail, once('kelan-tail', () => horseTail([[0, 0, 0.04], [0, 0.08, -0.12], [0, -0.05, -0.27], [0, -0.45, -0.32], [0, -0.95, -0.42]], 0.075, 0.08)));
    // The hill: a green dome, a blue arch over it and a violet ball on top
    const dome = carve(0.08, egg([0, 1.3, -0.13], [0.33, 0.42, 0.28]), (x, y) => 1.3 - y), arch = carve(0.09, carve(0.09, egg([0, 1.3, -0.13], [0.6, 0.53, 0.35]), (x, y) => 1.3 - y), x => Math.abs(x) - 0.2);
    painted3(r, b, once('kelan-dome', () => sculpt(dome, 0.04, (x, y, z, up) => mix('#4c7a3c', '#7cae5e', 0.5 + up * 0.5))));
    painted3(r, b, once('kelan-arch', () => sculpt(arch, 0.036, (x, y, z, up) => mix('#2f5f9e', '#5b95d2', 0.5 + up * 0.5))));
    const ball = r.joint(b, 0, 1.82, -0.13); painted3(r, ball, once('kelan-ball', () => sculpt(egg([0, 0.03, 0], [0.15, 0.145, 0.15]), 0.035, (x, y, z, up) => mix('#6b3a92', '#a068c8', 0.5 + up * 0.5))));
    r.ticks.push((k, lift) => { ball.position.y = 1.82 + Math.abs(Math.sin(k * 4.2)) * (0.012 + lift * 0.09); });
    r.weight = 0.9; r.mouth.set(0, 1.25, 1.1);
  },

  // A horse with two crowned heads, wooden swords, a saddle tower and round shields that look at you.
  deneliks(r) {
    const X = 0.2, P = s => [s * 0.1, 1.05, 0.32];
    const skull = s => melt(0.12, egg([s * X, 1.5, 0.66], [0.152, 0.185, 0.19]), stick([s * X, 1.42, 0.74], 0.132, [s * X, 1.215, 0.85], 0.112));
    const body = melt(0.2, egg([0, 0.86, 0.18], [0.27, 0.26, 0.31]), egg([0, 0.88, -0.16], [0.275, 0.25, 0.33]));
    const neck = s => stick([s * 0.09, 1.0, 0.28], 0.2, [s * X, 1.46, 0.55], 0.135);
    const whole = melt(0.08, melt(0.16, body, neck(-1), neck(1)), skull(-1), skull(1), ...[-1, 1].flatMap(s => horseLegs(s, [[0.15, 0.82, 0.28], 0.13, [0.175, 0.45, 0.36], 0.078, [0.175, 0.12, 0.41], 0.064], [[0.14, 0.84, -0.28], 0.165, [0.175, 0.47, -0.39], 0.082, [0.175, 0.12, -0.35], 0.064])));
    const turn = (x, y, z) => ease(span((y - 1.1) * 0.85 + (z - 0.36) * 0.5, 0, 0.2));
    const { b, heads, tail } = steed(r, 'deneliks', whole, 0.05, [P(-1), P(1)], (x, y, z) => { const t = turn(x, y, z), q = ease(span(x, -0.05, 0.05)); return [t * (1 - q), t * q]; }, [[0.165, 0.76, 0.3], [0.165, 0.76, -0.3]], [0, 1.03, -0.42], 0.8);
    r.head = heads[1]; r.ticks.push((k, lift) => { const h = heads[0].rotation, g = heads[1].rotation; h.set(g.x + Math.sin(k * 1.5 + 2) * 0.06, Math.sin(k * 0.8 + 1.7) * 0.14 + 0.03, Math.sin(k * 1.2) * 0.03); g.y = g.y * 0.8 - 0.03; });
    const wood = once('deneliks-blade', () => mergeGeometries([bladeUp(0.034, 0.3)])), sword = once('deneliks-sword', () => tint(mergeGeometries([new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8).toNonIndexed().translate(0, 0.27, 0), new THREE.SphereGeometry(0.024, 10, 8).toNonIndexed().translate(0, 0.335, 0), new THREE.CapsuleGeometry(0.015, 0.1, 4, 8).rotateZ(PI / 2).toNonIndexed().translate(0, 0.2, 0), new THREE.BoxGeometry(0.036, 0.24, 0.014).toNonIndexed().translate(0, 0.08, 0)]), (x, y) => y > 0.21 ? '#8a5a32' : '#c99a5c'));
    const band = once('deneliks-crown', () => { const g = new THREE.CylinderGeometry(0.138, 0.108, 0.1, 40, 1, true), a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) { const w = Math.atan2(a.getX(i), a.getZ(i)); a.setY(i, 0.05 + 0.05 * Math.abs(Math.cos(w * 2.5))); } g.computeVertexNormals(); return g; });
    const heart = once('deneliks-heart', () => { const s = new THREE.Shape(); s.moveTo(0, 0.4).bezierCurveTo(0.25, 1.1, 1.15, 1, 1.1, 0.3).bezierCurveTo(1, -0.3, 0.4, -0.7, 0, -1.1).bezierCurveTo(-0.4, -0.7, -1, -0.3, -1.1, 0.3).bezierCurveTo(-1.15, 1, -0.25, 1.1, 0, 0.4); return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 5 }).scale(0.034, 0.034, 0.034); });
    const gold = { flatShading: false, roughness: 0.38, metalness: 0.25 }, soft = { flatShading: false, roughness: 0.55 };
    const swords = [], none = [[], [], [1, 1, 1]];
    [-1, 1].forEach((s, i) => {
      const p = P(s), h = heads[i], at = (x, y, z) => [x - p[0], y - p[1], z - p[2]];
      horseFace(r, h, whole, p, { eye: [0.146, 1.475, 0.775, 0.07], snout: [s * X, 1.21, 0.84], ear: [0.115, 1.6, 0.57, 0.04, 0.2, 0.6], x: s * X, name: 'deneliks' });
      const crown = r.joint(h, ...at(s * X, 1.7, 0.62)); crown.rotation.x = -0.08;
      r.add(crown, band, '#c0943a', ...none, 0.05, gold); r.add(crown, new THREE.TorusGeometry(0.11, 0.016, 10, 36).rotateX(PI / 2), '#a97d2c', [0, -0.048, 0], [], [1, 1, 1], 0.05, gold);
      r.add(crown, new THREE.CylinderGeometry(0.12, 0.1, 0.04, 24), '#7a5a2a', [0, 0.0, 0], [], [1, 1, 1], 0, soft); r.add(crown, heart, '#c8262f', [0, 0, 0.118], [0.28, 0, 0], [1, 1, 1], 0.08, soft);
      [[-0.075, 0, 0.34], [-0.025, -0.05, 0.1], [0.028, 0.045, -0.04], [0.08, -0.01, -0.36]].forEach(([x, z, lean], n) => { const j = r.joint(crown, x, 0, z); j.rotation.z = lean; r.add(j, wood, n % 2 ? '#c99a5c' : '#b98a4e', [], [0, n * 0.5, 0], [1, n === 1 || n === 2 ? 1.15 : 0.95, 1], 0, soft); swords.push([j, lean, n + i * 4]); });
      const crest = [[s * X, 1.66, 0.52], [s * X, 1.56, 0.42], [s * 0.18, 1.38, 0.3], [s * 0.15, 1.2, 0.18], [s * 0.12, 1.1, 0.1]];
      painted3(r, h, once('deneliks-mane' + i, () => mane(crest, 8, 0.17, 0.05, [[s * X - 0.05, 1.56, 0.83], [s * X, 1.53, 0.85], [s * X + 0.05, 1.57, 0.83]]).translate(-p[0], -p[1], -p[2])));
    });
    painted3(r, tail, once('deneliks-tail', () => horseTail([[0, 0, 0.04], [0, 0.07, -0.1], [0, -0.05, -0.21], [0, -0.36, -0.22], [0, -0.7, -0.27]], 0.058, 0.065)));

    // Silver chain with a teal stone, lying on the necks and the chest
    const steel = { flatShading: false, roughness: 0.3, metalness: 0.55 }, hang = a => skin(whole, [0, 1.0, 0.26], [Math.sin(a), 0.2 - 0.62 * Math.max(0, Math.cos(a)), Math.cos(a) * 0.95]), link = new THREE.TorusGeometry(0.03, 0.0105, 6, 12).scale(1.35, 1, 1);
    for (let i = -10; i <= 10; i++) { if (!i) continue; const a = i * 0.17, p = V(...hang(a)), q = V(...hang(a + 0.05)).sub(V(...hang(a - 0.05))).normalize(), n = p.clone().sub(V(0, 1.0, 0.26)).normalize(), m = r.add(b, link, '#b4bac2', p.addScaledVector(n, 0.014).toArray(), [], [1, 1, 1], 0.06, steel); n.addScaledVector(q, -n.dot(q)).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(q, n.clone().cross(q), n)); m.rotateX(i % 2 ? 0.75 : -0.75); }
    const gem = r.joint(b, ...hang(0)); gem.position.z += 0.02; gem.rotation.x = 0.2; r.add(gem, new THREE.SphereGeometry(1, 24, 16), '#1f9a9c', [], [], [0.058, 0.08, 0.034], 0.12, { flatShading: false, roughness: 0.15 }); r.add(gem, new THREE.TorusGeometry(1, 0.16, 10, 36).scale(0.06, 0.082, 0.06), '#b4bac2', ...none, 0.06, steel);

    // Saddle with a violet cover, a red and a green arch on every side, and the green tower on top
    painted3(r, b, once('deneliks-saddle', () => sculpt(wedge([0, 1.21, -0.03], [0.275, 0.17], [0.3, 0.2], 0.155, 0.045), 0.05, (x, y, z, up) => mix('#553a93', '#7f62c4', 0.5 + up * 0.5))));
    const plate = (w0, w1, h, d) => { const s = new THREE.Shape(); s.moveTo(-w0, 0).lineTo(-w1, h).lineTo(w1, h).lineTo(w0, 0).lineTo(-w0, 0); return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3 }); };
    const red = once('deneliks-red', () => plate(0.19, 0.12, 0.17, 0.006)), green = once('deneliks-green', () => plate(0.115, 0.075, 0.1, 0.018));
    for (const [a, out] of [[0, 0.298], [PI / 2, 0.272], [PI, 0.298], [-PI / 2, 0.272]]) { const g = r.joint(b, 0, 1.075, -0.03); g.rotation.y = a; const f = r.joint(g, 0, 0, out); f.rotation.x = -0.33; r.add(f, red, '#b22c33', ...none, 0, soft); r.add(f, green, '#4c8a3e', ...none, 0, soft); }
    for (const z of [0.27, -0.33]) r.add(b, tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 3.6; return skin(whole, [0, 0.86, z], [Math.sin(a), Math.cos(a), 0]).map((v, n) => v + (n ? n > 1 ? 0 : Math.cos(a) : Math.sin(a)) * 0.006); }), () => 0.02, 40, 8), '#e9dcc3', ...none, 0, soft);
    const tower = r.joint(b, 0, 1.36, -0.03); painted3(r, tower, once('deneliks-tower', () => sculpt(wedge([0, 0.12, 0], [0.125, 0.135], [0.125, 0.135], 0.125, 0.02), 0.042, (x, y, z, up) => mix('#3a7032', '#5f9e4c', 0.45 + y * 1.6 + up * 0.2))));
    r.add(tower, new THREE.BoxGeometry(0.31, 0.04, 0.31), '#a87843', [0, 0.25, 0], [], [1, 1, 1], 0, soft);
    for (const s of [-1, 1]) r.add(tower, new THREE.SphereGeometry(1, 20, 14), '#b8262e', [s * 0.13, 0.12, 0], [], [0.022, 0.062, 0.042], 0, soft);
    [[-0.09, 0.05, 0.3, 0], [-0.03, -0.07, 0.08, 0.7], [0.03, 0.05, -0.1, 0.2], [0.09, -0.04, -0.32, 0.5], [0, 0, 0.02, 1.3]].forEach(([x, z, lean, a], n) => { const j = r.joint(tower, x, 0.2, z); j.rotation.set(-lean * 0.4, a, lean); painted3(r, j, sword); swords.push([j, lean, n + 9]); });

    // Shields with a blue eye that looks around and blinks
    const looks = [-1, 1].map(s => {
      const g = r.joint(b, s * 0.325, 0.87, -0.03); g.rotation.y = s * PI / 2;
      r.add(g, new THREE.CylinderGeometry(0.215, 0.215, 0.05, 40).rotateX(PI / 2), '#b08a3a', ...none, 0, soft); r.add(g, new THREE.SphereGeometry(1, 32, 16), '#bd9743', [0, 0, 0.02], [], [0.2, 0.2, 0.035], 0, soft); r.add(g, new THREE.TorusGeometry(0.215, 0.032, 14, 48), '#7a3560', [0, 0, 0.012], [], [1, 1, 1], 0, soft);
      const e = r.joint(g, 0, 0, 0.047); r.eyes.push(e); r.add(e, new THREE.SphereGeometry(1, 24, 14), '#e4d9bb', [], [], [0.108, 0.07, 0.014], 0, soft); r.add(e, new THREE.SphereGeometry(1, 24, 14), '#fdfaf2', [0, 0, 0.004], [], [0.092, 0.055, 0.017], 0.1, soft);
      const i = r.joint(e, 0, 0, 0.018); r.add(i, new THREE.SphereGeometry(1, 20, 12), '#2f8fb8', [], [], [0.042, 0.044, 0.01], 0.1, soft); r.add(i, new THREE.SphereGeometry(1, 16, 10), '#0b1a24', [0, 0, 0.005], [], [0.021, 0.022, 0.009], 0, soft); r.add(i, new THREE.SphereGeometry(0.008, 8, 6), '#ffffff', [0.012, 0.014, 0.013], [], [1, 1, 0.5], 1, soft);
      return [i, s];
    });
    r.ticks.push((k, lift) => {
      looks.forEach(([i, s]) => { i.position.x = r.look.x * s * 0.05; i.position.y = r.look.y * 0.02; });
      swords.forEach(([j, lean, n]) => { j.rotation.z = lean + Math.sin(k * 5 + n * 1.7) * (0.012 + lift * 0.09); });
    });
    r.weight = 1.15; r.mouth.set(0, 1.65, 0.6);
  },

  // A tower of grey bricks, light at the top and nearly black at the bottom. It leans, sways and rattles.
  karan(r) {
    const N = 17, H = 0.106, Y0 = 0.09, S = 0.21, T = 0.16, stone = { flatShading: false, vertexColors: true, roughness: 0.85, skin: { size: 1.7, scales: 0.04, relief: 0, crayon: 0.4, spots: 0 } };
    const tone = y => mix('#36373a', '#adb0b2', (y / 1.95) ** 1.15), put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, stone), wide = i => S * (1 + 0.1 * (1 - i / 8) ** 2 * (i < 8 ? 1 : 0));
    const mortar = { flatShading: false, roughness: 1 }, rows = [];
    for (let i = 0; i < N; i++) {
      const g = r.joint(r.body, 0, 0, 0), w = wide(i), y = i * H + Y0;
      put(g, once('karan-row' + i, () => { // four bricks go round the corner; every second row runs the other way
        const list = []; for (let k = 0; k < 4; k++) {
          const flip = i % 2 ? 1 : -1, long = w * 2 - T, cut = (i + k) % 3 === 0 ? 0.5 : 0, parts = cut ? [[-long / 4, long / 2], [long / 4, long / 2]] : [[0, long]];
          for (const [c, l] of parts) list.push(tint(brick(l - 0.014, H - 0.014, T, 0.02, i * 7 + k), () => mix(tone(y), k % 2 ? '#8d8f92' : '#606266', 0.08 * Math.sin(i * 5.3 + k * 2.9 + c * 20) + 0.05)).translate(flip * (T / 2 + c), H / 2, w - T / 2).rotateY(k * PI / 2));
        } return mergeGeometries(list);
      }));
      r.add(g, new THREE.BoxGeometry(w * 2 - 0.05, H + 0.012, w * 2 - 0.05).translate(0, H / 2, 0), '#' + tone(y).multiplyScalar(0.42).getHexString(), [], [], [1, 1, 1], 0, mortar);
      rows.push(g);
    }
    // Battlements: a wider row with raised stones
    const top = r.joint(rows[N - 1], 0, H, 0);
    put(top, once('karan-crown', () => { const list = [], W = 0.255, c = y => mix(tone(1.95), '#c2c5c7', y); for (let k = 0; k < 4; k++) { for (const x of [-0.13, 0.13]) list.push(tint(brick(0.25, 0.1, 0.13, 0.02, k + x), () => c(0.1)).translate(x, 0.05, W - 0.065).rotateY(k * PI / 2)); for (const x of [-0.205, -0.02, 0.125]) list.push(tint(brick(0.115, 0.1, 0.12, 0.022, k * 3 + x), () => c(0.35)).translate(x, 0.125, W - 0.062).rotateY(k * PI / 2)); } return mergeGeometries(list); }));
    r.add(top, new THREE.BoxGeometry(0.44, 0.07, 0.44).translate(0, 0.035, 0), '#5a5c5f', [], [], [1, 1, 1], 0, mortar);
    // Eyes and eyebrows sit on an upper row and move with it
    const face = rows[14], ey = 1.72 * H, by = 2.78 * H;
    for (const s of [-1, 1]) {
      r.livelyEye(face, s * 0.102, ey, S - 0.012, 0.085, ['#3b3c40', '#141416'], '#85888b', s * 0.12, -s * 0.05);
      const w = r.joint(face, s * 0.105, by, S + 0.028, r.brows); w.userData = { tilt: -0.1, y: by };
      r.add(w, tube([[-0.055, -0.014, 0], [-0.03, 0.003, 0.006], [0, 0.009, 0.008], [0.03, 0.003, 0.006], [0.055, -0.014, 0]], u => 0.019 * blunt(u, 0.8) * blunt(1 - u, 0.8), 14, 10), '#7c7f82', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.8 });
    }
    const armBrick = once('karan-arm', () => tint(brick(0.24, 0.11, 0.12, 0.022, 5), () => tone(1.15))), foot = once('karan-foot', () => tint(brick(0.24, 0.1, 0.15, 0.025, 9), () => mix('#26272a', '#3a3b3f', 0.5)));
    for (const s of [-1, 1]) {
      const a = r.joint(rows[10], s * S * 0.9, H / 2, 0, r.arms); a.userData = { rest: -0.12, swing: 0.1, beat: 2.1, shift: 1.4, raise: 0.75, punch: 0.5 }; put(a, armBrick, [s * 0.11, 0, 0]); r.limber(a, [s * 0.1, 0, 0], [s * 0.2, 0, 0], { out: s, stiff: true, idle: ['drawn', 'drawn', 'down', 'wave', 'open'] });
      const l = r.joint(r.mount, s * 0.17, 0.16, 0.05, r.legs); put(l, foot, [s * 0.085, -0.11, 0.06], [0, -s * 0.55, 0]);
    }
    r.ticks.push((k, lift) => rows.forEach((g, i) => {
      const q = i / N, hit = r.act?.name === 'hit' ? Math.sin(k * 40 + i * 2.1) * 0.03 : 0;
      g.position.set(0.045 * Math.sin(q * 3.6 + 0.5) - 0.02 + Math.sin(k * 1.6 - q * 1.2) * 0.05 * q * q + hit, Y0 + i * H + lift * Math.max(0, Math.sin(k * 16 - i * 0.7)) * 0.03, 0.02 * Math.sin(q * 5) + Math.cos(k * 1.1 - q) * 0.03 * q * q);
      g.rotation.y = Math.sin(k * 0.9 - q * 1.5) * 0.09 * q + lift * Math.sin(k * 14 + i) * 0.05;
    }));
    r.weight = 1.5; r.mouth.set(0, 1.7, 0.4);
  },

  // A soft lump of raw dough, dusted with flour. One day it will be a kotem.
  komet(r) {
    const shade = doughCoat('#e0bf87', '#f6e6c4', '#b98d52'), put = dough(r), CY = 1.0;
    const lump = melt(0.35, egg([0, 0, 0], [0.8, 0.6, 0.47]), egg([-0.3, 0.2, 0], [0.45, 0.46, 0.4]), egg([0.36, 0.08, -0.02], [0.44, 0.45, 0.4]), egg([0.05, -0.16, 0.05], [0.7, 0.46, 0.43]));
    const thumbs = [[-0.6, 0.2, 0.3, 0.05], [0.12, 0.5, 0.3, 0.05], [0.55, -0.22, 0.34, 0.05], [-0.2, -0.36, 0.42, 0.045], [0.4, 0.3, -0.42, 0.07], [-0.35, 0.05, -0.5, 0.07], [0.15, -0.3, -0.44, 0.06]]; // dents of the fingers that kneaded it
    const kneaded = (x, y, z) => { let d = lump(x, y, z); for (const [a, b, c, h] of thumbs) d += h * Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) * 60); return d + 0.02 * Math.exp(-(((y - 0.42 + x * 0.45) * 11) ** 2)) * (x > -0.1 ? 1 : 0.3); }; kneaded.min = lump.min; kneaded.max = lump.max;
    const flour = (x, y, z) => Math.max(0, Math.sin(x * 7 + 1) * Math.sin(z * 8) * Math.sin(y * 6 + 2)) * 0.5 + span(y, 0.25, 0.6) * 0.6;
    const b = r.joint(r.body, 0, CY, 0); put(b, once('komet-body', () => sculpt(kneaded, 0.045, (x, y, z, up) => mix(shade(x, y, z, up), '#fffaf0', flour(x, y, z) * 0.75))));
    for (const s of [-1, 1]) { const p = skin(kneaded, [s * 0.27, 0.12, 0], [0, 0, 1]); r.livelyEye(b, p[0], p[1], p[2] - 0.075, 0.135, ['#7b6a58', '#3d3128'], '#e6c995', s * 0.22, -s * 0.12).scale.y = 1.16; }
    doughLimbs(r, put, shade, 'komet', { arm: [0.72, 0.93, 0.02], reach: 0.46, leg: [0.28, 0.46, 0], thick: 1.05 });
    r.ticks.push((k, lift) => { // wobbles like a pudding
      const j = r.act?.name === 'hit' ? Math.sin(r.act.t * 30) * 0.16 * (1 - r.act.t / r.act.dur) : 0, q = Math.sin(k * 3.4) * 0.022 + j + lift * Math.sin(k * 13) * 0.05;
      b.scale.set(1 + q, 1 - q * 1.2, 1 + q); b.rotation.z = Math.sin(k * 1.7) * 0.025; b.position.y = CY - q * 0.5;
    });
    r.weight = 1.2; r.core = 0.95; r.mouth.set(0, 0.95, 0.6);
  },

  // A baked pieróg with seventeen crimped tips, which it can shoot.
  kotem(r) {
    const shade = doughCoat('#cf9446', '#ecc37c', '#9c6226'), put = dough(r), gloss = { flatShading: false, roughness: 0.4 };
    const half = carve(0.14, melt(0.3, egg([0, 0.44, 0], [0.95, 1.04, 0.3]), egg([0, 0.8, 0], [0.7, 0.6, 0.41])), (x, y) => 0.4 + x * x * 0.05 - y);
    const cheek = (x, y) => Math.max(0, ...[-1, 1].map(s => 1 - Math.hypot(x - s * 0.53, (y - 0.82) * 1.3) / 0.16));
    const b = r.joint(r.body, 0, 0, 0); put(b, once('kotem-body', () => sculpt(half, 0.042, (x, y, z, up) => { const rim = Math.hypot(x / 0.95, (y - 0.44) / 1.04), c = mix(shade(x, y, z, up), '#a5682a', span(rim, 0.8, 0.95) * 0.55); return z > 0 ? mix('#' + c.getHexString(), '#dd7a4c', cheek(x, y) * 0.55) : c; })));
    const tip = once('kotem-tip', () => sculpt(melt(0.05, egg([0, 0.05, 0], [0.105, 0.17, 0.115]), egg([0, 0.12, 0], [0.1, 0.1, 0.105])), 0.034, (x, y, z, up) => mix(shade(x, y, z, up), '#f3d193', span(y, -0.02, 0.2) * 0.6)));
    const tips = Array.from({ length: 17 }, (_, i) => { const a = (i / 16 * 1.04 - 0.02) * PI, g = r.joint(b, Math.cos(a) * 0.92, 0.49 + Math.sin(a) * 0.99, 0); g.rotation.z = Math.atan2(Math.sin(a) / 1.03, Math.cos(a) / 0.945) - PI / 2; put(g, tip); return g; });
    const on = (x, y, out = 0) => { const p = skin(half, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    for (const s of [-1, 1]) {
      const p = on(s * 0.3, 1.09); r.livelyEye(b, p[0], p[1], p[2] - 0.075, 0.15, ['#7b6a58', '#33281f'], '#dba65c', s * 0.2, -s * 0.12).scale.y = 1.12;
      const w = r.joint(b, ...on(s * 0.31, 1.31, 0.01), r.brows); w.userData = { tilt: -0.05, y: 1.31 }; r.add(w, tube([[-0.1, -0.03, 0], [-0.055, 0.002, 0.008], [0, 0.015, 0.012], [0.055, 0.002, 0.008], [0.1, -0.03, 0]], u => 0.026 * blunt(u, 0.75) * blunt(1 - u, 0.75), 16, 10), '#b87a35', [], [], [1, 1, 1], 0, gloss);
    }
    // Always a smile: red in the middle, yellow teeth on both sides
    const smile = lips(r, b, (x, y) => on(x, 0.79 + y), 0.33, '#a5642a', { teeth: '#f7dc8e', gap: 0.2, tongue: '#d8232f', deep: 1.75 });
    r.lips.push(f => smile({ ...f, open: Math.max(f.open, 0.62), corner: f.corner < 0 && r.act ? f.corner : 1.15, skew: 0, wide: 0.9 + f.open * 0.12 }));
    doughLimbs(r, put, shade, 'kotem', { arm: [0.62, 0.5, 0.02], reach: 0.3, leg: [0.25, 0.46, 0], thick: 1 });
    r.ticks.push((k, lift) => {
      const a = r.act, p = a?.name === 'cast' ? a.t / a.dur : 0;
      tips.forEach((g, i) => { // a wave runs along the edge; when shooting, the tips fly off and grow back
        const away = p > 0.42 ? 1 - ease(span(p, 0.62 + i * 0.012, 0.8 + i * 0.012)) : 0, s = Math.max(0.02, (1 + Math.sin(k * 3.2 - i * 0.6) * 0.06 + (p && p < 0.42 ? p * 0.9 : lift * 0.12)) * (1 - away)); g.scale.set(Math.max(0.3, Math.min(1, s)), s, Math.max(0.3, Math.min(1, s)));
      });
      b.rotation.z = Math.sin(k * 2.1) * 0.03;
    });
    r.weight = 1.1; r.core = 0.9; r.mouth.set(0, 1.0, 0.6);
  },

  // ---- Two Moki that follow the design sheets made from a child's drawings: pampuch, dzdzownica ----
  // A steamed bun that thinks it is a cat: wire ears, whiskers, glasses, patches, jam all over its face and a mouth in the middle of the jam.
  pampuch(r) {
    const bun = carve(0.16, melt(0.3, egg([0, 0.8, 0], [0.99, 0.76, 0.68]), egg([0, 0.52, 0], [1.03, 0.62, 0.7])), (x, y) => -y);
    const near = (list, x, y, z, n) => { let m = -1; for (const [a, b, c, q] of list) m = Math.max(m, 1 - Math.hypot(x - a, y - b, z - c) / q); return m * 0.3 + 0.034 * Math.sin(x * 11 + n) * Math.sin(y * 14 + z * 9 + n); };
    const GREEN = [[-0.36, 1.5, 0.12, 0.33], [-0.6, 1.36, 0.08, 0.36], [-0.12, 1.5, 0.24, 0.17], [-0.24, 1.38, 0.42, 0.14], [-0.8, 1.14, 0.18, 0.3], [-0.68, 1.12, 0.42, 0.16], [-0.95, 0.88, 0.08, 0.28], [-0.92, 0.62, 0.3, 0.27], [-0.78, 0.5, 0.47, 0.2]];
    const BROWN = [[0.52, 1.5, 0.08, 0.26], [0.74, 1.3, 0.16, 0.3], [0.9, 1.05, 0.14, 0.27], [1.0, 0.76, 0.12, 0.25], [0.98, 0.45, 0.2, 0.28], [0.86, 0.26, 0.36, 0.25], [0.95, 0.12, 0.15, 0.25]];
    const jam = (x, y, z) => { // spilled over the lower face, with three drips
      if (z < 0.1) return -1; const top = 0.62 + 0.035 * Math.sin(x * 16 + 1), c = Math.cos((x + 0.72) * 12.6), drip = 0.23 - 0.13 * Math.sign(c) * Math.abs(c) ** 0.7, low = x < 0.2 ? drip : 0.13 + 0.02 * Math.sin(x * 22);
      return Math.min(top - y, y - low, x + 0.93, 0.74 + 0.025 * Math.sin(y * 20) - x);
    };
    const which = (x, y, z) => { const j = jam(x, y, z); if (j > 0) return [3, j]; const g = near(GREEN, x, y, z, 0), b = near(BROWN, x, y, z, 2); return g > 0 && g >= b ? [1, g] : b > 0 ? [2, b] : [0, 0]; };
    const thick = (x, y, z) => { const d = bun(x, y, z); return Math.abs(d) > 0.12 ? d : d - 0.03 * ease(Math.min(1, which(x, y, z)[1] / 0.085)); }; thick.min = bun.min; thick.max = bun.max; // the patches lie on the bun like icing
    const TONES = [['#c3d32c', '#dbe658', '#93a21c'], ['#7f8637', '#a0a75a', '#575d22'], ['#aa5029', '#c8754a', '#743717'], ['#a31f30', '#c9404e', '#6c1220']];
    const coat = { ...COAT, roughness: 0.42 }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat), solid = { flatShading: false, roughness: 0.4 };
    const b = r.joint(r.body, 0, 0, 0); put(b, once('pampuch-body', () => sculpt(thick, 0.031, (x, y, z, up) => { const [c, l, d] = TONES[which(x, y, z)[0]]; return up > 0 ? mix(c, l, up * 0.7) : mix(c, d, -up * 0.8); })));
    const on = (x, y, out = 0) => { const p = skin(thick, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };

    // Glasses, or just eyes joined by a line. The tiny pupils never agree on where to look
    const wire = '#4c4238';
    [[-0.33, 0.95, 0.02, 0.06], [0.31, 0.96, 0.34, -0.36]].forEach(([x, y, toe, rise], i) => {
      const p = on(x, y), e = r.livelyEye(b, x, y, p[2] - 0.05, 0.205, ['#ffffff', '#ffffff'], '#c6d533', x * 0.5, toe - x * 0.5, '#ffffff', 0.2); r.gaze[i].userData.rise = rise; e.rotation.x = -0.2;
      r.add(e, new THREE.TorusGeometry(0.212, 0.02, 10, 40), wire, [0, 0, 0.075], [], [1, 1, 1], 0, solid);
    });
    r.add(b, once('pampuch-bridge', () => tube([[-0.125, 0.965, 0.735], [-0.01, 0.99, 0.765], [0.105, 0.97, 0.735]], () => 0.019, 12, 8)), wire, [], [], [1, 1, 1], 0, solid);

    // The mouth: an oval in the jam, lime inside, with a zigzag of teeth that chatters
    const [mx, my] = [0.4, 0.37], mid = on(mx, my, 0.004), mouth = r.joint(b, ...mid), oval = (a, k) => [Math.cos(a) * 0.215 * k, Math.sin(a) * 0.165 * k];
    const lay = (x, y) => { const p = on(mx + x, my + y, 0.004); return [x, y, p[2] - mid[2]]; };
    r.add(mouth, once('pampuch-inside', () => { const pos = [...lay(0, 0)], col = [], tri = [], c = new THREE.Color(); c.set('#86bd34'); col.push(c.r, c.g, c.b); for (let k = 1; k <= 4; k++) for (let i = 0; i < 28; i++) { const o = oval(i / 28 * PI * 2, k / 4); pos.push(...lay(...o)); c.copy(mix('#9ccf3f', '#5d8c22', span(o[1], -0.02, 0.16))); col.push(c.r, c.g, c.b); const n = (i + 1) % 28, q = 1 + (k - 1) * 28, w = q - 28; if (k === 1) tri.push(0, q + i, q + n); else tri.push(w + i, q + i, q + n, w + i, q + n, w + n); } const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }), '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.5 });
    r.add(mouth, once('pampuch-rim', () => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => V(...lay(...oval(i / 20 * PI * 2, 1.04)))), true); return new THREE.TubeGeometry(c, 48, 0.026, 8, true); }), '#8c1828', [], [], [1, 1, 1], 0, solid);
    const teeth = r.joint(mouth, 0, 0, 0.012); r.add(teeth, once('pampuch-teeth', () => { const g = []; for (let i = 0; i < 5; i++) { const x = -0.142 + i * 0.066, base = -0.165 * Math.sqrt(1 - (x / 0.215) ** 2) + 0.02, h = [0.14, 0.19, 0.15, 0.19, 0.13][i], t = new THREE.ConeGeometry(0.043, h, 14).scale(1, 1, 0.35).translate(0, h / 2, 0), p = lay(x, base), q = lay(x, base + h); g.push(t.rotateZ(-0.12).rotateX(Math.atan2(q[2] - p[2], h)).translate(x, base, p[2])); } return mergeGeometries(g); }), '#fbfaf0', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.25 });
    r.add(b, once('pampuch-smile', () => tube([[-0.24, 0.475], [-0.17, 0.415], [-0.08, 0.4], [0.0, 0.425], [0.045, 0.485]].map(([x, y]) => on(x, y, 0.004)), u => 0.036 * blunt(u, 0.6) * blunt(1 - u, 0.6), 24, 10)), '#37427e', [], [], [1, 1, 1], 0, solid);

    // Ears of bent wire, a stalk, whiskers
    const loop = once('pampuch-ear', () => tube([[-0.17, -0.2, 0], [-0.175, 0.02, 0], [-0.14, 0.27, 0], [-0.08, 0.33, 0], [-0.01, 0.27, 0], [0.12, 0.09, 0], [0.23, -0.08, 0]], () => 0.036, 40, 10));
    const ears = [-1, 1].map(s => { const j = r.joint(b, s * 0.64, 1.34, 0), m = r.joint(j, 0, 0, 0); m.scale.x = -s; r.add(m, loop, '#2f7fc6', [], [], [1, 1, 1], 0, solid); return j; });
    r.add(b, once('pampuch-stalk', () => tube([[0, 0, 0], [-0.015, 0.1, 0], [-0.06, 0.24, 0.01]], u => (0.062 - 0.012 * u) * blunt(u, 0.93), 14, 12)), '#7f8637', [-0.33, 1.47, 0.08], [], [1, 1, 1], 0, solid);
    const whiskers = [-1, 1].map(s => { const p = skin(thick, [0, 0.8, 0.24], [s, 0, 0]), j = r.joint(b, p[0] - s * 0.03, 0.8, 0.24), m = r.joint(j, 0, 0, 0); m.scale.x = s; r.add(m, once('pampuch-whiskers', () => mergeGeometries([[0.1, 0.17, 0.13], [0, 0.03, -0.02], [-0.1, -0.09, -0.19]].map(([y, a, e]) => tube([[-0.02, y, 0], [0.18, a, 0.02], [0.37, e, 0.03]], u => 0.014 * (1 - 0.55 * u), 12, 6)))), '#2c2a2a', [], [], [1, 1, 1], 0, solid); return j; });
    r.ticks.push((k, lift) => { // soft as a bun: it squashes when it hops
      const f = r.face, open = f ? f.open : 0, j = r.act?.name === 'hit' ? Math.sin(r.act.t * 30) * 0.13 * (1 - r.act.t / r.act.dur) : 0, q = Math.sin(k * 2.6) * 0.018 + j + lift * Math.sin(k * 12) * 0.05;
      b.scale.set(1 + q, 1 - q * 1.3, 1 + q); b.rotation.z = Math.sin(k * 1.4) * 0.02;
      mouth.scale.set(1, 0.86 + open * 0.3, 1); teeth.position.y = Math.max(0, Math.sin(k * 9)) * 0.022 * (0.4 + open);
      ears.forEach((e, i) => { e.rotation.z = Math.sin(k * 2.1 + i * 1.9) * 0.06 + (i ? -1 : 1) * lift * 0.22; e.rotation.x = Math.max(0, Math.sin(k * 0.8 + i * 2.5) - 0.85) * Math.sin(k * 26) * 0.9; });
      whiskers.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (Math.sin(k * 3.1) * 0.07 + lift * 0.25); });
    });
    r.lips.push(() => {}); r.weight = 1.2; r.core = 0.8; r.mouth.set(0.4, 0.4, 0.75);
  },

  // An earthworm with eleven legs, cat's ears and lipstick. One skin with four bones, so that it can wriggle.
  dzdzownica(r) {
    const CY = 0.87, box = wedge([0, CY, 0], [0.46, 0.45], [1.2, 1.2], 0.47, 0.24), rings = [-0.76, -0.34, 0.08];
    const tri = v => Math.abs((((v % 1) + 1) % 1) * 2 - 1), around = (x, y) => (Math.abs(x) * 1.06 > Math.abs(y - CY) ? y : x + 0.1), jag = (x, y) => 0.47 + (tri(around(x, y) * 4.6) - 0.5) * 0.15;
    const worm = (x, y, z) => { let d = box(x, y, z); for (const q of rings) d += 0.02 * Math.exp(-(((z - q) * 34) ** 2)); return d; }; worm.min = box.min; worm.max = box.max;
    const collar = (x, y, z) => y < 0.46 + tri((Math.abs(x) > 0.4 && z < 1.1 ? z : x) * 4.4 + 0.5) * 0.15;
    const tone = (x, y, z, up) => {
      const [c, l, d] = z > jag(x, y) ? collar(x, y, z) ? ['#dc7490', '#e68aa2', '#bd5876'] : ['#f3a0b2', '#f9bcc8', '#d97d93'] : ['#9a3430', '#b5504a', '#6d2321'];
      const m = up > 0 ? mix(c, l, up * 0.75) : mix(c, d, -up * 0.8); for (const q of rings) m.multiplyScalar(1 - 0.35 * Math.exp(-(((z - q) * 30) ** 2))); return m;
    };
    const AT = [-0.85, -0.25, 0.35, 0.85], geo = once('dzdzownica-body', () => sculpt(worm, 0.03, tone, (x, y, z) => AT.map((q, i) => Math.max(0, 1 - Math.abs((i === 0 && z < q) || (i === 3 && z > q) ? 0 : z - q) / (i === 3 || (i === 2 && z > q) ? 0.5 : 0.6)) + 1e-4)));
    const b = r.joint(r.body, 0, 0, 0), bones = AT.map(z => { const j = new THREE.Bone(); j.position.set(0, 0, z); b.add(j); return j; });
    const mesh = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0, COAT)); mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.color = '#ffffff'; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton(bones));
    const head = r.joint(bones[3], 0, 0, -AT[3]), on = (x, y, out = 0) => { const p = skin(worm, [x, y, 1], [0, 0, 1]); return [x, y, p[2] + out]; }, solid = { flatShading: false, roughness: 0.4 }, ink = '#221c1d';

    // Black eyes with a light ring, slanted eyebrows, one line for a nose, and the lips
    for (const s of [-1, 1]) {
      const p = on(s * 0.225, 1.0); r.livelyEye(head, p[0], p[1], p[2] - 0.055, 0.112, ['#8d7c7e', '#2a2223'], '#ee94a8', s * 0.1, -s * 0.06, '#1d1819');
      const w = r.joint(head, ...on(s * 0.235, 1.185, 0.004), r.brows); w.userData = { tilt: s < 0 ? -0.24 : 0.3, y: 1.185 }; r.add(w, once('dzdzownica-brow', () => tube([[-0.09, -0.006, 0], [0, 0.01, 0.006], [0.09, -0.002, 0]], u => 0.017 * blunt(u, 0.6) * blunt(1 - u, 0.7), 14, 8)), ink, [], [], [1, 1, 1], 0, solid);
    }
    r.add(head, once('dzdzownica-nose', () => tube([on(0, 1.1), on(-0.004, 0.97), on(0.006, 0.845)], u => 0.013 * blunt(u, 0.8) * blunt(1 - u, 0.8), 16, 8)), ink, [], [], [1, 1, 1], 0, solid);
    const smile = lips(r, head, (x, y) => on(x, 0.7 + y), 0.235, '#a65a80', { teeth: '#ffffff', tongue: '#d06a86', deep: 1.15, fat: 1.75 }); r.lips.push(f => smile({ ...f, corner: f.corner < 0 && r.act ? f.corner * 0.6 : 1.35 }));
    const dot = r.joint(head, ...on(0, 0.69, 0.042)); r.add(dot, new THREE.SphereGeometry(0.026, 14, 10), ink, [], [], [1.3, 0.8, 0.5], 0, solid); r.lips.push(f => { dot.position.y = 0.678 + f.open * 0.052 * 1.15; });

    // Ears, tuft and eleven little boards to walk on
    const ear = once('dzdzownica-ear', () => sculpt(melt(0.05, stick([0, -0.08, 0], 0.165, [0, 0.03, 0], 0.13), stick([0, 0.03, 0], 0.13, [0.03, 0.26, 0], 0.028)), 0.026, (x, y, z, up) => z > 0.05 && Math.abs(x - y * 0.1) < 0.105 - y * 0.36 && y > -0.05 ? '#d9748f' : mix('#f3a0b2', '#f9bcc8', up * 0.7)).scale(1, 1, 0.6));
    const ears = [-1, 1].map(s => { const j = r.joint(head, s * 0.29, 1.33, 0.88), m = r.joint(j, 0, 0, 0); m.scale.x = s; painted3(r, m, ear); return j; });
    const tuft = r.joint(bones[0], 0, 1.3, -1.12 - AT[0], r.tail); r.add(tuft, once('dzdzownica-tuft', () => mergeGeometries([[-0.09, 0.16, -0.05], [-0.04, 0.23, -0.1], [0.03, 0.24, -0.03], [0.09, 0.17, -0.09], [0, 0.17, -0.17]].map(([x, y, z]) => tube([[x * 0.2, -0.03, 0], [x * 0.55, y * 0.55, z * 0.35], [x * 1.25, y, z]], u => 0.034 * (1 - u * 0.92), 12, 8)))), '#262324', [], [], [1, 1, 1], 0, solid);
    const plank = once('dzdzownica-leg', () => tint(brick(1, 0.5, 1, 0.07).translate(0, -0.2, 0), (x, y, z, up) => mix('#c99722', '#efc248', span(y, -0.42, 0) * 0.7 + Math.sin(x * 9 + z * 7) * 0.12)));
    [[1, 0.98, 0.17], [-1, 0.86, 0.13], [1, 0.62, 0.13], [-1, 0.47, 0.17], [1, 0.25, 0.18], [-1, 0.05, 0.12], [1, -0.12, 0.12], [-1, -0.32, 0.17], [1, -0.52, 0.17], [-1, -0.72, 0.14], [1, -0.93, 0.18]].forEach(([s, z, w]) => {
      const i = AT.reduce((p, q, k) => (Math.abs(q - z) < Math.abs(AT[p] - z) ? k : p), 0), j = r.joint(bones[i], s * 0.27, 0.45, z - AT[i]); r.legs.push(j); r.add(j, plank, '#ffffff', [], [], [0.15, 1, w], 0, { flatShading: false, vertexColors: true, roughness: 0.6 });
    });
    r.ticks.push((k, lift) => { // a wave runs from the head to the tail
      bones.forEach((o, i) => { const v = k * 2.4 + i * 1.05; o.position.x = Math.sin(v) * 0.035 * (1 + lift * 1.6); o.rotation.y = Math.cos(v) * 0.045 * (1 + lift * 1.6); });
      if (r.act?.name !== 'faint') bones[3].rotation.x = -lift * 0.05;
      r.legs.forEach((l, i) => { l.rotation.x += Math.max(0, Math.sin(k * 2.4 - i * 0.57)) * 0.1; });
      ears.forEach((e, i) => { e.rotation.z = Math.sin(k * 1.9 + i * 2.2) * 0.05; e.rotation.x = Math.max(0, Math.sin(k * 0.9 + i * 2.4) - 0.82) * Math.sin(k * 27) * 0.8; });
    });
    r.weight = 1.1; r.core = 0.85; r.mouth.set(0, 0.7, 1.3);
  },

  // ---- Frogopig, Petarda (after design sheets) and Mr. Mok (straight from the drawing) ----
  // Half frog, half pig: a ball with a snout. The green stalks on top are its eyes.
  frogopig(r) {
    const R = 0.767, shiny = { flatShading: false, roughness: 0.32 }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, { ...COAT, roughness: 0.42 });
    const b = r.joint(r.body, 0, 0, 0), ball = r.joint(b, 0, R - 0.01, 0);
    put(ball, once('frogopig-ball', () => tint(new THREE.SphereGeometry(R, 64, 44), (x, y, z, up) => (up > 0 ? mix('#1f7682', '#3f98a2', up * 0.7) : mix('#1f7682', '#124d58', -up * 0.8)))));
    // A patch that lies on the ball like a drop of paint: [direction, half width, half height, turn]
    const patch = ([dir, w, h, turn = 0], n) => {
      const d = V(...dir).normalize(), u = V(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u), pos = [], tri = [], S = 30, K = 5, p = V();
      for (let k = 0; k <= K; k++) for (let i = 0; i < S; i++) {
        const a = i / S * PI * 2, f = Math.sqrt(k / K), q = f * (1 + 0.07 * Math.sin(a * 2 + n) + 0.05 * Math.sin(a * 3 + n * 2.3)), cx = Math.cos(a) * w * q, cy = Math.sin(a) * h * q, x = cx * Math.cos(turn) - cy * Math.sin(turn), y = cx * Math.sin(turn) + cy * Math.cos(turn), t = Math.hypot(x, y) || 1e-6;
        p.copy(d).multiplyScalar(Math.cos(t)).addScaledVector(u, x / t * Math.sin(t)).addScaledVector(v, y / t * Math.sin(t)).multiplyScalar(R + 0.013 * (1 - f ** 5) - 0.003); pos.push(p.x, p.y, p.z);
        if (k < K) { const o = k * S + i, e = k * S + (i + 1) % S; tri.push(o, o + S, e + S, o, e + S, e); }
      }
      const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    r.add(ball, once('frogopig-red', () => mergeGeometries([[[0.02, 0.86, 0.5], 0.27, 0.2], [[-0.8, 0.12, 0.58], 0.12, 0.17], [[-0.27, 0.27, 0.92], 0.17, 0.19], [[0.98, 0.04, 0.2], 0.33, 0.4], [[0, -0.86, 0.5], 0.38, 0.17], [[-0.97, 0.05, -0.25], 0.28, 0.36], [[0.5, 0.42, -0.76], 0.22, 0.3, 0.6], [[-0.46, 0.55, -0.7], 0.2, 0.36, -0.7], [[0.5, -0.5, -0.7], 0.2, 0.32, -0.6], [[-0.52, -0.48, -0.7], 0.2, 0.32, 0.6]].map(patch))), '#a8433a', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.42 });
    r.add(ball, once('frogopig-dots', () => mergeGeometries([[-0.42, 0.55, 0.72, 0.1], [0.42, 0.6, 0.68, 0.1], [0.07, 0.45, 0.89, 0.08], [0.68, 0.52, 0.5, 0.07], [-0.3, 0.82, 0.48, 0.07], [-0.88, -0.2, 0.42, 0.07], [-0.63, -0.24, 0.74, 0.07], [-0.66, -0.58, 0.48, 0.1], [0.56, -0.27, 0.78, 0.07], [0.5, -0.68, 0.52, 0.09], [0.85, -0.5, 0.1, 0.1], [0.66, 0.74, 0.02, 0.08], [0.8, 0.02, -0.6, 0.1], [-0.72, 0.68, 0.1, 0.09], [-0.8, -0.55, -0.2, 0.09], [0, 0.05, -1, 0.11], [0.3, 0.72, -0.62, 0.08], [-0.86, 0.1, -0.52, 0.1], [0.06, -0.52, -0.85, 0.09]].map(([x, y, z, q]) => [[x, y, z], q, q]).map(patch))), '#6f4a72', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.42 });

    // Snout with a scribble, nostrils that wiggle, and a grin
    const snout = r.joint(ball, 0, -0.04, 0.69), disc = [[0, 0.198], [0.6, 0.2], [0.8, 0.196], [0.92, 0.176], [0.985, 0.135], [1, 0.08], [1, -0.12]].map(([x, y]) => new THREE.Vector2(x, y));
    put(snout, once('frogopig-snout', () => { const g = new THREE.LatheGeometry(new THREE.SplineCurve(disc).getPoints(26), 48).rotateX(PI / 2).scale(0.295, 0.235, 1); g.computeVertexNormals(); return tint(g, (x, y, z) => mix('#6d3691', '#a263c4', span(z, 0.02, 0.19))); }));
    r.add(snout, once('frogopig-scribble', () => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 220 }, (_, i) => { const t = i / 220 * PI * 6; return V((0.45 * Math.cos(t) + 0.33 * Math.cos(t * 11 / 3)) * 0.295, (0.45 * Math.sin(t) - 0.33 * Math.sin(t * 11 / 3)) * 0.235, 0.2); }), true); return new THREE.TubeGeometry(c, 420, 0.0055, 5, true); }), '#6b2f92', [], [], [1, 1, 1], 0, shiny);
    const holes = [-1, 1].map(s => { const j = r.joint(snout, s * 0.108, 0.005, 0.203); r.add(j, new THREE.TorusGeometry(0.043, 0.018, 12, 30), '#ecd3da', [], [], [1, 1.12, 0.7], 0, shiny); r.add(j, new THREE.SphereGeometry(0.04, 20, 12), '#3a1220', [], [], [1, 1.12, 0.2], 0, shiny); return j; });
    const smile = lips(r, ball, (x, y) => { const v = y - 0.36; return [x, v, Math.sqrt(Math.max(0.01, R * R - x * x - v * v))]; }, 0.29, '#1c4d57', { teeth: '#4a0f16', tongue: '#dd3a37', deep: 1.35, fat: 0.8 });
    r.lips.push(f => smile({ ...f, open: 0.55 + f.open * 0.6, corner: f.corner < 0 && r.act ? f.corner * 0.5 : 1.25, skew: 0, wide: 0.94 + f.wide * 0.06 }));

    // Eye stalks with purple lashes; the pupils sit low on the front
    r.joint(ball, 0, 0, 0, r.gaze).userData.toe = 0;
    const stalk = once('frogopig-stalk', () => spun([[0, -0.2, 0.19], [0, -0.02, 0.178], [0, 0.16, 0.162], [0, 0.32, 0.156], [0, 0.42, 0.13], [0, 0.49, 0.075], [0, 0.51, 0]].map(([x, y, w]) => [x, y, w, w]), 34, 32, (x, y) => mix('#4b8238', '#79ab56', span(y, -0.05, 0.45))));
    const lashes = once('frogopig-lashes', () => mergeGeometries([-1.3, -0.72, -0.12, 0.5].map((a, i) => { const x = Math.sin(a), y = Math.cos(a), q = i === 3 ? 1 : -1; return tube([[x * 0.11, 0.34 + y * 0.11, 0], [x * 0.22, 0.35 + y * 0.23, 0.01], [x * 0.27 + q * 0.05, 0.35 + y * 0.29, 0.015], [x * 0.27 + q * 0.13, 0.35 + y * 0.27 - 0.02, 0.01]], u => 0.034 * (1 - u * 0.85), 18, 9); })));
    const eyes = [-1, 1].map(s => {
      const j = r.joint(ball, s * 0.36, 0.6, 0.02), m = r.joint(j, 0, 0, 0); m.scale.x = -s; put(m, stalk);
      r.add(m, lashes, '#8241a8', [], [], [1, 1, 1], 0, shiny);
      const e = r.joint(j, 0, 0.17, 0.155, r.eyes); r.add(e, new THREE.SphereGeometry(1, 24, 16), '#15161a', [], [], [0.056, 0.075, 0.03], 0, { flatShading: false, roughness: 0.12 }); r.add(e, new THREE.SphereGeometry(0.014, 12, 8), '#ffffff', [0.016, 0.03, 0.024], [], [1, 1, 0.6], 1, shiny); return { j, e, s };
    });
    r.ticks.push((k, lift) => {
      const f = r.face, l = r.look, q = Math.sin(k * 2.4) * 0.014 + lift * Math.sin(k * 13) * 0.05 + (r.act?.name === 'hit' ? Math.sin(r.act.t * 30) * 0.1 * (1 - r.act.t / r.act.dur) : 0);
      b.scale.set(1 + q, 1 - q * 1.3, 1 + q); ball.rotation.z = Math.sin(k * 1.3) * 0.05;
      eyes.forEach(({ j, e, s }, i) => { j.rotation.z = -s * (0.24 + lift * 0.12) + Math.sin(k * 1.9 + i * 2.1) * 0.07; j.rotation.x = Math.sin(k * 1.4 + i) * 0.05 - lift * 0.1; const x = Math.max(-0.07, Math.min(0.07, l.x * 0.13)); e.position.set(x, 0.17 + Math.max(-0.05, Math.min(0.06, l.y * 0.16)), Math.sqrt(0.0266 - x * x) - 0.008); e.rotation.y = x * 5; });
      snout.position.z = 0.69 + Math.max(0, Math.sin(k * 1.1 - 0.4) - 0.8) * Math.sin(k * 24) * 0.06 + (f ? f.open * 0.03 : 0); holes.forEach((h, i) => h.scale.setScalar(1 + Math.sin(k * 3.3 + i * 0.4) * 0.07 + lift * 0.2));
    });
    r.weight = 1.2; r.core = R; r.mouth.set(0, 0.7, 0.95);
  },

  // A firecracker with a hot head and a short temper
  petarda(r) {
    const grey = '#aab2ba', dark = '#6f757c', matt = { flatShading: false, roughness: 0.5 }, coat = { ...COAT, roughness: 0.45 }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat);
    const slope = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - p.getZ(i) * 0.31 * ease(span(p.getY(i), 1.0, 1.24))); g.computeVertexNormals(); return g; }; // the opening leans to the front
    const b = r.joint(r.body, 0, 0, 0), lathe = pts => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48);
    r.add(b, once('petarda-tube', () => slope(lathe([[0, 0.335], [0.18, 0.335], [0.192, 0.35], ...Array.from({ length: 14 }, (_, i) => [0.192, 0.38 + i * 0.07]), [0.192, 1.31]]))), grey, [], [], [1, 1, 1], 0, { ...matt, metalness: 0.25 });
    r.add(b, once('petarda-inside', () => slope(lathe([[0.166, 1.32], [0.166, 1.24], [0.16, 1.2], [0, 1.2]]))), '#4a4d52', [], [], [1, 1, 1], 0, matt);
    r.add(b, once('petarda-rim', () => mergeGeometries([slope(new THREE.TorusGeometry(0.184, 0.03, 14, 48).rotateX(PI / 2).scale(1, 1.15, 1).translate(0, 1.315, 0)), new THREE.TorusGeometry(0.184, 0.028, 14, 48).rotateX(PI / 2).scale(1, 1.1, 1).translate(0, 0.35, 0)])), dark, [], [], [1, 1, 1], 0, matt);

    // The flame: rows of pointed tongues, long ones in the middle, that never stand still
    const fire = [0, 1, 2].map(n => { const j = r.joint(b, 0, 1.2, 0.01); put(j, once('petarda-flame' + n, () => { const list = []; [[0, 6, 0.09, 0.3, 0.17], [0.13, 6, 0.1, 0.33, 0.175], [0.27, 5, 0.09, 0.34, 0.15], [0.42, 4, 0.05, 0.31, 0.1], [0.5, 1, 0, 0.36, 0.02]].forEach(([y, m, x, h, out], row) => { for (let i = 0; i < m; i++) if ((row + i) % 3 === n) { const a = i / m * PI * 2 + row * 0.55, c = Math.cos(a), s = Math.sin(a) * 0.72; list.push(tint(tube([[c * x * 0.3, y - 0.05, s * x * 0.3], [c * x, y + h * 0.35, s * x], [c * out * 0.92, y + h * 0.72, s * out * 0.92], [c * out * 1.05 + 0.012, y + h, s * out * 1.05]], u => 0.066 * Math.sin(Math.min(1, u * 1.5 + 0.35) * PI * 0.5) * (1 - u) ** 0.75 + 0.001, 12, 9), (px, py, pz) => mix(row % 2 ? '#cf5a22' : '#b9441c', '#f0a03a', span(py, y + h * 0.75, y - 0.02) * 0.75))); } }); return mergeGeometries(list); })); return j; });

    // Face: angry eyes in thick rings, a little nose and a shouting mouth
    const on = (x, y, out = 0) => [x, y, Math.sqrt(0.192 ** 2 - x * x) + out];
    for (const s of [-1, 1]) {
      const p = on(s * 0.088, 1.055), e = r.livelyEye(b, p[0], p[1], p[2] - 0.024, 0.056, ['#ffffff', '#ffffff'], grey, s * 0.42, -s * 0.36, '#ffffff', 0.3); e.scale.y = 1.12;
      r.add(e, new THREE.TorusGeometry(0.057, 0.012, 10, 36), dark, [0, 0, 0.018], [], [1, 1, 1], 0, matt);
      const w = r.joint(b, ...on(s * 0.088, 1.135, 0.012), r.brows); w.userData = { tilt: 0.42, y: 1.135 }; r.add(w, once('petarda-brow', () => tube([[-0.066, 0, -0.012], [0, 0.006, 0.008], [0.066, 0, -0.012]], u => 0.017 * blunt(u, 0.7) * blunt(1 - u, 0.7), 14, 10)), dark, [], [0, s * 0.42, 0], [1, 1, 1], 0, matt);
    }
    r.add(b, once('petarda-nose', () => sculpt(melt(0.02, stick([0, 1.05, 0.19], 0.011, [0, 0.995, 0.222], 0.018), egg([-0.012, 0.99, 0.205], [0.016, 0.013, 0.016])), 0.0085, () => '#ffffff')), grey, [], [], [1, 1, 1], 0, { ...matt, metalness: 0.25 });
    const mouth = r.joint(b, 0, 0.86, 0.19); r.add(mouth, new THREE.SphereGeometry(1, 28, 16), '#2f3136', [], [], [0.047, 0.088, 0.008], 0, matt); r.add(mouth, new THREE.TorusGeometry(0.05, 0.012, 10, 40), '#9a9ea2', [], [], [1, 1.78, 1], 0, matt);

    // Strong arms: one up, one in front of the belly. Cream hands with four fingers
    const skin3 = (x, y, z, up) => (up > 0 ? mix('#a04c2a', '#c97a50', up * 0.75) : mix('#a04c2a', '#742f16', -up * 0.8)), cream = (x, y, z, up) => mix('#dccaa2', '#f6ebcd', 0.5 + up * 0.5);
    const hand = once('petarda-hand', () => sculpt(melt(0.022, stick([0, -0.01, 0], 0.036, [0, 0.03, 0], 0.044), egg([0, 0.075, 0], [0.07, 0.066, 0.038]), ...[[-0.045, 0.055, -0.125, 0.09, 0.027], [-0.042, 0.115, -0.066, 0.205, 0.026], [0.002, 0.125, 0.004, 0.228, 0.027], [0.044, 0.115, 0.07, 0.2, 0.025]].map(([x, y, a, c, q]) => stick([x, y, 0], q, [a, c, 0.012], q * 0.92))), 0.0155, cream)); // a palm, three round fingers and a thumb
    const up = r.joint(b, -0.17, 0.93, 0, r.arms); up.userData = { rest: 0.02, swing: 0.07, beat: 2.3, shift: 1.8, raise: 0.35, punch: 0.4 };
    put(up, once('petarda-arm0', () => sculpt(melt(0.04, egg([-0.045, 0.01, 0], [0.088, 0.108, 0.098]), egg([-0.165, 0.038, 0.005], [0.096, 0.104, 0.092]), stick([-0.1, -0.045, 0], 0.06, [-0.275, -0.02, 0], 0.056), egg([-0.292, 0.07, 0], [0.078, 0.1, 0.074]), stick([-0.288, 0.1, 0], 0.052, [-0.292, 0.205, 0], 0.04)), 0.019, skin3)));
    const high = r.joint(up, -0.292, 0.215, 0, r.hands); put(high, hand); r.limber(up, [-0.285, -0.01, 0], [-0.292, 0.215, 0], { out: -1, hands: [high] });
    const low = r.joint(b, 0.18, 0.95, 0, r.arms); low.userData = { rest: 0.03, swing: 0.05, beat: 1.9, shift: 1.8, raise: 0.55, punch: 0.6 };
    put(low, once('petarda-arm1', () => sculpt(melt(0.04, egg([0.06, 0, 0], [0.098, 0.096, 0.1]), egg([0.09, -0.125, 0.025], [0.1, 0.092, 0.096]), stick([0.105, -0.17, 0.01], 0.06, [0.1, -0.235, 0.04], 0.058), egg([0.078, -0.262, 0.1], [0.074, 0.072, 0.09]), stick([0.07, -0.27, 0.1], 0.052, [-0.005, -0.315, 0.2], 0.04)), 0.019, skin3)));
    const belly = r.joint(low, -0.002, -0.316, 0.205); belly.rotation.set(0, -0.2, 1.72); belly.scale.x = -1; put(belly, hand); r.limber(low, [0.1, -0.235, 0.04], [-0.002, -0.316, 0.205], { hands: [belly] }); // drawn on the belly, thumb up

    for (const s of [-1, 1]) { const l = r.joint(r.mount, s * 0.092, 0.35, 0, r.legs); r.add(l, once('petarda-leg', () => sculpt(melt(0.035, stick([0, 0.02, 0], 0.034, [0.006, -0.15, 0.012], 0.03), stick([0.006, -0.15, 0.012], 0.03, [0, -0.3, 0], 0.027), egg([0, -0.312, 0.035], [0.043, 0.037, 0.08])), 0.019, () => '#ffffff')), '#4f5358', [], [0, s * 0.6, 0], [1, 1, 1], 0, matt); }
    r.ticks.push((k, lift) => {
      const f = r.face, a = r.act, p = a?.name === 'cast' ? a.t / a.dur : 0;
      fire.forEach((j, i) => { const q = k * (6.5 + i * 1.7) + i * 2.2; j.scale.set(1 + Math.sin(q * 1.2) * 0.06, 1 + Math.sin(q) * 0.09 + lift * 0.22, 1 + Math.cos(q * 1.1) * 0.06); j.rotation.set(Math.sin(q * 0.55) * 0.05, Math.sin(q * 0.35) * 0.12, Math.cos(q * 0.6) * 0.06); });
      mouth.scale.set(0.9 + (f ? f.open * 0.35 : 0), 0.8 + (f ? f.open * 0.6 : 0.2), 1); b.position.x = lift * Math.sin(k * 60) * 0.006 + (p && p < 0.45 ? Math.sin(k * 70) * 0.012 : 0); b.rotation.z = Math.sin(k * 1.7) * 0.02;
    });
    r.weight = 0.9; r.core = 0.9; r.mouth.set(0, 0.9, 0.35);
  },

  // Cool from cap to sandals. The front is pale and the back teal, so that the drawn outline shows from the front.
  mrmok(r) {
    const teal = '#2b7f88', pale = '#f1f0e6', red = '#a02c38', black = '#1d1d20', gold = '#d9a520', shiny = { flatShading: false, roughness: 0.38 }, coat = { ...COAT, roughness: 0.5 }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat);
    const metal = (parent, geo, ...at) => { const m = r.add(parent, geo, gold, at[0], at[1], at[2], 0, { flatShading: false, roughness: 0.24, metalness: 0.75 }); m.material.envMap = metalSky(); m.material.envMapIntensity = 1.3; return m; };
    const wide = (keys, y, i) => { const n = Math.max(1, Math.min(keys.length - 1, keys.findIndex(k => k[0] >= y))), a = keys[n - 1], c = keys[n]; return a[i] + (c[i] - a[i]) * span(y, a[0], c[0]); }, solid = (keys, rings) => spun(keys.map(([y, w, d]) => [0, y, w, d]), rings, 56, (x, y, z) => (z < 0.42 * wide(keys, y, 2) ? teal : pale));
    const TRUNK = [[0.4, 0, 0], [0.405, 0.045, 0.04], [0.45, 0.1, 0.088], [0.54, 0.136, 0.115], [0.65, 0.145, 0.122], [0.8, 0.128, 0.108], [0.95, 0.112, 0.098], [1.06, 0.103, 0.092], [1.17, 0.094, 0.086], [1.19, 0.06, 0.06]];
    const HEAD = [[-0.03, 0.09, 0.084], [0.03, 0.104, 0.098], [0.1, 0.14, 0.128], [0.19, 0.195, 0.172], [0.29, 0.242, 0.205], [0.41, 0.268, 0.222], [0.54, 0.276, 0.228], [0.66, 0.28, 0.23], [0.71, 0.25, 0.2], [0.72, 0, 0]];
    put(r.body, once('mrmok-body', () => solid(TRUNK, 40))); const J = 1.13, head = r.head = r.joint(r.body, 0, J, 0); put(head, once('mrmok-head', () => solid(HEAD, 38)));
    const on = (x, y, out = 0) => [x, y, wide(HEAD, y, 2) * Math.sqrt(Math.max(0.02, 1 - (x / wide(HEAD, y, 1)) ** 2)) + out];

    // Star eyes behind the glasses
    const star = once('mrmok-star', () => { // five points, laid over the round eye in small steps
      const pos = [0, 0, 1], tri = [], K = 4, S = 50, at = i => { const q = Math.floor(i / 5), f = i / 5 - q, c = n => { const a = n / 10 * PI * 2, t = n % 2 ? 0.34 : 0.74; return [Math.sin(a) * t, Math.cos(a) * t]; }, [x0, y0] = c(q), [x1, y1] = c(q + 1); return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]; };
      for (let k = 1; k <= K; k++) for (let i = 0; i < S; i++) { const [x, y] = at(i), l = Math.hypot(x, y), t = l * k / K; pos.push(x / l * Math.sin(t), y / l * Math.sin(t), Math.cos(t)); const o = 1 + (k - 1) * S + i, n = 1 + (k - 1) * S + (i + 1) % S; if (k === 1) tri.push(0, n, o); else tri.push(o - S, n - S, n, o - S, n, o); }
      const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    });
    const EY = 0.465, stars = [];
    for (const s of [-1, 1]) {
      const p = on(s * 0.122, EY), e = r.livelyEye(head, p[0], EY, p[2] - 0.035, 0.09, ['#ffffff', '#ffffff'], '#d9dcd0', s * 0.3, -s * 0.26, '#ffffff', 0.13), g = r.gaze[r.gaze.length - 1];
      stars.push(r.add(g, star, '#a4dc22', [], [], [0.0908, 0.0908, 0.0908], 0.35, shiny));
      r.add(e, new THREE.TorusGeometry(0.103, 0.017, 12, 48), black, [0, 0, 0.05], [], [1, 1, 1], 0, shiny);
      r.add(head, once('mrmok-temple', () => tube([[0.212, EY + 0.02, 0.17], [0.262, EY + 0.045, 0.1], [0.286, EY + 0.05, 0.0]], () => 0.012, 12, 8)), black, [], [], [s, 1, 1], 0, shiny);
      const w = r.joint(head, ...on(s * 0.13, 0.615, 0.014), r.brows); w.userData = { tilt: 0.1, y: 0.615 }; r.add(w, once('mrmok-brow', () => tube([[-0.105, -0.016, -0.03], [-0.04, 0.008, 0.002], [0.04, 0.01, 0.002], [0.105, -0.012, -0.03]], u => 0.03 * blunt(u, 0.75) * blunt(1 - u, 0.75), 18, 12).scale(1, 1, 0.7)), black, [], [0, s * 0.42, 0], [1, 1, 1], 0, shiny);
    }
    r.add(head, once('mrmok-bridge', () => tube([[-0.036, EY + 0.012, 0.262], [0, EY + 0.026, 0.27], [0.036, EY + 0.012, 0.262]], () => 0.014, 10, 8)), black, [], [], [1, 1, 1], 0, shiny);
    r.add(head, once('mrmok-nose', () => sculpt(melt(0.03, egg([0, 0.355, 0.215], [0.032, 0.036, 0.04]), egg([-0.024, 0.325, 0.215], [0.034, 0.028, 0.04]), egg([0.024, 0.325, 0.215], [0.034, 0.028, 0.04])), 0.014, () => '#ffffff')), '#b32b3d', [], [], [1, 1, 1], 0, shiny);

    // The grin: a silver frame with a grid of teeth
    const grin = r.joint(head, 0, 0.215, 0), edge = a => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.55 * 0.142 * (s < 0 ? 1 - 0.22 * s * s : 1), s > 0 ? 0.052 * Math.abs(s) ** 0.5 : -0.088 * Math.abs(s) ** 0.8]; }, face = (x, y, out) => { const p = on(x, 0.215 + y, out); return [x, y, p[2]]; };
    r.add(grin, once('mrmok-teeth', () => { const pos = [], tri = [], S = 44, K = 5; for (let k = 0; k <= K; k++) for (let i = 0; i < S; i++) { const [x, y] = edge(i / S * PI * 2); pos.push(...face(x * k / K, y * k / K, 0.008)); if (k < K) { const o = k * S + i, n = k * S + (i + 1) % S; tri.push(o, o + S, n + S, o, n + S, n); } } const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }), '#ffffff', [], [], [1, 1, 1], 0.12, shiny);
    r.add(grin, once('mrmok-frame', () => { const list = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => V(...face(...edge(i / 40 * PI * 2), 0.01))), true), 80, 0.015, 9, true)]; for (const x of [-0.085, -0.03, 0.03, 0.085]) { const s = Math.sqrt(1 - (Math.abs(x) / 0.142) ** 3); list.push(tube([face(x, 0.05, 0.008), face(x, -0.02, 0.008), face(x, -0.082 * s, 0.008)], () => 0.0062, 10, 6)); } list.push(tube([-0.135, -0.07, 0, 0.07, 0.135].map(x => face(x, -0.012, 0.008)), () => 0.0062, 18, 6)); return mergeGeometries(list); }), '#a9aeb3', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.3 });

    // Ears like fins, with a wavy edge
    const fin = once('mrmok-ear', () => { const c = new THREE.SplineCurve([[0.02, 0.02], [0.05, 0.1], [0.09, 0.15], [0.135, 0.205], [0.165, 0.19], [0.155, 0.13], [0.178, 0.075], [0.158, 0.02], [0.182, -0.045], [0.16, -0.1], [0.178, -0.16], [0.15, -0.215], [0.1, -0.175], [0.04, -0.11], [0.015, -0.05], [0.02, 0.02]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(new THREE.Shape(c.getPoints(70)), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, -0.01); return tint(g, (x, y) => mix('#1f6a74', '#4fa5ab', 0.5 + 0.5 * Math.sin(Math.atan2(y, x + 0.03) * 13))); });
    const ears = [-1, 1].map(s => { const j = r.joint(head, s * 0.262, 0.47, -0.02), m = r.joint(j, 0, 0, 0); m.scale.x = s; put(m, fin); return j; });

    // The pleated cap with its knob
    const cap = r.joint(head, 0, 0.665, 0), folds = (x, y, z) => mix('#8c2430', '#e3b9b5', 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 22) - 0.25);
    put(cap, once('mrmok-cap', () => spun([[-0.012, 0.22, 0.19], [-0.01, 0.27, 0.235], [0.02, 0.325, 0.285], [0.055, 0.315, 0.275], [0.09, 0.24, 0.21], [0.112, 0.14, 0.125], [0.125, 0.082, 0.078], [0.165, 0.074, 0.07], [0.19, 0.078, 0.075], [0.195, 0, 0]].map(([y, w, d]) => [0, y, w, d]), 26, 80, (x, y, z) => (y < 0.033 ? red : folds(x, y, z)))));
    r.add(cap, new THREE.SphereGeometry(1, 28, 14), red, [0, 0.2, 0], [], [0.104, 0.03, 0.1], 0, shiny); r.add(cap, new THREE.TorusGeometry(1, 0.055, 10, 60).rotateX(PI / 2), red, [0, 0.022, 0], [], [0.322, 0.4, 0.282], 0, shiny);

    // Gold: a chain with a dollar and a belt
    const dollar = once('mrmok-dollar', () => mergeGeometries([tube([[0.026, 0.03, 0], [0.004, 0.044, 0], [-0.024, 0.03, 0], [-0.014, 0.007, 0], [0.014, -0.007, 0], [0.024, -0.03, 0], [-0.004, -0.044, 0], [-0.026, -0.03, 0]], () => 0.0078, 34, 8), tube([[0, 0.062, 0], [0, 0, 0], [0, -0.062, 0]], () => 0.0062, 6, 8)]));
    metal(r.body, once('mrmok-chain', () => new THREE.TorusGeometry(0.122, 0.0165, 10, 44).rotateX(PI / 2 + 0.28)), [0, 1.135, 0.012]);
    const medal = r.joint(r.body, 0, 1.105, 0.142); metal(medal, once('mrmok-medal', () => new THREE.CylinderGeometry(1, 1, 0.022, 40).rotateX(PI / 2).scale(0.062, 0.088, 1).translate(0, -0.055, 0))); metal(medal, once('mrmok-ring', () => new THREE.TorusGeometry(1, 0.17, 10, 44).scale(0.062, 0.088, 0.075).translate(0, -0.055, 0))); r.add(medal, dollar, '#5f4508', [0, -0.055, 0.014], [], [1, 1, 1], 0, shiny);
    metal(r.body, once('mrmok-belt', () => spun([[0.603, 0.13, 0.11], [0.604, 0.155, 0.132], [0.656, 0.155, 0.132], [0.657, 0.13, 0.11]].map(([y, w, d]) => [0, y, w, d]), 12, 48, () => '#ffffff')));
    metal(r.body, once('mrmok-buckle', () => brick(0.1, 0.092, 0.036, 0.016, 3)), [0, 0.63, 0.137]); r.add(r.body, dollar, '#5f4508', [0, 0.63, 0.158], [], [0.6, 0.6, 0.6], 0, shiny);

    // Arms: one waves, the other one says "super"
    const paw = (name, fingers) => once(name, () => sculpt(melt(0.016, egg([0, 0, 0], [0.047, 0.047, 0.028]), ...fingers.map(([d, l]) => petal(d * PI / 180, l, 0.0195))), 0.015, (x, y, z, up) => mix('#a83240', '#cf5a62', 0.4 + up * 0.5))), sleeve = (x, y, z, up) => mix(teal, up > 0 ? '#58aab0' : '#195560', Math.abs(up) * 0.65);
    const wave = r.joint(r.body, -0.09, 1.045, 0, r.arms); wave.userData = { rest: 0.05, swing: 0.09, beat: 2.2, shift: 1.6, raise: 0.4, punch: 0.3 };
    put(wave, once('mrmok-arm0', () => sculpt(melt(0.04, stick([0, 0, 0], 0.048, [-0.265, -0.05, 0.05], 0.044), stick([-0.265, -0.05, 0.05], 0.044, [-0.35, 0.09, 0.06], 0.042)), 0.026, sleeve))); const high = r.joint(wave, -0.378, 0.142, 0.063, r.hands); put(high, paw('mrmok-hand0', [[142, 0.13], [115, 0.15], [88, 0.15], [38, 0.13]])); r.limber(wave, [-0.265, -0.05, 0.05], [-0.378, 0.142, 0.063], { out: -1, hands: [high] });
    const super3 = r.joint(r.body, 0.095, 1.0, 0.03, r.arms); super3.userData = { rest: 0, swing: 0.04, beat: 1.8, shift: 1.6, raise: 0.4, punch: 0.5 };
    put(super3, once('mrmok-arm1', () => sculpt(melt(0.04, stick([0, 0, 0], 0.048, [0.045, -0.195, 0.14], 0.044), stick([0.045, -0.195, 0.14], 0.044, [-0.2, -0.2, 0.215], 0.04)), 0.026, sleeve))); const thumb = r.joint(super3, -0.25, -0.198, 0.222); put(thumb, paw('mrmok-hand1', [[82, 0.135], [168, 0.12], [193, 0.13], [219, 0.12]])); r.limber(super3, [0.045, -0.195, 0.14], [-0.25, -0.198, 0.222], { hands: [thumb] });

    // Legs with curls, and wooden sandals on two blocks
    const mid = u => [0.105 * u ** 0.8, -0.03 - 0.29 * u, 0];
    const limb3 = melt(0.04, stick([0, 0.01, 0], 0.056, mid(0.45), 0.066), stick(mid(0.45), 0.066, mid(1), 0.034), stick(mid(1), 0.026, [0.108, -0.42, 0], 0.02), egg([0.108, -0.43, 0.035], [0.042, 0.022, 0.082])), leg = once('mrmok-leg', () => sculpt(limb3, 0.025, (x, y, z) => (z < 0.012 && y > -0.36 || y < -0.33 && y > -0.36 ? teal : pale)));
    const curl = once('mrmok-curl', () => tube(Array.from({ length: 60 }, (_, i) => { const u = 0.1 + i / 59 * 0.82, a = u * PI * 2 * 4.6, c = mid(u), p = skin(limb3, [c[0] + Math.cos(a) * 0.024 * (1.15 - u * 0.5), c[1] + Math.sin(a) * 0.03, 0], [0, 0, 1]); return [p[0], p[1], p[2] + 0.003]; }), () => 0.0065, 120, 5));
    const sole = once('mrmok-sole', () => tint(brick(0.12, 0.024, 0.235, 0.011, 2), (x, y, z) => mix('#23737c', '#4c9da3', 0.5 + 0.3 * Math.sin(z * 60 + Math.sin(x * 30)))));
    for (const s of [-1, 1]) {
      const l = r.joint(r.mount, s * 0.075, 0.51, 0, r.legs), m = r.joint(l, 0, 0, 0); m.scale.x = s; put(m, leg); r.add(m, curl, teal, [], [], [1, 1, 1], 0, shiny);
      const shoe = r.joint(m, 0.108, -0.465, 0.03); put(shoe, sole); for (const z of [-0.065, 0.065]) r.add(shoe, once('mrmok-block', () => brick(0.11, 0.036, 0.034, 0.006, 4)), black, [0, -0.027, z], [], [1, 1, 1], 0, shiny); r.add(shoe, once('mrmok-strap', () => mergeGeometries([-1, 1].map(q => tube([[0, 0.014, 0.075], [q * 0.028, 0.042, 0.035], [q * 0.05, 0.016, -0.02]], () => 0.007, 12, 7)))), red, [], [], [1, 1, 1], 0, shiny);
    }

    // Three tails that fan out to one side
    const tails = [[[0, 0, 0], [0.1, 0.05, -0.05], [0.22, 0.17, -0.07], [0.29, 0.33, -0.06], [0.25, 0.46, -0.05], [0.18, 0.54, -0.05]], [[0, -0.02, 0], [0.13, 0.0, -0.08], [0.3, 0.06, -0.12], [0.4, 0.2, -0.12], [0.425, 0.36, -0.11], [0.43, 0.5, -0.1]], [[0, -0.05, 0], [0.16, -0.09, -0.06], [0.34, -0.07, -0.09], [0.47, 0.06, -0.09], [0.56, 0.2, -0.08], [0.64, 0.33, -0.07]]].map((pts, i) => { const j = r.joint(r.body, 0.09, 0.69, -0.06); put(j, once('mrmok-tail' + i, () => tint(tube(pts, u => (0.036 + 0.02 * u) * Math.min(1, 0.55 + u * 4) * blunt(u, 0.88), 26, 12), (x, y, z, up) => mix(teal, up > 0 ? '#4d9fa6' : '#1b5a64', Math.abs(up) * 0.6)))); return j; });
    r.ticks.push((k, lift) => {
      const f = r.face, o = f ? f.open : 0;
      grin.scale.set(1 + o * 0.04, 0.92 + o * 0.3, 1 + o * 0.02); stars.forEach((m, i) => { m.rotation.z = Math.sin(k * 1.2) * 0.35 + (lift > 0.05 ? k * 6 : 0);  });
      ears.forEach((e, i) => { e.rotation.y = (i ? 1 : -1) * (0.28 + Math.sin(k * 2.2 + i) * 0.1 + lift * 0.35 * Math.sin(k * 18)); });
      cap.position.y = 0.665 + Math.max(0, lift * Math.sin(k * 12)) * 0.07; cap.rotation.z = Math.sin(k * 1.4) * 0.03 - 0.02; medal.rotation.z = Math.sin(k * 2.6) * 0.12 + lift * Math.sin(k * 11) * 0.25; medal.rotation.x = -0.1 - lift * 0.2;
      tails.forEach((t, i) => { t.rotation.z = Math.sin(k * 1.9 - i * 0.8) * 0.08 * (1 + lift); t.rotation.y = Math.sin(k * 1.5 - i * 0.7) * 0.12; }); thumb.rotation.z = Math.sin(k * 3) * 0.06 - lift * 0.15;
    });
    r.weight = 1; r.mouth.set(0, 1.35, 0.5);
  },

  // ---- Two Moki after design sheets made from one child's drawings: wilga, set ----
  // A big blue flower with a face on two of its petals. Little Mimo grows out of the same root and is part of it.
  wilga(r) {
    const matt = { flatShading: false, roughness: 0.45 }, coat = { ...COAT, roughness: 0.5 }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat);
    // A petal or leaf: grows upwards from 0 to L. wide(t) is half its width, thick half its thickness, bend(s, t) moves it to the front
    const pad = (L, wide, thick, bend, paint, n = 26, S = 22) => {
      const pos = [], tri = [];
      for (let i = 0; i <= n; i++) for (let j = 0; j < S; j++) { const t = Math.sin(i / n * PI / 2), a = j / S * PI * 2, s = Math.cos(a), w = Math.max(0.0005, wide(t, s)), h = thick * Math.min(1, w / thick / 1.1); pos.push(s * w, t * L, Math.sin(a) * h + bend(s, t)); if (i < n) { const o = i * S + j, q = i * S + (j + 1) % S; tri.push(o, o + S, q + S, o, q + S, q); } }
      const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return tint(g, paint);
    };
    const round = (w, peak = 0.62, foot = 0.35) => t => w * (t < peak ? foot + (1 - foot) * Math.sin(t / peak * PI / 2) : Math.sqrt(Math.max(0, 1 - ((t - peak) / (1 - peak)) ** 2.4))), blue = L => (x, y, z, up) => mix('#23479a', '#4a72c4', 0.3 + 0.3 * Math.sin(Math.atan2(x, y + 0.08) * 34) * span(y, 0, L * 0.4) + up * 0.25);

    // The shared root and the stem
    put(r.mount, once('wilga-root', () => { const w = melt(0.09, egg([0, 0.035, 0], [0.19, 0.075, 0.17]), egg([0.16, 0.03, 0.01], [0.13, 0.055, 0.11]), egg([0.26, 0.03, 0.02], [0.11, 0.062, 0.1]), egg([-0.09, 0.03, 0.09], [0.09, 0.05, 0.08]), egg([0.07, 0.03, 0.12], [0.08, 0.045, 0.07])); return sculpt(carve(0.012, w, (x, y) => -y), 0.026, (x, y, z, up) => mix('#23682f', '#4a9a4a', up * 0.7)); }));
    const b = r.joint(r.body, 0, 0.03, 0), STEM = [[0, 0.12], [0.1, 0.118], [0.35, 0.11], [0.62, 0.097], [0.85, 0.098], [1.05, 0.112], [1.2, 0.132], [1.28, 0.13], [1.33, 0.095], [1.345, 0]];
    put(b, once('wilga-stem', () => spun(STEM.map(([y, w], i) => [Math.sin(y * 5) * 0.006, y, w, w * 0.96]), 48, 36, (x, y, z) => mix('#a3b524', '#c9d845', 0.5 + 0.35 * Math.sin(Math.atan2(x, z) * 9 + y * 3) * Math.sin(y * 7 + 1)))));

    // Five petals. The two upright ones carry the face
    const head = r.head = r.joint(b, 0, 1.24, 0), petals = [];
    const grow = (name, x, z, angle, tilt, geo) => { const j = r.joint(head, x, 0.03, z); j.rotation.set(tilt, 0, angle); j.userData = { angle, tilt }; put(j, once(name, geo)); petals.push(j); return j; };
    grow('wilga-petal0', -0.06, -0.03, 1.02, 0.05, () => pad(0.68, t => round(0.185, 0.72, 0.22)(t) * (1 + 0.05 * Math.sin(t * 15)), 0.036, (s, t) => 0.05 * s * s * t + 0.05 * Math.sin(t * PI), blue(0.68)));
    const left = grow('wilga-petal1', -0.045, -0.045, 0.17, -0.03, () => pad(0.71, round(0.122, 0.68, 0.4), 0.034, (s, t) => 0.02 * Math.sin(t * PI), blue(0.71))), right = grow('wilga-petal2', 0.03, -0.035, -0.3, -0.03, () => pad(0.67, round(0.132, 0.66, 0.34), 0.034, (s, t) => 0.02 * Math.sin(t * PI), blue(0.67)));
    grow('wilga-petal3', 0.06, -0.02, -1.0, 0.05, () => pad(0.52, round(0.1, 0.72, 0.36), 0.034, (s, t) => 0.05 * s * s * t + 0.03 * Math.sin(t * PI), blue(0.52)));
    grow('wilga-petal4', 0.05, 0.03, -0.75, 1.42, () => pad(0.4, t => round(0.145, 0.6, 0.5)(t) * (1 + 0.09 * Math.cos(t * 21)), 0.034, (s, t) => 0.03 * s * s, blue(0.4)));
    const top = 0.052; // the front of the upright petals
    [[left, -0.004, 0.345, 0.53], [right, 0.012, 0.335, 0.5]].forEach(([p, x, y, by], i) => {
      const e = r.joint(p, x, y, top); e.rotation.z = -p.userData.angle; e.scale.z = 0.72; r.livelyEye(e, 0, 0, 0, 0.062, ['#8a5730', '#5c3519'], '#2b52a8', 0, i ? -0.12 : 0.12, '#79b84a'); const w = r.joint(p, x, by, top - 0.003, r.brows); w.userData = { tilt: i ? -0.1 : 0.05, y: by };
      const tri = (k, d) => () => { const s = new THREE.Shape(new THREE.SplineCurve([[-0.052, -0.05], [-0.032, 0.012], [-0.004, 0.068], [0.03, 0.012], [0.056, -0.042], [0, -0.056], [-0.052, -0.05]].map(([a, c]) => new THREE.Vector2(a * k, c * k - (1 - k) * 0.018))).getPoints(30)); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3, curveSegments: 1 }); };
      r.add(w, once('wilga-mark', tri(1, 0.004)), '#4f9a3c', [], [], [1, 1, 1], 0, matt); r.add(w, once('wilga-core', tri(0.56, 0.012)), '#cf2f38', [], [], [1, 1, 1], 0, matt);
    });
    const kiss = r.joint(head, -0.012, 0.19, 0.03), say2 = lips(r, kiss, (x, y) => [x, y, 0.02 - x * x * 2], 0.054, '#cf2f38', { teeth: '#7a1420', tongue: '#e8606a', deep: 0.55, fat: 0.62 }); r.lips.push(f => say2({ ...f, corner: f.corner * 0.55 }));
    const sprig = r.joint(kiss, 0.07, -0.012, 0.012); sprig.rotation.z = -1.0; put(sprig, once('wilga-sprig', () => pad(0.085, t => 0.021 * Math.sin(t ** 0.8 * PI), 0.01, () => 0, (x, y) => mix('#3c8436', '#6fb350', y / 0.08), 12, 12)));

    // Two leaves for hands: a ragged one and a long one
    const green = L => (x, y, z, up) => mix('#1f6231', '#4d9a4b', 0.35 + 0.35 * Math.exp(-((x * 30) ** 2)) + 0.16 * Math.sin((y - Math.abs(x) * 0.9) * 70) + up * 0.2), saw = t => ((t * 4.2) % 1);
    const la = r.joint(b, -0.075, 0.72, 0.03, r.arms), ra = r.joint(b, 0.07, 0.68, 0.03, r.arms); la.userData = { rest: 0.02, swing: 0.13, beat: 2.1, shift: 1.7, raise: 0.65, punch: 0.5 }; ra.userData = { rest: 0, swing: 0.11, beat: 2.1, shift: 1.7, raise: 0.4, punch: 0.5 };
    const lh = r.joint(la, 0, 0, 0), rh = r.joint(ra, 0, 0, 0); lh.rotation.z = 1.42; rh.rotation.z = -0.62;
    put(lh, once('wilga-leaf0', () => pad(0.37, (t, s) => 0.15 * (0.35 + 0.65 * Math.sin(Math.min(1, t * 2.6) * PI / 2)) * (1 - t) ** 0.75 * (1 + (Math.abs(s) > 0.3 ? 0.32 * (0.5 - saw(t)) : 0)), 0.021, (s, t) => 0.03 * Math.sin(t * 5) + 0.02 * s * s, green(0.37), 44, 22)));
    put(rh, once('wilga-leaf1', () => pad(0.58, t => 0.128 * Math.sin(Math.min(1, t * 2.7 + 0.14) * PI / 2) * (1 - t) ** 0.72, 0.021, (s, t) => 0.05 * Math.sin(t * 3) + 0.02 * s * s, green(0.58), 34, 20)));
    r.limber(la, [-0.18, 0.027, 0.01], [-0.366, 0.055, 0], { out: -1, idle: ['drawn', 'drawn', 'down', 'wave', 'open'] }); r.limber(ra, [0.165, 0.235, 0.02], [0.337, 0.472, 0], { idle: ['drawn', 'drawn', 'down', 'wave', 'open'] });

    // Mimo
    const mimo = r.joint(r.mount, 0.26, 0.05, 0.025); put(mimo, once('wilga-mimo', () => spun([[0, -0.02, 0.06, 0.056], [0, 0.03, 0.054, 0.05], [0, 0.15, 0.05, 0.047], [0, 0.25, 0.056, 0.05], [0, 0.29, 0.04, 0.036], [0, 0.295, 0, 0]], 24, 24, (x, y, z) => mix('#23692f', '#3f8f42', 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 7)))));
    const bloom = r.joint(mimo, 0, 0.36, 0.012), wave = r.joint(mimo, 0.045, 0.13, 0.01);
    r.add(bloom, once('wilga-mimo-petals', () => mergeGeometries([new THREE.SphereGeometry(1, 20, 12).scale(0.085, 0.085, 0.036), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * PI * 2, q = 0.042 + (i % 3) * 0.003; return new THREE.SphereGeometry(1, 16, 10).scale(q, q, 0.034).translate(Math.sin(a) * 0.088, Math.cos(a) * 0.088, 0); })])), '#a82338', [], [], [1, 1, 1], 0, matt);
    r.add(bloom, once('wilga-mimo-heart', () => new THREE.SphereGeometry(1, 24, 14).scale(0.047, 0.047, 0.026).translate(0, 0, 0.03)), '#e2492f', [], [], [1, 1, 1], 0, matt);
    put(wave, once('wilga-mimo-leaf', () => pad(0.16, t => 0.034 * Math.sin(t ** 0.75 * PI), 0.013, (s, t) => 0.02 * t, green(0.16), 18, 14)));
    r.ticks.push((k, lift) => {
      const cast = r.act?.name === 'cast' ? Math.sin(Math.min(1, r.act.t / r.act.dur) * PI) : 0;
      b.rotation.z = Math.sin(k * 1.2) * 0.035; b.rotation.x = Math.sin(k * 0.9 + 1) * 0.02;
      petals.forEach((p, i) => { p.rotation.z = p.userData.angle * (1 + lift * 0.1 * Math.sin(k * 11 + i)) + Math.sin(k * 1.7 + i * 1.3) * 0.045; p.rotation.x = p.userData.tilt + Math.sin(k * 1.4 + i * 0.9) * 0.04; }); if (cast) head.rotation.z += Math.sin(k * 9) * 0.16 * cast; // it rocks to and fro while it hypnotises
      const q = r.act?.name; mimo.rotation.z = Math.sin(k * 2.7) * 0.09 - 0.03 + lift * Math.sin(k * 14) * 0.13; mimo.position.y = 0.05; mimo.scale.y = 1 + lift * Math.abs(Math.sin(k * 10)) * 0.12; bloom.rotation.z = Math.sin(k * 1.9) * 0.12 + (q === 'win' || q === 'aura' ? k * 3 : 0); bloom.rotation.y = Math.sin(k * 1.1) * 0.25;
      wave.rotation.z = -0.75 + Math.sin(k * 6.5) * 0.3 * (0.35 + Math.max(0, Math.sin(k * 0.8)) + lift);
    });
    r.weight = 1; r.mouth.set(0, 1.5, 0.35);
  },

  // A caterpillar with a cat's face, hearts on its sides, a row of feet and two tails. One skin with four bones, like the earthworm.
  set(r) {
    const CY = 0.69, R = 0.43, matt = { flatShading: false, roughness: 0.42 }, sausage = melt(0.12, stick([0, CY, -0.95], R - 0.02, [0, CY, 0.8], R), egg([0, CY + 0.03, 0.9], [0.485, 0.47, 0.44]));
    const ruff = (x, y) => 0.6 + 0.045 * Math.cos(Math.atan2(x, y - CY) * 15), skin4 = (x, y, z) => sausage(x, y, z) - 0.022 * ease(span(z, ruff(x, y) - 0.035, ruff(x, y) + 0.025)); skin4.min = sausage.min.map(v => v - 0.03); skin4.max = sausage.max.map(v => v + 0.03); // the head ends in a scalloped ruff
    const AT = [-0.95, -0.3, 0.35, 0.9], weights = (x, y, z) => AT.map((q, i) => Math.max(0, 1 - Math.abs((i === 0 && z < q) || (i === 3 && z > q) ? 0 : z - q) / 0.65) + 1e-4);
    const body = once('set-body', () => sculpt(skin4, 0.039, (x, y, z, up) => { const [c, l, d] = z > ruff(x, y) ? ['#cf5560', '#e58a90', '#9c3540'] : ['#a02c40', '#c04a5c', '#6d1a2b']; return up > 0 ? mix(c, l, up * 0.7) : mix(c, d, -up * 0.8); }, weights));
    const b = r.joint(r.body, 0, 0, 0), bones = AT.map(z => { const j = new THREE.Bone(); j.position.set(0, 0, z); b.add(j); return j; }), near = z => AT.reduce((p, q, i) => (Math.abs(q - z) < Math.abs(AT[p] - z) ? i : p), 0);
    const mesh = new THREE.SkinnedMesh(body, r.mat('#ffffff', 0, { ...COAT, roughness: 0.48 })); mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.color = '#ffffff'; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton(bones));

    // Bumps along the back and stubby feet, both coloured from head to tail as drawn
    const bump = once('set-bump', () => new THREE.SphereGeometry(1, 14, 8).scale(0.084, 0.135, 0.082)), foot = once('set-foot', () => mergeGeometries([new THREE.CapsuleGeometry(0.068, 0.24, 3, 10).translate(0, -0.14, 0), new THREE.SphereGeometry(1, 12, 7).scale(0.078, 0.06, 0.1).translate(0, -0.29, 0.03)]));
    const bumps = Array.from({ length: 13 }, (_, i) => { const z = 0.49 - i * 0.136, n = near(z), j = r.joint(bones[n], 0, CY + R - 0.015 + (z < -0.9 ? -0.05 * span(z, -0.9, -1.2) : 0), z - AT[n]); r.add(j, bump, i > 8 ? '#3f7f3c' : '#8c2233', [], [], [1, 1, 1], 0, matt); return j; });
    const TINT = ['#8c2233', '#8c2233', '#8c2233', '#8c2233', '#de7a2c', '#de7a2c', '#de7a2c', '#de7a2c', '#cddc39', '#cddc39', '#cddc39'], feet = [];
    TINT.forEach((c, i) => { for (const s of [-1, 1]) { const z = 0.8 - i * 0.174, n = near(z), j = r.joint(bones[n], s * 0.225, 0.372, z - AT[n]); r.add(j, foot, c, [], [0, 0, s * 0.06], [1, 1, 1], 0, matt); feet.push({ j, i, s }); } });

    // Three hearts on each side; every heart lies on the round body
    const heart = (size, lift) => { const pos = [], tri = [], S = 44, K = 4; for (let k = 0; k <= K; k++) for (let i = 0; i < S; i++) { const t = i / S * PI * 2, f = k / K * size, z = 16 * Math.sin(t) ** 3 / 17 * f, y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * f, q = Math.min(R - 0.02, Math.abs(y)); pos.push(Math.sqrt(R * R - q * q) + lift * (1 - (k / K) ** 6) - 0.004, y, z); if (k < K) { const o = k * S + i, n = k * S + (i + 1) % S; tri.push(o, n + S, o + S, o, n, n + S); } } const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    [[0.3, [['light', 0.2, 0.022, '#6cbb4a']]], [-0.24, [['green', 0.255, 0.02, '#3f9a3a'], ['brown', 0.185, 0.034, '#7a5648'], ['blue', 0.105, 0.046, '#3a4f9a']]], [-0.8, [['orange', 0.235, 0.018, '#cf7a24'], ['navy', 0.2, 0.034, '#2c3270']]]].forEach(([z, list]) => {
      const n = near(z); for (const s of [-1, 1]) { const j = r.joint(bones[n], 0, CY + 0.01, z - AT[n]); j.scale.x = s; for (const [name, size, lift, color] of list) r.add(j, once('set-heart-' + name, () => heart(size, lift)), color, [], [], [1, 1, 1], 0, matt); }
    });

    // The cat's face, all in blue
    const head = r.joint(bones[3], 0, 0, -AT[3]), ball = (x, y) => 0.44 * Math.sqrt(Math.max(0.02, 1 - (x / 0.485) ** 2 - ((y - CY - 0.03) / 0.47) ** 2)), more = skin(skin4, [0, CY, 0.9], [0, 0, 1])[2] - 0.9 - ball(0, CY), on = (x, y, out = 0) => [x, y, 0.9 + ball(x, y) + more + out], blue = '#2f62b8', gloss = { flatShading: false, roughness: 0.2 };
    r.joint(head, 0, 0, 0, r.gaze).userData.toe = 0;
    const eyes = [-1, 1].map(s => { const j = r.joint(head, ...on(s * 0.17, CY + 0.18, 0.002), r.eyes); r.add(j, new THREE.SphereGeometry(1, 24, 16), blue, [], [], [0.068, 0.074, 0.035], 0, gloss); r.add(j, new THREE.SphereGeometry(0.017, 12, 8), '#ffffff', [0.02, 0.028, 0.028], [], [1, 1, 0.6], 1, gloss); return { j, s }; });
    const nose = r.joint(head, ...on(0, CY + 0.035, -0.005)); r.add(nose, once('set-nose', () => { const s = new THREE.Shape(Array.from({ length: 40 }, (_, i) => { const t = i / 40 * PI * 2; return new THREE.Vector2(16 * Math.sin(t) ** 3 / 17 * 0.1, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * 0.09); })); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.018, bevelSegments: 5, curveSegments: 1 }); }), blue, [], [], [1, 1, 1], 0, gloss);
    const grin = lips(r, head, (x, y) => on(x, CY - 0.135 + y), 0.21, blue, { teeth: '#ffffff', tongue: '#e8808f', deep: 1.1, fat: 0.95 }); r.lips.push(f => grin({ ...f, corner: f.corner < 0 && r.act ? f.corner * 0.6 : 1.55, skew: 0, wide: 0.86 + f.wide * 0.14 }));
    r.add(head, once('set-lip', () => tube([on(0, CY - 0.03, 0.006), on(0, CY - 0.1, 0.012), on(0, CY - 0.17, 0.012)], () => 0.017, 10, 8)), blue, [], [], [1, 1, 1], 0, gloss);
    const curls = [-1, 1].map(s => { const j = r.joint(head, ...on(s * 0.2, CY - 0.05, 0.01)); r.add(j, new THREE.SphereGeometry(0.031, 14, 10), blue, [], [], [1, 1, 0.8], 0, gloss); return j; });
    const ear = once('set-ear', () => sculpt(melt(0.05, stick([0, -0.09, 0], 0.15, [0, 0.03, 0], 0.115), stick([0, 0.03, 0], 0.115, [0.035, 0.25, 0], 0.026)), 0.026, (x, y, z, up) => mix('#cf5560', '#e58a90', up * 0.7)).scale(1, 1, 0.6));
    const ears = [-1, 1].map(s => { const j = r.joint(head, s * 0.28, CY + 0.42, 0.9), m = r.joint(j, 0, 0, 0); m.scale.x = s; painted3(r, m, ear); r.add(m, once('set-ear-rim', () => tube([[-0.145, -0.05, 0.03], [-0.105, 0.04, 0.02], [-0.03, 0.17, 0.006], [0.036, 0.275, 0], [0.085, 0.17, 0.006], [0.118, 0.04, 0.02], [0.15, -0.05, 0.03]], () => 0.022, 34, 9)), blue, [], [], [1, 1, 1], 0, gloss); return j; });

    // Two tails with a knob
    const tails = [['navy', '#28304f', -0.14, [[0, -0.02, 0.12], [0, -0.01, -0.06], [0, 0.08, -0.17], [0, 0.3, -0.19], [0, 0.52, -0.19]]], ['yellow', '#cddc39', 0.14, [[0, -0.04, 0.12], [0, -0.02, -0.08], [0, 0.08, -0.22], [0, 0.3, -0.26], [0, 0.52, -0.31]]]].map(([name, color, x, pts]) => { const j = r.joint(bones[0], x, CY + 0.1, -1.3 - AT[0]); r.add(j, once('set-tail-' + name, () => mergeGeometries([tube(pts, () => 0.038, 26, 10), new THREE.SphereGeometry(1, 20, 14).scale(0.078, 0.092, 0.085).translate(...pts[4])])), color, [], [], [1, 1, 1], 0, matt); return j; });
    r.ticks.push((k, lift) => { // a wave runs from the head to the tails; for the kick all feet go wild
      const a = r.act?.name, kick = a === 'lunge' ? 1 : a === 'win' ? 0.5 : 0, walk = r.pace || 0, l = r.look;
      bones.forEach((o, i) => { const v = k * 2.2 + i * 1.05; o.position.x = Math.sin(v) * 0.026 * (1 + lift); o.position.y = Math.max(0, Math.sin(k * 2.2 + i * 1.3)) * 0.025; o.rotation.y = Math.cos(v) * 0.032 * (1 + lift); }); if (a !== 'faint') bones[3].rotation.x = -lift * 0.07;
      feet.forEach(({ j, i, s }) => { j.rotation.x = Math.sin(k * (kick ? 30 : walk ? 16 : 2.6) - i * 0.75 + (s > 0 ? 0.5 : 0)) * (0.09 + kick * 0.75 + walk * 0.4); });
      bumps.forEach((m, i) => { m.scale.y = 1 + Math.sin(k * 3.2 + i * 0.55) * 0.12 + lift * 0.2; });
      eyes.forEach(({ j, s }) => { const p = on(s * 0.17 + Math.max(-0.04, Math.min(0.04, l.x * 0.07)), CY + 0.18 + Math.max(-0.03, Math.min(0.03, l.y * 0.08)), 0.002); j.position.set(...p); }); const f = r.face; curls.forEach((c, i) => { const q = f ? Math.max(0, Math.min(1, f.corner < 0 && r.act ? 0 : 1)) : 1; c.scale.setScalar(Math.max(0.01, q)); c.position.y = CY - 0.055 + (f ? f.wide - 1 : 0) * 0.01; });
      ears.forEach((e, i) => { e.rotation.z = Math.sin(k * 1.9 + i * 2.2) * 0.05; e.rotation.x = Math.max(0, Math.sin(k * 0.9 + i * 2.4) - 0.82) * Math.sin(k * 27) * 0.8; }); tails.forEach((t, i) => { t.rotation.z = Math.sin(k * 2.3 + i * 2) * 0.2 * (1 + lift); t.rotation.x = Math.sin(k * 1.7 + i) * 0.1; });
    });
    r.weight = 1.1; r.core = CY; r.mouth.set(0, 0.6, 1.4);
  },

  // A doughnut with ears and sugar sprinkles, after the design sheet made from a child's drawing. It has no face: it speaks with its ears, its hole and its whole body.
  donatniko(r) {
    const CY = 0.83, D = 0.28, coat = { ...COAT, roughness: 0.34 }, matt = { flatShading: false, roughness: 0.4 }; // the middle of the hole is the middle of everything
    const rim = a => { const s = Math.sin(a), c = Math.cos(a), up = c > 0 ? 0.87 : 0.79; return (1 / ((Math.abs(s) / 0.695) ** 2.25 + (Math.abs(c) / up) ** 2.25) ** (1 / 2.25)) * (1 + 0.012 * Math.sin(a * 5 + 1) + 0.01 * Math.sin(a * 9)); }, hole = a => 1 / Math.hypot(Math.sin(a) / 0.18, Math.cos(a) / 0.222);
    const ring = (x, y, z) => { const a = Math.atan2(x, y), o = rim(a), i = hole(a), h = (o - i) / 2, l = Math.hypot(x, y); return (Math.hypot((l - (o + i) / 2) / h, z / D) - 1) * Math.min(h, D) * 0.85; }; ring.min = [-0.74, -0.83, -0.3]; ring.max = [0.74, 0.92, 0.3];
    const all = r.joint(r.body, 0, CY, 0), b = r.joint(all, 0, 0, 0);
    r.add(b, once('donatniko-body', () => sculpt(ring, 0.042, (x, y, z, up) => { const a = Math.atan2(x, y), out = Math.hypot(x, y) > (rim(a) + hole(a)) / 2, c = up > 0 ? mix('#b9742a', '#d99a48', up * 0.75) : mix('#b9742a', '#8c5219', -up * 0.8); return out ? c.lerp(mix('#cf9a4c', '#ecc487', 0.4 + up * 0.5), 0.9 * (1 - span(Math.abs(z + 0.02 * Math.sin(a * 5)), 0.06, 0.13))) : c.lerp(new THREE.Color('#8a4f1a'), 0.4 * span(1 - Math.abs(z) / D, 0.55, 1)); })), '#ffffff', [], [], [1, 1, 1], 0, coat);

    // Sprinkles on both sides: [x, y, turn, colour, length] in the front, mirrored on the back as on the sheet
    const P = '#8c2f5c', G = '#7aa455', T = '#1f4f6b', Y = '#efdc8c', B = '#5a6fa3', at = [[179, 314, 0.6, P, 1], [211, 324, 1.9, G, 1], [262, 322, 2.3, Y, 1], [291, 304, 0.6, G, 0.8], [332, 329, 2, P, 1.1], [316, 352, 1.8, P, 1.4], [158, 364, 1.8, Y, 0.9], [200, 373, 0.5, G, 1.2], [273, 387, 1.8, Y, 0.8], [348, 376, 2.7, Y, 1], [374, 406, 2.9, P, 1], [180, 412, 0.5, B, 0.7], [211, 415, 1.1, T, 1], [323, 410, 2.8, G, 1.2], [146, 431, 3, G, 1.3], [194, 456, 0.1, G, 1.3], [333, 445, 0.3, P, 1.1], [130, 467, 2.1, Y, 0.9], [322, 477, 2.1, Y, 1.2], [360, 466, 0.3, Y, 1.2], [385, 467, 0.1, B, 0.8], [139, 512, 2.5, G, 0.8], [174, 507, 2.8, G, 1.1], [211, 499, 2.4, T, 0.7], [303, 501, 0.8, P, 0.8], [317, 520, 0.7, G, 1.1], [361, 520, 2.1, P, 0.9], [127, 538, 2.7, T, 1.1], [161, 533, 1.4, B, 0.7], [173, 549, 1.4, Y, 1], [246, 531, 1.65, G, 1.5], [289, 539, 2.7, P, 0.8], [204, 562, 0.3, P, 1], [351, 545, 0.5, B, 0.8], [147, 570, 2.5, B, 0.8], [236, 580, 2.2, G, 1.4], [285, 577, 2, G, 1], [330, 578, 0.9, P, 1.1], [172, 592, 1.8, T, 1], [218, 599, 2.5, P, 0.8]];
    for (const [name, color] of [['plum', P], ['green', G], ['teal', T], ['yellow', Y], ['blue', B]]) r.add(b, once('donatniko-' + name, () => mergeGeometries(at.filter(q => q[3] === color).flatMap(([px, py, turn, , long]) => [1, -1].map(s => {
      const x = (px - 257) * 0.0046 * 0.985, y = (457 - py) * 0.0046 * 0.985, a = Math.atan2(x, y), o = rim(a), i = hole(a), z = s * D * Math.sqrt(Math.max(0.05, 1 - ((Math.hypot(x, y) - (o + i) / 2) / ((o - i) / 2)) ** 2)), e = 0.004, n = V(ring(x + e, y, z) - ring(x - e, y, z), ring(x, y + e, z) - ring(x, y - e, z), ring(x, y, z + e) - ring(x, y, z - e)).normalize();
      const way = V(Math.sin(turn), Math.cos(turn), 0).projectOnPlane(n).normalize(), m = new THREE.Matrix4().makeBasis(V().crossVectors(way, n), way, n).setPosition(x + n.x * 0.006, y + n.y * 0.006, z + n.z * 0.006); return new THREE.CapsuleGeometry(0.019, 0.055 * long, 3, 8).applyMatrix4(m);
    })))), color, [], [], [1, 1, 1], 0, matt);

    // Ears: blue outside, pink inside, with a little tulip
    const shell = once('donatniko-ear', () => tint(mergeGeometries([new THREE.SphereGeometry(1, 32, 20).scale(0.158, 0.225, 0.055).translate(0, 0.23, -0.012), new THREE.CapsuleGeometry(0.075, 0.2, 6, 20).scale(1.15, 1, 0.55).translate(0, 0.02, -0.012), new THREE.TorusGeometry(1, 0.17, 12, 48).scale(0.133, 0.2, 0.2).translate(0, 0.23, 0.02)]), (x, y, z) => mix('#44719f', '#7ba6cd', 0.3 + y * 1.3)));
    const lining = once('donatniko-lining', () => new THREE.SphereGeometry(1, 28, 16).scale(0.128, 0.193, 0.022).translate(0, 0.23, 0.034)), tulip = once('donatniko-tulip', () => { const s = new THREE.Shape().moveTo(0, -0.06).bezierCurveTo(0.055, -0.05, 0.062, 0, 0.062, 0.055).lineTo(0.028, 0.022).lineTo(0, 0.075).lineTo(-0.028, 0.022).lineTo(-0.062, 0.055).bezierCurveTo(-0.062, 0, -0.055, -0.05, 0, -0.06); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 }); });
    const ears = [-1, 1].map(s => { const j = r.joint(b, s * 0.3, 0.735, 0); j.rotation.z = -s * 0.2; r.add(j, shell, '#ffffff', [], [], [1, 1, 1], 0, coat); r.add(j, lining, '#c06a78', [], [], [1, 1, 1], 0, matt); r.add(j, tulip, '#2f6496', [0, 0.24, 0.05], [], [1, 1, 1], 0, matt); return { j, s }; });

    let turn = 0, last = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, dt = Math.max(0, Math.min(0.05, k - last)); last = k;
      const beat = Math.sin(k * 2.6), puff = a === 'cast' ? Math.sin(p * PI) : 0, shock = a === 'hit' ? Math.sin(r.act.t * 32) * (1 - p) : 0;
      if (r.pace) turn -= dt * 5 * r.pace; else turn *= Math.exp(-6 * dt); // it rolls instead of walking
      b.rotation.z = Math.sin(k * 1.3) * 0.045 + shock * 0.12 + (a === 'win' ? Math.sin(k * 5) * 0.3 : 0); b.rotation.x = Math.sin(turn) * 0.12; b.rotation.y = Math.sin(k * 0.8) * 0.1 + (a === 'aura' ? p * PI * 2 : 0);
      const q = beat * 0.02 + shock * 0.07 + lift * 0.05 * Math.sin(k * 12) + puff * 0.1; b.scale.set(1 + q, 1 - q, 1 + q * 0.5 + puff * 0.15); b.position.y = -q * 0.5;
      ears.forEach(({ j, s }, i) => { const flick = Math.max(0, Math.sin(k * 0.85 + i * 2.3) - 0.8) * Math.sin(k * 26); j.rotation.z = -s * (0.2 + Math.sin(k * 1.9 + i) * 0.06 - lift * 0.12 + (a === 'hit' || a === 'faint' ? 0.75 * Math.min(1, p * 4) : 0)) + flick * 0.7; j.rotation.x = -puff * 0.6 + Math.sin(k * 2.3 + i * 1.7) * 0.07; });
    });
    r.weight = 1; r.core = CY; r.mouth.set(0, CY, 0.4);
  },

  // A big silver cat with a tail full of curls. She sits, gets up, strolls around in a small circle and sits down again; in a fight or a game she stands on all four legs.
  dusia(r) {
    const fur0 = '#85888d', dark = '#54575d', high = '#b4b8be', pad = '#a9acb1', ink = '#2b2c30', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.35 };
    const coat = { flatShading: false, vertexColors: true, roughness: 0.42, metalness: 0.38, skin: { size: 1.2, scales: 0, relief: 0, crayon: 0.09, spots: 0 } }, steel = r.mat('#ffffff', 0, coat); steel.envMap = metalSky(); steel.envMapIntensity = 0.9;
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat), shade = (x, y, z, up) => up > 0 ? mix(fur0, high, up * 0.55) : mix(fur0, dark, -up * 0.8);
    // Everything is measured while she stands. H = hips, F = shoulder and paw of a front leg, B = hip, knee, heel and paw of a hind leg
    const H = [0, 0.66, -0.3], F = [[0.13, 0.62, 0.2], [0.135, 0.09, 0.24]], B = [[0.18, 0.6, -0.34], [0.2, 0.375, -0.27], [0.2, 0.2, -0.45], [0.2, 0.06, -0.39]], NECK = [0, 0.84, 0.24], TAIL = [0, 0.8, -0.5], m3 = (s, p) => [s * p[0], p[1], p[2]];
    const torso = melt(0.2, egg([0, 0.66, -0.3], [0.27, 0.255, 0.26]), egg([0, 0.66, 0.14], [0.25, 0.265, 0.26]), stick([0, 0.7, 0.12], 0.2, [0, 0.86, 0.24], 0.17));
    const fore = s => stick(m3(s, F[0]), 0.105, m3(s, [0.135, 0.1, 0.225]), 0.07), thigh = s => egg(m3(s, [0.19, 0.53, -0.33]), [0.12, 0.2, 0.16]), shin = s => stick(m3(s, [0.195, 0.43, -0.29]), 0.1, m3(s, B[2]), 0.062), heel = s => stick(m3(s, B[2]), 0.062, m3(s, [0.2, 0.08, -0.42]), 0.062);
    const whole = melt(0.09, torso, ...[-1, 1].flatMap(s => [fore(s), thigh(s), shin(s), heel(s)]));
    const skinGeo = once('dusia-body', () => sculpt(whole, 0.038, shade, (x, y, z) => {
      const w = [0, 0, 0, 0, 0, 0, 0, 0, 0], left = x < 0 ? 0 : 1, out = torso(x, y, z);
      if (z > -0.08) { const l = ease(span(out, -0.01, 0.1)) * ease(span(0.72 - y, 0, 0.12)); w[1 + left] = l; w[0] = 1 - l; } else {
        const l = Math.max(ease(span(out, -0.012, 0.05)), ease(span(0.42 - y, 0, 0.08))) * ease(span(0.76 - y, 0, 0.12)) * ease(span(Math.abs(x), 0.03, 0.1)), f = ease(span(0.24 - y, 0, 0.08)), k = ease(span(0.42 - y, 0, 0.1));
        w[0] = 1 - l; w[3 + left * 3] = l * (1 - k); w[4 + left * 3] = l * k * (1 - f); w[5 + left * 3] = l * k * f;
      }
      return w;
    }));
    const b = r.joint(r.body, 0, 0, 0), bone = (parent, p, from = [0, 0, 0]) => { const j = new THREE.Bone(); j.position.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]); parent.add(j); return j; };
    const hips = bone(b, H), fronts = [-1, 1].map(s => bone(hips, m3(s, F[0]), H)), backs = [-1, 1].map(s => { const t = bone(hips, m3(s, B[0]), H), k = bone(t, m3(s, B[1]), m3(s, B[0])), f = bone(k, m3(s, B[2]), m3(s, B[1])); return [t, k, f]; });
    const mesh = new THREE.SkinnedMesh(skinGeo, steel); mesh.castShadow = true; mesh.frustumCulled = false; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton([hips, ...fronts, ...backs[0], ...backs[1]]));
    // Paws with three round toes
    const paw = once('dusia-paw', () => sculpt(melt(0.022, egg([0, 0.055, -0.02], [0.085, 0.062, 0.095]), ...[-0.052, 0, 0.052].map(x => egg([x, 0.042, 0.075 - Math.abs(x) * 0.3], [0.031, 0.044, 0.05]))), 0.016, shade));
    const wrists = fronts.map((f, i) => { const s = i ? 1 : -1, j = r.joint(f, s * (F[1][0] - F[0][0]), F[1][1] - F[0][1], F[1][2] - F[0][2]); put(j, paw, [0, -F[1][1], 0.01]); return j; });
    backs.forEach(l => put(l[2], paw, [0, -B[2][1], B[3][2] - B[2][2]]));

    // Round haunches and long hind feet, which only show while she sits
    const haunch = once('dusia-haunch', () => sculpt(melt(0.05, egg([0, 0.29, -0.13], [0.15, 0.24, 0.25]), stick([0.02, 0.055, -0.2], 0.055, [0.025, 0.055, 0.02], 0.055)), 0.036, shade)), knees = [-1, 1].map(s => { const j = r.joint(b, s * 0.245, 0, 0); put(j, haunch, [], [0, s * 0.18, 0]); return j; });

    // Head: broad, a little flat on top, with two freckled pads under the nose
    const neck = r.joint(hips, NECK[0], NECK[1] - H[1], NECK[2] - H[2]), head = r.head = r.joint(neck, 0, 0.02, 0), hold = r.joint(head, 0, 0.325, 0.07);
    const skull = melt(0.16, egg([-0.1, 0.01, 0], [0.335, 0.345, 0.325]), egg([0.1, 0.01, 0], [0.335, 0.345, 0.325]), egg([0, -0.14, 0.05], [0.34, 0.215, 0.29])), pads = [-1, 1].map(s => egg([s * 0.105, -0.175, 0.325], [0.128, 0.094, 0.1])), face = melt(0.035, skull, ...pads);
    put(hold, once('dusia-head', () => sculpt(face, 0.034, (x, y, z, up) => mix(shade(x, y, z, up), pad, span(0.02 - Math.min(pads[0](x, y, z), pads[1](x, y, z)), 0, 0.014)))));
    const flap = melt(0.03, stick([-0.075, 0, 0], 0.045, [0, 0.25, 0], 0.014), stick([0.075, 0, 0], 0.045, [0, 0.25, 0], 0.014), stick([0, 0, 0], 0.045, [0, 0.24, 0], 0.014)), ear = once('dusia-ear', () => sculpt(flap, 0.02, shade).scale(1, 1, 0.75)), lining = once('dusia-lining', () => sculpt(flap, 0.02, () => '#d9bfb3').scale(0.66, 0.74, 0.3).translate(0, 0.02, 0.03));
    const ears = [-1, 1].map(s => { const j = r.joint(hold, s * 0.29, 0.255, 0); j.rotation.set(0.04, s * 0.22, -s * 0.16); put(j, ear); r.add(j, lining, '#ffffff', ...plain, 0, { ...shiny, roughness: 0.7, vertexColors: true }); return j; });
    const on = (x, y, out = 0) => { const p = skin(face, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    for (const s of [-1, 1]) {
      const at = r.joint(hold, s * 0.192, 0.09, on(s * 0.192, 0.09)[2] + 0.004); at.rotation.set(-0.1, s * 0.36, 0); at.scale.z = 0.62; // a slightly flat eyeball
      r.livelyEye(at, 0, 0, 0, 0.145, ['#ffe92e', '#efc91a'], '#8f9297', 0, -s * 0.24, '#fbfaf3', 0, { pupil: '#2f62ad', rim: '#e0b414', big: 1.3 });
      r.add(at, new THREE.TorusGeometry(0.156, 0.016, 12, 44), ink, [0, 0, -0.012], [], [1, 1, 3.2], 0, shiny);
      for (const [x, y] of [[0.06, -0.145], [0.115, -0.13], [0.085, -0.18], [0.14, -0.172], [0.115, -0.218], [0.165, -0.205]]) r.add(hold, new THREE.SphereGeometry(0.0085, 8, 6), ink, on(s * x, y), [], [1, 1, 0.6], 0, shiny);
    }
    const whiskers = [-1, 1].map(s => { const j = r.joint(hold, ...on(s * 0.165, -0.165, -0.01)); [[0.36, 0.055], [0.38, -0.025], [0.33, -0.13]].forEach(([l, y], i) => r.add(j, tube([[0, 0.03 - i * 0.03, 0], [s * l * 0.5, 0.03 - i * 0.03 + y * 0.6, 0.025], [s * l, 0.03 - i * 0.03 + y, -0.03]], u => 0.0095 * (1 - u * 0.75), 14, 8), ink, ...plain, 0, shiny)); return j; });
    r.add(hold, once('dusia-nose', () => sculpt(melt(0.03, stick([-0.055, 0.03, 0], 0.028, [0.055, 0.03, 0], 0.028), stick([-0.05, 0.026, 0], 0.026, [0, -0.035, 0], 0.02), stick([0.05, 0.026, 0], 0.026, [0, -0.035, 0], 0.02)), 0.013, (x, y, z, up) => mix('#5c1d33', '#9a4560', 0.4 + up * 0.5))), '#ffffff', on(0, -0.085, 0.008), [-0.12, 0, 0], [1, 1, 1], 0, { ...shiny, vertexColors: true });
    // The orange mouth: a small triangle that grows when she meows
    const lip = new THREE.Shape(); lip.moveTo(0, 0.035).quadraticCurveTo(0.02, 0, 0.06, -0.03).quadraticCurveTo(0, -0.05, -0.06, -0.03).quadraticCurveTo(-0.02, 0, 0, 0.035);
    const mouth = r.joint(hold, ...on(0, -0.225, -0.012)); mouth.rotation.x = 0.3; r.add(mouth, new THREE.ExtrudeGeometry(lip, { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 8 }), '#e07a26', ...plain, 0.05, shiny);
    const throat = r.add(mouth, new THREE.SphereGeometry(1, 18, 12), '#4a1620', [0, -0.018, 0.03], [], [0.03, 0.02, 0.012], 0, shiny);
    r.lips.push(f => { const o = r.act ? f.open : Math.max(0, f.open - 0.45); mouth.scale.set(1 + o * 0.35, 1 + o * 1.7, 1); throat.visible = o > 0.12; });

    // The tail: a stem that can stretch, and one full plume. Fluffy locks sweep out of it, each with a tip that rolls outwards.
    const mid = y => y < 0.2 ? -y * 0.42 : y < 0.8 ? -0.085 + (y - 0.2) * 0.3 : 0.095 - (y - 0.8) * 0.1;
    const soft = (...p) => melt(0.09, ...p.slice(1).map((q, i) => stick(p[i][0], p[i][1], q[0], q[1]))), lock = (y, way, long, fat, x = 0) => soft([[0, y - 0.18, mid(y)], fat], [[x * 0.7, y + 0.02, mid(y) + way * long * 0.6], fat * 0.92], [[x * 1.05, y + 0.17, mid(y) + way * long * 1.1], fat * 0.56], [[x * 1.25, y + 0.2, mid(y) + way * long * 1.42], fat * 0.3]);
    const trunk = melt(0.14, stick([0, 0, 0], 0.075, [0, 0.2, -0.085], 0.095), egg([0, 0.62, 0.03], [0.14, 0.42, 0.17]), egg([0, 0.98, 0.06], [0.16, 0.34, 0.19]));
    const plume = melt(0.05, trunk, ...[[0.3, -1, 0.17, 0.105], [0.55, -1, 0.21, 0.125], [0.82, -1, 0.23, 0.135], [1.08, -1, 0.21, 0.14], [0.42, 1, 0.17, 0.115], [0.7, 1, 0.21, 0.135], [0.98, 1, 0.2, 0.14]].map(c => lock(...c)), ...[-1, 1].flatMap(s => [[0.42, 0.1, 0.1, 0.11, s * 0.12], [0.7, -0.25, 0.1, 0.125, s * 0.15], [0.97, 0.25, 0.1, 0.13, s * 0.15]].map(c => lock(...c))), soft([[0, 1.05, 0.06], 0.17], [[0, 1.27, 0.05], 0.14], [[0, 1.42, -0.02], 0.09], [[0, 1.46, -0.11], 0.05]));
    const tailGeo = once('dusia-tail', () => sculpt(plume, 0.034, (x, y, z, up) => mix(shade(x, y, z, up), dark, span(trunk(x, y, z), -0.02, -0.06) * 0.3), (x, y) => { const t = ease(span(y, 0.02, 0.3)); return [1 - t, t, 0, 0]; }));
    const root = r.joint(hips, TAIL[0], TAIL[1] - H[1], TAIL[2] - H[2]), sway = r.joint(root, 0, 0, 0, r.tail), stem = bone(sway, [0, 0, 0]), top = bone(stem, [0, 0.2, -0.08]), tail = new THREE.SkinnedMesh(tailGeo, steel);
    tail.castShadow = true; tail.frustumCulled = false; sway.add(tail); r.root.updateWorldMatrix(true, true); tail.bind(new THREE.Skeleton([stem, top]));

    const L1 = Math.hypot(B[0][1] - B[1][1], B[0][2] - B[1][2]), L2 = Math.hypot(B[1][1] - B[2][1], B[1][2] - B[2][2]), at = (p, q) => Math.atan2(q[2] - p[2], q[1] - p[1]), rest1 = at(B[0], B[1]), rest2 = at(B[1], B[2]), restF = at(F[0], F[1]), LF = Math.hypot(F[1][1] - F[0][1], F[1][2] - F[0][2]);
    const glide = (a, c, k) => a + (c - a) * k; let last = null, sit = 1, go = 0, step = 0, out = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k;
      // What she does: sits for a while, gets up, walks once around, sits down again
      const c = ((k % 15) + 15) % 15, free = !r.act && !r.pace && r.steer === undefined && !(r.pose && r.world), stroll = free && c > 9 && c < 13.6, pace = r.pace || 0, gallop = a === 'lunge' && p < 0.5;
      const want = r.steer !== undefined ? 1 : pace > 0.05 || ['lunge', 'cast', 'dodge', 'win', 'hit', 'roll', 'enter'].includes(a) ? 0 : a === 'aura' || a === 'faint' ? sit : c > 8.4 && c < 14 ? 0 : 1;
      sit += (want - sit) * soft(r.act || pace ? 12 : 5); const q = ease(Math.max(0, Math.min(1, sit)));
      const round = ease(span(c, 9, 13.6)) * PI * 2; out += ((stroll ? 1 : 0) - out) * soft(stroll ? 9 : 14); const bend = round > PI ? round - PI * 2 : round;
      b.position.set((1 - Math.cos(round)) * 0.34 * out, 0, Math.sin(round) * 0.34 * out); b.rotation.y = (stroll ? round : bend) * out;
      const speed = gallop ? 1.5 : pace ? 0.5 + pace * 0.7 : stroll ? Math.sin(span(c, 9, 13.6) * PI) : 0; go += (Math.min(1.3, speed) - go) * soft(10); step += dt * (gallop ? 24 : pace ? 14 : 8.5);
      // A cat gets ready to pounce: low, with a wiggling bottom
      const crouch = a === 'lunge' ? Math.sin(span(p, 0, 0.3) * PI) : a === 'cast' ? Math.sin(span(p, 0, 0.45) * PI) * 0.7 : a === 'hit' ? Math.sin(p * PI) * 0.8 : 0, wiggle = crouch * Math.sin(k * 34) * 0.05, arch = a === 'aura' && q < 0.5 ? Math.sin(p * PI) * 0.06 : 0;
      const pitch = 0.87 * q - crouch * 0.16 + Math.sin(step * 2) * 0.025 * go, cos = Math.cos(pitch), sin = Math.sin(pitch), turn = (y, z) => [y * cos + z * sin, z * cos - y * sin];
      hips.position.set(wiggle, glide(H[1], 0.275, q) - crouch * 0.1 + arch + Math.abs(Math.sin(step)) * 0.022 * go, glide(H[2], -0.21, q)); hips.rotation.set(-pitch, 0, wiggle * 1.5 + Math.sin(step) * 0.03 * go); hips.scale.set(1 + 0.08 * q, 1, 1);
      neck.rotation.x = pitch; root.rotation.set(pitch - 0.05 * q, 0, -0.3 * q);
      // Tail: taller while she sits, wide awake in a fight
      top.position.set(0, 0.2 + 0.3 * q + lift * 0.06, -0.08 - 0.12 * q); top.rotation.set(Math.sin(k * 1.7) * 0.07 - lift * 0.1, 0, Math.sin(k * 1.25 + 0.8) * 0.12 + Math.sin(step) * 0.08 * go); const puff = 1 + lift * 0.12 + (a === 'hit' ? 0.16 * Math.sin(p * PI) : 0); top.scale.set(puff, 1, puff);
      fronts.forEach((f, i) => {
        const s = i ? 1 : -1, ph = step + (i ? PI : 0), h = turn(F[0][1] - H[1], F[0][2] - H[2]), sy = hips.position.y + h[0], sz = hips.position.z + h[1];
        let ty = F[1][1] + Math.max(0, Math.cos(ph)) * 0.1 * go, tz = F[1][2] + Math.sin(ph) * 0.14 * go;
        if (i === (r.fist || 0) && a === 'lunge') { const w = Math.sin(span(p, 0.3, 0.68) * PI); ty += w * 0.62; tz += w * 0.42; } // the paw that strikes
        if (i === (Math.floor(k / 15) & 1) && free && q > 0.95) { const w = Math.sin(span(c, 3.2, 5.6) * PI) ** 0.6 || 0; ty += w * (0.34 + Math.sin(k * 8) * 0.05); tz += w * 0.17; } // lifts a paw to wave
        if (r.steer !== undefined) { ty = 0.42 + s * r.steer * 0.08; tz = 0.52; }
        const way = Math.atan2(tz - sz, ty - sy), long = Math.max(0.55, Math.min(1.12, Math.hypot(tz - sz, ty - sy) / LF)), turnBy = way - restF;
        f.rotation.set(turnBy + pitch, 0, s * 0.02); f.scale.set(1, long, 1); wrists[i].rotation.x = -turnBy + Math.max(0, Math.sin(ph + 0.9)) * 0.35 * go - (ty > 0.3 ? 0.9 * span(ty, 0.3, 0.5) : 0); wrists[i].scale.y = 1 / long;
      });
      backs.forEach(([t, m, f], i) => {
        const s = i ? 1 : -1, ph = step + (i ? 0 : PI), big = 1 - 0.06 * q, h = turn(B[0][1] - H[1], B[0][2] - H[2]), hy = hips.position.y + h[0], hz = hips.position.z + h[1];
        const ty = B[2][1] + Math.max(0, Math.cos(ph)) * 0.09 * go, tz = glide(B[2][2], -0.03, q) + Math.sin(ph) * 0.14 * go, l1 = L1 * big, l2 = L2 * big, dy = ty - hy, dz = tz - hz, d = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(l1 + l2 - 0.002, Math.hypot(dy, dz)));
        const way = Math.atan2(dz, dy), open = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), a1 = way + (way > 0 ? -open : open) * (way > 0 ? 1 : 1), pick = [way - open, way + open].map(w => [w, hz + Math.sin(w) * l1]).sort((x, y) => y[1] - x[1])[0][0]; // the knee points forwards
        const ky = hy + Math.cos(pick) * l1, kz = hz + Math.sin(pick) * l1, low = Math.atan2(tz - kz, ty - ky), one = pick - rest1, two = low - rest2;
        t.position.x = s * (B[0][0] - 0.03 * q); t.rotation.set(one + pitch, 0, 0); t.scale.setScalar(big); m.rotation.x = two - one; f.rotation.set(-two + Math.max(0, Math.sin(ph + 0.9)) * 0.4 * go, s * 0.22 * q, 0); f.scale.setScalar(1 / big);
      });
      knees.forEach((j, i) => { j.visible = q > 0.02; j.scale.setScalar(Math.max(0.01, q)); j.position.set((i ? 1 : -1) * 0.245, (1 - q) * 0.3, (1 - q) * -0.3); });
      ears.forEach((e, i) => { const s = i ? 1 : -1, flick = Math.max(0, Math.sin(k * 0.9 + i * 2.4) - 0.86) * Math.sin(k * 28); e.rotation.z = -s * (0.16 + (a === 'hit' || a === 'faint' ? 0.6 : crouch * 0.5)) + flick * 0.9; });
      whiskers.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (Math.sin(k * 2.3) * 0.05 + lift * 0.12); w.rotation.y = Math.max(0, Math.sin(k * 1.1) - 0.8) * Math.sin(k * 30) * 0.35; });
      // Besides the quick blinks: now and then the slow blink with which cats say that they like you
      if (free && c > 6.3 && c < 6.85) r.nextBlink = -0.02;
    });
    r.weight = 1.2; r.core = 0.75; r.mouth.set(0, 1.0, 0.75);
  },

  // An extremely round cat that hops on its belly. A blue scarf flies behind every hop; the tail is one long heart.
  kokoko(r) {
    const gold = '#e6a93a', high = '#f4cb5c', deep = '#c47a2a', brown = '#94602a', ink = '#5a2a18', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.35 };
    const coat = { flatShading: false, vertexColors: true, roughness: 0.5, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.17, spots: 0 } }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat);
    const b = r.joint(r.body, 0, 0, 0), wob = r.joint(b, 0, 0, 0);
    const round = melt(0.3, egg([0, 0.54, -0.04], [0.6, 0.54, 0.62]), egg([0, 0.76, -0.08], [0.49, 0.54, 0.53]), egg([0, 0.98, 0.28], [0.34, 0.3, 0.29]));
    const belly = (x, y, z) => { const p = round(x, y, z), q = 0.012 - y, h = Math.max(0.14 - Math.abs(p - q), 0) / 0.14; return Math.max(p, q) + h * h * 0.035; }; belly.min = round.min; belly.max = round.max; // flat where he sits
    put(wob, once('kokoko-body', () => sculpt(belly, 0.05, (x, y, z, up) => mix(mix(mix(gold, high, span(up + 0.35, 0, 1) * 0.6), deep, span(0.32 - y, 0, 0.36) * 0.75), brown, ease(span(0.24 - Math.abs(x) + (y - 1.16) * 0.6, 0, 0.26)) * ease(span(0.18 - z, 0, 0.45)) * span(y, 0.8, 1.2) * 0.85))));
    // Four long soft legs that lie on the belly: too short for the ground, but good for flapping
    const flipper = rope([[-0.07, 0.1, 0], [0.0, -0.05, 0], [0.05, -0.25, 0.005], [0.045, -0.47, 0.01]], u => 0.105 - 0.012 * u), leg = once('kokoko-leg', () => sculpt(flipper, 0.03, (x, y, z, up) => mix(mix(gold, high, 0.25 + up * 0.3), deep, span(-y, 0.12, 0.55) * 0.6)));
    const toes = once('kokoko-toes', () => mergeGeometries([-0.026, 0.026].map(z => tube([-0.4, -0.455, -0.51].map((y, i) => { const p = skin(flipper, [0.045, y, 0.01 + z], [1, i === 2 ? -0.35 : 0, 0]); return [p[0] + 0.001, p[1], p[2]]; }), u => 0.0085 * blunt(u, 0.8) * blunt(1 - u, 0.8), 12, 8))));
    const legs = [[0.22, 0.75], [-0.3, 0.75]].flatMap(([z, y], n) => [-1, 1].map(s => {
      const x = skin(round, [0, y, z], [1, 0, 0])[0], j = r.joint(wob, s * (x - 0.035), y, z), t = r.joint(j, 0, 0, 0); t.scale.x = s; put(t, leg); r.add(t, toes, ink, ...plain, 0, shiny); return { j, s, n };
    }));

    // Face. The scarf hides where the head is joined to the body, so that the head can turn.
    const JOIN = [0, 1.06, 0.38], head = r.head = r.joint(wob, ...JOIN), skull = melt(0.12, egg([0, 0.04, 0.07], [0.315, 0.265, 0.27]), egg([0, -0.06, 0.1], [0.325, 0.2, 0.26])), pads = [-1, 1].map(s => egg([s * 0.056, -0.035, 0.335], [0.075, 0.052, 0.062])), face = melt(0.03, skull, ...pads);
    put(head, once('kokoko-head', () => sculpt(face, 0.034, (x, y, z, up) => mix(mix(gold, high, 0.35 + up * 0.35), brown, ease(span(0.12 - Math.abs(x) + (y - 0.24), 0, 0.12)) * span(0.22 - z, 0, 0.1) * 0.6).lerp(new THREE.Color('#f8dc86'), span(0.022 - Math.min(pads[0](x, y, z), pads[1](x, y, z)), 0, 0.02) * 0.65))));
    const flap = melt(0.03, stick([-0.058, 0, 0], 0.036, [0, 0.17, 0], 0.013), stick([0.058, 0, 0], 0.036, [0, 0.17, 0], 0.013), stick([0, 0, 0], 0.036, [0, 0.16, 0], 0.013)), ear = once('kokoko-ear', () => sculpt(flap, 0.017, (x, y, z, up) => mix(deep, brown, y / 0.17)).scale(1, 1, 0.8)), lining = once('kokoko-lining', () => sculpt(flap, 0.017, () => '#8c2a38').scale(0.66, 0.74, 0.3).translate(0, 0.014, 0.025));
    const ears = [-1, 1].map(s => { const j = r.joint(head, s * 0.185, 0.235, 0.1); put(j, ear); put(j, lining); return j; });
    const on = (x, y, out = 0) => { const p = skin(face, [x, y, 0.05], [0, 0, 1]); return [x, y, p[2] + out]; };
    for (const s of [-1, 1]) {
      const at = r.joint(head, s * 0.115, 0.115, on(s * 0.115, 0.115)[2] - 0.03); at.rotation.set(-0.2, s * 0.28, 0);
      r.livelyEye(at, 0, 0, 0, 0.066, ['#c8321f', '#a3281a'], '#d99a35', 0, -s * 0.22, '#fff2b8', 0.46, { pupil: '#8e2a1d' }); r.add(at, new THREE.TorusGeometry(0.069, 0.0125, 10, 36), '#9a4628', [0, 0, 0.012], [], [1, 1, 1.2], 0, shiny);
    }
    r.add(head, once('kokoko-nose', () => sculpt(melt(0.02, stick([-0.03, 0.014, 0], 0.014, [0.03, 0.014, 0], 0.014), stick([-0.026, 0.012, 0], 0.014, [0, -0.02, 0], 0.012), stick([0.026, 0.012, 0], 0.014, [0, -0.02, 0], 0.012)), 0.008, (x, y, z, up) => mix('#8a3f35', '#b8685a', 0.3 + up * 0.5))), '#ffffff', on(0, 0.024, 0.004), [-0.2, 0, 0], [1, 1, 1], 0, { ...shiny, vertexColors: true });
    r.add(head, tube([0.0, -0.03, -0.058].map(y => on(0, y, 0.002)), u => 0.0055, 10, 7), '#7c2a1c', ...plain, 0, shiny);
    const smile = lips(r, head, (x, y) => on(x, y - 0.062), 0.112, '#7c2a1c', { teeth: '#4a0d14', tongue: '#d8525a', deep: 0.7, fat: 0.24, cat: 0.03 }); r.lips.push(f => smile({ ...f, open: 0.5 + f.open * 0.6, corner: r.act && f.corner < 0 ? f.corner * 0.5 : 0.5, skew: 0, wide: 0.9 + f.wide * 0.1 }));

    // Tail: a long stem with a heart at its tip
    const heart = melt(0.045, rope([[0, -0.03, 0.05], [0, 0.25, -0.09], [0, 0.5, -0.1], [0, 0.76, -0.07]], u => 0.078), ...[-1, 1].map(s => rope([[0, 0.7, -0.075], [s * 0.075, 0.88, -0.055], [s * 0.15, 1.06, -0.03], [s * 0.135, 1.13, -0.015]], u => 0.078 + 0.06 * u)), egg([0, 0.95, -0.045], [0.13, 0.15, 0.085])), tail = r.joint(wob, 0, 0.82, -0.57, r.tail);
    const wag = r.joint(tail, 0, 0, 0); put(wag, once('kokoko-tail', () => sculpt(heart, 0.036, (x, y, z, up) => mix(mix('#7f4f22', '#a8702f', span(y, 0, 1.1)), '#c08a45', Math.max(0, up) * 0.5))));

    // Scarf: a ring around the neck, a knot, and a long end. A row of points follows every hop.
    const blue = '#3b86c8', cloth = { flatShading: false, vertexColors: true, roughness: 0.62 }, ring = r.joint(wob, 0, 1.055, 0.435); ring.rotation.x = -0.6;
    r.add(ring, once('kokoko-scarf', () => { const g = new THREE.TorusGeometry(1, 0.15, 14, 64), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), q = Math.hypot(x, y) - 1, f = 1 + 0.1 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 11); p.setXYZ(i, Math.cos(a) * (0.36 + q * 0.33 * f), Math.sin(a) * (0.345 + q * 0.33 * f), p.getZ(i) * 0.46 * f); } g.computeVertexNormals(); return tint(g, (x, y, z, up) => mix('#2b69a6', '#5aa3dd', 0.45 + up * 0.5)); }), '#ffffff', ...plain, 0, cloth);
    const knot = r.joint(wob, 0, 1.365, 0.23); r.add(knot, once('kokoko-knot', () => sculpt(melt(0.02, egg([0, 0, 0], [0.062, 0.048, 0.055]), stick([-0.05, -0.02, 0.02], 0.022, [0.05, 0.025, 0.02], 0.022)), 0.016, (x, y, z, up) => mix('#2b69a6', '#5aa3dd', 0.45 + up * 0.4))), '#ffffff', ...plain, 0, cloth);
    const N = 14, LONG = 1.05, line = Array.from({ length: N + 1 }, () => ({ y: 0, z: 0, x: 0, ay: 1, az: 0 }));
    let last = null, was = 0, wasZ = 0, vy = 0, vz = 0, beat = 0, hop = 0.5, dent = 0, dentV = 0, lag = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k;
      const kart = r.steer !== undefined, high = kart || a === 'faint' ? 0 : a ? 0.35 : r.pace ? 1.5 : 0.75 + 0.45 * Math.sin(k * 0.45); hop += (high - hop) * soft(6);
      const before = beat; beat = first ? (k * 0.95) % 1 : (beat + dt * (r.pace ? 2 : 0.95)) % 1; const air = 0.62, x = beat / air, h = beat < air ? 4 * x * (1 - x) : 0, press = beat < air ? 0 : Math.sin((beat - air) / (1 - air) * PI);
      const leap = a === 'lunge' ? Math.sin(span(p, 0.2, 0.47) * PI) : 0, splash = a === 'lunge' ? Math.sin(span(p, 0.44, 0.6) * PI) : 0; // belly first onto the opponent
      // The belly swings on after every landing, like a water balloon
      if (before < air && beat >= air) dentV += 1.6 * hop; if (a === 'hit' && p < 0.1) dentV += 14 * dt; if (dt) for (let i = 0; i < 4; i++) { dentV += (-dent * 190 - dentV * 5) * dt / 4; dent += dentV * dt / 4; } dent = Math.max(-0.16, Math.min(0.16, dent));
      const flat = press * 0.15 * hop + splash * 0.34 + dent * 0.6 - h * 0.05 * hop - leap * 0.1, wide = 1 + flat * 0.55;
      b.position.y = h * 0.2 * hop + leap * 0.75; b.scale.set(wide + Math.sin(k * 5) * 0.006, 1 - flat, wide); wob.rotation.set(leap * 0.5 - h * 0.05 * hop + press * 0.03, 0, Math.sin(k * 0.95 * PI) * 0.035 * (1 - lift) + dent * 0.25);
      // How fast he really moves: that drives the scarf, the legs and the tail
      const y = r.mount.position.y + b.position.y, z = r.mount.position.z; if (dt > 0) { const q = 1 - Math.exp(-dt * 16); vy += ((y - was) / dt - vy) * q; vz += ((z - wasZ) / dt - vz) * q; } else if (first) vy = beat < air ? (1 - 2 * x) * 4 * 0.2 * hop / air * 0.95 : 0; was = y; wasZ = z; const up = Math.max(-1.6, Math.min(1.6, vy)); lag += (up - lag) * soft(9);
      legs.forEach(({ j, s, n }, i) => {
        const front = n === 0, hit = a === 'lunge' && front ? Math.sin(span(p, 0.25, 0.65) * PI) : 0, cheer = lift * (0.6 + 0.4 * Math.sin(k * 13 + i * 1.4));
        j.rotation.z = s * Math.max(-0.02, 0.05 - lag * 0.42 + Math.sin(k * 2.1) * 0.04 + dent + cheer * 0.9 + (a === 'hit' ? 0.5 * (1 - p) : 0)); j.rotation.x = -hit * 1.5 + Math.sin(k * 1.6) * 0.05 - (kart && front ? 1.1 + s * r.steer * 0.25 : 0) + (r.pace ? Math.sin(k * 12 + i * PI / 2) * 0.35 * r.pace : 0);
      });
      ears.forEach((e, i) => { const s = i ? 1 : -1, flick = Math.max(0, Math.sin(k * 0.8 + i * 2) - 0.85) * Math.sin(k * 27); e.rotation.set(0.02, s * 0.25, -s * (0.2 + (a === 'hit' || a === 'faint' ? 0.7 : 0) + lag * 0.12) + flick * 0.8); });
      wag.rotation.set(lag * 0.13 + dent * 0.5, 0, Math.sin(k * 1.9) * 0.07 + Math.sin(k * 12) * 0.12 * lift);
      // Scarf: stands up while he falls, folds back while he rises, blows backwards when he charges. Waves run along it all the time.
      let py = 0, pz = 0, px = 0; const back = 0.22 + Math.max(0, lag) * 1.15 - Math.max(0, -lag) * 0.12 + Math.max(-0.4, Math.min(1.3, vz * 0.13)) + (r.pace || 0) * 0.55 + (kart ? 1 : 0);
      for (let i = 0; i <= N; i++) { const u = i / N, w = 0.12 + Math.min(0.35, Math.abs(lag) * 0.2 + lift * 0.2), t = Math.min(2.5, back * (0.35 + u * 1.1)) + Math.sin(k * 5.2 - u * 6.5) * w * (0.3 + u) * 1.5, e = Math.sin(k * 3.7 - u * 5) * w * (0.3 + u), o = line[i]; Object.assign(o, { y: py, z: pz, x: px, ay: Math.cos(t), az: -Math.sin(t) }); py += Math.cos(t) * Math.cos(e) * LONG / N; pz -= Math.sin(t) * Math.cos(e) * LONG / N; px += Math.sin(e) * LONG / N; }
    });
    cloth3d(r, knot, N, 5, (u, v, k) => { const o = line[Math.round(u * N)], w = (v - 0.5) * 2 * (0.036 + 0.075 * u ** 0.8), fold = Math.cos(v * PI * 2 + 0.6) * 0.012 * (1 - u * 0.4); return [o.x + w, o.y + 0.02 - o.az * fold, o.z + o.ay * fold + Math.sin(k * 6 + v * 3 - u * 8) * 0.012 * u]; }, (u, v) => mix(mix(blue, '#2b69a6', Math.abs(Math.sin(v * PI * 2)) * 0.6), '#7cbdf0', u > 0.94 ? 0.7 : u * 0.25), { flatShading: false, vertexColors: true, roughness: 0.6 }).geometry.name = 'kokoko-cloth';
    r.weight = 1.4; r.core = 0.65; r.mouth.set(0, 1.05, 0.85);
  },

  // ---- Three insects after design sheets made from one child's drawings: algo, molg, golm. They grow into each other: caterpillar, cocoon, flying insect ----
  // An angry caterpillar with a huge bumpy head, clenched teeth and eyes that go round and round.
  algo(r) {
    const ink = '#25262c', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.38 }, coat = { flatShading: false, vertexColors: true, roughness: 0.55, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.17, spots: 0 } };
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat), b = r.joint(r.body, 0, 0, 0);
    // A ball full of soft bumps, darker in between
    const bumpy = (radii, n, size, free) => { const ball = egg([0, 0, 0], radii), knobs = []; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, q = Math.sqrt(1 - y * y), a = i * 2.39996; const d = [Math.cos(a) * q, y, Math.sin(a) * q]; if (!free(...d)) knobs.push(egg(d.map((v, k) => v * radii[k] * 0.99), [size, size, size])); } const f = melt(0.055, ball, ...knobs); f.ball = ball; return f; };
    const paint = (f, low, base, high) => (x, y, z, up) => { const out = f.ball(x, y, z); return mix(mix(low, base, span(out, -0.005, 0.045)), high, Math.max(0, up) * 0.45 * span(out, 0, 0.05) + 0.05); };
    const GREEN = ['#2f6f38', '#4f9d4b', '#8fd07a'], LEAF = ['#5f8c33', '#8fbd53', '#cbe58c'], BLUE = ['#1f4d80', '#2f72ad', '#6cabdd'];
    const part = bumpy([0.29, 0.255, 0.22], 46, 0.052, () => false), segs = [[0.27, BLUE, 'algo-blue'], [-0.12, LEAF, 'algo-green'], [-0.5, BLUE, 'algo-blue']].map(([z, c, name], i) => { const j = r.joint(b, 0, 0.5, z); put(j, once(name, () => sculpt(part, 0.036, paint(part, ...c))), [], [], i === 2 ? [0.92, 0.92, 1] : [1, 1, 1]); return j; });
    // Six black legs with round shoes
    const legGeo = once('algo-leg', () => sculpt(stick([0, 0.02, 0], 0.062, [0, -0.2, 0], 0.055), 0.03, (x, y, z, up) => mix(ink, '#4a4c55', 0.2 + up * 0.4))), shoe = once('algo-shoe', () => sculpt(melt(0.03, egg([0, -0.035, 0.035], [0.082, 0.062, 0.115]), stick([0, 0.0, -0.005], 0.068, [0, 0.03, -0.005], 0.064)), 0.026, (x, y, z, up) => mix(ink, '#4a4c55', 0.2 + up * 0.4)));
    const legs = segs.flatMap((g, n) => [-1, 1].map(s => { const j = r.joint(g, s * 0.185, -0.2, 0); put(j, legGeo); const f = r.joint(j, 0, -0.205, 0); put(f, shoe, [], [0, s * 0.12, 0]); return { j, f, s, n }; }));
    // The tail: a stalk with a ball
    const tail = r.joint(segs[2], 0, 0.02, -0.19, r.tail), stalk = r.joint(tail, 0, 0, 0); put(stalk, once('algo-tail', () => sculpt(melt(0.025, rope([[0, 0, 0.03], [0, 0.01, -0.09], [0, 0.09, -0.17], [0, 0.21, -0.2]], u => 0.043 - 0.012 * u), egg([0, 0.27, -0.2], [0.093, 0.093, 0.093])), 0.026, (x, y, z, up) => mix(ink, '#565864', 0.15 + up * 0.45))));

    // The head: bumps everywhere except on the face
    const neck = r.joint(b, 0, 0.72, 0.36), head = r.head = r.joint(neck, 0, 0, 0), hold = r.joint(head, 0, 0.36, 0.04), skull = bumpy([0.5, 0.43, 0.41], 88, 0.078, (x, y, z) => z > 0.52 && y < 0.62), face = skull.ball;
    put(hold, once('algo-head', () => sculpt(skull, 0.043, paint(skull, ...GREEN))));
    const on = (x, y, out = 0) => { const p = skin(skull, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; }, rolls = [];
    for (const s of [-1, 1]) {
      const at = r.joint(hold, s * 0.195, -0.045, on(s * 0.195, -0.045)[2] - 0.065); at.rotation.set(0.02, s * 0.36, 0); at.scale.set(1.08, 1, 0.85);
      r.livelyEye(at, 0, 0, 0, 0.142, [], '#3d8440', 0, -s * 0.3, '#fbfaf5', 0.56, { pupil: '#a9abb0' });
      const g = r.gaze.at(-1), turn = r.joint(g, 0, 0, 0); rolls.push(turn); // a dark spiral on the pupil
      const curl = Array.from({ length: 34 }, (_, i) => { const a = i / 33 * PI * 4.6, q = 0.05 + i / 33 * 0.44; return [Math.cos(a) * s * Math.sin(q) * 0.1435, Math.sin(a) * Math.sin(q) * 0.1435, Math.cos(q) * 0.1435]; });
      r.tag(r.add(turn, tube(curl, u => 0.0068 * blunt(u, 0.9), 90, 6), '#4c4e55', ...plain, 0, shiny), 'pupil');
      const w = r.joint(hold, ...on(s * 0.195, 0.115, 0.018), r.brows); w.userData = { tilt: 0.42, y: 0.115 }; w.rotation.y = s * 0.4;
      put(w, once('algo-brow', () => sculpt(melt(0.05, stick([-0.13, 0.0, -0.03], 0.042, [0, 0.018, 0.012], 0.058), stick([0, 0.018, 0.012], 0.058, [0.13, 0.0, -0.03], 0.042)), 0.026, (x, y, z, up) => mix(GREEN[1], GREEN[2], 0.15 + up * 0.4))));
    }
    // Teeth: two rows, clenched while he waits. Behind them it is dark.
    const Y = -0.262, half = 0.215, row = up => mergeGeometries([-2, -1, 0, 1, 2].map(i => { const x = i * 0.081, p = on(x, Y - 0.022 * (i / 2) ** 2, 0.004), g = brick(0.079, Math.abs(i) === 2 ? 0.042 : 0.05, 0.05, 0.016, i + 3); g.rotateY(Math.atan2(x, 0.62)); return g.translate(p[0], p[1] - Y + (up ? 0.025 : -0.025), p[2]); }));
    const teeth = [once('algo-teeth-up', () => row(true)), once('algo-teeth-down', () => row(false))].map(g => { const j = r.joint(hold, 0, Y, 0); r.add(j, g, '#f6f3e6', ...plain, 0, { flatShading: false, roughness: 0.3 }); return j; });
    const gum = r.joint(hold, 0, Y - 0.006, 0); r.add(gum, once('algo-mouth', () => { const g = new THREE.SphereGeometry(1, 28, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * half, y = p.getY(i); p.setXYZ(i, x, y * 0.062 - 0.022 * (x / 0.162) ** 2, on(x, Y)[2] - 0.012 + p.getZ(i) * 0.018); } g.computeVertexNormals(); return g; }), '#3b1218', ...plain, 0, shiny);
    let bite = 0; r.lips.push(f => { const a = r.act?.name; bite = a === 'lunge' ? f.open * 1.5 : r.act ? f.open : f.open * 0.22; teeth[0].position.y = Y + bite * 0.035; teeth[1].position.y = Y - bite * 0.11; gum.scale.y = 1 + bite * 1.75; gum.position.y = Y - 0.006 - bite * 0.036; });
    // Feelers with a kink and a heavy drop at the end
    const feelers = [-1, 1].map(s => { const j = r.joint(hold, s * 0.135, 0.4, 0.06), m = r.joint(j, 0, 0, 0); m.scale.x = s; put(m, once('algo-feeler', () => sculpt(melt(0.018, stick([0, -0.04, 0], 0.03, [0.07, 0.13, 0.0], 0.028), stick([0.07, 0.13, 0.0], 0.028, [0.02, 0.24, 0.02], 0.028), stick([0.02, 0.24, 0.02], 0.028, [0.1, 0.42, 0.08], 0.034), stick([0.1, 0.42, 0.08], 0.036, [0.17, 0.43, 0.13], 0.05), stick([0.17, 0.43, 0.13], 0.05, [0.235, 0.34, 0.19], 0.078)), 0.024, (x, y, z, up) => mix(ink, '#565864', 0.15 + up * 0.45)))); return j; });
    let last = null, step = 0, go = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, dt = last === null ? 0 : Math.max(0, Math.min(0.1, k - last)); last = k;
      const kart = r.steer !== undefined, want = kart ? 0 : a === 'lunge' ? 1.3 : r.pace ? 0.6 + r.pace * 0.6 : 0; go += (want - go) * (1 - Math.exp(-dt * 10)); step += dt * (a === 'lunge' ? 26 : 13);
      // A wave runs through the body from the tail to the head
      segs.forEach((g, i) => { const w = Math.sin(k * 2.6 + i * 1.15), q = Math.sin(step + i * 1.5) * go; g.position.y = 0.5 + w * 0.012 + Math.max(0, q) * 0.06; g.scale.set(1 + w * 0.012, 1 - w * 0.02, 1); g.rotation.set(0, Math.sin(k * 1.3 - i * 0.8) * 0.05 + Math.sin(step * 0.5 + i) * 0.06 * go, 0); });
      legs.forEach(({ j, f, s, n }) => { const ph = step + n * 2.1 + (s > 0 ? PI : 0), tap = !go && !a && n === 0 && s > 0 && (k % 9) > 6.4 && (k % 9) < 8 ? Math.max(0, Math.sin(k * 14)) : 0; j.rotation.x = Math.sin(ph) * 0.55 * go - tap * 0.5 - (kart && n === 0 ? 1.2 + s * r.steer * 0.3 : 0); f.rotation.x = -j.rotation.x * 0.7; j.position.y = -0.2 + Math.max(0, Math.cos(ph)) * 0.05 * go - (segs[n].position.y - 0.5) * (go ? 0.2 : 1); }); // the front foot taps when he gets impatient
      const snap = a === 'lunge' ? Math.sin(span(p, 0.25, 0.6) * PI) : 0, burp = a === 'cast' ? Math.sin(span(p, 0.38, 0.95) * PI) : 0;
      neck.rotation.set(-snap * 0.2 + burp * 0.12 + Math.sin(step * 2) * 0.03 * go, 0, Math.sin(k * 1.4) * 0.03); neck.position.z = 0.36 + snap * 0.12 + burp * 0.06; hold.scale.set(1 + burp * 0.05, 1 - burp * 0.03, 1);
      rolls.forEach((q, i) => { q.rotation.z = (i ? -1 : 1) * k * (a === 'hit' || a === 'faint' ? 16 : a ? 6 : 1.3); });
      feelers.forEach((f, i) => { const s = i ? 1 : -1; f.rotation.set(Math.sin(k * 1.9 + i) * 0.08 + Math.sin(step * 2) * 0.12 * go - snap * 0.5 + (a === 'hit' ? 0.5 * (1 - p) : 0), 0, -s * (Math.sin(k * 1.4 + i * 1.3) * 0.07 + lift * 0.25)); });
      stalk.rotation.set((a === 'toot' ? 0.5 * Math.sin(p * PI) + Math.sin(k * 40) * 0.08 * Math.sin(span(p, 0.3, 0.75) * PI) : 0), 0, Math.sin(k * 3.1) * 0.12 + Math.sin(k * 15) * 0.25 * lift);
    });
    r.weight = 1; r.core = 0.7; r.mouth.set(0, 0.85, 0.95); r.rear = V(0, 0.55, -0.85);
  },

  // A shy cocoon, wrapped in ribbons from head to foot. Two hands cover the mouth, two rest on the hips; the foot is an anchor.
  molg(r) {
    const base = '#2a566f', high = '#5088a3', deep = '#19344a', gap = '#7c9ca6', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.35 }, coat = { flatShading: false, vertexColors: true, roughness: 0.42, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.12, spots: 0 } };
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat), tone = (x, y, z, up) => up > 0 ? mix(base, high, up * 0.6) : mix(base, deep, -up * 0.7), b = r.joint(r.body, 0, 0, 0);
    const bone = (parent, x, y) => { const j = new THREE.Bone(); j.position.set(x, y, 0); parent.add(j); return j; }, root = bone(b, 0, 0.14), mid = bone(root, 0, 0.56), top = bone(mid, 0, 0.55), Y1 = 0.7, Y2 = 1.25;
    // The wrapping: rings that tilt this way and that, each with a soft edge that lies over the next
    const keys = [[0, 0.1, 0, 0], [0, 0.11, 0.15, 0.14], [0, 0.35, 0.175, 0.165], [-0.01, 0.62, 0.19, 0.18], [-0.01, 0.9, 0.225, 0.21], [0, 1.16, 0.275, 0.25], [0.005, 1.36, 0.275, 0.25], [0.02, 1.56, 0.225, 0.21], [0.05, 1.74, 0.145, 0.14], [0.08, 1.88, 0.07, 0.07], [0.105, 1.99, 0.024, 0.024], [0.11, 2.0, 0, 0]];
    const wrap = once('molg-wrap', () => {
      const g = spun(keys, 190, 40, () => base), p = g.attributes.position, col = g.attributes.color, S = 41, c = new THREE.Color(), o = V(), w = [], id = [];
      for (let i = 0; i <= 190; i++) { o.set(0, 0, 0); for (let j = 0; j < 40; j++) o.add(V().fromBufferAttribute(p, i * S + j)); o.divideScalar(40);
        for (let j = 0; j < S; j++) {
          const q = i * S + j, a = j / 40 * PI * 2, y = p.getY(q), t = y * 9.6 + Math.sin(a + 1.2) * 0.42 * Math.sin(y * 7) + Math.sin(a - 0.6) * 0.2, f = t - Math.floor(t), on = span(y, 0.13, 0.2) * span(1.92, y, 1.92) * (y > 1.86 ? 0 : 1), bulge = Math.sin(Math.min(1, f * 1.18) * PI) ** 0.55 || 0, k = on * (0.021 * bulge - 0.009), x = p.getX(q) - o.x, z = p.getZ(q) - o.z, l = Math.hypot(x, z) || 1;
          p.setXYZ(q, p.getX(q) + x / l * k, y + on * bulge * 0.004, p.getZ(q) + z / l * k); c.set(mix(mix(base, high, 0.18 + 0.5 * f), Math.sin(Math.floor(t) * 5.3) > 0.1 ? gap : deep, on * span(0.42 - bulge, 0, 0.4) * 0.85)); col.setXYZ(q, c.r, c.g, c.b);
          const u = ease(span(y, Y1 - 0.25, Y1 + 0.25)), v = ease(span(y, Y2 - 0.2, Y2 + 0.2)); id.push(0, 1, 2, 0); w.push(1 - u, u * (1 - v), u * v, 0);
        } }
      g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= 190; i++) { const v = V().fromBufferAttribute(n, i * S).add(V().fromBufferAttribute(n, i * S + 40)).normalize(); n.setXYZ(i * S, v.x, v.y, v.z); n.setXYZ(i * S + 40, v.x, v.y, v.z); }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); return g;
    });
    const mesh = new THREE.SkinnedMesh(wrap, r.mat('#ffffff', 0, coat)); mesh.castShadow = true; mesh.frustumCulled = false; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton([root, mid, top]));
    put(b, once('molg-foot', () => sculpt(melt(0.07, egg([0, 0.105, 0], [0.25, 0.105, 0.17]), ...[-1, 1].map(s => rope([[s * 0.12, 0.09, 0.0], [s * 0.27, 0.105, 0.01], [s * 0.36, 0.2, 0.02], [s * 0.41, 0.34, 0.03]], u => 0.094 - 0.062 * u))), 0.032, tone)));

    // The face looks out of a slit between two ribbons
    const face = r.joint(top, 0, 1.44 - Y2, 0), front = (x, y) => 0.24 * Math.sqrt(Math.max(0, 1 - (x / 0.265) ** 2));
    put(face, once('molg-slit', () => sculpt(egg([0, 0, 0.02], [0.262, 0.088, 0.238]), 0.028, () => '#16293a')));
    for (const s of [-1, 1]) { const at = r.joint(face, s * 0.112, 0, front(s * 0.112) - 0.035); at.rotation.y = s * 0.3; r.livelyEye(at, 0, 0, 0, 0.092, [], base, 0, -s * 0.26, '#fbfaf5', 0.5, { pupil: '#50555c' }); r.gaze.at(-1).userData.rise = 0.32; }
    const lidBand = r.joint(face, 0, 0.095, 0); put(lidBand, once('molg-band', () => { const g = new THREE.TorusGeometry(1, 0.12, 10, 48).rotateX(PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.245, p.getY(i) * 0.24, p.getZ(i) * 0.222); g.computeVertexNormals(); return tint(g, tone); }));

    // Arms like sticks with sharp elbows
    const hand = once('molg-hand', () => sculpt(melt(0.018, egg([0, 0.045, 0], [0.038, 0.05, 0.024]), ...[-0.028, 0, 0.028].map(x => stick([x * 0.8, 0.07, 0], 0.013, [x * 1.35, 0.135 - Math.abs(x) * 0.5, 0.012], 0.0105)), stick([-0.02, 0.03, 0], 0.014, [-0.06, 0.075, 0.015], 0.011)), 0.013, tone));
    const arm = (name, s, from, elbow, end, tilt, list, idle) => {
      const j = r.joint(list, s * from[0], from[1], from[2], r.arms), m = r.joint(j, 0, 0, 0); j.userData = { rest: 0, swing: 0.05, raise: 0.5 }; m.scale.x = s;
      put(m, once(name, () => sculpt(melt(0.012, stick([0, 0, 0], 0.034, elbow, 0.029), stick(elbow, 0.029, end, 0.024)), 0.02, tone))); const h = r.joint(m, ...end); h.rotation.set(...tilt); put(h, hand); r.limber(j, elbow, end, { root: m, hands: [h], idle }); return j;
    };
    for (const s of [-1, 1]) {
      arm('molg-arm-high', s, [0.225, 1.08 - Y1, 0.09], [0.27, -0.19, 0.07], [-0.125, 0.095, 0.245], [0.1, 0, 0.95], mid, ['drawn', 'drawn', 'drawn', 'drawn', 'wave', 'think']);
      arm('molg-arm-low', s, [0.235, 1.1 - Y1, -0.03], [0.27, -0.25, -0.02], [0.0, -0.58, 0.05], [0.2, 0, 2.6], mid, ['drawn', 'drawn', 'drawn', 'hip', 'down', 'open']);
    }
    let last = null, beat = 0, hide = 0, hop = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, dt = last === null ? 0 : Math.max(0, Math.min(0.1, k - last)); last = k;
      const c = ((k % 11) + 11) % 11, shy = !r.act && !r.pace && c > 7 && c < 9.4 ? 1 : 0; hide += (shy - hide) * (1 - Math.exp(-dt * 6)); hop += ((r.pace ? 1 : 0) - hop) * (1 - Math.exp(-dt * 9)); beat += dt * 11; // now and then he turns away, and then peeps
      const s = Math.sin(k * 1.35), jump = Math.abs(Math.sin(beat)) * hop, bow = a === 'lunge' ? Math.sin(span(p, 0.25, 0.65) * PI) : 0, stiff = a === 'aura' ? 0.2 : 1;
      root.rotation.set(bow * 0.12 + jump * 0.08, 0, s * 0.035 * stiff); mid.rotation.set(bow * 0.3 + Math.sin(k * 0.9) * 0.03 + jump * 0.12 + hide * 0.08, hide * 0.35, Math.sin(k * 1.35 - 0.7) * 0.06 * stiff + Math.sin(beat) * 0.07 * hop + (r.steer || 0) * 0.15);
      top.rotation.set(bow * 0.25 + Math.sin(k * 1.1 - 0.5) * 0.04 + hide * 0.1, hide * 0.5 + Math.sin(k * 0.6) * 0.1, Math.sin(k * 1.35 - 1.4) * 0.08 * stiff + (a === 'hit' ? Math.sin(k * 40) * 0.12 * (1 - p) : 0));
      lidBand.position.y = 0.095 + (a === 'hit' || a === 'cast' || a === 'lunge' ? -0.03 : Math.sin(k * 0.8) * 0.008); lidBand.rotation.z = Math.sin(k * 0.55) * 0.05;
      b.position.y = jump * 0.12; b.scale.set(1 - jump * 0.04, 1 + jump * 0.05 - lift * 0.02, 1 - jump * 0.04);
    });
    r.weight = 1.3; r.core = 0.95; r.mouth.set(0, 1.3, 0.45); r.rear = V(0, 0.5, -0.3);
  },

  // A slender green insect that is always in the air. The beak points up, the stinger points back.
  golm(r) {
    const base = '#7cb63c', high = '#b6de6c', deep = '#4b8527', belly = '#b9c65a', plain = [[], [], [1, 1, 1]], shiny = { flatShading: false, roughness: 0.35 }, coat = { flatShading: false, vertexColors: true, roughness: 0.4, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.14, spots: 0 } };
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, coat), tone = (x, y, z, up) => up > 0 ? mix(base, high, up * 0.55) : mix(base, deep, -up * 0.6), P = [0, 0.95, -0.05], b = r.joint(r.body, 0, 0, 0), pivot = r.joint(b, ...P), all = r.joint(pivot, 0, -P[1], -P[2]);
    const trunk = rope([[0, 1.27, 0.23], [0, 0.98, 0.11], [0, 0.68, -0.12], [0, 0.45, -0.42]], u => 0.112 + 0.036 * Math.sin(Math.min(1, u * 1.15) * PI * 0.8) , 12);
    put(all, once('golm-body', () => sculpt(trunk, 0.032, (x, y, z, up) => mix(tone(x, y, z, up), belly, ease(span((z + (y - 0.95) * -0.75) - Math.abs(x) * 0.9, 0.05, 0.17)) * 0.85))));
    const sting = r.joint(all, 0, 0.445, -0.47); r.add(sting, once('golm-sting', () => tube([[0, 0.01, 0.06], [0, -0.03, -0.08], [0, -0.09, -0.2], [0, -0.1, -0.35]], u => 0.066 * (1 - u) ** 0.75 + 0.002, 22, 14)), '#2a2f63', ...plain, 0, shiny);

    // Head, beak and big round eyes
    const neck = r.joint(all, 0, 1.33, 0.26), head = r.head = r.joint(neck, 0, 0, 0), hold = r.joint(head, 0, 0.12, 0.045), ball = melt(0.08, egg([0, 0, 0], [0.205, 0.205, 0.205]), stick([0, -0.1, -0.03], 0.13, [0, -0.17, -0.06], 0.115)); put(hold, once('golm-head', () => sculpt(ball, 0.03, tone)));
    const nose = [0, 0.82, 0.57], beakAt = nose.map(v => v * 0.16), whole = once('golm-beak', () => { const g = new THREE.ConeGeometry(0.075, 0.58, 26, 12), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 + 0.035 * Math.sin(q.getY(i) * 60); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } g.translate(0, 0.29, 0); g.computeVertexNormals(); return tint(g, (x, y) => mix('#7d4a2b', '#b3764a', 0.5 + 0.5 * Math.sin(y * 34 + x * 20))); });
    const beak = r.joint(hold, ...beakAt); beak.rotation.x = Math.atan2(nose[2], nose[1]); r.add(beak, whole, '#ffffff', ...plain, 0, { flatShading: false, vertexColors: true, roughness: 0.6 });
    for (const s of [-1, 1]) { const at = r.joint(hold, s * 0.145, 0.075, 0.085); at.rotation.set(-0.2, s * 0.75, 0); r.livelyEye(at, 0, 0, 0, 0.098, [], deep, 0, -s * 0.5, '#fbfaf5', 0.46, { pupil: '#4d5057' }); }

    // Front arms and grasshopper legs, all with little balls at the end
    const knob = once('golm-ball', () => sculpt(egg([0, 0, 0], [0.074, 0.074, 0.074]), 0.027, tone));
    for (const s of [-1, 1]) {
      const j = r.joint(all, s * 0.09, 1.12, 0.17, r.arms), m = r.joint(j, 0, 0, 0); j.userData = { rest: 0, swing: 0.05, raise: 0.5 }; m.scale.x = s; put(m, once('golm-arm', () => sculpt(melt(0.02, stick([0, 0, 0], 0.036, [0.11, -0.03, 0.25], 0.031), stick([0.11, -0.03, 0.25], 0.031, [0.19, -0.045, 0.49], 0.028)), 0.022, tone)));
      const h = r.joint(m, 0.195, -0.045, 0.52); put(h, knob); r.limber(j, [0.11, -0.03, 0.25], [0.195, -0.045, 0.52], { root: m, hands: [h], idle: ['drawn', 'drawn', 'drawn', 'wave', 'open', 'think'] });
    }
    const legs = [-1, 1].map(s => {
      const hip = r.joint(all, s * 0.1, 0.62, -0.17), m = r.joint(hip, 0, 0, 0); m.scale.x = s; put(m, once('golm-thigh', () => sculpt(stick([0, 0, 0], 0.062, [0.13, 0.2, -0.36], 0.04), 0.026, tone))); const knee = r.joint(m, 0.13, 0.2, -0.36); put(knee, once('golm-shin', () => sculpt(melt(0.03, stick([0, 0, 0], 0.04, [0.01, -0.6, 0.04], 0.028), egg([0.01, -0.63, 0.045], [0.074, 0.074, 0.074])), 0.026, tone))); return { hip, knee, s };
    });

    // Four wings like thin glass, with a light rim
    const glass = { flatShading: false, roughness: 0.12, transparent: true, opacity: 0.42, depthWrite: false }, wing = (name, L, W) => {
      const edge = u => W * Math.sin(Math.PI * u ** 0.8) ** 0.75, g = once(name, () => sheet((u, v) => [(v - 0.5) * 2 * (edge(u) || 0), u * L, 0.03 * Math.sin(u * PI) * (1 - (v * 2 - 1) ** 2)], 18, 8, () => 0.008, () => '#eef6fb')), n = 26;
      const rim = once(name + '-rim', () => mergeGeometries([tube(Array.from({ length: n * 2 + 1 }, (_, i) => { const u = i <= n ? i / n : 2 - i / n; return [(i <= n ? 1 : -1) * (edge(Math.min(0.9999, Math.max(0, u))) || 0), u * L, 0]; }), () => 0.0075, 70, 6), tube([[0, 0.02, 0.004], [0.01, L * 0.45, 0.032], [0, L * 0.86, 0.018]], u => 0.006 * (1 - u * 0.6), 16, 6)]));
      return j => { r.add(j, g, '#ffffff', ...plain, 0.12, { ...glass, vertexColors: true }).castShadow = false; r.add(j, rim, '#b9c6d0', ...plain, 0.05, shiny); };
    };
    const big = wing('golm-wing', 0.84, 0.15), little = wing('golm-wing-low', 0.58, 0.105), wings = [-1, 1].flatMap(s => [[big, 0.62, 0.42], [little, 1.12, 0.55]].map(([make, back, side], i) => { const base = r.joint(all, s * 0.055, 1.08 - i * 0.06, 0.03 - i * 0.05); base.rotation.set(-back, 0, -s * side, 'XYZ'); const flap = r.joint(base, 0, 0, 0), t = r.joint(flap, 0, 0, 0); t.rotation.y = -s * 0.75; make(t); return { flap, s, i }; }));
    let last = null, buzz = 0, beat = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, dt = last === null ? 0 : Math.max(0, Math.min(0.1, k - last)); last = k;
      const kart = r.steer !== undefined, down = a === 'faint', busy = down || kart ? 0 : a || r.pace ? 1 : 0.55 + 0.35 * Math.sin(k * 0.8); buzz += (busy - buzz) * (1 - Math.exp(-dt * 8)); beat += dt * (26 + buzz * 30);
      wings.forEach(({ flap, s, i }) => { flap.rotation.set(Math.sin(beat - i * 0.9) * 0.3 * buzz, 0, -s * (Math.sin(beat - i * 0.9) * 0.34 * buzz + (down ? 0.5 : 0))); });
      // Stings from below: the back end swings forward under the body
      const stab = a === 'lunge' ? ease(span(p, 0.18, 0.4)) * (1 - ease(span(p, 0.6, 0.85))) : 0; pivot.rotation.set(-stab * 2.15 + Math.sin(k * 1.3) * 0.05 + (r.pace || 0) * 0.3, Math.sin(k * 0.7) * 0.08, Math.sin(k * 1.7) * 0.05 + (r.steer || 0) * 0.2); pivot.position.y = P[1] + Math.sin(k * 2.7) * 0.025 + stab * 0.1; neck.rotation.x = stab * 1.7;
      sting.rotation.set(Math.sin(k * 2.2) * 0.12 + (a === 'toot' ? Math.sin(k * 45) * 0.2 : 0), Math.sin(k * 1.6) * 0.1, 0); sting.scale.z = 1 + stab * 0.35;
      legs.forEach(({ hip, knee, s }) => { const w = Math.sin(k * 2.1 + s) * 0.08; hip.rotation.x = w + stab * 0.5 + (kart ? 0.3 : 0); knee.rotation.x = -w * 1.6 + Math.sin(k * 3 + s * 1.2) * 0.06 + lift * Math.sin(k * 16 + s) * 0.3 + stab * 0.6; });
      beak.rotation.z = Math.sin(k * 1.9) * 0.02;
    });
    r.float = true; r.weight = 0.8; r.core = 0.95; r.mouth.set(0, 1.5, 0.6); r.rear = V(0, 0.45, -0.75);
  },

  // Korin: a little house of grey stone blocks with a pointed roof, two round blue eyes and two stubby stone hands. Grows a lot later.
  korin(r) {
    const id = 'korin', b = r.joint(r.body, 0, 0, 0), stone = (x, y, z, up) => up > 0 ? mix('#c3c6cb', '#eceef1', up * 0.6) : mix('#9a9ea5', '#60646c', -up * 0.7);
    const block = (w, h, d, at, seed) => tint(brick(w, h, d, 0.05, seed).translate(...at), (x, y, z, up) => stone(x, y, z, up).lerp(new THREE.Color('#8e939b'), (Math.sin(x * 40 + seed) + 1) * 0.06));
    // Six courses of blocks, every other course set off by half a block
    const wall = once(id + '-wall', () => mergeGeometries(Array.from({ length: 6 }, (_, i) => (i % 2 ? [-0.45, -0.15, 0.15, 0.45] : [-0.3, 0, 0.3]).map((x, k) => block(0.3, 0.19, 0.8, [x, 0.1 + i * 0.2, 0], i * 4 + k)).flat()).flat()));
    r.add(b, wall, '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.8, skin: { size: 1.3, scales: 0.15, relief: 0.01, crayon: 0.14, spots: 0 } });
    // The pointed roof is made of the same blocks, stepping up in five courses that get narrower towards the top
    const ROOF = 5, RH = 0.17, halfAt = y => 0.66 * Math.max(0, 1 - (y - 1.1) / 0.85);
    for (let i = 0; i < ROOF; i++) {
      const y = 1.1 + RH / 2 + i * RH, hw = halfAt(y - RH / 2) - 0.02, n = Math.max(1, Math.floor(hw * 2 / 0.24)), w = hw * 2 / n;
      r.add(b, once(id + '-roof' + i, () => mergeGeometries(Array.from({ length: n }, (_, k) => block(w, RH, 0.8, [-hw + w * (k + 0.5) + (i % 2 ? w / 4 : 0), y, 0], 60 + i * 8 + k)))), '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.8, skin: { size: 1.3, scales: 0.15, relief: 0.01, crayon: 0.14, spots: 0 } });
    }
    // Two round blue eyes with brown pupils, and a small crooked mouth
    for (const s of [-1, 1]) r.livelyEye(b, s * 0.22, 0.82, 0.41, 0.13, ['#4f8fef', '#1d4fb4'], '#3a3d44', 0, -s * 0.2, '#fdfaf2', 0, { pupil: '#4a2c14', big: 0.95 });
    r.add(b, once(id + '-mouth', () => tube([[-0.1, 0.5, 0.42], [-0.03, 0.47, 0.44], [0.04, 0.5, 0.43], [0.1, 0.46, 0.41]], u => 0.016 * (1 - u * 0.3), 16, 6)), '#2a2220', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.6 });
    // Two stubby hands and two feet, all made of blocks
    const hand = once(id + '-hand', () => block(0.2, 0.26, 0.26, [0, 0, 0], 40));
    const hands = [-1, 1].map(s => { const h = r.joint(b, s * 0.66, 0.5, 0, r.hands); r.add(h, hand, '#ffffff', [s * 0.06, 0, 0], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.8 }); return h; });
    const foot = once(id + '-foot', () => block(0.24, 0.14, 0.26, [0, 0.07, 0], 50));
    for (const s of [-1, 1]) r.add(b, foot, '#ffffff', [s * 0.4, 0, 0.12], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.8 });
    r.ticks.push((k, lift) => { b.rotation.z = Math.sin(k * 1.1) * 0.025 + lift * 0.04; hands.forEach((h, i) => { h.rotation.z = (i ? -1 : 1) * (0.1 + Math.sin(k * 1.7 + i) * 0.08) * (1 + lift); }); });
    r.weight = 1.5; r.mouth.set(0, 0.5, 0.5);
  },

  // Miniskelekot: the small skeleton cat with a blue flame on a short tail. He holds a big lollipop, which the grown Moskelekot does not have.
  miniskelekot(r) {
    const id = 'miniskelekot', b = r.joint(r.body, 0, 0, 0); b.scale.setScalar(0.9);
    const { pelvis, legs, hands, root, links, tongues } = boneCat(r, b, id, 0.72);
    // Sitting on the floor like a toddler: both legs stretched straight out in front, the seat on the ground
    legs.forEach(({ h, k }) => { h.rotation.x = -PI / 2; k.rotation.x = 0; });
    pelvis.position.y = 0.13;
    // The lollipop is held in his right hand: the stick runs through the fist, the candy sits above it
    const pop = r.joint(hands[1], 0, 0.03, 0.02);
    r.add(pop, once(id + '-stick', () => new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8).translate(0, -0.02, 0)), '#8a5a2b', [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.6 });
    r.add(pop, once(id + '-candy', () => tint(new THREE.CylinderGeometry(0.11, 0.11, 0.024, 32).rotateX(PI / 2), (x, y, z) => { const d = Math.hypot(x, y) / 0.11; return d > 0.9 ? '#ff7a8a' : Math.floor(d * 4) % 2 ? '#e8334a' : '#ffd0d6'; })), '#ffffff', [0, 0.22, 0.0], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.4 });
    r.ticks.push((k, lift) => { b.rotation.z = Math.sin(k * 1.3) * 0.03; pop.rotation.z = Math.sin(k * 2.1) * 0.12 + lift * 0.3; });
    r.weight = 0.7; r.mouth.set(0, 1.1, 0.4);
  },

  // Urmen: a long snail with two golden spiral shells on one body and six eyes on six stalks. Ground and psychic.
  urmen(r) {
    const id = 'urmen', b = r.joint(r.body, 0, 0, 0), flesh = (x, y, z, up) => up > 0 ? mix('#b4593f', '#dc8a6e', up * 0.5) : mix('#7a3428', '#4e2019', -up * 0.6), gold = (x, y, z, up) => up > 0 ? mix('#d9aa40', '#f5dc8a', up * 0.5) : mix('#9a6a1e', '#5b3c0e', -up * 0.6);
    const put = (parent, geo, at = [0, 0, 0], paint) => r.add(parent, geo, '#ffffff', at, [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.6, skin: { size: 1.1, scales: 0, relief: 0, crayon: 0.16, spots: 0 } });
    // Long soft body, with the head in front
    put(b, once(id + '-body', () => sculpt(melt(0.06, stick([0, 0.22, -0.95], 0.12, [0, 0.25, 0.3], 0.2), egg([0, 0.3, 0.6], [0.2, 0.22, 0.28]), stick([0, 0.25, 0.3], 0.18, [0, 0.22, 0.62], 0.16)), 0.03, flesh)));
    // Two shells lying on their sides: a big one at the back and a smaller one in front
    const shell = (name, cy, cz, R, turns) => {
      put(b, once(id + '-' + name, () => sculpt(melt(0.04, egg([0, cy, cz], [0.14, R, R])), 0.025, gold)));
      const pts = Array.from({ length: 90 }, (_, i) => { const t = i / 89, a = t * turns * PI * 2, rad = R * 0.82 * (1 - t * 0.78); return [0.15, cy + Math.cos(a) * rad, cz + Math.sin(a) * rad]; });
      put(b, once(id + '-' + name + '-spiral', () => tint(tube(pts, u => 0.03 * (1 - u * 0.6) + 0.008, 90, 6), () => '#8a5a18')));
    };
    shell('shell-back', 0.62, -0.35, 0.42, 2.6); shell('shell-front', 0.5, 0.3, 0.28, 2.4);
    // Six eyes on six stalks: two on the head, two on the front shell, two on the back shell
    const stalks = [[[-0.08, 0.5, 0.66], [-0.13, 0.78, 0.7], [-0.16, 0.98, 0.72]], [[0.08, 0.5, 0.66], [0.13, 0.78, 0.7], [0.16, 0.98, 0.72]], [[-0.07, 0.76, 0.34], [-0.1, 0.98, 0.4], [-0.12, 1.14, 0.44]], [[0.07, 0.76, 0.34], [0.1, 0.98, 0.4], [0.12, 1.14, 0.44]], [[-0.06, 1.0, -0.4], [-0.1, 1.22, -0.45], [-0.12, 1.38, -0.5]], [[0.06, 1.0, -0.4], [0.1, 1.22, -0.45], [0.12, 1.38, -0.5]]];
    stalks.forEach((p, i) => {
      put(b, once(id + '-stalk' + i, () => sculpt(melt(0.02, stick(p[0], 0.05, p[1], 0.04), stick(p[1], 0.04, p[2], 0.032)), 0.018, flesh)));
      r.livelyEye(b, ...p[2], 0.075, ['#2a2a30', '#15151a'], '#3a3d44', 0, 0, '#f4f1ea', 0, { pupil: '#0b0c10' });
    });
    r.ticks.push((k, lift) => { b.scale.y = 1 + Math.sin(k * 1.4) * 0.015 + lift * 0.02; });
    r.weight = 1.2; r.mouth.set(0, 0.25, 0.95);
  },

  // A skeleton cat after a family drawing and its design sheet. Every bone is a piece of its own, so everything can bend, rattle and turn.
  moskelekot(r) {
    const b = r.joint(r.body, 0, 0, 0), T = 0.3, S = 0.265; b.scale.setScalar(0.9); const { pelvis, low, cage, neck, hold, hands, legs, root, links, tongues } = boneCat(r, b, 'moskelekot', 0.72);

    const glide = (now, want, k) => now + (want - now) * k; let last = null, go = 0, step = 0, turn = 0, rattle = 0, down = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k;
      const kart = r.steer !== undefined, free = !r.act && !r.pace && !kart, c = ((k % 17) + 17) % 17; go = glide(go, kart ? 0 : a === 'lunge' && p < 0.5 ? 1.3 : r.pace ? 0.5 + r.pace * 0.6 : 0, soft(10)); step += dt * (a === 'lunge' ? 20 : 11.5);
      rattle = glide(rattle, a === 'hit' ? 1 : a === 'aura' ? 0.7 : a === 'win' ? 0.25 : free && c > 12 && c < 12.7 ? 0.6 : 0, soft(14)); const shake = n => Math.sin(k * (47 + n * 5) + n * 2.1) * rattle;
      // Waiting he sways and bends his knees; walking he swings his legs
      const dance = free ? 1 : 0, dip = (0.5 + 0.5 * Math.sin(k * 3.2)) * 0.16 * dance + (a === 'cast' ? Math.sin(p * PI) * 0.35 : a === 'lunge' ? Math.sin(span(p, 0, 0.28) * PI) * 0.7 : a === 'hit' ? Math.sin(p * PI) * 0.45 : 0) + lift * 0.12, sway = Math.sin(k * 1.6) * 0.045 * dance;
      down = glide(down, a === 'crumble' && p > 0.06 && p < 0.72 ? 1 : 0, soft(a === 'crumble' && p < 0.5 ? 17 : 10)); const heap = 1 - down; // falling apart into a pile of bones
      const pose = legs.map(({ s }) => { const q = step + (s > 0 ? PI : 0), swing = Math.sin(q) * 0.62 * go, bend = dip + Math.max(0, Math.cos(q)) * 0.95 * go + 0.05, h = kart ? -1.35 : -swing - bend * 0.5, n = kart ? 1.3 : bend; return { h, n, low: T * Math.cos(h) + S * Math.cos(h + n) }; }), tall = Math.max(...pose.map(q => q.low));
      pelvis.position.set(sway * heap, (tall + 0.133 + (kart ? 0.35 : 0)) * heap + 0.15 * down, 0); pelvis.rotation.set(0, Math.sin(step) * 0.14 * go, sway * 0.8 + Math.sin(step) * 0.05 * go);
      legs.forEach(({ h, k: n, f, s }, i) => { const q = pose[i]; h.rotation.set(q.h * heap - 1.5 * down, 0, (s * 0.03 - pelvis.rotation.z - sway * 1.6) * heap + s * (s > 0 ? 0.75 : 0.35) * down); n.rotation.set(q.n * heap, 0, -s * (s > 0 ? 1.5 : 0.3) * down); f.rotation.set(-q.h - q.n + Math.max(0, Math.sin(step + (s > 0 ? PI : 0) + 0.8)) * 0.35 * go, 0, 0); });
      const bow = a === 'lunge' ? Math.sin(span(p, 0.2, 0.62) * PI) * 0.16 : a === 'cast' ? (Math.sin(span(p, 0.4, 1) * PI) - Math.sin(span(p, 0, 0.42) * PI)) * 0.09 : 0;
      low.forEach((j, i) => { j.rotation.set(bow + 0.02 + Math.sin(k * 1.3 + i) * 0.012 + down * 0.46, -Math.sin(step) * 0.06 * go + Math.sin(k * 0.8) * 0.025 * dance, -sway * 0.7 + shake(i) * 0.04); j.position.x = shake(i + 3) * 0.008; if (i) j.position.y = 0.062 - down * 0.03; });
      const air = 1 + Math.sin(k * 2.1) * 0.018; cage.scale.set(air, 1, air); cage.rotation.z = shake(5) * 0.035; neck.forEach((j, i) => { j.rotation.set(-bow * 0.8, 0, Math.sin(k * 1.6 + 1) * 0.04 + shake(i) * 0.06); });
      // His head sits loosely: it jumps up when he is hit, and now and then it turns all the way round
      const round = free && c > 9 && c < 10.8 ? ease(span(c, 9, 10.6)) * PI * 2 : 0; turn = round; hold.rotation.set(0, turn + (a === 'win' ? r.act.t * 5 : 0), shake(2) * 0.05); hold.position.y = Math.max(0, a === 'hit' ? Math.sin(Math.min(1, p * 1.5) * PI) * 0.17 : 0) + (a === 'win' ? 0.1 + Math.abs(Math.sin(r.act.t * 4.6 - 0.5)) * 0.13 : 0) + Math.sin(round / 2) * 0.05; if (down > 0.001) { hold.rotation.x = -1.45 * down; hold.rotation.z += 0.3 * down; hold.position.y -= 0.02 * down; hold.position.z = 0.2 * down; } else hold.position.z = 0; // the head lies in front of the pile and looks surprised
      hands.forEach((h, i) => { h.rotation.x = Math.sin(k * 2.3 + i) * 0.12; });
      root.rotation.set(-1.85 + Math.sin(k * 1.2) * 0.08 + lift * 0.25, -1.1 + Math.sin(k * 0.9) * 0.25, 0); links.forEach((j, i) => { j.rotation.set(i ? 0.2 + Math.sin(k * 1.9 - i * 0.55) * 0.045 : 0, 0, Math.sin(k * 1.5 - i * 0.6) * 0.06 + Math.sin(k * 13 - i * 0.7) * 0.09 * lift); });
      tongues.forEach((j, i) => { const q = k * (7.5 + i * 2.1) + i * 1.9, big = 1 + lift * 0.35 + (a === 'cast' ? 0.3 * Math.sin(p * PI) : 0); j.scale.set(big * (1 + Math.sin(q * 1.2) * 0.07), big * (1 + Math.sin(q) * 0.13), big * (1 + Math.cos(q * 1.1) * 0.07)); j.rotation.set(Math.sin(q * 0.5) * 0.09, q * 0.12, Math.cos(q * 0.6) * 0.09); });
    });
    r.weight = 0.85; r.core = 0.95; r.loose = true; r.mouth.set(0, 1.62, 0.4); r.rear = V(0, 0.68, -0.3);
  },

  // Moskelekot has grown up: the same cat, now riding a horse of bones, after a family drawing and its design sheet. Blue fire burns on both tails, in the mouth of the horse and on his sword.
  moskelekotikon(r) {
    const id = 'moskelekotikon', plain = [[], [], [1, 1, 1]], blue = ['#1c62cf', '#3fa4f2', '#c9f2ff'], enamel = { flatShading: false, roughness: 0.28 }, put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, BONES), lie = (j, d) => j.quaternion.setFromUnitVectors(V(0, -1, 0), V(...d).normalize());
    const HY = 0.86, HZ = -0.37, b = r.joint(r.body, 0, 0, 0), horse = r.joint(b, 0, HY, HZ), trunk = r.joint(horse, 0, -HY, -HZ); b.scale.setScalar(0.92); // the horse turns around its hips, so that it can rear up; everything on the trunk is measured from the ground

    // Backbone, ribs, breastbone, shoulder blades and the big round hips
    put(trunk, once(id + '-spine', () => { const v = sculpt(melt(0.025, egg([0, 0, 0], [0.062, 0.046, 0.04]), stick([0, 0.02, 0], 0.024, [0, 0.082, -0.012], 0.014), stick([-0.04, 0.01, 0], 0.02, [-0.095, 0.012, 0], 0.013), stick([0.04, 0.01, 0], 0.02, [0.095, 0.012, 0], 0.013)), 0.026, ivory); return mergeGeometries(Array.from({ length: 10 }, (_, i) => v.clone().translate(0, 1.1 - 0.018 * Math.sin(i / 9 * PI), 0.3 - i * 0.082))); }));
    put(trunk, once(id + '-barrel', () => mergeGeometries(Array.from({ length: 7 }, (_, i) => [-1, 1].map(s => {
      const far = i > 4 ? 0.8 - (i - 5) * 0.12 : 1, w = [0.185, 0.21, 0.225, 0.23, 0.23, 0.22, 0.205][i], pts = Array.from({ length: 10 }, (_, q) => { const a = q / 9 * far * PI * 0.95; return [s * (Math.sin(a) ** 0.85 * w + 0.015), 0.87 + Math.cos(a) * 0.235, 0.31 - i * 0.078 - 0.07 * Math.sin(a * 0.5) + (i < 1 ? 0.07 * (1 - Math.cos(a)) * 0.5 : 0)]; });
      return tint(tube(pts, u => 0.0255 * (i > 4 ? blunt(u, 0.9) : 1), 18, 7), ivory);
    })).flat())));
    put(trunk, once(id + '-breast', () => sculpt(melt(0.04, stick([0, 0.76, 0.4], 0.03, [0, 0.645, 0.3], 0.036), stick([0, 0.645, 0.3], 0.036, [0, 0.632, -0.06], 0.026)), 0.022, ivory)));
    put(trunk, once(id + '-shoulders', () => mergeGeometries([-1, 1].map(s => sculpt(melt(0.05, stick([s * 0.19, 0.83, 0.385], 0.058, [s * 0.165, 1.0, 0.31], 0.044), egg([s * 0.135, 1.06, 0.27], [0.038, 0.1, 0.085])), 0.024, ivory)))));
    put(trunk, once(id + '-hips', () => sculpt(melt(0.05, ...[-1, 1].flatMap(s => [egg([s * 0.118, 0.965, -0.385], [0.066, 0.15, 0.15]), stick([s * 0.09, 1.04, -0.36], 0.05, [0, 1.09, -0.37], 0.045)])), 0.025, ivory)));

    // Legs: shoulder and knee in front; hip, knee and heel behind. Dark hooves with a notch.
    const FK = [0, -0.39, -0.03], BK = [0.012, -0.23, 0.13], BH = [0, -0.21, -0.2], part = (v, k) => v.map(q => q * k), long = (v, t, cap = 0) => { const a = knobby(part(v, 0.07), part(v, 0.93), t); return cap ? melt(0.02, a, egg([0, -0.005, cap], [t * 1.15, t * 1.2, t * 0.8])) : a; };
    const cannon = z => melt(0.025, knobby([0, -0.03, 0], [z * 0.12, -0.265, z * 0.75], 0.041), stick([0, -0.265, z * 0.75], 0.044, [0, -0.35, z], 0.05), egg([0, -0.005, z ? -0.03 : 0.036], [0.047, 0.05, 0.034]));
    const hoof = once(id + '-hoof', () => sculpt(hollow(wedge([0, 0.052, 0.012], [0.078, 0.06], [0.092, 0.066], 0.052, 0.022), 0.012, stick([0, -0.03, 0.12], 0.02, [0, 0.12, 0.085], 0.012)), 0.02, (x, y, z, up) => mix('#4b4c50', '#77787c', Math.max(0, up) * 0.7 + y * 2)));
    const geo = (name, make, cell = 0.029) => once(id + '-' + name, () => sculpt(make(), cell, ivory)), fronts = [-1, 1].map(s => {
      const h = r.joint(trunk, s * 0.18, 0.81, 0.385), k = r.joint(h, ...FK); put(h, geo('front-upper', () => long(FK, 0.05))); put(k, geo('front-lower', () => cannon(0))); put(k, hoof, [0, -0.42, 0.01]); return { h, k, s };
    }), backs = [-1, 1].map(s => {
      const h = r.joint(trunk, s * 0.165, HY, HZ), k = r.joint(h, s * BK[0], BK[1], BK[2]), f = r.joint(k, ...BH); put(h, geo('back-upper', () => long([0, BK[1], BK[2]], 0.055))); put(k, geo('back-middle', () => long(BH, 0.046, 0.03))); put(f, geo('back-lower', () => cannon(0.07))); put(f, hoof, [0, -0.42, 0.08]); return { h, k, f, s };
    });

    // Neck of seven bones, a long skull and a jaw full of fire
    const collar = r.joint(trunk, 0, 1.07, 0.32), ring = geo('neck', () => melt(0.022, egg([0, 0.03, 0], [0.058, 0.036, 0.058]), egg([0, 0.032, 0], [0.078, 0.017, 0.074]), stick([0, 0.03, -0.05], 0.024, [0, 0.038, -0.105], 0.013))), neck = []; for (let i = 0, j = collar; i < 7; i++) { j = r.joint(j, 0, i ? 0.063 : 0, 0); const q = 1.12 - i * 0.045; put(j, ring, [], [], [q, 1, q]); neck.push(j); }
    const head = r.joint(neck[6], 0, 0.07, 0.0), sockets = [-1, 1].map(s => egg([s * 0.158, 0.035, 0.2], [0.09, 0.074, 0.08])), nostrils = [-1, 1].map(s => egg([s * 0.038, 0.05, 0.565], [0.025, 0.036, 0.055]));
    const bones = melt(0.06, egg([0, 0, 0.11], [0.13, 0.125, 0.16]), stick([0, 0.005, 0.2], 0.1, [0, -0.012, 0.5], 0.068), egg([0, -0.012, 0.54], [0.08, 0.068, 0.075]), ...[-1, 1].map(s => egg([s * 0.108, 0.035, 0.2], [0.066, 0.083, 0.095])));
    put(head, once(id + '-horse-skull', () => sculpt(hollow(bones, 0.02, ...sockets, ...nostrils), 0.018, (x, y, z, up) => {
      const eye = Math.min(...sockets.map(f => f(x, y, z))), nose = Math.min(...nostrils.map(f => f(x, y, z)));
      return mix(mix(ivory(x, y, z, up), '#0d2450', span(0.002 - eye, 0, 0.012)), '#1d1e24', span(0.013 - nose, 0, 0.01));
    })));
    const pupils = [-1, 1].map(s => {
      const at = r.joint(head, s * 0.112, 0.035, 0.2); at.rotation.y = s * 1.12; r.livelyEye(at, 0, 0, 0, 0.066, [], '#0d2450', 0, -s * 0.35, '#0d2450', 0.02, { pupil: blue[2] }); const g = r.gaze[r.gaze.length - 1];
      return [[1, 0], [0.55, 1]].map(([k, i]) => r.tag(r.add(g, once(id + '-pupil', () => sculpt(melt(0.012, egg([0, -0.01, 0], [0.025, 0.026, 0.009]), stick([0, 0, 0], 0.019, [0.004, 0.05, -0.012], 0.003)), 0.009, () => '#ffffff')), i ? blue[2] : '#2b86f0', [0, i ? 0.006 : 0.01, 0.063 + i * 0.005], [0, 0, -s * 0.6], [k, k, 1], 0.7, { flatShading: false, roughness: 0.5 }), i ? 'pupil' : 'glow'));
    });
    const tooth = (x, y, z, h) => new THREE.CapsuleGeometry(0.0155, h, 2, 7).scale(1, 1, 0.8).translate(x, y, z), row = [[0.014, 0.598], [0.043, 0.582], [0.064, 0.55]].flatMap(([x, z]) => [[-x, z], [x, z]]), cheek = [0.44, 0.4, 0.36, 0.32, 0.28].flatMap(z => [[-0.062, z], [0.062, z]]);
    r.add(head, once(id + '-horse-teeth-up', () => mergeGeometries([...row.map(([x, z]) => tooth(x, -0.077, z, 0.028)), ...cheek.map(([x, z]) => tooth(x, -0.071 - (0.44 - z) * 0.12, z, 0.018))])), '#fffdf4', ...plain, 0, enamel);
    const hinge = r.joint(head, 0, -0.045, 0.07), jaw = r.joint(hinge, 0, 0, 0, r.jaws); hinge.rotation.x = 0.36; jaw.userData.open = 0.38;
    put(jaw, once(id + '-horse-jaw', () => sculpt(melt(0.04, ...[-1, 1].flatMap(s => [stick([s * 0.088, 0.01, 0], 0.032, [s * 0.082, -0.1, 0.06], 0.042), stick([s * 0.082, -0.1, 0.06], 0.042, [s * 0.038, -0.062, 0.4], 0.027)]), egg([0, -0.055, 0.44], [0.062, 0.034, 0.058])), 0.024, ivory)));
    r.add(jaw, once(id + '-horse-teeth-down', () => mergeGeometries([...row.slice(0, 4).map(([x, z]) => tooth(x * 0.9, -0.022, z - 0.115, 0.024)), ...cheek.slice(0, 8).map(([x, z]) => tooth(x * 0.95, -0.03, z - 0.1, 0.012))])), '#fffdf4', ...plain, 0, enamel);

    // Flames: one shape for the tail and one for the mouth
    const flame = (R, H, lean = 0.012) => melt(R * 0.5, egg([0, R, 0], [R, R * 1.1, R]), stick([0, R * 1.2, 0], R * 0.76, [lean, H, 0], 0.007), ...[0, 1, 2, 3, 4].map(n => { const a = n * 1.257 + 0.4, c = Math.cos(a), d = Math.sin(a), h = H * (0.62 + (n * 0.37 % 1) * 0.22); return stick([c * R * 0.5, R, d * R * 0.5], R * 0.46, [c * R * 1.08, h, d * R * 1.08], 0.006); }));
    const throat = r.joint(head, 0, -0.1, 0.36), breath = blaze(r, throat, id + '-breath', flame(0.07, 0.36, -0.02), 0.024, blue); throat.rotation.x = PI / 2 + 0.3;
    const croup = r.joint(trunk, 0, 1.075, -0.47), link = geo('horse-link', () => melt(0.016, egg([0, 0.03, 0], [0.044, 0.036, 0.044]), egg([0, 0.03, 0], [0.053, 0.015, 0.053])), 0.024), tail = []; for (let i = 0, j = croup; i < 9; i++) { j = r.joint(j, 0, i ? 0.059 : 0, 0); const q = 1.1 - i * 0.04; put(j, link, [], [], [q, 1, q]); tail.push(j); }
    const burn = blaze(r, r.joint(tail[8], 0, 0.045, 0), id + '-tail-flame', flame(0.092, 0.36), 0.027, blue);

    // The red saddle cloth
    put(trunk, once(id + '-saddle', () => sheet((u, v) => {
      const a = u * 2 - 1, t = Math.abs(a), s = Math.sign(a) || 1, c = Math.min(1, t / 0.5) * PI / 2, low = Math.max(0, t - 0.5) * 2, wave = Math.sin(v * 13 + s) * 0.012 * low;
      return [s * (0.262 * Math.sin(c) + 0.028 * low + wave), 1.205 - 0.2 * (1 - Math.cos(c)) - low * (0.215 + Math.sin(v * 9 + s * 2) * 0.008), 0.2 - v * 0.4 + (v - 0.5) * -0.03 * low];
    }, 36, 10, () => 0.026, (u, v) => { const e = Math.min(u, 1 - u) * 1.6, w = Math.min(v, 1 - v); return mix('#8f1f26', '#bf2f34', span(Math.min(e, w), 0.02, 0.1)); })));

    // The rider
    const seat = r.joint(trunk, 0, 1.265, 0); seat.scale.setScalar(0.58); const { pelvis, low, cage, neck: nape, hold, hands, legs, root, links, tongues } = boneCat(r, seat, id, 0, 1.6);
    r.arms.forEach(a => a.scale.setScalar(1.22)); r.arms[1].userData.limber.idle = ['drawn'];
    legs.forEach(({ h }) => h.scale.setScalar(1.5));
    // The sword is in his left hand, as in the drawing: a wooden cross and a blade of fire
    const grip = hands[1]; r.hands.splice(1, 1); grip.remove(grip.children[0]);
    put(grip, once(id + '-fist', () => sculpt(melt(0.013, egg([0, 0.045, -0.012], [0.056, 0.058, 0.03]), ...[0.012, 0.05, 0.088].flatMap(y => [stick([0.052, y, 0.0], 0.02, [0.046, y, 0.062], 0.02), stick([0.046, y, 0.062], 0.021, [-0.026, y, 0.078], 0.018)]), stick([-0.05, 0.05, 0.0], 0.02, [-0.05, 0.1, 0.05], 0.018), egg([-0.03, 0.112, 0.07], [0.024, 0.02, 0.018])), 0.02, ivory)));
    const sword = r.joint(grip, 0, 0.03, 0.038); put(sword, once(id + '-hilt', () => sculpt(melt(0.018, stick([0, -0.1, 0], 0.024, [0, 0.13, 0], 0.024), egg([0, -0.115, 0], [0.038, 0.032, 0.038]), wedge([0, 0.142, 0], [0.165, 0.165], [0.032, 0.032], 0.027, 0.012)), 0.018, (x, y, z, up) => mix('#8a5a22', '#c08a3c', 0.5 + up * 0.5))));
    const flat = (f, k) => { const g = (x, y, z) => f(x, y, z * k) / k; g.min = [f.min[0], f.min[1], f.min[2] / k]; g.max = [f.max[0], f.max[1], f.max[2] / k]; return g; }, blade = once(id + '-blade', () => sculpt(flat(melt(0.03, stick([0, 0, 0], 0.05, [0, 0.42, 0], 0.066), stick([0, 0.42, 0], 0.066, [-0.02, 0.86, 0], 0.006), ...Array.from({ length: 8 }, (_, i) => { const s = i % 2 ? 1 : -1, y = 0.03 + i * 0.082, k = 1 - Math.max(0, i - 4) * 0.13; return stick([s * 0.03, y, 0], 0.04 * k, [s * 0.112 * k, y + 0.15, 0], 0.006); })), 1.7), 0.021, () => '#ffffff'));
    const edge = [[1, 1], [0.64, 0.86], [0.3, 0.68]].map(([w, h], i) => { const j = r.joint(sword, 0, 0.16, 0); r.add(j, blade, blue[i], ...plain, 0.85, { flatShading: false, roughness: 0.6, transparent: true, opacity: [0.62, 0.78, 1][i], depthWrite: i === 2 }).renderOrder = 3 + i; return { j, w, h, i }; });

    const glide = (now, want, k) => now + (want - now) * k; let last = null, go = 0, step = 0, rear = 0, down = 0, rattle = 0, roar = 1, fire = 1;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k; if (!r.act) r.trick = null;
      const kart = r.steer !== undefined, free = !r.act && !r.pace && !kart, c = ((k % 19) + 19) % 19, neigh = free && c > 12 && c < 14 ? Math.sin((c - 12) / 2 * PI) : 0, paw = free && c > 5 && c < 7.4 ? Math.sin((c - 5) / 2.4 * PI) : 0;
      go = glide(go, kart ? 0 : a === 'lunge' ? (p < 0.52 ? 1.25 : p < 0.95 ? 0.7 : 0) : r.pace ? 0.45 + r.pace * 0.55 : 0, soft(11)); step += dt * (a === 'lunge' ? 21 : 12);
      rear = glide(rear, a === 'aura' ? Math.sin(p * PI) * 0.62 : a === 'win' ? 0.38 + Math.sin(r.act.t * 4.6) * 0.16 : a === 'cast' ? Math.sin(span(p, 0, 0.44) * PI) * 0.42 : a === 'lunge' ? Math.sin(span(p, 0, 0.26) * PI) * 0.4 : a === 'dodge' ? 0.3 * Math.sin(p * PI) : neigh * 0.42, soft(first ? 1 : 15));
      rattle = glide(rattle, a === 'hit' ? 1 : a === 'aura' ? 0.4 : neigh * 0.4, soft(14)); down = glide(down, a === 'crumble' && p > 0.06 && p < 0.72 ? 1 : 0, soft(a === 'crumble' && p < 0.5 ? 17 : 10)); const up = 1 - down, shake = n => Math.sin(k * (47 + n * 5) + n * 2.1) * rattle;
      // The horse: gallops, rears up, paws the ground, and falls into a heap of bones
      const bounce = Math.abs(Math.sin(step)) * 0.05 * go, tilt = rear * up - Math.sin(step + 0.6) * 0.1 * go; horse.position.y = HY + bounce - 0.52 * down; horse.rotation.set(-tilt, 0, shake(1) * 0.015 + 0.05 * down);
      fronts.forEach(({ h, k: n, s }, i) => { const q = step + i * 0.7, tuck = Math.min(1, rear / 0.4) * up, beat = Math.sin(k * 9 + i * 2) * 0.22 * tuck, scrape = i ? paw * (0.35 + 0.35 * Math.sin(k * 8)) : 0; h.rotation.set((-Math.sin(q) * 0.75 * go - tuck * (0.75 + i * 0.25) - beat - scrape) * up - 1.32 * down, 0, s * (0.03 + 0.35 * down) + shake(i + 2) * 0.03); n.rotation.x = (Math.max(0, Math.cos(q)) * 1.25 * go + tuck * 1.35 + beat + scrape * 1.6) * up + 0.1 * down; });
      backs.forEach(({ h, k: n, f, s }, i) => { const q = step + 2.6 + i * 0.6, bend = Math.max(0, Math.cos(q)) * go; h.rotation.set((-Math.sin(q) * 0.6 * go + tilt * (1 - Math.min(1, go))) * up + 0.75 * down, 0, s * 0.35 * down + shake(i + 4) * 0.03); n.rotation.x = bend * 0.55 * up + 0.35 * down; f.rotation.x = (bend * 0.35) * up + 0.42 * down; });
      const bite = a === 'cast' ? Math.sin(span(p, 0.4, 1) * PI) : a === 'lunge' ? Math.sin(span(p, 0.25, 0.65) * PI) * 0.7 : 0, nodding = Math.sin(k * 1.35) * 0.05 + Math.sin(step * 2) * 0.05 * go;
      collar.rotation.set(1.02 + nodding + bite * 0.25 - rear * 0.25 + 0.62 * down, Math.sin(k * 0.7) * 0.1 * up, 0); neck.forEach((j, i) => { if (i) j.rotation.set(-0.095 - bite * 0.02 + Math.sin(k * 1.35 - i * 0.4) * 0.01 + 0.06 * down, Math.sin(k * 0.7 - i * 0.2) * 0.02, shake(i) * 0.03); });
      head.rotation.set(0.32 - bite * 0.45 + rear * 0.3 + Math.sin(k * 1.35 - 1) * 0.05 - 0.75 * down, Math.sin(k * 0.55) * 0.12 * up, shake(6) * 0.04 + 0.35 * down); jaw.rotation.x += neigh * 0.3;
      roar = glide(roar, a === 'cast' ? (p > 0.38 && p < 0.9 ? 1.75 : 0.7) : a === 'win' || neigh > 0.2 ? 1.5 : down > 0.5 ? 0.35 : 1, soft(12)); breath(k, roar); burn(k + 3, 1 + lift * 0.3 - 0.4 * down);
      croup.rotation.set(-1.72 + Math.sin(k * 1.1) * 0.06 + lift * 0.2 + rear * 0.3, Math.sin(k * 0.95) * 0.16, 0); tail.forEach((j, i) => { j.rotation.set(i ? 0.19 + Math.sin(k * 1.7 - i * 0.5) * 0.035 - 0.07 * down : 0, 0, Math.sin(k * 1.4 - i * 0.55) * 0.055 + Math.sin(step - i * 0.6) * 0.06 * go); });
      pupils.flat().forEach((m, i) => { const q = i % 2 ? 0.55 : 1; m.scale.y = q * (1 + Math.sin(k * 9 + i) * 0.12); });

      // The rider keeps his balance: he leans against every movement of the horse
      const lean = a === 'lunge' ? Math.sin(span(p, 0.2, 0.62) * PI) * 0.12 : a === 'cast' ? (Math.sin(span(p, 0.4, 1) * PI) - Math.sin(span(p, 0, 0.42) * PI)) * 0.08 : 0;
      pelvis.position.y = Math.abs(Math.sin(step + 0.5)) * 0.09 * go; pelvis.rotation.set(tilt * 0.55, 0, Math.sin(k * 1.5) * 0.03);
      low.forEach((j, i) => { j.rotation.set(lean + 0.01 + Math.sin(k * 1.3 + i) * 0.012 + tilt * 0.1 + down * 0.3, Math.sin(k * 0.8) * 0.03, -Math.sin(k * 1.5) * 0.02 + shake(i) * 0.04 + down * 0.1); j.position.x = shake(i + 3) * 0.008; });
      const air = 1 + Math.sin(k * 2.1) * 0.018; cage.scale.set(air, 1, air); cage.rotation.z = shake(5) * 0.035; nape.forEach((j, i) => { j.rotation.set(-lean * 0.8, 0, Math.sin(k * 1.5 + 1) * 0.04 + shake(i) * 0.06); });
      const round = free && c > 8.6 && c < 10.4 ? ease(span(c, 8.6, 10.2)) * PI * 2 : 0; hold.rotation.set(-0.5 * down, round + (a === 'win' ? r.act.t * 5 : 0), shake(2) * 0.05 + 0.3 * down); hold.position.y = (a === 'hit' ? Math.sin(Math.min(1, p * 1.5) * PI) * 0.17 : a === 'win' ? 0.1 + Math.abs(Math.sin(r.act.t * 4.6 - 0.5)) * 0.1 : 0) + Math.sin(round / 2) * 0.05; // his head still turns all the way round
      legs.forEach(({ h, k: n, f, s }, i) => { const fly = Math.abs(Math.sin(step + 0.5)) * 0.25 * go + rear * 0.1; lie(h, [s * (0.8 + fly), -0.6, 0.3 + Math.sin(k * 1.6 + i) * 0.03]); lie(n, [s * (0.06 + fly * 0.6), -1, -0.12 + Math.sin(k * 1.9 + i * 2) * 0.05 - rear * 0.3]); n.quaternion.premultiply(turned.copy(h.quaternion).invert()); f.quaternion.copy(h.quaternion).multiply(n.quaternion).invert(); f.rotateY(s * 0.5); f.rotateX(0.18); });
      root.rotation.set(-1.45 + Math.sin(k * 1.2) * 0.08 + lift * 0.25, -0.75 + Math.sin(k * 0.9) * 0.25, 0); links.forEach((j, i) => { j.rotation.set(i ? 0.17 + Math.sin(k * 1.9 - i * 0.55) * 0.045 : 0, 0, Math.sin(k * 1.5 - i * 0.6) * 0.06); });
      tongues.forEach((j, i) => { const q = k * (7.5 + i * 2.1) + i * 1.9; j.scale.set(1 + Math.sin(q * 1.2) * 0.07, 1 + Math.sin(q) * 0.13, 1 + Math.cos(q * 1.1) * 0.07); j.rotation.set(Math.sin(q * 0.5) * 0.09, q * 0.12, Math.cos(q * 0.6) * 0.09); });
      // The blade flickers, and grows when he strikes
      fire = glide(fire, a === 'lunge' || a === 'aura' || a === 'win' ? 1.22 : a === 'cast' ? 1.12 : down > 0.5 ? 0.45 : 1, soft(12)); edge.forEach(({ j, w, h, i }) => { const q = k * (8 + i * 2) + i * 1.7; j.scale.set(w * (1 + Math.sin(q * 1.3) * 0.08) * (0.6 + fire * 0.4), h * fire * (1 + Math.sin(q) * 0.05), w * (1 + Math.cos(q) * 0.08)); });
      const f = r.arms[1].userData.limber.f, high = Math.max(0, f.y); sword.rotation.set(-Math.atan2(f.z, Math.max(0.3, f.y)) * high * 0.8, 0, (Math.atan2(f.x, Math.max(0.3, f.y)) + 0.26) * high + Math.sin(k * 1.3) * 0.05); // upright beside his head, but straight ahead when he strikes
    });
    r.weight = 1.3; r.core = 0.95; r.loose = true; r.mouth.set(0, 0.9, 1.05); r.rear = V(0, 0.95, -0.6);
  },

  // A little ghost with a candle, after a child's drawing and its design sheet. Blue flames float around him, and his mouth never keeps still.
  mim(r) {
    const plain = [[], [], [1, 1, 1]], put = (parent, geo, ...at) => painted3(r, parent, geo, ...at), blue = ['#1c62cf', '#3fa4f2', '#d3f4ff'], ink = '#24408f', soft = { flatShading: false, roughness: 0.4 };
    const Y0 = 1.26, TOP = 0.62, W = 0.53, wide = y => W + 0.07 * span(y, Y0, 0) ** 1.6, b = r.joint(r.body, 0, 0.17, 0); b.scale.setScalar(0.94);
    // The sheet: a dome on top, folds that get deeper towards the hem, and a hem that is longer on one side
    const dome = egg([0, Y0, 0], [W, TOP, W]), sheetShape = (x, y, z) => {
      const a = Math.atan2(z, x), q = ease(span(y, 0.85, 0.02)), side = y > Y0 ? dome(x, y, z) : Math.hypot(x, z) - wide(y) - q * (0.05 * Math.sin(a * 9 + 0.6) + 0.02 * Math.sin(a * 4 + 2)), hem = 0.075 + 0.04 * Math.sin(a * 9 - 0.7) + 0.045 * Math.cos(a), both = (p, e, k) => { const h = Math.max(k - Math.abs(p - e), 0) / k; return Math.max(p, e) + h * h * k / 4; };
      return both(both(side, hem - y, 0.07), -both(side + 0.115, y - 0.3, 0.05), 0.07);
    }; sheetShape.min = [-0.72, -0.06, -0.72]; sheetShape.max = [0.72, Y0 + TOP, 0.72];
    const NECK = [0, 1.02, 0], LOW = [0, 0.78, 0], HEM = [0, 0.4, 0], geo = once('mim-body', () => sculpt(sheetShape, 0.038, (x, y, z, up) => mix(mix('#f4f7fd', '#ffffff', up), '#b9c8e6', span(-up, 0.05, 0.9) * 0.55 + span(y, 0.55, 0) * 0.28), (x, y) => { const h = ease(span(y, 0.92, 1.22)), l = ease(span(y, 0.86, 0.5)), e = l * ease(span(y, 0.5, 0.12)); return [1 - h - l, h, l - e, e]; }));
    const bone = (parent, p, from = [0, 0, 0]) => { const j = new THREE.Bone(); j.position.set(...p.map((v, i) => v - from[i])); parent.add(j); return j; }, root = bone(b, [0, 0, 0]), head = r.head = bone(root, NECK), low = bone(root, LOW), hem = bone(low, HEM, LOW);
    const mesh = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0.06, { flatShading: false, vertexColors: true, roughness: 0.7 })); mesh.castShadow = true; mesh.frustumCulled = false; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton([root, head, low, hem]));

    // The face lies on the dome: round eyes with a thick blue ring, and a mouth that can do everything
    const face = (x, y, out = 0) => { const v = y > Y0 ? 1 - ((y - Y0) / TOP) ** 2 : 1; return [x, y - NECK[1], Math.sqrt(Math.max(0.002, W * W * v - x * x)) + out]; };
    const eyes = [-1, 1].map(s => { const j = r.joint(head, ...face(s * 0.235, 1.46, -0.04)); j.rotation.set(-0.27, s * 0.44, 0, 'YXZ'); r.livelyEye(j, 0, 0, 0, 0.115, [], '#e9eefa', 0, -s * 0.36, '#fdfdff', 0.4, { pupil: ink }); r.gaze.at(-1).userData.rise = 0.2; r.add(j, new THREE.TorusGeometry(0.108, 0.025, 12, 40), ink, [0, 0, 0.055], [], [1, 1.06, 1], 0, soft); return j; });
    const say = lips(r, head, (x, y) => face(x, 1.25 + y, -0.004), 0.17, ink, { teeth: '#15204f', dark: '#15204f', tongue: '#5aa9ee', deep: 1.75, fat: 1.05 });
    const F = (open, wide, corner, skew = 0) => ({ open, wide, corner, skew }), FACES = { laugh: F(0.72, 1, 0.75), giggle: F(0.42, 1.12, 1.1), boo: F(1.05, 0.7, 0), grin: F(0.05, 1.25, 1.3), lopsided: F(0.3, 0.85, 0.5, 2.2), blow: F(0.16, 0.24, 0), gasp: F(0.6, 0.42, -0.2), sad: F(0.04, 0.8, -1.2, 0.5) };
    const now = { ...FACES.laugh, cross: 0, up: 0 }, TURN = ['laugh', 'giggle', 'laugh', 'boo', 'grin', 'laugh', 'lopsided', 'blow', 'gasp', 'giggle'];

    // Thin grey arms around the body; both hands hold the candle. The right hand keeps it, so the left one is free to wave.
    const grey = up => up > 0 ? mix('#8b8f97', '#abafb7', up) : mix('#8b8f97', '#5f636c', -up), SH = [0.5, 1.06, 0.06], CAN = [0, 0.585, 0.725], EL = [0.235, -0.25, 0.17], HA = [0.135 - SH[0], CAN[1] - SH[1], CAN[2] - SH[2] - 0.01], hold = [];
    [-1, 1].forEach((s, i) => {
      const m = v => [v[0] * s, v[1], v[2]], a = r.joint(b, ...m(SH), r.arms);
      const up = r.joint(a, 0, 0, 0), fore = r.joint(up, ...m(EL)), h = r.joint(fore, ...m(HA.map((v, n) => v - EL[n]))); put(h, once('mim-hand' + i, () => sculpt(melt(0.022, egg([0.012 * s, 0, -0.005], [0.042, 0.075, 0.055]), ...[0.062, 0.021, -0.021, -0.062].flatMap(y => [stick([0.005 * s, y, 0.03], 0.021, [-0.055 * s, y * 1.05, 0.098], 0.02), stick([-0.055 * s, y * 1.05, 0.098], 0.02, [-0.115 * s, y * 1.05, 0.112], 0.018)])), 0.02, (x, y, z, up) => grey(up))));
      r.limber(a, m(EL), m(HA), { out: s, root: up, elbowJoint: fore, idle: i ? ['drawn'] : ['drawn', 'drawn', 'drawn', 'wave', 'drawn', 'open', 'drawn'] }); a.userData.limber.still = true; hold.push(h);
      const L = a.userData.limber, line = hose(r, a, '#8b8f97', u => 0.047 * blunt(1 - u, 0.97), 'mim-arm'), e = V(...m(EL)), low = V(...m(HA)).sub(e), out = V(...m([0.2, -0.03, 0.02])), pts = [V(-0.06 * s, 0.03, -0.02), V(), V(), V(), V()], bent = 1 - L.u0.dot(L.f0);
      const bend = () => { const k = Math.max(0, Math.min(1, (1 - L.u.dot(L.f)) / bent)); pts[2].copy(e).applyQuaternion(up.quaternion); pts[1].copy(pts[2]).multiplyScalar(0.45); pts[1].y += 0.055 * k; pts[4].copy(low).applyQuaternion(fore.quaternion).applyQuaternion(up.quaternion).add(pts[2]); pts[3].copy(out).applyQuaternion(fore.quaternion).applyQuaternion(up.quaternion).multiplyScalar(k * k).add(pts[2]).lerp(pts[4], 0); pts[3].addScaledVector(shift3.subVectors(pts[4], pts[2]), 0.5); line(pts); }; bend(); r.ticks.push(bend);
    });
    const candle = r.joint(hold[1], -0.135, 0, 0.01); put(candle, once('mim-candle', () => sculpt(melt(0.02, (() => { const f = (x, y, z) => Math.max(Math.hypot(x, z) - 0.09, Math.abs(y) - 0.215); f.min = [-0.09, -0.215, -0.09]; f.max = [0.09, 0.215, 0.09]; return f; })(), egg([0, 0.21, 0], [0.098, 0.026, 0.098]), ...[[0.3, 0.13], [1.5, 0.07], [2.5, 0.16], [3.7, 0.1], [5, 0.18]].map(([a, h]) => stick([Math.cos(a) * 0.084, 0.2, Math.sin(a) * 0.084], 0.018, [Math.cos(a) * 0.088, 0.2 - h, Math.sin(a) * 0.088], 0.022))), 0.021, (x, y, z, up) => mix('#e6dcc4', '#fffaf0', 0.6 + up * 0.4))));
    r.add(candle, new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), '#2a2a33', [0, 0.255, 0], [], [1, 1, 1], 0, soft);

    // Flames: five in a bow over his head, as drawn, seven small ones in a ring around him, and the one on the candle
    const shape = melt(0.05, egg([0, 0.075, 0], [0.068, 0.078, 0.068]), stick([0, 0.1, 0], 0.052, [0.012, 0.25, 0], 0.006), stick([0.022, 0.08, 0], 0.036, [0.068, 0.17, 0.01], 0.006), stick([-0.02, 0.07, 0], 0.036, [-0.062, 0.14, -0.012], 0.006)), burn = (parent, x, y, z, size) => { const j = r.joint(parent, x, y, z); return { j, x, y, z, size, now: size, live: blaze(r, j, 'mim-flame', shape, 0.027, blue) }; };
    const halo = r.joint(b, 0, 0, 0), ring = r.joint(b, 0, 0, 0), bow = [[-0.68, 1.6], [-0.45, 1.93], [0, 2.09], [0.45, 1.93], [0.68, 1.6]].map(([x, y]) => burn(halo, x, y, 0, 1)), low7 = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * PI * 2; return burn(ring, Math.cos(a) * 0.86, 0.12, Math.sin(a) * 0.86, 0.85); }), light = burn(candle, 0, 0.262, 0, 0.95);
    let last = null, spinning = 0, lag = 0, roll = 0; const q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), X = V(1, 0, 0);
    r.lips.push(() => { // his own faces instead of the usual ones
      const k = r.now + r.phase, a = r.act?.name || r.mood, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, slot = Math.floor(k / 1.9), t = r.act?.t || 0; let f = { ...(last === null ? FACES.laugh : FACES[TURN[((slot * 7) % TURN.length + TURN.length) % TURN.length]]) }; // the first picture always shows the laugh of the drawing
      if (!a) f.open *= 1 + Math.sin(k * 11) * 0.12; else if (a === 'cast') f = r.trick === 'boo' ? (p < 0.38 ? F(0.03, 0.5, -0.4) : F(1.6 + Math.sin(k * 45) * 0.1, 1.15, 0.1)) : p < 0.38 ? F(0.14, 0.22, 0) : F(0.95, 0.75, 0.2);
      else if (a === 'aura') f = r.trick === 'snuff' ? (p < 0.25 ? F(0.7, 0.55, 0) : p < 0.6 ? FACES.blow : FACES.grin) : F(0.75 + Math.sin(k * 9) * 0.3, 1, 0.9); else if (a === 'win') f = F(0.8 + Math.sin(t * 16) * 0.35, 1.1, 1.1); else if (a === 'lunge' || a === 'roll') f = F(0.9, 1.1, 0.2);
      else if (a === 'hit') f = F(0.75, 0.75, -1.1, 1.5 * Math.sin(k * 30)); else if (a === 'dodge') f = FACES.gasp; else if (a === 'faint') f = p < 0.4 ? F(0.5, 0.4, -0.6) : FACES.sad; else if (a === 'enter') f = FACES.laugh; else if (a === 'toot') f = FACES.grin; else if (a === 'crumble') f = FACES.gasp;
      const s = r.quick ?? 1; for (const i in f) now[i] += (f[i] - now[i]) * s; say(now);
    });
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), sm = v => first ? 1 : 1 - Math.exp(-dt * v); last = k; r.quick = sm(a ? 20 : 11);
      if (!r.act) r.trick = null; const out = r.trick === 'snuff' && a === 'aura' && p > 0.3, gone = r.trick === 'wisps' && a === 'cast' && p > 0.42;
      // The sheet follows a little later than the body, like cloth
      lag += (((a === 'lunge' ? 0.55 * Math.sin(p * PI) : a === 'cast' ? 0.3 * Math.sin(p * PI * 2) : a === 'hit' ? -0.35 * Math.sin(p * PI) : 0) + (r.pace || 0) * 0.3) - lag) * sm(8);
      low.rotation.set(lag * 0.6 + Math.sin(k * 1.6) * 0.035, Math.sin(k * 1.1) * 0.05, Math.sin(k * 1.35) * 0.045); hem.rotation.set(lag * 0.7 + Math.sin(k * 1.6 - 0.9) * 0.06, Math.sin(k * 1.1 - 0.8) * 0.1, Math.sin(k * 1.35 - 0.9) * 0.08); const puff = 1 + Math.sin(k * 2.3) * 0.022 + lift * 0.05; hem.scale.set(puff, 1, puff);
      const wow = r.trick === 'boo' && a === 'cast' && p > 0.36 ? 1.28 : a === 'dodge' || a === 'hit' ? 1.15 : 1; eyes.forEach((j, i) => { const v = j.scale.x + ((wow + Math.sin(k * 1.3 + i * 2) * 0.02) - j.scale.x) * sm(16); j.scale.set(v, v, 1); });
      spinning += ((a === 'win' ? 4 : a === 'aura' ? 6 : 0) - spinning) * sm(6); roll += spinning * dt; if (spinning < 0.3) roll += (Math.round(roll / PI) * PI - roll) * sm(3); halo.rotation.y = roll + Math.sin(k * 0.7) * 0.22; ring.rotation.y = k * 0.55 - roll * 0.6;
      const grow = (e, want, i) => { e.now += (want * e.size - e.now) * sm(want ? 7 : 26); e.live(k + i * 1.7, e.now * (1 + lift * 0.2)); };
      bow.forEach((e, i) => { e.j.position.set(e.x * (1 + lift * 0.12), e.y + Math.sin(k * 1.9 + i * 1.3) * 0.035 + lift * 0.06, Math.sin(k * 1.2 + i * 2) * 0.05); e.j.rotation.set(0, -halo.rotation.y, 0); grow(e, gone || out ? 0 : 1, i); }); low7.forEach((e, i) => { e.j.position.y = e.y + Math.sin(k * 2.1 + i * 2.4) * 0.05 + lift * 0.12; grow(e, out ? 0 : 1 + lift * 0.4, i + 5); });
      // The candle always stands upright, however the arm turns
      const L = r.arms[1].userData.limber; q.copy(L.S.quaternion).multiply(L.F.quaternion).invert(); hold[1].quaternion.copy(q).multiply(tilt.setFromAxisAngle(X, Math.sin(k * 1.4) * 0.03)); light.j.rotation.x = r.trick === 'snuff' ? 0.9 * span(p, 0.15, 0.3) : 0; grow(light, out ? 0 : 1, 13);
    });
    r.float = true; r.weight = 0.8; r.core = 1; r.mouth.set(0, 1.36, 0.6); r.rear = V(0, 0.45, -0.6);
  },

  // A fire ghost with long black hair, after a child's drawing and its design sheet. Her body is one solid whirl of rings, and a flame floats above each hand.
  emcia(r) {
    const put = (parent, geo, ...at) => painted3(r, parent, geo, ...at), shade = (base, light, dark) => (x, y, z, up) => up > 0 ? mix(base, light, up) : mix(base, dark, -up), gold = shade('#e3a92c', '#f0bd48', '#b37a18'), black = shade('#34363b', '#565a63', '#1b1c1f'), ink = '#1c1712', soft = { flatShading: false, roughness: 0.35 };
    const b = r.joint(r.body, 0, 0.16, 0); b.scale.setScalar(0.96);

    // The body is one solid piece of rings pressed together, measured on the design sheet, with three loose drops below: [height, sideways, half width, tilt]
    const RINGS = [[1.42, -0.006, 0.152, 0.1], [1.363, -0.012, 0.142, 0.1], [1.31, -0.016, 0.152, 0.11], [1.252, -0.014, 0.152, 0.12], [1.192, -0.01, 0.155, 0.1], [1.131, -0.002, 0.176, 0.07], [1.066, -0.02, 0.204, 0.035], [1.013, 0.014, 0.225, 0.06], [0.954, 0.018, 0.195, 0.05], [0.9, 0, 0.18, 0.02], [0.85, 0.006, 0.225, 0.03], [0.776, -0.024, 0.218, 0.045], [0.712, -0.004, 0.202, 0], [0.64, 0.002, 0.202, 0.03], [0.572, 0.004, 0.198, 0.06], [0.51, 0, 0.206, 0.1], [0.43, -0.002, 0.145, 0.1], [0.342, 0, 0.104, 0.15], [0.274, 0.004, 0.057, 0.1], [0.21, 0.02, 0.034, 0.12], [0.131, 0.034, 0.015, -0.2], [0.046, -0.003, 0.005, 0.7]];
    const bone = (parent, p, from = [0, 0, 0]) => { const q = new THREE.Bone(); q.position.set(...p.map((v, i) => v - from[i])); parent.add(q); return q; }, orange = (x, y, z, up) => up > 0 ? mix('#dc5a31', '#ee7a4a', up * 0.75) : mix('#dc5a31', '#a83a16', -up * 0.8), JOINTS = [[0, 1, 0], [0, 0.95, 0], [0, 0.62, 0], [0, 0.32, 0]];
    const coil = once('emcia-body', () => {
      const parts = RINGS.map(([y, x, w, tilt], i) => { const t = i < 18 ? 0.035 : [0.029, 0.025, 0.023, 0.026][i - 18]; return tint(mergeGeometries([new THREE.TorusGeometry(w, t, 9, i < 18 ? 34 : 16).rotateX(PI / 2), new THREE.SphereGeometry(1, 16, 4).scale(w, t * 0.75, w)]), orange).scale(1, 1, 0.94).rotateZ(tilt).translate(x, y, 0); });
      const close = RINGS.slice(0, 18).map(([y, x, w], i, l) => [x, y, Math.min(w, l[i - 1]?.[2] ?? w, l[i + 1]?.[2] ?? w) + 0.004]).reverse(); // fills the grooves, so that nobody can look through her
      parts.push(spun([[0, 0.33, 0, 0], ...close.map(([x, y, w]) => [x, y, w, w * 0.94]), [0, 1.43, 0, 0]], 50, 24, () => '#a5381a'));
      parts.forEach(q => q.deleteAttribute('uv')); const g = mergeGeometries(parts), p = g.attributes.position, id = [], w = [];
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = ease(span(y, 1, 0.72)), c = ease(span(y, 0.72, 0.42)), d = ease(span(y, 0.38, 0.12)); id.push(0, 1, 2, 3); w.push(1 - a, a - a * c, a * c * (1 - d), a * c * d); }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); return g;
    });
    const top = r.joint(b, 0, 0, 0), spine = [bone(top, JOINTS[0])]; for (let i = 1; i < 4; i++) spine.push(bone(spine[i - 1], JOINTS[i], JOINTS[i - 1]));
    const trunk = new THREE.SkinnedMesh(coil, r.mat('#ffffff', 0, { flatShading: false, vertexColors: true, roughness: 0.5 })); trunk.castShadow = true; trunk.frustumCulled = false; top.add(trunk); b.updateWorldMatrix(true, true); trunk.bind(new THREE.Skeleton(spine));

    // The head: an oval face on a short neck
    const NECK = [0, 1.5, 0.02], C = [0, 1.755, 0.06], Q = [0.207, 0.25, 0.205], loc = p => p.map((v, i) => v - NECK[i]);
    put(b, once('emcia-neck', () => tint(tube([[0, 1.38, 0.01], [0, 1.46, 0.015], [0, 1.6, 0.03]], () => 0.064, 8, 18), gold)));
    const head = r.head = bone(b, NECK);
    put(head, once('emcia-face', () => tint(new THREE.SphereGeometry(1, 40, 28).scale(...Q), gold)), loc(C));
    const face = (x, y, out = 0) => [x, y - NECK[1], C[2] - NECK[2] + Q[2] * Math.sqrt(Math.max(0.01, 1 - (x / Q[0]) ** 2 - ((y - C[1]) / Q[1]) ** 2)) + out];
    const eyes = [-1, 1].map(s => { const j = r.joint(head, ...face(s * 0.098, 1.803, -0.004)); j.rotation.set(-0.12, s * 0.42, 0, 'YXZ'); const e = r.joint(j, 0, 0, 0, r.eyes); r.add(e, new THREE.SphereGeometry(0.029, 20, 14), ink, [], [], [0.92, 1.25, 0.45], 0, { flatShading: false, roughness: 0.15 }); r.add(e, new THREE.SphereGeometry(0.0085, 10, 8), '#ffffff', [-0.007, 0.014, 0.0125], [], [1, 1, 0.5], 0.6, soft); return { j, s }; });
    for (const s of [-1, 1]) { const w = r.joint(head, ...face(s * 0.094, 1.87, 0.006), r.brows); w.userData = { tilt: 0.17, y: w.position.y }; r.add(r.joint(w, 0, 0, 0), new THREE.CapsuleGeometry(0.0085, 0.062, 5, 10).rotateZ(PI / 2), ink, [], [0, s * 0.45, 0], [1, 1, 0.8], 0, soft); }
    const say = lips(r, head, (x, y) => face(x, 1.686 + y, -0.001), 0.108, '#4a2a0c', { dark: '#5a1f10', tongue: '#e8664a', deep: 0.85, fat: 0.34 }), F = (open, wide, corner, skew = 0) => ({ open, wide, corner, skew }), now = F(0, 1, 0.75);

    // The hair: one thick curtain around the head, parted in the middle and open in front, with a hem of broad locks
    const hairShape = (() => {
      const dome = egg([0, 1.78, -0.015], [0.318, 0.335, 0.287]), most = (p, e, k) => { const h = Math.max(k - Math.abs(p - e), 0) / k; return Math.max(p, e) + h * h * k / 4; };
      const f = (x, y, z) => {
        const a = Math.atan2(x, z), far = Math.min(1, Math.hypot(x, z) / 0.25), thin = 1 + 0.015 * ease(span(y, 1.78, 1.6)) - 0.085 * ease(span(y, 1.5, 1.1)), smooth = y > 1.78 ? dome(x, y, z) : dome(x / thin, 1.78, (z + 0.015) / thin - 0.015);
        const back = ease(span(Math.abs(a), 1.45, 1.9)), lock = (c, w) => Math.exp(-(((a - c) / w) ** 2)), low = 1 - ease(span(y, 1.45, 1.75));
        const side = smooth + 0.009 * (0.5 + 0.5 * Math.cos(a * 8)) ** 5 * far * far * (0.4 + 0.6 * back) + 0.02 * Math.exp(-((x / 0.04) ** 2)) * (y > 1.78 || z < 0 ? 1 - 0.6 * low * back : 0) + 0.034 * low * (lock(1.12, 0.1) + lock(-1.12, 0.1)) + 0.026 * low * (lock(1.7, 0.1) + lock(-1.7, 0.1));
        const hem = 1.27 - 0.1 * ease(span(Math.abs(a), 1.75, 2.35)) - 0.17 * lock(0.84, 0.24) - 0.11 * lock(1.42, 0.2) - 0.125 * lock(-0.84, 0.24) - 0.075 * lock(-1.42, 0.2);
        const gap = 0.207 * Math.sin(span(y, 2.0, 1.72) * PI / 2) - (x > 0 ? 0.03 : 0.004) * ease(span(y, 1.6, 1.25)), front = Math.min(gap - Math.abs(x), z - 0.03);
        return most(most(most(side, -(smooth + 0.078), 0.03), front, 0.06), hem - y, 0.05);
      }; f.min = [-0.34, 1.05, -0.32]; f.max = [0.34, 2.13, 0.3]; return f;
    })();
    const SWAY = [0, 1.62, -0.02], locks = [0, 1, 2].map(() => bone(head, SWAY, NECK)), hair = once('emcia-hair', () => sculpt(hairShape, 0.0235, black, (x, y, z) => { const k = ease(span(y, 1.66, 1.28)), back = ease(span(z, 0.06, -0.16)), l = x < 0 ? 1 : 0; return [1 - k, k * back, k * (1 - back) * l, k * (1 - back) * (1 - l)]; }));
    const mesh = new THREE.SkinnedMesh(hair, r.mat('#ffffff', 0, { flatShading: false, vertexColors: true, roughness: 0.38 })); mesh.castShadow = true; mesh.frustumCulled = false; b.add(mesh); b.updateWorldMatrix(true, true); mesh.bind(new THREE.Skeleton([head, ...locks]));

    // Thin arms, always raised, with open hands
    const SH = [0.17, 1.13, 0.005], EL = [0.165, 0.092, 0.012], HA = [0.262, 0.19, 0.02], at = V(), low = V();
    const flameShape = melt(0.045, egg([0, 0.085, 0], [0.076, 0.086, 0.068]), stick([0, 0.12, 0], 0.056, [-0.016, 0.24, 0], 0.028), stick([-0.016, 0.24, 0], 0.028, [-0.002, 0.355, 0], 0.004), stick([0.03, 0.1, 0], 0.036, [0.07, 0.215, 0], 0.005), stick([-0.03, 0.1, 0], 0.036, [-0.066, 0.185, 0], 0.005));
    const hands = [-1, 1].map((s, i) => {
      const m = v => [v[0] * s, v[1], v[2]], a = r.joint(b, ...m(SH), r.arms);
      put(a, once('emcia-arm' + i, () => tint(tube([[-0.08, -0.015, 0], [0.05, 0.012, 0.004], EL, HA].map(m), u => 0.052 - 0.017 * u, 26, 16), gold)));
      const h = r.joint(a, ...m(HA)); put(r.joint(h, 0, 0, 0, r.hands), once('emcia-hand' + i, () => sculpt(melt(0.024, stick([-0.008 * s, -0.008, 0], 0.036, [0.035 * s, 0.034, 0], 0.036), egg([0.054 * s, 0.056, 0], [0.034, 0.045, 0.052]), ...[-0.044, -0.015, 0.015, 0.044].map((z, n) => stick([0.074 * s, 0.085, z], 0.017, [(n % 3 ? 0.122 : 0.112) * s, n % 3 ? 0.17 : 0.153, z * 1.1], 0.0135)), stick([0.022 * s, 0.045, 0.034], 0.018, [0.022 * s, 0.128, 0.046], 0.014)), 0.0155, gold)));
      r.limber(a, m(EL), m(HA), { out: s, hands: [h], ahead: 0.5, idle: ['drawn'] });
      const j = r.joint(b, 0, 0, 0); return { a, j, e: V(...m(EL)), h: V(...m(HA)).sub(V(...m(EL))), now: 1, s, live: blaze(r, j, 'emcia-flame', flameShape, 0.021, ['#b81409', '#e2560f', '#f7b41c'], [0.96, 0.96, 1]) };
    });

    let last = null, lag = 0, whirl = 0, turn = 0, blow = 0;
    r.lips.push(() => { // a sly smile, whatever happens
      const k = r.now + r.phase, a = r.act?.name || r.mood, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, slot = ((Math.floor(k / 2.6) * 7) % 5 + 5) % 5; let f = last === null ? F(0, 1, 0.75) : [F(0, 1, 0.75), F(0, 0.95, 0.65, 0.9), F(0.3, 1, 0.9), F(0, 1.05, 0.95), F(0, 0.8, 0.5, -0.6)][slot];
      if (a === 'cast') f = p < 0.38 ? F(0.05, 0.8, 0.5) : F(0.95, 0.8, 0.3); else if (a === 'aura') f = r.trick === 'siesta' ? F(0.12 + Math.max(0, Math.sin(k * 8)) * 0.4, 0.4, 0.1) : F(0.6 + Math.sin(k * 9) * 0.25, 1, 0.9); else if (a === 'win') f = F(0.75 + Math.sin(k * 14) * 0.2, 1.05, 1.1); else if (a === 'lunge' || a === 'roll') f = F(0.5, 1, 0.6);
      else if (a === 'hit' || a === 'crumble') f = F(0.6, 0.6, -0.9); else if (a === 'dodge') f = F(0.65, 0.4, 0); else if (a === 'faint') f = F(0.05, 0.7, -0.9); const q = r.quick ?? 1; for (const i in f) now[i] += (f[i] - now[i]) * q; say(now);
    });
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), sm = v => first ? 1 : 1 - Math.exp(-dt * v); last = k; r.quick = sm(a ? 20 : 9); if (!r.act) r.trick = null;
      const arc = Math.sin(p * PI), nap = r.trick === 'siesta' && a === 'aura' ? Math.min(1, p * 5) * Math.min(1, (1 - p) * 6) : 0;
      // The whirl: every ring follows the one above a little later, and the tail swings the widest
      lag += ((a === 'lunge' ? 0.5 * arc : a === 'cast' ? 0.22 * Math.sin(p * PI * 2) : a === 'hit' ? -0.3 * arc : 0) + (r.pace || 0) * 0.25 - lag) * sm(8); whirl += ((nap ? 0 : a === 'lunge' || a === 'aura' || a === 'win' || a === 'roll' ? 1 : a === 'cast' ? 0.6 : 0) - whirl) * sm(6); turn += dt * whirl * 13;
      if (whirl < 0.12) turn += (Math.round(turn / PI / 2) * PI * 2 - turn) * sm(4); top.rotation.y = turn; const cy = Math.cos(turn), sy = Math.sin(turn); // she always swings to the same side, however far she has turned
      spine.forEach((q, i) => { if (!i) return; const n = [0, 0.35, 0.8, 1.6][i], z = Math.sin(k * 1.7 - i * 0.8) * 0.035 * n * (1 + whirl * 0.5), x = Math.cos(k * 1.3 - i * 0.8) * 0.02 * n + lag * 0.42 * n; q.rotation.set(x * cy - z * sy, 0, z * cy + x * sy); }); const puff = 1 + Math.sin(k * 2.3) * 0.008; top.scale.set(puff, 1, puff);
      // Hair stays behind when the head turns, and the north wind lifts it
      blow += ((r.trick === 'tramuntana' && a === 'cast' ? 1 : 0) - blow) * sm(7); const h = head.rotation, wind = blow * (0.75 + Math.sin(k * 23) * 0.15);
      locks.forEach((l, i) => { const o = i - 1.5; l.rotation.set(-h.x * 0.85 + Math.sin(k * 1.5 + i) * 0.015 + (i ? 0.25 : 0.65) * (wind + Math.max(0, lag) * 0.9), -h.y * 0.75, -h.z * 0.85 + Math.sin(k * 1.3 + i * 1.7) * 0.018 + (i ? o * 2 * (wind * 0.3 + lift * 0.12 + whirl * 0.08) : 0)); });
      eyes.forEach(({ j, s }) => { j.position.x = face(s * 0.098, 1.803)[0] + r.look.x * 0.022; j.position.y = 1.803 - NECK[1] + r.look.y * 0.02; const big = a === 'dodge' ? 1.35 : a === 'cast' || a === 'lunge' ? 0.85 : 1; j.scale.set(1, Math.max(0.12, (big + (j.scale.y - big) * (1 - sm(14))) * (1 - nap * 0.88)), 1); });
      // The flames float above the hands and always point upwards
      hands.forEach((e, i) => { const L = e.a.userData.limber; low.copy(e.h).applyQuaternion(L.F.quaternion).add(e.e).applyQuaternion(L.S.quaternion).add(e.a.position); at.copy(e.h).normalize().applyQuaternion(L.F.quaternion).applyQuaternion(L.S.quaternion); e.j.position.set(low.x + at.x * 0.06 + e.s * 0.022, low.y + 0.13 + Math.max(0, at.y) * 0.07 + Math.sin(k * 2.2 + i * 2) * 0.012, low.z + at.z * 0.09);
        const want = (a === 'cast' ? (p < 0.42 ? 1.55 : 0.75) : a === 'faint' ? 1 - 0.8 * p : a === 'hit' ? 0.45 : 1 + lift * 0.35) * (1 - nap * 0.6); e.now += (want - e.now) * sm(10); e.live(k + i * 1.7, e.now); });
    });
    r.float = true; r.weight = 0.8; r.core = 1; r.mouth.set(0, 1.75, 0.35); r.rear = V(0, 0.6, -0.4);
  },
  // The doctor: a ghost of vines and thorns
  tomoko(r) {
    const wear = (parent, geo, at = []) => r.add(parent, geo, '#ffffff', at, [], [1, 1, 1], 0, SMOOTH), gold = shades('#eaa325', '#f7c04c', '#b97513'), black = shades('#2b2c2f', '#4c4e54', '#151517'), hand = shades('#e2b87f', '#f1cf9f', '#b98d55'), frame = '#4c4d50';
    const b = r.joint(r.body, 0, 0.06, 0); b.scale.setScalar(0.98);

    // A thick stem with a vine wound around it, darker towards the tail: [height, sideways, half width, tilt, depth], measured on the design sheet
    const VINE = [[1.435, 0.008, 0.163, 0.08, 0.0], [1.37, -0.003, 0.205, 0.07, 0.002], [1.302, -0.005, 0.194, -0.04, 0.005], [1.243, -0.003, 0.186, -0.05, 0.007], [1.162, 0.003, 0.17, 0.09, 0.01], [1.116, 0.003, 0.174, 0.07, 0.012], [1.06, 0.009, 0.174, 0.09, 0.014], [1.008, 0.006, 0.164, 0.07, 0.015], [0.952, 0.008, 0.15, 0.1, 0.014], [0.893, 0.014, 0.144, -0.05, 0.013], [0.84, 0.011, 0.141, 0.06, 0.011], [0.79, 0.005, 0.138, 0.05, 0.01], [0.738, 0.011, 0.132, 0.05, 0.009], [0.688, 0.003, 0.124, 0.05, 0.007], [0.642, 0.002, 0.113, 0.04, 0.006], [0.589, -0.005, 0.107, 0.02, -0.012], [0.536, -0.017, 0.104, -0.05, -0.029], [0.487, -0.031, 0.102, -0.12, -0.046], [0.44, -0.048, 0.098, -0.16, -0.062], [0.394, -0.067, 0.091, -0.2, -0.077], [0.35, -0.096, 0.087, -0.24, -0.087], [0.31, -0.122, 0.082, -0.26, -0.096], [0.264, -0.15, 0.076, -0.28, -0.106], [0.223, -0.172, 0.067, -0.22, -0.115], [0.183, -0.188, 0.054, -0.05, -0.108]];
    const THORNS = [[[-0.121, 0.812, 0.011], [-0.195, 0.818, 0.011], [-0.264, 0.812, 0.011]], [[-0.195, 0.818, 0.011], [-0.239, 0.865, 0.012]], [[0.136, 0.946, 0.014], [0.177, 0.964, 0.014], [0.232, 0.986, 0.015]], [[0.17, 0.961, 0.014], [0.214, 0.93, 0.014]], [[0.108, 0.722, 0.008], [0.158, 0.728, 0.008], [0.226, 0.753, 0.009]], [[0.158, 0.728, 0.008], [0.214, 0.707, 0.008]], [[0.121, 0.66, 0.007], [0.158, 0.645, 0.006], [0.192, 0.617, -0.002]], [[-0.096, 0.735, 0.009], [-0.133, 0.719, 0.008], [-0.164, 0.688, 0.007]], [[-0.102, 0.583, -0.014], [-0.143, 0.58, -0.015], [-0.189, 0.57, -0.018]], [[-0.121, 0.465, -0.053], [-0.158, 0.484, -0.047], [-0.195, 0.508, -0.039]], [[0.053, 0.48, -0.048], [0.096, 0.462, -0.054], [0.146, 0.437, -0.063]], [[-0.152, 0.388, -0.079], [-0.189, 0.403, -0.074], [-0.22, 0.422, -0.068]], [[0.009, 0.394, -0.077], [0.046, 0.369, -0.083], [0.087, 0.338, -0.09]], [[0.03, 0.8, 0.12], [0.05, 0.78, 0.2]], [[-0.05, 0.62, 0.1], [-0.08, 0.6, 0.17]], [[0.0, 0.72, -0.12], [-0.02, 0.7, -0.2]], [[-0.06, 0.5, -0.13], [-0.04, 0.47, -0.21]], [[0.04, 0.95, -0.14], [0.06, 0.97, -0.22]]];
    const green = (y, up = 0) => { const c = mix('#33452f', '#588c46', span(y, 0.3, 1.15)); return up > 0 ? c.lerp(new THREE.Color('#9cc886'), up * 0.35 * span(y, -0.4, 1)) : c.lerp(new THREE.Color('#142416'), -up * 0.55); };
    const top = ghostBody(r, b, once('tomoko-body', () => {
      const parts = VINE.map(([y, x, w, tilt, z]) => { const t = 0.026 + 0.006 * span(y, 0.3, 1.1); return tint(new THREE.TorusGeometry(w - t, t, 8, 27).rotateX(PI / 2).rotateZ(tilt).translate(x, y, z), (px, py, pz, up) => green(py, up)); });
      const core = spun([[-0.21, 0.2, 0, 0, -0.12], ...VINE.map(([y, x, w, , z]) => [x, y, w - 0.034, w - 0.034, z]).reverse(), [0.02, 1.5, 0.1, 0.1, 0], [0.02, 1.505, 0, 0, 0]], 44, 28, () => '#000000'); parts.push(tint(core, (x, y, z) => { const [, cx, , , cz] = along(VINE, y); return green(y, -0.5 + 0.25 * Math.cos(Math.atan2(x - cx, z - cz) * 14)); }));
      parts.push(tint(tube([[-0.186, 0.2, -0.105], [-0.194, 0.14, -0.1], [-0.196, 0.075, -0.09]], u => 0.042 * blunt(u, 0.45), 14, 14), (x, y, z, up) => green(0.4, up)));
      parts.push(tint(tube([[-0.06, 0.31, -0.03], [-0.035, 0.22, -0.02], [-0.07, 0.11, -0.01], [-0.172, 0, 0]], u => 0.024 * Math.min(1, 0.6 + u * 2) * Math.max(0.05, 1 - u) ** 0.6, 26, 10), (x, y, z, up) => mix('#3f8a36', '#86c06a', 0.3 + up * 0.5)));
      for (const t of THORNS) parts.push(tint(tube(t, u => 0.0115 * (1 - u * 0.88), 6, 7), () => '#2c2624'));
      return joined(parts, [0.95, 0.62, 0.34]);
    }), [[0, 1.2, 0], [0, 0.95, 0], [0, 0.62, 0], [-0.06, 0.34, -0.05]], 0.42);

    // A collar of pointed leaves
    const leaf = once('tomoko-leaf', () => { const g = new THREE.SphereGeometry(1, 18, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (y + 1) / 2; p.setXYZ(i, x * 0.066 * (1 - 0.6 * Math.max(0, y)), u * 0.205, z * 0.013 - Math.abs(x) * -0.016 + u * u * -0.03); } return tint(g, (x, y, z, up) => mix(Math.abs(x) < 0.006 ? '#7cb865' : '#4a8f3d', '#2c6128', 1 - span(y, -0.02, 0.12))); });
    const leaves = [-0.8, 0.8, -1.4, 1.4, -2.2, 2.2].map((a, i) => { const j = r.joint(b, Math.sin(a) * 0.08, 1.468, Math.cos(a) * 0.08); j.rotation.order = 'YXZ'; j.rotation.y = a; const lean = i < 2 ? 0.8 : i < 4 ? 0.95 : 0.6; j.rotation.x = lean; wear(j, leaf); return { j, lean, i }; });

    // The head
    const NECK = [0, 1.6, 0], C = [0, 1.829, 0.02], Q = [0.155, 0.222, 0.175], loc = p => p.map((v, i) => v - NECK[i]), bone = (parent, p) => { const q = new THREE.Bone(); q.position.set(...p); parent.add(q); return q; };
    wear(b, once('tomoko-neck', () => tint(tube([[0, 1.46, 0], [0, 1.56, 0], [0, 1.72, 0.01]], () => 0.056, 8, 18), gold))); const head = r.head = bone(b, NECK);
    wear(head, once('tomoko-face', () => sculpt(melt(0.03, egg(C, Q), stick([0, 1.835, 0.178], 0.016, [0, 1.782, 0.206], 0.029), ...[-1, 1].map(s => egg([s * 0.166, 1.785, -0.025], [0.02, 0.043, 0.03]))), 0.0185, gold).translate(...loc([0, 0, 0]))));
    const face = (x, y, out = 0) => [x, y - NECK[1], C[2] + Q[2] * Math.sqrt(Math.max(0.01, 1 - (x / Q[0]) ** 2 - ((y - C[1]) / Q[1]) ** 2)) + out];
    [-0.081, 0.075].forEach((x, i) => r.livelyEye(head, x, 1.853 - NECK[1], 0.158, 0.046, ['#8d969c', '#5f686e'], '#d9921c', x * 2.2, -x * 2.2, '#fdfdfb', 0, { big: 0.85 }));
    roundGlasses(r, head, 'tomoko', [[-0.081, 1.853 - NECK[1], 0.222, -0.12], [0.075, 1.853 - NECK[1], 0.222, 0.12]], 0.06, [0.168, 1.85 - NECK[1], -0.01], frame, 0.012);

    // Black hair with a lock over the forehead, sideburns and a pointed beard
    const HAIRLINE = [[0, 2.0], [0.4, 1.99], [0.8, 1.955], [1.15, 1.89], [1.45, 1.855], [1.75, 1.845], [1.95, 1.78], [2.15, 1.69], [2.6, 1.65], [3.2, 1.638]].map(([a, h]) => [-a, h]), JAW = [[0, 1.652], [0.2, 1.664], [0.45, 1.676], [0.75, 1.712], [0.98, 1.765], [1.12, 1.9], [1.5, 1.9]].map(([a, h]) => [-a, h]);
    const most = (p, e, k) => { const h = Math.max(k - Math.abs(p - e), 0) / k; return Math.max(p, e) + h * h * k / 4; };
    wear(head, once('tomoko-hair', () => {
      const dome = egg([0, 1.829, 0.002], [0.179, 0.243, 0.211]), flicks = melt(0.05, ...[-1, 1].map(s => stick([s * 0.135, 1.93, 0.01], 0.045, [s * 0.232, 1.836, 0.005], 0.006))), tuft = stick([-0.012, 2.0, 0.15], 0.034, [-0.062, 1.915, 0.205], 0.006);
      const f = (x, y, z) => { const a = Math.atan2(x, z), q = Math.abs(a), low = y < 1.8 ? 1.8 + (y - 1.8) * 0.55 : y, hem = along(HAIRLINE, -q)[1] + (q > 2 ? 0.022 * Math.abs(Math.sin(a * 6)) : 0), cap = most(dome(x, low, z) + 0.006 * (0.5 + 0.5 * Math.cos(a * 11)) ** 4 + 0.012 * Math.exp(-(((x - 0.03) / 0.018) ** 2)) * (y > 1.95 ? 1 : 0), hem - y, 0.02), e = Math.min(flicks(x, y, z), tuft(x, y, z)), h = Math.max(0.03 - Math.abs(cap - e), 0) / 0.03; return Math.min(cap, e) - h * h * 0.0075; };
      f.min = [-0.25, 1.6, -0.23]; f.max = [0.25, 2.09, 0.23]; return sculpt(f, 0.0185, black).translate(...loc([0, 0, 0]));
    }));
    wear(head, once('tomoko-beard', () => {
      const chin = egg([0, 1.818, 0.024], [0.171, 0.234, 0.197]), tip = stick([0, 1.65, 0.12], 0.062, [0, 1.566, 0.168], 0.01);
      const f = (x, y, z) => { const a = Math.atan2(x, z), q = Math.abs(a), edge = y - along(JAW, -q)[1] + 0.014 * Math.abs(Math.sin(a * 5)) * (q < 1 ? 1 : 0), d = Math.min(chin(x, y, z), tip(x, y, z)); return most(most(d, edge, 0.015), (q - 1.36) * 0.16, 0.01); };
      f.min = [-0.19, 1.54, 0]; f.max = [0.19, 1.92, 0.23]; return sculpt(f, 0.017, black).translate(...loc([0, 0, 0]));
    }));
    const tash = r.joint(head, 0, 1.73 - NECK[1], 0.186); wear(tash, once('tomoko-moustache', () => sculpt(melt(0.02, ...[-1, 1].flatMap(s => [stick([s * 0.012, 0.006, 0.012], 0.017, [s * 0.045, -0.001, 0.002], 0.0205), stick([s * 0.045, -0.001, 0.002], 0.0205, [s * 0.086, -0.018, -0.03], 0.006)])), 0.0125, black)));
    kindMouth(r, head, (x, y) => face(x, 1.697 + y, 0.005), 0.056, '#c22a20', [0, 1, 0.4], { deep: 0.42, fat: 0.58 });

    openArms(r, b, 'tomoko', hand, [[[-0.165, 1.165, 0], [-0.262, 1.3, 0.005], [-0.36, 1.415, 0.01], 0.4], [[0.16, 1.165, 0], [0.268, 1.29, 0.005], [0.376, 1.425, 0.01], 0.38]], ['drawn', 'drawn', 'drawn', 'wave', 'drawn', 'open', 'think']);
    r.ticks.push((k, lift) => { leaves.forEach(({ j, lean, i }) => { j.rotation.x = lean + Math.sin(k * 1.8 + i * 1.3) * 0.04 + lift * 0.25; }); tash.rotation.z = Math.sin(k * 0.9) > 0.86 ? Math.sin(k * 24) * 0.09 : 0; tash.position.y = 1.73 - NECK[1] + (r.act ? Math.sin(k * 16) * 0.004 : 0); });
    r.float = true; r.weight = 0.9; r.core = 1; r.mouth.set(0, 1.72, 0.35); r.rear = V(0, 0.6, -0.4);
  },
  // His wife: a ghost of lightning and love
  kasioko(r) {
    const wear = (parent, geo, at = []) => r.add(parent, geo, '#ffffff', at, [], [1, 1, 1], 0, SMOOTH), skinTone = shades('#e2b07c', '#f2cba0', '#cc9763'), grey = shades('#54565b', '#7f8288', '#303236'), dark = '#35302f';
    const b = r.joint(r.body, 0, 0.06, 0); b.scale.setScalar(0.99);

    // The whirl of lightning: ridged yellow bands with dark zigzags between them. [height, sideways, half width, depth], measured on the design sheet
    const SHAPE = [[1.46, 0, 0.165, 0.018], [1.31, 0.005, 0.215, 0.019], [1.18, 0.01, 0.222, 0.03], [1.05, 0.035, 0.212, 0.045], [0.9, 0.052, 0.207, 0.05], [0.8, 0.044, 0.196, 0.055], [0.7, 0.034, 0.18, 0.045], [0.6, 0.005, 0.166, 0.015], [0.5, -0.018, 0.15, -0.01], [0.41, -0.045, 0.133, -0.035], [0.33, -0.077, 0.11, -0.055], [0.25, -0.1, 0.092, -0.06], [0.17, -0.09, 0.076, -0.054], [0.1, -0.066, 0.06, -0.047]];
    ghostBody(r, b, once('kasioko-body', () => {
      const N = 72, parts = [], bands = 14; let y = 0.125;
      const at = (a, h) => { const [, cx, w, cz] = along(SHAPE, h), x = Math.sin(a), near = x < -0.07 ? -1 : x > 0.07 ? 1 : x / 0.07, end = ease(span(h, 1.44, 1.3)); return { cx, cz, w, up: (0.36 - 0.22 * span(h, 0.9, 1.3)) * x * w * end + 0.16 * w * (x - near) * end }; };
      const strip = (h0, r0, h1, r1, c0, c1) => { const pos = [], col = [], tri = []; for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = i / N * PI * 2, q = at(a, j ? h1 : h0), R = q.w * (j ? r1 : r0), c = new THREE.Color(j ? c1 : c0); pos.push(q.cx + Math.sin(a) * R, (j ? h1 : h0) + q.up, q.cz + Math.cos(a) * R * 0.94); col.push(c.r, c.g, c.b); if (!j) { const n = (i + 1) % N; tri.push(i, n, i + N, n, n + N, i + N); } } const g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
      for (let n = 0; n < bands; n++) { const h = 0.078 + 0.032 * n / (bands - 1), Y = '#efc52b', L = '#f6d44a', D = '#d9a91c'; parts.push(strip(y, 0.88, y + h * 0.37, 1.03, D, Y), strip(y + h * 0.37, 1.03, y + h * 0.76, 0.88, L, Y)); if (n < bands - 1) parts.push(strip(y + h * 0.75, 0.875, y + h * 1.01, 0.875, '#3b3d42', '#3b3d42')); y += h; }
      parts.push(strip(y - 0.028, 0.885, y - 0.02, 0.12, '#f3cc38', '#efc52b'));
      const spike = (w, long, from, dir) => tint(new THREE.ConeGeometry(w, long, 14).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize())).translate(...from), (x, h) => mix('#d9a91c', '#efc52b', span(h, 0, 0.14)));
      parts.push(spike(0.058, 0.155, [-0.066, 0.15, -0.047], [0.2, -1, 0.02])); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.8; parts.push(spike(0.036, 0.08, [-0.072 + Math.sin(a) * 0.026, 0.128, -0.048 + Math.cos(a) * 0.026], [Math.sin(a), i % 2 ? 0.1 : -0.6, Math.cos(a)])); }
      return joined(parts, [0.95, 0.62, 0.34]);
    }), [[0, 1.2, 0], [0.04, 0.95, 0.04], [0.01, 0.62, 0.02], [-0.07, 0.34, -0.05]], 0.4);

    // The head
    const NECK = [0, 1.54, 0], C = [0, 1.757, 0.02], Q = [0.188, 0.224, 0.19], loc = [0, -NECK[1], 0], bone = (parent, p) => { const q = new THREE.Bone(); q.position.set(...p); parent.add(q); return q; };
    wear(b, once('kasioko-neck', () => tint(tube([[0, 1.4, 0.005], [0, 1.5, 0.005], [0, 1.66, 0.015]], () => 0.058, 8, 18), skinTone))); const head = r.head = bone(b, NECK);
    wear(head, once('kasioko-face', () => sculpt(melt(0.022, egg(C, Q), ...[-1, 1].map(s => stick([s * 0.19, 1.735, -0.02], 0.02, [s * 0.25, 1.735, -0.03], 0.022)), ...[-1, 1].map(s => egg([s * 0.262, 1.735, -0.03], [0.019, 0.048, 0.034]))), 0.0195, skinTone).translate(...loc)));
    wear(head, once('kasioko-nose', () => sculpt(melt(0.012, stick([0, 1.79, 0.196], 0.009, [0, 1.71, 0.243], 0.013), stick([-0.022, 1.7, 0.205], 0.012, [0.022, 1.7, 0.205], 0.012), stick([0, 1.7, 0.2], 0.016, [0, 1.706, 0.24], 0.013)), 0.0105, shades('#e39a6d', '#f2b88f', '#b8703f')).translate(...loc)));
    const face = (x, y, out = 0) => [x, y - NECK[1], C[2] + Q[2] * Math.sqrt(Math.max(0.01, 1 - (x / Q[0]) ** 2 - ((y - C[1]) / Q[1]) ** 2)) + out];
    [-0.096, 0.092].forEach(x => r.livelyEye(head, x, 1.782 - NECK[1], 0.158, 0.046, ['#8b8f96', '#5b5f67'], '#d39c66', x * 2.4, -x * 2.4, '#fdfdfb', 0, { big: 1.05 })); r.lidMax = 0.3;
    roundGlasses(r, head, 'kasioko', [[-0.096, 1.782 - NECK[1], 0.226, -0.16], [0.092, 1.782 - NECK[1], 0.226, 0.16]], 0.062, [0.19, 1.79 - NECK[1], 0.02], dark, 0.02);
    for (const s of [-1, 1]) { const w = r.joint(head, ...face(s * 0.094, 1.868, 0.004), r.brows); w.userData = { tilt: -0.1, y: w.position.y }; r.add(w, once('kasioko-brow', () => tube([[-0.042, -0.01, -0.008], [0, 0.006, 0.004], [0.042, -0.008, -0.008]], u => 0.0085 * (0.45 + Math.sin(u * PI) * 0.6), 14, 8)), '#3c3d42', [], [0, s * 0.45, 0], [1, 1, 1], 0, { flatShading: false, roughness: 0.5 }); }
    kindMouth(r, head, (x, y) => face(x, 1.632 + y, 0), 0.114, dark, [0, 1, 0.78], { deep: 0.75, fat: 0.36 });

    // Long grey hair, parted in the middle, with pointed ends
    const hairShape = (() => {
      const dome = egg([0, 1.77, -0.008], [0.256, 0.25, 0.236]), most = (p, e, k) => { const h = Math.max(k - Math.abs(p - e), 0) / k; return Math.max(p, e) + h * h * k / 4; };
      const f = (x, y, z) => {
        const a = Math.atan2(x, z), wide = 1 + 0.09 * ease(span(y, 1.75, 1.45)), smooth = y > 1.77 ? dome(x, y, z) : dome(x / wide, 1.77, (z + 0.008) / wide - 0.008), tips = Math.abs(((a * 11 / PI / 2) % 1 + 1) % 1 - 0.5) * 2, low = 1 - ease(span(y, 1.46, 1.66));
        const side = smooth + 0.009 * (0.5 + 0.5 * Math.cos(a * 11 + PI)) ** 4 * Math.min(1, Math.hypot(x, z) / 0.2) + 0.018 * Math.exp(-((x / 0.02) ** 2)) * (y > 1.77 || z < 0 ? 1 - low : 0) + 0.02 * low * (1 - tips), hem = 1.435 + 0.06 * (1 - tips) + 0.012 * Math.sin(a * 3);
        const gap = -0.03 + 0.206 * Math.sin(span(y, 1.985, 1.77) * PI / 2), front = Math.min(gap - Math.abs(x), z - 0.035);
        return most(most(most(side, -(smooth + 0.05), 0.02), front, 0.04), hem - y, 0.025);
      }; f.min = [-0.3, 1.41, -0.28]; f.max = [0.3, 2.04, 0.26]; return f;
    })();
    const locks = [0, 1, 2].map(() => bone(head, [0, 1.62 - NECK[1], -0.02])), hair = new THREE.SkinnedMesh(once('kasioko-hair', () => sculpt(hairShape, 0.0205, grey, (x, y, z) => { const k = ease(span(y, 1.66, 1.45)), back = ease(span(z, 0.06, -0.14)), l = x < 0 ? 1 : 0; return [1 - k, k * back, k * (1 - back) * l, k * (1 - back) * (1 - l)]; })), r.mat('#ffffff', 0, SMOOTH));
    hair.castShadow = true; hair.frustumCulled = false; b.add(hair); b.updateWorldMatrix(true, true); hair.bind(new THREE.Skeleton([head, ...locks]));

    openArms(r, b, 'kasioko', skinTone, [[[-0.175, 1.12, 0.01], [-0.268, 1.2, 0.015], [-0.352, 1.29, 0.02], 0.42], [[0.215, 1.165, 0.01], [0.33, 1.275, 0.015], [0.42, 1.395, 0.02], 0.55]], ['drawn', 'drawn', 'drawn', 'wave', 'drawn', 'open']);
    r.ticks.push((k, lift) => { const h = head.rotation; locks.forEach((l, i) => { l.rotation.set(-h.x * 0.8 + Math.sin(k * 1.5 + i) * 0.015 + lift * 0.1, -h.y * 0.6, -h.z * 0.8 + Math.sin(k * 1.3 + i * 1.7) * 0.016 + (i ? (i - 1.5) * 0.16 * lift : 0)); }); });
    r.float = true; r.weight = 0.8; r.core = 1; r.mouth.set(0, 1.66, 0.35); r.rear = V(0, 0.6, -0.4);
  },
  // Bacinka, the silver duck from the shoulders of kadetmok, as a Mok of her own: the same shape, but bigger, with moving eyes and feet to walk on. She grows into bacimok
  bacinka(r) {
    const foil = { flatShading: false, vertexColors: true, roughness: 0.27, metalness: 0.6, skin: { size: 1, scales: 0, relief: 0, crayon: 0.05, spots: 0 } }, plain = { flatShading: false, roughness: 0.34, metalness: 0.3 }, navy = '#2b2f86', K = 4.5, UP = 0.062;
    for (const m of [r.mat('#ffffff', 0, foil), r.mat(navy, 0, plain)]) { m.envMap = metalSky(); m.envMapIntensity = 0.85; }
    const big = r.joint(r.body, 0, 0, 0), HIP = [0, UP + 0.045, -0.045]; big.scale.setScalar(K); const hop = r.joint(big, 0, 0, 0), b = r.joint(hop, ...HIP), all = r.joint(b, 0, UP - HIP[1], -HIP[2]);
    r.add(all, once('bacinka-body', () => duckBody(0.0088, K)), '#ffffff', [], [], [1, 1, 1], 0, foil);
    const neck = r.joint(all, ...DUCK_TOP), crest = r.joint(neck, 0, 0, 0), at = q => q.map((v, i) => v - DUCK_TOP[i]); r.head = neck; r.add(crest, once('bacinka-head', () => duckHead(0.0078, K)), '#ffffff', [], [], [1, 1, 1], 0, foil);
    for (const [y, open, n] of [[0.2285, -0.3, 1], [0.2195, 0.6, 0]]) { const j = r.joint(crest, ...at([0, y, 0.1]), r.jaws); j.userData.open = open; r.add(j, once('bacinka-bill-' + n, duckBill), navy, [], [], [1, 1, 1], 0, plain); }
    for (const s of [-1, 1]) { const e = r.joint(crest, ...at([s * 0.029, 0.25, 0.085])); e.rotation.y = s * 0.5; r.livelyEye(e, 0, 0, 0, 0.0175, ['#ffd968', '#d98f22'], '#aeb6c4', 0, -s * 0.36, '#fdfaf2', 0, { pupil: '#170d08', rim: '#4a2410', big: 1.15 }); }
    const legs = [-1, 1].map(s => { const l = r.joint(r.joint(hop, s * 0.034, UP + 0.012, -0.045, r.legs), 0, 0, 0); r.add(l, once('bacinka-leg' + s, () => { const g = sculpt(melt(0.007, stick([0, 0, 0], 0.0115, [s * 0.006, -UP + 0.002, 0], 0.01), ...[-0.62, 0, 0.62].map(a => stick([s * 0.006, -UP - 0.004, 0], 0.0085, [s * 0.006 + Math.sin(a) * 0.062, -UP - 0.0055, Math.cos(a) * 0.062], 0.007)), ...[-0.31, 0.31].flatMap(a => [0.024, 0.04].map((q, i) => egg([s * 0.006 + Math.sin(a) * q, -UP - 0.006, Math.cos(a) * q], [0.013 + i * 0.003, 0.0062, 0.016])))), 0.0056, () => '#ffffff'); g.deleteAttribute('color'); return g; }), navy, [], [], [1, 1, 1], 0, plain); return l; });

    let last = null, high = 0, busy = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k; if (!r.act) r.trick = null;
      const c = ((k % 12) + 12) % 12, free = !a && !r.pace && r.steer === undefined, loud = a === 'cast' ? Math.sin(p * PI) : 0, quack = r.trick === 'quack' && a === 'cast' ? Math.abs(Math.sin(p * PI * 3)) : a === 'win' ? Math.abs(Math.sin(k * 9)) : 0;
      const wag = free && c > 4 && c < 5.6 ? Math.sin(k * 26) * Math.sin((c - 4) / 1.6 * PI) : 0, stretch = free && c > 8 && c < 10 ? Math.sin((c - 8) / 2 * PI) : 0; // shakes her tail, and stretches to see further
      const want = a === 'win' ? Math.abs(Math.sin(r.act.t * 6)) * 0.09 : a === 'aura' ? Math.sin(p * PI) * 0.05 : lift * 0.03; high += (want - high) * soft(16); busy += ((r.pace || (a === 'win' ? 0.8 : 0)) - busy) * soft(8);
      hop.position.y = high; b.rotation.set(-loud * 0.22 - stretch * 0.12 + (a === 'lunge' ? 0.35 * Math.sin(p * PI) : 0), wag * 0.16, Math.sin(k * 11) * 0.13 * busy + Math.sin(k * 1.6) * 0.03); // waddles from side to side
      crest.position.y = stretch * 0.022 + loud * 0.012; crest.rotation.set(-quack * 0.32 - loud * 0.1 + Math.sin(k * 2.2) * 0.05, free ? Math.sin(k * 0.8) * 0.45 : 0, Math.sin(k * 1.1) * 0.09 - Math.sin(k * 11) * 0.1 * busy);
      r.jaws.forEach(j => { j.rotation.x += quack * j.userData.open; }); legs.forEach((l, i) => { l.rotation.x = high * 7 * (i ? 1 : -0.6); });
    });
    r.weight = 0.7; r.core = 0.55; r.mouth.set(0, 1.35, 0.7); r.rear = V(0, 0.75, -1.2);
  },
  // Bacimok, the chicken from the arm of kapitanmok, as a Mok of her own: the same shape, but bigger, with golden stars, moving eyes and a beak that opens. A little of a flier
  bacimok(r) {
    const foil = { flatShading: false, vertexColors: true, roughness: 0.27, metalness: 0.6, skin: { size: 1, scales: 0, relief: 0, crayon: 0.05, spots: 0 } }, plain = { flatShading: false, roughness: 0.34, metalness: 0.3 }, gold = '#f0b935', K = 4.4;
    for (const m of [r.mat('#ffffff', 0, foil), r.mat(gold, 0.12, plain)]) { m.envMap = metalSky(); m.envMapIntensity = 0.85; }
    let made = null; const parts = () => made ??= henParts(0.0088, K), put = (parent, name, make) => r.add(parent, once('bacimok-' + name, make), '#ffffff', [], [], [1, 1, 1], 0, foil);
    const big = r.joint(r.body, 0, 0, 0), HIP = [0, 0.115, 0]; big.scale.setScalar(K); const hop = r.joint(big, 0, 0, 0), b = r.joint(hop, ...HIP), all = r.joint(b, 0, -HIP[1], 0);
    put(all, 'body', () => parts().body);
    r.add(all, once('bacimok-gold', () => stickers(parts().shape, [-1, 1].flatMap(s => [[0.2, 0.045], [0.115, 0.03], [0.1, -0.05], [0.235, -0.13], [0.285, -0.165], [0.225, 0.075]].map(([y, z], i) => [[0, y, z], [s, 0.1, 0], 0.0145, i * 1.3 + s])).concat([[[0, 0.2, -0.04], [0, 1, 0], 0.0145, 0.4], [[0, 0.17, -0.08], [0.2, 0, -1], 0.0145, 0.9]]), 0.0022)), gold, [], [], [1, 1, 1], 0.12, plain);
    const neck = r.joint(all, ...HEN_NECK), crest = r.joint(neck, 0, 0, 0), at = q => q.map((v, i) => v - HEN_NECK[i]); r.head = neck; put(crest, 'face', () => parts().face);
    for (const [y, open, n] of [[0.311, -0.25, 1], [0.303, 0.65, 0]]) { const j = r.joint(crest, ...at([0, y, 0.138]), r.jaws); j.userData.open = open; put(j, 'beak-' + n, () => { const g = tint(new THREE.ConeGeometry(0.0185, n ? 0.058 : 0.046, 14).rotateX(PI / 2).scale(1, 0.5, 1).translate(0, 0, n ? 0.029 : 0.023), YOLK); g.deleteAttribute('uv'); return g; }); }
    for (const s of [-1, 1]) { const e = r.joint(crest, ...at([s * 0.0285, 0.323, 0.124])); e.rotation.y = s * 0.55; r.livelyEye(e, 0, 0, 0, 0.0165, ['#ffd968', '#d98f22'], '#8a4a24', 0, -s * 0.4, '#f6e7c0', 0, { pupil: '#170d08', rim: '#4a2410', big: 1.15 }); }
    const wings = [-1, 1].map(s => { const j = r.joint(all, s * 0.076, 0.2, 0.03), m = r.joint(j, 0, 0, 0); m.scale.set(s * 1.35, 1.35, 1.35); put(m, 'wing', () => parts().wing); return j; });
    const legs = [-1, 1].map(s => { const l = r.joint(r.joint(hop, 0, 0.1, 0, r.legs), 0, 0, 0); put(l, 'leg' + s, () => henLeg(s).translate(0, -0.1, 0)); return l; });

    let last = null, high = 0, beat = 0, flap = 0, bow = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k; if (!r.act) r.trick = null;
      // Waiting, she pecks, and now and then she flutters up into the air, very proud of it
      const c = ((k % 13) + 13) % 13, free = !a && !r.pace && r.steer === undefined, fly = free && c > 7 && c < 10 ? Math.sin((c - 7) / 3 * PI) : 0, peck = free && c > 2 && c < 5 ? Math.min(1, (c - 2) * 3, (5 - c) * 3) : 0, call = a === 'cast' ? Math.sin(p * PI) : 0;
      const want = a === 'win' ? 0.07 + Math.abs(Math.sin(r.act.t * 5)) * 0.05 : a === 'aura' ? Math.sin(p * PI) * 0.08 : a === 'lunge' ? Math.sin(p * PI) * 0.07 : fly * 0.1 + lift * 0.04; high += (want - high) * soft(10); bow += (peck - bow) * soft(9);
      const wild = Math.max(Math.min(1, high * 18), call * 0.8, a === 'hit' || a === 'dodge' ? 1 : 0, (r.pace || 0) * 0.6, r.steer !== undefined ? 0.25 : 0, a === 'faint' ? 1 - p : 0); beat += (wild - beat) * soft(10); flap += dt * (5 + beat * 27);
      hop.position.y = high + Math.sin(flap) * 0.006 * beat; b.rotation.set(bow * 0.85 - call * 0.35 - high * 1.5, 0, Math.sin(k * 11) * 0.09 * (r.pace || 0));
      crest.rotation.set(bow * (0.35 + Math.max(0, Math.sin(k * 9)) ** 3 * 0.45) - call * 0.3, free && !bow ? Math.round(Math.sin(k * 1.3) * 1.4) * 0.32 : 0, 0); // chickens turn their heads in jerks
      r.jaws.forEach(j => { j.rotation.x += (call * Math.abs(Math.sin(k * 16)) + (a === 'win' ? 0.5 * Math.abs(Math.sin(k * 10)) : 0)) * j.userData.open; });
      wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.set(0, 0, s * (0.08 + beat * (0.95 + Math.sin(flap) * 0.85))); }); legs.forEach((l, i) => { l.rotation.x = Math.min(1, high * 9) * (0.45 + Math.sin(k * 14 + i * PI) * 0.35); });
    });
    r.weight = 0.75; r.core = 0.8; r.mouth.set(0, 1.35, 0.85); r.rear = V(0, 0.9, -0.75);
  },
  // The young candy cat, still on four legs, with a tiny duck on his shoulders; after the handmade figure. He grows into kapitanmok
  kadetmok(r) {
    const foil = { flatShading: false, vertexColors: true, roughness: 0.27, metalness: 0.6, skin: { size: 1, scales: 0, relief: 0, crayon: 0.05, spots: 0 } }, plain = { flatShading: false, roughness: 0.34, metalness: 0.3 }, navy = '#2b2f86', gold = '#f0b935', black = '#1d1e22';
    for (const m of [r.mat('#ffffff', 0, foil), r.mat(navy, 0, plain), r.mat(gold, 0.12, plain)]) { m.envMap = metalSky(); m.envMapIntensity = 0.85; }
    const put = (parent, geo, at, turn, size) => r.add(parent, geo, '#ffffff', at, turn, size, 0, foil), stars = (parent, geo, color = gold) => r.add(parent, geo, color, [], [], [1, 1, 1], color === gold ? 0.12 : 0, plain);
    // Everything but the hind legs turns around the hips, so that he can try to stand up
    const HIP = [0, 0.46, -0.29], rear = r.joint(r.body, ...HIP), b = r.joint(rear, 0, -HIP[1], -HIP[2]);

    // A chunky, crooked body, traced from the figure: [forwards, up]
    const EDGE = [[0.38, 0.77], [0.41, 0.66], [0.38, 0.54], [0.3, 0.47], [0.16, 0.41], [0.02, 0.345], [-0.14, 0.35], [-0.3, 0.41], [-0.42, 0.49], [-0.45, 0.62], [-0.4, 0.76], [-0.3, 0.865], [-0.14, 0.895], [0.05, 0.89], [0.2, 0.9], [0.31, 0.86]];
    const outline = flatShape(EDGE), slabby = (x, y, z) => { const T = 0.215 - 0.06 * span(y, 0.62, 0.9) - 0.03 * span(-y, -0.5, -0.34), a = outline(z, y) + 0.16, c = Math.abs(x) - T + 0.16; return Math.min(Math.max(a, c), 0) + Math.hypot(Math.max(a, 0), Math.max(c, 0)) - 0.16; }; slabby.min = [-0.23, 0.31, -0.49]; slabby.max = [0.23, 0.94, 0.45];
    const NECK = [0, 1.13, 0.375], trunk = crumple(melt(0.055, slabby, stick([0, 0.82, 0.24], 0.1, [NECK[0], NECK[1] + 0.03, NECK[2]], 0.082)), 0.014, 1.05);
    put(b, once('kadetmok-body', () => sculpt(trunk, 0.0305, FOIL)));
    const dots = [[0.29, 0.66], [0.17, 0.71], [0.05, 0.68], [-0.07, 0.76], [-0.14, 0.67], [-0.28, 0.7], [-0.4, 0.63], [0.2, 0.57], [0.07, 0.54], [-0.05, 0.59], [-0.16, 0.52], [-0.27, 0.56], [-0.38, 0.5], [0.01, 0.41], [0.42, 0.63], [0.12, 0.82], [0.26, 0.79]], patch = [[-0.9, -0.5], [0.1, -0.95], [0.9, -0.2], [0.5, 0.8], [-0.6, 0.7]];
    stars(b, once('kadetmok-navy-body', () => stickers(trunk, [...[-1, 1].flatMap(s => [...dots.map(([z, y], i) => [[0, y, z * 0.86], [s, 0, 0], 0.036, Math.sin(i * 2.3 + s) * 0.5]), [[0, 0.8, -0.24], [s, 0.2, 0], 0.062, 0.3, patch], [[0, 0.41, -0.12], [s, -0.2, 0], 0.055, 1.4, patch], [[0, 1.02, 0.32], [s, 0, 0], 0.034, 0.4 * s]]), [[0.07, 0.68, 0.3], [0, 0, 1], 0.036, 0.2], [[-0.08, 0.58, 0.3], [0, 0, 1], 0.036, 0.6], [[0.01, 1.0, 0.31], [0, 0, 1], 0.036, 0.3], [[0, 0.6, -0.3], [0.35, 0, -1], 0.036, 0.3], [[0, 0.72, -0.25], [-0.4, 0, -1], 0.036, -0.4], [[0, 0.5, -0.3], [-0.3, 0, -1], 0.034, 0.7], [[0, 0.8, -0.1], [0.1, 1, 0], 0.036, 0.5], [[0, 1.04, 0.33], [0, 0, -1], 0.032, 0.2]])), navy);
    const neck = r.joint(b, ...NECK); neck.scale.setScalar(1.18); candyHead(r, neck, 'kadetmok', 1.62, [[0, 1.66, 0], 0.08, [0, 1.6, -0.02], 0.074], [], foil, plain);

    // Four thin rods for legs: black in front, starry brown behind
    const legs = [[0.115, 0.54, 0.25, 0.035, 0.03], [0.12, 0.5, -0.28, 0.045, -0.04]].flatMap(([x, y, z, dx, dz], n) => [-1, 1].map(s => {
      const j = n ? r.joint(r.mount, s * x, y, z, r.legs) : r.joint(b, s * x, y, z, r.legs), l = r.joint(j, 0, 0, 0), end = [s * dx, -y + 0.004, dz], bone = stick([0, 0, 0], 0.041, end, 0.041), tag = (n ? 'b' : 'f') + (s > 0 ? 1 : 0);
      const rod = () => tube([[-s * 0.03, 0.01, 0], end.map(v => v * 0.35), end.map(v => v * 0.7), end], u => (0.042 + 0.003 * Math.sin(u * 9)) * blunt(u, 0.985) * blunt(1 - u, 0.94), 20, 14);
      if (n) put(l, once('kadetmok-leg-' + tag, () => tint(rod(), COPPER))); else r.add(l, once('kadetmok-leg-' + tag, rod), black, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.3 });
      stars(l, once('kadetmok-gold-' + tag, () => stickers(bone, [[0.42, s, 0.2], [0.8, s, -0.1], [0.55, 0.1, 1], [0.88, -0.1, 1], [0.6, 0.2, -1], [0.45, -s, 0]].map(([u, dx2, dz2], i) => [end.map(v => v * u), [dx2, 0, dz2], 0.026, i]), 0.006))); return l;
    }));

    // A short pointed tail of twisted foil
    const tail = r.joint(b, 0, 0.78, -0.33), wag = r.joint(tail, 0, 0, 0, r.tail);
    put(wag, once('kadetmok-tail', () => mergeGeometries([0, 1, 2].map(n => { const g = tint(tube(Array.from({ length: 19 }, (_, i) => { const u = i / 18, w = u * 13 + n * PI * 2 / 3, k = 0.027 * (1 - u); return [Math.cos(w) * k + 0.02 * Math.sin(u * 5), 0.2 * u ** 1.4 + Math.sin(w) * k, 0.03 - 0.38 * u]; }), u => 0.038 * (1 - u * 0.85) * blunt(u, 0.95), 36, 8), (x, y, z, up) => (Math.sin(z * 34 + n * 2) > 0.92 ? YOLK : COPPER)(x, y, z, up)); g.deleteAttribute('uv'); return g; }))));

    // Bacinka, the duck: one piece of plain foil with a blue beak that can open
    const SEAT = [0, 0.885, -0.05], duck = r.joint(b, ...SEAT), TOP = DUCK_TOP;
    put(duck, once('kadetmok-duck-body', () => duckBody(0.0145)));
    const crest = r.joint(duck, ...TOP), at = q => q.map((v, i) => v - TOP[i]); put(crest, once('kadetmok-duck-head', () => duckHead(0.0125)));
    const bill = up => once('kadetmok-duck-bill-' + up, duckBill), beakTop = r.joint(crest, ...at([0, 0.229, 0.1])), beakLow = r.joint(crest, ...at([0, 0.219, 0.1])); for (const [j, n] of [[beakTop, 1], [beakLow, 0]]) r.add(j, bill(n), navy, [], [], [1, 1, 1], 0, plain);
    for (const s of [-1, 1]) r.add(crest, new THREE.SphereGeometry(0.0085, 10, 8), '#15120f', at([s * 0.037, 0.245, 0.083]), [], [1, 1, 1], 0, { flatShading: false, roughness: 0.15 });

    duck.scale.setScalar(1.32);
    let last = null, tilt = 0, speed = 0, fuss = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.05, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k; if (!r.act) r.trick = null;
      // Every now and then he tries to stand up like a captain, wobbles, and drops back on all fours
      const c = ((k % 11) + 11) % 11, free = !r.act && !r.pace && r.steer === undefined, win = a === 'win' ? (r.act.t % 2.2) / 2.2 : -1, up = free && c > 7 && c < 9.3 ? 1 : win >= 0 && win < 0.72 ? 1 : 0;
      const want = up ? 0.72 + Math.sin(k * 9) * 0.09 : a === 'cast' ? (p < 0.42 ? 0.3 : -0.06) : a === 'aura' ? 0.45 * Math.sin(p * PI) : a === 'lunge' ? 0.35 * Math.sin(span(p, 0.2, 0.6) * PI) : a === 'enter' ? 0.2 * (1 - p) : Math.max(0, lift) * 0.3;
      if (first) tilt = 0; else { speed += ((want - tilt) * (want > tilt ? 60 : 130) - speed * (want > tilt ? 11 : 9)) * dt; tilt += speed * dt; if (tilt < -0.07) { tilt = -0.07; speed *= -0.35; } }
      rear.rotation.set(-tilt, 0, up ? Math.sin(k * 7) * 0.05 : 0); r.head.rotation.x += tilt * 0.55;
      legs.forEach((l, i) => { const s = i % 2 ? 1 : -1, front = i < 2; l.rotation.x = front ? -tilt * 0.5 + (tilt > 0.3 ? Math.sin(k * 13 + i * PI) * 0.4 * (tilt - 0.2) : 0) : 0; l.rotation.z = front ? s * tilt * 0.25 : s * tilt * 0.12; if (free && i === (Math.floor(k / 11) & 1) && c > 3 && c < 4.6) l.rotation.x -= Math.sin((c - 3) / 1.6 * PI) * (0.55 + Math.sin(k * 10) * 0.12); }); // greets with one leg
      wag.rotation.y += Math.sin(k * 9) * (0.12 + lift * 0.3); wag.rotation.x += tilt * 0.4;
      // Bacinka holds on, looks around and always has something to say
      const quack = r.trick === 'quack' && a === 'cast' ? Math.abs(Math.sin(p * PI * 3)) : a === 'hit' || a === 'win' ? Math.abs(Math.sin(k * 11)) : free && Math.sin(k * 0.7) > 0.8 ? Math.max(0, Math.sin(k * 14)) : 0; fuss += ((a && a !== 'cast' ? 1 : r.pace ? 0.6 : Math.min(1, tilt * 1.4)) - fuss) * soft(8);
      duck.position.set(0, SEAT[1] + fuss * Math.abs(Math.sin(k * 12)) * 0.03, SEAT[2] - tilt * 0.05); duck.rotation.set(tilt * 0.75 - (r.trick === 'quack' && a ? 0.25 * Math.sin(p * PI) : 0), Math.sin(k * 0.6) * 0.25 * (1 - fuss), Math.sin(k * 2.7) * 0.05 + fuss * Math.sin(k * 12) * 0.1);
      crest.rotation.set(-quack * 0.35 + Math.sin(k * 1.9) * 0.07, Math.sin(k * 0.83) * 0.7 * (1 - fuss), Math.sin(k * 1.1) * 0.08); beakTop.rotation.x = -quack * 0.35; beakLow.rotation.x = quack * 0.5;
    });
    r.weight = 0.8; r.core = 0.7; r.mouth.set(0, 1.2, 0.85); r.rear = V(0, 0.65, -0.6);
  },
  // A cat captain folded from starry candy wrappers, with a starred mantle and a chicken on his arm; after a design sheet made from the handmade figure
  kapitanmok(r) {
    const foil = { flatShading: false, vertexColors: true, roughness: 0.27, metalness: 0.6, skin: { size: 1, scales: 0, relief: 0, crayon: 0.05, spots: 0 } }, plain = { flatShading: false, roughness: 0.34, metalness: 0.3 }, navy = '#2b2f86', gold = '#f0b935', black = '#1d1e22';
    for (const m of [r.mat('#ffffff', 0, foil), r.mat(navy, 0, plain), r.mat(gold, 0.12, plain)]) { m.envMap = metalSky(); m.envMapIntensity = 0.85; }
    const put = (parent, geo, at, turn, size) => r.add(parent, geo, '#ffffff', at, turn, size, 0, foil), stars = (parent, geo, color = gold) => r.add(parent, geo, color, [], [], [1, 1, 1], color === gold ? 0.12 : 0, plain);
    const b = r.joint(r.body, 0, 0, 0), flat = k => f => { const g = (x, y, z) => f(x, y, z * k) / (1 + (k - 1) * 0.5); g.min = [f.min[0], f.min[1], f.min[2]]; g.max = f.max; return g; };
    const cut = (f, side) => { const g = (x, y, z) => Math.max(f(x, y, z), side(x, y, z)); g.min = f.min; g.max = f.max; return g; };

    // The body: a slim folded strip, silver above and starry brown below
    const strip = crumple(wedge([-0.005, 0.9, 0.03], [0.088, 0.082], [0.072, 0.066], 0.43, 0.035), 0.011, 1.2);
    put(b, once('kapitanmok-body', () => sculpt(strip, 0.024, (x, y, z, up) => (y - x * 0.7 > 0.79 ? FOIL : COPPER)(x, y, z, up))));

    // A stiff piece over the shoulders and two wide flat sleeves, silver inside
    const drape = crumple(melt(0.02, flat(1.05)(stick([-0.17, 1.312, 0], 0.092, [0.17, 1.292, 0], 0.097)), wedge([-0.006, 1.275, 0.03], [0.078, 0.082], [0.098, 0.098], 0.15, 0.03)), 0.012, 1.05);
    put(b, once('kapitanmok-shoulders', () => sculpt(drape, 0.027, COPPER)));
    const SH = [-0.17, 1.312, 0], SR = [0.17, 1.292, 0], EL = [-0.25, 0, 0], HL = [-0.51, 0.004, 0], ER = [0.19, -0.035, 0], HR = [0.285, -0.385, 0], outR = V(HR[0] - ER[0], HR[1] - ER[1], 0).normalize();
    const follow = (E, H) => { const e = V(...E), n = e.clone().normalize().add(V(...H).sub(e).normalize()).normalize(); return (x, y, z) => ease(span((x - e.x) * n.x + (y - e.y) * n.y + (z - e.z) * n.z, -0.08, 0.08)); };
    const sleeve = (outer, inner, end, k) => { const f = crumple(outer, 0.012, 1.05), h = hollow(cut(f, end), 0.012, inner); return { f, geo: () => sculpt(h, 0.02, (x, y, z, up) => (inner(x, y, z) < 0.011 ? FOIL : COPPER)(x, y, z, up), (x, y, z) => { const w = k(x, y, z); return [1 - w, w, 0, 0]; }) }; };
    const kL = follow(EL, HL), kR = follow(ER, HR);
    const L = sleeve(flat(1.12)(stick([0.03, 0, 0], 0.09, [-0.6, 0.004, 0], 0.084)), flat(1.12)(stick([-0.38, 0.004, 0], 0.05, [-0.75, 0.004, 0], 0.062)), x => HL[0] - x, kL);
    const R = sleeve(flat(1.12)(melt(0.04, stick([-0.03, 0.005, 0], 0.095, ER, 0.088), stick(ER, 0.088, [0.31, -0.48, 0], 0.09))), flat(1.12)(stick([0.264, -0.29, 0], 0.052, [0.345, -0.6, 0], 0.068)), (x, y) => (x - HR[0]) * outR.x + (y - HR[1]) * outR.y, kR);
    const onL = [[-0.03, 0.025], [-0.11, -0.035], [-0.18, 0.03], [-0.26, -0.03], [-0.33, 0.025], [-0.4, -0.032], [-0.46, 0.028]], onR = [[0.05, 0.035], [0.1, -0.04], [0.17, 0.0], [0.22, -0.08], [0.2, -0.15], [0.26, -0.21], [0.23, -0.27], [0.28, -0.33]];
    const both = (list, s, deep = 0) => list.flatMap(([x, y], i) => [1, -1].map(z => [[x + (z < 0 ? 0.03 : 0), y, deep], [0, 0, z], s * (0.9 + 0.2 * Math.sin(i * 3.1) ** 2), Math.sin(i * 2.3 + z) * 0.45]));
    stars(b, once('kapitanmok-gold-shoulders', () => stickers(drape, [...both([[-0.13, 1.345], [-0.12, 1.262], [0.13, 1.33], [0.12, 1.235]], 0.035), ...[[-0.035, 1.37], [0.035, 1.3], [-0.03, 1.2]].flatMap(([x, y]) => [[[x, y, 0.05], [0, 0, 1], 0.036, x * 9], [[x, y, 0], [0, 0, -1], 0.036, x * 5]])])));
    stars(b, once('kapitanmok-gold-strip', () => stickers(strip, [[[0.02, 0.73, 0.03], [0, 0, 1], 0.036, 0.1], [[-0.03, 0.62, 0.03], [0, 0, 1], 0.034, -0.3], [[-0.02, 0.7, 0.03], [0, 0, -1], 0.036, 0.4], [[0.03, 0.58, 0.03], [0, 0, -1], 0.034, -0.2], [[0, 0.66, 0.03], [1, 0, 0], 0.034, 0.3], [[0, 0.62, 0.03], [-1, 0, 0], 0.034, 0.1]])));
    for (const [n, S, W, E, H, list, k, i, idle] of [['l', SH, L, EL, HL, onL, kL, 0, ['drawn']], ['r', SR, R, ER, HR, onR, kR, 1, ['drawn', 'down', 'wave', 'open', 'hip']]]) {
      const a = r.joint(b, ...S, r.arms); put(a, once('kapitanmok-sleeve-' + n, W.geo)); stars(a, once('kapitanmok-gold-' + n, () => boned(stickers(W.f, both(list, 0.034)), k))); r.limber(a, E, H, { out: i ? 1 : -1, idle });
    }

    // The mantle: a crooked sheet of silver foil with blue stars. It is only held at the shoulders, hangs free of his back and flies up like a superhero's
    const TOP = 1.475, LONG = 1.11, ROWS = 34, line = Array.from({ length: ROWS + 1 }, () => [0, 0, 0]); let blow = 0.2, before = null;
    const LEFT = [[1.475, -0.15], [1.3, -0.17], [1.15, -0.175], [1.03, -0.255], [0.928, -0.35], [0.8, -0.34], [0.628, -0.275], [0.474, -0.15], [0.365, -0.04]], RIGHT = [[1.475, 0.125], [1.39, 0.14], [1.17, 0.19], [1.1, 0.262], [1.02, 0.225], [0.9, 0.285], [0.674, 0.312], [0.512, 0.215], [0.365, 0.05]];
    const edge = (list, y) => { const n = Math.max(1, list.findIndex(q => q[0] <= y + 1e-6)), [y0, x0] = list[n - 1], [y1, x1] = list[n]; return x0 + (x1 - x0) * (y0 - y) / (y0 - y1); }, across = (u, v) => { const y = TOP - u * LONG; return edge(LEFT, y) * (1 - v) + edge(RIGHT, y) * v; };
    const swing = (k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, dt = before === null ? 0 : Math.max(0, Math.min(0.1, k - before)); before = k;
      const gust = 0.14 + 0.2 * Math.max(0, Math.sin(k * 0.7)) + 0.07 * Math.sin(k * 1.9), want = a === 'faint' ? 0 : a === 'lunge' || a === 'dodge' ? 1.15 : a === 'aura' || a === 'win' ? 0.95 : a === 'cast' ? 0.3 + 0.75 * Math.sin(p * PI) : a ? 0.7 : r.steer !== undefined ? 1.2 : r.pace ? 0.5 + 0.5 * Math.min(1, r.pace) : gust + lift * 0.6;
      blow += (want - blow) * (1 - Math.exp(-dt * (want > blow ? 7 : 3))); let y = TOP, z = -0.1;
      for (let i = 0; i <= ROWS; i++) { const u = i / ROWS, free = ease(span(u, 0.06, 0.3)); line[i] = [y, z, Math.min(1.7, free * (0.1 + blow * (0.55 + 0.45 * u)) + Math.sin(k * (2.6 + blow * 0.6) - u * 5) * (0.05 + 0.2 * blow) * free * u)]; y -= Math.cos(line[i][2]) * LONG / ROWS; z -= Math.sin(line[i][2]) * LONG / ROWS; }
    };
    const GX = 30, GY = 44, bumps = Array.from({ length: (GX + 1) * (GY + 1) }, (_, n) => { const [e, , slant] = fold((n % (GX + 1)) / GX * 0.8 - 0.4, Math.floor(n / (GX + 1)) / GY * LONG, 0.3, 0.13), k = Math.min(1, e * 3.2); return slant * 1.5 * k + 0.5 * (1 - k); }); // the creases of the foil, worked out once
    const bump = (u, x) => { const a = Math.max(0, Math.min(GX - 0.001, (x + 0.4) / 0.8 * GX)), c = Math.max(0, Math.min(GY - 0.001, u * GY)), i = Math.floor(a), j = Math.floor(c), p = a - i, q = c - j, o = j * (GX + 1) + i, w = o + GX + 1; return (bumps[o] * (1 - p) + bumps[o + 1] * p) * (1 - q) + (bumps[w] * (1 - p) + bumps[w + 1] * p) * q; };
    const cape = (u, x, k, off) => {
      const f = Math.max(0, Math.min(1, u)) * ROWS, i = Math.min(ROWS - 1, Math.floor(f)), q = f - i, [y, z, t] = line[i].map((n, j) => n + (line[i + 1][j] - n) * q), free = span(u, 0.08, 0.5);
      const d = off + free * (0.02 * Math.cos(x * 21 + 0.5) + 0.013 * Math.sin(k * 3.1 - u * 6 + x * 9) * (0.5 + blow) - 0.35 * x * x) + 0.026 * bump(u, x); // folds, ripples and the creases of foil
      return [x, y + Math.sin(t) * d, z - Math.cos(t) * d];
    };
    swing(0, 0); r.ticks.push(swing);
    for (const [n, side] of [['back', 1], ['front', -1]]) {
      const x = (u, v) => across(u, side > 0 ? 1 - v : v), look = (u, v) => FOIL(x(u, v), TOP - u * LONG, 0, 0.3);
      cloth3d(r, b, ROWS, 24, (u, v, k) => cape(u, x(u, v), k, side * 0.006), look, foil).geometry.name = 'kapitanmok-cape-' + n;
    }
    // Its stars and patches are drawn on the foil, so they bend with it. [across, height, size, turn, outline]
    const quad = (...p) => p, FRONT = [[-0.2, 1.06], [-0.14, 0.93], [-0.24, 0.86], [-0.17, 0.75], [-0.12, 0.61], [0.15, 1.05], [0.13, 0.9], [0.22, 0.83], [0.15, 0.71], [0.18, 0.58], [0.0, 0.43], [-0.2, 0.57], [-0.11, 1.41], [0.09, 1.42]].map(([x, y], i) => [x, y, 0.04, Math.sin(i * 2.7) * 0.5]).concat([[-0.27, 0.72, 0.055, 0.25, quad([-0.8, -0.7], [0.1, -0.95], [0.75, 0.2], [0.35, 0.95], [-0.6, 0.7])], [0.25, 0.71, 0.055, -0.3, quad([-0.9, -0.1], [0.3, -0.9], [0.8, -0.3], [0.6, 0.85])]]);
    const BACK = [[-0.1, 1.2], [0.08, 1.18], [-0.01, 1.08], [-0.12, 1.02], [0.15, 1.06], [-0.24, 0.94], [-0.06, 0.93], [0.09, 0.93], [0.22, 0.95], [-0.27, 0.8], [-0.14, 0.81], [0.01, 0.79], [0.16, 0.8], [-0.2, 0.67], [-0.05, 0.66], [0.09, 0.65], [0.24, 0.67], [-0.1, 0.53], [0.05, 0.52], [0.0, 0.42]].map(([x, y], i) => [x, y, 0.042, Math.sin(i * 1.9) * 0.4]);
    for (const [n, side, list] of [['back', 1, BACK], ['front', -1, FRONT]]) {
      const at = [], fan = []; for (const [x, y, size, turn, shape = STAR5] of list) { const o = at.length, N = shape.length, c = Math.cos(turn), d = Math.sin(turn); for (const [p, q] of [[0, 0], ...shape]) at.push([(TOP - y - (p * d + q * c) * size) / LONG, x + (p * c - q * d) * size]); for (let e = 0; e < N; e++) { const one = o + 1 + e, two = o + 1 + (e + 1) % N; fan.push(o, ...(side > 0 ? [one, two] : [two, one])); } }
      const g = new THREE.BufferGeometry(), dot = new Float32Array(at.length * 3); g.setIndex(fan); g.setAttribute('position', new THREE.BufferAttribute(dot, 3)); g.name = 'kapitanmok-navy-cape-' + n;
      const draw = k => { at.forEach(([u, x], i) => dot.set(cape(u, x, k, side * 0.0135), i * 3)); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }; draw(0); r.ticks.push(draw); stars(b, g, navy).frustumCulled = false;
    }

    // Such wide sleeves would hide his face: they are raised to the sides, never in front of it
    const own = r.gesture; r.gesture = (i, L, k, run, lift) => {
      const n = r.act?.name, w = Math.sin(k * 8 + i * 2) * 0.12, h = n === 'win' ? Math.abs(Math.sin(r.act.t * 4.6)) : 0;
      if (n === 'aura') return [[1, 0.1, 0.1], [0.85, 0.6 + w, 0.15], 10]; if (n === 'win') return [[1, h * 0.35, 0.1], [0.9, 0.15 + h * 0.75, 0.15], 16];
      if (n === 'hit' || n === 'enter') return [[1, 0.2, 0.25], [0.8, 0.55 + w, 0.3], 22]; if (!n && lift > 0.25 && run <= 0.05 && r.steer === undefined) return [[1, 0.1 + lift * 0.15, 0.1], [0.8, 0.5 + w * 2, 0.15], 10];
      return own.call(r, i, L, k, run, lift);
    };

    // The head, on a thin neck
    candyHead(r, r.joint(b, 0, 1.45, 0), 'kapitanmok', 1.45, [[0, 1.6, 0], 0.064, [0, 1.34, 0], 0.062], [[[0.01, 1.52, 0], [0, 0, 1], 0.033, 0.2], [[-0.02, 1.5, 0], [0, 0, -1], 0.033, 0.2]], foil, plain);

    // Two thin black legs that meet in front of the body, and long flat feet turned outwards
    const HIP = [0.052, 0.535, 0.085], foot = once('kapitanmok-foot', () => sculpt(crumple(melt(0.03, egg([0, 0.034, 0.07], [0.052, 0.034, 0.125]), stick([0, 0.026, 0.14], 0.03, [0, 0.013, 0.31], 0.006)), 0.006, 2), 0.0165, FOIL));
    for (const s of [-1, 1]) {
      const l = r.joint(r.mount, s * HIP[0], HIP[1], HIP[2], r.legs), end = [s * 0.1, -0.49, -0.1], bone = stick([0, 0, 0], 0.041, end, 0.037);
      r.add(l, once('kapitanmok-leg' + s, () => tube([[-s * 0.045, 0.012, 0.006], [0, 0.004, 0.01], [s * 0.022, -0.1, -0.018], [s * 0.06, -0.29, -0.058], end], u => 0.039 * blunt(1 - u, 0.94), 20, 14)), black, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.3 });
      stars(l, once('kapitanmok-gold-leg' + s, () => stickers(bone, [[0.3, 0.1, 1], [0.74, -0.2, 1], [0.5, s, 0.1], [0.4, 0.2, -1], [0.8, -0.2, -1]].map(([u, x, z], i) => [end.map(v => v * u), [x, 0, z], 0.026, i]), 0.005)));
      put(l, foot, [end[0], -HIP[1], end[2] - 0.01], [0, s * 1.08, 0]);
    }

    // Bacimok, the chicken. It keeps its balance on the arm, whatever the arm does
    const bird = r.joint(b, 0, 0, 0), piece = n => once('kapitanmok-hen-' + n, () => henParts(0.0145)[n]); put(bird, piece('body')); put(bird, piece('legs')); const crest = r.joint(bird, ...HEN_NECK); put(crest, piece('head'));
    for (const s of [-1, 1]) { r.add(crest, new THREE.SphereGeometry(0.0125, 12, 8), '#f6e7c0', [s * 0.036, 0.084, 0.054], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.3 }); r.add(crest, new THREE.SphereGeometry(0.0085, 10, 8), '#15120f', [s * 0.0425, 0.085, 0.0575], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.15 }); }
    const wings = [-1, 1].map(s => { const j = r.joint(bird, s * 0.08, 0.195, 0.03), m = r.joint(j, 0, 0, 0); m.scale.x = s; put(m, piece('wing')); return j; });
    const arm = r.arms[0].userData.limber, up = V(), at = V(), seat = V(), upper = V(...EL).length(), lower = V(...HL).distanceTo(V(...EL)); let last = null, yaw = 1.25, flap = 0, beat = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), soft = q => first ? 1 : 1 - Math.exp(-dt * q); last = k; if (!r.act) r.trick = null;
      const y = arm.f.y, far = 0.38 + 0.62 * Math.max(0, y) ** 2 - 0.3 * Math.max(0, -y); up.set(0, 1, 0).addScaledVector(arm.f, -y); const thin = up.length(); if (thin > 0.01) up.divideScalar(thin);
      at.set(...SH).addScaledVector(arm.u, upper).addScaledVector(arm.f, lower * far).addScaledVector(up, 0.083 * Math.min(1, thin * 1.6)); if (first) seat.copy(at); const gap = seat.distanceTo(at); seat.lerp(at, soft(26));
      const wild = Math.min(1, gap * 7) + (a === 'hit' || a === 'win' || a === 'aura' || a === 'faint' ? 0.9 : 0) + (r.trick === 'flock' && a ? 1 : 0) + (r.pace ? 0.35 : 0) + lift * 0.4; beat += (Math.min(1, wild) - beat) * soft(9); flap += dt * (6 + beat * 26);
      const slot = Math.floor(k / 2.9), h = Math.abs(Math.sin(slot * 12.9)), want = a || r.pace || r.steer !== undefined ? 0.15 : h < 0.55 ? 1.25 : h < 0.8 ? 0.5 : 2.1; yaw += (want - yaw) * soft(6);
      const hop = Math.max(0, Math.sin(k * 0.9 + 1) - 0.93) * 0.9, call = r.trick === 'flock' && a === 'cast' ? Math.sin(p * PI) : 0, peck = a || h > 0.42 ? 0 : Math.max(0, Math.sin(k * 7)) ** 3;
      bird.position.copy(seat); bird.position.y += hop + beat * Math.abs(Math.sin(flap * 0.5)) * 0.045; bird.rotation.set(-call * 0.45 + peck * 0.35 - Math.min(0.4, gap), yaw, Math.sin(k * 2.3) * 0.04);
      crest.rotation.set(-call * 0.5 + peck * 0.6 + Math.max(0, Math.sin(k * 3.1)) ** 6 * 0.25, Math.round(Math.sin(k * 1.3) * 1.4) * 0.35 * (1 - call), 0); // chickens turn their heads in jerks
      wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.set(0, 0, s * (0.08 + beat * (0.75 + Math.sin(flap) * 0.75) + Math.max(0, Math.sin(k * 0.8) - 0.9) * 4 * Math.abs(Math.sin(k * 14)))); });
    });
    r.weight = 1.1; r.core = 1; r.mouth.set(0, 1.74, 0.4); r.rear = V(0, 0.65, -0.35);
  },
  // A slim poison bird with very long wings, built straight from the drawing
  erem(r) {
    const wear = (parent, geo, at = []) => r.add(parent, geo, '#ffffff', at, [], [1, 1, 1], 0, SMOOTH), brown = shades('#743a2e', '#94574a', '#4d241c'), violet = shades('#35275c', '#50407f', '#21183c'), plain = { flatShading: false, roughness: 0.35 };
    const b = r.joint(r.body, 0, 0, 0), HUB = [0, 0.8, 0], fly = r.joint(b, ...HUB), at = p => p.map((v, i) => v - HUB[i]);
    wear(fly, once('erem-body', () => sculpt(carve(0.02, melt(0.12, egg([0, 0.79, -0.1], [0.185, 0.2, 0.38]), stick([0, 0.78, 0.08], 0.165, [0, 0.775, 0.24], 0.168)), (x, y, z) => z - 0.315), 0.03, brown).translate(...at([0, 0, 0]))));

    // The head is a short tube with a square eye on each side; the long beak opens
    const NECK = [0, 0.775, 0.3], head = r.head = r.joint(fly, ...at(NECK));
    wear(head, once('erem-head', () => { const f = (x, y, z) => { const k = 1 - 0.2 * span(z, 0, 0.4), d = [Math.abs(x) - 0.12 * k + 0.05, Math.abs(y) - 0.142 * k + 0.05, Math.abs(z - 0.19) - 0.2 + 0.03]; return Math.hypot(...d.map(v => Math.max(v, 0))) + Math.min(Math.max(...d), 0) - 0.045; }; f.min = [-0.14, -0.16, -0.03]; f.max = [0.14, 0.16, 0.42]; return sculpt(f, 0.0195, violet); }));
    const yellow = (x, y, z) => mix(mix('#ecc526', '#c99a12', span(y, 0.01, -0.05)), '#4b4a4c', ease(span(z, 0.32, 0.37))), half = up => tint(new THREE.ConeGeometry(0.082, 0.45, 24, 6).rotateX(PI / 2).translate(0, 0, 0.225).scale(0.92, up ? 0.62 : 0.5, up ? 1 : 0.965).translate(0, up ? 0.022 : -0.024, 0), yellow);
    wear(head, once('erem-beak-top', () => half(true)), [0, 0, 0.375]); const jaw = r.joint(head, 0, 0, 0.375, r.jaws); jaw.userData.open = 0.42; wear(jaw, once('erem-beak-low', () => half(false)));
    const looks = [-1, 1].map(s => {
      const side = r.joint(head, s * 0.106, 0.018, 0.2); side.rotation.y = s * (PI / 2 - 0.05); const e = r.joint(side, 0, 0, 0, r.eyes);
      r.add(e, once('erem-eye', () => new THREE.ExtrudeGeometry(new THREE.Shape([[-0.075, -0.052], [0.075, -0.052], [0.075, 0.052], [-0.075, 0.052]].map(q => new THREE.Vector2(...q))), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 3 }).translate(0, 0, -0.006)), '#f7f5f0', [], [], [1, 1, 1], 0.05, plain);
      const p = r.joint(e, 0, 0.012, 0.0145), lid = (R, z, c) => r.add(p, once('erem-pupil' + z, () => new THREE.CircleGeometry(R, 26, PI, PI).translate(0, 0, z * 0.001)), c, [], [], [1, 1, 1], 0, { ...plain, side: THREE.DoubleSide }); lid(0.046, 0, '#85888f'); lid(0.022, 1, '#26262b'); return { p, s };
    });

    // Two violet feet, stretched out backwards, each with four long toes
    const feet = [-1, 1].map(s => { const j = r.joint(fly, ...at([s * 0.085, 0.65, -0.2])); wear(j, once('erem-foot' + s, () => sculpt(melt(0.025, stick([0, 0.02, 0.03], 0.05, [s * 0.015, -0.05, -0.13], 0.056), ...[-0.5, -0.17, 0.17, 0.5].map((t, i) => rope([[s * 0.015 + t * 0.06, -0.052, -0.15], [s * 0.015 + t * 0.2, -0.05 + (i % 3 ? 0.012 : 0), -0.25], [s * 0.015 + t * 0.3, -0.075, -0.345]], u => 0.02 - 0.005 * u, 5))), 0.0165, violet))); return { j, s }; });

    // Very long wings, raised in a V. The back edge is a row of round feathers
    const EDGE = [[-0.06, 0.17], [0.12, 0.215], [0.35, 0.225], [0.6, 0.185], [0.85, 0.115], [1.08, 0.03], [1.28, -0.06], [1.37, -0.115], [1.35, -0.145], [1.2, -0.135], [0.95, -0.125], [0.7, -0.14], [0.45, -0.175], [0.2, -0.2], [0, -0.19], [-0.07, -0.1]];
    const wings = [-1, 1].map(s => {
      const root = r.joint(fly, ...at([s * 0.09, 0.9, -0.02])), arm = new THREE.Bone(), tip = new THREE.Bone(); root.add(arm); arm.add(tip); tip.position.set(s * 0.62, 0, 0);
      const geo = once('erem-wing' + s, () => {
        const flat = flatShape(EDGE), bumps = Array.from({ length: 15 }, (_, i) => { const u = 0.06 + i * 0.086, e = u < 0.45 ? -0.2 + (u - 0.2) * 0.1 : u < 0.95 ? -0.175 + (u - 0.45) * 0.1 : -0.125 - (u - 0.95) * 0.045; return [u, e, 0.052 - 0.021 * u]; });
        const both = (x, y) => { let d = flat(x, y); for (const [u, v, q] of bumps) d = Math.min(d, Math.hypot(x - u, y - v) - q); return d; }, f0 = slab(both, 0.036, 0.034, [-0.09, -0.27, 1.4, 0.24]), f = (x, y, z) => f0(x * s, y, z); f.min = [s > 0 ? -0.09 : -1.4, -0.27, -0.036]; f.max = [s > 0 ? 1.4 : 0.09, 0.24, 0.036];
        const groove = (x, y) => { const u = x * s, n = (u - 0.017) / 0.086; return y < -0.02 && Math.abs(n - Math.round(n)) < 0.11 ? 1 : 0; };
        return sculpt(f, 0.0235, (x, y, z, up) => { const c = brown(x, y, z, z > 0 ? 0.25 : -0.25); return groove(x, y) ? c.lerp(new THREE.Color('#4a1f15'), 0.55 * span(y, -0.02, -0.14)) : c; }, x => { const k = ease(span(x * s, 0.35, 0.9)); return [1 - k, k, 0, 0]; }).rotateX(PI / 2);
      });
      const m = new THREE.SkinnedMesh(geo, r.mat('#ffffff', 0, { ...SMOOTH, roughness: 0.55 })); m.castShadow = true; m.frustumCulled = false; root.add(m); root.updateWorldMatrix(true, true); m.bind(new THREE.Skeleton([arm, tip, new THREE.Bone(), new THREE.Bone()])); return { arm, tip, s };
    });

    // The powder that floats between his wings
    const dust = Array.from({ length: 13 }, (_, i) => ({ m: r.add(fly, new THREE.DodecahedronGeometry(0.02 + (i % 3) * 0.004, 0), i % 3 ? '#77717f' : '#8a5fa6', [], [], [1, 1, 1], 0.1, { flatShading: true, roughness: 0.8 }), i, x: Math.sin(i * 2.4) * 0.34, z: -0.12 + Math.cos(i * 1.7) * 0.2 }));

    let last = null, fold = 0, up = 0, tilt = 0, flap = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), sm = v => first ? 1 : 1 - Math.exp(-dt * v); last = k; if (!r.act) r.trick = null;
      const dive = a === 'lunge' ? 1 : 0, big = r.trick === 'nosedive' ? 1.25 : 0.35, rise = dive ? (p < 0.3 ? ease(p / 0.3) : p < 0.62 ? 1 - ease((p - 0.3) / 0.32) : 0) * big : 0;
      up += (rise - up) * sm(24); fold += ((dive && p > 0.24 && p < 0.7 ? 1 : a === 'faint' ? 0.5 : a === 'dodge' ? 0.4 : 0) - fold) * sm(16); tilt += ((dive ? (p < 0.24 ? -0.45 : p < 0.62 ? 0.75 : 0) : a === 'cast' ? (p < 0.38 ? -0.3 : 0.12) : a === 'hit' ? -0.35 * Math.sin(p * PI) : (r.pace || 0) * 0.25) - tilt) * sm(14);
      flap += dt * (5 + (a === 'cast' || a === 'aura' || a === 'win' ? 9 : 0) + lift * 6 + (dive && p < 0.24 ? 12 : 0)); const amp = 0.2 + (a === 'cast' || a === 'win' ? 0.16 : 0);
      fly.position.y = HUB[1] + up - Math.cos(flap) * 0.035; fly.rotation.set(tilt, 0, Math.sin(k * 1.1) * 0.04 + (r.trick === 'nosedive' && dive ? Math.sin(p * PI) * 0.35 : 0));
      wings.forEach(({ arm, tip, s }) => { arm.rotation.set(0, s * (fold * 1.05 + 0.08), s * ((0.84 + Math.sin(flap) * amp) * (1 - fold * 0.72)), 'YZX'); tip.rotation.set(0, s * fold * 0.3, s * (0.1 + Math.sin(flap - 0.9) * amp * 0.9) * (1 - fold)); });
      feet.forEach(({ j, s }, i) => { j.rotation.set(Math.sin(k * 2.1 + i) * 0.08 - fold * 0.3 + (dive && p > 0.5 ? 0.5 : 0), 0, s * lift * 0.1); });
      looks.forEach(({ p: q, s }) => { q.position.x = -s * r.look.x * 0.0 + s * 0.012 + Math.sin(k * 0.7) * 0.014; q.position.y = 0.012 + r.look.y * 0.012; });
      dust.forEach(({ m, i, x, z }) => { const u = (k * 0.16 + i * 0.077 * 3) % 1; m.position.set(x * (0.55 + u * 0.7) + Math.sin(k * 1.3 + i) * 0.03, 0.25 + u * 0.72, z); m.rotation.set(k + i, k * 0.7, 0); m.scale.setScalar(Math.max(0.001, Math.sin(u * PI) * (1 - fold) * 1.1)); });
    });
    r.float = true; r.weight = 0.8; r.core = 0.85; r.mouth.set(0, 0.8, 1.1); r.rear = V(0, 0.65, -0.55);
  },
  // A cat's paw without a cat, traced from the design sheet
  lapka(r) {
    const put = (parent, geo, ...at) => painted3(r, parent, geo, ...at), shade = (base, light, dark) => (x, y, z, up) => up > 0 ? mix(base, light, up) : mix(base, dark, -up), fur = shade('#ecdfc0', '#fbf3dc', '#c9b790'), pad = shade('#96594a', '#b47c6b', '#6a3a2e'), ink = '#28326e';
    const b = r.joint(r.body, 0, 0, 0), inside = flatShape(PAW.edge), heart = flatShape(PAW.heart);

    // One thick cushion with a rim around it, bent by two bones: the bumps on top curl like toes
    const curl = (x, y) => { const k = ease(span(y, 1, 1.5)), s = ease(span(x, -0.28, 0.14)); return [1 - k, k * (1 - s), k * s, 0]; }, box = [-0.95, 0, 0.94, 1.81], move = (f, z) => { const g = (x, y, q) => f(x, y, q - z); g.min = [f.min[0], f.min[1], f.min[2] + z]; g.max = [f.max[0], f.max[1], f.max[2] + z]; return g; };
    const cushion = move(slab((x, y) => inside(x, y) + 0.004, 0.307, 0.36, box), -0.034), whole = slab(inside, 0.134, 0.05, box), band = (x, y, z) => Math.max(whole(x, y, z), -inside(x, y) - 0.13); band.min = whole.min; band.max = whole.max;
    const bone = (parent, x, y) => { const j = new THREE.Bone(); j.position.set(x, y, 0); parent.add(j); return j; }, root = bone(b, 0, 0), bumps = [bone(root, -0.45, 1.08), bone(root, 0.4, 1.08)], spare = bone(root, 0, 0), all = [];
    const toe = (x, y, w, h, turn) => new THREE.SphereGeometry(1, 28, 18).scale(w, h, 0.105).rotateZ(turn).translate(x, y, 0.258);
    for (const [name, make, rough] of [['fur', () => sculpt(cushion, 0.036, fur, curl), 0.62], ['rim', () => sculpt(band, 0.031, pad, curl), 0.45], ['toes', () => { const g = tint(mergeGeometries(PAW.toes.map(t => toe(...t))), pad), p = g.attributes.position, id = [], w = []; for (let i = 0; i < p.count; i++) { id.push(0, 1, 2, 3); w.push(...curl(p.getX(i), p.getY(i))); } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(id, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); return g; }, 0.4]]) {
      const m = new THREE.SkinnedMesh(once('lapka-' + name, make), r.mat('#ffffff', 0, { flatShading: false, vertexColors: true, roughness: rough })); m.castShadow = true; m.frustumCulled = false; b.add(m); all.push(m);
    }
    b.updateWorldMatrix(true, true); all.forEach(m => m.bind(new THREE.Skeleton([root, ...bumps, spare])));

    // The heart-shaped pad with the crooked blue smile
    const FRONT = 0.362, face = r.joint(b, 0, 0, 0); r.add(face, once('lapka-heart', () => sculpt(move(slab(heart, 0.12, 0.115, [-0.42, 0.22, 0.39, 1]), FRONT - 0.12), 0.023, pad)), '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.42 });
    const eyes = [[-0.168, 0.74], [0.052, 0.677]].map(([x, y]) => { const j = r.joint(face, x, y, FRONT - 0.002), e = r.joint(j, 0, 0, 0, r.eyes); r.add(e, new THREE.SphereGeometry(0.041, 22, 16), ink, [], [], [0.95, 1.05, 0.5], 0, { flatShading: false, roughness: 0.18 }); return { j, x, y }; });
    const F = (open, wide, corner, skew = -0.35) => ({ open, wide, corner, skew }), smile = F(0, 1, 1.4), now = { ...smile }, say = lips(r, face, (x, y) => [-0.102 + 0.1 * Math.sin(Math.max(-1, Math.min(1, x / 0.1)) * PI / 2), 0.538 + y, FRONT - 0.004], 0.093, ink, { teeth: '#4a1812', dark: '#4a1812', tongue: '#e8806a', deep: 0.95, fat: 1.25 });

    // Claws, hidden in the rim: like every cat's paw, it only shows them when it scratches
    const claws = [[0, -0.52, 1.74, 0.1], [1, 0.27, 1.72, -0.04], [1, 0.74, 1.58, -0.62]].map(([i, x, y, turn]) => { const j = r.joint(bumps[i], x - bumps[i].position.x, y - 1.08, 0); j.rotation.z = turn; put(j, once('lapka-claw', () => tint(tube([[0, -0.02, -0.02], [0, 0.12, 0.0], [0, 0.23, 0.06], [0, 0.31, 0.15]], u => 0.062 * (1 - u) ** 0.75 + 0.004, 14, 14), (x, y) => mix('#f6efdc', '#8fbf3a', span(y, 0.1, 0.3))))); j.scale.setScalar(0.001); return j; });

    let last = null, out = 0, slap = 0, knead = 0, flat = 0;
    r.lips.push(() => {
      const k = r.now + r.phase, a = r.act?.name || r.mood, slot = ((Math.floor(k / 2.8) * 7) % 5 + 5) % 5; let f = last === null ? smile : [smile, F(0, 0.9, 1.1, -0.9), F(0.45, 1, 1.4), smile, F(0, 1.1, 1.6)][slot];
      if (a === 'cast') f = F(0.6, 0.7, 0.4); else if (a === 'aura' || a === 'win') f = F(0.75 + Math.sin(k * 11) * 0.2, 1.1, 1.5); else if (a === 'lunge' || a === 'roll') f = F(0.65, 1, 0.9); else if (a === 'hit' || a === 'crumble') f = F(0.55, 0.75, -1.2); else if (a === 'dodge') f = F(0.7, 0.5, 0); else if (a === 'faint') f = F(0, 0.8, -1.2);
      const q = r.quick ?? 1; for (const i in f) now[i] += (f[i] - now[i]) * q; say(now);
    });
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), sm = v => first ? 1 : 1 - Math.exp(-dt * v); last = k; r.quick = sm(a ? 20 : 9); if (!r.act) r.trick = null;
      const arc = Math.sin(p * PI), scratch = r.trick === 'venomclaws' && a === 'lunge', step = r.pace || 0;
      out += ((scratch && p > 0.04 && p < 0.85 ? 1 : 0) - out) * sm(16); claws.forEach(c => c.scale.setScalar(Math.max(0.001, out * 1.15)));
      slap += ((a === 'lunge' ? (p < 0.25 ? -0.35 : p < 0.7 ? 0.62 : 0) : a === 'cast' ? (p < 0.38 ? -0.22 : 0.26 * (1 - p)) : a === 'hit' ? -0.28 * arc : 0) - slap) * sm(15); // swings back, then slaps with the whole sole
      knead += ((a === 'aura' || a === 'win' ? 1 : 0) - knead) * sm(7); flat += ((a === 'faint' ? 0.16 * p : 0) - flat) * sm(8);
      const breath = Math.sin(k * 2.2) * 0.012, wob = a === 'hit' ? Math.sin(r.act.t * 28) * 0.07 * (1 - p) : 0, q = breath + wob + lift * Math.sin(k * 12) * 0.045 + flat + knead * Math.sin(k * 12) * 0.03;
      b.scale.set(1 + q, 1 - q * 1.25, 1 + q * 1.4); b.rotation.set(slap, 0, Math.sin(k * 1.3) * 0.022 + step * Math.sin(k * 11) * 0.09 + (scratch ? Math.sin(p * PI * 4) * 0.2 : 0));
      bumps.forEach((j, i) => { const s = i ? -1 : 1, idle = Math.max(0, Math.sin(k * 0.9 + i * 2.4) - 0.55) * 0.55; j.rotation.set(idle + knead * (0.22 + 0.32 * Math.sin(k * 9 + i * PI)) + out * 0.3 + Math.max(0, -slap) * -0.5 + Math.max(0, slap) * 0.3 + flat * 2.2, 0, s * (Math.sin(k * 1.7 + i) * 0.02 - lift * 0.05 - (a === 'dodge' ? 0.1 * arc : 0))); });
      eyes.forEach(({ j, x, y }) => { j.position.set(x + r.look.x * 0.022, y + r.look.y * 0.02, FRONT - 0.002); const v = a === 'dodge' || a === 'hit' ? 1.3 : 1; j.scale.setScalar(j.scale.x + (v - j.scale.x) * sm(14)); });
    });
    r.weight = 1; r.core = 0.95; r.mouth.set(-0.1, 0.6, 0.5); r.rear = V(0, 0.4, -0.4);
  },

  // A brown fire creature in a black mask, with a crown of bones, after a child's drawing and its design sheet. Eight flames burn on him.
  ogem(r) {
    const plain = [[], [], [1, 1, 1]], put = (parent, geo, ...at) => painted3(r, parent, geo, ...at), red = ['#d92a1c', '#ff7a1a', '#ffe060'], see = [0.82, 0.85, 1], shiny = { flatShading: false, vertexColors: true, roughness: 0.3 };
    const shade = (base, light, dark) => (x, y, z, up) => up > 0 ? mix(base, light, up) : mix(base, dark, -up), brown = shade('#8a5a2b', '#a9743d', '#5e3a1a'), black = shade('#25262b', '#43454d', '#121317'), ivory = shade('#f3efe2', '#fffdf6', '#bdb6a4'), plum = shade('#6b2c46', '#8d4260', '#46192c');
    const b = r.joint(r.body, 0, 0, 0), HIP = 0.56, trunk = r.joint(b, 0, HIP, 0); b.scale.setScalar(0.97);
    const flame = melt(0.05, egg([0, 0.1, 0], [0.078, 0.105, 0.07]), stick([0, 0.14, 0], 0.064, [0, 0.33, 0], 0.03), stick([0, 0.33, 0], 0.03, [0.008, 0.52, 0], 0.004)), fires = [], burn = (parent, x, y, z, size, turn = 0, crown = false) => { const j = r.joint(parent, x, y, z); j.rotation.z = turn; fires.push({ size, crown, now: size, live: blaze(r, j, 'ogem-flame', flame, 0.029, red, see) }); };

    // A round barrel of a chest, black trousers, short legs with big boots
    put(trunk, once('ogem-body', () => sculpt(melt(0.13, egg([0, 0.27, 0], [0.31, 0.2, 0.215]), egg([0, 0.1, 0.012], [0.235, 0.17, 0.19]), ...[-1, 1].map(s => egg([s * 0.23, 0.33, 0], [0.13, 0.115, 0.13])), stick([0, 0.38, 0], 0.095, [0, 0.47, 0], 0.085)), 0.034, brown)));
    put(b, once('ogem-hips', () => sculpt(melt(0.08, egg([0, 0.5, 0], [0.225, 0.115, 0.18]), ...[-1, 1].map(s => egg([s * 0.12, 0.43, 0], [0.115, 0.1, 0.13]))), 0.032, black)));
    const legs = [-1, 1].map(s => { const l = r.joint(b, s * 0.13, 0.43, 0, r.legs); put(l, once('ogem-leg', () => sculpt(stick([0, 0.02, 0], 0.1, [0, -0.3, 0], 0.082), 0.032, black))); const f = r.joint(l, 0, -0.3, 0); f.rotation.y = s * 0.55; put(f, once('ogem-boot', () => sculpt(melt(0.05, egg([0, -0.075, 0.075], [0.09, 0.062, 0.15]), stick([0, 0.04, 0], 0.092, [0, -0.05, 0], 0.088), egg([0, -0.1, 0.05], [0.095, 0.034, 0.155])), 0.026, black))); return f; });

    // The pole goes round his waist as a belt and sticks out on both sides, with a crossbar and a flame at each end
    const pole = r.joint(trunk, 0, 0.015, 0); put(pole, once('ogem-pole', () => sculpt(melt(0.03, ...[-1, 1].flatMap(s => [stick([s * 0.2, 0.01, 0], 0.036, [s * 0.52, -0.035, 0], 0.03), stick([s * 0.505, -0.15, 0], 0.031, [s * 0.545, 0.085, 0], 0.031)]), (() => { const f = (x, y, z) => { const d = Math.hypot(x / 0.24, z / 0.198), n = (d - 1) * 0.215; return Math.hypot(Math.max(0, Math.abs(n) - 0.012), Math.max(0, Math.abs(y) - 0.03)) - 0.016; }; f.min = [-0.29, -0.06, -0.25]; f.max = [0.29, 0.06, 0.25]; return f; })()), 0.024, plum)));
    for (const s of [-1, 1]) burn(pole, s * 0.545, -0.037, 0, 0.74, -s * 1.68);

    // Behind the arms two short stubs, each with a flame
    for (const s of [-1, 1]) { const j = r.joint(trunk, s * 0.2, 0.36, -0.07); j.scale.x = s; put(j, once('ogem-stub', () => sculpt(melt(0.05, stick([0, 0, 0], 0.062, [0.17, 0.12, 0], 0.036), egg([0.205, 0.15, 0], [0.066, 0.05, 0.055])), 0.024, brown))); burn(j, 0.21, 0.18, 0, 0.58); }
    // Long arms with open hands: four fingers and a thumb
    const SH = [0.29, 0.31, 0.02], EL = [0.27, -0.045, 0.02], HA = [0.49, 0.085, 0.05];
    [-1, 1].forEach((s, i) => {
      const m = v => [v[0] * s, v[1], v[2]], a = r.joint(trunk, ...m(SH), r.arms);
      put(a, once('ogem-arm' + i, () => tint(tube([[-0.05, 0.01, 0], [0.12, -0.03, 0.01], EL, [0.39, 0.005, 0.035], HA].map(m), u => 0.082 - 0.034 * u, 30, 14), brown)));
      const h = r.joint(a, ...m(HA)); h.rotation.z = -s * 0.85; const wave = r.joint(h, 0, 0, 0, r.hands); put(wave, once('ogem-hand' + i, () => sculpt(melt(0.022, egg([0, 0.05, 0], [0.066, 0.07, 0.036]), ...[[-0.05, 0.13, -0.085], [-0.018, 0.16, -0.03], [0.018, 0.16, 0.03], [0.05, 0.13, 0.085]].map(([x, y, e]) => stick([x, 0.09, 0], 0.022, [e, 0.06 + y, 0.012], 0.019)), stick([-0.045 * s, 0.03, 0.01], 0.023, [-0.115 * s, 0.085, 0.03], 0.019)), 0.018, brown)));
      r.limber(a, m(EL), m(HA), { out: s, hands: [h], idle: ['drawn', 'drawn', 'open', 'drawn', 'wave', 'drawn', 'hip'] });
    });

    // The mask: long, with two small corners. No mouth, so that the eyes have to say everything.
    const HEAD = 0.45, head = r.head = r.joint(trunk, 0, HEAD, 0.01), skull = melt(0.07, egg([0, 0.34, 0], [0.2, 0.2, 0.185]), egg([0, 0.17, 0.02], [0.165, 0.185, 0.165]), ...[-1, 1].map(s => stick([s * 0.125, 0.44, 0.01], 0.055, [s * 0.165, 0.565, 0.01], 0.012)));
    put(head, once('ogem-head', () => sculpt(skull, 0.027, black)));
    const eyes = [-1, 1].map(s => { const p = skin(skull, [0, 0.36, 0], [s * 0.5, 0.0, 1]), j = r.joint(head, p[0], p[1], p[2] - 0.025); j.rotation.y = s * 0.35; r.livelyEye(j, 0, 0, 0, 0.058, [], '#2c2d33', 0, -s * 0.3, '#fbfaf5', 0.44, { pupil: '#6b6e75' }); return j; });

    // The crown: one long bone across, two more rising from it, the plate with the jewel, and beads
    const crown = r.joint(head, 0, 0.6, 0), long = (p, e, t) => { const d = V(...e).sub(V(...p)).normalize(), n = V(-d.y, d.x, 0).multiplyScalar(t * 0.95); return [stick(p, t, e, t), egg([e[0] + n.x, e[1] + n.y, 0], [t * 1.35, t * 1.35, t * 1.3]), egg([e[0] - n.x, e[1] - n.y, 0], [t * 1.35, t * 1.35, t * 1.3])]; };
    put(crown, once('ogem-crown', () => sculpt(melt(0.035, ...[-1, 1].flatMap(s => [...long([0, 0, 0], [s * 0.54, 0, 0], 0.05), ...long([s * 0.13, 0.02, -0.01], [s * 0.34, 0.42, 0], 0.043)])), 0.027, ivory)));
    for (const s of [-1, 1]) { burn(crown, s * 0.555, 0.075, 0, 0.98, 0, true); burn(crown, s * 0.365, 0.475, 0, 0.94, -s * 0.05, true); }
    put(crown, once('ogem-plate', () => sculpt(melt(0.02, egg([0, 0.275, -0.005], [0.15, 0.25, 0.045]), egg([0, 0.05, 0], [0.09, 0.05, 0.05])), 0.026, ivory)));
    // The jewel is cut into eight fields, blue and green in turns, around a red stone
    const jewel = r.joint(crown, 0, 0.285, 0.03); r.add(jewel, once('ogem-jewel', () => { const pos = [], col = [], c = new THREE.Color(), at = i => { const a = i / 8 * PI * 2; return [Math.sin(a) * 0.093, Math.cos(a) * 0.168, 0]; }, mid = i => { const a = i / 8 * PI * 2; return [Math.sin(a) * 0.045, Math.cos(a) * 0.08, 0.045]; }; for (let i = 0; i < 8; i++) { const tone = i % 2 ? '#2f5fc0' : '#1f8f7a', lit = i % 2 ? '#4c82e0' : '#35b394'; for (const [list, t] of [[[at(i), mid(i), mid(i + 1)], tone], [[at(i), mid(i + 1), at(i + 1)], tone], [[mid(i), [0, 0, 0.05], mid(i + 1)], lit]]) for (const p of list) { pos.push(...p); c.set(t); col.push(c.r, c.g, c.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }), '#ffffff', ...plain, 0, { ...shiny, flatShading: true, roughness: 0.15 });
    const stone = r.add(jewel, new THREE.SphereGeometry(0.026, 18, 12), '#e02a22', [0, 0, 0.05], [], [1, 1.15, 0.6], 0.5, { flatShading: false, roughness: 0.2 });
    r.add(crown, once('ogem-ball', () => new THREE.SphereGeometry(0.062, 24, 16)), '#6f9c5a', [0, 0.575, 0], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.45 });
    const bead = once('ogem-bead', () => new THREE.SphereGeometry(0.034, 12, 8)), chains = [-1, 1].map(s => ({ s, list: Array.from({ length: 12 }, () => r.add(crown, bead, '#d8232a', ...plain, 0, { flatShading: false, roughness: 0.3 })) }));

    let last = null, glow = 0, swing = 0, speed = 0, was = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, first = last === null, dt = first ? 0 : Math.max(0, Math.min(0.1, k - last)), sm = v => first ? 1 : 1 - Math.exp(-dt * v); last = k; if (!r.act) r.trick = null;
      const step = r.pace || a === 'lunge' ? Math.sin(k * 15) * 0.09 : 0, sway = Math.sin(k * 1.5) * 0.05; trunk.position.y = HIP + Math.abs(Math.sin(k * 1.5)) * 0.014; trunk.rotation.set(a === 'lunge' ? Math.sin(p * PI) * 0.22 : 0, step + Math.sin(k * 0.8) * 0.06, sway); legs.forEach((f, i) => { f.rotation.x = Math.max(0, Math.sin(k * 1.5 + i * PI)) * 0.05; });
      // The heavy crown tips over a little later than the head; the beads swing on
      const tipsy = -sway * 1.6 + Math.sin(k * 1.5 - 0.9) * 0.05 + (a === 'hit' ? Math.sin(p * 24) * 0.2 * (1 - p) : a === 'win' ? Math.sin(r.act.t * 9) * 0.12 : 0); crown.rotation.set(a === 'cast' ? Math.sin(p * PI) * 0.12 : 0, 0, tipsy); crown.position.y = 0.6 + (a === 'hit' ? Math.sin(p * PI) * 0.09 : a === 'win' ? Math.abs(Math.sin(r.act.t * 4.6 - 0.6)) * 0.07 : 0);
      const drive = (tipsy - was) / Math.max(dt, 0.008); was = tipsy; speed += (-swing * 60 - speed * 3.5 - drive * 3) * dt; swing = first ? 0 : Math.max(-0.7, Math.min(0.7, swing + speed * dt));
      for (const { s, list } of chains) { const A = [s * 0.5, -0.085, 0.03], B = [s * 0.2, -0.13, 0.05]; list.forEach((m, i) => { const n = 2 * i / (list.length - 1) - 1, u = 0.5 + 0.5 * Math.sign(n) * Math.abs(n) ** 0.72, drop = 4 * u * (1 - u) * 0.23; m.position.set(A[0] + (B[0] - A[0]) * u + Math.sin(swing + Math.sin(k * 1.9 + s) * 0.1) * drop, A[1] + (B[1] - A[1]) * u - drop * Math.cos(swing) + lift * Math.sin(k * 20 + i) * 0.012, A[2] + (B[2] - A[2]) * u + Math.sin(k * 1.6 + s) * drop * 0.12); }); }
      // Eyes: narrow when he attacks, wide when he is surprised; the jewel lights up before a ray
      const big = a === 'dodge' || a === 'hit' ? 1.3 : a === 'aura' || a === 'win' ? 1.18 : 1; eyes.forEach((j, i) => { const v = j.scale.x + (big + Math.max(0, Math.sin(k * 0.9 + i * 2.6)) * 0.06 - j.scale.x) * sm(14); j.scale.set(v, v, 1); });
      glow += ((a === 'cast' ? 1 : 0) - glow) * sm(12); const g = 1 + glow * (0.18 + Math.sin(k * 30) * 0.05) + Math.sin(k * 2.4) * 0.015; jewel.scale.set(g, g, 1 + glow * 0.5); stone.scale.setScalar(1 + glow * 0.9);
      fires.forEach((e, i) => { const want = e.size * (1 + lift * (e.crown ? 0.3 : 0.45) + (a === 'aura' ? 0.2 : 0)) * (a === 'faint' ? 1 - 0.75 * p : a === 'hit' ? 0.7 : 1); e.now += (want - e.now) * sm(10); e.live(k + i * 1.37, e.now); });
    });
    r.weight = 1.2; r.core = 0.95; r.mouth.set(0, 1.86, 0.3); r.rear = V(0, 0.55, -0.35);
  },

  // ---- Moro, Ormo and Romo (the helpers are above the builders) ----
  moro(r) {
    const soft = { flatShading: false, roughness: 0.4 };
    const round = melt(0.28, egg([0, 0.48, 0], [0.58, 0.5, 0.5]), egg([-0.02, 0.72, 0], [0.43, 0.4, 0.39])), body = (x, y, z) => { const a = round(x, y, z), b = 0.002 - y, h = Math.max(0.09 - Math.abs(a - b), 0) / 0.09; return Math.max(a, b) + h * h * 0.0225; };
    body.min = round.min; body.max = round.max;
    const b = r.joint(r.body, 0, 0, 0);
    r.add(b, once('moro-body', () => sculpt(body, 0.04, (x, y, z, up) => up > 0 ? mix(POND.clay, '#687a3a', up * 0.7) : mix(POND.clay, '#414e24', -up))), '#ffffff', [], [], [1, 1, 1], 0, CLAY);
    // The white patch as it is drawn: two rounds joined like a bean, with one eye in each
    const A = [0.085, 0.66], B = [-0.075, 0.43], flat = stick([A[0], A[1], 0], 0.068, [B[0], B[1], 0], 0.068);
    const bean = (x, y, z) => Math.max(body(x, y, z) - 0.017, Math.min(Math.hypot(x - A[0], y - A[1]) - 0.125, Math.hypot(x - B[0], y - B[1]) - 0.125, flat(x, y, 0)), 0.12 - z);
    bean.min = [-0.22, 0.29, 0.12]; bean.max = [0.23, 0.8, 0.6];
    r.add(b, once('moro-patch', () => sculpt(bean, 0.015, () => POND.cream)), '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.5 });
    const eyes = [[A[0] + 0.012, A[1] - 0.012], [B[0] - 0.012, B[1] + 0.008]].map(([x, y]) => { const j = r.joint(b, x, y, skin(body, [x, y, 0], [0, 0, 1])[2] + 0.016), e = r.joint(j, 0, 0, 0, r.eyes); r.add(e, new THREE.SphereGeometry(0.036, 20, 14), POND.ink, [], [], [1, 1, 0.55], 0, soft); r.add(e, new THREE.SphereGeometry(0.01, 10, 8), '#ffffff', [-0.01, 0.014, 0.018], [], [1, 1, 0.5], 0.8, soft); return { j, x, y }; });
    const fin = r.joint(b, 0.5, 0.66, 0);
    [[[0.69, 0.79], 0.05], [[0.73, 0.66], 0.054], [[0.66, 0.53], 0.048]].forEach(([[x, y], w], i) => r.add(fin, once('moro-fin' + i, () => tube([[-0.04, 0, 0], [(x - 0.45) * 0.55, (y - 0.66) * 0.45, 0], [x - 0.45, y - 0.66, 0]], u => w * (1 - 0.45 * u) * blunt(u, 0.8), 18, 12)), POND.clay, [], [], [1, 1, 1], 0, soft));
    const locks = [[[-0.37, 0.72, 0.04], [-0.51, 0.98, 0.05], [-0.42, 1.2, 0.06], [-0.44, 1.43, 0.05], [-0.53, 1.66, 0.04]],
      [[-0.24, 0.93, 0.12], [-0.2, 1.18, 0.13], [-0.33, 1.42, 0.12], [-0.36, 1.63, 0.1], [-0.3, 1.84, 0.1]],
      [[-0.1, 1.0, -0.13], [-0.07, 1.22, -0.14], [-0.16, 1.43, -0.14], [-0.12, 1.69, -0.13]],
      [[0.11, 0.98, 0.02], [0.15, 1.27, 0.02], [0.05, 1.52, 0.01], [0.02, 1.76, 0], [0.09, 1.98, 0]]].map((p, i) => strand(r, b, 'moro-lock' + i, p, tentacle(i % 3 ? 0.062 : 0.066), POND.blue));
    sway(r, locks);
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, wob = a === 'hit' || a === 'lunge' ? Math.sin(p * 24) * (1 - p) * 0.07 : Math.sin(k * 2.4) * 0.012 + lift * Math.sin(k * 9) * 0.04;
      b.scale.set(1 + wob, 1 - wob, 1 + wob); fin.rotation.z = Math.sin(k * 3.1) * 0.12 * (1 + lift * 2); fin.rotation.y = Math.sin(k * 2.3) * 0.18;
      eyes.forEach(({ j, x, y }) => { j.position.x = x + Math.sin(k * 0.7) * 0.012; j.position.y = y + Math.sin(k * 1.1) * 0.008 + lift * 0.008; j.scale.setScalar(a === 'hit' || a === 'faint' ? 0.65 : a === 'win' || a === 'aura' ? 1.25 : 1); });
    });
    r.weight = 0.8; r.mouth.set(0, 0.6, 0.6);
  },

  ormo(r) {
    const soft = { flatShading: false, roughness: 0.4 }, shade = (x, y, z, up) => up > 0 ? mix(POND.green, '#66b365', up * 0.7) : mix(POND.green, '#3f8446', -up);
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, TOY);
    put(r.body, once('ormo-belly', () => sculpt(egg([0, 0.38, 0], [0.2, 0.2, 0.18]), 0.028, (x, y, z, up) => mix(shade(x, y, z, up), POND.pale, z > 0.04 ? (1.05 - Math.hypot(x / 0.135, (y - 0.38) / 0.14)) / 0.1 : 0))));
    const foot = once('ormo-foot', () => flipper(4, 0.2)), leg = [-1, 1].map(s => once('ormo-leg' + s, () => tint(tube([[0, 0.04, 0], [s * 0.035, -0.11, 0], [s * 0.075, -0.25, 0]], () => 0.052, 12, 14), () => POND.green)));
    [-1, 1].forEach((s, i) => { const l = r.joint(r.mount, s * 0.11, 0.3, 0, r.legs); put(l, leg[i]); put(l, foot, [s * 0.08, -0.25, 0.01], [0, s * 0.85, 0]); });
    const head = r.head = r.joint(r.body, 0, 0.53, 0), skull = egg([0, 0.26, 0], [0.32, 0.275, 0.285]);
    put(head, once('ormo-head', () => sculpt(skull, 0.033, shade)));
    const on = (x, y, out = 0) => { const p = skin(skull, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    for (const s of [-1, 1]) { const e = r.joint(head, ...on(s * 0.12, 0.275, -0.022)); e.scale.set(1, 1.4, 0.8); e.rotation.y = s * 0.2; r.livelyEye(e, 0, 0, 0, 0.056, [], '#4f9a52', 0, -s * 0.16, '#fdfaf2', 0.5); }
    for (const s of [-1, 1]) r.add(head, new THREE.SphereGeometry(0.009, 8, 6), '#2f6635', on(s * 0.03, 0.16, -0.002), [], [1, 1, 0.6], 0, soft);
    r.lips.push(lips(r, head, (x, y) => on(x, 0.105 + y, -0.004), 0.085, '#2f6635', { teeth: '#f6f3e6', fat: 0.5, deep: 0.8 }));
    const hat = r.joint(head, 0, 0.4, 0);
    r.add(hat, once('ormo-cap', () => spun([[0, 0.04, 0, 0], [0, 0.03, 0.36, 0.34], [0, -0.005, 0.47, 0.45], [0, 0.015, 0.5, 0.475], [0, 0.05, 0.48, 0.455], [0, 0.1, 0.4, 0.38], [0, 0.19, 0.31, 0.29], [0, 0.28, 0.2, 0.19], [0, 0.34, 0.095, 0.09], [0, 0.357, 0, 0]], 36, 48, (x, y) => mix('#5d6c2d', '#77883f', y / 0.35))), '#ffffff', [], [], [1, 1, 1], 0, TOY);
    const locks = [strand(r, hat, 'ormo-leaf', [[0, 0.3, 0], [-0.01, 0.48, 0], [0.04, 0.66, 0], [0.11, 0.85, 0], [0.1, 1.0, 0]], leafy(0.1, 0.28), POND.olive, 0.42),
      ...[[[-0.27, 0.2, 0], [-0.34, 0.39, 0], [-0.25, 0.61, 0], [-0.17, 0.82, 0], [-0.21, 1.05, 0]], [[0.27, 0.2, 0], [0.24, 0.4, 0], [0.33, 0.59, 0], [0.41, 0.74, 0], [0.38, 0.93, 0]],
        [[-0.3, 0.06, 0.02], [-0.38, -0.08, 0.04], [-0.34, -0.2, 0.05], [-0.39, -0.3, 0.04]], [[0.3, 0.06, 0.02], [0.37, -0.1, 0.04], [0.34, -0.24, 0.05], [0.42, -0.37, 0.04], [0.39, -0.5, 0.04]]].map((p, i) => strand(r, hat, 'ormo-lock' + i, p, tentacle(0.046), POND.blue))];
    sway(r, locks);
    r.weight = 0.85; r.mouth.set(0, 0.68, 0.4);
  },

  romo(r) {
    const soft = { flatShading: false, roughness: 0.4 }, shade = (x, y, z, up) => up > 0 ? mix(POND.green, '#66b365', up * 0.7) : mix(POND.green, '#3f8446', -up);
    const put = (parent, geo, ...at) => r.add(parent, geo, '#ffffff', at[0], at[1], at[2], 0, TOY);
    // Belly and chest are two round parts with a crease between them; the head is the third
    put(r.body, once('romo-body', () => sculpt(melt(0.035, egg([0, 0.53, 0], [0.235, 0.205, 0.22]), egg([0, 0.81, 0], [0.205, 0.17, 0.185])), 0.026, shade)));
    const foot = once('romo-foot', () => flipper(4, 0.24)), leg = [-1, 1].map(s => once('romo-leg' + s, () => tint(tube([[0, 0.05, 0], [s * 0.04, -0.16, 0], [s * 0.07, -0.36, 0]], () => 0.062, 14, 14), () => POND.green)));
    [-1, 1].forEach((s, i) => { const l = r.joint(r.mount, s * 0.13, 0.43, 0, r.legs); put(l, leg[i]); put(l, foot, [s * 0.08, -0.375, 0.01], [0, s * 0.75, 0], [1.05, 1.1, 1.05]); });
    const head = r.head = r.joint(r.body, 0, 0.94, 0), skull = egg([0, 0.19, 0], [0.305, 0.235, 0.28]);
    put(head, once('romo-head', () => sculpt(skull, 0.03, shade)));
    const on = (x, y, out = 0) => { const p = skin(skull, [x, y, 0], [0, 0, 1]); return [x, y, p[2] + out]; };
    // Slanted white almond eyes without pupils, as drawn
    const almond = once('romo-eye', () => { const g = new THREE.SphereGeometry(1, 32, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - 0.42 * p.getX(i) ** 2)); g.scale(0.08, 0.042, 0.022); g.computeVertexNormals(); return g; });
    const eyes = [-1, 1].map(s => { const j = r.joint(head, ...on(s * 0.128, 0.222, -0.006)); j.rotation.set(-0.08, s * 0.48, s * 0.38, 'YXZ'); const e = r.joint(j, 0, 0, 0, r.eyes); r.add(e, almond, '#fdfaf2', [], [], [1, 1, 1], 0.2, { flatShading: false, roughness: 0.25 }); return { j, s }; });
    r.add(head, new THREE.ConeGeometry(0.036, 0.072, 3), '#56632a', on(0, 0.145, 0.006), [-0.15, 0, 0], [1, 1, 0.6], 0, soft);
    r.lips.push(lips(r, head, (x, y) => on(x, 0.075 + y, -0.004), 0.1, '#2f6635', { teeth: '#f6f3e6', fat: 0.55, deep: 0.8 }));
    const hat = r.joint(head, 0, 0.3, 0);
    r.add(hat, once('romo-cap', () => spun([[0, 0.012, 0, 0], [0, 0.01, 0.33, 0.32], [0, 0.002, 0.385, 0.375], [0, 0.028, 0.392, 0.382], [0, 0.058, 0.355, 0.345], [0, 0.07, 0.29, 0.285], [0, 0.15, 0.265, 0.26], [0, 0.215, 0.19, 0.185], [0, 0.255, 0.09, 0.09], [0, 0.268, 0, 0]], 36, 48, (x, y) => mix('#5d6c2d', '#77883f', y / 0.26))), '#ffffff', [], [], [1, 1, 1], 0, TOY);
    const locks = [...[[[0, 0.22, 0], [0.012, 0.41, 0], [-0.008, 0.6, 0], [0, 0.77, 0]], ...[-1, 1].map(s => [[s * 0.11, 0.2, 0], [s * 0.13, 0.38, 0], [s * 0.19, 0.53, 0], [s * 0.3, 0.63, 0]])].map((p, i) => strand(r, hat, 'romo-lock' + i, p, tentacle(0.052), POND.blue)),
      ...[-1, 1].map(s => strand(r, hat, 'romo-leaf' + s, [[s * 0.21, 0.11, -0.01], [s * 0.3, 0.24, -0.01], [s * 0.37, 0.38, -0.01], [s * 0.47, 0.48, -0.01]], leafy(0.08), POND.olive, 0.42))];
    sway(r, locks);
    const hands = once('romo-hand', () => sculpt(melt(0.022, egg([0, 0, 0], [0.066, 0.062, 0.04]), ...[-2, -1, 0, 1, 2].map(i => stick([0, 0, 0], 0.028, [Math.sin(i * 0.52) * 0.15, -Math.cos(i * 0.52) * 0.15, 0], 0.023))), 0.014, () => POND.teal));
    [-1, 1].forEach(s => {
      const a = r.joint(r.body, s * 0.185, 0.87, 0, r.arms), E = [s * 0.13, -0.12, 0], H = [s * 0.21, -0.25, 0.03];
      a.userData = { rest: 0, swing: 0.05 };
      put(a, once('romo-arm' + s, () => tint(tube([[-s * 0.04, 0.02, 0], E, H], () => 0.05, 18, 14), () => POND.green)));
      const h = r.joint(a, ...H), wave = r.joint(h, 0, 0, 0, r.hands); put(wave, hands, [s * 0.02, -0.035, 0], [0, 0, s * 0.6]);
      r.limber(a, E, H, { out: s, hands: [h], idle: ['drawn', 'drawn', 'down', 'wave', 'open', 'hip'] });
    });
    r.ticks.push(() => { const f = r.face; if (f) eyes.forEach(({ j, s }) => { j.rotation.z = s * (0.38 + (f.cross - 0.45) * 0.16); j.scale.y = 1 + f.up * 0.18; }); });
    r.weight = 1.05; r.mouth.set(0, 1.04, 0.42);
  },

  // ---- Two Moki made of a real breakfast, after design sheets made from photos: sniadanko and, grown up, breakfast. The helpers are above the builders ----
  sniadanko(r) {
    const b = toast(r, 'sniadanko'), Z = 0.19;
    const eyes = [-1, 1].map(s => eggEye(r, b, 'sniadanko', [s * 0.222, 1.46, Z], s * -0.05, 0.195, 0.28, 0.13, [0, -0.01]));
    const mouth = pickleMouth(r, b, 'sniadanko', { at: [0.01, 0.83, Z], R: 0.305, smile: 0.9 });
    cutleryArms(r, 'sniadanko', 0.06); toastLegs(r, 'sniadanko', 0.08);
    breakfastLife(r, b, eyes, mouth);
    r.weight = 0.9; r.mouth.set(0, 0.85, 0.5);
  },
  breakfast(r) {
    const b = toast(r, 'breakfast'), Z = 0.19;
    const eyes = [-1, 1].map(s => eggEye(r, b, 'breakfast', [s * 0.232, 1.565, Z], s * -0.11 + 0.03, 0.215, 0.285, 0.135, [-s * 0.01, -0.06]));
    const mouth = pickleMouth(r, b, 'breakfast', { at: [-0.03, 0.79, Z], R: 0.325, roll: -0.62, base: 0.95, hinge: true });
    // The nose: a blob of mayonnaise whose tip hangs down over the mouth
    const nose = r.joint(b, 0.03, 1.27, Z + 0.06);
    r.add(nose, once('breakfast-mayo', () => sculpt(melt(0.09, egg([0, -0.12, 0.05], [0.19, 0.125, 0.13]), egg([-0.12, -0.03, 0.05], [0.09, 0.07, 0.08]), egg([0.05, 0.03, 0.06], [0.1, 0.08, 0.09]), egg([0.14, -0.08, 0.05], [0.09, 0.08, 0.08]), rope([[0.03, -0.2, 0.08], [0.06, -0.29, 0.1], [0.11, -0.37, 0.1], [0.17, -0.43, 0.09]], u => 0.1 * (1 - u) ** 0.8 + 0.014, 24)), 0.024, (x, y, z, up) => up > 0 ? mix('#f7ecd2', '#fffaf0', up) : mix('#f7ecd2', '#dcc59c', -up * 0.8))), '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.2 });
    // Hair: strings of smoked cheese. Every string is [where it starts, the points it runs through from there]
    const hair = [
      [[-0.2, 1.93, 0.1], [[0.2, 0.17, 0.05], [0.42, 0.3, 0.05], [0.66, 0.47, 0.02]]],
      [[0.0, 1.98, 0.06], [[0.2, 0.06, 0.05], [0.37, 0.11, 0.03], [0.53, 0.24, 0]]],
      [[-0.1, 1.9, 0.14], [[-0.03, 0.15, 0.05], [-0.1, 0.28, 0.03], [-0.23, 0.3, 0], [-0.34, 0.22, 0]]],
      [[0.05, 1.98, 0.0], [[-0.25, 0.05, 0.04], [-0.48, 0.03, 0.05], [-0.72, 0.06, 0.03]]],
      [[-0.1, 1.97, 0.1], [[-0.25, 0.0, 0.08], [-0.45, -0.15, 0.1], [-0.52, -0.42, 0.11], [-0.46, -0.72, 0.13]]],
      [[0.08, 1.98, 0.05], [[0.25, 0.03, 0.05], [0.44, -0.07, 0.07], [0.54, -0.25, 0.08], [0.58, -0.46, 0.06]]],
      [[0.05, 1.98, 0.08], [[-0.12, 0.05, 0.13], [-0.3, -0.05, 0.2], [-0.42, -0.2, 0.16]]],
      [[-0.05, 1.98, -0.05], [[-0.08, 0.04, -0.13], [-0.13, -0.15, -0.2], [-0.12, -0.35, -0.19], [-0.18, -0.57, -0.18]]],
      [[0.12, 1.96, -0.05], [[0.12, 0.03, -0.12], [0.22, -0.12, -0.19], [0.27, -0.42, -0.17]]],
    ].map(([at, run], i) => {
      const j = r.joint(b, ...at); r.add(j, once('breakfast-hair' + i, () => tint(tube([[0, -0.03, 0], ...run], u => 0.035 * (1 + 0.12 * Math.sin(u * 19 + i)) * blunt(u, 0.96), 24, 8), (x, y, z, up) => mix(mix('#e0a63f', '#f7d272', 0.5 + up * 0.5), '#b9772a', span(Math.hypot(x, y, z) / Math.hypot(...run.at(-1)), 0.86, 1) * 0.6))), '#ffffff', [], [], [1, 1, 1], 0, { flatShading: false, vertexColors: true, roughness: 0.42 });
      j.userData = { up: run.at(-1)[1] < 0 ? 1 : 0, side: Math.sign(run.at(-1)[0]) || 1 }; return j;
    });
    cutleryArms(r, 'breakfast', 0.074, { reach: 0.13, big: 1.22, lean: 0.2 }); toastLegs(r, 'breakfast', 0.1);
    breakfastLife(r, b, eyes, mouth);
    let wild = 0;
    r.ticks.push((k, lift) => {
      const a = r.act?.name, p = r.act ? Math.min(1, r.act.t / r.act.dur) : 0, goal = a === 'cast' || a === 'aura' ? 1 : a === 'hit' || a === 'win' ? 0.6 : lift * 0.5; wild += (goal - wild) * 0.14;
      // The hair sways, and stands on end when he uses the power of his mind
      hair.forEach((j, i) => { j.rotation.set(Math.sin(k * 1.7 + i * 1.3) * 0.05 + Math.sin(k * 19 + i * 2) * 0.05 * wild, 0, Math.sin(k * 1.4 + i * 2.1) * 0.035 + Math.sin(k * 23 + i) * 0.03 * wild); if (j.userData.up) { const v = 1 - wild * 1.7; j.scale.y = Math.abs(v) < 0.05 ? 0.05 : v; } }); // the hanging strings swing up, never sideways into the cutlery
      const jelly = a === 'hit' || a === 'lunge' ? Math.sin(p * 30) * (1 - p) * 0.12 : Math.sin(k * 2.6) * 0.015; nose.scale.set(1 + jelly, 1 - jelly, 1 + jelly); nose.rotation.z = Math.sin(k * 1.9) * 0.05 + jelly;
    });
    r.weight = 1; r.mouth.set(0, 0.85, 0.5);
  },
};

const loader = new GLTFLoader();

/** Swaps in a GLB file: scaled to 2 units tall, feet on the ground. Uses clips named idle, attack, cast, hit, faint, win if present. */
export async function useGLB(rig, url) {
  const g = await loader.loadAsync(url), obj = g.scene;
  const size = new THREE.Box3().setFromObject(obj), h = size.max.y - size.min.y || 1;
  obj.scale.multiplyScalar(2 / h); obj.position.y = -size.min.y * 2 / h;
  for (const l of ['legs', 'arms', 'hands', 'wings', 'brows', 'jaws', 'mouths', 'lips', 'ticks', 'tail', 'eyes', 'spin']) rig[l] = [];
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
  builders[cid](r); here.add(cid);
  r.root.scale.setScalar(MOKI[cid].size || 1);
  if (MOKI[cid].paint) repaint(r, MOKI[cid].paint);
  if (MOKI[cid].glb) useGLB(r, MOKI[cid].glb).catch(e => console.warn('Could not load 3D model for', cid, e));
  return r;
}

// ---------- stored shapes and pictures (img/moki/, made by tools/moki-files/make.mjs) ----------
// They are only used while they fit the code and the colours of the Mok. Without them everything is made from the code, which gives the same but takes longer.
const keys = {}, shapeKey = cid => keys[cid] ??= hash(builders[cid]), here = new Set(), coming = {};
const isStored = cid => STORED[cid]?.[0] === shapeKey(cid);
/** The address of the small picture of a Mok, or null when there is none that fits. */
export const pictureOf = cid => (isStored(cid) && STORED[cid][1] === paintKey(MOKI[cid].paint) ? `img/moki/${cid}.webp?v=${SOURCE}-${STORED[cid][1]}` : null);
/** Can this Mok be made right away? */
export const isHere = cid => here.has(cid) || !isStored(cid);
/** A fingerprint of the code that makes a Mok: it changes whenever that code changes. */
export const codeKey = cid => shapeKey(cid);
const load = cid => coming[cid] ??= isHere(cid) ? Promise.resolve() : readShapes(new URL(`../img/moki/${cid}.bin?v=${SOURCE}`, import.meta.url))
  .then(shapes => { for (const name in shapes) made[name] ??= shapes[name]; }, e => console.warn('Made from the code instead:', cid, e.message)).then(() => { here.add(cid); });
/** Fetches the shapes of these Moki. Never fails and never waits longer than `most` ms: what is missing then is made from the code. */
export const preload = (ids, most = 4000) => Promise.race([Promise.all(ids.map(load)), new Promise(ok => setTimeout(ok, most))]);
/** Fetches Moki one after the other in the background, so that they are there before anybody asks. */
export async function preloadQuietly(ids) { for (const id of ids) if (!isHere(id)) { await load(id); await new Promise(ok => setTimeout(ok, 20)); } }
/** For the tool that makes the files: the packed shapes of a Mok and the fingerprint of its code. */
export function packMok(cid) { used = new Set(); builders[cid](new Rig(cid)); const names = [...used].sort(); used = null; return { key: shapeKey(cid), bytes: pack(Object.fromEntries(names.map(n => [n, made[n]]))) }; }
