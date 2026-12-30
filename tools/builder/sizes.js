// Tab "Sizes" of the Moki-Builder: all Moki side by side in one scale, with a slider for the size (field `size` in js/moki.js) under each.
// Every Mok is photographed once, level from the front and without perspective, so a slider only has to stretch its picture from the ground up.
import * as THREE from 'three';
import { MOKI } from '/js/data.js';
import { makeMok, preload } from '/js/models.js';
import { paintKey } from '/js/fingerprint.js';
import { formsOf } from '/js/safari/rules.js';
import { MATERIALS, volumeOf } from './materials.js';
import { kilos } from './densities.mjs';
import { TALL, METRE } from './check.mjs';
import { say } from './polish.js';

const PX = 130, WIDE = 3.4, LOW = -0.4, HIGH = 4.4; // pixels per unit of the 3D world, and how much of it is in the picture
const ROWS = [10, 15, 20, 30, 0], KEPT = 'moki-builder-sizes', shots = {}, next = {}; // 0 = all in one row; next: sizes that are not built yet
const saved = id => MOKI[id].size || 1, now = id => next[id] ?? saved(id);
const shot = (stage, id) => (shots[id]?.key === paintKey(MOKI[id].paint) ? shots[id] : (shots[id] = shoot(stage, id)));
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
const open = () => Object.fromEntries(Object.keys(MOKI).filter(k => shots[k]).map(k => [k, { size: now(k), height: tall(shots[k], now(k)), weight: heavy(shots[k], now(k), MOKI[k].material) }]).filter(([k, v]) => v.size !== saved(k) || v.height !== MOKI[k].height || v.weight !== MOKI[k].weight));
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
  return { key: paintKey(MOKI[id].paint), volume, src: o.toDataURL('image/webp', 0.9), w: o.width / PX, t: HIGH - y0 / PX, b: HIGH - (y1 + 1) / PX };
}

/** Everybody a Mok grows into, right after it: Algo, Molg, Golm. */
const family = id => [id, ...formsOf(id).filter(k => MOKI[k]).flatMap(family)];
/** The order of the pictures. Families stay together, at the place of their youngest; one that no longer fits into a row waits for the next, and others move up. */
function order(n) {
  const all = Object.keys(MOKI), grown = new Set(all.flatMap(k => family(k).slice(1))), out = [];
  const left = all.filter(k => !grown.has(k)).sort((a, b) => (view.by === 'height' && (shots[a].t - shots[a].b) * now(a) - (shots[b].t - shots[b].b) * now(b)) || MOKI[a].name.localeCompare(MOKI[b].name, 'pl')).map(family);
  while (left.length) { const free = n - out.length % n, i = left.findIndex(f => f.length <= free); out.push(...left.splice(Math.max(0, i), 1)[0]); }
  return out;
}

let run = 0, watch;
export const sizes = {
  changed: () => Object.keys(open()).length > 0,
  moved: () => Object.keys(next).length > 0,
  wrong: () => Object.keys(open()).length,
  undo() { for (const k in next) delete next[k]; },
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
    const old = ids.filter(k => shots[k]?.key !== paintKey(MOKI[k].paint));
    for (const [i, k] of old.entries()) { // one after the other, so that the page stays alive
      box.firstElementChild.textContent = say('Taking pictures of the Moki: {0} of {1}…', i + 1, old.length);
      await preload([k]); await new Promise(ok => setTimeout(ok)); if (!here()) return; shot(o.stage, k);
    }
    /** One scale for all rows. The widest Mok may reach over its neighbours, otherwise all would be tiny. */
    const fit = () => { const cell = box.querySelector('.figure'); if (cell) box.style.setProperty('--u', `${cell.getBoundingClientRect().width * 1.5 / Math.max(...ids.map(k => shots[k].w * now(k)))}px`); };
    function rows() {
      const n = view.row || ids.length, list = order(n); box.innerHTML = '';
      for (let i = 0; i < list.length; i += n) {
        const part = list.slice(i, i + n), most = k => factor(shots[k], TALL.max), top = Math.max(...part.map(k => shots[k].t * most(k))), row = document.createElement('div'); row.className = 'row'; row.style.cssText = `--n:${n};--half:${0.5 / METRE};--top:${top};--low:${Math.max(0, ...part.map(k => -shots[k].b * most(k)))}`;
        const marks = []; for (let y = 0.5; y * 100 <= TALL.max; y += 0.5) marks.push(`<i style="--y:${y / METRE}">${y} m</i>`);
        row.innerHTML = `<div class="marks">${marks.join('')}</div>` + part.map(k => { const s = shots[k], m = MOKI[k]; return `<div class="figure" data-size="${k}"><div class="spot"><img src="${s.src}" alt="" draggable="false" style="--w:${s.w};--h:${s.t - s.b};--b:${s.b}"></div><b title="${m.name}">${m.name}</b><span></span><span></span><input type="range" min="${TALL.min}" max="${TALL.max}" step="${TALL.step}" aria-label="${say('Size')}: ${m.name}"><output class="num"></output></div>`; }).join('');
        box.append(row);
      }
      box.querySelectorAll('.figure').forEach(x => {
        const k = x.dataset.size, s = x.querySelector('input'), out = x.querySelector('output');
        const show = () => { const v = now(k), p = percent(shots[k], v); x.style.setProperty('--s', v); s.value = p; s.setAttribute('aria-valuetext', `${p}%`); out.textContent = `${p}%`; x.classList.toggle('new', k in next); out.title = k in next ? `${percent(shots[k], saved(k))}% → ${p}%` : ''; [[MOKI[k].height, tall(shots[k], v)], [MOKI[k].weight, heavy(shots[k], v, MOKI[k].material)]].forEach(([old, is], i) => { const t = x.querySelectorAll('span')[i]; t.textContent = is; t.classList.toggle('off', is !== old); t.title = is === old ? '' : `${old} → ${is}`; }); };
        s.oninput = () => { if (!o.busy()) { const v = Number(s.value); if (v === percent(shots[k], saved(k))) delete next[k]; else next[k] = factor(shots[k], v); o.touched(); } show(); }; show();
      });
      fit();
    }
    rows(); o.touched(true); watch = new ResizeObserver(fit); watch.observe(box);
  },
};
