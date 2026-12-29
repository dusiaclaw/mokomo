// The Moki-Builder page. Tab "Moki": load a Mok, change its looks, stats and attacks, press Build. Tab "New attacks": attacks.js.
import { MOKI, MOVES, ELEMENTS, SKILLS, SKILL_POINTS, SKILL_MAX, ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX } from '/js/data.js';
import { moveCost, canUpgrade, upgraded } from '/js/rules.js';
import { Stage } from '/js/stage.js';
import { preload } from '/js/models.js';
import { unlockAudio } from '/js/audio.js';
import { repaint } from '/js/paint.js';
import { partsOf } from '/js/parts.js';
import { CHANGES } from './changelog.js';
import { changeList } from '/js/changelist.js';
import { problems, canLearn, canBorrow, TYPES, SIZE, MIN_POINTS } from './check.mjs';
import { setLang, getLang } from '/js/i18n.js';
import { say, sayLines } from './polish.js';
import { attacks, statusChip } from './attacks.js';

const $ = q => document.querySelector(q), page = $('#page'), msg = $('#msg'), go = $('#build'), undo = $('#undo');
let peek = []; // what the explaining screen showed last: [Mok, what]
await preload(Object.keys(MOKI), 15000);
const stage = new Stage($('#gl')), thumbs = stage.portraits(Object.keys(MOKI)), KEY = 'moki-builder', pct = v => Math.round(v * 100);
stage.room = SIZE.max; // the camera stays where it is, so that you see the Mok grow
const fresh = id => structuredClone({ name: MOKI[id].name, el: MOKI[id].el, el2: MOKI[id].el2 || null, extra: MOKI[id].extra, moves: MOKI[id].build.moves, paint: MOKI[id].paint || {}, size: MOKI[id].size || 1, height: MOKI[id].height, weight: MOKI[id].weight, skills: MOKI[id].build.skills });
let tab = 'moki', id = Object.keys(MOKI)[0], e, busy = false, note = null, blocked = '';
try { const s = JSON.parse(sessionStorage.getItem(KEY)); if (s && Object.hasOwn(MOKI, s.id)) { id = s.id; note = s.note; if (s.tab === 'attacks') { tab = s.tab; attacks.open(s.attack); } } sessionStorage.removeItem(KEY); } catch { /* first visit */ }
e = fresh(id);
const tidy = x => ({ ...x, paint: partsOf(id).map(p => x.paint[p.key] || '') });
const changed = () => JSON.stringify(tidy(e)) !== JSON.stringify(tidy(fresh(id))), chip = el => `<span class="chip" data-el="${el}">${say(ELEMENTS[el].name)}</span>`;
const facts = m => [m.power && `${say('Power')} ${m.power}`, m.heal && `${say('Heals')} ${m.heal}%`, m.kind === 'hit' && `${say('Hits')} ${m.acc}%`, say('{0} uses', m.uses)].filter(Boolean).join(', ');
const total = () => e.moves.reduce((s, m) => s + moveCost(m), 0);

