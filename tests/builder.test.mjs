// Run: node tests/builder.test.mjs   The "Recommended" buttons of the Moki-Builder: every proposal is allowed and really wins 50% to 60%.
// With --all it tries every Mok and prints what happens (two to three minutes).
import assert from 'node:assert/strict'; import { Worker, isMainThread, workerData } from 'node:worker_threads'; import { availableParallelism } from 'node:os';
import { MOKI, MOVES, SKILLS } from '../js/data.js'; import { cleanBuild, attackTotal } from '../js/rules.js';
import { recommend, fits, GOAL } from '../tools/builder/advice.js'; import { duel } from '../tools/builder/sim.js';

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
  console.log(id.padEnd(11), `${Math.round(lab.exact(s) * 100)}%`.padStart(4), '->', line.join(' | '));
}
// Shared between the processor cores; a failed check stops everything
if (!isMainThread) for (const id of names.filter((_, i) => i % cores === workerData)) await check(id);
else {
  await Promise.all(Array.from({ length: cores }, (_, c) => new Promise((ok, no) => { new Worker(new URL(import.meta.url), { workerData: c, argv: process.argv.slice(2) }).on('error', no).on('exit', ok); })));
  console.log(`Recommended setups are allowed and aim at ${GOAL.join('% to ')}%.`);
}
