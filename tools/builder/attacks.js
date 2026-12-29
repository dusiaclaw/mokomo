// The tab "New attacks" of the Moki-Builder: make an attack, set its numbers, say how it should look. A draft waits for its own animation, a final one is finished.
import { ELEMENTS, TYPES, MOVES } from '/js/data.js';
import { OWN_MOVES } from '/js/ownmoves.js';
import { say } from './polish.js';
import { formOf, moveOf, moveProblems, dropProblems, LIMITS, DOES, EXTRAS, LOOKS, looksFor } from './check.mjs';

const DO = { hit: 'Hits the opponent', heal: 'Heals the user', power: 'Makes the user stronger', guard: 'Protects for one turn', tiny: 'Makes the user tiny', hide: 'Makes the user invisible' };
const EXTRA = { '': 'Nothing else', slow: 'Halves the target’s speed', weak: 'Target hits softer', burn: 'Sets the target on fire', drain: 'Heals the user for half the damage', recoil: 'Hurts the user a little' };
const LOOK = { bolt: 'A flying ball', spray: 'A spray of many pieces', melee: 'Runs up and hits', sky: 'Something falls from the sky' };
export const statusChip = m => (m.status ? `<span class="state ${m.status}">${say(m.status === 'draft' ? 'Draft' : 'Final')}</span>` : '');

