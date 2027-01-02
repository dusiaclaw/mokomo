// The Moki-Builder page. Tab "Moki": a list of all Moki with their win rates; choose one, change its looks, stats and attacks, press Build. Tab "Sizes": sizes.js. Tab "New attacks": attacks.js.
import { MOKI, MOVES, ELEMENTS, SKILLS, SKILL_POINTS, SKILL_MAX, ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX } from '/js/data.js';
import { moveCost, canUpgrade, upgraded } from '/js/rules.js';
import { Stage } from '/js/stage.js';
import { preload, preloadQuietly } from '/js/models.js';
import { unlockAudio } from '/js/audio.js';
import { repaint } from '/js/paint.js';
import { partsOf } from '/js/parts.js';
import { CHANGES } from './changelog.js';
import { changeList } from '/js/changelist.js';
import { problems, canLearn, canBorrow, TYPES, TALL, MIN_POINTS } from './check.mjs';
import { setLang, getLang, PL } from '/js/i18n.js';
import { OWN_MOVES } from '/js/ownmoves.js';
import { STORED } from '/js/stored.js';
import { paintKey } from '/js/fingerprint.js';
import { say, sayLines } from './polish.js';
import { attacks, statusChip } from './attacks.js';
import { sizes as lineup, metres, kilosOf, percentOf, sizeFor } from './sizes.js';
import * as win from './winrate.js';
import { MATERIALS } from './materials.js';
import { drawMaterials } from './materialtab.js';
import { recommend, balance, fits, off, GOAL } from './advice.js';

const $ = q => document.querySelector(q), page = $('#page'), msg = $('#msg'), go = $('#build'), undo = $('#undo');
let peek = []; // what the explaining screen showed last: [Mok, what]
const stage = new Stage($('#gl')), thumbs = stage.pictures(Object.keys(MOKI)), pct = v => Math.round(v * 100);
await win.open();
stage.room = 1.7; // the camera stays where it is, so that you see the Mok grow; only for the biggest it steps back
const fresh = id => structuredClone({ name: MOKI[id].name, el: MOKI[id].el, el2: MOKI[id].el2 || null, extra: MOKI[id].extra, moves: MOKI[id].build.moves, paint: MOKI[id].paint || {}, size: MOKI[id].size || 1, height: MOKI[id].height, weight: MOKI[id].weight, material: MOKI[id].material, skills: MOKI[id].build.skills, keep: MOKI[id].keep || [] });
let tab = 'moki', home = true, id = Object.keys(MOKI)[0], e, busy = false, note = null, blocked = '';
e = fresh(id);
const tidy = x => ({ ...x, paint: partsOf(id).map(p => x.paint[p.key] || '') });
const changed = () => JSON.stringify(tidy(e)) !== JSON.stringify(tidy(fresh(id))), chip = el => `<span class="chip" data-el="${el}">${say(ELEMENTS[el].name)}</span>`;
const facts = m => [m.power && `${say('Power')} ${m.power}`, m.heal && `${say('Heals')} ${m.heal}%`, m.kind === 'hit' && `${say('Hits')} ${m.acc}%`, say('{0} uses', m.uses)].filter(Boolean).join(', ');
const total = () => e.moves.reduce((s, m) => s + moveCost(m), 0);

