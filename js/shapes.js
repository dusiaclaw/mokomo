// Packs the finished shapes of a Mok into one small file (img/moki/<id>.bin, made by tools/moki-files/make.mjs) and reads it again.
// A file, before gzip: the length of the list, the list as JSON (names, sizes, kinds), then the numbers. Numbers are stored as steps from the one before,
// first all high bytes and then all low bytes, because gzip makes that much smaller.
import * as THREE from 'three';

const KINDS = { Float32Array, Uint16Array, Uint32Array };
const toScreen = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), toLight = Float32Array.from({ length: 4081 }, (_, i) => { const v = i / 4080; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const NORMAL = 1000, COLOUR = 4080;

/** What `once` in js/models.js made, as { name: shape or list of shapes }, becomes bytes. */
export function pack(shapes) {
  const list = [], out = [];
  const put = (array, size, whole) => { // whole(value, place) gives a number from 0 to 65535
    const n = array.length, hi = new Uint8Array(n), lo = new Uint8Array(n); let at = 0;
    for (let k = 0; k < size; k++) for (let i = k, was = 0; i < n; i += size) { const v = whole(array[i], k) & 65535, d = (v - was) & 65535; hi[at] = d >> 8; lo[at++] = d & 255; was = v; }
    out.push(hi, lo);
  };
  for (const [name, made] of Object.entries(shapes)) list.push([name, Array.isArray(made) ? 1 : 0, [made].flat().map(g => {
    if (!g.isBufferGeometry || Object.keys(g.morphAttributes).length) throw Error(name + ' is not a plain shape');
    const info = { a: {} };
    for (const [key, { array, itemSize, normalized }] of Object.entries(g.attributes)) {
      const kind = array.constructor.name; if (!KINDS[kind] || normalized) throw Error(`${name}: ${key} has an unknown kind of numbers`);
      if (kind !== 'Float32Array') { if (array.some(v => v > 65535)) throw Error(name + ' is too big'); info.a[key] = [kind, itemSize, array.length]; put(array, itemSize, v => v); continue; }
      if (key === 'color') { info.a[key] = ['colour', itemSize, array.length]; put(array, itemSize, v => Math.round(toScreen(Math.max(0, Math.min(1, v))) * COLOUR)); continue; }
      if (key === 'normal') { info.a[key] = ['normal', itemSize, array.length]; put(array, itemSize, v => Math.round(v * NORMAL)); continue; }
      const most = Array(itemSize).fill(1e-9); array.forEach((v, i) => { most[i % itemSize] = Math.max(most[i % itemSize], Math.abs(v)); });
      info.a[key] = [kind, itemSize, array.length, most.map(m => m / 32767)]; put(array, itemSize, (v, k) => Math.round(v / most[k] * 32767));
    }
    if (g.index) { const { array } = g.index; if (array.some(v => v > 65535)) throw Error(name + ' is too big'); info.i = [array.constructor.name, array.length]; put(array, 1, v => v); }
    if (g.groups.length) info.g = g.groups; if (Object.keys(g.userData).length) info.u = g.userData;
    return info;
  })]);
  const head = new TextEncoder().encode(JSON.stringify(list)), all = new Uint8Array(4 + head.length + out.reduce((n, p) => n + p.length, 0));
  new DataView(all.buffer).setUint32(0, head.length, true); all.set(head, 4); let at = 4 + head.length; for (const p of out) { all.set(p, at); at += p.length; }
  return all;
}

/** The bytes from pack() become shapes again. */
export function unpack(buffer) {
  const all = new Uint8Array(buffer), long = new DataView(buffer).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + long))), shapes = {}; let at = 4 + long;
  const take = (into, size, value) => { const n = into.length; let o = at; for (let k = 0; k < size; k++) for (let i = k, v = 0; i < n; i += size) { v = (v + (all[o] << 8) + all[o + n]) & 65535; o++; into[i] = value(v, k); } at += 2 * n; return into; };
  const signed = v => (v << 16) >> 16;
  for (const [name, many, parts] of list) {
    const made = parts.map(({ a, i, g, u }) => {
      const geo = new THREE.BufferGeometry(); geo.name = name;
      for (const [key, [kind, size, n, scale]] of Object.entries(a)) {
        const array = new (KINDS[kind] || Float32Array)(n);
        take(array, size, kind === 'colour' ? v => toLight[v] : kind === 'normal' ? v => signed(v) / NORMAL : scale ? (v, k) => signed(v) * scale[k] : v => v);
        geo.setAttribute(key, new THREE.BufferAttribute(array, size));
      }
      if (i) geo.setIndex(new THREE.BufferAttribute(take(new KINDS[i[0]](i[1]), 1, v => v), 1));
      g?.forEach(x => geo.addGroup(x.start, x.count, x.materialIndex)); if (u) geo.userData = u;
      return geo;
    });
    shapes[name] = many ? made : made[0];
  }
  if (at !== all.length) throw Error('The file has a wrong length');
  return shapes;
}
/** Reads a stored file; it is gzipped. */
export async function readShapes(url) {
  const r = await fetch(url); if (!r.ok) throw Error(`${url}: ${r.status}`);
  return unpack(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
