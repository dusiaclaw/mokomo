// The windows and messages for the things to do besides battles (js/safari/quests.js): treasures, errands, the rival and the poster in the house.
import { t } from '../i18n.js';
import { MOKI } from '../data.js';
import { sfx } from '../audio.js';
import * as S from './rules.js';
import * as Q from './quests.js';

const $ = (q, el = document) => el.querySelector(q);
let ui = null, screen = null, thumb = () => '';
export function initPlay(helpers) { ui = helpers; screen = $('#battle'); thumb = id => ui.thumbs()[id] || ''; }

/** A small window with one or two buttons; yes() runs after the main one. */
function talk(trip, title, html, main, yes) {
  trip.hold(); sfx.tap(); let ok = false;
  ui.dialog(screen, `<h2>${title}</h2>${html}<div class="acts">${main ? `<button type="button" class="btn main" id="yes">${main}</button>` : ''}<button class="btn">${main ? t('Maybe later') : t('Close')}</button></div>`,
    d => { d.classList.add('talk'); if (!html.includes('rivals')) d.classList.add('words'); if (main) $('#yes', d).onclick = () => { ok = true; d.close(); }; d.addEventListener('close', () => { if (!trip.open) return; trip.world.grace = Math.max(trip.world.grace, 1); trip.go(); if (ok) yes(); }); });
}
const area = r => t(S.REGIONS[r].name);

// ---------- treasures ----------
export function treasure(trip, q) {
  const s = trip.save; if (s.found.includes(q.id)) return; s.found.push(q.id); sfx.heal();
  const n = Q.foundIn(s, q.region), all = Q.inArea(q.region), counter = t('{0}: {1} of {2} treasures found', area(q.region), n, all); let points = q.kind === 'tube' ? 1 : 0, words;
  if (q.kind === 'tube') words = t('A tube of paint! You get a training point.');
  else {
    const free = S.startersIn(ui.visible()).filter(c => !s.caught[c]), c = free[(s.found.length * 7) % free.length];
    words = c ? t('A page of an old sketchbook says: {0} has been seen here: {1}.', MOKI[c].name, area(S.regionsOf(c)[0])) : t('A page of an old sketchbook says: keep drawing!');
  }
  if (n === all) points += Q.SET_BONUS;
  s.points += points; trip.world.points(); trip.store();
  if (n < all) return trip.say(t('Treasure found!'), `${words}<br><b>${counter}</b>`, 4200);
  sfx.win(); const everything = s.found.length === Q.TREASURES.length;
  talk(trip, t('All treasures found: {0}', area(q.region)), `<p>${words}</p><p><b>${t('You get {0} training points more.', Q.SET_BONUS)}</b></p>${everything ? `<p>${t('You have found every treasure on the island. Here is a golden painter’s cap!')}</p>` : ''}`, everything ? t('Wear the golden cap') : '', () => { s.look.cap = 1; s.look.capColor = Q.GOLD; trip.world.redress(); trip.store(); });
}