/** The result of the last build in the language of the moment. */
const told = () => {
  if (note.tell) return note.tell();
  if (!note.good) return sayLines(note.text); const { name, commit, winrate: w, kind } = note, again = say('Reload the game to see it.');
  if (kind === 'all') return `${say('{0} Moki are built and saved ({1}).', name, commit)} ${again}`;
  if (kind === 'sizes') return `${say('The new sizes are saved ({0}).', commit)} ${again}`;
  if (kind === 'gone') return say('{0} is deleted ({1}).', name, commit);
  if (kind) return `${say('{0} is saved ({1}).', name, commit)} ${say(kind === 'draft' ? 'Moki of its type can choose it now, in the tab Moki. It is still a draft: Claude can finish it when you ask.' : 'Moki of its type can choose it now, in the tab Moki.')}`;
  return [say('{0} is built and saved ({1}). It wins {2}% of test battles.', name, commit, w), say(w > GOAL[1] ? 'That is strong: try “Recommended”.' : w < GOAL[0] ? 'That is a little weak: try “Recommended”.' : 'Nicely balanced.'), again].join(' ');
};
function status() {
  const forge = tab === 'attacks', row = tab === 'sizes', mats = tab === 'materials', list = tab === 'moki' && home, ch = forge ? attacks.changed() : row ? lineup.changed() : mats ? false : changed(), bad = forge ? (ch ? attacks.problems() : []) : row || mats ? [] : problems(id, e, MOKI, say);
  if (list && $('#balance')) $('#balance').disabled = busy || !!blocked;
  undo.disabled = busy || !(row ? lineup.moved() : ch); undo.textContent = say('Undo my changes');
  go.disabled = busy || !!blocked || !ch || bad.length > 0;
  go.textContent = say('Build'); document.body.classList.toggle('atlist', list); showWin();
  const idle = forge ? 'Make a new attack or open one of yours, then press Build.' : row ? 'Move the sliders until the sizes fit together, then press Build.' : mats ? 'Here you see how heavy each material is. Change it in the tab Moki, under Looks.' : 'Change the looks, stats or attacks, then press Build.';
  const [text, cls] = blocked ? [sayLines(blocked), 'err'] : note ? [told(), note.good ? 'good' : 'err'] : list ? [say('Choose a Mok to change it.'), ''] : bad.length ? [bad.join('\n'), 'err'] : ch ? [row && !lineup.moved() ? say('The metres and kilograms of {0} Moki do not fit the scale yet. Build saves the new ones.', lineup.wrong()) : say('Ready to build.'), ''] : [say(idle), ''];
  msg.textContent = text; msg.className = cls;
}
// ---------- win rates ----------
const setup = () => ({ el: e.el, el2: e.el2, extra: e.extra, also: MOKI[id].also, gift: MOKI[id].gift, skills: { ...e.skills }, moves: structuredClone(e.moves), keep: [...e.keep] });
const percent = r => (r === null ? '…' : `${pct(r)}%`), rank = r => (r === null ? '' : fits(r) ? 'fit' : pct(r) > GOAL[1] ? 'high' : 'low');
let winTimer;
/** The win rate of the Mok on the screen: as it is saved and, after a change, as it would be. */
function showWin() {
  const x = $('#win'); if (!x) return; clearTimeout(winTimer);
  const f = win.fighter(setup()), was = win.ready(id), now = e.moves.length ? win.ready(id, f) : null, same = JSON.stringify(f) === JSON.stringify(win.fighter({ ...fresh(id), gift: MOKI[id].gift }));
  x.textContent = same ? percent(was) : `${percent(was)} → ${e.moves.length ? percent(now) : '–'}`; x.className = `num ${rank(same ? was : now)}`;
  if (now === null && e.moves.length) winTimer = setTimeout(() => win.rateOf(id, f).then(showWin, () => {}), 200);
}
/** Works out what is not known yet; the list fills up meanwhile. */
const rateThem = () => win.rateAll(k => { const x = $(`[data-win="${k}"]`); if (x) { const r = win.ready(k); x.textContent = percent(r); x.className = `num ${rank(r)}`; } if (k === id) showWin(); }).catch(() => {});

