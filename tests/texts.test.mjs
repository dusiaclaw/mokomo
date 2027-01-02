// Run: node tests/texts.test.mjs   Checks that every text has a Polish version with the same {0} {1} places.
import assert from 'node:assert/strict'; import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { PL, t, setLang } from '../js/i18n.js'; import { REGIONS } from '../js/safari/rules.js'; import * as D from '../js/data.js'; import { partsOf } from '../js/parts.js'; import { GAMES, MINI, BIG, MATH } from '../js/games/list.js'; import { KINDS as PICTURES } from '../js/games/pictures.js'; import { LEVEL_NAMES } from '../js/games/circuits.js'; import { CHANGES, KINDS } from '../js/changelog.js'; import { CHANGES as BUILDER } from '../tools/builder/changelog.js'; import { PL as BPL, say, sayLines } from '../tools/builder/polish.js'; import { problems, moveProblems, moveOf, formOf } from '../tools/builder/check.mjs'; import { OWN_MOVES } from '../js/ownmoves.js'; import { ANIMATIONS } from '../js/looks.js';
const src = ['main', 'app', ...['games', 'safari'].flatMap(d => readdirSync(new URL(`../js/${d}`, import.meta.url)).map(f => `${d}/${f.slice(0, -3)}`))].map(f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n'), net = readFileSync(new URL('../js/net/peer.js', import.meta.url), 'utf8');
const HAIRS = JSON.parse(readFileSync(new URL('../js/safari/person.js', import.meta.url), 'utf8').match(/HAIRS = (\[.*?\])/)[1].replaceAll("'", '"')); // that file needs a browser
const need = new Set();
for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)+)'/g)) need.add(m[1]);
for (const m of src.matchAll(/(?:fail\(|error: |why: )'([^']+)'/g)) need.add(m[1]);
for (const m of src.matchAll(/'(\{0\} [^']+)'/g)) need.add(m[1]);
for (const g of GAMES) { for (const x of [g.name, g.text, g.how, g.act, ...(g.levels || []), ...(g.move || [['', 'Move']]).map(m => m[1])]) if (x) need.add(x); const cut = x => x.split(/(?<=[.!?])\s+/).length; assert.ok(cut(g.how) === cut(PL[g.how]) && cut(g.how) === g.icons.length, g.id + ': one icon for each sentence, in both languages'); assert.ok(existsSync(new URL(`../img/games/${g.id}.webp`, import.meta.url)), g.id + ' needs a cover picture'); assert.ok(existsSync(new URL(`../img/clips/${g.id}.mp4`, import.meta.url)), g.id + ' needs a clip: tools/game-clips/make.mjs'); }
for (const x of [...HAIRS, ...Object.values(REGIONS).map(r => r.name)]) need.add(x);
for (const l of LEVEL_NAMES) if (l) need.add(l); for (const g of GAMES) if (Array.isArray(g.mouse)) g.mouse.forEach(x => need.add(x)); for (const n of Object.values(PICTURES)) need.add(n); assert.deepEqual([...BIG, ...MATH, ...MINI.flat()].sort(), GAMES.map(g => g.id).sort(), 'every game is a big one, a math game or a minigame');
need.add('Several games in a row, drawn by lot. Every game you win is a point. Whoever has the most points at the end gets the cup.');
need.add('Where is {0}? Nobody sees it!');
for (const m of net.matchAll(/(?:return|onError\()\s*'([^']{12,})'/g)) need.add(m[1].replace(/\\u2019/g, '’'));
for (const e of ['Burning', 'Slowed', 'Weakened', 'Powered up', 'Tiny']) need.add(e);
for (const e of Object.values(D.ELEMENTS)) need.add(e.name);
for (const s of ['Strong against:', 'Weak against:', 'Hardly hurt by:', 'Never hurt by:', 'no damage', 'half damage', 'normal damage', 'double damage']) need.add(s);
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8'); for (const [id, e] of Object.entries(D.ELEMENTS)) assert.ok(css.includes(`[data-el=${id}]{--el:${e.color}}`), id + ' needs the same colour in css/style.css');
for (const s of D.SKILLS) need.add(s.name).add(s.hint);
for (const m of [...Object.values(D.MOVES), D.SCUFFLE]) need.add(m.name).add(m.text);
for (const c of Object.values(D.MOKI)) { need.add(c.title).add(c.look).add(c.text).add(c.fact); assert.match(c.drawn, /^\d{4}-\d\d-\d\d$/, c.name + ' needs a drawing date'); assert.ok(c.drawing && existsSync(new URL('../' + c.drawing, import.meta.url)), c.name + ' needs its drawing in img/drawings'); }
for (const a of Object.values(D.ARENAS)) need.add(a.name).add(a.text);
for (const id of Object.keys(D.MOKI)) assert.ok(partsOf(id).length, id + ' needs its colour parts in js/parts.js');
for (const [v, day, en, pl] of CHANGES) assert.ok(/^\d+\.\d+$/.test(v) && /^\d{4}-\d\d-\d\d$/.test(day) && en.length && en.length === pl?.length, `changelog ${v} needs a number, a day and the same lines in English and Polish`);
for (const [v, , en, pl] of CHANGES) en.forEach((x, i) => { const kind = x.split(' · ')[0]; assert.ok(KINDS[kind] && pl[i].startsWith(KINDS[kind] + ' · '), `changelog ${v}, change ${i + 1} needs one of the KINDS in front, the same in English and Polish`); });
for (const [v, day, en, pl] of BUILDER) assert.ok(/^\d+\.\d+$/.test(v) && /^\d{4}-\d\d-\d\d$/.test(day) && en.length && en.length === pl?.length, `builder changelog ${v} needs a number, a day and the same lines in English and Polish`);
for (const list of [CHANGES, BUILDER]) assert.equal(new Set(list.map(c => c[0])).size, list.length, 'a version is listed twice');
need.delete('Connection problem');
const missing = [...need].filter(k => !Object.hasOwn(PL, k)), unused = Object.keys(PL).filter(k => !need.has(k));
const holes = s => (s.match(/\{\d\}/g) || []).sort().join();
console.log(need.size, 'texts; missing:', missing, '; not used:', unused);
assert.equal(missing.length, 0); for (const [k, v] of Object.entries(PL)) assert.equal(holes(k), holes(v), k);
setLang('pl'); assert.equal(t('Less {0}', 'X'), 'Mniej: X'); setLang('xx'); assert.equal(t('Join'), 'Join');

// The Moki-Builder: its own texts, the messages of its programs and the names of all colour parts
{
  const file = f => readFileSync(new URL(`../tools/builder/${f}`, import.meta.url), 'utf8'), want = new Set();
  for (const f of ['builder.js', 'attacks.js', 'sizes.js', 'check.mjs', 'polish.js']) for (const m of file(f).matchAll(/\bsay\(([^`]*?)\)/g)) for (const q of m[1].matchAll(/'((?:[^'\\]|\\.)+)'/g)) want.add(q[1]);
  for (const f of ['builder.js', 'attacks.js', 'sizes.js', 'materialtab.js', 'check.mjs']) for (const m of file(f).matchAll(/\bsay\('((?:[^'\\]|\\.)+)'/g)) want.add(m[1]); // texts with brackets inside
  for (const m of file('builder.js').matchAll(/(?:problems: |\|\| )\['([^']+)'\]|: '(An old copy[^']+)'/g)) want.add(m[1] || m[2]);
  for (const f of ['build.mjs', 'server.mjs']) for (const m of file(f).matchAll(/(?:problems: \[|blocked: |Error\(|dirty \? |e\.message, )'([A-Z][^'\\]+|js[^']+)/g)) want.add(m[1]);
  { const form = file('attacks.js'), lists = form.slice(form.indexOf('const DO ='), form.indexOf('export const statusChip')); for (const m of lists.matchAll(/: '([^']+)'/g)) want.add(m[1]); // the choices of the form, and its labels
    for (const m of form.matchAll(/(?:field|slide)\('\w+', '([^']+)'/g)) want.add(m[1]); for (const l of ['English', 'Polish']) want.add(`Name in ${l}`).add(`What it does, in ${l}`); }
  for (const m of file('builder.js').matchAll(/idle = forge \? '([^']+)' : row \? '([^']+)' : mats \? '([^']+)' : '([^']+)'/g)) want.add(m[1]).add(m[2]).add(m[3]).add(m[4]);
  for (const id of Object.keys(D.MOKI)) for (const p of partsOf(id)) want.add(p.name);
  for (const set of Object.values(ANIMATIONS)) for (const n of Object.values(set)) want.add(n);
  for (const [n] of Object.values((await import('../tools/builder/densities.mjs')).MATERIALS)) want.add(n);
  { const fx = readFileSync(new URL('../js/fx.js', import.meta.url), 'utf8'), [colours, pieces] = ['const PALETTE = {', 'const GEO = {'].map(k => fx.slice(fx.indexOf(k), fx.indexOf('\n};', fx.indexOf(k)))); // every animation has colours and small pieces
    for (const k of [...Object.values(ANIMATIONS).flatMap(Object.keys), ...Object.values(D.MOVES).map(m => m.look).filter(Boolean)]) for (const list of [colours, pieces]) assert.match(list, new RegExp(`\\b${k}\\b`), k + ' is missing in js/fx.js'); }
  // Attacks made in the builder follow its rules and cost what their numbers say
  for (const [id, m] of Object.entries(OWN_MOVES)) { assert.deepEqual(moveProblems(id, formOf(m)), [], id); assert.deepEqual(moveOf(formOf(m), m), m, id); }
  for (const w of ['draft', 'moki', '0.1 m', '99 m', '0.1 kg', '9999 kg']) want.delete(w); // not texts
  const none = [...want].filter(k => !Object.hasOwn(BPL, k) && !Object.hasOwn(PL, k)), idle = Object.keys(BPL).filter(k => !want.has(k));
  console.log(want.size, 'builder texts; missing:', none, '; not used:', idle);
  assert.equal(none.length, 0); assert.equal(idle.length, 0); for (const [k, v] of Object.entries(BPL)) assert.equal(holes(k), holes(v), k);
  setLang('pl'); assert.deepEqual(problems('koko', { name: 'x' }, D.MOKI, say).slice(-1), ['Wybierz typ.']); assert.ok(sayLines('The project is on branch "x". The builder only works on main.').includes('„x”')); setLang('en');
}
console.log('All texts have a Polish version.');
