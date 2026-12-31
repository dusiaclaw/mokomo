// Minigames on two devices. The host's device runs the game, exactly as for two players on one keyboard. The friend's device gets its picture and sound
// (WebRTC, straight from device to device) and the words and buttons lying over it, and sends back what the friend presses. So every game works, with no rules of its own for the net.
// Messages, friend to host: hello, mok, held, press, tap, pong. Host to friend: welcome, no, ping, game, ui, off. Both ways: rtc, part, bye.
import { hostRoom, joinRoom, normalizeCode } from '../net/peer.js';
import { Input } from './input.js';
import { audioTap, sfx, menuMusic } from '../audio.js';
import { shareAddress } from '../app.js';
import { CHANGES } from '../changelog.js';
import { MOKI } from '../data.js';
import { t } from '../i18n.js';

const VERSION = CHANGES[0][0], ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const $ = (q, el = document) => el.querySelector(q), screen = $('#battle');
let ui, net = null, want = '', error = '';

/** o: { stage, thumbs(), toast, redraw(), full(), leave(), mine() (the chosen Mok), match() } */
export function initOnline(helpers) { ui = helpers; }
/** The friend who has joined this device's room, or null. */
export const friend = () => (net?.role === 'host' && net.ready ? { cid: net.cid, input: net.input } : null);
export const guest = () => net?.role === 'guest' && net.ready;
export const connected = () => !!net?.ready;
export const invite = code => { want = normalizeCode(code); };

// ---------- connecting ----------
export function leave(why = '') {
  const n = net; net = null; error = why; if (!n) return;
  clearInterval(n.mirror); clearInterval(n.pinger); endView(n);
  if (ui.stage.after === n.draw) ui.stage.after = null;
  n.sound?.stop(); try { n.pc?.close(); n.room?.destroy(); n.link?.close(); } catch { /* already closed */ }
}
const lost = () => { const playing = net?.role === 'host' && ui.match(); leave('The connection was lost. Open or join a room again.'); if (playing) ui.leave(); else ui.redraw(); ui.toast(t('The connection was lost. Open or join a room again.')); };

function send(msg) {
  const s = JSON.stringify(msg), L = net?.link; if (!L) return;
  if (s.length < 30000) return L.send(msg);
  for (let i = 0, of = Math.ceil(s.length / 30000); i < of; i++) L.send({ t: 'part', i, of, s: s.slice(i * 30000, (i + 1) * 30000) });
}
function wire(n, link, hears) {
  n.link = link; let parts = [];
  link.onmessage = m => {
    if (net !== n || !m || typeof m !== 'object') return;
    if (m.t === 'part') { parts[m.i] = m.s; if (m.i !== m.of - 1) return; m = JSON.parse(parts.join('')); parts = []; }
    hears(n, m);
  };
  link.onclose = () => net === n && lost();
}

export function host() {
  leave(); const n = net = { role: 'host', code: '', ready: false, lag: 60, input: null };
  n.room = hostRoom({
    maxGuests: 1,
    onCode: code => { if (net === n) { n.code = code; ui.redraw(); } },
    onError: msg => { if (net === n && !n.ready) { leave(msg); ui.redraw(); } },
    onLink: link => { if (net !== n || n.link) return link.close(); wire(n, link, hostHears); },
  });
  ui.redraw();
}
export function join(code) {
  leave(); want = code; const n = net = { role: 'guest', code, ready: false };
  n.room = joinRoom(code, {
    onError: msg => { if (net === n) { leave(msg); ui.redraw(); } },
    onLink: link => { if (net !== n) return link.close(); wire(n, link, guestHears); send({ t: 'hello', v: VERSION, cid: ui.mine() }); },
  });
  ui.redraw();
}

// ---------- the host ----------
const known = cid => (Object.hasOwn(MOKI, cid) ? cid : Object.keys(MOKI)[0]);
function hostHears(n, m) {
  if (m.t === 'hello' && !n.ready) {
    if (m.v !== VERSION) { send({ t: 'no', why: 'The two devices have different versions of Mokomo. Reload the page on both.' }); setTimeout(() => net === n && host(), 400); return; }
    n.ready = true; n.cid = known(m.cid); n.room.stopListening(); send({ t: 'welcome' }); stream(n); sfx.up(); ui.redraw();
    n.pinger = setInterval(() => send({ t: 'ping', a: performance.now() }), 2000);
  } else if (m.t === 'mok') { n.cid = known(m.cid); if (!ui.match()) ui.redraw(); }
  else if (m.t === 'rtc') signal(n, m);
  else if (m.t === 'pong') n.lag = Math.min(150, (performance.now() - m.a) / 2 + 30);
  else if (m.t === 'press') n.input?.press(1, String(m.name), 'net-' + m.name, performance.now() - n.lag);
  else if (m.t === 'held' && n.input) {
    const h = n.input.held[1]; for (const id of [...h.keys()]) if (String(id).startsWith('net-') && !m.names.includes(h.get(id))) h.delete(id);
    n.input.stick[1] = m.stick && { x: Number(m.stick.x) || 0, y: Number(m.stick.y) || 0 };
  } else if (m.t === 'tap') buttons(screen)[m.i]?.click();
  else if (m.t === 'bye') lost();
}
const buttons = el => [...el.querySelectorAll('button')].filter(b => !b.closest('.pads'));

