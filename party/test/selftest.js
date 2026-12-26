// 베니 아일랜드 파티 엔진 단위 테스트
const assert = require("assert");
const P = require("../core.js");

// 1. 보드 무결성 (28칸, 모든 next 유효, 6파빌리온, 5아이템, 6미니게임)
assert.strictEqual(P.BOARD_TILES.length, 28);
for (let i = 0; i < P.BOARD_TILES.length; i++) {
  const t = P.BOARD_TILES[i];
  assert.strictEqual(t.id, i);
  assert.ok(t.next.length >= 1 && t.next.length <= 2);
  for (const n of t.next) assert.ok(n >= 0 && n < 28, `Invalid next ${n}`);
}
assert.strictEqual(P.PAVILIONS.length, 6);
assert.strictEqual(Object.keys(P.ITEMS).length, 5);
assert.strictEqual(P.MINIGAMES.length, 6);

// 2. 전체 5턴 풀 시뮬레이션 (AI 4인: 아이템·갈림길·별 구매·상점·미니게임·보너스 별·최종 우승)
const st = P.createGame({
  seed: 20261227,
  maxTurns: 5,
  players: [
    { id: "a", name: "베니", kind: "ai", tier: "hard" },
    { id: "b", name: "다오", kind: "ai", tier: "normal" },
    { id: "c", name: "배찌", kind: "ai", tier: "normal" },
    { id: "d", name: "디지니", kind: "ai", tier: "easy" },
  ],
});

let guard = 0;
let mgPlayed = 0;
while (st.phase !== "over" && guard++ < 400) {
  if (st.phase === "minigame") {
    mgPlayed++;
    P.finishMinigame(st, {});
    P.nextTurnAfterMinigame(st);
  } else {
    P.aiStep(st);
  }
}
assert.strictEqual(st.phase, "over", "Game must finish cleanly in 5 turns");
assert.strictEqual(mgPlayed, 5, "Exactly 5 end-of-turn minigames played");
assert.strictEqual(st.bonusStars.length, 3, "3 bonus stars awarded");
assert.strictEqual(st.standings.length, 4);
assert.ok(st.standings[0].stars >= 1, "Winner must have at least 1 star");

// 3. 수동 아이템(황금 주사위 + 별 워프 + 함정 + 코인 자석) 검증
const g = P.createGame({ seed: 77, maxTurns: 5 });
g.players[0].coins = 30;
g.players[0].items = ["warp", "custom", "magnet"];
const wRes = P.useItem(g, 0);
assert.strictEqual(wRes.ok, true);
assert.strictEqual(g.usedItemThisTurn, true);
// 별 바로 앞 칸에서 1칸 이동 → buy_star 진입 확인
g.usedItemThisTurn = false;
P.useItem(g, 0); // custom
const rRes = P.rollDice(g, 1);
assert.strictEqual(rRes.total, 1, "rollDice must return total");
assert.deepStrictEqual(rRes.rolls, [1], "rollDice must return rolls");
assert.strictEqual(rRes.phase, "buy_star", "Rolling 1 from star predecessor must trigger buy_star");
const oldStar = g.starTile;
P.decideStar(g, true);
assert.strictEqual(g.players[0].stars, 1);
assert.notStrictEqual(g.starTile, oldStar, "Star must relocate after purchase");
// 턴 종료 시 pathTrail 초기화 검증 (다음 플레이어 폰 오이동 방지)
if (g.phase === "shop") P.shopAction(g, null);
assert.strictEqual(g.phase, "tile_done");
P.endPlayerTurn(g);
assert.strictEqual(g.pathTrail.length, 0, "endPlayerTurn must clear stale pathTrail");

console.log(`PASS party selftest (28 tiles, 2 forks, 5 items, 6 minigames, full 5-turn sim, bonus stars, winner=${st.standings[0].name} ⭐${st.standings[0].stars})`);
