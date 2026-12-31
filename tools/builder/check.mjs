// Rules for a Mok edited in the Moki-Builder. Used by the page (live hints) and by the script (final word).
import { TYPES, MOVES, MOKI, SKILLS, SKILL_POINTS, SKILL_MAX, ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX } from '../../js/data.js';
import { OWN_MOVES } from '../../js/ownmoves.js'; import { PL } from '../../js/i18n.js';
import { moveCost, canUpgrade } from '../../js/rules.js';
import { PARTS } from '../../js/parts.js';
import { MATERIALS } from './densities.mjs';
import { ANIMATIONS } from '../../js/looks.js';

export { TYPES };
export const TALL = { min: 30, max: 250, step: 5 }; // how tall a Mok may be, in % of a metre: from 0.3 m to 2.5 m, so that the battle camera shows both Moki well
export const METRE = 0.6; // so many metres is one unit of the 3D world. One scale for everybody: a child in Safari is then about 1 m tall
export const MIN_POINTS = 90; // suggested attacks should use most of the 100 points
export const canLearn = (el, el2, extra, also) => Object.keys(MOVES).filter(id => MOVES[id].el === el || MOVES[id].el === el2 || MOVES[id].el === 'wild' || id === extra || [].concat(also).includes(id)); // also: a few Moki borrow more attacks, one id or a list
export const canBorrow = (el, el2) => Object.keys(MOVES).filter(id => MOVES[id].el !== el && MOVES[id].el !== el2 && MOVES[id].el !== 'wild');

