// The Mokopedia as a big book. On top a strip with a card for every Mok; below, two pages: the Mok in 3D with its drawing on the left, all about it on the right.
// Turning is a leaf that swings over the spine; choosing a card far away sends a flurry of leaves over it.
import { MOKI, ELEMENTS, SKILLS } from './data.js';
import { finalSkills } from './rules.js';
import { numberText } from './numbers.js';
import { preload } from './models.js';
import { sfx } from './audio.js';
import { t } from './i18n.js';

const $ = (q, el = document) => el.querySelector(q), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const skills = id => finalSkills(id, { skills: MOKI[id].build.skills });
const stills = {}; // large pictures, shown on a page while it turns
let o, shown, target, busy = null, stripAt = [0, 0];

function pages(id, i) {
  const c = MOKI[id], prev = o.ids[i - 1], next = o.ids[i + 1], color = ELEMENTS[c.el].color, s = skills(id), most = Math.max(...o.ids.flatMap(x => Object.values(skills(x))));
  const left = `<div class="leaf-page lp" style="--el:${color}"><span class="gilt"></span><span class="bignum num">${numberText(id)}</span>
    <button class="hole" aria-label="${t('{0} in 3D: drag to turn, tap to see it move', c.name)}"><img class="still" src="${stills[id] || o.thumbs()[id] || ''}" alt=""></button>
    ${c.drawing ? `<button class="sticker" data-drawing aria-label="${t('Show the drawing')}" title="${t('Show the drawing')}"><img src="${c.drawing}" alt="${t('The drawing of {0}', c.name)}"></button>` : ''}
    ${prev ? `<button class="leafturn" data-step="-1">‹ ${MOKI[prev].name}</button>` : ''}</div>`;
  const right = `<div class="leaf-page rp" style="--el:${color}"><span class="gilt"></span><div class="words"><h2>${c.name}</h2><p class="title">${t(c.title)}</p><p class="kinds">${o.chips(c)}</p>
    <dl><div><dt>${t('Size')}</dt><dd>${o.metric(c.height)}</dd></div><div><dt>${t('Weight')}</dt><dd>${o.metric(c.weight)}</dd></div><div><dt>${t('Author')}</dt><dd>${o.creators(c)}</dd></div><div><dt>${t('Drawing date')}</dt><dd>${o.date(c.drawn)}</dd></div></dl>
    <p>${t(c.look)} ${t(c.text)}</p>
    <div class="bars">${SKILLS.map(k => `<span>${t(k.name)}</span><i style="--v:${Math.round(s[k.id] / most * 100)}%"></i><b class="num">${s[k.id]}</b>`).join('')}</div>
    <div class="fact"><h3>${t('Fun fact')}</h3><p>${t(c.fact)}</p></div></div>
    ${next ? `<button class="leafturn" data-step="1">${MOKI[next].name} ›</button>` : ''}</div>`;
  return [left, right];
}

/** o: { page, ids, sel, thumbs(), stage, select(id), show(hole), drawing(c), chips(c), creators(c), date(d), metric(s), after (html below the book) } */
export function drawBook(opts) {
  o = opts; busy = null; const id = o.ids.includes(o.sel) ? o.sel : o.ids[0]; shown = target = id;
  o.page.innerHTML = `<div class="mokobook"><nav class="cards" aria-label="${t('All Moki')}"><button class="along" data-along="-1" aria-label="‹">‹</button><div class="row">${o.ids.map(k => `<button data-card="${k}" aria-pressed="${k === id}"><img src="${o.thumbs()[k] || ''}" alt="${MOKI[k].name}" title="${MOKI[k].name}"><small class="num">${numberText(k)}</small></button>`).join('')}</div><button class="along" data-along="1" aria-label="›">›</button></nav>
    <div class="bound"><div class="tome"></div><div class="marks">${marks().map((n, k) => `<button data-mark="${o.ids[n - 1]}" style="--c:${TABS[k % TABS.length]}" class="num">${numberText(o.ids[n - 1])}</button>`).join('')}</div></div></div>${o.after || ''}`;
  const book = $('.mokobook', o.page), row = $('.row', book), tome = $('.tome', book);
  book.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.card || b.dataset.mark) turnTo(b.dataset.card || b.dataset.mark);
    else if (b.dataset.step) turnTo(o.ids[o.ids.indexOf(target) + Number(b.dataset.step)]);
    else if (b.dataset.along) row.scrollBy({ left: b.dataset.along * row.clientWidth * 0.8, behavior: calm() ? 'auto' : 'smooth' });
    else if ('drawing' in b.dataset) { sfx.tap(); o.drawing(MOKI[shown]); }
  };
  let from = null; // a finger swept over the pages turns them (the Mok itself is turned by dragging it)
  tome.onpointerdown = e => { from = e.target.closest('button') ? null : [e.clientX, e.clientY]; };
  tome.onpointerup = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turnTo(o.ids[o.ids.indexOf(target) - Math.sign(dx)]); };
  open(id); [row.scrollLeft, row.scrollTop] = stripAt; centre(id, false); row.onscroll = () => { stripAt = [row.scrollLeft, row.scrollTop]; };
}
addEventListener('keydown', e => {
  const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1 }[e.key];
  if (!d || !o?.page.querySelector('.mokobook') || [...document.querySelectorAll('dialog[open]')].some(d => !d.contains(o.page)) || e.target.closest?.('.hole, input, select, textarea')) return;
  e.preventDefault(); turnTo(o.ids[o.ids.indexOf(target) + d]);
});

