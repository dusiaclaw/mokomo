// The keys of both players. They can be changed in Settings; a key is known by its place on the keyboard (`code`), and by the sign printed on it.
import { t } from '../i18n.js';

export const ACTIONS = ['up', 'left', 'down', 'right', 'act'];
const START = [{ up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', act: 'Space' }, { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight', act: 'Enter' }];
const SPARE = [['KeyF'], ['NumpadEnter', 'Numpad0']]; // these work too, as long as the action key is the usual one
// No Ctrl, Alt, Shift, Tab, Esc or F keys: browsers and Windows do things of their own with them.
const GOOD = /^(Key[A-Z]|Digit\d|Numpad(\d|Enter|Add|Subtract|Multiply|Divide|Decimal)|Arrow(Up|Down|Left|Right)|Space|Enter|Backspace|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Backslash|IntlBackslash|Minus|Equal|Backquote)$/;
const SIGNS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', Minus: '-', Equal: '=', Backquote: '`', NumpadEnter: 'Num ⏎', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadDecimal: 'Num .' };
const safe = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

let now = structuredClone(START), signs = {}; // signs: what is printed on a key when it is not what an English keyboard has there
const all = () => now.flatMap(k => Object.values(k));
export const usual = () => JSON.stringify(now) === JSON.stringify(START);
export const usable = code => GOOD.test(code);
/** For saving; undefined while nothing has been changed. */
export const savedKeys = () => (usual() ? undefined : { players: now, signs });
/** Takes saved keys, or the usual ones when they are missing or broken. */
export function useKeys(v) {
  now = structuredClone(START); signs = {};
  const p = v?.players; if (!Array.isArray(p) || p.length !== 2) return;
  const next = p.map(o => Object.fromEntries(ACTIONS.map(a => [a, o?.[a]]))), codes = next.flatMap(o => Object.values(o));
  if (new Set(codes).size !== 10 || !codes.every(c => typeof c === 'string' && GOOD.test(c))) return;
  now = next; for (const c of codes) if (typeof v.signs?.[c] === 'string' && [...v.signs[c]].length === 1) signs[c] = v.signs[c];
}
/** Gives a player's action another key. When that key is taken, the two swap. Returns who had it: [player, action], or null. */
export function setKey(i, action, code, sign = '') {
  const old = now[i][action]; let had = null; if (old === code) return null;
  now.forEach((k, p) => ACTIONS.forEach(a => { if (k[a] === code) { k[a] = old; had = [p, a]; } }));
  now[i][action] = code; if (/^(Key|Digit|Comma|Period|Slash|Semi|Quote|Bracket|Back[sq]|Intl|Minus|Equal)/.test(code) && code !== 'Backspace' && [...sign].length === 1 && sign.trim()) signs[code] = sign.toUpperCase().slice(0, 2);
  if (signs[code] && [...signs[code]].length !== 1) delete signs[code];
  return had;
}
/** Whose key is it, and what does it do? { player, name } or null */
export function find(code) {
  for (const i of [0, 1]) { const a = ACTIONS.find(x => now[i][x] === code); if (a) return { player: i, name: a }; }
  if (!all().includes(code)) for (const i of [0, 1]) if (now[i].act === START[i].act && SPARE[i].includes(code)) return { player: i, name: 'act' };
  return null;
}
/** What to write on the picture of a key (safe for HTML). */
export function sign(i, action) {
  const c = now[i][action];
  return safe(c === 'Space' ? t('Space') : signs[c] ?? SIGNS[c] ?? c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '));
}
/** All of a player's keys in a few words: “WASD + Space”. */
export function inWords(i, act = true) {
  const d = ['up', 'left', 'down', 'right'], s = d.map(a => sign(i, a)), way = d.every(a => now[i][a] === START[1][a]) ? t('Arrow keys') : s.every(x => x.length === 1) ? s.join('') : s.join(' ');
  return way + (act ? ' + ' + sign(i, 'act') : '');
}
