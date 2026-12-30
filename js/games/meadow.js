// What the math games share: a sunny meadow, the question (quiz.js), and what is remembered for the end: mistakes and stars. One player; the second Mok is a friend.
import { World, V, THREE, solid } from './world.js';
import { Quiz } from './quiz.js';
import { write, newSum, same } from './sums.js';
import { AIR } from '../air.js';
import { t } from '../i18n.js';

/** A sign that always faces the player. say(text, colour) changes it. */
export function makeSign(wide = 2.1, high = 0.95) {
  const c = document.createElement('canvas'); c.width = 384; c.height = Math.round(384 * high / wide); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.scale.set(wide, high, 1); s.renderOrder = 6;
  s.say = (text, paper = '#fff3d6', ink = '#2a1c08') => { const g = c.getContext('2d'), h = c.height; g.clearRect(0, 0, 384, h); g.fillStyle = paper; g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.roundRect(8, 8, 368, h - 16, 34); g.fill(); g.stroke(); g.fillStyle = ink; let size = h * 0.62; do g.font = `800 ${size}px Alegreya, sans-serif`; while (g.measureText(text).width > 330 && (size -= 4) > 20); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, h * 0.54); map.needsUpdate = true; return s; };
  return s;
}
export class Meadow extends World {
  get size() { return 1.5; }
  constructor(stage, o, { trees = [], wide = 24 } = {}) {
    super(stage, o); const s = this.scene, air = AIR.jaslo; s.background = new THREE.Color('#a9d8ea'); s.fog = new THREE.Fog('#bfe3ea', 40, 110);
    s.add(new THREE.HemisphereLight('#ffffff', air.ground, 2)); const sun = this.sun = new THREE.DirectionalLight('#fff1cf', 2.7); sun.position.set(-7, 16, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -wide / 2, right: wide / 2, top: wide / 2, bottom: -wide / 2, near: 1, far: 60 }); s.add(sun, sun.target);
    const grass = solid(new THREE.CircleGeometry(150, 40).rotateX(-Math.PI / 2), '#7fb858'); grass.position.y = -0.02; grass.castShadow = false; s.add(grass);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), trees.length * 3), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 7), new THREE.MeshStandardMaterial({ color: '#8a5f3c', roughness: 1 }), trees.length), m = new THREE.Matrix4(), c = new THREE.Color();
    trees.forEach(([x, z, k = 1], i) => { trunk.setMatrixAt(i, m.makeTranslation(x, 0.7, z)); for (let n = 0; n < 3; n++) { const r = k * (1.35 - n * 0.28); m.makeScale(r, r * 0.9, r).setPosition(x + Math.sin(i * 7 + n * 2) * 0.35, 1.8 * k + n * 0.85, z + Math.cos(i * 5 + n) * 0.3); crown.setMatrixAt(i * 3 + n, m); crown.setColorAt(i * 3 + n, c.set(['#4f9a4a', '#62ad4c', '#3f8a50'][(i + n) % 3])); } }); crown.castShadow = trunk.castShadow = true; crown.frustumCulled = trunk.frustumCulled = false; s.add(crown, trunk);
    this.quiz = new Quiz({ over: o.over, prefs: o.prefs, store: o.store, calm: stage.reduced.matches, auto: o.cpu[0] }); this.missed = []; this.stand = new THREE.Group(); s.add(this.stand);
  }
  /** Before a round: everything of the last one goes. */
  clean() { this.quiz.close(); this.missed = []; this.solved = 0; for (const o of [...this.stand.children]) { this.stand.remove(o); o.traverse(q => { q.geometry?.dispose(); [].concat(q.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); }); } this.a[1].ring.visible = false; this.a[1].ring.material.opacity = 0; }
  noFriend() { const f = this.a[1]; f.place(0, -30, 0); f.rig.root.visible = false; }
  /** A sum that is not in the list yet. */
  fresh(make, not) { let s, n = 0; do s = make(); while (n++ < 60 && not.some(q => same(q, s))); return s; }
  sums(topic, n) { const out = []; while (out.length < n) out.push(this.fresh(() => newSum(topic), out)); return out; }
  mistake(s) { const w = `${write(s)} = ${s.is}`; if (!this.missed.includes(w)) this.missed.push(w); this.a[0].rig.play('hit'); }
  cheer(at, text) { this.o.hud.pop(at.clone().setY(at.y + 2.3), text, 'heal'); this.fx.burst(at.clone().setY(at.y + 1), 'electric', { n: 26, speed: 4 }); this.fx.ring(at.clone().setY(at.y + 0.1), '#ffd35c', { r: 2 }); this.a[0].rig.play('win', { dur: 0.8 }); }
  press(i, name) { this.quiz.press(name); }
  title() { return t('Well done!'); }
  summary() { const n = this.missed.length, stars = n ? (n < 3 ? 2 : 1) : 3, more = this.found?.(); return `<span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span><br>${more ? more + '<br>' : ''}${n ? `${t('To practise:')} <b>${this.missed.slice(-4).join(' · ')}</b>` : t('Not a single mistake!')}`; }
  close() { this.quiz.close(); }
}
