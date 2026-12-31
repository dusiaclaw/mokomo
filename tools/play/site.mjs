// Puts the game into a folder for a plain web server such as GitHub Pages: its own files, the licences, and version.json and files.json,
// which tools/play/server.mjs otherwise works out at every request.   Run: node tools/play/site.mjs <folder>
import { copyFile, mkdir, writeFile } from 'node:fs/promises'; import path from 'node:path';
import { ROOT, files, version } from './files.mjs';

const out = path.resolve(process.argv[2] || '_site'), list = await files();
for (const f of [...Object.keys(list.files), 'sw.js', 'LICENSE', 'LICENSE-DRAWINGS.md', 'LICENSE-AI.md', ...['three', 'peerjs', 'fonts/alegreya-sans', 'fonts/grandstander'].map(n => `vendor/${n}-LICENSE.txt`)]) {
  await mkdir(path.dirname(path.join(out, f)), { recursive: true }); await copyFile(path.join(ROOT, f), path.join(out, f));
}
await writeFile(path.join(out, 'files.json'), JSON.stringify(list)); await writeFile(path.join(out, 'version.json'), JSON.stringify(await version()));
console.log(`${Object.keys(list.files).length} files of version ${list.version} in ${out}`);
