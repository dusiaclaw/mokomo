// The Games page: choose a game, choose two Moki, play the rounds, see who won. The games themselves are in js/games/.
import { preload } from '../models.js';
import { GAMES, MINI, BIG, MATH } from './list.js';
import { Input } from './input.js';
import * as online from './online.js';
import { numberText, byNumber } from '../numbers.js';
import { showRules } from './rules.js';
import { inWords } from './keys.js';
import { COLORS } from './world.js';
import { SONGS } from './songs.js';
import { CIRCUITS } from './circuits.js';
import { songPage, trackPage, songName } from './choose.js';
import { showResults } from './results.js';
import { clipOn } from './clips.js';
import { t } from '../i18n.js';
import { phone, wantUpright } from '../turn.js';
import { MOKI, ARENAS, typesOf } from '../data.js';
import { sfx, rotateMusic, ARENA_SONGS, stopMusic, menuMusic } from '../audio.js';

const $ = (q, el = document) => el.querySelector(q), page = $('#page'), screen = $('#battle');
const pause = ms => new Promise(r => setTimeout(r, ms));
let ui, game = null, match = null;
let arcade = null; // { cid, back, old } while a game is played from the Arcade in Safari
export const playing = () => !!match;
export const theMatch = () => match;
/** ui: { stage, save, store, visible, thumbs, dialog, askSound, toast, full, leave } from main.js */
export function initGames(helpers) {
  ui = helpers;
  online.initOnline({ ...ui, match: () => match, redraw: () => { if (!match && ui.onGames()) drawGames(); }, mine: () => choices().cids[0], choose: id => { choices().cids[0] = id; ui.store(); } });
}
export const inviteToPlay = online.invite;

// ---------- all games ----------
let picking = false, known = false; // picking: the page with the songs or the circuits is open; known: the rules of this game have just been read
let cup = null, cupOpen = false, spinning = false; // cup: { games, at, wins, n }
const of = id => GAMES.find(g => g.id === id);
const card = g => `<button data-game="${g.id}"><img src="img/games/${g.id}.webp" alt="" width="640" height="360" draggable="false" loading="lazy"><b>${t(g.name)}</b><span>${t(g.text)}</span></button>`;
export function drawGames() {
  ui.stage.hide(); spinning = false;
  if (online.guest()) return online.guestPage(page, ui.visible().sort(byNumber), numberText);
  if (arcade && !game) return toArcade();
  if (picking && (game || cupOpen && cup)) return drawPick(); if (cupOpen && cup) return drawCup();
  if (game) return drawSetup();
  page.innerHTML = `<section id="friend"></section><div class="libtop"><h2>${t('Big games')}</h2></div>
    <button class="tosafari" id="safari"><img src="img/safari.webp" alt="" width="1280" height="560" draggable="false"><span><small>${t('New: an adventure for one player')}</small><b>${t('Safari')}</b><i>${t('Explore an island, meet wild Moki, and catch them all with your magic sketchbook.')}</i></span></button>
    <div class="bigs">${BIG.map(of).map(g => `<button class="tosafari" data-game="${g.id}"><img src="img/games/${g.id}.webp" alt="" width="640" height="360" draggable="false"><span><b>${t(g.name)}</b><i>${t(g.text)}</i></span></button>`).join('')}</div>
    <div class="libtop minis"><h2>${t('Math games')}</h2><p class="dim">${t('For one player. Pictures show how plus, minus and times work. Number Hunt is also fun for two.')}</p></div>
    <div class="games">${MATH.map(id => card(of(id))).join('')}</div>
    <div class="libtop minis"><h2>${t('Minigames')}</h2><p class="dim">${t('Two players on one keyboard or one tablet, or one player against the computer.')}</p></div>
    <div class="acts rides"><button class="btn main" id="surprise">${t('Surprise me')}</button><button class="btn" id="cup">${cup ? t('Go on with the cup') : t('Moki Cup')}</button></div>
    <div class="games">${MINI.flat().map(id => card(of(id))).join('')}</div>`;
  online.panel($('#friend'));
  page.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => { if (spinning) return; sfx.tap(); open(of(b.dataset.game)); }; clipOn(b, b.dataset.game); });
  clipOn($('#safari'), 'safari'); $('#safari').onclick = () => { sfx.tap(); ui.safari(); }; $('#surprise').onclick = surprise; $('#cup').onclick = () => { sfx.tap(); if (cup) { cupOpen = true; drawCup(); } else open(CUP); scrollTo(0, 0); };
}
/** A machine of the Arcade: the page of its game, with the Mok from Safari. back() leads to the machine again. */
export function openArcade(id, cid, back) { const old = choices().cids[0]; arcade = { cid, back, old }; game = of(id); cupOpen = picking = known = false; }
function toArcade() { const { back } = arcade; leaveSetup(); setTimeout(back); } // after this page is done, or its music would start on the island
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function open(g) { game = g; picking = known = false; drawSetup(); scrollTo(0, 0); }
/** Runs over the covers like a wheel of fortune, slower and slower, and opens the game where it stops. */
async function surprise() {
  if (spinning) return; spinning = true; const box = document.createElement('div'); box.className = 'wheel'; box.setAttribute('role', 'status'); page.append(box);
  let g; const all = GAMES.filter(x => !MATH.includes(x.id)), last = ui.save.party?.surprise, turns = calm() ? 1 : 15;
  for (let k = 0; k < turns; k++) { let n; do n = all[Math.floor(Math.random() * all.length)]; while (n === g || (k === turns - 1 && n.id === last)); g = n; box.innerHTML = `<div><img src="img/games/${g.id}.webp" alt=""><b>${t(g.name)}</b></div>`; sfx.tap(); await pause(60 + k * k * 1.6); if (!box.isConnected) return; }
  box.classList.add('done'); sfx.heal(); await pause(900); if (!box.isConnected) return; choices().surprise = g.id; ui.store(); spinning = false; open(g);
}

