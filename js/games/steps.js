// The arrows of the Moki Dance-Off: made from how strong a song is on every half beat, always the same for a song and a level.
import { SONGS } from './songs.js';
export const HARD = 3; // the highest level
// every: how likely an arrow is on the first beat of four, on the other beats and between them (more where the song is strong); two: two arrows at once; hold: a long arrow at the start of a bar; twin: a long one with two arrows; over: more arrows while one is held
const RULE = [
  { bar: 1, beat: 0.12, half: 0, two: 0, hold: 0.22, twin: 0, over: 0, long: [4, 4] },
  { bar: 1, beat: 0.78, half: 0.12, two: 0.2, hold: 0.24, twin: 0.12, over: 0, long: [4, 6] },
  { bar: 1, beat: 0.94, half: 0.3, two: 0.4, hold: 0.28, twin: 0.25, over: 0.6, long: [4, 8] },
  { bar: 1, beat: 1, half: 0.85, two: 0.6, hold: 0.24, twin: 0.2, over: 1, long: [4, 8] },
];
const far = (a, b) => !(a !== b && a % 3 !== 0 && b % 3 !== 0); // up and down together are for the same finger
/** [{ at, lane, end? }] in seconds, sorted; end: the arrow is held until then. Lanes: 0 left, 1 down, 2 up, 3 right. */
export function steps(id, level) {
  const s = SONGS[id], R = RULE[level], half = 30 / s.bpm, out = []; let seed = 7 + level * 131 + [...id].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 5) >>> 0, lane = 0, same = 0;
  const luck = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296, free = [0, 0, 0, 0]; // free: the half beat from which a lane may be used again
  const pick = (i, not = -1) => { const can = [0, 1, 2, 3].filter(l => free[l] <= i && l !== not && (not < 0 || far(l, not))); if (!can.length) return -1; let l; do l = can[Math.floor(luck() * can.length)]; while (can.length > 1 && l === lane && (same >= 1 || luck() < 0.6)); return l; };
  const put = (i, l, long) => { const n = { at: i * half, lane: l }; if (long) n.end = (i + long) * half; out.push(n); free[l] = long ? i + long + 2 : i + 1; same = l === lane ? same + 1 : 0; lane = l; };
  let held = 0, both = false, last = s.power.length - 4; // held: until this half beat an arrow is held down
  for (let i = 16; i < last; i++) {
    const p = Number(s.power[i]), bar = i % 8, beat = i % 2 === 0, first = i % 4 === 0;
    if (i < held + 1) { // one finger is busy: single arrows only, on the beat
      if (both || !beat || i >= held - 1 || luck() >= R.over) continue; const l = pick(i, out.findLast(n => n.end)?.lane); if (l >= 0) put(i, l); continue;
    }
    if (luck() >= (first ? R.bar : beat ? R.beat : p >= 4 ? R.half * (0.5 + p / 9) : 0)) continue;
    const a = pick(i); if (a < 0) continue;
    if (bar === 0 && luck() < R.hold) {
      const [lo, hi] = R.long, long = Math.min(last - i, lo + 2 * Math.floor(luck() * ((hi - lo) / 2 + 1))); if (long >= 4) { put(i, a, long); held = i + long; both = false; if (luck() < R.twin) { const b = pick(i, a); if (b >= 0) { put(i, b, long); both = true; } } continue; }
    }
    put(i, a); if (first && p >= 3 && luck() < R.two) { const b = pick(i, a); if (b >= 0) put(i, b); }
  }
  return out;
}
/** How hard a song is on a level, 1 to 10. */
export function feet(id, level) { const s = SONGS[id], n = steps(id, level), secs = (s.power.length - 20) * 30 / s.bpm; return Math.max(1, Math.min(10, Math.round(n.length / secs * 2.4 + level * 0.8))); }
