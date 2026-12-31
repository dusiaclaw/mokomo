// Game content: skills, moves, arenas. The Moki themselves are in moki.js, the types in types.js.

import { MOKI } from './moki.js';
import { OWN_MOVES } from './ownmoves.js';
import { CHANGES } from './changelog.js';
import { ELEMENTS, TYPES } from './types.js';
export { MOKI, ELEMENTS, TYPES };

export const VERSION = 'v' + CHANGES[0][0]; // a new version starts with a new line in changelog.js
// Mismatched devices are told to reload. Raise the number when rules or messages change; changed Moki and own attacks are noticed by themselves.
export const NET_VERSION = '9.' + [...JSON.stringify([MOKI, OWN_MOVES])].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

export const SKILL_POINTS = 100;
export const ATTACK_POINTS = 100;
export const SKILL_MAX = 50;
export const MAX_MOVES = 4;
export const UPGRADE_COST = 5;
export const UPGRADE_MAX = 3;

export const SKILLS = [
  { id: 'hp',  name: 'Health',  hint: 'How much damage it can take' },
  { id: 'atk', name: 'Attack',  hint: 'Makes every hit stronger' },
  { id: 'def', name: 'Defence', hint: 'Makes every hit taken weaker' },
  { id: 'spd', name: 'Speed',   hint: 'Acts first and slips past attacks' },
  { id: 'luk', name: 'Luck',    hint: 'More critical hits and dodges' },
];

