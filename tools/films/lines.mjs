// Lists the spoken lines of the films for the voice machine: node tools/films/lines.mjs bloom [brawl ...] > jobs.json
// [file, speaker, language, text]; the texts live in js/safari/films.js.
import { FILMS, voiceOf } from '../../js/safari/films.js';
const jobs = []; for (const el of process.argv.slice(2)) for (const s of FILMS[el]) s.lines.forEach(([who, en, pl], i) => { for (const [lang, text] of [['en', en], ['pl', pl]]) jobs.push([voiceOf(el, s, i, lang).replace('audio/films/', '').replace('.mp3', ''), who === 'n' ? 'narrator' : el, lang, text]); });
console.log(JSON.stringify(jobs));
