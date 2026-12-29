// Sound effects are made here with Web Audio. The songs are original tracks made with Gemini.
// Battle music follows a clock shared by both devices, so they play the same beat at the same moment.
import { MOKI } from './data.js';

let ctx, master, musicBus, sfxBus, noiseBuf, timer = null, song = null;
export const volume = { music: 0.6, sfx: 0.8 };

/** Must be called from a tap or click, otherwise browsers keep the sound off. */
export function unlockAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ctx.destination);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(master); sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolume(); playMenu();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function applyVolume() { if (ctx) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = volume.music * 0.8; sfxBus.gain.value = volume.sfx * 0.7; } }
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

const hz = n => 440 * 2 ** ((n - 69) / 12);
function env(at, peak, attack, decay, out) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(out); return g;
}
function tone(at, type, f0, f1, peak, attack, decay, out, filter) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + attack + decay);
  let g = env(at, peak, attack, decay, out);
  if (filter) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(filter, at); b.frequency.exponentialRampToValueAtTime(filter * 0.3, at + attack + decay); b.connect(g); g = b; }
  o.connect(g); o.start(at); o.stop(at + attack + decay + 0.05);
}
function noise(at, type, f0, f1, q, peak, attack, decay, out) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q;
  b.frequency.setValueAtTime(f0, at); b.frequency.exponentialRampToValueAtTime(f1, at + attack + decay);
  s.connect(b); b.connect(env(at, peak, attack, decay, out)); s.start(at, Math.random() * 0.5); s.stop(at + attack + decay + 0.05);
}

