// The go-karts of Moki Kart: a painted body in the colour of the player, trim in the colour of the Mok's type, engine, exhausts, wheels that turn and steer.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/utils/BufferGeometryUtils.js';
import { sculpt, stick, egg, melt, carve, wedge, makeFlame } from '../models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const DARK = '#23272f', STEEL = '#c9d0da', CREAM = '#fff8ea';
/** One colour for a whole shape, ready to be merged with others. */
const dye = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const pipe = (pts, r, n = 20) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, 10);
const box = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const both = f => [-1, 1].flatMap(f);

/** A small painted sky that shines back from paint and chrome. */
function shine() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 128);
  [[0, '#ffffff'], [0.3, '#cfe4f5'], [0.49, '#f4f8fb'], [0.52, '#77808c'], [1, '#3a404a']].forEach(([a, b]) => k.addColorStop(a, b)); g.fillStyle = k; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffffff'; for (const x of [20, 120, 200]) g.fillRect(x, 14, 34, 26);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Glossy paint with crisp stripes. The pattern is worked out for every pixel: it answers with c, starting from the colours paint, trim and cream; p is the place on the kart. */
function livery(env, paint, trim, pattern) {
  const m = new THREE.MeshPhysicalMaterial({ color: paint, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.4 });
  m.onBeforeCompile = q => {
    q.uniforms.trim = { value: new THREE.Color(trim) }; q.uniforms.cream = { value: new THREE.Color(CREAM) };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; uniform vec3 trim, cream;\nfloat edge(float v) { float w = fwidth(v) + 1e-5; return smoothstep(-w, w, v); }').replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vSpot, c = diffuseColor.rgb; ${pattern} diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => pattern; return m;
}
function plate(number, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill(); g.fillStyle = CREAM; g.beginPath(); g.arc(64, 64, 53, 0, 7); g.fill();
  g.fillStyle = DARK; g.font = '900 88px Grandstander, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(number, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** r = radius, w = width; the axle lies along x and the pretty side looks outwards (s = -1 or 1). */
function wheel(r, w, s, trim, mats) {
  const g = new THREE.Group(), h = w / 2, turn = geo => geo.rotateZ(-PI / 2 * s);
  const P = [[0.6, 0.72], [0.66, 0.96], [0.8, 1], [0.93, 0.93], [0.99, 0.72], [1, 0.3], [1, 0], [1, -0.3], [0.99, -0.72], [0.93, -0.93], [0.8, -1], [0.6, -0.9]].reverse().map(([a, b]) => new THREE.Vector2(a * r, b * h));
  const lugs = []; for (let i = 0; i < 22; i++) for (const k of [-1, 1]) lugs.push(dye(new THREE.BoxGeometry(w * 0.4, r * 0.05, r * 0.11).rotateY(k * 0.45).translate(k * w * 0.22, r * 1.005, 0).rotateX((i + (k > 0 ? 0.5 : 0)) / 22 * PI * 2), '#343a45'));
  g.add(new THREE.Mesh(mergeGeometries([dye(turn(new THREE.LatheGeometry(P, 36)), '#1b1e25'), ...lugs]), mats.dull));
  const metal = [dye(turn(new THREE.TorusGeometry(r * 0.6, r * 0.05, 8, 32).rotateX(PI / 2).translate(0, h * 0.82, 0)), STEEL), dye(turn(new THREE.CylinderGeometry(r * 0.17, r * 0.2, w * 0.3, 16).translate(0, h * 0.72, 0)), trim), dye(turn(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.1, 28).translate(0, h * 0.2, 0)), '#474e5a')];
  for (let i = 0; i < 5; i++) metal.push(dye(new THREE.BoxGeometry(w * 0.13, r * 0.5, r * 0.17).translate(s * h * 0.68, r * 0.36, 0).rotateX(i / 5 * PI * 2), STEEL));
  g.add(new THREE.Mesh(mergeGeometries(metal), mats.metal), new THREE.Mesh(turn(new THREE.TorusGeometry(r * 0.76, r * 0.035, 6, 36).rotateX(PI / 2).translate(0, h * 1.0, 0)), mats.trim));
  return g;
}

export class GoKart {
  /** color: the player's, trim: the Mok's type, number: what is on the plate. */
  constructor(scene, tone, trim, number) {
    const color = '#' + new THREE.Color(tone).offsetHSL(0, 0.1, -0.13).getHexString();
    const root = this.root = new THREE.Group(), body = this.body = new THREE.Group(); root.add(body); scene.add(root);
    const env = this.env = shine(), M = o => new THREE.MeshStandardMaterial({ envMap: env, ...o });
    const mats = { paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.4 }), metal: M({ vertexColors: true, metalness: 0.75, roughness: 0.25, envMapIntensity: 1 }), dull: M({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.3 }), trim: M({ color: trim, roughness: 0.4, envMapIntensity: 0.4 }), dark: M({ color: '#15181e', roughness: 0.9, envMapIntensity: 0.1 }) };
    const deep = '#' + new THREE.Color(color).multiplyScalar(0.62).getHexString(), put = (geo, mat, home = body) => { const m = new THREE.Mesh(geo, mat); home.add(m); return m; };
    // Bodywork: bumper around the front, nose rising to the steering wheel, a pod on each side, a tail over the engine
    const front = melt(0.14, stick([-0.66, 0.27, 1.0], 0.13, [-0.4, 0.27, 1.3], 0.15), stick([-0.4, 0.27, 1.3], 0.15, [0.4, 0.27, 1.3], 0.15), stick([0.4, 0.27, 1.3], 0.15, [0.66, 0.27, 1.0], 0.13), egg([0, 0.36, 1.12], [0.34, 0.2, 0.42]), stick([0, 0.42, 1.1], 0.2, [0, 0.74, 0.62], 0.13));
    put(sculpt(front, 0.036, () => color), livery(env, color, trim, 'float top = edge(p.y - 0.33); c = mix(c, trim, top * edge(0.17 - abs(p.x))); c = mix(c, cream, top * edge(0.12 - abs(p.x))); c = mix(c, cream, edge(0.215 - p.y)); c = mix(c, trim, edge(0.19 - p.y));'));
    const side = livery(env, color, trim, 'float d = p.y - 0.34 - p.z * 0.16; c = mix(c, cream, edge(0.055 - abs(d))); c = mix(c, trim, edge(0.032 - abs(d))); c = mix(c, trim, edge(0.225 - p.y));');
    for (const s of [-1, 1]) { put(sculpt(melt(0.1, wedge([s * 0.68, 0.36, 0.02], [0.2, 0.15], [0.5, 0.36], 0.17, 0.09), stick([s * 0.71, 0.33, -0.22], 0.16, [s * 0.69, 0.31, 0.38], 0.12)), 0.04, () => color), side);
      put(new THREE.CylinderGeometry(0.075, 0.06, 0.03, 20).rotateX(PI / 2), mats.dark).position.set(s * 0.69, 0.33, 0.51); put(new THREE.TorusGeometry(0.075, 0.016, 8, 22), mats.trim).position.set(s * 0.69, 0.33, 0.52); }
    // Seat: a shell with a padded edge
    const seat = carve(0.06, melt(0.1, wedge([0, 0.62, -0.5], [0.44, 0.36], [0.17, 0.12], 0.36, 0.11), wedge([0, 0.36, -0.22], [0.44, 0.42], [0.36, 0.34], 0.12, 0.08)), (() => { const e = egg([0, 0.78, -0.18], [0.35, 0.44, 0.38]); return (x, y, z) => -e(x, y, z); })());
    put(sculpt(seat, 0.036, (x, y, z) => (z < -0.58 && Math.abs(x) < 0.05 ? trim : y > 0.88 ? color : DARK)), mats.dull);
    // Rear wing on two struts, with end plates
    const wing = [dye(box(1.46, 0.05, 0.34, 0, 1.12, -1.2, 0.2), color), dye(box(1.46, 0.052, 0.07, 0, 1.156, -1.36, 0.2), CREAM), dye(box(1.46, 0.05, 0.1, 0, 1.215, -1.4, 1.0), trim), ...both(s => [dye(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 28).scale(1.25, 1, 0.8).rotateZ(PI / 2).translate(s * 0.74, 1.12, -1.23), deep), dye(new THREE.CylinderGeometry(0.13, 0.13, 0.062, 24).scale(1.25, 1, 0.8).rotateZ(PI / 2).translate(s * 0.74, 1.12, -1.23), trim)])];
    put(mergeGeometries(wing), mats.paint);
    // Frame, engine, exhausts
    const metal = [
      ...both(s => [dye(pipe([[s * 0.44, 0.2, 1.1], [s * 0.5, 0.17, 0.5], [s * 0.5, 0.17, -0.5], [s * 0.42, 0.2, -1.1]], 0.04), STEEL), dye(pipe([[s * 0.36, 0.42, -0.98], [s * 0.38, 0.8, -1.1], [s * 0.38, 1.1, -1.18]], 0.032, 10), STEEL),
        dye(pipe([[s * 0.16, 0.55, -0.85], [s * 0.34, 0.6, -1.0], [s * 0.36, 0.5, -1.2], [s * 0.36, 0.54, -1.46]], 0.062, 24), STEEL), dye(new THREE.CylinderGeometry(0.115, 0.075, 0.2, 20, 1, true).rotateX(-PI / 2).translate(s * 0.36, 0.55, -1.52), '#f2c14e'), dye(new THREE.TorusGeometry(0.115, 0.018, 8, 22).translate(s * 0.36, 0.55, -1.62), '#f2c14e')]),
      dye(pipe([[-0.74, 0.3, -1.22], [-0.6, 0.28, -1.42], [0, 0.28, -1.47], [0.6, 0.28, -1.42], [0.74, 0.3, -1.22]], 0.055, 30), STEEL),
      dye(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 10).rotateZ(PI / 2).translate(0, 0.42, -0.86), '#8b93a0'), dye(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 10).rotateZ(PI / 2).translate(0, 0.33, 0.84), '#8b93a0'),
      dye(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 20).translate(0, 0.98, -0.88), STEEL), dye(pipe([[0, 0.55, 0.75], [0, 0.76, 0.58], [0, 0.88, 0.46]], 0.03, 8), STEEL)];
    for (let i = 0; i < 5; i++) metal.push(dye(box(0.42 - (i % 2) * 0.05, 0.035, 0.32, 0, 0.62 + i * 0.062, -0.88), i % 2 ? '#8b93a0' : STEEL));
    put(mergeGeometries(metal), mats.metal);
    put(mergeGeometries([dye(box(0.96, 0.06, 2.1, 0, 0.17, 0), DARK), dye(box(0.46, 0.34, 0.4, 0, 0.42, -0.9), '#3a414d'), ...both(s => [dye(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16).rotateX(PI / 2).translate(s * 0.36, 0.55, -1.56), '#120d0c')])]), mats.dull);
    // Lights and number plates
    const lamp = new THREE.SphereGeometry(0.075, 18, 12); for (const s of [-1, 1]) { const m = put(lamp, new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#ffe9a0', emissiveIntensity: 0.7, roughness: 0.2 })); m.position.set(s * 0.44, 0.36, 1.41); m.scale.set(1.25, 1.1, 0.8); }
    this.stop = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2014', emissiveIntensity: 0.5, roughness: 0.3 }); for (const s of [-1, 1]) { const m = put(lamp, this.stop); m.position.set(s * 0.62, 0.36, -1.4); m.scale.set(1.2, 1, 0.6); }
    const sign = new THREE.MeshStandardMaterial({ map: plate(number, deep), roughness: 0.45 }); const back = put(new THREE.CircleGeometry(0.19, 32), sign); back.rotation.y = PI; back.position.set(0, 0.52, -1.525); put(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 32).rotateX(PI / 2), mats.trim).position.set(0, 0.52, -1.505);
    const nose = put(new THREE.CircleGeometry(0.17, 32), sign); nose.position.set(0, 0.752, 1.012); nose.rotation.x = -0.96; const rim = put(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 32).rotateX(PI / 2), mats.trim); rim.position.set(0, 0.733, 0.999); rim.rotation.x = -0.96;
    // Steering wheel
    const column = new THREE.Group(); column.position.set(0, 0.9, 0.44); column.rotation.x = 0.75; body.add(column); const hold = this.hold = new THREE.Group(); column.add(hold);
    put(mergeGeometries([dye(new THREE.TorusGeometry(0.19, 0.03, 10, 30), DARK), ...[0, 2.09, 4.19].map(a => dye(new THREE.BoxGeometry(0.035, 0.19, 0.02).translate(0, -0.095, 0).rotateZ(a), STEEL))]), mats.metal, hold); put(new THREE.SphereGeometry(0.05, 14, 10).scale(1, 1, 0.5), mats.trim, hold);
    // A little flag on a bending rod
    const rod = this.rod = new THREE.Group(); rod.position.set(-0.56, 0.4, -1.05); body.add(rod); put(new THREE.CylinderGeometry(0.009, 0.016, 1.35, 6).translate(0, 0.675, 0), mats.trim, rod);
    this.flag = put(new THREE.PlaneGeometry(0.46, 0.28, 8, 1).translate(0.23, 0, 0).rotateY(PI / 2), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 }), rod); this.flag.position.y = 1.2; const fp = this.flag.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) * (1 + fp.getZ(i) / 0.5)); this.still = fp.array.slice();
    // Wheels: small ones in front that steer, wide ones at the back
    this.wheels = [[-0.8, 0.84, 0.29, 0.26], [0.8, 0.84, 0.29, 0.26], [-0.8, -0.86, 0.37, 0.4], [0.8, -0.86, 0.37, 0.4]].map(([x, z, r, w]) => { const m = wheel(r, w, Math.sign(x), trim, mats); m.position.set(x, r, z); m.r = r; root.add(m); return m; });
    this.fire = [-1, 1].map(s => { const f = makeFlame(0.13, 0.9), h = new THREE.Group(); h.position.set(s * 0.36, 0.55, -1.6); h.rotation.x = -PI / 2; h.add(f); body.add(h); h.visible = false; h.tick = f.tick; return h; });
    this.roll = this.steer = this.power = this.hop = 0;
  }
  /** Everything that moves. rough: 1 on grass. */
  drive({ speed = 0, slide = 0, boost = 0, brake = false, rough = 0 }, t, dt) {
    const soft = k => 1 - Math.exp(-k * dt); this.roll += speed * dt; this.steer += (slide - this.steer) * soft(12); this.power += ((boost > 0 ? 1 : 0) - this.power) * soft(9); this.hop += (rough - this.hop) * soft(8);
    const v = Math.min(1, speed / 17), s = this.steer; this.wheels.forEach((w, i) => w.rotation.set(this.roll / w.r, i < 2 ? -s * 0.42 : 0, 0, 'YXZ'));
    this.hold.rotation.z = s * 1.1; const b = this.body; b.position.y = (Math.sin(t * 43) * 0.006 + Math.sin(t * 27) * 0.035 * this.hop) * (0.4 + v); b.rotation.set(-this.power * 0.055, 0, s * 0.055 * v + Math.sin(t * 19) * 0.02 * this.hop * v);
    this.stop.emissiveIntensity = brake ? 2.6 : 0.5; this.fire.forEach((f, i) => { f.visible = this.power > 0.05; f.scale.setScalar(Math.max(0.01, this.power) * (1 + Math.sin(t * 50 + i) * 0.12)); f.tick(t * 2); });
    this.rod.rotation.set(-0.12 - v * 0.22 + Math.sin(t * 9) * 0.03, 0, -s * 0.12); const p = this.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = -this.still[i * 3 + 2] / 0.46, a = Math.abs(u); p.setX(i, Math.sin(t * (6 + v * 9) - a * 5) * 0.07 * a); p.setZ(i, -Math.abs(this.still[i * 3 + 2])); } p.needsUpdate = true;
  }
  dispose() { this.env.dispose(); }
}
