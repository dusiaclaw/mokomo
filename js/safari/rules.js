// The rules of Safari: regions, levels, wild Moki, catching and the saved adventures. No screen code here, so it can be tested on its own (tests/safari.test.mjs).
import { K, spread } from './scale.js';
import { cleanQuests } from './quests.js';
import { MOKI, MOVES, BOXES, UPGRADE_MAX, typesOf } from '../data.js';
import { newBattle, resolveTurn, cpuPick, canUpgrade } from '../rules.js';

export const TEAM = 3, TOP = 20, UNLOCK = [1, 1, 5, 10], SLOTS = 8;
export const STARTERS = ['mip', 'petarda', 'pampuch']; // offered at the very first start of the game; Safari offers everybody in startersIn()
// Who grows into whom, and at which level. A grown Mok is never met in the wild: the player has to raise it. New families only need a line here. With a list of Moki nobody knows beforehand which one it will be.
export const GROWS = { pampuch: [['pucik', 'brawlorian'], 6], komet: ['kotem', 8], sniadanko: ['breakfast', 10], algo: ['molg', 7], molg: ['golm', 13], kelan: ['deneliks', 9], korin: ['karan', 12], miniskelekot: ['moskelekot', 9], moskelekot: ['moskelekotikon', 11], kadetmok: ['kapitanmok', 9], bacinka: ['bacimok', 8], moro: ['ormo', 6], ormo: ['romo', 11] };
/** Everybody a Mok can grow into. */
export const formsOf = cid => [].concat(GROWS[cid]?.[0] ?? []);
const YOUNG = Object.fromEntries(Object.keys(GROWS).flatMap(from => formsOf(from).map(to => [to, from])));
/** The younger form of a Mok, or undefined. */
export const youngOf = cid => YOUNG[cid];
/** Is this one only there by growing? Not when its younger form is missing in the pool, for example because its box is hidden. */
export const isGrown = (cid, pool) => cid in YOUNG && pool.includes(YOUNG[cid]);
export const startersIn = pool => pool.filter(c => !isGrown(c, pool));
/** The forms it can still take: not those that are there already. */
const freeForms = (s, cid, pool) => formsOf(cid).filter(to => pool.includes(to) && (!s.caught[to] || s.caught[to].grown));
/** May this Mok of a saved adventure grow now? */
export const canGrow = (s, cid, pool) => { const m = s.caught[cid]; return !!(m && !m.grown && GROWS[cid] && m.lv >= GROWS[cid][1] && freeForms(s, cid, pool).length); };
/** It grows: the new form takes its place with the same level. The old page stays in the book (grown: true), but nobody is there any more until the player catches another one. Returns the new form. */
export function grow(s, cid, pool = Object.keys(MOKI), rnd = Math.random) { const m = s.caught[cid], all = freeForms(s, cid, pool), to = all[Math.floor(rnd() * all.length)]; s.caught[to] = { lv: m.lv, xp: m.xp, hp: m.hp, day: today() }; s.points = (s.points || 0) + spent(m.up); delete m.up; /* the new form has other attacks: the points come back */ m.grown = true; s.team = s.team.map(c => (c === cid ? to : c)); return to; }
// The areas of the island. Every wild Mok has one home (HOMES); a new one finds its area by its type until it gets a line there. lv: how strong the wild Moki are; arena: where the battles are fought; songs: what is played there in turn, the first one first (js/audio.js).
export const REGIONS = {
  city:     { name: 'Moki City', els: [], lv: [1, 6], arena: 'jaslo', songs: ['jaslo', 'krakow', 'paris', 'newyork'] },
  meadow:   { name: 'The Meadow', els: ['plain', 'brawl', 'fairy'], lv: [1, 6], arena: 'jaslo', songs: ['glassbay', 'afternoon', 'jaslo', 'savanna'] },
  forest:   { name: 'The Forest', els: ['bloom', 'bug', 'poison'], lv: [3, 8], arena: 'mushroom', songs: ['mushroom', 'kyoto', 'lake'] },
  beach:    { name: 'The Beach', els: ['tide', 'electric'], lv: [5, 10], arena: 'sardinia', songs: ['palms', 'saltwater', 'sardinia', 'liguria', 'island'] },
  hollow:   { name: 'The Haunted Hollow', els: ['ghost', 'dark', 'psychic'], lv: [7, 12], arena: 'ruins', songs: ['ruins', 'egypt'] },
  mountain: { name: 'The Snowy Mountain', els: ['ice', 'steel', 'rock', 'sky'], lv: [9, 14], arena: 'alps', songs: ['alps', 'stadium'] },
  volcano:  { name: 'The Volcano', els: ['ember', 'ground', 'drake'], lv: [11, 16], arena: 'volcano', songs: ['volcano', 'egypt', 'stadium'] },
};
export const HOMES = Object.fromEntries(Object.entries({
  meadow: 'dziwak mokakka polmoki kelan komet dzdzownica set kogut',
  forest: 'mip frogopig wilga algo donatniko tomoko sniadanko',
  beach: 'kokoko moro kasioko koko erem',
  hollow: 'pampuch mrmok miniskelekot mim urmen ogem',
  mountain: 'dusia korin bacinka kadetmok',
  volcano: 'goran petarda lapka emcia',
}).flatMap(([r, list]) => list.split(' ').map(c => [c, r])));
export const regionsOf = cid => [HOMES[cid] ?? Object.keys(REGIONS).find(r => REGIONS[r].els.includes(typesOf(MOKI[cid])[0])) ?? 'meadow'];
export const ISLAND = 3; // the shape of the island: a place remembered on an older one is forgotten
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const isRare = cid => typesOf(MOKI[cid]).includes('drake');

