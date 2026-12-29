// The Games page: choose a game, choose two Moki, play the rounds, see who won. The games themselves are in js/games/.
import { GAMES, LEVELS } from './list.js';
import { Input } from './input.js';
import { COLORS } from './world.js';
import { SONGS } from './songs.js';
import { t } from '../i18n.js';
import { MOKI, ARENAS } from '../data.js';
import { sfx, startMusic, stopMusic, menuMusic } from '../audio.js';

const $ = (q, el = document) => el.querySelector(q), page = $('#page'), screen = $('#battle');
const pause = ms => new Promise(r => setTimeout(r, ms));
let ui, game = null, match = null;
export const playing = () => !!match;
export const theMatch = () => match;
/** ui: { stage, save, store, visible, thumbs, dialog, askSound, toast, full, leave } from main.js */
export function initGames(helpers) { ui = helpers; }

// ---------- choosing ----------
export function drawGames() {
  ui.stage.hide();
  if (game) return drawSetup();
  page.innerHTML = `<div class="libtop"><h2>${t('Games for two')}</h2><p class="dim">${t('Two players on one keyboard or one tablet, or one player against the computer.')}</p></div>
    <div class="games">${GAMES.map(g => `<button data-game="${g.id}"><img src="img/games/${g.id}.webp" alt="" width="640" height="360" draggable="false"><b>${t(g.name)}</b><span>${t(g.text)}</span></button>`).join('')}</div>`;
  page.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => { sfx.tap(); game = GAMES.find(g => g.id === b.dataset.game); drawSetup(); scrollTo(0, 0); }; });
}
/** The last choices, kept with the other settings. Anything unknown is replaced. */
function choices() {
  const s = ui.save.party ??= {}, all = ui.visible();
  s.cids = [0, 1].map(i => (all.includes(s.cids?.[i]) ? s.cids[i] : i ? all.find(id => id !== s.cids?.[0] && id !== ui.save.active) ?? all[0] : ui.save.active));
  s.alone = !!s.alone; s.levels = [0, 1].map(i => ([0, 1, 2].includes(s.levels?.[i]) ? s.levels[i] : 0)); if (!Object.hasOwn(SONGS, s.song)) s.song = Object.keys(SONGS)[0];
  if (!GAMES.find(g => g.tracks)?.tracks.includes(s.track)) s.track = 'jaslo';
  return s;
}
export const leaveSetup = () => { game = null; };
function drawSetup() {
  const g = game, s = choices(), all = ui.visible().sort((a, b) => MOKI[a].name.localeCompare(MOKI[b].name, 'pl')), touch = matchMedia('(hover: none)').matches;
  const keys = i => (touch ? '' : s.alone ? t('WASD or arrow keys') : i ? t('Arrow keys') : 'WASD') + (touch || g.pad === 'arrows' ? '' : ' + ' + (s.alone ? t('Space or Enter') : i ? 'Enter' : t('Space')));
  const side = i => `<section class="panel side" style="--c:${COLORS[i]}"><header><h3>${i && s.alone ? t('Computer') : s.alone ? t('You') : t('Player {0}', i + 1)}</h3>${i && s.alone ? '' : `<b class="keys">${keys(i)}</b>`}</header>
    <div class="mine"><img src="${ui.thumbs()[s.cids[i]] || ''}" alt=""><b>${MOKI[s.cids[i]].name}</b></div>
    <div class="faces" role="group" aria-label="${t('Choose a Mok')}">${all.map(id => `<button data-face="${i},${id}" aria-pressed="${s.cids[i] === id}" aria-label="${MOKI[id].name}" title="${MOKI[id].name}"><img src="${ui.thumbs()[id] || ''}" alt=""></button>`).join('')}</div>
    ${g.songs && !(i && s.alone) ? `<div class="seg" role="group" aria-label="${t('Difficulty')}">${LEVELS.map((l, k) => `<button data-level="${i},${k}" aria-pressed="${s.levels[i] === k}">${t(l)}</button>`).join('')}</div>` : ''}</section>`;
  page.innerHTML = `<div class="setup"><header><button class="btn" id="all">← ${t('All games')}</button><h2>${t(g.name)}</h2></header><p>${t(g.how)}${g.best > 1 ? ' ' + t('Whoever wins {0} rounds first wins.', Math.ceil(g.best / 2)) : ''}</p>
    <div class="seg" role="group" aria-label="${t('Players')}"><button data-alone="0" aria-pressed="${!s.alone}">${t('Two players')}</button><button data-alone="1" aria-pressed="${s.alone}">${g.coop ? t('With the computer') : t('Against the computer')}</button></div>
    <div class="sides">${side(0)}${side(1)}</div>
    ${g.songs ? `<div class="songs" role="group" aria-label="${t('Choose a song')}">${Object.entries(SONGS).map(([id, o]) => `<button data-song="${id}" aria-pressed="${s.song === id}">${o.pic ? `<img src="img/arenas/${o.pic}.webp" alt="" width="320" height="200">` : ''}<span>${ARENAS[id] ? t(ARENAS[id].name) : o.name}</span><small>${o.bpm} BPM</small></button>`).join('')}</div>` : ''}
    ${g.tracks ? `<div class="songs" role="group" aria-label="${t('Choose a track')}">${g.tracks.map(id => `<button data-track="${id}" aria-pressed="${s.track === id}"><img src="img/arenas/${id}.webp" alt="" width="320" height="200"><span>${t(ARENAS[id].name)}</span></button>`).join('')}</div>` : ''}
    <button class="btn main" id="begin">${t('Start')}</button></div>`;
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { sfx.tap(); f(b.dataset[k]); ui.store(); const y = scrollY; drawSetup(); scrollTo(0, y); $(`[data-${k}="${b.dataset[k]}"]`)?.focus({ preventScroll: true }); }; });
  each('alone', v => { s.alone = v === '1'; }); each('song', v => { s.song = v; }); each('track', v => { s.track = v; });
  each('level', v => { const [i, k] = v.split(',').map(Number); s.levels[i] = k; });
  each('face', v => { const [i, id] = v.split(','); s.cids[i] = id; sfx.cry(id); });
  $('#all').onclick = () => { sfx.tap(); game = null; drawGames(); };
  $('#begin').onclick = () => { sfx.count(true); play(g, s); };
}

