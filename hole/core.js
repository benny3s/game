/* 베니 홀 시티 — 3D 블랙홀·올인홀·굴려라(괴혼) 핵심 엔진 (UMD: 브라우저 + Node 공용)
   · 3모드: battle(Hole.io 1~6인 대결+AI) · allin(All in Hole 목표 4종+4부스터+폭탄) · katamari(굴려라 덩어리)
   · 5테마: seoul(서울 도심) · island(베니 아일랜드) · voxel(사막 복셀 성채) · neon(사이버 네온) · fab(반도체 클린룸)
   · 커스텀 맵 검증/직렬화 + 온라인 스냅샷 압축/복원 */
(function (root) {
  "use strict";

  const ARENA_HALF = 54;
  const PLAY_BOUND = 50.5;
  const MAX_CUSTOM_PROPS = 350;

  // 6인 고유 컬러 팔레트 (구멍 테두리 · 굴려라 코어 · 리더보드)
  const PALETTE = [
    { name: "스카이", hex: "#38bdf8", dark: "#0284c7", em: "🔵" },
    { name: "로즈",   hex: "#f43f5e", dark: "#be123c", em: "🔴" },
    { name: "골드",   hex: "#facc15", dark: "#ca8a04", em: "🟡" },
    { name: "민트",   hex: "#34d399", dark: "#059669", em: "🟢" },
    { name: "바이올렛", hex: "#c084fc", dark: "#7e22ce", em: "🟣" },
    { name: "오렌지", hex: "#fb923c", dark: "#c2410c", em: "🟠" },
  ];

  // 레벨 1..12 성장 곡선 (r: 구멍 반지름, xp: 다음 레벨 누적 기준, maxTier: 삼킬 수 있는 최고 티어)
  const LEVELS = [
    { lv: 1,  r: 1.50, xp: 0,    maxTier: 1 },
    { lv: 2,  r: 1.98, xp: 16,   maxTier: 2 },
    { lv: 3,  r: 2.52, xp: 40,   maxTier: 2 },
    { lv: 4,  r: 3.15, xp: 76,   maxTier: 3 },
    { lv: 5,  r: 3.85, xp: 128,  maxTier: 3 },
    { lv: 6,  r: 4.65, xp: 198,  maxTier: 4 },
    { lv: 7,  r: 5.50, xp: 290,  maxTier: 4 },
    { lv: 8,  r: 6.40, xp: 410,  maxTier: 4 },
    { lv: 9,  r: 7.35, xp: 560,  maxTier: 5 },
    { lv: 10, r: 8.25, xp: 745,  maxTier: 5 },
    { lv: 11, r: 9.05, xp: 960,  maxTier: 5 },
    { lv: 12, r: 9.85, xp: 1220, maxTier: 5 },
  ];

  const THEMES = {
    seoul: {
      id: "seoul",
      name: "서울 도심",
      em: "🏙️",
      desc: "강남·광화문 스카이라인 · 택시 · 버스 · 카페 · N서울타워",
      sky: "#87ceeb",
      fog: "#b8e2f8",
      ground: "#3b4252",
      accent: "#38bdf8",
    },
    island: {
      id: "island",
      name: "베니 아일랜드",
      em: "🏝️",
      desc: "오픈월드 리조트 섬 · 야자수 · 보트 · 파빌리온 · 별빛 분수",
      sky: "#7dd3fc",
      fog: "#a5e4ff",
      ground: "#4ade80",
      accent: "#facc15",
    },
    voxel: {
      id: "voxel",
      name: "사막 복셀 성채",
      em: "🏜️",
      desc: "멀티 숏츠 감성 블록 사막 · 선인장 · 상점 · 망루 · 피라미드",
      sky: "#fdba74",
      fog: "#fed7aa",
      ground: "#f3d5a5",
      accent: "#f97316",
    },
    neon: {
      id: "neon",
      name: "사이버 네온 시티",
      em: "⚡",
      desc: "야간 신스웨이브 도심 · 드론 · 사이버카 · 홀로그램 · 마천루",
      sky: "#090418",
      fog: "#1e1040",
      ground: "#11162a",
      accent: "#ec4899",
    },
    fab: {
      id: "fab",
      name: "반도체 클린룸",
      em: "🏭",
      desc: "웨이퍼 · FOUP · AGV 로봇 · EUV 노광기 · 초대형 FAB 동",
      sky: "#dbeafe",
      fog: "#e2e8f0",
      ground: "#e5e9f0",
      accent: "#0ea5e9",
    },
  };

  // Tier 1~5 프롭 & 맵 기믹 카탈로그
  const PROP_TYPES = {
    // ── 서울 도심 (seoul) ──
    cone:          { id: "cone",          theme: "seoul", tier: 1, r: 0.45, h: 0.9,  xp: 2,  pts: 10,  color: "#f97316", accent: "#fff7ed", shape: "cone",          em: "🚧", name: "라바콘" },
    lamp:          { id: "lamp",          theme: "seoul", tier: 1, r: 0.42, h: 2.8,  xp: 2,  pts: 12,  color: "#475569", accent: "#fef08a", shape: "lamp",          em: "🏮", name: "가로등" },
    bench:         { id: "bench",         theme: "seoul", tier: 1, r: 0.72, h: 0.85, xp: 3,  pts: 14,  color: "#b45309", accent: "#334155", shape: "bench",         em: "🪑", name: "벤치" },
    bush:          { id: "bush",          theme: "seoul", tier: 1, r: 0.68, h: 1.0,  xp: 2,  pts: 10,  color: "#22c55e", accent: "#15803d", shape: "bush",          em: "🌿", name: "화단" },
    tree:          { id: "tree",          theme: "seoul", tier: 2, r: 1.15, h: 3.4,  xp: 6,  pts: 28,  color: "#16a34a", accent: "#78350f", shape: "tree",          em: "🌳", name: "가로수" },
    taxi:          { id: "taxi",          theme: "seoul", tier: 2, r: 1.35, h: 1.5,  xp: 8,  pts: 36,  color: "#facc15", accent: "#1e293b", shape: "taxi",          em: "🚕", name: "서울 택시" },
    foodtruck:     { id: "foodtruck",     theme: "seoul", tier: 2, r: 1.50, h: 2.2,  xp: 10, pts: 44,  color: "#f43f5e", accent: "#fef3c7", shape: "truck",         em: "🚚", name: "푸드트럭" },
    bus:           { id: "bus",           theme: "seoul", tier: 3, r: 2.05, h: 2.6,  xp: 16, pts: 70,  color: "#2563eb", accent: "#dbeafe", shape: "bus",           em: "🚌", name: "간선버스" },
    cafe:          { id: "cafe",          theme: "seoul", tier: 3, r: 2.20, h: 3.5,  xp: 18, pts: 80,  color: "#fef3c7", accent: "#b45309", shape: "shop",          em: "☕", name: "동네 카페" },
    villa:         { id: "villa",         theme: "seoul", tier: 3, r: 2.35, h: 4.5,  xp: 20, pts: 90,  color: "#e2e8f0", accent: "#64748b", shape: "house",         em: "🏠", name: "빌라" },
    apt:           { id: "apt",           theme: "seoul", tier: 4, r: 3.10, h: 9.5,  xp: 36, pts: 150, color: "#cbd5e1", accent: "#38bdf8", shape: "apt",           em: "🏢", name: "아파트 동" },
    office:        { id: "office",        theme: "seoul", tier: 4, r: 3.35, h: 12.0, xp: 42, pts: 180, color: "#64748b", accent: "#7dd3fc", shape: "office",        em: "🏬", name: "오피스 빌딩" },
    skyscraper:    { id: "skyscraper",    theme: "seoul", tier: 5, r: 4.40, h: 19.0, xp: 80, pts: 360, color: "#334155", accent: "#38bdf8", shape: "skyscraper",    em: "🌆", name: "초고층 타워" },
    helipad_tower: { id: "helipad_tower", theme: "seoul", tier: 5, r: 4.60, h: 16.5, xp: 88, pts: 400, color: "#4f46e5", accent: "#facc15", shape: "helipad_tower", em: "🚁", name: "헬기장 빌딩" },
    seoul_tower:   { id: "seoul_tower",   theme: "seoul", tier: 5, r: 4.20, h: 24.0, xp: 110, pts: 520, color: "#f8fafc", accent: "#ef4444", shape: "seoul_tower",  em: "🗼", name: "서울 타워" },

    // ── 베니 아일랜드 (island) ──
    buoy:          { id: "buoy",          theme: "island", tier: 1, r: 0.48, h: 1.0,  xp: 2,  pts: 10,  color: "#ef4444", accent: "#f8fafc", shape: "cone",      em: "🛟", name: "부표" },
    umbrella:      { id: "umbrella",      theme: "island", tier: 1, r: 0.85, h: 1.9,  xp: 3,  pts: 15,  color: "#fb7185", accent: "#fef08a", shape: "umbrella",  em: "⛱️", name: "파라솔" },
    palm:          { id: "palm",          theme: "island", tier: 2, r: 1.20, h: 4.4,  xp: 7,  pts: 30,  color: "#15803d", accent: "#92400e", shape: "palm",      em: "🌴", name: "야자수" },
    boat:          { id: "boat",          theme: "island", tier: 2, r: 1.45, h: 1.4,  xp: 9,  pts: 40,  color: "#f8fafc", accent: "#0284c7", shape: "boat",      em: "🚤", name: "모터보트" },
    beach_hut:     { id: "beach_hut",     theme: "island", tier: 3, r: 2.25, h: 3.4,  xp: 18, pts: 80,  color: "#fef3c7", accent: "#f59e0b", shape: "house",     em: "🛖", name: "해변 방갈로" },
    yacht:         { id: "yacht",         theme: "island", tier: 3, r: 2.45, h: 2.8,  xp: 22, pts: 96,  color: "#ffffff", accent: "#2563eb", shape: "yacht",     em: "🛥️", name: "요트" },
    pavilion:      { id: "pavilion",      theme: "island", tier: 4, r: 3.20, h: 6.4,  xp: 38, pts: 165, color: "#f8fafc", accent: "#ec4899", shape: "pavilion",  em: "🎪", name: "게임 파빌리온" },
    fountain:      { id: "fountain",      theme: "island", tier: 5, r: 4.30, h: 6.0,  xp: 78, pts: 350, color: "#e0f2fe", accent: "#facc15", shape: "fountain",  em: "⛲", name: "별빛 분수대" },
    star_tower:    { id: "star_tower",    theme: "island", tier: 5, r: 4.10, h: 17.0, xp: 96, pts: 450, color: "#fde047", accent: "#0284c7", shape: "seoul_tower", em: "🌟", name: "등대 스타타워" },

    // ── 사막 복셀 성채 (voxel) ──
    cactus:        { id: "cactus",        theme: "voxel", tier: 1, r: 0.52, h: 1.7,  xp: 2,  pts: 12,  color: "#16a34a", accent: "#14532d", shape: "cactus",    em: "🌵", name: "선인장" },
    crate:         { id: "crate",         theme: "voxel", tier: 1, r: 0.65, h: 1.1,  xp: 2,  pts: 11,  color: "#d97706", accent: "#78350f", shape: "crate",     em: "📦", name: "나무 상자" },
    barrel:        { id: "barrel",        theme: "voxel", tier: 1, r: 0.58, h: 1.2,  xp: 3,  pts: 13,  color: "#92400e", accent: "#334155", shape: "barrel",    em: "🛢️", name: "보급통" },
    stall:         { id: "stall",         theme: "voxel", tier: 2, r: 1.45, h: 2.3,  xp: 9,  pts: 38,  color: "#fb923c", accent: "#fef3c7", shape: "shop",      em: "⛺", name: "사막 천막" },
    adobe:         { id: "adobe",         theme: "voxel", tier: 3, r: 2.30, h: 3.6,  xp: 19, pts: 84,  color: "#e6ccb2", accent: "#b08968", shape: "crate",     em: "🧱", name: "흙벽돌 집" },
    wall:          { id: "wall",          theme: "voxel", tier: 3, r: 2.10, h: 4.0,  xp: 17, pts: 75,  color: "#d6b892", accent: "#a16207", shape: "wall",      em: "🏰", name: "성벽 블록" },
    watchtower:    { id: "watchtower",    theme: "voxel", tier: 4, r: 3.05, h: 9.8,  xp: 38, pts: 165, color: "#ddb892", accent: "#c2410c", shape: "office",    em: "🗼", name: "복셀 망루" },
    citadel:       { id: "citadel",       theme: "voxel", tier: 5, r: 4.50, h: 15.0, xp: 85, pts: 380, color: "#ede0d4", accent: "#b45309", shape: "citadel",   em: "🏯", name: "사막 성채" },
    pyramid:       { id: "pyramid",       theme: "voxel", tier: 5, r: 4.80, h: 10.5, xp: 98, pts: 460, color: "#eab308", accent: "#a16207", shape: "pyramid",   em: "🔺", name: "황금 피라미드" },

    // ── 사이버 네온 시티 (neon) ──
    neon_post:     { id: "neon_post",     theme: "neon", tier: 1, r: 0.44, h: 2.6,  xp: 2,  pts: 12,  color: "#22d3ee", accent: "#ec4899", shape: "lamp",       em: "💈", name: "네온 기둥" },
    drone:         { id: "drone",         theme: "neon", tier: 1, r: 0.60, h: 1.1,  xp: 3,  pts: 15,  color: "#a855f7", accent: "#38bdf8", shape: "drone",      em: "🛸", name: "미니 드론" },
    cyber_car:     { id: "cyber_car",     theme: "neon", tier: 2, r: 1.40, h: 1.2,  xp: 9,  pts: 42,  color: "#ec4899", accent: "#22d3ee", shape: "taxi",       em: "🏎️", name: "사이버카" },
    billboard:     { id: "billboard",     theme: "neon", tier: 2, r: 1.35, h: 3.4,  xp: 10, pts: 44,  color: "#312e81", accent: "#facc15", shape: "billboard",  em: "📺", name: "네온 전광판" },
    arcade_shop:   { id: "arcade_shop",   theme: "neon", tier: 3, r: 2.30, h: 3.8,  xp: 20, pts: 90,  color: "#1e1b4b", accent: "#22d3ee", shape: "shop",       em: "🕹️", name: "오락실 샵" },
    holo_cube:     { id: "holo_cube",     theme: "neon", tier: 4, r: 3.10, h: 7.2,  xp: 40, pts: 175, color: "#06b6d4", accent: "#f472b6", shape: "holo_cube",  em: "💠", name: "홀로 큐브" },
    cyber_tower:   { id: "cyber_tower",   theme: "neon", tier: 5, r: 4.50, h: 21.0, xp: 92, pts: 440, color: "#0f172a", accent: "#ec4899", shape: "skyscraper", em: "🌃", name: "네온 아콜로지" },

    // ── 반도체 클린룸 (fab) ──
    wafer:         { id: "wafer",         theme: "fab", tier: 1, r: 0.58, h: 0.45, xp: 3,  pts: 14,  color: "#38bdf8", accent: "#1e3a8a", shape: "wafer",       em: "💿", name: "실리콘 웨이퍼" },
    foup:          { id: "foup",          theme: "fab", tier: 1, r: 0.72, h: 1.25, xp: 3,  pts: 15,  color: "#f8fafc", accent: "#64748b", shape: "crate",       em: "🧰", name: "FOUP 캐리어" },
    agv_bot:       { id: "agv_bot",       theme: "fab", tier: 2, r: 1.32, h: 1.5,  xp: 9,  pts: 42,  color: "#0ea5e9", accent: "#facc15", shape: "taxi",        em: "🤖", name: "OHT·AGV 로봇" },
    server_rack:   { id: "server_rack",   theme: "fab", tier: 2, r: 1.28, h: 3.2,  xp: 10, pts: 46,  color: "#1e293b", accent: "#22c55e", shape: "server_rack", em: "🖥️", name: "AI 서버 랙" },
    euv_tool:      { id: "euv_tool",      theme: "fab", tier: 3, r: 2.35, h: 4.2,  xp: 22, pts: 98,  color: "#cbd5e1", accent: "#0ea5e9", shape: "euv_tool",    em: "🔬", name: "EUV 노광기" },
    clean_bay:     { id: "clean_bay",     theme: "fab", tier: 4, r: 3.25, h: 6.8,  xp: 42, pts: 185, color: "#f1f5f9", accent: "#38bdf8", shape: "apt",         em: "🧪", name: "클린룸 베이" },
    fab_building:  { id: "fab_building",  theme: "fab", tier: 5, r: 4.70, h: 11.5, xp: 88, pts: 410, color: "#e2e8f0", accent: "#2563eb", shape: "helipad_tower", em: "🏭", name: "메가 FAB 동" },
    rd_tower:      { id: "rd_tower",      theme: "fab", tier: 5, r: 4.25, h: 20.0, xp: 105, pts: 490, color: "#1e3a8a", accent: "#38bdf8", shape: "seoul_tower", em: "🏗️", name: "R&D 타워" },

    // ── 공용 기믹 / 픽업 / 함정 ──
    xp_bolt:       { id: "xp_bolt",       theme: "gimmick", tier: 1, r: 0.78, h: 1.8, xp: 20, pts: 50,  color: "#facc15", accent: "#f97316", shape: "xp_bolt",   em: "⚡", name: "XP 번개",    gimmick: "xp" },
    hourglass:     { id: "hourglass",     theme: "gimmick", tier: 1, r: 0.80, h: 1.9, xp: 5,  pts: 40,  color: "#38bdf8", accent: "#e0f2fe", shape: "hourglass", em: "⏳", name: "시간 +15초", gimmick: "time" },
    magnet_orb:    { id: "magnet_orb",    theme: "gimmick", tier: 1, r: 0.78, h: 1.7, xp: 5,  pts: 35,  color: "#ec4899", accent: "#fbcfe8", shape: "magnet_orb", em: "🧲", name: "자석 구슬", gimmick: "magnet" },
    speed_orb:     { id: "speed_orb",     theme: "gimmick", tier: 1, r: 0.76, h: 1.6, xp: 5,  pts: 35,  color: "#34d399", accent: "#d1fae5", shape: "speed_orb", em: "💨", name: "터보 부스트", gimmick: "speed" },
    bomb:          { id: "bomb",          theme: "gimmick", tier: 1, r: 0.92, h: 1.7, xp: 0,  pts: 0,   color: "#111827", accent: "#ef4444", shape: "bomb",      em: "💣", name: "폭탄 함정",  gimmick: "bomb" },
  };

  function themeProps(themeId) {
    const tid = THEMES[themeId] ? themeId : "seoul";
    const list = Object.values(PROP_TYPES).filter(p => p.theme === tid);
    const byTier = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const p of list) byTier[p.tier].push(p.id);
    return { all: list, byTier };
  }

  function paletteForEditor(themeId) {
    const tp = themeProps(themeId).all;
    const gimmicks = Object.values(PROP_TYPES).filter(p => p.theme === "gimmick");
    return tp.concat(gimmicks);
  }

  function mulberry32(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function levelForXp(xp) {
    let cur = LEVELS[0];
    for (const l of LEVELS) {
      if (xp >= l.xp) cur = l;
      else break;
    }
    const nextIdx = Math.min(LEVELS.length - 1, cur.lv);
    const next = LEVELS[nextIdx];
    const span = Math.max(1, next.xp - cur.xp);
    const pct = cur.lv >= LEVELS.length ? 1 : clamp((xp - cur.xp) / span, 0, 1);
    return { lv: cur.lv, r: cur.r, maxTier: cur.maxTier, nextXp: next.xp, pct };
  }

  // 비겹침 안전 스폰 헬퍼
  function placeProp(list, occupied, typeId, x, z, rng, minPad = 0.25) {
    const spec = PROP_TYPES[typeId];
    if (!spec) return false;
    const px = clamp(x, -PLAY_BOUND, PLAY_BOUND);
    const pz = clamp(z, -PLAY_BOUND, PLAY_BOUND);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) return false;
    // 중앙 소환 지점 여백 (플레이어 시작 영역)
    if (spec.tier >= 3 && Math.hypot(px, pz) < 6.8) return false;
    for (const o of occupied) {
      const minDist = o.r + spec.r + minPad;
      if (Math.hypot(px - o.x, pz - o.z) < minDist) return false;
    }
    const id = list.length + 1;
    const item = {
      id,
      type: spec.id,
      tier: spec.tier,
      x: Math.round(px * 100) / 100,
      z: Math.round(pz * 100) / 100,
      r: spec.r,
      h: spec.h,
      rot: Math.round(rng() * Math.PI * 2 * 100) / 100,
      state: "idle", // idle | falling | gone
      fallT: 0,
      fallBy: -1,
      startX: px,
      startZ: pz,
    };
    list.push(item);
    occupied.push({ x: px, z: pz, r: spec.r });
    return true;
  }

  function generateMap(themeId = "seoul", seed = 20261227, mode = "battle") {
    const tid = THEMES[themeId] ? themeId : "seoul";
    const rng = mulberry32(seed);
    const { byTier } = themeProps(tid);
    const pick = tier => {
      const arr = byTier[tier] || byTier[1];
      return arr[Math.floor(rng() * arr.length)];
    };

    const props = [];
    const occupied = [];

    // 1. 중앙 광장 랜드마크 & V자 소형 프롭 패턴 (처음 2초부터 쾌감!)
    for (let ring = 0; ring < 2; ring++) {
      const rr = 6.2 + ring * 3.1;
      const cnt = 10 + ring * 4;
      for (let i = 0; i < cnt; i++) {
        const a = (Math.PI * 2 * i) / cnt + ring * 0.2;
        placeProp(props, occupied, pick(1), Math.cos(a) * rr, Math.sin(a) * rr, rng, 0.2);
      }
    }

    // 2. 도시 블록 격자 (서울·네온·클린룸은 도로 사이 블록에 빌딩 배치 / 섬·사막은 군집)
    if (tid === "seoul" || tid === "neon" || tid === "fab") {
      const blocks = [-36, -18, 18, 36];
      for (const bx of blocks) {
        for (const bz of blocks) {
          // 블록 중앙에 Tier 5 랜드마크 또는 Tier 4 빌딩
          const bigTier = Math.hypot(bx, bz) > 40 ? 5 : (rng() < 0.55 ? 5 : 4);
          placeProp(props, occupied, pick(bigTier), bx + (rng() - 0.5) * 1.4, bz + (rng() - 0.5) * 1.4, rng, 0.55);
          // 모서리에 Tier 3~4 건물
          for (const ox of [-5.8, 5.8]) {
            for (const oz of [-5.8, 5.8]) {
              const t = rng() < 0.38 ? 4 : 3;
              placeProp(props, occupied, pick(t), bx + ox, bz + oz, rng, 0.35);
            }
          }
        }
      }
      // 십자 대로변 가로등·나무·택시·버스
      for (let k = -46; k <= 46; k += 6.2) {
        if (Math.abs(k) < 4) continue;
        placeProp(props, occupied, pick(1), k, -9.2, rng, 0.15);
        placeProp(props, occupied, pick(1), k, 9.2, rng, 0.15);
        placeProp(props, occupied, pick(1), -9.2, k, rng, 0.15);
        placeProp(props, occupied, pick(1), 9.2, k, rng, 0.15);
        if (rng() < 0.65) placeProp(props, occupied, pick(2), k + 1.5, -2.6, rng, 0.2);
        if (rng() < 0.65) placeProp(props, occupied, pick(2), k - 1.5, 2.6, rng, 0.2);
        if (rng() < 0.45) placeProp(props, occupied, pick(3), -2.8, k, rng, 0.25);
      }
    } else {
      // 아일랜드 & 사막 복셀: 원형 구역 랜드마크 + V자/링 군집
      const spots = [
        [0, -32], [0, 32], [-32, 0], [32, 0],
        [-27, -27], [27, -27], [-27, 27], [27, 27],
      ];
      for (const [sx, sz] of spots) {
        placeProp(props, occupied, pick(5), sx, sz, rng, 0.5);
        for (let k = 0; k < 5; k++) {
          const a = (Math.PI * 2 * k) / 5 + rng() * 0.3;
          placeProp(props, occupied, pick(k % 2 === 0 ? 3 : 4), sx + Math.cos(a) * 8.2, sz + Math.sin(a) * 8.2, rng, 0.3);
        }
      }
      // 4방향 V자 과일/오브젝트 쓸어 담기 라인
      for (let dir = 0; dir < 4; dir++) {
        const ang = (Math.PI / 2) * dir + Math.PI / 4;
        const cx = Math.cos(ang), cz = Math.sin(ang);
        const px = -cz, pz = cx;
        for (let d = 14; d <= 34; d += 3.2) {
          const spread = (d - 14) * 0.22;
          placeProp(props, occupied, pick(d > 24 ? 2 : 1), cx * d + px * spread, cz * d + pz * spread, rng, 0.18);
          placeProp(props, occupied, pick(d > 24 ? 2 : 1), cx * d - px * spread, cz * d - pz * spread, rng, 0.18);
        }
      }
    }

    // 3. 빈 공간에 소형·중형 프롭 밀도 채우기 (총 ~240개 내외)
    let tries = 0;
    while (props.length < 235 && tries < 1400) {
      tries++;
      const x = (rng() * 2 - 1) * (PLAY_BOUND - 2);
      const z = (rng() * 2 - 1) * (PLAY_BOUND - 2);
      const u = rng();
      const tier = u < 0.42 ? 1 : u < 0.74 ? 2 : u < 0.90 ? 3 : u < 0.97 ? 4 : 5;
      placeProp(props, occupied, pick(tier), x, z, rng, 0.22);
    }

    // 4. 맵 기믹 (⚡XP 번개 · 🧲자석 · 💨터보 · allin 전용 ⏳+15초 & 💣폭탄)
    for (let i = 0; i < 9; i++) {
      placeProp(props, occupied, "xp_bolt", (rng() * 2 - 1) * 42, (rng() * 2 - 1) * 42, rng, 0.5);
    }
    for (let i = 0; i < 4; i++) {
      placeProp(props, occupied, "magnet_orb", (rng() * 2 - 1) * 38, (rng() * 2 - 1) * 38, rng, 0.5);
      placeProp(props, occupied, "speed_orb", (rng() * 2 - 1) * 38, (rng() * 2 - 1) * 38, rng, 0.5);
    }
    if (mode === "allin") {
      for (let i = 0; i < 5; i++) {
        placeProp(props, occupied, "hourglass", (rng() * 2 - 1) * 40, (rng() * 2 - 1) * 40, rng, 0.5);
      }
      for (let i = 0; i < 8; i++) {
        placeProp(props, occupied, "bomb", (rng() * 2 - 1) * 38, (rng() * 2 - 1) * 38, rng, 0.9);
      }
    }

    return { themeId: tid, name: THEMES[tid].name, props };
  }

  // 커스텀 맵 검증·정제 (XSS·DoS·비유효 좌표 차단)
  function validateCustomMap(raw) {
    if (!raw || typeof raw !== "object") return { ok: false, error: "올바른 맵 데이터가 아니에요." };
    const cleanName = String(raw.name || "나만의 커스텀 맵").replace(/[<>]/g, "").trim().slice(0, 24) || "나만의 커스텀 맵";
    const themeId = THEMES[raw.themeId] ? raw.themeId : "seoul";
    const timeLimit = Math.round(clamp(Number(raw.timeLimit) || 120, 45, 300));
    const srcProps = Array.isArray(raw.props) ? raw.props : [];
    const props = [];
    for (let i = 0; i < srcProps.length && props.length < MAX_CUSTOM_PROPS; i++) {
      const p = srcProps[i];
      if (!p || typeof p !== "object") continue;
      const spec = PROP_TYPES[p.type];
      if (!spec) continue;
      const x = Number(p.x);
      const z = Number(p.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      const cx = Math.round(clamp(x, -PLAY_BOUND, PLAY_BOUND) * 100) / 100;
      const cz = Math.round(clamp(z, -PLAY_BOUND, PLAY_BOUND) * 100) / 100;
      props.push({
        id: props.length + 1,
        type: spec.id,
        tier: spec.tier,
        x: cx,
        z: cz,
        r: spec.r,
        h: spec.h,
        rot: Number.isFinite(Number(p.rot)) ? Number(p.rot) : 0,
        state: "idle",
        fallT: 0,
        fallBy: -1,
        startX: cx,
        startZ: cz,
      });
    }
    if (props.length < 6) {
      return { ok: false, error: "최소 6개 이상의 오브젝트를 배치해 주세요!" };
    }
    return {
      ok: true,
      map: {
        id: String(raw.id || `cm_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || `cm_${Date.now()}`,
        name: cleanName,
        themeId,
        timeLimit,
        props,
      },
    };
  }

  function serializeCustomMap(map) {
    const v = validateCustomMap(map);
    if (!v.ok) return "";
    const out = {
      v: 1,
      id: v.map.id,
      name: v.map.name,
      themeId: v.map.themeId,
      timeLimit: v.map.timeLimit,
      props: v.map.props.map(p => ({ type: p.type, x: p.x, z: p.z })),
    };
    return JSON.stringify(out);
  }

  function parseCustomMapJson(str) {
    try {
      const parsed = JSON.parse(String(str || ""));
      return validateCustomMap(parsed);
    } catch (e) {
      return { ok: false, error: "JSON 형식이 올바르지 않아요." };
    }
  }

  function buildAllInTargets(props, rng) {
    const counts = {};
    for (const p of props) {
      const spec = PROP_TYPES[p.type];
      if (!spec || spec.gimmick) continue;
      counts[p.type] = (counts[p.type] || 0) + 1;
    }
    const tiersOrder = [1, 2, 3, 4];
    const picked = [];
    const used = new Set();
    for (const t of tiersOrder) {
      const cands = Object.keys(counts).filter(k => !used.has(k) && PROP_TYPES[k].tier === t && counts[k] >= 2);
      if (cands.length) {
        const chosen = cands[Math.floor(rng() * cands.length)];
        used.add(chosen);
        const avail = counts[chosen];
        const ratio = t === 1 ? 0.65 : t === 2 ? 0.65 : t === 3 ? 0.6 : 0.55;
        const need = Math.max(2, Math.min(avail, Math.round(avail * ratio), t === 1 ? 14 : t === 2 ? 10 : t === 3 ? 6 : 4));
        picked.push({ type: chosen, need, got: 0, tier: t });
      }
    }
    // 4개 미만이면 남은 프롭에서 채우기
    const fallback = Object.keys(counts).filter(k => !used.has(k) && counts[k] >= 1).sort((a, b) => counts[b] - counts[a]);
    for (const k of fallback) {
      if (picked.length >= 4) break;
      picked.push({ type: k, need: Math.max(1, Math.min(counts[k], 5)), got: 0, tier: PROP_TYPES[k].tier });
    }
    return picked;
  }

  function spawnPoints(n) {
    if (n <= 1) return [{ x: 0, z: 0 }];
    const pts = [];
    const rad = n <= 2 ? 18 : 26;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      pts.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad });
    }
    return pts;
  }

  function createGame(opts = {}) {
    const mode = opts.mode === "allin" || opts.mode === "katamari" ? opts.mode : "battle";
    const seed = opts.seed != null ? Number(opts.seed) : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    const rng = mulberry32(seed);

    let mapData;
    let isCustom = false;
    if (opts.customMap) {
      const v = validateCustomMap(opts.customMap);
      if (v.ok) {
        mapData = { themeId: v.map.themeId, name: v.map.name, props: v.map.props.map(p => Object.assign({}, p)) };
        isCustom = true;
      }
    }
    if (!mapData) mapData = generateMap(opts.themeId || "seoul", seed, mode);

    const rawPlayers = Array.isArray(opts.players) && opts.players.length
      ? opts.players
      : [{ id: "p0", name: "베니", kind: "human", tier: "normal" }];

    const maxCount = mode === "battle"
      ? Math.min(6, Math.max(rawPlayers.length, opts.totalSlots || 6))
      : Math.min(6, rawPlayers.length);
    const aiNames = ["다오", "배찌", "디지니", "마리드", "우니", "에띠"];
    const players = [];
    for (let i = 0; i < maxCount; i++) {
      if (i < rawPlayers.length) {
        const rp = rawPlayers[i];
        players.push({
          id: String(rp.id || `p${i}`),
          name: String(rp.name || `플레이어 ${i + 1}`).slice(0, 12),
          kind: rp.kind === "ai" ? "ai" : "human",
          tier: rp.tier || "normal",
        });
      } else {
        players.push({
          id: `ai:${i}`,
          name: aiNames[(i - 1) % aiNames.length],
          kind: "ai",
          tier: i % 3 === 0 ? "hard" : i % 2 === 0 ? "easy" : "normal",
        });
      }
    }

    const sp = spawnPoints(players.length);
    const holes = players.map((p, idx) => {
      const col = PALETTE[idx % PALETTE.length];
      return {
        idx,
        id: p.id,
        name: p.name,
        kind: p.kind,
        tier: p.tier,
        color: col.hex,
        dark: col.dark,
        em: col.em,
        x: sp[idx].x,
        z: sp[idx].z,
        dx: 0,
        dz: 0,
        vx: 0,
        vz: 0,
        xp: 0,
        lv: 1,
        r: mode === "katamari" ? 1.38 : LEVELS[0].r,
        baseR: mode === "katamari" ? 1.38 : LEVELS[0].r,
        maxTier: 1,
        nextXp: LEVELS[1].xp,
        lvPct: 0,
        score: 0,
        swallowed: 0,
        kills: 0,
        deaths: 0,
        alive: true,
        respawnTimer: 0,
        shieldTimer: mode === "battle" ? 2.5 : 0,
        growTimer: 0,
        magnetTimer: 0,
        compassTimer: 0,
        speedTimer: 0,
        stunTimer: 0,
        aiTimer: 0,
        aiTargetX: 0,
        aiTargetZ: 0,
      };
    });

    const duration = Number.isFinite(Number(opts.duration))
      ? clamp(Number(opts.duration), 30, 300)
      : (isCustom && opts.customMap && opts.customMap.timeLimit ? opts.customMap.timeLimit : (mode === "allin" ? 150 : 120));

    let targets = mode === "allin" ? buildAllInTargets(mapData.props, rng) : [];
    if (mode === "allin" && isCustom && targets.length === 0) {
      const fb = generateMap(mapData.themeId, seed, "allin");
      const extra = fb.props.filter(p => { const sp = PROP_TYPES[p.type]; return sp && !sp.gimmick && p.tier <= 2; }).slice(0, 24);
      let nextId = mapData.props.reduce((mx, p) => Math.max(mx, p.id), 0) + 1;
      for (const ep of extra) mapData.props.push(Object.assign({}, ep, { id: nextId++ }));
      targets = buildAllInTargets(mapData.props, rng);
    }
    if (mode === "allin" && targets.length > 0) {
      const minTier = Math.min(...targets.map(t => t.tier || 1));
      if (minTier > 1) {
        const startLv = LEVELS.find(l => l.maxTier >= minTier) || LEVELS[0];
        for (const h of holes) {
          h.xp = Math.max(h.xp, startLv.xp);
          h.lv = startLv.lv;
          h.baseR = startLv.r;
          h.r = startLv.r;
          h.maxTier = startLv.maxTier;
          const info = levelForXp(h.xp);
          h.nextXp = info.nextXp;
          h.lvPct = info.pct;
        }
      }
    }
    const boosters = mode === "allin"
      ? holes.map(() => ({ grow: 2, magnet: 2, compass: 2, freeze: 2 }))
      : [];

    return {
      mode,
      seed,
      _rng: rng,
      themeId: mapData.themeId,
      mapName: mapData.name,
      isCustom,
      phase: "play", // play | won | over
      time: 0,
      duration,
      timeLeft: duration,
      freezeTimer: 0,
      katamariGoalR: 7.4,
      props: mapData.props,
      holes,
      targets,
      boosters,
      standings: null,
      feed: [],
      removedIds: [],
      removedPairs: [],
    };
  }

  function setInput(st, holeIdx, dx, dz) {
    if (!st || !st.holes || !st.holes[holeIdx]) return;
    const h = st.holes[holeIdx];
    const x = Number(dx) || 0;
    const z = Number(dz) || 0;
    const len = Math.hypot(x, z);
    if (len > 1) { h.dx = x / len; h.dz = z / len; }
    else { h.dx = x; h.dz = z; }
  }

  function useBooster(st, holeIdx, kind) {
    if (!st || st.phase !== "play" || st.mode !== "allin") return { ok: false, err: "올인홀 미션 모드에서만 사용할 수 있어요." };
    const h = st.holes[holeIdx];
    const inv = st.boosters[holeIdx];
    if (!h || !inv || !inv[kind] || inv[kind] <= 0) return { ok: false, err: "남은 부스터가 없어요." };
    inv[kind] -= 1;
    if (kind === "grow") {
      h.growTimer = Math.max(h.growTimer, 9);
    } else if (kind === "magnet") {
      h.magnetTimer = Math.max(h.magnetTimer, 8);
    } else if (kind === "compass") {
      h.compassTimer = Math.max(h.compassTimer, 10);
    } else if (kind === "freeze") {
      st.freezeTimer = Math.max(st.freezeTimer, 12);
    } else {
      inv[kind] += 1;
      return { ok: false, err: "알 수 없는 부스터입니다." };
    }
    return { ok: true, kind, left: inv[kind] };
  }

  function effectiveRadius(h) {
    return h.growTimer > 0 ? Math.min(11.2, h.baseR * 1.48) : h.baseR;
  }

  function effectiveMaxTier(st, h) {
    if (st.mode === "katamari") {
      if (h.r >= 5.6) return 5;
      if (h.r >= 3.8) return 4;
      if (h.r >= 2.7) return 3;
      if (h.r >= 1.85) return 2;
      return 1;
    }
    return h.growTimer > 0 ? Math.min(5, h.maxTier + 2) : h.maxTier;
  }

  function canSwallow(st, h, p) {
    const spec = PROP_TYPES[p.type];
    if (!spec) return false;
    if (spec.gimmick) return true;
    const maxT = effectiveMaxTier(st, h);
    if (p.tier > maxT) return false;
    return p.r <= h.r * (st.mode === "katamari" ? 0.96 : 0.90);
  }

  function grantXp(st, h, xpGain, events) {
    if (st.mode === "katamari") {
      h.xp += xpGain;
      h.baseR = clamp(1.38 + Math.sqrt(h.xp) * 0.24, 1.38, 9.6);
      h.r = effectiveRadius(h);
      const nextLv = Math.min(12, Math.floor(1 + (h.baseR - 1.38) * 1.65));
      if (nextLv > h.lv) {
        h.lv = nextLv;
        events.push({ type: "levelup", holeIdx: h.idx, lv: h.lv });
      }
      return;
    }
    const oldLv = h.lv;
    h.xp += xpGain;
    const info = levelForXp(h.xp);
    h.lv = info.lv;
    h.baseR = info.r;
    h.maxTier = info.maxTier;
    h.nextXp = info.nextXp;
    h.lvPct = info.pct;
    h.r = effectiveRadius(h);
    if (h.lv > oldLv) {
      events.push({ type: "levelup", holeIdx: h.idx, lv: h.lv });
    }
  }

  function findNearestTarget(st, h) {
    if (!st || st.mode !== "allin") return null;
    const needTypes = new Set(st.targets.filter(t => t.got < t.need).map(t => t.type));
    if (!needTypes.size) return null;
    let best = null, bestD = Infinity;
    for (const p of st.props) {
      if (p.state !== "idle" || !needTypes.has(p.type)) continue;
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function aiThink(st, h) {
    // 1. 큰 적 구멍이 가까우면 도망
    if (st.mode === "battle") {
      for (const other of st.holes) {
        if (other.idx === h.idx || !other.alive) continue;
        const d = Math.hypot(other.x - h.x, other.z - h.z);
        if (other.r >= h.r * 1.15 && d < other.r + 11) {
          const ang = Math.atan2(h.z - other.z, h.x - other.x);
          h.dx = Math.cos(ang);
          h.dz = Math.sin(ang);
          return;
        }
        if (h.r >= other.r * 1.15 && d < h.r + 14) {
          const ang = Math.atan2(other.z - h.z, other.x - h.x);
          h.dx = Math.cos(ang);
          h.dz = Math.sin(ang);
          return;
        }
      }
    }

    // 2. 주기적으로 삼킬 수 있는 최고 효율 오브젝트 탐색
    h.aiTimer -= 0.12;
    if (h.aiTimer <= 0 || Math.hypot(h.aiTargetX - h.x, h.aiTargetZ - h.z) < 2.2) {
      h.aiTimer = 0.65 + st._rng() * 0.65;
      let best = null, bestScore = -Infinity;
      for (const p of st.props) {
        if (p.state !== "idle") continue;
        const spec = PROP_TYPES[p.type];
        if (!spec || spec.gimmick === "bomb") continue;
        if (!canSwallow(st, h, p)) continue;
        const d = Math.hypot(p.x - h.x, p.z - h.z);
        const val = (spec.xp * 2.2 + (spec.gimmick ? 12 : 0)) / Math.max(4, d);
        if (val > bestScore) { bestScore = val; best = p; }
      }
      if (best) { h.aiTargetX = best.x; h.aiTargetZ = best.z; }
      else {
        h.aiTargetX = (st._rng() * 2 - 1) * 30;
        h.aiTargetZ = (st._rng() * 2 - 1) * 30;
      }
    }
    const dx = h.aiTargetX - h.x;
    const dz = h.aiTargetZ - h.z;
    const dist = Math.hypot(dx, dz) || 1;
    h.dx = dx / dist;
    h.dz = dz / dist;
  }

  function finishGame(st, won, events) {
    st.phase = won ? "won" : "over";
    st.standings = st.holes.slice().sort((a, b) => b.score - a.score || b.r - a.r || b.kills - a.kills).map(h => ({
      idx: h.idx, name: h.name, color: h.color, em: h.em,
      score: h.score, lv: h.lv, r: Math.round(h.r * 10) / 10, swallowed: h.swallowed, kills: h.kills,
    }));
    events.push({ type: won ? "win" : "over", standings: st.standings });
  }

  function collectProp(st, h, p, events) {
    const spec = PROP_TYPES[p.type];
    if (!spec) return;
    if (spec.gimmick === "bomb") {
      h.stunTimer = 0.95;
      h.score = Math.max(0, h.score - 40);
      events.push({ type: "bomb", holeIdx: h.idx, x: p.x, z: p.z });
      return;
    }
    if (spec.gimmick === "time") {
      st.timeLeft = Math.min(300, st.timeLeft + 15);
      h.score += spec.pts;
      events.push({ type: "pickup", holeIdx: h.idx, gimmick: "time", x: p.x, z: p.z });
      return;
    }
    if (spec.gimmick === "magnet") {
      h.magnetTimer = Math.max(h.magnetTimer, 6.5);
      h.score += spec.pts;
      events.push({ type: "pickup", holeIdx: h.idx, gimmick: "magnet", x: p.x, z: p.z });
      return;
    }
    if (spec.gimmick === "speed") {
      h.speedTimer = Math.max(h.speedTimer, 6.0);
      h.score += spec.pts;
      events.push({ type: "pickup", holeIdx: h.idx, gimmick: "speed", x: p.x, z: p.z });
      return;
    }
    if (spec.gimmick === "xp") {
      grantXp(st, h, spec.xp, events);
      h.score += spec.pts;
      events.push({ type: "pickup", holeIdx: h.idx, gimmick: "xp", x: p.x, z: p.z });
      return;
    }

    h.swallowed += 1;
    h.score += spec.pts;
    grantXp(st, h, spec.xp, events);
    events.push({ type: "swallow", holeIdx: h.idx, propId: p.id, propType: p.type, tier: p.tier, pts: spec.pts, x: p.x, z: p.z });

    if (st.mode === "katamari") {
      events.push({
        type: "attach", holeIdx: h.idx, propId: p.id, propType: p.type,
        r: p.r, h: p.h, color: spec.color, accent: spec.accent, shape: spec.shape,
      });
    }
    if (st.mode === "allin") {
      const tgt = st.targets.find(t => t.type === p.type);
      if (tgt && tgt.got < tgt.need) tgt.got += 1;
    }
  }

  function step(st, rawDt = 1 / 60) {
    const events = [];
    if (!st || st.phase !== "play") return events;
    const dt = clamp(Number(rawDt) || 1 / 60, 0.001, 0.05);
    st.time += dt;

    // 타이머 (올인홀 Freeze 중 일시정지)
    if (st.freezeTimer > 0) {
      st.freezeTimer = Math.max(0, st.freezeTimer - dt);
    } else {
      st.timeLeft = Math.max(0, st.timeLeft - dt);
    }

    // 1. 구멍 이동 & 타이머 업데이트
    for (const h of st.holes) {
      if (h.growTimer > 0) h.growTimer = Math.max(0, h.growTimer - dt);
      if (h.magnetTimer > 0) h.magnetTimer = Math.max(0, h.magnetTimer - dt);
      if (h.compassTimer > 0) h.compassTimer = Math.max(0, h.compassTimer - dt);
      if (h.speedTimer > 0) h.speedTimer = Math.max(0, h.speedTimer - dt);
      if (h.shieldTimer > 0) h.shieldTimer = Math.max(0, h.shieldTimer - dt);
      if (h.stunTimer > 0) h.stunTimer = Math.max(0, h.stunTimer - dt);
      h.r = effectiveRadius(h);

      if (!h.alive) {
        h.respawnTimer -= dt;
        if (h.respawnTimer <= 0) {
          h.alive = true;
          h.shieldTimer = 2.6;
          h.x = (st._rng() * 2 - 1) * 32;
          h.z = (st._rng() * 2 - 1) * 32;
          events.push({ type: "respawn", holeIdx: h.idx });
        }
        continue;
      }

      if (h.kind === "ai") aiThink(st, h);

      const stunMult = h.stunTimer > 0 ? 0.35 : 1;
      const spdMult = h.speedTimer > 0 ? 1.5 : 1;
      // 커질수록 살짝 묵직하지만 시원한 속도감 유지
      const baseSpd = (13.8 + Math.min(7.5, h.r * 0.72)) * stunMult * spdMult;
      h.vx = h.dx * baseSpd;
      h.vz = h.dz * baseSpd;
      const bound = ARENA_HALF - Math.max(1.5, h.r * 0.55);
      h.x = clamp(h.x + h.vx * dt, -bound, bound);
      h.z = clamp(h.z + h.vz * dt, -bound, bound);
    }

    // 2. PvP 구멍 삼키기 (battle 모드)
    if (st.mode === "battle") {
      for (let i = 0; i < st.holes.length; i++) {
        const a = st.holes[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < st.holes.length; j++) {
          const b = st.holes[j];
          if (!b.alive) continue;
          const dist = Math.hypot(a.x - b.x, a.z - b.z);
          if (a.r >= b.r * 1.15 && b.shieldTimer <= 0 && dist < a.r * 0.75) {
            b.alive = false; b.deaths += 1; b.respawnTimer = 2.8;
            a.kills += 1;
            const bonus = 40 + b.lv * 14;
            a.score += bonus * 3;
            grantXp(st, a, bonus, events);
            events.push({ type: "pvp_eat", predatorIdx: a.idx, victimIdx: b.idx, predatorName: a.name, victimName: b.name, bonus });
          } else if (b.r >= a.r * 1.15 && a.shieldTimer <= 0 && dist < b.r * 0.75) {
            a.alive = false; a.deaths += 1; a.respawnTimer = 2.8;
            b.kills += 1;
            const bonus = 40 + a.lv * 14;
            b.score += bonus * 3;
            grantXp(st, b, bonus, events);
            events.push({ type: "pvp_eat", predatorIdx: b.idx, victimIdx: a.idx, predatorName: b.name, victimName: a.name, bonus });
          }
        }
      }
    }

    // 3. 프롭 자석 끌어당기기 & 구멍/괴혼 흡수
    for (const p of st.props) {
      if (p.state === "gone") continue;
      if (p.state === "falling") {
        p.fallT += dt / 0.36;
        const owner = st.holes[p.fallBy];
        if (owner) {
          p.x += (owner.x - p.x) * Math.min(1, dt * 11);
          p.z += (owner.z - p.z) * Math.min(1, dt * 11);
        }
        if (p.fallT >= 1) {
          p.state = "gone";
          st.removedIds.push(p.id);
          if (Array.isArray(st.removedPairs)) st.removedPairs.push([p.id, owner ? owner.idx : -1]);
          if (owner) collectProp(st, owner, p, events);
        }
        continue;
      }

      // idle 상태: 자석 & 흡입 체크
      for (const h of st.holes) {
        if (!h.alive) continue;
        const dx = h.x - p.x;
        const dz = h.z - p.z;
        const dist = Math.hypot(dx, dz);
        const spec = PROP_TYPES[p.type];
        const pullable = spec && !spec.gimmick && canSwallow(st, h, p);

        if (h.magnetTimer > 0 && pullable && dist < h.r + 12.5 && dist > 0.1) {
          const pull = 19 * dt;
          p.x += (dx / dist) * pull;
          p.z += (dz / dist) * pull;
        }

        const catchDist = st.mode === "katamari"
          ? h.r + p.r * 0.62
          : (spec && spec.gimmick ? h.r + p.r * 0.72 : h.r * 0.92 + p.r * 0.18);

        if (dist <= catchDist && canSwallow(st, h, p)) {
          if (st.mode === "katamari" || (spec && spec.gimmick)) {
            p.state = "gone";
            st.removedIds.push(p.id);
            if (Array.isArray(st.removedPairs)) st.removedPairs.push([p.id, h.idx]);
            collectProp(st, h, p, events);
          } else {
            p.state = "falling";
            p.fallBy = h.idx;
            p.fallT = 0;
          }
          break;
        }
      }
    }

    // 4. 승리 / 종료 체크
    if (st.mode === "allin" && st.targets.length > 0 && st.targets.every(t => t.got >= t.need)) {
      finishGame(st, true, events);
      return events;
    }
    if (st.mode === "katamari" && st.holes.some(h => h.r >= st.katamariGoalR)) {
      finishGame(st, true, events);
      return events;
    }
    if (st.timeLeft <= 0) {
      finishGame(st, st.mode === "battle", events);
      return events;
    }

    return events;
  }

  // 온라인 멀티 호스트 → 게스트 압축 스냅샷
  function makeSnapshot(st) {
    return {
      ph: st.phase,
      tl: Math.round(st.timeLeft * 10) / 10,
      fr: Math.round(st.freezeTimer * 10) / 10,
      h: st.holes.map(h => [
        h.idx,
        Math.round(h.x * 100) / 100,
        Math.round(h.z * 100) / 100,
        Math.round(h.r * 100) / 100,
        h.lv,
        h.xp,
        h.score,
        h.kills,
        h.alive ? 1 : 0,
        h.shieldTimer > 0 ? 1 : 0,
        h.growTimer > 0 ? 1 : 0,
        h.magnetTimer > 0 ? 1 : 0,
        h.stunTimer > 0 ? 1 : 0,
        Math.round(h.swallowed),
        h.compassTimer > 0 ? 1 : 0,
      ]),
      rm: st.removedIds.slice(-80),
      tg: st.targets.map(t => t.got),
      bo: st.boosters,
    };
  }

  function applySnapshot(st, snap) {
    if (!st || !snap) return [];
    st.phase = snap.ph || st.phase;
    st.timeLeft = Number(snap.tl) || 0;
    st.freezeTimer = Number(snap.fr) || 0;
    if (Array.isArray(snap.h)) {
      for (const row of snap.h) {
        const h = st.holes[row[0]];
        if (!h) continue;
        h.x = row[1]; h.z = row[2]; h.r = row[3]; h.baseR = row[3];
        h.lv = row[4]; h.xp = row[5]; h.score = row[6]; h.kills = row[7];
        h.alive = !!row[8];
        h.shieldTimer = row[9] ? 1 : 0;
        h.growTimer = row[10] ? 1 : 0;
        h.magnetTimer = row[11] ? 1 : 0;
        h.stunTimer = row[12] ? 1 : 0;
        if (row[13] != null) h.swallowed = row[13];
        if (row[14] != null) h.compassTimer = row[14] ? 1 : 0;
        const lvInfo = levelForXp(h.xp);
        h.nextXp = lvInfo.nextXp;
        h.lvPct = lvInfo.pct;
      }
    }
    const newlyGone = [];
    if (Array.isArray(snap.rm)) {
      const rmSet = new Set(snap.rm);
      for (const p of st.props) {
        if (p.state !== "gone" && rmSet.has(p.id)) {
          p.state = "gone";
          newlyGone.push(p.id);
        }
      }
    }
    if (Array.isArray(snap.tg)) {
      for (let i = 0; i < st.targets.length && i < snap.tg.length; i++) {
        st.targets[i].got = snap.tg[i];
      }
    }
    if (Array.isArray(snap.bo) && Array.isArray(st.boosters)) {
      for (let i = 0; i < st.boosters.length && i < snap.bo.length; i++) {
        const b = snap.bo[i];
        if (b && typeof b === "object") {
          st.boosters[i] = {
            grow: Number(b.grow) || 0,
            magnet: Number(b.magnet) || 0,
            compass: Number(b.compass) || 0,
            freeze: Number(b.freeze) || 0,
          };
        }
      }
    }
    return newlyGone;
  }

  const api = {
    ARENA_HALF,
    PLAY_BOUND,
    MAX_CUSTOM_PROPS,
    PALETTE,
    LEVELS,
    THEMES,
    PROP_TYPES,
    themeProps,
    paletteForEditor,
    levelForXp,
    generateMap,
    validateCustomMap,
    serializeCustomMap,
    parseCustomMapJson,
    createGame,
    setInput,
    useBooster,
    canSwallow,
    findNearestTarget,
    step,
    makeSnapshot,
    applySnapshot,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HoleCore = api;
})(typeof window !== "undefined" ? window : globalThis);
