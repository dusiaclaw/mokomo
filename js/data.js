// All game content: elements, skills, moves, Moki, arenas. Change names and numbers here.

export const VERSION = 'v0.4 · 28 Dec 2026';
export const NET_VERSION = 2; // raise when rules or messages change, so mismatched devices are told to reload

export const SKILL_POINTS = 100;
export const ATTACK_POINTS = 100;
export const SKILL_MAX = 50;
export const MAX_MOVES = 4;
export const UPGRADE_COST = 5;
export const UPGRADE_MAX = 3;

export const ELEMENTS = {
  ember: { name: 'Ember', beats: 'bloom', color: '#f0642f' },
  tide:  { name: 'Tide',  beats: 'ember', color: '#3aa9c9' },
  bloom: { name: 'Bloom', beats: 'tide',  color: '#8dbb45' },
  brawl: { name: 'Fighting', beats: null, color: '#a985e6' }, // no strong or weak side
  wild:  { name: 'Wild',  beats: null,    color: '#c2ae8b' },
};

export const SKILLS = [
  { id: 'hp',  name: 'Health',  hint: 'How much damage it can take' },
  { id: 'atk', name: 'Attack',  hint: 'Makes every hit stronger' },
  { id: 'def', name: 'Defence', hint: 'Makes every hit taken weaker' },
  { id: 'spd', name: 'Speed',   hint: 'Acts first and slips past attacks' },
  { id: 'luk', name: 'Luck',    hint: 'More critical hits and dodges' },
];

