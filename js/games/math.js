// Number Hunt: every player gets sums at a level of their own and runs to the stone with the answer.
// Nothing is lost by a mistake: the wrong stone cracks, and after two mistakes a hint is shown.
import { World, V, rnd, THREE, bump, fence, toward, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const W = 6.9, D = 4.3, GOAL = 10, int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
/** One sum. Levels: 0 counting dots, 1 up to 5 (the dots are always shown), 2 up to 10, 3 up to 20, 4 up to 100, 5 times tables and dividing. */
export function makeSum(level) {
  const plus = Math.random() < 0.55; let a, b;
  const add = () => ({ a, b, op: '+', is: a + b }), less = () => ({ a, b, op: '−', is: a - b });
  if (level === 0) { a = int(1, 10); return { a, b: 0, op: 'count', is: a }; }
  if (level === 1) { if (plus) { a = int(1, 4); b = int(1, 5 - a); return add(); } a = int(2, 5); b = int(1, a - 1); return less(); }
  if (level === 2) { if (plus) { a = int(1, 8); b = int(1, 10 - a); return add(); } a = int(2, 10); b = int(1, a - 1); return less(); }
  if (level === 3) { if (plus) { a = int(4, 14); b = int(3, 20 - a); return add(); } a = int(9, 20); b = int(2, a - 2); return less(); }
  if (level === 4) { if (plus) { a = int(11, 80); b = int(5, 100 - a); return add(); } a = int(25, 100); b = int(5, a - 5); return less(); }
  a = int(2, 10); b = int(2, 10); return plus ? { a, b, op: '×', is: a * b } : { a: a * b, b: a, op: '÷', is: b };
}
const sign = op => (op === '×' ? t('×') : op === '÷' ? t('÷') : op);
const dots = n => '●'.repeat(n), fives = n => (n > 5 ? '●●●●●\n' + dots(n - 5) : dots(n));
export const write = s => (s.op === 'count' ? dots(s.a) : `${s.a} ${sign(s.op)} ${s.b}`);
export default class Numbers extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 12.5, 8.5); this.aim.set(0, 0, 0.1); this.radius = 7.3;
    this.stones = Array.from({ length: 10 }, (_, k) => { const c = document.createElement('canvas'); c.width = c.height = 192; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const m = solid(new THREE.CylinderGeometry(0.98, 1.08, 0.34, 28), '#c9a877'), top = new THREE.Mesh(new THREE.CircleGeometry(0.93, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.9 })); top.position.y = 0.176; m.add(top); this.scene.add(m); return { m, c, map, x: (k % 5 - 2) * 2.75, z: k < 5 ? -1.75 : 2.05, n: null, t: 1, off: 0 }; });
    this.ui = document.createElement('div'); this.ui.className = 'sums'; this.ui.innerHTML = [0, 1].map(i => `<div class="p${i}" style="--c:${COLORS[i]}"><b></b><span></span></div>`).join(''); o.over.append(this.ui); this.box = [...this.ui.children]; this.missed = [];
  }
  setup() { this.score = [0, 0]; this.stones.forEach(s => { s.n = null; s.off = 0; }); this.a.forEach((a, i) => { a.place(i ? 1.3 : -1.3, 0.1, 0.15, 0); Object.assign(a, { sum: null, wrong: 0, rest: 0, plan: null, was: [] }); this.o.hud.points(i, `0/${GOAL}`); }); if (this.o.solo) { this.a[1].place(0, -20, 0); this.a[1].rig.root.visible = false; this.box[1].hidden = true; } this.a.forEach((a, i) => { if (this.plays(i)) this.ask(i); }); }
  plays(i) { return !i || !this.o.solo; } // one player alone has no opponent
  level(i) { return this.o.levels[this.o.cpu[i] ? 0 : i] ?? 0; } // the computer gets the same sums as the child
  ask(i) {
    const a = this.a[i], other = this.a[1 - i].sum?.is; let s, n = 0; do s = makeSum(this.level(i)); while (n++ < 40 && (a.was.includes(write(s)) || s.is === a.sum?.is || s.is === other)); a.sum = s; a.wrong = 0; a.plan = null; a.was = [...a.was.slice(-7), write(s)]; this.tell(i);
    // Half of the stones belong to each player, so that everybody finds numbers close to their own answer among them
    const mine = this.stones.filter(q => this.owner(q) === i && q.n !== other); if (!this.stones.some(q => q.n === s.is && !q.off)) this.put(mine.sort((x, y) => (y.n === null) - (x.n === null) || rnd() - 0.5)[0], s.is);
    for (const q of mine) if (!q.off && q.n !== s.is && (q.n === null || Math.abs(q.n - s.is) > 12)) this.put(q, this.near(s.is));
    for (const q of this.stones) if (q.n === null && this.a[this.owner(q)].sum) this.put(q, this.near(this.a[this.owner(q)].sum.is));
  }
  owner(q) { return this.o.solo ? 0 : this.stones.indexOf(q) % 2; }
  near(is) { const have = this.stones.map(q => q.n); for (let k = 0; k < 60; k++) { const n = Math.max(0, is + int(-4 - (k >> 2), 4 + (k >> 2))); if (!have.includes(n)) return n; } return is + 50; }
  put(q, n) { q.n = n; q.t = 0; q.off = 0; const g = q.c.getContext('2d'); g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 192, 192); g.fillStyle = '#2a3a42'; g.font = `800 ${n > 99 ? 84 : 112}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 96, 102); if (n === 6 || n === 9 || n === 66 || n === 99) g.fillRect(66, 152, 60, 8); q.map.needsUpdate = true; }
  tell(i) { const a = this.a[i], s = a.sum; const count = s.op === 'count'; this.box[i].classList.toggle('count', count); this.box[i].firstChild.textContent = count ? fives(s.a) : write(s) + ' = ?'; this.box[i].lastChild.textContent = a.wrong > 1 || (this.level(i) === 1 && !count) ? this.hint(s) : count ? t('How many?') : ''; }
  hint(s) { if (s.op === 'count') return Array.from({ length: s.a - 1 }, (_, k) => k + 1 + ', ').join('') + '?'; if (s.op === '+' && s.is <= 20) return dots(s.a) + ' + ' + dots(s.b); if (s.op === '−' && s.a <= 20) return dots(s.is) + '○'.repeat(s.b); if (s.op === '+' || s.op === '−') { const tens = s.b - s.b % 10, part = s.op === '+' ? s.a + tens : s.a - tens; return tens && s.b % 10 ? `${s.a} ${s.op} ${tens} = ${part}, ${part} ${s.op} ${s.b % 10} = ?` : `${s.a} ${s.op} ${s.b > 10 ? '10' : Math.ceil(s.b / 2)} = ${s.op === '+' ? s.a + (s.b > 10 ? 10 : Math.ceil(s.b / 2)) : s.a - (s.b > 10 ? 10 : Math.ceil(s.b / 2))} …`; } if (s.op === '×') return Array.from({ length: s.a > s.b ? s.b : s.a }, (_, k) => Math.max(s.a, s.b) * (k + 1)).slice(0, -1).join(', ') + ', ?'; return `? ${t('×')} ${s.b} = ${s.a}`; }
  under(a) { return this.stones.find(q => !q.off && q.n !== null && Math.hypot(q.x - a.pos.x, q.z - a.pos.z) < 1.15); }
  step(dt) {
    this.a.forEach((a, i) => {
      if (!this.plays(i)) return; a.rest -= dt; const inp = this.input(i, dt); a.walk(inp, dt, 5.8, 14); fence(a, W, D); if (!inp.hit || a.rest > 0) return; const q = this.under(a); if (!q) return; a.rest = 0.35; const at = V(q.x, 1.2, q.z);
      if (q.n === a.sum.is) { this.score[i]++; this.o.hud.points(i, `${this.score[i]}/${GOAL}`); this.o.hud.pop(at.clone().setY(2.3), `${write(a.sum)} = ${a.sum.is}`, 'heal'); this.fx.burst(at, 'electric', { n: 24, speed: 4 }); this.fx.ring(at.clone().setY(0.4), COLORS[i], { r: 2 }); sfx.heal(); a.rig.play('win', { dur: 0.7 }); q.n = null; if (this.score[i] >= GOAL) return this.finish(i); this.ask(i); }
      else { a.wrong++; a.rest = 0.8; if (a.wrong === 1 && !this.o.cpu[i]) this.missed.push(`${write(a.sum)} = ${a.sum.is}`); sfx.no(); a.rig.play('hit'); const j = this.a[1 - i]; this.fx.burst(at, 'ground', { n: 16 }); if (q.n !== j.sum?.is) { q.off = 2.2; } this.tell(i); }
    }); if (!this.o.solo) bump(this.a[0], this.a[1], 0.3);
    for (const q of this.stones) if (q.off && (q.off -= dt) <= 0) { q.off = 0; this.put(q, this.near(this.a[this.owner(q)].sum.is)); }
  }
  update(dt) { this.stones.forEach(q => { q.t = Math.min(1, q.t + dt * 4); const down = q.off > 0 || q.n === null; q.y = (q.y ?? 0.2) + ((down ? -0.6 : 0.2) - (q.y ?? 0.2)) * (1 - Math.exp(-10 * dt)); q.m.position.set(q.x, q.y, q.z); q.m.scale.setScalar(0.6 + 0.4 * q.t); q.m.material.emissive.set('#000'); }); if (this.live) this.a.forEach((a, i) => { if (this.o.cpu[i]) return; const q = this.under(a); if (q) { q.m.material.emissive.set(COLORS[i]); q.m.material.emissiveIntensity = 0.8; } }); }
  title() { return this.o.solo ? t('Well done!') : null; }
  summary(w) { const again = [...new Set(this.missed)].slice(-4), who = w < 0 ? '' : t('{0} found all {1} answers.', this.o.names[w], GOAL); const n = this.missed.length, stars = this.o.solo ? `<span class="stars">${'★'.repeat(n ? (n < 4 ? 2 : 1) : 3)}${'☆'.repeat(n ? (n < 4 ? 1 : 2) : 0)}</span><br>` : ''; return stars + who + (again.length ? `<br>${t('To practise:')} <b>${again.join(' · ')}</b>` : `<br>${t('Not a single mistake!')}`); }
  think(i, dt) { // friendly: waits longer while it is ahead
    const a = this.a[i]; if (!a.plan) { const lead = this.score[i] - this.score[1 - i], bad = Math.random() < 0.15, right = this.stones.find(q => q.n === a.sum.is && !q.off), q = (bad && this.stones.filter(s => !s.off && s.n !== null)[int(0, 7)]) || right; if (!q) return {}; a.plan = { q, t: rnd(2.2, 4.2) + Math.max(0, lead) * 1.6 }; }
    if ((a.plan.t -= dt) > 0) return {}; const w = toward(a, a.plan.q.x, a.plan.q.z, 0.4); if (w.x || w.y) return { x: w.x * 0.7, y: w.y * 0.7 }; a.plan = null; return { hit: true };
  }
}
