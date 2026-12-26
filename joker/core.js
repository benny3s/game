/* 베니 조커 홀덤 — Balatro 영감 1인 포커 로그라이크 덱빌더 엔진 (UMD)
   · 52장 덱 · 10종 족보 + 행성 레벨업 · 20종 고유 조커 카드 · 8 앤티(스몰/빅/보스) · 상점 경제 · 일일 시드 */
(function (root) {
  "use strict";

  const SUITS = ["S", "H", "D", "C"];
  const SUIT_SYM = { S: "♠", H: "♥", D: "♦", C: "♣" };
  const RANK_LABEL = { 2:"2", 3:"3", 4:"4", 5:"5", 6:"6", 7:"7", 8:"8", 9:"9", 10:"10", 11:"J", 12:"Q", 13:"K", 14:"A" };

  const HAND_DEFS = {
    royal_flush:    { id: "royal_flush",    name: "로열 플러시",    chips: 120, mult: 10, cStep: 45, mStep: 4, rank: 9 },
    straight_flush: { id: "straight_flush", name: "스트레이트 플러시", chips: 100, mult: 8,  cStep: 40, mStep: 4, rank: 8 },
    four_kind:      { id: "four_kind",      name: "포카드",         chips: 60,  mult: 7,  cStep: 30, mStep: 3, rank: 7 },
    full_house:     { id: "full_house",     name: "풀하우스",       chips: 40,  mult: 4,  cStep: 25, mStep: 2, rank: 6 },
    flush:          { id: "flush",          name: "플러시",         chips: 35,  mult: 4,  cStep: 20, mStep: 2, rank: 5 },
    straight:       { id: "straight",       name: "스트레이트",     chips: 30,  mult: 4,  cStep: 25, mStep: 2, rank: 4 },
    three_kind:     { id: "three_kind",     name: "트리플",         chips: 30,  mult: 3,  cStep: 20, mStep: 2, rank: 3 },
    two_pair:       { id: "two_pair",       name: "투페어",         chips: 20,  mult: 2,  cStep: 15, mStep: 1, rank: 2 },
    one_pair:       { id: "one_pair",       name: "원페어",         chips: 10,  mult: 2,  cStep: 15, mStep: 1, rank: 1 },
    high_card:      { id: "high_card",      name: "하이카드",       chips: 5,   mult: 1,  cStep: 10, mStep: 1, rank: 0 },
  };

  const JOKERS = [
    { id: "jolly",       em: "😊", name: "유쾌한 조커",    rarity: "일반", price: 4, desc: "원페어 이상 족보 시 +8 배수" },
    { id: "zany",        em: "🤪", name: "트리플 광대",    rarity: "일반", price: 5, desc: "트리플 이상 족보 시 +12 배수" },
    { id: "droll",       em: "💎", name: "플러시 귀족",    rarity: "일반", price: 5, desc: "플러시(포함) 시 +11 배수" },
    { id: "crazy",       em: "🌀", name: "스트레이트 마술사", rarity: "일반", price: 5, desc: "스트레이트(포함) 시 +12 배수" },
    { id: "sly",         em: "🦊", name: "페어 수집가",    rarity: "일반", price: 4, desc: "원페어 이상 시 +55 칩" },
    { id: "hearts_love", em: "❤️", name: "하트 마니아",    rarity: "일반", price: 5, desc: "득점 ♥ 카드마다 +4 배수" },
    { id: "spade_knt",   em: "♠️", name: "스페이드 기사",  rarity: "일반", price: 5, desc: "득점 ♠ 카드마다 +45 칩" },
    { id: "dia_rich",    em: "♦️", name: "다이아 부자",    rarity: "희귀", price: 6, desc: "득점 ♦ 카드마다 +2 배수 & +1G" },
    { id: "club_luck",   em: "♣️", name: "클로버 행운",    rarity: "일반", price: 5, desc: "득점 ♣ 카드마다 +4 배수" },
    { id: "face_party",  em: "👑", name: "왕족 파티",      rarity: "희귀", price: 6, desc: "득점 J·Q·K마다 +35 칩 & +3 배수" },
    { id: "odd_hero",    em: "🔢", name: "홀수 수호자",    rarity: "일반", price: 4, desc: "득점 홀수(A,3,5,7,9)마다 +35 칩" },
    { id: "even_dance",  em: "💃", name: "짝수 댄서",      rarity: "일반", price: 4, desc: "득점 짝수(2,4,6,8,10)마다 +4 배수" },
    { id: "last_stand",  em: "🔥", name: "마지막 한 방",   rarity: "희귀", price: 7, desc: "마지막 핸드(남은 0)일 때 ×2.5 배수" },
    { id: "minimal",     em: "🤏", name: "미니멀리스트",   rarity: "희귀", price: 6, desc: "3장 이하만 냈을 때 ×2 배수" },
    { id: "lucky_cat",   em: "🐱", name: "행운의 베니냥",  rarity: "희귀", price: 6, desc: "보유 5G당 +3 배수 (최대 +30)" },
    { id: "steel_nerve", em: "🛡️", name: "철벽 조커",      rarity: "희귀", price: 6, desc: "남은 버리기 1회당 +5 배수" },
    { id: "ace_rocket",  em: "🚀", name: "에이스 로켓",    rarity: "전설", price: 8, desc: "득점 A마다 +50 칩 & ×1.5 배수" },
    { id: "gold_pig",    em: "🐷", name: "황금 돼지",      rarity: "일반", price: 5, desc: "블라인드 클리어 시 추가 +5G" },
    { id: "supernova",   em: "🌟", name: "초신성",         rarity: "희귀", price: 7, desc: "이번 런 해당 족보 사용 횟수×3 배수" },
    { id: "benny_crown", em: "🏆", name: "베니의 왕관",    rarity: "전설", price: 9, desc: "모든 핸드 최종 ×2.2 배수!" },
  ];

  const BOSS_MODS = [
    { id: "no_hearts",     name: "💔 하트 봉인",     desc: "♥ 카드는 기본 칩 0점" },
    { id: "minus_discard", name: "🚫 버리기 축소",   desc: "이번 라운드 버리기 1회 감소" },
    { id: "must_5",        name: "✋ 5장 강제",      desc: "반드시 5장을 선택해 제출해야 함" },
    { id: "high_wall",     name: "🧱 거대 장벽",     desc: "목표 점수가 30% 상승!" },
    { id: "face_half",     name: "🎭 왕족 약화",     desc: "J·Q·K 기본 칩 절반" },
  ];

  // 앤티별 기본 목표 (스몰 / 빅 / 보스)
  const ANTE_BASE = [300, 650, 1250, 2400, 4500, 8200, 14000, 23000];
  const BLIND_MULT = [1.0, 1.5, 2.1];
  const BLIND_NAMES = ["스몰 블라인드", "빅 블라인드", "보스 블라인드"];
  const BLIND_REWARDS = [4, 5, 7];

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

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function cardBaseChips(rank) {
    if (rank === 14) return 11;
    if (rank >= 11) return 10;
    return rank;
  }

  function makeDeck() {
    const deck = [];
    let id = 1;
    for (const suit of SUITS) {
      for (let rank = 2; rank <= 14; rank++) {
        deck.push({ id: id++, suit, rank, enh: null }); // enh: null | 'bonus' | 'mult' | 'glass' | 'gold'
      }
    }
    return deck;
  }

  // 1~5장 포커 족보 판별 + 실제 득점 카드 목록 반환
  function evaluateHand(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return null;
    const sorted = cards.slice().sort((a, b) => b.rank - a.rank);
    const n = sorted.length;

    const byRank = new Map();
    for (const c of sorted) {
      if (!byRank.has(c.rank)) byRank.set(c.rank, []);
      byRank.get(c.rank).push(c);
    }
    const groups = [...byRank.values()].sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);

    const isFlush = n === 5 && sorted.every(c => c.suit === sorted[0].suit);
    let isStraight = false;
    let isRoyal = false;
    if (n === 5 && groups.length === 5) {
      const ranks = sorted.map(c => c.rank);
      if (ranks[0] - ranks[4] === 4) {
        isStraight = true;
        if (ranks[0] === 14 && ranks[4] === 10) isRoyal = true;
      } else if (ranks[0] === 14 && ranks[1] === 5 && ranks[2] === 4 && ranks[3] === 3 && ranks[4] === 2) {
        isStraight = true; // A-2-3-4-5 휠 스트레이트
      }
    }

    if (isFlush && isRoyal) return { type: "royal_flush", def: HAND_DEFS.royal_flush, scoring: sorted };
    if (isFlush && isStraight) return { type: "straight_flush", def: HAND_DEFS.straight_flush, scoring: sorted };
    if (groups[0].length === 4) return { type: "four_kind", def: HAND_DEFS.four_kind, scoring: groups[0] };
    if (groups[0].length === 3 && groups[1] && groups[1].length === 2) return { type: "full_house", def: HAND_DEFS.full_house, scoring: sorted };
    if (isFlush) return { type: "flush", def: HAND_DEFS.flush, scoring: sorted };
    if (isStraight) return { type: "straight", def: HAND_DEFS.straight, scoring: sorted };
    if (groups[0].length === 3) return { type: "three_kind", def: HAND_DEFS.three_kind, scoring: groups[0] };
    if (groups[0].length === 2 && groups[1] && groups[1].length === 2) {
      return { type: "two_pair", def: HAND_DEFS.two_pair, scoring: [...groups[0], ...groups[1]] };
    }
    if (groups[0].length === 2) return { type: "one_pair", def: HAND_DEFS.one_pair, scoring: groups[0] };
    return { type: "high_card", def: HAND_DEFS.high_card, scoring: [sorted[0]] };
  }

  function handStats(st, type) {
    const def = HAND_DEFS[type];
    const lv = (st.handLevels && st.handLevels[type]) || 1;
    return {
      lv,
      chips: def.chips + (lv - 1) * def.cStep,
      mult: def.mult + (lv - 1) * def.mStep,
    };
  }

  function targetFor(ante, blindIdx, bossMod) {
    const base = ante <= ANTE_BASE.length ? ANTE_BASE[ante - 1] : Math.round(ANTE_BASE[ANTE_BASE.length - 1] * Math.pow(1.65, ante - ANTE_BASE.length));
    let t = Math.round(base * BLIND_MULT[blindIdx]);
    if (blindIdx === 2 && bossMod && bossMod.id === "high_wall") t = Math.round(t * 1.3);
    return t;
  }

  function drawToFull(st) {
    while (st.hand.length < st.handSize && st.drawPile.length > 0) {
      st.hand.push(st.drawPile.pop());
    }
    sortHand(st, st.sortBy);
  }

  function sortHand(st, by = "rank") {
    st.sortBy = by === "suit" ? "suit" : "rank";
    const sOrder = { S: 0, H: 1, D: 2, C: 3 };
    st.hand.sort((a, b) => {
      if (st.sortBy === "suit") return sOrder[a.suit] - sOrder[b.suit] || b.rank - a.rank;
      return b.rank - a.rank || sOrder[a.suit] - sOrder[b.suit];
    });
  }

  function startBlind(st) {
    st.phase = "play";
    st.blindScore = 0;
    st.bossMod = st.blindIdx === 2 ? BOSS_MODS[(st.ante - 1 + (st.seed % BOSS_MODS.length)) % BOSS_MODS.length] : null;
    st.targetScore = targetFor(st.ante, st.blindIdx, st.bossMod);
    st.handsLeft = 4;
    st.discardsLeft = st.bossMod && st.bossMod.id === "minus_discard" ? 2 : 3;
    st.drawPile = shuffle(st.deck.map(c => Object.assign({}, c)), st._rng);
    st.hand = [];
    st.selectedIds = [];
    st.lastPlay = null;
    drawToFull(st);
  }

  function createGame(opts = {}) {
    const daily = !!opts.daily;
    const seed = opts.seed != null ? Number(opts.seed) : (daily ? todaySeed() : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0));
    const rng = mulberry32(seed);
    const handLevels = {};
    const handCounts = {};
    for (const k of Object.keys(HAND_DEFS)) { handLevels[k] = 1; handCounts[k] = 0; }

    const st = {
      daily,
      seed,
      _rng: rng,
      ante: 1,
      maxAnte: 8,
      blindIdx: 0, // 0=스몰, 1=빅, 2=보스
      bossMod: null,
      targetScore: 300,
      blindScore: 0,
      totalScore: 0,
      bestHandScore: 0,
      handsLeft: 4,
      discardsLeft: 3,
      handSize: 8,
      gold: 4,
      deck: makeDeck(),
      drawPile: [],
      hand: [],
      selectedIds: [],
      sortBy: "rank",
      jokers: [], // 최대 5장
      maxJokers: 5,
      handLevels,
      handCounts,
      shop: null,
      rerollCost: 4,
      phase: "play", // 'play' | 'shop' | 'won' | 'over'
      endless: false,
      lastPlay: null,
    };
    startBlind(st);
    return st;
  }

  function toggleSelect(st, cardId) {
    if (!st || st.phase !== "play") return false;
    const idx = st.selectedIds.indexOf(cardId);
    if (idx >= 0) {
      st.selectedIds.splice(idx, 1);
      return true;
    }
    if (st.selectedIds.length >= 5) return false;
    if (!st.hand.some(c => c.id === cardId)) return false;
    st.selectedIds.push(cardId);
    return true;
  }

  function previewSelection(st) {
    if (!st || st.selectedIds.length === 0) return null;
    const cards = st.hand.filter(c => st.selectedIds.includes(c.id));
    const ev = evaluateHand(cards);
    if (!ev) return null;
    const hs = handStats(st, ev.type);
    return { type: ev.type, name: ev.def.name, lv: hs.lv, chips: hs.chips, mult: hs.mult, scoringIds: ev.scoring.map(c => c.id) };
  }

  function scoreCards(st, cards) {
    const ev = evaluateHand(cards);
    const hs = handStats(st, ev.type);
    let chips = hs.chips;
    let mult = hs.mult;
    let bonusGold = 0;
    const steps = [`${ev.def.name} Lv.${hs.lv} (${chips} × ${mult})`];

    // 1. 득점 카드별 점수 + 강화 효과
    for (const c of ev.scoring) {
      let cVal = cardBaseChips(c.rank);
      if (st.bossMod && st.bossMod.id === "no_hearts" && c.suit === "H") cVal = 0;
      else if (st.bossMod && st.bossMod.id === "face_half" && c.rank >= 11 && c.rank <= 13) cVal = Math.floor(cVal / 2);
      chips += cVal;
      if (c.enh === "bonus") { chips += 30; steps.push(`${SUIT_SYM[c.suit]}${RANK_LABEL[c.rank]} ✨+30칩`); }
      else if (c.enh === "mult") { mult += 4; steps.push(`${SUIT_SYM[c.suit]}${RANK_LABEL[c.rank]} 🔥+4배수`); }
      else if (c.enh === "glass") { mult = Math.round(mult * 1.5 * 10) / 10; steps.push(`${SUIT_SYM[c.suit]}${RANK_LABEL[c.rank]} 💎×1.5배수`); }
      else if (c.enh === "gold") { bonusGold += 2; steps.push(`${SUIT_SYM[c.suit]}${RANK_LABEL[c.rank]} 🪙+2G`); }
    }

    const r = ev.def.rank;
    const isFlushLike = ev.type === "flush" || ev.type === "straight_flush" || ev.type === "royal_flush";
    const isStrLike = ev.type === "straight" || ev.type === "straight_flush" || ev.type === "royal_flush";

    // 2. 보유 조커 효과 발동 (순서대로)
    for (const jk of st.jokers) {
      if (jk.id === "jolly" && r >= 1) { mult += 8; steps.push(`${jk.em} +8배수`); }
      else if (jk.id === "zany" && r >= 3) { mult += 12; steps.push(`${jk.em} +12배수`); }
      else if (jk.id === "droll" && isFlushLike) { mult += 11; steps.push(`${jk.em} +11배수`); }
      else if (jk.id === "crazy" && isStrLike) { mult += 12; steps.push(`${jk.em} +12배수`); }
      else if (jk.id === "sly" && r >= 1) { chips += 55; steps.push(`${jk.em} +55칩`); }
      else if (jk.id === "hearts_love") {
        const cnt = ev.scoring.filter(c => c.suit === "H").length;
        if (cnt) { mult += cnt * 4; steps.push(`${jk.em} +${cnt * 4}배수`); }
      } else if (jk.id === "spade_knt") {
        const cnt = ev.scoring.filter(c => c.suit === "S").length;
        if (cnt) { chips += cnt * 45; steps.push(`${jk.em} +${cnt * 45}칩`); }
      } else if (jk.id === "dia_rich") {
        const cnt = ev.scoring.filter(c => c.suit === "D").length;
        if (cnt) { mult += cnt * 2; bonusGold += cnt; steps.push(`${jk.em} +${cnt * 2}배수 +${cnt}G`); }
      } else if (jk.id === "club_luck") {
        const cnt = ev.scoring.filter(c => c.suit === "C").length;
        if (cnt) { mult += cnt * 4; steps.push(`${jk.em} +${cnt * 4}배수`); }
      } else if (jk.id === "face_party") {
        const cnt = ev.scoring.filter(c => c.rank >= 11 && c.rank <= 13).length;
        if (cnt) { chips += cnt * 35; mult += cnt * 3; steps.push(`${jk.em} +${cnt * 35}칩 +${cnt * 3}배수`); }
      } else if (jk.id === "odd_hero") {
        const cnt = ev.scoring.filter(c => c.rank === 14 || (c.rank <= 9 && c.rank % 2 === 1)).length;
        if (cnt) { chips += cnt * 35; steps.push(`${jk.em} +${cnt * 35}칩`); }
      } else if (jk.id === "even_dance") {
        const cnt = ev.scoring.filter(c => c.rank <= 10 && c.rank % 2 === 0).length;
        if (cnt) { mult += cnt * 4; steps.push(`${jk.em} +${cnt * 4}배수`); }
      } else if (jk.id === "last_stand" && st.handsLeft === 1) {
        mult = Math.round(mult * 2.5 * 10) / 10; steps.push(`${jk.em} ×2.5배수!`);
      } else if (jk.id === "minimal" && cards.length <= 3) {
        mult = Math.round(mult * 2 * 10) / 10; steps.push(`${jk.em} ×2배수!`);
      } else if (jk.id === "lucky_cat") {
        const add = Math.min(30, Math.floor(st.gold / 5) * 3);
        if (add > 0) { mult += add; steps.push(`${jk.em} +${add}배수`); }
      } else if (jk.id === "steel_nerve" && st.discardsLeft > 0) {
        const add = st.discardsLeft * 5;
        mult += add; steps.push(`${jk.em} +${add}배수`);
      } else if (jk.id === "ace_rocket") {
        const cnt = ev.scoring.filter(c => c.rank === 14).length;
        if (cnt) { chips += cnt * 50; mult = Math.round(mult * Math.pow(1.5, cnt) * 10) / 10; steps.push(`${jk.em} +${cnt * 50}칩 ×${Math.pow(1.5, cnt).toFixed(2)}`); }
      } else if (jk.id === "supernova") {
        const uses = (st.handCounts[ev.type] || 0) + 1;
        mult += uses * 3; steps.push(`${jk.em} +${uses * 3}배수`);
      } else if (jk.id === "benny_crown") {
        mult = Math.round(mult * 2.2 * 10) / 10; steps.push(`${jk.em} ×2.2배수!`);
      }
    }

    const total = Math.round(chips * mult);
    return { type: ev.type, name: ev.def.name, chips: Math.round(chips), mult, total, bonusGold, steps };
  }

  function generateShop(st) {
    const owned = new Set(st.jokers.map(j => j.id));
    const availJokers = shuffle(JOKERS.filter(j => !owned.has(j.id)), st._rng).slice(0, 3);
    const handTypes = shuffle(Object.keys(HAND_DEFS).filter(k => k !== "royal_flush"), st._rng).slice(0, 2);
    const planets = handTypes.map(t => ({
      id: `planet_${t}`,
      handType: t,
      name: `🪐 ${HAND_DEFS[t].name} 행성`,
      desc: `${HAND_DEFS[t].name} 영구 +${HAND_DEFS[t].cStep}칩 / +${HAND_DEFS[t].mStep}배수`,
      price: 3,
      bought: false,
    }));
    return {
      jokers: availJokers.map(j => Object.assign({ bought: false }, j)),
      planets,
      packBought: false,
      packPrice: 4,
    };
  }

  function playSelected(st) {
    if (!st || st.phase !== "play") return { ok: false, err: "플레이 중이 아닙니다." };
    if (st.selectedIds.length === 0) return { ok: false, err: "카드를 1~5장 선택해 주세요!" };
    if (st.bossMod && st.bossMod.id === "must_5" && st.selectedIds.length !== 5) {
      return { ok: false, err: "보스 규칙: 반드시 5장을 선택해 제출해야 해요!" };
    }
    const cards = st.hand.filter(c => st.selectedIds.includes(c.id));
    const res = scoreCards(st, cards);

    st.handCounts[res.type] = (st.handCounts[res.type] || 0) + 1;
    st.blindScore += res.total;
    st.totalScore += res.total;
    if (res.total > st.bestHandScore) st.bestHandScore = res.total;
    st.gold += res.bonusGold;
    st.handsLeft -= 1;
    st.lastPlay = res;

    // 낸 카드 제거 후 보충
    const playedSet = new Set(st.selectedIds);
    st.hand = st.hand.filter(c => !playedSet.has(c.id));
    st.selectedIds = [];

    if (st.blindScore >= st.targetScore) {
      // 블라인드 클리어! 보상 정산
      const baseReward = BLIND_REWARDS[st.blindIdx];
      const handBonus = st.handsLeft;
      const interest = Math.min(5, Math.floor(st.gold / 5));
      const pigBonus = st.jokers.some(j => j.id === "gold_pig") ? 5 : 0;
      const earned = baseReward + handBonus + interest + pigBonus;
      st.gold += earned;
      st.lastPlay.cleared = true;
      st.lastPlay.reward = { baseReward, handBonus, interest, pigBonus, earned };

      if (!st.endless && st.ante >= st.maxAnte && st.blindIdx === 2) {
        st.phase = "won";
      } else {
        st.rerollCost = 4;
        st.shop = generateShop(st);
        st.phase = "shop";
      }
      return { ok: true, result: st.lastPlay };
    }

    if (st.handsLeft <= 0) {
      st.phase = "over";
      return { ok: true, result: st.lastPlay };
    }

    drawToFull(st);
    return { ok: true, result: st.lastPlay };
  }

  function discardSelected(st) {
    if (!st || st.phase !== "play") return { ok: false, err: "플레이 중이 아닙니다." };
    if (st.discardsLeft <= 0) return { ok: false, err: "남은 버리기 횟수가 없어요." };
    if (st.selectedIds.length === 0) return { ok: false, err: "버릴 카드를 선택해 주세요." };
    const dropSet = new Set(st.selectedIds);
    st.hand = st.hand.filter(c => !dropSet.has(c.id));
    st.selectedIds = [];
    st.discardsLeft -= 1;
    drawToFull(st);
    return { ok: true };
  }

  function buyJoker(st, idx) {
    if (!st || st.phase !== "shop" || !st.shop) return { ok: false, err: "상점이 닫혀 있어요." };
    const item = st.shop.jokers[idx];
    if (!item || item.bought) return { ok: false, err: "이미 구매한 조커예요." };
    if (st.jokers.length >= st.maxJokers) return { ok: false, err: `조커는 최대 ${st.maxJokers}장까지 보유할 수 있어요!` };
    if (st.gold < item.price) return { ok: false, err: "골드가 부족해요." };
    st.gold -= item.price;
    item.bought = true;
    st.jokers.push({ id: item.id, em: item.em, name: item.name, rarity: item.rarity, price: item.price, desc: item.desc });
    return { ok: true, item };
  }

  function sellJoker(st, idx) {
    if (!st || idx < 0 || idx >= st.jokers.length) return { ok: false };
    const [removed] = st.jokers.splice(idx, 1);
    const refund = Math.max(1, Math.floor(removed.price / 2));
    st.gold += refund;
    return { ok: true, refund, removed };
  }

  function buyPlanet(st, idx) {
    if (!st || st.phase !== "shop" || !st.shop) return { ok: false, err: "상점이 닫혀 있어요." };
    const p = st.shop.planets[idx];
    if (!p || p.bought) return { ok: false, err: "이미 구매했어요." };
    if (st.gold < p.price) return { ok: false, err: "골드가 부족해요." };
    st.gold -= p.price;
    p.bought = true;
    st.handLevels[p.handType] = (st.handLevels[p.handType] || 1) + 1;
    return { ok: true, planet: p, newLv: st.handLevels[p.handType] };
  }

  function buyEnhancePack(st) {
    if (!st || st.phase !== "shop" || !st.shop) return { ok: false, err: "상점이 닫혀 있어요." };
    if (st.shop.packBought) return { ok: false, err: "이번 상점에서 이미 강화했어요." };
    if (st.gold < st.shop.packPrice) return { ok: false, err: "골드가 부족해요." };
    st.gold -= st.shop.packPrice;
    st.shop.packBought = true;
    const pool = shuffle(st.deck.filter(c => !c.enh), st._rng).slice(0, 2);
    const enhs = ["bonus", "mult", "glass", "gold"];
    const enhanced = [];
    for (const c of pool) {
      c.enh = enhs[Math.floor(st._rng() * enhs.length)];
      enhanced.push(`${SUIT_SYM[c.suit]}${RANK_LABEL[c.rank]}(${c.enh})`);
    }
    return { ok: true, enhanced };
  }

  function rerollShop(st) {
    if (!st || st.phase !== "shop") return { ok: false, err: "상점이 닫혀 있어요." };
    if (st.gold < st.rerollCost) return { ok: false, err: "리롤 골드가 부족해요." };
    st.gold -= st.rerollCost;
    st.rerollCost += 1;
    st.shop = generateShop(st);
    return { ok: true };
  }

  function nextBlind(st) {
    if (!st || (st.phase !== "shop" && st.phase !== "won")) return { ok: false };
    if (st.phase === "won") st.endless = true;
    st.blindIdx += 1;
    if (st.blindIdx > 2) {
      st.blindIdx = 0;
      st.ante += 1;
    }
    st.shop = null;
    startBlind(st);
    return { ok: true };
  }

  function nextBossPreview(st) {
    if (!st) return null;
    const ante = st.blindIdx >= 2 ? st.ante + 1 : st.ante;
    const mod = BOSS_MODS[(ante - 1 + (st.seed % BOSS_MODS.length)) % BOSS_MODS.length];
    return { ante, mod, isNextNow: st.blindIdx === 1 };
  }

  function getDeckSummary(st) {
    if (!st) return null;
    const bySuit = { S: 0, H: 0, D: 0, C: 0 };
    const byRank = {};
    for (let r = 2; r <= 14; r++) byRank[r] = 0;
    let enhancedCount = 0;
    for (const c of st.drawPile) {
      if (bySuit[c.suit] != null) bySuit[c.suit]++;
      if (byRank[c.rank] != null) byRank[c.rank]++;
      if (c.enh) enhancedCount++;
    }
    const deckEnhanced = st.deck.filter(c => !!c.enh).length;
    return {
      drawTotal: st.drawPile.length,
      fullTotal: st.deck.length,
      handTotal: st.hand.length,
      bySuit,
      byRank,
      enhancedCount,
      deckEnhanced,
    };
  }

  const api = {
    SUITS,
    SUIT_SYM,
    RANK_LABEL,
    HAND_DEFS,
    JOKERS,
    BOSS_MODS,
    BLIND_NAMES,
    todaySeed,
    evaluateHand,
    handStats,
    nextBossPreview,
    getDeckSummary,
    createGame,
    toggleSelect,
    sortHand,
    previewSelection,
    playSelected,
    discardSelected,
    buyJoker,
    sellJoker,
    buyPlanet,
    buyEnhancePack,
    rerollShop,
    nextBlind,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JokerCore = api;
})(typeof window !== "undefined" ? window : globalThis);
