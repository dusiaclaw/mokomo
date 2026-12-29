// Run: node tests/dance.test.mjs   Checks the arrows of every song on every level: they can be danced with one hand, and every level is harder than the one before.
import assert from 'node:assert/strict'; import { SONGS } from '../js/games/songs.js'; import { steps, feet, HARD } from '../js/games/steps.js';
import { CIRCUITS, roadOf, N } from '../js/games/circuits.js'; import { ARENAS } from '../js/data.js';
const show = [];
for (const id of Object.keys(SONGS)) { const count = [];
  for (let level = 0; level <= HARD; level++) {
    const n = steps(id, level), end = SONGS[id].power.length * 30 / SONGS[id].bpm, half = 30 / SONGS[id].bpm; assert.deepEqual(n, steps(id, level)); assert.ok(n.length > 20, id + level);
    n.forEach((a, i) => { assert.ok(!i || a.at >= n[i - 1].at); assert.ok((a.end || a.at) < end - half, id + ' ends in time'); if (a.end) assert.ok(a.end - a.at >= half * 3.9);
      const now = n.filter(b => b.at <= a.at + 1e-6 && (b.at > a.at - 1e-6 || b.end > a.at - 1e-6)); assert.ok(now.length <= (level ? 2 : 1), `${id} ${level}: ${now.length} at once`);
      const l = now.map(b => b.lane); assert.equal(new Set(l).size, l.length, 'a lane is used twice'); assert.ok(!(l.includes(1) && l.includes(2)), 'up and down together'); });
    count.push([n.length, n.filter(a => a.end).length, n.filter((a, i) => i && n[i - 1].at === a.at).length]);
  }
  for (let k = 1; k <= HARD; k++) { assert.ok(count[k][0] > count[k - 1][0], id + ' gets harder'); assert.ok(count[k][2] > 0 && count[k][1] > 0, id + ' has doubles and long arrows'); } assert.ok(count[0][1] > 0, id); show.push(`${id}: ${count.map((c, k) => c.join('/') + ' (' + feet(id, k) + ')').join('  ')}`);
}
console.log('arrows/long/double (feet)\n' + show.join('\n'));
assert.deepEqual(Object.keys(CIRCUITS).sort(), Object.keys(ARENAS).sort(), 'one circuit for every arena');
for (const id of Object.keys(CIRCUITS)) { const { pts, len, tight } = roadOf(id), c = CIRCUITS[id]; assert.ok(tight > c.road + 2.4, id + ' has a bend that is too sharp'); for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (Math.min(j - i, N - j + i) * len / N > 34) assert.ok(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) > c.road * 2 + 3, id + ' comes too close to itself'); }
console.log('All songs can be danced and all circuits can be driven.');
