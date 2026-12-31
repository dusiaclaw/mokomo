// Shows the film of a painter (films.js): a picture that slowly moves, the real drawing on paper, the voice, and always the words below it.
import { t, getLang } from '../i18n.js';
import { MOKI } from '../data.js';
import { loadVoice, speak, quiet, sfx } from '../audio.js';
import { scenesOf, pictureOf, voiceOf } from './films.js';

/** The films whose pictures and voices are finished. The others are left out until then. */
export const READY = ['bloom', 'brawl', 'fairy', 'sky', 'psychic', 'ghost', 'ember'];
export const hasFilm = (el, pool) => READY.includes(el) && scenesOf(el, pool).length > 0;

/** Plays the film in parent and comes back when it has ended or was skipped. q: the painter. */
export function playFilm(parent, q, pool) {
  return new Promise(done => {
    const scenes = scenesOf(q.el, pool), lang = getLang(), d = document.createElement('dialog'); d.className = 'film'; d.setAttribute('aria-label', t('The story of {0}', q.name));
    d.innerHTML = `<div class="reel"></div><figure class="paper" hidden><img alt=""></figure><div class="says" aria-live="polite"><b></b><p></p></div><div class="bar">${scenes.map(() => '<i></i>').join('')}</div><div class="keys"><button type="button" class="btn" data-k="wait">${t('Pause')}</button><button type="button" class="btn" data-k="next">${t('Next')}</button><button type="button" class="btn" data-k="skip">${t('Skip')}</button></div>`;
    const $ = s => d.querySelector(s), reel = $('.reel'), paper = $('.paper'), marks = d.querySelectorAll('.bar i'); let now = null, ended = false, held = false, jump = false, wake = null;
    const free = () => new Promise(r => { held ? wake = r : r(); }), hold = on => { held = on; now?.hold(on); d.classList.toggle('held', on); $('[data-k=wait]').textContent = on ? t('Go on') : t('Pause'); if (!on) { wake?.(); wake = null; } };
    const next = () => { jump = true; if (held) hold(false); now?.stop(); }, end = () => { if (ended) return; ended = true; if (held) hold(false); now?.stop(); quiet(false); d.close(); d.remove(); done(); };
    d.addEventListener('cancel', e => { e.preventDefault(); end(); }); $('[data-k=skip]').onclick = end; $('[data-k=next]').onclick = () => { sfx.tap(); next(); }; $('[data-k=wait]').onclick = () => hold(!held);
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowRight' && !e.repeat) next(); /* not the key that is still held from walking to a television */ });
    const fetchScene = s => s && { img: Object.assign(new Image(), { src: pictureOf(q.el, s), alt: '' }), voices: s.lines.map((l, i) => loadVoice(voiceOf(q.el, s, i, lang))) };
    (async () => {
      let ready = fetchScene(scenes[0]);
      for (const [n, s] of scenes.entries()) {
        const { img, voices } = ready; ready = fetchScene(scenes[n + 1]); await img.decode().catch(() => {}); if (ended) return; jump = false;
        img.className = n % 2 ? 'out' : 'in'; const old = reel.lastElementChild; reel.append(img); if (old) setTimeout(() => old.remove(), 900); marks.forEach((m, i) => m.classList.toggle('on', i <= n));
        paper.hidden = !s.paper; if (s.paper) { const c = MOKI[s.paper]; $('.paper img').src = c.drawing; $('.paper img').alt = t('The drawing of {0}', c.name); paper.classList.remove('gone'); }
        for (const [i, [who, en, pl]] of s.lines.entries()) {
          const text = lang === 'pl' ? pl : en; $('.says').dataset.who = who; $('.says b').textContent = who === 'p' ? q.name : ''; $('.says p').textContent = text; const voice = await voices[i]; await free(); if (ended) return; if (jump) break;
          if (s.paper && (i || s.lines.length === 1)) setTimeout(() => paper.classList.add('gone'), i ? 0 : 2600);
          now = speak(voice, 900 + text.length * 68); await now.done; await free(); if (ended) return; if (jump) break;
          now = speak(null, 450); await now.done; if (ended) return; if (jump) break;
        }
      }
      end();
    })();
    parent.append(d); quiet(true); d.showModal(); $('[data-k=next]').focus({ preventScroll: true });
  });
}
