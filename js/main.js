// Screens (Mokopedia, Library, Training, Lobby, Battle) and online play.
// Online, the host's device runs the battle; the guest sends its choices and shows what the host reports.
import {
  VERSION, NET_VERSION, SKILL_POINTS, ATTACK_POINTS, SKILL_MAX, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX,
  ELEMENTS, SKILLS, MOVES, SCUFFLE, MOKI, BOXES, BENCH_MAX, ARENAS, learnable, typesOf,
} from './data.js';
import * as R from './rules.js';
import { numberText, byNumber } from './numbers.js';
import { initTurn } from './turn.js';
import { drawBook } from './book.js';
import { CHART, TYPES, cleanChart, factorOf, nextCell } from './types.js';
import { CHANGES } from './changelog.js';
import { changeList, longDate as dateIn } from './changelist.js';
import { t, setLang, getLang, LANGS } from './i18n.js';
import { Stage } from './stage.js';
import { preload, preloadQuietly } from './models.js';
import { unlockAudio, applyVolume, volume, startMusic, stopMusic, menuMusic, musicPlace, musicName, sfx } from './audio.js';
import { splash, appPanel, paint, shareAddress } from './app.js';
import { ACTIONS, sign, setKey, useKeys, usable, usual, savedKeys } from './games/keys.js';
import { COLORS } from './games/world.js';
import { openArcade, initGames, drawGames, leaveSetup, playing, theMatch, play, inviteToPlay } from './games/party.js';
import { STARTERS } from './safari/rules.js';
import { floorName } from './safari/painters.js';
import { initSafari, drawSafari, leaveSafari, exploring, latest, goOn } from './safari/safari.js';
import { hostRoom, joinRoom, normalizeCode } from './net/peer.js';

const $ = (q, el = document) => el.querySelector(q);
const page = $('#page'), arenaEl = $('#battle');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pause = ms => new Promise(r => setTimeout(r, ms));
const EFFECTS = { burn: ['Burning', '#ff8a5c'], slow: ['Slowed', '#7fd0e6'], weak: ['Weakened', '#cbb0ea'], power: ['Powered up', '#f3b04b'], tiny: ['Tiny', '#a9d36a'] };

// Nobody's real name is shown: a creator is one of the four artists with hidden faces, as on the floors of the museum.
const creator = id => (BOXES.includes(id) ? floorName(id) : t('Creator {0}', id.slice(1)));
const creators = c => c.by.map(creator).join(' + ');

// ---------- saved data ----------
const KEY = 'mokomo-save-1';
const knownArena = id => (Object.hasOwn(ARENAS, id) && ARENAS[id].ready ? id : 'ruins');
const save = { lang: /^pl/i.test(navigator.language) ? 'pl' : 'en', name: '', active: '', bench: null, hidden: [], chart: CHART, arena: 'ruins', builds: {}, music: 0.6, sfx: 0.8, voice: 1, sound: true, detail: 'normal' };
// A hidden box takes its Moki out of the whole game, except its own page in the Library. A shared Mok stays while one of its boxes is shown.
const visible = (hidden = save.hidden) => Object.keys(MOKI).filter(id => MOKI[id].by.some(b => !hidden.includes(b)));
const canHide = b => visible([...save.hidden, b]).length > 1; // one for the player and one for the computer
/** Keeps hidden Moki off the bench, and the fighter on it. */
function tidyBench() {
  const ids = visible();
  save.bench = save.bench.filter(id => ids.includes(id)).slice(0, BENCH_MAX);
  if (!ids.includes(save.active)) save.active = save.bench[0] ?? ids[0];
  if (!save.bench.includes(save.active)) save.bench = [save.active, ...save.bench].slice(0, BENCH_MAX);
}
// Coming from the home Wi-Fi address to install the game here: take the setup along, unless there is one already.
if (location.hash.startsWith('#save=')) {
  try { localStorage.getItem(KEY) ?? localStorage.setItem(KEY, JSON.stringify(JSON.parse(decodeURIComponent(location.hash.slice(6))))); } catch { /* not readable */ }
  history.replaceState(null, '', location.pathname + location.search);
}
try {
  const known = localStorage.getItem(KEY), s = JSON.parse(known) || {}; save.first = known === null || s.first === true; // a new player gets a random first Mok
  if (typeof s.name === 'string') save.name = s.name.slice(0, 14);
  if (Object.hasOwn(LANGS, s.lang)) save.lang = s.lang;
  if (Object.hasOwn(MOKI, s.active)) save.active = s.active;
  if (['low', 'high'].includes(s.detail)) save.detail = s.detail;
  save.arena = knownArena(s.arena); save.chart = cleanChart(s.chart);
  if (Array.isArray(s.bench)) { const was = new Set(s.bench); save.bench = [...was].filter(id => Object.hasOwn(MOKI, id)); save.gaps = Math.min(BENCH_MAX, was.size) - save.bench.length; } // Moki that have left the game make room for others
  // nobody is hidden any more: the Library, where Moki were hidden and shown again, is not in the menu
  if (s.party && typeof s.party === 'object') save.party = s.party; // checked in js/games/party.js
  useKeys(s.keys); save.sound = s.sound !== false; for (const k of ['music', 'sfx', 'voice']) if (s[k] >= 0 && s[k] <= 1) save[k] = s[k];
  for (const id in MOKI) { const b = R.cleanBuild(id, s.builds?.[id]); if (b) save.builds[id] = b; }
} catch { /* first visit or storage blocked */ }
for (const id in MOKI) save.builds[id] ??= structuredClone(MOKI[id].build);
save.bench ??= visible().slice(0, BENCH_MAX);
if (save.gaps > 0) save.bench.push(...visible().filter(id => !save.bench.includes(id)).slice(0, save.gaps)); delete save.gaps;
tidyBench();
// Only setups the player has changed are saved, so new suggested attacks reach every device.
const saved = () => JSON.stringify({ ...save, keys: savedKeys(), chart: save.chart === CHART ? undefined : save.chart, builds: Object.fromEntries(Object.entries(save.builds).filter(([id, b]) => JSON.stringify(b) !== JSON.stringify(R.cleanBuild(id, MOKI[id].build)))) });
const store = () => { try { localStorage.setItem(KEY, saved()); } catch { /* private mode */ } };
Object.assign(volume, { music: save.music, sfx: save.sfx, voice: save.voice, on: save.sound !== false });

const stage = new Stage($('#gl')); stage.detail = save.detail;
let screen = 'home', sel = save.active, net = null, fight = null, thumbs = {}, box = 'all';

