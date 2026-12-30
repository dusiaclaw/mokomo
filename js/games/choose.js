// The pages where a song (Dance-Off) or a circuit (Moki Kart) is chosen. The keys of both players work here too.
import { SONGS } from './songs.js';
import { feet } from './steps.js';
import { CIRCUITS, LEVEL_NAMES, outline, roadOf } from './circuits.js';
import { find } from './keys.js';
import { t } from '../i18n.js';
import { ARENAS } from '../data.js';
import { sfx, playOnce, menuMusic } from '../audio.js';

const $ = (q, el = document) => el.querySelector(q), page = $('#page');
export const songName = id => (ARENAS[id] ? t(ARENAS[id].name) : SONGS[id].name);
/** Listens to the keys as long as `box` is on the page. go(way) for up, left, down and right; ok() for the action keys and Enter. */
function keys(box, go, ok) {
  const on = e => {
    if (!box.isConnected) return removeEventListener('keydown', on); if (document.querySelector('dialog[open]')) return;
    const k = e.code.startsWith('Arrow') ? e.code.slice(5).toLowerCase() : e.code === 'Enter' ? 'act' : find(e.code)?.name; if (!k) return;
    if (k === 'act') { if (e.target.closest?.('button') && !e.target.closest('[data-pick]')) return; e.preventDefault(); if (!e.repeat) ok(); } else { e.preventDefault(); go(k); }
  }; addEventListener('keydown', on);
}

