// The Moki-Builder page: load a Mok, change name, type, attacks, size and colours, press Build.
import { MOKI, MOVES, ELEMENTS, ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX } from '/js/data.js';
import { moveCost, canUpgrade, upgraded } from '/js/rules.js';
import { Stage } from '/js/stage.js';
import { repaint } from '/js/paint.js';
import { partsOf } from '/js/parts.js';
import { CHANGES } from './changelog.js';
import { changeList } from '/js/changelist.js';
import { problems, canLearn, canBorrow, TYPES, SIZE, MIN_POINTS } from './check.mjs';
import { setLang, getLang } from '/js/i18n.js';
import { say, sayLines } from './polish.js';

const $ = q => document.querySelector(q), page = $('#page'), msg = $('#msg'), go = $('#build');
const stage = new Stage($('#gl')), thumbs = stage.portraits(Object.keys(MOKI)), KEY = 'moki-builder', pct = v => Math.round(v * 100);
stage.room = SIZE.max; // the camera stays where it is, so that you see the Mok grow
const fresh = id => structuredClone({ name: MOKI[id].name, el: MOKI[id].el, el2: MOKI[id].el2 || null, extra: MOKI[id].extra, moves: MOKI[id].build.moves, paint: MOKI[id].paint || {}, size: MOKI[id].size || 1 });
let id = Object.keys(MOKI)[0], e, busy = false, note = null, blocked = '';
try { const s = JSON.parse(sessionStorage.getItem(KEY)); if (s && Object.hasOwn(MOKI, s.id)) { id = s.id; note = s.note; } sessionStorage.removeItem(KEY); } catch { /* first visit */ }
e = fresh(id);
const tidy = x => ({ ...x, paint: partsOf(id).map(p => x.paint[p.key] || '') });
const changed = () => JSON.stringify(tidy(e)) !== JSON.stringify(tidy(fresh(id))), chip = el => `<span class="chip" data-el="${el}">${say(ELEMENTS[el].name)}</span>`;
const facts = m => [m.power && `${say('Power')} ${m.power}`, m.heal && `${say('Heals')} ${m.heal}%`, m.kind === 'hit' && `${say('Hits')} ${m.acc}%`, say('{0} uses', m.uses)].filter(Boolean).join(', ');
const total = () => e.moves.reduce((s, m) => s + moveCost(m), 0);

