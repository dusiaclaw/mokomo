// The sums of the math games, and how a sum is taken apart into easy steps. No screen code, so tests/math.test.mjs can check it.
import { t } from '../i18n.js';

export const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const add = (a, b) => ({ a, b, op: '+', is: a + b }), less = (a, b) => ({ a, b, op: '−', is: a - b }), times = (a, b) => ({ a, b, op: '×', is: a * b });
/** Two numbers from 1 to 10 whose product is not above `most`. Times 1 is rare, because it is too easy. */
export function timesUpTo(most) { let a, b; do { a = int(1, 10); b = int(1, 10); } while (a * b > most || ((a === 1 || b === 1) && Math.random() < 0.88)); return times(a, b); }
/** topic: 0 up to 10, 1 up to 20, 2 up to 100, 3 times tables up to 30, 4 all mixed */
export function newSum(topic) {
  const plus = Math.random() < 0.5; let a;
  if (topic === 4) topic = int(1, 3);
  if (topic === 0) { if (plus) { a = int(1, 9); return add(a, int(1, 10 - a)); } a = int(2, 10); return less(a, int(1, a - 1)); }
  if (topic === 1) { if (plus) { a = int(3, 15); return add(a, int(2, 20 - a)); } a = int(8, 20); return less(a, int(2, a - 1)); }
  if (topic === 2) { if (plus) { a = int(11, 80); return add(a, int(5, 100 - a)); } a = int(25, 100); return less(a, int(5, a - 4)); }
  return timesUpTo(30);
}
/** The next sum on the Number Path: it starts where the Mok stands. level: 0 up to 20, 1 whole tens up to 100, 2 up to 100 */
export function sumFrom(at, level) {
  const most = level ? 100 : 20, step = level === 1 ? 10 : 1, low = level === 1 ? 10 : 2, far = [9, 60, 45][level], up = Math.min(far, most - at), down = Math.min(far, at);
  const plus = up < low ? false : down < low ? true : Math.random() < 0.5, b = int(low / step, Math.floor((plus ? up : down) / step)) * step;
  return plus ? add(at, b) : less(at, b);
}
export const signOf = op => (op === '×' ? t('×') : op);
export const write = s => `${s.a} ${signOf(s.op)} ${s.b}`;
export const same = (p, q) => p.a === q.a && p.b === q.b && p.op === q.op;

/** The steps in the head: tens first, then to the next full ten, then the rest. Times: the same jump again and again. [{ from, by, to }] */
export function hops(s) {
  const out = []; let at = s.op === '×' ? 0 : s.a; const go = by => { if (by) { out.push({ from: at, by, to: at + by }); at += by; } };
  if (s.op === '×') { for (let k = 0; k < s.a; k++) go(s.b); return out; }
  const way = s.op === '+' ? 1 : -1; for (let k = Math.floor(s.b / 10); k > 0; k--) go(10 * way);
  const rest = s.b % 10, ten = way > 0 ? (10 - at % 10) % 10 : at % 10; // how far it is to the next full ten
  if (ten && rest > ten) { go(ten * way); go((rest - ten) * way); } else go(rest * way);
  return out;
}
/** The fewest jumps of 10 and 1 for a sum; 29 is three tens and one back. */
export function fewest(s, most = 100) { const q = Math.floor(s.b / 10), r = s.b % 10, over = s.op === '+' ? s.a + 10 * (q + 1) <= most : s.a - 10 * (q + 1) >= 0; return Math.min(q + r, over && r ? q + 1 + 10 - r : 99); }

/** Four answers in any order: the right one, and mistakes that really happen (one too many, a ten forgotten, one row too few). */
export function answers(s) {
  const likely = s.op === '×' ? [s.is + s.b, s.is - s.b, s.is + s.a, s.is - s.a, s.a + s.b, s.is + 1, s.is - 1] : s.is > 20 || s.a > 20 ? [s.is + 10, s.is - 10, s.is + 1, s.is - 1, s.is + 2, s.is - 2] : [s.is + 1, s.is - 1, s.is + 2, s.is - 2, s.is + 3];
  const top = s.op === '×' ? 40 : s.is > 20 || s.a > 20 ? 100 : 20, wrong = [...new Set(likely)].filter(n => n >= 0 && n <= top && n !== s.is).sort(() => Math.random() - 0.5).slice(0, 3);
  for (let n = s.is + 3; wrong.length < 3; n++) if (!wrong.includes(n)) wrong.push(n);
  return [s.is, ...wrong].sort(() => Math.random() - 0.5);
}
