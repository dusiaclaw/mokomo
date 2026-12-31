// The number of every Mok in the Mokopedia: its place in this list, counted from 1. Evolutions follow each other, and Moki of one type stand together
// (a family goes by the first type of its first member). A new Mok goes at the END, so that nobody else's number changes. One that is not listed yet counts after the list.
import { MOKI } from './data.js';

export const ORDER = [
  // Normal
  'komet', 'kotem', 'mokakka',
  // Fire
  'koko', 'petarda', 'emcia', 'ogem',
  // Grass
  'algo', 'molg', 'golm', 'sniadanko', 'breakfast', 'mip', 'frogopig', 'wilga', 'donatniko', 'tomoko',
  // Electric
  'kokoko', 'kasioko',
  // Fighting
  'kelan', 'deneliks',
  // Poison
  'erem', 'lapka',
  // Ground
  'urmen',
  // Flying
  'goran', 'kogut',
  // Psychic
  'pampuch', 'pucik', 'brawlorian', 'mrmok',
  // Rock
  'korin', 'karan',
  // Ghost
  'miniskelekot', 'moskelekot', 'moskelekotikon', 'mim',
  // Steel
  'kadetmok', 'kapitanmok', 'bacinka', 'bacimok', 'dusia',
  // Fairy
  'set', 'dziwak', 'polmoki', 'dzdzownica',
  // Water
  'moro', 'ormo', 'romo',
];
export const numberOf = id => { const i = ORDER.indexOf(id); return i >= 0 ? i + 1 : ORDER.length + 1 + Object.keys(MOKI).filter(c => !ORDER.includes(c)).indexOf(id); };
export const numberText = id => String(numberOf(id)).padStart(3, '0');
export const byNumber = (a, b) => numberOf(a) - numberOf(b);
