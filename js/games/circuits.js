// The circuits of Moki Kart, one for every battle arena, from easy to hard. path: the middle of the road, seen from above (the race starts at the first point).
// level 1-3; road: half as wide as the road; fast: metres a second; grip: how well the tyres hold (ice is less); cross: what moves over the road, and where (part of a lap).
export const CIRCUITS = {
  stadium: { level: 1, path: [[0, 36], [28, 36], [46, 20], [46, -14], [30, -34], [8, -26], [-10, -26], [-32, -34], [-47, -14], [-46, 20], [-28, 36]] },
  sardinia: { level: 1, path: [[0, 40], [28, 40], [46, 22], [40, -2], [44, -26], [22, -42], [-8, -34], [-34, -42], [-48, -20], [-36, 4], [-46, 26], [-26, 42]] },
  savanna: { level: 1, path: [[0, 44], [34, 40], [50, 14], [38, -12], [44, -34], [18, -44], [-6, -26], [-32, -40], [-50, -14], [-46, 20], [-28, 40]] },
  jaslo: { level: 1, path: [[0, 42], [26, 42], [46, 28], [42, 4], [48, -20], [28, -40], [2, -34], [-14, -16], [-36, -26], [-50, -6], [-42, 18], [-44, 34], [-24, 44]] },
  liguria: { level: 1, path: [[0, 40], [24, 44], [46, 32], [48, 8], [34, -10], [38, -34], [12, -44], [-12, -28], [-36, -38], [-50, -16], [-36, 6], [-48, 28], [-26, 40]] },
  alps: { level: 2, path: [[0, 38], [22, 44], [46, 34], [36, 12], [14, 10], [22, -10], [44, -22], [26, -42], [0, -30], [-20, -44], [-44, -30], [-30, -8], [-46, 14], [-24, 28]], cross: { what: 'cow', at: [0.45] } },
  krakow: { level: 2, path: [[0, 46], [34, 46], [47, 34], [44, 12], [20, 8], [20, -10], [44, -16], [46, -38], [28, -47], [4, -42], [-4, -20], [-22, -20], [-30, -42], [-46, -34], [-44, 0], [-46, 32], [-32, 46]], cross: { what: 'barrel', at: [0.6] } },
  paris: { level: 2, path: [[0, 44], [30, 40], [48, 20], [28, 6], [28, -12], [48, -28], [30, -46], [0, -32], [-30, -46], [-48, -28], [-28, -12], [-28, 6], [-48, 20], [-30, 40]], cross: { what: 'wheel', at: [0.3] } },
  egypt: { level: 2, path: [[0, 46], [36, 46], [48, 30], [24, 20], [10, 4], [26, -12], [48, -22], [38, -44], [10, -38], [-10, -20], [-30, -42], [-50, -30], [-40, -4], [-50, 20], [-30, 42]], cross: { what: 'boulder', at: [0.72] } },
  island: { level: 2, path: [[0, 44], [24, 36], [44, 42], [50, 18], [34, 2], [48, -18], [32, -42], [8, -30], [-4, -8], [-22, -16], [-22, -40], [-44, -40], [-46, -12], [-32, 10], [-46, 30], [-24, 46]], cross: { what: 'rock', at: [0.36] } },
  volcano: { level: 3, path: [[0, 40], [30, 42], [46, 20], [40, -4], [16, 2], [10, -18], [34, -30], [18, -46], [-14, -42], [-22, -20], [-46, -24], [-44, 4], [-20, 12], [-34, 34]], cross: { what: 'boulder', at: [0.2, 0.78] } },
  lake: { level: 3, grip: 0.45, road: 4.8, path: [[0, 46], [32, 46], [50, 28], [32, 12], [48, -8], [46, -36], [24, -44], [14, -22], [-4, -8], [-14, -32], [-36, -46], [-50, -26], [-32, -6], [-18, 14], [-44, 20], [-46, 42], [-24, 48]], cross: { what: 'snowball', at: [0.47] } },
  kyoto: { level: 3, path: [[0, 48], [40, 48], [48, 37], [38, 28], [14, 26], [8, 17], [18, 9], [40, 8], [48, -2], [38, -11], [14, -12], [8, -21], [18, -30], [42, -32], [44, -46], [0, -48], [-20, -30], [-42, -42], [-50, -18], [-24, -6], [-26, 14], [-50, 24], [-40, 46]], cross: { what: 'barrel', at: [0.55, 0.85] } },
  newyork: { level: 3, path: [[0, 47], [38, 47], [48, 36], [40, 22], [24, 18], [22, -2], [44, -8], [48, -30], [42, -46], [24, -46], [18, -28], [4, -24], [-6, -44], [-36, -48], [-48, -36], [-40, -22], [-24, -18], [-22, 2], [-44, 8], [-48, 34], [-36, 47]], cross: { what: 'taxi', at: [0.24, 0.5, 0.76] } },
  mushroom: { level: 3, path: [[0, 40], [18, 28], [38, 42], [50, 22], [30, 6], [46, -14], [38, -40], [18, -28], [0, -44], [-22, -42], [-18, -20], [-40, -26], [-50, -8], [-26, 4], [-20, 22], [-44, 22], [-44, 44], [-18, 48]], cross: { what: 'puff', at: [0.33, 0.66] } },
  ruins: { level: 3, path: [[0, 40], [24, 48], [48, 38], [36, 22], [12, 20], [8, 2], [30, -2], [50, -14], [42, -40], [18, -44], [10, -22], [-10, -16], [-20, -42], [-46, -42], [-46, -18], [-28, -2], [-48, 12], [-42, 38], [-20, 32]], cross: { what: 'boulder', at: [0.4, 0.68] } },
};
for (const c of Object.values(CIRCUITS)) { c.road ??= [0, 5.6, 4.7, 4.2][c.level]; c.fast ??= [0, 15.5, 17, 18][c.level]; c.grip ??= 1; }
export const LEVEL_NAMES = ['', 'Easy circuits', 'Medium circuits', 'Difficult circuits'];
export const N = 480; // places on every road
const made = {};
/** The middle of the road: { pts: N places [x, z] at equal distances, len, tight: the radius of the sharpest bend }. Bends that are too sharp for the width of the road are rounded off. */
export function roadOf(id) {
  if (made[id]) return made[id];
  const { path, road, fast } = CIRCUITS[id], n = path.length, need = Math.max(road + 2.6, fast * 0.48); let p = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const [a, b, c, d] = [-1, 0, 1, 2].map(j => path[(i + j + n) % n]), t = k / 40; p.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  let len = 0; const even = () => { // the same distance between all places
    const m = p.length, at = [0]; for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % m]; at.push(at[i] + Math.hypot(a[0] - b[0], a[1] - b[1])); } len = at[m]; const out = []; let j = 0;
    for (let i = 0; i < N; i++) { const w = len * i / N; while (at[j + 1] < w) j++; const u = (w - at[j]) / (at[j + 1] - at[j] || 1), a = p[j], b = p[(j + 1) % m]; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } p = out; };
  const bend = i => { const a = p[(i + N - 5) % N], b = p[i], c = p[(i + 5) % N], u = Math.atan2(b[0] - a[0], b[1] - a[1]), v = Math.atan2(c[0] - b[0], c[1] - b[1]); return 5 * len / N / Math.max(1e-4, Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u)))); };
  even(); let tight = 0;
  for (let round = 0; round < 400; round++) {
    const sharp = new Float32Array(N); tight = 1e9; for (let i = 0; i < N; i++) { const r = bend(i); tight = Math.min(tight, r); if (r < need) for (let k = -14; k <= 14; k++) sharp[(i + k + N) % N] = Math.max(sharp[(i + k + N) % N], 1 - Math.abs(k) / 15); }
    if (tight >= need) break;
    for (let q = 0; q < 6; q++) p = p.map((a, i) => { const k = sharp[i] * 0.5, b = p[(i + N - 1) % N], c = p[(i + 1) % N]; return [a[0] + ((b[0] + c[0]) / 2 - a[0]) * k, a[1] + ((b[1] + c[1]) / 2 - a[1]) * k]; });
    even();
  }
  return made[id] = { pts: p, len, tight };
}
/** The road as an outline for a small map. */
export const outline = id => roadOf(id).pts.filter((_, i) => i % 4 === 0).map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ');
