// Safari: an adventure for one player. Its pages (saved adventures, a new player, the first Mok), walking on the island, battles with wild Moki, and the sketchbook with everybody caught so far.
// The rules are in rules.js, the island in land.js and world.js. A battle is the usual one (class Fight in js/main.js) with drawing, changing Moki and running away added.
import { preload } from '../models.js';
import * as S from './rules.js';
import { t, getLang } from '../i18n.js';
import { MOKI, MOVES, UPGRADE_MAX, typesOf } from '../data.js';
import { upgraded } from '../rules.js';
import { Classroom, SCHOOL } from './school.js';
import { Input } from '../games/input.js';
import { sign } from '../games/keys.js';
import { sfx, startMusic, stopMusic, menuMusic, nextSong, holdMusic, goOnMusic, ARENA_SONGS } from '../audio.js';
import { HAIRS, FACES, PAINTS, colorOf, makePerson } from './person.js';
import { Safari, Wardrobe } from './world.js';
import { drawMap, onMap, SPRINGS } from './land.js';
import { PORT } from './port.js';
import { Arcade, ARCADE } from './arcade.js';
import { GAMES } from '../games/list.js';
import { draw as sketch } from './sketch.js';
import { pagePicture } from './caught.js';
import { Hall, medalOf } from './temples.js';
import { Museum, MUSEUM } from './museum.js';
import { Home, HOME } from './house.js';
import { ARTISTS, floorName } from './painters.js';
import { hasFilm, playFilm } from './film.js';
import { RIVAL, rivalAt, tidyStrokes } from './quests.js';
import { initPlay, treasure, talkFolk, errandChip, talkRival, openPoster } from './play.js';

const $ = (q, el = document) => el.querySelector(q), page = $('#page'), screen = $('#battle'), pause = ms => new Promise(r => setTimeout(r, ms));
let ui, trip = null, making = null, WildFight = null; // trip: the adventure that is being played; making: a new player, or new looks for an old one (edit: the adventure, back: what comes after)
export const exploring = () => trip;
export const leaveSafari = () => { making = null; };
/** ui: helpers from main.js, with the class Fight and begin(fight) */
export function initSafari(helpers) { ui = helpers; initPlay(helpers); WildFight = wild(ui.Fight); }
const thumb = id => ui.thumbs()[id] || '', slots = () => S.loadAll(), total = s => new Set([...ui.visible(), ...Object.keys(s.caught)]).size, count = s => Object.keys(s.caught).length, best = s => Math.max(...s.team.map(c => s.caught[c].lv));
const keep = s => { s.last = Date.now(); const all = slots(), i = all.findIndex(x => x.id === s.id); i < 0 ? all.push(s) : (all[i] = s); if (!S.storeAll(all)) { if (!keep.warned) ui.toast(t('This browser does not let the game save. Download your adventure as a file.')); keep.warned = true; } };

/** The adventure played last, for the home page: { save, count, total }, or null. */
export const latest = () => { const s = slots().reduce((a, b) => (a && a.last > b.last ? a : b), null); return s && { save: s, count: count(s), total: total(s) }; };
export const goOn = s => { sfx.count(true); start(s); };