// ---------- levels ----------
// Every level takes longer than the one before: about 2 battles against equal opponents at the start, 3 at level 5, 5 at level 10 and 8 near the top.
const worth = lv => 10 + 5 * lv;
export const xpFor = lv => Math.round(worth(lv) * (1.15 + 0.35 * lv)); // points from this level to the next
/** What a Mok of level `mine` learns from an opponent: much from a stronger one, hardly anything from a weak one. */
export const xpWon = (mine, foe) => Math.max(1, Math.round(worth(foe) * clamp(1 + (foe - mine) * 0.16, 0.15, 1.8)));
export const AGAIN = 1; // catching a Mok that is in the book already: its friend learns this much more (1 = like another win), but gets no level for free
/** Adds points to a Mok { lv, xp } and returns how many levels it went up. */
export function gain(m, xp) {
  let up = 0; m.xp += Math.round(xp);
  while (m.lv < TOP && m.xp >= xpFor(m.lv)) { m.xp -= xpFor(m.lv); m.lv++; up++; }
  if (m.lv >= TOP) m.xp = 0; return up;
}
/** The attacks of a Mok in the order it learns them: the two weakest hits first. */
export function learning(cid) {
  const all = MOKI[cid].build.moves, hits = all.filter(m => MOVES[m.id].kind === 'hit').sort((a, b) => MOVES[a.id].power - MOVES[b.id].power), first = hits.slice(0, 2);
  return [...first, ...all.filter(m => !first.includes(m))];
}
export const known = (cid, lv) => learning(cid).filter((_, i) => i < 2 || lv >= (UNLOCK[i] ?? UNLOCK.at(-1)));
/** The new attack that comes with a level, or null. */
export const newAttack = (cid, lv) => { const i = UNLOCK.indexOf(lv, 2); return i > 0 ? learning(cid)[i]?.id ?? null : null; };

