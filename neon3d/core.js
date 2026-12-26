/* 베니 네온 드라이브 3D (neon3d/core.js) — 순수 물리·트래픽·아슬아슬 콤보·니트로·시드 시뮬레이터 (Node & Browser 공용) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Neon3DCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROAD_HALF = 5.6;
  const LANES = [-3.9, -1.3, 1.3, 3.9];
  const CAR_HALF_W = 0.88;
  const CAR_HALF_L = 1.95;

  const TRACKS = {
    sunset: {
      id: 'sunset', name: '🌅 네온 선셋', sub: '서울 사이버 야경 · 밸런스 코스',
      baseSpeed: 56, maxSpeed: 102, nitroBonus: 36, spawnBase: 0.72, scoreMult: 1.0,
      skyTop: 0x0b0520, skyBot: 0x3b0a45, fog: 0x1b0830, sunTop: '#fde047', sunBot: '#f43f5e',
      railColor: 0x38bdf8, accent: 0xf472b6,
    },
    midnight: {
      id: 'midnight', name: '⚡ 도쿄 미드나잇', sub: '초고속 질주 · 점수 ×1.35',
      baseSpeed: 68, maxSpeed: 122, nitroBonus: 42, spawnBase: 0.56, scoreMult: 1.35,
      skyTop: 0x030b1c, skyBot: 0x0d2847, fog: 0x07162b, sunTop: '#38bdf8', sunBot: '#6366f1',
      railColor: 0x22d3ee, accent: 0xa855f7,
    },
    daily: {
      id: 'daily', name: '🗓️ 오늘의 시드', sub: '오늘 하루 모두 같은 도로 · 공정 랭킹',
      baseSpeed: 60, maxSpeed: 112, nitroBonus: 38, spawnBase: 0.64, scoreMult: 1.15,
      skyTop: 0x08131f, skyBot: 0x1b3b36, fog: 0x0b1f24, sunTop: '#a7f3d0', sunBot: '#0ea5e9',
      railColor: 0x34d399, accent: 0xfbbf24,
    },
  };

  function dailySeed(nowMs = Date.now()) {
    const kst = new Date(nowMs + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
    return (Number(kst) * 2654435761) >>> 0;
  }

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createSim(opts = {}) {
    const track = TRACKS[opts.track] || TRACKS.sunset;
    const seed = opts.seed != null
      ? (opts.seed >>> 0)
      : (track.id === 'daily' ? dailySeed() : ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0));
    const rng = mulberry32(seed);
    return {
      track,
      seed,
      rng,
      over: false,
      time: 0,
      dist: 0,
      score: 0,
      speed: track.baseSpeed,
      maxKmh: Math.round(track.baseSpeed * 3.1),
      px: 0,
      pvx: 0,
      roll: 0,
      nitro: 55, // 0..100
      boosting: false,
      shield: false,
      invuln: 0,
      combo: 0,
      comboTimer: 0,
      bestCombo: 0,
      nearMisses: 0,
      orbsCollected: 0,
      spawnAcc: 0.4,
      orbAcc: 0.9,
      nextId: 1,
      traffic: [], // { id, x, z, speed, w, l, kind, hue, passed, nearMissed }
      pickups: [], // { id, x, z, kind:'orb'|'shield', collected }
    };
  }

  function spawnTraffic(s) {
    const laneIdx = Math.floor(s.rng() * LANES.length);
    const x = LANES[laneIdx];
    const z = -148 - s.rng() * 18;
    // 같은 차선 바로 근처 겹침 방지 + 4차선 전부 막히는 벽 방지
    const nearZ = s.traffic.filter(c => Math.abs(c.z - z) < 22);
    if (nearZ.some(c => Math.abs(c.x - x) < 1.8)) return;
    if (nearZ.length >= 3) return;
    const roll = s.rng();
    const kind = roll < 0.18 ? 'truck' : roll < 0.4 ? 'sport' : 'sedan';
    const w = kind === 'truck' ? 1.02 : 0.86;
    const l = kind === 'truck' ? 2.85 : 1.95;
    const speed = (kind === 'truck' ? 20 : kind === 'sport' ? 34 : 26) + s.rng() * 8;
    const hues = [0xf43f5e, 0xf97316, 0xeab308, 0x22c55e, 0xa855f7, 0xec4899, 0x38bdf8];
    const color = hues[Math.floor(s.rng() * hues.length)];
    s.traffic.push({ id: s.nextId++, x, z, speed, w, l, kind, color, passed: false, nearMissed: false });
  }

  function spawnPickup(s) {
    const x = LANES[Math.floor(s.rng() * LANES.length)];
    const z = -142;
    if (s.traffic.some(c => Math.abs(c.z - z) < 16 && Math.abs(c.x - x) < 1.8)) return;
    const kind = (!s.shield && s.rng() < 0.14) ? 'shield' : 'orb';
    s.pickups.push({ id: s.nextId++, x, z, kind, collected: false });
  }

  function step(s, dt, input = {}) {
    const events = [];
    if (s.over) return events;
    dt = Math.min(0.05, Math.max(0.001, dt));
    s.time += dt;
    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

    // 가속 곡선 & 니트로
    const targetCruise = Math.min(s.track.maxSpeed, s.track.baseSpeed + s.time * 0.55);
    const wantBoost = !!input.boost && s.nitro > (s.boosting ? 1 : 12);
    s.boosting = wantBoost;
    if (s.boosting) {
      s.nitro = Math.max(0, s.nitro - 28 * dt);
    } else {
      s.nitro = Math.min(100, s.nitro + 5.5 * dt);
    }
    const targetSpeed = targetCruise + (s.boosting ? s.track.nitroBonus : 0);
    s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 4.5);
    const kmh = Math.round(s.speed * 3.1);
    if (kmh > s.maxKmh) s.maxKmh = kmh;

    // 조향(부드러운 가감속 + 드리프트 롤)
    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const steerAccel = 46;
    const maxVx = 12.2;
    if (steer !== 0) s.pvx += steer * steerAccel * dt;
    else s.pvx *= Math.exp(-11 * dt);
    if (s.pvx > maxVx) s.pvx = maxVx;
    if (s.pvx < -maxVx) s.pvx = -maxVx;
    s.px += s.pvx * dt;
    const limit = ROAD_HALF - CAR_HALF_W - 0.15;
    if (s.px < -limit) { s.px = -limit; s.pvx = Math.max(0, s.pvx); }
    if (s.px > limit) { s.px = limit; s.pvx = Math.min(0, s.pvx); }
    const targetRoll = -s.pvx * 0.022;
    s.roll += (targetRoll - s.roll) * Math.min(1, dt * 12);

    // 콤보 타이머
    if (s.combo > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) { s.combo = 0; s.comboTimer = 0; }
    }

    // 거리 & 기본 점수
    const dz = s.speed * dt;
    s.dist += dz;
    const mult = s.track.scoreMult * (1 + s.combo * 0.35) * (s.boosting ? 1.8 : 1);
    s.score += dz * 1.4 * mult;

    // 스폰
    const rate = Math.max(0.24, s.track.spawnBase - s.time * 0.0045);
    s.spawnAcc -= dt;
    if (s.spawnAcc <= 0) { spawnTraffic(s); s.spawnAcc = rate * (0.75 + s.rng() * 0.5); }
    s.orbAcc -= dt;
    if (s.orbAcc <= 0) { spawnPickup(s); s.orbAcc = 1.45 + s.rng() * 1.2; }

    // 트래픽 이동 · 충돌 · 아슬아슬(Near-Miss) 판정
    for (let i = s.traffic.length - 1; i >= 0; i--) {
      const c = s.traffic[i];
      c.z += (s.speed - c.speed) * dt;
      const dx = Math.abs(c.x - s.px);
      const hitW = CAR_HALF_W + c.w - 0.18;
      const hitL = CAR_HALF_L + c.l - 0.25;

      if (Math.abs(c.z) < hitL && dx < hitW) {
        if (s.invuln <= 0) {
          if (s.shield) {
            s.shield = false;
            s.invuln = 1.4;
            s.traffic.splice(i, 1);
            events.push({ type: 'shield_break', x: c.x, z: c.z });
            continue;
          }
          s.over = true;
          events.push({ type: 'crash', x: s.px, z: 0 });
          return events;
        }
      }

      // 아슬아슬 추월: 차가 플레이어 옆(z >= 0)을 스쳐 지나갈 때
      if (!c.nearMissed && c.z > 0.5 && c.z < 6.0 && dx < hitW + 1.35 && dx >= hitW * 0.85) {
        c.nearMissed = true;
        s.nearMisses++;
        s.combo = Math.min(8, s.combo + 1);
        if (s.combo > s.bestCombo) s.bestCombo = s.combo;
        s.comboTimer = 4.2;
        s.nitro = Math.min(100, s.nitro + 18);
        const pts = Math.round(180 * s.combo * s.track.scoreMult);
        s.score += pts;
        events.push({ type: 'nearmiss', combo: s.combo, pts, x: s.px });
      }
      if (c.z > 24) s.traffic.splice(i, 1);
    }

    // 픽업(에너지 오브 · 실드)
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const pk = s.pickups[i];
      pk.z += s.speed * dt;
      if (!pk.collected && Math.abs(pk.z) < 2.2 && Math.abs(pk.x - s.px) < 1.55) {
        pk.collected = true;
        if (pk.kind === 'shield') {
          s.shield = true;
          s.score += Math.round(250 * s.track.scoreMult);
          events.push({ type: 'shield_get', x: pk.x });
        } else {
          s.orbsCollected++;
          s.nitro = Math.min(100, s.nitro + 22);
          const pts = Math.round(120 * (1 + s.combo * 0.25) * s.track.scoreMult);
          s.score += pts;
          events.push({ type: 'orb', pts, x: pk.x });
        }
        s.pickups.splice(i, 1);
        continue;
      }
      if (pk.z > 18) s.pickups.splice(i, 1);
    }

    return events;
  }

  // 구간별 날씨·배경 존 (600m 주기: clear → rain → tunnel)
  function weatherZone(dist) {
    const z = Math.floor(Math.max(0, Number(dist) || 0) / 600) % 3;
    return z === 1 ? 'rain' : z === 2 ? 'tunnel' : 'clear';
  }

  // 고스트 궤적 선형 보간 (frames: [[t, dist, px, roll], ...])
  function sampleGhost(frames, tSec) {
    if (!Array.isArray(frames) || !frames.length) return null;
    if (tSec <= frames[0][0]) return { dist: frames[0][1], px: frames[0][2], roll: frames[0][3] || 0, ended: false };
    const last = frames[frames.length - 1];
    if (tSec >= last[0]) return { dist: last[1], px: last[2], roll: 0, ended: true };
    let lo = 0, hi = frames.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid][0] <= tSec) lo = mid; else hi = mid;
    }
    const a = frames[lo], b = frames[hi];
    const span = Math.max(1e-4, b[0] - a[0]);
    const k = Math.max(0, Math.min(1, (tSec - a[0]) / span));
    return {
      dist: a[1] + (b[1] - a[1]) * k,
      px: a[2] + (b[2] - a[2]) * k,
      roll: (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * k,
      ended: false,
    };
  }

  // 첫 플레이에서도 고스트 경쟁을 즐길 수 있는 결정적 AI 페이스 고스트
  function makeAiPaceGhost(trackId) {
    const tr = TRACKS[trackId] || TRACKS.sunset;
    const frames = [];
    let dist = 0;
    for (let i = 0; i <= 450; i++) {
      const t = i * 0.2;
      const spd = Math.min(tr.maxSpeed * 0.94, tr.baseSpeed + t * 0.48);
      if (i > 0) dist += spd * 0.2;
      const px = Math.sin(t * 0.72) * 2.8 + Math.cos(t * 0.31) * 1.1;
      const roll = -Math.cos(t * 0.72) * 0.09;
      frames.push([Number(t.toFixed(2)), Number(dist.toFixed(1)), Number(px.toFixed(2)), Number(roll.toFixed(3))]);
    }
    return { label: '🤖 페이스 고스트', score: 0, frames };
  }

  return { ROAD_HALF, LANES, TRACKS, dailySeed, createSim, step, weatherZone, sampleGhost, makeAiPaceGhost };
});
