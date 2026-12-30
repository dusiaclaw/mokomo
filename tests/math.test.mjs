// Run: node tests/math.test.mjs   Checks the sums of the math games, the steps that explain them, and the pictures.
import assert from 'node:assert/strict'; import * as S from '../js/games/sums.js'; import { KINDS, kinds, last, draw } from '../js/games/pictures.js';
const right = s => s.is === { '+': s.a + s.b, '−': s.a - s.b, '×': s.a * s.b }[s.op] && s.is >= 0 && s.b > 0, seen = new Map();
const check = (s, most) => {
  assert.ok(right(s) && Math.max(s.is, s.op === '×' ? 0 : s.a) <= most, S.write(s)); seen.set(S.write(s), s);
  const a = S.answers(s); assert.equal(new Set(a).size, 4); assert.ok(a.includes(s.is) && a.every(n => n >= 0));
};
for (let k = 0; k < 20000; k++) { [10, 20, 100, 30, 100].forEach((most, topic) => check(S.newSum(topic), most)); for (const most of [12, 20, 30]) check(S.timesUpTo(most), most); }
for (const [level, most] of [[0, 20], [1, 100], [2, 100]]) { let at = level === 1 ? 30 : 7; for (let k = 0; k < 20000; k++) { const s = S.sumFrom(at, level); check(s, most); assert.equal(s.a, at); if (level === 1) assert.equal(s.is % 10, 0); assert.ok(S.fewest(s, most) >= 1); at = s.is; } }
assert.equal(S.fewest({ a: 30, b: 29, op: '+', is: 59 }), 4);
for (let a = 1; a <= 30; a++) for (let b = 1; a * b <= 30; b++) if (a <= 10 && b <= 10) assert.ok(seen.has(`${a} × ${b}`), `${a} × ${b} never comes`);
for (const s of seen.values()) {
  const h = S.hops(s); assert.equal(h.at(-1).to, s.is); h.forEach((x, i) => { assert.equal(x.from + x.by, x.to); if (i) assert.equal(x.from, h[i - 1].to); });
  for (const kind of kinds(s)) {
    assert.ok(KINDS[kind]); const n = last(s, kind); for (let k = 0; k <= n; k++) { const p = draw(s, kind, k); assert.ok(!/NaN|undefined/.test(p.svg + p.say), `${S.write(s)} ${kind} ${k}`); const [l, r] = p.say.replaceAll('−', '-').split(' = '); if (r && !r.includes('?') && !l.includes('×')) assert.equal(eval(l), eval(r), p.say); }
    assert.match(draw(s, kind, n).say, /= \?$/, S.write(s) + ' ' + kind); assert.ok(draw(s, kind, n, true).say.endsWith(`= ${s.is}`), S.write(s) + ' ' + kind);
  }
}
console.log(seen.size, 'different sums checked, with all steps of their pictures.');