// ---------- training ----------
// Besides the levels of the Moki, the player collects training points, one for every few levels that all Moki together go up. At the School a point makes one attack of one Mok better: power, chance to hit, or uses.
export const POINT_EVERY = 5, TRAINS = ['p', 'a', 'u'];
/** Counts levels the Moki have gained and returns how many new training points that gives. */
export function addLevels(s, up) { const was = s.levels || 0; s.levels = was + up; const got = Math.floor(s.levels / POINT_EVERY) - Math.floor(was / POINT_EVERY); s.points = (s.points || 0) + got; return got; }
export const spent = up => Object.values(up || {}).reduce((n, m) => n + TRAINS.reduce((a, k) => a + (m[k] || 0), 0), 0);
/** The attacks of a Mok at its level, with what has been trained. */
export const trained = (cid, lv, up) => known(cid, lv).map(m => ({ id: m.id, ...Object.fromEntries(TRAINS.map(k => [k, m[k] + (up?.[m.id]?.[k] || 0)])) }));
/** Can this be made better at all? Not when it is full, or when the attack has no such thing. */
export const roomFor = (m, k) => canUpgrade[k](MOVES[m.id]) && m[k] < UPGRADE_MAX && !(k === 'a' && MOVES[m.id].acc + 5 * m.a >= 100);
/** Spends one training point, or (by = -1) takes one back. Returns whether it worked. */
export function train(s, cid, id, k, by = 1) {
  const c = s.caught[cid], m = c && !c.grown && trained(cid, c.lv, c.up).find(x => x.id === id); if (!m) return false;
  const had = c.up?.[id]?.[k] || 0; if (by > 0 ? !(s.points > 0 && roomFor(m, k)) : !had) return false;
  ((c.up ??= {})[id] ??= { p: 0, a: 0, u: 0 })[k] = had + by; s.points -= by; return true;
}
/** The training of a saved Mok, checked. What no longer fits, after its attacks have changed, comes back as points. */
function cleanUp(cid, up) {
  const out = {}; let back = 0; if (!up || typeof up !== 'object') return { back };
  for (const [id, v] of Object.entries(up)) { if (!v || typeof v !== 'object') continue; const base = MOKI[cid].build.moves.find(m => m.id === id), got = {}; for (const k of TRAINS) { const n = whole(v[k], 0, UPGRADE_MAX, 0), fit = base && canUpgrade[k](MOVES[id]) ? Math.min(n, UPGRADE_MAX - base[k]) : 0; got[k] = fit; back += n - fit; } if (TRAINS.some(k => got[k])) out[id] = got; }
  return { up: Object.keys(out).length ? out : undefined, back };
}

// ---------- battles ----------
/** One side of a battle. hp: how much health is left, 0 to 1. wild: true, or a number for how strong it is compared with yours. Wild Moki are a little weaker than yours and learn their strong attacks three levels later. */
export function fighter({ cid, lv, hp = 1, up }, name, wild = false) {
  const f = newBattle([{ cid, name, build: { skills: MOKI[cid].build.skills, moves: wild ? known(cid, lv - 3) : trained(cid, lv, up) } }]).f[0], k = wild === true ? 0.88 : wild || 1;
  f.max = Math.round((70 + f.s.hp * 1.4) * (1 + 0.06 * (lv - 1)) * k); f.hp = clamp(Math.round(f.max * hp), 1, f.max);
  f.s.atk = Math.round((f.s.atk + lv * 1.6) * k); f.s.def = Math.round(f.s.def + lv * 0.9); f.lv = lv; return f;
}
export function wildBattle(mine, foe, names, seed, force = true) {
  const st = newBattle([{ cid: mine.cid, build: MOKI[mine.cid].build }, { cid: foe.cid, build: MOKI[foe.cid].build }], seed);
  st.f = [fighter(mine, names[0]), fighter(foe, names[1], force)]; return st;
}
/** Young wild Moki do not think much before they attack. */
export function wildPick(st) {
  const f = st.f[1], can = f.moves.map((_, i) => i).filter(i => f.left[i] > 0);
  return can.length && Math.random() < 0.5 - f.lv * 0.03 ? can[Math.floor(Math.random() * can.length)] : cpuPick(st, 1);
}
export { resolveTurn };

