// Number Path: a hundred stepping stones. The Mok stands on the first number of the sum and jumps by tens and ones to the answer. The next sum starts there.
import { V, THREE, solid } from './world.js';
import { Meadow, makeSign } from './meadow.js';
import { Aid } from './quiz.js';
import { sumFrom, write, fewest, int } from './sums.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const S = 0.98, N = 8, X = n => (n - 50) * S, JUMPS = { left: -1, right: 1, down: -10, up: 10 }, show = n => (n < 0 ? '−' : '+') + Math.abs(n);
export default class Hops extends Meadow {
  constructor(stage, o) {
    const trees = []; for (let k = 0; k < 46; k++) trees.push([-62 + k * 2.8, -7 - k * 7 % 9, 0.9 + k % 5 * 0.12]); super(stage, o, { trees, wide: 30 }); this.most = o.levels[0] ? 100 : 20;
    const river = solid(new THREE.PlaneGeometry(300, 4.6).rotateX(-Math.PI / 2), '#5fb6dc', { roughness: 0.3 }); river.position.y = 0.005; river.castShadow = false; this.scene.add(river);
    const m = new THREE.Matrix4(), c = new THREE.Color(), all = this.most + 1, stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.47, 0.3, 14), new THREE.MeshStandardMaterial({ roughness: 0.8 }), all); stones.castShadow = stones.receiveShadow = true; stones.frustumCulled = false; this.scene.add(stones);
    for (let n = 0; n < all; n++) { const ten = n % 10 === 0, five = n % 5 === 0, r = ten ? 1.12 : five ? 1.04 : 0.92; stones.setMatrixAt(n, m.makeScale(r, ten ? 1.5 : 1, r).setPosition(X(n), 0.15, 0)); stones.setColorAt(n, c.set(ten ? '#f3a63b' : five ? '#f3e2b4' : '#cbbd9d')); if (five || this.most === 20) { const s = makeSign(ten ? 1.15 : 0.8, ten ? 0.7 : 0.5).say(n, ten ? '#f3b04b' : '#fff3d6'); s.position.set(X(n), 0.35, 1.35); s.material.depthTest = true; this.scene.add(s); } }
    const e = this.panel = document.createElement('div'); e.className = 'hops'; e.onmousedown = ev => ev.preventDefault(); e.innerHTML = `<p class="word" role="status"></p><div class="line"><h2 class="num" aria-live="polite"></h2><span class="chips num"></span><button type="button" class="btn how">${t('Show me how')}</button></div><div class="keys4">${[-10, -1].map(n => `<button type="button" class="num" data-by="${n}">${show(n)}</button>`).join('')}<button type="button" class="here" data-here>${t('Here!')}</button>${[1, 10].map(n => `<button type="button" class="num" data-by="${n}">${show(n)}</button>`).join('')}</div>`; const pic = document.createElement('div'); o.over.append(pic, e);
    this.aid = new Aid(pic, stage.reduced.matches); pic.classList.add('above'); this.aid.el.hidden = true; this.word = e.querySelector('.word'); this.chips = e.querySelector('.chips'); this.head = e.querySelector('h2');
    e.querySelectorAll('[data-by]').forEach(b => { b.onclick = () => this.jump(Number(b.dataset.by)); }); e.querySelector('[data-here]').onclick = () => this.here(); e.querySelector('.how').onclick = () => { sfx.tap(); this.help(this.aid.el.hidden); };
  }
  setup() {
    this.clean(); this.noFriend(); this.panel.hidden = false; const level = this.o.levels[0]; this.at = level === 1 ? int(1, 5) * 10 : level ? int(12, 60) : int(3, 9); this.queue = []; this.fly = null; this.rest = 0; this.short = 0; this.was = []; this.next();
    this.a[0].place(X(this.at), this.top(this.at), 0, 0.3); this.aim.set(X(this.at), 1, 0); this.o.hud.points(0, `0/${N}`);
  }
  top(n) { return n % 10 ? 0.3 : 0.38; }
  help(on) { this.aid.el.hidden = !on; this.panel.querySelector('.how').textContent = on ? t('Hide the picture') : t('Show me how'); if (on) this.aid.set(this.sum, this.miss > 1); }
  next() { this.sum = this.fresh(() => sumFrom(this.at, this.o.levels[0]), this.was); this.was.push(this.sum); this.jumps = []; this.miss = 0; this.solvedNow = false; this.word.textContent = ''; this.panel.classList.remove('solved'); this.help(false); this.tell(); }
  gone() { return this.jumps.reduce((a, b) => a + b, 0); }
  tell() { this.head.innerHTML = `${write(this.sum)} = <i>${this.solvedNow ? this.sum.is : '?'}</i>`; const n = this.gone(), of = by => this.jumps.filter(j => j === by).length; this.chips.innerHTML = [10, 1, -10, -1].flatMap(by => Array(of(by)).fill(`<i class="${Math.abs(by) === 10 ? 'ten' : ''}">${show(by)}</i>`)).join('') + (this.miss && n ? `<b>= ${show(n)}</b>` : ''); }
  press(i, name) { if (this.live && !this.paused && JUMPS[name]) this.jump(JUMPS[name]); }
  jump(by) { if (!this.live || this.paused || this.solvedNow || this.queue.length > 5) return; const end = this.at + this.queue.reduce((a, b) => a + b, 0) + by; if (end < 0 || end > this.most) { sfx.no(); this.word.textContent = t('The path ends there.'); return; } this.word.textContent = ''; this.queue.push(by); }
  here() {
    if (!this.live || this.paused || this.solvedNow || this.fly || this.queue.length) return; const s = this.sum, a = this.a[0], n = this.gone() * (s.op === '+' ? 1 : -1);
    if (this.at === s.is) {
      this.solvedNow = true; this.rest = 2; this.solved++; const best = !this.miss && this.jumps.length <= fewest(s, this.most); if (best) this.short++; this.o.hud.points(0, `${this.solved}/${N}`); this.word.textContent = best ? t('Yes! And the shortest way, too!') : t('Yes!'); this.panel.classList.add('solved'); this.tell(); if (!this.aid.el.hidden) this.aid.finish(); this.cheer(a.pos, String(s.is)); sfx.heal(); return;
    }
    if (!n) { this.word.textContent = t('Jump first, then say “Here!”'); sfx.no(); return; }
    this.miss++; this.mistake(s); sfx.no(); this.word.textContent = n < 0 ? t('Other way! Plus goes forward, minus goes back.') : t('You jumped {0}, but you need {1}. Jump on from here.', n, s.b); this.tell(); if (this.miss > 1) this.help(true);
  }
  found() { return this.short ? t('Shortest way: {0} of {1}', this.short, N) : ''; }
  step(dt) {
    const a = this.a[0], inp = this.input(0, dt); this.aid.el.hidden || this.aid.tick(dt); if (inp.hit) this.here(); if (!this.live) return;
    if (this.solvedNow) { if ((this.rest -= dt) <= 0) { if (this.solved >= N) { this.panel.hidden = this.aid.el.hidden = true; return this.finish(0); } this.next(); } return; }
    if (!this.fly && this.queue.length) { const by = this.queue.shift(); this.fly = { by, from: this.at, to: this.at + by, u: 0, time: Math.abs(by) === 10 ? 0.62 : 0.3 }; a.face = by > 0 ? 1.25 : -1.25; sfx.whoosh(); }
    if (this.fly) { const f = this.fly; f.u = Math.min(1, f.u + dt / f.time); a.pos.x = X(f.from) + (X(f.to) - X(f.from)) * f.u; a.pos.y = this.top(f.from) + (this.top(f.to) - this.top(f.from)) * f.u + Math.sin(f.u * Math.PI) * (Math.abs(f.by) === 10 ? 2.4 : 0.75); a.floor = this.top(f.to); a.rig.pose.lift = 0.6; if (f.u === 1) { a.rig.pose.lift = 0; this.at = f.to; this.fly = null; this.jumps.push(f.by); this.tell(); sfx.tap(); this.fx.burst(V(a.pos.x, 0.3, 0), 'tide', { n: 6, speed: 1.6, life: 0.4 }); if (!this.queue.length) a.face = 0.3; } }
  }
  views(w, h) { const p = this.a[0].pos, k = 0.12; this.aim.x += (p.x - this.aim.x) * k; this.radius = w / h < 1 ? 5.6 : 7; this.aim.y = w / h < 1 ? (this.aid.el.hidden ? -1.4 : -0.5) : this.aid.el.hidden ? -0.9 : 0.2; this.eye.set(this.aim.x, 6.2, 11.5); this.sun.position.set(this.aim.x - 7, 16, 9); this.sun.target.position.set(this.aim.x, 0, 0); return super.views(w, h); }
  think(i, dt) { if (this.solvedNow || this.fly || this.queue.length || (this.idle = (this.idle || 0) + dt) < 0.25) return {}; this.idle = 0; const d = this.sum.is - this.at; if (!d) return { hit: true }; this.jump(Math.abs(d) >= 10 ? 10 * Math.sign(d) : Math.sign(d)); return {}; } // for the tests
}
