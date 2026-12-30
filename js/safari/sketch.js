// The magic sketchbook: the player follows the outline of a wild Mok with the mouse or a finger. How well it fits decides how likely the Mok is to stay.
import { t } from '../i18n.js';
import { sfx } from '../audio.js';
import { likeness } from './rules.js';

const W = 88, H = 72; // the picture is made small and soft first, so that the outline is easy to follow
/** The outline of a picture with a clear background, as [x, y] points from 0 to 1 in a W by H frame. */
export async function outline(src) {
  const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.filter = 'blur(1.6px)'; g.drawImage(img, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data;
  const raw = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3] / 255), soft = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = 1 / (1 + i * i + j * j); s += raw(x + i, y + j) * k; n += k; } soft[y * W + x] = s / n; }
  // The biggest piece only
  const on = i => soft[i] > 0.42, seen = new Uint8Array(W * H); let best = []; for (let i = 0; i < W * H; i++) { if (seen[i] || !on(i)) continue; const part = [i]; seen[i] = 1; for (let q = 0; q < part.length; q++) { const p = part[q], x = p % W; for (const n of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < W * H && !seen[n] && on(n)) { seen[n] = 1; part.push(n); } } if (part.length > best.length) best = part; }
  const mine = new Uint8Array(W * H); best.forEach(i => { mine[i] = 1; }); const is = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mine[y * W + x] === 1;
  // Around the edge, always with the Mok on the right hand
  let start = Math.min(...best), x = start % W, y = Math.floor(start / W), dir = 0; const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], pts = [], x0 = x, y0 = y; let n = 0;
  do { pts.push([x, y]); const left = [[0, -1], [0, 0], [-1, 0], [-1, -1]][dir], right = [[0, 0], [-1, 0], [-1, -1], [0, -1]][dir]; if (is(x + left[0], y + left[1])) dir = (dir + 3) % 4; else if (!is(x + right[0], y + right[1])) dir = (dir + 1) % 4; x += DX[dir]; y += DY[dir]; } while ((x !== x0 || y !== y0) && ++n < 4000);
  const many = pts.length, smooth = pts.map((_, i) => { let a = 0, b = 0; for (let k = -4; k <= 4; k++) { const p = pts[(i + k + many) % many]; a += p[0]; b += p[1]; } return [a / 9 / W, b / 9 / H]; }), step = Math.max(1, many / 110); return Array.from({ length: Math.min(110, many) }, (_, i) => smooth[Math.floor(i * step) % many]);
}

/** Shows the page inside `box`; room(element) is called whenever its size changes, so that the arena can stay in view. Resolves with 0 to 1 (how good the drawing is), or null when the player closes the book. keep(strokes) gets the drawn lines, as points from 0 to 1 in the picture. */
export async function draw(box, { name, src, seconds = 14, room, keep }) {
  const raw = await outline(src), px = raw.map(p => [p[0] * 220, p[1] * 180]), lo = [0, 1].map(k => Math.min(...px.map(p => p[k]))), hi = [0, 1].map(k => Math.max(...px.map(p => p[k]))), size = Math.max(hi[0] - lo[0], (hi[1] - lo[1]) * 1.25, 30), line = px.map(p => [(p[0] - lo[0]) / size, (p[1] - lo[1]) / size]); // from here on the Mok is 1 wide or 0.8 high, so small and big ones are equally hard
  const wide = Math.max(hi[0] - lo[0], (hi[1] - lo[1]) * 1.15) * 1.16, high = (hi[1] - lo[1]) * 1.16, view = [(lo[0] + hi[0] - wide) / 2, (lo[1] + hi[1] - high) / 2, wide, high], path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${(p[0] * size + lo[0]).toFixed(2)} ${(p[1] * size + lo[1]).toFixed(2)}`).join('');
  const d = document.createElement('dialog'); d.className = 'sketch'; d.setAttribute('aria-labelledby', 'sketchname');
  d.innerHTML = `<div class="paper"><header><h2 id="sketchname">${t('Draw around {0}!', name)}</h2><button class="shut" id="shut" aria-label="${t('Close the book')}" title="${t('Close the book')}">✕</button></header><div class="time"><i></i></div>
    <div class="leaf"><svg viewBox="${view.map(v => v.toFixed(1)).join(' ')}" style="--w:${(size / 180).toFixed(3)}" role="img" aria-label="${name}"><image href="${src}" width="220" height="180" class="ghost"/><path class="guide" d="${path(line)}Z"/><path class="mine" d=""/></svg><p class="hint">${t('Follow the dotted line with the mouse or a finger.')}</p></div>
    <footer><button class="btn" id="over">${t('Start again')}</button><button class="btn" id="quick">${t('Quick sketch')}</button><button class="btn main" id="ready" disabled>${t('Done!')}</button></footer></div>`;
  box.append(d); d.showModal(); const ro = room && new ResizeObserver(() => d.open && room(d)); ro?.observe(d);
  return new Promise(done => {
    const svg = d.querySelector('svg'), mine = d.querySelector('.mine'), bar = d.querySelector('.time i'), ready = d.querySelector('#ready'), strokes = []; let on = null, left = seconds, begun = false, last = performance.now(), over = false;
    const pts = () => { const out = []; for (const s of strokes) for (let i = 0; i < s.length; i++) { out.push(s[i]); if (i) { const [a, b] = [s[i - 1], s[i]], n = Math.floor(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.02); for (let k = 1; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } } return out; };
    const show = () => { mine.setAttribute('d', strokes.map(path).join('')); ready.disabled = pts().length < 8; };
    const end = v => { if (over) return; over = true; svg.onpointerdown = null; if (v === null) { d.close(); return; } d.classList.add('finished'); const say = v > 0.8 ? t('Wonderful!') : v > 0.55 ? t('Well drawn!') : v > 0.25 ? t('Not bad!') : t('Hm, almost!'); d.querySelector('.hint').innerHTML = `<b>${say}</b> ${'★'.repeat(Math.max(1, Math.round(v * 3)))}`; v > 0.55 ? sfx.up() : sfx.tap(); result = v; setTimeout(() => d.close(), 1300); }; let result = null;
    const spot = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [(p.x - lo[0]) / size, (p.y - lo[1]) / size]; };
    svg.onpointerdown = e => { if (on !== null || e.button) return; e.preventDefault(); begun = true; on = e.pointerId; svg.setPointerCapture(on); strokes.push([spot(e)]); show(); };
    svg.onpointermove = e => { if (e.pointerId !== on) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(q), s = strokes.at(-1), l = s.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.008) s.push(p); } show(); };
    svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId === on) on = null; };
    ready.onclick = () => end(likeness(line, pts())); d.querySelector('#over').onclick = () => { strokes.length = 0; show(); sfx.tap(); }; d.querySelector('#shut').onclick = () => end(null); d.querySelector('#quick').onclick = () => end(0.35);
    d.oncancel = e => { e.preventDefault(); end(null); }; d.onclose = () => { over = true; ro?.disconnect(); d.remove(); keep?.(strokes.map(s => s.map(p => [(p[0] * size + lo[0]) / 220, (p[1] * size + lo[1]) / 180]))); done(result); };
    const clock = now => { if (over || !d.isConnected) return; if (begun) left -= Math.min(0.1, (now - last) / 1000); last = now; bar.style.transform = `scaleX(${Math.max(0, left / seconds)})`; if (left <= 0) return end(likeness(line, pts())); requestAnimationFrame(clock); }; requestAnimationFrame(clock);
  });
}
