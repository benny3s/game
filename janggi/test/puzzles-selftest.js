'use strict';
const Core = require('../core.js');
const P = require('../puzzles.js');

let pass = 0, fail = 0;
for (const pz of P.PUZZLES) {
  try {
    const s = Core.create({ fen: pz.fen, rules: { bik: 'off', pass: false, limit: 200 } });
    if (s.over) throw new Error('already over at start');
    for (let i = 0; i < pz.sol.length; i++) {
      const uci = pz.sol[i];
      const ev = Core.step(s, uci);
      if (!ev[0] || ev[0].type === 'illegal') {
        const leg = Core.legal(s).map(m => m.uci).slice(0, 12).join(',');
        throw new Error(`step ${i} (${uci}) illegal! sample legal: ${leg}`);
      }
    }
    if ((pz.cat === 'mate1' || pz.cat === 'mate2') && s.reason !== 'mate') {
      throw new Error(`expected mate, got over=${s.over} reason=${s.reason} check=${s.check} oppLegal=${Core.legal(s).length}`);
    }
    pass++;
  } catch (e) {
    fail++;
    console.error(`✘ ${pz.id} (${pz.title}): ${e.message}`);
  }
}
console.log(`Janggi Puzzles engine check: ${pass}/${P.PUZZLES.length} passed (fail=${fail}, dailyIdx=${P.dailyIndex()})`);
process.exit(fail ? 1 : 0);
