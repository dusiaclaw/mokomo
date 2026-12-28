// The types of Moki and attacks, and the table of who is strong against whom. No screen code here.
export const ELEMENTS = {
  plain:    { name: 'Normal',   color: '#c9c6a4' },
  ember:    { name: 'Fire',     color: '#f0702f' },
  tide:     { name: 'Water',    color: '#5aa2f0' },
  bloom:    { name: 'Grass',    color: '#7cc451' },
  electric: { name: 'Electric', color: '#f8d233' },
  ice:      { name: 'Ice',      color: '#96dcda' },
  brawl:    { name: 'Fighting', color: '#e0665c' },
  poison:   { name: 'Poison',   color: '#c37cc4' },
  ground:   { name: 'Ground',   color: '#dfbd69' },
  sky:      { name: 'Flying',   color: '#b3a6f5' },
  psychic:  { name: 'Psychic',  color: '#fb7ba3' },
  bug:      { name: 'Bug',      color: '#b4c42c' },
  rock:     { name: 'Rock',     color: '#bfa64c' },
  ghost:    { name: 'Ghost',    color: '#a08bcb' },
  drake:    { name: 'Dragon',   color: '#9a7bff' },
  dark:     { name: 'Dark',     color: '#a78d7c' },
  steel:    { name: 'Steel',    color: '#bcbcd4' },
  fairy:    { name: 'Fairy',    color: '#f3acd9' },
  wild:     { name: 'Wild',     color: '#c2ae8b' }, // attacks every Mok can learn: never strong or weak, and no Mok has this type
};
export const TYPES = Object.keys(ELEMENTS).filter(e => e !== 'wild');

/** One line per attacking type, one sign per defending type, both in the order of TYPES. 1 = normal, 2 = double, h = half, 0 = no damage. */
export const CHART = [
  '111111111111h011h1', // Normal
  '1hh212111112h1h121', // Fire
  '12hh1111211121h111', // Water
  '1h2h111h2h1h21h1h1', // Grass
  '112hh111021111h111', // Electric
  '1hh21h1122111121h1', // Ice
  '2111121h1hhh20122h', // Fighting
  '1112111hh111hh1102', // Poison
  '121h2112101h211121', // Ground
  '1112h1211112h111h1', // Flying
  '1111112211h11110h1', // Psychic
  '1h1211hh1h211h12hh', // Bug
  '121112h1h2121111h1', // Rock
  '011111111121121h11', // Ghost
  '1111111111111121h0', // Dragon
  '111111h11121121h1h', // Dark
  '1hh1h21111112111h2', // Steel
  '1h11112h11111122h1', // Fairy
].join('');
const FACTOR = { 0: 0, h: 0.5, 1: 1, 2: 2 }, NEXT = { 1: '2', 2: 'h', h: '0', 0: '1' };
const place = (attack, defend) => TYPES.indexOf(attack) * TYPES.length + TYPES.indexOf(defend);

/** A table from outside (saved data, the other device), or the normal one when it is not usable. */
export const cleanChart = c => (typeof c === 'string' && c.length === CHART.length && /^[0h12]+$/.test(c) ? c : CHART);
/** How much one attacking type does to one defending type. */
export const factorOf = (attack, defend, chart = CHART) => (attack === 'wild' ? 1 : FACTOR[chart[place(attack, defend)]] ?? 1);
/** The table with one cell moved on: normal, double, half, none, normal. */
export function nextCell(chart, attack, defend) { const i = place(attack, defend); return chart.slice(0, i) + NEXT[chart[i]] + chart.slice(i + 1); }