// ---------- pop-ups ----------
function popup(html, locked) {
  const d = document.createElement('dialog'); d.className = 'notice'; d.innerHTML = html; document.body.append(d); d.onclose = () => d.remove();
  if (locked) { d.onkeydown = v => { if (v.key === 'Escape') v.preventDefault(); }; d.oncancel = v => v.preventDefault(); }
  d.showModal(); return d;
}
const safe = v => String(v).replace(/[<>&"]/g, '');
const STEP = () => ({ check: say('Checking the rules…'), write: say('Writing the files…'), battles: say('Playing thousands of test battles…'), save: say('Saving…'), done: say('Done!') });
function progress(title) {
  const d = popup(`<form method="dialog"><h2>${safe(title)}</h2><div class="gauge" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><p role="status"></p></form>`, true);
  return { at(step, v) { d.querySelector('i').style.width = `${v * 100}%`; d.querySelector('.gauge').setAttribute('aria-valuenow', pct(v)); d.querySelector('p').textContent = STEP()[step] || ''; }, close() { d.close(); } };
}

// ---------- the buttons "Recommended" ----------
/** What is different in setup b, in words. */
function changes(a, b) {
  const out = SKILLS.filter(k => a.skills[k.id] !== b.skills[k.id]).map(k => `${say(k.name)} ${a.skills[k.id]} → ${b.skills[k.id]}`), name = m => say(MOVES[m.id].name);
  b.moves.forEach((m, i) => {
    const was = a.moves.find(x => x.id === m.id); if (!was) return out.push(a.moves[i] ? `${name(a.moves[i])} → ${name(m)}` : `+ ${name(m)}`);
    const ups = [['p', MOVES[m.id].heal ? say('Heals %') : say('Power')], ['a', say('Hits %')], ['u', say('Uses')]].filter(([k]) => m[k] !== was[k]).map(([k, l]) => `${l} ${m[k] > was[k] ? '+' : '−'}${Math.abs(m[k] - was[k])}`);
    if (ups.length) out.push(`${name(m)}: ${ups.join(', ')}`);
  });
  return out;
}
async function suggest(kind) {
  if (busy) return;
  const from = setup(), who = safe(e.name || say('the Mok')), was = from.moves.length ? win.ready(id, win.fighter(from)) : null; let stopped = false, r;
  const d = popup(`<form method="dialog"><h2>${say('Looking for a good balance…')}</h2><div class="gauge busy"><i></i></div><p role="status">${say('Playing thousands of test battles…')}</p><button class="btn">${say('Cancel')}</button></form>`);
  d.onclose = () => { d.remove(); if (r === undefined) { stopped = true; win.stopAll(); } };
  try {
    r = await recommend(from, kind, { exact: s => win.rateOf(id, win.fighter(s)), test: (l, n) => win.estimate(id, l.map(win.fighter), n), tick(rate) { if (stopped) throw Error('stopped'); d.querySelector('p').textContent = say('{0} wins {1}% at the moment…', who, pct(rate)); } });
    if (stopped) return rateThem();
  } catch (x) { if (!stopped) { r = null; d.close(); note = { good: false, text: x.message }; status(); } return rateThem(); }
  d.close();
  const take = to => { const l = changes(from, to.setup), end = pct(to.rate); e.skills = { ...to.setup.skills }; e.moves = structuredClone(to.setup.moves); draw(`[data-advice="${kind}"]`); note = { good: true, tell: () => (l.length ? `${was === null ? '' : `${pct(was)}% → `}${end}%: ${l.join(', ')}. ${say('Press Build to keep it.')}` : say('{0} already wins {1}%. Nothing needs to change.', who, end)) }; status(); };
  if (r.ok) return take(r);
  // Not possible this way: say how far it goes and what would help
  const other = r.instead, better = other && !other.ok && (!r.setup || off(other.rate) < off(r.rate)) ? other : r, l = other?.ok ? changes(from, other.setup) : [];
  const far = r.setup ? { stats: say('With other stats alone, {0} gets to {1}%.', who, pct(r.rate)), attacks: say('With other upgrades alone, {0} gets to {1}%.', who, pct(r.rate)), swap: say('With other attacks alone, {0} gets to {1}%.', who, pct(r.rate)) }[kind] : say('These attacks do not fit into the points. Choose others first.');
  const best = better.setup && (was === null || off(better.rate) < off(was) - 0.005) ? better : null;
  const help = other?.ok ? `<p>${{ stats: say('Change the stats instead:'), attacks: say('Change the upgrades of the attacks instead:'), swap: say('Change the attacks instead:'), 'swap+stats': say('Change attacks and stats together:') }[other.kinds.join('+')]}</p><ul>${l.map(x => `<li>${safe(x)}</li>`).join('')}</ul><p>${say('Then {0} wins {1}%.', who, pct(other.rate))}</p>`
    : `<ul>${from.keep.length ? `<li>${say('Unlock an attack, so that another one can take its place.')}</li>` : ''}<li>${say('Choose another second type, or none.')}</li><li>${say('Borrow another attack from another type.')}</li><li>${say(better.rate > 0.5 ? 'Make a weaker attack of its type in the tab New attacks.' : 'Make a stronger attack of its type in the tab New attacks.')}</li></ul><p>${say('Then press Recommended again.')}</p>`;
  const p = popup(`<form method="dialog"><h2>${say('This alone is not enough')}</h2><p>${far} ${say('The goal is {0}% to {1}%.', ...GOAL)}</p><h3>${say('What you can do')}</h3>${help}
    <div class="choices">${other?.ok ? `<button class="btn main" value="other">${say('Do this for me')}</button>` : ''}${best ? `<button class="btn" value="best">${say('Take the best one found: {0}%', pct(best.rate))}</button>` : ''}<button class="btn" value="">${say('Leave it as it is')}</button></div></form>`);
  p.onclose = () => { p.remove(); if (p.returnValue === 'other') take(other); else if (p.returnValue === 'best') take(best); };
}
/** Balances all Moki together, shows what would change and builds it on a yes. */
async function balanceAll() {
  if (busy || blocked) return;
  const ids = Object.keys(MOKI), start = Object.fromEntries(ids.map(k => { const m = MOKI[k]; return [k, structuredClone({ el: m.el, el2: m.el2 || null, extra: m.extra, also: m.also, gift: m.gift, skills: m.build.skills, moves: m.build.moves, keep: m.keep || [] })]; }));
  let stopped = false, r; const check = () => { if (stopped) throw Error('stopped'); };
  const d = popup(`<form method="dialog"><h2>${say('Balancing all Moki…')}</h2><div class="gauge"><i></i></div><p role="status">${say('Playing thousands of test battles…')}</p><p class="tip">${say('This can take a minute or two. Nothing is saved yet.')}</p><button class="btn">${say('Cancel')}</button></form>`);
  d.onclose = () => { d.remove(); if (r === undefined) { stopped = true; win.stopAll(); } };
  const line = d.querySelector('[role=status]'); let count = '';
  try {
    r = await balance(start, {
      async rates(w) { const out = {}; for (const k of ids) { check(); out[k] = await win.rateOf(k, win.fighter(w[k]), w); } return out; },
      of: (k, w) => ({ exact: s => win.rateOf(k, win.fighter(s), w), test: (l, n) => win.estimate(k, l.map(win.fighter), n, w), tick(rate) { check(); line.textContent = `${count} ${say('{0} wins {1}% at the moment…', MOKI[k].name, pct(rate))}`; } }),
      tell(rates) { check(); const n = ids.filter(k => fits(rates[k])).length; d.querySelector('i').style.width = `${n / ids.length * 100}%`; count = line.textContent = say('{0} of {1} Moki are between {2}% and {3}%.', n, ids.length, ...GOAL); },
    });
  } catch (x) { if (!stopped) { r = null; d.close(); note = { good: false, text: x.message }; status(); } return rateThem(); }
  d.close();
  const what = ids.map(k => [k, changes(start[k], r.setups[k])]).filter(x => x[1].length), miss = ids.filter(k => !fits(r.rates[k])), now = k => `<b class="num ${rank(r.rates[k])}">${percent(win.ready(k))} → ${percent(r.rates[k])}</b>`;
  if (!what.length) { note = { good: true, tell: () => say('Nothing needs to change.') }; return status(); }
  const p = popup(`<form method="dialog"><h2>${say('{0} Moki would change', what.length)}</h2><p>${say('Then {0} of {1} Moki are between {2}% and {3}%.', ids.length - miss.length, ids.length, ...GOAL)}</p>
    <div class="plan">${what.map(([k, l]) => `<div><img src="${thumbs[k]}" alt=""><b>${MOKI[k].name}</b>${now(k)}<span>${l.map(safe).join(', ')}</span></div>`).join('')}</div>
    ${miss.length ? `<p>${say('Still outside:')} ${miss.map(k => `${MOKI[k].name} ${percent(r.rates[k])}`).join(', ')}. ${say('Another type, another borrowed attack or a new attack would help here.')}${miss.some(k => start[k].keep.length) ? ` ${say('Unlock an attack, so that another one can take its place.')}` : ''}</p>` : ''}
    <div class="choices"><button class="btn main" value="yes">${say('Build all of them')}</button><button class="btn" value="">${say('Leave it as it is')}</button></div></form>`);
  p.classList.add('planned'); p.onclose = () => { p.remove(); if (p.returnValue === 'yes') send({ all: what.map(([k]) => ({ id: k, skills: r.setups[k].skills, moves: r.setups[k].moves })) }); };
}
const advice = (kind, hint) => `<button class="btn advice" data-advice="${kind}" title="${hint}">✦ ${say('Recommended')}</button>`;

// ---------- the list of all Moki ----------
function list() {
  drawn = null; stage.hide();
  page.innerHTML = `<section class="panel listing"><div class="headline"><h2>${say('All Moki')}</h2><p class="tip">${say('The number shows how often a Mok wins against all the others. The goal is {0}% to {1}%.', ...GOAL)}</p><button class="btn" id="balance" title="${say('Changes stats, upgrades and, if needed, attacks of all Moki together. You see everything before it is saved.')}">⚖ ${say('Balance all')}</button></div>
    <div class="slides"><div class="entries">${Object.entries(MOKI).sort((a, b) => a[1].name.localeCompare(b[1].name, 'pl')).map(([k, m]) => `<button class="entry" data-load="${k}" data-el="${m.el}"><img src="${thumbs[k]}" alt=""><span><b>${m.name}</b><span>${chip(m.el)}${m.el2 ? chip(m.el2) : ''}${m.keep?.length ? `<small title="${say('Locked attacks')}: ${m.keep.map(x => say(MOVES[x].name)).join(', ')}">🔒${m.keep.length}</small>` : ''}</span></span><b class="num ${rank(win.ready(k))}" data-win="${k}">${percent(win.ready(k))}</b></button>`).join('')}</div></div></section>`;
  loads(); $('#balance').onclick = balanceAll; status();
}
/** Opens a Mok as soon as its 3D shapes are here. */
let opening;
async function openMok(k) {
  if (busy || (k === id && !home) || (!home && changed() && !confirm(say('Leave {0} without building your changes?', MOKI[id].name)))) return;
  const run = opening = {}; await preload([k]); if (run !== opening || busy) return;
  stage.warm.add(k); id = k; e = fresh(k); note = null; home = false; draw(`.bench [data-load="${k}"]`);
}
const loads = () => page.querySelectorAll('[data-load]').forEach(b => { b.onclick = () => openMok(b.dataset.load); });
function goHome() {
  if (busy || (changed() && !confirm(say('Leave {0} without building your changes?', MOKI[id].name)))) return;
  opening = null; e = fresh(id); note = null; home = true; draw(`.entry[data-load="${id}"]`);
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
  const s = $('#size'), show = () => { const v = percentOf(stage, id, e.size); stage.sizeUp(e.size); s.value = v; s.setAttribute('aria-valuetext', `${v}%`); $('#sizeis').textContent = `${v}%`; $('#tall').textContent = `${metres(stage, id, e.size)}, ${kilosOf(stage, id, e.size, e.material)}`; $('#size1').disabled = v === 100; status(); };
  const set = v => { note = null; e.size = v === percentOf(stage, id, MOKI[id].size || 1) ? MOKI[id].size || 1 : sizeFor(stage, id, v); e.height = metres(stage, id, e.size); weigh(); }, weigh = () => { e.weight = kilosOf(stage, id, e.size, e.material); };
  s.oninput = () => { if (!busy) set(Number(s.value)); show(); };
  $('#material').onchange = v => { if (busy) { v.target.value = e.material; return; } note = null; e.material = v.target.value; weigh(); show(); };
  $('#size1').onclick = () => { if (busy) return; set(100); show(); s.focus({ preventScroll: true }); };
  show();
}
/** Plays the animation of an attack in the arena: a Mok of its type uses it on another one. */
let shown = 0;
async function preview(m) {
  if (busy || document.body.classList.contains('playing')) return;
  const all = Object.keys(MOKI), me = all.find(k => [MOKI[k].el, MOKI[k].el2].includes(m.el)) || all[0], foe = all.find(k => k !== me && MOKI[k].by[0] !== MOKI[me].by[0]);
  await preload([me, foe]); unlockAudio(); document.body.classList.add('playing'); $('#stop').textContent = say('Go back'); $('#stop').focus();
  const run = ++shown; await stage.demo(m, me, foe); if (run === shown) enough(); // an earlier one, closed by hand, must not close this one
}
function enough() { if (!document.body.classList.contains('playing')) return; document.body.classList.remove('playing'); shown++; stage.hide(); document.querySelector('#show')?.focus({ preventScroll: true }); }
$('#stop').onclick = enough; addEventListener('keydown', v => { if (v.key === 'Escape') enough(); });
let drawn; // the Mok on the screen: its lists keep their place when something changes
/** The five skills. */
function numbers() {
  const used = () => SKILLS.reduce((s, k) => s + e.skills[k.id], 0);
  const show = () => { const left = SKILL_POINTS - used(); $('.stats .bar i').style.width = `${100 - left}%`; $('.stats .headline b').textContent = say('{0} left', left); page.querySelectorAll('[data-skill]').forEach(x => { x.value = e.skills[x.dataset.skill]; x.nextElementSibling.textContent = x.value; }); status(); };
  page.querySelectorAll('[data-skill]').forEach(x => { x.oninput = () => { const k = x.dataset.skill; if (!busy) { note = null; e.skills[k] = Math.min(Number(x.value), SKILL_MAX, e.skills[k] + SKILL_POINTS - used()); } show(); }; });
  show();
}
function draw(focus) {
  e.keep = e.moves.map(m => m.id).filter(k => e.keep.includes(k)); // an attack that is gone is not locked any more
  document.querySelectorAll('[data-tab]').forEach(b => { b.textContent = say({ moki: 'Moki', sizes: 'Sizes', materials: 'Materials', attacks: 'New attacks' }[b.dataset.tab]); if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (tab === 'attacks') {
    drawn = null; attacks.lang = getLang();
    return attacks.draw(page, { chip, busy: () => busy, touched: () => { if (attacks.changed()) note = null; status(); }, remove: bad => { if (bad) { note = { good: false, text: bad.join('\n') }; status(); } else send(attacks.order(true)); }, preview });
  }
  if (tab === 'sizes') { drawn = null; stage.hide(); lineup.draw(page, { stage, busy: () => busy, touched: first => { if (!first) note = null; status(); } }); return status(); }
  if (tab === 'materials') { drawn = null; stage.hide(); drawMaterials(page); return status(); }
  if (home) { list(); if (focus) $(focus)?.focus(); return; }
  const y = scrollY, slid = [...page.querySelectorAll('.slides')].map(l => l.scrollTop), who = e.name || say('the Mok'), left = ATTACK_POINTS - total(), pool = canLearn(e.el, e.el2, e.extra, MOKI[id].also).filter(x => !e.moves.some(m => m.id === x));
  const types = (sel, list) => list.map(t => `<option value="${t}" ${t === sel ? 'selected' : ''}>${say(ELEMENTS[t].name)}</option>`).join('');
  page.innerHTML = `<div class="quick"><button class="btn" id="all">← ${say('All Moki')}</button><div class="bench index" role="group" aria-label="${say('Load a Mok')}">${Object.entries(MOKI).map(([k, m]) => `<button data-load="${k}" data-el="${m.el}" aria-pressed="${k === id}"><img src="${thumbs[k]}" alt="">${m.name}</button>`).join('')}</div></div>
  <div class="shop" data-el="${e.el}">
    <div class="stand"><button class="hole" aria-label="${say('See it move')}"><span class="wins" title="${say('How often it wins against all the others. The goal is {0}% to {1}%.', ...GOAL)}">${say('Wins')} <b id="win" class="num"></b></span></button>
      <section class="panel stats"><div class="headline"><h2>${say('Stats')}</h2><div class="bar"><i></i></div><b class="num"></b></div>
        ${SKILLS.map(k => `<div class="skill" title="${say(k.hint)}"><label for="k-${k.id}">${say(k.name)}${MOKI[id].gift[k.id] ? ` <span class="gift" title="${say('(+{0} natural gift)', MOKI[id].gift[k.id])}">+${MOKI[id].gift[k.id]}</span>` : ''}</label><input type="range" id="k-${k.id}" data-skill="${k.id}" min="0" max="${SKILL_MAX}"><output class="num"></output></div>`).join('')}
        <div class="naming"><label>${say('Type')}<select id="type" data-el="${e.el}">${types(e.el, TYPES)}</select></label>
        <label>${say('Second type')}<select id="second" ${e.el2 ? `data-el="${e.el2}"` : ''}><option value="">${say('None')}</option>${types(e.el2, TYPES.filter(t => t !== e.el))}</select></label></div>${advice('stats', say('Changes only the five skills until the Mok wins {0}% to {1}%.', ...GOAL))}</section></div>
    <section class="panel looks"><div class="headline"><h2>${say('Looks')}</h2></div>
      <div class="naming"><label class="wide">${say('Name')}<input type="text" id="name" maxlength="12" autocomplete="off" spellcheck="false"></label></div>
      <div class="sizing" title="${say('How big {0} is in battles and in the Mokopedia. In the games for two all Moki stay equally big.', who)}"><label for="size">${say('Size')} <b class="num" id="sizeis"></b></label><input type="range" id="size" min="${TALL.min}" max="${TALL.max}" step="${TALL.step}"><b class="num" id="tall"></b><button class="x" id="size1" title="${say('100% is 1 metre')}" aria-label="${say('100% is 1 metre')}">↺</button>
        <label class="madeof">${say('Made of')}<select id="material">${Object.entries(MATERIALS).map(([k, [n, d]]) => `<option value="${k}" ${k === e.material ? 'selected' : ''}>${say(n)} (${d} kg/m³)</option>`).join('')}</select></label></div>
      <div class="headline"><h3>${say('Colours')}</h3><button class="btn" id="plain">${say('Original colours')}</button></div>
      <div class="slides"><div class="paints" title="${say('Tap a part of {0} or choose it here. Drag to turn it round.', who)}">${partsOf(id).map(p => `<div class="paint" data-part="${p.key}"><label><input type="color" value="${e.paint[p.key] || p.color}"><span>${say(p.name)}</span></label><button class="x" data-reset="${p.key}" aria-label="${say('Original colour: {0}', say(p.name))}" title="${say('Original colour')}">↺</button></div>`).join('')}</div></div></section>
    <section class="panel fight"><div class="own"><div class="headline"><h2>${say('Attacks')}</h2><div class="bar"><i style="width:${Math.min(100, 100 - left)}%"></i></div><b class="num">${left < 0 ? say('{0} too many', -left) : say('{0} left', left)}</b></div>
      <div class="slides"><div class="picked">${e.moves.map((m, i) => { const u = upgraded(m), shut = e.keep.includes(m.id), up = (k, label, v) => (canUpgrade[k](MOVES[m.id]) ? `<div class="up"><span>${label} <b class="num">${v}</b></span><div><button class="sq" data-up="${i},${k},-1" ${m[k] ? '' : 'disabled'} aria-label="${say('Less {0}', label)}">−</button><span class="num">${m[k]}/${UPGRADE_MAX}</span><button class="sq" data-up="${i},${k},1" ${m[k] < UPGRADE_MAX && left >= UPGRADE_COST ? '' : 'disabled'} aria-label="${say('More {0}', label)}">+</button></div></div>` : '');
        return `<div class="card" data-tell="o,${i}"><header><b>${say(u.name)}</b>${chip(u.el)}<span class="cost num">${say('{0} points', moveCost(m))}</span><button class="x lock" data-lock="${m.id}" aria-pressed="${shut}" aria-label="${say('Lock')}: ${say(u.name)}" title="${say(shut ? 'Locked: “Recommended” and “Balance all” never take this attack away. They may change its upgrades.' : 'Lock this attack, so that “Recommended” and “Balance all” never take it away.')}">${shut ? '🔒' : '🔓'}</button><button class="x" data-drop="${i}" ${shut ? 'disabled' : ''} aria-label="${say('Remove')}: ${say(u.name)}" title="${say('Remove')}">✕</button></header>${up('p', u.heal ? say('Heals %') : say('Power'), u.power || u.heal)}${up('a', say('Hits %'), u.acc)}${up('u', say('Uses'), u.uses)}</div>`; }).join('')}${`<div class="card free">${say('Free place: choose an attack from the list.')}</div>`.repeat(MAX_MOVES - e.moves.length)}</div>
      <p class="tip" style="margin-top:7px">${say('Up to {0} attacks for {1} to {2} points. Each upgrade costs {3}.', MAX_MOVES, MIN_POINTS, ATTACK_POINTS, UPGRADE_COST)}</p></div>${advice('attacks', say('Keeps these attacks and changes only their upgrades until the Mok wins {0}% to {1}%.', ...GOAL))}</div>
    <div class="more"><div class="headline"><h2>${say('More attacks')}</h2></div>
      <div class="rows slides">${pool.map(x => { const m = MOVES[x]; return `<div data-tell="m,${x}"><button class="pick" data-add="${x}" ${e.moves.length < MAX_MOVES && m.cost <= left ? '' : 'disabled'}><b>${say(m.name)}</b><span>${statusChip(m)}${chip(m.el)}</span><span class="cost num">${m.cost}</span></button></div>`; }).join('')}</div>
      <label class="borrow">${say('Attack borrowed from another type')}<select id="extra">${canBorrow(e.el, e.el2).map(x => `<option value="${x}" ${x === e.extra ? 'selected' : ''}>${say(MOVES[x].name)} (${say(ELEMENTS[MOVES[x].el].name)})</option>`).join('')}</select></label>
      <div class="screen peek"></div>${advice('swap', say('Chooses other attacks from this list until the Mok wins {0}% to {1}%.', ...GOAL))}</div></section></div>`;
  // The screen in the corner explains the attack that the mouse or the focus is on
  const tell = what => {
    const [kind, key] = what.split(','), m = kind === 'o' ? e.moves[key] && upgraded(e.moves[key]) : MOVES[key]; if (!m) return false; peek = [id, what];
    $('.peek').innerHTML = `<header><b>${say(m.name)}</b>${chip(m.el)}</header><p><b>${facts(m)}</b></p><p>${say(m.text)}</p>`; return true;
  };
  page.querySelectorAll('[data-tell]').forEach(x => { x.onpointerenter = () => tell(x.dataset.tell); x.addEventListener('focusin', () => tell(x.dataset.tell)); });
  if (!(peek[0] === id && tell(peek[1])) && !tell('o,0')) $('.peek').innerHTML = '';
  $('#name').value = e.name; stage.showcase(id, $('.hole')); stage.disc.material.color.set(ELEMENTS[e.el].color); hole(); colours(); sizes(); numbers();
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { if (busy) return; note = null; f(b.dataset[k]); draw(`[data-${k}="${b.dataset[k]}"]`); }; });
  loads(); $('#all').onclick = goHome; page.querySelectorAll('[data-advice]').forEach(b => { b.onclick = () => suggest(b.dataset.advice); });
  const fit = () => { const free = canBorrow(e.el, e.el2); if (!free.includes(e.extra)) e.extra = free[0]; const ok = canLearn(e.el, e.el2, e.extra, MOKI[id].also); e.moves = e.moves.filter(m => ok.includes(m.id)); };
  const pick = (q, f) => { $(q).onchange = v => { if (!busy) { f(v.target.value); fit(); note = null; } draw(q); }; };
  pick('#type', t => { e.el = t; if (e.el2 === t) e.el2 = null; }); pick('#second', t => { e.el2 = t || null; });
  pick('#extra', x => { e.extra = x; peek = [id, `m,${x}`]; });
  each('add', x => e.moves.push({ id: x, p: 0, a: 0, u: 0 })); each('drop', i => e.moves.splice(Number(i), 1));
  each('lock', k => { e.keep = e.keep.includes(k) ? e.keep.filter(x => x !== k) : [...e.keep, k]; });
  each('up', s => { const [i, k, d] = s.split(','); e.moves[i][k] += Number(d); });
  $('#name').oninput = v => { e.name = v.target.value.trim(); note = null; status(); };
  if (drawn === id) page.querySelectorAll('.slides').forEach((l, i) => { l.scrollTop = slid[i]; }); else $('.bench [aria-pressed=true]').scrollIntoView({ block: 'nearest' });
  drawn = id; scrollTo(0, y); if (focus) $(focus)?.focus({ preventScroll: true }); status();
}
undo.onclick = () => { if (tab === 'attacks') attacks.undo(); else if (tab === 'sizes') lineup.undo(); else e = fresh(id); note = null; draw(); };
/** Takes over what was built, so that the page does not have to start again. */
function takeOver(r, order) {
  if (order.attack) {
    const k = r.id, m = r.move;
    if (m) { OWN_MOVES[k] = MOVES[k] = m; PL[m.name] = m.pl.name; PL[m.text] = m.pl.text; }
    else { delete OWN_MOVES[k]; delete MOVES[k]; e.moves = e.moves.filter(x => x.id !== k); if (e.extra === k) e.extra = MOKI[id].extra; }
    attacks.open(m ? k : null); win.restart(); return rateThem();
  }
  if (order.all) { for (const [k, m] of Object.entries(r.all)) MOKI[k].build = m.build; e = fresh(id); return rateThem(); } // the rates of the plan are known already
  if (order.sizes) { for (const [k, { size: v, height: tall, weight, material }] of Object.entries(order.sizes)) { if (k === id) { if (e.size === (MOKI[k].size || 1)) e.size = v; if (e.height === MOKI[k].height) e.height = tall; if (e.weight === MOKI[k].weight) e.weight = weight; if (e.material === MOKI[k].material) e.material = material; } MOKI[k].height = tall; MOKI[k].weight = weight; MOKI[k].material = material; if (v === 1) delete MOKI[k].size; else MOKI[k].size = v; } return lineup.undo(); } // the win rates stay the same
  const m = MOKI[id], repainted = paintKey(m.paint) !== paintKey(r.mok.paint);
  for (const k of Object.keys(m)) delete m[k]; Object.assign(m, r.mok);
  if (repainted) { thumbs[id] = 'data:image/webp;base64,' + order.picture; if (STORED[id]) STORED[id][1] = paintKey(m.paint); }
  e = fresh(id); win.learn(id, r.rates); rateThem();
}
/** Sends a change to the build program, which answers with a line for every step and then the result. */
async function send(order) {
  const { attack } = order, name = order.all ? order.all.length : attack?.drop ? say(MOVES[attack.id].name) : attack ? attack.form[getLang() === 'pl' ? 'namePl' : 'name'].trim() || attack.form.name.trim() || attack.form.namePl.trim() : e.name;
  busy = true; note = null; status(); const bar = progress(order.sizes ? say('Building the new sizes…') : order.all ? say('Building {0} Moki…', name) : say('Building {0}…', name)); bar.at('check', 0.02);
  let r; try {
    const read = (await fetch('/api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) })).body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    for (;;) { const { value, done } = await read.read(); const lines = (rest + (value || '')).split('\n'); rest = done ? '' : lines.pop(); for (const l of lines) if (l) { const x = JSON.parse(l); if (x.step) bar.at(x.step, x.at); else r = x; } if (done) break; }
    if (!r) throw Error('no answer');
  } catch { r = { ok: false, problems: ['The Moki-Builder script is not running. Start it again and press Build.'] }; }
  if (r.ok) { takeOver(r, order); bar.at('done', 1); await new Promise(ok => setTimeout(ok, 500)); }
  busy = false; bar.close();
  if (!r.ok) { note = { good: false, text: (r.problems || ['That did not work.']).join('\n') }; return status(); }
  note = { good: true, name, commit: r.commit, winrate: r.winrate, kind: order.sizes ? 'sizes' : order.all ? 'all' : attack ? attack.drop ? 'gone' : attack.form.status : '' }; draw();
}
/** The small picture of the Mok in its new colours, for the file img/moki/<id>.webp. */
function picture() { const m = MOKI[id], was = m.paint; m.paint = e.paint; try { return stage.portraits([id])[id].split(',')[1]; } finally { m.paint = was; } }
go.onclick = () => send(tab === 'attacks' ? attacks.order() : tab === 'sizes' ? lineup.order() : { id, ...e, ...(paintKey(e.paint) !== paintKey(MOKI[id].paint) && { picture: picture() }) });
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { if (busy) return; if (tab === b.dataset.tab) { if (tab === 'moki' && !home) goHome(); return; } tab = b.dataset.tab; note = null; draw(); }; }); // what was changed in the other tab stays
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
draw(); rateThem(); preloadQuietly(Object.keys(MOKI)); // the shapes of the others come meanwhile, so that every Mok opens at once
fetch('/api/state').then(r => r.json()).then(s => { blocked = s.blocked || (s.fresh ? '' : 'An old copy of the Moki-Builder is still running. Close its black window, start Moki-Builder.bat again and reload this page.'); status(); });
