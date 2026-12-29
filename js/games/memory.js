// Moki Memory: walk over the cards, turn two of them, and find the pairs. Whoever finds a pair goes on.
import { World, V, rnd, THREE, toward, solid, COLORS } from './world.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const COLS = 5, ROWS = 4, GX = 2.15, GZ = 2.2, Y = 0.3, EXTRA = ['🍓', '⭐', '🌈', '🚀', '🎈', '🍦', '🌵', '🐚', '🔔', '🍄'];
/** The part of a picture that is not empty: x, y, width, height. */
function inked(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let l = c.width, r = 0, o = c.height, u = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); o = Math.min(o, y); u = Math.max(u, y); } return r > l ? [l, o, r - l + 1, u - o + 1] : [0, 0, c.width, c.height];
}
export default class Memory extends World {
  constructor(stage, o) {
    super(stage, o); this.eye.set(0, 13, 7); this.aim.set(0, 0, 0.3); this.radius = 6.9; this.size2 = 0.7; const ids = [...o.pool].sort(() => rnd() - 0.5).slice(0, 10), faces = [...ids.map(id => ({ id })), ...EXTRA.map(e => ({ e }))].slice(0, 10);
    this.faces = faces.map(f => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff6e0'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#f3b04b'; g.lineWidth = 14; g.strokeRect(7, 7, 242, 242); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      if (f.e) { g.font = '150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.e, 128, 138); } else { const im = new Image(); im.onload = () => { const [x, y, w, h] = inked(im), k = Math.min(218 / w, 218 / h); g.drawImage(im, x, y, w, h, 128 - w * k / 2, 128 - h * k / 2, w * k, h * k); map.needsUpdate = true; }; im.src = o.thumbs?.[f.id] || ''; } return map; });
    const b = document.createElement('canvas'); b.width = b.height = 128; const g = b.getContext('2d'); g.fillStyle = '#7a4fb5'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c9a5f0'; g.lineWidth = 7; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#ffd76a'; g.font = '800 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70); this.back = new THREE.CanvasTexture(b); this.back.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshStandardMaterial({ color: '#5d3a8f' }); this.cards = Array.from({ length: 20 }, (_, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.75), [side, side, new THREE.MeshStandardMaterial({ map: this.back, roughness: 0.8 }), new THREE.MeshStandardMaterial({ roughness: 0.8 }), side, side]); m.castShadow = m.receiveShadow = true; this.scene.add(m); return { m, x: (k % COLS - 2) * GX, z: (Math.floor(k / COLS) - 1.5) * GZ, k }; });
    this.mark = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.14, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95, depthWrite: false })); this.mark.scale.setScalar(1.18); this.scene.add(this.mark);
  }
  setup() {
    const deck = [...Array(10).keys(), ...Array(10).keys()]; for (let i = 19; i; i--) { const j = Math.floor(rnd(i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } this.cards.forEach((c, k) => { Object.assign(c, { face: deck[k], open: false, gone: 0, turn: 0 }); c.m.visible = true; c.m.scale.setScalar(1); const f = c.m.material[3]; f.map = this.faces[deck[k]]; f.needsUpdate = true; });
    this.score = [0, 0]; this.who = Math.random() < 0.5 ? 0 : 1; this.open = []; this.wait = 0; this.known = new Map(); this.a.forEach((a, i) => { a.place(i ? 6.2 : -6.2, 0.3, 3.6, i ? -0.6 : 0.6); a.rig.root.scale.setScalar(a.scale * this.size2); a.plan = a.back = null; this.o.hud.points(i, 0); });
  }
  begin() { this.turnOf(this.who); }
  turnOf(i) { this.who = i; this.a.forEach(a => { a.back = null; }); this.a[i].plan = null; this.told = 1.3; this.o.hud.banner(`<span style="color:${COLORS[i]}">${t('{0}, your turn!', this.o.names[i])}</span>`); }
  step(dt) {
    if (this.told > 0 && (this.told -= dt) <= 0) this.o.hud.banner('');
    this.a.forEach((a, i) => { if (i === this.who && this.wait <= 0) { const inp = this.input(i, dt); a.walk(inp, dt, 6.4, 14); if (inp.x || inp.y) a.back = null; a.pos.x = Math.max(-5.2, Math.min(5.2, a.pos.x)); a.pos.z = Math.max(-4.2, Math.min(4.2, a.pos.z)); if (inp.hit) this.flip(this.under(a)); } else if (i !== this.who) { a.walk(toward(a, i ? 6.6 : -6.6, 3.4, 0.2), dt, 7); if (Math.abs(a.pos.x) > 6.2) a.face = i ? -0.8 : 0.8; } else a.moving = 0; });
    const me = this.a[this.who]; if (me.back != null) { me.pos.z += (me.back - me.pos.z) * (1 - Math.exp(-12 * dt)); me.face = 0; }
    if (this.wait > 0 && (this.wait -= dt) <= 0) { const [p, q] = this.open; this.open = []; if (p.face === q.face) { p.gone = q.gone = 0.01; this.known.delete(p.k); this.known.delete(q.k); if (this.cards.every(c => c.gone)) return this.finish(this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1); this.a[this.who].plan = null; } else { p.open = q.open = false; sfx.tap(); this.turnOf(1 - this.who); } }
  }
  under(a) { return this.cards.find(c => !c.gone && Math.abs(c.x - a.pos.x) < GX / 2 && Math.abs(c.z - a.pos.z) < GZ / 2); }
  flip(c) { if (!c || c.open || this.open.length > 1) return; c.open = true; this.open.push(c); this.a[this.who].back = c.z - 1.02; // steps behind the card, so that everybody can see it
    this.known.set(c.k, c.face); sfx.count(this.open.length > 1); if (this.open.length === 2) { this.wait = 1.15; const [p, q] = this.open; if (p.face === q.face) { const i = this.who; this.score[i]++; this.o.hud.points(i, this.score[i]); sfx.heal(); this.a[i].rig.play('win'); this.o.hud.pop(V((p.x + q.x) / 2, 1.5, (p.z + q.z) / 2), t('A pair!'), 'heal'); for (const x of [p, q]) this.fx.burst(V(x.x, 0.8, x.z), 'electric', { n: 14 }); } } }
  update(dt) {
    this.cards.forEach(c => { c.turn += ((c.open ? 1 : 0) - c.turn) * (1 - Math.exp(-9 * dt)); c.m.rotation.x = c.turn * Math.PI; c.m.position.set(c.x, 0.16 + Math.sin(c.turn * Math.PI) * 0.9, c.z); if (c.gone) { c.gone += dt; const s = Math.max(0.001, 1 - c.gone * 3); c.m.scale.setScalar(s); c.m.visible = s > 0.01; } });
    const c = this.live && this.under(this.a[this.who]); this.mark.visible = !!c; if (c) { this.mark.position.set(c.x, 0.29, c.z); this.mark.material.color.set(COLORS[this.who]); } this.a.forEach((a, i) => { a.ring.material.opacity = i === this.who ? 0.9 : 0.25; });
  }
  think(i, dt) {
    const a = this.a[i]; let p = a.plan; if (!p) { const left = this.cards.filter(c => !c.gone && !c.open), mem = c => this.known.has(c.k) && Math.random() < 0.55, one = this.open[0]; let c; if (one) c = left.find(x => x.face === one.face && mem(x)); else { const k = left.filter(mem); c = k.find(x => k.some(y => y !== x && y.face === x.face)); } const fresh = left.filter(x => !this.known.has(x.k)), list = fresh.length ? fresh : left; c ??= list[Math.floor(rnd(list.length))]; p = a.plan = { c, t: rnd(0.35, 0.9) }; }
    const w = toward(a, p.c.x, p.c.z, 0.25); if (w.x || w.y) return { x: w.x * 0.75, y: w.y * 0.75 }; if ((p.t -= dt) < 0) { a.plan = null; return { hit: true }; } return {};
  }
}
