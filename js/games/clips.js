// Short silent clips of the games: while the mouse rests on a game (or it is chosen with the keyboard), its picture turns into a clip.
// Only one clip exists at a time, and it is loaded only when it is wanted. Touch screens have no hovering, so they keep the pictures.
const WAIT = 160, loaded = new Map(); // id -> promise of the clip's address; WAIT: passing over a game loads nothing
const load = id => { if (!loaded.has(id)) loaded.set(id, fetch(`img/clips/${id}.mp4`).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }).then(b => URL.createObjectURL(b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' }))).catch(() => { loaded.delete(id); return null; })); return loaded.get(id); };
let now = null; // { button, video }
function stop(button) { if (!now || (button && now.button !== button)) return; const { video } = now; now = null; if (!video) return; video.classList.remove('on'); setTimeout(() => { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); }, 260); }
async function start(button, id) {
  if (now?.button === button || matchMedia('(prefers-reduced-motion: reduce)').matches) return; stop(); const mine = now = { button };
  await new Promise(ok => setTimeout(ok, WAIT)); const src = now === mine && await load(id); if (!src || now !== mine) { if (now === mine) now = null; return; } if (!button.isConnected) { now = null; return; }
  const img = button.querySelector('img'), v = mine.video = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, disablePictureInPicture: true, src }); v.className = 'clip'; v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.style.height = img.offsetHeight + 'px'; v.onplaying = () => { if (now === mine) v.classList.add('on'); };
  img.after(v); v.play().catch(() => stop(button));
}
/** Gives a button with a picture its clip. */
export function clipOn(button, id) {
  button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') start(button, id); }); button.addEventListener('pointerleave', () => stop(button));
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) start(button, id); }); button.addEventListener('blur', () => stop(button));
}