/** The result of the last build in the language of the moment. */
const told = () => {
  if (!note.good) return sayLines(note.text); const { name, commit, winrate: w, kind } = note, again = say('Reload the game to see it.');
  if (kind === 'gone') return say('{0} is deleted ({1}).', name, commit);
  if (kind) return `${say('{0} is saved ({1}).', name, commit)} ${say(kind === 'draft' ? 'Moki of its type can choose it now, in the tab Moki. It is still a draft: Claude can finish it when you ask.' : 'Moki of its type can choose it now, in the tab Moki.')}`;
  return [say('{0} is built and saved ({1}). It wins {2}% of test battles.', name, commit, w), say(w > 60 ? 'That is strong: consider weaker attacks.' : w < 40 ? 'That is weak: consider stronger attacks.' : 'Nicely balanced.'), again].join(' ');
};
function status() {
  const forge = tab === 'attacks', ch = forge ? attacks.changed() : changed(), bad = forge ? (ch ? attacks.problems() : []) : problems(id, e, MOKI, say);
  undo.disabled = busy || !ch; undo.textContent = say('Undo my changes');
  go.disabled = busy || !!blocked || !ch || bad.length > 0;
  go.textContent = say(busy ? 'Building…' : 'Build');
  const idle = forge ? 'Make a new attack or open one of yours, then press Build.' : 'Change the looks, stats or attacks, then press Build.';
  const [text, cls] = busy ? [say('Checking the rules and playing thousands of test battles…'), ''] : blocked ? [sayLines(blocked), 'err'] : note ? [told(), note.good ? 'good' : 'err'] : bad.length ? [bad.join('\n'), 'err'] : ch ? [say('Ready to build.'), ''] : [say(idle), ''];
  msg.textContent = text; msg.className = cls;
}
// The Mok: drag turns it, a tap on a part finds that part in the list, a tap beside it makes it move
function hole() {
  const h = $('.hole'); let last = null, moved = 0;
  h.onpointerdown = v => { if (v.button) return; last = [v.clientX, v.clientY, v.timeStamp]; moved = 0; h.setPointerCapture(v.pointerId); };
  h.onpointermove = v => {
    if (!last) return;
    const dx = v.clientX - last[0], dy = v.clientY - last[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6) { stage.turnBy(dx * 0.011, dy * 0.006, (v.timeStamp - last[2]) / 1000); h.classList.add('held'); }
    last = [v.clientX, v.clientY, v.timeStamp];
  };
  h.onpointerup = h.onpointercancel = () => { last = null; stage.letGo(); h.classList.remove('held'); };
  h.onclick = v => { if (moved > 6) { moved = 0; return; } const k = v.detail ? stage.partAt(v.clientX, v.clientY) : null; k ? choose(k) : stage.poke(); };
}
function choose(k) {
  page.querySelectorAll('.paint').forEach(p => p.classList.toggle('on', p.dataset.part === k));
  const p = $(`.paint[data-part="${k}"]`); p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); p.querySelector('input').focus({ preventScroll: true });
}
function colours() {
  const show = () => {
    repaint(stage.model, e.paint);
    for (const p of partsOf(id)) { const row = $(`.paint[data-part="${p.key}"]`), v = e.paint[p.key]; row.querySelector('input').value = v || p.color; row.querySelector('.x').hidden = !v; }
    $('#plain').disabled = !Object.keys(e.paint).length; status();
  };
  for (const p of partsOf(id)) {
    const row = $(`.paint[data-part="${p.key}"]`);
    row.querySelector('input').oninput = v => { if (busy) return show(); note = null; const c = v.target.value.toLowerCase(); if (c === p.color) delete e.paint[p.key]; else e.paint[p.key] = c; show(); };
    row.querySelector('.x').onclick = () => { if (busy) return; note = null; delete e.paint[p.key]; show(); row.querySelector('input').focus({ preventScroll: true }); };
  }
  $('#plain').onclick = () => { if (busy) return; note = null; e.paint = {}; show(); };
  show();
}
function sizes() {
  const s = $('#size'), show = () => { stage.sizeUp(e.size); s.value = pct(e.size); s.setAttribute('aria-valuetext', `${pct(e.size)}%`); $('#sizeis').textContent = `${pct(e.size)}%`; $('#size1').disabled = e.size === 1; status(); };
  s.oninput = () => { if (!busy) { note = null; e.size = Number(s.value) / 100; } show(); };
  $('#size1').onclick = () => { if (busy) return; note = null; e.size = 1; show(); s.focus({ preventScroll: true }); };
  show();
}
/** Plays the animation of an attack in the arena: a Mok of its type uses it on another one. */
let shown = 0;
async function preview(m) {
  if (busy || document.body.classList.contains('playing')) return;
  const all = Object.keys(MOKI), me = all.find(k => [MOKI[k].el, MOKI[k].el2].includes(m.el)) || all[0], foe = all.find(k => k !== me && MOKI[k].by[0] !== MOKI[me].by[0]);
  unlockAudio(); document.body.classList.add('playing'); $('#stop').textContent = say('Go back'); $('#stop').focus();
  const run = ++shown; await stage.demo(m, me, foe); if (run === shown) enough(); // an earlier one, closed by hand, must not close this one
}
function enough() { if (!document.body.classList.contains('playing')) return; document.body.classList.remove('playing'); shown++; stage.hide(); document.querySelector('#show')?.focus({ preventScroll: true }); }
$('#stop').onclick = enough; addEventListener('keydown', v => { if (v.key === 'Escape') enough(); });
let drawn; // the Mok on the screen: its lists keep their place when something changes
/** Height and weight for the Mokopedia, and the five skills. */
function numbers() {
  for (const [k, unit, digits] of [['height', 'm', 1], ['weight', 'kg', 0]]) { const x = $('#' + k); x.value = parseFloat(e[k]); x.oninput = () => { if (busy) { x.value = parseFloat(e[k]); return; } note = null; const v = Number(x.value); e[k] = `${digits ? v.toFixed(1) : String(Math.round(v * 10) / 10)} ${unit}`; status(); }; }
  const used = () => SKILLS.reduce((s, k) => s + e.skills[k.id], 0);
  const show = () => { const left = SKILL_POINTS - used(); $('.stats .bar i').style.width = `${100 - left}%`; $('.stats .headline b').textContent = say('{0} left', left); page.querySelectorAll('[data-skill]').forEach(x => { x.value = e.skills[x.dataset.skill]; x.nextElementSibling.textContent = x.value; }); status(); };
  page.querySelectorAll('[data-skill]').forEach(x => { x.oninput = () => { const k = x.dataset.skill; if (!busy) { note = null; e.skills[k] = Math.min(Number(x.value), SKILL_MAX, e.skills[k] + SKILL_POINTS - used()); } show(); }; });
  show();
}
function draw(focus) {
  document.querySelectorAll('[data-tab]').forEach(b => { b.textContent = say(b.dataset.tab === 'moki' ? 'Moki' : 'New attacks'); if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (tab === 'attacks') {
    drawn = null; attacks.lang = getLang();
    return attacks.draw(page, { chip, busy: () => busy, touched: () => { if (attacks.changed()) note = null; status(); }, remove: bad => { if (bad) { note = { good: false, text: bad.join('\n') }; status(); } else send(attacks.order(true)); }, preview });
  }
  const y = scrollY, slid = [...page.querySelectorAll('.slides')].map(l => l.scrollTop), who = e.name || say('the Mok'), left = ATTACK_POINTS - total(), pool = canLearn(e.el, e.el2, e.extra, MOKI[id].also).filter(x => !e.moves.some(m => m.id === x));
  const types = (sel, list) => list.map(t => `<option value="${t}" ${t === sel ? 'selected' : ''}>${say(ELEMENTS[t].name)}</option>`).join('');
  page.innerHTML = `<div class="bench index" role="group" aria-label="${say('Load a Mok')}">${Object.entries(MOKI).map(([k, m]) => `<button data-load="${k}" data-el="${m.el}" aria-pressed="${k === id}"><img src="${thumbs[k]}" alt="">${m.name}</button>`).join('')}</div>
  <div class="shop" data-el="${e.el}">
    <div class="stand"><button class="hole" aria-label="${say('See it move')}"></button>
      <section class="panel stats"><div class="headline"><h2>${say('Stats')}</h2><div class="bar"><i></i></div><b class="num"></b></div>
        ${SKILLS.map(k => `<div class="skill" title="${say(k.hint)}"><label for="k-${k.id}">${say(k.name)}${MOKI[id].gift[k.id] ? ` <span class="gift" title="${say('(+{0} natural gift)', MOKI[id].gift[k.id])}">+${MOKI[id].gift[k.id]}</span>` : ''}</label><input type="range" id="k-${k.id}" data-skill="${k.id}" min="0" max="${SKILL_MAX}"><output class="num"></output></div>`).join('')}
        <div class="naming"><label>${say('Type')}<select id="type" data-el="${e.el}">${types(e.el, TYPES)}</select></label>
        <label>${say('Second type')}<select id="second" ${e.el2 ? `data-el="${e.el2}"` : ''}><option value="">${say('None')}</option>${types(e.el2, TYPES.filter(t => t !== e.el))}</select></label></div></section></div>
    <section class="panel looks"><div class="headline"><h2>${say('Looks')}</h2></div>
      <div class="naming"><label class="wide">${say('Name')}<input type="text" id="name" maxlength="12" autocomplete="off" spellcheck="false"></label>
        <label>${say('Height in metres')}<input type="number" id="height" min="0.1" max="99" step="0.1"></label><label>${say('Weight in kilograms')}<input type="number" id="weight" min="0.1" max="9999" step="any"></label></div>
      <div class="sizing" title="${say('How big {0} is in battles and in the Mokopedia. In the games for two all Moki stay equally big.', who)}"><label for="size">${say('Size')} <b class="num" id="sizeis"></b></label><input type="range" id="size" min="${pct(SIZE.min)}" max="${pct(SIZE.max)}" step="${pct(SIZE.step)}"><button class="x" id="size1" title="${say('Original size')}" aria-label="${say('Original size')}">↺</button></div>
      <div class="headline"><h3>${say('Colours')}</h3><button class="btn" id="plain">${say('Original colours')}</button></div>
      <div class="slides"><div class="paints" title="${say('Tap a part of {0} or choose it here. Drag to turn it round.', who)}">${partsOf(id).map(p => `<div class="paint" data-part="${p.key}"><label><input type="color" value="${e.paint[p.key] || p.color}"><span>${say(p.name)}</span></label><button class="x" data-reset="${p.key}" aria-label="${say('Original colour: {0}', say(p.name))}" title="${say('Original colour')}">↺</button></div>`).join('')}</div></div></section>
    <section class="panel fight"><div class="own"><div class="headline"><h2>${say('Attacks')}</h2><div class="bar"><i style="width:${Math.min(100, 100 - left)}%"></i></div><b class="num">${left < 0 ? say('{0} too many', -left) : say('{0} left', left)}</b></div>
      <div class="slides"><div class="picked">${e.moves.map((m, i) => { const u = upgraded(m), up = (k, label, v) => (canUpgrade[k](MOVES[m.id]) ? `<div class="up"><span>${label} <b class="num">${v}</b></span><div><button class="sq" data-up="${i},${k},-1" ${m[k] ? '' : 'disabled'} aria-label="${say('Less {0}', label)}">−</button><span class="num">${m[k]}/${UPGRADE_MAX}</span><button class="sq" data-up="${i},${k},1" ${m[k] < UPGRADE_MAX && left >= UPGRADE_COST ? '' : 'disabled'} aria-label="${say('More {0}', label)}">+</button></div></div>` : '');
        return `<div class="card" data-tell="o,${i}"><header><b>${say(u.name)}</b>${chip(u.el)}<span class="cost num">${say('{0} points', moveCost(m))}</span><button class="x" data-drop="${i}" aria-label="${say('Remove')}: ${say(u.name)}" title="${say('Remove')}">✕</button></header>${up('p', u.heal ? say('Heals %') : say('Power'), u.power || u.heal)}${up('a', say('Hits %'), u.acc)}${up('u', say('Uses'), u.uses)}</div>`; }).join('')}${`<div class="card free">${say('Free place: choose an attack from the list.')}</div>`.repeat(MAX_MOVES - e.moves.length)}</div>
      <p class="tip" style="margin-top:7px">${say('Up to {0} attacks for {1} to {2} points. Each upgrade costs {3}.', MAX_MOVES, MIN_POINTS, ATTACK_POINTS, UPGRADE_COST)}</p></div></div>
    <div class="more"><div class="headline"><h2>${say('More attacks')}</h2></div>
      <div class="rows slides">${pool.map(x => { const m = MOVES[x]; return `<div data-tell="m,${x}"><button class="pick" data-add="${x}" ${e.moves.length < MAX_MOVES && m.cost <= left ? '' : 'disabled'}><b>${say(m.name)}</b><span>${statusChip(m)}${chip(m.el)}</span><span class="cost num">${m.cost}</span></button></div>`; }).join('')}</div>
      <label class="borrow">${say('Attack borrowed from another type')}<select id="extra">${canBorrow(e.el, e.el2).map(x => `<option value="${x}" ${x === e.extra ? 'selected' : ''}>${say(MOVES[x].name)} (${say(ELEMENTS[MOVES[x].el].name)})</option>`).join('')}</select></label>
      <div class="screen peek"></div></div></section></div>`;
  // The screen in the corner explains the attack that the mouse or the focus is on
  const tell = what => {
    const [kind, key] = what.split(','), m = kind === 'o' ? e.moves[key] && upgraded(e.moves[key]) : MOVES[key]; if (!m) return false; peek = [id, what];
    $('.peek').innerHTML = `<header><b>${say(m.name)}</b>${chip(m.el)}</header><p><b>${facts(m)}</b></p><p>${say(m.text)}</p>`; return true;
  };
  page.querySelectorAll('[data-tell]').forEach(x => { x.onpointerenter = () => tell(x.dataset.tell); x.addEventListener('focusin', () => tell(x.dataset.tell)); });
  if (!(peek[0] === id && tell(peek[1])) && !tell('o,0')) $('.peek').innerHTML = '';
  $('#name').value = e.name; stage.showcase(id, $('.hole')); hole(); colours(); sizes(); numbers();
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { if (busy) return; note = null; f(b.dataset[k]); draw(`[data-${k}="${b.dataset[k]}"]`); }; });
  each('load', k => { if (k === id || !changed() || confirm(say('Leave {0} without building your changes?', MOKI[id].name))) { id = k; e = fresh(k); } });
  const fit = () => { const free = canBorrow(e.el, e.el2); if (!free.includes(e.extra)) e.extra = free[0]; const ok = canLearn(e.el, e.el2, e.extra, MOKI[id].also); e.moves = e.moves.filter(m => ok.includes(m.id)); };
  const pick = (q, f) => { $(q).onchange = v => { if (!busy) { f(v.target.value); fit(); note = null; } draw(q); }; };
  pick('#type', t => { e.el = t; if (e.el2 === t) e.el2 = null; }); pick('#second', t => { e.el2 = t || null; });
  pick('#extra', x => { e.extra = x; peek = [id, `m,${x}`]; });
  each('add', x => e.moves.push({ id: x, p: 0, a: 0, u: 0 })); each('drop', i => e.moves.splice(Number(i), 1));
  each('up', s => { const [i, k, d] = s.split(','); e.moves[i][k] += Number(d); });
  $('#name').oninput = v => { e.name = v.target.value.trim(); note = null; status(); };
  if (drawn === id) page.querySelectorAll('.slides').forEach((l, i) => { l.scrollTop = slid[i]; }); else $('.bench [aria-pressed=true]').scrollIntoView({ block: 'nearest' });
  drawn = id; scrollTo(0, y); if (focus) $(focus)?.focus({ preventScroll: true }); status();
}
undo.onclick = () => { if (tab === 'attacks') attacks.undo(); else e = fresh(id); note = null; draw(); };
/** Sends a change to the build program. After a success the page starts again with the new data. */
async function send(order) {
  const { attack } = order, name = attack?.drop ? say(MOVES[attack.id].name) : attack ? attack.form[getLang() === 'pl' ? 'namePl' : 'name'].trim() || attack.form.name.trim() || attack.form.namePl.trim() : e.name;
  busy = true; note = null; status();
  let r; try { r = await (await fetch('/api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) })).json(); } catch { r = { ok: false, problems: ['The Moki-Builder script is not running. Start it again and press Build.'] }; }
  busy = false;
  if (!r.ok) { note = { good: false, text: (r.problems || ['That did not work.']).join('\n') }; return status(); }
  sessionStorage.setItem(KEY, JSON.stringify({ id, tab, attack: attack && !attack.drop ? r.id : null, note: { good: true, name, commit: r.commit, winrate: r.winrate, kind: attack ? attack.drop ? 'gone' : attack.form.status : '' } }));
  location.reload();
}
/** The small picture of the Mok in its new colours, for the file img/moki/<id>.webp. */
function picture() { const m = MOKI[id], was = m.paint; m.paint = e.paint; try { return stage.portraits([id])[id].split(',')[1]; } finally { m.paint = was; } }
go.onclick = () => send(tab === 'attacks' ? attacks.order() : { id, ...e, picture: picture() });
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { if (busy || tab === b.dataset.tab) return; tab = b.dataset.tab; note = null; draw(); }; }); // what was changed in the other tab stays
$('#ver').textContent = 'v' + CHANGES[0][0]; 
// The language is remembered; the first time it follows the browser
const TONGUE = 'moki-builder-lang';
function chooseLang(l) { setLang(l); document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === getLang())); $('#ver').title = say('What is new'); }
document.querySelectorAll('.lang button').forEach(b => { b.onclick = () => { chooseLang(b.dataset.lang); try { localStorage.setItem(TONGUE, getLang()); } catch { /* private window */ } draw(); }; });
let tongue; try { tongue = localStorage.getItem(TONGUE); } catch { /* private window */ }
chooseLang(tongue || (navigator.language?.startsWith('pl') ? 'pl' : 'en'));
$('#ver').onclick = () => {
  const d = document.createElement('dialog'); d.innerHTML = `<form method="dialog"><h2>${say('What is new')}</h2>${getLang() === 'pl' ? changeList(CHANGES, 3, 'pl-PL') : changeList(CHANGES, 2, 'en-GB')}<button class="btn main">${say('Close')}</button></form>`;
  document.body.append(d); d.onclose = () => d.remove(); d.showModal();
};
draw();
fetch('/api/state').then(r => r.json()).then(s => { blocked = s.blocked || (s.fresh ? '' : 'An old copy of the Moki-Builder is still running. Close its black window, start Moki-Builder.bat again and reload this page.'); status(); });
