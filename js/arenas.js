// Shared tools for the battle arenas, and the first arena. Each builder fills a scene and returns { update(t) }.
// The other arenas are in stadiums.js and places.js; names are in data.js, songs in audio.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rough, makeFlame } from './models.js';

const { PI } = Math;
const textures = new THREE.TextureLoader();
export function picture(file) { // mirrored repeats hide the seams
  const t = textures.load(new URL('../img/' + file, import.meta.url).href);
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Collects many coloured shapes into one mesh, which keeps phones fast. */
export class Pile {
  constructor() { this.parts = []; }
  add(geo, color, [x = 0, y = 0, z = 0], [rx = 0, ry = 0, rz = 0] = [], [sx, sy, sz] = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const base = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const k = 0.9 + Math.random() * 0.2; // each face a slightly different shade
      for (let v = 0; v < 3; v++) col.set([base.r * k, base.g * k, base.b * k], (i + v) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Lay the stone picture on each face from its flattest side
    g.computeVertexNormals();
    const p = g.attributes.position, m = g.attributes.normal, uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const X = Math.abs(m.getX(i)), Y = Math.abs(m.getY(i)), Z = Math.abs(m.getZ(i));
      uv[i * 2] = (X > Y && X > Z ? p.getZ(i) : p.getX(i)) / 3.4; uv[i * 2 + 1] = (Y >= X && Y >= Z ? p.getZ(i) : p.getY(i)) / 3.4;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.parts.push(g);
  }
  mesh(map, material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, map })) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), material);
    m.castShadow = m.receiveShadow = true;
    this.parts.forEach(p => p.dispose());
    return m;
  }
}

