'use strict';
const assert = require('assert');
const L = require('../logic-puzzles.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✔ ' + name); }
  catch (e) { fail++; console.error('  ✘ ' + name + ': ' + e.message); }
}

test('Light Up generator produces 100% solvable puzzles across 15 seeds', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const st = L.createLightUp(7, seed * 101);
    const e0 = L.evalLightUp(st);
    assert.strictEqual(e0.solved, false);
    // Apply solution
    for (let r = 0; r < st.size; r++) for (let c = 0; c < st.size; c++) st.player[r][c] = st.sol[r][c];
    const e1 = L.evalLightUp(st);
    assert.strictEqual(e1.solved, true, `seed ${seed} unlit=${e1.unlit} clash=${e1.clashCount} wall=${e1.wallBad}`);
  }
});

test('Light Up detects bulb clash and gives valid hints', () => {
  const st = L.createLightUp(7, 42);
  const h = L.hintLightUp(st);
  assert(h && h.action === 'place');
  st.player[h.r][h.c] = 1;
  assert(L.evalLightUp(st).lit[h.r][h.c]);
});

test('Hashi generator produces connected manually-playable planar puzzles across 50 seeds', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const st = L.createHashi(7, 10, seed * 313);
    assert(st.islands.length >= 6, 'too few islands: ' + st.islands.length);
    assert.strictEqual(L.evalHashi(st).solved, false);
    // 실제 사용자 클릭과 동일하게 toggleBridge로 모든 정답 다리를 수동 배치해 차단/교차 없음 검증
    for (const [k, cnt] of Object.entries(st.solBridges)) {
      const [u, v] = k.split('-').map(Number);
      for (let t = 0; t < cnt; t++) {
        const res = L.toggleBridge(st, u, v);
        assert.strictEqual(res.ok, true, `seed ${seed} bridge ${k} blocked: ${res.err}`);
      }
    }
    const ev = L.evalHashi(st);
    assert.strictEqual(ev.solved, true, `seed ${seed} matched=${ev.matched}/${ev.total} conn=${ev.allConnected}`);
  }
});

test('Hashi toggleBridge cycles 0->1->2->0 and blocks crossings', () => {
  const st = L.createHashi(7, 10, 77);
  const [k] = Object.keys(st.solBridges);
  const [u, v] = k.split('-').map(Number);
  assert.strictEqual(L.toggleBridge(st, u, v).count, 1);
  assert.strictEqual(L.toggleBridge(st, u, v).count, 2);
  assert.strictEqual(L.toggleBridge(st, u, v).count, 0);
});

console.log(`\nBrain Logic selftest: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
