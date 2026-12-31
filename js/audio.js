// Sound effects are made here with Web Audio. The songs are original tracks made with Gemini.
// Battle music follows a clock shared by both devices, so they play the same beat at the same moment.
import { MOKI } from './data.js';

let ctx, master, musicBus, sfxBus, voiceBus, soft = 1, noiseBuf, timer = null, song = null;
export const volume = { music: 0.6, sfx: 0.8, voice: 1, on: true }; // on: false = no sound at all

/** Must be called from a tap or click, otherwise browsers keep the sound off. */
export function unlockAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ctx.destination);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain(); voiceBus = ctx.createGain(); musicBus.connect(master); sfxBus.connect(master); voiceBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolume(); playMenu();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
/** A copy of everything that is heard, as a stream (for the friend on the other device). */
export function audioTap() { if (!ctx) return null; const d = ctx.createMediaStreamDestination(); master.connect(d); return { stream: d.stream, stop: () => { try { master.disconnect(d); } catch { /* gone already */ } } }; }
export function applyVolume() { if (ctx) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = volume.on * volume.music * 0.8 * soft; voiceBus.gain.value = volume.on * volume.voice; sfxBus.gain.value = volume.on * volume.sfx * 0.7; } }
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
  glassbay: { file: 'glassbay.mp3', from: 27.79, to: 110.45 },  // calm, for walking round the island (Gemini)
  palms:    { file: 'palms.mp3',    from: 27.29, to: 91.26 },   // calm, for walking round the island (Gemini)
  saltwater: { file: 'saltwater.mp3', from: 11.0, to: 154.03 },  // calm, for walking round the island (Gemini)
  afternoon: { file: 'afternoon.mp3', from: 27.19, to: 91.16 },  // calm, for walking round the island (Gemini)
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

