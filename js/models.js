// The Moki: low-poly bodies built from simple shapes, and the code that makes them move.
// Every Mok faces +z in its own space and is roughly 2 units tall.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOKI } from './data.js';
import { repaint } from './paint.js';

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
/** Sculpted parts are made once and then reused, because they take a moment on a phone. */
const made = {}, once = (name, make) => { if (!made[name]) { made[name] = make(); for (const g of [made[name]].flat()) g.name = name; } return made[name]; }; // the name also finds the part in js/parts.js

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

/** A mouth that changes shape: two lips, with teeth and a tongue behind them. on(x, y) gives a point of the face, half is half its width. Returns a function that takes the mood. */
function lips(r, parent, on, half, color, { teeth = '#ffffff', gap = 0, tongue = '#ef7f8d', deep = 1, fat = 1 } = {}) {
  const N = 28, M = 6, S = 8, L = N * 2, inside = new THREE.BufferGeometry(), rim = new THREE.BufferGeometry(), a = new Float32Array((N + 1) * (M + 1) * 3), b = new Float32Array(L * S * 3), col = [], ti = [], tr = [], c = new THREE.Color();
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const x = i / N * 2 - 1; c.set(j < (gap ? 3 : 2) && Math.abs(x) < 0.86 && Math.abs(x) >= gap ? teeth : j > (gap ? 2 : 3) && Math.abs(x) < 0.55 ? tongue : '#3a0d16'); col.push(c.r, c.g, c.b);
    if (i < N && j < M) { const o = i * (M + 1) + j, q = o + M + 1; ti.push(o, o + 1, q + 1, o, q + 1, q); }
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) { const o = i * S + j, p = i * S + (j + 1) % S, q = (i + 1) % L * S + j, w = (i + 1) % L * S + (j + 1) % S; tr.push(o, p, w, o, w, q); }
  inside.setIndex(ti); inside.setAttribute('position', new THREE.BufferAttribute(a, 3)); inside.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  rim.setIndex(tr); rim.setAttribute('position', new THREE.BufferAttribute(b, 3));
  for (const [g, tone, extra] of [[inside, '#ffffff', { vertexColors: true }], [rim, color, {}]]) r.add(parent, g, tone, [], [], [1, 1, 1], 0, { flatShading: false, roughness: 0.45, ...extra }).frustumCulled = false;
  return f => {
    const w = half * f.wide, edge = (x, up) => { const h = f.open * 0.13 * deep * Math.max(0, 1 - x * x) ** 0.55, y = f.corner * 0.085 * (x * x - 0.4) + f.skew * 0.035 * x; return [w * x, y + (up ? h * 0.5 : -h * 1.3)]; };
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
  faint: { cross: -2.1, up: 0.2, open: 0.15, corner: -1.1, skew: 0, wide: 0.6 }, dodge: { cross: -1.1, up: 1.3, open: 0.6, corner: 0, skew: 0, wide: 0.4 }, aura: { cross: -0.7, up: 1.1, open: 0.6, corner: 1, skew: 0, wide: 1 }, win: { cross: -0.9, up: 1.2, open: 0.6, corner: 1.2, skew: 0, wide: 1.05 },
};

// --- Helpers for the horses (kelan, deneliks), the brick tower (karan) and the dough Moki (komet, kotem) ---
/** Cuts one shape with another; soft rounds the edge. */
const carve = (soft, a, b) => { const f = (x, y, z) => { const p = a(x, y, z), q = b(x, y, z), h = Math.max(soft - Math.abs(p - q), 0) / soft; return Math.max(p, q) + h * h * soft / 4; }; f.min = a.min; f.max = a.max; return f; };
/** A box that gets narrower upwards: hx and hz are [bottom, top] half widths, hy half the height, round its edges. */
const wedge = ([cx, cy, cz], hx, hz, hy, round) => {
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
    const j = r.joint(r.body, s * arm[0], arm[1], arm[2], r.arms); j.userData = { rest: 0.16, swing: 0.1, beat: 2.2, shift: 1.6, raise: 1.5, punch: 0.4 }; const m = r.joint(j, 0, 0, 0); m.scale.x = s; put(m, a);
    put(r.joint(r.mount, s * lx, ly, lz, r.legs), l, [], [0, s * 0.14, 0]);
  }
}

