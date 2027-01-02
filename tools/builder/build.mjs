// Checks and builds a change of a Mok or of an own attack. The server starts this file anew for every request, so it always uses the newest code and data.
// node tools/builder/build.mjs state        prints whether building is possible
// node tools/builder/build.mjs build        reads the change from standard input and prints the result; with `live` behind it also a line { step, at } for every step, at = 0 to 1
import { readFile, writeFile } from 'node:fs/promises'; import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { problems, mokiFile, moveProblems, dropProblems, moveOf, movesFile } from './check.mjs';
import { MOKI } from '../../js/moki.js'; import { MOVES } from '../../js/data.js'; import { OWN_MOVES } from '../../js/ownmoves.js'; import { PARTS } from '../../js/parts.js';
import { STORED, SOURCE } from '../../js/stored.js'; import { paintKey } from '../../js/fingerprint.js'; import { storedFile } from '../moki-files/stored.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))), FILES = ['js/moki.js', 'js/ownmoves.js'];
const run = (cmd, ...args) => new Promise(ok => execFile(cmd, args, { cwd: ROOT, windowsHide: true, timeout: 120000 }, (e, out, err) => ok({ ok: !e, out: `${out}${err}`.trim() })));

const live = process.argv[3] === 'live', tell = (step, at) => { if (live) console.log(JSON.stringify({ step, at })); };
/** The rule checks and test battles of one Mok; tells how far they are. */
const battles = mok => new Promise(ok => {
  const p = spawn(process.execPath, ['tests/rules.test.mjs', `--mok=${mok}`, '--live'], { cwd: ROOT, windowsHide: true, timeout: 120000 }); let out = '', rest = '';
  p.stdout.setEncoding('utf8').on('data', d => { const lines = (rest + d).split('\n'); rest = lines.pop(); for (const l of lines) { const m = /^PLAYED (\S+)/.exec(l); if (m) tell('battles', 0.15 + 0.7 * m[1]); else out += l + '\n'; } });
  p.stderr.setEncoding('utf8').on('data', d => { out += d; }); p.on('error', e => ok({ ok: false, out: e.message })); p.on('close', code => ok({ ok: code === 0, out: (out + rest).trim() }));
});

async function state() {
  const branch = (await run('git', 'branch', '--show-current')).out, dirty = (await run('git', 'status', '--porcelain', '--', ...FILES)).out;
  return { fresh: true, branch, blocked: branch !== 'main' ? `The project is on branch "${branch}". The builder only works on main.` : dirty ? 'js/moki.js or js/ownmoves.js has changes that are not committed yet. Commit or undo them first.' : '' };
}

/** Writes one file (and the ones in `also`: [name, content]), runs the tests and commits. If anything fails, the files get their old content back. */
async function save(file, text, before, message, mok = Object.keys(MOKI)[0], also = []) {
  const at = path.join(ROOT, file), old = await Promise.all(also.map(([f]) => readFile(path.join(ROOT, f))));
  try {
    tell('write', 0.1); await writeFile(at, text); for (const [f, content] of also) await writeFile(path.join(ROOT, f), content);
    const [rules, texts] = await Promise.all([battles(mok), run(process.execPath, 'tests/texts.test.mjs')]);
    if (!rules.ok || !texts.ok) throw Error('The game tests did not pass:\n' + (rules.ok ? texts : rules).out.slice(0, 800));
    tell('save', 0.9); const c = await run('git', 'commit', '-m', message, '--', file, ...also.map(x => x[0]));
    if (!c.ok) throw Error('The change could not be saved in git:\n' + c.out.slice(0, 500));
    return { ok: true, commit: (await run('git', 'rev-parse', '--short', 'HEAD')).out, winrate: Number(/WINRATE (\d+)/.exec(rules.out)?.[1]), rates: JSON.parse(/RATES (\{.*\})/.exec(rules.out)?.[1] || 'null') };
  } catch (e) {
    await writeFile(at, before); for (const [i, [f]] of also.entries()) await writeFile(path.join(ROOT, f), old[i]); // nothing half-done stays behind
    return { ok: false, problems: [e.message, 'Everything was put back as it was.'] };
  }
}

/** New colours need a new small picture (js/stored.js); the page has drawn it. Without one the game still works, it then draws the picture itself. */
async function newPicture(id, paint, picture) {
  const files = [`img/moki/${id}.webp`, 'js/stored.js'];
  if (!STORED[id] || typeof picture !== 'string' || picture.length > 90000 || !/^UklGR[A-Za-z0-9+/]+=*$/.test(picture)) return [];
  if ((await run('git', 'status', '--porcelain', '--', ...files)).out || !(await run('git', 'ls-files', '--error-unmatch', '--', ...files)).ok) return []; // somebody else is working on them
  return [[files[0], Buffer.from(picture, 'base64')], [files[1], storedFile(SOURCE, { ...STORED, [id]: [STORED[id][0], paintKey(paint)] })]];
}

