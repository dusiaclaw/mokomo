// Checks and builds a change. The server starts this file anew for every request, so it always uses the newest code and data.
// node tools/builder/build.mjs state        prints whether building is possible
// node tools/builder/build.mjs build        reads the change from standard input and prints the result
import { readFile, writeFile } from 'node:fs/promises'; import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { problems, mokiFile } from './check.mjs';
import { MOKI } from '../../js/moki.js'; import { PARTS } from '../../js/parts.js';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))), FILE = path.join(ROOT, 'js', 'moki.js');
const run = (cmd, ...args) => new Promise(ok => execFile(cmd, args, { cwd: ROOT, windowsHide: true, timeout: 120000 }, (e, out, err) => ok({ ok: !e, out: `${out}${err}`.trim() })));

async function state() {
  const branch = (await run('git', 'branch', '--show-current')).out, dirty = (await run('git', 'status', '--porcelain', '--', 'js/moki.js')).out;
  return { fresh: true, branch, blocked: branch !== 'main' ? `The project is on branch "${branch}". The builder only works on main.` : dirty ? 'js/moki.js has changes that are not committed yet. Commit or undo them first.' : '' };
}

async function build({ id, ...edit }) {
  const s = await state(); if (s.blocked) return { ok: false, problems: [s.blocked] };
  const all = MOKI, wrong = problems(id, edit, all); if (wrong.length) return { ok: false, problems: wrong };
  const old = all[id], before = await readFile(FILE, 'utf8');
  const moves = edit.moves.map(({ id, p, a, u }) => ({ id, p, a, u }));
  const { name: _n, by, el: _e, el2: _e2, paint: was = {}, size: oldSize = 1, ...rest } = old, el2 = edit.el2 || null, size = edit.size ?? 1;
  const paint = Object.fromEntries(Object.keys(PARTS[id] || {}).filter(k => edit.paint?.[k]).map(k => [k, edit.paint[k]])), same = JSON.stringify(paint) === JSON.stringify(was);
  const next = { ...all, [id]: { name: edit.name, by, el: edit.el, ...(el2 && { el2 }), ...rest, extra: edit.extra, ...(size !== 1 && { size }), ...(Object.keys(paint).length && { paint }), build: { ...old.build, moves } } }, text = mokiFile(next);
  if (text === mokiFile(all)) return { ok: false, problems: ['Nothing has changed.'] };
  const what = [old.name !== edit.name && `name ${old.name} to ${edit.name}`, (old.el !== edit.el || (old.el2 || null) !== el2) && `type ${[old.el, old.el2].filter(Boolean).join('+')} to ${[edit.el, el2].filter(Boolean).join('+')}`, (JSON.stringify(old.build.moves) !== JSON.stringify(moves) || old.extra !== edit.extra) && 'attacks', size !== oldSize && `size ${Math.round(oldSize * 100)}% to ${Math.round(size * 100)}%`, !same && 'colours'].filter(Boolean).join(', ');
  try {
    await writeFile(FILE, text);
    const [rules, texts] = await Promise.all([run(process.execPath, 'tests/rules.test.mjs', `--mok=${id}`), run(process.execPath, 'tests/texts.test.mjs')]);
    if (!rules.ok || !texts.ok) throw Error('The game tests did not pass:\n' + (rules.ok ? texts : rules).out.slice(0, 800));
    const c = await run('git', 'commit', '-m', `Moki-Builder: ${edit.name} (${what})`, '--', 'js/moki.js');
    if (!c.ok) throw Error('The change could not be saved in git:\n' + c.out.slice(0, 500));
    return { ok: true, what, commit: (await run('git', 'rev-parse', '--short', 'HEAD')).out, winrate: Number(/WINRATE (\d+)/.exec(rules.out)?.[1]) };
  } catch (e) {
    await writeFile(FILE, before); // nothing half-done stays behind
    return { ok: false, problems: [e.message, 'Everything was put back as it was.'] };
  }
}

let input = ''; if (process.argv[2] === 'build') for await (const part of process.stdin.setEncoding('utf8')) input += part;
console.log(JSON.stringify(process.argv[2] === 'build' ? await build(JSON.parse(input)) : await state()));
