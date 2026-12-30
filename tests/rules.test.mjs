// Run: node tests/rules.test.mjs   (rules first, then a balance report)
// With --mok=brawlorian the report covers that Mok only; the Moki-Builder adds --live to follow it.
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { CHART, TYPES, cleanChart, factorOf, nextCell } from '../js/types.js';
import { MOKI, BOXES, MOVES, SKILLS, SKILL_MAX, learnable } from '../js/data.js';
import * as R from '../js/rules.js';

const ids = Object.keys(MOKI);
const std = id => ({ cid: id, name: id, build: MOKI[id].build });
const copy = o => structuredClone(o);
// Practice Moki for the rule checks only, so that nothing the family changes can break them.
const dummy = (el, gift, extra) => ({ name: el, el, gift, extra, build: { skills: { hp: 20, atk: 20, def: 20, spd: 20, luk: 20 }, moves: [{ id: 'firstclaw', p: 0, a: 0, u: 0 }] } });
Object.assign(MOKI, { testram: dummy('ember', { atk: 8 }, 'barkbreaker'), testox: dummy('tide', { hp: 8 }, 'saproot'), testeel: dummy('tide', { spd: 8 }, 'cinderspit'), testgiant: dummy('bloom', { hp: 8 }, 'mistmend'), testcat: dummy('bloom', { luk: 8 }, 'coalrush') });

