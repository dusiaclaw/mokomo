// Two players on one device: a keyboard for both (each player's own keys, see keys.js), or touch buttons for each half of the screen.
// Physical keys are used, so it works the same on every keyboard layout.
import { find } from './keys.js';
const ARROW = { left: '←', down: '↓', up: '↑', right: '→' };

export class Input {
  /** alone: both halves of the keyboard and the whole screen belong to player 0. onPress(player, name, time) hears every press. */
  constructor(box, { alone = false, pad = 'stick', act = '', onPress, remote = false, seat = '', brake = '' } = {}) {
    alone ||= remote; // remote: player 2 is on another device, so the whole keyboard and screen here are player 1's
    Object.assign(this, { alone, onPress, box, on: true, seat: alone ? '' : seat, brake });
    this.held = [new Map(), new Map()]; this.hits = [false, false]; this.stick = [null, null];
    this.down = e => this.key(e, true); this.up = e => this.key(e, false);
    this.blur = () => { this.held.forEach(h => h.clear()); this.stick = [null, null]; };
    addEventListener('keydown', this.down); addEventListener('keyup', this.up); addEventListener('blur', this.blur);
    this.show = e => { if (e.pointerType === 'touch') this.pads(pad, act); };
    if (matchMedia('(hover: none)').matches && navigator.maxTouchPoints) this.pads(pad, act); else box.addEventListener('pointerdown', this.show);
  }
  press(i, name, id, time) {
    const was = [...this.held[i].values()].includes(name); this.held[i].set(id, name);
    if (was || !this.on) return;
    if (name === 'act') this.hits[i] = true;
    this.onPress?.(i, name, time);
  }
  key(e, on) {
    if (on && document.querySelector('dialog[open]')) return; // letting go always counts, or the key would stay down
    const k = find(e.code); if (!k) return;
    if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return; // a chosen button on the screen
    e.preventDefault(); if (e.repeat) return;
    const i = this.alone ? 0 : k.player;
    on ? this.press(i, k.name, e.code, e.timeStamp) : this.held[i].delete(e.code);
  }
  pads(kind, act) {
    if (this.pad || kind === 'none') return; // none: the game has buttons of its own
    this.pad = document.createElement('div'); const keys = this.seat === 'ns' && kind === 'stick'; // upright, one player at each end: buttons instead of a stick
    this.pad.className = `pads ${keys ? 'keys' : kind} ${this.alone ? 'alone' : ''}`;
    const key = (k, s) => `<button data-k="${k}" aria-label="${k}">${s}</button>`;
    for (const i of this.alone ? [0] : [0, 1]) {
      const h = document.createElement('div'); h.className = 'half p' + i;
      h.innerHTML = kind === 'arrows' ? Object.entries(ARROW).map(([k, s]) => key(k, s)).join('') : keys ? key('left', '◀') + key('right', '▶') + (this.brake ? `<button data-k="down">${this.brake}</button>` : '') + `<button data-k="act">${act}</button>` : `<div class="zone"><i></i></div><button data-k="act">${act}</button>`;
      h.querySelectorAll('button').forEach(b => {
        const off = e => { this.held[i].delete('t' + e.pointerId); b.classList.remove('on'); };
        b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); this.press(i, b.dataset.k, 't' + e.pointerId, e.timeStamp); };
        b.onpointerup = b.onpointercancel = off; b.oncontextmenu = e => e.preventDefault();
      });
      const z = h.querySelector('.zone');
      if (z) {
        const knob = z.firstChild; let from = null;
        const move = e => {
          if (!from || e.pointerId !== from.id) return;
          let x = (e.clientX - from.x) / 46, y = (from.y - e.clientY) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
          this.stick[i] = l < 0.18 ? { x: 0, y: 0 } : { x, y }; knob.style.transform = `translate(${x * 40}px,${-y * 40}px)`;
        };
        z.onpointerdown = e => { e.preventDefault(); z.setPointerCapture(e.pointerId); const r = z.getBoundingClientRect(); from = { id: e.pointerId, x: e.clientX, y: e.clientY }; knob.style.left = e.clientX - r.left + 'px'; knob.style.top = e.clientY - r.top + 'px'; z.classList.add('on'); move(e); };
        z.onpointermove = move;
        z.onpointerup = z.onpointercancel = e => { if (from?.id !== e.pointerId) return; from = null; this.stick[i] = null; knob.style.cssText = ''; z.classList.remove('on'); };
      }
      this.pad.append(h);
    }
    this.box.append(this.pad);
  }
  /** { x, y (up is +1), act (held), hit (pressed since the last call) } */
  read(i) {
    const has = new Set(this.held[i].values()), s = this.stick[i], hit = this.hits[i]; this.hits[i] = false;
    let x = s ? s.x : (has.has('right') ? 1 : 0) - (has.has('left') ? 1 : 0), y = s ? s.y : (has.has('up') ? 1 : 0) - (has.has('down') ? 1 : 0);
    if (!s && x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y, act: has.has('act'), hit };
  }
  close() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.up); removeEventListener('blur', this.blur); this.box.removeEventListener('pointerdown', this.show); this.pad?.remove(); }
}
