// 베니 냥합치기 물리 엔진 단위 테스트
const assert = require("assert");
const S = require("../core.js");

// 1. 11단계 티어 검증 (반지름 단조 증가)
assert.strictEqual(S.TIERS.length, 11);
for (let i = 1; i < S.TIERS.length; i++) {
  assert.ok(S.TIERS[i].r > S.TIERS[i - 1].r, "Radius must increase strictly");
}

// 2. 결정론적 일일 시드 검증
const a = S.createGame({ daily: true, seed: 20261227 });
const b = S.createGame({ daily: true, seed: 20261227 });
assert.strictEqual(a.curTier, b.curTier);
assert.strictEqual(a.nextTier, b.nextTier);

// 3. 낙하 & 바닥 경계 + 합체(같은 티어 둘이 겹치면 tier+1 생성 및 점수 획득)
const g = S.createGame({ seed: 100 });
g.curTier = 2;
g.nextTier = 2;
assert.strictEqual(S.drop(g, 190).ok, true);
assert.strictEqual(g.bodies.length, 1);

// 0.6초 시뮬레이션 → 쿨다운 해소 + 바닥 쪽으로 낙하
for (let i = 0; i < 40; i++) S.step(g, 1 / 60);
assert.strictEqual(g.cooldown, 0);
assert.ok(g.bodies[0].y > S.DROP_Y + 50, "Body should fall under gravity");

// 두 번째 같은 티어(2)를 같은 위치에 투하 → 합체하여 티어 3 생성
assert.strictEqual(S.drop(g, 190).ok, true);
let merged = false;
for (let i = 0; i < 120; i++) {
  const evs = S.step(g, 1 / 60);
  if (evs.some(e => e.type === "merge" && e.tier === 3)) merged = true;
}
assert.strictEqual(merged, true, "Two tier-2 orbs must merge into tier-3");
assert.ok(g.score > 0, "Merge must award score");
assert.strictEqual(g.maxTier, 3);
assert.strictEqual(g.bodies.length, 1);
assert.ok(g.bodies[0].y + g.bodies[0].r <= S.H + 0.5, "Body must stay within floor bounds");

// 4. NaN 안전성 + 흔들기 찬스
assert.strictEqual(S.nudgeBox(g, 1).ok, true);
assert.strictEqual(g.nudgesLeft, 1);
for (let i = 0; i < 30; i++) S.step(g, 1 / 60);
assert.ok(Number.isFinite(g.bodies[0].x) && Number.isFinite(g.bodies[0].y), "Positions must stay finite");

// 5. 위험선 초과 게임오버 검증 (서로 다른 티어로 상자 가득 채우기)
const g2 = S.createGame({ seed: 42 });
const fillSpecs = [
  [10, 96, 424], [9, 285, 435],
  [8, 95, 260],  [7, 260, 285],
  [9, 100, 120], [8, 255, 130],
  [6, 180, 60],
];
let fid = 90;
for (const [tier, x, y] of fillSpecs) {
  const r = S.TIERS[tier].r;
  g2.bodies.push({ id: fid++, tier, r, mass: r * r, x, y, vx: 0, vy: 0, ang: 0, omega: 0, age: 2.0, pop: 0 });
}
for (let i = 0; i < 200 && !g2.over; i++) S.step(g2, 1 / 60);
assert.strictEqual(g2.over, true, "Overflow above DANGER_Y must trigger game over");

console.log("PASS suika selftest (11 tiers, daily determinism, physics bounds, merge evolution, nudge, overflow game-over)");
