// Tab "Sizes" of the Moki-Builder: all Moki side by side in one scale, with a slider for the size (field `size` in js/moki.js) under each.
// Every Mok is photographed once, level from the front and without perspective, so a slider only has to stretch its picture from the ground up.
import * as THREE from 'three';
import { MOKI } from '/js/data.js';
import { makeMok, preload, codeKey } from '/js/models.js';
import { paintKey } from '/js/fingerprint.js';
import { formsOf } from '/js/safari/rules.js';
import { MATERIALS, volumeOf } from './materials.js';
import { kilos } from './densities.mjs';
import { TALL, METRE } from './check.mjs';
import { say } from './polish.js';

const PX = 130, WIDE = 3.4, LOW = -0.4, HIGH = 4.4; // pixels per unit of the 3D world, and how much of it is in the picture
const ROWS = [10, 15, 20, 30, 0], KEPT = 'moki-builder-sizes', shots = {}, next = {}; // 0 = all in one row; next: sizes that are not built yet
const saved = id => MOKI[id].size || 1, now = id => next[id] ?? saved(id);
const mats = {}, mat = id => mats[id] ?? MOKI[id].material; // the material that was picked here and not built yet; the one in use
/** What a picture depends on: the code that makes the Mok and its colours. */
const keyOf = id => `${codeKey(id)}|${paintKey(MOKI[id].paint)}`, fits = id => shots[id]?.key === keyOf(id) || kept[id]?.key === keyOf(id);
/** The pictures of earlier visits, kept in this browser, so that they are not drawn again. Only pictures that still fit the code and colours are used. */
const PICS = 'moki-builder-pictures'; let kept = {}, saving = 0; try { kept = JSON.parse(localStorage.getItem(PICS)) || {}; } catch { /* nothing kept */ }
function keep() { clearTimeout(saving); saving = setTimeout(() => { // later, so that a batch of pictures is saved once
  const all = { ...kept }; for (const k of Object.keys(MOKI)) if (shots[k]) all[k] = shots[k];
  for (const k of Object.keys(all)) if (!MOKI[k]) delete all[k];
  kept = all; try { localStorage.setItem(PICS, JSON.stringify(all)); } catch { /* full, or a private window */ }
}, 300); }
const shot = (stage, id) => { if (shots[id]?.key === keyOf(id)) return shots[id]; if (kept[id]?.key === keyOf(id)) return shots[id] = kept[id]; keep(); return shots[id] = shoot(stage, id); };
/** How tall a picture is in metres: from the lowest to the highest point of the Mok, at this size. */
const metre = (s, size) => (s.t - s.b) * size * METRE, tall = (s, size) => `${metre(s, size).toFixed(2).replace(/0$/, '')} m`;
/** The same in %: 100% is one metre. And back: the size (field in js/moki.js) that makes the Mok so many % tall. */
const percent = (s, size) => Math.round(metre(s, size) * 100), factor = (s, v) => Math.round(v / 100 / metre(s, 1) * 1000) / 1000;
export const percentOf = (stage, id, size) => percent(shot(stage, id), size), sizeFor = (stage, id, v) => factor(shot(stage, id), v);
/** How tall a Mok is at this size. Its shapes must be here already. */
const heavy = (s, size, material) => kilos(s.volume * (size * METRE) ** 3 * MATERIALS[material][1]);
export const kilosOf = (stage, id, size, material) => heavy(shot(stage, id), size, material);
export const metres = (stage, id, size) => tall(shot(stage, id), size);
/** Everybody whose size or metres are not saved yet. */
const open = () => Object.fromEntries(Object.keys(MOKI).filter(k => shots[k]).map(k => [k, { size: now(k), height: tall(shots[k], now(k)), weight: heavy(shots[k], now(k), mat(k)), material: mat(k) }]).filter(([k, v]) => v.size !== saved(k) || v.height !== MOKI[k].height || v.weight !== MOKI[k].weight || v.material !== MOKI[k].material));
let view = { row: 10, by: 'height' }; try { const v = JSON.parse(localStorage.getItem(KEPT)); if (v && ROWS.includes(v.row) && ['height', 'name'].includes(v.by)) view = v; } catch { /* private window */ }

