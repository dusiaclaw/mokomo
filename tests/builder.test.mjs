// Run: node tests/builder.test.mjs   The "Recommended" buttons of the Moki-Builder: every proposal is allowed and really wins 45% to 55%. "Balance all" is tried with a few Moki.
// With --all it tries every Mok and prints what happens (two to three minutes).
import assert from 'node:assert/strict'; import { Worker, isMainThread, workerData } from 'node:worker_threads'; import { availableParallelism } from 'node:os';
import { MOKI, MOVES, SKILLS } from '../js/data.js'; import { cleanBuild, attackTotal } from '../js/rules.js';
import { recommend, balance, fits, off, GOAL } from '../tools/builder/advice.js'; import { duel } from '../tools/builder/sim.js';

const names = process.argv.includes('--all') ? Object.keys(MOKI) : Object.keys(MOKI).slice(0, 2), cores = Math.min(names.length, 10, Math.max(1, availableParallelism() - 4));
const fighter = s => ({ el: s.el, el2: s.el2, gift: s.gift, build: { skills: s.skills, moves: s.moves } });
async function check(id) {
  const foes = Object.keys(MOKI).filter(k => k !== id).map(k => ({ ...MOKI[k] })), seen = new Map(), m = MOKI[id];
  const rate = (s, n) => foes.reduce((v, b) => v + duel(fighter(s), b, n), 0) / foes.length;
  const lab = { exact: s => { const k = JSON.stringify([s.skills, s.moves]); if (!seen.has(k)) seen.set(k, rate(s, 400)); return seen.get(k); }, test: (list, n) => list.map(s => rate(s, Math.ceil(n / 3))), tick() {} };
  const s = { el: m.el, el2: m.el2, extra: m.extra, also: m.also, gift: m.gift, ...structuredClone(m.build) }, was = JSON.stringify(s), line = [];
  for (const kind of ['stats', 'attacks', 'swap']) {
    const r = await recommend(s, kind, lab); assert.equal(JSON.stringify(s), was, 'the setup itself stays as it is');
    for (const x of [r, r.instead]) if (x?.setup) {
      const b = { skills: x.setup.skills, moves: x.setup.moves }; assert.deepEqual(cleanBuild(id, b), b, `${id} ${kind}`); assert.ok(attackTotal(b) >= 90);
      assert.equal(SKILLS.reduce((v, k) => v + b.skills[k.id], 0), 100); assert.equal(x.ok, fits(x.rate)); assert.ok(b.moves.some(q => MOVES[q.id].kind === 'hit'));
    }
    if (kind === 'stats') assert.deepEqual(r.setup.moves, s.moves); else if (r.setup) assert.deepEqual(r.setup.skills, s.skills);
    if (kind === 'attacks' && r.setup) assert.deepEqual(r.setup.moves.map(q => q.id), s.moves.map(q => q.id));
    line.push(`${kind} ${Math.round(r.rate * 100)}%${r.ok ? '' : ` NO, instead ${r.instead ? (r.instead.ok ? '' : 'only ') + r.instead.kinds.join('+') + ' ' + Math.round(r.instead.rate * 100) + '%' : 'nothing'}`}`);
  }
  { // a locked attack stays, whatever happens to the others
    const lock = { ...s, keep: s.moves.slice(0, 2).map(q => q.id) }, r = await recommend(lock, 'swap', lab);
    for (const x of [r, r.instead]) if (x?.setup) for (const k of lock.keep) assert.ok(x.setup.moves.some(q => q.id === k), `${id} keeps ${k}`);
    const dear = { ...lock, moves: lock.moves.map(q => ({ ...q, id: q.id })).concat({ id: 'recklessdive', p: 0, a: 0, u: 0 }, { id: 'shouldercrash', p: 0, a: 0, u: 0 }) }, d = await recommend(dear, 'swap', lab); // too expensive: a new set is made around the locked ones
    for (const k of lock.keep) if (d.setup) assert.ok(d.setup.moves.some(q => q.id === k));
    line.push(`two locked ${Math.round(r.rate * 100)}%`);
  }
  console.log(id.padEnd(11), `${Math.round(lab.exact(s) * 100)}%`.padStart(4), '->', line.join(' | '));
}
// Shared between the processor cores; a failed check stops everything
if (!isMainThread) for (const id of names.filter((_, i) => i % cores === workerData)) await check(id);
else {
  { // Balance all, in a small world of six Moki
    const ids = Object.keys(MOKI).slice(0, 6), start = Object.fromEntries(ids.map(k => { const m = MOKI[k]; return [k, { el: m.el, el2: m.el2, extra: m.extra, also: m.also, gift: m.gift, ...structuredClone(m.build) }]; })), seen = new Map(), was = JSON.stringify(start);
    const pair = (a, b, n) => { const k = JSON.stringify([a.el, a.el2, a.skills, a.moves, b.el, b.el2, b.skills, b.moves, n]); if (!seen.has(k)) seen.set(k, duel(fighter(a), fighter(b), n)); return seen.get(k); };
    const rate = (k, s, w, n) => { const l = ids.filter(x => x !== k).map(x => pair(s, w[x], n)); return l.reduce((a, b) => a + b) / l.length; }, far = r => Object.values(r).reduce((s, v) => s + off(v), 0); let first;
    const end = await balance(start, { rates: w => { const r = Object.fromEntries(ids.map(k => [k, rate(k, w[k], w, 400)])); first ??= r; return r; }, of: (k, w) => ({ exact: s => rate(k, s, w, 400), test: (l, n) => l.map(s => rate(k, s, w, n)), tick() {} }), tell() {} });
    assert.equal(JSON.stringify(start), was); assert.ok(far(end.rates) <= far(first));
    for (const k of ids) { const b = { skills: end.setups[k].skills, moves: end.setups[k].moves }; assert.deepEqual(cleanBuild(k, b), b, k); assert.ok(attackTotal(b) >= 90); }
    console.log('Balance all:', ids.map(k => `${k} ${Math.round(first[k] * 100)} -> ${Math.round(end.rates[k] * 100)}%`).join(', '));
  }
  await Promise.all(Array.from({ length: cores }, (_, c) => new Promise((ok, no) => { new Worker(new URL(import.meta.url), { workerData: c, argv: process.argv.slice(2) }).on('error', no).on('exit', ok); })));
  console.log(`Recommended setups are allowed and aim at ${GOAL.join('% to ')}%.`);
}
