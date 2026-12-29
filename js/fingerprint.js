// Short fingerprints that tell whether a stored picture or shape (js/stored.js) still belongs to the Mok as it is now. Also used by the tools, so no graphics here.
/** A short fingerprint of a text. Line ends do not count. */
export function hash(text) { let h = 0x811c9dc5; for (const c of String(text).replaceAll('\r', '')) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return h.toString(36); }
/** The fingerprint of the colours chosen in the Moki-Builder. */
export const paintKey = (paint = {}) => hash(Object.keys(paint).filter(k => paint[k]).sort().map(k => `${k} ${paint[k]}`).join().toLowerCase());