// ---------- the Moki Cup: several games in a row ----------
const CUP = { id: 'cup', name: 'Moki Cup', how: 'Several games in a row, drawn by lot. Every game you win is a point. Whoever has the most points at the end gets the cup.', best: 1, cup: true };
function draw(n, not = []) { // by lot, first one from every group
  const mix = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), left = mix([...MINI, BIG]).map(l => mix(l.filter(id => !of(id).coop && !not.includes(id)))), out = [];
  for (let k = 0; out.length < n && k < 40; k++) { const id = left[k % left.length].pop(); if (id) out.push(id); } return out;
}
function drawCup() {
  const s = choices(); if (cup.foe && s.alone) s.cids[1] = cup.foe; // also after another game was played in between
  const over = cup.at >= cup.games.length, champ = over ? (cup.wins[0] > cup.wins[1] ? 0 : 1) : -1, g = of(cup.games[cup.at]), name = i => (s.alone ? (i ? t('Computer') : t('You')) : t('Player {0}', i + 1));
  const who = i => `<div class="cupside ${champ === i ? 'champ' : ''}" style="--c:${COLORS[i]}"><img src="${ui.thumbs()[s.cids[i]] || ''}" alt=""><b>${MOKI[s.cids[i]].name}</b><span>${name(i)}</span><strong class="num">${cup.wins[i]}</strong></div>`;
  page.innerHTML = `<div class="setup cuppage"><header><button class="btn" id="park">← ${t('Games')}</button><h2>${t('Moki Cup')}</h2></header>
    <div class="cupscore">${who(0)}<ol>${cup.games.map((id, k) => `<li class="${k < cup.at ? 'was' : k === cup.at ? 'now' : ''}" ${k < cup.at && cup.log[k] >= 0 ? `style="--c:${COLORS[cup.log[k]]}"` : ''}>${k < cup.at ? `<img src="img/games/${id}.webp" alt="${t(of(id).name)}">` : k + 1}</li>`).join('')}</ol>${who(1)}</div>
    ${over ? `<div class="trophy"><i>🏆</i><h2 style="color:${COLORS[champ]}">${s.alone ? (champ ? t('The computer gets the cup!') : t('You get the cup!')) : t('{0} gets the cup!', MOKI[s.cids[champ]].name)}</h2></div>`
    : `<div class="next"><img src="img/games/${g.id}.webp" alt="" width="640" height="360"><div><small>${t('Game {0} of {1}', cup.at + 1, cup.games.length)}</small><h3>${t(g.name)}</h3><p>${t(g.how)}</p>${g.levels ? [0, 1].filter(i => !(i && s.alone)).map(i => `<p class="pick" style="--c:${COLORS[i]}"><b>${name(i)}</b></p>${levelBar(g, s, i)}`).join('') : ''}</div></div>`}
    <div class="acts"><button class="btn main" id="go">${over ? t('New cup') : t('Start')}</button>${over ? '' : `<button class="btn" id="stop">${t('End the cup')}</button>`}</div></div>`;
  $('#park').onclick = () => { sfx.tap(); cupOpen = false; if (over) cup = null; game = null; drawGames(); };
  $('#go').onclick = () => { if (over) { sfx.tap(); cup = null; cupOpen = false; open(CUP); } else pickOrPlay(g, s); };
  page.querySelectorAll('[data-level]').forEach(b => { b.onclick = () => { sfx.tap(); const [i, k] = b.dataset.level.split(',').map(Number), y = scrollY; levelOf(g, s)[i] = k; ui.store(); drawCup(); scrollTo(0, y); $(`[data-level="${b.dataset.level}"]`).focus({ preventScroll: true }); }; });
  if ($('#stop')) $('#stop').onclick = () => ui.dialog(page, `<h2>${t('End the cup?')}</h2><div class="acts"><button class="btn main">${t('Keep playing')}</button><button class="btn" id="yes">${t('End the cup')}</button></div>`, d => { $('#yes', d).onclick = () => { cup = null; cupOpen = false; game = null; setTimeout(drawGames); }; });
  if (over && !cup.sung) { cup.sung = true; sfx.win(); sfx.cry(s.cids[champ]); }
}
/** A cup game has ended: count it. When it is level after the last game, one more is drawn. */
function cupResult(winner) { if (winner >= 0) cup.wins[winner]++; cup.log.push(winner); cup.at++; if (cup.at >= cup.games.length && cup.wins[0] === cup.wins[1]) cup.games.push(...draw(1, cup.games.slice(-6))); }

