// Run: node tests/safari.test.mjs   Checks the rules of Safari: homes, levels, battles, catching and saved adventures.
import assert from 'node:assert/strict';
import { MOKI, MOVES, ARENAS } from '../js/data.js'; import * as S from '../js/safari/rules.js';
const ids = Object.keys(MOKI);
for (const id of ids) { assert.ok(S.regionsOf(id).length, id + ' lives nowhere'); assert.ok(S.known(id, 1).some(m => MOVES[m.id].kind === 'hit'), id + ' needs a hit at level 1'); assert.equal(S.known(id, S.UNLOCK.at(-1)).length, MOKI[id].build.moves.length); }
for (const r of Object.values(S.REGIONS)) assert.ok(ARENAS[r.arena]); for (const id of S.STARTERS) assert.ok(MOKI[id]);
// Everybody can be met, the caught ones less often, but those who have grown never
for (const r in S.REGIONS) { const seen = new Set(); for (let i = 0; i < 3000; i++) seen.add(S.pickWild(r, ids, { mip: 1 })); assert.equal(seen.size, S.startersIn(ids).filter(i => S.regionsOf(i).includes(r)).length, r); }
for (const [from, [to, lv]] of Object.entries(S.GROWS)) { assert.ok(MOKI[from] && MOKI[to] && lv > 3 && lv <= S.TOP); assert.ok(!S.startersIn(ids).includes(to) && S.startersIn(ids.filter(i => i !== from)).includes(to)); }
{ const s = S.newAdventure('Kid', {}, 'algo'); assert.ok(!S.canGrow(s, 'algo', ids)); s.caught.algo.lv = 7; assert.ok(S.canGrow(s, 'algo', ids)); assert.equal(S.grow(s, 'algo'), 'molg'); assert.deepEqual(s.team, ['molg']); assert.ok(s.caught.algo.grown && s.caught.molg.lv === 7 && !S.canGrow(s, 'algo', ids) && !S.canGrow(s, 'molg', ids)); assert.deepEqual(S.fromFile(S.toFile(s)), s);
  s.caught.algo = S.newMok(9); assert.ok(!S.canGrow(s, 'algo', ids)); s.caught.molg.lv = 13; S.grow(s, 'molg'); assert.ok(S.canGrow(s, 'algo', ids)); assert.deepEqual(S.clean({ name: 'x', caught: { algo: { lv: 9, grown: true } }, team: ['algo'] }).team, ['mip']); }
for (const tr of S.TRAINERS) for (const m of S.teamOf(tr, ids)) if (S.isGrown(m.cid, ids)) assert.ok(m.lv >= S.GROWS[S.youngOf(m.cid)][1], `${tr.name} has ${m.cid} too early`);
assert.deepEqual([S.cleanLook({}).height, S.cleanLook({}).build, S.cleanLook({ build: 10 }).build, S.cleanLook({ face: 99 }).face], [5, 5, 10, 0]);
const m = S.newMok(1); assert.equal(S.gain(m, 1e6), S.TOP - 1); assert.deepEqual([m.lv, m.xp], [S.TOP, 0]);
// Levels: each takes more battles than the one before, and weak opponents teach little
{ const fights = lv => S.xpFor(lv) / S.xpWon(lv, lv); let all = 0; for (let lv = 1; lv < S.TOP; lv++) { all += fights(lv); if (lv > 1) assert.ok(fights(lv) > fights(lv - 1)); } console.log('battles for a level:', [1, 5, 10, 19].map(l => fights(l).toFixed(1)).join(', '), '| to the top:', Math.round(all)); assert.ok(S.xpWon(12, 3) < S.xpWon(3, 3) / 2 && S.xpWon(5, 8) > S.xpWon(8, 8) * 0.9);
  for (const lv of [3, 8, 15]) assert.ok(S.xpWon(lv, lv) * (1 + S.AGAIN) < S.xpFor(lv), 'catching the same Mok again is never a whole level'); }
