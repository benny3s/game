// 베니 홀 시티 엔진 단위 테스트
const assert = require("assert");
const H = require("../core.js");

// 1. 5개 테마 맵 생성 무결성 & 비NaN 바운드 검증
for (const tid of Object.keys(H.THEMES)) {
  const m = H.generateMap(tid, 20261227, "battle");
  assert.ok(m.props.length >= 160, `Theme ${tid} too few props: ${m.props.length}`);
  for (const p of m.props) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), `NaN coord in ${tid}`);
    assert.ok(Math.abs(p.x) <= H.PLAY_BOUND + 0.01 && Math.abs(p.z) <= H.PLAY_BOUND + 0.01, `Out of bounds in ${tid}`);
    assert.ok(H.PROP_TYPES[p.type], `Unknown prop type ${p.type}`);
  }
}

// 2. 결정론적 시드 검증
const m1 = H.generateMap("seoul", 999, "allin");
const m2 = H.generateMap("seoul", 999, "allin");
assert.strictEqual(m1.props.length, m2.props.length);
assert.strictEqual(m1.props[10].x, m2.props[10].x);
assert.strictEqual(m1.props[10].type, m2.props[10].type);

// 3. Battle 모드: 레벨업 · PvP 삼키기 · 리스폰 검증
const b = H.createGame({
  mode: "battle",
  themeId: "seoul",
  seed: 42,
  players: [
    { id: "p0", name: "베니", kind: "human" },
    { id: "p1", name: "다오", kind: "human" },
  ],
  totalSlots: 6,
});
assert.strictEqual(b.holes.length, 6, "Battle mode fills AI up to 6 holes");
// 베니에게 근처 작은 프롭 10개 강제 배치 후 흡수 -> 레벨업 확인
b.props = [];
for (let i = 0; i < 12; i++) {
  b.props.push({ id: i + 1, type: "cone", tier: 1, x: b.holes[0].x, z: b.holes[0].z, r: 0.45, h: 0.9, rot: 0, state: "idle", fallT: 0, fallBy: -1 });
}
for (let i = 0; i < 40; i++) H.step(b, 0.03);
assert.ok(b.holes[0].swallowed >= 10, "Should swallow cones");
assert.ok(b.holes[0].lv >= 2, `Should level up >=2, got ${b.holes[0].lv}`);

// PvP 먹기 & 리스폰 검증
b.holes[0].r = 4.5; b.holes[0].baseR = 4.5; b.holes[0].x = 0; b.holes[0].z = 0; b.holes[0].shieldTimer = 0;
b.holes[1].r = 1.6; b.holes[1].baseR = 1.6; b.holes[1].x = 0.5; b.holes[1].z = 0; b.holes[1].shieldTimer = 0;
const pvpEvs = H.step(b, 0.03);
assert.ok(pvpEvs.some(e => e.type === "pvp_eat" && e.predatorIdx === 0 && e.victimIdx === 1));
assert.strictEqual(b.holes[1].alive, false);
assert.strictEqual(b.holes[0].kills, 1);
for (let i = 0; i < 110; i++) H.step(b, 0.03);
assert.strictEqual(b.holes[1].alive, true, "Victim should respawn after 2.8s");

// 4. All-in-Hole 모드: 목표 4종 클리어 · 부스터 4종 · 시간 +15초 · 폭탄 스턴 검증
const ai = H.createGame({ mode: "allin", themeId: "fab", seed: 77, players: [{ id: "p0", name: "베니", kind: "human" }] });
assert.strictEqual(ai.targets.length, 4, "All-in mode must pick 4 targets");
assert.strictEqual(H.useBooster(ai, 0, "freeze").ok, true);
const tBefore = ai.timeLeft;
H.step(ai, 0.05);
assert.strictEqual(ai.timeLeft, tBefore, "Freeze booster must pause countdown");
assert.strictEqual(H.useBooster(ai, 0, "grow").ok, true);
assert.strictEqual(H.useBooster(ai, 0, "magnet").ok, true);
assert.strictEqual(H.useBooster(ai, 0, "compass").ok, true);
assert.ok(H.findNearestTarget(ai, ai.holes[0]) !== null, "Compass target must exist");

// 시간 +15초 & 폭탄 기믹 검증
ai.freezeTimer = 0;
ai.timeLeft = 50;
ai.props = [
  { id: 500, type: "hourglass", tier: 1, x: ai.holes[0].x, z: ai.holes[0].z, r: 0.8, h: 1.9, rot: 0, state: "idle", fallT: 0, fallBy: -1 },
  { id: 501, type: "bomb", tier: 1, x: ai.holes[0].x + 0.1, z: ai.holes[0].z, r: 0.9, h: 1.7, rot: 0, state: "idle", fallT: 0, fallBy: -1 },
];
const gEvs = H.step(ai, 0.03);
assert.ok(ai.timeLeft > 64, `Hourglass must add +15s, got ${ai.timeLeft}`);
assert.ok(gEvs.some(e => e.type === "bomb"), "Bomb gimmick must trigger");
assert.ok(ai.holes[0].stunTimer > 0, "Bomb must stun player briefly");

// 목표 완료 시 승리
for (const tg of ai.targets) tg.got = tg.need;
H.step(ai, 0.03);
assert.strictEqual(ai.phase, "won", "All targets complete must trigger win");