// ---------- trainers ----------
// People on the island who love one type. at: where they stand; lv: the level of their Moki; force: how strong they are compared with yours, so that no type is far too hard or too easy; look: see person.js. The last one waits until all others have been beaten.
export const TRAINERS = [
  { el: 'plain', name: 'Bolo', at: spread([-14, 46]), lv: 3, look: { hair: 0, hairColor: 2, skin: 1, shirt: 6, legs: 0, legsColor: 2, cap: 1 } },
  { el: 'brawl', name: 'Tygrys', at: spread([16, 62]), lv: 4, look: { hair: 1, hairColor: 5, skin: 2, shirt: 0, legs: 0, legsColor: 1, cap: 0 } },
  { el: 'bloom', name: 'Listek', at: spread([-58, 22]), lv: 5, look: { hair: 5, hairColor: 4, skin: 0, shirt: 2, legs: 1, legsColor: 3, cap: 0 } },
  { el: 'fairy', name: 'Bajka', at: spread([30, 46]), lv: 6, look: { hair: 3, hairColor: 6, skin: 1, shirt: 5, legs: 1, legsColor: 4, cap: 0 } },
  { el: 'tide', name: 'Fala', at: spread([-40, 76]), lv: 8, look: { hair: 2, hairColor: 3, skin: 2, shirt: 3, legs: 1, legsColor: 0, cap: 1 } },
  { el: 'sky', name: 'Chmurka', at: spread([54, -28]), lv: 9, force: 0.84, look: { hair: 4, hairColor: 3, skin: 3, shirt: 4, legs: 0, legsColor: 5, cap: 0 } },
  { el: 'psychic', name: 'Zagadka', at: spread([60, -3]), lv: 10, force: 0.78, look: { hair: 3, hairColor: 5, skin: 0, shirt: 4, legs: 1, legsColor: 1, cap: 0 } },
  { el: 'ember', name: 'Iskra', at: spread([-34, -34]), lv: 12, force: 0.9, look: { hair: 1, hairColor: 4, skin: 1, shirt: 1, legs: 0, legsColor: 4, cap: 0 } },
  { el: 'rock', name: 'Kamyk', at: spread([76, -42]), lv: 14, force: 1.12, look: { hair: 0, hairColor: 0, skin: 4, shirt: 1, legs: 0, legsColor: 1, cap: 1 } },
  { el: 'drake', name: 'Smok', at: spread([-44, -49]), lv: 17, force: 0.84, look: { hair: 1, hairColor: 6, skin: 3, shirt: 4, legs: 0, legsColor: 0, cap: 0 }, last: true },
];
/** The three Moki of a trainer: all of the type, the same one more than once when there are not enough. won: how often the trainer has been beaten; each time they come back stronger. */
export function teamOf(tr, pool, won = 0) {
  const top = Math.min(TOP - 1, tr.lv + Math.min(6, won * 2)), all = pool.filter(c => typesOf(MOKI[c]).includes(tr.el)), ripe = all.filter(c => !isGrown(c, pool) || top >= GROWS[YOUNG[c]][1]); // no grown Moki with a level at which they would still be young
  const own = (ripe.length ? ripe : all).sort((a, b) => (typesOf(MOKI[b])[0] === tr.el) - (typesOf(MOKI[a])[0] === tr.el)); if (!own.length) return [];
  const lv = top; return [0, 1, 2].map(i => ({ cid: own[(i + won) % own.length], lv: Math.min(TOP, lv + (i === 2 ? 1 : 0)) }));
}
export const forceOf = tr => tr.force ?? 0.94;
export const trainersIn = pool => TRAINERS.filter(tr => teamOf(tr, pool).length);
/** How many others still have to be beaten before this trainer fights. */
export const waitsFor = (tr, badges, pool) => (tr.last ? trainersIn(pool).filter(o => !o.last && !badges[o.el]).length : 0);