// kind: 'hit' does damage, 'self' helps the user.
// fx: how the attack looks (melee, bolt, spray, sky, aura).
export const MOVES = {
  // Ember
  sparknip:    { name: 'Spark Nip',     el: 'ember', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'A quick, reliable bite.' },
  coalrush:    { name: 'Coal Rush',     el: 'ember', kind: 'hit',  cost: 20, power: 25, acc: 92, uses: 8,  fx: 'melee', text: 'Charges in, glowing hot.' },
  cinderspit:  { name: 'Cinder Spit',   el: 'ember', kind: 'hit',  cost: 18, power: 13, acc: 95, uses: 6,  fx: 'spray', effect: 'burn', text: 'Sets the target burning for 3 turns.' },
  stokeheart:  { name: 'Stoke Heart',   el: 'ember', kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', effect: 'power', text: 'Hits 35% harder for 3 turns.' },
  kilnblast:   { name: 'Kiln Blast',    el: 'ember', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'bolt',  text: 'A heavy ball of furnace fire.' },
  sunfall:     { name: 'Sunfall',       el: 'ember', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'Pulls down a piece of the sun.' },
  // Tide
  dripdart:    { name: 'Drip Dart',     el: 'tide',  kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt',  text: 'A small, sharp drop.' },
  undertow:    { name: 'Undertow',      el: 'tide',  kind: 'hit',  cost: 20, power: 21, acc: 92, uses: 7,  fx: 'spray', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  brineburst:  { name: 'Brineburst',    el: 'tide',  kind: 'hit',  cost: 18, power: 14, acc: 95, uses: 6,  fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  mistmend:    { name: 'Mist Mend',     el: 'tide',  kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', text: 'Restores a good quarter of its health.' },
  geyserjaw:   { name: 'Geyser Jaw',    el: 'tide',  kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'bolt',  text: 'A blast of boiling spring water.' },
  abysscrash:  { name: 'Abyss Crash',   el: 'tide',  kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'Drops a deep-sea wave from above.' },
  // Bloom
  thornflick:  { name: 'Thorn Flick',   el: 'bloom', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt',  text: 'One well-aimed thorn.' },
  creeperlash: { name: 'Creeper Lash',  el: 'bloom', kind: 'hit',  cost: 20, power: 25, acc: 92, uses: 8,  fx: 'melee', text: 'Strikes with thorny creepers.' },
  pollenhaze:  { name: 'Pollen Haze',   el: 'bloom', kind: 'hit',  cost: 18, power: 14, acc: 95, uses: 6,  fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  saproot:     { name: 'Sap Root',      el: 'bloom', kind: 'hit',  cost: 25, power: 22, acc: 92, uses: 5,  fx: 'spray', effect: 'drain', text: 'Heals the user for half the damage.' },
  barkbreaker: { name: 'Bark Breaker',  el: 'bloom', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'melee', text: 'A crushing blow of living wood.' },
  oldoakfall:  { name: 'Old Oak Fall',  el: 'bloom', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'An ancient tree comes down.' },
  // Fighting
  pawjab:      { name: 'Paw Jab',       el: 'brawl', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'One short, honest punch.' },
  bellybump:   { name: 'Belly Bump',    el: 'brawl', kind: 'hit',  cost: 20, power: 25, acc: 92, uses: 8,  fx: 'melee', text: 'The roundest attack there is.' },
  tailsweep:   { name: 'Tail Sweep',    el: 'brawl', kind: 'hit',  cost: 20, power: 21, acc: 92, uses: 7,  fx: 'melee', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  bigpurr:     { name: 'Big Purr',      el: 'brawl', kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', text: 'Restores a good quarter of its health.' },
  haymaker:    { name: 'Haymaker',      el: 'brawl', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'melee', text: 'A huge swing from far behind the ear.' },
  giantpaw:    { name: 'Giant Paw',     el: 'brawl', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'An enormous paw drops from the sky.' },
  // Wild: every Mok can learn these
  firstclaw:   { name: 'First Claw',    el: 'wild',  kind: 'hit',  cost: 14, power: 15, acc: 100, uses: 8, fx: 'melee', first: true, text: 'Always goes before normal moves.' },
  shouldercrash:{ name: 'Shoulder Crash', el: 'wild', kind: 'hit', cost: 20, power: 26, acc: 90, uses: 8,  fx: 'melee', text: 'Full body weight, no tricks.' },
  stonestance: { name: 'Stone Stance',  el: 'wild',  kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', effect: 'guard', first: true, text: 'Goes first. Blocks 65% of damage this turn.' },
  secondwind:  { name: 'Second Wind',   el: 'wild',  kind: 'self', cost: 22, heal: 22, acc: 100, uses: 2, fx: 'aura', text: 'Restores a fifth of its health.' },
  warcry:      { name: 'War Cry',       el: 'wild',  kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', effect: 'power', text: 'Hits 35% harder for 3 turns.' },
  recklessdive:{ name: 'Reckless Dive', el: 'wild',  kind: 'hit',  cost: 35, power: 50, acc: 76, uses: 3,  fx: 'melee', effect: 'recoil', text: 'Huge hit, but a quarter of it hurts the user.' },
};

// Used automatically when every move has run out.
export const SCUFFLE = { name: 'Scuffle', el: 'wild', kind: 'hit', cost: 0, power: 12, acc: 95, uses: 0, fx: 'melee', effect: 'recoil', text: 'Out of moves: a clumsy tackle.' };

const mv = (id, p = 0, a = 0, u = 0) => ({ id, p, a, u });

// Library boxes. Only neutral ids here: the real names are in js/creators.local.js, which git ignores.
export const BOXES = ['c1', 'c2', 'c3', 'start'];
export const BENCH_MAX = 8;

// by: whose box it is in (more than one for a shared creation). gift: free skill points on top of the 100. extra: one move borrowed from another element.
// glb: optional path to a 3D model that replaces the built-in one (see README).
export const MOKI = {
  cindram: {
    name: 'Cindram', by: ['start'], el: 'ember', title: 'The Coalfleece Ram', height: '1.4 m', weight: '96 kg',
    text: 'Its fleece never stops smouldering. Shepherds of the old ruins kept one at each gate, both as a guard and to warm their hands.',
    gift: { atk: 8 }, extra: 'barkbreaker', glb: null,
    build: { skills: { hp: 22, atk: 30, def: 18, spd: 20, luk: 10 }, moves: [mv('coalrush', 1), mv('kilnblast', 0, 1), mv('cinderspit'), mv('warcry', 0, 0, 1)] },
  },
  brazork: {
    name: 'Brazork', by: ['start'], el: 'ember', title: 'The Walking Brazier', height: '1.7 m', weight: '210 kg',
    text: 'A temple fire bowl that got tired of waiting for visitors. If its flame turns blue, it is thinking.',
    gift: { def: 8 }, extra: 'undertow', glb: null,
    build: { skills: { hp: 25, atk: 25, def: 30, spd: 10, luk: 10 }, moves: [mv('kilnblast', 1, 1), mv('coalrush', 1), mv('sparknip'), mv('cinderspit')] },
  },
  tarnox: {
    name: 'Tarnox', by: ['start'], el: 'tide', title: 'The Pond Bearer', height: '1.8 m', weight: '340 kg',
    text: 'Carries a whole pond on its back, reeds included. It walks slowly so that the frogs can sleep.',
    gift: { hp: 8 }, extra: 'saproot', glb: null,
    build: { skills: { hp: 35, atk: 20, def: 22, spd: 8, luk: 15 }, moves: [mv('undertow'), mv('geyserjaw'), mv('mistmend'), mv('dripdart', 1)] },
  },
  quillfin: {
    name: 'Quillfin', by: ['start'], el: 'tide', title: 'The Air Swimmer', height: '2.1 m', weight: '31 kg',
    text: 'It forgot long ago that the sea has a surface, and simply kept swimming upwards.',
    gift: { spd: 8 }, extra: 'cinderspit', glb: null,
    build: { skills: { hp: 20, atk: 25, def: 12, spd: 28, luk: 15 }, moves: [mv('geyserjaw', 0, 1), mv('brineburst'), mv('undertow', 0, 1), mv('firstclaw', 1)] },
  },
  mossgnarl: {
    name: 'Mossgnarl', by: ['start'], el: 'bloom', title: 'The Stump Giant', height: '2.0 m', weight: '280 kg',
    text: 'Counts its age in rings and loses count every winter. The mushrooms on its shoulders do the talking.',
    gift: { hp: 8 }, extra: 'mistmend', glb: null,
    build: { skills: { hp: 30, atk: 28, def: 24, spd: 8, luk: 10 }, moves: [mv('barkbreaker', 0, 1), mv('saproot'), mv('creeperlash', 1), mv('stonestance')] },
  },
  petalynx: {
    name: 'Petalynx', by: ['start'], el: 'bloom', title: 'The Thistle Prowler', height: '1.1 m', weight: '38 kg',
    text: 'You will smell flowers first. By the time you wonder why, it is already behind you.',
    gift: { luk: 8 }, extra: 'coalrush', glb: null,
    build: { skills: { hp: 20, atk: 27, def: 11, spd: 27, luk: 15 }, moves: [mv('creeperlash', 1), mv('barkbreaker'), mv('thornflick', 1), mv('pollenhaze', 0, 0, 1)] },
  },
  brawlorian: {
    name: 'Brawlorian', by: ['c2', 'c3'], el: 'brawl', title: 'The Belly Boxer', height: '1.2 m', weight: '88 kg',
    text: 'Sits still, round as a boulder, until somebody pokes its belly. Nobody has ever poked it twice.',
    gift: { def: 8 }, extra: 'cinderspit', glb: null,
    build: { skills: { hp: 28, atk: 27, def: 18, spd: 14, luk: 13 }, moves: [mv('haymaker', 0, 1), mv('bellybump', 1), mv('tailsweep'), mv('pawjab', 1)] },
  },
};

export const ARENAS = {
  ruins:   { name: 'Ancient Ruins',   text: 'Torches and glowing runes at sunset', ready: true },
  stadium: { name: 'Night Stadium',   text: 'Coming later', ready: false },
  island:  { name: 'Floating Island', text: 'Coming later', ready: false },
};

export function learnable(cid) {
  const c = MOKI[cid];
  return Object.keys(MOVES).filter(id => MOVES[id].el === c.el || MOVES[id].el === 'wild' || id === c.extra);
}
