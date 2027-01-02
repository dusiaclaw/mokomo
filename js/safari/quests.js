// What there is to do besides battles: treasures lying around, errands for the townspeople, a rival painter, and the poster in the house. Only the facts and the rules; js/safari/play.js shows them.
import { spread } from './scale.js';
import { MOKI, typesOf } from '../data.js';

// ---------- treasures ----------
/** Five in every area: two tubes of paint and three pages of an old sketchbook. */
const SPOTS = {
  meadow: [[42, 42], [-8, 70.5], [49, 68], [-28.5, 29], [-35, 62]],
  forest: [[-92.5, 22.5], [-44, 33.5], [-82, -8], [-56.5, 65.5], [-103.5, -21.5]],
  beach: [[31, 80], [6.5, 83.5], [-25, 90.5], [-55, 74], [60, 77]],
  hollow: [[52, 24], [99.5, 45], [83.5, 26], [105, -27], [85.5, 63]],
  mountain: [[38.5, -20], [42.5, -60.5], [52.5, -84], [89, -53], [14, -38]],
  volcano: [[-13, -84], [-12.5, -48.5], [-89.5, -37.5], [-56.5, -60.5], [-54.5, -26]],
};
export const TREASURES = Object.entries(SPOTS).flatMap(([region, at]) => at.map((p, i) => ({ id: `${region}${i}`, region, at: spread(p), kind: i === 1 || i === 3 ? 'tube' : 'page' })));
export const SET_BONUS = 2; // training points for all five of an area
export const foundIn = (s, region) => TREASURES.filter(q => q.region === region && s.found?.includes(q.id)).length;
export const inArea = region => TREASURES.filter(q => q.region === region).length;
export const GOLD = '#e6b33f';

// ---------- errands ----------
/** Townspeople of Moki City. els: the types they ask for, one after the other; each asks once a day. */
export const FOLK = [
  { id: 'baker', name: 'Bruno', el: 'ember', at: spread([-12, 13]), els: ['ember', 'ground', 'electric'], look: { hair: 4, hairColor: 0, skin: 1, shirt: 6, legs: 0, legsColor: 1, cap: 2, capColor: 6 } },
  { id: 'gardener', name: 'Flora', el: 'bloom', at: spread([13, -11]), els: ['bloom', 'bug', 'poison'], look: { hair: 5, hairColor: 2, skin: 2, shirt: 2, legs: 1, legsColor: 3, cap: 0 } },
  { id: 'fisher', name: 'Olek', el: 'tide', at: spread([-14, -12]), els: ['tide', 'sky', 'ice'], look: { hair: 1, hairColor: 1, skin: 3, shirt: 3, legs: 0, legsColor: 0, cap: 1 } },
  { id: 'librarian', name: 'Nela', el: 'psychic', at: spread([10, 10]), els: ['ghost', 'psychic', 'fairy', 'dark'], look: { hair: 3, hairColor: 5, skin: 0, shirt: 4, legs: 1, legsColor: 1, cap: 0 } },
];
export const ERRAND_POINTS = 3;
/** The type a townsperson asks for now: one that a Mok of the game has. */
export function wanted(s, f, pool) {
  const can = f.els.filter(el => pool.some(c => typesOf(MOKI[c]).includes(el))); return can.length ? can[(s.errands?.[f.id]?.n || 0) % can.length] : null;
}
export const helpedToday = (s, f, day) => s.errands?.[f.id]?.day === day;
export const brings = (s, el) => !!s.team[0] && typesOf(MOKI[s.team[0]]).includes(el);

// ---------- the rival ----------
export const RIVAL = { el: 'drake', name: 'Rudi', rival: true, force: 0.88, look: { hair: 1, hairColor: 4, skin: 0, shirt: 0, legs: 0, legsColor: 1, cap: 1, capColor: 4 } };
const HIDEOUTS = [['meadow', [4, 40]], ['forest', [-47.5, 8]], ['beach', [12, 98]], ['hollow', [64.5, -21]], ['mountain', [6.5, -88.5]], ['volcano', [-86.5, -53]]];
export const rivalGames = s => (s.rival?.won || 0) + (s.rival?.lost || 0);
/** Where the rival waits now: in another area after every battle. */
export const rivalAt = s => { const [region, at] = HIDEOUTS[rivalGames(s) % HIDEOUTS.length]; return { region, at: spread(at) }; };
/** Three Moki a little under the player's own level, one level stronger for every time the player has won. */
export function rivalTeam(s, pool) {
  const list = pool.filter(c => c !== s.team[0]), n = rivalGames(s), mean = Math.round(s.team.reduce((a, c) => a + s.caught[c].lv, 0) / s.team.length), lv = Math.max(2, Math.min(45, mean - 1 + Math.min(4, s.rival?.won || 0)));
  return [0, 1, 2].map(i => ({ cid: list[(n * 7 + i * 5 + 3) % list.length], lv }));
}

// ---------- the poster ----------
/** One paper on the board: c the Mok, m 1 for the player's own sketch, x and y its middle and w its width, all as parts of the board. */
export const PAPER = { min: 0.09, max: 0.6, start: 0.2 };
export const samePaper = (a, b) => a.c === b.c && a.m === b.m;
/** The lines of a catch, small enough to be saved. */
export const tidyStrokes = strokes => strokes.slice(0, 40).map(s => s.filter((_, i) => i % Math.max(1, Math.ceil(s.length / 150)) === 0 || i === s.length - 1).map(p => p.map(v => Math.round(v * 1000) / 1000))).filter(s => s.length);

// ---------- saved adventures ----------
const num = (v, a, b, or) => (Number.isFinite(v) && v >= a && v <= b ? v : or), count = v => (Number.isInteger(v) && v >= 0 && v < 1e6 ? v : 0), mok = c => typeof c === 'string' && Object.hasOwn(MOKI, c);
/** The parts of a saved adventure that belong here, checked. */
export function cleanQuests(s) {
  const ids = new Set(TREASURES.map(q => q.id)), out = {};
  out.found = Array.isArray(s.found) ? [...new Set(s.found)].filter(x => ids.has(x)) : [];
  out.errands = Object.fromEntries(FOLK.filter(f => s.errands?.[f.id]).map(f => [f.id, { n: count(s.errands[f.id].n), day: typeof s.errands[f.id].day === 'string' ? s.errands[f.id].day.slice(0, 10) : '' }]));
  out.errand = FOLK.some(f => f.id === s.errand?.id) && typeof s.errand.el === 'string' ? { id: s.errand.id, el: s.errand.el } : null;
  out.rival = { won: count(s.rival?.won), lost: count(s.rival?.lost) };
  const seen = new Set(); out.poster = (Array.isArray(s.poster) ? s.poster : []).filter(p => p && mok(p.c) && !seen.has(p.c + p.m) && seen.add(p.c + p.m)).slice(0, 200).map(p => ({ c: p.c, m: p.m ? 1 : 0, x: num(p.x, 0, 1, 0.5), y: num(p.y, 0, 1, 0.5), w: num(p.w, PAPER.min, PAPER.max, PAPER.start), r: num(p.r, -12, 12, 0) }));
  out.sketches = Object.fromEntries(Object.entries(s.sketches || {}).filter(([c, v]) => mok(c) && Array.isArray(v)).map(([c, v]) => [c, tidyStrokes(v.filter(l => Array.isArray(l) && l.every(p => Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && Math.abs(n) < 4))))]).filter(x => x[1].length));
  return out;
}