// ---------- errands ----------
const ASKS = {
  baker: el => t('My oven is too quiet today. Would you walk to me with a {0} Mok at your side?', el),
  gardener: el => t('My garden needs a visitor. Would you bring a {0} Mok to see it?', el),
  fisher: el => t('I want to draw one from life. Would you come by with a {0} Mok?', el),
  librarian: el => t('I am reading about one kind of Moki. Would you show me a {0} Mok?', el),
};
const typeName = el => ui.elChip(el);
export function errandChip(trip) {
  const s = trip.save, e = s.errand, f = e && Q.FOLK.find(x => x.id === e.id); $('.errand', trip.box)?.remove(); if (!f) return;
  const chip = document.createElement('div'); chip.className = 'errand'; chip.innerHTML = `${t('Errand for {0}:', f.name)} ${typeName(e.el)}`; trip.box.append(chip);
}
export function talkFolk(trip, { tr: f }) {
  const s = trip.save, day = S.today(), mine = s.errand?.id === f.id ? s.errand : null;
  if (mine) {
    if (!Q.brings(s, mine.el)) return talk(trip, f.name, `<p>${t('I am still waiting. Let a {0} Mok walk beside you: put it first in your sketchbook.', typeName(mine.el))}</p>`);
    s.errand = null; s.errands[f.id] = { n: (s.errands[f.id]?.n || 0) + 1, day }; s.points += Q.ERRAND_POINTS; trip.world.points(); errandChip(trip); trip.store(); sfx.win();
    return talk(trip, f.name, `<p>${t('Wonderful, that is just what I needed! Thank you, {0}.', MOKI[s.team[0]].name)}</p><p><b>★ ${t('You get {0} training points.', Q.ERRAND_POINTS)}</b></p>`);
  }
  const el = Q.wanted(s, f, ui.visible());
  if (!el || Q.helpedToday(s, f, day)) return talk(trip, f.name, `<p>${t('Thank you for your help! Come and see me again tomorrow.')}</p>`);
  const busy = s.errand && Q.FOLK.find(x => x.id === s.errand.id);
  talk(trip, f.name, `<p>${ASKS[f.id](typeName(el))}</p><p>${t('Reward: {0} training points.', Q.ERRAND_POINTS)}${busy ? ` ${t('Your errand for {0} will wait no longer.', busy.name)}` : ''}</p>`, t('I will help'), () => { s.errand = { id: f.id, el }; errandChip(trip); trip.store(); });
}

// ---------- the rival ----------
export function talkRival(trip, q) {
  const s = trip.save, team = Q.rivalTeam(s, S.startersIn(ui.visible())), name = q.tr.name;
  const words = Q.rivalGames(s) ? t('There you are! It stands {0} to {1}. My Moki have practised.', s.rival.won, s.rival.lost) : t('Hi, I am {0}. I am drawing all the Moki too, and I bet I am faster than you!', name);
  talk(trip, name, `<p>${words}</p><div class="rivals">${team.map(m => `<figure><img src="${thumb(m.cid)}" alt="${MOKI[m.cid].name}"><b>${MOKI[m.cid].name}</b><small>${t('Lv {0}', m.lv)}</small></figure>`).join('')}</div>`, t('Fight!'), () => trip.meet({ tr: q.tr, team, at: 0, ...team[0], region: q.region }));
}

// ---------- the poster ----------
const original = c => `<img src="${MOKI[c].drawing}" alt="" draggable="false">`;
const own = (s, c) => `<svg viewBox="0 0 660 540" aria-hidden="true">${(s.sketches[c] || []).map(l => `<polyline points="${(l.length > 1 ? l : [l[0], l[0]]).map(p => `${(p[0] * 660).toFixed(0)},${(p[1] * 540).toFixed(0)}`).join(' ')}"/>`).join('')}</svg>`;
const paper = (s, p) => `${p.m ? own(s, p.c) : original(p.c)}<b>${MOKI[p.c].name}</b>`;

