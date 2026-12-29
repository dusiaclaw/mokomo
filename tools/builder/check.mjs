// Rules for a Mok edited in the Moki-Builder. Used by the page (live hints) and by the script (final word).
import { TYPES, MOVES, ATTACK_POINTS, MAX_MOVES, UPGRADE_MAX } from '../../js/data.js';
import { moveCost, canUpgrade } from '../../js/rules.js';
import { PARTS } from '../../js/parts.js';

export { TYPES };
export const SIZE = { min: 0.6, max: 1.4, step: 0.05 }; // how big a Mok may be, 1 = as its 3D model was built
export const MIN_POINTS = 90; // suggested attacks should use most of the 100 points
export const canLearn = (el, el2, extra) => Object.keys(MOVES).filter(id => MOVES[id].el === el || MOVES[id].el === el2 || MOVES[id].el === 'wild' || id === extra);
export const canBorrow = (el, el2) => Object.keys(MOVES).filter(id => MOVES[id].el !== el && MOVES[id].el !== el2 && MOVES[id].el !== 'wild');

/** edit = { name, el, el2 (null for none), extra, moves, paint (chosen colours, { part: '#rrggbb' }), size (1 = as built) }. Returns a list of problems in plain words; empty means fine. */
export function problems(id, edit, all) {
  const out = [], { name, el, el2 = null, extra, moves, paint = {}, size = 1 } = edit || {};
  if (!Object.hasOwn(all, id)) return ['This Mok does not exist.'];
  if (typeof name !== 'string' || !/^\p{Lu}\p{Ll}{2,11}$/u.test(name)) out.push('The name needs 3 to 12 letters, starting with a capital: no spaces, digits or signs.');
  else if (Object.entries(all).some(([k, m]) => k !== id && m.name.toLowerCase() === name.toLowerCase())) out.push(`Another Mok is already called ${name}.`);
  if (!paint || typeof paint !== 'object' || Object.entries(paint).some(([k, v]) => !Object.hasOwn(PARTS[id] || {}, k) || typeof v !== 'string' || !/^#[0-9a-f]{6}$/.test(v))) out.push('One of the colours does not fit this Mok.');
  if (typeof size !== 'number' || !(size >= SIZE.min && size <= SIZE.max) || Math.round(size * 100) / 100 !== size) out.push(`The size must be between ${SIZE.min * 100}% and ${SIZE.max * 100}%.`);
  if (!TYPES.includes(el)) return [...out, 'Choose a type.'];
  if (el2 !== null && (!TYPES.includes(el2) || el2 === el)) return [...out, 'The second type must be a different type, or none.'];
  if (!canBorrow(el, el2).includes(extra)) out.push('The borrowed attack must come from another type.');
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > MAX_MOVES) return [...out, `Choose 1 to ${MAX_MOVES} attacks.`];
  const known = canLearn(el, el2, extra), seen = new Set();
  for (const m of moves) {
    if (!m || !known.includes(m.id)) { out.push(`${MOVES[m?.id]?.name || 'An attack'} does not fit this type.`); continue; }
    if (seen.has(m.id)) out.push(`${MOVES[m.id].name} is chosen twice.`);
    seen.add(m.id);
    for (const k of ['p', 'a', 'u']) if (!Number.isInteger(m[k]) || m[k] < 0 || m[k] > UPGRADE_MAX || (m[k] && !canUpgrade[k](MOVES[m.id]))) { out.push(`${MOVES[m.id].name} has an upgrade that is not allowed.`); break; }
  }
  if (!out.length) {
    const sum = moves.reduce((s, m) => s + moveCost(m), 0);
    if (sum > ATTACK_POINTS) out.push(`The attacks cost ${sum} points. The limit is ${ATTACK_POINTS}.`);
    else if (sum < MIN_POINTS) out.push(`The attacks cost only ${sum} points. Use at least ${MIN_POINTS}.`);
  }
  return out;
}

/** The text of js/moki.js. */
export function mokiFile(all) {
  const j = v => JSON.stringify(v);
  return `// The Moki. The Moki-Builder (tools/builder) rewrites this file, so keep it plain data without comments inside.
// Mokopedia: look (what it looks like), text (how it lives), fact (fun fact), drawn (day of the drawing, year-month-day), drawing (its picture, if there is one).
// el: the type, el2: a second type if it has one. by: whose Library box it is in (more than one for a shared creation). gift: free skill points on top of the 100.
// extra: one move borrowed from another type. glb: optional 3D model file that replaces the built-in body (see README).
// paint: colours that differ from the 3D model, by part (see js/parts.js).
// size: how big it is in battles and in the Mokopedia, 1 (or nothing) = as its 3D model was built. In the games for two all Moki are equally big.
// build: the suggested setup; p, a and u are upgrades of power, accuracy and uses.
export const MOKI = {
${Object.entries(all).map(([id, m]) => {
    const { build, ...rest } = m;
    return `  ${j(id)}: {\n${Object.entries(rest).map(([k, v]) => `    ${j(k)}: ${j(v)},`).join('\n')}\n    "build": {\n      "skills": ${j(build.skills)},\n      "moves": [\n${build.moves.map(x => '        ' + j(x)).join(',\n')}\n      ]\n    }\n  }`;
  }).join(',\n')}
};
`;
}
