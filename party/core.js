/* 베니 아일랜드 파티 — 마리오 파티 보드 + 3D 아케이드 광장 핵심 엔진 (UMD)
   · 28칸 분기형 섬 보드(갈림길 2곳) · 6종 칸 · 5종 전략 아이템 · 함정 · 별 쟁탈 · 6종 내장 미니게임 · 3종 보너스 별 */
(function (root) {
  "use strict";

  const AVATARS = [
    { id: "benny", name: "베니 냥", em: "🐱", color: "#38bdf8" },
    { id: "dao",   name: "다오",   em: "🦊", color: "#f97316" },
    { id: "bazzi", name: "배찌",   em: "🐼", color: "#ec4899" },
    { id: "dizni", name: "디지니", em: "🐸", color: "#22c55e" },
  ];

  // 3D 오픈월드 아케이드 광장의 6대 파빌리온 (기존 베니 아케이드 게임 바로 연결)
  const PAVILIONS = [
    {
      id: "card", name: "화투 · 카드 하우스", em: "🎴", color: "#16a34a",
      x: -24, z: -15,
      desc: "고스톱 · 섯다 · 포커 · 조커 홀덤 · 원카드",
      games: [
        { id: "joker", name: "🃏 베니 조커 홀덤", url: "../joker/" },
        { id: "gostop", name: "🎴 고스톱 · 맞고", url: "../gostop/" },
        { id: "seotda", name: "🔥 정통 섯다", url: "../seotda/" },
        { id: "poker", name: "♠️ 홀덤 포커", url: "../poker/" },
        { id: "onecard", name: "☝️ 원카드", url: "../onecard/" },
      ],
    },
    {
      id: "action", name: "물풍선 · 액션 아레나", em: "💦", color: "#38bdf8",
      x: 24, z: -15,
      desc: "베니 홀 시티 · 베니 크아 · 네온 서바이버 · 네온 3D · 배구 · 땅따먹기",
      games: [
        { id: "hole", name: "🕳️ 베니 홀 시티", url: "../hole/" },
        { id: "kua", name: "💦 베니 크아", url: "../kua/" },
        { id: "survivor", name: "⚔️ 네온 서바이버", url: "../survivor/" },
        { id: "neon3d", name: "🏎️ 네온 드라이브 3D", url: "../neon3d/" },
        { id: "volley", name: "🏐 냥냥 배구", url: "../volley/" },
        { id: "land", name: "🖍️ 땅따먹기", url: "../land/" },
        { id: "snake", name: "🐍 지렁이 대결", url: "../snake/" },
      ],
    },
    {
      id: "party_hall", name: "추리 · 파티 극장", em: "🕵️", color: "#8b5cf6",
      x: 28, z: 11,
      desc: "베니 라이어(스파이폴) · 코드네임 · 웨이브랭스 · 베니캐치",
      games: [
        { id: "wavelength", name: "🌊 베니 웨이브랭스", url: "../wavelength/" },
        { id: "liar", name: "🕵️ 베니 라이어 · 스파이폴", url: "../liar/" },
        { id: "codenames", name: "🔤 베니 코드네임", url: "../codenames/" },
        { id: "catch", name: "🖍️ 베니캐치", url: "../catch/" },
        { id: "draw", name: "🎨 베니스트레이션", url: "../draw/" },
      ],
    },
    {
      id: "puzzle", name: "두뇌 · 퍼즐 타워", em: "🧩", color: "#f59e0b",
      x: -28, z: 11,
      desc: "냥합치기 · 두뇌 랩(4×4 연상) · 냥도쿠 · 방탈출 · 지니어스",
      games: [
        { id: "suika", name: "🐱 베니 냥합치기", url: "../suika/" },
        { id: "brain", name: "🧩 두뇌 랩 (4×4 연상)", url: "../brain/" },
        { id: "nyang", name: "🐱 냥도쿠", url: "../nyang/" },
        { id: "escape", name: "🗝️ 비밀 서재 탈출", url: "../escape/" },
        { id: "genius", name: "🧠 베니 지니어스", url: "../genius/" },
      ],
    },
    {
      id: "trad", name: "전통 보드 기원", em: "♟️", color: "#d97706",
      x: -14, z: 26,
      desc: "바둑 · 오목 · 체스 · 장기 · 윷놀이 · 당구",
      games: [
        { id: "yut", name: "🪵 윷놀이", url: "../yut/" },
        { id: "chess", name: "♟️ 체스", url: "../chess/" },
        { id: "janggi", name: "🏯 장기", url: "../janggi/" },
        { id: "baduk", name: "⚫ 바둑", url: "../baduk/" },
        { id: "omok", name: "⚪ 오목", url: "../omok/" },
        { id: "billiards", name: "🎱 당구", url: "../billiards/" },
      ],
    },
    {
      id: "showcase", name: "AI · 외부 명작관", em: "🌐", color: "#0284c7",
      x: 14, z: 26,
      desc: "OpenAI Astra 36종 · 한국 AI 게임 · MIT 140+종 컬렉션",
      games: [
        { id: "showcase", name: "🌐 AI·외부 명작 컬렉션", url: "../showcase/" },
        { id: "survival", name: "🩸 베니 서바이벌", url: "../survival/" },
        { id: "autochess", name: "🐧 롤토체스", url: "../autochess/" },
        { id: "cube", name: "🀄 베니큐브", url: "../cube/" },
      ],
    },
  ];

  // 28칸 깔끔한 비교차 분기형 3D 섬 보드 (외곽 22칸 링 0..21 + 중앙 별빛 호수 다리 22..25 + 동쪽 등대 곶 26..27)
  const BOARD_TILES = [
    { id: 0,  x:   0, z:  18, type: "start",  next: [1],      label: "🏁 스타트 (+5G)" },
    { id: 1,  x:  -5, z:  17, type: "blue",   next: [2],      label: "🔵 +3G" },
    { id: 2,  x: -10, z:  15, type: "blue",   next: [3],      label: "🔵 +3G" },
    { id: 3,  x: -14, z:  11, type: "event",  next: [4],      label: "❓ 해프닝" },
    { id: 4,  x: -17, z:   6, type: "shop",   next: [5, 22],  label: "🛍️ 상점 · 갈림길", forkNames: ["북쪽 해변 길", "중앙 별빛 다리 지름길!"] },
    { id: 5,  x: -18, z:   0, type: "blue",   next: [6],      label: "🔵 +3G" },
    { id: 6,  x: -17, z:  -6, type: "red",    next: [7],      label: "🔴 -3G" },
    { id: 7,  x: -14, z: -11, type: "blue",   next: [8],      label: "🔵 +3G" },
    { id: 8,  x: -10, z: -15, type: "lucky",  next: [9],      label: "🍀 럭키 찬스" },
    { id: 9,  x:  -5, z: -17, type: "blue",   next: [10],     label: "🔵 +3G" },
    { id: 10, x:   0, z: -18, type: "event",  next: [11],     label: "❓ 해프닝" },
    { id: 11, x:   5, z: -17, type: "blue",   next: [12],     label: "🔵 +3G" },
    { id: 12, x:  10, z: -15, type: "bowser", next: [13],     label: "😈 악당 룰렛" },
    { id: 13, x:  14, z: -11, type: "shop",   next: [14, 26], label: "🛍️ 상점 · 갈림길", forkNames: ["동쪽 해안 길", "황금 곶 보너스 길!"] },
    { id: 14, x:  17, z:  -6, type: "blue",   next: [15],     label: "🔵 +3G" },
    { id: 15, x:  18, z:   0, type: "red",    next: [16],     label: "🔴 -3G" },
    { id: 16, x:  17, z:   6, type: "blue",   next: [17],     label: "🔵 +3G" },
    { id: 17, x:  14, z:  11, type: "event",  next: [18],     label: "❓ 해프닝" },
    { id: 18, x:  10, z:  15, type: "blue",   next: [19],     label: "🔵 +3G" },
    { id: 19, x:   6, z:  17, type: "red",    next: [20],     label: "🔴 -3G" },
    { id: 20, x:   3, z:  13, type: "lucky",  next: [21],     label: "🍀 럭키 찬스" },
    { id: 21, x:  -2, z:  13, type: "blue",   next: [0],      label: "🔵 +3G" },
    // 갈림길 1: 중앙 별빛 호수 다리 (4 -> 22 -> 23 -> 24 -> 25 -> 16)
    { id: 22, x: -11, z:   4, type: "blue",   next: [23],     label: "🌉 다리 +3G" },
    { id: 23, x:  -5, z:   4, type: "event",  next: [24],     label: "❓ 호수 해프닝" },
    { id: 24, x:   2, z:   4, type: "lucky",  next: [25],     label: "🍀 별빛 럭키" },
    { id: 25, x:  10, z:   5, type: "blue",   next: [16],     label: "🌉 다리 +3G" },
    // 갈림길 2: 동쪽 황금 곶 우회로 (13 -> 26 -> 27 -> 16)
    { id: 26, x:  22, z:  -5, type: "lucky",  next: [27],     label: "🍀 황금 곶" },
    { id: 27, x:  22, z:   2, type: "event",  next: [16],     label: "❓ 등대 해프닝" },
  ];

  const STAR_SPOTS = [7, 11, 16, 20, 24, 27];

  const ITEMS = {
    double: { id: "double", em: "🍄", name: "더블 주사위", price: 7,  desc: "주사위를 2개 굴려 2~12칸 전진!" },
    custom: { id: "custom", em: "🎯", name: "황금 주사위", price: 10, desc: "1~6 중 원하는 눈을 정확히 선택!" },
    magnet: { id: "magnet", em: "🧲", name: "코인 자석",   price: 8,  desc: "코인 1등 상대에게서 6코인 강탈!" },
    trap:   { id: "trap",   em: "💣", name: "함정 캡슐",   price: 6,  desc: "현재 칸에 함정 설치 (밟은 상대 -6G)" },
    warp:   { id: "warp",   em: "🚀", name: "별 워프",     price: 12, desc: "황금 별 바로 앞 칸으로 즉시 순간이동!" },
  };

  const MINIGAMES = [
    { id: "reaction", em: "⚡", name: "번개 반응속도 대결", desc: "신호가 초록빛으로 바뀌면 가장 빠르게 탭!" },
    { id: "coindrop", em: "🍎", name: "별코인 폭포 받기",   desc: "15초간 폭탄을 피하고 떨어지는 코인·별을 잡으세요!" },
    { id: "memory",   em: "🧠", name: "순간 기억력 플래시", desc: "반짝이는 4칸 패턴을 기억해 순서대로 터치!" },
    { id: "timing",   em: "🎯", name: "황금 타이밍 스톱",   desc: "움직이는 바늘을 중앙 황금 존에 3번 정밀 정지!" },
    { id: "math",     em: "🔢", name: "초스피드 암산 레이스", desc: "빠른 사칙연산 5문제를 가장 빠르게 정확히 풀기!" },
    { id: "bomb",     em: "💣", name: "폭탄 퓨즈 치킨게임", desc: "폭발 직전 99%에 가장 가깝게 멈추는 담력 승부!" },
  ];

  function mulberry32(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function findPredecessor(tileId) {
    for (const t of BOARD_TILES) {
      if (t.next.includes(tileId)) return t.id;
    }
    return 0;
  }

  function pickNextStarSpot(rng, excludeTile) {
    const cands = STAR_SPOTS.filter(id => id !== excludeTile);
    return cands[Math.floor(rng() * cands.length)];
  }

  function createGame(opts = {}) {
    const seed = opts.seed != null ? Number(opts.seed) : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    const rng = mulberry32(seed);
    const maxTurns = [5, 7, 10, 15].includes(Number(opts.maxTurns)) ? Number(opts.maxTurns) : 7;
    const rawPlayers = Array.isArray(opts.players) && opts.players.length >= 2 ? opts.players.slice(0, 4) : [
      { id: "p0", name: "베니", kind: "human", tier: "normal" },
      { id: "ai1", name: "다오", kind: "ai", tier: "normal" },
      { id: "ai2", name: "배찌", kind: "ai", tier: "normal" },
      { id: "ai3", name: "디지니", kind: "ai", tier: "normal" },
    ];

    const players = rawPlayers.map((p, i) => ({
      idx: i,
      id: String(p.id || `p${i}`),
      name: String(p.name || AVATARS[i % AVATARS.length].name).slice(0, 12),
      kind: p.kind === "ai" ? "ai" : "human",
      tier: p.tier || "normal",
      avatar: AVATARS[i % AVATARS.length],
      tile: 0,
      coins: 10,
      stars: 0,
      items: [], // 최대 3개
      mgWins: 0,
      eventsHit: 0,
      maxCoins: 10,
    }));

    const starTile = pickNextStarSpot(rng, -1);
    return {
      seed,
      _rng: rng,
      turn: 1,
      maxTurns,
      activeIdx: 0,
      phase: "turn_start", // turn_start | moving | choose_fork | buy_star | shop | tile_done | minigame | minigame_result | over
      players,
      starTile,
      starCost: 20,
      traps: {}, // { tileId: ownerIdx }
      pendingSteps: 0,
      lastRoll: null,
      usedItemThisTurn: false,
      activeItem: null, // 'double' | 'custom'
      pathTrail: [], // 이동 애니메이션용 거친 칸 배열
      lastEventMsg: "🎪 베니 아일랜드 파티에 오신 걸 환영해요! 주사위를 굴려 ⭐ 별을 모으세요!",
      currentMinigame: null,
      lastMgIdx: -1,
      lastMgResult: null,
      bonusStars: null,
      standings: null,
    };
  }

  function currentPlayer(st) {
    return st && st.players ? st.players[st.activeIdx] : null;
  }

  function addCoins(p, delta) {
    p.coins = Math.max(0, p.coins + delta);
    if (p.coins > p.maxCoins) p.maxCoins = p.coins;
  }

  // 아이템 사용 (주사위 굴리기 전)
  function useItem(st, itemIdx) {
    if (!st || st.phase !== "turn_start" || st.usedItemThisTurn) return { ok: false, err: "지금은 아이템을 쓸 수 없어요." };
    const p = currentPlayer(st);
    const itemId = p.items[itemIdx];
    if (!itemId || !ITEMS[itemId]) return { ok: false, err: "해당 아이템이 없어요." };

    p.items.splice(itemIdx, 1);
    st.usedItemThisTurn = true;

    if (itemId === "double" || itemId === "custom") {
      st.activeItem = itemId;
      st.lastEventMsg = `${p.avatar.em} ${p.name}: ${ITEMS[itemId].em} ${ITEMS[itemId].name} 발동!`;
      return { ok: true, itemId, msg: st.lastEventMsg };
    }
    if (itemId === "magnet") {
      const others = st.players.filter(o => o.idx !== p.idx && o.coins > 0).sort((a, b) => b.coins - a.coins);
      if (others.length) {
        const vic = others[0];
        const stolen = Math.min(6, vic.coins);
        addCoins(vic, -stolen);
        addCoins(p, stolen);
        st.lastEventMsg = `🧲 ${p.name}이(가) ${vic.name}에게서 ${stolen}코인을 쏙 빼앗았어요!`;
      } else {
        st.lastEventMsg = `🧲 뺏을 코인이 있는 상대가 없었어요…`;
      }
      return { ok: true, itemId, msg: st.lastEventMsg };
    }
    if (itemId === "trap") {
      st.traps[p.tile] = p.idx;
      st.lastEventMsg = `💣 ${p.name}이(가) ${p.tile}번 칸에 몰래 함정을 설치했어요!`;
      return { ok: true, itemId, msg: st.lastEventMsg };
    }
    if (itemId === "warp") {
      const target = findPredecessor(st.starTile);
      p.tile = target;
      st.pathTrail = [target];
      st.lastEventMsg = `🚀 ${p.name}이(가) 황금 별 바로 앞(${target}번 칸)으로 순간이동!!`;
      return { ok: true, itemId, msg: st.lastEventMsg, warpedTo: target };
    }
    return { ok: false };
  }

  // 주사위 굴리기 (customVal 은 황금 주사위 사용 시 1..6)
  function rollDice(st, customVal = null) {
    if (!st || st.phase !== "turn_start") return { ok: false, err: "주사위를 굴릴 차례가 아닙니다." };
    const p = currentPlayer(st);
    let rolls = [];
    if (st.activeItem === "custom") {
      const v = Math.max(1, Math.min(6, Math.round(Number(customVal) || 4)));
      rolls = [v];
    } else if (st.activeItem === "double") {
      rolls = [1 + Math.floor(st._rng() * 6), 1 + Math.floor(st._rng() * 6)];
    } else {
      rolls = [1 + Math.floor(st._rng() * 6)];
    }
    const total = rolls.reduce((a, b) => a + b, 0);
    st.lastRoll = { rolls, total, by: p.idx };
    st.activeItem = null;
    st.pendingSteps = total;
    st.pathTrail = [p.tile];
    st.lastEventMsg = `🎲 ${p.name} 주사위 결과: ${rolls.join(" + ")} = ${total}칸!`;
    return Object.assign({ rolls, total }, advanceSteps(st));
  }

  function advanceSteps(st) {
    const p = currentPlayer(st);
    while (st.pendingSteps > 0) {
      const curTile = BOARD_TILES[p.tile];
      if (curTile.next.length > 1) {
        st.phase = "choose_fork";
        return { ok: true, phase: st.phase, options: curTile.next.slice(), forkNames: curTile.forkNames || ["길 1", "길 2"] };
      }
      const nxt = curTile.next[0];
      p.tile = nxt;
      st.pathTrail.push(nxt);
      st.pendingSteps -= 1;

      // 스타트 통과 급여 (+5G)
      if (nxt === 0) {
        addCoins(p, 5);
        st.lastEventMsg += " · 🏁 스타트 통과 +5G!";
      }
      // 별 스팟 도착/통과 시 구매 기회 (코인 충분할 때)
      if (nxt === st.starTile && p.coins >= st.starCost) {
        st.phase = "buy_star";
        return { ok: true, phase: "buy_star", cost: st.starCost };
      }
      // 상점 칸에 정확히 멈추거나 지나갈 때 (정확히 멈췄을 때만 상점 진입)
      if (st.pendingSteps === 0 && BOARD_TILES[nxt].type === "shop") {
        st.phase = "shop";
        return { ok: true, phase: "shop" };
      }
    }
    return resolveLandingTile(st);
  }

  function chooseFork(st, branchIdx) {
    if (!st || st.phase !== "choose_fork") return { ok: false };
    const p = currentPlayer(st);
    const curTile = BOARD_TILES[p.tile];
    const idx = branchIdx === 1 && curTile.next.length > 1 ? 1 : 0;
    const nxt = curTile.next[idx];
    p.tile = nxt;
    st.pathTrail.push(nxt);
    st.pendingSteps -= 1;
    if (nxt === st.starTile && p.coins >= st.starCost) {
      st.phase = "buy_star";
      return { ok: true, phase: "buy_star", cost: st.starCost };
    }
    return advanceSteps(st);
  }

  function decideStar(st, buy) {
    if (!st || st.phase !== "buy_star") return { ok: false };
    const p = currentPlayer(st);
    if (buy && p.coins >= st.starCost) {
      addCoins(p, -st.starCost);
      p.stars += 1;
      const oldSpot = st.starTile;
      st.starTile = pickNextStarSpot(st._rng, oldSpot);
      st.starCost = 20;
      st.lastEventMsg = `⭐ ${p.name}이(가) 황금 별 획득!! (현재 ⭐${p.stars}) · 별이 ${st.starTile}번 칸으로 이동했어요!`;
    } else {
      st.lastEventMsg = `${p.name}이(가) 별 구매를 다음 기회로 미뤘어요.`;
    }
    return advanceSteps(st);
  }

  function shopAction(st, itemId) {
    if (!st || st.phase !== "shop") return { ok: false };
    const p = currentPlayer(st);
    if (itemId && ITEMS[itemId]) {
      const it = ITEMS[itemId];
      if (p.items.length >= 3) return { ok: false, err: "아이템은 최대 3개까지 보유할 수 있어요!" };
      if (p.coins < it.price) return { ok: false, err: "코인이 부족해요." };
      addCoins(p, -it.price);
      p.items.push(itemId);
      st.lastEventMsg = `🛍️ ${p.name}: ${it.em} ${it.name} 구매!`;
    } else {
      st.lastEventMsg = `🛍️ ${p.name}이(가) 상점을 둘러보고 나왔어요.`;
    }
    st.phase = "tile_done";
    return { ok: true, phase: "tile_done", msg: st.lastEventMsg };
  }

  function resolveLandingTile(st) {
    const p = currentPlayer(st);
    const tile = BOARD_TILES[p.tile];
    let msg = "";

    // 1. 상대 함정 체크
    if (st.traps[p.tile] != null && st.traps[p.tile] !== p.idx) {
      const owner = st.players[st.traps[p.tile]];
      const loss = Math.min(6, p.coins);
      addCoins(p, -loss);
      if (owner) addCoins(owner, Math.min(3, loss));
      delete st.traps[p.tile];
      msg = `💥 펑! ${owner ? owner.name : "상대"}의 함정을 밟아 -${loss}G! `;
    }

    // 2. 칸 고유 효과
    if (tile.type === "blue") {
      addCoins(p, 3);
      msg += `🔵 파랑 칸! ${p.name} +3G 획득!`;
    } else if (tile.type === "red") {
      const lost = Math.min(3, p.coins);
      addCoins(p, -lost);
      msg += `🔴 빨강 칸! ${p.name} -${lost}G…`;
    } else if (tile.type === "lucky") {
      if (st._rng() < 0.5 || p.items.length >= 3) {
        addCoins(p, 7);
        msg += `🍀 럭키 찬스! 보물상자에서 +7G 발견!!`;
      } else {
        const keys = Object.keys(ITEMS);
        const gift = keys[Math.floor(st._rng() * keys.length)];
        p.items.push(gift);
        msg += `🍀 럭키 찬스! ${ITEMS[gift].em} ${ITEMS[gift].name} 무료 획득!!`;
      }
    } else if (tile.type === "event") {
      p.eventsHit += 1;
      const evRoll = Math.floor(st._rng() * 4);
      if (evRoll === 0) {
        for (const pl of st.players) addCoins(pl, 4);
        msg += `❓ 섬 축제 해프닝! 전원에게 코인 소나기 +4G!`;
      } else if (evRoll === 1) {
        const others = st.players.filter(o => o.idx !== p.idx);
        const tgt = others[Math.floor(st._rng() * others.length)];
        const tmp = p.tile; p.tile = tgt.tile; tgt.tile = tmp;
        st.pathTrail = [];
        msg += `❓ 순간이동 해프닝! ${p.name} ↔ ${tgt.name} 자리 교체!!`;
      } else if (evRoll === 2) {
        st.starCost = 10;
        msg += `❓ 깜짝 세일 해프닝! 다음 황금 별 가격이 반값(10G)이 되었어요!!`;
      } else {
        const gain = 5 + Math.floor(st._rng() * 6);
        addCoins(p, gain);
        msg += `❓ 숨은 조개껍질 발견! ${p.name} +${gain}G!`;
      }
    } else if (tile.type === "bowser") {
      p.eventsHit += 1;
      const bRoll = Math.floor(st._rng() * 3);
      if (bRoll === 0) {
        const lost = Math.min(5, p.coins);
        addCoins(p, -lost);
        msg += `😈 악당 룰렛! 세금 징수 -${lost}G!`;
      } else if (bRoll === 1) {
        const total = st.players.reduce((s, x) => s + x.coins, 0);
        const each = Math.floor(total / st.players.length);
        for (const x of st.players) { x.coins = each; if (x.coins > x.maxCoins) x.maxCoins = x.coins; }
        msg += `😈 악당 대혁명! 전원 코인을 공평하게 ${each}G씩 재분배!!`;
      } else {
        const bonus = 6;
        addCoins(p, bonus);
        msg += `😈 의외의 관용! 악당이 기분이 좋아 +${bonus}G를 줬어요!`;
      }
    } else {
      msg += `🏁 스타트 광장 휴식!`;
    }

    st.lastEventMsg = msg;
    st.phase = "tile_done";
    return { ok: true, phase: "tile_done", msg };
  }

  function endPlayerTurn(st) {
    if (!st || st.phase !== "tile_done") return { ok: false };
    st.usedItemThisTurn = false;
    st.activeItem = null;
    st.pathTrail = [];
    st.activeIdx += 1;

    if (st.activeIdx >= st.players.length) {
      // 모든 플레이어 1턴 완료 → 라운드 종료 미니게임!
      st.activeIdx = 0;
      let mgIdx = Math.floor(st._rng() * MINIGAMES.length);
      if (mgIdx === st.lastMgIdx) mgIdx = (mgIdx + 1) % MINIGAMES.length;
      st.lastMgIdx = mgIdx;
      st.currentMinigame = MINIGAMES[mgIdx];
      st.phase = "minigame";
      st.lastEventMsg = `🎮 ${st.turn}턴 종료! 미니게임: ${st.currentMinigame.em} ${st.currentMinigame.name}`;
      return { ok: true, phase: "minigame", minigame: st.currentMinigame };
    }

    st.phase = "turn_start";
    st.lastEventMsg = `${st.players[st.activeIdx].avatar.em} ${st.players[st.activeIdx].name} 차례예요!`;
    return { ok: true, phase: "turn_start" };
  }

  // AI 미니게임 점수 시뮬레이션 (0..1000 정규화 스케일)
  function simulateAiMinigameScore(st, playerIdx) {
    const p = st.players[playerIdx];
    const base = p.tier === "hard" ? 680 : p.tier === "easy" ? 360 : 520;
    return Math.round(base + (st._rng() + st._rng() - 1) * 260);
  }

  // 미니게임 결과 반영 → 코인 분배 → 다음 턴 또는 게임 종료 + 보너스 별 시상
  function finishMinigame(st, scoresByIdx) {
    if (!st || st.phase !== "minigame") return { ok: false };
    const rows = st.players.map((p, i) => ({
      idx: i,
      name: p.name,
      em: p.avatar.em,
      score: Number.isFinite(Number(scoresByIdx[i])) ? Number(scoresByIdx[i]) : simulateAiMinigameScore(st, i),
    }));
    rows.sort((a, b) => b.score - a.score);
    const payouts = [10, 5, 2, 0];
    const topScore = rows[0].score;
    for (let r = 0; r < rows.length; r++) {
      const prize = rows[r].score === topScore ? 10 : (payouts[r] || 0);
      rows[r].prize = prize;
      addCoins(st.players[rows[r].idx], prize);
      if (rows[r].score === topScore) st.players[rows[r].idx].mgWins += 1;
    }
    st.lastMgResult = { minigame: st.currentMinigame, rows };
    st.phase = "minigame_result";
    st.lastEventMsg = `🏆 ${rows[0].em} ${rows[0].name} 미니게임 우승! (+10G)`;
    return { ok: true, result: st.lastMgResult };
  }

  function nextTurnAfterMinigame(st) {
    if (!st || st.phase !== "minigame_result") return { ok: false };
    if (st.turn >= st.maxTurns) {
      // 최종 보너스 별 3종 수여!
      const awardMax = (fn, title, em) => {
        let bestVal = -1;
        for (const p of st.players) bestVal = Math.max(bestVal, fn(p));
        const winners = st.players.filter(p => fn(p) === bestVal);
        for (const w of winners) w.stars += 1;
        return { title, em, winners: winners.map(w => w.name), value: bestVal };
      };
      st.bonusStars = [
        awardMax(p => p.maxCoins, "💰 부자 별 (최고 코인)", "💰"),
        awardMax(p => p.mgWins, "🏆 미니게임 별 (최다 우승)", "🏆"),
        awardMax(p => p.eventsHit, "❓ 해프닝 별 (최다 이벤트)", "❓"),
      ];
      st.standings = st.players.slice().sort((a, b) => b.stars - a.stars || b.coins - a.coins);
      st.phase = "over";
      st.lastEventMsg = `👑 최종 아일랜드 슈퍼스타: ${st.standings[0].avatar.em} ${st.standings[0].name} (⭐${st.standings[0].stars} · 🪙${st.standings[0].coins})!`;
      return { ok: true, phase: "over", standings: st.standings, bonusStars: st.bonusStars };
    }
    st.turn += 1;
    st.activeIdx = 0;
    st.pathTrail = [];
    st.phase = "turn_start";
    st.lastEventMsg = `🌅 ${st.turn} / ${st.maxTurns} 턴 시작! ${st.players[0].avatar.em} ${st.players[0].name} 차례!`;
    return { ok: true, phase: "turn_start" };
  }

  // AI 턴 자동 의사결정 헬퍼
  function aiStep(st) {
    if (!st || st.phase === "over") return null;
    const p = currentPlayer(st);
    if (!p || p.kind !== "ai") return null;

    if (st.phase === "turn_start") {
      // 유용한 아이템이 있으면 65% 확률로 사용
      if (!st.usedItemThisTurn && p.items.length > 0 && st._rng() < 0.65) {
        return useItem(st, 0);
      }
      const customVal = st.activeItem === "custom" ? (1 + Math.floor(st._rng() * 6)) : null;
      return rollDice(st, customVal);
    }
    if (st.phase === "choose_fork") {
      // 별에 더 가까운 방향 선호 (간단히 50% 또는 거리 비교)
      const tile = BOARD_TILES[p.tile];
      const starPos = BOARD_TILES[st.starTile];
      const d0 = Math.hypot(BOARD_TILES[tile.next[0]].x - starPos.x, BOARD_TILES[tile.next[0]].z - starPos.z);
      const d1 = Math.hypot(BOARD_TILES[tile.next[1]].x - starPos.x, BOARD_TILES[tile.next[1]].z - starPos.z);
      return chooseFork(st, d1 < d0 ? 1 : 0);
    }
    if (st.phase === "buy_star") return decideStar(st, true);
    if (st.phase === "shop") {
      if (p.items.length < 3 && p.coins >= 12 && st._rng() < 0.6) return shopAction(st, "warp");
      if (p.items.length < 3 && p.coins >= 7 && st._rng() < 0.6) return shopAction(st, "double");
      return shopAction(st, null);
    }
    if (st.phase === "tile_done") return endPlayerTurn(st);
    return null;
  }

  const api = {
    AVATARS,
    PAVILIONS,
    BOARD_TILES,
    STAR_SPOTS,
    ITEMS,
    MINIGAMES,
    createGame,
    currentPlayer,
    useItem,
    rollDice,
    chooseFork,
    decideStar,
    shopAction,
    endPlayerTurn,
    simulateAiMinigameScore,
    finishMinigame,
    nextTurnAfterMinigame,
    aiStep,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PartyCore = api;
})(typeof window !== "undefined" ? window : globalThis);
