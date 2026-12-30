// A worker of the Moki-Builder: plays test battles, so that the page itself never stands still. Started by winrate.js.
import { MOKI } from '../../js/moki.js';
import { newBattle, resolveTurn, cpuPick } from '../../js/rules.js';

/** a against b, `n` battles of the computer against itself. A fighter = { el, el2, gift, build }. Returns how often a wins, 0 to 1; a draw counts half. */
export function duel(a, b, n) {
  MOKI['#a'] = a; MOKI['#b'] = b; const two = [{ cid: '#a', name: 'a', build: a.build }, { cid: '#b', name: 'b', build: b.build }]; let won = 0;
  for (let i = 0; i < n; i++) {
    let st = newBattle(two), turns = 0;
    while (st.winner === null && turns++ < 200) st = resolveTurn(st, [cpuPick(st, 0), cpuPick(st, 1)]).state;
    won += st.winner === 0 ? 1 : st.winner === 1 ? 0 : 0.5;
  }
  delete MOKI['#a']; delete MOKI['#b']; return won / n;
}
if (typeof WorkerGlobalScope !== 'undefined') onmessage = v => { const { a, foes, n } = v.data; postMessage(foes.map(b => duel(a, b, n))); };