function open(id) {
  const tome = $('.tome', o.page); tome.innerHTML = pages(id, o.ids.indexOf(id)).join(''); shown = id;
  stack(o.ids.indexOf(id));
  const hole = $('.hole', tome), still = hole.firstElementChild, ready = o.stage.warm.has(id);
  if (ready) hole.innerHTML = ''; // else the picture stays until the shapes are there
  o.show(hole);
  if (ready) { if (o.stage.model) o.stage.model.act = null; } // it stood on the page as it landed: no second arrival
  else if (still) { const wait = () => { if (!still.isConnected) return; if (o.stage.model?.cid === id) { o.stage.model.act = null; requestAnimationFrame(() => still.remove()); } else requestAnimationFrame(wait); }; wait(); } // the picture goes once the Mok has been drawn standing
}
function centre(id, smooth) {
  const row = $('.row', o.page), card = $(`[data-card="${id}"]`, row);
  row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === card));
  row.scrollTo({ left: card.offsetLeft - row.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, top: card.offsetTop - (row.clientHeight - card.offsetHeight) / 2, behavior: smooth && !calm() ? 'smooth' : 'auto' });
}

/** Large pictures of some Moki. The one standing on the page is hidden meanwhile, or it would be printed into the others. */
function take(ids) {
  const here = o.stage.model?.root; if (here) here.visible = false;
  Object.assign(stills, o.stage.portraits(ids, 900, 760)); if (here) here.visible = true;
}
// Bookmarks on the side of the book: the first Mok and every tenth after it
const TABS = ['#c96f5a', '#d9a441', '#7ba05b', '#5b8fb0', '#8a6fa8'], marks = () => [1, ...Array.from({ length: Math.floor(o.ids.length / 10) }, (_, k) => (k + 1) * 10)];
function marked(i) { const k = marks().filter(n => n <= i + 1).length - 1; o.page.querySelectorAll('.marks button').forEach((b, j) => b.setAttribute('aria-current', j === k)); }
/** The thicker stack of pages lies on the side with more of them. */
const stack = i => { marked(i); $('.tome', o.page).style.setProperty('--read', o.ids.length > 1 ? (i / (o.ids.length - 1)).toFixed(3) : 0); };

async function turnTo(id) {
  if (!id || id === target) return;
  const run = busy = {}, a = o.ids.indexOf(shown), b = o.ids.indexOf(id); target = id; o.select(id); centre(id, true); sfx.cry(id);
  const tome = $('.tome', o.page), live = () => busy === run && tome.isConnected;
  if (calm() || a === b) { open(id); return; }
  const need = [shown, id].filter(k => !stills[k]);
  if (need.length) { await Promise.race([preload(need).then(() => take(need)), new Promise(ok => setTimeout(ok, 900))]); if (!live()) return; }
  o.stage.hide(); tome.querySelectorAll('.turning').forEach(x => x.remove());
  const fwd = b > a, far = Math.abs(b - a) > 1, [l0, r0] = pages(shown, a), [l1, r1] = pages(id, b), end = fwd ? -180 : 180;
  // The next page: one leaf. Further away: several leaves one after the other, and only the first and the last side of them are drawn.
  const n = far ? Math.min(7, 3 + Math.floor(Math.abs(b - a) / 4)) : 1, ms = far ? 420 : 750, gap = far ? 65 : 0, paper = `<div class="leaf-page paper"></div>`;
  const face = (side, html) => `<div class="face ${side}">${html}<i></i></div>`;
  tome.innerHTML = (fwd ? l0 + r1 : l1 + r0) + Array.from({ length: n }, (_, k) => `<div class="turning ${fwd ? 'fwd' : 'back'}" inert>${face('front', k ? paper : fwd ? r0 : l0)}${face('rear', k < n - 1 ? paper : fwd ? l1 : r1)}</div>`).join('');
  stack(b);
  const done = [...tome.querySelectorAll('.turning')].map((leaf, k) => {
    const timing = { duration: ms, delay: k * gap, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }; // the top leaf leaves first, and lands at the bottom of the other pile
    const swing = leaf.animate([{ transform: 'rotateY(0deg) scaleY(1)', zIndex: 2 + n - k }, { transform: `rotateY(${end / 2}deg) scaleY(1.045)`, zIndex: 3 + n, offset: 0.5 }, { transform: `rotateY(${end}deg) scaleY(1)`, zIndex: 2 + k }], timing);
    leaf.querySelectorAll('.face > i').forEach(i => i.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], timing)); // the light running over the bent paper
    setTimeout(() => live() && sfx.tap(), k * gap);
    return swing.finished.catch(() => {});
  });
  await Promise.race([Promise.all(done), new Promise(ok => setTimeout(ok, ms + n * gap + 300))]);
  if (!live()) return;
  open(id);
}
