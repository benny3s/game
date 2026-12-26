/* 베니 냥합치기 — 2D 원형 강체 물리 합체 엔진 (UMD: 브라우저 + Node 테스트 공용)
   Suika(수박게임) 물리 × 냥도쿠 감성 11단계 고양이 진화 퍼즐 */
(function (root) {
  "use strict";

  const W = 380;
  const H = 520;
  const DANGER_Y = 86;
  const DROP_Y = 44;
  const GRAVITY = 1320;
  const SUBSTEPS = 6;
  const DROP_COOLDOWN = 0.42;
  const DANGER_LIMIT = 2.2;

  const TIERS = [
    { tier: 0, name: "아기 발바닥", em: "🐾", r: 16, fill: "#fecdd3", stroke: "#f43f5e", ear: "#fda4af", pts: 2 },
    { tier: 1, name: "꼬마 쥐", em: "🐭", r: 21, fill: "#e2e8f0", stroke: "#64748b", ear: "#cbd5e1", pts: 4 },
    { tier: 2, name: "삐약 냥", em: "🐣", r: 27, fill: "#fef08a", stroke: "#ca8a04", ear: "#fde047", pts: 8 },
    { tier: 3, name: "치즈 냥", em: "🐱", r: 34, fill: "#fed7aa", stroke: "#ea580c", ear: "#fdba74", pts: 14 },
    { tier: 4, name: "구름 냥", em: "🐈", r: 41, fill: "#bfdbfe", stroke: "#2563eb", ear: "#93c5fd", pts: 22 },
    { tier: 5, name: "까만 냥", em: "🐈‍⬛", r: 49, fill: "#ddd6fe", stroke: "#7c3aed", ear: "#c4b5fd", pts: 34 },
    { tier: 6, name: "여우 냥", em: "🦊", r: 57, fill: "#ffedd5", stroke: "#c2410c", ear: "#fb923c", pts: 48 },
    { tier: 7, name: "판다 냥", em: "🐼", r: 66, fill: "#bbf7d0", stroke: "#059669", ear: "#6ee7b7", pts: 68 },
    { tier: 8, name: "사자 냥", em: "🦁", r: 75, fill: "#fde68a", stroke: "#b45309", ear: "#fbbf24", pts: 92 },
    { tier: 9, name: "호랑 냥", em: "🐯", r: 85, fill: "#fdba74", stroke: "#9a3412", ear: "#f97316", pts: 125 },
    { tier: 10, name: "대왕 냥", em: "👑", r: 96, fill: "#fef08a", stroke: "#a16207", ear: "#eab308", pts: 200 },
  ];

  // 낙하 풀 (티어 0..4 가중 확률)
  const DROP_WEIGHTS = [0.28, 0.26, 0.22, 0.15, 0.09];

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

  function pickDropTier(rng) {
    const u = rng();
    let acc = 0;
    for (let i = 0; i < DROP_WEIGHTS.length; i++) {
      acc += DROP_WEIGHTS[i];
      if (u <= acc) return i;
    }
    return 0;
  }

  function createGame(opts = {}) {
    const daily = !!opts.daily;
    const seed = opts.seed != null ? Number(opts.seed) : (daily ? todaySeed() : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0));
    const rng = mulberry32(seed);
    const curTier = pickDropTier(rng);
    const nextTier = pickDropTier(rng);
    return {
      daily,
      seed,
      _rng: rng,
      nextId: 1,
      bodies: [],
      curTier,
      nextTier,
      aimX: W / 2,
      cooldown: 0,
      score: 0,
      maxTier: curTier,
      merges: 0,
      drops: 0,
      combo: 0,
      comboTimer: 0,
      dangerTimer: 0,
      nudgesLeft: 2,
      over: false,
      kingCount: 0,
      time: 0,
    };
  }

  function clampAimX(st, x) {
    const r = TIERS[st.curTier].r;
    const nx = Number.isFinite(x) ? x : W / 2;
    return Math.max(r + 4, Math.min(W - r - 4, nx));
  }

  function setAimX(st, x) {
    if (!st || st.over) return W / 2;
    st.aimX = clampAimX(st, x);
    return st.aimX;
  }

  function drop(st, x) {
    if (!st || st.over || st.cooldown > 0) return { ok: false };
    if (x != null) setAimX(st, x);
    const t = TIERS[st.curTier];
    const body = {
      id: st.nextId++,
      tier: st.curTier,
      r: t.r,
      mass: t.r * t.r,
      x: clampAimX(st, st.aimX),
      y: DROP_Y,
      vx: (st._rng() - 0.5) * 14, // 완전 수직 스택 고착 방지 미세 섭동
      vy: 40,
      ang: (st._rng() - 0.5) * 0.4,
      omega: 0,
      age: 0,
      pop: 1,
    };
    st.bodies.push(body);
    st.drops += 1;
    st.curTier = st.nextTier;
    st.nextTier = pickDropTier(st._rng);
    st.aimX = clampAimX(st, st.aimX);
    st.cooldown = DROP_COOLDOWN;
    return { ok: true, body };
  }

  function nudgeBox(st, dir = 1) {
    if (!st || st.over || st.nudgesLeft <= 0 || st.bodies.length === 0) return { ok: false };
    st.nudgesLeft -= 1;
    const sign = dir >= 0 ? 1 : -1;
    for (const b of st.bodies) {
      b.vx += sign * (120 + st._rng() * 70);
      b.vy -= (140 + st._rng() * 90);
      b.omega += sign * 2.5;
    }
    return { ok: true, nudgesLeft: st.nudgesLeft };
  }

  // 고정 타임스텝 물리 업데이트 — 합체 이벤트 배열 반환
  function step(st, rawDt = 1 / 60) {
    const events = [];
    if (!st || st.over) return events;
    const dt = Math.max(0.001, Math.min(0.033, Number(rawDt) || 1 / 60));
    st.time += dt;
    if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
    if (st.comboTimer > 0) {
      st.comboTimer = Math.max(0, st.comboTimer - dt);
      if (st.comboTimer === 0) st.combo = 0;
    }

    const subDt = dt / SUBSTEPS;

    for (let s = 0; s < SUBSTEPS; s++) {
      // 1. 적분 및 벽/바닥 경계 충돌
      for (const b of st.bodies) {
        b.age += subDt;
        if (b.pop > 0) b.pop = Math.max(0, b.pop - subDt * 3.8);
        b.vy += GRAVITY * subDt;
        b.vx *= 0.999;
        b.vy *= 0.999;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.ang += b.omega * subDt;
        b.omega *= 0.985;

        // 좌/우 벽
        if (b.x - b.r < 0) {
          b.x = b.r;
          if (b.vx < 0) b.vx = -b.vx * 0.22;
        } else if (b.x + b.r > W) {
          b.x = W - b.r;
          if (b.vx > 0) b.vx = -b.vx * 0.22;
        }
        // 바닥
        if (b.y + b.r > H) {
          b.y = H - b.r;
          if (b.vy > 0) b.vy = -b.vy * 0.18;
          b.vx *= 0.94;
          b.omega = (b.vx / Math.max(10, b.r)) * 0.6;
        }
      }

      // 2. 원-원 충돌 및 같은 티어 합체
      const toRemove = new Set();
      const toAdd = [];
      const n = st.bodies.length;

      for (let i = 0; i < n; i++) {
        const a = st.bodies[i];
        if (toRemove.has(a.id)) continue;
        for (let j = i + 1; j < n; j++) {
          const b = st.bodies[j];
          if (toRemove.has(b.id)) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minDist * minDist) continue;

          // 같은 티어면 즉시 합체!
          if (a.tier === b.tier) {
            toRemove.add(a.id);
            toRemove.add(b.id);
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            st.merges += 1;
            st.combo = st.comboTimer > 0 ? st.combo + 1 : 1;
            st.comboTimer = 1.2;

            if (a.tier < TIERS.length - 1) {
              const nt = TIERS[a.tier + 1];
              const mult = 1 + Math.min(2.5, (st.combo - 1) * 0.25);
              const pts = Math.round(nt.pts * mult);
              st.score += pts;
              if (nt.tier > st.maxTier) st.maxTier = nt.tier;
              if (nt.tier === TIERS.length - 1) st.kingCount += 1;
              const nx = Math.max(nt.r, Math.min(W - nt.r, mx));
              const ny = Math.min(H - nt.r, my);
              toAdd.push({
                id: st.nextId++,
                tier: nt.tier,
                r: nt.r,
                mass: nt.r * nt.r,
                x: nx,
                y: ny,
                vx: (a.vx + b.vx) * 0.35,
                vy: Math.min((a.vy + b.vy) * 0.35, -90),
                ang: 0,
                omega: (st._rng() - 0.5) * 1.4,
                age: 0.25,
                pop: 1,
              });
              events.push({ type: "merge", x: nx, y: ny, tier: nt.tier, pts, combo: st.combo, king: nt.tier === TIERS.length - 1 });
            } else {
              // 대왕 냥(티어10) + 대왕 냥 합체 → 초거대 보너스 팝!
              const pts = 400 * st.combo;
              st.score += pts;
              st.kingCount += 1;
              events.push({ type: "superpop", x: mx, y: my, tier: 10, pts, combo: st.combo });
            }
            break;
          }

          // 서로 다른 티어: 강체 분리 + 비탄성 반발 + 마찰
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          const invA = 1 / a.mass;
          const invB = 1 / b.mass;
          const invSum = invA + invB;

          const corr = overlap * 0.82;
          a.x -= nx * corr * (invA / invSum);
          a.y -= ny * corr * (invA / invSum);
          b.x += nx * corr * (invB / invSum);
          b.y += ny * corr * (invB / invSum);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const restitution = 0.14;
            const jImp = (-(1 + restitution) * vn) / invSum;
            a.vx -= jImp * nx * invA;
            a.vy -= jImp * ny * invA;
            b.vx += jImp * nx * invB;
            b.vy += jImp * ny * invB;

            // 접선 마찰 + 회전
            const tx = -ny, ty = nx;
            const vt = rvx * tx + rvy * ty;
            const fImp = (-vt * 0.12) / invSum;
            a.vx -= fImp * tx * invA;
            a.vy -= fImp * ty * invA;
            b.vx += fImp * tx * invB;
            b.vy += fImp * ty * invB;
            a.omega += (vt / Math.max(12, a.r)) * 0.08;
            b.omega -= (vt / Math.max(12, b.r)) * 0.08;
          }
        }
      }

      if (toRemove.size > 0) {
        st.bodies = st.bodies.filter(b => !toRemove.has(b.id));
        for (const nb of toAdd) st.bodies.push(nb);
      }
    }

    // 3. 위험선(DANGER_Y) 초과 검사 (갓 떨어뜨린 공은 0.9초 유예)
    let overflowing = false;
    for (const b of st.bodies) {
      if (b.age > 0.9 && (b.y - b.r) < DANGER_Y) {
        overflowing = true;
        break;
      }
    }
    if (overflowing) {
      st.dangerTimer += dt;
      if (st.dangerTimer >= DANGER_LIMIT) {
        st.over = true;
        events.push({ type: "gameover", score: st.score });
      }
    } else {
      st.dangerTimer = Math.max(0, st.dangerTimer - dt * 1.8);
    }

    return events;
  }

  const api = {
    W,
    H,
    DANGER_Y,
    DROP_Y,
    DANGER_LIMIT,
    TIERS,
    todaySeed,
    createGame,
    setAimX,
    drop,
    nudgeBox,
    step,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SuikaCore = api;
})(typeof window !== "undefined" ? window : globalThis);