/** The little pictures on the buttons. */
const ICONS = {
  world: '<path d="m2 5 6.5-2.5 7 2.500L22 2.500V19l-6.5 2.5-7-2.500L2 21.500z" fill="#fff3d6"/><path d="m8.5 2.5 7 2.500v16.500l-7-2.500z" fill="#a5dc6e"/><path d="M12 6.500c2.2 0 3.7 1.5 3.7 3.5 0 2.5-3.7 6.5-3.7 6.500S8.3 12.5 8.3 10c0-2 1.5-3.5 3.7-3.500z" fill="#e4573d"/><circle cx="12" cy="10" r="1.3" fill="#fff"/>',
  museum: '<path d="M12 2 2 8v2h20V8z" fill="#e6b33f"/><path d="M4 11h3v7H4zM10.5 11h3v7h-3zM17 11h3v7h-3zM2 19h20v3H2z" fill="#fff8e8"/>',
  drop: '<path d="M12 2c4 5 6.5 8 6.5 12a6.5 6.5 0 0 1-13 0C5.5 10 8 7 12 2z" fill="#58c8f0"/><path d="M9 14.500a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  person: '<circle cx="12" cy="7.5" r="5" fill="#fff"/><path d="M2.5 22c0-6 4-8.5 9.5-8.500s9.5 2.5 9.5 8.500z" fill="#fff"/>',
  book: '<path d="M4 5.5C4 4 5 3 6.5 3H19v15H6.5C5 18 4 19 4 20z" fill="#f3b04b"/><path d="M4 20c0-1.2 1-2 2.5-2H19v3.5H6.5C5 21.5 4 21 4 20z" fill="#fff3d6"/><path d="m9 14 1-3 5-5 2 2-5 5z" fill="#e4573d"/>',
  medals: '<path d="M7 2h4l2 6-3 2zM17 2h-4l-2 6 3 2z" fill="#e4573d"/><circle cx="12" cy="15.5" r="6.5" fill="#ffd23f"/><path d="m12 11.6 1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="#a8721a"/>',
  looks: '<path d="m8 3-6 4 2.5 4.5L7 10v11h10V10l2.5 1.5L22 7l-6-4c-.8 2-2.2 3-4 3S8.8 5 8 3z" fill="#6cc0e8"/>',
  help: '<circle cx="12" cy="12" r="10" fill="#7db24b"/><path d="M8.8 9.2c.2-2 1.5-3 3.3-3 1.9 0 3.3 1.1 3.3 2.8 0 2.5-3.2 2.5-3.2 5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12.2" cy="17.7" r="1.5" fill="#fff"/>',
  gear: '<path d="M12 1.5v21M1.5 12h21M4.6 4.6l14.8 14.8M19.4 4.6 4.6 19.4" stroke="#c9d6dc" stroke-width="4.2"/><circle cx="12" cy="12" r="7.5" fill="#c9d6dc"/><circle cx="12" cy="12" r="3.2" fill="#1d2a30"/>',
  home: '<path d=\"M4 11 12 4l8 7v9h-5v-6H9v6H4Z\" fill=\"#ffd23f\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/>',
  port: '<path d="M12 2a3 3 0 0 0-1 5.8V10H8v2h3v7c-3-.4-5-2-5.600-4.500L7 15l-3-4-3 4h2c.700 4.300 4.500 7 9 7s8.300-2.700 9-7h2l-3-4-3 4 1.600-.500C18 17 16 18.600 13 19v-7h3v-2h-3V7.800A3 3 0 0 0 12 2zm0 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" fill="#fff8e8"/>',
  arcade: '<path d="M7 7h10a6 6 0 0 1 0 12c-2 0-3-2-5-2s-3 2-5 2A6 6 0 0 1 7 7z" fill="#fff8e8"/><path d="M6 11h2v2h2v2H8v2H6v-2H4v-2h2z" fill="#5b4a9c"/><circle cx="16" cy="12" r="1.400" fill="#ee5f9f"/><circle cx="19" cy="15" r="1.400" fill="#5b4a9c"/>',
  school: '<path d="M12 3 1 8.5 12 14l11-5.5z" fill="#ffd23f"/><path d="M6 12v5c3 3 9 3 12 0v-5l-6 3z" fill="#fff3d6"/><path d="M21 9.500v7" stroke="#e4573d" stroke-width="2.2" stroke-linecap="round"/>',
  quit: '<path d="M3 2h11v20H3z" fill="#b5793f"/><circle cx="11" cy="12.5" r="1.3" fill="#ffd23f"/><path d="M15 12h7m-3-3.5 3.2 3.5-3.2 3.5" fill="none" stroke="#fff3d6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  save: '<path d="M12 3v11m-4.5-4 4.5 4.5L16.5 10M4 17v4h16v-4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  load: '<path d="M12 15V4M7.5 8 12 3.5 16.5 8M4 17v4h16v-4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
};
const icon = id => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`;

// ---------- the saved adventures ----------
export function drawSafari() {
  if (making) return drawMaking(); ui.stage.hide(); const all = slots();
  page.innerHTML = `<div class="safari"><header><button class="btn" id="park">← ${t('Games')}</button><h2>${t('Safari')}</h2></header>
    <div class="cover"><img src="img/safari.webp" alt="" width="1280" height="560"><p>${t('Explore an island, meet wild Moki, and catch them all with your magic sketchbook.')}</p></div>
    ${all.length ? `<h3>${t('Go on with an adventure')}</h3><div class="trips">${all.map(s => `<article data-trip="${s.id}"><img src="${thumb(s.team[0])}" alt=""><div><b>${ui.esc(s.name)}</b><span>${t('{0} of {1} Moki', count(s), total(s))} · ${t('Lv {0}', best(s))}${Object.keys(s.badges).length ? ` · ${t('Badges')}: ${Object.keys(s.badges).length}` : ''}</span>${s.crowned ? `<span class="crowned">★ ${t('Strongest painter of the Mokiworld')}</span>` : ''}<div class="bar"><i style="width:${count(s) / total(s) * 100}%"></i></div></div><div class="acts"><button class="btn main" data-on>${t('Play on')}</button><button class="btn" data-medals>${t('Medals')} ${S.medalsWon(s, ui.visible())}/${S.mastersIn(ui.visible()).length}</button><button class="btn" data-looks>${t('Change the explorer')}</button><button class="btn" data-file>${t('Save as a file')}</button><button class="btn" data-del>${t('Delete')}</button></div></article>`).join('')}</div>` : ''}
    <div class="acts"><button class="btn ${all.length ? '' : 'main'}" id="new" ${all.length >= S.SLOTS ? 'disabled' : ''}>${t('New adventure')}</button><button class="btn" id="load" ${all.length >= S.SLOTS ? 'disabled' : ''}>${t('Load a file')}</button><input type="file" id="file" accept=".json,application/json" hidden></div>
    <p class="dim">${t('Every adventure is saved by itself in this browser. A file takes it to another computer.')}</p></div>`;
  $('#park').onclick = () => { sfx.tap(); ui.go('games'); };
  $('#new').onclick = () => { sfx.tap(); making = { name: '', look: { face: 1, height: 5, build: 5, hair: 2, hairColor: 1, skin: 0, shirt: 0, legs: 1, legsColor: 0, cap: 0, capColor: 1 }, step: 0, starter: null }; drawSafari(); scrollTo(0, 0); };
  $('#load').onclick = () => $('#file').click();
  $('#file').onchange = async e => { const s = await readFile(e.target); if (s === undefined) return; if (!s) { sfx.no(); return ui.toast(t('This file is not a Safari adventure.')); } sfx.up(); drawSafari(); ui.toast(t('The adventure of {0} has been loaded.', s.name)); };
  page.querySelectorAll('[data-trip]').forEach(a => { const s = all.find(x => x.id === a.dataset.trip);
    $('[data-on]', a).onclick = () => { sfx.count(true); start(s); }; $('[data-medals]', a).onclick = () => { sfx.tap(); medalPage(page, s, t('Back')); }; $('[data-looks]', a).onclick = () => { sfx.tap(); change(s, drawSafari); scrollTo(0, 0); }; $('[data-file]', a).onclick = () => { sfx.tap(); download(s); };
    $('[data-del]', a).onclick = () => { sfx.tap(); ui.dialog(page, `<h2>${t('Delete this adventure?')}</h2><p>${t('{0} and all caught Moki will be gone for good.', ui.esc(s.name))}</p><div class="acts"><button class="btn main">${t('Keep it')}</button><button class="btn" id="yes">${t('Delete')}</button></div>`, d => { $('#yes', d).onclick = () => { S.storeAll(slots().filter(x => x.id !== s.id)); setTimeout(drawSafari); }; }); }; });
}
// ---------- medals ----------
const medal = (q, won) => `<img class="${won ? '' : 'missing'}" src="${medalOf(q.el)}" alt="" width="256" height="256">`;
/** One badge for each trainer, bright when it has been won. */
const badgeRow = s => `<div class="badges" role="group" aria-label="${t('Badges')}"><b>${t('Badges')}</b>${S.trainersIn(ui.visible()).map(tr => `<span class="${s.badges[tr.el] ? '' : 'missing'}">${ui.elChip(tr.el)}</span>`).join('')}</div>`;
/** The page with the seven medals: those won shine, the others are shadows with a hint where to find them. */
function medalPage(home, s, word, after) {
  const all = S.mastersIn(ui.visible()), won = S.medalsWon(s, ui.visible());
  ui.dialog(home, `<header><h2>${t('Medals of {0}', ui.esc(s.name))}</h2><b class="num">${t('{0} of {1} medals', won, all.length)}</b></header>${s.crowned ? `<p class="crowned">★ ${t('Strongest painter of the Mokiworld')}</p>` : `<p>${t('Seven painters look after the first Moki. Beat them in their temples, and each one gives you a medal.')}</p>`}
    <ul class="medals">${all.map(q => { const m = s.medals[q.el]; return `<li data-el="${q.el}">${medal(q, m)}<b>${t(q.temple)}</b>${ui.elChip(q.el)}<small>${m ? `${t('Won against {0}', q.name)}<br>${ui.day(m.day)}` : `${q.name} · ${t('Lv {0}', q.lv)}`}</small>${S.metPainter(s, q) && hasFilm(q.el, ui.visible()) ? `<button type="button" class="btn" data-film="${q.el}">${t('Watch the story')}</button>` : ''}</li>`; }).join('')}</ul>${badgeRow(s)}<button class="btn main">${word}</button>`, d => { d.classList.add('wide', 'medalpage'); d.querySelectorAll('[data-film]').forEach(b => { b.onclick = () => playFilm(home, all.find(q => q.el === b.dataset.film), ui.visible()); }); if (after) d.addEventListener('close', after); }); $('dialog.medalpage', home).scrollTop = 0; // the button at the bottom has the focus
}
/** New looks or another name for the explorer of an adventure. Nothing changes before the player presses Done. */
function change(s, back) { making = { edit: s, back, name: s.name, look: { ...s.look }, step: 0, starter: null }; ui.go('safari'); }
/** Reads the chosen file into a new place of its own. null: it is something else; undefined: nothing was chosen. */
async function readFile(input) { const f = input.files[0]; input.value = ''; if (!f) return undefined; const s = f.size < 2e5 ? S.fromFile(await f.text()) : null; if (s) { s.id = S.newId(); keep(s); } return s; }
function download(s) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.toFile(s)], { type: 'application/json' })); a.download = `safari-${s.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'moki'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

// ---------- a new player ----------
/** A small drawing of a face for its button (the real ones are in person.js). */
const faceIcon = (f, skin, hair) => { const big = f.big ? 1.25 : 1, pair = g => g(-1) + g(1), line = (d, w = 1.6, c = '#3a2618') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="${skin}"/>${pair(s => `<ellipse cx="${20 + s * 6.8}" cy="18" rx="${2.5 * big}" ry="${(f.lid ? 2.2 : 3.3) * big}" fill="#2a1a10"/><circle cx="${20 + s * 6.8 + 0.9}" cy="17" r="${0.95 * big}" fill="#fff"/>` + line(f.lid ? `M${20 + s * 3.2} 15.6h${s * 7.2}` : `M${20 + s * 4} ${f.thick ? 11 : 11.6}q${s * 3} -1.7 ${s * 6} 0`, f.thick ? 2.8 : 1.6, hair) + (f.lash ? line(`M${20 + s * 9.3} 16.2l${s * 2.8} -1.6M${20 + s * 9.7} 18.2l${s * 2.8} -.4`, 1.3) : '') + (f.freckles ? `<g fill="#9a5a32"><circle cx="${20 + s * 8}" cy="24" r=".9"/><circle cx="${20 + s * 10.6}" cy="23" r=".9"/><circle cx="${20 + s * 10}" cy="25.8" r=".9"/></g>` : '') + (f.rosy ? `<circle cx="${20 + s * 10.5}" cy="24.5" r="2.7" fill="#f0705f" opacity=".55"/>` : '') + (f.glasses ? `<circle cx="${20 + s * 6.8}" cy="18" r="5.6" fill="none" stroke="#2c4a6e" stroke-width="1.7"/>` : ''))}${f.glasses ? line('M18.8 17.6h2.4', 1.7, '#2c4a6e') : ''}${f.grin ? '<path d="M13 26q7 1.6 14 0q-1.4 7 -7 7t-7 -7z" fill="#8a3527"/><path d="M14 26.4q6 1.3 12 0l-.6 2q-5.4 1 -10.8 0z" fill="#fff"/>' : f.smirk ? line('M15 28.6q6 2 10.6 -2.4', 2, '#8a3527') : line(f.small ? 'M17 27.5q3 2.8 6 0' : 'M14.5 26.8q5.5 5 11 0', 2, f.lips || '#8a3527')}</svg>`; };
let room = null;
function drawMaking() {
  const m = making, back = m.step || m.edit ? t('Back') : t('Safari');
  const dots = (k, word) => { const own = typeof m.look[k] === 'string'; return `<div class="dots" role="group" aria-label="${word}">${PAINTS[k].map((c, i) => `<button data-look="${k},${i}" style="--c:${c}" aria-pressed="${m.look[k] === i}" aria-label="${word} ${i + 1}"></button>`).join('')}<label class="own ${own ? 'on' : ''}" style="--c:${colorOf(m.look, k)}" title="${t('Any colour')}"><input type="color" data-own="${k}" value="${colorOf(m.look, k)}" aria-label="${word}: ${t('Any colour')}"></label></div>`; };
  const swatch = (k, word) => `<div class="pickrow"><b>${word}</b>${dots(k, word)}</div>`;
  const seg = (k, word, names) => `<div class="pickrow"><b>${word}</b><div class="seg" role="group" aria-label="${word}">${names.map((n, i) => `<button data-look="${k},${i}" aria-pressed="${m.look[k] === i}">${n}</button>`).join('')}</div></div>`;
  const slide = (k, word, less, more) => `<label class="slide"><b>${word}</b><span>${less}</span><input type="range" min="0" max="10" step="1" value="${m.look[k]}" data-slide="${k}" aria-label="${word}: ${less} – ${more}"><span>${more}</span></label>`;
  const faces = `<div class="pickrow"><b>${t('Face')}</b><div class="faces" role="group" aria-label="${t('Face')}">${FACES.map((f, i) => `<button data-look="face,${i}" aria-pressed="${m.look.face === i}" aria-label="${t(f.name)}" title="${t(f.name)}">${faceIcon(f, colorOf(m.look, 'skin'), colorOf(m.look, 'hairColor'))}</button>`).join('')}</div></div>`;
  page.innerHTML = `<div class="safari"><header><button class="btn" id="back">← ${back}</button><h2>${m.step ? t('Choose your first Mok') : m.edit ? t('Change the explorer') : t('Who goes on Safari?')}</h2></header><div class="making"><div class="hole" id="room"></div><section class="panel">${m.step ? `
      <p>${t('It comes along everywhere and helps you to catch the others.')}</p><div class="starters many">${S.startersIn(ui.visible()).map(id => `<button data-first="${id}" aria-pressed="${m.starter === id}" aria-label="${MOKI[id].name}" title="${MOKI[id].name}"><img src="${thumb(id)}" alt=""><b>${MOKI[id].name}</b></button>`).join('')}</div><p class="chosen">${m.starter ? `<b>${MOKI[m.starter].name}</b> ${typesOf(MOKI[m.starter]).map(ui.elChip).join(' ')} <span>${t(MOKI[m.starter].title)}</span>` : t('Tap a Mok to see it.')}</p>`
    : `<div class="pickrow named"><label for="who"><b>${t('Your name')}</b></label><input id="who" maxlength="14" autocomplete="off" value="${ui.esc(m.name)}"><div class="seg" role="group" aria-label="${t('Start with')}"><button data-kid="girl">${t('Girl')}</button><button data-kid="boy">${t('Boy')}</button></div></div>
      <div class="slides">${slide('height', t('Height'), t('small'), t('tall'))}${slide('build', t('Figure'), t('thin'), t('round'))}</div>${faces}${seg('hair', t('Hair'), HAIRS.map(h => t(h)))}${swatch('hairColor', t('Hair colour'))}${swatch('skin', t('Skin'))}${swatch('shirt', t('Shirt'))}<div class="two">${seg('legs', t('Clothes'), [t('Trousers'), t('Skirt')])}${seg('cap', t('Cap'), [t('No cap'), t('With a cap')])}</div>${swatch('legsColor', t('Colour of the clothes'))}${swatch('capColor', t('Colour of the cap'))}`}
    <button class="btn main" id="next" ${(m.step ? m.starter : m.name.trim()) ? '' : 'disabled'}>${m.step ? t('Start the adventure!') : m.edit ? t('Done') : t('Go on')}</button></section></div></div>`;
  const again = q => { const y = scrollY; drawMaking(); scrollTo(0, y); if (q) $(q)?.focus({ preventScroll: true }); };
  if (room && ui.stage.world === room) room.box = $('#room'); else { room = new Wardrobe(m.look, $('#room')); ui.stage.startGame(room); if (m.starter) room.friend(m.starter); }
  $('#back').onclick = () => { sfx.tap(); if (m.step) { m.step = 0; room.friend(null); again(); } else { making = null; (m.back || drawSafari)(); } };
  $('#next').onclick = () => { if (m.edit) { const s = m.edit; s.name = m.name.trim(); s.look = S.cleanLook(m.look); keep(s); making = null; sfx.up(); return m.back(); } if (!m.step) { sfx.up(); m.step = 1; if (m.starter) room.friend(m.starter); again(); scrollTo(0, 0); return; } const s = S.newAdventure(m.name, m.look, m.starter); s.id = S.newId(); keep(s); making = null; sfx.count(true); start(s); };
  const who = $('#who'); if (who) { who.oninput = () => { m.name = who.value; $('#next').disabled = !m.name.trim(); }; who.onkeydown = e => { if (e.key === 'Enter' && m.name.trim()) $('#next').click(); }; if (!m.name && !m.edit && matchMedia('(hover: hover)').matches) who.focus({ preventScroll: true }); }
  page.querySelectorAll('[data-look]').forEach(b => { b.onclick = () => { const [k, i] = b.dataset.look.split(','); m.look[k] = Number(i); if (k === 'capColor') m.look.cap = 1; sfx.tap(); room.dress(m.look); again(`[data-look="${b.dataset.look}"]`); }; });
  let soon = 0; page.querySelectorAll('[data-slide]').forEach(e => { e.oninput = () => { m.look[e.dataset.slide] = Number(e.value); cancelAnimationFrame(soon); soon = requestAnimationFrame(() => making === m && room.dress(m.look)); }; e.onchange = () => sfx.tap(); }); page.querySelectorAll('[data-own]').forEach(e => { // the palette of the browser: the player changes while the colour is being chosen
    const k = e.dataset.own; e.onclick = () => sfx.tap(); e.oninput = () => { m.look[k] = e.value; if (k === 'capColor') m.look.cap = 1; e.parentNode.style.setProperty('--c', e.value); cancelAnimationFrame(soon); soon = requestAnimationFrame(() => making === m && room.dress(m.look)); }; e.onchange = () => { e.oninput(); again(`[data-own=${k}]`); };
  });
  page.querySelectorAll('[data-kid]').forEach(b => { b.onclick = () => { Object.assign(m.look, b.dataset.kid === 'girl' ? { face: 1, hair: 2, legs: 1, shirt: 0, legsColor: 0 } : { face: 2, hair: 0, legs: 0, shirt: 3, legsColor: 2 }); sfx.tap(); room.dress(m.look); again(`[data-kid=${b.dataset.kid}]`); }; });
  page.querySelectorAll('[data-first]').forEach(b => { b.onclick = () => { m.starter = b.dataset.first; sfx.cry(m.starter); room.friend(m.starter); again(`[data-first=${m.starter}]`); }; });
}

// ---------- on the island ----------
async function start(s) { ui.full(); screen.innerHTML = `<div class="game trip"><div class="banner"><strong class="small">${t('Off to the island…')}</strong></div></div>`; menuMusic(null); await pause(60); await preload(s.team); trip = new Trip(s); if (!s.told) trip.guide(); else trip.legend(); }

/** Two fingers, the wheel with Ctrl, or the − and ＋ buttons make the map smaller (down to the whole island) or larger. */
function zoomMap(box, island, buttons) {
  const high = box.clientHeight, least = () => Math.min(box.clientWidth, high * 4 / 3), dress = wide => { island.style.setProperty('--pin', Math.max(0.5, Math.min(1, wide / 900))); island.classList.toggle('far', wide < 700); };
  let wide = island.offsetWidth, last = 0; box.style.height = high + 'px'; island.style.width = wide + 'px'; box.classList.add('zoomable'); dress(wide);
  const zoom = (to, px = box.clientWidth / 2, py = box.clientHeight / 2) => { // what is under (px, py) stays there
    const a = island.getBoundingClientRect(), b = box.getBoundingClientRect(), u = (b.left + px - a.left) / a.width, v = (b.top + py - a.top) / a.height;
    wide = Math.max(least(), Math.min(Math.max(1800, least()), to)); island.style.width = wide + 'px'; dress(wide); box.scrollLeft = u * wide - px; box.scrollTop = v * wide * 0.75 - py; };
  buttons.forEach(b => { b.onclick = () => zoom(wide * Number(b.dataset.zoom)); });
  const apart = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), mid = e => { const r = box.getBoundingClientRect(); return [(e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top]; };
  box.addEventListener('touchstart', e => { if (e.touches.length === 2) last = apart(e); }, { passive: true });
  box.addEventListener('touchmove', e => { if (e.touches.length !== 2 || !last) return; e.preventDefault(); const d = apart(e); zoom(wide * d / last, ...mid(e)); last = d; }, { passive: false });
  box.addEventListener('touchend', () => { last = 0; });
  box.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = box.getBoundingClientRect(); zoom(wide * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
}
class Trip {
  constructor(save) {
    this.save = save; this.open = true; this.since = 0; this.build();
    this.world = new Safari(ui.stage, { save, input: this.input, pool: ui.visible(), many: matchMedia('(hover: none)').matches ? 4 : 6, box: this.box, tags: this.tags, on: { museum: () => this.enterMuseum(), school: () => this.enterSchool(), port: () => this.tickets(), arcade: () => this.enterArcade(), home: () => this.enterHome(), temple: q => this.enterTemple(q), meet: w => this.meet(w), region: r => this.enter(r), spring: (i, asked) => this.spring(i, asked), nothing: () => this.say(t('There is nothing to use here.'), '', 1200), trainer: q => q.tr.folk ? talkFolk(this, q) : q.tr.rival ? talkRival(this, q) : this.talk(q), treasure: q => treasure(this, q), crater: () => this.say(t('Inside the crater'), t('Climb the ladder to get out.'), 3200), step: (dt, go) => this.step(dt, go), shown: () => this.shown() } });
    ui.stage.startGame(this.world); this.enter(this.world.region); this.team(); errandChip(this);
    this.away = () => { if (document.hidden) this.store(); }; document.addEventListener('visibilitychange', this.away);
    navigator.wakeLock?.request('screen').then(w => { this.open ? this.wake = w : w.release(); }).catch(() => {});
  }
  build() {
    screen.innerHTML = `<div class="game trip"><div class="tags"></div><div class="mine"></div><button class="map" id="mini" title="${t('World Map')}" aria-label="${t('World Map')}"><canvas></canvas><span></span><i class="me"></i></button><div class="tools icons">${[['world', 'World Map'], ['book', 'Sketchbook'], ['medals', 'Medals'], ['gear', 'Settings'], ['quit', 'Leave']].map(([id, n]) => `<button id="${id}" title="${t(n)}">${icon(id)}<span>${t(n)}</span></button>`).join('')}</div><div class="banner" aria-live="polite"></div></div>`;
    this.box = $('.game', screen); this.tags = $('.tags', this.box); this.me = $('.map .me', this.box); this.spot = drawMap($('.map canvas', this.box));
    $('.map span', this.box).innerHTML = S.trainersIn(ui.visible()).map(tr => { const [x, y] = this.spot(...tr.at); return `<i data-el="${tr.el}" class="${this.save.badges[tr.el] ? 'beaten' : ''}" style="left:${x}%;top:${y}%"></i>`; }).join('') + S.mastersIn(ui.visible()).map(q => { const [x, y] = this.spot(...q.at); return `<i data-el="${q.el}" class="temple ${this.save.medals[q.el] ? 'beaten' : ''}" style="left:${x}%;top:${y}%"></i>`; }).join('') + (([x, y]) => `<i class="museum" style="left:${x}%;top:${y}%"></i>`)(this.spot(...MUSEUM.at)) + (([x, y]) => `<i class=\"home\" style=\"left:${x}%;top:${y}%\"></i>`)(this.spot(...HOME.at)) + (([x, y]) => `<i class="rival" style="left:${x}%;top:${y}%"></i>`)(this.spot(...rivalAt(this.save).at)) + (([x, y]) => `<i class="school" style="left:${x}%;top:${y}%"></i>`)(this.spot(...SCHOOL.at)) + (([x, y]) => `<i class="port" style="left:${x}%;top:${y}%"></i>`)(this.spot(...PORT.at)) + (([x, y]) => `<i class="arcade" style="left:${x}%;top:${y}%"></i>`)(this.spot(...ARCADE.at));
    this.input?.close(); this.input = new Input(this.box, { alone: true, pad: 'stick', act: t('Use / Talk') });
    if (!matchMedia('(hover: none)').matches) { // on a PC the button stands on the screen too; on a phone it is one of the pads
      this.box.insertAdjacentHTML('beforeend', `<button class="usebtn">${t('Use / Talk')} <kbd>${sign(0, 'act')}</kbd></button>`);
      $('.usebtn', this.box).onclick = e => { e.currentTarget.blur(); this.input.hits[0] = true; };
    }
    const held = f => () => { sfx.tap(); this.hold(); f(); }; $('#world', this.box).onclick = $('#mini', this.box).onclick = held(() => this.worldMap()); $('#book', this.box).onclick = held(() => this.book()); $('#medals', this.box).onclick = held(() => medalPage(screen, this.save, t(this.hall ? 'Back' : 'Back to the island'), () => this.go())); $('#gear', this.box).onclick = held(() => this.settings()); $('#quit', this.box).onclick = () => { sfx.tap(); this.leave(); };
    removeEventListener('keydown', this.keys); this.keys = e => { if ($('dialog[open]') || this.fight || e.repeat || !e.target.matches?.('body,button')) return; if (e.key === 'Escape') { e.preventDefault(); $('#book', this.box).click(); } }; addEventListener('keydown', this.keys);
  }
  /** Where the player is: the island, or the hall of a painter. */
  get here() { return this.hall || this.world; }
  hold() { this.here.paused = true; } go() { if (this.open && !this.fight) { this.here.paused = false; if (document.activeElement?.closest?.('.trip')) document.activeElement.blur(); } } // or the space bar would press the last button again

  // ---------- the temples ----------
  /** Through the door: the island waits while the hall is on the stage. */
  enterTemple(q) {
    if (this.fight || this.hall) return; const { world } = this; world.live = false; world.unwatch(); this.store(); sfx.door(); clearTimeout(this.quiet); ui.stage.world = null;
    this.hall = new Hall(ui.stage, q, { save: this.save, input: this.input, pool: ui.visible(), on: { talk: () => this.challenge(q), leave: () => this.leaveTemple() } }); this.inside(); ui.stage.startGame(this.hall); this.say(t(q.temple), t('{0} is waiting for you.', q.name), 2600);
  }
  // ---------- the World Map ----------
  /** The painted map with a button on every place. A tap takes the player there. */
  worldMap() {
    this.hold(); const { world, save } = this, pool = ui.visible(); let to = null;
    const all = [{ kind: 'museum', at: MUSEUM.at, up: 16, name: t('Moki Museum'), pic: icon('museum'), go: { q: MUSEUM } },
      { kind: 'school', at: SCHOOL.at, up: 8, name: t('School'), pic: icon('school'), go: { q: SCHOOL } },
      { kind: 'home', at: HOME.at, up: 6, name: t('Home'), pic: icon('home'), go: { q: HOME } },
      { kind: 'arcade', at: ARCADE.at, up: 6, name: t('Arcade'), pic: icon('arcade'), go: { q: ARCADE } },
      { kind: 'port', at: PORT.at, up: 4, name: t('Port'), pic: icon('port'), go: { q: PORT } },
      ...SPRINGS.map((at, i) => ({ kind: 'spring', at, up: 1, name: t(['City fountain', 'Beach spring', 'Volcano spring', 'Forest spring', 'Mountain spring'][i]), pic: icon('drop'), go: { spring: i } })),
      ...S.mastersIn(pool).map(q => ({ kind: 'temple', at: q.at, up: 13, name: t(q.temple), note: `${q.name} · ${t('Lv {0}', q.lv)}`, el: q.el, won: !!save.medals[q.el], pic: `<img src="${medalOf(q.el)}" alt="">`, go: { q } })),
      ...world.people.map(q => ({ kind: 'trainer', at: [q.x, q.z], up: 1, name: q.tr.name, note: `${t('Trainer')} · ${t('Lv {0}', q.tr.lv)}`, el: q.tr.el, won: !!save.badges[q.tr.el], pic: icon('person'), go: { person: q } }))];
    const [mx, my] = onMap(world.pos.x, world.pos.z), spots = all.map(p => onMap(...p.at, p.up));
    const names = all.flatMap((p, i) => p.kind === 'temple' || p.kind === 'museum' || p.kind === 'school' || p.kind === 'home' || p.kind === 'port' || p.kind === 'arcade' ? [-6, 0, 6].map(x => [spots[i][0] + x + (p.el === 'ember' ? -6 : p.el === 'brawl' ? 5 : 0), spots[i][1] - 7.1]) : []); // the names above the houses, see .place in safari.css
    // Trainers step aside, so that no button covers another or a name. Distances in percent of the width; the map is 4:3.
    for (let n = 0; n < 12; n++) all.forEach((p, i) => { if (p.kind === 'trainer') [...spots, ...names].forEach((q, j) => { const s = spots[i], dx = s[0] - q[0], dy = (s[1] - q[1]) * 0.75, d = Math.hypot(dx, dy), far = !all[j] ? 4.1 : all[j].kind === 'temple' || all[j].kind === 'museum' || all[j].kind === 'school' || all[j].kind === 'home' || all[j].kind === 'port' || all[j].kind === 'arcade' ? 6.2 : 5.2; if (i !== j && d < far) { const k = d > 0.01 ? (far - d) / d : 0; s[0] += k ? dx * k : far; s[1] += dy * k / 0.75; } }); });
    ui.dialog(screen, `<header><h2>${t('World Map')}</h2><p>${t('Tap a place to go there.')}</p><div class="zoom"><button type="button" data-zoom="0.7" aria-label="${t('Zoom out')}">−</button><button type="button" data-zoom="1.4" aria-label="${t('Zoom in')}">＋</button></div><button class="shut" aria-label="${t('Close')}">✕</button></header><div class="sheetmap"><div class="island"><img src="img/worldmap.webp" alt="" width="2304" height="1728" draggable="false"><i class="here" style="left:${mx}%;top:${my}%" title="${t('You are here')}"></i>${all.map((p, i) => { const [x, y] = spots[i]; return `<button type="button" class="place at-${p.kind} ${p.won ? 'won' : ''} " data-place="${i}" ${p.el ? `data-el="${p.el}"` : ''} style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" aria-label="${p.name}${p.note ? ', ' + p.note : ''}"><i>${p.pic}</i><span>${p.name}${p.note ? `<small>${p.note}</small>` : ''}</span></button>`; }).join('')}</div></div>
      <footer><span class="at-home"><i>${icon('home')}</i>${t('Home')}</span><span class="at-museum"><i>${icon('museum')}</i>${t('Museum')}</span><span class="at-school"><i>${icon('school')}</i>${t('School')}</span><span class="at-arcade"><i>${icon('arcade')}</i>${t('Arcade')}</span><span class="at-port"><i>${icon('port')}</i>${t('Port')}</span><span class="at-temple"><i>${icon('medals')}</i>${t('Temples')}</span><span class="at-trainer"><i>${icon('person')}</i>${t('Trainers')}</span><span class="at-spring"><i>${icon('drop')}</i>${t('Springs')}</span><span><i class="here"></i>${t('You are here')}</span></footer>`, d => {
      d.classList.add('worldmap'); d.querySelectorAll('[data-place]').forEach(b => { b.onclick = () => { to = all[b.dataset.place]; d.close(); }; }); d.addEventListener('close', () => { if (to && this.open) this.jump(to); else this.go(); }); });
    const box = $('.worldmap .sheetmap', screen), w = $('.island', box); box.scrollLeft = w.offsetWidth * mx / 100 - box.clientWidth / 2; box.scrollTop = w.offsetHeight * my / 100 - box.clientHeight / 2; // on a phone the map is larger than the window
    zoomMap(box, w, box.closest('dialog').querySelectorAll('[data-zoom]'));
  }
  /** Out of the temple or the museum, if the player is in one, and off to another place. */
  jump(p) { if (this.hall) { this.leaveTemple(); if (!this.open) return; } sfx.whoosh(); this.world.jump(p.go); this.store(); this.go(); this.world.grace = 2; this.say(p.name, '', 1800); }

  // ---------- the Arcade ----------
  /** at: the game whose machine the player comes back to. */
  enterArcade(at) {
    if (this.fight || this.hall) return; const { world } = this; world.live = false; world.unwatch(); this.store(); sfx.door(); clearTimeout(this.quiet); ui.stage.world = null;
    this.hall = new Arcade(ui.stage, { at, save: this.save, input: this.input, pool: ui.visible(), on: { near: id => this.say(t(GAMES.find(g => g.id === id).name), t('Press Use / Talk to play.'), 2200), play: id => this.playAt(id), leave: () => this.leaveTemple() } }); this.inside(); ui.stage.startGame(this.hall); this.say(t('Arcade'), t('Walk up to a machine and press Use / Talk.'), 3200);
  }
  /** Leaves Safari for a game and comes back to its machine. The Mok that walks along is the one that plays. */
  playAt(id) {
    const s = this.save; sfx.count(true); this.store(); this.close(); trip = null; ui.leave();
    ui.playGame(id, s.team[0], () => start(s).then(() => trip?.enterArcade(id)));
  }

  // ---------- the port ----------
  /** The lady at the ticket office: the boat does not sail yet. */
  tickets() {
    this.hold(); sfx.tap();
    ui.dialog(screen, `<h2>${t('Ticket office')}</h2><p>${t('The boat to the new island is not available yet. It will come in April, with Mokomo V2.0.')}</p><button class="btn main">${t('See you in April!')}</button>`, d => { d.classList.add('talk', 'tickets'); d.addEventListener('close', () => this.go()); });
  }

  // ---------- home ----------
  /** Into the house. at: where the player stands, after coming back from the mirror or the computer. */
  enterHome(at) {
    if (this.fight || this.hall) return; const { world, save } = this; world.live = false; world.unwatch(); this.store(); sfx.door(); clearTimeout(this.quiet); ui.stage.world = null;
    this.hall = new Home(ui.stage, { at, save, input: this.input, pool: ui.visible(), temples: S.mastersIn(ui.visible()).map(q => ({ el: q.el, won: !!save.medals[q.el] })), badges: S.trainersIn(ui.visible()).map(x => x.el).filter(el => save.badges[el]), on: {
      mirror: () => this.ask(t('Mirror'), t('Do you want to change your looks?'), () => this.away_(change, 'mirror')),
      pc: () => this.ask('Mokopedia', t('Do you want to read the Mokopedia on your computer?'), () => this.away_(ui.openDex, 'pc')),
      shelf: () => { this.hold(); sfx.tap(); medalPage(screen, save, t('Back'), () => this.go()); }, board: () => openPoster(this), leave: () => this.leaveTemple() } }); this.inside(); ui.stage.startGame(this.hall); this.say(t('Home'), t('Your own room: the mirror, the computer, your medals and your poster.'), 3200);
  }
  ask(title, text, yes) {
    this.hold(); sfx.tap(); let ok = false;
    ui.dialog(screen, `<h2>${title}</h2><p>${text}</p><div class="acts"><button type="button" class="btn main" id="yes">${t('Yes')}</button><button class="btn">${t('Maybe later')}</button></div>`, d => { $('#yes', d).onclick = () => { ok = true; d.close(); }; d.addEventListener('close', () => { if (ok && this.open) yes(); else this.go(); }); });
  }
  /** Leaves Safari for a screen of the game and comes back into the house, to the same spot. */
  away_(open, at) {
    const s = this.save; this.store(); this.close(); trip = null; ui.leave();
    const back = () => start(s).then(() => trip?.enterHome(at)); open === change ? change(s, back) : open(back);
  }

  // ---------- the School ----------
  enterSchool() {
    if (this.fight || this.hall) return; const { world } = this; world.live = false; world.unwatch(); this.store(); sfx.door(); clearTimeout(this.quiet); ui.stage.world = null;
    this.hall = new Classroom(ui.stage, { save: this.save, input: this.input, pool: ui.visible(), on: { sit: () => this.lesson(), leave: () => this.leaveTemple() } }); this.inside(); ui.stage.startGame(this.hall); this.say(t('School'), t('Sit down at the desk with the star.'), 2800);
  }
  /** At the desk: the training points, and the attacks of every Mok they can make better. */
  lesson(at = null, mine = {}) {
    const s = this.save, ids = [...s.team, ...Object.keys(s.caught).filter(c => !s.caught[c].grown && !s.team.includes(c)).sort((a, b) => MOKI[a].name.localeCompare(MOKI[b].name, 'pl'))]; at ??= ids[0];
    const m = s.caught[at], f = S.fighter({ cid: at, ...m, hp: 1 }, ''), left = S.POINT_EVERY - (s.levels || 0) % S.POINT_EVERY;
    const row = (x, k, name, value) => { const got = m.up?.[x.id]?.[k] || 0, what = `${t(MOVES[x.id].name)}: ${name}`; return `<div class="up"><span>${name} <b class="num">${value}</b></span><span class="steps" aria-label="${t('{0} of {1} upgrades', x[k], UPGRADE_MAX)}">${'●'.repeat(x[k])}${'○'.repeat(UPGRADE_MAX - x[k])}</span><button type="button" class="sq" data-train="${x.id},${k},-1" aria-label="${t('Take the point back')}: ${what}" ${mine[`${at},${x.id},${k}`] && got ? '' : 'disabled'}>−</button><button type="button" class="sq" data-train="${x.id},${k},1" aria-label="${t('Train')}: ${what}" ${s.points && S.roomFor(x, k) ? '' : 'disabled'}>+</button></div>`; };
    this.hold(); this.dlg?.close(); const d = this.dlg = document.createElement('dialog'); d.className = 'wide lesson'; let turning = false;
    d.innerHTML = `<form method="dialog"><header><h2>${t('Training')}</h2><b class="points">★ ${t('Training points')}: ${s.points}</b></header><p class="dim">${t('A training point makes one attack of one Mok better. The next point comes after {0} more levels of your Moki.', left)}</p>
      <div class="pupils" role="group" aria-label="${t('Your Moki')}">${ids.map(c => `<button type="button" data-pupil="${c}" aria-pressed="${c === at}" aria-label="${MOKI[c].name}" title="${MOKI[c].name}"><img src="${thumb(c)}" alt=""><span>${MOKI[c].name}</span></button>`).join('')}</div>
      <p class="stats"><b>${MOKI[at].name}</b> ${typesOf(MOKI[at]).map(ui.elChip).join(' ')} <span>${t('Lv {0}', m.lv)}</span><span>${t('Health')} <b class="num">${f.max}</b></span><span>${t('Attack')} <b class="num">${f.s.atk}</b></span><span>${t('Defence')} <b class="num">${f.s.def}</b></span></p>
      <div class="lessons">${S.trained(at, m.lv, m.up).map(x => { const u = upgraded(x); return `<div class="course" data-el="${u.el}"><header><b>${t(u.name)}</b>${ui.elChip(u.el)}</header><small>${t(u.text)}</small>${u.power || u.heal ? row(x, 'p', u.heal ? t('Heals %') : t('Power'), u.power || u.heal) : ''}${u.kind === 'hit' ? row(x, 'a', t('Hits %'), u.acc) : ''}${row(x, 'u', t('Uses'), u.uses)}</div>`; }).join('')}</div><button class="btn main">${t('Stand up')}</button></form>`;
    const turn = to => { turning = true; const y = d.scrollTop, x = $('.pupils', d).scrollLeft; this.lesson(to, mine); this.dlg.scrollTop = y; $('.pupils', this.dlg).scrollLeft = x; };
    d.onclose = () => { d.remove(); if (!turning) { this.dlg = null; this.go(); } }; screen.append(d); d.showModal();
    d.querySelectorAll('[data-pupil]').forEach(b => { b.onclick = () => { sfx.tap(); turn(b.dataset.pupil); }; });
    d.querySelectorAll('[data-train]').forEach(b => { b.onclick = () => { const [id, k, by] = b.dataset.train.split(','), key = `${at},${id},${k}`; if (!S.train(s, at, id, k, Number(by))) return; mine[key] = (mine[key] || 0) + Number(by); by > 0 ? sfx.up() : sfx.tap(); this.store(); this.hall.write(); turn(at); $(`[data-train="${b.dataset.train}"]:not(:disabled)`, this.dlg)?.focus({ preventScroll: true }); }; });
  }

  // ---------- the museum ----------
  async enterMuseum() {
    if (this.fight || this.hall) return; const { world } = this; world.live = false; world.unwatch(); this.store(); sfx.door(); clearTimeout(this.quiet); ui.stage.world = null; ui.toast('');
    this.hall = new Museum(ui.stage, { save: this.save, input: this.input, box: this.box, pool: ui.visible(), name: floorName, on: { show: c => this.exhibit(c), film: el => this.television(el), painter: el => { const q = S.MASTERS.find(x => x.el === el); this.say(q.name, `${ui.elChip(el)} ${t(q.says)}`, 4200); }, soon: () => this.say(t('Exhibit in preparation'), t('Who will hang here? Meet all the painters in their temples, and the curtains will fall.'), 4200), artist: id => this.say(t(ARTISTS[id].name), t(ARTISTS[id].text), 4200), desk: () => this.floors(true), lift: () => this.floors(false), floor: (n, how) => this.travel(n, how), leave: () => this.leaveTemple() } }); this.inside(); ui.stage.startGame(this.hall); await this.travel(0, 'door');
  }
  /** To another floor. The screen is dark while the statues are put up. */
  async travel(n, how) {
    const h = this.hall; if (this.moving) return; this.moving = true; this.hold(); const e = document.createElement('div'); e.className = 'riding'; e.innerHTML = `<b>${n || t('Moki Museum')}</b><span>${ui.esc(h.title(n))}</span>`; this.box.append(e); if (how !== 'door') sfx.whoosh(); await pause(260);
    const ok = await h.load(n, how).catch(x => { console.error(x); return false; }); this.moving = false; if (!ok || !this.open) return e.remove(); if (how === 'lift') sfx.count(true); await pause(120); e.classList.add('off'); setTimeout(() => e.remove(), 450); this.go();
    const g = h.galleries[n - 1 - h.first]; n ? this.say(ui.esc(h.label(n)), g ? t('{0} Moki in this gallery', g.ids.length) : h.masters.some(q => S.metPainter(this.save, q)) ? t('Walk up to a television, and the film begins.') : t('Meet the painters in their temples, and their places here will open.'), g ? 2600 : 3600) : how === 'door' && this.say(t('Moki Museum'), t('Ask at the desk which floor shows which artist.'), 3200);
  }
  /** The buttons of the elevator, or the same list at the reception. */
  floors(desk) {
    const h = this.hall; this.hold(); sfx.tap(); let to = null; const row = (n, name, ids, small = ids ? t('{0} Moki', ids.length) : t('Entrance and exit')) => `<button type="button" data-floor="${n}" ${n === h.floor ? 'aria-current="true"' : ''}><b class="num">${n || 'P'}</b><span>${name}<small>${small}</small></span></button>`;
    ui.dialog(screen, `<h2>${desk ? t('Welcome to the museum!') : t('Elevator')}</h2><p>${desk ? t('Every artist has a floor. Take the stairs or the elevator, or tap a floor and I will take you there.') : t('Which floor would you like to see?')}</p><div class="floors">${h.galleries.map((g, i) => row(i + 1 + h.first, ui.esc(floorName(g.box)), g.ids)).reverse().join('')}${h.first ? row(1, t('The seven painters'), null, t('Pictures and films')) : ''}${row(0, t('Reception'))}</div><button class="btn">${t('Stay here')}</button>`, d => {
      d.classList.add('liftpanel'); d.querySelectorAll('[data-floor]').forEach(b => { b.onclick = () => { const n = Number(b.dataset.floor); if (n !== h.floor) to = n; d.close(); }; }); d.addEventListener('close', () => { if (to === null) this.go(); else if (this.open) this.travel(to, 'lift'); }); });
    $('dialog.liftpanel [data-floor]:not([aria-current])', screen)?.focus();
  }
  /** A television in the museum: the film of a painter the player has met, as often as they like. */
  async television(el) { const q = S.MASTERS.find(x => x.el === el), pool = ui.visible(); if (this.watching || !hasFilm(el, pool)) return; this.watching = true; this.hold(); clearTimeout(this.quiet); $('.banner', this.box).innerHTML = ''; sfx.tap(); await playFilm(screen, q, pool); this.watching = false; (this.save.films ??= {})[el] = true; this.store(); this.go(); }
  /** What the Mokopedia tells about a Mok, with its drawing. */
  exhibit(cid) {
    const c = MOKI[cid]; this.hold(); sfx.cry(cid); const now = ui.stage.portraits([cid], 660, 540)[cid];
    ui.dialog(screen, `<div class="exhibit" data-el="${c.el}"><div class="pair">${c.drawing ? `<figure><img src="${c.drawing}" alt="${t('The drawing of {0}', c.name)}"><figcaption>${t('Drawing')}</figcaption></figure>` : ''}<figure><img class="now" src="${now}" alt=""><figcaption>${t('In the game')}</figcaption></figure></div><div class="info">${ui.mokInfo(c)}</div></div><button class="btn main">${t('Close')}</button>`, d => { d.classList.add('wide', 'exhibition'); d.addEventListener('close', () => this.go()); }); $('dialog.exhibition', screen).scrollTop = 0;
  }
  inside() { this.box.classList.toggle('inside', !!this.hall); }
  leaveTemple() {
    const { q } = this.hall; sfx.door(); this.hall = null; this.inside(); ui.stage.startGame(this.world); this.world.resume({ box: this.box, tags: this.tags, input: this.input }); this.world.outside(q); this.lead(); this.team(); errandChip(this); this.store(); if (this.world.detail.id !== ui.stage.detail) this.again();
  }
  /** The painter tells the story and offers a battle. */
  challenge(q) {
    const s = this.save, pool = ui.visible(), won = s.medals[q.el]?.n || 0, wait = S.medalsMissing(q, s, pool), team = S.paintersTeam(q, pool, won), level = S.teamLevel(s), fair = S.fairLevel(q, won); this.hold(); sfx.tap(); let yes = false;
    ui.dialog(screen, `<h2>${q.name}</h2><p>${ui.elChip(q.el)} ${won ? t('Your medal shines beautifully! My Moki have trained. Shall we fight again?') : t(q.says)}</p>${won || wait ? '' : `<p>${t('Beat my team, and the medal is yours.')}</p>`}<div class="rivals">${team.map(m => `<figure><img src="${thumb(m.cid)}" alt="${MOKI[m.cid].name}"><b>${MOKI[m.cid].name}</b><small>${t('Lv {0}', m.lv)}</small></figure>`).join('')}</div>
      <p class="advice ${level < fair ? 'young' : ''}"><b>${wait ? t('I am the last of the seven. Win the other medals first. Still missing: {0}', wait) : level < fair ? s.team.length < S.TEAM ? t('You need three Moki of about level {0}. Your team is not ready yet.', fair) : t('Your Moki are still too young. Train all three to about level {0}.', fair) : t('Your team is ready for this battle!')}</b></p><div class="acts">${wait ? '' : `<button type="button" class="btn main" id="yes">${t('Fight!')}</button>`}<button class="btn">${wait ? t('Close') : t('Maybe later')}</button></div>`,
      d => { d.classList.add('talk'); if (!wait) $('#yes', d).onclick = () => { yes = true; d.close(); }; d.addEventListener('close', async () => { if (yes && !s.films?.[q.el] && hasFilm(q.el, pool)) { await playFilm(screen, q, pool); (s.films ??= {})[q.el] = true; this.store(); if (!this.open) return; } this.go(); if (yes) this.meet({ tr: q, master: true, team, at: 0, ...team[0], force: S.masterForce(q, level, won), arena: q.arena, region: this.world.region }); }); });
  }
  /** Losing against a trainer or a painter, or giving up, changes nothing: everybody is as fit as before. */
  restore(w) { for (const [c, hp] of Object.entries(w.before || {})) if (this.save.caught[c]) this.save.caught[c].hp = hp; }
  store() { const p = this.world?.pos; if (p) this.save.at = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]; keep(this.save); }
  shown() { const p = this.world.pos, [x, y] = this.spot(p.x, p.z); if (this.me.isConnected) this.me.style.cssText = `left:${x}%;top:${y}%;rotate:${(Math.PI - this.world.yaw).toFixed(2)}rad`; }
  /** The three Moki of the team, top left. */
  team() { const s = this.save, html = `<b>${ui.esc(s.name)}</b><span>${t('{0} of {1} Moki', count(s), total(s))}</span><div>${s.team.map(c => { const m = s.caught[c]; return `<figure class="${m.hp < 0.03 ? 'out' : ''}"><img src="${thumb(c)}" alt="${MOKI[c].name}"><i><u style="width:${Math.round(m.hp * 100)}%" class="${m.hp < 0.25 ? 'low' : m.hp < 0.5 ? 'mid' : ''}"></u></i><small>${t('Lv {0}', m.lv)}</small></figure>`; }).join('')}</div>`, box = $('.mine', this.box); if (box && box.innerHTML !== html && this.mine !== html) { this.mine = html; box.innerHTML = html; } }
  say(big, small = '', ms = 2200) { const b = $('.banner', this.box); if (!b) return; b.innerHTML = `<strong class="small">${big}</strong>${small ? `<p>${small}</p>` : ''}`; clearTimeout(this.quiet); this.quiet = setTimeout(() => { b.innerHTML = ''; }, ms); }
  enter(r) { const R = S.REGIONS[r], els = [...new Set(S.startersIn(ui.visible()).filter(c => S.regionsOf(c).includes(r)).flatMap(c => typesOf(MOKI[c])))]; this.say(t(R.name), els.length ? `${t('Here live:')} ${els.map(ui.elChip).join(' ')}` : t('No wild Moki here. The fountain heals your team.'), 3400); this.tune(r); this.store(); }
  /** The music of a region. It goes on where it was after a battle or a walk, and changes when a song has been heard long enough. */
  tune(r) { this.hush(); this.region = r; const { songs } = S.REGIONS[r]; goOnMusic(this.held[r], songs, songs[0]); }
  hush() { if (this.region) (this.held ??= {})[this.region] = holdMusic(); this.held ??= {}; this.region = null; }
  spring(i, asked) {
    const s = this.save, hurt = s.team.some(c => s.caught[c].hp < 0.995); s.spring = i; for (const m of Object.values(s.caught)) m.hp = 1; this.team(); this.store(); if (hurt) { sfx.heal(); this.world.healed(); this.say(t('Everybody is fit again!'), '', 1700); }
    else if (asked) this.say(t('Everybody is fit already.'), '', 1500);
  }
  step(dt) { const s = this.save; for (const c of s.team) { const m = s.caught[c]; m.hp = Math.min(1, m.hp + dt * 0.005); } if ((this.since += dt) > 1) { const n = Math.floor(this.ticks = (this.ticks || 0) + 1); this.since = 0; this.team(); if (n % 12 === 0) this.store(); } }

  // ---------- battles ----------
  /** A trainer is close: a word, a look at the team, and the choice to fight or not. */
  talk(q) {
    const { tr } = q, { badges } = this.save, pool = ui.visible(), won = badges[tr.el] || 0, wait = S.waitsFor(tr, badges, pool), team = S.teamOf(tr, pool, won); this.hold(); sfx.tap(); let yes = false;
    ui.dialog(screen, `<h2>${tr.name}</h2><p>${ui.elChip(tr.el)} ${won ? t('You were great! Shall we fight again? My Moki have trained.') : tr.last ? t('I am the champion of this island.') : t('This is my favourite type! Do you want to fight against my team?')}</p><div class="rivals">${team.map(m => `<figure><img src="${thumb(m.cid)}" alt="${MOKI[m.cid].name}"><b>${MOKI[m.cid].name}</b><small>${t('Lv {0}', m.lv)}</small></figure>`).join('')}</div>${wait ? `<p><b>${t('Win the other badges first. Still missing: {0}', wait)}</b></p>` : ''}<div class="acts">${wait ? '' : `<button type="button" class="btn main" id="yes">${t('Fight!')}</button>`}<button class="btn">${wait ? t('Close') : t('Maybe later')}</button></div>`,
      d => { d.classList.add('talk'); if (!wait) $('#yes', d).onclick = () => { yes = true; d.close(); }; d.addEventListener('close', () => { this.world.grace = Math.max(this.world.grace, 1); this.go(); if (yes) this.meet({ tr, team, at: 0, ...team[0], region: q.region }); }); });
  }
  async meet(w) {
    const { world, save } = this; if (w.master) for (const c of save.team) save.caught[c].hp = 1; const first = save.team.find(c => save.caught[c].hp >= 0.03); if (this.fight || !first) { world.grace = 3; return; } if (w.tr) w.before = Object.fromEntries(save.team.map(c => [c, save.caught[c].hp])); if (this.hall) this.hall.live = false;
    this.fight = true; world.live = false; this.hush(); sfx.cry(w.cid, 0.9); this.store(); clearTimeout(this.quiet); $('.banner', this.box).innerHTML = `<strong class="small">${w.tr ? t('{0} wants to fight!', w.tr.name) : t('A wild {0}!', MOKI[w.cid].name)}</strong>`; this.box.classList.add('flash'); await pause(900); if (!this.open) return;
    this.input.close(); world.unwatch(); ui.stage.world = null; // the island waits while the battle is on the stage
    ui.begin(new WildFight(this, w, first));
  }
  /** After a battle: back to the place where it began, or to the last spring when nobody was left. */
  back(w, lost) {
    const ripe = this.ripe || []; this.ripe = [];
    ui.endFight(); if (!w.tr) this.world.remove(w); else if (!w.won) this.restore(w); if (!this.open) return; ui.full(); this.mine = ''; this.build(); this.fight = null; const after = () => this.growing(ripe, () => { if (w.crowned) w.master ? this.ending() : this.champion(); else this.full(); });
    if (this.hall) { this.inside(); ui.stage.startGame(this.hall); this.hall.resume({ input: this.input }); this.lead(); this.team(); this.tune(this.world.region); this.store(); return after(); }
    lost &&= !w.tr; ui.stage.startGame(this.world);
    if (lost) { for (const m of Object.values(this.save.caught)) m.hp = 1; this.world.toSpring(this.save.spring); this.world.region = 'city'; }
    this.world.resume({ box: this.box, tags: this.tags, input: this.input }); if (w.tr?.rival) this.world.placeRival(); this.lead(); this.team(); errandChip(this); this.world.other = 0; this.tune(this.world.region); this.store();
    if (lost) { sfx.heal(); this.say(t('Back at the spring'), t('Everybody is fit again!'), 2800); } else after();
  }
  lead() { if (this.hall) this.hall.follow(this.save.team[0]); else this.world.follow(this.save.team[0]); }
  /** Is the whole book full now? */
  full() { if (!this.save.done && ui.visible().every(c => this.save.caught[c])) this.finale(); }
  /** Asks one Mok after the other whether it may grow, then goes on with after(). */
  growing(list, after) { const s = this.save, cid = list.find(c => S.canGrow(s, c, ui.visible())); if (!cid) return after?.(); this.growUp(cid, () => this.growing(list.slice(list.indexOf(cid) + 1), after)); }
  /** A Mok is old enough: the player decides, then sees how it changes. */
  growUp(cid, after) {
    this.hold(); const s = this.save, a = MOKI[cid].name, forms = S.formsOf(cid); let to = cid; preload(forms); sfx.cry(cid);
    ui.dialog(screen, `<h2 aria-live="polite">${t('{0} wants to grow!', a)}</h2><div class="growing"><img src="${thumb(cid)}" alt="${a}"><img src="${thumb(cid)}" alt=""></div><p>${t('It keeps its level, but looks different and learns other attacks.')}${forms.length > 1 ? ` ${t('Nobody knows beforehand who it will be!')}` : ''}</p><div class="acts"><button type="button" class="btn main" id="grow">${t('Let it grow!')}</button><button class="btn">${t('Not yet')}</button></div>`, d => {
      d.classList.add('grower'); d.addEventListener('close', () => { this.go(); after?.(to); });
      $('#grow', d).onclick = async () => {
        to = S.grow(s, cid, ui.visible()); const b = MOKI[to].name; $('.growing img + img', d).src = thumb(to); this.store(); $('.acts', d).style.visibility = 'hidden'; $('p', d).innerHTML = '&nbsp;'; $('.growing', d).classList.add('go'); d.oncancel = e => e.preventDefault(); sfx.charge?.('fairy');
        await pause(2600); if (!this.open) return; sfx.win(); sfx.cry(to); $('h2', d).textContent = t('{0} has become {1}!', a, b); $('.growing', d).className = 'growing done'; $('p', d).innerHTML = `${typesOf(MOKI[to]).map(ui.elChip).join(' ')}`; $('.acts', d).innerHTML = `<button class="btn main">${t('Go on')}</button>`; $('.acts', d).style.visibility = ''; $('.acts button', d).focus(); d.oncancel = null;
        await preload([to]); if (!this.open) return; this.lead(); this.team();
      }; });
  }
  finale() { this.save.done = true; this.store(); this.hold(); sfx.win(); ui.dialog(screen, `<h2>${t('You caught them all!')}</h2><p>${t('{0}, your sketchbook is full. All {1} Moki are your friends now.', ui.esc(this.save.name), count(this.save))}</p><div class="crowd">${Object.keys(this.save.caught).map(c => `<img src="${thumb(c)}" alt="${MOKI[c].name}">`).join('')}</div><button class="btn main">${t('Hooray!')}</button>`, d => { d.classList.add('wide'); d.addEventListener('close', () => this.go()); }); }

  champion() { this.hold(); sfx.win(); ui.dialog(screen, `<h2>${t('All badges are yours!')}</h2><p>${t('{0} has beaten every trainer on the island.', ui.esc(this.save.name))}</p><div class="crowd">${this.save.team.map(c => `<img src="${thumb(c)}" alt="${MOKI[c].name}">`).join('')}</div>${badgeRow(this.save)}<button class="btn main">${t('Hooray!')}</button>`, d => { d.addEventListener('close', () => { this.go(); if (!this.save.done && ui.visible().every(c => this.save.caught[c])) this.finale(); }); }); }
  /** All seven medals: the end of the story. The player may still go on. */
  ending() {
    const s = this.save, all = S.mastersIn(ui.visible()); s.crowned = true; this.store(); this.hold(); sfx.win(); setTimeout(() => this.open && sfx.win(), 1500);
    ui.dialog(screen, `<div class="paint" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i * 0.37 % 4).toFixed(2)}s;--c:${['#e4573d', '#ffd23f', '#4fa85a', '#2f8fd0', '#a86bd0', '#ee7fa6'][i % 6]}"></i>`).join('')}</div><h2>${t('You are the strongest painter of the Mokiworld!')}</h2><p>${t('{0}, all seven painters bow to you. From today on, your sketchbook tells the story of the Moki.', ui.esc(s.name))}</p><div class="medals small">${all.map(q => medal(q, true)).join('')}</div><div class="crowd">${s.team.map(c => `<img src="${thumb(c)}" alt="${MOKI[c].name}">`).join('')}</div><p class="dim">${t('The End')} · ${t('{0} of {1} Moki', count(s), total(s))} · ${t('Battles won: {0}', s.wins)}</p><p>${t('You can still go on: catch the missing Moki, or fight the painters again.')}</p><button class="btn main">${t('Hooray!')}</button>`, d => { d.classList.add('wide', 'ending'); d.addEventListener('close', () => { this.go(); this.full(); }); });
  }

  // ---------- the sketchbook ----------
  book(at = null) {
    const s = this.save, ids = [...new Set([...Object.keys(s.caught), ...ui.visible()])].sort((a, b) => !!s.caught[b] - !!s.caught[a] || s.team.includes(b) - s.team.includes(a) || MOKI[a].name.localeCompare(MOKI[b].name, 'pl')); at ??= s.team[0];
    this.dlg?.close(); const d = this.dlg = document.createElement('dialog'); d.className = 'wide pages'; d.setAttribute('aria-labelledby', 'pagesname'); let turning = false;
    const m = s.caught[at], inTeam = s.team.includes(at), ripe = S.canGrow(s, at, ui.visible()), grows = S.GROWS[at], young = S.isGrown(at, ui.visible()) && S.youngOf(at), moves = S.learning(at);
    d.innerHTML = `<form method="dialog"><header><h2 id="pagesname">${t('Sketchbook of {0}', ui.esc(s.name))}</h2><b class="num">${t('{0} of {1} Moki', count(s), total(s))}</b></header><div class="spread"><div class="grid" role="group" aria-label="${t('Sketchbook')}">${ids.map(c => `<button type="button" data-page="${c}" class="${s.caught[c] ? '' : 'dark'}" aria-pressed="${c === at}" aria-label="${s.caught[c] ? MOKI[c].name : t('Not caught yet')}"><img src="${thumb(c)}" alt="">${s.team.includes(c) ? `<i>${s.team.indexOf(c) + 1}</i>` : ''}<span>${s.caught[c] ? MOKI[c].name : '?'}</span></button>`).join('')}</div>
      <section>${m ? `<div class="entry"><img src="${thumb(at)}" alt=""><div><h3>${MOKI[at].name}</h3><p>${typesOf(MOKI[at]).map(ui.elChip).join(' ')}</p>${m.grown ? '' : `<p><b>${t('Lv {0}', m.lv)}</b> · ${m.lv >= S.TOP ? t('Highest level') : t('{0} points to the next level', S.xpFor(m.lv) - m.xp)}</p><div class="bar"><i style="width:${m.lv >= S.TOP ? 100 : m.xp / S.xpFor(m.lv) * 100}%"></i></div>`}</div></div>
        ${m.grown ? '' : `<div class="lineup" role="group" aria-label="${t('Lineup')}"><b>${t('Lineup')}</b>${Array.from({ length: S.TEAM }, (_, i) => `<button type="button" class="btn" data-slot="${i}" aria-pressed="${s.team[i] === at}" ${i < s.team.length + (inTeam ? 0 : 1) ? '' : 'disabled'}>${i + 1}</button>`).join('')}<button type="button" class="btn" id="rest" ${inTeam && s.team.length > 1 ? '' : 'disabled'}>${t('Remove')}</button></div>`}
        <ul>${moves.map((x, i) => { const lv = S.UNLOCK[i] ?? S.UNLOCK.at(-1), ok = m.lv >= lv; return `<li class="${ok ? '' : 'later'}" data-el="${MOVES[x.id].el}"><b>${t(MOVES[x.id].name)}</b><span>${ok ? t(MOVES[x.id].text) : t('Learns it at level {0}', lv)}</span></li>`; }).join('')}</ul>
        ${m.grown ? `<p>${t('It has grown into {0}. You can catch another one.', S.formsOf(at).filter(c => s.caught[c]).map(c => MOKI[c].name).join(' + '))}</p>` : grows && !ripe && m.lv < grows[1] ? `<p>${t('It can grow at level {0}.', grows[1])}${S.formsOf(at).length > 1 ? ` ${t('Nobody knows beforehand who it will be!')}` : ''}</p>` : ''}<div class="acts">${ripe ? `<button type="button" class="btn main" id="ripe">${t('Let it grow!')}</button>` : ''}</div>`
      : `<div class="entry dark"><img src="${thumb(at)}" alt=""><div><h3>?</h3><p>${t('Not caught yet')}</p><p>${young ? s.caught[young] ? t('{0} grows into this Mok at level {1}.', MOKI[young].name, S.GROWS[young][1]) : t('It does not live in the wild. Another Mok grows into it.') : `${t('Look for it here:')} <b>${S.regionsOf(at).map(r => t(S.REGIONS[r].name)).join(', ')}</b>`}</p></div></div>`}</section></div>${badgeRow(s)}<button class="btn main">${t(this.hall ? 'Back' : 'Back to the island')}</button></form>`;
    const turn = to => { turning = true; const y = $('.grid', d).scrollTop; this.book(to); $('.grid', this.dlg).scrollTop = y; $(`[data-page="${to}"]`, this.dlg)?.focus({ preventScroll: true }); }, change = f => { f(); sfx.cry(at); this.lead(); this.team(); this.store(); turn(at); };
    d.onclose = () => { d.remove(); if (!turning) { this.dlg = null; this.go(); if (this.open) this.full(); } }; screen.append(d); d.showModal(); d.querySelectorAll('[data-page]').forEach(b => { b.onclick = () => { sfx.tap(); turn(b.dataset.page); }; });
    const on = (id, f) => { const b = $('#' + id, d); if (b) b.onclick = () => change(f); }; if (ripe) $('#ripe', d).onclick = () => { turning = true; d.close(); this.growUp(at, to => { this.hold(); this.book(to); }); }; on('rest', () => { s.team = s.team.filter(c => c !== at); });
    // A Mok of the lineup changes places with the one that stands there; another one takes the place, or joins at the end
    d.querySelectorAll('[data-slot]').forEach(b => { b.onclick = () => change(() => { const k = Number(b.dataset.slot), team = [...s.team], was = team.indexOf(at); if (was >= 0) [team[was], team[k]] = [team[k], at]; else team[k] = at; s.team = team; }); });
  }
  guide() {
    this.hold(); const touch = matchMedia('(hover: none)').matches, cap = (s, w = '') => `<kbd class="${w}">${s}</kbd>`, keys = i => `<span class="cross"><i>${cap(sign(i, 'up'))}</i><i>${cap(sign(i, 'left'))}${cap(sign(i, 'down'))}${cap(sign(i, 'right'))}</i></span>`;
    ui.dialog(screen, `<h2>${t('Welcome to Safari!')}</h2><ol><li><i>🏝️</i><p>${t('Walk around the island. Every region has its own wild Moki.')}</p></li><li><i>⚔️</i><p>${t('Walk into a wild Mok, or press Use / Talk next to it, to start a battle. Make it tired, but do not knock it out.')}</p></li><li><i>✏️</i><p>${t('Then open the sketchbook and draw around it. The better your drawing, the sooner it stays with you.')}</p></li><li><i>🏅</i><p>${t('Trainers have teams of three. Win a badge from each of them.')}</p></li><li><i>🏛️</i><p>${t('Seven painters live in seven temples. Win all their medals to finish the game.')}</p></li><li><i>🌱</i><p>${t('Some Moki grow into another one at a certain level. You never meet those in the wild.')}</p></li><li><i>🎓</i><p>${t('When your Moki grow stronger, you get training points. Sit down at the School to use them.')}</p></li><li><i>💧</i><p>${t('Tired Moki get fit again at a spring.')}</p></li></ol>
      <div class="ctls"><section style="--c:var(--torch)">${touch ? `<div class="ctl"><span class="caps"><span class="tstick"><i></i></span></span><b>${t('Walk')}</b></div><div class="ctl"><span class="caps">👆</span><b>${t('Drag on the right side to look around')}</b></div>` : `<div class="ctl"><span class="caps">${keys(0)}<em>${t('or')}</em>${keys(1)}</span><b>${t('Walk')}</b></div><div class="ctl"><span class="caps">${cap(sign(0, 'act'), 'wide')}<em>${t('or')}</em>${cap(sign(1, 'act'), 'wide')}</span><b>${t('Use / Talk')}</b></div><div class="ctl"><span class="caps">${MOUSE}</span><b>${t('Drag to look around, turn the wheel to go nearer')}</b></div><div class="ctl"><span class="caps">${cap('Esc', 'wide')}</span><b>${t('Sketchbook')}</b></div>`}</section></div><button class="btn main" autofocus>${t('Let’s go!')}</button>`, d => { d.classList.add('rules', 'hello'); d.addEventListener('close', () => { this.save.told = true; this.store(); this.go(); this.legend(); }); });
  }
  /** The story of the seven painters, told once. */
  legend() {
    if (this.save.legend || !S.mastersIn(ui.visible()).length) return; this.hold(); ui.dialog(screen, `<h2>${t('The seven painters')}</h2><div class="medals small">${S.mastersIn(ui.visible()).map(q => medal(q, true)).join('')}</div><p>${t('Long ago, seven painters came to this island. Their pictures were beautiful, but they never moved. Then four strangers with hidden faces drew the first Moki, and those drawings came to life.')}</p><p>${t('The painters still live here, each in a temple of their own. Train your Moki, find the temples on the map and win the seven medals. Then you will be the strongest painter of the Mokiworld!')}</p><button class="btn main">${t('Let’s go!')}</button>`, d => { d.classList.add('legend'); d.addEventListener('close', () => { this.save.legend = true; this.store(); this.go(); }); });
  }
  /** Builds the island anew, with other details or for another adventure. */
  again(s = this.save, then) { this.store(); this.close(); trip = null; start(s).then(then); }
  /** Sound, details, and the adventure as a file. */
  settings() {
    const was = ui.stage.detail, lang = getLang(); let next = null, help = false;
    ui.dialog(screen, `<h2>${t('Settings')}</h2><div class="cols"><section><h3>${t('Sound')}</h3>${ui.soundRows()}</section><section><h3>${t('Details')}</h3>${ui.detailRow()}</section><section class="tongue"><h3>Language / Język</h3>${ui.langRow()}</section><section class="files"><h3>${t('Your adventure')}</h3><p class="dim">${t('It saves itself all the time. A file takes it to another computer.')}</p><div class="acts"><button type="button" class="btn" id="tofile">${icon('save')} ${t('Save as a file')}</button><button type="button" class="btn" id="unfile">${icon('load')} ${t('Load a file')}</button></div><input type="file" id="file" accept=".json,application/json" hidden></section></div><button type="button" class="btn" id="howto">${icon('help')} ${t('Help')}</button><button class="btn main">${t('Done')}</button>`, d => {
      d.classList.add('setwin'); ui.wireSound(d); ui.wireDetail(d); ui.wireLang(d);
      $('#howto', d).onclick = () => { sfx.tap(); help = true; d.close(); };
      $('#tofile', d).onclick = () => { sfx.tap(); this.store(); download(this.save); };
      $('#unfile', d).onclick = () => { sfx.tap(); if (slots().length >= S.SLOTS) return say(t('All {0} places for adventures are taken. Delete one first: Leave, then Delete.', S.SLOTS)); $('#file', d).click(); };
      const say = text => { $('.files p', d).textContent = text; $('.files p', d).className = 'warn'; }; // a toast would be hidden behind the window
      $('#file', d).onchange = async e => { const s = await readFile(e.target); if (s === null) { sfx.no(); return say(t('This file is not a Safari adventure.')); } if (s) { next = s; d.close(); } };
      d.addEventListener('close', () => { if (!this.open) return; if (next) { sfx.up(); ui.toast(t('The adventure of {0} has been loaded.', next.name)); this.again(next); } else if (getLang() !== lang) { if (this.hall) this.leaveTemple(); if (this.open) this.again(this.save, () => trip.settings()); } else if (ui.stage.detail !== was && !this.hall) this.again(); else if (help) this.guide(); else this.go(); }); // in a temple the island is built anew on the way out
    });
  }
  leave() { this.store(); this.close(); trip = null; ui.leave(); ui.toast(t('Your adventure is saved.')); }
  close() { this.open = false; clearTimeout(this.quiet); this.dlg?.close(); removeEventListener('keydown', this.keys); document.removeEventListener('visibilitychange', this.away); this.input.close(); this.wake?.release().catch(() => {}); stopMusic(); if (this.hall) this.world.dispose(); ui.stage.hide(); screen.innerHTML = ''; }
}

