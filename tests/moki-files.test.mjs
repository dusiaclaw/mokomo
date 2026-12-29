// Run: node tests/moki-files.test.mjs   Checks that the stored pictures and shapes of all Moki (img/moki/) fit the code. If not: node tools/moki-files/make.mjs
import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { MOKI } from '../js/moki.js'; import { STORED, SOURCE } from '../js/stored.js'; import { paintKey } from '../js/fingerprint.js'; import { source } from '../tools/moki-files/stored.mjs';
const again = ': run node tools/moki-files/make.mjs', dir = new URL('../img/moki/', import.meta.url), ids = Object.keys(MOKI);
assert.equal(SOURCE, await source(), 'js/models.js, js/parts.js or js/paint.js has changed' + again);
assert.deepEqual(Object.keys(STORED).sort(), [...ids].sort(), 'not the same Moki as in js/moki.js' + again);
assert.deepEqual(readdirSync(dir).sort(), ids.flatMap(id => [id + '.bin', id + '.webp']).sort(), 'files missing or left over' + again);
for (const id of ids) {
  assert.equal(STORED[id][1], paintKey(MOKI[id].paint), `${id} has other colours now${again}`);
  const b = gunzipSync(readFileSync(new URL(id + '.bin', dir))); assert.ok(Array.isArray(JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)))), id);
}
console.log(`OK: pictures and shapes of ${ids.length} Moki are up to date`);
