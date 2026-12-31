// Phones play Mokomo sideways. Held upright, a "turn your phone" picture covers the game; where the browser can (mostly Android), the screen is also locked to landscape.
// iPhones do not let a web page lock the rotation, so there the picture is all there is. Tablets and PCs are left as they are.
import { t } from './i18n.js';

const phone = () => matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) <= 600;
const upright = matchMedia('(orientation: portrait)');

/** hold() pauses a game that is running; go() lets it go on. */
export function initTurn({ hold, go }) {
  const box = document.createElement('div'); box.id = 'turn'; box.hidden = true; box.setAttribute('role', 'alert');
  document.body.append(box);
  const show = () => {
    const on = phone() && upright.matches;
    if (on === !box.hidden) return;
    box.innerHTML = `<i aria-hidden="true"></i><h2>${t('Turn your phone')}</h2><p>${t('Mokomo is played sideways.')}</p>`;
    box.hidden = !on;
    if (on) { if (!box.matches(':popover-open')) box.showPopover?.(); hold(); } else { box.hidePopover?.(); go(); } // a popover lies over open dialogs too
  };
  box.popover = 'manual';
  upright.addEventListener('change', show); addEventListener('resize', show);
  // A lock needs a touch first, and in a browser tab also the full screen.
  addEventListener('click', () => {
    if (!phone() || !window.screen.orientation?.lock) return;
    const full = document.fullscreenElement || matchMedia('(display-mode: standalone)').matches ? Promise.resolve() : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    Promise.resolve(full).then(() => window.screen.orientation.lock('landscape')).catch(() => {});
  });
  show();
}