const cam = new THREE.OrthographicCamera(-WIDE, WIDE, HIGH, LOW, 0.1, 60); cam.position.set(0, 0, 20);
/** The picture of a Mok at 100%, cut to its edges, and where these are: l, r, t, b in units from the point it stands on. */
function shoot(stage, id) {
  const { r, show, disc, base, model } = stage, W = Math.round(2 * WIDE * PX), H = Math.round((HIGH - LOW) * PX), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H;
  const shown = model?.root.visible, chance = Math.random; if (model) model.root.visible = false; disc.visible = base.visible = false;
  r.setPixelRatio(1); r.setSize(W, H, false); r.setScissorTest(false); r.setClearColor(0, 0);
  Math.random = () => 0.5; // always the same pose, so that a Mok is always equally tall
  let m; try { m = makeMok(id); } finally { Math.random = chance; } m.root.scale.setScalar(1); m.root.rotation.y = -0.4; show.add(m.root); m.update(1, 0); r.clear(); r.render(show, cam); g.drawImage(r.domElement, 0, 0); m.root.rotation.y = 0; const volume = volumeOf(m.root); m.dispose();
  if (model) model.root.visible = shown; disc.visible = base.visible = true; stage.resize();
  const d = g.getImageData(0, 0, W, H).data; let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
  return { key: keyOf(id), volume, src: o.toDataURL('image/webp', 0.9), w: o.width / PX, t: HIGH - y0 / PX, b: HIGH - (y1 + 1) / PX };
}

/** Everybody a Mok grows into, right after it: Algo, Molg, Golm. */
const family = id => [id, ...formsOf(id).filter(k => MOKI[k]).flatMap(family)];
/** The order of the pictures. By height, each Mok goes by its own height, so a changed one moves to its new place. By name, families stay together, at the place of their youngest. One that no longer fits into a row waits for the next, and others move up. */
function order(n) {
  const all = Object.keys(MOKI), grown = new Set(all.flatMap(k => family(k).slice(1))), out = [];
  const height = k => (shots[k].t - shots[k].b) * now(k);
  const left = view.by === 'height' ? all.slice().sort((a, b) => height(a) - height(b) || MOKI[a].name.localeCompare(MOKI[b].name, 'pl')).map(k => [k])
    : all.filter(k => !grown.has(k)).sort((a, b) => MOKI[a].name.localeCompare(MOKI[b].name, 'pl')).map(family);
  while (left.length) { const free = n - out.length % n, i = left.findIndex(f => f.length <= free); out.push(...left.splice(Math.max(0, i), 1)[0]); }
  return out;
}

