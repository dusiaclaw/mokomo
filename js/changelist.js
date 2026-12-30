// The list of versions as HTML, for the game and the Moki-Builder. at: which column holds the changes. The kind of change before ' · ' is bold.
export const longDate = (d, locale) => new Date(`${d}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
export const changeList = (changes, at, locale) => `<div class="log" tabindex="0">${changes.map(c => `<section><h3>v${c[0]} <small>${longDate(c[1], locale)}</small></h3><ul>${c[at].map(x => `<li>${x.replace(/^([^·]{1,30}) · /, '<b>$1</b> ')}</li>`).join('')}</ul></section>`).join('')}</div>`;