// kind: 'hit' does damage, 'self' helps the user.
// fx: how the attack looks (melee, bolt, spray, sky, aura). look: other particles than those of its type.
export const MOVES = {
  // Fire
  sparknip:    { name: 'Spark Nip',     el: 'ember', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'A quick, reliable bite.' },
  coalrush:    { name: 'Coal Rush',     el: 'ember', kind: 'hit',  cost: 20, power: 25, acc: 92, uses: 8,  fx: 'melee', text: 'Charges in, glowing hot.' },
  cinderspit:  { name: 'Cinder Spit',   el: 'ember', kind: 'hit',  cost: 18, power: 13, acc: 95, uses: 6,  fx: 'spray', effect: 'burn', text: 'Sets the target burning for 3 turns.' },
  stokeheart:  { name: 'Stoke Heart',   el: 'ember', kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', effect: 'power', text: 'Hits 35% harder for 3 turns.' },
  kilnblast:   { name: 'Kiln Blast',    el: 'ember', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'bolt',  text: 'A heavy ball of furnace fire.' },
  sunfall:     { name: 'Sunfall',       el: 'ember', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'Pulls down a piece of the sun.' },
  // Water
  dripdart:    { name: 'Drip Dart',     el: 'tide',  kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt',  text: 'A small, sharp drop.' },
  undertow:    { name: 'Undertow',      el: 'tide',  kind: 'hit',  cost: 20, power: 21, acc: 92, uses: 7,  fx: 'spray', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  brineburst:  { name: 'Brineburst',    el: 'tide',  kind: 'hit',  cost: 18, power: 14, acc: 95, uses: 6,  fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  mistmend:    { name: 'Mist Mend',     el: 'tide',  kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', text: 'Restores a good quarter of its health.' },
  geyserjaw:   { name: 'Geyser Jaw',    el: 'tide',  kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'bolt',  text: 'A blast of boiling spring water.' },
  abysscrash:  { name: 'Abyss Crash',   el: 'tide',  kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'Drops a deep-sea wave from above.' },
  waterfall:   { name: 'Waterfall',     el: 'tide',  kind: 'hit',  cost: 36, power: 46, acc: 74, uses: 3,  fx: 'sky', look: 'waterfall', text: 'A whole waterfall comes down on the target.' },
  // Grass
  thornflick:  { name: 'Thorn Flick',   el: 'bloom', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt',  text: 'One well-aimed thorn.' },
  creeperlash: { name: 'Creeper Lash',  el: 'bloom', kind: 'hit',  cost: 20, power: 25, acc: 92, uses: 8,  fx: 'melee', text: 'Strikes with thorny creepers.' },
  pollenhaze:  { name: 'Pollen Haze',   el: 'bloom', kind: 'hit',  cost: 18, power: 14, acc: 95, uses: 6,  fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  saproot:     { name: 'Sap Root',      el: 'bloom', kind: 'hit',  cost: 25, power: 22, acc: 92, uses: 5,  fx: 'spray', effect: 'drain', text: 'Heals the user for half the damage.' },
  barkbreaker: { name: 'Bark Breaker',  el: 'bloom', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'melee', text: 'A crushing blow of living wood.' },
  oldoakfall:  { name: 'Old Oak Fall',  el: 'bloom', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'An ancient tree comes down.' },
  minimouse:   { name: 'Minimouse',     el: 'bloom', kind: 'self', cost: 20, acc: 100, uses: 2, fx: 'aura', effect: 'tiny', text: 'Shrinks to a tiny size. For 3 turns, attacks hit it 30% less often.' },
  // Fighting
  pawjab:      { name: 'Paw Jab',       el: 'brawl', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'One short, honest punch.' },
  bellybump:   { name: 'Belly Bump',    el: 'brawl', kind: 'hit',  cost: 20, power: 25, acc: 92, uses: 8,  fx: 'melee', text: 'The roundest attack there is.' },
  tailsweep:   { name: 'Tail Sweep',    el: 'brawl', kind: 'hit',  cost: 20, power: 21, acc: 92, uses: 7,  fx: 'melee', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  bigpurr:     { name: 'Big Purr',      el: 'brawl', kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', text: 'Restores a good quarter of its health.' },
  haymaker:    { name: 'Haymaker',      el: 'brawl', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'melee', text: 'A huge swing from far behind the ear.' },
  giantpaw:    { name: 'Giant Paw',     el: 'brawl', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'An enormous paw drops from the sky.' },
  swordattack: { name: 'Sword Attack',  el: 'brawl', kind: 'hit',  cost: 34, power: 40, acc: 78, uses: 4,  fx: 'spray', look: 'sword', text: 'A whole bundle of wooden swords flies at the target.' },
  // Flying
  featherdart: { name: 'Feather Dart',  el: 'sky',   kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt',  text: 'One feather, straight as an arrow.' },
  wingpower:   { name: 'Wing Power',    el: 'sky',   kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'melee', text: 'Both wings strike with full force.' },
  protection:  { name: 'Protection',    el: 'sky',   kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', effect: 'guard', first: true, text: 'Goes first. Blocks 65% of damage this turn.' },
  morningalarm:{ name: 'Morning Alarm', el: 'sky',   kind: 'hit',  cost: 24, power: 22, acc: 92, uses: 6,  fx: 'spray', look: 'alarm', effect: 'slow', text: 'Cock-a-doodle-doo! Half asleep, the target moves at half speed for 3 turns.' },
  polskiesmaki:{ name: 'Polskie Smaki', el: 'sky',   kind: 'hit',  cost: 25, power: 22, acc: 92, uses: 5,  fx: 'spray', look: 'food', effect: 'drain', text: 'Pierogi, sausage and gherkins! Heals the user for half the damage.' },
  nobodysees:  { name: 'Nobody Sees',   el: 'sky',   kind: 'self', cost: 22, acc: 100, uses: 3, fx: 'aura', effect: 'hide', first: true, text: 'Goes first and turns invisible: attacks miss it this turn. Its next attack hits 35% harder.' },
  // Dragon (three moves)
  fireattack:  { name: 'Fire Attack',   el: 'drake', kind: 'hit',  cost: 23, power: 16, acc: 93, uses: 6,  fx: 'spray', effect: 'burn', text: 'Sets the target burning for 3 turns.' },
  healing:     { name: 'Healing',       el: 'drake', kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', text: 'Restores a good quarter of its health.' },
  dragoncomet: { name: 'Dragon Comet',  el: 'drake', kind: 'hit',  cost: 45, power: 62, acc: 62, uses: 2,  fx: 'sky',   text: 'A burning comet follows its roar.' },
  // Normal
  nosepoke:    { name: 'Nose Poke',     el: 'plain', kind: 'hit',  cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'Long, pointy and right on target.' },
  heartkisses: { name: 'Heart Kisses',  el: 'plain', kind: 'hit',  cost: 22, power: 20, acc: 93, uses: 6,  fx: 'spray', look: 'heart', effect: 'weak', text: 'Hearts everywhere! The target hits 25% softer for 3 turns.' },
  hatwhack:    { name: 'Hat Whack',     el: 'plain', kind: 'hit',  cost: 30, power: 36, acc: 82, uses: 5,  fx: 'melee', text: 'One big swing with whatever is on its head.' },
  cloggedtoilet:{ name: 'Clogged Toilet', el: 'plain', kind: 'hit', cost: 35, power: 40, acc: 78, uses: 4,  fx: 'sky', look: 'toilet', effect: 'slow', text: 'A giant toilet drops in. The target is stuck: half speed for 3 turns.' },
  ultraspeed:  { name: 'Ultraspeed',    el: 'plain', kind: 'hit',  cost: 24, power: 24, acc: 96, uses: 5,  fx: 'melee', look: 'speed', first: true, text: 'So fast that it goes before normal moves.' },
  tipbarrage:  { name: 'Tip Barrage',   el: 'plain', kind: 'hit',  cost: 24, power: 29, acc: 88, uses: 7,  fx: 'spray', look: 'dough', text: 'Shoots its crunchy tips. They grow back at once.' },
  rolling:     { name: 'Rolling',       el: 'plain', kind: 'hit',  cost: 27, power: 32, acc: 85, uses: 6,  fx: 'melee', look: 'roll', text: 'Rolls right over the target, and back again.' },
  // Electric
  staticpaw: { name: 'Static Paw', el: 'electric', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'A small shock, like from a woolly jumper.' },
  buzzstorm: { name: 'Buzz Storm', el: 'electric', kind: 'hit', cost: 20, power: 21, acc: 92, uses: 7, fx: 'spray', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  plugpunch: { name: 'Plug Punch', el: 'electric', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'A punch straight from the socket.' },
  skyspark: { name: 'Sky Spark', el: 'electric', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'The biggest lightning ball in the sky.' },
  // Ice
  snowball: { name: 'Snowball', el: 'ice', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'Round, cold and well aimed.' },
  frostybreath: { name: 'Frosty Breath', el: 'ice', kind: 'hit', cost: 20, power: 21, acc: 92, uses: 7, fx: 'spray', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  icicleram: { name: 'Icicle Ram', el: 'ice', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'Charges in behind a huge icicle.' },
  icebergdrop: { name: 'Iceberg Drop', el: 'ice', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'The whole iceberg, not only the tip.' },
  // Poison
  stinkdrop: { name: 'Stink Drop', el: 'poison', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'One drop is quite enough.' },
  sourcloud: { name: 'Sour Cloud', el: 'poison', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  swampslap: { name: 'Swamp Slap', el: 'poison', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'A slap with something green and sticky.' },
  slimerain: { name: 'Slime Rain', el: 'poison', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'A giant blob of slime falls down.' },
  // Ground
  mudflick: { name: 'Mud Flick', el: 'ground', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'Mud, right between the eyes.' },
  dustdevil: { name: 'Dust Devil', el: 'ground', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  molepunch: { name: 'Mole Punch', el: 'ground', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'Comes from below, when nobody expects it.' },
  hilldrop: { name: 'Hill Drop', el: 'ground', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'A whole hill changes its place.' },
  // Psychic
  spoonbend: { name: 'Spoon Bend', el: 'psychic', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'The spoon is fine. The target is not.' },
  dizzywaves: { name: 'Dizzy Waves', el: 'psychic', kind: 'hit', cost: 20, power: 21, acc: 92, uses: 7, fx: 'spray', effect: 'slow', text: 'Halves the target’s speed for 3 turns.' },
  mindpush: { name: 'Mind Push', el: 'psychic', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'bolt', text: 'A hard push without any hands.' },
  dreamcrash: { name: 'Dream Crash', el: 'psychic', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'A heavy dream lands on the target.' },
  pampuchtime: { name: 'Pampuch Time', el: 'psychic', kind: 'hit', cost: 40, power: 44, acc: 72, uses: 3, fx: 'sky', look: 'pampuch', effect: 'slow', text: 'A giant bun with a clock lands on the target and halves its speed for 3 turns.' },
  // Bug
  tinynibble: { name: 'Tiny Nibble', el: 'bug', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'Many small teeth, one small bite.' },
  mosquitokiss: { name: 'Mosquito Kiss', el: 'bug', kind: 'hit', cost: 25, power: 22, acc: 92, uses: 5, fx: 'melee', effect: 'drain', text: 'Heals the user for half the damage.' },
  beetlecharge: { name: 'Beetle Charge', el: 'bug', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'Horn first, full speed.' },
  bigbeetle: { name: 'Big Beetle', el: 'bug', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'A beetle as big as a car drops in.' },
  // Rock
  pebbletoss: { name: 'Pebble Toss', el: 'rock', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'A small stone with a big plan.' },
  gravelshower: { name: 'Gravel Shower', el: 'rock', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  boulderbash: { name: 'Boulder Bash', el: 'rock', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'Hits like a mountain in a hurry.' },
  fallingrock: { name: 'Falling Rock', el: 'rock', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'The road sign did warn about it.' },
  stoneavalanche: { name: 'Stone Avalanche', el: 'rock', kind: 'hit', cost: 40, power: 52, acc: 70, uses: 3, fx: 'sky', look: 'avalanche', text: 'One stone after another comes tumbling down.' },
  // Ghost
  coldtickle: { name: 'Cold Tickle', el: 'ghost', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'Icy fingers out of nowhere.' },
  spookyhowl: { name: 'Spooky Howl', el: 'ghost', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', effect: 'weak', text: 'Target hits 25% softer for 3 turns.' },
  chainrattle: { name: 'Chain Rattle', el: 'ghost', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'bolt', text: 'Throws old, rusty castle chains.' },
  bedsheetghost: { name: 'Bedsheet Ghost', el: 'ghost', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'A giant ghost falls out of the cupboard.' },
  // Dark
  shadownip: { name: 'Shadow Nip', el: 'dark', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'melee', text: 'The shadow bites first.' },
  lightsout: { name: 'Lights Out', el: 'dark', kind: 'self', cost: 22, acc: 100, uses: 3, fx: 'aura', effect: 'hide', first: true, text: 'Goes first and turns invisible: attacks miss it this turn. Its next attack hits 35% harder.' },
  nightswipe: { name: 'Night Swipe', el: 'dark', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'A long claw out of the darkness.' },
  blackmoon: { name: 'Black Moon', el: 'dark', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'The moon goes dark and comes down.' },
  // Steel
  nutandbolt: { name: 'Nut and Bolt', el: 'steel', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'Two small parts, one loud clang.' },
  ironshell: { name: 'Iron Shell', el: 'steel', kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', effect: 'guard', first: true, text: 'Goes first. Blocks 65% of damage this turn.' },
  hammerswing: { name: 'Hammer Swing', el: 'steel', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'One swing, one dent.' },
  anvildrop: { name: 'Anvil Drop', el: 'steel', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'An anvil, just like in the cartoons.' },
  // Fairy
  glitterflick: { name: 'Glitter Flick', el: 'fairy', kind: 'hit', cost: 10, power: 17, acc: 98, uses: 12, fx: 'bolt', text: 'It gets everywhere.' },
  magicdust: { name: 'Magic Dust', el: 'fairy', kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', text: 'Restores a good quarter of its health.' },
  wandwhack: { name: 'Wand Whack', el: 'fairy', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', text: 'The spell failed, the wand did not.' },
  fallingstar: { name: 'Falling Star', el: 'fairy', kind: 'hit', cost: 45, power: 62, acc: 62, uses: 2, fx: 'sky', text: 'Make a wish, quickly!' },
  sweetblaster: { name: 'Sweet Blaster', el: 'bloom', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'spray', look: 'sprinkle', text: 'A big blast of sugar sprinkles, straight out of the hole.' },
  oinkcroak: { name: 'Oink-Croak', el: 'bloom', kind: 'hit', cost: 28, power: 26, acc: 90, uses: 5, fx: 'spray', look: 'acorn', effect: 'weak', text: 'Snorts a storm of acorns. The target hits 25% softer for 3 turns.' },
  bigmoney: { name: 'Big Money', el: 'psychic', kind: 'hit', cost: 36, power: 34, acc: 78, uses: 3, fx: 'sky', look: 'coin', effect: 'drain', text: 'A giant gold coin lands on the target. Half the damage heals the user.' },
  bigbang: { name: 'Big Bang', el: 'ember', kind: 'hit', cost: 36, power: 50, acc: 78, uses: 3, fx: 'bolt', look: 'petard', effect: 'recoil', text: 'A firecracker explodes on the target. A quarter of the damage hurts the user.' },
  hypnosis: { name: 'Hypnosis', el: 'psychic', kind: 'hit', cost: 26, power: 22, acc: 92, uses: 6, fx: 'spray', look: 'hypno', effect: 'slow', text: 'Turning rings make the target sleepy and halve its speed for 3 turns.' },
  kick: { name: 'Kick', el: 'fairy', kind: 'hit', cost: 34, power: 32, acc: 86, uses: 4, fx: 'melee', look: 'kick', effect: 'weak', text: 'A whole row of feet kicks the target, which hits 25% softer for 3 turns.' },
  slipperymud: { name: 'Slippery Mud', el: 'fairy', kind: 'hit', cost: 28, power: 26, acc: 90, uses: 5, fx: 'spray', look: 'mud', effect: 'weak', text: 'The target slips and hits 25% softer for 3 turns.' },
  // Cats and insects
  steelclaws: { name: 'Steel Claws', el: 'steel', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'melee', look: 'claws', text: 'Shining claws, freshly sharpened on the sofa.' },
  icehairball: { name: 'Ice Hairball', el: 'ice', kind: 'hit', cost: 28, power: 26, acc: 90, uses: 5, fx: 'bolt', look: 'hairball', effect: 'slow', text: 'Hck, hck, hck... A frozen ball of fur halves the target’s speed for 3 turns.' },
  icystare: { name: 'Icy Stare', el: 'ice', kind: 'hit', cost: 20, power: 21, acc: 92, uses: 7, fx: 'spray', look: 'stare', effect: 'slow', text: 'Two huge eyes, no blinking. The target freezes and moves at half speed for 3 turns.' },
  bellyflop: { name: 'Belly Flop', el: 'electric', kind: 'hit', cost: 36, power: 36, acc: 80, uses: 4, fx: 'melee', look: 'flop', effect: 'slow', text: 'Lands on the target belly first. Flat as a pancake, it moves at half speed for 3 turns.' },
  zapclaws: { name: 'Zap Claws', el: 'electric', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'melee', look: 'zapclaws', text: 'Cat claws with a lightning bolt in every tip.' },
  purrgenerator: { name: 'Purr Generator', el: 'electric', kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', look: 'paws', effect: 'power', text: 'Purring makes electricity. Hits 35% harder for 3 turns.' },
  burp: { name: 'Burp', el: 'bug', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'burp', effect: 'weak', text: 'Loud, long and without saying sorry. The target hits 25% softer for 3 turns.' },
  chomp: { name: 'Chomp', el: 'bug', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'melee', look: 'teeth', text: 'Takes a big bite, just like out of a leaf.' },
  quickpunch: { name: 'Quick Punch', el: 'bug', kind: 'hit', cost: 24, power: 24, acc: 96, uses: 5, fx: 'melee', look: 'punches', first: true, text: 'Six feet, six punches. Goes before normal moves.' },
  fart: { name: 'Fart', el: 'bug', kind: 'hit', cost: 26, power: 26, acc: 90, uses: 5, fx: 'spray', look: 'stink', effect: 'slow', text: 'Turns around and... prrrt! In the green cloud the target moves at half speed for 3 turns.' },
  pounce: { name: 'Pounce', el: 'bug', kind: 'hit', cost: 30, power: 36, acc: 82, uses: 5, fx: 'melee', look: 'charge', text: 'Nobody expects a cocoon to jump.' },
  megafart: { name: 'Mega Fart', el: 'sky', kind: 'hit', cost: 36, power: 46, acc: 74, uses: 3, fx: 'spray', look: 'megastink', text: 'The most powerful wind of all. Even the clouds move away.' },
  // The skeleton cat
  boneboomerang: { name: 'Bone Boomerang', el: 'ghost', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'bolt', look: 'bone', text: 'Throws one of his own bones. Luckily it always comes back.' },
  ghostclaws: { name: 'Ghost Claws', el: 'ghost', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'melee', look: 'ghostclaws', text: 'You cannot see them coming. You only feel the scratches.' },
  blueflame: { name: 'Blue Flame', el: 'ghost', kind: 'hit', cost: 23, power: 16, acc: 93, uses: 6, fx: 'spray', look: 'blueflame', effect: 'burn', text: 'Cold to look at, hot to touch. Sets the target burning for 3 turns.' },
  pileofbones: { name: 'Pile of Bones', el: 'ghost', kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', look: 'pile', effect: 'guard', first: true, text: 'Goes first and falls apart. Whoever hits a pile of bones does 65% less damage this turn.' },
  ninelives: { name: 'Nine Lives', el: 'ghost', kind: 'self', cost: 26, heal: 27, acc: 100, uses: 2, fx: 'aura', look: 'lives', text: 'A cat has nine of them. Restores a good quarter of its health.' },
  sting: { name: 'Sting', el: 'bug', kind: 'hit', cost: 28, power: 26, acc: 90, uses: 5, fx: 'melee', look: 'sting', effect: 'weak', text: 'One quick stab with the stinger. The target hits 25% softer for 3 turns.' },
  // The skeleton cat on his horse
  flamesword: { name: 'Flame Sword', el: 'ghost', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'melee', look: 'flamesword', text: 'One big swing with a blade of blue fire. It never gets blunt.' },
  swordrain: { name: 'Sword Rain', el: 'ghost', kind: 'hit', cost: 40, power: 52, acc: 70, uses: 3, fx: 'sky', look: 'swordrain', text: 'Nine flaming swords fall from the sky. An umbrella does not help.' },
  nightgallop: { name: 'Night Gallop', el: 'dark', kind: 'hit', cost: 24, power: 24, acc: 96, uses: 5, fx: 'melee', look: 'nightgallop', first: true, text: 'Clip-clop, clip-clop, crash! Every hoofprint burns blue. Goes before normal moves.' },
  midnightneigh: { name: 'Midnight Neigh', el: 'dark', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'neigh', effect: 'weak', text: 'The horse neighs, and fire comes out. The startled target hits 25% softer for 3 turns.' },
  knightsoath: { name: 'Knight’s Oath', el: 'dark', kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', look: 'oath', effect: 'power', text: 'The horse rears up and seven swords salute. Hits 35% harder for 3 turns.' },
  // The ghost with the candle
  wisps: { name: 'Will-o’-Wisps', el: 'ghost', kind: 'hit', cost: 23, power: 16, acc: 93, uses: 6, fx: 'spray', look: 'wisps', effect: 'burn', text: 'His five little flames fly off and all land on the target. It burns for 3 turns.' },
  boo: { name: 'Boo!', el: 'ghost', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'boo', effect: 'weak', text: 'Opens his mouth as wide as it goes. The scared target hits 25% softer for 3 turns.' },
  candlecrash: { name: 'Candle Crash', el: 'ghost', kind: 'hit', cost: 40, power: 52, acc: 70, uses: 3, fx: 'sky', look: 'candle', text: 'His candle grows as big as a tower and falls over. Happy birthday!' },
  candleout: { name: 'Candle Out', el: 'ghost', kind: 'self', cost: 19, acc: 100, uses: 2, fx: 'aura', look: 'snuff', effect: 'hide', first: true, text: 'Goes first and blows out the candle. In the dark, attacks miss him this turn, and his next one hits 35% harder.' },
  // Fire and darkness
  flarewave: { name: 'Flare Wave', el: 'ember', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'spray', look: 'flares', text: 'A whole wave of red flares, just like at the stadium.' },
  fireshield: { name: 'Fire Shield', el: 'ember', kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', look: 'firering', effect: 'guard', first: true, text: 'Goes first. A ring of fire stops 65% of the damage this turn.' },
  firepunch: { name: 'Fire Punch', el: 'ember', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'melee', look: 'firepunch', text: 'A fist in flames. It does not even need a glove.' },
  darkray: { name: 'Dark Ray', el: 'dark', kind: 'hit', cost: 28, power: 26, acc: 90, uses: 5, fx: 'bolt', look: 'darkray', effect: 'weak', text: 'A black ray from the jewel in his crown. The target hits 25% softer for 3 turns.' },
  // The candy cat and his chicken
  candycannon: { name: 'Candy Cannon', el: 'fairy', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'bolt', look: 'bonbon', text: 'A candy as big as a pumpkin. Unwrapping it takes about one second.' },
  chickenalarm: { name: 'Chicken Alarm', el: 'fairy', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'flock', effect: 'weak', text: 'One loud cluck and the whole henhouse comes running. The pecked target hits 25% softer for 3 turns.' },
  surpriseegg: { name: 'Surprise Egg', el: 'steel', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'sky', look: 'surpriseegg', text: 'A giant egg in shiny foil. What is inside? Sweets, and a very cross chicken.' },
  candywrapper: { name: 'Candy Wrapper', el: 'steel', kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', look: 'wrapped', effect: 'guard', first: true, text: 'Goes first. Wrapped up like a candy, it blocks 65% of the damage this turn.' },
  // The cadet and his duck
  chocokiss: { name: 'Chocolate Kiss', el: 'steel', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'bolt', look: 'chocokiss', text: 'A chocolate as big as a football. It lands with a loud smack: mwah!' },
  lovenote: { name: 'Love Note', el: 'steel', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'lovenote', effect: 'weak', text: 'Little notes from the chocolate wrappers, full of sweet words. The blushing target hits 25% softer for 3 turns.' },
  hazelnutshot: { name: 'Hazelnut Shot', el: 'steel', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'bolt', look: 'hazelnut', text: 'The best part of the chocolate is a whole hazelnut. It is also the hardest.' },
  quackattack: { name: 'Quack Attack', el: 'steel', kind: 'hit', cost: 20, power: 25, acc: 92, uses: 8, fx: 'spray', look: 'quack', text: 'Quack, quack, QUACK! So loud that you can see it.' },
  // The poison bird
  poisonray: { name: 'Poison Ray', el: 'poison', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'bolt', look: 'poisonray', text: 'A green ray straight from the tip of his beak. Do not stand in the way!' },
  nosedive: { name: 'Nosedive', el: 'sky', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'melee', look: 'nosedive', text: 'Up into the clouds, wings in, and down like an arrow.' },
  poisonpowder: { name: 'Poison Powder', el: 'poison', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'powder', effect: 'weak', text: 'One flap and everything is full of powder. The sneezing target hits 25% softer for 3 turns.' },
  // The doctor and his wife
  injection: { name: 'Injection', el: 'bloom', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'bolt', look: 'injection', text: 'Just a little prick! The giant syringe hardly hurts at all.' },
  bitterpills: { name: 'Bitter Pills', el: 'ghost', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'pills', effect: 'weak', text: 'One before every meal. The target pulls a face and hits 25% softer for 3 turns.' },
  herbaltea: { name: 'Herbal Tea', el: 'bloom', kind: 'self', cost: 23, heal: 23, acc: 100, uses: 2, fx: 'aura', look: 'tea', text: 'A hot cup of herbs from the garden restores 23% of his health.' },
  reflexhammer: { name: 'Reflex Hammer', el: 'ghost', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'sky', look: 'reflexhammer', text: 'The doctor checks the reflexes, with a hammer as big as a house.' },
  firstspark: { name: 'Love at First Spark', el: 'electric', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'lovespark', effect: 'weak', text: 'Love at first sight, with real sparks. The target hits 25% softer for 3 turns.' },
  grandhug: { name: 'Electric Hug', el: 'electric', kind: 'hit', cost: 20, power: 25, acc: 92, uses: 8, fx: 'melee', look: 'hug', text: 'A hug from Grandma, so warm that sparks fly.' },
  thunderheart: { name: 'Thunder Heart', el: 'electric', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'sky', look: 'thunderheart', text: 'A giant heart full of thunder and lightning falls from the sky. That is how big her love is.' },
  // The paw without a cat
  venomclaws: { name: 'Poison Claws', el: 'poison', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'melee', look: 'venomclaws', effect: 'weak', text: 'Three toes, three claws, all dripping with poison. The target hits 25% softer for 3 turns.' },
  highthree: { name: 'High Three', el: 'ember', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'melee', look: 'highthree', text: 'Like a high five, only with three toes and on fire.' },
  pawprints: { name: 'Hot Paw Prints', el: 'ember', kind: 'hit', cost: 23, power: 16, acc: 93, uses: 6, fx: 'spray', look: 'pawprints', effect: 'burn', text: 'Glowing paw prints walk all the way to the target. It burns for 3 turns.' },
  pawstamp: { name: 'Poison Stamp', el: 'poison', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'sky', look: 'pawstamp', text: 'A giant paw comes down and stamps the target with green poison ink.' },
  // The fire ghost from the Costa Brava
  correfoc: { name: 'Correfoc', el: 'ember', kind: 'hit', cost: 23, power: 16, acc: 93, uses: 6, fx: 'spray', look: 'correfoc', effect: 'burn', text: 'The fire run of Catalonia: a spinning wheel of sparks rolls over the target. It burns for 3 turns.' },
  tramuntana: { name: 'Tramuntana', el: 'ghost', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'tramuntana', effect: 'weak', text: 'The wild north wind of the Costa Brava. The ruffled target hits 25% softer for 3 turns.' },
  saintjohn: { name: 'Saint John’s Fire', el: 'ember', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'sky', look: 'bonfire', text: 'On the shortest night of the year, bonfires burn on every beach. This one comes from above.' },
  siesta: { name: 'Siesta', el: 'ghost', kind: 'self', cost: 23, heal: 23, acc: 100, uses: 2, fx: 'aura', look: 'siesta', text: 'Much too hot to fight. A nap under the parasol restores 23% of its health.' },
  // The two breakfasts
  forkandknife: { name: 'Fork and Knife', el: 'plain', kind: 'hit', cost: 24, power: 29, acc: 88, uses: 7, fx: 'melee', look: 'cutlery', text: 'First the fork, then the knife. Good manners matter, even in a battle.' },
  pickleshot: { name: 'Pickle Shot', el: 'bloom', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'spray', look: 'pickle', effect: 'weak', text: 'A whole jar of pickle slices. The target pulls a sour face and hits 25% softer for 3 turns.' },
  sunnysideup: { name: 'Sunny Side Up', el: 'plain', kind: 'hit', cost: 35, power: 40, acc: 78, uses: 4, fx: 'sky', look: 'friedegg', effect: 'slow', text: 'A giant fried egg lands on the target. Covered in yolk, it moves at half speed for 3 turns.' },
  secondbreakfast: { name: 'Second Breakfast', el: 'plain', kind: 'self', cost: 23, heal: 23, acc: 100, uses: 2, fx: 'aura', look: 'breakfast', text: 'Bread, egg and pickles once again. Restores 23% of its health.' },
  flyingcutlery: { name: 'Flying Cutlery', el: 'psychic', kind: 'hit', cost: 34, power: 40, acc: 78, uses: 4, fx: 'spray', look: 'flycutlery', text: 'He only thinks of lunch, and the whole cutlery drawer comes flying.' },
  cheesetangle: { name: 'Cheese Tangle', el: 'bloom', kind: 'hit', cost: 28, power: 26, acc: 90, uses: 5, fx: 'spray', look: 'cheese', effect: 'slow', text: 'Strings of smoked cheese wrap around the target and halve its speed for 3 turns.' },
  mayosplat: { name: 'Mayo Splat', el: 'bloom', kind: 'hit', cost: 18, power: 14, acc: 95, uses: 6, fx: 'bolt', look: 'mayo', effect: 'weak', text: 'A big blob straight from his nose. The slippery target hits 25% softer for 3 turns.' },
  brainfood: { name: 'Brain Food', el: 'psychic', kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', look: 'breakfast', effect: 'power', text: 'Nobody can think on an empty stomach. Hits 35% harder for 3 turns.' },
  // Wild: every Mok can learn these
  firstclaw:   { name: 'First Claw',    el: 'wild',  kind: 'hit',  cost: 14, power: 15, acc: 100, uses: 8, fx: 'melee', first: true, text: 'Always goes before normal moves.' },
  shouldercrash:{ name: 'Shoulder Crash', el: 'wild', kind: 'hit', cost: 20, power: 26, acc: 90, uses: 8,  fx: 'melee', text: 'Full body weight, no tricks.' },
  stonestance: { name: 'Stone Stance',  el: 'wild',  kind: 'self', cost: 14, acc: 100, uses: 4, fx: 'aura', effect: 'guard', first: true, text: 'Goes first. Blocks 65% of damage this turn.' },
  secondwind:  { name: 'Second Wind',   el: 'wild',  kind: 'self', cost: 22, heal: 22, acc: 100, uses: 2, fx: 'aura', text: 'Restores a fifth of its health.' },
  warcry:      { name: 'War Cry',       el: 'wild',  kind: 'self', cost: 15, acc: 100, uses: 3, fx: 'aura', effect: 'power', text: 'Hits 35% harder for 3 turns.' },
  recklessdive:{ name: 'Reckless Dive', el: 'wild',  kind: 'hit',  cost: 35, power: 50, acc: 76, uses: 3,  fx: 'melee', effect: 'recoil', text: 'Huge hit, but a quarter of it hurts the user.' },
};
Object.assign(MOVES, OWN_MOVES); // made in the Moki-Builder; only these have a status

// Used automatically when every move has run out.
export const SCUFFLE = { name: 'Scuffle', el: 'wild', kind: 'hit', cost: 0, power: 12, acc: 95, uses: 0, fx: 'melee', effect: 'recoil', text: 'Out of moves: a clumsy tackle.' };

// Library boxes, one for every creator. Only neutral ids here, and the game shows the artist of each box (floorName in js/safari/painters.js), never a real name.
// Rule: an author given by name goes into the box of the first letter: G = c1, J = c2, L = c3, M = c4.
export const BOXES = ['c1', 'c2', 'c3', 'c4'];
export const BENCH_MAX = 6;

// side: where the camera stands (radians) to see the best of the arena, for the choice and its picture (tools/arena-pictures)
export const ARENAS = {
  ruins:   { name: 'Ancient Ruins',   text: 'Torches and glowing runes at sunset', side: 3.14, ready: true },
  stadium: { name: 'Night Stadium',   text: 'Floodlights and a cheering crowd', side: 0, ready: true },
  island:  { name: 'Floating Island', text: 'A green rock high above the clouds', side: 2.1, ready: true },
  volcano: { name: 'Volcano',         text: 'Black rock in a lake of lava', side: 1.05, ready: true },
  lake:    { name: 'Frozen Lake',     text: 'Ice, snow and northern lights', side: 2.1, ready: true },
  mushroom: { name: 'Mushroom Forest', text: 'A giant tree stump among glowing mushrooms', side: 5.24, ready: true },
  // Real places
  liguria: { name: 'Liguria, Italy', text: 'A harbour with colourful houses', side: 0.25, ready: true },
  sardinia: { name: 'Sardinia, Italy', text: 'White rocks and a turquoise sea', side: 1.15, ready: true },
  krakow: { name: 'Kraków, Poland', text: 'The market square and its dragon', side: 2.05, ready: true },
  jaslo: { name: 'Jasło, Poland', text: 'Green hills, vineyards and oil lamps', side: 3.3, ready: true },
  alps: { name: 'Swiss Alps', text: 'Chalets, cows and a cable car', side: 0, ready: true },
  paris: { name: 'Paris, France', text: 'Under the great iron tower', side: 0.1, ready: true },
  egypt: { name: 'Egypt', text: 'Pyramids and palms in the desert', side: 2.05, ready: true },
  kyoto: { name: 'Kyoto, Japan', text: 'Red gates and cherry blossom', side: 1.25, ready: true },
  newyork: { name: 'New York, USA', text: 'Skyscrapers and yellow taxis', side: 1.65, ready: true },
  savanna: { name: 'Savanna, Kenya', text: 'Giraffes under a snowy mountain', side: 1.3, ready: true },
};

/** One or two types; the first one gives the colour. */
export const typesOf = c => (c.el2 ? [c.el, c.el2] : [c.el]);

export function learnable(cid) {
  const c = MOKI[cid];
  return Object.keys(MOVES).filter(id => typesOf(c).includes(MOVES[id].el) || MOVES[id].el === 'wild' || id === c.extra || [].concat(c.also).includes(id));
}