// ---------- music ----------
// One song for the pages, one for the lobby and one for each arena. A song plays from its beginning,
// then repeats the stretch from..to (seconds in the file), which ends as it began.
export const TRACKS = {
  home:     { file: 'home.mp3',     from: 45.741, to: 137.169 },
  lobby:    { file: 'lobby.mp3',    from: 68.821, to: 138.639 },
  ruins:    { file: 'battle.mp3',   from: 20.04, to: 148.04 },
  stadium:  { file: 'stadium.mp3',  from: 20.401, to: 94.247 },
  island:   { file: 'island.mp3',   from: 74.843, to: 166.272 },
  volcano:  { file: 'volcano.mp3',  from: 70.204, to: 158.819 },
  lake:     { file: 'lake.mp3',     from: 68.007, to: 164.007 },
  mushroom: { file: 'mushroom.mp3', from: 37.562, to: 165.562 },
  liguria:  { file: 'liguria.mp3',  from: 18.888, to: 81.839 },
  sardinia: { file: 'sardinia.mp3', from: 74.818, to: 136.754 },
  krakow:   { file: 'krakow.mp3',   from: 48.437, to: 150.837 },
  jaslo:    { file: 'jaslo.mp3',    from: 98.638, to: 169.75 },
  alps:     { file: 'alps.mp3',     from: 70.182, to: 158.798 },
  paris:    { file: 'paris.mp3',    from: 56.704, to: 143.977 },
  egypt:    { file: 'egypt.mp3',    from: 59.652, to: 137.071 },
  kyoto:    { file: 'kyoto.mp3',    from: 61.372, to: 157.372 },
  newyork:  { file: 'newyork.mp3',  from: 29.804, to: 129.978 },
  savanna:  { file: 'savanna.mp3',  from: 27.301, to: 104.72 },
};
const FADE = 0.03, KEEP = 2; // a decoded song needs about 50 MB, so only the last two stay in memory
const loaded = new Map(); // id -> promise of the decoded song
function loadTrack(id) {
  let p = loaded.get(id);
  if (p) loaded.delete(id);
  else p = fetch(new URL('../audio/' + TRACKS[id].file, import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
    .then(b => ctx.decodeAudioData(b)).catch(e => { loaded.delete(id); console.warn('Music could not be loaded', id, e); return null; });
  loaded.set(id, p); // the newest is last
  while (loaded.size > KEEP) loaded.delete(loaded.keys().next().value);
  return p;
}
/** Place in the file for a time (seconds) since the music began. */
const placeAt = (s, { from, to }) => (s + 0.001 < to ? s : from + Math.max(0, (s - from + 0.001) % (to - from) - 0.001)); // the millisecond absorbs rounding at the loop point

/** Plays from the place that belongs to shared time `s` up to the loop point, starting at audio time `at`. */
function playPart(s, at) {
  const { to } = song.track, from = placeAt(s, song.track), src = ctx.createBufferSource(), g = ctx.createGain(), end = at + to - from;
  src.buffer = song.buffer; src.connect(g); g.connect(song.out);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + FADE);
  g.gain.setValueAtTime(1, end); g.gain.linearRampToValueAtTime(0, end + FADE); // overlaps with the next part
  src.start(at, from); src.stop(end + FADE);
  song.parts = [...song.parts.slice(-1), { src, at, from }]; song.until = s + to - from;
}

/** Plays song `id`. startAt is a time on the shared clock; clock() returns the shared time now (milliseconds). */
export function startMusic(id, startAt, clock) {
  stopMusic(); if (!ctx) return;
  const mine = song = { id, track: TRACKS[id], startAt, clock, parts: [], until: null, buffer: null, out: ctx.createGain() };
  mine.out.connect(musicBus);
  const tick = () => {
    if (song !== mine || !mine.buffer || ctx.state !== 'running') return;
    const now = (song.clock() - song.startAt) / 1000 + (ctx.outputLatency || ctx.baseLatency || 0);
    if (song.until !== null && song.until < now) song.until = null; // was paused: join in at the right place
    if (song.until === null) { const s = Math.max(0, now + 0.12); if (s - now < 1.5) playPart(s, ctx.currentTime + s - now); }
    else if (song.until - now < 1.5) playPart(song.until, ctx.currentTime + song.until - now);
  };
  loadTrack(id).then(b => { mine.buffer = b; tick(); });
  timer = setInterval(tick, 100);
}
export function stopMusic() {
  clearInterval(timer); timer = null; if (!song) return;
  const old = song, end = ctx.currentTime + 0.9; song = null;
  if (old.id === menu) menuPlace[menu] = (old.clock() - old.startAt) / 1000;
  old.out.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  old.parts.forEach(p => { try { p.src.stop(end); } catch { /* already ended */ } });
  setTimeout(() => old.out.disconnect(), 1200);
}

// Songs of the pages: 'home' or 'lobby'. Each goes on where it was left. null = none (a battle has its own).
let menu = null;
const menuPlace = {};
export function menuMusic(id) { if (id !== menu) { if (song && song.id === menu) stopMusic(); menu = id; } playMenu(); }
function playMenu() {
  if (!ctx || !menu || song?.id === menu) return;
  startMusic(menu, performance.now() - (menuPlace[menu] || 0) * 1000, () => performance.now());
}
/** Plays `secs` seconds of a song once, for dancing. Returns now(): seconds since `from` was heard, negative before. Without sound a plain clock runs. */
export async function playOnce(file, from, secs, wait = 0.4) {
  stopMusic(); const plain = () => { const t0 = performance.now() + wait * 1000; return { now: () => (performance.now() - t0) / 1000, stop() {} }; };
  if (!ctx) return plain();
  const b = await fetch(new URL('../audio/' + file, import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(x => ctx.decodeAudioData(x)).catch(e => { console.warn('Song could not be loaded', file, e); return null; });
  if (!b || ctx.state !== 'running') return plain();
  const src = ctx.createBufferSource(), g = ctx.createGain(), at = ctx.currentTime + wait; src.buffer = b; src.connect(g); g.connect(musicBus);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + 0.03); g.gain.setValueAtTime(1, at + secs); g.gain.linearRampToValueAtTime(0, at + secs + 2.5);
  src.start(at, from); src.stop(at + secs + 2.6);
  return { now: () => ctx.currentTime - at - (ctx.outputLatency || ctx.baseLatency || 0), stop() { try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); src.stop(ctx.currentTime + 0.8); } catch { /* already ended */ } } };
}
/** For tests: the place in the file being heard now, in seconds, and which song it is. */
export function musicPlace() {
  const p = song?.parts.findLast(x => x.at <= ctx.currentTime);
  return p ? p.from + ctx.currentTime - p.at - (ctx.outputLatency || ctx.baseLatency || 0) : null;
}
export const musicName = () => song?.id ?? null;

