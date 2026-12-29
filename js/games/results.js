// The results window of the Dance-Off: one half for each player, with a bar for every kind of step.
import { t } from '../i18n.js';
import { COLORS } from './world.js';
export const starsFor = p => (p >= 900 ? 5 : p >= 750 ? 4 : p >= 550 ? 3 : p >= 300 ? 2 : 1);
/** o: { title, song, winner (0, 1 or -1), sides: [{ name, mok, thumb, level, record, points, perfect, good, poor, miss, row, long, longs }], buttons: [{ id, text, main, go }], esc } */
export function showResults(box, o) {
  const KINDS = [['perfect', t('Perfect'), '#ffd34d'], ['good', t('Good'), '#7fd06a'], ['poor', t('Poor'), '#ff9f5a'], ['miss', t('Missed'), '#8fa3aa']], most = Math.max(1, ...o.sides.flatMap(s => KINDS.map(k => s[k[0]])));
  const side = (s, i) => { const all = KINDS.reduce((n, k) => n + s[k[0]], 0) || 1, stars = starsFor(s.points); let from = 0; const ring = KINDS.map(([k, , c]) => { const a = from / all * 360; from += s[k]; return `${c} ${a.toFixed(1)}deg ${(from / all * 360).toFixed(1)}deg`; }).join();
    return `<section class="${o.winner === i ? 'won' : ''}" style="--c:${COLORS[i]}">${o.winner === i ? `<em class="crown">👑 ${t('Winner')}</em>` : ''}
      <header><img src="${s.thumb}" alt=""><div><b>${s.mok}</b><span>${s.name} · ${s.level}</span></div></header>
      <div class="score"><div class="ring" style="background:conic-gradient(${ring})"><div><strong class="num" data-to="${s.points}">0</strong><small>${t('points')}</small></div></div><div class="rating" role="img" aria-label="${t('{0} of 5 stars', stars)}">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= stars ? 'on' : ''}" style="--k:${k}">★</i>`).join('')}${s.record ? `<b class="record">${t('New record!')}</b>` : ''}</div></div>
      <ul>${KINDS.map(([k, name, c], n) => `<li style="--b:${c}"><span>${name}</span><i><u style="--w:${s[k] / most * 100}%;--n:${n}"></u></i><b class="num" data-to="${s[k]}">0</b></li>`).join('')}</ul>
      <p><span>🔥 ${t('Longest row')} <b class="num">${s.row}</b></span><span>⏳ ${t('Long arrows')} <b class="num">${s.long}/${s.longs}</b></span></p></section>`; };
  const d = document.createElement('dialog'); d.className = 'results'; d.setAttribute('aria-labelledby', 'resname');
  d.innerHTML = `<h2 id="resname">${o.title}</h2><p class="song">${o.song}</p><div class="halves">${o.sides.map(side).join('')}</div><div class="acts">${o.buttons.map(b => `<button class="btn ${b.main ? 'main' : ''}" id="${b.id}">${b.text}</button>`).join('')}</div>`;
  o.buttons.forEach(b => { d.querySelector('#' + b.id).onclick = b.go; }); d.oncancel = e => { e.preventDefault(); o.esc(); }; box.append(d); d.showModal(); d.querySelector('.main').focus({ preventScroll: true });
  const nums = [...d.querySelectorAll('[data-to]')], t0 = performance.now(), quick = matchMedia('(prefers-reduced-motion: reduce)').matches; d.classList.add('go');
  const count = () => { const u = quick ? 1 : Math.min(1, (performance.now() - t0) / 1300), e = 1 - (1 - u) ** 3; nums.forEach(n => { n.textContent = Math.round(n.dataset.to * e); }); if (u < 1 && d.isConnected) requestAnimationFrame(count); }; count(); return d;
}