/** The picture (the 3D game, with the canvases over it drawn in) and the sound, on their way to the friend. */
function stream(n) {
  const out = document.createElement('canvas'), g = out.getContext('2d', { alpha: false }), src = ui.stage.r.domElement;
  n.draw = () => {
    const k = Math.min(1, 1920 / src.width), w = Math.round(src.width * k / 2) * 2, h = Math.round(src.height * k / 2) * 2; if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
    g.drawImage(src, 0, 0, w, h);
    for (const c of screen.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(); if (r.width && c.width) g.drawImage(c, r.left / innerWidth * w, r.top / innerHeight * h, r.width / innerWidth * w, r.height / innerHeight * h); }
  };
  ui.stage.after = n.draw;
  const media = out.captureStream(60), video = media.getVideoTracks()[0]; video.contentHint = 'motion';
  n.sound = audioTap(); if (n.sound) media.addTrack(n.sound.stream.getAudioTracks()[0]);
  const pc = peer(n);
  for (const track of media.getTracks()) {
    const sender = pc.addTrack(track, media); if (track.kind !== 'video') continue;
    const p = sender.getParameters(); p.encodings = p.encodings?.length ? p.encodings : [{}]; p.encodings[0].maxBitrate = 16_000_000; sender.setParameters(p).catch(() => {});
  }
  pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => send({ t: 'rtc', sdp: pc.localDescription.toJSON() })).catch(e => console.error(e));
  let last = '';
  n.mirror = setInterval(() => {
    if (!screen.childElementCount) { if (last) { last = ''; send({ t: 'off' }); } return; }
    const copy = screen.cloneNode(true); copy.querySelectorAll('.pads').forEach(e => e.remove());
    let html = copy.innerHTML; for (const [id, url] of Object.entries(ui.thumbs())) html = html.split(url).join('mok:' + id); // the friend has these pictures already
    const msg = { t: 'ui', html, w: innerWidth, h: innerHeight }, s = JSON.stringify(msg); if (s !== last) { last = s; send(msg); }
  }, 50);
}

/** A match begins on the host: tell the friend which buttons it needs. */
export function matchStarted(g, input) { if (!friend()) return; net.input = input; net.game = { t: 'game', pad: g.pad || 'stick', act: g.act ? t(g.act) : '' }; send(net.game); }
export function matchEnded() { if (net?.role === 'host') net.input = null; }

// ---------- the WebRTC connection for picture and sound ----------
function peer(n) {
  const pc = n.pc = new RTCPeerConnection({ iceServers: ICE });
  pc.onicecandidate = e => { if (e.candidate && net === n) send({ t: 'rtc', ice: e.candidate.toJSON() }); };
  return pc;
}
function signal(n, m) { // one after the other: a candidate must not overtake the description
  n.chain = (n.chain || Promise.resolve()).then(async () => {
    const pc = n.pc || peer(n);
    if (m.ice) return pc.addIceCandidate(m.ice);
    await pc.setRemoteDescription(m.sdp);
    if (m.sdp.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); send({ t: 'rtc', sdp: pc.localDescription.toJSON() }); }
  }).catch(e => console.error(e));
}

// ---------- the friend's device ----------
function guestHears(n, m) {
  if (m.t === 'welcome') { n.ready = true; menuMusic(null); sfx.up(); ui.redraw(); }
  else if (m.t === 'rtc') { if (!n.pc) peer(n).ontrack = e => { n.media = e.streams[0]; play(n); }; signal(n, m); }
  else if (m.t === 'ping') send({ t: 'pong', a: m.a });
  else if (m.t === 'game') { n.game = m; if (n.view) controls(n); }
  else if (m.t === 'ui') show(n, m);
  else if (m.t === 'off') { if (n.view) { endView(n); ui.leave(); } }
  else if (m.t === 'no') { leave(String(m.why).slice(0, 120)); ui.redraw(); }
  else if (m.t === 'busy') { leave('That room is already full.'); ui.redraw(); }
  else if (m.t === 'bye') lost();
}
function play(n) {
  const v = n.view && $('video', n.view); if (!v || !n.media) return;
  if (v.srcObject !== n.media) v.srcObject = n.media;
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); addEventListener('pointerdown', () => { v.muted = false; }, { once: true }); });
}
function show(n, m) {
  if (!n.view) {
    ui.full(); screen.innerHTML = '<div class="remote"><div class="frame"><video playsinline autoplay></video><div class="mirror"></div></div></div>'; n.view = $('.remote', screen);
    $('.mirror', n.view).onclick = e => { const b = e.target.closest('button'); e.preventDefault(); if (b) send({ t: 'tap', i: buttons($('.mirror', n.view)).indexOf(b) }); };
    n.fit = () => { const f = $('.frame', n.view), k = Math.min(innerWidth / n.w, innerHeight / n.h); f.style.cssText = `width:${n.w}px;height:${n.h}px;transform:translate(${(innerWidth - n.w * k) / 2}px,${(innerHeight - n.h * k) / 2}px) scale(${k})`; };
    addEventListener('resize', n.fit); controls(n); play(n);
  }
  n.w = Math.max(200, Number(m.w) || 800); n.h = Math.max(200, Number(m.h) || 450); n.fit();
  const thumbs = ui.thumbs(), box = $('.mirror', n.view);
  box.innerHTML = m.html.replace(/mok:([a-z]+)/g, (all, id) => thumbs[id] || all);
  box.querySelectorAll('script,iframe').forEach(e => e.remove()); box.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => { if (a.name.startsWith('on')) e.removeAttribute(a.name); }));
}
/** The friend's own keys and touch buttons: what is pressed goes to the host. */
function controls(n) {
  if (!n.game) return;
  n.input?.close(); cancelAnimationFrame(n.raf); let last = '';
  n.input = new Input(n.view, { alone: true, pad: n.game.pad, act: n.game.act, onPress: (i, name) => send({ t: 'press', name }) });
  const tell = () => { n.raf = requestAnimationFrame(tell); const held = { t: 'held', names: [...new Set(n.input.held[0].values())], stick: n.input.stick[0] }, s = JSON.stringify(held); if (s !== last) { last = s; send(held); } };
  tell();
}
function endView(n) { if (!n.view) return; cancelAnimationFrame(n.raf); n.input?.close(); n.input = null; removeEventListener('resize', n.fit); n.view = null; screen.innerHTML = ''; }

