/* 장기 오늘의 묘수·외통수 풀이 (janggi/puzzles.js) — 18개 엔진 검증 한국 장기 전술 퍼즐 (UMD: Node & Browser 공용)
   · 1수 외통(8) · 2수 외통(4) · 포/차/마 결정타 전술(6)
   · FEN: 10줄(0=한 끝줄 ~ 9=초 끝줄), 대문자=초(CHO) · 소문자=한(HAN), K A E H R C P */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.JanggiPuzzles = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PUZZLES = [
    // ── 1수 외통 (mate1) 8문제 ──
    { id: 'jm1_01', cat: 'mate1', lvl: 1, title: '쌍차 1선 외통수', fen: '3k5/R8/9/9/9/9/9/9/4K4/1R7 c', sol: ['0212'], tip: '1줄과 2줄을 쌍차가 완벽하게 봉쇄합니다! 아래 차를 1줄로 올려 외통을 완성하세요.' },
    { id: 'jm1_02', cat: 'mate1', lvl: 1, title: '포 넘겨 중궁 외통', fen: '3ka4/R2P5/9/C1P6/9/9/9/9/5K3/9 c', sol: ['4144'], tip: '차(R)가 2줄 탈출구를 완벽 봉쇄 중! 포(C)로 졸을 뛰어넘어 4열에 자리 잡으면 외통!' },
    { id: 'jm1_03', cat: 'mate1', lvl: 1, title: '궁성 귀 차·졸 협공 외통', fen: '3ka4/3a5/4P4/9/9/9/9/9/5K3/2R6 c', sol: ['0313'], tip: '5열 졸이 궁성 탈출구를 막고 있어요! 3열 차를 1줄로 쭉 밀어 올리세요.' },
    { id: 'jm1_04', cat: 'mate1', lvl: 1, title: '차·포 합동 바닥 외통', fen: '4k4/3a1a3/4P4/9/4C4/9/9/9/5K3/R8 c', sol: ['0111'], tip: '포가 졸을 넘어 한 궁을 정조준하고 있어요. 차가 1줄을 장악하면 피할 곳이 없습니다!' },
    { id: 'jm1_05', cat: 'mate1', lvl: 2, title: '궁성 구석 쌍차 외통', fen: '4ak3/4a3R/9/9/9/9/9/9/3K5/7R1 c', sol: ['0818'], tip: '오른쪽 차가 2줄 탈출구를 막아 뒀어요! 아래 차를 1줄로 올려 외통수를 완성하세요.' },
    { id: 'jm1_06', cat: 'mate1', lvl: 2, title: '마·차 합동 귀궁 외통', fen: '3ak4/3a5/3H1P3/9/9/9/9/9/5K3/7R1 c', sol: ['0818'], tip: '마(H)와 졸이 2줄 탈출구를 틀어막고 있어요! 차로 1줄을 찔러 마무리하세요.' },
    { id: 'jm1_07', cat: 'mate1', lvl: 2, title: '포·차 2선 협공 외통', fen: '3aka3/4P4/3P1P3/9/9/4C4/9/9/5K3/8R c', sol: ['0919'], tip: '포가 졸을 넘어 궁을 묶고, 3줄 졸들이 도주로를 닫았어요. 차가 1줄을 장악하면 외통입니다!' },
    { id: 'jm1_08', cat: 'mate1', lvl: 2, title: '쌍졸·차 밀착 외통', fen: '3k5/2PPP4/9/9/9/9/9/9/5K3/6R2 c', sol: ['0717'], tip: '세 졸이 2줄 도주로를 철벽같이 막아 뒀어요. 차가 1줄을 찌르면 그대로 외통입니다!' },

    // ── 2수 외통 (mate2) 4문제 ──
    { id: 'jm2_01', cat: 'mate2', lvl: 2, title: '쌍차 계단 2수 외통', fen: '4k4/9/R8/9/9/9/9/9/3K5/1R7 c', sol: ['0222', '1514', '3111'], tip: '먼저 2줄을 봉쇄해 궁을 1줄로 묶은 뒤, 나머지 차로 1줄을 찔러 외통을 만드세요!' },
    { id: 'jm2_02', cat: 'mate2', lvl: 3, title: '차 희생 유도 2수 외통', fen: '3k4r/R8/9/9/9/9/9/9/4K4/1R3R3 c', sol: ['0616', '1916', '0212'], tip: '오른쪽 차를 1줄(16)에 희생해 한 차를 끌어낸 뒤, 왼쪽 차로 1줄(12)을 찌르면 완벽한 외통!' },
    { id: 'jm2_03', cat: 'mate2', lvl: 3, title: '차·졸 몰이 2수 외통', fen: '3k5/9/3P5/9/9/9/9/9/5K3/R1R6 c', sol: ['0323', '1415', '0111'], tip: '차 한 대로 2줄을 먼저 닫아 한 궁을 1줄로 몰아넣고, 남은 차로 끝내세요!' },
    { id: 'jm2_04', cat: 'mate2', lvl: 3, title: '궁성 양면 차 몰이 2수', fen: '5k3/9/8R/9/9/9/9/9/3K5/7R1 c', sol: ['0828', '1615', '3919'], tip: '오른쪽 차 둘이 2줄과 1줄을 차례대로 닫아 사다리 외통을 완성하세요!' },

    // ── 포·차·마 결정타 전술 (tactic) 6문제 ──
    { id: 'jt_01', cat: 'tactic', lvl: 1, title: '포로 공짜 차 잡기', fen: '4k4/9/4r4/9/4p4/9/4C4/9/3K5/9 c', sol: ['7535'], tip: '가운데 한 병(p)을 다리 삼아 포(C)로 뒤에 숨은 상대 차(r)를 단번에 잡으세요!' },
    { id: 'jt_02', cat: 'tactic', lvl: 1, title: '마의 양걸이 (궁·차 포크)', fen: '4k4/9/6r2/9/4H4/9/9/9/3K5/9 c', sol: ['5536'], tip: '마(H)가 뛰어들어 한 궁(장군)과 한 차(r)를 동시에 노리는 양걸이 자리를 찾으세요!' },
    { id: 'jt_03', cat: 'tactic', lvl: 2, title: '차의 장군 + 상대 차 꼬치', fen: '3k2r2/9/9/9/9/9/9/9/5K3/3R5 c', sol: ['0414'], tip: '궁을 겨누며 1줄로 진입하면 궁이 피할 때 뒤에 있던 한 차(r)를 공짜로 잡습니다!' },
    { id: 'jt_04', cat: 'tactic', lvl: 2, title: '포 넘겨 공짜 차 포획', fen: '4k4/9/4r4/9/9/4P4/9/4C4/3K5/9 c', sol: ['8535'], tip: '초 졸(P)을 포 다리로 삼아 저 멀리 있는 한 차(r)를 통쾌하게 잡아내세요!' },
    { id: 'jt_05', cat: 'tactic', lvl: 2, title: '차로 무방비 포 포획', fen: '4k4/9/9/2c6/9/9/9/9/5K3/2R6 c', sol: ['0343'], tip: '3열의 한 포(c)가 지키는 기물 없이 떠 있어요! 차로 직선 돌파해 잡으세요.' },
    { id: 'jt_06', cat: 'tactic', lvl: 2, title: '마로 지키는 기물 없는 차 잡기', fen: '4k4/9/9/3r5/9/4H4/9/9/3K5/9 c', sol: ['6544'], tip: '마 길목에 장애물이 없어요! 멱이 트인 방향으로 한 번에 뛰어 한 차(r)를 잡으세요.' },
  ];

  function dailyIndex(d = new Date()) {
    const dayNum = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return ((dayNum % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
  }

  function byCategory(cat) {
    if (!cat || cat === 'all') return PUZZLES.slice();
    return PUZZLES.filter(p => p.cat === cat);
  }

  return { PUZZLES, dailyIndex, byCategory };
});