// ---------- choosing ----------
/** The last choices, kept with the other settings. Anything unknown is replaced. */
function choices() {
  const s = ui.save.party ??= {}, all = ui.visible();
  s.cids = [0, 1].map(i => (all.includes(s.cids?.[i]) ? s.cids[i] : i ? all.find(id => id !== s.cids?.[0] && id !== ui.save.active) ?? all[0] : ui.save.active));
  if (arcade) s.cids[0] = arcade.cid;
  s.alone = !!s.alone; s.solo = !!s.solo; s.steps = [0, 1].map(i => ([0, 1, 2, 3, 4, 5, 6].includes(s.steps?.[i]) ? s.steps[i] : 2)); if (![3, 5, 7].includes(s.long)) s.long = 5; s.levels = [0, 1].map(i => ([0, 1, 2, 3].includes(s.levels?.[i]) ? s.levels[i] : 0)); if (!Object.hasOwn(SONGS, s.song)) s.song = Object.keys(SONGS)[0];
  if (!Object.hasOwn(CIRCUITS, s.track)) s.track = 'stadium'; s.records ??= {};
  for (const g of MATH.map(of)) if (!g.levels[s[g.keep]?.[0]]) s[g.keep] = [0, 0];
  return s;
}
const levelOf = (g, s) => s[g.keep || 'levels'] ?? s.levels; // the math levels are kept apart from the dance levels
const levelNow = (g, s, i, solo) => (levelOf(g, s)[i] === g.alonely && !solo ? 3 : levelOf(g, s)[i]);
/** The window with one Mok: the chosen one, or the one that is pointed at. */
const shows = id => `<img src="${ui.thumbs()[id] || ''}" alt=""><div><b>${MOKI[id].name}</b><span>${typesOf(MOKI[id]).map(ui.elChip).join(' ')}</span></div>`;
const levelBar = (g, s, i, solo = false) => `<div class="seg" role="group" aria-label="${t('Difficulty')}">${g.levels.map((l, k) => (k === g.alonely && !solo ? '' : `<button data-level="${i},${k}" aria-pressed="${levelNow(g, s, i, solo) === k}">${t(l)}</button>`)).join('')}</div>`;
export const leaveSetup = () => { game = null; picking = false; if (arcade) { ui.save.party.cids[0] = arcade.old; arcade = null; ui.store(); } };
/** Games with songs or circuits ask for one first. */
function pickOrPlay(g, s) { if (g.songs || g.tracks) { sfx.tap(); picking = true; drawPick(); scrollTo(0, 0); } else { sfx.count(true); play(g, s); } }
function drawPick() {
  const s = choices(), g = cupOpen && cup ? of(cup.games[cup.at]) : game, back = () => { picking = false; drawGames(); scrollTo(0, 0); }, start = () => { sfx.count(true); picking = false; play(g, s, { again: known }); };
  if (g.tracks) return trackPage({ track: s.track, back, start, chosen: id => { s.track = id; ui.store(); } });
  songPage({ song: s.song, records: s.records, back, start, chosen: id => { s.song = id; ui.store(); }, level: (i, k) => { levelOf(g, s)[i] = k; ui.store(); }, levels: [0, 1].filter(i => !(i && s.alone)).map(i => ({ who: s.alone ? t('You') : t('Player {0}', i + 1), color: COLORS[i], bar: levelBar(g, s, i), level: levelNow(g, s, i) })) });
}
function drawSetup() {
  const g = game, s = choices(), all = ui.visible().sort((a, b) => MOKI[a].name.localeCompare(MOKI[b].name, 'pl')), touch = matchMedia('(hover: none)').matches;
  const pal = g.one ? null : online.friend(); if (pal) { s.cids[1] = pal.cid; s.alone = s.solo = false; } // the friend on the other device is player 2
  const solo = !!g.solo && (s.solo || !!g.one), one = s.alone || solo;
  const keys = i => { const act = g.pad !== 'arrows'; return touch || g.pad === 'none' ? '' : one ? `${inWords(0, act)} ${t('or')} ${inWords(1, act)}` : inWords(i, act); };
  const byLot = i => g.cup && i && s.alone; // in the cup the computer's Mok is drawn by lot
  const side = i => byLot(i) ? `<section class="panel side" style="--c:${COLORS[i]}"><header><h3>${t('Computer')}</h3></header><div class="mine" data-mine="${i}"><i class="lot" aria-hidden="true">🎲</i><div><b>?</b><span>${t('The computer gets a Mok by lot.')}</span></div></div></section>` : `<section class="panel side" style="--c:${COLORS[i]}"><header><h3>${i && s.alone ? t('Computer') : one ? t('You') : t('Player {0}', i + 1)}</h3>${i && s.alone ? '' : `<b class="keys">${keys(i)}</b>`}</header>
    <div class="mine" data-mine="${i}">${shows(s.cids[i])}</div>
    ${arcade && !i ? `<p class="dim">${t('Your Mok from Safari, the one walking with you.')}</p>` : ''}
    ${arcade && !i ? '' : `<div class="faces" role="group" aria-label="${t('Choose a Mok')}">${(pal && i ? [] : all).map(id => `<button data-face="${i},${id}" aria-pressed="${s.cids[i] === id}" aria-label="${MOKI[id].name}" title="${MOKI[id].name}"><img src="${ui.thumbs()[id] || ''}" alt=""></button>`).join('')}</div>`}
    ${g.levels && !(i && s.alone) ? levelBar(g, s, i, solo) : ''}</section>`;
  page.innerHTML = `<div class="setup"><header><button class="btn" id="all">← ${arcade ? t('Arcade') : t('Games')}</button><h2>${t(g.name)}</h2></header><p>${t(g.how)}${g.best > 1 ? ' ' + t('Whoever wins {0} rounds first wins.', Math.ceil(g.best / 2)) : ''}</p>
    ${pal ? `<p>${t('Your friend plays on the other device.')}</p>` : g.one ? '' : `<div class="seg" role="group" aria-label="${t('Players')}">${g.solo ? `<button data-alone="2" aria-pressed="${solo}">${t('One player')}</button>` : ''}<button data-alone="0" aria-pressed="${!one}">${t('Two players')}</button><button data-alone="1" aria-pressed="${s.alone && !solo}">${g.coop ? t('With the computer') : t('Against the computer')}</button></div>`}
    ${g.cup ? `<div class="seg" role="group" aria-label="${t('How many games')}">${[3, 5, 7].map(n => `<button data-long="${n}" aria-pressed="${s.long === n}">${t('{0} games', n)}</button>`).join('')}</div>` : ''}
    <div class="sides">${side(0)}${solo ? '' : side(1)}</div>
    <button class="btn main" id="begin">${g.songs ? t('Choose a song') : g.tracks ? t('Choose a circuit') : t('Start')}</button></div>`;
  const each = (k, f) => page.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { sfx.tap(); f(b.dataset[k]); ui.store(); const y = scrollY; drawSetup(); scrollTo(0, y); $(`[data-${k}="${b.dataset[k]}"]`)?.focus({ preventScroll: true }); }; });
  each('alone', v => { if (g.solo) s.solo = v === '2'; if (v !== '2') s.alone = v === '1'; }); each('song', v => { s.song = v; }); each('track', v => { s.track = v; }); each('long', v => { s.long = +v; });
  each('level', v => { const [i, k] = v.split(',').map(Number); levelOf(g, s)[i] = k; });
  each('face', v => { const [i, id] = v.split(','); s.cids[i] = id; sfx.cry(id); });
  page.querySelectorAll('.side:has(.faces)').forEach(side => { // pointing at a Mok, or walking there with the keys, shows it large; leaving brings back the chosen one
    const box = $('.mine', side), i = +box.dataset.mine; let seen = s.cids[i]; const look = id => { if (id === seen) return; seen = id; box.innerHTML = shows(id); box.classList.toggle('peek', id !== s.cids[i]); };
    side.querySelectorAll('[data-face]').forEach(b => { const id = b.dataset.face.split(',')[1]; b.onpointerenter = e => { if (e.pointerType !== 'touch') look(id); }; b.onfocus = () => look(id); });
    $('.faces', side).onpointerleave = $('.faces', side).onfocusout = () => look(s.cids[i]);
  });
  $('#all').onclick = () => { sfx.tap(); game = null; drawGames(); };
  $('#begin').onclick = () => { if (g.cup) { sfx.count(true); const foes = all.filter(id => id !== s.cids[0]); cup = { games: draw(s.long), at: 0, wins: [0, 0], log: [], foe: s.alone ? foes[Math.floor(Math.random() * foes.length)] ?? s.cids[0] : null }; cupOpen = true; game = null; drawCup(); scrollTo(0, 0); } else pickOrPlay(g, s); };
}

