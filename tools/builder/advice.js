// The buttons "Recommended": looks for a small change that brings a Mok between 45% and 55% won battles, and the button "Balance all", which does that for all Moki together. No screen code here, so it can be tested on its own (tests/builder.test.mjs).
// A setup is { el, el2, extra, also, gift, skills, moves, keep }; keep = ids of locked attacks, which are never taken away (their upgrades may change). lab = { exact(setup), test([setups], battles), tick(rate) }; tick may throw to stop the search.
import { MOVES, SKILLS, SKILL_POINTS, SKILL_MAX, ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX } from '../../js/data.js';
import { moveCost, canUpgrade } from '../../js/rules.js';
import { canLearn, MIN_POINTS } from './check.mjs';

export const GOAL = [45, 55]; // the average of all Moki is always 50%, because every win is the defeat of another Mok
export const fits = r => { const p = Math.round(r * 100); return p >= GOAL[0] && p <= GOAL[1]; };
export const off = r => Math.abs(r - (GOAL[0] + GOAL[1]) / 200); // how far from the middle of the goal
const cost = moves => moves.reduce((s, m) => s + moveCost(m), 0), ids = SKILLS.map(k => k.id), UPS = ['p', 'a', 'u'];
const canAdd = (m, k) => canUpgrade[k](MOVES[m.id]) && m[k] < UPGRADE_MAX, withUp = (moves, i, k, d) => moves.map((m, j) => (j === i ? { ...m, [k]: m[k] + d } : m));

// ---------- setups that are allowed ----------
/** Shares out points that are still free. */
function spend(skills) {
  const s = { ...skills }; let left = SKILL_POINTS - ids.reduce((v, k) => v + s[k], 0);
  for (let i = 0; left > 0; i++) if (s[ids[i % 5]] < SKILL_MAX) { s[ids[i % 5]]++; left--; }
  return s;
}
/** Adds or takes off upgrades until the price is right; null when that is not enough. */
function price(moves, least = MIN_POINTS) {
  let l = moves.map(m => ({ ...m }));
  while (cost(l) > ATTACK_POINTS) { const m = l.findLast(x => UPS.some(k => x[k])); if (!m) return null; m[UPS.findLast(k => m[k])]--; }
  while (cost(l) < least && cost(l) + UPGRADE_COST <= ATTACK_POINTS) { const k = UPS.find(x => l.some(m => canAdd(m, x))); if (!k) break; const can = l.filter(m => canAdd(m, k)), m = can.reduce((a, b) => (b[k] < a[k] ? b : a)); m[k]++; }
  return l.length && cost(l) >= MIN_POINTS ? l : null;
}
const locked = (s, m) => !!s.keep?.includes(m.id);
const plain = id => ({ id, p: 0, a: 0, u: 0 });
/** At least two attacks that hurt, one of them of the Mok's own type. */
const sound = (s, moves) => { const hits = moves.filter(m => MOVES[m.id].kind === 'hit'); return hits.length > 1 && hits.some(m => [s.el, s.el2].includes(MOVES[m.id].el)); };
/** A first set of attacks for a Mok whose own set is empty or too expensive. */
function startSet(s) {
  const pool = canLearn(s.el, s.el2, s.extra, s.also).filter(x => MOVES[x].kind === 'hit').sort((a, b) => ([s.el, s.el2].includes(MOVES[b].el) - [s.el, s.el2].includes(MOVES[a].el)) || MOVES[a].cost - MOVES[b].cost), l = s.moves.filter(m => locked(s, m)).map(m => plain(m.id));
  for (const x of pool) if (!l.some(m => m.id === x) && l.length < MAX_MOVES && cost(l) + MOVES[x].cost <= ATTACK_POINTS) l.push(plain(x));
  return price(l);
}

// ---------- small changes ----------
const LEAST = 8; // no skill is taken below this, so that a Mok never ends up without any health or defence
const near = {
  stats: (s, step) => ids.flatMap(a => ids.filter(b => b !== a).map(b => { const d = Math.min(step, s.skills[a] - LEAST, SKILL_MAX - s.skills[b]); return d > 0 && { ...s, skills: { ...s.skills, [a]: s.skills[a] - d, [b]: s.skills[b] + d } }; })).filter(Boolean),
  attacks: s => {
    const out = [], ok = l => { const c = cost(l); if (c >= MIN_POINTS && c <= ATTACK_POINTS) out.push({ ...s, moves: l }); };
    s.moves.forEach((m, i) => UPS.forEach(k => { if (canAdd(m, k)) ok(withUp(s.moves, i, k, 1)); if (!m[k]) return; const less = withUp(s.moves, i, k, -1); ok(less); less.forEach((n, j) => UPS.forEach(q => { if ((j !== i || q !== k) && canAdd(n, q)) ok(withUp(less, j, q, 1)); })); }));
    return out;
  },
  swap: s => {
    const pool = canLearn(s.el, s.el2, s.extra, s.also).filter(x => !s.moves.some(m => m.id === x)), sets = [];
    for (const x of pool) { if (s.moves.length < MAX_MOVES) sets.push([...s.moves, plain(x)]); s.moves.forEach((old, i) => { if (!locked(s, old)) sets.push(s.moves.map((m, j) => (j === i ? plain(x) : m))); }); }
    return sets.flatMap(l => [price(l), price(l, ATTACK_POINTS - UPGRADE_COST + 1)]).filter((l, i, all) => l && sound(s, l) && !(i % 2 && JSON.stringify(l) === JSON.stringify(all[i - 1]))).map(moves => ({ ...s, moves }));
  },
};
const STEPS = { stats: [8, 4, 2], attacks: [1], swap: [1] };

