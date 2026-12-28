// All sound is made here with Web Audio: no sound files. The battle music is an original drum piece.
// Every note is placed on a clock shared by both devices, so they play the same beat at the same moment.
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
    applyVolume();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function applyVolume() { if (ctx) { musicBus.gain.value = volume.music * 0.55; sfxBus.gain.value = volume.sfx * 0.7; } }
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
const BPM = 126, STEP = 60000 / BPM / 4, BAR = 16;
const row = s => [...s.replace(/\s/g, '')].map(c => (c === '.' ? 0 : c === 'x' ? 1 : 0.55));
const DRUMS = {
  a: { low: row('x..o ..x. x.o. ..x.'), mid: row('..x. o... ..x. oox.'), hat: row('o.oo o.oo o.oo o.oo') },
  b: { low: row('x..x ..x. x..x .xx.'), mid: row('.ox. .ox. .ox. xoxx'), hat: row('xooo xooo xooo xooo') },
};
// Scale steps over a low D; null = rest. Two eight-step phrases per bar.
const SCALE = [0, 1, 4, 5, 7, 8, 10];
const LEAD = [
  [4, null, null, 5, 4, null, 2, null], [3, null, 2, 1, 0, null, null, null], [4, null, null, 5, 7, null, 8, null], [7, 5, 4, null, 2, null, 1, null],
  [7, null, 7, 8, 9, null, 8, 7], [5, null, 4, null, 5, 7, null, null], [9, null, 8, null, 7, 5, 4, 2], [3, 2, 1, null, 0, null, null, null],
];
const BASS = [0, 0, 1, 0, 0, 5, 3, 1];
const note = (deg, root) => root + 12 * Math.floor(deg / 7) + SCALE[((deg % 7) + 7) % 7];

function playStep(n, at) {
  const bar = Math.floor(n / BAR), s = n % BAR, part = Math.floor(bar / 8) % 4, b8 = bar % 8, out = musicBus;
  const hot = song.heat, d = part % 2 || hot > 0.5 ? DRUMS.b : DRUMS.a, start = bar < 2;
  if (d.low[s]) { tone(at, 'sine', 118, 43, 0.95 * d.low[s], 0.003, 0.34, out); noise(at, 'lowpass', 900, 120, 0.5, 0.3 * d.low[s], 0.002, 0.07, out); }
  if (!start && d.mid[s]) { tone(at, 'triangle', 236, 128, 0.42 * d.mid[s], 0.002, 0.16, out); noise(at, 'bandpass', 1500, 700, 1.2, 0.2 * d.mid[s], 0.001, 0.06, out); }
  if (!start) noise(at, 'highpass', 7600, 7600, 0.7, 0.075 * d.hat[s], 0.001, 0.035, out);
  if (b8 === 7 && s >= 12) tone(at, 'sine', 210 - (s - 12) * 28, 70, 0.7, 0.002, 0.2, out);
  if (n % (BAR * 8) === 0 && bar) noise(at, 'highpass', 4200, 2600, 0.4, 0.26, 0.004, 1.3, out);
  if (s % 4 === 0 || (hot > 0.5 && s % 2 === 0)) tone(at, 'sawtooth', hz(note(BASS[b8], 38)), hz(note(BASS[b8], 38)), 0.24, 0.008, 0.2, out, 620 + hot * 700);
  if (s === 0 && !(bar % 2)) for (const k of [50, 57]) tone(at, 'triangle', hz(k), hz(k), 0.07, 0.3, 3.2, out);
  if (part !== 0 && s % 2 === 0) { // plucked lead, answered by a flute an octave up in later parts
    const deg = LEAD[(b8 + (part === 3 ? 4 : 0)) % 8][s / 2];
    if (deg !== null) {
      const f = hz(note(deg, 62));
      tone(at, 'sawtooth', f, f, 0.15, 0.004, 0.3, out, 2600); tone(at, 'triangle', f * 2, f * 2, 0.06, 0.003, 0.18, out);
      if (part >= 2) tone(at + 0.01, 'sine', f * 2, f * 2, 0.085, 0.04, 0.42, out);
    }
  }
}

/** startAt is a time on the shared clock; clock() returns the shared time now (milliseconds). */
export function startMusic(startAt, clock) {
  stopMusic(); if (!ctx) return;
  song = { startAt, clock, next: 0, heat: 0 };
  musicBus.gain.cancelScheduledValues(0); applyVolume();
  const tick = () => {
    if (!song || ctx.state !== 'running') return;
    const now = song.clock(), delay = (ctx.outputLatency || ctx.baseLatency || 0) * 1000;
    song.next = Math.max(song.next, Math.ceil((now + delay + 15 - song.startAt) / STEP)); // after a pause, join in at the right place
    for (let when; (when = song.startAt + song.next * STEP - now - delay) < 260; song.next++) playStep(song.next, ctx.currentTime + when / 1000);
  };
  timer = setInterval(tick, 60); tick();
}
export function musicHeat(v) { if (song) song.heat = v; }
export function stopMusic() { clearInterval(timer); timer = null; if (song && ctx) musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.25); song = null; }
/** For tests: which step is playing now. */
export const musicStep = () => (song ? (song.clock() - song.startAt) / STEP : null);

// ---------- sound effects ----------
const on = f => (...a) => { if (ctx && ctx.state === 'running') f(ctx.currentTime + 0.005, ...a); };
const BASE = { cindram: [190, 'sawtooth'], brazork: [95, 'square'], tarnox: [80, 'sawtooth'], quillfin: [520, 'sine'], mossgnarl: [110, 'triangle'], petalynx: [390, 'triangle'] };
export const sfx = {
  tap: on(t => tone(t, 'triangle', 620, 760, 0.18, 0.002, 0.06, sfxBus)),
  no: on(t => tone(t, 'square', 170, 120, 0.12, 0.004, 0.14, sfxBus)),
  whoosh: on(t => noise(t, 'bandpass', 500, 2600, 1.2, 0.5, 0.1, 0.2, sfxBus)),
  thud: on((t, w = 1) => { tone(t, 'sine', 130 / w, 36, 1, 0.003, 0.35, sfxBus); noise(t, 'lowpass', 700, 100, 0.6, 0.6, 0.002, 0.2, sfxBus); }),
  hit: on((t, f, crit) => { tone(t, 'sine', 190, 42, 0.8 + f * 0.2, 0.002, 0.2 + f * 0.2, sfxBus); noise(t, 'lowpass', 2200 + f * 2500, 200, 0.7, 0.7, 0.001, 0.13 + f * 0.25, sfxBus); if (crit) for (const k of [0, 0.05]) tone(t + k, 'square', 1250, 1900, 0.1, 0.002, 0.12, sfxBus); }),
  charge: on((t, el) => { tone(t, 'sawtooth', el === 'tide' ? 160 : 110, el === 'tide' ? 520 : 420, 0.17, 0.2, 0.24, sfxBus, 1800); }),
  shoot: on((t, el) => el === 'tide' ? noise(t, 'bandpass', 900, 3000, 2.2, 0.7, 0.03, 0.45, sfxBus) : el === 'ember' ? noise(t, 'lowpass', 3200, 420, 0.8, 0.8, 0.03, 0.5, sfxBus) : noise(t, 'bandpass', 3600, 1400, 1.6, 0.5, 0.02, 0.35, sfxBus)),
  fall: on(t => { tone(t, 'sine', 1300, 130, 0.28, 0.1, 0.95, sfxBus); noise(t, 'lowpass', 300, 1800, 0.7, 0.5, 0.7, 0.35, sfxBus); }),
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
