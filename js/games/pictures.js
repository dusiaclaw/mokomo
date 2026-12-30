// Pictures that show how a sum works, one step at a time: a number line, frames of ten, blocks of ten, and rows. Only drawing, no page.
// draw(sum, kind, step, shown) gives { svg, say }. The last step ends with a question mark until the answer may be shown.
import { hops, signOf, write } from './sums.js';
import { t } from '../i18n.js';

const INK = '#2a1c08', A = '#2f7fd0', B = '#e8762c', NEW = '#3f9a4d', PALE = '#d9c9a4';
export const KINDS = { line: 'Number line', frames: 'Frames of ten', blocks: 'Tens and ones', rows: 'Rows' };
export const kinds = s => (s.op === '×' ? ['rows', 'line'] : Math.max(s.a, s.is) <= 20 ? ['frames', 'line'] : ['line', 'blocks']);
export const last = (s, kind) => (kind === 'blocks' ? blocks(s).length - 1 : hops(s).length);
const text = (x, y, s, size = 18, color = INK, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="middle" font-weight="800" ${more}>${s}</text>`;
const wrap = (w, h, inside, say) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${say}">${inside}</svg>`;
const hopText = ({ from, by, to }, ask) => `${from} ${by > 0 ? '+' : '−'} ${Math.abs(by)} = ${ask ? '?' : to}`;

export function draw(s, kind, k, shown = false) {
  const n = last(s, kind), ask = k >= n && !shown; k = Math.max(0, Math.min(k, n));
  return { line, frames, blocks: blockPicture, rows }[kind](s, k, ask);
}

// ---------- the number line ----------
function line(s, k, ask) {
  const list = hops(s), most = Math.max(s.a * (s.op === '×' ? 0 : 1), s.is), least = s.op === '×' ? 0 : Math.min(s.a, s.is);
  let lo = Math.floor(least / 10) * 10, hi = Math.max(lo + 10, Math.ceil(most / 10) * 10); if (s.op !== '×' && hi - lo < 20) { if (hi < 100) hi = lo + 20; else lo = hi - 20; }
  const span = hi - lo, X = n => 30 + (n - lo) / span * 580, y = 104; let g = `<path d="M14 ${y}H626" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  for (let n = lo; n <= hi; n++) { const ten = n % 10 === 0, five = n % 5 === 0; g += `<path d="M${X(n)} ${y - (ten ? 11 : five ? 8 : 5)}v${ten ? 22 : five ? 16 : 10}" stroke="${INK}" stroke-width="${ten ? 4 : 2}"/>`; if (ten || span <= 20 || (five && span <= 50)) g += text(X(n), y + 30, n, ten ? 20 : 15, INK, ten ? '' : 'opacity=".75"'); }
  list.slice(0, k).forEach((h, i) => { const x0 = X(h.from), x1 = X(h.to), up = Math.min(66, 20 + Math.abs(x1 - x0) * 0.42), now = i === k - 1, c = now ? B : '#c98a5c'; g += `<path class="${now ? 'hop' : ''}" pathLength="1" d="M${x0} ${y - 6}C${x0} ${y - 6 - up},${x1} ${y - 6 - up},${x1} ${y - 9}" fill="none" stroke="${c}" stroke-width="4"/><path d="M${x1 - 7} ${y - 17}L${x1} ${y - 7}L${x1 + 7} ${y - 17}" fill="none" stroke="${c}" stroke-width="4"/>` + text((x0 + x1) / 2, y - 14 - up * 0.75, (h.by > 0 ? '+' : '−') + Math.abs(h.by), Math.abs(x1 - x0) < 34 ? 14 : 18, now ? '#a8431f' : '#8a6a4a'); });
  const start = s.op === '×' ? 0 : s.a, to = k ? list[k - 1].to : start, spot = (n, word, c) => `<circle cx="${X(n)}" cy="${y}" r="8" fill="${c}" stroke="#fff" stroke-width="2"/><rect x="${X(n) - 23}" y="${y + 38}" width="46" height="30" rx="9" fill="${c}"/>` + text(X(n), y + 60, word, 20, '#fff');
  g += k && Math.abs(X(to) - X(start)) < 50 ? `<circle cx="${X(start)}" cy="${y}" r="8" fill="${A}" stroke="#fff" stroke-width="2"/>` : spot(start, start, A); if (k) g += spot(to, ask ? '?' : to, B);
  const say = k ? hopText(list[k - 1], ask) : t('Start at {0}.', start); return { svg: wrap(640, 178, g, say), say };
}

// ---------- frames with ten places ----------
function frames(s, k, ask) {
  const list = hops(s), two = Math.max(s.a, s.is) > 10, c = 46, w = two ? 540 : 270, to = k ? list[k - 1].to : s.a, from = k > 0 ? list[k - 1].from : s.a; let g = '';
  const at = n => [20 + Math.floor(n / 10) * 270 + n % 5 * c, 12 + Math.floor(n % 10 / 5) * c];
  for (let n = 0; n < (two ? 20 : 10); n++) { const [x, y] = at(n); g += `<rect x="${x}" y="${y}" width="${c}" height="${c}" fill="#fffaf0" stroke="${INK}" stroke-width="2.5"/>`; }
  for (let n = 0; n < Math.max(s.a, to); n++) {
    const [x, y] = at(n), gone = s.op === '−' && n >= to, now = s.op === '+' ? n >= from && k > 0 : gone && n < from, cx = x + c / 2, cy = y + c / 2;
    g += `<g class="${now ? 'pop1' : ''}"><circle cx="${cx}" cy="${cy}" r="17" fill="${gone ? 'none' : n < s.a ? A : B}" stroke="${gone ? '#b79c78' : '#0002'}" stroke-width="2.5" ${gone ? 'stroke-dasharray="5 4"' : ''}/>${gone ? `<path d="M${cx - 9} ${cy - 9}l18 18m0-18l-18 18" stroke="#c2451c" stroke-width="4" stroke-linecap="round"/>` : ''}</g>`;
  }
  const say = k ? hopText(list[k - 1], ask) : t('Start with {0}.', s.a); return { svg: wrap(w, 116, g, say), say };
}

// ---------- rods of ten and single blocks ----------
/** Every step: rods and ones as lists of colours ('x' in front = taken away), and what to say ({ left, is }: is = the number after the equals sign). */
function blocks(s) {
  const at = Math.floor(s.a / 10), ao = s.a % 10, bt = Math.floor(s.b / 10), bo = s.b % 10, of = (n, c) => Array(n).fill(c), out = [], put = (tens, ones, left, is) => out.push({ tens, ones, left, is });
  put(of(at, A), of(ao, A), null, s.a);
  if (s.op === '+') {
    const tens = [...of(at, A), ...of(bt, B)], ones = [...of(ao, A), ...of(bo, B)], T = at + bt, O = ao + bo; put(tens, ones, write(s), null);
    if (at && bt) put(tens, ones, `${at * 10} + ${bt * 10}`, T * 10); if (ao && bo) put(tens, ones, `${ao} + ${bo}`, O);
    if (O >= 10) { const more = [...tens, NEW], rest = of(O - 10, B); if (O > 10) put(more, rest, `${O}`, `10 + ${O - 10}`); put(more, rest, O > 10 ? `${T * 10 + 10} + ${O - 10}` : `${T * 10} + 10`, s.is); } else if (T && O) put(tens, ones, `${T * 10} + ${O}`, s.is);
    out.at(-1).is ??= s.is; return out;
  }
  const cur = s.a - bt * 10, left = [...of(at - bt, A), ...of(bt, 'x' + A)]; if (bt) put(left, of(ao, A), `${s.a} − ${bt * 10}`, cur); if (!bo) return out;
  if (ao >= bo) { put(left, [...of(ao - bo, A), ...of(bo, 'x' + A)], `${cur} − ${bo}`, s.is); return out; }
  const keep = [...of(at - bt - 1, A), 'x' + NEW, ...of(bt, 'x' + A)], whole = cur - 10 - ao; // one rod is broken into ten ones
  put(keep, [...of(ao, A), ...of(10, NEW)], `${cur}`, whole ? `${whole} + ${10 + ao}` : `10 + ${ao}`); put(keep, [...of(10 + ao - bo, A), ...of(bo, 'x' + NEW)], `${cur} − ${bo}`, s.is); return out;
}
function blockPicture(s, k, ask) {
  const list = blocks(s), q = list[k], was = k ? list[k - 1] : q, u = 13; let g = '';
  const look = c => (c[0] === 'x' ? 'fill="none" stroke="#b79c78" stroke-dasharray="4 3"' : `fill="${c}" stroke="#fff8"`);
  q.tens.forEach((c, i) => { g += `<g class="${c !== was.tens[i] ? 'pop1' : ''}">`; for (let n = 0; n < 10; n++) g += `<rect x="${24 + i * 30 + (i > 4 ? 10 : 0)}" y="${14 + n * u}" width="20" height="${u}" ${look(c)} stroke-width="1.5"/>`; g += c[0] === 'x' ? `<path d="M${22 + i * 30 + (i > 4 ? 10 : 0)} 20l24 118" stroke="#c2451c" stroke-width="4" stroke-linecap="round"/>` : ''; g += '</g>'; });
  q.ones.forEach((c, i) => { const x = 400 + i % 5 * 34, y = 14 + Math.floor(i / 5) * 33; g += `<g class="${c !== was.ones[i] ? 'pop1' : ''}"><rect x="${x}" y="${y}" width="25" height="25" rx="4" ${look(c)} stroke-width="2"/>${c[0] === 'x' ? `<path d="M${x + 5} ${y + 5}l15 15m0-15l-15 15" stroke="#c2451c" stroke-width="4" stroke-linecap="round"/>` : ''}</g>`; });
  g += `<path d="M368 10v140" stroke="${PALE}" stroke-width="3"/>` + text(180, 170, '10', 18, '#8a6a4a') + text(480, 170, '1', 18, '#8a6a4a');
  const say = q.left === null ? t('Start with {0}.', s.a) : q.is === null ? q.left : `${q.left} = ${ask ? '?' : q.is}`; return { svg: wrap(600, 178, g, say), say };
}

// ---------- rows with the same number in each ----------
function rows(s, k, ask) {
  const c = Math.min(38, 196 / s.a), w = Math.max(300, s.b * c + 130), x0 = (w - s.b * c - 80) / 2, gap = n => (n > 4 && s.b > 5 ? 8 : 0); let g = '';
  for (let r = 0; r < s.a; r++) {
    const y = 6 + r * c + c / 2, on = r < k; g += `<g class="${r === k - 1 ? 'pop1' : ''}">`;
    for (let n = 0; n < s.b; n++) { const x = x0 + n * c + c / 2 + gap(n); g += on ? `<circle cx="${x}" cy="${y}" r="${c * 0.4}" fill="${r % 2 ? '#e8762c' : '#d8402f'}"/><path d="M${x} ${y - c * 0.36}q${c * 0.05} ${-c * 0.16} ${c * 0.24} ${-c * 0.14}" stroke="${NEW}" stroke-width="${c * 0.1}" fill="none" stroke-linecap="round"/>` : `<circle cx="${x}" cy="${y}" r="${c * 0.36}" fill="none" stroke="${PALE}" stroke-width="2.5"/>`; }
    if (on) g += text(x0 + s.b * c + gap(9) + 40, y + 7, r === k - 1 && ask ? '?' : (r + 1) * s.b, r === k - 1 ? 24 : 16, r === k - 1 ? '#a8431f' : '#8a6a4a'); g += '</g>';
  }
  const say = !k ? t('Rows: {0}. In each row: {1}.', s.a, s.b) : k === 1 ? `1 ${signOf('×')} ${s.b} = ${ask ? '?' : s.b}` : hopText({ from: (k - 1) * s.b, by: s.b, to: k * s.b }, ask); return { svg: wrap(w, 12 + s.a * c, g, say), say };
}
