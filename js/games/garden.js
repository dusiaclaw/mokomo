// Berry Garden: 4 × 6 is a garden with 4 rows and 6 plants in each. The child lays out the beds, watches the rows grow and says how many berries there are.
import { V, THREE, solid, clamp } from './world.js';
import { Meadow, makeSign } from './meadow.js';
import { timesUpTo, write, int } from './sums.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const N = 8, MOST = [12, 20, 30], G = 0.92, BIG = 10;
export default class Garden extends Meadow {
  constructor(stage, o) {
    const trees = []; for (let k = 0; k < 26; k++) trees.push([-26 + k * 2.1, -10 - k * 7 % 8, 0.9 + k % 4 * 0.14]); super(stage, o, { trees, wide: 22 });
    const inst = (geo, color, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.75 }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; };
    this.soil = inst(new THREE.BoxGeometry(0.84, 0.2, 0.84), '#8a5a38', BIG * BIG); this.leaf = inst(new THREE.IcosahedronGeometry(0.33, 1), '#4fa04a', 30); this.berry = inst(new THREE.SphereGeometry(0.25, 14, 10), '#ffffff', 30); this.m4 = new THREE.Matrix4();
    const lawn = solid(new THREE.BoxGeometry(BIG * G + 0.5, 0.06, BIG * G + 0.5), '#a5cf78'); lawn.castShadow = false; this.scene.add(lawn); this.labels = Array.from({ length: BIG }, () => { const s = makeSign(1.15, 0.78); s.visible = false; this.scene.add(s); return s; });
    const e = this.panel = document.createElement('div'), part = (k, word) => `<div class="count1"><span>${word}</span><button type="button" data-less="${k}" aria-label="${word}: ${t('fewer')}">−</button><b class="num" data-is="${k}"></b><button type="button" data-more="${k}" aria-label="${word}: ${t('more')}">+</button></div>`; e.className = 'beds'; e.onmousedown = ev => ev.preventDefault(); // the keys keep working after a click
    e.innerHTML = `<h2 class="num" aria-live="polite"></h2>${part('rows', t('Rows'))}${part('cols', t('In each row'))}<p class="word" role="status"></p><button type="button" class="btn main">${t('Plant')}</button>`; o.over.append(e); this.word = e.querySelector('.word'); e.querySelector('.main').onclick = () => this.plant();
    for (const [d, by] of [['more', 1], ['less', -1]]) e.querySelectorAll(`[data-${d}]`).forEach(b => { b.onclick = () => this.change(b.dataset[d], by); });
  }
  setup() { this.clean(); this.noFriend(); this.list = []; while (this.list.length < N) this.list.push(this.fresh(() => timesUpTo(MOST[this.o.levels[0]] ?? 30), this.list)); this.o.hud.points(0, `0/${N}`); this.next(); this.a[0].place(...this.spot(0), Math.PI / 2); }
  next() { this.sum = this.list[this.solved]; do { this.rows = int(1, 3); this.cols = int(1, 3); } while (this.rows === this.sum.a && this.cols === this.sum.b); this.phase = 'dig'; this.grown = 0; this.miss = 0; this.word.textContent = ''; this.panel.hidden = false; this.tell(); this.paint(); }
  tell() { this.panel.querySelector('h2').textContent = write(this.sum); for (const k of ['rows', 'cols']) this.panel.querySelector(`[data-is=${k}]`).textContent = this[k]; }
  at(r, c) { return [(c - (this.cols - 1) / 2) * G, (r - (this.rows - 1) / 2) * G]; }
  spot(r) { return [-this.cols * G / 2 - 1.15, 0.03, this.at(r, 0)[1]]; }
  change(k, by) { if (!this.live || this.paused || this.phase !== 'dig') return; const n = clamp(this[k] + by, 1, BIG); if (n === this[k]) return sfx.no(); this[k] = n; this.word.textContent = ''; sfx.tap(); this.tell(); this.paint(); }
  press(i, name) { if (this.quiz.isOpen) return super.press(i, name); const [k, by] = { up: ['rows', 1], down: ['rows', -1], right: ['cols', 1], left: ['cols', -1] }[name] || []; if (k) this.change(k, by); }
  plant() {
    if (!this.live || this.paused || this.phase !== 'dig') return; const { a, b } = this.sum, turned = this.rows === b && this.cols === a;
    if ((this.rows === a && this.cols === b) || turned) { this.panel.hidden = true; this.phase = 'grow'; this.grown = 0; this.known = false; if (turned && a !== b) this.o.hud.pop(V(0, 2, 0), t('Turned round: just as many!'), 'heal'); sfx.up(); return; }
    this.miss++; this.mistake(this.sum); sfx.no(); this.word.textContent = t('{0} means: rows {1}, in each row {2}.', write(this.sum), a, b);
  }
  /** The rows grow one after the other, and a sign at each counts on: 6, 12, 18 … */
  step(dt) {
    const a = this.a[0], inp = this.input(0, dt); this.quiz.tick(dt); if (!this.live) return; if (inp.hit) this.plant();
    if (this.phase === 'grow') {
      const was = Math.floor(this.grown); this.grown = Math.min(this.rows, this.grown + dt * 1.5); const now = Math.floor(this.grown); if (now > was) { this.fx.burst(V(this.at(now - 1, this.cols - 1)[0], 0.6, this.at(now - 1, 0)[1]), 'bloom', { n: 10, speed: 2.4 }); sfx.tap(); this.count(now); }
      if (this.grown >= this.rows) { this.phase = 'ask'; if (!this.quiz.isOpen) this.quiz.open(this.sum, { side: true, help: known => this.recount(known), wrong: () => this.mistake(this.sum), right: () => this.picked() }); } this.paint();
    }
    if (this.phase === 'eat' && (this.rest -= dt) <= 0) { if (this.solved >= N) return this.finish(0); this.next(); }
    const [, , z] = this.spot(clamp(Math.ceil(this.grown) - 1, 0, this.rows - 1)), x = this.spot(0)[0], k = 1 - Math.exp(-7 * dt), far = Math.hypot(x - a.pos.x, z - a.pos.z); a.pos.x += (x - a.pos.x) * k; a.pos.z += (z - a.pos.z) * k; a.moving = Math.min(1, far * 2); a.face = far > 0.3 ? Math.atan2(x - a.pos.x, z - a.pos.z) : 0.7;
  }
  recount(known) { this.known ||= known; this.phase = 'grow'; this.grown = 0; this.labels.forEach(s => { s.visible = false; }); this.paint(); }
  count(n) { const s = this.labels[n - 1], [x, z] = this.at(n - 1, this.cols - 1), end = n === this.rows; s.say(end && !this.known ? '?' : n * this.cols, end ? '#f3b04b' : '#fff3d6'); s.position.set(x + 1.15, 0.6, z); s.visible = true; }
  picked() { this.solved++; this.o.hud.points(0, `${this.solved}/${N}`); this.known = true; this.count(this.rows); this.phase = 'eat'; this.rest = 1.6; this.cheer(V(0, 0, -1), `${write(this.sum)} = ${this.sum.is}`); }
  paint() {
    const { m4 } = this; let n = 0, k = 0; if (this.phase === 'dig') this.labels.forEach(s => { s.visible = false; });
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const [x, z] = this.at(r, c); this.soil.setMatrixAt(n++, m4.makeTranslation(x, 0.12, z)); if (this.phase === 'dig' || k >= 30) continue; const u = clamp(this.grown - r, 0, 1), s = Math.max(0.001, u * (1 + Math.sin(u * Math.PI) * 0.35)); this.leaf.setMatrixAt(k, m4.makeScale(s, s * 0.8, s).setPosition(x, 0.32, z)); this.berry.setMatrixAt(k, m4.makeScale(s, s, s).setPosition(x, 0.3 + s * 0.36, z)); this.berry.setColorAt(k, (this.tint ??= new THREE.Color()).set(r % 2 ? '#f0862e' : '#df2f35')); k++; }
    this.soil.count = n; this.leaf.count = this.berry.count = k; for (const q of [this.soil, this.leaf, this.berry]) q.instanceMatrix.needsUpdate = true; if (this.berry.instanceColor) this.berry.instanceColor.needsUpdate = true;
  }
  /** The panel stands on the right, on tall screens below: the garden keeps clear of it. */
  views(w, h) { const tall = w / h < 1.1; this.radius = tall ? 6.8 : 6.6; this.aim.set(tall ? 0 : 2.6, 0, tall ? 3 : 0.2); this.eye.set(this.aim.x, 12, this.aim.z + 8); return super.views(w, h); }
  think(i, dt) { if (this.phase !== 'dig' || (this.idle = (this.idle || 0) + dt) < 0.25) return {}; this.idle = 0; for (const [k, to] of [['rows', this.sum.a], ['cols', this.sum.b]]) if (this[k] !== to) { this.change(k, Math.sign(to - this[k])); return {}; } return { hit: true }; } // for the tests
}