if (isMainThread) {
// Fixed builds for the rule checks, so that editing a Mok never breaks them.
const same = { hp: 20, atk: 20, def: 20, spd: 20, luk: 20 }, mk = (...m) => m.map(id => ({ id, p: 0, a: 0, u: 0 }));
const fix = (id, skills, ...m) => ({ cid: id, name: id, build: { skills: { ...same, ...skills }, moves: mk(...m) } });
const ram = fix('testram', {}, 'coalrush', 'kilnblast', 'cinderspit', 'warcry'), ox = fix('testox', { hp: 50, spd: 8 }, 'undertow', 'geyserjaw', 'mistmend', 'dripdart');
const giant = fix('testgiant', { spd: 8 }, 'pollenhaze', 'stonestance'), cat = fix('testcat', { spd: 27 }, 'creeperlash', 'barkbreaker'), eel = fix('testeel', { spd: 28 }, 'brineburst', 'geyserjaw');

// Suggested builds are legal and spend all 100 skill points.
for (const id of ids) {
  assert.deepEqual(R.cleanBuild(id, MOKI[id].build), MOKI[id].build, id + ' suggested build');
  assert.equal(R.skillTotal(MOKI[id].build), 100, id);
  assert.ok(R.attackTotal(MOKI[id].build) >= 90, id + ' uses most attack points');
}

for (const id of ids) assert.ok(MOKI[id].by.length && MOKI[id].by.every(b => BOXES.includes(b)), id + ' is in a known box');

// Stronger moves miss more and have fewer uses. (Attacks from the Moki-Builder are free: their price follows from their numbers.)
const hits = Object.values(MOVES).filter(m => m.kind === 'hit' && !m.effect && !m.first && !m.status).sort((a, b) => a.power - b.power);
for (let i = 1; i < hits.length; i++) if (hits[i].power > hits[i - 1].power) {
  assert.ok(hits[i].acc < hits[i - 1].acc && hits[i].uses <= hits[i - 1].uses, hits[i].name);
}

// The table of types: 18 by 18, two types multiply, and the battle's own table counts.
{
  assert.equal(TYPES.length, 18); assert.match(CHART, /^[0h12]{324}$/);
  const f = (a, ...d) => R.elementFactor(a, { el: d[0], el2: d[1] });
  assert.deepEqual([f('tide', 'ember'), f('ember', 'tide'), f('plain', 'ghost'), f('ghost', 'plain'), f('drake', 'fairy'), f('electric', 'ground'), f('steel', 'fairy'), f('wild', 'ghost')], [2, 0.5, 0, 0, 0, 0, 2, 1]);
  assert.deepEqual([f('ice', 'sky', 'drake'), f('bloom', 'ember', 'tide'), f('ground', 'steel', 'sky'), f('fairy', 'ember', 'steel')], [4, 1, 0, 0.25]);
  let mine = CHART; for (const want of [0.5, 0, 1, 2]) { mine = nextCell(mine, 'tide', 'ember'); assert.equal(factorOf('tide', 'ember', mine), want); } assert.equal(mine, CHART);
  for (const bad of [null, 5, '', CHART + '1', CHART.replace('0', 'x')]) assert.equal(cleanChart(bad), CHART);
  // A changed table changes the damage; with 0 nothing at all happens to the target
  const none = nextCell(nextCell(CHART, 'ember', 'tide'), 'ember', 'tide'); assert.equal(factorOf('ember', 'tide', nextCell(CHART, 'ember', 'tide')), 0);
  const zero = nextCell(CHART, 'ember', 'tide'); assert.equal(factorOf('ember', 'tide', none), 1);
  for (let seed = 1; seed < 30; seed++) {
    const r = R.resolveTurn(R.newBattle([ram, ox], seed, zero), [2, 3]); assert.equal(r.state.chart, zero); assert.equal(r.state.f[1].hp, r.state.f[1].max); assert.equal(r.state.f[1].burn, 0);
    assert.ok(r.events.some(e => (e.k === 'none' || e.k === 'miss') && e.who === 1));
  }
}
// Every type has enough attacks of its own to fill a fighter.
for (const el of TYPES) assert.ok(Object.values(MOVES).filter(m => m.el === el).length >= 3, el);

// Illegal builds are refused.
const bad = f => { const b = { skills: { ...same }, moves: mk('firstclaw', 'shouldercrash', 'stonestance', 'secondwind') }; assert.ok(R.cleanBuild('testram', b)); f(b); assert.equal(R.cleanBuild('testram', b), null, f.toString()); };
bad(b => { b.skills.hp += 1; });
bad(b => { b.skills.hp = -5; });
bad(b => { b.skills.atk = 51; b.skills.hp = 0; });
bad(b => { b.skills.hp = 1.5; });
bad(b => { b.moves = []; });
bad(b => { b.moves[1] = b.moves[0]; });
bad(b => { b.moves[0].id = Object.keys(MOVES).find(id => !learnable('testram').includes(id)); });
bad(b => { b.moves[0].p = 4; });
bad(b => { b.moves[2].a = 1; });
bad(b => { b.moves[0] = { id: 'recklessdive', p: 3, a: 3, u: 3 }; });
assert.equal(R.cleanBuild('__proto__', MOKI.testram.build), null);
assert.equal(R.cleanBuild('nobody', MOKI.testram.build), null);
assert.equal(R.cleanBuild('testram', null), null);

// Same seed and picks give the same turn; the old state is not touched; uses go down.
const s0 = R.newBattle([ram, ox], 42), before = JSON.stringify(s0);
const t1 = R.resolveTurn(s0, [0, 0]);
assert.deepEqual(t1, R.resolveTurn(s0, [0, 0]));
assert.equal(JSON.stringify(s0), before);
assert.equal(t1.state.f[0].left[0], s0.f[0].left[0] - 1);

// Guard goes first and softens the hit.
{
  const st = R.newBattle([giant, cat], 7);
  const r = R.resolveTurn(st, [1, 0]);
  assert.equal(r.events[0].who, 0);
  const d = r.events.find(e => e.k === 'dmg');
  if (d) assert.ok(d.guard);
  assert.equal(r.state.f[0].guard, false);
}

// Burn hurts exactly three times.
for (let seed = 1; seed < 60; seed++) {
  const st = R.newBattle([ram, ox], seed);
  let r = R.resolveTurn(st, [2, 2]), n = 0;
  if (!r.events.some(e => e.s === 'burn')) continue;
  for (let i = 0; i < 5; i++) { n += r.events.filter(e => e.burn).length; r.state.f[1].left[2] = 2; r = R.resolveTurn(r.state, [3, 2]); r.state.f[0].left[3] = 3; }
  assert.equal(n, 3);
  break;
}

// Weakness covers exactly three attacks of the target, whoever is faster.
for (const [a, b, i] of [[eel, ox, 0], [giant, cat, 0]]) {
  for (let seed = 1; seed < 80; seed++) {
    let st = R.newBattle([a, b], seed), r = R.resolveTurn(st, [i, 0]);
    if (!r.events.some(e => e.s === 'weak')) continue;
    const first = r.events.find(e => e.k === 'use').who === 0;
    let felt = first ? 1 : 0; st = r.state;
    while (st.f[1].weak > 0) { felt++; st.f[1].weak--; }
    assert.equal(felt, 3, a.cid);
    break;
  }
}

// Tiny lasts for three attacks of the opponent and makes them miss more often.
{
  const mouse = fix('mip', { spd: 40, luk: 0 }, 'minimouse', 'saproot'), st = R.newBattle([mouse, ox], 5), was = R.hitChance(st.f[1], st.f[0], st.f[1].moves[3]);
  let r = R.resolveTurn(st, [0, 3]).state; assert.equal(r.f[0].tiny, 3); assert.equal(R.hitChance(r.f[1], r.f[0], r.f[1].moves[3]), Math.max(20, was - 30));
  for (let i = 0; i < 3; i++) { r.winner = null; r.f.forEach(f => { f.hp = f.max; }); r = R.resolveTurn(r, [1, 3]).state; } assert.equal(r.f[0].tiny, 0);
}

// Invisible: goes first, nothing hits it in that turn, and only the next turn is stronger.
for (let seed = 1; seed < 40; seed++) {
  const r = R.resolveTurn(R.newBattle([fix('koko', { spd: 0 }, 'nobodysees', 'sparknip'), cat], seed), [0, 0]);
  assert.equal(r.events[0].who, 0); assert.ok(r.events.some(e => e.k === 'miss' && e.unseen)); assert.equal(r.state.f[0].hp, r.state.f[0].max);
  assert.equal(r.state.f[0].hidden, false); assert.equal(r.state.f[0].power, 1); assert.equal(R.resolveTurn(r.state, [1, 0]).state.f[0].power, 0);
}

// Out of moves: only Scuffle is allowed.
{
  const st = R.newBattle([ram, ox], 3);
  assert.equal(R.legalPick(st.f[0], -1), false);
  st.f[0].left = [0, 0, 0, 0];
  assert.equal(R.legalPick(st.f[0], 0), false);
  assert.equal(R.legalPick(st.f[0], -1), true);
  assert.equal(R.resolveTurn(st, [-1, 0]).events.find(e => e.who === 0 && e.k === 'use').move, 'scuffle');
}

for (const id of ids) assert.ok(learnable(id).length >= 10, id);
}