// Trainers: three Moki of their type each, the champion last
{ const none = {}; for (const tr of S.TRAINERS) for (const won of [0, 1, 9]) { const team = S.teamOf(tr, ids, won); assert.equal(team.length, 3); for (const m of team) assert.ok([MOKI[m.cid].el, MOKI[m.cid].el2].includes(tr.el) && m.lv <= S.TOP); } assert.deepEqual(S.teamOf(S.TRAINERS[0], ['mip']), []); const last = S.TRAINERS.at(-1); assert.equal(S.waitsFor(last, none, ids), S.TRAINERS.length - 1); assert.equal(S.waitsFor(last, Object.fromEntries(S.TRAINERS.slice(0, -1).map(x => [x.el, 1])), ids), 0); assert.equal(S.waitsFor(S.TRAINERS[0], none, ids), 0); }
// Battles with equal levels: the player wins more often than not, and they do not take for ever
for (const lv of [2, 8, 18]) {
  let won = 0, turns = 0, n = 0; for (const a of ids) for (const b of ids) { let st = S.wildBattle({ cid: a, lv }, { cid: b, lv }, ['a', 'b']); while (st.winner === null) st = S.resolveTurn(st, [S.wildPick({ ...st, f: [st.f[1], st.f[0]] }), S.wildPick(st)]).state; won += st.winner === 0; turns += st.turn; n++; assert.ok(st.turn < 200); }
  console.log(`level ${lv}: won ${Math.round(won / n * 100)}%, ${(turns / n).toFixed(1)} turns`); assert.ok(won / n > 0.5);
}
// Doing nothing for a turn (catching, changing Moki) costs nothing but the turn
{ const st = S.wildBattle({ cid: 'mip', lv: 5 }, { cid: 'pucik', lv: 5 }, ['a', 'b'], 7), { state, events } = S.resolveTurn(st, [-2, 0]); assert.deepEqual(state.f[0].left, st.f[0].left); assert.ok(events.every(e => e.k !== 'use' || e.who === 1)); }
// Catching: weaker and better drawn is better
const f = S.fighter({ cid: 'pucik', lv: 4 }, 'x', true), at = (hp, d) => S.catchChance({ ...f, hp: f.max * hp }, 4, d); assert.ok(at(1, 0) < 0.12 && at(1, 1) < 0.5 && at(0.2, 0.8) > 0.8 && at(0.2, 0) < at(0.2, 1));
const ring = n => Array.from({ length: n }, (_, i) => [0.5 + Math.cos(i / n * 6.283) * 0.4, 0.5 + Math.sin(i / n * 6.283) * 0.4]), wob = ring(90).map(([x, y], i) => [x + Math.sin(i) * 0.03, y]);
assert.ok(S.likeness(ring(80), wob) > 0.9 && S.likeness(ring(80), ring(90).slice(0, 45)) < 0.62 && S.likeness(ring(80), Array.from({ length: 900 }, (_, i) => [(i % 30) / 30, Math.floor(i / 30) / 30])) < 0.75 && S.likeness(ring(80), []) === 0);
// Saves
const s = S.newAdventure('  Kid  ', { hair: 2, shirt: 99 }, 'pucik'); assert.equal(s.name, 'Kid'); assert.equal(s.look.hair, 2); assert.equal(s.look.shirt, 0); { const l = S.cleanLook({ shirt: '#12AB9f', capColor: '#fff', hair: '#123456', skin: 3 }); assert.deepEqual([l.shirt, l.capColor, l.hair, l.skin], ['#12ab9f', 0, 0, 3]); assert.equal(S.cleanLook({ shirt: 4 }).capColor, 4); } assert.deepEqual(S.fromFile(S.toFile(s)), s);
for (const bad of ['', '{}', 'null', '[]', '{"mokomo":"safari"}', '{"mokomo":"safari","adventure":{"name":"","caught":{}}}']) assert.equal(S.fromFile(bad), null);
const odd = S.clean({ name: '<b>', caught: { nobody: {}, mip: { lv: 999, xp: -4, hp: 9 }, __proto__: { lv: 2 } }, team: ['nobody', 'mip', 'mip'], badges: { ember: 2, tide: -1, x: 5 }, at: [1e9, 0] }); assert.deepEqual(odd.team, ['mip']); assert.deepEqual([odd.caught.mip.lv, odd.caught.mip.hp, odd.at, odd.badges], [1, 1, null, { ember: 2 }]);
const box = {}, store = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } }; assert.ok(S.storeAll([{ ...s, id: 'a' }], store)); assert.equal(S.loadAll(store)[0].name, 'Kid'); store.setItem('mokomo-safari-1', '{broken'); assert.deepEqual(S.loadAll(store), []);
console.log('Safari rules are fine.');