// ---------- playing ----------
export async function play(g, s, extra = {}) {
  match?.close(); const solo = !!g.solo && (!!g.one || !!s.solo && !(cupOpen && cup)), pal = solo ? null : online.friend(), cpu = extra.cpu || [false, !pal && (s.alone || solo)];
  let mod; try { mod = await import(`./${g.id}.js`); } catch (e) { console.error(e); ui.toast(t('This game could not be loaded.')); return; }
  await preload(s.cids);
  if (pal) s.cids[1] = pal.cid;
  ui.full(); match = new Match(g, s, cpu, mod.default, { ...extra, solo, remote: !!pal }); await match.run();
}

class Match {
  constructor(g, s, cpu, Game, extra) {
    Object.assign(this, { g, s, cpu, extra, wins: [0, 0], open: true, inCup: cupOpen && !!cup });
    const names = this.names = cpu.map((c, i) => (c && i ? t('Computer') : s.alone || extra.solo ? t('You') : t('Player {0}', i + 1)));
    const plate = i => `<div class="who p${i}" style="--c:${COLORS[i]}"><img src="${ui.thumbs()[s.cids[i]] || ''}" alt=""><div><b>${MOKI[s.cids[i]].name}</b><span>${names[i]}</span></div><strong class="pts num"></strong><i class="pips">${g.best > 1 ? '<u></u>'.repeat(Math.ceil(g.best / 2)) : ''}</i></div>`;
    screen.innerHTML = `<div class="game g-${g.id}"><div class="hud">${plate(0)}<div class="clock num" hidden></div>${extra.solo ? '' : plate(1)}</div><div class="over"></div><div class="tools"><button id="snd">${ui.soundWord()}</button><button id="quit">${t('Leave')}</button></div><div class="banner" aria-live="assertive"></div></div>`;
    this.box = $('.game', screen); this.pts = [...screen.querySelectorAll('.pts')]; this.clock = $('.clock', screen);
    // two players on one phone sit around it: at the west and east end ('we'), side by side ('side') or at the north and south end ('ns')
    const alone = s.alone || extra.solo || extra.remote, seat = !alone && phone() ? g.seat || 'we' : '';
    if (seat) this.box.classList.add('duo', `seat-${seat}`);
    this.input = new Input(this.box, { seat, brake: g.id === 'kart' ? t('Brake') : '', alone: s.alone || extra.solo, remote: extra.remote, pad: g.pad, act: g.act ? t(g.act) : '', onPress: (i, name, time) => this.world?.press?.(i, name, time) });
    this.world = new Game(ui.stage, { arena: g.tracks || g.own ? null : g.songs ? SONGS[s.song].arena : g.arena, cids: s.cids, cpu, input: this.input, hud: this, song: s.song, levels: [0, 1].map(i => levelNow(g, s, i, extra.solo)), names, pool: ui.visible(), thumbs: ui.thumbs(), track: s.track, box: this.box, over: $('.over', screen), prefs: s, store: ui.store, ...extra });
    this.world.seat = seat; if (seat === 'side') this.world.strip = Math.round(Math.min(130, innerHeight * 0.32));
    ui.stage.startGame(this.world); wantUpright(seat === 'ns');
    if (extra.remote) online.matchStarted(g, this.input);
    $('#snd', screen).onclick = () => { this.hold(); ui.askSound(screen, () => this.go()); }; $('#quit', screen).onclick = () => this.askLeave();
    this.esc = e => { if (e.key === 'Escape' && !$('dialog[open]')) this.askLeave(); }; addEventListener('keydown', this.esc);
    navigator.wakeLock?.request('screen').then(w => { this.open ? this.wake = w : w.release(); }).catch(() => {});
    if (!g.songs) { menuMusic(null); rotateMusic(ARENA_SONGS, g.tracks ? s.track || 'stadium' : g.arena); } else menuMusic(null);
  }
  hold() { this.world.paused = true; this.world.onPause?.(true); }
  go() { if (this.open) { this.world.paused = false; this.world.onPause?.(false); } }
  points(i, v) { if (this.pts[i] && this.pts[i].textContent !== String(v)) this.pts[i].textContent = v; }
  time(sec) { this.clock.hidden = sec === null; if (sec !== null) { const s = Math.max(0, Math.ceil(sec)); if (this.clock.textContent !== String(s)) { this.clock.textContent = s; this.clock.classList.toggle('few', s <= 5); if (s <= 5 && s && this.world.live) sfx.count(false); } } }
  banner(html, extra = '', end = false) { const b = $('.banner', this.box); if (!b) return; b.classList.toggle('end', end); b.innerHTML = html ? `<strong>${html}</strong>${extra}` : ''; }
  /** A short word that flies up over a place in the world. */
  pop(pos, text, cls = '') {
    const w = this.world, v = pos.clone().project(w.cam), e = document.createElement('div');
    e.className = `pop ${cls}`; e.style.left = (v.x + 1) / 2 * innerWidth + 'px'; e.style.top = (1 - v.y) / 2 * (innerHeight - (w.strip || 0)) + 'px'; e.textContent = text; this.box.append(e); setTimeout(() => e.remove(), 1200);
  }
  async wait(ms) { const n = this.world.o.rate || 1; let left = ms / n; while (left > 0 && this.open) { await pause(Math.min(50, left)); if (!this.world.paused) left -= 50; } return this.open; }