class Rig {
  constructor(cid) {
    this.cid = cid;
    this.root = new THREE.Group();   // placed by the stage
    this.mount = new THREE.Group();  // moved by actions
    this.body = new THREE.Group();   // breathes
    this.root.add(this.mount); this.mount.add(this.body);
    Object.assign(this, { head: null, legs: [], arms: [], hands: [], wings: [], brows: [], jaws: [], mouths: [], lips: [], ticks: [], tail: [], flames: [], eyes: [], lids: [], gaze: [], spin: [], mats: new Map() });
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
      m.userData.base = m.emissive.clone(); m.userData.glow = glow;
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
  eye(parent, x, y, z, r, iris, turn = 0) {
    const g = this.joint(parent, x, y, z, this.eyes);
    g.rotation.y = turn;
    const ball = new THREE.SphereGeometry(r, 12, 9);
    this.tag(this.add(g, ball, '#fbf4e4', [], [], [1, 1.12, 0.7], 0.25), 'white');
    this.tag(this.add(g, ball, iris, [0, 0, r * 0.32], [], [0.68, 0.8, 0.5], 0.5), 'iris');
    this.tag(this.add(g, ball, '#17110f', [0, 0, r * 0.5], [], [0.36, 0.55, 0.4]), 'pupil');
    this.tag(this.add(g, ball, '#ffffff', [r * 0.2, r * 0.32, r * 0.66], [], [0.16, 0.16, 0.12], 1), 'light');
  }
  /** A lifelike eye that looks around and blinks with real eyelids. toe turns the pupil back to the front when the eye itself points sideways. */
  livelyEye(parent, x, y, z, r, iris, lid, turn = 0, toe = 0, white = '#fdfaf2', dot = 0) { // dot: only a pupil of this size, no iris
    const e = this.joint(parent, x, y, z), soft = { flatShading: false, roughness: 0.18 }; e.rotation.y = turn;
    this.tag(this.add(e, new THREE.SphereGeometry(r, 28, 20), white, [], [], [1, 1, 1], 0.16, soft), 'white');
    const g = this.joint(e, 0, 0, 0, this.gaze); g.userData.toe = toe;
    const cap = (k, a, b, c0, c1) => { // a round patch that lies on the eyeball, coloured from its middle to its edge
      const s = new THREE.SphereGeometry(r * k, 28, 5, 0, PI * 2, a, b - a).rotateX(PI / 2);
      return tint(s, (px, py, pz) => mix(c0, c1, (Math.acos(Math.min(1, pz / r / k)) - a) / (b - a)));
    };
    const cs = { ...soft, vertexColors: true };
    if (!dot) this.tag(this.add(g, cap(1.012, 0.22, 0.5, iris[0], iris[1]), '#ffffff', [], [], [1, 1, 1], 0, cs), 'iris');
    if (!dot) this.tag(this.add(g, cap(1.013, 0.5, 0.57, iris[1], '#1d2433'), '#ffffff', [], [], [1, 1, 1], 0, cs), 'iris');
    this.tag(this.add(g, cap(1.016, 0, dot || 0.27, '#0b0c10', '#0b0c10'), '#ffffff', [], [], [1, 1, 1], 0, cs), 'pupil');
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
  flame(parent, x, y, z, r, h) {
    const f = makeFlame(r, h);
    f.position.set(x, y, z); parent.add(f); this.flames.push(f);
    return f;
  }

  /** Starts a movement. Resolves when it has finished. */
  play(name, opts = {}) {
    if (this.act?.done) this.act.done();
    const dur = opts.dur || { enter: 0.9, lunge: 0.95, roll: 0.95, cast: 0.9, aura: 1.1, hit: 0.6, dodge: 0.65, faint: 1.5, win: 1e9 }[name];
    if (this.mixer) this.clip(name);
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

    if (this.pace) { run = Math.max(run, this.pace * 0.8); m.position.y += Math.abs(Math.sin(t * 11)) * 0.16 * this.pace; m.rotation.z += Math.sin(t * 11) * 0.07 * this.pace; } // walking in a game
    const o = this.pose; // set by a game: dancing, spinning, flying off
    if (o) { m.position.x += o.x; m.position.y += o.y; m.position.z += o.z; m.rotation.x += o.rx; m.rotation.y += o.ry; m.rotation.z += o.rz; m.scale.multiplyScalar(o.s); m.scale.y *= o.sy; if (o.sy !== 1) { const k = 1 / Math.sqrt(o.sy); m.scale.x *= k; m.scale.z *= k; } lift = Math.max(lift, o.lift); nod += o.nod; }

    const soft = dt ? 1 - Math.exp(-dt * 7) : 1;
    this.size += ((this.small ? 0.45 : 1) - this.size) * soft; m.scale.multiplyScalar(this.size);
    const seen = this.fade + ((this.unseen ? 0.07 : 1) - this.fade) * soft, clear = seen < 0.995;
    if (clear || this.fade < 1) { // only the shadow stays behind
      this.fade = clear ? seen : 1;
      for (const mt of this.mats.values()) { if (mt.transparent !== clear) { mt.transparent = clear; mt.needsUpdate = true; } mt.opacity = this.fade; }
    }

    const breath = Math.sin(k * 2.1 * slow);
    this.body.position.y = breath * 0.035 + (this.float ? Math.sin(k * 1.3) * 0.12 : 0);
    this.body.scale.set(1 + breath * 0.012, 1 + breath * 0.02, 1 + breath * 0.012);
    if (this.head) this.head.rotation.set(nod + Math.sin(k * 1.1) * 0.05, Math.sin(k * 0.63) * 0.16, Math.sin(k * 0.9) * 0.03);
    this.legs.forEach((l, i) => { l.rotation.x = run * Math.sin(t * (this.pace ? 15 : 30) + (i % 3 ? PI : 0)) * 0.8; });
    this.arms.forEach((a, i) => {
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
    this.flames.forEach(f => f.tick(t));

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
    else if (a === 'hit') { x = Math.sin(t * 22) * 0.4; y = Math.cos(t * 22) * 0.35; lid = p < 0.35 ? -0.45 : 0.6; quick = 40; }
    else if (a === 'faint') { x = 0; y = 0.5; lid = 0.5 - span(p, 0.1, 0.5) * 0.95; }
    if (this.nextBlink < 0) lid = -0.45;
    const k = dt ? 1 - Math.exp(-dt * quick) : 1; l.x += (x - l.x) * k; l.y += (y - l.y) * k;
    this.gaze.forEach(g => { g.rotation.set(-l.y + (g.userData.rise || 0), l.x + g.userData.toe, 0); });
    const m = dt ? 1 - Math.exp(-dt * 30) : 1; l.lid = (l.lid ?? lid) + (lid - (l.lid ?? lid)) * m;
    this.lids.forEach(d => { d.rotation.x = d.userData.up > 0 ? -l.lid : Math.max(0.42, Math.min(0.85, 0.45 + (l.lid + 0.45) * 0.4)); });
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
    this.root.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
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
        r.tag(r.add(neck, ico(0.125 - u * 0.075, 0, 0.1, i), '#' + c.getHexString(), [s * (0.3 + u * 0.24), 0.2 + Math.sin(a) * R, -0.02 + Math.cos(a) * R], [0, 0, i], [1, 1, 1], u * u * 0.9), 'horn');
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
      put(r.joint(a, ...wire[4], r.hands), hand);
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
      const up = r.joint(m, 0, 0, 0), e = r.joint(m, 0.44, 0.08, 0); put(up, upper); put(up, sleeve); put(e, fore); put(e, fist); return [e, up];
    });
    r.ticks.push((k, lift) => elbows.forEach(([e, up], i) => { const f = Math.max(lift, ease(span(Math.sin(k * 2.2 + i * 2.4), -0.2, 0.8))); e.rotation.z = -0.12 + f * 0.62; up.scale.y = 1 + f * 0.13; }));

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
      r.add(r.joint(a, ...wire[4], r.hands), once('polmoki-hand' + i, () => sculpt(melt(0.014, egg([0, 0, 0], [0.036, 0.036, 0.028]), ...fingers.map(([d, l]) => petal(d * PI / 180, l, 0.034))), 0.015, () => '#4a68c4')), '#ffffff', [], [], [1, 1, 1], 0, { ...shiny, vertexColors: true });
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
      const a = r.joint(rows[10], s * S * 0.9, H / 2, 0, r.arms); a.userData = { rest: -0.12, swing: 0.1, beat: 2.1, shift: 1.4, raise: 0.75, punch: 0.5 }; put(a, armBrick, [s * 0.11, 0, 0]);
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
};

const loader = new GLTFLoader();

/** Swaps in a GLB file: scaled to 2 units tall, feet on the ground. Uses clips named idle, attack, cast, hit, faint, win if present. */
export async function useGLB(rig, url) {
  const g = await loader.loadAsync(url), obj = g.scene;
  const size = new THREE.Box3().setFromObject(obj), h = size.max.y - size.min.y || 1;
  obj.scale.multiplyScalar(2 / h); obj.position.y = -size.min.y * 2 / h;
  for (const l of ['legs', 'arms', 'hands', 'wings', 'brows', 'jaws', 'mouths', 'lips', 'ticks', 'tail', 'flames', 'eyes', 'spin']) rig[l] = [];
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
  r.root.scale.setScalar(MOKI[cid].size || 1);
  if (MOKI[cid].paint) repaint(r, MOKI[cid].paint);
  if (MOKI[cid].glb) useGLB(r, MOKI[cid].glb).catch(e => console.warn('Could not load 3D model for', cid, e));
  return r;
}
