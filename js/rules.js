// Battle rules. No screen or network code here, so it can be tested on its own.
// A battle state is plain data; resolveTurn returns a new state and the list of events to show.
import {
  MOVES, SCUFFLE, MOKI, SKILLS, SKILL_POINTS, SKILL_MAX,
  ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX, learnable, typesOf,
} from './data.js';
import { CHART, factorOf } from './types.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;

export const canUpgrade = {
  p: m => m.kind === 'hit' || !!m.heal,
  a: m => m.kind === 'hit' && m.acc < 100,
  u: () => true,
};

export const skillTotal = b => SKILLS.reduce((s, k) => s + b.skills[k.id], 0);
export const moveCost = m => MOVES[m.id].cost + UPGRADE_COST * (m.p + m.a + m.u);
export const attackTotal = b => b.moves.reduce((s, m) => s + moveCost(m), 0);

/** Returns a clean copy of a build, or null when it breaks the rules. Used on everything from the other device. */
export function cleanBuild(cid, b) {
  if (!Object.hasOwn(MOKI, cid) || !b || !b.skills || !Array.isArray(b.moves)) return null;
  const out = { skills: {}, moves: [] };
  for (const k of SKILLS) {
    if (!whole(b.skills[k.id], SKILL_MAX)) return null;
    out.skills[k.id] = b.skills[k.id];
  }
  if (skillTotal(out) > SKILL_POINTS) return null;
  if (b.moves.length < 1 || b.moves.length > MAX_MOVES) return null;
  const allowed = learnable(cid);
  for (const m of b.moves) {
    if (!m || !allowed.includes(m.id) || out.moves.some(x => x.id === m.id)) return null;
    for (const k of ['p', 'a', 'u']) {
      if (!whole(m[k], UPGRADE_MAX) || (m[k] && !canUpgrade[k](MOVES[m.id]))) return null;
    }
    out.moves.push({ id: m.id, p: m.p, a: m.a, u: m.u });
  }
  return attackTotal(out) > ATTACK_POINTS ? null : out;
}

/** A move with its upgrades applied. */
export function upgraded(m) {
  const b = MOVES[m.id], k = 1 + 0.08 * m.p;
  return {
    ...b, id: m.id,
    power: b.power ? Math.round(b.power * k) : 0,
    heal: b.heal ? Math.round(b.heal * k) : 0,
    acc: Math.min(100, b.acc + 5 * m.a),
    uses: b.uses + m.u,
  };
}

export function finalSkills(cid, build) {
  const s = { ...build.skills };
  for (const [k, v] of Object.entries(MOKI[cid].gift)) s[k] += v;
  return s;
}

export const maxHealth = hp => Math.round(120 + hp * 3);

/** chart: the table of strong and weak types for this battle. It is part of the state, so both devices use the same one. */
export function newBattle(players, seed = Math.floor(Math.random() * 2 ** 31), chart = CHART) {
  return {
    turn: 1, chart, rng: seed, winner: null,
    f: players.map(p => {
      const s = finalSkills(p.cid, p.build), max = maxHealth(s.hp);
      const moves = p.build.moves.map(upgraded);
      return { cid: p.cid, name: p.name, s, max, hp: max, moves, left: moves.map(m => m.uses), burn: 0, slow: 0, weak: 0, power: 0, tiny: 0, guard: false, hidden: false };
    }),
  };
}

export const mustScuffle = f => f.left.every(n => n <= 0);
export const legalPick = (f, i) => (i === -1 ? mustScuffle(f) : Number.isInteger(i) && i >= 0 && i < f.moves.length && f.left[i] > 0);
/** -2: does nothing this turn. Only Safari uses it, while the player draws or changes Moki; legalPick never allows it. */
const pickMove = (f, i) => (i === -2 ? { kind: 'none' } : i === -1 ? { ...SCUFFLE, id: 'scuffle' } : f.moves[i]);

/** With two types both count: 2 and 2 give 4, 2 and half cancel out, and 0 always wins. */
export const elementFactor = (moveEl, target, chart = CHART) => typesOf(target).reduce((f, el) => f * factorOf(moveEl, el, chart), 1);

const speed = f => f.s.spd * (f.slow > 0 ? 0.5 : 1);

export function hitChance(a, d, m) {
  const dodge = d.s.luk * 0.45 + clamp((speed(d) - speed(a)) * 0.9, 0, 26);
  return clamp(m.acc - dodge - (d.tiny > 0 ? 30 : 0), 20, 100);
}

export function baseDamage(a, d, m, chart) {
  let v = m.power * (50 + a.s.atk * 1.3) / (56 + d.s.def * 1.1);
  v *= elementFactor(m.el, MOKI[d.cid], chart) * (typesOf(MOKI[a.cid]).includes(m.el) ? 1.12 : 1);
  if (a.power > 0) v *= 1.35;
  if (a.weak > 0) v *= 0.75;
  if (d.guard) v *= 0.35;
  return v;
}

/** Copies what a turn can change. Much faster than structuredClone, which matters for thousands of test battles. */
const copy = st => ({ ...st, f: st.f.map(f => ({ ...f, left: [...f.left] })) });

