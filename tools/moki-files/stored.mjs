// What js/stored.js looks like, for make.mjs, the Moki-Builder and the test.
import { readFile } from 'node:fs/promises'; import { hash } from '../../js/fingerprint.js';
/** The fingerprint of all code that decides how the Moki look. */
export const source = async () => hash((await Promise.all(['models', 'parts', 'paint'].map(f => readFile(new URL(`../../js/${f}.js`, import.meta.url), 'utf8')))).join('\n'));
export const storedFile = (from, stored) => `// Written by tools/moki-files/make.mjs and the Moki-Builder: please do not edit. Which files in img/moki/ belong to which state of the code.
// Per Mok: the fingerprint of its code in js/models.js and that of its colours in js/moki.js.
export const SOURCE = '${from}';
export const STORED = {
${Object.entries(stored).map(([id, v]) => `  ${id}: ['${v.join("', '")}'],`).join('\n')}
};
`;
