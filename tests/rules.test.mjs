// Run: node tests/rules.test.mjs   (rules first, then a balance report)
import assert from 'node:assert/strict';
import { MOKI, BOXES, MOVES, SKILLS, SKILL_MAX, learnable } from '../js/data.js';
import * as R from '../js/rules.js';

const ids = Object.keys(MOKI);
const std = id => ({ cid: id, name: id, build: MOKI[id].build });
const copy = o => structuredClone(o);

// Suggested builds are legal and spend all 100 skill points.
for (const id of ids) {
  assert.deepEqual(R.cleanBuild(id, MOKI[id].build), MOKI[id].build, id + ' suggested build');
  assert.equal(R.skillTotal(MOKI[id].build), 100, id);
  assert.ok(R.attackTotal(MOKI[id].build) >= 90, id + ' uses most attack points');
}

for (const id of ids) assert.ok(MOKI[id].by.length && MOKI[id].by.every(b => BOXES.includes(b)), id + ' is in a known box');

// Stronger moves miss more and have fewer uses.
const hits = Object.values(MOVES).filter(m => m.kind === 'hit' && !m.effect && !m.first).sort((a, b) => a.power - b.power);
for (let i = 1; i < hits.length; i++) if (hits[i].power > hits[i - 1].power) {
  assert.ok(hits[i].acc < hits[i - 1].acc && hits[i].uses <= hits[i - 1].uses, hits[i].name);
}

// Illegal builds are refused.
const bad = f => { const b = copy(MOKI.cindram.build); f(b); assert.equal(R.cleanBuild('cindram', b), null, f.toString()); };
bad(b => { b.skills.hp += 1; });
bad(b => { b.skills.hp = -5; });
bad(b => { b.skills.atk = 51; b.skills.hp = 0; });
bad(b => { b.skills.hp = 1.5; });
bad(b => { b.moves = []; });
bad(b => { b.moves[1] = b.moves[0]; });
bad(b => { b.moves[0] = { id: 'abysscrash', p: 0, a: 0, u: 0 }; });
bad(b => { b.moves[0].p = 4; });
bad(b => { b.moves[3].a = 1; });
bad(b => { b.moves = ['sunfall', 'kilnblast', 'coalrush', 'sparknip'].map(id => ({ id, p: 0, a: 0, u: 0 })); });
assert.equal(R.cleanBuild('__proto__', MOKI.cindram.build), null);
assert.equal(R.cleanBuild('nobody', MOKI.cindram.build), null);
assert.equal(R.cleanBuild('cindram', null), null);

// Same seed and picks give the same turn; the old state is not touched; uses go down.
const s0 = R.newBattle([std('cindram'), std('tarnox')], 42), before = JSON.stringify(s0);
const t1 = R.resolveTurn(s0, [0, 0]);
assert.deepEqual(t1, R.resolveTurn(s0, [0, 0]));
assert.equal(JSON.stringify(s0), before);
assert.equal(t1.state.f[0].left[0], s0.f[0].left[0] - 1);

// Guard goes first and softens the hit.
{
  const st = R.newBattle([std('mossgnarl'), std('petalynx')], 7);
  const r = R.resolveTurn(st, [3, 2]);
  assert.equal(r.events[0].who, 0);
  const d = r.events.find(e => e.k === 'dmg');
  if (d) assert.ok(d.guard);
  assert.equal(r.state.f[0].guard, false);
}

// Burn hurts exactly three times.
for (let seed = 1; seed < 60; seed++) {
  const st = R.newBattle([std('cindram'), std('tarnox')], seed);
  let r = R.resolveTurn(st, [2, 2]), n = 0;
  if (!r.events.some(e => e.s === 'burn')) continue;
  for (let i = 0; i < 5; i++) { n += r.events.filter(e => e.burn).length; r.state.f[1].left[2] = 2; r = R.resolveTurn(r.state, [3, 2]); r.state.f[0].left[3] = 3; }
  assert.equal(n, 3);
  break;
}

// Weakness covers exactly three attacks of the target, whoever is faster.
for (const [a, b, i] of [['quillfin', 'tarnox', 1], ['mossgnarl', 'petalynx', 0]]) {
  for (let seed = 1; seed < 80; seed++) {
    const A = std(a); if (a === 'mossgnarl') A.build = { skills: copy(MOKI[a].build.skills), moves: [{ id: 'pollenhaze', p: 0, a: 0, u: 0 }, { id: 'stonestance', p: 0, a: 0, u: 0 }] };
    let st = R.newBattle([A, std(b)], seed), r = R.resolveTurn(st, [i, 0]);
    if (!r.events.some(e => e.s === 'weak')) continue;
    const first = r.events.find(e => e.k === 'use').who === 0;
    let felt = first ? 1 : 0; st = r.state;
    while (st.f[1].weak > 0) { felt++; st.f[1].weak--; }
    assert.equal(felt, 3, a);
    break;
  }
}

// Out of moves: only Scuffle is allowed.
{
  const st = R.newBattle([std('cindram'), std('tarnox')], 3);
  assert.equal(R.legalPick(st.f[0], -1), false);
  st.f[0].left = [0, 0, 0, 0];
  assert.equal(R.legalPick(st.f[0], 0), false);
  assert.equal(R.legalPick(st.f[0], -1), true);
  assert.equal(R.resolveTurn(st, [-1, 0]).events.find(e => e.who === 0 && e.k === 'use').move, 'scuffle');
}

// ---- balance ----
function fight(p, q) {
  let st = R.newBattle([p, q]), n = 0;
  while (st.winner === null && n++ < 200) st = R.resolveTurn(st, [R.cpuPick(st, 0), R.cpuPick(st, 1)]).state;
  assert.ok(st.winner !== null, 'battle must end');
  return [st.winner, n];
}
const N = 1500; let turns = 0, fights = 0;
const wins = Object.fromEntries(ids.map(i => [i, 0]));
console.log('Suggested builds, row beats column (%):\n' + ' '.repeat(11) + ids.map(i => i.slice(0, 7).padStart(8)).join(''));
for (const a of ids) {
  let line = a.padEnd(11);
  for (const b of ids) {
    let w = 0;
    for (let i = 0; i < N; i++) { const [win, n] = fight(std(a), std(b)); if (win === 0) w++; else if (win === -1) w += 0.5; turns += n; fights++; }
    if (a !== b) wins[a] += w / N / (ids.length - 1);
    line += String(Math.round(w / N * 100)).padStart(8);
  }
  console.log(line);
}
console.log('Average win rate:', Object.entries(wins).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(', '), '| turns per battle:', (turns / fights).toFixed(1));

console.log('\nOne skill at 50, rest shared, against the suggested builds (%):');
for (const k of [...SKILLS.map(s => s.id), 'even']) {
  let w = 0, n = 0;
  for (const a of ids) for (const b of ids) for (let i = 0; i < 300; i++) {
    const skills = Object.fromEntries(SKILLS.map(s => [s.id, k === 'even' ? 20 : s.id === k ? 50 : 12.5]));
    const [win] = fight({ cid: a, name: a, build: { skills, moves: MOKI[a].build.moves } }, std(b));
    w += win === 0 ? 1 : win === -1 ? 0.5 : 0; n++;
  }
  console.log(' ', k.padEnd(5), Math.round(w / n * 100));
}
for (const id of ids) assert.ok(learnable(id).length === 13 && SKILL_MAX === 50);
console.log('\nAll rule checks passed.');