export function resolveTurn(prev, picks) {
  const st = copy(prev), ev = [];
  const roll = () => { // mulberry32
    st.rng = (st.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(st.rng ^ (st.rng >>> 15), 1 | st.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mvs = st.f.map((f, i) => pickMove(f, picks[i]));
  const hurt = (who, amount, why) => {
    const f = st.f[who];
    f.hp = Math.max(0, f.hp - amount);
    ev.push({ k: 'dmg', who, amount, hp: f.hp, ...why });
  };
  const heal = (who, amount) => {
    const f = st.f[who], v = Math.min(amount, f.max - f.hp);
    f.hp += v;
    ev.push({ k: 'heal', who, amount: v, hp: f.hp });
  };
  const faintCheck = () => {
    const down = st.f.map(f => f.hp <= 0);
    if (!down[0] && !down[1]) return false;
    st.winner = down[0] && down[1] ? -1 : down[0] ? 1 : 0; // -1 is a draw
    down.forEach((d, who) => { if (d) ev.push({ k: 'faint', who }); });
    ev.push({ k: 'end', winner: st.winner });
    return true;
  };

  const rank = mvs.map((m, i) => (m.first ? 1000 : 0) + speed(st.f[i]));
  const tie = roll() < 0.5;
  const order = rank[0] > rank[1] || (rank[0] === rank[1] && tie) ? [0, 1] : [1, 0];

  for (const who of order) {
    const foe = 1 - who, a = st.f[who], d = st.f[foe], m = mvs[who]; if (m.kind === 'none') continue;
    if (picks[who] >= 0) a.left[picks[who]]--;
    ev.push({ k: 'use', who, move: m.id, name: m.name, el: m.el, fx: m.fx, power: m.power || 0, left: [...a.left] });
    if (m.kind === 'self') {
      if (m.heal) heal(who, Math.round(a.max * m.heal / 100));
      // Counts for the next 3 own turns; one is taken off at the end of this turn.
      if (m.effect === 'power') { a.power = 4; ev.push({ k: 'status', who, s: 'power' }); }
      if (m.effect === 'guard') { a.guard = true; ev.push({ k: 'status', who, s: 'guard' }); }
      if (m.effect === 'tiny') { a.tiny = 4; ev.push({ k: 'status', who, s: 'tiny' }); }
      // Unseen until the end of this turn; the surprise makes the next turn's attack stronger.
      if (m.effect === 'hide') { a.hidden = true; a.power = Math.max(a.power, 2); ev.push({ k: 'status', who, s: 'hide' }); }
      continue;
    }
    if (d.hidden) { ev.push({ k: 'miss', who: foe, unseen: true }); continue; }
    if (roll() * 100 >= hitChance(a, d, m)) { ev.push({ k: 'miss', who: foe }); continue; }
    const eff = elementFactor(m.el, MOKI[d.cid], st.chart);
    if (eff === 0) { ev.push({ k: 'none', who: foe }); continue; }
    const crit = roll() * 100 < 4 + a.s.luk * 1.2;
    const amount = Math.max(1, Math.round(baseDamage(a, d, m, st.chart) * (crit ? 1.5 : 1) * (0.92 + roll() * 0.16)));
    hurt(foe, amount, { crit, eff, guard: d.guard });
    if (m.effect === 'drain') heal(who, Math.round(amount / 2));
    if (['burn', 'slow', 'weak'].includes(m.effect) && d.hp > 0) {
      // If the target has already acted this turn, this turn must not count.
      d[m.effect] = m.effect !== 'burn' && foe === order[0] ? 4 : 3;
      ev.push({ k: 'status', who: foe, s: m.effect });
    }
    if (m.effect === 'recoil') hurt(who, Math.max(1, Math.round(amount / 4)), { recoil: true });
    if (faintCheck()) break;
  }

  if (st.winner === null) {
    st.f.forEach((f, who) => { if (f.burn > 0) hurt(who, Math.max(1, Math.round(f.max * 0.05)), { burn: true }); });
    faintCheck();
  }
  for (const f of st.f) {
    f.guard = f.hidden = false;
    for (const k of ['burn', 'slow', 'weak', 'power', 'tiny']) if (f[k] > 0) f[k]--;
  }
  st.turn++;
  return { state: st, events: ev };
}

/** Computer opponent: weighs damage against risk, with a little randomness so it is not predictable. */
export function cpuPick(st, who) {
  const a = st.f[who], d = st.f[1 - who];
  if (mustScuffle(a)) return -1;
  let best = -1, top = -Infinity;
  a.moves.forEach((m, i) => {
    if (a.left[i] <= 0) return;
    let v;
    if (m.kind === 'hit') {
      const hit = hitChance(a, d, m) / 100, dmg = Math.min(d.hp, baseDamage(a, d, m, st.chart));
      v = dmg * hit;
      if (dmg >= d.hp) v += 15 * hit;
      if (dmg && ['burn', 'slow', 'weak'].includes(m.effect) && d[m.effect] === 0) v += 8;
      if (m.effect === 'drain') v += Math.min(dmg / 2, a.max - a.hp) * 0.7;
      if (m.effect === 'recoil') v -= dmg / 5;
    } else if (m.heal) v = Math.min(a.max * m.heal / 100, a.max - a.hp) * 0.75;
    else if (m.effect === 'power') v = a.power > 0 || d.hp < d.max * 0.35 ? 0 : 19;
    else if (m.effect === 'tiny') v = a.tiny > 0 || d.hp < d.max * 0.35 ? 0 : 19;
    else if (m.effect === 'hide') v = a.power > 0 ? 6 : 16;
    else v = d.power > 0 ? 18 : 8;
    v *= 0.8 + Math.random() * 0.4;
    if (v > top) { top = v; best = i; }
  });
  return best;
}