// ---------- a battle with a wild Mok ----------
const MOUSE = `<svg viewBox="0 0 44 60" width="32" height="44" aria-hidden="true"><rect x="3" y="3" width="38" height="54" rx="19" fill="#fff3d6" stroke="#1d2a30" stroke-width="4"/><path d="M22 3a19 19 0 0 0-19 19v4h19z" fill="var(--c)" stroke="#1d2a30" stroke-width="4"/><rect x="19" y="12" width="6" height="11" rx="3" fill="#1d2a30"/></svg>`;
const wild = Fight => class extends Fight {
  constructor(trip, w, first) {
    const s = trip.save, side = c => ({ cid: c, ...s.caught[c] });
    super({ st: S.wildBattle(side(first), { cid: w.cid, lv: w.lv }, [t('Lv {0}', s.caught[first].lv), t('Lv {0}', w.lv)], undefined, w.tr ? w.force ??= S.forceOf(w.tr) : true), side: 0, arena: w.arena || S.REGIONS[w.region].arena, at: performance.now() + 700, net: null });
    Object.assign(this, { trip, w, used: new Set([first]), beaten: [] });
  }
  get save() { return this.trip.save; }
  music() { startMusic(nextSong(ARENA_SONGS), this.at, () => this.clock(), ARENA_SONGS); } // another song in every battle
  opening() { return this.w.tr ? t('{0} wants to fight!', this.w.tr.name) : t('A wild {0}!', MOKI[this.w.cid].name); }
  async start() { const going = super.start(); ui.stage.bring(0, makePerson(this.save.look)); if (this.w.tr) ui.stage.bring(1, makePerson({ ...this.w.tr.look, brush: this.w.master })); $('.tools #quit', screen).textContent = t('Run away'); const row = document.createElement('div'); row.className = 'extra'; row.innerHTML = `<button class="btn" id="draw">✏️ <span>${t('Sketchbook')}</span><i title="${t('Chance to catch it')}"><u></u></i></button><button class="btn" id="swap">⇄ <span>${t('Change the Mok')}</span></button>`; const line = $('.dock .say', screen); line.before(row); row.prepend(line); this.row = row; if (this.w.tr) { $('#draw', row).hidden = true; $('.tools #quit', screen).textContent = t('Give up'); this.pips(); } $('#draw', row).onclick = () => this.sketch(); $('#swap', row).onclick = () => { sfx.tap(); this.swapping(false); }; this.extras(false); return going; }
  others() { return this.save.team.filter(c => c !== this.me.cid && this.save.caught[c].hp >= 0.03); }
  extras(on) { if (!this.row) return; const luck = S.catchChance(this.foe, this.me.lv, 0.75), d = $('#draw', this.row); d.disabled = !on; $('#swap', this.row).disabled = !on || !this.others().length; $('u', d).style.width = luck * 100 + '%'; d.classList.toggle('good', on && luck > 0.6); }
  drawMoves(active, chosen) { super.drawMoves(active, chosen); this.extras(active); }
  choose() { this.remember(); super.choose(); this.picks[1] = this.rival(); if (!this.w.tr && S.catchChance(this.foe, this.me.lv, 0.75) > 0.6 && !this.hinted) { this.hinted = true; this.say(t('{0} is getting tired. Now open the sketchbook!', MOKI[this.foe.cid].name)); } }
  remember() { this.save.caught[this.me.cid].hp = Math.max(0, this.me.hp / this.me.max); }
  /** The player did something else than attack: the wild Mok has its turn. */
  pass() { this.busy = false; this.picks = [-2, this.rival()]; this.settle(); }
  rival() { return this.w.master ? S.masterPick(this.st) : S.wildPick(this.st); }

  // Changing the Mok, because the player wants to or because the last one is tired
  swapping(must) {
    const s = this.save, list = this.others(), d = document.createElement('dialog'); d.className = 'swap'; d.innerHTML = `<form method="dialog"><h2>${must ? t('Who goes on?') : t('Change the Mok')}</h2><div class="starters">${list.map(c => `<button type="button" data-in="${c}"><img src="${thumb(c)}" alt=""><b>${MOKI[c].name}</b><span>${typesOf(MOKI[c]).map(ui.elChip).join(' ')}</span><small>${t('Lv {0}', s.caught[c].lv)} · ${Math.round(s.caught[c].hp * 100)}%</small></button>`).join('')}</div>${must ? '' : `<button class="btn">${t('Back')}</button>`}</form>`;
    if (must) d.oncancel = e => e.preventDefault(); let who = null; d.onclose = () => { d.remove(); if (must && !who && this.open) this.swapping(true); }; screen.append(d); d.showModal(); d.querySelectorAll('[data-in]').forEach(b => { b.onclick = () => { who = b.dataset.in; d.close(); this.bring(who, must); }; });
  }
  async bring(cid, free) {
    this.remember(); this.busy = true; this.drawMoves(false); const m = this.save.caught[cid]; this.used.add(cid); this.st.f[0] = S.fighter({ cid, ...m }, t('Lv {0}', m.lv)); this.st.winner = null; this.shown[0] = { hp: this.me.hp, max: this.me.max }; this.cursor = 0;
    this.rename(0); ui.stage.swap(0, cid); this.say(t('Go, {0}!', MOKI[cid].name)); this.drawMoves(false); await pause(1500); if (!this.open) return; free ? this.choose() : this.pass();
  }

  rename(who) { const p = this.plates[who], f = this.st.f[who]; p.dataset.el = MOKI[f.cid].el; $('header b', p).textContent = MOKI[f.cid].name; $('header span', p).textContent = f.name; this.drawPlate(who); }
  drawPlate(who) { super.drawPlate(who); if (this.st.f[who] === this.me) this.myPips(); }
  /** How many Moki of my team are still on their feet. */
  myPips() { const p = this.plates[0], out = this.save.team.filter(c => (c === this.me.cid ? this.shown[0].hp <= 0 : this.save.caught[c].hp < 0.03)).length; $('header .left', p)?.remove(); if (this.save.team.length < 2) return; const e = document.createElement('i'); e.className = 'left'; e.innerHTML = this.save.team.map((_, k) => `<u class="${k < out ? 'gone' : ''}"></u>`).join(''); $('header', p).append(e); }
  /** How many Moki the trainer still has. */
  pips() { const p = $('.plate.foe header', screen), old = $('.left', p); old?.remove(); const e = document.createElement('i'); e.className = 'left'; e.innerHTML = this.w.team.map((_, k) => `<u class="${k < this.w.at ? 'gone' : ''}"></u>`).join(''); p.append(e); }
  /** The trainer sends the next Mok. */
  async next() {
    const { w } = this, m = w.team[++w.at]; Object.assign(w, m); this.busy = true; this.st.f[1] = S.fighter(m, t('Lv {0}', m.lv), w.force); this.st.winner = null; this.shown[1] = { hp: this.foe.hp, max: this.foe.max }; this.drawMoves(false); this.rename(1); this.pips(); ui.stage.swap(1, m.cid); this.say(t('{0} sends {1}!', w.tr.name, MOKI[m.cid].name)); await pause(1600); return this.open;
  }

  async sketch() {
    if (this.busy || !this.ready) return; sfx.tap(); this.busy = true; this.drawMoves(false); const { foe } = this, name = MOKI[foe.cid].name, stage = ui.stage; stage.setShot('foe');
    stage.between(); const dock = $('.dock', screen), mine = this.plates[0], room = d => { const r = d.getBoundingClientRect(), under = r.width > innerWidth * 0.7; stage.bottom = under ? innerHeight - r.top : 0; stage.side = under ? 0 : innerWidth - r.left; }; dock.hidden = mine.hidden = true; // only the small page and the arena
    const src = stage.portraits([foe.cid], 660, 540)[foe.cid]; let strokes = []; const drawn = await sketch(screen, { name, src, room, keep: s => { strokes = s; } }); stage.side = 0; if (this.open) { dock.hidden = mine.hidden = false; this.fit(); } if (!this.open) return; if (drawn === null) { this.busy = false; return this.choose(); }
    this.say(t('{0} looks at your drawing…', name)); const yes = Math.random() < S.catchChance(foe, this.me.lv, drawn);
    const lines = tidyStrokes(strokes); if (yes && lines.length) this.save.sketches[foe.cid] = lines;
    for (let k = 0; k < 3; k++) { await pause(650); if (!this.open) return; sfx.count(false); stage.wonder(1); if (!yes && k === 1 && Math.random() < 0.5) break; } await pause(700); if (!this.open) return;
    if (!yes) { stage.dodge(1); this.pop(1, t('No!'), 'miss'); this.say(t('{0} does not want to be in the book yet.', name)); await pause(1500); if (this.open) this.pass(); return; }
    sfx.heal(); this.pop(1, t('Yes!'), 'crit'); ui.toast(t('{0} likes the picture and turns into a page!', name)); const page = await pagePicture({ name, src, strokes }); if (!this.open) return;
    dock.hidden = true; this.plates.forEach(p => { p.hidden = true; }); stage.bottom = 0; stage.between(); $('.tools #quit', screen).hidden = true; const skip = e => { if (!e.target.closest('button, dialog')) stage.page?.skip(); }; screen.addEventListener('pointerdown', skip); await stage.caught(1, page); screen.removeEventListener('pointerdown', skip); if (this.open) this.done(0, true);
  }

  finish(winner) { this.over = true; setTimeout(() => this.open && this.after(winner)); }
  async after() {
    this.remember(); const mine = this.me.hp > 0, theirs = this.foe.hp > 0, { w } = this; if (!theirs) this.beaten.push({ cid: w.cid, lv: w.lv }); const more = !theirs && w.tr && w.at < w.team.length - 1;
    if (!theirs && !more) return this.done(0, false); if (!mine && !this.others().length) return this.done(1, false);
    this.over = false; if (more && !await this.next()) return; mine ? this.choose() : this.swapping(true);
  }
  /** The end: experience for everybody in the team, a new page or a badge. */
  done(winner, caught) {
    const s = this.save, { w } = this, { cid, lv, tr } = w, name = MOKI[cid].name, news = [], lost = winner === 1, page = []; let points = 0; this.over = true; this.remember(); stopMusic(); $('.dock', screen).hidden = true; this.plates.forEach(p => { p.hidden = true; }); ui.stage.bottom = 0; ui.stage.between();
    const got = new Map(); // what every Mok has got from this battle: shown as a table
    const learn = (c, xp) => { const m = s.caught[c], r = got.get(c) ?? { xp: 0, from: m.lv, attacks: [] }, up = S.gain(m, xp); got.set(c, r); r.xp += Math.round(xp); if (up) { (this.trip.ripe ??= []).push(c); points += S.addLevels(s, up); for (let k = m.lv - up + 1; k <= m.lv; k++) { const a = S.newAttack(c, k); if (a) r.attacks.push(t(MOVES[a].name)); } } };
    const foes = caught ? [{ cid, lv }] : lost && tr ? [] : this.beaten; // losing against a trainer teaches nothing, but costs nothing either
    for (const c of s.team) { const m = s.caught[c], xp = foes.reduce((n, f) => n + S.xpWon(m.lv, f.lv), 0) * (this.used.has(c) ? 1 : 0.5) * (tr ? 1.2 : 1); if (xp >= 1) learn(c, xp); }
    if (caught) {
      const had = s.caught[cid]; if (had && !had.grown) { const xp = Math.round(S.xpWon(had.lv, lv) * S.AGAIN); news.unshift(t('You know {0} already. Your friend gets {1} points more.', name, xp)); learn(cid, xp); } else { s.caught[cid] = { ...S.newMok(lv), hp: Math.max(0.3, this.foe.hp / this.foe.max) }; if (s.team.length < S.TEAM) { s.team.push(cid); news.unshift(t('{0} comes along with you.', name)); } else news.unshift(t('{0} waits in the sketchbook.', name)); }
      page.push(`<div class="newpage"><img src="${thumb(cid)}" alt=""><b>${name}</b><small>${t('{0} of {1} Moki', count(s), total(s))}</small></div>`);
    }
    if (tr?.rival) { s.rival[lost ? 'lost' : 'won']++; news.push(`${t('You against {0}: {1} to {2}.', tr.name, s.rival.won, s.rival.lost)} ${t('Next time {0} will wait here: {1}.', tr.name, t(S.REGIONS[rivalAt(s).region].name))}`); }
    if (!lost) { s.wins++; w.won = true; if (w.master) { const had = s.medals[tr.el]; s.medals[tr.el] = { n: (had?.n || 0) + 1, day: had?.day || S.today() }; w.crowned = !s.crowned && S.medalsWon(s, ui.visible()) === S.mastersIn(ui.visible()).length; page.push(`<div class="bigmedal">${medal(tr, true)}<b>${had ? t('Won {0} times', s.medals[tr.el].n) : t('A new medal!')}</b></div>`); } else if (tr && !tr.rival) { const first = !s.badges[tr.el]; s.badges[tr.el] = (s.badges[tr.el] || 0) + 1; w.crowned = first && !!tr.last; page.push(`<div class="newpage medal" data-el="${tr.el}"><i>🏅</i><b>${ui.elChip(tr.el)}</b><small>${first ? t('A new badge!') : t('Won {0} times', s.badges[tr.el])}</small></div>`); } ui.stage.victory(0); sfx.win(); } else { sfx.lose(); if (tr) ui.stage.victory(1); }
    if (points) news.push(`★ ${t('You got a training point! Use it at the School.')}`);
    if (lost && tr) this.trip.restore(w); this.trip.store(); const title = lost ? tr ? t('Not this time') : t('All tired out') : caught ? t('Caught!') : t('You win!'), first = lost ? tr ? [t('{0} wins. You have lost nothing: train a little and come back!', tr.name)] : [t('Your Moki need a rest. You go back to the spring.')] : caught ? [] : tr?.rival ? [t('You beat {0}!', tr.name)] : [w.master ? t('{0} gives you the medal of this temple: {1}.', tr.name, t(tr.temple)) : tr ? t('{0} gives you the badge.', tr.name) : t('{0} runs home.', name)];
    const rows = [...got].map(([c, r]) => { const now = s.caught[c].lv; return `<tr><th scope="row"><img src="${thumb(c)}" alt=""><b>${MOKI[c].name}</b></th><td class="num">+${r.xp}</td><td class="num ${now > r.from ? 'up' : ''}">${now > r.from ? `${r.from} → ${now}` : now}</td><td class="${r.attacks.length ? 'up' : ''}">${r.attacks.join(', ') || '–'}</td></tr>`; }).join('');
    const table = rows ? `<table><thead><tr><th scope="col">Mok</th><th scope="col">${t('Experience')}</th><th scope="col">${t('Level')}</th><th scope="col">${t('New attack')}</th></tr></thead><tbody>${rows}</tbody></table>` : '';
    this.banner(title, `<div class="result">${page.length ? `<div class="prize">${page.join('')}</div>` : ''}<div class="tale"><p>${[...first, ...news].join('<br>')}</p>${table}<div class="acts"><button class="btn main" id="on">${t('Go on')}</button></div></div></div>`, true); $('#on', screen).onclick = () => { sfx.tap(); this.trip.back(w, lost); }; $('#on', screen).focus({ preventScroll: true });
  }
  askLeave() { if (this.over) return; sfx.whoosh(); this.remember(); this.trip.back(this.w, false); }
  leave() { this.trip.back(this.w, false); }
};