// ---------- playing ----------
export async function play(g, s, extra = {}) {
  match?.close(); const cpu = extra.cpu || [false, s.alone];
  let mod; try { mod = await import(`./${g.id}.js`); } catch (e) { console.error(e); ui.toast(t('This game could not be loaded.')); return; }
  ui.full(); match = new Match(g, s, cpu, mod.default, extra); await match.run();
}

class Match {
  constructor(g, s, cpu, Game, extra) {
    Object.assign(this, { g, s, cpu, wins: [0, 0], open: true });
    const names = this.names = cpu.map((c, i) => (c && i ? t('Computer') : s.alone ? t('You') : t('Player {0}', i + 1)));
    const plate = i => `<div class="who p${i}" style="--c:${COLORS[i]}"><img src="${ui.thumbs()[s.cids[i]] || ''}" alt=""><div><b>${MOKI[s.cids[i]].name}</b><span>${names[i]}</span></div><strong class="pts num"></strong><i class="pips">${g.best > 1 ? '<u></u>'.repeat(Math.ceil(g.best / 2)) : ''}</i></div>`;
    screen.innerHTML = `<div class="game ${g.id}"><div class="hud">${plate(0)}<div class="clock num" hidden></div>${plate(1)}</div><div class="over"></div><div class="tools"><button id="snd">${t('Sound')}</button><button id="quit">${t('Leave')}</button></div><div class="banner" aria-live="assertive"></div></div>`;
    this.box = $('.game', screen); this.pts = [...screen.querySelectorAll('.pts')]; this.clock = $('.clock', screen);
    this.input = new Input(this.box, { alone: s.alone, pad: g.pad, act: g.act ? t(g.act) : '', onPress: (i, name, time) => this.world?.press?.(i, name, time) });
    this.world = new Game(ui.stage, { arena: g.tracks ? null : g.songs ? SONGS[s.song].arena : g.arena, cids: s.cids, cpu, input: this.input, hud: this, song: s.song, levels: s.levels, names, pool: ui.visible(), track: s.track, box: this.box, over: $('.over', screen), ...extra });
    ui.stage.startGame(this.world);
    $('#snd', screen).onclick = () => { this.hold(); ui.askSound(screen, () => this.go()); }; $('#quit', screen).onclick = () => this.askLeave();
    this.esc = e => { if (e.key === 'Escape' && !$('dialog[open]')) this.askLeave(); }; addEventListener('keydown', this.esc);
    navigator.wakeLock?.request('screen').then(w => { this.open ? this.wake = w : w.release(); }).catch(() => {});
    if (!g.songs) { menuMusic(null); startMusic(g.tracks ? s.track || 'jaslo' : g.arena, performance.now(), () => performance.now()); } else menuMusic(null);
  }
  hold() { this.world.paused = true; this.world.onPause?.(true); }
  go() { if (this.open) { this.world.paused = false; this.world.onPause?.(false); } }
  points(i, v) { if (this.pts[i].textContent !== String(v)) this.pts[i].textContent = v; }
  time(sec) { this.clock.hidden = sec === null; if (sec !== null) { const s = Math.max(0, Math.ceil(sec)); if (this.clock.textContent !== String(s)) { this.clock.textContent = s; this.clock.classList.toggle('few', s <= 5); if (s <= 5 && s && this.world.live) sfx.count(false); } } }
  banner(html, extra = '', end = false) { const b = $('.banner', this.box); if (!b) return; b.classList.toggle('end', end); b.innerHTML = html ? `<strong>${html}</strong>${extra}` : ''; }
  /** A short word that flies up over a place in the world. */
  pop(pos, text, cls = '') {
    const w = this.world, v = pos.clone().project(w.cam), e = document.createElement('div');
    e.className = `pop ${cls}`; e.style.left = (v.x + 1) / 2 * innerWidth + 'px'; e.style.top = (1 - v.y) / 2 * innerHeight + 'px'; e.textContent = text; this.box.append(e); setTimeout(() => e.remove(), 1200);
  }
  async wait(ms) { const n = this.world.o.rate || 1; let left = ms / n; while (left > 0 && this.open) { await pause(Math.min(50, left)); if (!this.world.paused) left -= 50; } return this.open; }