// ---- balance ---- (thousands of computer battles, shared between the processor cores)
function fight(p, q) {
  let st = R.newBattle([p, q]), n = 0;
  while (st.winner === null && n++ < 200) st = R.resolveTurn(st, [R.cpuPick(st, 0), R.cpuPick(st, 1)]).state;
  assert.ok(st.winner !== null, 'battle must end');
  return [st.winner === 0 ? 1 : st.winner === -1 ? 0.5 : 0, n];
}
const N = 1500;
function job({ a, k, b }) { // a against b with suggested builds, or skill k at 50 against everybody
  let won = 0, turns = 0, n = 0;
  if (!k) for (; n < N; n++) { const [w, t] = fight(std(a), std(b)); won += w; turns += t; }
  else for (const c of ids) for (const d of ids) for (let i = 0; i < 300; i++, n++) {
    const skills = Object.fromEntries(SKILLS.map(s => [s.id, k === 'even' ? 20 : s.id === k ? 50 : 12.5]));
    won += fight({ ...std(c), build: { skills, moves: MOKI[c].build.moves } }, std(d))[0];
  }
  return { a, b, k, rate: won / n, turns: turns / n };
}
if (!isMainThread) for (const j of workerData) parentPort.postMessage(job(j));
else {
  const only = process.argv.find(x => x.startsWith('--mok='))?.slice(6), live = process.argv.includes('--live');
  const jobs = only ? ids.filter(b => b !== only).map(b => ({ a: only, b })) : [...[...SKILLS.map(s => s.id), 'even'].map(k => ({ k })), ...ids.flatMap(a => ids.map(b => ({ a, b })))];
  const cores = Math.max(1, Math.min(8, availableParallelism() - 2)), done = [];
  await Promise.all(Array.from({ length: cores }, (_, c) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % cores === c) });
    w.on('message', m => { done.push(m); if (live) console.log(`PLAYED ${done.length / jobs.length}`); }); w.on('error', no); w.on('exit', ok);
  })));
  assert.equal(done.length, jobs.length);
  const pct = v => Math.round(v * 100), avg = a => { const r = done.filter(d => d.a === a && d.b !== a); return pct(r.reduce((s, d) => s + d.rate, 0) / r.length); };
  if (only) console.log(`WINRATE ${avg(only)}\nRATES ${JSON.stringify(Object.fromEntries(done.map(d => [d.b, d.rate])))}`);
  else {
    console.log('Suggested builds, row beats column (%):\n' + ' '.repeat(11) + ids.map(i => i.slice(0, 7).padStart(8)).join(''));
    for (const a of ids) console.log(a.padEnd(11) + ids.map(b => String(pct(done.find(d => d.a === a && d.b === b).rate)).padStart(8)).join(''));
    const m = done.filter(d => d.a);
    console.log('Average win rate:', ids.map(a => `${a} ${avg(a)}`).join(', '), '| turns per battle:', (m.reduce((s, d) => s + d.turns, 0) / m.length).toFixed(1));
    console.log('\nOne skill at 50, rest shared, against the suggested builds (%):');
    for (const d of done.filter(d => d.k)) console.log(' ', d.k.padEnd(5), pct(d.rate));
  }
  console.log('\nAll rule checks passed.');
}