export const attacks = {
  id: null, f: formOf(null),
  open(id) { this.id = id && Object.hasOwn(OWN_MOVES, id) ? id : null; this.f = formOf(OWN_MOVES[this.id]); },
  undo() { this.open(this.id); },
  changed() { return JSON.stringify(this.f) !== JSON.stringify(formOf(OWN_MOVES[this.id])); },
  problems() { return moveProblems(this.id, this.f, say); },
  order(drop) { return { attack: drop ? { id: this.id, drop: true } : { id: this.id, form: this.f } }; },
  /** busy(): whether a build is running; touched(): something changed; remove(): delete the attack; preview(attack): play its animation. */
  draw(page, { chip, busy, touched, remove, preview }) {
    const f = this.f, opt = (list, names, now) => list.map(v => `<option value="${v}" ${v === now ? 'selected' : ''}>${say(names[v])}</option>`).join(''), hit = f.does === 'hit';
    const slide = (k, label) => `<div class="skill"><label for="n-${k}">${say(label)}</label><input type="range" id="n-${k}" data-n="${k}" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" value="${f[k]}"><output class="num">${f[k]}</output></div>`;
    const field = (k, label, tag, max) => `<label class="wide">${say(label)}${tag === 'area' ? `<textarea data-t="${k}" maxlength="${max}" rows="${k === 'idea' ? 4 : 2}"></textarea>` : `<input type="text" data-t="${k}" maxlength="${max}" autocomplete="off">`}</label>`;
    const names = Object.fromEntries([...TYPES, 'wild'].map(t => [t, ELEMENTS[t].name])), mine = Object.entries(OWN_MOVES), first = this.lang ?? 'en', two = first === 'pl' ? ['Pl', ''] : ['', 'Pl'], tongue = { '': 'English', Pl: 'Polish' };
    page.innerHTML = `<div class="forge" data-el="${f.el}">
      <section class="panel yours"><div class="headline"><h2>${say('My attacks')}</h2></div><button class="btn" data-open="" aria-pressed="${!this.id}">+ ${say('New attack')}</button>
        <div class="slides rows">${mine.length ? mine.map(([k, m]) => `<button class="pick" data-open="${k}" data-el="${m.el}" aria-pressed="${k === this.id}"><b>${say(m.name)}</b>${statusChip(m)}</button>`).join('') : `<p class="tip">${say('There are no attacks of your own yet. Make the first one!')}</p>`}</div></section>
      <section class="panel"><div class="headline"><h2>${say('Name and description')}</h2></div><div class="slides"><div class="naming">
        ${two.map((q, i) => field('name' + q, `Name in ${tongue[q]}`, 'text', 22) + field('text' + q, `What it does, in ${tongue[q]}`, 'area', 110)).join('')}</div>
        <p class="tip">${say('One language is enough: the other one gets the same text for now.')}</p></div></section>
      <section class="panel"><div class="headline"><h2>${say('Strength')}</h2><b class="num" id="price"></b></div><div class="slides"><div class="naming">
        <label class="wide">${say('Type')}<select data-s="el" data-el="${f.el}">${[...TYPES, 'wild'].map(t => `<option value="${t}" ${t === f.el ? 'selected' : ''}>${say(names[t])}${t === 'wild' ? ` (${say('for every Mok')})` : ''}</option>`).join('')}</select></label>
        <label class="wide">${say('What is it for?')}<select data-s="does">${opt(DOES, DO, f.does)}</select></label>
        ${hit ? `<label class="wide">${say('What else happens?')}<select data-s="effect">${opt(EXTRAS, EXTRA, f.effect)}</select></label>` : ''}</div>
        <div class="tune">${hit ? slide('power', 'Power') + slide('acc', 'Hits %') : f.does === 'heal' ? slide('heal', 'Heals %') : ''}${slide('uses', 'Uses')}</div>
        ${hit ? `<label class="tick"><input type="checkbox" id="first" ${f.first ? 'checked' : ''}> ${say('Goes before normal attacks')}</label>` : ''}
        <p class="tip">${say('The price in points follows from the numbers, so that every attack stays fair.')}</p></div></section>
      <section class="panel"><div class="headline"><h2>${say('How it looks')}</h2></div><div class="slides"><div class="naming">
        ${hit ? `<label class="wide">${say('Movement')}<select data-s="fx">${opt(LOOKS, LOOK, f.fx)}</select></label>` : ''}<label class="wide">${say('Animation')}<select data-s="look"><option value="">${say('The usual one of its type')}</option>${Object.entries(looksFor(f)).map(([k, n]) => `<option value="${k}" ${k === f.look ? 'selected' : ''}>${say(n)}</option>`).join('')}</select></label>
        <button class="btn wide" id="show">▶ ${say('Show the animation')}</button>${field('idea', 'My idea for the animation', 'area', 400)}</div>
        <div class="f"><b class="tip">${say('Status')}</b><div class="states" role="group" aria-label="${say('Status')}">${['draft', 'final'].map(v => `<button data-state="${v}" aria-pressed="${f.status === v}" class="state ${v}">${say(v === 'draft' ? 'Draft' : 'Final')}</button>`).join('')}</div>
        <p class="tip">${say(f.status === 'draft' ? 'Draft: it works in the game already. For an animation nobody else has, ask Claude to finish it.' : 'Final: this attack is finished.')}</p></div></div>
        <div class="screen peek"></div>${this.id ? `<button class="btn" id="drop">${say('Delete this attack')}</button>` : ''}</section></div>`;
    const again = q => { this.draw(page, { chip, busy, touched, remove, preview }); page.querySelector(q)?.focus({ preventScroll: true }); };
    const show = () => { // the attack as the battle will show it
      const m = moveOf(f), nums = [m.power && `${say('Power')} ${m.power}`, m.heal && `${say('Heals')} ${m.heal}%`, m.kind === 'hit' && `${say('Hits')} ${m.acc}%`, say('{0} uses', m.uses)].filter(Boolean).join(', '), pl = first === 'pl', safe = v => v.replace(/[<>&]/g, '');
      page.querySelector('#price').textContent = say('{0} points', m.cost);
      page.querySelector('.peek').innerHTML = `<header><b>${safe(pl ? m.pl.name : m.name) || '…'}</b>${chip(m.el)}</header><p><b>${nums}</b></p><p>${safe(pl ? m.pl.text : m.text) || '…'}</p>`; touched();
    };
    page.querySelectorAll('[data-t]').forEach(x => { x.value = f[x.dataset.t]; x.oninput = () => { if (busy()) { x.value = f[x.dataset.t]; return; } f[x.dataset.t] = x.value.replace(/\n/g, ' '); show(); }; });
    page.querySelectorAll('[data-s]').forEach(x => { x.onchange = () => { if (!busy()) { f[x.dataset.s] = x.value; if (!Object.hasOwn(looksFor(f), f.look)) f.look = ''; } again(`[data-s=${x.dataset.s}]`); }; });
    page.querySelectorAll('[data-n]').forEach(x => { x.oninput = () => { if (busy()) { x.value = f[x.dataset.n]; return; } f[x.dataset.n] = Number(x.value); x.nextElementSibling.textContent = x.value; show(); }; });
    page.querySelectorAll('[data-state]').forEach(x => { x.onclick = () => { if (!busy()) f.status = x.dataset.state; again(`[data-state=${x.dataset.state}]`); }; });
    page.querySelectorAll('[data-open]').forEach(x => { x.onclick = () => { const to = x.dataset.open || null; if (busy() || (to === this.id && to) || (this.changed() && !confirm(say('Leave this attack without building your changes?')))) return; this.open(to); again(`[data-open="${x.dataset.open}"]`); }; });
    const tick = page.querySelector('#first'); if (tick) tick.onchange = () => { if (busy()) { tick.checked = f.first; return; } f.first = tick.checked; show(); };
    page.querySelector('#show').onclick = () => preview(moveOf(f));
    const drop = page.querySelector('#drop'); if (drop) drop.onclick = () => { if (busy()) return; const bad = dropProblems(this.id, say); if (bad.length) remove(bad); else if (confirm(say('Delete the attack {0}?', say(MOVES[this.id].name)))) remove(); };
    show();
  },
};