// ---------- the seven painters ----------
// Each of them looks after the first Moki of one type (drawn by four artists with hidden faces, see films.js) and lives in a temple on the island. Whoever wins all seven medals has finished the game.
// at: the middle of the temple, turn: where its door looks; lv: their Moki, and also the level a team should have; force: worked out so that such a team of three wins a little less than half of its battles against these four (tests/safari.test.mjs); arena: where they fight. The last one waits for the other six medals.
export const MASTERS = [
  { el: 'bloom', name: 'Oliwka', temple: 'The Glass Garden', says: 'My Moki grow among the flowers. Mind your feet, some of them are napping!', at: spread([-84, 36]), turn: 2.5, team: ['mip', 'frogopig', 'algo', 'wilga'], lv: 5, force: 1.21, arena: 'jaslo', look: { face: 5, height: 4, build: 6, hair: 5, hairColor: 2, skin: 0, shirt: 2, legs: 1, legsColor: 3, cap: 2, capColor: '#2f7a3f' } },
  { el: 'brawl', name: 'Bursztyn', temple: 'The House of Strong Strokes', says: 'My brush is as strong as my fists. And my Moki are even stronger!', at: spread([-40, 50]), turn: 1.43, team: ['kelan', 'petarda', 'kogut', 'brawlorian'], lv: 7, force: 0.93, arena: 'kyoto', look: { face: 2, height: 8, build: 9, hair: 0, hairColor: 5, skin: 2, shirt: 1, legs: 0, legsColor: 4, cap: 2, capColor: '#b5432b' } },
  { el: 'fairy', name: 'Pastela', temple: 'The Fairy Tower', says: 'There is stardust in my paint. And a few wonderful mistakes.', at: spread([44, 52]), turn: -1.47, team: ['polmoki', 'dzdzownica', 'set', 'dziwak'], lv: 9, force: 0.81, arena: 'mushroom', look: { face: 3, height: 6, build: 2, hair: 3, hairColor: '#f2a7c8', skin: 0, shirt: 5, legs: 1, legsColor: '#c78be0', cap: 2, capColor: '#ee7fa6' } },
  { el: 'sky', name: 'Lazur', temple: 'The Windmill', says: 'Up here, the wind tells the best stories. Are you afraid of heights? Me too!', at: spread([46, -40]), turn: -0.73, team: ['koko', 'bacimok', 'erem', 'goran'], lv: 11, force: 0.66, arena: 'island', look: { face: 0, height: 9, build: 2, hair: 1, hairColor: 3, skin: 1, shirt: 3, legs: 0, legsColor: '#f3ead6', cap: 2, capColor: '#2f8fd0' } },
  { el: 'psychic', name: 'Indygo', temple: 'The Star Observatory', says: 'I knew that you would come today. Close your eyes, and you will see more.', at: spread([76, 44]), turn: -2.84, team: ['pampuch', 'donatniko', 'breakfast', 'mrmok'], lv: 13, force: 0.87, arena: 'lake', look: { face: 6, height: 7, build: 4, hair: 4, hairColor: 5, skin: 3, shirt: 4, legs: 0, legsColor: '#33307a', cap: 2, capColor: '#5b46b8' } },
  { el: 'ghost', name: 'Grafit', temple: 'The Crooked House', says: 'Did you hear that noise? Do not worry. It is only my Moki, and they want to play.', at: spread([94, -2]), turn: -1.31, team: ['mim', 'moskelekot', 'kasioko', 'moskelekotikon'], lv: 15, force: 0.68, arena: 'ruins', look: { face: 4, height: 10, build: 0, hair: 3, hairColor: '#c9cdd6', skin: '#e8dcd6', shirt: '#4a4a58', legs: 0, legsColor: '#2c2c36', cap: 2, capColor: '#33333f' } },
  { el: 'ember', name: 'Karmin', temple: 'The Temple of Fire', says: 'I paint with glowing coals, and my Moki keep them burning.', at: spread([-78, -36]), turn: 1.57, team: ['lapka', 'petarda', 'emcia', 'ogem'], lv: 17, force: 0.61, arena: 'volcano', look: { face: 4, height: 8, build: 5, hair: 1, hairColor: 4, skin: 4, shirt: '#c22f2f', legs: 0, legsColor: '#3a2624', cap: 2, capColor: '#c22f2f' }, last: true },
];
/** The floors of the museum: one for every artist (`by` in js/moki.js) with at least one Mok. New Moki and new artists get their place by themselves. */
export const galleriesIn = pool => [...new Set([...BOXES, ...pool.flatMap(c => MOKI[c].by)])].map(box => ({ box, ids: pool.filter(c => MOKI[c].by.includes(box)) })).filter(g => g.ids.length);
/** The Mok that came last: named in the newest line about new Moki in js/changelog.js. */
export function newestIn(pool, changes) { for (const [, , lines] of changes) { const line = lines.find(l => l.startsWith('New Moki · ')), ids = line ? pool.filter(c => line.includes(MOKI[c].name)) : []; if (ids.length) return ids.reduce((a, b) => (MOKI[b].name.length > MOKI[a].name.length ? b : a)); } return pool.at(-1); }
/** The four Moki of a painter (`team`, the strongest last). Others of the type step in for those that are switched off. A painter without any Mok of the own type is not there. */
export const FOUR = 4;
export function paintersTeam(q, pool, won = 0) {
  const top = fairLevel(q, won), spare = teamOf(q, pool, won).map(m => m.cid); if (!spare.length) return [];
  const own = q.team.filter(c => pool.includes(c)); for (const c of spare) if (own.length < FOUR && !own.includes(c)) own.unshift(c);
  return Array.from({ length: FOUR }, (_, i) => ({ cid: own.length < FOUR ? own[i % own.length] : own[i], lv: Math.min(TOP, top + (i === FOUR - 1 ? 1 : 0)) }));
}
/** Has the player met this painter, so that the museum shows the painter? The film seen or the medal won, each is enough. */
export const metPainter = (s, q) => !!(s.films?.[q.el] || s.medals?.[q.el]);
export const mastersIn = pool => MASTERS.filter(q => teamOf(q, pool).length);
export const medalsWon = (s, pool) => mastersIn(pool).filter(q => s.medals[q.el]).length;
/** How many medals are still missing before this painter fights. */
export const medalsMissing = (q, s, pool) => (q.last ? mastersIn(pool).filter(o => !o.last && !s.medals[o.el]).length : 0);
/** The level a team should have; higher each time the painter has been beaten, like the levels of their Moki. */
export const fairLevel = (q, won = 0) => Math.min(TOP - 1, q.lv + Math.min(6, won * 2));
/** The level of a whole team: three places, an empty one counts as level 1. */
export const teamLevel = s => { const all = s.team.map(c => s.caught[c].lv); while (all.length < TEAM) all.push(1); return all.reduce((a, b) => a + b, 0) / TEAM; };
/** How strong a painter is against a team: clearly stronger while the team is too young, a little weaker when it has trained more than needed. */
export const masterForce = (q, level, won = 0) => { const d = fairLevel(q, won) - level; return q.force * (d > 0 ? 1 + 0.1 * d : 1 + 0.03 * Math.max(-5, d)); };
/** Painters always choose their attacks with care. */
export const masterPick = st => cpuPick(st, 1);

