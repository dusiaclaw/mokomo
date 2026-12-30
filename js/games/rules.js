// The picture popup before a game: the rules in steps, and which keys each player uses. The steps are the sentences of `how` in list.js, one icon (`icons`) for each.
import { t } from '../i18n.js';
import { MOKI } from '../data.js';
import { COLORS } from './world.js';
import { sign } from './keys.js';

const WAY = { u: 'up', l: 'left', d: 'down', r: 'right' };
const cap = (s, wide = '') => `<kbd class="${wide}">${s}</kbd>`;
/** The keys for some directions: all four lie as they do on the keyboard. */
const way = (i, d) => { const s = sign(i, WAY[d]); return cap(s, s.length > 3 && !s.startsWith('&') ? 'mid' : ''); };
const cluster = (i, dirs) => (dirs === 'udlr' ? `<span class="cross"><i>${way(i, 'u')}</i><i>${way(i, 'l')}${way(i, 'd')}${way(i, 'r')}</i></span>` : [...dirs].map(d => way(i, d)).join(''));
const mouse = `<svg viewBox="0 0 44 60" width="44" height="60" aria-hidden="true"><rect x="3" y="3" width="38" height="54" rx="19" fill="#fff3d6" stroke="#1d2a30" stroke-width="4"/><path d="M22 3a19 19 0 0 0-19 19v4h19z" fill="var(--c)" stroke="#1d2a30" stroke-width="4"/><rect x="19" y="12" width="6" height="11" rx="3" fill="#1d2a30"/></svg>`;
const stick = '<span class="tstick"><i></i></span>', knob = text => `<span class="tbutton">${text}</span>`;
export const steps = g => t(g.how).split(/(?<=[.!?])\s+/);

/** One player's box. human: false = the computer plays. alone: both halves of the keyboard belong to this player. */
function controls(g, i, { cid, name, thumb, human, alone, touch, typing }) {
  const or = `<em>${t('or')}</em>`, both = f => (alone ? f(0) + or + f(1) : f(i)), act = k => cap(sign(k, 'act'), 'wide'), rows = [];
  if (typing) rows.push([touch ? knob('123') : cap(0) + '<em>–</em>' + cap(9), t('Write the number')], [touch ? knob('✓') : cap('Enter', 'wide'), t('Check')], ...(touch ? [] : [[mouse, t('Or click the number buttons')]]));
  else if (g.pad === 'arrows') rows.push([touch ? knob('← ↓ ↑ →') : both(k => cluster(k, 'udlr')), touch ? t('Tap the arrows on your side') : t('Press the same arrow')]);
  else {
    if (touch && g.pad === 'none') rows.push(['<span class="tap">👆</span>', t('Tap the buttons')]);
    else for (const [dirs, word] of g.move || [['udlr', 'Move']]) rows.push([touch ? stick : both(k => cluster(k, dirs)), t(word)]);
    if (!touch || g.pad !== 'none') rows.push([touch ? knob(t(g.act)) : both(k => (g.up ? cluster(k, 'u') + or : '') + act(k)), t(g.act)]);
    if (g.mouse && alone) rows.push([touch ? '<span class="tap">👆</span>' : mouse, Array.isArray(g.mouse) ? t(g.mouse[touch ? 1 : 0]) : touch ? t('Or tap the stone') : t('Or click the stone')]);
  }
  return `<section style="--c:${COLORS[i]}"><header><img src="${thumb}" alt=""><div><b>${name}</b><span>${MOKI[cid].name}</span></div></header>${human ? rows.map(([k, text]) => `<div class="ctl"><span class="caps">${k}</span><b>${text}</b></div>`).join('') : `<div class="ctl"><span class="robot">🤖</span><b>${t('The computer plays this Mok')}</b></div>`}</section>`;
}
/** Shows the popup inside `box`; resolves when it has been closed. o: { cids, cpu, names, thumbs, alone, solo, typing } */
export function showRules(box, g, o) {
  const touch = matchMedia('(hover: none)').matches, list = o.typing ? [['✏️', t('Write the answer with the number keys and press Enter.')], ['📈', t('The sums get harder step by step while you answer well, and easier after a mistake.')], ['💡', t('A mistake costs nothing, and after two you get a hint.')]] : steps(g).map((s, k) => [g.icons[k], s]).slice(0, o.solo && !g.one ? 3 : 9); // the last steps of Number Hunt are about two players
  return new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'rules'; d.setAttribute('aria-labelledby', 'rulesname');
    d.innerHTML = `<form method="dialog"><div class="rtop"><img src="img/games/${g.id}.webp" alt="" width="640" height="360"><h2 id="rulesname">${t(g.name)}</h2></div>
      <ol>${list.map(([icon, s]) => `<li><i aria-hidden="true">${icon}</i><p>${s}</p></li>`).join('')}${g.best > 1 ? `<li><i aria-hidden="true">🏆</i><p>${t('Whoever wins {0} rounds first wins.', Math.ceil(g.best / 2))}</p></li>` : ''}</ol>
      <div class="ctls">${[0, 1].filter(i => !(i && o.solo)).map(i => controls(g, i, { cid: o.cids[i], name: o.names[i], thumb: o.thumbs[o.cids[i]] || '', human: !o.cpu[i], alone: o.alone || o.solo, touch, typing: o.typing })).join('')}</div>
      <button class="btn main" id="letsgo" autofocus>${t('Let’s play!')}</button></form>`;
    d.onclose = () => { d.remove(); done(); }; box.append(d); d.showModal(); d.scrollTop = 0;
  });
}