// ---------- the song wheel ----------
const ALL = Object.keys(SONGS), SHOWN = 4;
let token = 0;
/** o: { song, levels: [{ who, color, bar, level }], records, names, back, start, chosen(id), level(i, k) } */
export function songPage(o) {
  let at = Math.max(0, ALL.indexOf(o.song)), sound = null, later = 0, asked = 0; const mine = ++token; menuMusic(null); // only the song that is being chosen is heard here
  page.innerHTML = `<div class="choose songpage"><header><button class="btn" id="back">← ${t('Back')}</button><h2>${t('Choose a song')}</h2></header>
    <section class="now"><div class="disc"><i></i><img alt=""></div><div class="what"><h3></h3><p class="bpm"></p></div>
      <div class="feet">${o.levels.map((l, i) => `<div style="--c:${l.color}"><b>${l.who}</b>${l.bar}<span class="shoes" data-feet="${i}"></span><small data-best="${i}"></small></div>`).join('')}</div>
      <button class="btn main" id="dance">${t('Dance!')}</button></section>
    <div class="reel" role="listbox" aria-label="${t('Songs')}"><button class="turn" data-turn="-1" aria-label="${t('Song before')}">▲</button>${ALL.map((id, i) => `<button role="option" data-pick="${i}"><img src="img/arenas/${SONGS[id].pic}.webp" alt="" width="320" height="200" draggable="false"><b>${songName(id)}</b><small class="num">${SONGS[id].bpm.toFixed(0)}</small></button>`).join('')}<button class="turn down" data-turn="1" aria-label="${t('Next song')}">▼</button></div></div>`;
  const box = $('.songpage'), items = [...box.querySelectorAll('[data-pick]')], n = ALL.length;
  const hush = () => { asked++; clearTimeout(later); // a song that is still being fetched is no longer wanted either
    sound?.stop(); sound = null; };
  const listen = id => { hush(); const wanted = asked; later = setTimeout(async () => { const s = SONGS[id], secs = s.power.length * 30 / s.bpm, p = await playOnce(s.file, s.at + Math.round(secs * 0.2 / (240 / s.bpm)) * 240 / s.bpm, 22, 0.05); if (mine !== token || !box.isConnected || wanted !== asked) return p.stop(); sound = p; later = setTimeout(() => listen(id), 25500); }, 420); };
  const show = (first = false) => {
    const id = ALL[at], s = SONGS[id]; o.chosen(id); $('.disc img', box).src = `img/arenas/${s.pic}.webp`; $('h3', box).textContent = songName(id); $('.bpm', box).textContent = `${s.bpm.toFixed(0)} BPM · ${Math.round(s.power.length * 30 / s.bpm)} s`; $('.disc', box).style.setProperty('--beat', 240 / s.bpm + 's');
    items.forEach((b, i) => { let d = i - at; if (d > n / 2) d -= n; if (d < -n / 2) d += n; const a = Math.abs(d); b.setAttribute('aria-selected', !d); b.tabIndex = d ? -1 : 0; b.style.setProperty('--d', d); b.style.setProperty('--a', a); b.style.visibility = a > SHOWN ? 'hidden' : ''; });
    o.levels.forEach((l, i) => { const f = feet(id, l.level), r = o.records[id]?.[l.level]; $(`[data-feet="${i}"]`, box).innerHTML = `<i role="img" aria-label="${t('Difficulty {0} of 10', f)}">${Array.from({ length: 10 }, (_, k) => `<u class="${k < f ? 'on' : ''}"></u>`).join('')}</i>`; $(`[data-best="${i}"]`, box).textContent = r ? t('Best: {0} points', r) : t('Not danced yet'); });
    if (!first && box.contains(document.activeElement) && document.activeElement.dataset.pick) items[at].focus({ preventScroll: true }); listen(id);
  };
  const turn = d => { at = (at + d + n) % n; sfx.tap(); show(); }, start = () => { token++; hush(); o.start(); };
  items.forEach((b, i) => { b.onclick = () => { if (i === at) return start(); at = i; sfx.tap(); show(); }; });
  box.querySelectorAll('[data-turn]').forEach(b => { b.onclick = () => turn(Number(b.dataset.turn)); });
  box.querySelectorAll('[data-level]').forEach(b => { b.onclick = () => { const [i, k] = b.dataset.level.split(',').map(Number); sfx.tap(); o.level(i, k); o.levels[i].level = k; box.querySelectorAll(`[data-level^="${i},"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); show(true); }; });
  let rolled = 0; $('.reel', box).addEventListener('wheel', e => { e.preventDefault(); if (e.timeStamp - rolled < 90 || Math.abs(e.deltaY) < 4) return; rolled = e.timeStamp; turn(Math.sign(e.deltaY)); }, { passive: false });
  let from = null; const reel = $('.reel', box); reel.addEventListener('pointerdown', e => { from = e.clientY; }); reel.addEventListener('pointermove', e => { if (from === null || !e.buttons || Math.abs(e.clientY - from) < 46) return; turn(e.clientY < from ? 1 : -1); from = e.clientY; }); reel.addEventListener('pointerup', () => { from = null; });
  $('#back', box).onclick = () => { sfx.tap(); token++; hush(); menuMusic('home'); o.back(); }; $('#dance', box).onclick = start;
  keys(box, w => { if (w === 'up') turn(-1); if (w === 'down') turn(1); }, start); show(true); items[at].focus({ preventScroll: true });
  const watch = setInterval(() => { if (box.isConnected) return; clearInterval(watch); if (mine === token) token++; hush(); }, 200);
}

// ---------- the circuits ----------
const crossing = what => ({ cow: () => t('Cows cross the road.'), barrel: () => t('Barrels roll over the road.'), wheel: () => t('Wheels of cheese roll over the road.'), boulder: () => t('Boulders roll over the road.'), rock: () => t('Boulders roll over the road.'), snowball: () => t('Snowballs roll over the road.'), taxi: () => t('Taxis cross the road.'), puff: () => t('Mushrooms hop over the road.') })[what]();
const map = (id, wide = 9) => `<svg viewBox="-60 -60 120 120" aria-hidden="true"><polygon points="${outline(id)}" fill="none" stroke="#1d2a30" stroke-width="${wide + 6}" stroke-linejoin="round"/><polygon points="${outline(id)}" fill="none" stroke="#fff3d6" stroke-width="${wide}" stroke-linejoin="round"/></svg>`;
const hard = l => `<i class="hard" role="img" aria-label="${t('Difficulty {0} of 3', l)}">${[1, 2, 3].map(k => `<u class="${k <= l ? 'on' : ''}"></u>`).join('')}</i>`;
/** o: { track, back, start, chosen(id) } */
export function trackPage(o) {
  let id = o.track; const all = Object.keys(CIRCUITS);
  page.innerHTML = `<div class="choose trackpage"><header><button class="btn" id="back">← ${t('Back')}</button><h2>${t('Choose a circuit')}</h2></header>
    <div class="levels">${[1, 2, 3].map(l => `<section><h3>${t(LEVEL_NAMES[l])} ${hard(l)}</h3><div class="tracks" role="group">${all.filter(k => CIRCUITS[k].level === l).map(k => `<button data-pick="${k}"><span style="background-image:url(img/arenas/${k}.webp)">${map(k)}</span><b>${t(ARENAS[k].name)}</b></button>`).join('')}</div></section>`).join('')}</div>
    <section class="now"><div class="big"></div><div class="what"><h3></h3><p></p></div><button class="btn main" id="race">${t('Start')}</button></section></div>`;
  const box = $('.trackpage'), show = () => {
    const c = CIRCUITS[id]; o.chosen(id); box.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === id)); const big = $('.big', box); big.style.backgroundImage = `url(img/arenas/${id}.webp)`; big.innerHTML = map(id, 7);
    $('.now h3', box).textContent = t(ARENAS[id].name); $('.now p', box).innerHTML = [t('Three laps of {0} metres.', Math.round(roadOf(id).len / 10) * 10), c.grip < 1 ? t('The ice is slippery.') : '', c.cross ? crossing(c.cross.what) : ''].filter(Boolean).join('<br>');
  };
  const pick = (k, focus) => { id = k; sfx.tap(); show(); if (focus) $(`[data-pick="${k}"]`, box).focus({ preventScroll: true }); };
  box.querySelectorAll('[data-pick]').forEach(b => { b.onclick = () => pick(b.dataset.pick); b.ondblclick = o.start; });
  $('#back', box).onclick = () => { sfx.tap(); o.back(); }; $('#race', box).onclick = o.start;
  keys(box, w => { // to the nearest picture in that direction
    const c = $(`[data-pick="${id}"]`, box).getBoundingClientRect(), [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[w]; let best = null, d = 1e9;
    box.querySelectorAll('[data-pick]').forEach(b => { const r = b.getBoundingClientRect(), x = r.left - c.left, y = r.top - c.top, along = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx); if (along > 8 && along + side * 2.5 < d) { d = along + side * 2.5; best = b; } }); if (best) pick(best.dataset.pick, true);
  }, o.start); show(); $(`[data-pick="${id}"]`, box).focus({ preventScroll: true });
}
