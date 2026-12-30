// How often a Mok wins, in %, against all other Moki with their suggested setups. Same way of counting as tests/rules.test.mjs.
// The battles are played by workers (sim.js); results are remembered in this browser until a Mok, an attack or the rules change.
import { MOKI, SKILLS } from '../../js/data.js';
import { CHART } from '../../js/types.js';
import { upgraded } from '../../js/rules.js';
import { hash } from '../../js/fingerprint.js';

const KEEP = 'moki-builder-rates', N = 1000;
const known = new Map(); // "a b" (fingerprints) -> how often a beats b
let stamp = '';
/** What counts in a battle. */
export const fighter = m => ({ el: m.el, el2: m.el2 || undefined, gift: m.gift, build: { skills: m.skills || m.build.skills, moves: m.moves || m.build.moves } });
const key = f => hash(JSON.stringify([f.el, f.el2 || '', SKILLS.map(k => [f.build.skills[k.id], f.gift[k.id] || 0]), f.build.moves.map(m => { const { el, kind, power, heal, acc, uses, effect, first } = upgraded(m); return [el, kind, power, heal, acc, uses, effect || '', !!first]; })]));
const put = (a, b, rate) => { known.set(`${a} ${b}`, rate); known.set(`${b} ${a}`, 1 - rate); };

// ---------- the workers ----------
let crew = [], queue = [];
const size = Math.max(2, Math.min(12, (globalThis.navigator?.hardwareConcurrency || 4) - 2));
function next(w) {
  const job = w.job = queue.shift(); if (!job) return;
  w.onmessage = v => { job.ok(v.data); next(w); }; w.onerror = () => { job.no(Error('The test battles stopped.')); next(w); };
  w.postMessage({ a: job.a, foes: job.foes, n: job.n });
}
function play(a, foes, n) {
  if (!crew.length) crew = Array.from({ length: size }, () => new Worker('/tools/builder/sim.js', { type: 'module' }));
  return new Promise((ok, no) => { queue.push({ a, foes, n, ok, no }); const free = crew.find(w => !w.job); if (free) next(free); });
}
/** After an own attack has changed: the workers load the new attacks. */
export function restart() { crew.forEach(w => w.terminate()); crew = []; }
/** Forgets the battles that have not started yet. */
export function stopAll() { queue.splice(0).forEach(j => j.no(Error('stopped'))); }

// ---------- results ----------
export async function open() {
  stamp = hash(await (await fetch('/js/rules.js')).text() + CHART);
  try { const s = JSON.parse(localStorage.getItem(KEEP)); if (s?.stamp === stamp) for (const [k, v] of Object.entries(s.rates)) put(...k.split(' '), v); } catch { /* nothing stored */ }
}
function keep() {
  const keys = Object.values(MOKI).map(m => key(fighter(m))), rates = {};
  keys.forEach((a, i) => keys.slice(i + 1).forEach(b => { const r = known.get(`${a} ${b}`); if (r !== undefined) rates[`${a} ${b}`] = Number(r.toFixed(4)); }));
  try { localStorage.setItem(KEEP, JSON.stringify({ stamp, rates })); } catch { /* private window */ }
}
// world: other setups than the saved ones, { id: setup }; used while all Moki are balanced together
const foesOf = (id, world = MOKI) => Object.keys(world).filter(k => k !== id).map(k => fighter(world[k]));
const average = l => l.reduce((s, v) => s + v, 0) / l.length;
/** What is known already for fighter f in the place of Mok id, or null. */
export function ready(id, f = fighter(MOKI[id]), world) { const a = key(f), l = foesOf(id, world).map(b => known.get(`${a} ${key(b)}`)); return l.includes(undefined) ? null : average(l); }
/** How often f wins in the place of Mok id, 0 to 1. */
export async function rateOf(id, f = fighter(MOKI[id]), world) {
  const a = key(f), todo = foesOf(id, world).filter(b => !known.has(`${a} ${key(b)}`)), parts = [];
  for (let i = 0; i < todo.length; i += 3) parts.push(todo.slice(i, i + 3));
  await Promise.all(parts.map(async foes => { const r = await play(f, foes, N); foes.forEach((b, i) => put(a, key(b), r[i])); }));
  return ready(id, f, world);
}
/** Quick estimates for many fighters at once. */
export const estimate = (id, list, n, world) => { const foes = foesOf(id, world); return Promise.all(list.map(async f => average(await play(f, foes, n)))); };
/** All Moki, one after the other; done(id) after each. */
export async function rateAll(done) { for (const id of Object.keys(MOKI)) { if (ready(id) === null) await rateOf(id); done(id); } keep(); }
/** The exact results that a build has just measured: { other Mok: rate }. */
export function learn(id, rates) { const a = key(fighter(MOKI[id])); for (const [k, r] of Object.entries(rates || {})) if (MOKI[k]) put(a, key(fighter(MOKI[k])), r); keep(); }
