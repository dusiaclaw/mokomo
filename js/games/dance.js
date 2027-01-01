// Moki Dance-Off: arrows fall in time with a song. Both players get the same arrows when they play the same level.
import { World, V, clamp, COLORS, THREE } from './world.js';
import { SONGS } from './songs.js';
import { steps } from './steps.js';
import { t } from '../i18n.js';
import { playOnce, sfx } from '../audio.js';

const LANES = ['left', 'down', 'up', 'right'], TINT = ['#ff6fae', '#4fb8ff', '#7be06a', '#ffc53d'], TURN = [0, -Math.PI / 2, Math.PI / 2, Math.PI]; // the arrow is drawn pointing left
// how long an arrow is seen (seconds), and how exact a press must be. The higher the level, the faster the arrows
const LEVEL = [{ see: 2.6, poor: 0.27, good: 0.2, perfect: 0.1 }, { see: 1.9, poor: 0.21, good: 0.155, perfect: 0.075 }, { see: 1.4, poor: 0.16, good: 0.12, perfect: 0.058 }, { see: 1.05, poor: 0.13, good: 0.1, perfect: 0.048 }];
const GRACE = 0.22, WORTH = { perfect: 1, good: 0.65, poor: 0.25 }; // a finger may slip off a long arrow for so long; what a press is worth