/** Goes in small steps towards the middle of the goal and stops as soon as the goal is safely reached. */
async function climb(start, kind, lab) {
  let now = start, rate = await lab.exact(now);
  for (let round = 0, k = 0; round < 20 && k < STEPS[kind].length && off(rate) > 0.035; round++) {
    lab.tick(rate);
    const list = near[kind](now, STEPS[kind][k]), rough = await lab.test(list, kind === 'swap' ? 36 : 60); // many sets of attacks: a shorter look at each, but more of them get a second one
    const top = list.map((s, i) => [s, rough[i]]).sort((a, b) => off(a[1]) - off(b[1])).slice(0, kind === 'swap' ? 6 : 4).map(x => x[0]); if (!top.length) break;
    lab.tick(rate);
    const fine = await lab.test(top, 300), i = fine.reduce((b, r, j) => (off(r) < off(fine[b]) ? j : b), 0);
    if (off(fine[i]) > off(rate) - 0.004) { k++; continue; }
    const real = await lab.exact(top[i]); if (off(real) >= off(rate)) { k++; continue; }
    now = top[i]; rate = real;
  }
  return { setup: now, rate, ok: fits(rate) };
}
function begin(s, kind) {
  if (kind === 'stats') return s.moves.length ? { ...s, skills: spend(s.skills) } : null;
  const moves = price(s.moves) || (kind === 'swap' ? startSet(s) : null); return moves && { ...s, moves };
}
/** kind: 'stats' (the five skills), 'attacks' (upgrades of the chosen attacks) or 'swap' (other attacks).
 *  Returns { ok, setup, rate }; when that is not possible also `instead`: { kinds, ok, setup, rate }, the first other way that works, or else (ok: false) the one that comes closest. */
export async function recommend(s, kind, lab) {
  const from = begin(s, kind), mine = from ? await climb(from, kind, lab) : { ok: false, setup: null, rate: null };
  if (mine.ok) return mine;
  let best = null;
  for (const way of { stats: [['attacks'], ['swap'], ['swap', 'stats']], attacks: [['stats'], ['swap'], ['swap', 'stats']], swap: [['stats'], ['swap', 'stats']] }[kind]) {
    let at = s, r = null;
    for (const k of way) { const b = begin(at, k); r = b && (k === kind && at === s ? mine : await climb(b, k, lab)); if (!r?.setup) break; at = r.setup; }
    if (r?.ok) return { ...mine, instead: { kinds: way, ...r } };
    if (r?.setup && (!best || off(r.rate) < off(best.rate))) best = { kinds: way, ...r };
  }
  return { ...mine, instead: best };
}

/** Balances all Moki together: always the one that is furthest off, against the others as they are by then. Stats are tried first, then upgrades, then other attacks.
 *  setups = { id: setup }. lab = { rates(setups): { id: rate }, of(id, setups): a lab for recommend(), tell({ id: rate }) }; tell may throw to stop.
 *  Returns the best state on the way: { setups, rates }. */
export async function balance(setups, lab) {
  let world = { ...setups }, best = null; const tries = {}, score = r => { const l = Object.values(r); return l.filter(v => !fits(v)).length * 10 + l.reduce((s, v) => s + off(v), 0); };
  for (let turn = 0; turn < Object.keys(world).length * 3; turn++) {
    const rates = await lab.rates(world); lab.tell(rates);
    if (!best || score(rates) < score(best.rates)) best = { setups: world, rates };
    const id = Object.keys(world).filter(k => !fits(rates[k]) && (tries[k] || 0) < 3).sort((a, b) => off(rates[b]) - off(rates[a]))[0]; if (!id) break;
    tries[id] = (tries[id] || 0) + 1;
    const r = await recommend(world[id], 'stats', lab.of(id, world)), pick = [r, r.instead].filter(x => x?.setup).sort((a, b) => (b.ok - a.ok) || off(a.rate) - off(b.rate))[0];
    if (pick && off(pick.rate) < off(rates[id]) - 0.005) world = { ...world, [id]: pick.setup };
  }
  return best;
}