/** Plays song `id`. startAt is a time on the shared clock; clock() returns the shared time now (milliseconds). pool: at its end another song of this list follows, otherwise it repeats. */
export function startMusic(id, startAt, clock, pool = null) {
  stopMusic(); if (!ctx) return;
  const mine = song = { id, pool, track: TRACKS[id], startAt, clock, parts: [], until: null, buffer: null, out: ctx.createGain() };
  mine.out.connect(musicBus);
  const tick = () => {
    if (song !== mine || !mine.buffer || ctx.state !== 'running') return;
    const now = (song.clock() - song.startAt) / 1000 + (ctx.outputLatency || ctx.baseLatency || 0);
    if (song.until !== null && song.until < now) song.until = null; // was paused: join in at the right place
    if (song.until === null) { const s = Math.max(0, now + 0.12); if (s - now < 1.5) playPart(s, ctx.currentTime + s - now); }
    else if (song.pool) { if (song.until - now < 0.2) rotateMusic(song.pool); }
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

// Changing songs, for everything that is played again and again: the games and Safari
export const ARENA_SONGS = Object.keys(TRACKS).filter(id => id !== 'home' && id !== 'lobby');
const HEARD = 'mokomo-heard', FRESH = 5; // the songs in the order they were heard, newest last, also after a restart
let heard = []; try { const h = JSON.parse(localStorage.getItem(HEARD)); if (Array.isArray(h)) heard = h.filter(id => ARENA_SONGS.includes(id)); } catch { /* nothing saved */ }
/** The song to play now: `first` unless it was one of the last few, otherwise the one from the pool that was not heard for the longest time. */
export function nextSong(pool, first = null) {
  let id = first; if (!first || heard.slice(-FRESH).includes(first)) { const age = Math.min(...pool.map(x => heard.indexOf(x))), old = pool.filter(x => heard.indexOf(x) === age); id = old[Math.floor(Math.random() * old.length)]; }
  heard = [...heard.filter(x => x !== id), id]; try { localStorage.setItem(HEARD, JSON.stringify(heard)); } catch { /* private mode */ }
  return id;
}
const localTime = () => performance.now();
export function rotateMusic(pool = ARENA_SONGS, first = null) { startMusic(nextSong(pool, first), localTime(), localTime, pool); }
/** Stops the music and remembers the place, for goOnMusic. */
export function holdMusic() { const held = song && { id: song.id, secs: (song.clock() - song.startAt) / 1000 }; stopMusic(); return held; }
/** Goes on with a song that was held, or takes the next one when most of it has been heard. */
export function goOnMusic(held, pool, first = null) { if (held && held.secs < 90) startMusic(held.id, localTime() - Math.max(0, held.secs) * 1000, localTime, pool); else rotateMusic(pool, held ? null : first); }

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
// ---------- voices ----------
/** The music steps back while somebody tells a story. */
export function quiet(on) { soft = on ? 0.28 : 1; if (ctx) musicBus.gain.setTargetAtTime(volume.on * volume.music * 0.8 * soft, ctx.currentTime, 0.25); }
/** A decoded voice, or null when there is none. */
export const loadVoice = file => (ctx ? fetch(new URL('../' + file, import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(e => { console.warn('Voice could not be loaded', file, e); return null; }) : Promise.resolve(null));
/** Speaks, or waits `ms` when there is no voice. Returns { done, hold(on), stop() }. */
export function speak(buffer, ms) {
  let src = null, timer = 0, since = 0, at = 0, over = false, end; const done = new Promise(r => { end = () => { if (over) return; over = true; clearTimeout(timer); r(); }; }), voice = buffer && ctx?.state === 'running';
  const go = () => { if (voice) { const s = src = ctx.createBufferSource(); s.buffer = buffer; s.connect(voiceBus); s.onended = () => { if (src === s) end(); }; since = ctx.currentTime; s.start(0, at); } else { since = performance.now(); timer = setTimeout(end, Math.max(0, ms - at)); } };
  const rest = () => { if (voice) { const s = src; src = null; at = Math.min(buffer.duration, at + ctx.currentTime - since); s?.stop(); } else { clearTimeout(timer); at += performance.now() - since; } };
  go(); return { done, hold(on) { if (!over) on ? rest() : go(); }, stop() { if (over) return; if (src) { const s = src; src = null; s.stop(); } end(); } };
}
/** For tests: the place in the file being heard now, in seconds, and which song it is. */
export function musicPlace() {
  const p = song?.parts.findLast(x => x.at <= ctx.currentTime);
  return p ? p.from + ctx.currentTime - p.at - (ctx.outputLatency || ctx.baseLatency || 0) : null;
}
export const musicName = () => song?.id ?? null;

// ---------- sound effects ----------
/** Sounds of the animations in looks.js. */
/** Two dry bones. */
const knock = (t, f, loud) => { tone(t, 'triangle', f, f * 0.96, loud, 0.001, 0.07, sfxBus); tone(t, 'sine', f * 2.76, f * 2.7, loud * 0.35, 0.001, 0.03, sfxBus); };
/** Prrrt: a low, fluttering tone. f = pitch at the start and the end, long = seconds. */
const prrt = (t, f0, f1, long, loud) => { const n = Math.round(long / 0.032); for (let i = 0; i < n; i++) { const u = i / n, f = f0 + (f1 - f0) * u + Math.sin(i * 1.7) * f0 * 0.09; tone(t + i * 0.032 * (1 + u * 0.35), 'sawtooth', f, f * 0.82, loud * (1 - u * 0.45), 0.003, 0.03, sfxBus, 900); } noise(t, 'bandpass', 420, 230, 1.6, loud * 0.5, 0.02, long, sfxBus); };
const OWN = {
  cutlery: t => [0.32, 0.5].forEach((k, i) => { for (const f of [2150, 3380, 5200]) tone(t + k, 'triangle', f * (1 + i * 0.12), f * (1 + i * 0.12), 0.13, 0.001, 0.32, sfxBus); noise(t + k, 'highpass', 3000, 6500, 1, 0.3, 0.002, 0.09, sfxBus); }), // cling, clang
  flycutlery: t => { for (let i = 0; i < 12; i++) { const f = 1900 + (i * 7 % 5) * 430; tone(t + i * 0.045, 'triangle', f, f * 1.02, 0.1, 0.001, 0.2, sfxBus); tone(t + i * 0.045, 'sine', f * 1.58, f * 1.6, 0.05, 0.001, 0.14, sfxBus); } tone(t, 'sine', 300, 720, 0.14, 0.1, 0.5, sfxBus); },
  pickle: t => { for (let i = 0; i < 9; i++) { noise(t + i * 0.055, 'bandpass', 2400 - (i % 3) * 500, 900, 2.4, 0.55, 0.001, 0.04, sfxBus); tone(t + i * 0.055 + 0.01, 'sine', 420 + (i % 4) * 90, 170, 0.16, 0.002, 0.05, sfxBus); } }, // crunch
  friedegg: t => { tone(t, 'sine', 1250, 190, 0.24, 0.1, 0.95, sfxBus); tone(t + 1.05, 'sine', 240, 55, 0.8, 0.002, 0.22, sfxBus); noise(t + 1.05, 'lowpass', 1500, 300, 0.8, 0.8, 0.003, 0.25, sfxBus); for (let i = 0; i < 16; i++) noise(t + 1.2 + i * 0.055, 'highpass', 4200 + (i % 3) * 700, 3500, 1, 0.2 * (1 - i / 18), 0.002, 0.05, sfxBus); }, // splat, and it sizzles
  breakfast: t => { noise(t, 'bandpass', 1500, 700, 2, 0.6, 0.001, 0.05, sfxBus); tone(t, 'square', 260, 520, 0.14, 0.002, 0.07, sfxBus); [0, 4, 7, 12].forEach((k, i) => tone(t + 0.16 + i * 0.1, 'triangle', hz(71 + k), hz(71 + k), 0.18, 0.005, 0.24, sfxBus)); for (let i = 0; i < 3; i++) noise(t + 0.62 + i * 0.13, 'bandpass', 1900, 800, 2, 0.4, 0.002, 0.06, sfxBus); }, // the toaster, a little tune, munch munch
  cheese: t => { for (let i = 0; i < 5; i++) { tone(t + i * 0.09, 'triangle', 210 + i * 45, 520 + i * 80, 0.24, 0.01, 0.09, sfxBus); noise(t + i * 0.09, 'bandpass', 900, 2100, 2, 0.24, 0.02, 0.08, sfxBus); } }, // boing, boing
  mayo: t => { noise(t, 'bandpass', 380, 900, 1.6, 0.6, 0.03, 0.2, sfxBus); tone(t, 'sine', 150, 420, 0.35, 0.02, 0.16, sfxBus); tone(t + 0.48, 'sine', 330, 70, 0.6, 0.002, 0.16, sfxBus); noise(t + 0.48, 'lowpass', 1300, 260, 0.9, 0.8, 0.002, 0.22, sfxBus); },
  claws: t => [0.32, 0.48].forEach(k => { noise(t + k, 'highpass', 3200, 6800, 1, 0.5, 0.004, 0.14, sfxBus); for (const f of [1900, 2650]) tone(t + k, 'triangle', f, f * 1.25, 0.09, 0.002, 0.2, sfxBus); }),
  zapclaws: t => [0.32, 0.48].forEach(k => { noise(t + k, 'highpass', 2600, 5200, 1, 0.4, 0.003, 0.13, sfxBus); for (let i = 0; i < 4; i++) tone(t + k + i * 0.025, 'square', 900 + (i % 2) * 900, 300, 0.1, 0.001, 0.03, sfxBus); }),
  flop: t => { tone(t, 'sine', 300, 760, 0.2, 0.12, 0.2, sfxBus); tone(t + 0.4, 'sine', 140, 30, 1, 0.002, 0.45, sfxBus); noise(t + 0.4, 'lowpass', 1500, 120, 0.7, 0.8, 0.002, 0.3, sfxBus); for (let i = 0; i < 6; i++) tone(t + 0.45 + i * 0.05, 'square', 1500 - (i % 3) * 400, 260, 0.08, 0.001, 0.035, sfxBus); tone(t + 0.62, 'sine', 90, 170, 0.35, 0.02, 0.2, sfxBus); },
  teeth: t => { tone(t + 0.2, 'triangle', 240, 420, 0.14, 0.05, 0.12, sfxBus); for (const k of [0.4, 0.43]) { noise(t + k, 'bandpass', 2300, 1100, 2, 0.8, 0.001, 0.05, sfxBus); tone(t + k, 'square', 720, 300, 0.18, 0.001, 0.04, sfxBus); } for (let i = 0; i < 3; i++) noise(t + 0.56 + i * 0.09, 'lowpass', 1300, 500, 1, 0.4, 0.004, 0.05, sfxBus); }, // snap, and then it chews
  sting: t => { for (let i = 0; i < 9; i++) tone(t + i * 0.035, 'sawtooth', 230 + (i % 2) * 26 + i * 14, 240 + i * 14, 0.13, 0.004, 0.035, sfxBus, 1700); tone(t + 0.38, 'triangle', 2600, 900, 0.3, 0.001, 0.1, sfxBus); tone(t + 0.46, 'sine', 700, 1300, 0.14, 0.005, 0.12, sfxBus); },
  wisps: t => { [0, 3, 7, 10, 14].forEach((k, i) => { const f = hz(74 + k); tone(t + i * 0.05, 'sine', f, f * 1.35, 0.16, 0.02, 0.34, sfxBus); noise(t + i * 0.05, 'bandpass', 700, 1900, 1.2, 0.22, 0.05, 0.3, sfxBus); }); },
  boo: t => { for (const [f, g] of [[210, 0.3], [214, 0.3], [420, 0.12]]) { tone(t, 'sawtooth', f * 0.8, f * 1.5, g, 0.03, 0.22, sfxBus, 1100); tone(t + 0.2, 'sawtooth', f * 1.5, f * 0.7, g, 0.02, 0.6, sfxBus, 800); } noise(t, 'bandpass', 500, 1100, 1.2, 0.35, 0.05, 0.6, sfxBus); }, // boooo!
  candle: t => { tone(t, 'sine', 900, 120, 0.25, 0.1, 0.95, sfxBus); tone(t + 1.05, 'sine', 130, 42, 0.8, 0.002, 0.35, sfxBus); noise(t + 1.05, 'bandpass', 500, 1700, 0.9, 0.7, 0.03, 0.6, sfxBus); },
  snuff: t => { noise(t, 'bandpass', 1500, 700, 0.8, 0.6, 0.12, 0.4, sfxBus); noise(t + 0.42, 'highpass', 4200, 2600, 1, 0.3, 0.01, 0.5, sfxBus); tone(t + 0.45, 'sine', 640, 150, 0.16, 0.02, 0.5, sfxBus); }, // pffft, and it is dark
  flares: t => { for (let i = 0; i < 8; i++) { noise(t + i * 0.045, 'bandpass', 900 + i * 90, 3600, 1.6, 0.34, 0.02, 0.26, sfxBus); tone(t + i * 0.045, 'sine', 700 + i * 60, 1900 + i * 70, 0.07, 0.01, 0.24, sfxBus); } for (let i = 0; i < 9; i++) noise(t + 0.45 + i * 0.05, 'highpass', 3800, 2000, 1, 0.26, 0.001, 0.05, sfxBus); },
  firering: t => { noise(t, 'bandpass', 260, 1300, 0.8, 0.9, 0.15, 0.9, sfxBus); for (let i = 0; i < 9; i++) noise(t + 0.2 + i * 0.09, 'highpass', 2600, 1700, 1, 0.24, 0.001, 0.04, sfxBus); tone(t, 'sine', 110, 220, 0.3, 0.15, 0.7, sfxBus); },
  firepunch: t => { noise(t, 'bandpass', 320, 1800, 0.9, 0.7, 0.12, 0.28, sfxBus); tone(t + 0.42, 'sine', 190, 45, 0.9, 0.002, 0.26, sfxBus); noise(t + 0.42, 'lowpass', 2200, 260, 0.7, 0.8, 0.002, 0.4, sfxBus); },
  correfoc: t => { for (let i = 0; i < 16; i++) noise(t + i * 0.06, 'bandpass', 1500 + (i % 3) * 700, 3400, 1.6, 0.34, 0.004, 0.06, sfxBus); tone(t, 'sine', 900, 2300, 0.12, 0.05, 0.6, sfxBus); for (let i = 0; i < 7; i++) knock(t + 0.05 + i * 0.13, i % 3 ? 210 : 150, 0.5); for (let i = 0; i < 6; i++) noise(t + 0.62 + i * 0.07, 'highpass', 3600, 2200, 1, 0.28, 0.001, 0.05, sfxBus); }, // fizzing sparks and drums
  chocokiss: t => { noise(t, 'bandpass', 400, 1300, 0.9, 0.5, 0.1, 0.3, sfxBus); tone(t, 'sine', 300, 620, 0.16, 0.04, 0.4, sfxBus); noise(t + 0.5, 'bandpass', 1500, 3400, 5, 0.9, 0.05, 0.05, sfxBus); tone(t + 0.55, 'sine', 420, 1500, 0.35, 0.004, 0.09, sfxBus); [0, 4, 7].forEach((k, i) => tone(t + 0.68 + i * 0.07, 'triangle', hz(76 + k), hz(76 + k), 0.12, 0.004, 0.25, sfxBus)); }, // whoosh, and a big smack
  lovenote: t => { for (let i = 0; i < 14; i++) noise(t + i * 0.05, 'highpass', 1800 + (i * 317 % 1300), 2800, 1, 0.2, 0.004, 0.04, sfxBus); [0, 7, 4, 12].forEach((k, i) => tone(t + 0.1 + i * 0.14, 'sine', hz(74 + k), hz(74 + k), 0.13, 0.01, 0.35, sfxBus)); }, // paper, and a sigh of a tune
  hazelnut: t => { noise(t, 'lowpass', 1500, 160, 0.8, 0.9, 0.002, 0.18, sfxBus); tone(t, 'sine', 210, 60, 0.8, 0.002, 0.18, sfxBus); tone(t + 0.08, 'sine', 1500, 700, 0.12, 0.02, 0.38, sfxBus); knock(t + 0.5, 520, 1); knock(t + 0.78, 640, 0.5); knock(t + 0.98, 700, 0.3); }, // bang, tock, tock, tock
  quack: t => { [0, 0.2, 0.4].forEach((k, i) => { const f = i < 2 ? 330 : 390, l = i < 2 ? 0.11 : 0.3; for (const d of [1, 1.015]) tone(t + k, 'sawtooth', f * 1.25 * d, f * 0.8 * d, i < 2 ? 0.2 : 0.28, 0.008, l, sfxBus, 1700); noise(t + k, 'bandpass', 1100, 800, 5, 0.3, 0.008, l * 0.8, sfxBus); }); },
  bonbon: t => { noise(t, 'lowpass', 1300, 140, 0.8, 0.9, 0.003, 0.22, sfxBus); tone(t, 'sine', 170, 55, 0.8, 0.002, 0.2, sfxBus); tone(t + 0.05, 'sine', 420, 980, 0.14, 0.03, 0.4, sfxBus); for (let i = 0; i < 12; i++) tone(t + 0.52 + i * 0.035, 'triangle', 1100 + (i * 397 % 900), 900 + (i * 397 % 900), 0.1, 0.001, 0.05, sfxBus); }, // a cannon, then sweets everywhere
  flock: t => { for (let i = 0; i < 15; i++) { const k = t + i * 0.085 + (i % 3) * 0.02, f = 620 + (i * 211 % 320); tone(k, 'sawtooth', f, f * (i % 4 ? 0.72 : 1.7), 0.13, 0.004, i % 4 ? 0.045 : 0.14, sfxBus, 2600); if (i % 2) noise(k, 'bandpass', 1500, 2600, 2, 0.2, 0.002, 0.04, sfxBus); } noise(t + 0.3, 'bandpass', 700, 1500, 1, 0.3, 0.1, 0.8, sfxBus); }, // cluck, cluck, clu-u-uck
  surpriseegg: t => { tone(t, 'sine', 1300, 190, 0.22, 0.1, 0.9, sfxBus); noise(t + 1.02, 'highpass', 1500, 3200, 0.8, 0.7, 0.001, 0.12, sfxBus); knock(t + 1.02, 190, 0.9); for (let i = 0; i < 12; i++) tone(t + 1.08 + i * 0.04, 'triangle', 1300 + (i * 397 % 900), 1000 + (i * 397 % 900), 0.09, 0.001, 0.05, sfxBus); [0, 0.13, 0.26].forEach((k, i) => tone(t + 1.3 + k, 'sawtooth', 700, i < 2 ? 480 : 1250, 0.14, 0.004, i < 2 ? 0.06 : 0.2, sfxBus, 2600)); },
  wrapped: t => { for (let i = 0; i < 26; i++) noise(t + i * 0.03 + (i % 3) * 0.008, 'highpass', 2600 + (i * 317 % 1800), 3600, 1.2, 0.26, 0.001, 0.02, sfxBus); tone(t + 0.25, 'sine', 380, 1100, 0.14, 0.05, 0.25, sfxBus); tone(t + 0.62, 'triangle', 1560, 1540, 0.18, 0.002, 0.6, sfxBus); }, // rustling foil and a clear ping
  poisonray: t => { for (const f of [150, 153.5, 226]) tone(t, 'sawtooth', f * 0.7, f * 1.5, 0.24, 0.12, 0.85, sfxBus, 900); for (let i = 0; i < 9; i++) tone(t + 0.2 + i * 0.07, 'sine', 380 + (i * 173 % 300), 900 + (i * 173 % 300), 0.1, 0.004, 0.06, sfxBus); noise(t + 0.18, 'bandpass', 500, 1500, 1.6, 0.45, 0.03, 0.7, sfxBus); },
  nosedive: t => { tone(t, 'sine', 500, 1300, 0.12, 0.08, 0.14, sfxBus); tone(t + 0.16, 'sine', 1700, 260, 0.22, 0.02, 0.3, sfxBus); noise(t + 0.12, 'bandpass', 2400, 500, 1.4, 0.7, 0.1, 0.28, sfxBus); tone(t + 0.44, 'sine', 170, 48, 0.8, 0.002, 0.24, sfxBus); }, // whistles all the way down
  powder: t => { for (let i = 0; i < 3; i++) noise(t + i * 0.11, 'bandpass', 900, 2600, 0.9, 0.35, 0.03, 0.12, sfxBus); noise(t + 0.2, 'highpass', 2600, 4200, 0.8, 0.22, 0.15, 0.55, sfxBus); noise(t + 0.86, 'bandpass', 1300, 700, 1.2, 0.5, 0.01, 0.13, sfxBus); }, // and a sneeze
  injection: t => { noise(t, 'bandpass', 900, 2600, 2, 0.4, 0.02, 0.3, sfxBus); tone(t + 0.32, 'triangle', 1500, 1900, 0.16, 0.001, 0.06, sfxBus); noise(t + 0.38, 'bandpass', 1800, 420, 4, 0.5, 0.04, 0.32, sfxBus); tone(t + 0.8, 'sine', 380, 1250, 0.2, 0.004, 0.07, sfxBus); }, // whoosh, prick, squeeze, plop
  pills: t => { for (let i = 0; i < 18; i++) { const k = t + i * 0.04; tone(k, 'triangle', 1700 + (i * 397 % 900), 1300 + (i * 397 % 900), 0.09, 0.001, 0.035, sfxBus); noise(k, 'highpass', 4200, 3000, 1, 0.16, 0.001, 0.025, sfxBus); } }, // a rattling pill box
  tea: t => { for (let i = 0; i < 7; i++) tone(t + i * 0.07, 'sine', 520 + i * 45, 760 + i * 45, 0.1, 0.005, 0.06, sfxBus); noise(t, 'bandpass', 900, 1500, 3, 0.25, 0.05, 0.5, sfxBus); [0, 4, 7, 12].forEach((k, i) => tone(t + 0.6 + i * 0.13, 'sine', hz(67 + k), hz(67 + k), 0.14, 0.01, 0.5, sfxBus)); },
  reflexhammer: t => { noise(t + 0.55, 'bandpass', 300, 1500, 0.9, 0.7, 0.2, 0.2, sfxBus); tone(t + 0.95, 'sine', 150, 48, 1, 0.002, 0.35, sfxBus); tone(t + 0.95, 'triangle', 330, 240, 0.3, 0.002, 0.18, sfxBus); [0, 1, 2].forEach(i => tone(t + 1.15 + i * 0.12, 'sine', 260 + i * 40, 420 + i * 40, 0.16 - i * 0.04, 0.004, 0.09, sfxBus)); }, // bonk, and everything wobbles
  lovespark: t => { [0, 4, 7, 11, 14].forEach((k, i) => tone(t + i * 0.08, 'triangle', hz(72 + k), hz(72 + k), 0.14, 0.004, 0.24, sfxBus)); for (let i = 0; i < 9; i++) noise(t + 0.06 + i * 0.055, 'highpass', 3200, 5200, 1, 0.2, 0.001, 0.03, sfxBus); },
  hug: t => { noise(t, 'lowpass', 500, 1300, 0.8, 0.5, 0.15, 0.25, sfxBus); [0, 4, 7].forEach(k => tone(t + 0.42, 'triangle', hz(64 + k), hz(64 + k), 0.16, 0.01, 0.55, sfxBus)); for (let i = 0; i < 10; i++) tone(t + 0.44 + i * 0.035, 'square', 700 + (i % 3) * 500, 260, 0.06, 0.001, 0.03, sfxBus); },
  thunderheart: t => { [0, 0.16, 0.5, 0.66].forEach((k, i) => tone(t + k, 'sine', i % 2 ? 74 : 92, 44, 0.8, 0.003, 0.14, sfxBus)); noise(t + 0.95, 'lowpass', 1500, 70, 0.8, 1, 0.003, 0.9, sfxBus); for (let i = 0; i < 6; i++) tone(t + 0.95 + i * 0.03, 'square', 1500 - i * 160, 200, 0.08, 0.001, 0.05, sfxBus); }, // two heartbeats, then thunder
  venomclaws: t => { [0.32, 0.48].forEach(k => { noise(t + k, 'highpass', 2400, 5600, 1, 0.45, 0.004, 0.13, sfxBus); tone(t + k, 'triangle', 1500, 2100, 0.09, 0.002, 0.16, sfxBus); }); for (let i = 0; i < 5; i++) tone(t + 0.62 + i * 0.085, 'sine', 420 + (i * 137 % 260), 900 + (i * 137 % 260), 0.12, 0.004, 0.06, sfxBus); }, // two scratches, then it drips
  highthree: t => { noise(t, 'bandpass', 380, 1700, 0.9, 0.5, 0.14, 0.24, sfxBus); noise(t + 0.42, 'bandpass', 1500, 700, 0.8, 1, 0.001, 0.09, sfxBus); tone(t + 0.42, 'sine', 230, 70, 0.7, 0.002, 0.2, sfxBus); noise(t + 0.46, 'lowpass', 2000, 260, 0.7, 0.6, 0.01, 0.4, sfxBus); }, // a proper clap
  pawprints: t => { for (let i = 0; i < 7; i++) { knock(t + i * 0.07, 190 + (i % 2) * 40, 0.5); noise(t + 0.02 + i * 0.07, 'highpass', 3000, 1600, 1, 0.24, 0.002, 0.12, sfxBus); } noise(t + 0.5, 'lowpass', 1900, 300, 0.8, 0.6, 0.02, 0.6, sfxBus); },
  pawstamp: t => { tone(t, 'sine', 900, 140, 0.2, 0.15, 0.75, sfxBus); tone(t + 0.9, 'sine', 110, 34, 1, 0.002, 0.45, sfxBus); noise(t + 0.9, 'lowpass', 900, 160, 0.8, 0.9, 0.002, 0.3, sfxBus); noise(t + 1.38, 'bandpass', 500, 1900, 3, 0.6, 0.05, 0.14, sfxBus); tone(t + 1.42, 'sine', 260, 760, 0.2, 0.02, 0.12, sfxBus); }, // thud, and it comes off with a smack
  tramuntana: t => { noise(t, 'bandpass', 420, 1900, 2.6, 0.8, 0.22, 0.75, sfxBus); noise(t + 0.15, 'bandpass', 900, 350, 3, 0.5, 0.2, 0.6, sfxBus); for (const f of [360, 367]) tone(t, 'sine', f, f * 1.9, 0.1, 0.25, 0.6, sfxBus); },
  bonfire: t => { tone(t, 'sine', 1200, 160, 0.22, 0.1, 0.9, sfxBus); for (let i = 0; i < 7; i++) knock(t + 0.38 + i * 0.075, 260 - (i % 3) * 45, 0.5); noise(t + 1.05, 'lowpass', 2400, 260, 0.8, 0.9, 0.01, 0.8, sfxBus); for (let i = 0; i < 14; i++) noise(t + 1.15 + i * 0.05, 'highpass', 2800, 1800, 1, 0.22, 0.001, 0.035, sfxBus); },
  siesta: t => { for (const k of [0, 0.75]) { noise(t + k, 'lowpass', 320, 640, 2, 0.4, 0.2, 0.2, sfxBus); tone(t + k + 0.38, 'sine', 700, 420, 0.1, 0.05, 0.25, sfxBus); } [0, 4, 7, 11].forEach((k, i) => tone(t + 0.1 + i * 0.19, 'triangle', hz(64 + k), hz(64 + k), 0.12, 0.01, 0.4, sfxBus)); }, // it snores, and somebody plays the guitar
  darkray: t => { for (const f of [82, 84.5, 123]) tone(t, 'sawtooth', f * 0.7, f * 1.3, 0.3, 0.12, 0.85, sfxBus, 700); tone(t + 0.18, 'sine', 1500, 240, 0.15, 0.01, 0.6, sfxBus); noise(t + 0.18, 'bandpass', 240, 900, 1.6, 0.5, 0.03, 0.7, sfxBus); },
  bone: t => { for (let i = 0; i < 9; i++) { noise(t + i * 0.12, 'bandpass', 600 + (i % 2) * 450, 1300, 2.2, 0.28, 0.03, 0.07, sfxBus); if (i % 2 === 0) knock(t + i * 0.12, 900 + (i % 4) * 140, 0.16); } },
  ghostclaws: t => { tone(t, 'sine', 420, 980, 0.14, 0.12, 0.3, sfxBus); [0.32, 0.48].forEach(k => { noise(t + k, 'bandpass', 2600, 700, 1.4, 0.55, 0.004, 0.2, sfxBus); for (const f of [620, 655]) tone(t + k, 'sine', f, f * 0.55, 0.16, 0.004, 0.32, sfxBus); }); },
  blueflame: t => { noise(t, 'bandpass', 380, 1500, 0.9, 0.7, 0.08, 0.55, sfxBus); noise(t + 0.1, 'highpass', 3600, 2200, 1, 0.16, 0.05, 0.45, sfxBus); for (const f of [330, 337]) tone(t, 'sine', f, f * 1.6, 0.13, 0.1, 0.55, sfxBus); },
  flamesword: t => { noise(t + 0.18, 'bandpass', 700, 3400, 1.4, 0.7, 0.08, 0.24, sfxBus); noise(t + 0.4, 'lowpass', 2600, 300, 0.8, 0.8, 0.01, 0.6, sfxBus); for (const f of [1180, 1770]) tone(t + 0.4, 'triangle', f, f * 0.96, 0.1, 0.002, 0.5, sfxBus); },
  nightgallop: t => { for (let i = 0; i < 4; i++) for (const [d, f] of [[0, 620], [0.045, 480], [0.09, 560]]) knock(t + i * 0.15 + d, f, 0.34); noise(t + 0.42, 'lowpass', 900, 160, 0.8, 0.7, 0.01, 0.4, sfxBus); }, // three beats, as in a real gallop
  neigh: t => { for (let i = 0; i < 9; i++) { const f = 1250 - i * 85; tone(t + i * 0.065, 'sawtooth', f * 1.12, f * 0.92, 0.15, 0.01, 0.07, sfxBus, 2600); } noise(t + 0.1, 'bandpass', 500, 1500, 0.9, 0.5, 0.08, 0.6, sfxBus); noise(t + 0.62, 'lowpass', 700, 200, 1.2, 0.5, 0.02, 0.25, sfxBus); },
  oath: t => { [0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.48].forEach((k, i) => tone(t + k, 'triangle', 700 + i * 130, 690 + i * 130, 0.1, 0.001, 0.35, sfxBus)); for (const f of [147, 220, 294]) tone(t + 0.5, 'sawtooth', f, f, 0.14, 0.03, 0.6, sfxBus, 1500); },
  pile: t => { for (let i = 0; i < 13; i++) knock(t + 0.12 + i * 0.032 + (i * i % 5) * 0.006, [1250, 820, 1040, 690, 930, 580][i % 6], 0.36 - i * 0.012); knock(t + 0.66, 430, 0.4); knock(t + 0.78, 470, 0.22); for (let i = 0; i < 9; i++) knock(t + 1.36 + i * 0.045, 560 + i * 95, 0.26); }, // down he goes, the head comes last, and up again
  lives: t => { for (let i = 0; i < 9; i++) { const f = hz(69 + [0, 3, 5, 7, 10, 12, 15, 17, 19][i]); tone(t + i * 0.085, 'triangle', f, f * 1.01, 0.15, 0.005, 0.3, sfxBus); } tone(t + 0.8, 'triangle', 700, 1150, 0.16, 0.04, 0.12, sfxBus); tone(t + 0.93, 'triangle', 1150, 620, 0.16, 0.01, 0.3, sfxBus); }, // nine notes and a meow
  hairball: t => { for (const k of [0, 0.1, 0.2]) { noise(t + k, 'bandpass', 900, 380, 3, 0.75, 0.004, 0.05, sfxBus); tone(t + k, 'sawtooth', 170, 110, 0.2, 0.003, 0.05, sfxBus, 800); } tone(t + 0.28, 'sine', 380, 90, 0.4, 0.004, 0.12, sfxBus); for (const f of [1700, 2300, 3100]) tone(t + 0.5, 'triangle', f, f * 1.1, 0.1, 0.001, 0.3, sfxBus); },
  stare: t => { tone(t, 'sine', 1900, 2500, 0.13, 0.05, 0.5, sfxBus); tone(t, 'sine', 1910, 2520, 0.13, 0.05, 0.5, sfxBus); noise(t, 'highpass', 5200, 7000, 1, 0.14, 0.05, 0.45, sfxBus); for (let i = 0; i < 6; i++) tone(t + 0.44 + i * 0.045, 'triangle', 2100 + (i * 5 % 4) * 420, 2300 + (i * 5 % 4) * 420, 0.1, 0.001, 0.1, sfxBus); },
  burp: t => { for (let i = 0; i < 15; i++) { const f = 92 + Math.sin(i * 0.42) * 34 - i * 1.6; tone(t + i * 0.036, 'sawtooth', f, f * 0.9, 0.42 * (1 - i / 24), 0.004, 0.036, sfxBus, 1300); } noise(t, 'bandpass', 520, 300, 1.4, 0.4, 0.03, 0.5, sfxBus); },
  stink: t => prrt(t, 135, 82, 0.5, 0.5),
  megastink: t => { prrt(t, 105, 46, 0.95, 0.7); tone(t, 'sine', 80, 32, 0.8, 0.02, 0.8, sfxBus); prrt(t + 1.32, 150, 175, 0.1, 0.35); }, // and a little one afterwards
  paws: t => { for (let i = 0; i < 26; i++) { noise(t + i * 0.042, 'lowpass', 340 + Math.sin(i * 0.5) * 110, 160, 1.4, 0.62 * Math.sin((i + 1) / 27 * Math.PI) + 0.06, 0.006, 0.03, sfxBus); } [0, 7, 12].forEach((k, i) => tone(t + 0.5 + i * 0.13, 'triangle', hz(64 + k), hz(64 + k), 0.13, 0.01, 0.3, sfxBus)); }, // purrs
  glove: t => { tone(t, 'triangle', 160, 620, 0.32, 0.005, 0.4, sfxBus); tone(t + 0.02, 'sine', 320, 1100, 0.12, 0.01, 0.35, sfxBus); for (let i = 0; i < 5; i++) tone(t + 0.55 + i * 0.07, 'triangle', 420 - i * 50, 300 - i * 40, 0.12, 0.003, 0.06, sfxBus); },
  plunger: t => { noise(t, 'bandpass', 700, 2200, 1.4, 0.4, 0.1, 0.35, sfxBus); tone(t + 0.48, 'sine', 420, 80, 0.7, 0.003, 0.1, sfxBus); tone(t + 1.22, 'sine', 160, 900, 0.5, 0.01, 0.12, sfxBus); }, // stuck... and plop
  boomerang: t => { for (let i = 0; i < 9; i++) noise(t + i * 0.12, 'bandpass', 700 + (i % 2) * 500, 1500, 2.2, 0.32, 0.03, 0.07, sfxBus); },
  rainbow: t => [0, 2, 4, 7, 9, 12, 14, 16].forEach((k, i) => tone(t + i * 0.06, 'triangle', hz(69 + k), hz(69 + k), 0.17, 0.005, 0.28, sfxBus)),
  unseen: t => { noise(t, 'bandpass', 2600, 900, 3, 0.22, 0.15, 0.4, sfxBus); tone(t, 'sine', 900, 500, 0.07, 0.1, 0.4, sfxBus); },
  pebble: t => { for (let i = 0; i < 10; i++) noise(t + i * 0.055, 'bandpass', 1200 + (i * 7 % 5) * 260, 700, 3, 0.5, 0.001, 0.05, sfxBus); },
  sprinkle: t => { tone(t, 'sine', 150, 45, 0.8, 0.002, 0.16, sfxBus); noise(t, 'lowpass', 2600, 300, 0.7, 0.7, 0.002, 0.16, sfxBus); for (let i = 0; i < 14; i++) tone(t + 0.08 + i * 0.035, 'sine', 1500 + (i * 7 % 6) * 220, 1500 + (i * 7 % 6) * 230, 0.07, 0.001, 0.05, sfxBus); },
  candy: t => [0, 4, 7, 11, 12, 16].forEach((k, i) => tone(t + i * 0.07, 'sine', hz(79 + k), hz(79 + k) * 1.03, 0.18, 0.002, 0.12, sfxBus)),
  banana: t => [0, 1, 2, 3].forEach(i => tone(t + i * 0.13, 'triangle', 300 + i * 40, 700 + i * 90, 0.24, 0.01, 0.1, sfxBus)),
  bubble: t => { for (let i = 0; i < 11; i++) tone(t + i * 0.06, 'sine', 380 + (i * 5 % 7) * 90, 900 + (i * 3 % 5) * 160, 0.17, 0.004, 0.05, sfxBus); },
  snow: t => { for (let i = 0; i < 6; i++) noise(t + i * 0.08, 'lowpass', 1500, 500, 0.8, 0.45, 0.004, 0.07, sfxBus); },
  charge: t => { for (let i = 0; i < 7; i++) tone(t + i * 0.065, 'sine', 120, 45, 0.6, 0.002, 0.06, sfxBus); noise(t, 'lowpass', 300, 1400, 0.8, 0.5, 0.3, 0.25, sfxBus); },
  tornado: t => { noise(t, 'bandpass', 300, 1500, 2.5, 0.8, 0.35, 0.7, sfxBus); tone(t, 'sine', 220, 520, 0.1, 0.3, 0.6, sfxBus); },
  punches: t => { for (let i = 0; i < 9; i++) { const k = t + 0.2 + i * 0.06; noise(k, 'lowpass', 1800, 260, 0.8, 0.55, 0.001, 0.05, sfxBus); tone(k, 'sine', 210, 70, 0.45, 0.001, 0.05, sfxBus); } },
  piano: t => { tone(t, 'sine', 1300, 200, 0.2, 0.1, 0.9, sfxBus); for (const k of [36, 37, 43, 48, 51, 54, 61, 66]) tone(t + 1.06, 'triangle', hz(k), hz(k), 0.2, 0.002, 1.1, sfxBus); },
  cake: t => { [0, 0, 2, 0, 5, 4].forEach((k, i) => tone(t + i * 0.16, 'triangle', hz(72 + k), hz(72 + k), 0.2, 0.005, 0.14, sfxBus)); noise(t + 1.05, 'lowpass', 1600, 200, 0.7, 0.9, 0.004, 0.3, sfxBus); },
  weight: t => { tone(t, 'sine', 1500, 110, 0.3, 0.1, 0.95, sfxBus); for (const f of [310, 523, 887]) tone(t + 1.06, 'square', f, f * 0.98, 0.09, 0.001, 0.7, sfxBus, 2600); },
  care: t => [0, 4, 7, 12, 16].forEach((k, i) => tone(t + i * 0.1, 'sine', hz(72 + k), hz(72 + k), 0.2, 0.02, 0.4, sfxBus)),
  shields: t => [0, 0.12, 0.24, 0.36].forEach((k, i) => { for (const f of [640, 1010, 1570]) tone(t + k, 'triangle', f + i * 60, f + i * 60, 0.09, 0.001, 0.25, sfxBus); }),
  smoke: t => { tone(t, 'sine', 240, 60, 0.5, 0.002, 0.12, sfxBus); noise(t, 'lowpass', 2400, 300, 0.7, 0.8, 0.01, 0.55, sfxBus); },
  tunes: t => [0, 4, 7, 4, 9, 7, 12].forEach((k, i) => tone(t + i * 0.09, 'square', hz(67 + k), hz(67 + k), 0.08, 0.004, 0.1, sfxBus)),
};
const on = f => (...a) => { if (ctx && ctx.state === 'running') f(ctx.currentTime + 0.005, ...a); };
const BASE = { moro: [900, 'sine'], ormo: [610, 'triangle'], romo: [320, 'triangle'], korin: [260, 'square'], miniskelekot: [700, 'triangle'], urmen: [190, 'sine'], bacinka: [640, 'square'], bacimok: [820, 'sawtooth'], kadetmok: [560, 'square'], kapitanmok: [330, 'square'], erem: [760, 'sawtooth'], tomoko: [175, 'triangle'], kasioko: [440, 'triangle'], lapka: [540, 'triangle'], emcia: [470, 'sine'], sniadanko: [420, 'triangle'], breakfast: [290, 'triangle'], mim: [610, 'sine'], ogem: [150, 'sawtooth'], moskelekot: [380, 'square'], moskelekotikon: [205, 'square'], dusia: [520, 'triangle'], kokoko: [250, 'triangle'], algo: [190, 'square'], molg: [340, 'sine'], golm: [680, 'sawtooth'], donatniko: [165, 'sine'], brawlorian: [270, 'sawtooth'], goran: [230, 'square'], dziwak: [440, 'triangle'], kogut: [560, 'sawtooth'], mokakka: [125, 'triangle'], polmoki: [330, 'square'], pucik: [300, 'triangle'], mip: [880, 'triangle'], koko: [470, 'sawtooth'], kelan: [350, 'sawtooth'], deneliks: [210, 'sawtooth'], karan: [70, 'square'], komet: [240, 'sine'], kotem: [410, 'triangle'], pampuch: [160, 'sine'], dzdzownica: [620, 'sine'], frogopig: [150, 'sawtooth'], mrmok: [130, 'triangle'], petarda: [290, 'square'], wilga: [500, 'triangle'], set: [430, 'sine'] };
export const sfx = {
  // A door: the latch, the creak of its hinges, and it falls shut
  door: on(t => { tone(t, 'square', 900, 600, 0.12, 0.001, 0.04, sfxBus, 2400); noise(t + 0.05, 'bandpass', 380, 900, 9, 0.7, 0.08, 0.3, sfxBus); tone(t + 0.07, 'sawtooth', 140, 230, 0.07, 0.1, 0.28, sfxBus, 900); tone(t + 0.48, 'sine', 120, 48, 0.8, 0.003, 0.2, sfxBus); noise(t + 0.48, 'lowpass', 900, 150, 0.7, 0.6, 0.002, 0.14, sfxBus); }),
  tap: on(t => tone(t, 'triangle', 620, 760, 0.18, 0.002, 0.06, sfxBus)),
  no: on(t => tone(t, 'square', 170, 120, 0.12, 0.004, 0.14, sfxBus)),
  whoosh: on(t => noise(t, 'bandpass', 500, 2600, 1.2, 0.5, 0.1, 0.2, sfxBus)),
  thud: on((t, w = 1) => { tone(t, 'sine', 130 / w, 36, 1, 0.003, 0.35, sfxBus); noise(t, 'lowpass', 700, 100, 0.6, 0.6, 0.002, 0.2, sfxBus); }),
  hit: on((t, f, crit) => { tone(t, 'sine', 190, 42, 0.8 + f * 0.2, 0.002, 0.2 + f * 0.2, sfxBus); noise(t, 'lowpass', 2200 + f * 2500, 200, 0.7, 0.7, 0.001, 0.13 + f * 0.25, sfxBus); if (crit) for (const k of [0, 0.05]) tone(t + k, 'square', 1250, 1900, 0.1, 0.002, 0.12, sfxBus); }),
  charge: on((t, el) => {
    if (el === 'toilet') { noise(t, 'lowpass', 900, 260, 1.4, 0.7, 0.1, 0.9, sfxBus); for (let i = 0; i < 6; i++) tone(t + 0.1 + i * 0.13, 'sine', 150 + (i % 3) * 60, 330 + (i % 2) * 120, 0.2, 0.01, 0.09, sfxBus); return; } // flush and gurgle
    tone(t, 'sawtooth', el === 'tide' || el?.startsWith('water') ? 160 : 110, el === 'tide' || el?.startsWith('water') ? 520 : 420, 0.17, 0.2, 0.24, sfxBus, 1800); }),
  shoot: on((t, el) => OWN[el] ? OWN[el](t) : el === 'acorn' ? [0, 0.16, 0.3, 0.42].forEach((k, i) => { tone(t + k, 'sawtooth', i < 2 ? 130 : 210, i < 2 ? 95 : 330, 0.3, 0.01, i < 2 ? 0.13 : 0.09, sfxBus, 1100); noise(t + k, 'bandpass', 500, 260, 2, 0.4, 0.01, 0.1, sfxBus); }) // oink, oink, croak, croak
    : el === 'hypno' ? [0, 0.12, 0.24, 0.36, 0.48].forEach((k, i) => tone(t + k, 'sine', i % 2 ? 420 : 560, i % 2 ? 560 : 420, 0.24, 0.05, 0.2, sfxBus)) : el === 'petard' ? noise(t, 'highpass', 3800, 6500, 0.8, 0.35, 0.02, 0.5, sfxBus)
    : el === 'alarm' ? ([[0, 480, 640, 0.1], [0.15, 640, 620, 0.1], [0.3, 600, 820, 0.14], [0.5, 900, 520, 0.6]].forEach(([k, a, b, d]) => { tone(t + k, 'sawtooth', a, b, 0.24, 0.02, d, sfxBus, 3200); tone(t + k, 'square', a * 2, b * 2, 0.05, 0.02, d, sfxBus, 3600); }), [...Array(12).keys()].forEach(i => tone(t + i * 0.07, 'triangle', i % 2 ? 2100 : 1700, i % 2 ? 2100 : 1700, 0.08, 0.002, 0.06, sfxBus))) // cock-a-doodle-doo and a ringing clock
    : el === 'food' ? [0, 4, 7, 12, 7].forEach((k, i) => { tone(t + i * 0.09, 'triangle', hz(67 + k), hz(67 + k) * 1.06, 0.2, 0.004, 0.1, sfxBus); noise(t + i * 0.09, 'bandpass', 900, 500, 1.5, 0.25, 0.003, 0.05, sfxBus); })
    : el === 'heart' ? [0, 0.14, 0.28].forEach((k, i) => { tone(t + k, 'sine', 520 + i * 90, 1500 + i * 200, 0.22, 0.01, 0.09, sfxBus); noise(t + k + 0.07, 'bandpass', 2600, 1500, 2, 0.3, 0.004, 0.05, sfxBus); }) : el === 'tide' ? noise(t, 'bandpass', 900, 3000, 2.2, 0.7, 0.03, 0.45, sfxBus) : el === 'ember' || el === 'drake' ? noise(t, 'lowpass', 3200, 420, 0.8, 0.8, 0.03, 0.5, sfxBus) : noise(t, 'bandpass', 3600, 1400, 1.6, 0.5, 0.02, 0.35, sfxBus)),
  shrink: on(t => { tone(t, 'sine', 900, 2100, 0.2, 0.01, 0.35, sfxBus); tone(t + 0.3, 'triangle', 2300, 2700, 0.12, 0.004, 0.08, sfxBus); tone(t + 0.42, 'triangle', 2300, 2800, 0.12, 0.004, 0.08, sfxBus); }),
  fall: on((t, el) => { if (OWN[el]) return OWN[el](t); if (el === 'coin') { [76, 83, 88, 95].forEach((k, i) => tone(t + 0.1 + i * 0.13, 'triangle', hz(k), hz(k), 0.16, 0.003, 0.3, sfxBus)); } if (el === 'avalanche') { for (let i = 0; i < 12; i++) { const k = t + 0.42 + i * 0.09; noise(k, 'lowpass', 380 + (i % 4) * 130, 70, 0.8, 0.75, 0.003, 0.2, sfxBus); tone(k, 'sine', 120 - (i % 3) * 18, 40, 0.5, 0.003, 0.16, sfxBus); } return; } if (el === 'waterfall') { noise(t, 'lowpass', 500, 2600, 0.7, 0.9, 0.6, 1.2, sfxBus); noise(t + 0.5, 'bandpass', 2400, 900, 0.8, 0.6, 0.1, 1.1, sfxBus); return; } tone(t, 'sine', 1300, 130, 0.28, 0.1, 0.95, sfxBus); noise(t, 'lowpass', 300, 1800, 0.7, 0.5, 0.7, 0.35, sfxBus); }),
  aura: on((t, el) => OWN[el] ? OWN[el](t) : [0, 4, 7, 12].forEach((k, i) => tone(t + i * 0.07, 'triangle', hz((el === 'tide' ? 69 : 62) + k), hz((el === 'tide' ? 69 : 62) + k), 0.17, 0.01, 0.3, sfxBus))),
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