export default class Dance extends World {
  constructor(stage, o) {
    super(stage, o); this.ownCount = true;  this.song = SONGS[o.song]; this.fov = 34; this.radius = 2.9;
    const W = 9, D = 5, tiles = this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.12, 0.94), new THREE.MeshBasicMaterial({ fog: false }), W * D), m = new THREE.Matrix4();
    for (let i = 0; i < W * D; i++) tiles.setMatrixAt(i, m.makeTranslation((i % W) - 4, 0.02, Math.floor(i / W) - 2.2));
    this.scene.add(tiles); this.wide = W;
    this.beams = [-3.4, -1.2, 1.2, 3.4].map((x, i) => { const g = new THREE.ConeGeometry(1.1, 9, 20, 1, true).translate(0, -4.5, 0), b = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: TINT[i], transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); b.position.set(x, 8.6, -2.4); this.scene.add(b); return b; });
    this.c = document.createElement('canvas'); o.over.append(this.c); this.g = this.c.getContext('2d');
    this.notes = o.cids.map((_, i) => steps(o.song, this.level(i)).map(n => ({ ...n, hit: 0, held: 0 }))); this.full = this.notes.map(l => l.reduce((n, a) => n + (a.end ? 2 : 1), 0)); // a long arrow counts twice: for the press and for holding it
    this.st = o.cids.map(() => ({ score: 0, row: 0, best: 0, glow: [0, 0, 0, 0], word: '', wordT: 0, move: null, perfect: 0, good: 0, poor: 0, miss: 0, long: 0 }));
    this.lvl = o.cids.map((_, i) => LEVEL[this.level(i)]); this.color = new THREE.Color();
  }
  level(i) { return this.o.cpu[i] && this.o.levels ? this.o.levels[0] : this.o.levels[i]; }
  setup() { this.a.forEach((a, i) => { a.place(i ? 1.15 : -1.15, 0.08, 0, i ? -0.18 : 0.18); a.moving = 0; }); this.at = -9; this.o.hud.banner(t('Get ready to dance!')); }
  async begin() {
    const secs = this.song.power.length * 30 / this.song.bpm, quick = this.o.rate > 1;
    if (quick) { let s = -0.4; this.tickClock = dt => { s += dt; }; this.play = { now: () => s, stop() {} }; }
    else { const p = await playOnce(this.song.file, this.song.at, secs, 0.6); if (!this.live) return p.stop(); this.play = p; }
    this.secs = secs;
  }
  onPause(on) { this.held ??= 0; if (on) { this.heldAt = this.play?.now(); this.play?.stop(); } else if (this.play && this.heldAt !== undefined) { // go on from the same place in the song
    const from = this.heldAt; this.heldAt = undefined; this.play = { now: () => from, stop() {} };
    playOnce(this.song.file, this.song.at + Math.max(0, from - 1), this.secs - from + 1, 0.5).then(p => { this.play = { now: () => p.now() + Math.max(0, from - 1), stop: () => p.stop() }; }); } }
  close() { this.play?.stop(); this.c.remove(); }

  press(i, name, time) {
    if (!this.live || !this.play || this.paused) return;
    const lane = LANES.indexOf(name); if (lane < 0) return;
    this.tap(i, lane, this.play.now() - Math.min(0.1, Math.max(0, performance.now() - time) / 1000));
  }
  tap(i, lane, now) {
    const s = this.st[i], l = this.lvl[i]; s.glow[lane] = Math.max(s.glow[lane], 0.45);
    let best = null; for (const n of this.notes[i]) { if (n.at > now + l.poor) break; if (!n.hit && n.lane === lane && Math.abs(n.at - now) <= l.poor && (!best || Math.abs(n.at - now) < Math.abs(best.at - now))) best = n; }
    this.pose(i, lane, best ? 1 : 0.4); if (!best) return;
    const d = Math.abs(best.at - now), how = d <= l.perfect ? 'perfect' : d <= l.good ? 'good' : 'poor'; best.hit = 1; s[how]++; if (best.end) { best.on = true; best.last = now; }
    s.score += WORTH[how]; s.glow[lane] = how === 'perfect' ? 1.4 : 1;
    if (how === 'poor') { s.row = 0; return this.say(i, t('Poor'), '#ffb07a'); }
    this.say(i, how === 'perfect' ? t('Perfect!') : t('Good'), how === 'perfect' ? '#ffd76a' : '#a9e58f'); this.combo(i);
  }
  say(i, word, color) { Object.assign(this.st[i], { word, color, wordT: 1 }); }
  combo(i) {
    const s = this.st[i]; s.row++; s.best = Math.max(s.best, s.row);
    if (s.row % 10 === 0) { const a = this.a[i]; s.spin = 1; this.fx.burst(a.pos.clone().add(V(0, 1.6, 0)), 'heart', { n: 16, speed: 3.4, size: 0.16 }); this.fx.ring(a.pos, COLORS[i], { r: 2.2 }); sfx.up(); }
  }
  /** Whether a player keeps the key of a lane down. */
  down(i, n) { return this.o.cpu[i] ? !n.slip || this.at < n.slip : [...this.o.input.held[i].values()].includes(LANES[n.lane]); }
  /** A long arrow that is being held. */
  hold(i, n, now) {
    const s = this.st[i], until = Math.min(now, n.end); if (this.down(i, n)) { n.held += Math.max(0, until - n.last); n.last = Math.max(n.last, until); s.glow[n.lane] = Math.max(s.glow[n.lane], 0.9); }
    if (now >= n.end && n.last >= n.end - GRACE) { n.on = false; s.long++; s.score += 1; this.say(i, t('Held!'), '#8fe3ff'); this.combo(i); this.fx.burst(this.a[i].pos.clone().add(V(0, 1.2, 0)), 'electric', { n: 8, speed: 2.4, size: 0.12 }); }
    else if (now - n.last > GRACE) { n.on = false; n.lost = true; s.score += 0.5 * Math.min(1, n.held / (n.end - n.at)); s.row = 0; this.say(i, t('Let go!'), '#ff8f73'); }
  }
  pose(i, lane, k) { this.st[i].move = { lane, k, t: 0 }; }
  points(i) { return Math.round(1000 * this.st[i].score / this.full[i]); }

  step(dt) {
    this.tickClock?.(dt); if (!this.play || this.secs === undefined) return;
    const now = this.at = this.play.now();
    if (now < 0) return; if (now > 1.2 && !this.cleared) { this.cleared = true; this.o.hud.banner(''); }
    this.st.forEach((s, i) => {
      for (const n of this.notes[i]) {
        if (n.at > now + 0.02) break;
        if (n.on) this.hold(i, n, now);
        if (n.hit) continue;
        if (this.o.cpu[i] && !n.seen && now >= n.at) { n.seen = true; if (Math.random() < 0.86) { const l = this.lvl[i], u = Math.random(); if (n.end && Math.random() < 0.15) n.slip = n.at + (n.end - n.at) * (0.3 + Math.random() * 0.5); this.tap(i, n.lane, n.at + (u < 0.5 ? 0 : u < 0.88 ? (l.perfect + l.good) / 2 : (l.good + l.poor) / 2)); continue; } }
        if (now > n.at + this.lvl[i].poor) { n.hit = -1; s.miss++; if (s.row >= 5) sfx.down(); s.row = 0; this.say(i, t('Missed!'), '#ff8f73'); }
      }
      this.o.hud.points(i, this.points(i));
    });
    if (now > this.secs) { const [a, b] = [this.points(0), this.points(1)]; this.finish(a === b ? -1 : a > b ? 0 : 1); }
  }
  update(dt) {
    const beat = this.at * this.song.bpm / 60, pulse = this.at > 0 ? 1 - (beat % 1) : 0, n = Math.floor(beat);
    this.a.forEach((a, i) => {
      const s = this.st[i], p = a.rig.pose; if (s.move) { s.move.t += dt; if (s.move.t > 0.5) s.move = null; }
      const m = s.move, k = m ? Math.sin(Math.min(1, m.t / 0.42) * Math.PI) * m.k : 0, side = m && (m.lane === 0 ? -1 : m.lane === 3 ? 1 : 0) || 0, sway = this.live && this.at > 0 ? Math.sin(beat * Math.PI) : 0;
      p.x = side * k * 0.6; p.rz = -side * k * 0.42 + sway * 0.1; p.ry = side * k * 0.7; p.y = m?.lane === 2 ? k * 1.1 : 0; p.sy = 1 - pulse * pulse * 0.1 - (m?.lane === 1 ? k * 0.42 : 0); p.lift = m ? (m.lane === 2 ? k : k * 0.7) : Math.max(0, sway) * 0.15;
      if (s.spin) { s.spin = Math.max(0, s.spin - dt * 1.7); p.ry += (1 - s.spin) ** 0.6 * Math.PI * 2; p.y += Math.sin(s.spin * Math.PI) * 0.7; }
      a.rig.mood = !this.live ? null : s.word && s.wordT > 0.4 && s.color === '#ff8f73' ? 'dodge' : s.row >= 5 ? 'win' : 'aura';
    });
    const W = this.wide; for (let i = 0; i < this.tiles.count; i++) { // the floor changes colour on every beat
      const x = i % W, z = Math.floor(i / W), on = (x * 7 + z * 13 + n * 5) % 3 === 0; this.color.set(TINT[(x + z * 2 + n) % 4 < 0 ? 0 : (x + z * 2 + Math.max(0, n)) % 4]).multiplyScalar(on ? 0.35 + pulse * 0.6 : 0.16); this.tiles.setColorAt(i, this.color);
    }
    this.tiles.instanceColor.needsUpdate = true; this.beams.forEach((b, i) => { b.rotation.set(0.32 + Math.sin(this.t * 0.9 + i) * 0.14, 0, Math.sin(this.t * 1.1 + i * 1.7) * 0.34); b.material.opacity = 0.035 + pulse * 0.05; });
    this.eye.set(Math.sin(this.t * 0.25) * 2.4, 3.1, 10); this.aim.set(0, 1.35, 0);
    this.draw(dt);
  }
  /** The dancers stand between the lanes on a wide screen and above them on a tall one. */
  views(w, h) {
    if (this.seat === 'ns') { // the dancers have a band in the middle and face south
      const mid = Math.round(h * 0.2), c = this.cam; c.aspect = w / mid; c.fov = this.fov;
      c.position.copy(this.aim).add(this.eye.clone().sub(this.aim).setLength(7.5)); c.lookAt(this.aim); return [{ cam: c, x: 0, y: Math.round((h - mid) / 2), w, h: mid }];
    }
    const v = super.views(w, h), tall = w < h * 1.15, c = this.cam, room = tall ? 1 : Math.max(0.3, 1 - 2 * (this.lanes(w, h)[0].w / w + 0.02));
    const far = Math.max(2.25 / room / (Math.tan(this.fov * Math.PI / 360) * c.aspect), tall ? 9 : 7); c.position.copy(this.aim).add(this.eye.clone().sub(this.aim).setLength(Math.min(far, 14)));
    c.lookAt(this.aim); v[0].off = tall ? 0.27 : 0.03; return v;
  }
  /** Where the lanes are: beside the dancers on a wide screen, under them on a tall one. */
  lanes(w, h) {
    if (this.seat === 'ns') { const size = Math.min(w - 10, 420); return [0, 1].map(() => ({ x: (w - size) / 2, w: size, top: 0, y: h - 138, one: size / 4 })); } // in each player's own half
    const tall = w < h * 1.15, size = tall ? Math.min(w / 2 - 10, 380) : Math.min(w * 0.27, 330), low = this.o.input.pad ? 0.8 : 0.88;
    return [0, 1].map(i => ({ x: tall ? (i ? w - size - 5 : 5) : (i ? w - size - w * 0.02 : w * 0.02), w: size, top: tall ? h * 0.42 : Math.max(76, h * 0.14), y: h * low, one: size / 4 }));
  }
  draw(dt) {
    const { c, g } = this, r = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); if (!this.live) return;
    const arrow = (x, y, s, lane, fill, line = '#14202699') => { g.save(); g.translate(x, y); g.rotate(TURN[lane]); g.scale(s, s); g.beginPath(); g.moveTo(-0.42, 0); g.lineTo(0.02, -0.42); g.lineTo(0.02, -0.17); g.lineTo(0.42, -0.17); g.lineTo(0.42, 0.17); g.lineTo(0.02, 0.17); g.lineTo(0.02, 0.42); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 0.1; g.strokeStyle = line; g.stroke(); if (fill) { g.fillStyle = fill; g.fill(); } g.restore(); };
    const ns = this.seat === 'ns', tall = ns ? Math.round((h - h * 0.2) / 2) : h;
    this.lanes(w, tall).forEach((L, i) => {
      g.save(); if (ns && i) { g.translate(w, tall); g.rotate(Math.PI); } else if (ns) g.translate(0, h - tall);
      const h2 = tall;
      const s = this.st[i], q = L.one; g.fillStyle = '#141f25b8'; g.beginPath(); g.roundRect(L.x, L.top, L.w, h2 - L.top + (ns ? 0 : 20), 16); g.fill(); g.fillStyle = COLORS[i]; g.fillRect(L.x + 12, L.top, L.w - 24, 4);
      for (let k = 0; k < 4; k++) { const x = L.x + q * (k + 0.5), v = s.glow[k]; if (v > 0) { g.globalAlpha = Math.min(1, v) * 0.55; g.fillStyle = TINT[k]; g.fillRect(L.x + q * k + 2, L.y - q * 1.6, q - 4, q * 2.2); g.globalAlpha = 1; } arrow(x, L.y, q * (0.86 + Math.min(0.2, v * 0.16)), k, '#2b3b43', '#8fa3aa'); s.glow[k] = Math.max(0, v - dt * 4.5); }
      g.save(); g.beginPath(); g.rect(L.x, L.top + 4, L.w, h2); g.clip();
      const see = this.lvl[i].see, yOf = at => L.y - (at - this.at) / see * (L.y - L.top), xOf = lane => L.x + q * (lane + 0.5), shown = []; for (const n of this.notes[i]) { if ((n.at - this.at) / see > 1.1) break; if ((n.end || n.at) - this.at < -0.25 * see || (n.hit > 0 && !n.on && !n.lost)) continue; shown.push(n); }
      for (const n of shown) if (n.end) { // the tail of a long arrow
        const from = n.on ? L.y : yOf(n.at), to = yOf(n.end), x = xOf(n.lane), wide = q * 0.4; if (from <= to) continue; g.globalAlpha = n.hit < 0 || n.lost ? 0.22 : n.on ? 1 : 0.8; const c = g.createLinearGradient(0, to, 0, from); c.addColorStop(0, TINT[n.lane]); c.addColorStop(1, n.on ? '#ffffff' : TINT[n.lane]);
        g.fillStyle = c; g.strokeStyle = '#142026cc'; g.lineWidth = q * 0.07; g.beginPath(); g.roundRect(x - wide / 2, to, wide, from - to, [wide / 2, wide / 2, 0, 0]); g.stroke(); g.fill(); g.fillStyle = '#ffffff66'; g.fillRect(x - wide * 0.09, to + wide / 2, wide * 0.18, Math.max(0, from - to - wide / 2)); }
      g.globalAlpha = 1; for (let k = 1; k < shown.length; k++) { const a = shown[k - 1], b = shown[k]; if (a.at === b.at && !a.hit && !b.hit) { const y = yOf(a.at); g.strokeStyle = '#ffffffb0'; g.lineWidth = q * 0.12; g.lineCap = 'round'; g.beginPath(); g.moveTo(xOf(a.lane), y); g.lineTo(xOf(b.lane), y); g.stroke(); } } // two at once belong together
      for (const n of shown) { if (n.lost) continue; g.globalAlpha = n.hit < 0 ? 0.25 : 1; arrow(xOf(n.lane), n.on ? L.y : yOf(n.at), q * (n.on ? 0.98 : 0.86), n.lane, n.on ? '#ffffff' : TINT[n.lane], n.on ? TINT[n.lane] : undefined); } g.restore(); g.globalAlpha = 1;
      g.textAlign = 'center'; g.fillStyle = s.color || '#fff'; if (s.wordT > 0) { s.wordT = Math.max(0, s.wordT - dt * 1.6); g.globalAlpha = Math.min(1, s.wordT * 2); g.font = `800 ${q * 0.52}px Grandstander`; g.strokeStyle = '#141f25'; g.lineWidth = 6; g.lineJoin = 'round'; const y = L.y - q * 1.25 - (1 - s.wordT) * 14; g.strokeText(s.word, L.x + L.w / 2, y); g.fillText(s.word, L.x + L.w / 2, y); g.globalAlpha = 1; }
      if (s.row >= 5) { g.fillStyle = '#ffd76a'; g.font = `800 ${q * 0.42}px Grandstander`; const y = L.top + q * 0.6; g.strokeStyle = '#141f25'; g.lineWidth = 6; const x = t('{0} in a row', s.row); g.strokeText(x, L.x + L.w / 2, y); g.fillText(x, L.x + L.w / 2, y); }
      g.restore();
    });
  }
  /** For the results window (results.js). */
  results() { return this.st.map((s, i) => ({ points: this.points(i), perfect: s.perfect, good: s.good, poor: s.poor, miss: s.miss, row: s.best, long: s.long, longs: this.notes[i].filter(n => n.end).length, level: this.level(i) })); }
}