// ---------- catching ----------
/** How likely it is to catch a wild Mok, 0 to 1. drawn: how good the drawing was, 0 to 1. */
export function catchChance(f, mineLv, drawn) {
  const weak = 1 - f.hp / f.max, ill = f.burn > 0 || f.slow > 0 || f.weak > 0 ? 0.08 : 0;
  return clamp(0.08 + weak * 0.6 + drawn * 0.36 + ill - Math.max(0, f.lv - mineLv) * 0.025 - (isRare(f.cid) ? 0.12 : 0), 0.03, 0.97);
}
/** How well a drawing follows an outline. Both are lists of [x, y] between 0 and 1; near: how far off still counts as right. */
export function likeness(line, drawn, near = 0.055) {
  if (drawn.length < 8 || !line.length) return 0;
  const by = (a, b) => a.filter(p => b.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < near)).length / a.length;
  const whole = by(line, drawn), clean = by(drawn, line); return clamp(whole * (0.35 + 0.65 * clean) * 1.08, 0, 1);
}

// ---------- wild Moki ----------
/** Which Mok turns up in a region. pool: the Moki in the game; those that are not caught yet come more often, grown ones never. */
export function pickWild(region, pool, caught, not = [], rnd = Math.random) {
  const here = startersIn(pool).filter(c => regionsOf(c).includes(region)), free = here.filter(c => !not.includes(c)), list = (free.length ? free : here).map(c => [c, (isRare(c) ? 0.4 : 1) * (caught[c] && !caught[c].grown ? 0.4 : 1)]);
  let r = rnd() * list.reduce((s, x) => s + x[1], 0); for (const [c, w] of list) if ((r -= w) <= 0) return c; return list.at(-1)?.[0] ?? null;
}
export function wildLevel(region, best, cid, rnd = Math.random) {
  const [lo, hi] = REGIONS[region].lv; return clamp(Math.round(best - 1.6 + rnd() * 2.6) + (isRare(cid) ? 2 : 0), lo, Math.max(hi, Math.min(TOP, best)));
}