  async run() {
    const { g, world, wins } = this, need = Math.ceil(g.best / 2);
    for (let round = 1, draws = 0; ; round++) {
      world.setup(round); this.input.on = false;
      if (!await this.wait(300)) return;
      if (!world.ownCount) {
        this.banner(g.best > 1 ? t('Round {0}', round) : t(g.name)); if (!await this.wait(1100)) return;
        for (const n of [3, 2, 1]) { this.banner(n); sfx.count(false); if (!await this.wait(620)) return; }
        this.banner(t('Go!')); sfx.count(true);
      }
      const winner = await new Promise(ok => { world.done = ok; this.stop = () => ok(null); world.live = true; this.input.on = true; world.begin?.(); if (!world.ownCount) this.wait(700).then(o => { if (o && world.live) this.banner(''); }); });
      if (winner === null || !this.open) return;
      this.time(null); this.input.on = false;
      if (g.coop) { if (!await this.wait(900)) return; return this.end(winner); }
      if (winner >= 0) { wins[winner]++; $(`.who.p${winner} .pips`, this.box).children[wins[winner] - 1]?.classList.add('on'); world.a[winner].rig.play('win'); sfx.up(); } else draws++;
      const last = winner >= 0 && wins[winner] >= need || draws >= 3 || g.best === 1;
      if (!await this.wait(last ? 900 : 500)) return;
      if (last) return this.end(wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1);
      this.banner(winner < 0 ? t('Draw!') : t('{0} wins the round!', MOKI[this.s.cids[winner]].name)); if (!await this.wait(1900)) return;
    }
  }
  end(winner) {
    const { g, s, names } = this, won = g.coop ? winner === 0 : winner >= 0, bad = g.coop ? !won : s.alone && winner === 1;
    this.result = winner; stopMusic(); bad ? sfx.lose() : sfx.win(); this.world.ending?.(winner); if (g.coop && won) this.world.a.slice(0, 2).forEach(a => a.rig.play('win'));
    const title = g.coop ? (won ? t('You did it together!') : t('Not this time!')) : winner < 0 ? t('Draw!') : s.alone ? (winner ? t('The computer wins!') : t('You win!')) : t('{0} wins!', names[winner]);
    const text = this.world.summary?.(winner) ?? (g.coop ? '' : winner < 0 ? t('Nobody was better today.') : t('{0} is the champion.', MOKI[s.cids[winner]].name));
    this.banner(title, `<p>${text}</p><div class="acts"><button class="btn main" id="again">${t('Play again')}</button><button class="btn" id="other">${t('Change')}</button><button class="btn" id="games">${t('All games')}</button></div>`, true);
    $('#again', this.box).onclick = () => { sfx.count(true); play(g, s); };
    $('#other', this.box).onclick = () => { sfx.tap(); this.leave(); }; $('#games', this.box).onclick = () => { sfx.tap(); game = null; this.leave(); };
    $('#again', this.box).focus({ preventScroll: true });
  }
  askLeave() {
    this.hold(); ui.dialog(screen, `<h2>${t('Stop playing?')}</h2><div class="acts"><button class="btn main">${t('Keep playing')}</button><button class="btn" id="yes">${t('Leave')}</button></div>`, d => {
      let out = false; $('#yes', d).onclick = () => { out = true; }; d.addEventListener('close', () => (out ? this.leave() : this.go()));
    });
  }
  leave() { this.close(); match = null; ui.leave(); }
  close() { this.open = false; this.stop?.(); removeEventListener('keydown', this.esc); this.input.close(); this.wake?.release().catch(() => {}); stopMusic(); ui.stage.hide(); screen.innerHTML = ''; }
}