let toastT;
function toast(msg) { const e = $('#toast'); e.textContent = msg; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
addEventListener('pointerdown', unlockAudio, true); addEventListener('keydown', unlockAudio, true);

function dialog(parent, html, wire) {
  const d = document.createElement('dialog'); d.innerHTML = `<form method="dialog">${html}</form>`; parent.append(d);
  d.onclose = () => d.remove(); wire(d); d.showModal();
}
/** The buttons that open the sound settings say so when everything is off. */
const soundWord = () => t(volume.on ? 'Sound' : 'Sound off'), soundName = () => { $('#sound').textContent = soundWord(); const b = $('#snd'); if (b) b.textContent = soundWord(); };
/** The switch and the sliders for the sound, and what makes them work: also for other windows. */
const soundRows = () => `<button type="button" class="switch" role="switch" aria-checked="${volume.on}" id="allsound">${t('All sounds')}</button>${[['music', t('Music')], ['sfx', t('Effects')], ['voice', t('Voices')]].map(([k, n]) => `<label class="f">${n}<input type="range" min="0" max="1" step="0.05" value="${volume[k]}" data-v="${k}"${volume.on ? '' : ' disabled'}></label>`).join('')}`;
function wireSound(d) {
  d.querySelectorAll('[data-v]').forEach(x => { x.oninput = () => { volume[x.dataset.v] = save[x.dataset.v] = Number(x.value); applyVolume(); store(); }; });
  const all = $('#allsound', d); all.onclick = () => { volume.on = save.sound = !volume.on; applyVolume(); store(); all.setAttribute('aria-checked', volume.on); d.querySelectorAll('[data-v]').forEach(x => { x.disabled = !volume.on; }); soundName(); sfx.tap(); };
}
function askSound(parent, after) { dialog(parent, `<h2>${t('Sound')}</h2>${soundRows()}<button class="btn main">${t('Done')}</button>`, d => { wireSound(d); if (after) d.addEventListener('close', after); }); }
/** The choice of language, for windows that cover the buttons at the top. Choosing closes the window: whoever opened it builds it anew. */
const langRow = () => `<div class="seg" role="group" aria-label="Language / Język">${[['en', 'English'], ['pl', 'Polski']].map(([k, n]) => `<button type="button" data-say="${k}" aria-pressed="${getLang() === k}">${n}</button>`).join('')}</div>`;
const wireLang = d => d.querySelectorAll('[data-say]').forEach(b => { b.onclick = () => { if (b.dataset.say === getLang()) return; sfx.tap(); chooseLang(b.dataset.say); store(); d.close(); }; });
/** The choice of details for Safari, and what makes it work. The words below it belong to `#detailsays`. */
const detailRow = () => `<div class="seg" role="group" aria-label="${t('Details in Safari')}">${[['low', t('Low')], ['normal', getLang() === 'pl' ? 'Normalne' : 'Normal'], ['high', t('High')]].map(([k, n]) => `<button type="button" data-detail="${k}" aria-pressed="${save.detail === k}">${n}</button>`).join('')}</div><p class="dim" id="detailsays"></p>`;
function wireDetail(el) {
  const says = () => { $('#detailsays', el).textContent = { low: t('Smoothest: the mist is closer, and trees have no shadows.'), normal: t('For most devices.'), high: t('For fast devices: you see further, and shadows are sharper.') }[save.detail]; }; says();
  el.querySelectorAll('[data-detail]').forEach(b => { b.onclick = () => { stage.detail = save.detail = b.dataset.detail; store(); sfx.tap(); el.querySelectorAll('[data-detail]').forEach(x => x.setAttribute('aria-pressed', x === b)); says(); }; });
}
$('#ver').textContent = VERSION;
$('#ver').onclick = () => { sfx.tap(); dialog(document.body, `<h2>${t('What is new')}</h2>${changeList(CHANGES, getLang() === 'pl' ? 3 : 2, locale())}<button class="btn main">${t('Close')}</button>`, () => {}); };
$('#sound').onclick = () => { sfx.tap(); askSound(document.body); };

// ---------- navigation ----------
function go(to) {
  screen = to; document.body.dataset.screen = to;
  document.querySelectorAll('nav button').forEach(b => (b.dataset.go === to ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  draw(); scrollTo(0, 0); menuMusic(to === 'lobby' ? 'lobby' : 'home');
}
document.querySelectorAll('nav button').forEach(b => { b.onclick = () => { sfx.tap(); leaveSetup(); leaveSafari(); dexBack = null; go(b.dataset.go); }; });
$('#top h1').onclick = () => $('nav [data-go=home]').click(); // the name of the game leads home, too
function chooseLang(l) {
  save.lang = l; setLang(l);
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
  const names = { safari: t('Safari'), dex: t('Mokopedia'), lib: t('Library'), train: t('Training'), lobby: t('Battle'), games: t('Games'), settings: t('Settings') };
  document.querySelectorAll('nav button').forEach(b => { if (names[b.dataset.go]) b.textContent = names[b.dataset.go]; else b.title = b.ariaLabel = t('Home'); });
  soundName(); $('#ver').title = t('What is new'); $('nav').setAttribute('aria-label', t('Screens')); arenaEl.setAttribute('aria-label', t('Battle'));
}
document.querySelectorAll('.lang button').forEach(b => { b.onclick = () => { sfx.tap(); chooseLang(b.dataset.lang); store(); const y = scrollY; draw(); scrollTo(0, y); }; });
function draw() { document.body.classList.toggle('book', screen === 'dex'); if (screen === 'train' && !save.bench.includes(sel)) sel = save.active; ({ home: drawHome, dex: drawDex, lib: drawLibrary, train: drawTrain, lobby: drawLobby, games: drawGames, safari: drawSafari, settings: drawSettings })[screen](); }

// ---------- the home page: one big picture button for every tab ----------
function drawHome() {
  if (save.first) takeRandomFirst(); // a new player gets a random Mok, no choice first
  stage.hide(); const all = visible(), mine = save.active, crowd = [...save.bench, ...all].filter((id, i, l) => id !== mine && l.indexOf(id) === i), foe = crowd[Math.floor(Math.random() * crowd.length)] ?? mine;
  const mok = (id, more = '') => `<img class="mok1 ${more}" src="${thumbs[id] || ''}" alt="" draggable="false">`, tile = (to, name, text, picture, scene = '') => `<button class="tile to-${to}" data-tile="${to}"><span class="scene" style="background-image:url(img/${picture}.webp)">${scene}</span><span class="label"><b>${name}</b><i>${text}</i></span></button>`;
  const trip = latest();
  page.innerHTML = `<div class="home ${trip ? 'trips-on' : ''}"><h2 class="hidden">${t('Home')}</h2>
    <div class="lead">${trip ? `<button class="goon" id="goon"><span>${trip.save.team.map(id => mok(id)).join('')}</span><b>${t('Go on with Safari')}</b><i>${esc(trip.save.name)} · ${t('{0} of {1} Moki', trip.count, trip.total)}</i><em aria-hidden="true">▶</em></button>` : ''}
    ${tile('safari', t('Safari'), t('Explore the island and catch Moki'), 'safari', trip ? '' : crowd.slice(0, 3).map(id => mok(id)).join(''))}</div>
    ${tile('games', t('Minigames'), t('Dancing, karts, math and many more'), 'park', crowd.slice(0, 3).map(id => mok(id)).join(''))}
    ${tile('lobby', t('Battle'), t('Against a friend or the computer'), 'stadium', `${mok(mine)}<em>VS</em>${mok(foe, 'turned')}`)}
    ${tile('dex', t('Mokopedia'), t('Meet all the Moki'), 'splash')}
    ${tile('settings', t('Settings'), t('Keys, types and installing'), 'lake', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" stroke="#f5e6cc" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="7" r="2.8" fill="#f3b04b"/><circle cx="8" cy="17" r="2.8" fill="#f3b04b"/></svg>')}</div>`;
  page.querySelectorAll('[data-tile]').forEach(b => { b.onclick = () => { sfx.tap(); go(b.dataset.tile); }; }); const more = $('#goon'); if (more) more.onclick = () => { more.disabled = true; goOn(trip.save); };
}

/** The window of the Mok selector: the chosen Mok, or the one that is pointed at. */
const shows = id => `<img src="${thumbs[id] || ''}" alt=""><div><b><small class="num">${numberText(id)}</small> ${MOKI[id].name}</b><span>${typeChips(MOKI[id])}</span></div>`;

/** The very first start: a random Mok becomes the fighter, without a choice. */
function takeRandomFirst() {
  const ids = visible(), id = ids[Math.floor(Math.random() * ids.length)];
  sel = save.active = id; save.bench = [id, ...save.bench.filter(x => x !== id)].slice(0, BENCH_MAX); save.first = undefined; store();
}

const typeChips = c => typesOf(c).map(elChip).join(' ');
const elChip = el => `<span class="chip" data-el="${el}">${t(ELEMENTS[el].name)}</span>`;
const bench = () => `<div class="benchtop"><h2>${t('Bench')}</h2><b class="num">${t('{0} of {1}', save.bench.length, BENCH_MAX)}</b><button class="btn" data-tolib>${t('Change in the Library')}</button></div><div class="bench" role="group" aria-label="${t('Bench')}">${save.bench.map(id => [id, MOKI[id]]).map(([id, c]) =>
  `<button data-mok="${id}" data-el="${c.el}" aria-pressed="${id === sel}"><img src="${thumbs[id] || ''}" alt="">${c.name}${id === save.active ? `<span class="star">${t('Fighter')}</span>` : ''}</button>`).join('')}${`<button class="free" data-tolib>${t('Add a Mok')}</button>`.repeat(BENCH_MAX - save.bench.length)}</div>`;
function wireBench() { page.querySelectorAll('[data-tolib]').forEach(b => { b.onclick = () => { sfx.tap(); box = 'all'; go('lib'); }; }); page.querySelectorAll('[data-mok]').forEach(b => { b.onclick = () => { sel = b.dataset.mok; sfx.cry(sel); draw(); $(`[data-mok=${sel}]`)?.focus({ preventScroll: true }); }; }); }
// The Mok in the page: drag (or arrow keys) turns it, a tap makes it move.
function showMok(h = $('.hole')) {
  let last = null, moved = 0;
  stage.showcase(sel, h, screen === 'dex' && h.closest('dialog:not(.artbook)') ? MOKI[sel].el : null); // in the book the page is the background
  h.onpointerdown = e => { if (e.button) return; last = [e.clientX, e.clientY, e.timeStamp]; moved = 0; h.setPointerCapture(e.pointerId); };
  h.onpointermove = e => {
    if (!last) return;
    const dx = e.clientX - last[0], dy = e.clientY - last[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6) { stage.turnBy(dx * 0.011, dy * 0.006, (e.timeStamp - last[2]) / 1000); h.classList.add('held'); }
    last = [e.clientX, e.clientY, e.timeStamp];
  };
  h.onpointerup = h.onpointercancel = () => { last = null; stage.letGo(); h.classList.remove('held'); };
  h.onclick = () => { if (moved <= 6) stage.poke(); moved = 0; };
  h.onkeydown = e => {
    const k = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
    if (k) { e.preventDefault(); stage.turnBy(...k); stage.letGo(); }
  };
}
const moveFacts = m => [m.power ? `${t('Power')} <em>${m.power}</em>` : '', m.heal ? `${t('Heals')} <em>${m.heal}%</em>` : '', m.kind === 'hit' ? `${t('Hits')} <em>${m.acc}%</em>` : ''].filter(Boolean);
const plain = a => a.join(', ').replace(/<\/?em>/g, '');

// ---------- Mokopedia ----------
// An encyclopedia of every Mok. Fighters are chosen in the Library and trained in Training.
const metric = s => (getLang() === 'pl' ? s.replace('.', ',') : s);
const locale = () => (getLang() === 'pl' ? 'pl-PL' : 'en-GB'), longDate = d => dateIn(d, locale());
/** Everything the Mokopedia tells about a Mok. more: a button beside its name. */
const mokInfo = (c, more = '') => `
      <header><div><h2><span class="no num">${numberText(Object.keys(MOKI).find(id => MOKI[id] === c))}</span> ${c.name}</h2><p class="dim">${t(c.title)}</p></div>${more}</header>
      <dl class="sheet"><div><dt>${t('Size')}</dt><dd>${metric(c.height)}</dd></div><div><dt>${t('Weight')}</dt><dd>${metric(c.weight)}</dd></div><div><dt>${t('Type')}</dt><dd>${typeChips(c)}</dd></div></dl>
      <section class="bio"><h3>${t('Bio')}</h3><p>${t(c.look)}</p><p>${t(c.text)}</p></section>
      <section class="fact"><h3>${t('Fun fact')}</h3><p>${t(c.fact)}</p></section>
      <dl class="sheet made"><div><dt>${t('Author')}</dt><dd>${esc(creators(c))}</dd></div><div><dt>${t('Drawing date')}</dt><dd>${longDate(c.drawn)}</dd></div></dl>`;
let dexBack = null; // set while the computer at home shows the Mokopedia
function drawDex() {
  const all = visible().sort(byNumber); if (!all.includes(sel)) sel = all[0];
  drawBook({ page, ids: all, sel, thumbs: () => thumbs, stage, select: id => { sel = id; }, show: h => showMok(h), drawing: showDrawing, chips: typeChips, creators: c => esc(creators(c)), date: longDate, metric, after: artShelf(all) });
  page.querySelectorAll('[data-artist]').forEach(b => { b.onclick = () => openArtBook(b.dataset.artist); });
  $('[data-types]', page).onclick = () => openTypes(all);
  if (dexBack) { page.insertAdjacentHTML('beforeend', `<button class="btn main backhome">← ${t('Back home')}</button>`); $('.backhome', page).onclick = () => { const back = dexBack; dexBack = null; sfx.tap(); stage.hide(); back(); }; }
  scrollTo(0, 0);
}
// Under the book: one closed book for each of the four artists, which opens in a window with only that artist's Moki inside,
// and a fifth, "Types", which unfolds into a poster of how many Moki there are of every type.
const drawnBy = (ids, box) => ids.filter(id => MOKI[id].by.includes(box));
const artShelf = all => `<section class="artshelf"><h3>${t('Books of the artists')}</h3><div>${BOXES.map(b => { const n = drawnBy(all, b).length;
  return `<button class="shut" data-artist="${b}" ${n ? '' : 'disabled'}><b>${floorName(b)}</b><i aria-hidden="true">✦</i><span>${t('{0} Moki', n)}</span></button>`; }).join('')}<button class="shut" data-types><b>${t('Types')}</b><i aria-hidden="true">◈</i><span>${t('{0} types', TYPES.length)}</span></button></div></section>`;
function openTypes(all) {
  sfx.tap();
  dialog(document.body, `${typeCount(all)}<button class="btn main">${t('Close')}</button>`, d => {
    d.classList.add('wide', 'poster');
    d.querySelectorAll('[data-mok]').forEach(b => { b.type = 'button'; b.onclick = () => { const id = b.dataset.mok; d.close(); sel = id; sfx.cry(id); drawDex(); scrollTo(0, 0); }; }); // the book opens at that Mok
  });
}
function openArtBook(box) {
  const ids = drawnBy(visible(), box).sort(byNumber), was = sel, y = scrollY, gl = $('#gl'); let chosen = ids[0];
  sfx.tap(); stage.hide(); sel = chosen;
  const d = document.createElement('dialog'); d.className = 'artbook';
  d.innerHTML = `<header><h2>${t('The book of {0}', floorName(box))}</h2><button class="btn" data-shut autofocus>✕ ${t('Close')}</button></header><div class="artpage"></div>`;
  document.body.append(d); d.append(gl); d.showModal();
  drawBook({ page: $('.artpage', d), ids, sel: chosen, thumbs: () => thumbs, stage, select: id => { sel = chosen = id; }, show: h => showMok(h), drawing: showDrawing, chips: typeChips, creators: c => esc(creators(c)), date: longDate, metric });
  $('[data-shut]', d).onclick = () => { sfx.tap(); d.close(); };
  d.onclose = () => { stage.hide(); $('#top').before(gl); d.remove(); sel = was; if (screen === 'dex') { drawDex(); scrollTo(0, y); $(`[data-artist="${box}"]`)?.focus({ preventScroll: true }); } };
}
/** How many Moki there are of every type, so that everybody sees what is still to be drawn. */
function typeCount(all) {
  const of = TYPES.map(e => [e, all.filter(id => typesOf(MOKI[id]).includes(e))]), none = of.filter(([, l]) => !l.length).map(([e]) => elChip(e)).join(' '), one = of.filter(([, l]) => l.length === 1).map(([e]) => elChip(e)).join(' ');
  return `<section class="count"><h3>${t('Moki by type')}</h3><p class="dim">${t('{0} Moki so far. A Mok with two types counts for both.', all.length)}</p>
    ${none ? `<p class="todo"><b>${t('Nobody yet:')}</b> ${none}</p>` : ''}${one ? `<p class="todo"><b>${t('Only one:')}</b> ${one}</p>` : ''}
    <ul>${of.map(([e, l]) => `<li class="${l.length ? '' : 'none'}">${elChip(e)}<b class="num">${l.length}</b><div>${l.map(id => `<button data-mok="${id}" title="${MOKI[id].name}" aria-label="${MOKI[id].name}"><img src="${thumbs[id] || ''}" alt=""></button>`).join('')}</div></li>`).join('')}</ul></section>`;
}
/** The drawing beside the 3D model. The canvas moves into the popup, because nothing outside can be drawn above it. */
function showDrawing(c) {
  const gl = $('#gl'), back = gl.parentNode, next = gl.nextSibling; // the canvas may already be in the window of an artist's book
  dialog(document.body, `<h2>${c.name}</h2><div class="pair" data-el="${c.el}"><figure><img src="${c.drawing}" alt="${t('The drawing of {0}', c.name)}"><figcaption>${t('Drawing')}</figcaption></figure>
    <figure><button type="button" class="hole" aria-label="${t('{0} in 3D: drag to turn, tap to see it move', c.name)}"></button><figcaption>${t('In the game')}</figcaption></figure></div><button class="btn main" autofocus>${t('Close')}</button>`, d => {
    d.classList.add('wide'); d.append(gl); stage.turn = null; showMok($('.hole', d)); // facing the player
    d.onclose = () => { back.insertBefore(gl, next); d.remove(); if (screen === 'dex' && !fight && !choice) showMok($('.artbook .tome .hole') || $('.hole')); $('#drawing')?.focus({ preventScroll: true }); };
  });
}

// Browsers offer the clipboard only on https, so on the home Wi-Fi address the old way is used.
async function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  box.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(box); box.select();
  const ok = document.execCommand('copy'); box.remove();
  if (!ok) throw Error('copy');
}

// ---------- Library ----------
function makeFighter(id) {
  if (!save.bench.includes(id)) { // a full bench gives up its last Mok that is not fighting
    if (save.bench.length >= BENCH_MAX) save.bench.splice(save.bench.findLastIndex(x => x !== save.active), 1);
    save.bench.push(id);
  }
  save.active = id; store();
}
function drawLibrary() {
  stage.hide();
  const all = visible(), inBox = b => Object.keys(MOKI).filter(id => MOKI[id].by.includes(b)), off = save.hidden.includes(box), away = b => save.hidden.includes(b);
  const card = id => { const c = MOKI[id], on = save.bench.includes(id), fighter = id === save.active;
    if (!all.includes(id)) return `<article class="mok away" data-el="${c.el}"><div class="look"><img src="${thumbs[id] || ''}" alt=""><b>${c.name}</b><span>${typeChips(c)}</span></div></article>`;
    return `<article class="mok" data-el="${c.el}">
    <button class="look" data-look="${id}" aria-label="${t('Show {0} in the Mokopedia', c.name)}"><img src="${thumbs[id] || ''}" alt=""><b>${c.name}</b><span>${typeChips(c)}</span></button>
    ${c.by.length > 1 ? `<small>${esc(creators(c))}</small>` : ''}
    <button class="btn ${fighter ? 'on' : ''}" data-fight="${id}" ${fighter ? 'disabled' : ''}>${fighter ? t('Your fighter') : t('Choose')}</button>
    <button class="btn" data-bench="${id}" aria-pressed="${on}" ${fighter || (!on && save.bench.length >= BENCH_MAX) ? 'disabled' : ''}>${on ? t('On the bench ✓') : t('Add to bench')}</button></article>`; };
  const byName = ids => ids.sort((a, b) => MOKI[a].name.localeCompare(MOKI[b].name, 'pl')), grid = ids => `<div class="moks">${byName(ids).map(card).join('')}</div>`;
  page.innerHTML = `<div class="libtop"><h2>${t('Library')}</h2><p class="dim">${t('Pick Moki from any box. Your bench: {0} of {1}.', save.bench.length, BENCH_MAX)}</p></div>
    <div class="filter" role="group" aria-label="${t('Boxes')}">${['all', ...BOXES].map(b => `<button data-box="${b}" aria-pressed="${b === box}">${b === 'all' ? t('All boxes') : esc(creator(b))} <span class="num">${b === 'all' ? all.length : away(b) ? t('hidden') : inBox(b).length}</span></button>`).join('')}</div>
    <section class="boxed">${box === 'all' ? grid([...all]) : `<header><h3>${t('Box: {0}', esc(creator(box)))}</h3><button class="switch" id="boxon" role="switch" aria-checked="${!off}">${t('Show this box in the game')}</button></header>${off ? `<p class="dim">${t('These Moki are hidden. Nobody can choose them here, not even the computer.')}</p>` : ''}${inBox(box).length ? grid(inBox(box)) : `<p class="empty">${t('This box is still empty. Draw a Mok to fill it!')}</p>`}`}</section>`;
  const again = q => { const y = scrollY; drawLibrary(); scrollTo(0, y); $(q)?.focus({ preventScroll: true }); };
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(x => { x.onclick = () => f(x.dataset[k]); });
  each('box', b => { box = b; sfx.tap(); again(`[data-box=${b}]`); });
  const sw = $('#boxon');
  if (sw) sw.onclick = () => {
    if (!off && !canHide(box)) { sfx.no(); return toast(t('At least two Moki must stay in the game.')); }
    save.hidden = off ? save.hidden.filter(b => b !== box) : [...save.hidden, box];
    tidyBench(); if (!visible().includes(sel)) sel = save.active; store(); sfx.tap(); again('#boxon');
  };
  each('look', id => { sel = id; sfx.cry(id); go('dex'); });
  each('fight', id => { makeFighter(id); sel = id; sfx.cry(id); again(`[data-look=${id}]`); });
  each('bench', id => { const i = save.bench.indexOf(id); i < 0 ? save.bench.push(id) : save.bench.splice(i, 1); store(); sfx.tap(); again(`[data-bench=${id}]`); });
}

// ---------- Training ----------
let peek = []; // what the explaining screen showed last: [Mok, what]
function drawTrain() {
  const c = MOKI[sel], b = save.builds[sel], own = typesOf(c);
  const hurts = f => TYPES.filter(e => f(R.elementFactor(e, c, save.chart))), row = (text, list) => (list.length ? `<div><b>${t(text)}</b>${list.map(elChip).join('')}</div>` : '');
  const left = SKILL_POINTS - R.skillTotal(b), aLeft = ATTACK_POINTS - R.attackTotal(b);
  const others = learnable(sel).filter(id => !b.moves.some(m => m.id === id));
  const up = (m, i, k, label, val) => {
    const can = R.canUpgrade[k](MOVES[m.id]) && val !== null;
    return can ? `<div class="up"><span>${label} <b class="num">${val}</b></span><div><button class="sq" data-up="${i},${k},-1" ${m[k] ? '' : 'disabled'} aria-label="${t('Less {0}', label)}">−</button><span class="num" aria-label="${t('{0} of {1} upgrades', m[k], UPGRADE_MAX)}">${m[k]}/${UPGRADE_MAX}</span><button class="sq" data-up="${i},${k},1" ${m[k] < UPGRADE_MAX && aLeft >= UPGRADE_COST && !(k === 'a' && R.upgraded(m).acc >= 100) ? '' : 'disabled'} aria-label="${t('More {0}', label)}">+</button></div></div>` : '<div class="up none"></div>';
  };
  const gift = k => (c.gift[k] ? ' ' + t('(+{0} natural gift)', c.gift[k]) : ''), budget = (name, n) => `<div class="budget"><h2>${name}</h2><div class="bar"><i style="width:${100 - n}%"></i></div><b class="num">${t('{0} left', n)}</b></div>`;
  page.innerHTML = `<div class="trainer" data-el="${c.el}"><div class="benchrow">${bench()}</div>
    <div class="col"><button class="hole" aria-label="${t('{0} in 3D: drag to turn, tap to see it move', c.name)}"></button>
      <div class="facts"><b>${c.name}</b>${typeChips(c)}</div>
      <div class="match">${row('Strong against:', TYPES.filter(d => own.some(e => factorOf(e, d, save.chart) > 1)))}${row('Weak against:', hurts(f => f > 1))}${row('Hardly hurt by:', hurts(f => f > 0 && f < 1))}${row('Never hurt by:', hurts(f => f === 0))}</div></div>
    <div class="mid"><section class="panel skills">${budget(t('Skills'), left)}
      ${SKILLS.map(k => `<div class="skill" data-tell="s,${k.id}"><span>${t(k.name)}</span><button class="sq" data-sk="${k.id},-1" aria-label="${t('Less {0}', t(k.name))}" ${b.skills[k.id] ? '' : 'disabled'}>−</button><input type="range" min="0" max="${SKILL_MAX}" value="${b.skills[k.id]}" data-range="${k.id}" aria-label="${t(k.name)}"><button class="sq" data-sk="${k.id},1" aria-label="${t('More {0}', t(k.name))}" ${left && b.skills[k.id] < SKILL_MAX ? '' : 'disabled'}>+</button><output class="num">${b.skills[k.id]}</output><small>${t(k.hint)}${gift(k.id)}</small></div>`).join('')}
      </section>
      <section class="panel own">${budget(t('Attacks'), aLeft)}
      <div class="picked">${b.moves.map((m, i) => { const u = R.upgraded(m); return `<div class="card" data-tell="o,${i}"><header><b>${t(u.name)}</b><div>${elChip(u.el)} <span class="cost num">${t('{0} points', R.moveCost(m))}</span></div></header>
        <small>${t(u.text)}</small>${up(m, i, 'p', u.heal ? t('Heals %') : t('Power'), u.power || u.heal || null)}${up(m, i, 'a', t('Hits %'), u.acc)}${up(m, i, 'u', t('Uses'), u.uses)}
        ${b.moves.length > 1 ? `<button class="x" data-drop="${i}" aria-label="${t('Remove')}: ${t(u.name)}" title="${t('Remove')}">✕</button>` : '<span class="x"></span>'}</div>`; }).join('')}${`<div class="card free">${t('Free place: choose an attack from the list.')}</div>`.repeat(MAX_MOVES - b.moves.length)}</div></section></div>
    <section class="panel more"><header><h2>${t('More attacks')}</h2><button class="btn" id="reset">${t('Use suggested setup')}</button></header>
      <p>${b.moves.length < MAX_MOVES ? t('Add up to {0} more. Each upgrade costs {1} points.', MAX_MOVES - b.moves.length, UPGRADE_COST) : t('Four moves is the limit. Remove one to swap it. Each upgrade costs {0} points.', UPGRADE_COST)}</p>
      <div class="rows">${others.map(id => { const m = MOVES[id]; return `<div data-tell="m,${id}"><button class="pick" data-add="${id}" ${b.moves.length < MAX_MOVES && m.cost <= aLeft ? '' : 'disabled'}><b>${t(m.name)}</b>${elChip(m.el)}<span class="cost num">${m.cost}</span><small>${[plain(moveFacts(m)), t('{0} uses', m.uses)].filter(Boolean).join(', ')}. ${t(m.text)}</small></button></div>`; }).join('')}</div>
      <div class="screen peek"></div></section></div>`;
  // The screen in the corner explains whatever the mouse or the focus is on
  const tell = what => {
    const [kind, key] = what.split(','), k = kind === 's' && SKILLS.find(x => x.id === key), m = k ? null : kind === 'o' ? b.moves[key] && R.upgraded(b.moves[key]) : MOVES[key]; if (!k && !m) return; peek = [sel, what];
    $('.peek').innerHTML = k ? `<header><b>${t(k.name)}</b></header><p>${t(k.hint)}.${gift(k.id)}</p>` : `<header><b>${t(m.name)}</b>${elChip(m.el)}</header><p><b>${[plain(moveFacts(m)), t('{0} uses', m.uses)].filter(Boolean).join(' · ')}</b></p><p>${t(m.text)}</p>`;
  };
  page.querySelectorAll('[data-tell]').forEach(x => { x.onpointerenter = () => tell(x.dataset.tell); x.addEventListener('focusin', () => tell(x.dataset.tell)); });
  tell(peek[0] === sel ? peek[1] : 'o,0'); if (!$('.peek').innerHTML) tell('o,0');
  wireBench(); showMok();
  const changed = q => { store(); const y = scrollY, l = $('.more .rows').scrollTop; drawTrain(); scrollTo(0, y); $('.more .rows').scrollTop = l; if (q) $(q)?.focus({ preventScroll: true }); };
  const setSkill = (k, v) => { b.skills[k] = Math.max(0, Math.min(SKILL_MAX, v, b.skills[k] + SKILL_POINTS - R.skillTotal(b))); };
  page.querySelectorAll('[data-sk]').forEach(x => { x.onclick = () => { const [k, d] = x.dataset.sk.split(','); setSkill(k, b.skills[k] + Number(d)); sfx.tap(); changed(`[data-sk="${x.dataset.sk}"]`); }; });
  page.querySelectorAll('[data-range]').forEach(x => {
    const k = x.dataset.range;
    x.oninput = () => { // keep the slider itself in place while dragging
      setSkill(k, Number(x.value)); x.value = b.skills[k]; x.parentElement.querySelector('output').textContent = b.skills[k];
      const l = SKILL_POINTS - R.skillTotal(b), box = x.closest('.panel'); $('.budget b', box).textContent = t('{0} left', l); $('.budget i', box).style.width = `${100 - l}%`;
    };
    x.onchange = () => changed(`[data-range=${k}]`);
  });
  page.querySelectorAll('[data-up]').forEach(x => { x.onclick = () => { const [i, k, d] = x.dataset.up.split(','); b.moves[i][k] += Number(d); sfx.tap(); changed(`[data-up="${x.dataset.up}"]`); }; });
  page.querySelectorAll('[data-drop]').forEach(x => { x.onclick = () => { b.moves.splice(Number(x.dataset.drop), 1); sfx.tap(); changed(); }; });
  page.querySelectorAll('[data-add]').forEach(x => { x.onclick = () => { b.moves.push({ id: x.dataset.add, p: 0, a: 0, u: 0 }); sfx.up(); changed(); }; });
  $('#reset').onclick = () => { save.builds[sel] = structuredClone(c.build); sfx.tap(); changed('#reset'); };
}

// ---------- Settings ----------
const SIGN = { 0: '0', h: '½', 1: '1', 2: '2' }, SAYS = { 0: 'no damage', h: 'half damage', 1: 'normal damage', 2: 'double damage' };
/** The keys for the games in the park: press the picture of a key, then the key you want. */
function drawKeys() {
  const box = $('#keys'), names = { up: 'Go up', left: 'Go left', down: 'Go down', right: 'Go right', act: 'Action key' };
  const key = (i, a) => `<button class="cap ${a}" data-key="${i},${a}" aria-label="${t('Player {0}', i + 1)}, ${t(names[a])}: ${sign(i, a)}" title="${t(names[a])}">${sign(i, a)}</button>`;
  box.innerHTML = `<header><div><h2>${t('Keys for the games')}</h2><p id="keysay" role="status">${t('Click a key, then press the one you want instead.')}</p></div><button class="btn" id="usual" ${usual() ? 'disabled' : ''}>${t('Usual keys')}</button></header>
    <div class="both">${[0, 1].map(i => `<div style="--c:${COLORS[i]}"><h3>${t('Player {0}', i + 1)}</h3><div class="board">${ACTIONS.map(a => key(i, a)).join('')}</div></div>`).join('')}</div>`;
  const say = text => { $('#keysay').textContent = text; };
  let stop = null;
  box.querySelectorAll('[data-key]').forEach(b => { b.onclick = () => {
    stop?.(); const [p, a] = b.dataset.key.split(','), i = Number(p); sfx.tap(); b.classList.add('wait'); b.textContent = '?'; say(t('{0}, {1}: press a key. Esc cancels.', t('Player {0}', i + 1), t(names[a])));
    const again = text => { stop(); drawKeys(); if (text) $('#keysay').textContent = text; $(`[data-key="${b.dataset.key}"]`)?.focus({ preventScroll: true }); };
    const press = e => {
      if (e.code === 'Tab') { again(); return; }
      e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
      if (e.code === 'Escape') { again(); return; }
      if (!usable(e.code)) { say(t('This key does not work here. Try another one.')); return; }
      const had = setKey(i, a, e.code, e.key); store(); sfx.tap();
      again(had ? t('That key was taken, so the two have swapped: {0}, {1}.', t('Player {0}', had[0] + 1), t(names[had[1]])) : t('Saved.'));
    };
    const away = e => { if (!e.target.closest?.('[data-key]')) again(); };
    stop = () => { removeEventListener('keydown', press, true); removeEventListener('pointerdown', away, true); stop = null; };
    addEventListener('keydown', press, true); addEventListener('pointerdown', away, true);
  }; });
  $('#usual').onclick = () => { stop?.(); useKeys(); store(); sfx.tap(); drawKeys(); $('#keysay').textContent = t('Saved.'); };
}
let setTab = 'app'; // on a phone Settings shows one section at a time
function drawSettings() {
  stage.hide();
  const cell = (a, d, i) => { const v = save.chart[i]; return [`f${v}${v === CHART[i] ? '' : ' mine'}`, SIGN[v], t('{0} against {1}: {2}', t(ELEMENTS[a].name), t(ELEMENTS[d].name), t(SAYS[v]))]; }, n = TYPES.length;
  page.innerHTML = `${appPanel()}<section class="panel detail"><h2>${t('Details in Safari')}</h2><p>${t('If Safari does not run smoothly on this device, choose Low.')}</p>${detailRow()}</section><section class="panel keys" id="keys"></section><div class="settop"><h2>${t('Strong and weak types')}</h2><p>${t('Tap a square to change how much damage an attack does. When you play together, the table of the player who hosts the game counts.')}</p>
    <div class="key">${Object.keys(SAYS).sort((a, b) => '2h01'.indexOf(a) - '2h01'.indexOf(b)).map(v => `<span><i class="f${v}">${SIGN[v]}</i>${t(SAYS[v])}</span>`).join('')}<button class="btn" id="normal">${t('Original table')}</button></div></div>
    <div class="chartbox"><table class="chart"><thead><tr><th>${t('Defender')} →<br>${t('Attacker')} ↓</th>${TYPES.map(d => `<th scope="col" data-el="${d}"><span>${t(ELEMENTS[d].name)}</span></th>`).join('')}</tr></thead>
    <tbody>${TYPES.map((a, r) => `<tr><th scope="row" data-el="${a}"><span>${t(ELEMENTS[a].name)}</span></th>${TYPES.map((d, k) => { const [cls, sign, say] = cell(a, d, r * n + k); return `<td><button class="${cls}" data-cell="${r * n + k}" aria-label="${say}" title="${say}">${sign}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  paint(); drawKeys();
  const tabs = [['app', t('Install on this device'), '.app, section:first-child'], ['detail', t('Details in Safari'), '.detail'], ['types', t('Strong and weak types'), '.settop, .chartbox']];
  const show = id => { setTab = id; page.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('shown', x.dataset.tab === id)); page.querySelectorAll('.settabs button').forEach(x => x.setAttribute('aria-pressed', x.dataset.to === id)); };
  tabs.forEach(([id, , q]) => page.querySelectorAll(`:scope > :is(${q})`).forEach(x => { x.dataset.tab ??= id; }));
  page.insertAdjacentHTML('afterbegin', `<div class="settabs">${tabs.map(([id, name]) => `<button class="btn" data-to="${id}">${name}</button>`).join('')}</div>`);
  page.querySelectorAll('.settabs button').forEach(b => { b.onclick = () => { sfx.tap(); show(b.dataset.to); }; });
  show(setTab);
  wireDetail(page);
  const normal = $('#normal'), fresh = () => { normal.disabled = save.chart === CHART; }; fresh();
  $('.chart').onclick = e => {
    const b = e.target.closest('[data-cell]'); if (!b) return;
    const i = Number(b.dataset.cell), a = TYPES[Math.floor(i / n)], d = TYPES[i % n];
    save.chart = nextCell(save.chart, a, d); store(); sfx.tap(); fresh();
    const [cls, sign, say] = cell(a, d, i); b.className = cls; b.textContent = sign; b.title = say; b.setAttribute('aria-label', say);
  };
  normal.onclick = () => dialog(document.body, `<h2>${t('Go back to the original table?')}</h2><p>${t('All your changes to the table will be lost.')}</p><div class="acts"><button class="btn main">${t('Keep my table')}</button><button class="btn" id="yes">${t('Original table')}</button></div>`,
    d => { $('#yes', d).onclick = () => { save.chart = CHART; store(); sfx.tap(); drawSettings(); }; });
}

// ---------- Lobby ----------
const myName = () => save.name.trim() || t('Player');
const myCard = () => ({ name: myName(), cid: save.active, build: save.builds[save.active] });
function cleanCard(p) {
  const build = p && R.cleanBuild(p.cid, p.build);
  return build ? { name: String(p.name || 'Guest').slice(0, 14), cid: p.cid, build } : null;
}

function drawLobby() {
  sel = save.active;
  const c = MOKI[sel], state = net?.state;
  let right;
  if (state === 'hosting') right = `<section class="panel col center"><h2>${t('Your room')}</h2>${net.code
    ? `<p>${t('Tell the other player this code')}</p><div class="big" id="roomcode">${net.code}</div><button class="btn" id="share">${t('Share link')}</button><p class="dim">${t('When they join, you choose the arena. Keep this screen open.')}</p>`
    : `<p>${net.error ? '' : t('Opening a room…')}</p>`}${net.error ? `<p class="err">${esc(t(net.error))}</p>` : ''}<button class="btn" id="cancel">${t('Close room')}</button></section>`;
  else if (state === 'joining') right = `<section class="panel col center"><h2>${t('Joining {0}…', esc(net.code))}</h2><p class="dim">${t('This usually takes a few seconds.')}</p><button class="btn" id="cancel">${t('Cancel')}</button></section>`;
  else if (state === 'ready') right = `<section class="panel col center"><h2>${t('Connected!')}</h2><p class="versus">${esc(net.me.name)} vs ${esc(net.other?.name || '…')}</p><p class="dim">${t('Entering the arena…')}</p></section>`;
  else right = `<section class="panel col"><h2>${t('Play together')}</h2><button class="btn main" id="host">${t('Host a game')}</button>
      <form class="join" id="jf"><input type="text" id="code" maxlength="4" placeholder="${t('CODE')}" aria-label="${t('Room code')}" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(net?.want || '')}"><button class="btn">${t('Join')}</button></form>
      ${net?.error ? `<p class="err" role="alert">${esc(t(net.error))}</p>` : ''}</section>
    <section class="panel col"><h2>${t('Play alone')}</h2><p>${t('Practise against the computer with a random Mok.')}</p><button class="btn" id="solo">${t('Start practice battle')}</button></section>`;
  page.innerHTML = `<div class="lobby"><section class="panel side chooser" style="--c:var(--torch)"><header><h3>${t('Choose a Mok')}</h3></header>
      <div class="mine">${shows(sel)}</div>
      <div class="faces" role="group" aria-label="${t('Choose a Mok')}">${visible().sort(byNumber).map(id => `<button data-face="${id}" aria-pressed="${id === sel}" aria-label="${numberText(id)} ${MOKI[id].name}" title="${numberText(id)} ${MOKI[id].name}" ${state ? 'disabled' : ''}><img src="${thumbs[id] || ''}" alt=""></button>`).join('')}</div></section>
    <div class="col" data-el="${c.el}"><button class="hole" aria-label="${t('{0} in 3D: drag to turn, tap to see it move', c.name)}"></button>
    <div class="facts"><h2 style="font-size:32px">${c.name}</h2>${typeChips(c)}</div>
    <label class="f">${t('Your name')}<input type="text" id="name" maxlength="14" value="${esc(save.name)}" placeholder="${t('Player')}" autocomplete="nickname" ${state ? 'disabled' : ''}></label></div>
    <div class="col">${right}</div></div>`;
  showMok();
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  $('#name').oninput = e => { save.name = e.target.value; store(); };
  { // pointing at a Mok, or walking there with the keys, shows it large; leaving brings back the chosen one
    const box = $('.chooser .mine'), faces = $('.chooser .faces'); let seen = sel; const look = id => { if (id === seen) return; seen = id; box.innerHTML = shows(id); box.classList.toggle('peek', id !== sel); };
    faces.querySelectorAll('[data-face]').forEach(b => { const id = b.dataset.face; b.onpointerenter = e => { if (e.pointerType !== 'touch') look(id); }; b.onfocus = () => look(id); b.onclick = () => { makeFighter(id); sel = id; sfx.cry(id); const y = scrollY, l = faces.scrollTop; drawLobby(); scrollTo(0, y); $('.chooser .faces').scrollTop = l; $(`[data-face="${id}"]`).focus({ preventScroll: true }); }; });
    faces.onpointerleave = faces.onfocusout = () => look(sel);
  }
  on('#host', () => { sfx.tap(); startHost(); });
  on('#cancel', () => { sfx.tap(); leaveNet(); drawLobby(); });
  on('#solo', () => { sfx.tap(); startSolo(); });
  on('#share', async () => {
    const url = new URL(shareAddress()); url.hash = ''; url.searchParams.set('room', net.code);
    try { if (navigator.share) await navigator.share({ title: 'Mokomo', text: t('Battle me in Mokomo! Room {0}', net.code), url: url.href }); else { await copyText(url.href); toast(t('Link copied')); } } catch (e) { if (e.name !== 'AbortError') toast(url.href); }
  });
  const jf = $('#jf'); if (jf) jf.onsubmit = e => { e.preventDefault(); const code = normalizeCode($('#code').value); if (code.length === 4) startJoin(code); else { net = { error: 'A room code has 4 characters.', want: code }; sfx.no(); drawLobby(); } };
}

// ---------- online ----------
// Messages: hello, welcome, no, ping/pong, look (the arena the host is looking at), start, pick, turn, again, bye
function leaveNet() {
  const n = net; net = null; if (!n) return;
  clearInterval(n.pinger);
  try { n.room?.destroy(); } catch { /* already closed */ }
  try { n.link?.close(); } catch { /* already closed */ }
}
const fail = msg => { leaveNet(); net = { error: msg }; if (screen === 'lobby' && !fight) drawLobby(); else toast(t(msg)); };
const sharedClock = () => performance.now() + (net?.offset || 0); // the host's clock

function startHost() {
  leaveNet();
  const n = net = { role: 'host', state: 'hosting', code: '', offset: 0, me: myCard() };
  n.room = hostRoom({
    maxGuests: 1,
    onCode: code => { if (net === n) { n.code = code; if (screen === 'lobby') drawLobby(); } },
    onError: msg => { if (net === n && n.state === 'hosting') { n.error = msg; if (screen === 'lobby') drawLobby(); } },
    onLink: link => {
      if (net !== n || n.link) { link.close(); return; }
      n.link = link;
      link.onmessage = m => net === n && hostHears(n, m);
      link.onclose = () => net === n && lost();
    },
  });
  drawLobby();
}
function hostHears(n, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'ping') n.link.send({ t: 'pong', a: m.a, h: performance.now() });
  else if (m.t === 'hello' && n.state === 'hosting') {
    const card = cleanCard(m.card);
    if (m.v !== NET_VERSION || !card) { n.link.send({ t: 'no', why: 'The two devices have different versions of Mokomo. Reload the page on both.' }); setTimeout(() => net === n && startHost(), 400); return; }
    n.other = card; n.me = myCard(); n.state = 'ready'; n.room.stopListening();
    n.link.send({ t: 'welcome', card: n.me });
    sfx.up(); go('lobby'); setTimeout(() => net === n && hostStart(n), 1500); // time for the clocks to agree
  } else if (m.t === 'pick' && fight?.net === n) fight.hear(1, m.turn, m.i);
  else if (m.t === 'again' && fight?.net === n) fight.wantAgain(1);
  else if (m.t === 'bye') lost();
}
function hostStart(n) {
  openChoice(save.arena, n, arena => {
    const st = R.newBattle([n.me, n.other], undefined, save.chart), at = performance.now() + 900;
    n.link.send({ t: 'start', st, arena, at });
    beginFight({ st, side: 0, arena, at, net: n });
  });
}

function startJoin(code) {
  leaveNet();
  const n = net = { role: 'guest', state: 'joining', code, want: code, offset: 0, me: myCard(), pings: [] };
  n.room = joinRoom(code, {
    onError: msg => { if (net === n) { fail(msg); net.want = code; if (screen === 'lobby') drawLobby(); } },
    onLink: link => {
      if (net !== n) { link.close(); return; }
      n.link = link;
      link.onmessage = m => net === n && guestHears(n, m);
      link.onclose = () => net === n && lost();
      link.send({ t: 'hello', v: NET_VERSION, card: n.me });
      const ping = () => link.send({ t: 'ping', a: performance.now() });
      for (let i = 0; i < 8; i++) setTimeout(ping, i * 130);
      n.pinger = setInterval(ping, 4000);
    },
  });
  drawLobby();
}
function guestHears(n, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'pong') { // the quickest round trips give the most exact clock difference
    const now = performance.now(), trip = now - m.a;
    n.pings.push({ trip, off: m.h + trip / 2 - now }); if (n.pings.length > 16) n.pings.shift();
    n.offset = n.pings.reduce((a, b) => (b.trip < a.trip ? b : a)).off;
  } else if (m.t === 'welcome') { n.other = cleanCard(m.card); n.state = 'ready'; sfx.up(); go('lobby'); }
  else if (m.t === 'look' && (!fight || fight.over)) { if (choice) choice.look(knownArena(m.arena)); else openChoice(knownArena(m.arena), n); }
  else if (m.t === 'start') beginFight({ st: m.st, side: 1, arena: knownArena(m.arena), at: m.at, net: n });
  else if (m.t === 'turn' && fight?.net === n) fight.show(m.st, m.ev, m.at);
  else if (m.t === 'again' && fight?.net === n) fight.wantAgain(0);
  else if (m.t === 'no') fail(String(m.why).slice(0, 120));
  else if (m.t === 'busy') fail('That room is already full.');
  else if (m.t === 'bye') lost();
}
function lost() {
  const f = fight, name = net?.other?.name || t('The other player');
  leaveNet();
  if (f) f.lost(name); else { net = { error: 'The connection was lost. Open or join a room again.' }; if (choice) toLobby(); else if (screen === 'lobby') drawLobby(); }
}

function startSolo() {
  leaveNet();
  openChoice(save.arena, null, arena => {
    const ids = visible().filter(i => i !== save.active), cid = ids[Math.floor(Math.random() * ids.length)];
    const st = R.newBattle([myCard(), { name: t('Computer'), cid, build: MOKI[cid].build }], undefined, save.chart);
    beginFight({ st, side: 0, arena, at: performance.now() + 900, net: null });
  });
}

// ---------- choosing the arena ----------
let choice = null;
function fullScreen() { document.body.classList.add('fight'); $('#top').hidden = page.hidden = true; arenaEl.hidden = false; page.innerHTML = ''; }
function toLobby(to = 'lobby') { closeChoice(); arenaEl.hidden = true; $('#top').hidden = page.hidden = false; document.body.classList.remove('fight'); go(to); }
function closeChoice() {
  if (!choice) return;
  clearTimeout(choice.wait); choice.ro.disconnect(); choice = null; stopMusic(); stage.hide(); stage.bottom = 0; arenaEl.innerHTML = '';
}
/** A grid with a picture of every arena; the one looked at is shown in 3D behind it. Only the player who gets onStart chooses, the other one watches. */
function openChoice(first, n, onStart) {
  fight?.close(); fight = null; closeChoice(); fullScreen(); menuMusic(null);
  const ids = Object.keys(ARENAS).filter(id => ARENAS[id].ready), born = performance.now();
  arenaEl.innerHTML = `<div class="tools"><button id="snd">${soundWord()}</button><button id="quit">${t('Leave')}</button></div>
    <div class="dock choice"><header><div aria-live="polite"><p>${onStart ? t('Choose the arena') : t('{0} is choosing the arena…', esc(n.other.name))}</p><h2></h2><small></small></div>${onStart ? `<button class="btn main" id="go">${t('Fight!')}</button>` : ''}</header>
    <div class="maps">${ids.map(id => `<button data-arena="${id}" aria-label="${t(ARENAS[id].name)}" ${onStart ? '' : 'disabled'}><img src="img/arenas/${id}.webp" alt="" width="320" height="200" draggable="false"><span>${t(ARENAS[id].name)}</span></button>`).join('')}</div></div>`;
  const dock = $('.dock', arenaEl), maps = $('.maps', dock), tiles = [...maps.children], me = choice = { arena: null, ro: new ResizeObserver(() => { stage.bottom = dock.offsetHeight; }) };
  me.ro.observe(dock); stage.bottom = dock.offsetHeight;
  me.look = id => {
    if (id === me.arena) return;
    const fresh = me.arena === null; me.arena = id; clearTimeout(me.wait);
    tiles.forEach(b => b.setAttribute('aria-pressed', b.dataset.arena === id));
    $('h2', dock).textContent = t(ARENAS[id].name); $('small', dock).textContent = t(ARENAS[id].text);
    // Passing quickly over the pictures builds nothing; the song waits a little longer than the arena
    const show = () => {
      stage.preview(id); if (onStart) n?.link.send({ t: 'look', arena: id });
      me.wait = setTimeout(() => startMusic(id, performance.now(), () => performance.now()), 300);
    };
    if (fresh) show(); else { if (onStart) sfx.tap(); me.wait = setTimeout(show, 100); }
  };
  const start = () => { if (performance.now() - born < 400) return; save.arena = me.arena; store(); sfx.count(true); onStart(me.arena); }; // not by the second half of a double click
  $('#snd', arenaEl).onclick = () => askSound(arenaEl);
  $('#quit', arenaEl).onclick = () => { sfx.tap(); leaveNet(); toLobby(); };
  if (onStart) {
    $('#go', dock).onclick = start;
    let touch = false; // a mouse shows an arena by pointing and takes it with a click; a finger shows it with a tap and takes it with the button
    tiles.forEach((b, i) => {
      b.onpointerdown = e => { touch = e.pointerType !== 'mouse'; };
      b.onpointermove = e => { if (e.pointerType === 'mouse') me.look(b.dataset.arena); };
      b.onfocus = () => me.look(b.dataset.arena);
      b.onclick = e => { me.look(b.dataset.arena); if (!touch || e.detail === 0) start(); };
      b.onkeydown = e => {
        const row = getComputedStyle(maps).gridTemplateColumns.split(' ').length, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[e.key];
        if (step) { e.preventDefault(); tiles[i + step]?.focus(); }
      };
    });
  }
  me.look(first);
  if (onStart) tiles[ids.indexOf(first)].focus({ preventScroll: true });
}

// ---------- Battle ----------
let wake = null;
function beginFight(o) { closeChoice(); fight?.close(); fight = o instanceof Fight ? o : new Fight(o); fight.start(); }

const LEAD = 350; // ms between the host working out a turn and both devices starting it: time for the message to arrive
const phoneColumns = matchMedia('(orientation:landscape) and (max-height:500px)'); // the same rule as in css/style.css
class Fight {
  constructor({ st, side, arena, at, net: n }) {
    Object.assign(this, { st, side, arena, at, net: n, picks: [null, null], again: [false, false], open: true, busy: true, queue: [] });
  }
  near(who) { return who === this.side ? 0 : 1; } // battle seat -> place on this screen
  /** The timetable: everything in a battle happens at a time on the clock both devices share. A device that is late waits less and catches up. */
  clock() { return this.net ? sharedClock() : performance.now(); }
  async step(ms) { this.due += ms; const left = this.due - this.clock(); if (left > 0) await pause(left); }
  get me() { return this.st.f[this.side]; }
  get foe() { return this.st.f[1 - this.side]; }
  opening() { return `${esc(this.me.name)}<br>vs<br>${esc(this.foe.name)}`; }

  async start() {
    fullScreen();
    const plate = (f, cls) => `<div class="plate ${cls}" data-el="${MOKI[f.cid].el}"><header><b>${MOKI[f.cid].name}</b><span>${esc(f.name)}</span></header><div class="line"><div class="hp"><u></u><i></i></div><span class="num"></span></div><footer><div class="tags"></div></footer></div>`;
    arenaEl.innerHTML = `${plate(this.foe, 'foe')}${plate(this.me, 'me')}<div class="tools"><button id="snd">${soundWord()}</button><button id="quit">${t('Leave')}</button></div>
      <div class="dock"><p class="say" aria-live="polite"></p><div class="menu"><div class="moves"></div><section class="screen"></section></div></div><div class="banner"></div>`;
    $('#quit', arenaEl).onclick = () => this.askLeave(); $('#snd', arenaEl).onclick = () => askSound(arenaEl);
    this.plates = [$('.plate.me', arenaEl), $('.plate.foe', arenaEl)]; this.cursor = 0; this.keys = e => this.key(e); addEventListener('keydown', this.keys);
    this.shown = this.st.f.map(f => ({ hp: f.hp, max: f.max }));
    this.fit = () => {
      const dock = $('.dock', arenaEl), h = dock.offsetHeight, moves = $('.moves', dock); arenaEl.style.setProperty('--dock', h + 'px'); arenaEl.style.setProperty('--foe', this.plates[1].offsetHeight + 'px');
      if (phoneColumns.matches) { // a phone held sideways: the attacks have their own column and, while choosing, the card its bar below; the fight gets the rest
        stage.bottom = 0; stage.signs = [];
        if (h) stage.between(Math.round(moves.getBoundingClientRect().right), $('.screen', dock).offsetHeight); else stage.between(); // the bar is 0 high while it is hidden
      } else { stage.between(); stage.bottom = h; stage.signs = this.plates.map(p => p.getBoundingClientRect()); }
    };
    this.ro = new ResizeObserver(this.fit); this.ro.observe($('.dock', arenaEl)); this.ro.observe(this.plates[1]); // a long name makes the bar taller
    [0, 1].forEach(w => this.drawPlate(w)); this.drawMoves(false); this.say('');
    navigator.wakeLock?.request('screen').then(w => { this.open ? wake = w : w.release(); }).catch(() => {});
    stage.startBattle(this.me.cid, this.foe.cid, this.arena);
    menuMusic(null); this.music();

    this.banner(this.opening()); this.due = this.at - 900; await this.step(1700); if (!this.open) return;
    this.banner(''); await stage.intro(ms => this.step(ms)); if (!this.open) return;
    this.banner(t('Fight!')); sfx.count(true); this.choose(); await pause(800); if (this.open && this.st.winner === null) this.banner('');
  }

  music() { startMusic(this.arena, this.at, () => this.clock()); }
  say(t) { $('.say', arenaEl).textContent = t; }
  banner(html, extra = '', end = false) { const b = $('.banner', arenaEl); b.classList.toggle('end', end); b.innerHTML = html ? `<strong>${html}</strong>${extra}` : extra; }
  drawPlate(who) {
    const f = this.st.f[who], s = this.shown[who], el = this.plates[this.near(who)], q = s.hp / s.max, bar = $('.hp i', el);
    bar.style.transform = $('.hp u', el).style.transform = `scaleX(${q})`; bar.className = q < 0.25 ? 'low' : q < 0.5 ? 'mid' : '';
    $('.line .num', el).textContent = `${s.hp} / ${s.max}`;
    $('.tags', el).innerHTML = Object.entries(EFFECTS).filter(([k]) => f[k] > 0).map(([k, [n, c]]) => `<i style="--c:${c}">${t(n)} ${f[k]}</i>`).join('');
    arenaEl.style.setProperty('--foe', this.plates[1].offsetHeight + 'px'); // on a phone my life bar hangs under the other one
  }
  /** The attacks two by two on the left; the screen beside them tells about the one that is pointed at. */
  drawMoves(active, chosen = null) {
    const a = this.me, box = $('.moves', arenaEl), had = box.contains(document.activeElement), list = R.mustScuffle(a) ? [[-1, SCUFFLE, 1]] : a.moves.map((m, i) => [i, m, a.left[i]]);
    $('.dock', arenaEl).classList.toggle('choosing', active); this.list = list.map(x => x[0]); if (chosen !== null) this.cursor = chosen; if (!this.list.includes(this.cursor)) this.cursor = this.list[0]; this.ready = active;
    box.innerHTML = list.map(([i, m, left]) => `<div data-row="${i}"><button data-i="${i}" data-el="${m.el}" class="${chosen === i ? 'chosen' : ''}" ${active && left > 0 ? '' : 'disabled'}><i aria-hidden="true">▶</i><b>${t(m.name)}</b></button></div>`).join('');
    box.querySelectorAll('[data-row]').forEach(r => { r.onpointerenter = e => { if (e.pointerType !== 'touch') this.point(Number(r.dataset.row)); }; r.onpointerdown = e => { this.touch = e.pointerType === 'touch'; this.known = this.cursor; if (this.touch) this.point(Number(r.dataset.row)); }; });
    box.querySelectorAll('button').forEach(b => { const i = Number(b.dataset.i); b.onfocus = () => { if (!this.touch) this.point(i); }; b.onclick = e => { const first = this.touch && e.detail && this.known !== i; this.touch = false; first ? sfx.tap() : this.pick(i); }; }); // a finger looks first, the second tap attacks
    this.point(this.cursor); if (had) $(`[data-i="${this.cursor}"]`, box)?.focus({ preventScroll: true });
    if (phoneColumns.matches) this.fit();
  }
  point(i) {
    const a = this.me, foe = MOKI[this.foe.cid], m = i < 0 ? SCUFFLE : a.moves[i], left = i < 0 ? '∞' : a.left[i], f = m.kind === 'hit' ? R.elementFactor(m.el, foe, this.st.chart) : 1; this.cursor = i;
    arenaEl.querySelectorAll('[data-row]').forEach(r => r.classList.toggle('at', Number(r.dataset.row) === i));
    const fact = (name, v, small = '') => `<div><dt>${name}</dt><dd class="num">${v}${small ? `<small>${small}</small>` : ''}</dd></div>`;
    const does = m.kind === 'hit' ? fact(t('Power'), m.power) + fact(t('Hits'), Math.round(R.hitChance(a, this.foe, m)) + '%') : m.heal ? fact(t('Heals'), m.heal + '%') : fact(t('Does'), m.effect === 'guard' ? t('Block') : m.effect === 'tiny' ? t('Shrinks') : m.effect === 'hide' ? t('Hides') : t('Power up'));
    $('.screen', arenaEl).innerHTML = `<header><b>${t(m.name)}</b>${m.el === 'wild' ? '' : elChip(m.el)}</header><dl>${does}${fact(t('Left'), left, i < 0 ? '' : '/' + m.uses)}</dl><p>${i < 0 ? t('All moves are used up') + '. ' : ''}${t(m.text)}${f === 1 ? '' : ` <em class="${f > 1 ? 'good' : 'bad'}">${f === 0 ? t('No effect on {0}.', foe.name) : f > 1 ? t('Strong against {0}.', foe.name) : t('Weak against {0}.', foe.name)}</em>`}</p><button class="btn main use" ${this.ready && left !== 0 ? '' : 'disabled'}>${t('Attack!')}</button>`;
    $('.use', arenaEl).onclick = () => this.pick(i);
  }
  /** Arrow keys walk over the attacks and Enter attacks, wherever the focus is. */
  key(e) {
    if (!this.ready || $('dialog[open]')) return; const step = { ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 }[e.key]; // two beside each other
    if (step) { e.preventDefault(); const to = this.list.indexOf(this.cursor) + step; if (to < 0 || to >= this.list.length) return; this.point(this.list[to]); $(`[data-i="${this.cursor}"]:not(:disabled)`, arenaEl)?.focus({ preventScroll: true }); sfx.tap(); }
    else if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); this.pick(this.cursor); }
  }

  choose() {
    this.busy = false; stage.setShot('choose'); this.drawMoves(true); this.say(t('What should {0} do?', MOKI[this.me.cid].name));
    if (!this.net) this.picks[1] = R.cpuPick(this.st, 1);
    this.settle();
  }
  pick(i) {
    if (this.busy || this.picks[this.side] !== null || !R.legalPick(this.me, i)) return;
    sfx.tap(); this.picks[this.side] = i; this.drawMoves(false, i);
    if (this.net) { this.say(t('Waiting for {0}…', this.foe.name)); if (this.side) this.net.link.send({ t: 'pick', turn: this.st.turn, i }); clearTimeout(this.idle); this.idle = setTimeout(() => { if (this.open && !this.busy) stage.setShot('orbit'); }, 1400); }
    this.settle();
  }
  /** Host only: the guest's choice has arrived. It may come while this device is still showing the last turn. */
  hear(who, turn, i) {
    if (turn !== this.st.turn || this.picks[who] !== null || this.st.winner !== null || !R.legalPick(this.st.f[who], i)) return;
    this.picks[who] = i; this.settle();
  }
  settle() {
    if (this.side !== 0 || this.busy || this.picks.includes(null)) return;
    const { state, events } = R.resolveTurn(this.st, this.picks);
    const at = this.clock() + (this.net ? LEAD : 0);
    this.net?.link.send({ t: 'turn', st: state, ev: events, at });
    this.show(state, events, at);
  }
  /** Queued, so a turn that arrives early waits for the running animation. */
  show(st, ev, at) { this.queue.push([st, ev, at]); if (!this.showing) this.runQueue(); }
  async runQueue() {
    this.showing = true;
    while (this.queue.length && this.open) {
      const [st, ev, at] = this.queue.shift(), now = this.clock(); this.due = Number.isFinite(at) ? Math.min(at, now + 1500) : now;
      this.busy = true; clearTimeout(this.idle); this.picks = [null, null]; this.banner(''); this.drawMoves(false);
      await this.play(ev); if (!this.open) return;
      this.st = st; this.shown = st.f.map(f => ({ hp: f.hp, max: f.max })); [0, 1].forEach(w => { this.drawPlate(w); stage.settle(this.near(w), st.f[w]); });
      if (st.winner === null && !this.queue.length) this.choose();
    }
    this.showing = false;
  }

  pop(who, text, cls = '', small = '') {
    const p = stage.screenPoint(this.near(who)), e = document.createElement('div');
    e.className = `pop ${cls}`; e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; e.innerHTML = text + (small ? `<small>${small}</small>` : '');
    arenaEl.append(e); setTimeout(() => e.remove(), 1200);
  }
  async play(events) {
    let lastEl = 'wild';
    for (const e of events) {
      if (!this.open) return;
      const side = e.who === undefined ? 0 : this.near(e.who), f = this.st.f[e.who], name = f && MOKI[f.cid].name;
      if (e.k === 'use') {
        await this.step(250); if (!this.open) return;
        this.say(t('{0} uses {1}!', name, t((MOVES[e.move] || SCUFFLE).name))); lastEl = MOVES[e.move]?.look || e.el; { const move = { ...e, side, el: lastEl }; stage.act(move); await this.step(stage.actTime(move)); }
      } else if (e.k === 'miss') { stage.dodge(side); this.pop(e.who, t('Missed!'), 'miss'); this.say(t(e.unseen ? 'Where is {0}? Nobody sees it!' : '{0} got out of the way!', name)); await this.step(950); }
      else if (e.k === 'none') { this.pop(e.who, t('No effect'), 'miss'); this.say(t('That does nothing to {0}!', name)); await this.step(1050); }
      else if (e.k === 'dmg') {
        if (e.burn) { stage.setShot(side ? 'foe' : 'mine'); await this.step(350); if (!this.open) return; this.say(t('{0} is hurt by the fire.', name)); }
        if (e.recoil) { await this.step(350); if (!this.open) return; this.say(t('{0} hurt itself too.', name)); }
        stage.hit({ ...e, side, el: lastEl });
        this.shown[e.who].hp = e.hp; this.drawPlate(e.who);
        this.pop(e.who, e.amount, e.crit ? 'crit' : '', e.crit ? t('Critical!') : e.guard ? t('Blocked') : e.eff > 1 ? t('Strong hit') : e.eff < 1 ? t('Weak hit') : '');
        await this.step(e.burn || e.recoil ? 750 : 1050);
      } else if (e.k === 'heal') { stage.heal(side); this.shown[e.who].hp = e.hp; this.drawPlate(e.who); this.pop(e.who, `+${e.amount}`, 'heal'); await this.step(950); }
      else if (e.k === 'status') { stage.status(side, e.s); this.say(t({ burn: '{0} is burning!', slow: '{0} is slowed down!', weak: '{0} is weakened!', power: '{0} is powered up!', guard: '{0} braces itself!', tiny: '{0} is tiny now!', hide: '{0} has vanished!' }[e.s], name)); await this.step(850); }
      else if (e.k === 'faint') { this.say(t('{0} is out of the fight!', name)); stage.faint(side); await this.step(1550); }
      else if (e.k === 'end') return this.finish(e.winner);
    }
  }

  finish(winner) {
    const won = winner === this.side; this.over = true;
    stopMusic();
    if (winner >= 0) stage.victory(this.near(winner)); else stage.setShot('orbit');
    winner < 0 ? sfx.down() : won ? sfx.win() : sfx.lose();
    $('.dock', arenaEl).hidden = true; this.plates[0].hidden = this.plates[1].hidden = true; stage.bottom = 0; stage.between();
    const m = winner >= 0 && MOKI[this.st.f[winner].cid].name;
    this.endText = [winner < 0 ? t('Draw!') : won ? t('You win!') : t('You lose'), winner < 0 ? t('Both Moki are down.') : t('{0} takes the arena.', m)];
    this.endButtons();
  }
  endButtons(note = '') {
    const mine = this.again[this.side], other = this.again[1 - this.side];
    this.banner(this.endText[0], `<p>${esc(note || (this.net && other && !mine ? t('{0} wants a rematch!', this.foe.name) : mine ? t('Waiting for {0}…', this.foe.name) : this.endText[1]))}</p>
      <div class="acts">${note ? '' : `<button class="btn main" id="again" ${mine ? 'disabled' : ''}>${t('Rematch')}</button>`}<button class="btn" id="back">${t('Back')}</button></div>`, true);
    const a = $('#again', arenaEl); if (a) a.onclick = () => { sfx.tap(); if (!this.net) return startSolo(); this.net.link.send({ t: 'again' }); this.wantAgain(this.side); };
    $('#back', arenaEl).onclick = () => { sfx.tap(); this.leave(); };
  }
  wantAgain(who) {
    this.again[who] = true;
    if (this.side === 0 && this.again[0] && this.again[1]) hostStart(this.net);
    else if (this.over) this.endButtons();
  }

  askLeave() {
    dialog(arenaEl, `<h2>${t('Leave the battle?')}</h2><p>${this.net ? t('The battle ends for both players.') : t('This battle will be lost.')}</p><div class="acts"><button class="btn main" value="no">${t('Keep fighting')}</button><button class="btn" id="yes" value="yes">${t('Leave')}</button></div>`,
      d => { $('#yes', d).onclick = () => this.leave(); });
  }
  lost(name) {
    stopMusic(); this.open = false; clearTimeout(this.idle);
    if (this.over) { this.open = true; this.net = null; this.endButtons(t('{0} has left.', name)); return; }
    stage.setShot('orbit'); $('.dock', arenaEl).hidden = true; stage.between();
    this.banner(t('Connection lost'), `<p>${esc(t('{0} is no longer connected.', name))}</p><div class="acts"><button class="btn main" id="back">${t('Back')}</button></div>`);
    $('#back', arenaEl).onclick = () => this.leave();
  }
  leave() { this.close(); fight = null; leaveNet(); toLobby(); }
  close() { this.open = false; removeEventListener('keydown', this.keys); clearTimeout(this.idle); this.ro?.disconnect(); stopMusic(); wake?.release().catch(() => {}); wake = null; stage.hide(); arenaEl.innerHTML = ''; }
}

// ---------- games for two on one device ----------
initGames({ elChip, stage, save, store, visible, thumbs: () => thumbs, dialog, askSound, soundWord, toast, full: () => { leaveNet(); fullScreen(); }, leave: () => toLobby('games'), safari: () => go('safari'), onGames: () => screen === 'games' && !page.hidden });
initSafari({ openDex: back => { dexBack = back; go('dex'); }, langRow, wireLang, creator, mokInfo, day: longDate, soundRows, wireSound, detailRow, wireDetail, stage, visible, thumbs: () => thumbs, dialog, askSound, soundWord, toast, esc, elChip, go, playGame: (id, cid, back) => { openArcade(id, cid, back); go('games'); }, Fight, begin: beginFight, endFight: () => { fight?.close(); fight = null; }, full: () => { leaveNet(); fullScreen(); }, leave: () => toLobby('safari') });

// ---------- start ----------
chooseLang(save.lang);
thumbs = stage.pictures(Object.keys(MOKI));
const invited = normalizeCode(new URLSearchParams(location.search).get('room'));
const friendly = normalizeCode(new URLSearchParams(location.search).get('play')); // a link to play the games together
if (invited.length === 4) { net = { want: invited }; go('lobby'); } else if (friendly.length === 4) { inviteToPlay(friendly); go('games'); } else go('home');
splash({ dialog, toast, esc, locale, saved, tap: sfx.tap, idle: () => !fight && !choice && !playing() && !exploring() && !net?.state }).then(() => { sfx.up(); if (invited.length === 4) toast(t('Tap Join to enter the room')); });

preload([sel]).then(() => preloadQuietly([...new Set([...save.bench, ...visible(), ...Object.keys(MOKI)])]));

// For the automatic tests
initTurn({ hold: () => theMatch()?.hold(), go: () => { if (theMatch() && !document.querySelector('dialog[open]')) theMatch().go(); } });
window.__mokomo = { stage, get fight() { return fight; }, get net() { return net; }, get choice() { return choice; }, musicPlace, musicName, getLang, save, get match() { return theMatch(); }, get trip() { return exploring(); }, play };