async function build({ id, picture, ...edit }) {
  const wrong = problems(id, edit, MOKI); if (wrong.length) return { ok: false, problems: wrong };
  const all = MOKI, old = all[id], before = await readFile(path.join(ROOT, FILES[0]), 'utf8');
  const moves = edit.moves.map(({ id, p, a, u }) => ({ id, p, a, u })), skills = Object.fromEntries(Object.keys(old.build.skills).map(k => [k, edit.skills[k]])), { height, weight, material } = edit;
  const { name: _n, by, el: _e, el2: _e2, paint: was = {}, size: oldSize = 1, keep: wasKept = [], ...rest } = old, keep = moves.map(m => m.id).filter(k => edit.keep?.includes(k)), el2 = edit.el2 || null, size = edit.size ?? 1;
  const paint = Object.fromEntries(Object.keys(PARTS[id] || {}).filter(k => edit.paint?.[k]).map(k => [k, edit.paint[k]])), same = JSON.stringify(paint) === JSON.stringify(was);
  const next = { ...all, [id]: { name: edit.name, by, el: edit.el, ...(el2 && { el2 }), ...rest, height, weight, material, extra: edit.extra, ...(size !== 1 && { size }), ...(Object.keys(paint).length && { paint }), ...(keep.length && { keep }), build: { ...old.build, skills, moves } } }, text = mokiFile(next);
  if (text === mokiFile(all)) return { ok: false, problems: ['Nothing has changed.'] };
  const what = [old.name !== edit.name && `name ${old.name} to ${edit.name}`, (old.el !== edit.el || (old.el2 || null) !== el2) && `type ${[old.el, old.el2].filter(Boolean).join('+')} to ${[edit.el, el2].filter(Boolean).join('+')}`, (JSON.stringify(old.build.moves) !== JSON.stringify(moves) || old.extra !== edit.extra) && 'attacks', JSON.stringify(old.build.skills) !== JSON.stringify(skills) && 'skills', old.height !== height && `height ${old.height} to ${height}`, old.weight !== weight && `weight ${old.weight} to ${weight}`, old.material !== material && `made of ${material}`, size !== oldSize && `size ${oldSize} to ${size}`, !same && 'colours', keep.join() !== wasKept.join() && 'locks'].filter(Boolean).join(', ');
  return { what, mok: next[id], ...await save(FILES[0], text, before, `Moki-Builder: ${edit.name} (${what})`, id, same ? [] : await newPicture(id, paint, picture)) };
}

/** A new or changed own attack, or (drop) one to delete. */
async function attack({ id = null, form, drop }) {
  const wrong = drop ? dropProblems(id) : moveProblems(id, form); if (wrong.length) return { ok: false, problems: wrong };
  const before = await readFile(path.join(ROOT, FILES[1]), 'utf8'), all = { ...OWN_MOVES }, old = id && all[id], d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-');
  if (drop) delete all[id];
  else {
    const m = moveOf(form, old, today);
    if (!id) { const base = 'own' + (m.name.replace(/ł/gi, 'l').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '') || 'attack'); id = base; for (let n = 2; Object.hasOwn(MOVES, id); n++) id = base + n; }
    if (old && JSON.stringify(old) === JSON.stringify(m)) return { ok: false, problems: ['Nothing has changed.'] };
    all[id] = m;
  }
  return { id, move: all[id] || null, ...await save(FILES[1], movesFile(before, all), before, `Moki-Builder: ${drop ? `attack ${old.name} deleted` : `attack ${all[id].name} (${old ? 'changed, ' : 'new, '}${all[id].status})`}`) };
}

/** New stats and attacks for many Moki at once ("Balance all"): [{ id, skills, moves }]. */
async function balanced(list) {
  const next = { ...MOKI }, before = await readFile(path.join(ROOT, FILES[0]), 'utf8'), done = {};
  for (const { id, skills, moves } of list) {
    const old = Object.hasOwn(MOKI, id) ? MOKI[id] : {}, wrong = problems(id, { ...old, skills, moves }, MOKI); if (wrong.length) return { ok: false, problems: wrong };
    next[id] = done[id] = { ...old, build: { ...old.build, skills: Object.fromEntries(Object.keys(old.build.skills).map(k => [k, skills[k]])), moves: moves.map(({ id, p, a, u }) => ({ id, p, a, u })) } };
  }
  const text = mokiFile(next); if (text === mokiFile(MOKI)) return { ok: false, problems: ['Nothing has changed.'] };
  const names = Object.values(done).map(m => m.name);
  return { all: done, ...await save(FILES[0], text, before, `Moki-Builder: balance of ${names.length} Moki (${names.join(', ')})`, list[0].id) };
}

/** New sizes for many Moki at once (tab "Sizes"): { id: { size, height, weight } }. The page has measured height and weight on the 3D model. */
async function sized(list) {
  const next = { ...MOKI }, before = await readFile(path.join(ROOT, FILES[0]), 'utf8'), what = []; let tall = 0;
  for (const [id, { size, height, weight, material }] of Object.entries(list)) {
    const old = Object.hasOwn(MOKI, id) ? MOKI[id] : {}, wrong = problems(id, { ...old, ...old.build, size, height, weight, material }, MOKI); if (wrong.length) return { ok: false, problems: wrong.map(w => (old.name ? `${old.name}: ${w}` : w)) };
    const { size: was = 1, paint, keep, build, ...rest } = old; if (size === was && height === old.height && weight === old.weight && material === old.material) continue;
    next[id] = { ...rest, height, weight, material, ...(size !== 1 && { size }), ...(paint && { paint }), ...(keep && { keep }), build }; if (size !== was) what.push(`${old.name} ${height}`); else tall++;
  }
  if (tall) what.push(`${tall} other heights and weights`);
  if (!what.length) return { ok: false, problems: ['Nothing has changed.'] };
  return save(FILES[0], mokiFile(next), before, `Moki-Builder: sizes (${what.join(', ')})`);
}

async function change(order) { tell('check', 0.03); const s = await state(); return s.blocked ? { ok: false, problems: [s.blocked] } : order.attack ? attack(order.attack) : order.all ? balanced(order.all) : order.sizes ? sized(order.sizes) : build(order); }

let input = ''; if (process.argv[2] === 'build') for await (const part of process.stdin.setEncoding('utf8')) input += part;
console.log(JSON.stringify(process.argv[2] === 'build' ? await change(JSON.parse(input)) : await state()));