// ---------- saved adventures ----------
export const LOOKS = { face: 7, height: 11, build: 11, hair: 6, hairColor: 7, skin: 5, shirt: 7, legs: 2, legsColor: 6, cap: 2, capColor: 7 }; // how many choices there are (js/safari/person.js)
export const today = () => new Date().toLocaleDateString('sv');
export const newMok = (lv = 1) => ({ lv, xp: 0, hp: 1, day: today() });
/** The looks of a player, checked. A colour is the number of a paint or any colour of its own, like '#12ab9f'. */
export const cleanLook = look => { const out = Object.fromEntries(Object.entries(LOOKS).map(([k, n]) => [k, /Color$|^skin$|^shirt$/.test(k) && /^#[0-9a-f]{6}$/i.test(look?.[k]) ? look[k].toLowerCase() : whole(look?.[k], 0, n - 1, k === 'height' || k === 'build' ? 5 : 0)])); if (look?.capColor === undefined) out.capColor = out.shirt; return out; }; // caps used to have the colour of the shirt
export function newAdventure(name, look, starter) {
  return clean({ name, look, caught: { [starter]: newMok(3) }, team: [starter], starter, begun: today() });
}
const whole = (v, a, b, or) => (Number.isInteger(v) && v >= a && v <= b ? v : or), part = (v, or) => (Number.isFinite(v) && v >= 0 && v <= 1 ? v : or), day = v => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : today());
/** A clean copy of a saved adventure, or null when it is none. Used on everything read from storage or from a file. */
export function clean(s) {
  if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name.trim() || !s.caught || typeof s.caught !== 'object') return null;
  const caught = {}; let back = 0; for (const [id, m] of Object.entries(s.caught)) if (Object.hasOwn(MOKI, id) && m && typeof m === 'object') { const lv = whole(m.lv, 1, TOP, 1); const u = cleanUp(id, m.up); back += u.back; caught[id] = { ...(u.up && { up: u.up }), lv, xp: Math.min(whole(m.xp, 0, 1e6, 0), xpFor(lv) - 1), hp: part(m.hp, 1), day: day(m.day), ...(m.grown === true && { grown: true }) }; }
  if (!Object.values(caught).some(m => !m.grown)) caught[STARTERS[0]] = newMok(3);
  let team = Array.isArray(s.team) ? [...new Set(s.team)].filter(c => Object.hasOwn(caught, c) && !caught[c].grown).slice(0, TEAM) : []; if (!team.length) team = Object.keys(caught).filter(c => !caught[c].grown).slice(0, 1);
  return { ...cleanQuests(s), name: s.name.trim().slice(0, 14), look: cleanLook(s.look), caught, team, starter: Object.hasOwn(MOKI, s.starter) ? s.starter : team[0], begun: day(s.begun),
    at: Array.isArray(s.at) && s.at.length === 2 && s.at.every(v => Number.isFinite(v) && Math.abs(v) < 160 * K) && s.island === ISLAND ? [...s.at] : null, island: ISLAND, spring: whole(s.spring, 0, 9, 0), wins: whole(s.wins, 0, 1e6, 0), levels: whole(s.levels, 0, 1e6, 0), points: whole(s.points, 0, 999, 0) + back, badges: Object.fromEntries(TRAINERS.map(tr => [tr.el, whole(s.badges?.[tr.el], 0, 999, 0)]).filter(b => b[1])), medals: Object.fromEntries(MASTERS.filter(q => whole(s.medals?.[q.el]?.n, 1, 999, 0)).map(q => [q.el, { n: s.medals[q.el].n, day: day(s.medals[q.el].day) }])), crowned: s.crowned === true, legend: s.legend === true, films: Object.fromEntries(MASTERS.filter(q => s.films?.[q.el] === true).map(q => [q.el, true])), told: s.told === true, done: s.done === true, last: whole(s.last, 0, 1e15, 0) };
}
const KEY = 'mokomo-safari-1';
export function loadAll(store = localStorage) {
  try { const v = JSON.parse(store.getItem(KEY)); return Array.isArray(v?.slots) ? v.slots.map(s => { const c = clean(s); if (c) c.id = typeof s.id === 'string' && /^[\w-]{1,40}$/.test(s.id) ? s.id : newId(); return c; }).filter(Boolean).slice(0, SLOTS) : []; } catch { return []; }
}
/** Returns false when the browser does not let the game save. */
export function storeAll(slots, store = localStorage) { try { store.setItem(KEY, JSON.stringify({ v: 1, slots })); return true; } catch { return false; } }
export const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
/** An adventure as a file, and back. Reading gives null when the file is something else. */
export const toFile = s => JSON.stringify({ mokomo: 'safari', v: 1, adventure: { ...s, id: undefined } }, null, 1);
export function fromFile(text) { try { const v = JSON.parse(text); return v?.mokomo === 'safari' ? clean(v.adventure) : null; } catch { return null; } }
