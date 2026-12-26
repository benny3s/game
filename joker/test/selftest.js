// 베니 조커 홀덤 엔진 단위 테스트
const assert = require("assert");
const J = require("../core.js");

const c = (suit, rank, enh = null) => ({ id: Math.random(), suit, rank, enh });

// 1. 10종 포커 족보 모두 정확 판별 검증
assert.strictEqual(J.evaluateHand([c("S",14),c("S",13),c("S",12),c("S",11),c("S",10)]).type, "royal_flush");
assert.strictEqual(J.evaluateHand([c("H",9),c("H",8),c("H",7),c("H",6),c("H",5)]).type, "straight_flush");
assert.strictEqual(J.evaluateHand([c("S",7),c("H",7),c("D",7),c("C",7),c("S",2)]).type, "four_kind");
assert.strictEqual(J.evaluateHand([c("S",13),c("H",13),c("D",13),c("C",4),c("S",4)]).type, "full_house");
assert.strictEqual(J.evaluateHand([c("D",14),c("D",10),c("D",8),c("D",5),c("D",2)]).type, "flush");
assert.strictEqual(J.evaluateHand([c("S",14),c("H",5),c("D",4),c("C",3),c("S",2)]).type, "straight"); // A-2-3-4-5 휠
assert.strictEqual(J.evaluateHand([c("S",9),c("H",9),c("D",9),c("C",4),c("S",2)]).type, "three_kind");
assert.strictEqual(J.evaluateHand([c("S",11),c("H",11),c("D",6),c("C",6),c("S",2)]).type, "two_pair");
assert.strictEqual(J.evaluateHand([c("S",10),c("H",10),c("D",4)]).type, "one_pair");
assert.strictEqual(J.evaluateHand([c("S",14),c("H",8)]).type, "high_card");

// 2. 조커 시너지 + 클리어 → 상점 진입 → 조커/행성 구매 & 판매 & 리롤 & 다음 블라인드
assert.strictEqual(J.JOKERS.length, 20);
const st = J.createGame({ daily: true, seed: 20261227 });
const st2 = J.createGame({ daily: true, seed: 20261227 });
assert.deepStrictEqual(st.hand.map(x => `${x.suit}${x.rank}`), st2.hand.map(x => `${x.suit}${x.rank}`), "Daily seed must be deterministic");

// 강력한 조커 주입 후 플러시로 300점 단번에 돌파
st.jokers.push(J.JOKERS.find(j => j.id === "droll"), J.JOKERS.find(j => j.id === "benny_crown"));
st.hand = [
  { id: 1, suit: "H", rank: 14, enh: null },
  { id: 2, suit: "H", rank: 13, enh: null },
  { id: 3, suit: "H", rank: 11, enh: null },
  { id: 4, suit: "H", rank: 9,  enh: null },
  { id: 5, suit: "H", rank: 7,  enh: null },
];
for (let id = 1; id <= 5; id++) assert.strictEqual(J.toggleSelect(st, id), true);
const played = J.playSelected(st);
assert.strictEqual(played.ok, true);
assert.ok(played.result.total > 1000, `Expected >1000 with Flush+Droll+Crown, got ${played.result.total}`);
assert.strictEqual(st.phase, "shop", "Clearing blind must open shop");

// 상점 행성 구매 + 조커 판매 + 다음 블라인드
const pBuy = J.buyPlanet(st, 0);
assert.strictEqual(pBuy.ok, true);
assert.strictEqual(pBuy.newLv, 2);

const sellRes = J.sellJoker(st, 0);
assert.strictEqual(sellRes.ok, true);
assert.strictEqual(st.jokers.length, 1);

assert.strictEqual(J.nextBlind(st).ok, true);
assert.strictEqual(st.phase, "play");
assert.strictEqual(st.blindIdx, 1);
assert.strictEqual(st.hand.length, 8);

// 3. 덱 요약 & 다음 보스 예고 검증
const dSum = J.getDeckSummary(st);
assert.strictEqual(dSum.drawTotal + dSum.handTotal, dSum.fullTotal);
assert.strictEqual(dSum.bySuit.S + dSum.bySuit.H + dSum.bySuit.D + dSum.bySuit.C, dSum.drawTotal);
const bossPv = J.nextBossPreview(st);
assert.ok(bossPv && bossPv.mod && bossPv.mod.name && bossPv.isNextNow === true);

console.log(`PASS joker selftest (10 hands, 20 jokers, daily determinism, Chips*Mult=${played.result.total}, shop/planet/blind, deck-summary, boss-preview)`);