export function openPoster(trip) {
  const s = trip.save, d = document.createElement('dialog'); d.className = 'pins'; let mine = 0, sel = null; trip.hold(); sfx.tap();
  d.innerHTML = `<header><h2>${t('Poster')}</h2><div class="picked"><button type="button" class="btn" data-do="less" aria-label="${t('Smaller')}">−</button><button type="button" class="btn" data-do="more" aria-label="${t('Bigger')}">＋</button><button type="button" class="btn" data-do="off">${t('Unpin')}</button></div><button type="button" class="btn main" data-do="done">${t('Done')}</button></header><div class="room"><div class="cork"></div></div><aside><div class="seg" role="group"><button type="button" data-m="0">${t('Originals')}</button><button type="button" data-m="1">${t('Mine')}</button></div><div class="tray"></div></aside>`;
  screen.append(d); d.showModal(); const cork = $('.cork', d), tray = $('.tray', d);
  const has = c => (mine ? !!s.sketches[c] : !!s.caught[c] && !!MOKI[c]?.drawing);
  const save = () => trip.store();
  const put = (el, p) => { el.style.left = `${p.x * 100}%`; el.style.top = `${p.y * 100}%`; el.style.width = `${p.w * 100}%`; el.style.rotate = `${p.r}deg`; };
  const choose = p => { sel = p; cork.querySelectorAll('.sheet').forEach(el => el.classList.toggle('on', el.paper === p)); $('.picked', d).style.visibility = p ? '' : 'hidden'; };
  const size = (p, w) => { p.w = Math.max(Q.PAPER.min, Math.min(Q.PAPER.max, w)); const el = [...cork.children].find(e => e.paper === p); if (el) put(el, p); };
  function pin(p) {
    const el = document.createElement('div'); el.className = `sheet${p.m ? ' mine' : ''}`; el.paper = p; el.innerHTML = paper(s, p); put(el, p); cork.append(el);
  }
  function draw() {
    cork.innerHTML = ''; s.poster.filter(p => (p.m ? s.sketches[p.c] : MOKI[p.c]?.drawing)).forEach(pin); choose(sel);
    d.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === mine));
    const list = Object.keys(MOKI).filter(c => has(c) && !s.poster.some(p => p.c === c && p.m === mine));
    tray.innerHTML = list.map(c => `<button type="button" class="sheet${mine ? ' mine' : ''}" data-c="${c}">${paper(s, { c, m: mine })}</button>`).join('') || `<p>${Object.keys(MOKI).some(has) ? t('Everything is on the poster.') : mine ? t('Catch a Mok with the sketchbook, and your drawing will be here.') : t('Catch a Mok first.')}</p>`;
    tray.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { const k = s.poster.length; const p = { c: b.dataset.c, m: mine, x: 0.2 + (k * 0.23) % 0.65, y: 0.3 + (k * 0.17) % 0.42, w: Q.PAPER.start, r: ((k * 37) % 13) - 6 }; s.poster.push(p); sel = p; sfx.tap(); save(); draw(); }; });
  }
  // One finger moves a paper, two fingers make it bigger or smaller
  const fingers = new Map(); let held = null, from = null;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const anew = () => { const a = [...fingers.values()][0]; from = fingers.size > 1 ? { spread: spread(), w: held.w } : { at: a, x: held.x, y: held.y }; };
  cork.onpointerdown = e => {
    const el = e.target.closest('.sheet'); if (!fingers.size) { if (!el) return choose(null); held = el.paper; s.poster.push(...s.poster.splice(s.poster.indexOf(held), 1)); cork.append(el); choose(held); }
    e.preventDefault(); cork.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); anew();
  };
  cork.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); const box = cork.getBoundingClientRect();
    if (fingers.size > 1) return size(held, from.w * spread() / (from.spread || 1));
    held.x = Math.max(0.03, Math.min(0.97, from.x + (e.clientX - from.at[0]) / box.width)); held.y = Math.max(0.05, Math.min(0.95, from.y + (e.clientY - from.at[1]) / box.height)); const el = [...cork.children].find(x => x.paper === held); if (el) put(el, held);
  };
  cork.onpointerup = cork.onpointercancel = e => { if (!fingers.delete(e.pointerId)) return; if (fingers.size) anew(); else save(); };
  d.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { mine = +b.dataset.m; sfx.tap(); draw(); }; });
  d.querySelectorAll('[data-do]').forEach(b => { b.onclick = () => {
    const k = b.dataset.do; sfx.tap(); if (k === 'done') return d.close(); if (!sel) return;
    if (k === 'off') { s.poster.splice(s.poster.indexOf(sel), 1); sel = null; save(); return draw(); }
    size(sel, sel.w * (k === 'more' ? 1.2 : 1 / 1.2)); save();
  }; });
  d.onclose = () => { d.remove(); if (!trip.open) return; save(); trip.go(); };
  draw();
}