// ---------- sound effects ----------
const on = f => (...a) => { if (ctx && ctx.state === 'running') f(ctx.currentTime + 0.005, ...a); };
const BASE = { cindram: [190, 'sawtooth'], brazork: [95, 'square'], tarnox: [80, 'sawtooth'], quillfin: [520, 'sine'], mossgnarl: [110, 'triangle'], petalynx: [390, 'triangle'], brawlorian: [270, 'sawtooth'], goran: [230, 'square'], dziwak: [440, 'triangle'], kogut: [560, 'sawtooth'], mokakka: [125, 'triangle'], polmoki: [330, 'square'], pucik: [300, 'triangle'], mip: [880, 'triangle'], koko: [470, 'sawtooth'], kelan: [350, 'sawtooth'], deneliks: [210, 'sawtooth'], karan: [70, 'square'], komet: [240, 'sine'], kotem: [410, 'triangle'], pampuch: [160, 'sine'], dzdzownica: [620, 'sine'] };
export const sfx = {
  tap: on(t => tone(t, 'triangle', 620, 760, 0.18, 0.002, 0.06, sfxBus)),
  no: on(t => tone(t, 'square', 170, 120, 0.12, 0.004, 0.14, sfxBus)),
  whoosh: on(t => noise(t, 'bandpass', 500, 2600, 1.2, 0.5, 0.1, 0.2, sfxBus)),
  thud: on((t, w = 1) => { tone(t, 'sine', 130 / w, 36, 1, 0.003, 0.35, sfxBus); noise(t, 'lowpass', 700, 100, 0.6, 0.6, 0.002, 0.2, sfxBus); }),
  hit: on((t, f, crit) => { tone(t, 'sine', 190, 42, 0.8 + f * 0.2, 0.002, 0.2 + f * 0.2, sfxBus); noise(t, 'lowpass', 2200 + f * 2500, 200, 0.7, 0.7, 0.001, 0.13 + f * 0.25, sfxBus); if (crit) for (const k of [0, 0.05]) tone(t + k, 'square', 1250, 1900, 0.1, 0.002, 0.12, sfxBus); }),
  charge: on((t, el) => {
    if (el === 'toilet') { noise(t, 'lowpass', 900, 260, 1.4, 0.7, 0.1, 0.9, sfxBus); for (let i = 0; i < 6; i++) tone(t + 0.1 + i * 0.13, 'sine', 150 + (i % 3) * 60, 330 + (i % 2) * 120, 0.2, 0.01, 0.09, sfxBus); return; } // flush and gurgle
    tone(t, 'sawtooth', el === 'tide' || el === 'waterfall' ? 160 : 110, el === 'tide' || el === 'waterfall' ? 520 : 420, 0.17, 0.2, 0.24, sfxBus, 1800); }),
  shoot: on((t, el) => el === 'alarm' ? ([[0, 480, 640, 0.1], [0.15, 640, 620, 0.1], [0.3, 600, 820, 0.14], [0.5, 900, 520, 0.6]].forEach(([k, a, b, d]) => { tone(t + k, 'sawtooth', a, b, 0.24, 0.02, d, sfxBus, 3200); tone(t + k, 'square', a * 2, b * 2, 0.05, 0.02, d, sfxBus, 3600); }), [...Array(12).keys()].forEach(i => tone(t + i * 0.07, 'triangle', i % 2 ? 2100 : 1700, i % 2 ? 2100 : 1700, 0.08, 0.002, 0.06, sfxBus))) // cock-a-doodle-doo and a ringing clock
    : el === 'food' ? [0, 4, 7, 12, 7].forEach((k, i) => { tone(t + i * 0.09, 'triangle', hz(67 + k), hz(67 + k) * 1.06, 0.2, 0.004, 0.1, sfxBus); noise(t + i * 0.09, 'bandpass', 900, 500, 1.5, 0.25, 0.003, 0.05, sfxBus); })
    : el === 'heart' ? [0, 0.14, 0.28].forEach((k, i) => { tone(t + k, 'sine', 520 + i * 90, 1500 + i * 200, 0.22, 0.01, 0.09, sfxBus); noise(t + k + 0.07, 'bandpass', 2600, 1500, 2, 0.3, 0.004, 0.05, sfxBus); }) : el === 'tide' ? noise(t, 'bandpass', 900, 3000, 2.2, 0.7, 0.03, 0.45, sfxBus) : el === 'ember' || el === 'drake' ? noise(t, 'lowpass', 3200, 420, 0.8, 0.8, 0.03, 0.5, sfxBus) : noise(t, 'bandpass', 3600, 1400, 1.6, 0.5, 0.02, 0.35, sfxBus)),
  shrink: on(t => { tone(t, 'sine', 900, 2100, 0.2, 0.01, 0.35, sfxBus); tone(t + 0.3, 'triangle', 2300, 2700, 0.12, 0.004, 0.08, sfxBus); tone(t + 0.42, 'triangle', 2300, 2800, 0.12, 0.004, 0.08, sfxBus); }),
  fall: on((t, el) => { if (el === 'avalanche') { for (let i = 0; i < 12; i++) { const k = t + 0.42 + i * 0.09; noise(k, 'lowpass', 380 + (i % 4) * 130, 70, 0.8, 0.75, 0.003, 0.2, sfxBus); tone(k, 'sine', 120 - (i % 3) * 18, 40, 0.5, 0.003, 0.16, sfxBus); } return; } if (el === 'waterfall') { noise(t, 'lowpass', 500, 2600, 0.7, 0.9, 0.6, 1.2, sfxBus); noise(t + 0.5, 'bandpass', 2400, 900, 0.8, 0.6, 0.1, 1.1, sfxBus); return; } tone(t, 'sine', 1300, 130, 0.28, 0.1, 0.95, sfxBus); noise(t, 'lowpass', 300, 1800, 0.7, 0.5, 0.7, 0.35, sfxBus); }),
  aura: on((t, el) => [0, 4, 7, 12].forEach((k, i) => tone(t + i * 0.07, 'triangle', hz((el === 'tide' ? 69 : 62) + k), hz((el === 'tide' ? 69 : 62) + k), 0.17, 0.01, 0.3, sfxBus))),
  heal: on(t => [0, 5, 9, 12, 17].forEach((k, i) => tone(t + i * 0.06, 'sine', hz(72 + k), hz(72 + k), 0.17, 0.01, 0.34, sfxBus))),
  burn: on(t => noise(t, 'bandpass', 1800, 500, 0.8, 0.5, 0.02, 0.35, sfxBus)),
  up: on(t => [0, 0.09].forEach((k, i) => tone(t + k, 'square', 330 * (1 + i / 2), 440 * (1 + i / 2), 0.09, 0.005, 0.16, sfxBus))),
  down: on(t => [0, 0.09].forEach((k, i) => tone(t + k, 'square', 420 / (1 + i / 2), 300 / (1 + i / 2), 0.09, 0.005, 0.16, sfxBus))),
  count: on((t, last) => tone(t, 'square', last ? 880 : 440, last ? 880 : 440, 0.14, 0.003, last ? 0.35 : 0.12, sfxBus)),
  win: on(t => [0, 4, 7, 12, 7, 12, 16].forEach((k, i) => tone(t + i * 0.11, 'sawtooth', hz(62 + k), hz(62 + k), 0.17, 0.006, 0.28, sfxBus, 3000))),
  lose: on(t => [7, 5, 1, 0].forEach((k, i) => tone(t + i * 0.2, 'triangle', hz(57 + k), hz(57 + k), 0.26, 0.01, 0.4, sfxBus))),
  cry: on((t, cid, pitch = 1) => {
    const [f, type] = BASE[cid] || [200 + (MOKI[cid]?.name.length || 0) * 20, 'triangle'], g = f * pitch;
    tone(t, type, g, g * 1.5, 0.3, 0.03, 0.16, sfxBus, 2600); tone(t + 0.15, type, g * 1.6, g * 0.8, 0.34, 0.02, 0.34, sfxBus, 2200); tone(t + 0.15, 'sine', g * 3.1, g * 1.7, 0.09, 0.02, 0.3, sfxBus);
  }),
};