// 5. Katamari (굴려라) 모드: 부착 이벤트 & 성장 검증
const kt = H.createGame({ mode: "katamari", themeId: "island", seed: 12 });
kt.props = [{ id: 1, type: "umbrella", tier: 1, x: kt.holes[0].x, z: kt.holes[0].z, r: 0.85, h: 1.9, rot: 0, state: "idle", fallT: 0, fallBy: -1 }];
const r0 = kt.holes[0].r;
const kEvs = H.step(kt, 0.03);
assert.ok(kEvs.some(e => e.type === "attach" && e.propId === 1), "Katamari must emit attach event");
assert.ok(kt.holes[0].r > r0, "Katamari ball must grow after attaching prop");

// 6. 커스텀 맵 검증 · XSS 살균 · JSON 왕복
const bad = H.validateCustomMap({ name: "<script>alert(1)</script>", themeId: "invalid", props: [{ type: "cone", x: 1, z: 2 }] });
assert.strictEqual(bad.ok, false, "Too few props rejected");
const rawCustom = {
  name: "<b>강남역 테스트</b>",
  themeId: "seoul",
  timeLimit: 999,
  props: Array.from({ length: 8 }, (_, i) => ({ type: i === 0 ? "seoul_tower" : "taxi", x: i * 4 - 14, z: 0 })),
};
const okMap = H.validateCustomMap(rawCustom);
assert.strictEqual(okMap.ok, true);
assert.ok(!okMap.map.name.includes("<") && !okMap.map.name.includes(">"), "XSS tags stripped");
assert.strictEqual(okMap.map.timeLimit, 300, "timeLimit clamped");
const round = H.parseCustomMapJson(H.serializeCustomMap(okMap.map));
assert.strictEqual(round.ok, true);
assert.strictEqual(round.map.props.length, 8);

// 7. 스냅샷 압축/복원 검증 (boosters + compass 포함)
const snap = H.makeSnapshot(b);
const b2 = H.createGame({ mode: "battle", themeId: "seoul", seed: 42, players: [{ id: "p0", name: "베니", kind: "human" }, { id: "p1", name: "다오", kind: "human" }], totalSlots: 6 });
H.applySnapshot(b2, snap);
assert.strictEqual(b2.holes[0].kills, b.holes[0].kills);
assert.strictEqual(b2.holes[0].score, b.holes[0].score);

// 8. Tier 3 QA 회귀 테스트: 6인 allin/katamari · bo/compass 스냅샷 · 기믹/고티어 전용 커스텀 맵 · removedPairs
const sixPlayers = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: `유저${i}`, kind: "human" }));
const ai6 = H.createGame({ mode: "allin", themeId: "seoul", seed: 101, players: sixPlayers });
assert.strictEqual(ai6.holes.length, 6, "6P allin must keep all 6 players");
const kt6 = H.createGame({ mode: "katamari", themeId: "voxel", seed: 102, players: sixPlayers });
assert.strictEqual(kt6.holes.length, 6, "6P katamari must keep all 6 players");
H.useBooster(ai6, 5, "compass");
H.useBooster(ai6, 5, "grow");
const aiSnap = H.makeSnapshot(ai6);
const ai6Guest = H.createGame({ mode: "allin", themeId: "seoul", seed: 101, players: sixPlayers });
H.applySnapshot(ai6Guest, aiSnap);
assert.strictEqual(ai6Guest.boosters[5].compass, 1, "Snapshot must sync booster inventory");
assert.ok(ai6Guest.holes[5].compassTimer > 0, "Snapshot must sync compassTimer");

// 기믹 전용 커스텀 맵 -> allin 폴백 타겟 생성
const gimMap = { name: "폭탄천국", themeId: "seoul", props: Array.from({ length: 8 }, (_, i) => ({ type: i % 2 === 0 ? "bomb" : "xp_bolt", x: i * 4 - 14, z: 0 })) };
const aiGim = H.createGame({ mode: "allin", customMap: gimMap, seed: 202 });
assert.ok(aiGim.targets.length > 0, "Gimmick-only custom map in allin must get fallback targets");

// 고티어 전용 커스텀 맵 -> 시작 레벨 자동 상향
const hiMap = { name: "타워천국", themeId: "seoul", props: Array.from({ length: 8 }, (_, i) => ({ type: "seoul_tower", x: i * 8 - 28, z: 0 })) };
const aiHi = H.createGame({ mode: "allin", customMap: hiMap, seed: 203 });
assert.ok(aiHi.targets.length > 0, "High-tier custom map must have targets");
assert.ok(aiHi.holes[0].maxTier >= 5, `High-tier custom map must auto-raise maxTier >= 5, got ${aiHi.holes[0].maxTier}`);

// removedPairs 추적 검증 (katamari & battle)
assert.ok(Array.isArray(kt.removedPairs) && kt.removedPairs.length === 1 && kt.removedPairs[0][0] === 1 && kt.removedPairs[0][1] === 0, "Katamari removedPairs must track [propId, holeIdx]");
assert.ok(Array.isArray(b.removedPairs) && b.removedPairs.length >= 10 && b.removedPairs[0][1] === 0, "Battle removedPairs must track [propId, holeIdx]");

console.log(`PASS hole selftest (5 themes, determinism, battle PvP+respawn, allin 4-target+4-boosters+bomb+hourglass, katamari attach, custom map XSS-safe JSON, snapshot+QA regressions)`);
