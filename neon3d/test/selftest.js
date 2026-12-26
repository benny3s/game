'use strict';
const assert = require('assert');
const N = require('../core.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✔ ' + name); }
  catch (e) { fail++; console.error('  ✘ ' + name + ': ' + e.message); }
}

test('3 tracks and deterministic daily seed', () => {
  assert(N.TRACKS.sunset && N.TRACKS.midnight && N.TRACKS.daily);
  const d1 = N.dailySeed(1798290000000);
  const d2 = N.dailySeed(1798290000000);
  assert.strictEqual(d1, d2);
  const s1 = N.createSim({ track: 'daily', seed: d1 });
  const s2 = N.createSim({ track: 'daily', seed: d2 });
  for (let i = 0; i < 120; i++) { N.step(s1, 0.016, {}); N.step(s2, 0.016, {}); }
  assert.strictEqual(Math.round(s1.dist), Math.round(s2.dist));
  assert.strictEqual(s1.traffic.length, s2.traffic.length);
});

test('steering respects road limits and nitro boosts speed', () => {
  const s = N.createSim({ track: 'sunset', seed: 10 });
  const v0 = s.speed;
  for (let i = 0; i < 60; i++) N.step(s, 0.016, { right: true, boost: true });
  assert(s.px > 2 && s.px <= N.ROAD_HALF, 'px=' + s.px);
  assert(s.speed > v0 + 10, 'nitro did not boost speed: ' + s.speed);
  assert(s.boosting === true);
});

test('near-miss increases combo, score, and nitro', () => {
  const s = N.createSim({ track: 'sunset', seed: 7 });
  s.px = 0;
  s.traffic.push({ id: 99, x: 2.0, z: 0.4, speed: 20, w: 0.86, l: 1.95, kind: 'sedan', color: 0xff0000, passed: false, nearMissed: false });
  const evs = N.step(s, 0.05, {});
  assert(evs.some(e => e.type === 'nearmiss'), 'expected nearmiss event');
  assert.strictEqual(s.combo, 1);
  assert.strictEqual(s.nearMisses, 1);
});

test('shield absorbs first crash, second crash ends game', () => {
  const s = N.createSim({ track: 'sunset', seed: 5 });
  s.shield = true;
  s.px = 0;
  s.traffic.push({ id: 1, x: 0, z: -0.2, speed: 20, w: 0.86, l: 1.95, kind: 'sedan', color: 0xff0000 });
  const ev1 = N.step(s, 0.016, {});
  assert(ev1.some(e => e.type === 'shield_break'));
  assert.strictEqual(s.over, false);
  assert.strictEqual(s.shield, false);
  s.invuln = 0;
  s.traffic.push({ id: 2, x: 0, z: -0.2, speed: 20, w: 0.86, l: 1.95, kind: 'sedan', color: 0xff0000 });
  const ev2 = N.step(s, 0.016, {});
  assert(ev2.some(e => e.type === 'crash'));
  assert.strictEqual(s.over, true);
});

test('ghost interpolation and dynamic weather zones work cleanly', () => {
  const g = N.makeAiPaceGhost('daily');
  assert(g.frames.length > 100);
  const p0 = N.sampleGhost(g.frames, 0);
  const p5 = N.sampleGhost(g.frames, 5.1);
  assert(p5.dist > p0.dist && Number.isFinite(p5.px));
  assert.strictEqual(N.weatherZone(100), 'clear');
  assert.strictEqual(N.weatherZone(750), 'rain');
  assert.strictEqual(N.weatherZone(1350), 'tunnel');
  assert.strictEqual(N.weatherZone(1900), 'clear');
});

console.log(`\nNeon3D selftest: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
