// Tab "Materials" of the Moki-Builder: how heavy one cubic metre of each material is (densities.mjs), on a logarithmic scale, with the Moki made of it.
import { MOKI } from '/js/data.js';
import { MATERIALS } from './densities.mjs';
import { say } from './polish.js';

/** The sources of the table, see materials.js. e = our own estimate. */
const SOURCE = { 1: 'engineeringtoolbox.com, density of solids and common materials', 2: 'FAO/INFOODS Density Database', 3: 'US report ADA266452, body density of birds', 4: 'arxiv.org/abs/0905.3016, crumpled aluminium foil', e: 'our own estimate' };
const LOW = 0.1, HIGH = 10000, SPAN = Math.log10(HIGH / LOW); // kilograms per cubic metre: the ends of the scale
/** How far along the scale a density is, in %. Every ten times heavier is the same distance further. */
const along = d => `${(Math.max(0, Math.log10(d / LOW)) / SPAN * 100).toFixed(2)}%`;
const text = s => String(s).replace(/[<>&"]/g, '');

export function drawMaterials(page) {
  const rows = Object.entries(MATERIALS).sort((a, b) => a[1][1] - b[1][1]);
  const made = k => Object.keys(MOKI).filter(m => MOKI[m].material === k).map(m => text(MOKI[m].name));
  page.innerHTML = `<section class="panel listing materials"><div class="headline"><h2>${say('Materials')}</h2><p class="tip">${say('How heavy one cubic metre of each material is, in kilograms. A Mok weighs its volume × its size³ × this number. The scale is logarithmic: each step to the right is ten times heavier.')}</p></div>
    <div class="slides"><div class="scale" style="--water:${along(1000)}">${rows.map(([k, [name, d, src]]) => `<div class="mat"><b>${say(name)}</b><div class="bar" title="${d} kg/m³"><i style="width:${along(d)}"></i></div><output class="num">${d < 10 ? d : Math.round(d)} kg/m³</output><span title="${SOURCE[src]}">${src === 'e' ? 'e' : `[${src}]`}</span><small>${made(k).join(', ') || '–'}</small></div>`).join('')}</div>
    <p class="tip" style="margin-top:12px">${say('Water is 1000 kg/m³, the dashed line.')} ${say('Sources')}: ${Object.entries(SOURCE).map(([s, v]) => `${s === 'e' ? 'e' : `[${s}]`} ${v}`).join('; ')}.</p></div></section>`;
}
