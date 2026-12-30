// A wild Mok has been caught: it spins, goes flat and becomes the drawn page, which flutters down. The player runs there, picks it up and shows it.
import * as THREE from 'three';
import { sfx } from '../audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), step = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const W = 660, H = 640; // the page: the Mok in the size of the sketchbook picture, its name below
const AT = { flat: 1.15, fall: 2.05, land: 3.3, there: 4.0, grab: 4.5, up: 5.0, end: 6.2 }; // seconds

/** The page itself: the picture of the Mok with the lines the player has drawn. strokes: points from 0 to 1 in the picture. */
export async function pagePicture({ name, src, strokes = [] }) {
  const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fff8e6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#9ec4d877'; g.lineWidth = 2; for (let y = 50; y < H; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalAlpha = 0.88; g.drawImage(img, 0, 0, W, 540); g.globalAlpha = 1; g.strokeStyle = '#2f6fd0'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round';
  for (const s of strokes) { g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * W, p[1] * 540)); if (s.length === 1) g.lineTo(s[0][0] * W + 1, s[0][1] * 540); g.stroke(); }
  g.fillStyle = '#2a1c08'; g.textAlign = 'center'; g.font = '76px Grandstander, sans-serif'; g.fillText(name, W / 2, 604, W - 60); g.strokeStyle = '#e8d6ac'; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16); return c;
}

/** Everything follows from the time `t`, so the show can be cut short at any moment. stage.cheer() calls update. */
export class Caught {
  constructor(stage, side, picture) {
    const m = stage.m[side], spot = m.root.position.clone(), tex = new THREE.CanvasTexture(picture); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(1, H / W, 12, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.cos(p.getX(i) * Math.PI) - 0.02); geo.computeVertexNormals(); // slightly bent, like real paper
    const sheet = new THREE.Group(), front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.28 })), back = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#efe3c4', roughness: 0.95, side: THREE.BackSide })); front.castShadow = true; sheet.add(front, back); sheet.visible = false; sheet.rotation.order = 'YXZ'; stage.scene.add(sheet);
    const size = m.root.scale.x; Object.assign(this, { stage, m, spot, sheet, size, big: 1.7 * Math.max(1, size), yaw: m.root.rotation.y, t: 0, past: 0, over: false, land: V(spot.x + 0.15, 0.03, spot.z + 0.5) });
    this.ended = new Promise(r => { this.finish = r; }); m.play('aura'); stage.setShot('foe'); stage.fx.aura(spot, 'heal');
  }
  skip() { if (this.t > 0.4 && this.t < AT.end) this.t = AT.end; }
  /** What happens once, at a certain time; left out when the show is cut short. */
  once(at, f) { if (this.past < at && this.t >= at && this.t - at < 0.7) f(); }
  update(dt) {
    const { stage, m, spot, sheet, land, big } = this, f = stage.folk[0], person = f?.person; this.t += dt; const t = this.t;
    this.once(0.25, () => sfx.whoosh());
    this.once(AT.flat, () => { sfx.up(); stage.fx.burst(V(spot.x, 1.1 * this.size, spot.z), 'heart', { n: 34, speed: 3 }); stage.fx.ring(spot, '#fff3d6', { r: 2.6, life: 0.7 }); });
    this.once(AT.fall, () => sfx.whoosh()); this.once(AT.land - 0.05, () => stage.setShot('pick', true)); this.once(AT.grab, () => sfx.tap()); this.once(AT.up, () => { sfx.up(); stage.fx.burst(V(land.x, 1.9, land.z + 0.5), 'heart', { n: 16, speed: 2 }); });
    this.past = t;
    // The Mok turns faster and faster and gets as flat as paper
    const k = step(t, 0.25, AT.flat); if (t < AT.flat) { m.root.rotation.y = this.yaw + k * k * Math.PI * 4; m.root.scale.set(this.size, this.size, this.size * mix(1, 0.04, k)); } else { m.root.visible = false; sheet.visible = true; }
    // Home to the page, down to it and up again
    if (f) {
      const run = step(t, AT.fall, AT.there), home = f.home ??= person.root.position.clone(), goal = V(land.x - 0.12, 0, land.z + 0.62), r = person.root;
      if (!f.back) { r.position.set(mix(home.x, goal.x, run), 0, mix(home.z, goal.z, run)); const way = Math.atan2(goal.x - home.x, goal.z - home.z), camera = t > AT.grab ? step(t, AT.grab, AT.up) : 0; r.rotation.y = mix(way, Math.atan2(stage.pos.x - goal.x, stage.pos.z - goal.z), camera); }
      f.speed = t > AT.fall && t < AT.there ? 1 : 0; f.bend = step(t, AT.there - 0.1, AT.grab) * (1 - step(t, AT.grab, AT.up)); f.show = step(t, AT.grab + 0.1, AT.up); if (t >= AT.end) f.show = 1;
    }
    if (t < AT.grab || !f) {
      const fall = step(t, AT.fall, AT.land), swing = Math.sin((t - AT.fall) * 5.2) * (1 - fall) * step(t, AT.fall, AT.fall + 0.3), hang = Math.max(0, t - AT.flat), s = mix(big, 0.8, fall) * mix(0.75, 1, step(t, AT.flat, AT.flat + 0.25)), cam = Math.atan2(stage.pos.x - spot.x, stage.pos.z - spot.z);
      sheet.scale.setScalar(s); sheet.position.set(mix(spot.x, land.x, fall) + swing * 0.8, mix(1.25 * this.size + Math.sin(hang * 4) * 0.04, land.y, fall), mix(spot.z, land.z, fall)); if (t < AT.fall) this.turn = cam; this.turn ??= cam;
      sheet.rotation.set(-Math.PI / 2 * step(t, AT.fall, AT.fall + 0.7), mix(this.turn, -2.6, step(t, AT.land - 0.6, AT.land)) + (1 - step(t, AT.flat, AT.flat + 0.45)) * Math.PI * 1.5, swing * 0.5);
    } else this.hold(f);
    if (t >= AT.end && !this.over) { this.over = true; m.root.visible = false; m.root.scale.setScalar(this.size); if (f) { f.back = true; f.speed = f.bend = 0; person.root.position.copy(f.home); person.root.rotation.y = Math.atan2(-f.home.x, -9); } this.finish(); }
  }
  /** The page in the raised hand. */
  hold(f) { const { sheet } = this, r = f.person.root, hand = f.person.hand(), s = mix(0.8, 0.95, f.show); sheet.scale.setScalar(s); sheet.position.copy(hand); sheet.position.y += 0.4 * s * f.show; const out = 0.1 + 0.1 * (1 - f.show), wide = 0.2 * f.show; sheet.position.x += Math.cos(r.rotation.y) * wide; sheet.position.z -= Math.sin(r.rotation.y) * wide; sheet.position.x += Math.sin(r.rotation.y) * out; sheet.position.z += Math.cos(r.rotation.y) * out; sheet.rotation.set(mix(-Math.PI / 2, 0, f.show), r.rotation.y, 0); }
}