let run = 0, watch;
export const sizes = {
  changed: () => Object.keys(open()).length > 0,
  moved: () => Object.keys(next).length + Object.keys(mats).length > 0,
  wrong: () => Object.keys(open()).length,
  undo() { for (const k in next) delete next[k]; for (const k in mats) delete mats[k]; },
  order: () => ({ sizes: open() }),
  /** o: { stage, busy(), touched() } */
  async draw(page, o) {
    const mine = ++run, ids = Object.keys(MOKI), here = () => mine === run && page.querySelector('.lineup'); watch?.disconnect();
    page.innerHTML = `<section class="panel listing sizes"><div class="headline"><h2>${say('Sizes')}</h2><p class="tip">${say('All Moki in the same scale, as big as in battles. 100% is 1 metre. The weight follows from volume and material.')}</p>
      <div class="views"><label>${say('In one row')} <select id="inrow">${ROWS.map(n => `<option value="${n}" ${n === view.row ? 'selected' : ''}>${n || say('All')}</option>`).join('')}</select></label>
      <label>${say('Sorted by')} <select id="sortby">${[['height', say('Height')], ['name', say('Name')]].map(([k, l]) => `<option value="${k}" ${k === view.by ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div></div>
      <div class="slides lineup"><p class="tip" role="status"></p></div></section>`;
    const box = page.querySelector('.lineup'), set = (k, v) => { view[k] = v; try { localStorage.setItem(KEPT, JSON.stringify(view)); } catch { /* private window */ } rows(); };
    page.querySelector('#inrow').onchange = v => set('row', Number(v.target.value)); page.querySelector('#sortby').onchange = v => set('by', v.target.value);
    const old = ids.filter(k => !fits(k));
    for (const [i, k] of old.entries()) { // one after the other, so that the page stays alive
      box.firstElementChild.textContent = say('Taking pictures of the Moki: {0} of {1}…', i + 1, old.length);
      await preload([k]); await new Promise(ok => setTimeout(ok)); if (!here()) return; shot(o.stage, k);
    }
    for (const k of ids) shot(o.stage, k); // the ones kept from earlier visits, at once
    /** One scale for all rows. The widest Mok may reach over its neighbours, otherwise all would be tiny. */
    const fit = () => { const cell = box.querySelector('.figure'); if (cell) box.style.setProperty('--u', `${cell.getBoundingClientRect().width * 1.5 / Math.max(...ids.map(k => shots[k].w * now(k)))}px`); };
    function rows() {
      const n = view.row || ids.length, list = order(n), opts = Object.entries(MATERIALS).map(([k, [name]]) => `<option value="${k}">${say(name)}</option>`).join(''); box.innerHTML = '';
      for (let i = 0; i < list.length; i += n) {
        const part = list.slice(i, i + n), most = k => factor(shots[k], TALL.max), top = Math.max(...part.map(k => shots[k].t * most(k))), row = document.createElement('div'); row.className = 'row'; row.style.cssText = `--n:${n};--half:${0.5 / METRE};--top:${top};--low:${Math.max(0, ...part.map(k => -shots[k].b * most(k)))}`;
        const marks = []; for (let y = 0.5; y * 100 <= TALL.max; y += 0.5) marks.push(`<i style="--y:${y / METRE}">${y} m</i>`);
        row.innerHTML = `<div class="marks">${marks.join('')}</div>` + part.map(k => { const s = shots[k], m = MOKI[k]; return `<div class="figure" data-size="${k}"><div class="spot"><img src="${s.src}" alt="" draggable="false" style="--w:${s.w};--h:${s.t - s.b};--b:${s.b}"></div><b title="${m.name}">${m.name}</b><span></span><span></span><input type="range" min="${TALL.min}" max="${TALL.max}" step="${TALL.step}" aria-label="${say('Size')}: ${m.name}"><output class="num"></output><select aria-label="${say('Made of')}: ${m.name}" title="${say('Made of')}">${opts}</select></div>`; }).join('');
        box.append(row);
      }
      box.querySelectorAll('.figure').forEach(x => {
        const k = x.dataset.size, s = x.querySelector('input'), out = x.querySelector('output'), pick = x.querySelector('select');
        const show = () => { const v = now(k), p = percent(shots[k], v); x.style.setProperty('--s', v); s.value = p; s.setAttribute('aria-valuetext', `${p}%`); out.textContent = `${p}%`; x.classList.toggle('new', k in next || k in mats); pick.value = mat(k); out.title = k in next ? `${percent(shots[k], saved(k))}% → ${p}%` : ''; [[MOKI[k].height, tall(shots[k], v)], [MOKI[k].weight, heavy(shots[k], v, mat(k))]].forEach(([old, is], i) => { const t = x.querySelectorAll('span')[i]; t.textContent = is; t.classList.toggle('off', is !== old); t.title = is === old ? '' : `${old} → ${is}`; }); };
        s.oninput = () => { if (!o.busy()) { const v = Number(s.value); if (v === percent(shots[k], saved(k))) delete next[k]; else next[k] = factor(shots[k], v); o.touched(); } show(); };
        s.onchange = () => { if (!o.busy()) rows(); }; // on release: re-sort by the new size (not during the drag, which would rebuild the slider under the pointer)
        pick.onchange = () => { if (o.busy()) return show(); if (pick.value === MOKI[k].material) delete mats[k]; else mats[k] = pick.value; o.touched(); show(); };
        show();
      });
      fit();
    }
    rows(); o.touched(true); watch = new ResizeObserver(fit); watch.observe(box);
  },
};
