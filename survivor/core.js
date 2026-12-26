/* 베니 네온 서바이버 — 5분 생존 뱀서라이크 액션 로그라이트 엔진 (UMD)
   · 6종 자동 무기 + 4종 패시브 · 4종 적 + 3회 보스 웨이브 · 자석 XP 보석 · 3택 레벨업 · 일일 시드 */
(function (root) {
  "use strict";

  const WIN_TIME = 300; // 5분 (300초) 생존 시 승리!
  const MAX_ENEMIES = 140;
  const MAX_GEMS = 200;
  const MAX_BULLETS = 160;

  const UPGRADES = {
    bolt:      { id: "bolt",      kind: "weapon", em: "⚡", name: "플라즈마 볼트",  maxLv: 5, desc: "가장 가까운 적에게 관통 레이저 발사 (레벨↑: 연사·발사수·관통)" },
    orbit:     { id: "orbit",     kind: "weapon", em: "🌀", name: "네온 오비탈",    maxLv: 5, desc: "주위를 공전하는 에너지 구체가 적을 갈아버립니다" },
    nova:      { id: "nova",      kind: "weapon", em: "💥", name: "충격파 노바",    maxLv: 5, desc: "주기적으로 주변 전체에 강력한 원형 폭발 충격파" },
    lightning: { id: "lightning", kind: "weapon", em: "🌩️", name: "체인 라이트닝",  maxLv: 5, desc: "하늘에서 즉발 벼락을 내려 무작위 적을 감전시킵니다" },
    missile:   { id: "missile",   kind: "weapon", em: "🚀", name: "호밍 미사일",    maxLv: 5, desc: "적을 추적해 범위 폭발하는 유도 미사일 발사" },
    frost:     { id: "frost",     kind: "weapon", em: "❄️", name: "서리 오라",      maxLv: 5, desc: "주변 적에게 지속 냉기 피해 + 이동속도 40% 감속" },
    might:     { id: "might",     kind: "passive", em: "💪", name: "파워 증폭",     maxLv: 5, desc: "모든 무기 공격력 +20%" },
    haste:     { id: "haste",     kind: "passive", em: "👟", name: "터보 부스터",   maxLv: 5, desc: "이동속도 +14% & 무기 쿨다운 7% 단축" },
    magnet:    { id: "magnet",    kind: "passive", em: "🧲", name: "하이퍼 자석",   maxLv: 5, desc: "경험치 보석 흡수 범위 +45%" },
    vital:     { id: "vital",     kind: "passive", em: "❤️", name: "나노 아머",     maxLv: 5, desc: "최대 체력 +25 & 즉시 체력 35 회복" },
  };

  const BOSS_TIMES = [
    { t: 90,  name: "👑 네온 가디언",   hp: 420,  r: 30, spd: 84,  dmg: 22, color: "#f43f5e", xp: 60 },
    { t: 180, name: "👑 사이버 히드라", hp: 920,  r: 34, spd: 96,  dmg: 28, color: "#a855f7", xp: 100 },
    { t: 270, name: "👑 오메가 로드",   hp: 1650, r: 38, spd: 106, dmg: 34, color: "#f59e0b", xp: 150 },
  ];

  const PICKUPS = {
    magnet: { id: "magnet", em: "🧲", name: "메가 자석",   color: "#38bdf8" },
    heal:   { id: "heal",   em: "🍗", name: "나노 회복킷", color: "#22c55e" },
    emp:    { id: "emp",    em: "💣", name: "EMP 폭탄",    color: "#facc15" },
  };

  function mulberry32(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function todaySeed() {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }

  function createGame(opts = {}) {
    const daily = !!opts.daily;
    const seed = opts.seed != null ? Number(opts.seed) : (daily ? todaySeed() : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0));
    const st = {
      daily,
      seed,
      _rng: mulberry32(seed),
      nextId: 1,
      time: 0,
      phase: "play", // 'play' | 'levelup' | 'won' | 'over'
      score: 0,
      kills: 0,
      bossesKilled: 0,
      bossIdx: 0,
      player: {
        x: 0, y: 0,
        vx: 0, vy: 0,
        r: 14,
        hp: 100, maxHp: 100,
        invuln: 0,
        level: 1,
        xp: 0,
        xpNext: 12,
        faceAng: 0,
      },
      levels: { bolt: 1 }, // 보유 무기·패시브 레벨 맵
      timers: { bolt: 0.15, nova: 1.5, lightning: 1.2, missile: 1.8, frost: 0.2, spawn: 0.55, pickup: 26 },
      orbitAngle: 0,
      enemies: [],
      bullets: [],
      gems: [],
      pickups: [],
      fx: [], // 시각 이펙트(노바 링, 번개선, 폭발, EMP)
      choices: [],
      input: { dx: 0, dy: 0 },
    };
    // 0:00 오프닝부터 즉각 전투감 — 5마리 웰컴 드론 링 스폰
    for (let i = 0; i < 5; i++) {
      const ang = (Math.PI * 2 * i) / 5 + st._rng() * 0.35;
      const dist = 240 + st._rng() * 55;
      st.enemies.push({
        id: st.nextId++, kind: "drone",
        x: Math.cos(ang) * dist, y: Math.sin(ang) * dist,
        r: 13, hp: 20, maxHp: 20, spd: 82, dmg: 10, color: "#38bdf8",
        xp: 3, pts: 20, hitFlash: 0, slow: 0, orbitCd: 0, boss: false,
      });
    }
    return st;
  }

  function setInput(st, dx, dy) {
    if (!st) return;
    const x = Number(dx) || 0;
    const y = Number(dy) || 0;
    const len = Math.hypot(x, y);
    if (len > 1) { st.input.dx = x / len; st.input.dy = y / len; }
    else { st.input.dx = x; st.input.dy = y; }
  }

  function mightMult(st) { return 1 + (st.levels.might || 0) * 0.2; }
  function cdMult(st) { return Math.max(0.55, 1 - (st.levels.haste || 0) * 0.07); }
  function moveSpeed(st) { return 185 * (1 + (st.levels.haste || 0) * 0.14); }
  function magnetRadius(st) { return 78 * (1 + (st.levels.magnet || 0) * 0.45); }

  function rollChoices(st) {
    const pool = Object.values(UPGRADES).filter(u => (st.levels[u.id] || 0) < u.maxLv);
    if (pool.length === 0) {
      return [{ id: "_heal", kind: "bonus", em: "💚", name: "긴급 나노 수리", curLv: 0, nextLv: 1, desc: "체력 40 회복 + 보너스 300점" }];
    }
    const copy = pool.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(st._rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 3).map(u => ({
      id: u.id,
      kind: u.kind,
      em: u.em,
      name: u.name,
      curLv: st.levels[u.id] || 0,
      nextLv: (st.levels[u.id] || 0) + 1,
      desc: u.desc,
    }));
  }

  function chooseUpgrade(st, idx) {
    if (!st || st.phase !== "levelup") return { ok: false };
    const ch = st.choices[idx];
    if (!ch) return { ok: false };
    if (ch.id === "_heal") {
      st.player.hp = Math.min(st.player.maxHp, st.player.hp + 40);
      st.score += 300;
    } else {
      st.levels[ch.id] = (st.levels[ch.id] || 0) + 1;
      if (ch.id === "vital") {
        st.player.maxHp += 25;
        st.player.hp = Math.min(st.player.maxHp, st.player.hp + 35);
      }
    }
    st.choices = [];
    st.phase = "play";
    return { ok: true, chosen: ch };
  }

  function spawnEnemy(st) {
    if (st.enemies.length >= MAX_ENEMIES) return;
    const t = st.time;
    const ang = st._rng() * Math.PI * 2;
    const dist = 420 + st._rng() * 80;
    const x = st.player.x + Math.cos(ang) * dist;
    const y = st.player.y + Math.sin(ang) * dist;

    const u = st._rng();
    const scale = 1 + t / 110;
    let spec;
    if (t > 120 && u < 0.16) {
      spec = { kind: "tank", r: 20, hp: Math.round(58 * scale), spd: 62, dmg: 16, color: "#a855f7", xp: 6, pts: 45 };
    } else if (t > 60 && u < 0.36) {
      spec = { kind: "dasher", r: 12, hp: Math.round(24 * scale), spd: 128, dmg: 12, color: "#f97316", xp: 4, pts: 30 };
    } else if (t > 25 && u < 0.65) {
      spec = { kind: "swarm", r: 10, hp: Math.round(14 * scale), spd: 108, dmg: 8, color: "#84cc16", xp: 2, pts: 15 };
    } else {
      spec = { kind: "drone", r: 13, hp: Math.round(22 * scale), spd: 86, dmg: 10, color: "#38bdf8", xp: 3, pts: 20 };
    }
    st.enemies.push(Object.assign({ id: st.nextId++, x, y, maxHp: spec.hp, hitFlash: 0, slow: 0, orbitCd: 0, boss: false }, spec));
  }

  function spawnBoss(st, b) {
    const ang = st._rng() * Math.PI * 2;
    st.enemies.push({
      id: st.nextId++,
      kind: "boss",
      name: b.name,
      boss: true,
      x: st.player.x + Math.cos(ang) * 390,
      y: st.player.y + Math.sin(ang) * 390,
      r: b.r,
      hp: b.hp,
      maxHp: b.hp,
      spd: b.spd,
      dmg: b.dmg,
      color: b.color,
      xp: b.xp,
      pts: 500,
      hitFlash: 0,
      slow: 0,
      orbitCd: 0,
    });
  }

  function findNearestEnemy(st, x, y, maxDist = 520) {
    let best = null, bestD2 = maxDist * maxDist;
    for (const e of st.enemies) {
      const dx = e.x - x, dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = e; }
    }
    return best;
  }

  function spawnPickup(st, x, y, forcedKind = null) {
    if (st.pickups.length >= 6) return;
    const kinds = ["magnet", "heal", "emp"];
    const kind = forcedKind || kinds[Math.floor(st._rng() * kinds.length)];
    st.pickups.push({ id: st.nextId++, kind, x, y, age: 0 });
  }

  function damageEnemy(st, e, dmg, events) {
    const actual = Math.max(1, Math.round(dmg));
    e.hp -= actual;
    e.hitFlash = 0.12;
    events.push({ type: "hit", x: e.x, y: e.y - e.r, dmg: actual });
    if (e.hp <= 0 && !e._dead) {
      e._dead = true;
      st.kills += 1;
      st.score += e.pts;
      if (e.boss) {
        st.bossesKilled += 1;
        st.player.hp = Math.min(st.player.maxHp, st.player.hp + 35);
        spawnPickup(st, e.x, e.y, "magnet");
        events.push({ type: "bosskill", name: e.name, x: e.x, y: e.y });
      } else if (e.kind === "tank" && st._rng() < 0.25) {
        spawnPickup(st, e.x, e.y);
      }
      if (st.gems.length < MAX_GEMS) {
        st.gems.push({ id: st.nextId++, x: e.x, y: e.y, val: e.xp, big: e.boss || e.xp >= 6, pulled: false });
      } else {
        // 보석 상한 초과 시 가장 오래된 보석에 경험치 병합
        st.gems[0].val += e.xp;
      }
    }
  }

  function triggerWeapons(st, dt, events) {
    const p = st.player;
    const might = mightMult(st);
    const cd = cdMult(st);

    // 1. 플라즈마 볼트
    const boltLv = st.levels.bolt || 0;
    if (boltLv > 0) {
      st.timers.bolt -= dt;
      if (st.timers.bolt <= 0) {
        const target = findNearestEnemy(st, p.x, p.y, 460);
        if (target && st.bullets.length < MAX_BULLETS) {
          st.timers.bolt = Math.max(0.24, (0.72 - boltLv * 0.08) * cd);
          const count = boltLv >= 4 ? 3 : boltLv >= 2 ? 2 : 1;
          const baseAng = Math.atan2(target.y - p.y, target.x - p.x);
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.18;
            const ang = baseAng + spread;
            st.bullets.push({
              id: st.nextId++,
              kind: "bolt",
              x: p.x, y: p.y,
              vx: Math.cos(ang) * 460,
              vy: Math.sin(ang) * 460,
              r: 5,
              dmg: (16 + boltLv * 7) * might,
              pierce: boltLv >= 3 ? 2 : 1,
              life: 1.1,
              hitIds: new Set(),
            });
          }
          events.push({ type: "shoot" });
        } else {
          st.timers.bolt = 0.15;
        }
      }
    }

    // 2. 네온 오비탈
    const orbLv = st.levels.orbit || 0;
    if (orbLv > 0) {
      st.orbitAngle += (2.4 + orbLv * 0.35) * dt;
      const count = 1 + orbLv;
      const orbR = 68 + orbLv * 8;
      const orbDmg = (14 + orbLv * 6) * might;
      for (let i = 0; i < count; i++) {
        const a = st.orbitAngle + (Math.PI * 2 * i) / count;
        const ox = p.x + Math.cos(a) * orbR;
        const oy = p.y + Math.sin(a) * orbR;
        for (const e of st.enemies) {
          if (e._dead || e.orbitCd > 0) continue;
          const d = Math.hypot(e.x - ox, e.y - oy);
          if (d < e.r + 12) {
            e.orbitCd = 0.28;
            damageEnemy(st, e, orbDmg, events);
          }
        }
      }
    }

    // 3. 충격파 노바
    const novaLv = st.levels.nova || 0;
    if (novaLv > 0) {
      st.timers.nova -= dt;
      if (st.timers.nova <= 0) {
        st.timers.nova = Math.max(1.2, (3.2 - novaLv * 0.32) * cd);
        const rad = 105 + novaLv * 24;
        const dmg = (24 + novaLv * 11) * might;
        st.fx.push({ kind: "nova", x: p.x, y: p.y, r: rad, life: 0.35, maxLife: 0.35 });
        for (const e of st.enemies) {
          if (e._dead) continue;
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist <= rad + e.r) {
            damageEnemy(st, e, dmg, events);
            if (dist > 1) {
              const push = e.boss ? 14 : 42;
              e.x += ((e.x - p.x) / dist) * push;
              e.y += ((e.y - p.y) / dist) * push;
            }
          }
        }
        events.push({ type: "nova" });
      }
    }

    // 4. 체인 라이트닝
    const ltLv = st.levels.lightning || 0;
    if (ltLv > 0) {
      st.timers.lightning -= dt;
      if (st.timers.lightning <= 0) {
        const visible = st.enemies.filter(e => !e._dead && Math.hypot(e.x - p.x, e.y - p.y) < 380);
        if (visible.length > 0) {
          st.timers.lightning = Math.max(0.85, (2.3 - ltLv * 0.25) * cd);
          const strikes = 1 + Math.floor((ltLv + 1) / 2);
          const dmg = (30 + ltLv * 12) * might;
          for (let i = 0; i < strikes && visible.length > 0; i++) {
            const idx = Math.floor(st._rng() * visible.length);
            const tgt = visible.splice(idx, 1)[0];
            damageEnemy(st, tgt, dmg, events);
            st.fx.push({ kind: "bolt", x1: tgt.x + (st._rng() - 0.5) * 30, y1: tgt.y - 220, x2: tgt.x, y2: tgt.y, life: 0.22, maxLife: 0.22 });
          }
          events.push({ type: "lightning" });
        } else {
          st.timers.lightning = 0.25;
        }
      }
    }

    // 5. 호밍 미사일
    const msLv = st.levels.missile || 0;
    if (msLv > 0) {
      st.timers.missile -= dt;
      if (st.timers.missile <= 0) {
        const tgt = findNearestEnemy(st, p.x, p.y, 480);
        if (tgt && st.bullets.length < MAX_BULLETS) {
          st.timers.missile = Math.max(0.9, (2.4 - msLv * 0.26) * cd);
          const count = msLv >= 4 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const a = Math.atan2(tgt.y - p.y, tgt.x - p.x) + (i === 0 ? 0 : 0.45);
            st.bullets.push({
              id: st.nextId++,
              kind: "missile",
              x: p.x, y: p.y,
              vx: Math.cos(a) * 260,
              vy: Math.sin(a) * 260,
              r: 7,
              dmg: (32 + msLv * 13) * might,
              splash: 56 + msLv * 10,
              pierce: 1,
              life: 2.2,
              hitIds: new Set(),
            });
          }
        } else {
          st.timers.missile = 0.25;
        }
      }
    }

    // 6. 서리 오라
    const frLv = st.levels.frost || 0;
    if (frLv > 0) {
      st.timers.frost -= dt;
      if (st.timers.frost <= 0) {
        st.timers.frost = 0.4;
        const rad = 82 + frLv * 18;
        const dmg = (6 + frLv * 4) * might;
        for (const e of st.enemies) {
          if (e._dead) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.r) {
            e.slow = 0.7;
            damageEnemy(st, e, dmg, events);
          }
        }
      }
    }
  }

  function step(st, rawDt = 1 / 60) {
    const events = [];
    if (!st || st.phase !== "play") return events;
    const dt = Math.max(0.001, Math.min(0.05, Number(rawDt) || 1 / 60));
    st.time += dt;
    if (st.time >= WIN_TIME) {
      st.time = WIN_TIME;
      st.score += 1000;
      st.phase = "won";
      events.push({ type: "win" });
      return events;
    }

    // 1. 플레이어 이동
    const p = st.player;
    const spd = moveSpeed(st);
    p.vx = st.input.dx * spd;
    p.vy = st.input.dy * spd;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.vx, p.vy) > 5) p.faceAng = Math.atan2(p.vy, p.vx);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    // 2. 보스 및 일반 웨이브 스폰
    if (st.bossIdx < BOSS_TIMES.length && st.time >= BOSS_TIMES[st.bossIdx].t) {
      const b = BOSS_TIMES[st.bossIdx++];
      spawnBoss(st, b);
      events.push({ type: "boss", name: b.name });
    }
    st.timers.spawn -= dt;
    if (st.timers.spawn <= 0) {
      const interval = Math.max(0.18, 0.92 - st.time * 0.0024);
      st.timers.spawn = interval;
      const batch = st.time > 180 ? 3 : st.time > 75 ? 2 : 1;
      for (let i = 0; i < batch; i++) spawnEnemy(st);
    }

    // 주기적 필드 픽업(자석·회복킷·EMP) 스폰
    st.timers.pickup -= dt;
    if (st.timers.pickup <= 0) {
      st.timers.pickup = 28;
      const ang = st._rng() * Math.PI * 2;
      const dist = 190 + st._rng() * 110;
      spawnPickup(st, p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist);
    }

    // 3. 자동 무기 발동
    triggerWeapons(st, dt, events);

    // 4. 투사체 업데이트 & 충돌
    for (const b of st.bullets) {
      b.life -= dt;
      if (b.kind === "missile") {
        const tgt = findNearestEnemy(st, b.x, b.y, 420);
        if (tgt) {
          const desired = Math.atan2(tgt.y - b.y, tgt.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextA = cur + Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
          b.vx = Math.cos(nextA) * 300;
          b.vy = Math.sin(nextA) * 300;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      for (const e of st.enemies) {
        if (e._dead || b.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.r) {
          b.hitIds.add(e.id);
          if (b.kind === "missile") {
            st.fx.push({ kind: "boom", x: b.x, y: b.y, r: b.splash, life: 0.25, maxLife: 0.25 });
            for (const oe of st.enemies) {
              if (!oe._dead && Math.hypot(oe.x - b.x, oe.y - b.y) <= b.splash + oe.r) {
                damageEnemy(st, oe, b.dmg, events);
              }
            }
            b.life = 0;
            break;
          } else {
            damageEnemy(st, e, b.dmg, events);
            b.pierce -= 1;
            if (b.pierce <= 0) { b.life = 0; break; }
          }
        }
      }
    }
    st.bullets = st.bullets.filter(b => b.life > 0);

    // 5. 적 이동 & 플레이어 피격
    for (const e of st.enemies) {
      if (e._dead) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slow > 0) e.slow = Math.max(0, e.slow - dt);
      if (e.orbitCd > 0) e.orbitCd = Math.max(0, e.orbitCd - dt);
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const mult = e.slow > 0 ? 0.6 : 1;
      e.x += (dx / dist) * e.spd * mult * dt;
      e.y += (dy / dist) * e.spd * mult * dt;

      if (dist < p.r + e.r && p.invuln <= 0) {
        p.hp = Math.max(0, p.hp - e.dmg);
        p.invuln = 0.55;
        events.push({ type: "hurt", dmg: e.dmg });
        if (p.hp <= 0) {
          st.phase = "over";
          events.push({ type: "gameover" });
          break;
        }
      }
    }
    st.enemies = st.enemies.filter(e => !e._dead);

    // 6. 필드 픽업(자석·회복·EMP) 수집
    const keepPickups = [];
    for (const pk of st.pickups) {
      pk.age += dt;
      const dist = Math.hypot(p.x - pk.x, p.y - pk.y);
      if (dist < p.r + 20) {
        if (pk.kind === "magnet") {
          for (const g of st.gems) g.pulled = true;
          st.fx.push({ kind: "nova", x: p.x, y: p.y, r: 220, life: 0.4, maxLife: 0.4 });
        } else if (pk.kind === "heal") {
          p.hp = Math.min(p.maxHp, p.hp + 35);
        } else if (pk.kind === "emp") {
          const empDmg = 120 * mightMult(st);
          st.fx.push({ kind: "emp", x: p.x, y: p.y, r: 460, life: 0.45, maxLife: 0.45 });
          for (const e of st.enemies) {
            if (!e._dead && Math.hypot(e.x - p.x, e.y - p.y) <= 460) {
              damageEnemy(st, e, e.boss ? empDmg * 0.55 : empDmg, events);
            }
          }
          st.enemies = st.enemies.filter(e => !e._dead);
        }
        events.push({ type: "pickup", kind: pk.kind, x: pk.x, y: pk.y });
      } else if (dist < 1400 && pk.age < 45) {
        keepPickups.push(pk);
      }
    }
    st.pickups = keepPickups;

    // 7. XP 보석 자석 흡수 & 레벨업
    const magR = magnetRadius(st);
    const keepGems = [];
    for (const g of st.gems) {
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (g.pulled || dist < magR) {
        const pull = g.pulled ? 680 : (340 + (magR - dist) * 2.2);
        g.x += (dx / dist) * pull * dt;
        g.y += (dy / dist) * pull * dt;
      }
      if (dist < p.r + 14) {
        p.xp += g.val;
        st.score += g.val * 2;
        events.push({ type: "xp", val: g.val });
      } else if (g.pulled || dist < 1100) {
        keepGems.push(g);
      }
    }
    st.gems = keepGems;

    if (st.phase === "play" && p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.xpNext = Math.round(12 + p.level * 8 + p.level * p.level * 1.4);
      st.choices = rollChoices(st);
      st.phase = "levelup";
      events.push({ type: "levelup", level: p.level });
    }

    // 7. 시각 이펙트 수명 감소
    for (const f of st.fx) f.life -= dt;
    st.fx = st.fx.filter(f => f.life > 0);

    return events;
  }

  const api = {
    WIN_TIME,
    UPGRADES,
    PICKUPS,
    BOSS_TIMES,
    todaySeed,
    createGame,
    spawnPickup,
    setInput,
    chooseUpgrade,
    step,
    mightMult,
    moveSpeed,
    magnetRadius,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SurvivorCore = api;
})(typeof window !== "undefined" ? window : globalThis);