/** The result of the last build in the language of the moment. */
const told = () => { if (!note.good) return sayLines(note.text); const { name, commit, winrate: w } = note; return [say('{0} is built and saved ({1}). It wins {2}% of test battles.', name, commit, w), say(w > 60 ? 'That is strong: consider weaker attacks.' : w < 40 ? 'That is weak: consider stronger attacks.' : 'Nicely balanced.'), say('Reload the game to see it.')].join(' '); };
function status() {
  const bad = problems(id, e, MOKI, say), ch = changed();
  go.disabled = busy || !!blocked || !ch || bad.length > 0;
  go.textContent = say(busy ? 'Building…' : 'Build');
  const [text, cls] = busy ? [say('Checking the rules and playing thousands of test battles…'), ''] : blocked ? [sayLines(blocked), 'err'] : note ? [told(), note.good ? 'good' : 'err'] : bad.length ? [bad.join('\n'), 'err'] : ch ? [say('Ready to build.'), ''] : [say('Change the name, type, attacks, size or colours, then press Build.'), ''];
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
    for (const p of partsOf(id)) { const row = $(`.paint[data-part="${p.key}"]`), v = e.paint[p.key]; row.querySelector('input').value = v || p.color; row.querySelector('.x').style.visibility = v ? '' : 'hidden'; }
    $('#plain').disabled = !Object.keys(e.paint).length; $('#undo').disabled = !changed(); status();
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
  const s = $('#size'), show = () => { stage.sizeUp(e.size); s.value = pct(e.size); s.setAttribute('aria-valuetext', `${pct(e.size)}%`); $('#sizeis').textContent = `${pct(e.size)}%`; $('#size1').disabled = e.size === 1; $('#undo').disabled = !changed(); status(); };
  s.oninput = () => { if (!busy) { note = null; e.size = Number(s.value) / 100; } show(); };
  $('#size1').onclick = () => { if (busy) return; note = null; e.size = 1; show(); s.focus({ preventScroll: true }); };
  show();
}
function draw(focus) {
  const y = scrollY, who = e.name || say('the Mok'), left = ATTACK_POINTS - total(), pool = canLearn(e.el, e.el2, e.extra).filter(x => !e.moves.some(m => m.id === x));
  page.innerHTML = `<div class="bench index" role="group" aria-label="${say('Load a Mok')}">${Object.entries(MOKI).map(([k, m]) => `<button data-load="${k}" data-el="${m.el}" aria-pressed="${k === id}"><img src="${thumbs[k]}" alt="">${m.name}</button>`).join('')}</div>
  <div class="split" data-el="${e.el}"><div class="col"><button class="hole" style="height:330px;min-height:0" aria-label="${say('See it move')}"></button>
    <section class="panel"><div class="budget"><h2><label for="size">${say('Size')}</label></h2><b class="num" id="sizeis"></b></div>
      <input type="range" id="size" min="${pct(SIZE.min)}" max="${pct(SIZE.max)}" step="${pct(SIZE.step)}">
      <p>${say('How big {0} is in battles and in the Mokopedia. In the games for two all Moki stay equally big.', who)}</p><button class="btn" id="size1" style="margin-top:12px">${say('Original size')}</button></section>
    <section class="panel"><div class="budget"><h2>${say('Colours')}</h2><button class="btn" id="plain">${say('Original colours')}</button></div>
      <p>${say('Tap a part of {0} or choose it here. Drag to turn it round.', who)}</p>
      <div class="paints">${partsOf(id).map(p => `<div class="paint" data-part="${p.key}"><label><input type="color" value="${e.paint[p.key] || p.color}"><span>${say(p.name)}</span></label><button class="x" data-reset="${p.key}" aria-label="${say('Original colour: {0}', say(p.name))}" title="${say('Original colour')}">↺</button></div>`).join('')}</div></section>
    <section class="panel col"><label class="f">${say('Name')}<input type="text" id="name" maxlength="12" autocomplete="off" spellcheck="false"></label>
      <div class="f"><b>${say('Type')}</b><div class="types" role="group" aria-label="${say('Type')}">${TYPES.map(t => `<button data-type="${t}" data-el="${t}" aria-pressed="${t === e.el}">${say(ELEMENTS[t].name)}</button>`).join('')}</div></div>
      <div class="f"><b>${say('Second type')}</b><div class="types" role="group" aria-label="${say('Second type')}"><button data-second="" aria-pressed="${!e.el2}">${say('None')}</button>${TYPES.filter(t => t !== e.el).map(t => `<button data-second="${t}" data-el="${t}" aria-pressed="${t === e.el2}">${say(ELEMENTS[t].name)}</button>`).join('')}</div></div>
      <label class="f">${say('Attack borrowed from another type')}<select id="extra">${canBorrow(e.el, e.el2).map(x => `<option value="${x}" ${x === e.extra ? 'selected' : ''}>${say(MOVES[x].name)} (${say(ELEMENTS[MOVES[x].el].name)})</option>`).join('')}</select></label>
      <button class="btn" id="undo" ${changed() ? '' : 'disabled'}>${say('Undo my changes')}</button></section></div>
    <section class="panel"><div class="budget"><h2>${say('Attacks')}</h2><b class="num">${left < 0 ? say('{0} too many', -left) : say('{0} left', left)}</b><div class="bar"><i style="width:${Math.min(100, 100 - left)}%"></i></div></div>
      <div class="picked">${e.moves.map((m, i) => { const u = upgraded(m), up = (k, label, v) => (canUpgrade[k](MOVES[m.id]) ? `<div class="up">${label}<br><b class="num">${v}</b><div><button class="sq" data-up="${i},${k},-1" ${m[k] ? '' : 'disabled'} aria-label="${say('Less {0}', label)}">−</button><span class="num">${m[k]}/${UPGRADE_MAX}</span><button class="sq" data-up="${i},${k},1" ${m[k] < UPGRADE_MAX && left >= UPGRADE_COST ? '' : 'disabled'} aria-label="${say('More {0}', label)}">+</button></div></div>` : '');
        return `<div class="card"><header><div><b>${say(u.name)}</b> ${chip(u.el)}</div><span class="cost num">${say('{0} points', moveCost(m))}</span></header><p class="dim">${say(u.text)}</p><div class="ups">${up('p', u.heal ? say('Heals %') : say('Power'), u.power || u.heal)}${up('a', say('Hits %'), u.acc)}${up('u', say('Uses'), u.uses)}</div><div style="text-align:right;margin-top:10px"><button class="x" data-drop="${i}">${say('Remove')}</button></div></div>`; }).join('')}</div>
      <p style="margin-bottom:12px">${say('Up to {0} attacks for {1} to {2} points. Each upgrade costs {3}.', MAX_MOVES, MIN_POINTS, ATTACK_POINTS, UPGRADE_COST)}</p>
      <div class="rows">${pool.map(x => { const m = MOVES[x]; return `<button class="pick" data-add="${x}" ${e.moves.length < MAX_MOVES && m.cost <= left ? '' : 'disabled'}><span><b>${say(m.name)}</b> ${chip(m.el)}</span><span class="cost num">${say('{0} points', m.cost)}</span><small>${facts(m)}. ${say(m.text)}</small></button>`; }).join('')}</div></section></div>`;
  $('#name').value = e.name; stage.showcase(id, $('.hole')); hole(); colours(); sizes();
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { if (busy) return; note = null; f(b.dataset[k]); draw(`[data-${k}="${b.dataset[k]}"]`); }; });
  each('load', k => { if (k === id || !changed() || confirm(say('Leave {0} without building your changes?', MOKI[id].name))) { id = k; e = fresh(k); } });
  const fit = () => { const free = canBorrow(e.el, e.el2); if (!free.includes(e.extra)) e.extra = free[0]; const ok = canLearn(e.el, e.el2, e.extra); e.moves = e.moves.filter(m => ok.includes(m.id)); };
  each('type', t => { e.el = t; if (e.el2 === t) e.el2 = null; fit(); }); each('second', t => { e.el2 = t || null; fit(); });
  each('add', x => e.moves.push({ id: x, p: 0, a: 0, u: 0 })); each('drop', i => e.moves.splice(Number(i), 1));
  each('up', s => { const [i, k, d] = s.split(','); e.moves[i][k] += Number(d); });
  $('#extra').onchange = v => { e.extra = v.target.value; fit(); note = null; draw('#extra'); };
  $('#name').oninput = v => { e.name = v.target.value.trim(); note = null; $('#undo').disabled = !changed(); status(); };
  $('#undo').onclick = () => { e = fresh(id); note = null; draw(); };
  scrollTo(0, y); if (focus) $(focus)?.focus({ preventScroll: true }); status();
}
go.onclick = async () => {
  busy = true; note = null; status();
  let r; try { r = await (await fetch('/api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...e }) })).json(); } catch { r = { ok: false, problems: ['The Moki-Builder script is not running. Start it again and press Build.'] }; }
  busy = false;
  if (!r.ok) { note = { good: false, text: (r.problems || ['That did not work.']).join('\n') }; return status(); }
  sessionStorage.setItem(KEY, JSON.stringify({ id, note: { good: true, name: e.name, commit: r.commit, winrate: r.winrate } }));
  location.reload();
};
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
