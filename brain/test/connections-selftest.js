// 베니 두뇌 랩 — 4×4 연상 묶기 (Connections) 단위 테스트
const assert = require("assert");
const BC = require("../connections.js");

// 1. 24개 보드 전체 무결성 검증 (각 보드 정확히 4그룹 × 4단어 = 중복 없는 16단어)
assert.ok(BC.PUZZLES.length >= 24, `Expected >=24 puzzles, got ${BC.PUZZLES.length}`);
const seenIds = new Set();
for (const p of BC.PUZZLES) {
  assert.ok(!seenIds.has(p.id), `Duplicate puzzle id ${p.id}`);
  seenIds.add(p.id);
  assert.strictEqual(p.groups.length, 4, `Puzzle ${p.id} must have 4 groups`);
  const words = new Set();
  for (const g of p.groups) {
    assert.ok(g.title && g.title.length > 0);
    assert.strictEqual(g.words.length, 4, `Puzzle ${p.id} group ${g.title} must have 4 words`);
    for (const w of g.words) {
      assert.ok(!words.has(w), `Duplicate word '${w}' in puzzle ${p.id}`);
      words.add(w);
    }
  }
  assert.strictEqual(words.size, 16, `Puzzle ${p.id} must have 16 unique words`);
}

// 2. 1개 아까움 + 중복 시도 무차감 + 정답 클리어 검증
const st = BC.createBoard(0, 123);
// 3개는 그룹0, 1개는 그룹1 → one_away
const g0 = st.groups[0].words;
const g1 = st.groups[1].words;
BC.toggleWord(st, g0[0]);
BC.toggleWord(st, g0[1]);
BC.toggleWord(st, g0[2]);
BC.toggleWord(st, g1[0]);
const r1 = BC.submitGuess(st);
assert.strictEqual(r1.kind, "one_away");
assert.strictEqual(st.mistakesLeft, 3);

// 같은 조합 재시도 → 중복으로 실수 차감 없음
const rDup = BC.submitGuess(st);
assert.strictEqual(rDup.kind, "duplicate");
assert.strictEqual(st.mistakesLeft, 3);

// 힌트 & 공유 이모지 문자열 검증
const hint = BC.getHint(st);
assert.ok(hint && hint.title && hint.sampleWord);

// 4그룹 모두 정확히 풀기 → won
BC.deselectAll(st);
for (const g of st.groups) {
  for (const w of g.words) BC.toggleWord(st, w);
  const res = BC.submitGuess(st);
  assert.strictEqual(res.kind, "match");
}
assert.strictEqual(st.status, "won");
assert.strictEqual(st.remaining.length, 0);
assert.strictEqual(BC.getHint(st), null);
const share = BC.getShareText(st);
assert.ok(share.includes("🟨🟨🟨🟨") && share.includes("🟪🟪🟪🟪"), "Share text must include tier emoji rows");

console.log(`PASS brain connections selftest (${BC.PUZZLES.length} puzzles x 16 unique words, one_away, dup-guard, hint, share, win)`);