const plain = (text, ...fill) => text.replace(/\{(\d)\}/g, (_, i) => fill[i]);
/** edit = { name, height ('1.2 m'), weight ('38 kg'), skills, el, el2 (null for none), extra, moves, paint (chosen colours, { part: '#rrggbb' }), size (1 = as built), material (densities.mjs) }. say translates the texts (English without it). Returns a list of problems in plain words; empty means fine. */
export function problems(id, edit, all, say = plain) {
  const out = [], { name, el, el2 = null, extra, moves, paint = {}, size = 1, height, weight, material, skills, keep = [] } = edit || {};
  if (!Object.hasOwn(all, id)) return [say('This Mok does not exist.')];
  if (name === all[id].name); // a name given by hand, like Moskelekotikon, may stay
  else if (typeof name !== 'string' || !/^(?=.{3,12}$)(\p{Lu}\p{Ll}*\.? )?\p{Lu}\p{Ll}+$/u.test(name)) out.push(say('The name needs 3 to 12 letters, starting with a capital. Two words are fine, like Mr. Mok. No digits or other signs.'));
  else if (Object.entries(all).some(([k, m]) => k !== id && m.name.toLowerCase() === name.toLowerCase())) out.push(say('Another Mok is already called {0}.', name));
  if (!paint || typeof paint !== 'object' || Object.entries(paint).some(([k, v]) => !Object.hasOwn(PARTS[id] || {}, k) || typeof v !== 'string' || !/^#[0-9a-f]{6}$/.test(v))) out.push(say('One of the colours does not fit this Mok.'));
  const cm = Math.round(parseFloat(height) * 100), kept = height === all[id].height && size === (all[id].size || 1); // size: the factor for the 3D model, height: how tall that makes it
  if (!kept && (typeof size !== 'number' || !(size > 0.05 && size < 10) || Math.round(size * 1000) / 1000 !== size || !/^\d(\.\d\d?)? m$/.test(height) || cm < TALL.min || cm > TALL.max)) out.push(say('The size must be between {0}% and {1}%.', TALL.min, TALL.max));
  if (!Object.hasOwn(MATERIALS, material)) out.push(say('Choose what the Mok is made of.'));
  if (!/^\d{1,5}(\.\d\d?)? kg$/.test(weight) || !(parseFloat(weight) > 0)) out.push(say('The weight is not right.'));
  const points = SKILLS.map(k => skills?.[k.id]), used = points.reduce((s, v) => s + v, 0);
  if (points.some(v => !Number.isInteger(v) || v < 0 || v > SKILL_MAX)) out.push(say('One of the skills is not allowed.'));
  else if (used !== SKILL_POINTS) out.push(say('The skills use {0} points. They must use exactly {1}.', used, SKILL_POINTS));
  if (!TYPES.includes(el)) return [...out, say('Choose a type.')];
  if (el2 !== null && (!TYPES.includes(el2) || el2 === el)) return [...out, say('The second type must be a different type, or none.')];
  if (!canBorrow(el, el2).includes(extra)) out.push(say('The borrowed attack must come from another type.'));
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > MAX_MOVES) return [...out, say('Choose 1 to {0} attacks.', MAX_MOVES)];
  const known = canLearn(el, el2, extra, all[id].also), seen = new Set();
  for (const m of moves) {
    if (!m || !known.includes(m.id)) { out.push(say('{0} does not fit this type.', say(MOVES[m?.id]?.name || 'An attack'))); continue; }
    if (seen.has(m.id)) out.push(say('{0} is chosen twice.', say(MOVES[m.id].name)));
    seen.add(m.id);
    for (const k of ['p', 'a', 'u']) if (!Number.isInteger(m[k]) || m[k] < 0 || m[k] > UPGRADE_MAX || (m[k] && !canUpgrade[k](MOVES[m.id]))) { out.push(say('{0} has an upgrade that is not allowed.', say(MOVES[m.id].name))); break; }
  }
  if (!Array.isArray(keep) || new Set(keep).size !== keep.length || keep.some(k => !seen.has(k))) out.push(say('Only attacks the Mok has can be locked.'));
  if (!out.length) {
    const sum = moves.reduce((s, m) => s + moveCost(m), 0);
    if (sum > ATTACK_POINTS) out.push(say('The attacks cost {0} points. The limit is {1}.', sum, ATTACK_POINTS));
    else if (sum < MIN_POINTS) out.push(say('The attacks cost only {0} points. Use at least {1}.', sum, MIN_POINTS));
  }
  return out;
}

// ---------- Attacks made in the builder ----------
export const LIMITS = { power: [10, 70], acc: [50, 100], uses: [1, 12], heal: [10, 40] };
export const DOES = ['hit', 'heal', 'power', 'guard', 'tiny', 'hide'];           // what an attack is for
export const EXTRAS = ['', 'slow', 'weak', 'burn', 'drain', 'recoil'];             // what a hit does besides damage
export const LOOKS = ['bolt', 'spray', 'melee', 'sky'];                          // the standard animations of a hit
/** The price in attack points. It follows from the numbers and fits the attacks that were already in the game to within a few points. */
export function priceOf({ does, power, acc, uses, heal, effect, first }) {
  if (does !== 'hit') { const [cost, usual] = { heal: [heal, 2], power: [15, 3], guard: [14, 4], tiny: [20, 2], hide: [22, 3] }[does]; return Math.max(8, Math.round(does === 'heal' ? cost * (0.4 + uses * 0.3) : cost + (uses - usual) * 3)); }
  const worth = power * acc / 100, usual = Math.max(2, Math.min(12, 12 - (worth - 16.7) * 0.5));
  return Math.max(8, Math.round(10 + (worth - 16.7) * 1.6 + (uses - usual) * 0.5 + ({ slow: 6, weak: 13, burn: 17, drain: 12, recoil: -9 }[effect] || 0) + (first ? 7 : 0)));
}
/** The animations that fit what the attack does: [key, name]. An empty choice is the usual one of its type. */
export const looksFor = f => ANIMATIONS[f.does === 'hit' ? f.fx : 'aura'] || {};
/** What the form holds for an attack, or for a new one. */
export const formOf = m => m ? { name: m.name, namePl: m.pl.name, text: m.text, textPl: m.pl.text, el: m.el, does: m.kind === 'hit' ? 'hit' : m.heal ? 'heal' : m.effect, effect: m.kind === 'hit' ? m.effect || '' : '', first: !!m.first, power: m.power || 25, acc: m.acc, uses: m.uses, heal: m.heal || 22, fx: m.kind === 'hit' ? m.fx : 'bolt', look: m.look || '', idea: m.idea, status: m.status }
  : { name: '', namePl: '', text: '', textPl: '', el: 'plain', does: 'hit', effect: '', first: false, power: 25, acc: 90, uses: 7, heal: 22, fx: 'bolt', look: '', idea: '', status: 'draft' };
/** The form as an attack for the game. A language that was left empty gets the text of the other one. old: the attack before the change. */
export function moveOf(f, old, today) {
  const hit = f.does === 'hit', tidy = v => String(v ?? '').trim().replace(/\s+/g, ' '), en = tidy(f.name), pl = tidy(f.namePl), a = tidy(f.text), b = tidy(f.textPl), first = hit ? !!f.first : f.does === 'guard' || f.does === 'hide', effect = hit ? f.effect : f.does === 'heal' ? '' : f.does;
  return { name: en || pl, el: f.el, kind: hit ? 'hit' : 'self', cost: priceOf(f), ...(hit && { power: f.power }), ...(f.does === 'heal' && { heal: f.heal }), acc: hit ? f.acc : 100, uses: f.uses, fx: hit ? f.fx : 'aura', ...(f.look && { look: f.look }), ...(effect && { effect }), ...(first && { first }), text: a || b, pl: { name: pl || en, text: b || a }, idea: tidy(f.idea), status: f.status, made: old?.made || today };
}
const users = id => Object.keys(MOKI).filter(k => MOKI[k].extra === id || [].concat(MOKI[k].also).includes(id) || MOKI[k].build.moves.some(m => m.id === id));
/** f = the form, id = the attack it changes, or null for a new one. Returns a list of problems; empty means fine. */
export function moveProblems(id, f, say = plain) {
  const out = [], fits = (v, [lo, hi]) => Number.isInteger(v) && v >= lo && v <= hi;
  if (id !== null && !Object.hasOwn(OWN_MOVES, id)) return [say('Only attacks made in the builder can be changed here.')];
  if (!f || typeof f !== 'object' || !DOES.includes(f.does) || !EXTRAS.includes(f.effect) || !LOOKS.includes(f.fx) || (f.look && !Object.hasOwn(looksFor(f), f.look)) || !['draft', 'final'].includes(f.status) || ![...TYPES, 'wild'].includes(f.el)) return [say('One of the choices is not allowed.')];
  for (const [k, range] of Object.entries(LIMITS)) if (!fits(f[k], range)) return [say('One of the numbers is not allowed.')];
  const m = moveOf(f), old = id && OWN_MOVES[id];
  if (!m.name) return [say('Give the attack a name.')];
  for (const n of new Set([m.name, m.pl.name])) if (!/^\p{L}[\p{L}\p{N} !?.’'-]{2,21}$/u.test(n)) { out.push(say('The name needs 3 to 22 letters. Spaces, digits and ! ? . - are fine.')); break; }
  const taken = Object.entries(MOVES).some(([k, x]) => k !== id && [x.name, PL[x.name]].some(n => n && [m.name, m.pl.name].some(q => q.toLowerCase() === n.toLowerCase()))) || (Object.hasOwn(PL, m.name) && m.name !== old?.name);
  if (taken) out.push(say('Another attack is already called that.'));
  if (!m.text) out.push(say('Describe in one sentence what the attack does.'));
  if ([m.text, m.pl.text].some(x => x.length > 110)) out.push(say('The description is too long: at most {0} letters.', 110));
  if (Object.hasOwn(PL, m.text) && m.text !== old?.text) out.push(say('Another text in the game says exactly that. Change the description a little.'));
  if (m.idea.length > 400) out.push(say('The idea is too long: at most {0} letters.', 400));
  if ([m.text, m.pl.text, m.idea].some(x => /[<>{}&"`\\]/.test(x))) out.push(say('Please leave out the signs < > { } & " and similar ones.'));
  if (m.cost > 60) out.push(say('This attack is too strong: it would cost {0} points. The limit is {1}.', m.cost, 60));
  const stuck = id ? users(id).filter(k => { // Moki that could no longer keep it
    const c = MOKI[k], mine = c.build.moves, sum = mine.reduce((s, x) => s + (x.id === id ? m.cost : MOVES[x.id].cost) + UPGRADE_COST * (x.p + x.a + x.u), 0), own = mine.find(x => x.id === id);
    return ![c.el, c.el2, 'wild'].includes(m.el) && c.extra !== id && ![].concat(c.also).includes(id) || c.extra === id && [c.el, c.el2, 'wild'].includes(m.el) || own && (sum > ATTACK_POINTS || sum < MIN_POINTS || (own.p && m.kind !== 'hit' && !m.heal) || (own.a && (m.kind !== 'hit' || m.acc >= 100)));
  }) : [];
  if (stuck.length) out.push(say('{0} would no longer be allowed to use this attack. Take it off there first.', stuck.map(k => MOKI[k].name).join(', ')));
  return out;
}
export function dropProblems(id, say = plain) {
  if (!Object.hasOwn(OWN_MOVES, id)) return [say('Only attacks made in the builder can be changed here.')];
  const who = users(id); return who.length ? [say('{0} still uses this attack. Take it off there first.', who.map(k => MOKI[k].name).join(', '))] : [];
}
/** The text of js/ownmoves.js; its first lines stay as they are. */
export const movesFile = (before, all) => before.slice(0, before.indexOf('export const')) + `export const OWN_MOVES = {\n${Object.entries(all).map(([id, m]) => `  ${JSON.stringify(id)}: ${JSON.stringify(m)},\n`).join('')}};\n`;

/** The text of js/moki.js. */
export function mokiFile(all) {
  const j = v => JSON.stringify(v);
  return `// The Moki. The Moki-Builder (tools/builder) rewrites this file, so keep it plain data without comments inside.
// Mokopedia: look (what it looks like), text (how it lives), fact (fun fact), drawn (day of the drawing, year-month-day), drawing (its picture, if there is one).
// el: the type, el2: a second type if it has one. by: whose Library box it is in (more than one for a shared creation). gift: free skill points on top of the 100.
// extra: one move borrowed from another type. also: a second one, for a few Moki. glb: optional 3D model file that replaces the built-in body (see README).
// paint: colours that differ from the 3D model, by part (see js/parts.js).
// size: how big it is in battles and in the Mokopedia, 1 (or nothing) = as its 3D model was built. height follows from it: one unit of the model is 0.6 m. In the games for two all Moki are equally big.
// material: what it is made of (tools/builder/densities.mjs). weight follows from it: volume of the 3D model x density. The Moki-Builder works out height and weight, please do not type them by hand.
// keep: attacks that are locked in the Moki-Builder: its buttons "Recommended" and "Balance all" never take them away.
// build: the suggested setup; p, a and u are upgrades of power, accuracy and uses.
export const MOKI = {
${Object.entries(all).map(([id, m]) => {
    const { build, ...rest } = m;
    return `  ${j(id)}: {\n${Object.entries(rest).map(([k, v]) => `    ${j(k)}: ${j(v)},`).join('\n')}\n    "build": {\n      "skills": ${j(build.skills)},\n      "moves": [\n${build.moves.map(x => '        ' + j(x)).join(',\n')}\n      ]\n    }\n  }`;
  }).join(',\n')}
};
`;
}
