// Gives the parts of a Mok (js/parts.js) the colours chosen in the Moki-Builder, and keeps the painted light and shade.
import * as THREE from 'three';
import { partsOf } from './parts.js';

// Oklab: colours as lightness and two hue values, so that a shade stays the same shade in another colour
const lab = (r, g, b) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const rgb = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(v => Math.max(0, Math.min(1, v)));
};
const labOf = hex => { const c = new THREE.Color(hex); return lab(c.r, c.g, c.b); };
/** The colour c, painted as a shade of `from`, becomes the same shade of `to`. */
const shift = (c, from, to) => { const k = Math.min(1.7, c[0] / Math.max(0.05, from[0])), q = Math.min(1.15, k); return [Math.min(1, to[0] * k), to[1] * q + (c[1] - from[1] * q) * 0.4, to[2] * q + (c[2] - from[2] * q) * 0.4]; };
const far = (a, b) => (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

const PLACES = ['legs', 'arms', 'wings', 'brows', 'tail'];
function fits(rig, mesh, rule) {
  const [, place, what] = /^(?:(\w+)\/)?(.+)$/.exec(rule), { tag, color } = mesh.userData;
  if (place) { let o = mesh, ok = false; while (o && !ok) { ok = place === 'head' ? o === rig.head : PLACES.includes(place) && rig[place].includes(o); o = o.parent; } if (!ok) return false; }
  if (what[0] === '@') return tag === what.slice(1);
  if (tag) return false;
  if (what[0] === '#') return !mesh.material.vertexColors && color === what;
  return what.endsWith('*') ? mesh.geometry.name.startsWith(what.slice(0, -1)) : mesh.geometry.name === what;
}
/** Which part every painted corner of a shape belongs to: one number per part and corner, together 1. */
function shares(geo, parts) {
  const a = geo.attributes.color, n = a.count, w = new Float32Array(n * parts.length), bases = parts.map(p => labOf(p.color)), runs = geo.userData.runs;
  let run = -1, end = 0, fixed = 0;
  for (let i = 0; i < n; i++) {
    if (parts.length === 1) { w[i] = 1; continue; }
    if (runs) { if (i >= end) { run++; end += runs[run][0]; const c = labOf(runs[run][1]), d = bases.map(b => far(c, b)); fixed = d.indexOf(Math.min(...d)); } w[i * parts.length + fixed] = 1; continue; }
    const c = lab(a.getX(i), a.getY(i), a.getZ(i)), d = bases.map(b => 1 / (far(c, b) + 1e-5) ** 3), top = Math.max(...d), near = d.map(v => (v < top * 0.004 ? 0 : v)), sum = near.reduce((x, y) => x + y);
    near.forEach((v, p) => { w[i * parts.length + p] = v / sum; });
  }
  return w;
}
function jobs(rig) {
  if (rig.paintJobs) return rig.paintJobs;
  const parts = partsOf(rig.cid), out = rig.paintJobs = [];
  rig.root.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return;
    const mine = parts.filter(p => p.at.some(rule => fits(rig, mesh, rule)));
    if (mine.length) out.push({ mesh, parts: mesh.material.vertexColors ? mine : mine.slice(0, 1), plain: mesh.material });
  });
  return out;
}
/** Colours a Mok. chosen: { part: '#rrggbb' }; parts that are not in it keep their normal colour. */
export function repaint(rig, chosen = {}) {
  for (const { mesh, parts, plain } of jobs(rig)) {
    if (plain.vertexColors) { // the colours are painted on the shape
      const geo = mesh.geometry, a = geo.attributes.color, u = geo.userData, key = parts.map(p => chosen[p.key] || '').join();
      if ((u.paintKey ?? ','.repeat(parts.length - 1)) === key) continue;
      u.first ??= a.array.slice(); u.shares ??= shares(geo, parts); u.paintKey = key;
      a.needsUpdate = true;
      if (!parts.some(p => chosen[p.key])) { a.array.set(u.first); continue; }
      const to = parts.map(p => chosen[p.key] && labOf(chosen[p.key])), from = parts.map(p => labOf(p.color)), n = parts.length;
      for (let i = 0; i < a.count; i++) {
        const o = i * 3, was = [u.first[o], u.first[o + 1], u.first[o + 2]], c = lab(...was), now = [0, 0, 0];
        for (let p = 0; p < n; p++) { const w = u.shares[i * n + p]; if (!w) continue; const v = to[p] ? rgb(shift(c, from[p], to[p])) : was; for (let x = 0; x < 3; x++) now[x] += v[x] * w; }
        a.array.set(now, o);
      }
    } else { // the whole shape has one colour
      const p = parts[0], hex = chosen[p.key], id = `paint ${plain.uuid} ${p.key}`;
      if (!hex) { mesh.material = plain; continue; }
      let m = rig.mats.get(id);
      if (!m) { m = plain.clone(); m.onBeforeCompile = plain.onBeforeCompile; m.customProgramCacheKey = plain.customProgramCacheKey; rig.mats.set(id, m); }
      m.color.setRGB(...rgb(shift(lab(plain.color.r, plain.color.g, plain.color.b), labOf(p.color), labOf(hex))));
      m.emissive.copy(m.color).multiplyScalar(plain.userData.glow); m.userData.base = m.emissive.clone(); mesh.material = m;
    }
  }
}
/** The part of a Mok at a hit point of a THREE.Raycaster, or null. */
export function partAt(rig, hit) {
  const job = jobs(rig).find(j => j.mesh === hit.object); if (!job) return null;
  if (job.parts.length === 1) return job.parts[0].key;
  const u = job.mesh.geometry.userData, n = job.parts.length; u.first ??= job.mesh.geometry.attributes.color.array.slice(); u.shares ??= shares(job.mesh.geometry, job.parts);
  const w = job.parts.map((_, p) => u.shares[hit.face.a * n + p]); return job.parts[w.indexOf(Math.max(...w))].key;
}