/** Ring of invented glyphs, drawn as glowing strokes on a transparent texture. */
export function runeTexture(color = '#ffb545', size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), u = size / 1024;
  g.translate(size / 2, size / 2); g.scale(u, u);
  g.strokeStyle = color; g.lineCap = 'round'; g.shadowColor = color; g.shadowBlur = 16;
  const circle = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, PI * 2); g.stroke(); };
  circle(490, 7); circle(372, 5); circle(120, 5);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 24; i++) {
    g.save(); g.rotate(i / 24 * PI * 2); g.translate(0, -431); g.lineWidth = 7;
    const pts = [[-18, -30], [18, -30], [0, 0], [-18, 30], [18, 30], [0, -34], [0, 34]];
    g.beginPath(); g.moveTo(0, -32); g.lineTo(0, 32);
    for (let k = 0; k < 2; k++) { const a = pts[Math.floor(rnd() * 5)], b = pts[Math.floor(rnd() * 7)]; g.moveTo(...a); g.lineTo(...b); }
    g.stroke(); g.restore();
  }
  g.lineWidth = 5;
  for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * PI * 2); g.beginPath(); g.moveTo(0, -120); g.lineTo(0, -372); g.moveTo(-40, -250); g.lineTo(0, -290); g.lineTo(40, -250); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function ruins(scene) {
  scene.fog = new THREE.Fog('#e3b492', 18, 72);

  // Sky: warm at the horizon, deep blue-green overhead
  const sky = new THREE.SphereGeometry(95, 24, 16), p = sky.attributes.position, col = [];
  const stops = [[-0.2, '#d98a5c'], [0.02, '#f2a765'], [0.14, '#e07f5b'], [0.34, '#8f5a66'], [0.62, '#3c4a63'], [1, '#1c3046']].map(([y, c]) => [y, new THREE.Color(c)]);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 95; let k = 1;
    while (k < stops.length - 1 && y > stops[k][0]) k++;
    const [y0, a] = stops[k - 1], [y1, b] = stops[k];
    col.push(...a.clone().lerp(b, Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))).toArray());
  }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  // Painted valley all the way round: four mirrored copies, horizon at eye level
  const view = picture('sky.webp'); view.repeat.set(4, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 80, 48, 1, true), new THREE.MeshBasicMaterial({ map: view, side: THREE.BackSide, fog: false, depthWrite: false }));
  wall.position.y = 14; scene.add(wall);

  scene.add(new THREE.HemisphereLight('#ffdcb8', '#7a6a66', 2));
  const sun = new THREE.DirectionalLight('#ffd09a', 2.7);
  sun.position.set(-9, 11, -7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#9dbbd2', 1.5); fill.position.set(6, 7, 10); scene.add(fill);

  const stone = ['#b79a78', '#a88b6b', '#c6aa86', '#97805f'], pick = i => stone[i % stone.length], pile = new Pile();
  // Sand
  const sand = rough(new THREE.CircleGeometry(80, 40), 0.03);
  pile.add(sand, '#b98a5c', [0, -0.92, 0], [-PI / 2, 0, 0]);
  // Raised platform: three round steps, then paving slabs
  [[10.6, 0.3, -0.76], [9.7, 0.3, -0.46], [8.9, 0.32, -0.17]].forEach(([r, h, y], i) => pile.add(new THREE.CylinderGeometry(r, r + 0.12, h, 40), pick(i), [0, y, 0]));
  for (let ring = 0; ring < 5; ring++) {
    const r0 = 1.5 + ring * 1.45, n = 8 + ring * 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i + (ring % 2) / 2) / n * PI * 2, gap = 0.035 / r0;
      const s = new THREE.Shape(); s.absarc(0, 0, r0 + 1.4, a0 + gap, a0 + PI * 2 / n - gap, false); s.absarc(0, 0, r0, a0 + PI * 2 / n - gap, a0 + gap, true);
      pile.add(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 3 }), pick(i * 7 + ring * 3), [0, -0.035 + (i * 13 % 5) * 0.005, 0], [-PI / 2, 0, 0]);
    }
  }
  pile.add(new THREE.CylinderGeometry(1.46, 1.46, 0.05, 20), stone[2], [0, 0, 0]);

  // Column ring: some whole, some broken, some joined by lintels
  const torches = [], N = 12, drum = rough(new THREE.CylinderGeometry(0.62, 0.66, 0.95, 9), 0.05), R = 12.4;
  const heights = [6, 6, 3, 5, 6, 6, 2, 4, 6, 6, 3, 5];
  heights.forEach((h, i) => {
    const a = (i + 0.5) / N * PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
    pile.add(new THREE.BoxGeometry(1.9, 0.5, 1.9), pick(i), [x, -0.65, z], [0, -a, 0]);
    for (let d = 0; d < h; d++) pile.add(drum, pick(i + d * 3), [x + Math.sin(d * 7 + i) * 0.04, 0.05 + d * 0.93, z], [0, d * 1.1 + i, d === h - 1 && h < 6 ? 0.1 : 0]);
    if (h === 6) pile.add(new THREE.BoxGeometry(1.7, 0.42, 1.7), pick(i + 1), [x, 5.35, z], [0, -a, 0]);
    if (h < 6) { // fallen drums nearby
      pile.add(drum, pick(i + 2), [x * 1.17 + 0.6, -0.4, z * 1.17], [PI / 2, 0, i]);
      pile.add(rough(new THREE.IcosahedronGeometry(0.42, 0), 0.4, i), pick(i), [x * 1.08 - 0.9, -0.65, z * 1.08 + 0.7]);
      torches.push([x * 0.86, z * 0.86]);
    }
  });
  for (const i of [0, 4, 8]) { // lintels between whole neighbours
    const a = (i + 1) / N * PI * 2, r = R * Math.cos(PI / N);
    pile.add(rough(new THREE.BoxGeometry(1.5, 0.95, 7.9), 0.03, i), pick(i + 2), [Math.cos(a) * r, 6.02, Math.sin(a) * r], [0, -a, 0]);
  }

  // Torch stands
  const flames = [];
  torches.forEach(([x, z], i) => {
    pile.add(new THREE.CylinderGeometry(0.1, 0.17, 1.7, 6), '#5d4a3c', [x, 0.05, z]);
    pile.add(new THREE.CylinderGeometry(0.42, 0.2, 0.3, 8), '#6b5442', [x, 0.98, z]);
    const f = makeFlame(0.3, 0.95); f.position.set(x, 1.1, z); scene.add(f); flames.push(f);
    if (i % 3 === 0) { const l = new THREE.PointLight('#ff8b3a', 14, 9, 1.8); l.position.set(x * 0.94, 2, z * 0.94); scene.add(l); f.light = l; }
  });

  // Great stairway temples at both ends, so each player looks at one
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) pile.add(new THREE.BoxGeometry(17 - i * 2.2, 1.5, 10 - i * 1.4), pick(i + 1), [s * 3, -0.2 + i * 1.5, s * 31]);
    pile.add(new THREE.BoxGeometry(2.6, 9.2, 0.6), '#c6aa86', [s * 3, 3.7, s * 25.9], [s * 0.72, 0, 0]);
    for (const x of [-1.5, 1.5]) pile.add(rough(new THREE.BoxGeometry(0.9, 3.4, 0.9), 0.05), stone[1], [s * 3 + x, 10.3, s * 31]);
    pile.add(new THREE.BoxGeometry(5, 0.8, 1.5), stone[2], [s * 3, 12.2, s * 31]);
  }
  // Rubble and dry grass
  for (let i = 0; i < 60; i++) {
    const a = i * 2.399, d = 11.4 + (i * 7 % 13), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (i % 2) pile.add(rough(new THREE.IcosahedronGeometry(0.2 + (i % 5) * 0.08, 0), 0.4, i), pick(i), [x, -0.85, z]);
    else for (let b = 0; b < 4; b++) pile.add(new THREE.ConeGeometry(0.05, 0.6 + b * 0.12, 3), '#a39a4b', [x + b * 0.1, -0.65, z + (b % 2) * 0.12], [(b - 1.5) * 0.2, b, 0.15]);
  }
  scene.add(pile.mesh(picture('stone.webp')));

  const runes = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), new THREE.MeshBasicMaterial({ map: runeTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  runes.rotation.x = -PI / 2; runes.position.y = 0.045; scene.add(runes);

  // Drifting embers and dust
  const n = 130, pos = new Float32Array(n * 3), base = Array.from({ length: n }, () => [(Math.random() - 0.5) * 26, Math.random() * 8, (Math.random() - 0.5) * 26, Math.random() * 6]);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffd08a', size: 0.06, transparent: true, opacity: 0.7, depthWrite: false }));
  dust.frustumCulled = false; scene.add(dust);

  return {
    runes,
    update(t) {
      flames.forEach((f, i) => { f.tick(t); if (f.light) f.light.intensity = 13 + Math.sin(t * 11 + i) * 2 + Math.sin(t * 17.3 + i * 2) * 1.5; });
      runes.material.opacity = 0.5 + Math.sin(t * 1.4) * 0.16;
      base.forEach(([x, y, z, k], i) => pos.set([x + Math.sin(t * 0.3 + k) * 1.2, (y + t * 0.25) % 8, z + Math.cos(t * 0.24 + k) * 1.2], i * 3));
      dustGeo.attributes.position.needsUpdate = true;
    },
  };
}

export const RUINS = { ruins };
