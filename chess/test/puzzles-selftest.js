'use strict';
const assert = require('assert');
const Core = require('../core.js');
const { PUZZLES, dailyIndex } = require('../puzzles.js');

let pass = 0, fail = 0;
for (const p of PUZZLES) {
  try {
    const s = Core.create(p.fen);
    assert(p.sol.length >= 1, 'empty solution');
    for (let i = 0; i < p.sol.length; i++) {
      const ev = Core.step(s, p.sol[i]);
      assert(ev[0] && ev[0].type === 'move', `illegal move #${i + 1} (${p.sol[i]}) in ${p.id}`);
    }
    if (p.cat === 'mate1' || p.cat === 'mate2') {
      assert.strictEqual(s.over, true, `${p.id} did not end game`);
      assert.strictEqual(s.reason, 'checkmate', `${p.id} ended with ${s.reason} instead of checkmate`);
    }
    pass++;
  } catch (e) {
    fail++;
    console.error(`  ✘ ${p.id} (${p.title}): ${e.message}`);
  }
}
const di = dailyIndex();
assert(di >= 0 && di < PUZZLES.length);
console.log(`Chess Puzzles engine check: ${pass}/${PUZZLES.length} passed (fail=${fail}, dailyIdx=${di})`);
process.exit(fail ? 1 : 0);
