// 베니 네온 서바이버 엔진 단위 테스트
const assert = require("assert");
const SV = require("../core.js");

// 1. 결정론적 일일 시드 + 즉각 웰컴 웨이브 검증
const a = SV.createGame({ daily: true, seed: 20261227 });
const b = SV.createGame({ daily: true, seed: 20261227 });
assert.strictEqual(a.enemies.length, 5, "Opening ring must spawn 5 welcome drones immediately");
SV.setInput(a, 1, 0);
SV.setInput(b, 1, 0);
for (let i = 0; i < 60; i++) { SV.step(a, 1 / 60); SV.step(b, 1 / 60); }
assert.strictEqual(a.player.x, b.player.x);
assert.strictEqual(a.enemies.length, b.enemies.length);

// 1-b. 필드 픽업(회복킷 · 메가 자석 · EMP 폭탄) 검증
const gp = SV.createGame({ seed: 55 });
gp.player.hp = 50;
SV.spawnPickup(gp, 0, 0, "heal");
const pkHeal = SV.step(gp, 0.02);
assert.ok(pkHeal.some(e => e.type === "pickup" && e.kind === "heal"));
assert.strictEqual(gp.player.hp, 85, "Heal pickup must restore +35 HP");

gp.gems.push({ id: 999, x: 400, y: 0, val: 5, big: false, pulled: false });
SV.spawnPickup(gp, 0, 0, "magnet");
SV.step(gp, 0.02);
assert.strictEqual(gp.gems[0].pulled, true, "Magnet pickup must pull all XP gems");

SV.spawnPickup(gp, 0, 0, "emp");
const beforeCnt = gp.enemies.length;
const pkEmp = SV.step(gp, 0.02);
assert.ok(pkEmp.some(e => e.type === "pickup" && e.kind === "emp"));
assert.ok(gp.enemies.length < beforeCnt, "EMP pickup must clear nearby opening drones");

// 2. 무기 발사 → 적 처치 → 보석 획득 → 레벨업 → 3택 강화
const g = SV.createGame({ seed: 77 });
g.enemies.push({ id: 900, kind: "drone", x: 100, y: 0, r: 13, hp: 10, maxHp: 10, spd: 50, dmg: 5, color: "#fff", xp: 15, pts: 20, hitFlash: 0, slow: 0, orbitCd: 0, boss: false });
let leveled = false;
for (let i = 0; i < 180; i++) {
  const evs = SV.step(g, 1 / 60);
  if (g.phase === "levelup") { leveled = true; break; }
  // 보석 쪽으로 이동
  if (g.gems.length > 0) SV.setInput(g, g.gems[0].x - g.player.x, g.gems[0].y - g.player.y);
}
assert.ok(g.kills >= 1, "Weapon must kill nearby enemy");
assert.strictEqual(leveled, true, "Collecting XP gem must trigger levelup");
assert.strictEqual(g.choices.length, 3, "Levelup must offer 3 choices");

const pick = SV.chooseUpgrade(g, 0);
assert.strictEqual(pick.ok, true);
assert.strictEqual(g.phase, "play");

// 3. 보스 출현 (90초) 검증
g.time = 89.95;
const bossEvs = SV.step(g, 0.1);
assert.ok(bossEvs.some(e => e.type === "boss"), "Boss must spawn at 90s");
assert.ok(g.enemies.some(e => e.boss), "Boss entity present");

// 4. 5분(300초) 생존 승리 검증
g.time = 299.95;
const winEvs = SV.step(g, 0.1);
assert.strictEqual(g.phase, "won");
assert.ok(winEvs.some(e => e.type === "win"));

// 5. 플레이어 사망 게임오버 검증
const g2 = SV.createGame({ seed: 9 });
g2.player.hp = 5;
g2.enemies.push({ id: 1, kind: "tank", x: 5, y: 0, r: 20, hp: 100, maxHp: 100, spd: 50, dmg: 20, color: "#fff", xp: 1, pts: 1, hitFlash: 0, slow: 0, orbitCd: 0, boss: false });
SV.step(g2, 0.05);
assert.strictEqual(g2.phase, "over");

console.log("PASS survivor selftest (daily determinism, weapons/kill/XP/3-choice levelup, boss spawn, 5-min win, gameover)");
