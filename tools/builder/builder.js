// The Moki-Builder page: load a Mok, change name, type and attacks, press Build.
import { MOKI, MOVES, ELEMENTS, ATTACK_POINTS, MAX_MOVES, UPGRADE_COST, UPGRADE_MAX } from '/js/data.js';
import { moveCost, canUpgrade, upgraded } from '/js/rules.js';
import { Stage } from '/js/stage.js';
import { problems, canLearn, canBorrow, TYPES } from './check.mjs';

const $ = q => document.querySelector(q), page = $('#page'), msg = $('#msg'), go = $('#build');
const stage = new Stage($('#gl')), thumbs = stage.portraits(Object.keys(MOKI)), KEY = 'moki-builder';
const fresh = id => structuredClone({ name: MOKI[id].name, el: MOKI[id].el, el2: MOKI[id].el2 || null, extra: MOKI[id].extra, moves: MOKI[id].build.moves });
let id = Object.keys(MOKI)[0], e, busy = false, note = null, blocked = '';
try { const s = JSON.parse(sessionStorage.getItem(KEY)); if (s && Object.hasOwn(MOKI, s.id)) { id = s.id; note = s.note; } sessionStorage.removeItem(KEY); } catch { /* first visit */ }
e = fresh(id);
const changed = () => JSON.stringify(e) !== JSON.stringify(fresh(id)), chip = el => `<span class="chip" data-el="${el}">${ELEMENTS[el].name}</span>`;
const facts = m => [m.power && `Power ${m.power}`, m.heal && `Heals ${m.heal}%`, m.kind === 'hit' && `Hits ${m.acc}%`, `${m.uses} uses`].filter(Boolean).join(', ');
const total = () => e.moves.reduce((s, m) => s + moveCost(m), 0);

function status() {
  const bad = problems(id, e, MOKI), ch = changed();
  go.disabled = busy || !!blocked || !ch || bad.length > 0;
  go.textContent = busy ? 'Building…' : 'Build';
  const [text, cls] = busy ? ['Checking the rules and playing thousands of test battles…', ''] : blocked ? [blocked, 'err'] : note ? [note.text, note.good ? 'good' : 'err'] : bad.length ? [bad.join('\n'), 'err'] : ch ? ['Ready to build.', ''] : ['Change the name, type or attacks, then press Build.', ''];
  msg.textContent = text; msg.className = cls;
}
function draw(focus) {
  const y = scrollY, left = ATTACK_POINTS - total(), pool = canLearn(e.el, e.el2, e.extra).filter(x => !e.moves.some(m => m.id === x));
  page.innerHTML = `<div class="bench index" role="group" aria-label="Load a Mok">${Object.entries(MOKI).map(([k, m]) => `<button data-load="${k}" data-el="${m.el}" aria-pressed="${k === id}"><img src="${thumbs[k]}" alt="">${m.name}</button>`).join('')}</div>
  <div class="split" data-el="${e.el}"><div class="col"><button class="hole" style="height:330px;min-height:0" aria-label="See it move"></button>
    <section class="panel col"><label class="f">Name<input type="text" id="name" maxlength="12" autocomplete="off" spellcheck="false"></label>
      <div class="f"><b>Type</b><div class="types" role="group" aria-label="Type">${TYPES.map(t => `<button data-type="${t}" data-el="${t}" aria-pressed="${t === e.el}">${ELEMENTS[t].name}</button>`).join('')}</div></div>
      <div class="f"><b>Second type</b><div class="types" role="group" aria-label="Second type"><button data-second="" aria-pressed="${!e.el2}">None</button>${TYPES.filter(t => t !== e.el).map(t => `<button data-second="${t}" data-el="${t}" aria-pressed="${t === e.el2}">${ELEMENTS[t].name}</button>`).join('')}</div></div>
      <label class="f">Attack borrowed from another type<select id="extra">${canBorrow(e.el, e.el2).map(x => `<option value="${x}" ${x === e.extra ? 'selected' : ''}>${MOVES[x].name} (${ELEMENTS[MOVES[x].el].name})</option>`).join('')}</select></label>
      <button class="btn" id="undo" ${changed() ? '' : 'disabled'}>Undo my changes</button></section></div>
    <section class="panel"><div class="budget"><h2>Attacks</h2><b class="num">${left < 0 ? `${-left} too many` : `${left} left`}</b><div class="bar"><i style="width:${Math.min(100, 100 - left)}%"></i></div></div>
      <div class="picked">${e.moves.map((m, i) => { const u = upgraded(m), up = (k, label, v) => (canUpgrade[k](MOVES[m.id]) ? `<div class="up">${label}<br><b class="num">${v}</b><div><button class="sq" data-up="${i},${k},-1" ${m[k] ? '' : 'disabled'} aria-label="Less ${label}">−</button><span class="num">${m[k]}/${UPGRADE_MAX}</span><button class="sq" data-up="${i},${k},1" ${m[k] < UPGRADE_MAX && left >= UPGRADE_COST ? '' : 'disabled'} aria-label="More ${label}">+</button></div></div>` : '');
        return `<div class="card"><header><div><b>${u.name}</b> ${chip(u.el)}</div><span class="cost num">${moveCost(m)} points</span></header><p class="dim">${u.text}</p><div class="ups">${up('p', u.heal ? 'Heals %' : 'Power', u.power || u.heal)}${up('a', 'Hits %', u.acc)}${up('u', 'Uses', u.uses)}</div><div style="text-align:right;margin-top:10px"><button class="x" data-drop="${i}">Remove</button></div></div>`; }).join('')}</div>
      <p style="margin-bottom:12px">Up to ${MAX_MOVES} attacks for 90 to ${ATTACK_POINTS} points. Each upgrade costs ${UPGRADE_COST}.</p>
      <div class="rows">${pool.map(x => { const m = MOVES[x]; return `<button class="pick" data-add="${x}" ${e.moves.length < MAX_MOVES && m.cost <= left ? '' : 'disabled'}><span><b>${m.name}</b> ${chip(m.el)}</span><span class="cost num">${m.cost} points</span><small>${facts(m)}. ${m.text}</small></button>`; }).join('')}</div></section></div>`;
  $('#name').value = e.name; stage.showcase(id, $('.hole')); $('.hole').onclick = () => stage.poke();
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { if (busy) return; note = null; f(b.dataset[k]); draw(`[data-${k}="${b.dataset[k]}"]`); }; });
  each('load', k => { if (k === id || !changed() || confirm(`Leave ${MOKI[id].name} without building your changes?`)) { id = k; e = fresh(k); } });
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
  const w = r.winrate, hint = w > 60 ? ' That is strong: consider weaker attacks.' : w < 40 ? ' That is weak: consider stronger attacks.' : ' Nicely balanced.';
  sessionStorage.setItem(KEY, JSON.stringify({ id, note: { good: true, text: `${e.name} is built and saved (${r.commit}). It wins ${w}% of test battles.${hint} Reload the game to see it.` } }));
  location.reload();
};
draw();
fetch('/api/state').then(r => r.json()).then(s => { blocked = s.blocked; status(); });