  async run() {
    const { g, s, world, wins, cpu, names, extra } = this, need = Math.ceil(g.best / 2);
    if (!extra.again && !cpu.every(Boolean)) { world.setup(1); await showRules(screen, g, { cids: s.cids, cpu, names, thumbs: ui.thumbs(), alone: s.alone || extra.remote, solo: extra.solo, typing: !!world.typing }); if (!this.open) return; }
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
    const title = this.world.title?.() || (g.coop ? (won ? t('You did it together!') : t('Not this time!')) : winner < 0 ? t('Draw!') : s.alone ? (winner ? t('The computer wins!') : t('You win!')) : t('{0} wins!', names[winner]));
    const text = this.world.summary?.(winner) ?? (g.coop ? '' : winner < 0 ? t('Nobody was better today.') : t('{0} is the champion.', MOKI[s.cids[winner]].name));
    const other = () => { sfx.tap(); picking = known = true; this.leave(); }, park = () => { sfx.tap(); game = null; this.leave(); }, change = () => { sfx.tap(); this.leave(); }, more = () => { sfx.count(true); play(g, s, { again: true }); };
    if (this.world.results) return this.window(winner, title, { other, park, change, more });
    if (this.inCup) { cupResult(winner); this.banner(title, `<p>${text}</p><div class="acts"><button class="btn main" id="on">${t('Go on')}</button></div>`, true); $('#on', this.box).onclick = () => { sfx.tap(); this.leave(); }; $('#on', this.box).focus({ preventScroll: true }); return; }
    this.banner(title, `<p>${text}</p><div class="acts"><button class="btn main" id="again">${t('Play again')}</button>${g.tracks ? `<button class="btn" id="pick">${t('Another circuit')}</button>` : ''}<button class="btn" id="other">${t('Change')}</button><button class="btn" id="games">${arcade ? t('Arcade') : t('All games')}</button></div>`, true);
    $('#again', this.box).onclick = more; $('#other', this.box).onclick = change; $('#games', this.box).onclick = park; if (g.tracks) $('#pick', this.box).onclick = other;
    $('#again', this.box).focus({ preventScroll: true });
  }
  /** The window with the results of both players (Dance-Off). */
  window(winner, title, { other, park, change, more }) {
    const { g, s, names, cpu } = this, list = this.world.results(), best = (s.records ??= {})[s.song] ??= {}, sides = list.map((r, i) => { const record = !cpu[i] && r.points > (best[r.level] || 0); if (record) best[r.level] = r.points; return { ...r, record, name: names[i], mok: MOKI[s.cids[i]].name, thumb: ui.thumbs()[s.cids[i]] || '', level: t(g.levels[r.level]) }; }); ui.store();
    if (this.inCup) cupResult(winner); this.banner('');
    showResults(screen, { title, song: songName(s.song), winner, sides, esc: change, buttons: this.inCup ? [{ id: 'on', text: t('Go on'), main: true, go: change }] : [{ id: 'again', text: t('Play again'), main: true, go: more }, { id: 'pick', text: t('Another song'), go: other }, { id: 'other', text: t('Change'), go: change }, { id: 'games', text: arcade ? t('Arcade') : t('All games'), go: park }] });
  }
  askLeave() {
    this.hold(); ui.dialog(screen, `<h2>${t('Stop playing?')}</h2><div class="acts"><button class="btn main">${t('Keep playing')}</button><button class="btn" id="yes">${t('Leave')}</button></div>`, d => {
      let out = false; $('#yes', d).onclick = () => { out = true; }; d.addEventListener('close', () => (out ? this.leave() : this.go()));
    });
  }
  leave() { this.close(); match = null; ui.leave(); }
  close() { wantUpright(false); online.matchEnded(); this.open = false; this.stop?.(); removeEventListener('keydown', this.esc); this.input.close(); this.wake?.release().catch(() => {}); stopMusic(); ui.stage.hide(); screen.innerHTML = ''; }
}
