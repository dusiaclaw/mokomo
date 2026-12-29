// Penalty shoot-out: the rules are in shootout.js, here they are shown with Moki. One shoots, the other saves, then they swap.
import { World, V, clamp, THREE, solid, COLORS } from './world.js';
import { createShootout, stepShootout, SPOT, GOAL_HALF, BAR, PERFECT_LO, PERFECT_HI } from './shootout.js';
import { sfx } from '../audio.js';
import { t } from '../i18n.js';

const LINE = -5.6, Z = d => LINE + d; // the goal line; d counts from there towards the shooter
export default class Penalty extends World {
  constructor(stage, o) {
    super(stage, o); this.fov = 40; this.scene.traverse(m => { if (m.isDirectionalLight && m.castShadow) { m.shadow.mapSize.set(2048, 2048); } });
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#3f9a45' : '#4bab50'; g.fillRect(0, i * 103, 512, 103); }
    const px = 512 / 12, line = (x, d, w, h) => g.fillRect((x + 6) * px, (d + 1.6) * (1024 / 14.4), w * px, h * 71); g.fillStyle = '#f7fbf4'; line(-6, -0.05, 12, 0.1); line(-4.6, 0, 0.1, 4); line(4.5, 0, 0.1, 4); line(-4.6, 4, 9.2, 0.1); g.beginPath(); g.arc(256, (SPOT + 1.6) * 71.1, 9, 0, 7); g.fill();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(12, 14.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 1 })); grass.position.set(0, 0.07, Z(5.6)); grass.receiveShadow = true; this.scene.add(grass);
    const white = { emissive: '#ffffff', emissiveIntensity: 0.25 }, post = (x, y, z, h, turn) => { const m = solid(new THREE.CylinderGeometry(0.08, 0.08, h, 12), '#ffffff', white); m.position.set(x, y, z); if (turn) m.rotation.z = Math.PI / 2; this.scene.add(m); };
    post(-GOAL_HALF, BAR / 2, LINE, BAR); post(GOAL_HALF, BAR / 2, LINE, BAR); post(0, BAR, LINE, GOAL_HALF * 2 + 0.16, true);
    const pts = [], net = (a, b, n, m) => { for (let i = 0; i <= n; i++) pts.push(a(i / n, 0), a(i / n, 1)); for (let i = 0; i <= m; i++) pts.push(b(0, i / m), b(1, i / m)); }, G = GOAL_HALF, back = (x, y) => V((x * 2 - 1) * G, y * BAR, LINE - 1.3 + y * 0.6), top = (x, y) => V((x * 2 - 1) * G, BAR, LINE - y * 0.7), side = s => (x, y) => V(s * G, y * BAR, LINE - x * (1.3 - y * 0.6));
    net(back, back, 24, 10); net(top, top, 24, 3); for (const s of [-1, 1]) net(side(s), side(s), 5, 10);
    this.net = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 })); this.scene.add(this.net);
    const b = document.createElement('canvas'); b.width = 256; b.height = 128; const q = b.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 256, 128); q.fillStyle = '#22262e'; for (let i = 0; i < 12; i++) { q.beginPath(); q.arc((i % 4) * 64 + (Math.floor(i / 4) % 2) * 32 + 16, 20 + Math.floor(i / 4) * 44, 12, 0, 7); q.fill(); }
    const skin = new THREE.CanvasTexture(b); skin.colorSpace = THREE.SRGBColorSpace; this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 16), new THREE.MeshStandardMaterial({ map: skin, roughness: 0.5 })); this.ball.castShadow = true; this.scene.add(this.ball);
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.27, 32), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide })); this.mark.renderOrder = 5; this.scene.add(this.mark);
    this.info = document.createElement('div'); this.info.className = 'pen'; this.info.innerHTML = [0, 1].map(i => `<div class="p${i}" style="--c:${COLORS[i]}"><b></b><div class="meter"><em></em><i></i></div></div>`).join('') + '<p class="kicks"></p>'; o.over.append(this.info);
    this.boxes = [...this.info.querySelectorAll('div[class^=p]')]; this.dots = this.info.querySelector('.kicks');
  }
  setup() { this.P = createShootout({ kicks: 5, humans: this.o.cpu.map(c => !c), difficulty: 'normal' }); this.P.phase = 'intro'; this.tell = null; this.o.hud.points(0, 0); this.o.hud.points(1, 0); this.show(); }
  /** The stick turned into the shooter's or keeper's view: both look at the same picture, so right is right for both. */
  hand(i) { if (this.o.cpu[i]) return null; const r = this.o.input.read(i); return { ax: r.x, ay: r.y, btn: r.act }; }
  step(dt) {
    const P = this.P, was = P.shooter; stepShootout(P, [this.hand(0), this.hand(1)], dt);
    for (const e of P.events) {
      if (e === 'kick') { sfx.thud(0.7); sfx.whoosh(); this.a[P.shooter].rig.play('lunge', { dist: 0.6, dur: 0.5 }); }
      if (e === 'whistle') sfx.count(true); if (e === 'perfect') sfx.up();
      if (e === 'goal') { sfx.win(); this.say(t('Goal!'), P.shooter); this.kick(0.25); this.fx.burst(V(P.ball.x, 1.2, LINE - 0.4), 'heart', { n: 30, speed: 4 }); this.netT = 0.6; }
      if (e === 'save') { sfx.hit(0.7); this.say(t('Saved!'), 1 - P.shooter); this.fx.burst(V(P.ball.x, P.ball.y, LINE + 0.3), 'brawl', { n: 22 }); this.a[1 - P.shooter].rig.hurtFlash('#ffe08a'); }
      if (e === 'post') { sfx.hit(0.4); this.say(t('Off the post!'), 1 - P.shooter); this.kick(0.2); } if (e === 'bounce') { sfx.down(); this.say(t('Missed!'), 1 - P.shooter); }
    }
    if (P.shooter !== was) this.o.hud.banner('');
    this.o.hud.points(0, P.score[0]); this.o.hud.points(1, P.score[1]); if (P.phase === 'over' && P.t > 0.3) this.finish(P.winner);
  }
  say(text, i) { this.o.hud.banner(`<span style="color:${COLORS[i]}">${text}</span>`); clearTimeout(this.sayT); this.sayT = setTimeout(() => this.live && this.o.hud.banner(''), 1500); }
  close() { clearTimeout(this.sayT); }
  show() {
    const P = this.P; if (!P) return; const s = this.a[P.shooter], k = this.a[1 - P.shooter], kp = P.kp, sp = s.rig.pose, q = k.rig.pose;
    if (this.last !== P.turn) { this.last = P.turn; for (const a of this.a) { a.rig.act = null; } s.place(0, 0.07, 0, Math.PI); k.place(0, 0.07, 0, 0); }
    s.pos.set(P.st.x, 0.07, Z(P.st.d)); s.face = Math.PI; s.moving = P.st.pose === 'run' ? 1 : 0; const joy = p => (p === 'celebrate' ? Math.abs(Math.sin(this.t * 7)) * 0.5 : 0);
    sp.y = joy(P.st.pose); sp.lift = P.st.pose === 'celebrate' ? 1 : 0; sp.nod = P.st.pose === 'sad' ? 0.5 : 0; s.rig.mood = P.st.pose === 'celebrate' ? 'win' : P.st.pose === 'sad' ? 'hit' : null; if (P.st.pose === 'celebrate') s.face = 0;
    let x = kp.x, y = 0, roll = 0; if (kp.pose === 'dive') { const u = Math.min(1, kp.dt / kp.full), down = clamp((kp.dt - kp.full - 0.1) / 0.3, 0, 1); x += kp.dir * (kp.reach - 0.55) * u; y = (kp.dy - 0.55) * Math.sin(u * Math.PI / 2) * (1 - down) + 0.25 * down; roll = -kp.dir * 1.25 * u; } else if (kp.pose === 'jump') y = Math.sin(clamp(kp.dt / 0.9, 0, 1) * Math.PI) * 0.7;
    k.pos.set(x, 0.07, LINE + 0.15); k.face = 0; k.moving = 0; q.rz = roll; q.y = Math.max(0, y) + joy(kp.pose); q.lift = kp.pose === 'ready' ? 0.25 + Math.sin(this.t * 5) * 0.1 : 1; q.sy = kp.charging ? 1 - kp.charge * 0.22 : 1; k.rig.mood = kp.pose === 'celebrate' ? 'win' : kp.pose === 'sad' ? 'hit' : kp.pose === 'ready' ? null : 'lunge';
    this.ball.position.set(P.ball.x, P.ball.y + 0.13, Z(P.ball.d)); this.ball.rotation.set(-P.ball.spin * 0.5, 0, P.ball.spin * 0.2);
    // The aim is only seen until the shooter starts to charge, so the keeper has to guess
    this.mark.visible = P.phase === 'aim' && !P.charging && !this.o.cpu[P.shooter]; this.mark.position.set(P.aim.x, P.aim.y, LINE + 0.05); this.mark.material.color.set(COLORS[P.shooter]); this.mark.scale.setScalar(1 + Math.sin(this.t * 8) * 0.1);
    this.boxes.forEach((b, i) => { const shoot = P.shooter === i, v = shoot ? P.power : kp.charging ? kp.charge : 0; const text = shoot ? t('Shoot') : t('Save'); if (b.firstChild.textContent !== text) b.firstChild.textContent = text; b.querySelector('i').style.width = v * 100 + '%'; const e = b.querySelector('em'); e.style.left = (shoot ? 55 : PERFECT_LO * 100) + '%'; e.style.width = (shoot ? 22 : (PERFECT_HI - PERFECT_LO) * 100) + '%'; });
    const text = P.log.map((l, i) => `<span style="color:${COLORS[i]}">${Array.from({ length: Math.max(5, l.length) }, (_, n) => (n < l.length ? (l[n] ? '●' : '✕') : '○')).join(' ')}</span>`).join(''); if (this.tell !== text) { this.tell = text; this.dots.innerHTML = text; }
    if (this.netT > 0) { this.netT -= 0.016; this.net.position.z = -Math.sin(this.netT * 12) * 0.12 * this.netT; }
  }
  update() { this.show(); }
  views(w, h) {
    const c = this.cam; c.fov = this.fov; c.aspect = w / h; const wide = Math.min(1, c.aspect / 1.35), z = Z(SPOT) + 7.6 / wide; c.position.set(Math.sin(this.t * 0.3) * 0.25, 3.7, Math.min(z, 13.5)); if (this.shake > 0.004) { c.position.x += (Math.random() - 0.5) * this.shake; this.shake *= 0.9; } c.lookAt(0, 0.75, LINE + 4); return [{ cam: c, x: 0, y: 0, w, h }];
  }
}
