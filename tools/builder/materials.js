// What the Moki are made of (field `material` in js/moki.js) and how heavy that is, in kilograms per cubic metre.
// weight = volume of the 3D model x (size x METRE)³ x density. The volume is measured by volumeOf(); twice as tall is therefore eight times as heavy.
// Sources: [1] engineeringtoolbox.com, density of solids and common materials; [2] FAO/INFOODS Density Database; [3] US report ADA266452, body density of 12 kinds of birds (602 to 918, dry);
// [4] arxiv.org/abs/0905.3016, crumpled aluminium foil: about 7% metal, the rest is air; [e] our own estimate.
import * as THREE from 'three';
export { MATERIALS } from './densities.mjs';

const STEP = 0.025, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
/** The volume of a finished 3D model in cubic units. Looks through it along a fine grid of lines and adds up how much of each line is inside a part; parts that overlap count once. Flames, glass and open sheets have none. */
export function volumeOf(root) {
  root.updateWorldMatrix(true, true); const lines = new Map();
  const seen = o => !o || (o.visible && seen(o.parent));
  root.traverse(o => {
    const g = o.geometry, m = [].concat(o.material || [])[0]; if (!o.isMesh || !g.attributes.position || !seen(o) || !m?.isMeshStandardMaterial || (m.transparent && m.opacity < 0.95)) return;
    const ix = g.index, n = ix ? ix.count : g.attributes.position.count, cuts = new Map(), at = (i, v) => o.getVertexPosition(ix ? ix.getX(i) : i, v).applyMatrix4(o.matrixWorld);
    for (let i = 0; i + 2 < n; i += 3) {
      at(i, a); at(i + 1, b); at(i + 2, c); const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y); if (Math.abs(area) < 1e-12) continue;
      // The lines run between the usual places of the corners, so that they do not hit edges
      for (let x = Math.ceil(Math.min(a.x, b.x, c.x) / STEP - 0.3713); (x + 0.3713) * STEP <= Math.max(a.x, b.x, c.x); x++) for (let y = Math.ceil(Math.min(a.y, b.y, c.y) / STEP - 0.4177); (y + 0.4177) * STEP <= Math.max(a.y, b.y, c.y); y++) {
        const X = (x + 0.3713) * STEP, Y = (y + 0.4177) * STEP, u = ((b.x - X) * (c.y - Y) - (c.x - X) * (b.y - Y)) / area, v = ((c.x - X) * (a.y - Y) - (a.x - X) * (c.y - Y)) / area, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
        const k = x * 10000 + y; if (!cuts.has(k)) cuts.set(k, []); cuts.get(k).push([u * a.z + v * b.z + w * c.z, Math.sign(area)]);
      }
    }
    for (const [k, l] of cuts) {
      if (l.reduce((s, q) => s + q[1], 0)) continue; // not closed here
      l.sort((p, q) => p[0] - q[0]); let deep = 0, from = 0; if (!lines.has(k)) lines.set(k, []);
      for (const [z, way] of l) { if (!deep) from = z; deep += way; if (!deep) lines.get(k).push([from, z]); }
    }
  });
  let long = 0; for (const l of lines.values()) { l.sort((p, q) => p[0] - q[0]); let end = -Infinity; for (const [p, q] of l) { long += Math.max(0, q - Math.max(p, end)); end = Math.max(end, q); } }
  return long * STEP * STEP;
}
