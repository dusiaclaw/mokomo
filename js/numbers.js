// The number of every Mok in the Mokopedia: its place in this list, counted from 1. Evolutions follow each other, and the cats stand together at the start.
// A new Mok goes at the END, so that nobody else's number changes. One that is not listed yet counts after the list, in the order of js/moki.js.
import { MOKI } from './data.js';

export const ORDER = [
  'miniskelekot', 'moskelekot', 'moskelekotikon', 'kadetmok', 'kapitanmok', 'pampuch', 'pucik', 'brawlorian', 'dusia', 'kokoko', 'set', 'dzdzownica',
  'algo', 'molg', 'golm', 'sniadanko', 'breakfast', 'komet', 'kotem', 'kelan', 'deneliks', 'korin', 'karan', 'bacinka', 'bacimok',
  'donatniko', 'dziwak', 'emcia', 'erem', 'frogopig', 'goran', 'kasioko', 'kogut', 'koko', 'lapka', 'mim', 'mip', 'mokakka', 'mrmok', 'ogem', 'petarda', 'polmoki', 'tomoko', 'urmen', 'wilga',
];
export const numberOf = id => { const i = ORDER.indexOf(id); return i >= 0 ? i + 1 : ORDER.length + 1 + Object.keys(MOKI).filter(c => !ORDER.includes(c)).indexOf(id); };
export const numberText = id => String(numberOf(id)).padStart(3, '0');
export const byNumber = (a, b) => numberOf(a) - numberOf(b);
