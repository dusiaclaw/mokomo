// The question of the math games: a sum with four answers, and the moving picture that explains it (Aid; the pictures are in pictures.js).
// A wrong answer costs nothing: it is crossed out and the picture plays. After two the picture shows the whole way.
import { KINDS, kinds, last, draw } from './pictures.js';
import { answers, write } from './sums.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

/** The picture with its steps. Time runs through tick(), so it stops with the game. */
export class Aid {
  constructor(el, calm) { Object.assign(this, { el, calm, sum: null, kind: null, k: 0, shown: false, wait: 0 }); el.className = 'aid'; el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !this.sum) return; sfx.tap(); if (b.dataset.kind) { this.kind = this.like = b.dataset.kind; this.play(); } else if (b.dataset.go === 'again') this.play(); else { this.auto = false; this.to(this.k + Number(b.dataset.go)); } }); }
  set(sum, shown = false) { this.sum = sum; this.shown = shown; const all = kinds(sum); this.kind = all.includes(this.like) ? this.like : all[0]; this.play(); }
  play() { this.auto = !this.calm; this.to(this.calm ? 99 : 0); }
  reveal() { this.shown = true; this.to(this.k); }
  finish() { this.shown = true; this.auto = false; this.to(99); }
  to(k) {
    const n = last(this.sum, this.kind); this.k = Math.max(0, Math.min(n, k)); this.wait = this.k ? 0.95 : 1.1; const { svg, say } = draw(this.sum, this.kind, this.k, this.shown), was = this.el.contains(document.activeElement) && document.activeElement.dataset;
    this.el.innerHTML = `<div class="seg" role="group" aria-label="${t('Picture')}">${kinds(this.sum).map(x => `<button type="button" data-kind="${x}" aria-pressed="${x === this.kind}">${t(KINDS[x])}</button>`).join('')}</div><div class="pic">${svg}</div><div class="say"><button type="button" data-go="-1" aria-label="${t('One step back')}" ${this.k ? '' : 'disabled'}>‹</button><b class="num">${say}</b><button type="button" data-go="1" aria-label="${t('Next step')}" ${this.k < n ? '' : 'disabled'}>›</button><button type="button" data-go="again" aria-label="${t('Play it again')}">↻</button></div>`;
    if (was) this.el.querySelector(was.kind ? `[data-kind=${was.kind}]` : `[data-go="${was.go}"]:enabled, [data-go=again]`)?.focus();
  }
  tick(dt) { if (!this.auto || !this.sum) return; if ((this.wait -= dt) <= 0) { if (this.k < last(this.sum, this.kind)) this.to(this.k + 1); else this.auto = false; } }
}

export class Quiz {
  /** o: { over, prefs (keeps whether pictures are open), store, calm, auto (the computer answers, for tests) } */
  constructor(o) { this.o = o; this.sum = null; }
  get isOpen() { return !!this.sum; }
  /** right(first): answered, first = without a mistake. wrong(count). later: an X to leave it for now. help: something else than the picture explains it. */
  open(sum, { right, wrong, later, help, side = false }) {
    this.close(); Object.assign(this, { sum, right, wrong, later, help, miss: 0, done: 0, wait: 1.2 });
    const e = this.el = document.createElement('div'); e.className = `quiz ${side ? 'apart' : ''}`; e.setAttribute('role', 'group'); e.setAttribute('aria-label', write(sum));
    e.innerHTML = `${later ? `<button type="button" class="later" aria-label="${t('Not now')}">✕</button>` : ''}<h2 class="num" aria-live="polite">${write(sum)} = <i>?</i></h2><div class="four">${answers(sum).map(n => `<button type="button" class="num" data-n="${n}">${n}</button>`).join('')}</div><p class="word" role="status"></p><button type="button" class="btn how"></button><div></div>`;
    this.o.over.append(e); this.word = e.querySelector('.word'); this.how = e.querySelector('.how');
    const like = this.aid?.like; this.aid = help ? null : new Aid(e.lastChild, this.o.calm); if (this.aid) this.aid.like = like;
    e.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => this.answer(b); }); if (later) e.querySelector('.later').onclick = () => { sfx.tap(); this.close(); later(); };
    this.how.onclick = () => { sfx.tap(); if (help) return help(false); this.o.prefs.pictures = !this.o.prefs.pictures; this.o.store(); this.picture(); };
    this.picture(); sfx.up();
  }
  /** Shows or hides the picture. */
  picture() { const on = this.help ? false : this.o.prefs.pictures !== false; this.how.textContent = this.help ? t('Count again') : on ? t('Hide the picture') : t('Show me how'); if (this.help) return; this.aid.el.hidden = !on; if (on && this.aid.sum !== this.sum) this.aid.set(this.sum, this.miss > 1); else if (on) this.aid.play(); }
  answer(b) {
    if (!this.sum || this.done || b.disabled) return; const n = Number(b.dataset.n);
    if (n === this.sum.is) {
      this.done = 1.5; b.classList.add('yes'); this.el.classList.add('solved'); this.el.querySelector('h2 i').textContent = n; this.word.textContent = t('Yes!'); sfx.heal(); this.el.querySelectorAll('.four button').forEach(x => { if (x !== b) x.disabled = true; });
      if (this.aid && !this.aid.el.hidden) this.aid.finish(); return;
    }
    this.miss++; b.disabled = true; b.classList.add('no'); sfx.no(); this.word.textContent = this.help ? t('Not quite. Count the rows again.') : t('Not quite. Look at the picture.'); this.wrong?.(this.miss);
    if (this.help) return this.help(this.miss > 1); this.o.prefs.pictures = true; this.aid.sum = null; this.picture();
  }
  /** Left and right choose an answer; Enter or Space then press it like any button. */
  press(name) {
    if (!this.sum || this.done || !['left', 'right'].includes(name)) return; const all = [...this.el.querySelectorAll('.four button:enabled')], at = all.indexOf(document.activeElement);
    all[at < 0 ? (name === 'right' ? 0 : all.length - 1) : (at + (name === 'right' ? 1 : all.length - 1)) % all.length].focus();
  }
  tick(dt) {
    if (!this.sum) return; this.aid && !this.aid.el.hidden && this.aid.tick(dt);
    if (this.done) { if ((this.done -= dt) <= 0) { const f = this.right, first = !this.miss; this.close(); f(first); } return; }
    if (this.o.auto && (this.wait -= dt) <= 0) { this.wait = 1.2; const all = [...this.el.querySelectorAll('.four button:enabled')]; this.answer(Math.random() < 0.2 ? all[0] : all.find(b => Number(b.dataset.n) === this.sum.is)); }
  }
  close() { this.el?.remove(); this.el = this.sum = null; this.done = 0; }
}
