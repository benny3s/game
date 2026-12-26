// 베니 웨이브랭스 핵심 엔진 단위 테스트
const assert = require("assert");
const W = require("../core.js");

// 1. 카드 풀 검증 (56장, 중복 ID 없음, 5개 앵커)
assert.ok(W.CARDS.length >= 50, `Expected >=50 cards, got ${W.CARDS.length}`);
const ids = new Set(W.CARDS.map(c => c.id));
assert.strictEqual(ids.size, W.CARDS.length, "Duplicate card IDs");
for (const c of W.CARDS) {
  assert.ok(c.left && c.right, "Missing spectrum ends");
  assert.strictEqual(c.anchors.length, 5, `Card ${c.id} should have 5 anchors`);
}

// 2. 점수 판정 대역 검증 (4 / 3 / 2 / 0)
assert.strictEqual(W.scoreDial(90, 90).points, 4);
assert.strictEqual(W.scoreDial(90, 95).points, 4);
assert.strictEqual(W.scoreDial(90, 96).points, 3);
assert.strictEqual(W.scoreDial(90, 103).points, 3);
assert.strictEqual(W.scoreDial(90, 104).points, 2);
assert.strictEqual(W.scoreDial(90, 113).points, 2);
assert.strictEqual(W.scoreDial(90, 114).points, 0);

// 3. TV / 요원 무누출 publicView 검증
const st = W.createGame({ mode: "coop", seed: 20261227, maxRounds: 3 });
assert.strictEqual(W.publicView(st, { role: "tv" }).targetAngle, null, "TV must not see target during clue");
assert.strictEqual(W.publicView(st, { role: "operative" }).targetAngle, null, "Operative must not see target during clue");
assert.strictEqual(W.publicView(st, { role: "psychic" }).targetAngle, st.targetAngle, "Psychic sees target");

const clue = W.aiClue(st);
assert.ok(clue && clue.length > 0, "AI clue generated");
assert.strictEqual(W.submitClue(st, clue, "AI").ok, true);
assert.strictEqual(W.publicView(st, { role: "tv" }).targetAngle, null, "TV must not see target during guess");
assert.strictEqual(W.publicView(st, { role: "operative" }).targetAngle, null, "Operative must not see target during guess");

// 정확히 맞추고 reveal 시에는 공개
W.setDial(st, st.targetAngle);
const locked = W.lockGuess(st, "베니");
assert.strictEqual(locked.ok, true);
assert.strictEqual(locked.result.points, 4);
assert.strictEqual(W.publicView(st, { role: "tv" }).targetAngle, st.targetAngle, "TV sees target on reveal");

// 3라운드 끝까지 진행 → over
W.nextRound(st);
W.submitClue(st, "중간", "AI");
W.setDial(st, st.targetAngle + 10);
W.lockGuess(st, "베니");
W.nextRound(st);
W.submitClue(st, "오른쪽", "AI");
W.setDial(st, W.aiGuess(st, "hard"));
W.lockGuess(st, "베니");
assert.strictEqual(st.phase, "over");
assert.strictEqual(st.winner, "COOP");
assert.strictEqual(st.history.length, 3);

// 4. VS 모드 보너스 사이드베팅 검증
const vs = W.createGame({ mode: "vs", seed: 777, winScore: 4 });
vs.targetAngle = 40;
W.submitClue(vs, "차갑다", "R");
W.setDial(vs, 60); // diff=20 => 2점, 실제 목표는 더 왼쪽(40 < 60)
W.setSideBet(vs, "left");
const vr = W.lockGuess(vs, "R요원");
assert.strictEqual(vr.result.points, 2);
assert.strictEqual(vr.result.sideBonusHit, true);
assert.strictEqual(vs.scores.R, 2);
assert.strictEqual(vs.scores.B, 1);

// 5. 커스텀 스펙트럼 덱 파싱 & 우선 출제 검증
const custom = W.parseCustomCards("집밥|미슐랭\n아침형|올빼미\n잘못된줄\n");
assert.strictEqual(custom.length, 2);
const cg = W.createGame({ mode: "coop", seed: 12, customCards: custom });
assert.ok(cg.card.id.startsWith("custom_"), "Custom cards should play first");
assert.ok(W.aiClue(cg).length > 0, "AI clue works on custom cards too");

console.log(`PASS wavelength selftest (${W.CARDS.length} cards, scoring, TV zero-leak, coop + vs sidebet, custom deck)`);