// ---------- on the Games page ----------
const share = async () => {
  const url = new URL(shareAddress()); url.hash = ''; url.search = ''; url.searchParams.set('play', net.code);
  try { if (navigator.share) await navigator.share({ title: 'Mokomo', text: t('Play with me in Mokomo! Room {0}', net.code), url: url.href }); else { await navigator.clipboard.writeText(url.href); ui.toast(t('Link copied')); } } catch (e) { if (e.name !== 'AbortError') ui.toast(url.href); }
};
/** The window "Play on two devices" at the top of the Games page. */
export function panel(el) {
  const n = net;
  el.className = 'panel friend';
  el.innerHTML = `<h3>${t('Play on two devices')}</h3>` + (!n ? `<p class="dim">${t('One of you hosts, the other joins with the code. Then play the games together.')}</p>${error ? `<p class="bad" role="alert">${t(error)}</p>` : ''}
      <div class="acts"><button class="btn main" id="fhost">${t('Host a game')}</button><form id="fjoin"><input id="fcode" maxlength="4" placeholder="${t('CODE')}" value="${want}" autocomplete="off" autocapitalize="characters" aria-label="${t('Room code')}"><button class="btn">${t('Join')}</button></form></div>`
    : n.role === 'guest' ? `<p>${t('Joining room {0}…', n.code)}</p><div class="acts"><button class="btn" id="fleave">${t('Cancel')}</button></div>`
    : n.ready ? `<p>${t('Your friend is here, playing with {0}. Choose a game!', MOKI[n.cid].name)}</p><div class="acts"><button class="btn" id="fleave">${t('Leave')}</button></div>`
    : `<p>${n.code ? t('Tell your friend this code:') : t('Opening a room…')}</p>${n.code ? `<strong class="code">${n.code}</strong>` : ''}<div class="acts">${n.code ? `<button class="btn main" id="fshare">${t('Send a link')}</button>` : ''}<button class="btn" id="fleave">${t('Cancel')}</button></div>`);
  const on = (q, f) => { const b = $(q, el); if (b) b.onclick = () => { sfx.tap(); f(); }; };
  on('#fhost', host); on('#fshare', share); on('#fleave', () => { leave(); ui.redraw(); });
  const form = $('#fjoin', el); if (form) form.onsubmit = e => { e.preventDefault(); const code = normalizeCode($('#fcode', el).value); if (code.length === 4) join(code); else { error = 'A room code has 4 characters.'; want = code; sfx.no(); ui.redraw(); } };
}
/** What the friend sees between games: the host chooses, the friend picks a Mok. */
export function guestPage(page, ids, numberText) {
  const mine = ui.mine(), thumbs = ui.thumbs();
  page.innerHTML = `<div class="setup guest"><header><h2>${t('Your friend chooses the game')}</h2><button class="btn" id="fleave">${t('Leave')}</button></header><p>${t('You play with {0}. Pick another one if you like.', MOKI[mine].name)}</p>
    <div class="faces" role="group" aria-label="${t('Choose a Mok')}">${ids.map(id => `<button data-friendmok="${id}" aria-pressed="${id === mine}" aria-label="${numberText(id)} ${MOKI[id].name}" title="${MOKI[id].name}"><img src="${thumbs[id] || ''}" alt=""></button>`).join('')}</div></div>`;
  $('#fleave', page).onclick = () => { sfx.tap(); leave(); ui.redraw(); };
  page.querySelectorAll('[data-friendmok]').forEach(b => { b.onclick = () => { ui.choose(b.dataset.friendmok); sfx.cry(b.dataset.friendmok); send({ t: 'mok', cid: b.dataset.friendmok }); guestPage(page, ids, numberText); }; });
}
