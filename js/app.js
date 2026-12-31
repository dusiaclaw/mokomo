// The splash screen, the question for a newer version, and installing the game with all its files on this device.
import { CHANGES } from './changelog.js';
import { changeList } from './changelist.js';
import { t, getLang } from './i18n.js';
import { canInstall, newer, askServer, current, download } from './offline.js';

const $ = (q, el = document) => el.querySelector(q), MINE = CHANGES[0][0];
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const mb = n => Math.round(n / 1048576);
let ui, server = null, copy = null, prompt = null, later = null, asked = 0;
let work = null; // while a download runs: { done, size }
const TRIED = 'mokomo-update-asked'; // the version that Update was pressed for in this tab

addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; paint(); });
addEventListener('appinstalled', () => { prompt = null; paint(); });

/** The address other players can open. An installed copy on this PC runs on localhost, which means nothing to another device. */
export const shareAddress = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && server?.share) || location.href;

/** Asks the server. The answer goes on the splash screen and in Settings; a newer version opens a window. */
async function check(always) {
  asked = Date.now(); server = await askServer(); copy = await current();
  const found = server && newer(server.version, MINE);
  if (found && sessionStorage.getItem(TRIED) === server.version) { if (!always) ui.toast(t('The update did not arrive. Close the game completely and open it again.')); } // asked for already: do not loop
  else if (found && (always || later !== server.version)) offer();
  else if (server && copy && !found && server.build !== copy.build) refresh(); // for example new colours from the Moki-Builder
  else if (!copy && server && standalone() && canInstall()) refresh(); // installed, but the download was interrupted
  paint(); return found;
}
const says = () => (!server ? t('The server cannot be reached, so updates are not checked.') : newer(server.version, MINE) ? t('Version {0} is available.', server.version) : t('You have the newest version.'));
function refresh() { get().then(() => ui.toast(t('The game on this device is up to date again.')), () => {}); }
const get = () => { work = { done: 0, size: 0 }; paint(); return download(p => { work = p; paint(); }).then(c => { copy = c; }).finally(() => { work = null; paint(); }); };

function offer() {
  if ($('#update')) return;
  const news = server.changes.filter(c => Array.isArray(c) && newer(c[0], MINE)), at = getLang() === 'pl' ? 3 : 2;
  ui.dialog(document.body, `<h2 id="update">${t('Version {0} is available.', ui.esc(server.version))}</h2><p>${t('You have {0}. Your Moki and settings stay as they are.', 'v' + MINE)}</p>
    ${changeList(news.map(c => c.map(x => (Array.isArray(x) ? x.map(ui.esc) : ui.esc(x)))), at, ui.locale())}<div data-bar></div>
    <div class="acts"><button type="button" class="btn main" id="now" autofocus>${t('Update now')}</button><button class="btn" id="notnow">${t('Later')}</button></div>`, d => {
    $('#notnow', d).onclick = () => { later = server.version; };
    $('#now', d).onclick = async () => {
      d.querySelectorAll('button').forEach(b => { b.disabled = true; }); d.oncancel = e => e.preventDefault();
      try { if (canInstall()) await get(); sessionStorage.setItem(TRIED, server.version); location.reload(); } // always download first, so the reload gets the new files and not an old copy
      catch (e) { console.warn(e); d.querySelectorAll('button').forEach(b => { b.disabled = false; }); d.oncancel = null; ui.toast(t('The download stopped. Please try again.')); }
    };
  });
}

// ---------- Settings ----------
const bar = () => (work ? `<div class="load"><div class="bar"><i style="width:${work.size ? 100 * work.done / work.size : 0}%"></i></div><span class="num">${work.size ? t('{0} of {1} MB', mb(work.done), mb(work.size)) : ''}</span></div>` : '');
export const appPanel = () => '<section class="panel app" id="app"></section>';
/** Fills the part of Settings about this device, and every progress bar on the screen. */
export function paint() {
  const splash = $('#news'); if (splash && asked) splash.textContent = server === null && !copy ? '' : says();
  document.querySelectorAll('[data-bar]').forEach(e => { e.innerHTML = bar(); });
  const box = $('#app'); if (!box || !ui) return;
  const phone = matchMedia('(hover: none)').matches, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), port = location.port ? ':' + location.port : '';
  const text = work ? t('Downloading the whole game…')
    : copy && standalone() ? t('Mokomo is installed. All pictures and music are on this device ({0} MB), so it also starts without the server.', mb(copy.size))
    : copy ? t('All pictures and music are on this device ({0} MB).', mb(copy.size)) + ' ' + (prompt ? '' : t('If there is no Mokomo icon yet, open the menu of your browser and choose “Install app” or “Add to Home screen”.'))
    : canInstall() ? t('Mokomo becomes an app with its own icon on this phone or PC. All pictures, music and Moki are downloaded, so it also starts without the server.')
    : phone ? t('Phones install apps only from secure addresses (https), and this address is not one. You can still play here in the browser.')
    : t('This address is not secure (no https), and browsers only install apps from secure addresses. On the PC where Mokomo.bat runs, it works at the address below.');
  const button = work ? '' : !canInstall() ? phone ? '' : `<a class="btn main" id="local" href="http://localhost${port}/">${t('Open on this PC for installing')}</a>`
    : !copy || prompt ? `<button class="btn main" id="install">${t('Install Mokomo')}</button>` : '';
  const had = document.activeElement?.id;
  box.innerHTML = `<h2>${t('Install on this device')}</h2><p>${text}</p>${bar()}<div class="acts">${button}<button class="btn" id="check">${t('Check for updates')}</button><span class="dim">v${MINE}${asked ? '. ' + says() : ''}</span></div>`;
  if (had === 'check' || had === 'install') ($('#' + had) || $('#check')).focus({ preventScroll: true });
  $('#check').onclick = () => { ui.tap(); check(true).then(found => { if (!found) ui.toast(says()); }); };
  const link = $('#local'); if (link && !local) link.href += '#save=' + encodeURIComponent(ui.saved());
  const go = $('#install'); if (go) go.onclick = async () => {
    ui.tap();
    if (prompt) { // must come straight after the tap; the download follows
      const p = prompt; prompt = null; p.prompt();
      if ((await p.userChoice).outcome !== 'accepted') { prompt = null; paint(); return; }
    }
    if (copy) { paint(); return; }
    try { await get(); ui.toast(t('Mokomo is ready on this device.')); } catch (e) { console.warn(e); ui.toast(t('The download stopped. Please try again.')); }
  };
}

// ---------- splash screen ----------
/** Shows the version and asks the server; resolves when the player presses Play. */
export async function splash(helpers) {
  ui = helpers;
  const el = $('#splash'), play = $('#play'), rest = [$('#top'), $('#page')];
  rest.forEach(e => { e.inert = true; });
  $('#splashver').textContent = 'v' + MINE; $('#tagline').textContent = t('Draw it. Train it. Battle!'); play.textContent = t('Play'); $('#news').textContent = t('Looking for updates…');
  await check(); play.hidden = false; if (!$('dialog[open]')) play.focus({ preventScroll: true });
  await new Promise(ok => { play.onclick = ok; });
  rest.forEach(e => { e.inert = false; });
  el.classList.add('out'); setTimeout(() => el.remove(), 450);
  // A phone keeps the game open for days: ask again when it comes back to the front, but never during a battle
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 600000 && ui.idle()) check(); });
}
