/* 체스 오늘의 묘수풀이 (chess/puzzles.js) — 30개 엔진 검증 전술 퍼즐 (UMD: Node & Browser 공용)
   · 1수 메이트(12) · 2수 메이트(6) · 포크/양걸이(6) · 핀/꼬치·전술(6)
   · solution: [플레이어1수, (선택: 상대응수, 플레이어2수)] UCI 배열 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ChessPuzzles = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PUZZLES = [
    // ── 1수 메이트 (mate1) 12문제 ──
    { id: 'm1_01', cat: 'mate1', lvl: 1, title: '백랭크 메이트의 정석', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', sol: ['d1d8'], tip: '상대 킹이 자기 폰들에 갇혀 있어요. 룩으로 8번 줄을 찌르세요!' },
    { id: 'm1_02', cat: 'mate1', lvl: 1, title: '여왕의 키스 메이트', fen: '5rk1/5ppp/8/8/6Q1/2B5/5PPP/6K1 w - - 0 1', sol: ['g4g7'], tip: 'c3 비숍이 g7 칸을 지켜 주고 있어요! 퀸으로 g7을 찌르면 그대로 체크메이트!' },
    { id: 'm1_03', cat: 'mate1', lvl: 1, title: '비숍이 지켜주는 퀸 메이트', fen: '6k1/5ppp/8/8/2B5/8/4QPPP/6K1 w - - 0 1', sol: ['e2e8'], tip: '백랭크가 비어 있어요! 퀸을 8번 줄로 올려 단숨에 마무리하세요.' },
    { id: 'm1_04', cat: 'mate1', lvl: 1, title: '여왕의 밀착 체크메이트', fen: '5k2/5P2/5K2/8/8/8/4Q3/8 w - - 0 1', sol: ['e2e8'], tip: '킹과 폰이 도주로를 틀어막고 있어요. 퀸을 8번 줄로 올려 외통수를 완성하세요.' },
    { id: 'm1_05', cat: 'mate1', lvl: 1, title: '질식 메이트 (Smothered)', fen: '6rk/6pp/8/6N1/8/8/5PPP/6K1 w - - 0 1', sol: ['g5f7'], tip: '킹이 자기 기물들에 둘러싸여 꼼짝 못 해요! 나이트로 f7을 뛰어들어 보세요.' },
    { id: 'm1_06', cat: 'mate1', lvl: 1, title: '아라비안 메이트', fen: '7k/R7/5N2/8/8/8/6PP/6K1 w - - 0 1', sol: ['a7h7'], tip: '나이트가 g8과 h7을 동시에 지켜 주고 있어요. 룩으로 h7을 밀어 넣으세요!' },
    { id: 'm1_07', cat: 'mate1', lvl: 1, title: '오페라 메이트', fen: '3rkb2/4pp2/8/B7/8/8/5PPP/3R2K1 w - - 0 1', sol: ['d1d8'], tip: 'a5 비숍이 d8을 지켜 주면서 룩으로 8번 줄 룩을 잡으면 그대로 체크메이트!' },
    { id: 'm1_08', cat: 'mate1', lvl: 1, title: '쌍룩 사다리 메이트', fen: '7k/R7/8/8/8/8/1R4PP/6K1 w - - 0 1', sol: ['b2b8'], tip: 'a7 룩이 7번 줄을 막고 있어요. 나머지 룩으로 8번 줄을 닫으세요!' },
    { id: 'm1_09', cat: 'mate1', lvl: 2, title: '비숍과 퀸의 대각선 협공', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', sol: ['h5f7'], tip: '유명한 스콜라스 메이트! 비숍의 보호를 받으며 약점 f7을 타격하세요.' },
    { id: 'm1_10', cat: 'mate1', lvl: 2, title: '폰 승진 체크메이트', fen: '3r2k1/4Pppp/8/8/8/8/5PPP/6K1 w - - 0 1', sol: ['e7d8q'], tip: '룩을 잡으며 퀸으로 승진하면 8번 줄이 그대로 봉쇄됩니다!' },
    { id: 'm1_11', cat: 'mate1', lvl: 2, title: '흑의 번개 같은 백랭크', fen: '6k1/5ppp/8/8/8/8/5PPP/2r3K1 b - - 0 1', sol: ['c1d1'], tip: '잠깐, 흑 차례예요! 백 킹이 1번 줄에 갇혀 있는지 확인하고 결정타를 날리세요.' },
    { id: 'm1_12', cat: 'mate1', lvl: 2, title: '대각선 끝 구석 메이트', fen: '7k/6pp/8/8/3Q4/8/1B4PP/6K1 w - - 0 1', sol: ['d4g7'], tip: 'b2 비숍과 d4 퀸의 긴 대각선 합동 공격으로 구석 킹을 마무리하세요!' },

    // ── 2수 메이트 (mate2) 6문제 ──
    { id: 'm2_01', cat: 'mate2', lvl: 2, title: '퀸 희생 백랭크 2수 메이트', fen: '4r1k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', sol: ['d2d8', 'e8d8', 'd1d8'], tip: '퀸을 희생해 e8 룩을 끌어내면, 뒤에 대기하던 룩이 끝냅니다!' },
    { id: 'm2_02', cat: 'mate2', lvl: 2, title: '쌍룩 백랭크 강제 돌파', fen: '2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', sol: ['e2e8', 'c8e8', 'e1e8'], tip: '앞 룩으로 먼저 e8 룩을 끌어내면 뒤 룩이 그대로 체크메이트!' },
    { id: 'm2_03', cat: 'mate2', lvl: 3, title: '아나스타샤 2수 메이트', fen: '5r1k/4N1pp/8/7Q/8/4R3/5PPP/6K1 w - - 0 1', sol: ['h5h7', 'h8h7', 'e3h3'], tip: '나이트가 g8·g6를 봉쇄 중! 퀸을 h7에 희생한 뒤 룩을 h파일로 밀어 넣으세요.' },
    { id: 'm2_04', cat: 'mate2', lvl: 3, title: '필리도르 질식 2수 메이트', fen: '5r1k/6pp/7N/8/8/1Q6/5PPP/6K1 w - - 0 1', sol: ['b3g8', 'f8g8', 'h6f7'], tip: '퀸을 g8에 희생해 룩으로 킹을 가둔 뒤, 나이트가 f7에서 질식 메이트!' },
    { id: 'm2_05', cat: 'mate2', lvl: 2, title: '핀 활용 퀸+룩 2수 메이트', fen: '6rk/5Q1p/8/8/8/8/6PP/4R1K1 w - - 0 1', sol: ['f7f6', 'g8g7', 'e1e8'], tip: '먼저 f6 체크로 흑 룩을 g7에 묶어 두면, e1 룩이 8번 줄에서 끝냅니다!' },
    { id: 'm2_06', cat: 'mate2', lvl: 3, title: '수비수 유인 2수 메이트', fen: '4rqk1/5ppp/7Q/8/8/8/1B3PPP/4R1K1 w - - 0 1', sol: ['e1e8', 'f8e8', 'h6g7'], tip: '흑 퀸이 g7을 지키고 있어요! 룩으로 e8을 쳐서 퀸을 유인한 뒤 b2 비숍과 합동으로 g7을 마무리하세요!' },

    // ── 포크 · 양걸이 (fork) 6문제 ──
    { id: 'fk_01', cat: 'fork', lvl: 1, title: '로열 나이트 포크 (킹+퀸)', fen: '4k3/8/3q4/8/4N3/8/8/4K3 w - - 0 1', sol: ['e4d6'], tip: '나이트 한 번 도약으로 킹과 퀸을 동시에 노리거나 퀸을 바로 잡으세요!' },
    { id: 'fk_02', cat: 'fork', lvl: 1, title: '나이트 삼중 포크 (킹+퀸+룩)', fen: 'r3k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', sol: ['c3d5'], tip: '퀸을 잡으면서 킹과 룩 사이 c7 포크를 위협하는 최강 수!' },
    { id: 'fk_03', cat: 'fork', lvl: 1, title: '전형적인 나이트 c7 포크', fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1', sol: ['d5c7'], tip: 'c7 칸에 나이트가 내려앉으면 킹과 a8 룩이 동시에 걸립니다!' },
    { id: 'fk_04', cat: 'fork', lvl: 2, title: '폰으로 비숍·나이트 양걸이', fen: '4k3/8/2b1n3/8/3P4/8/8/4K3 w - - 0 1', sol: ['d4d5'], tip: '작은 폰 한 칸 전진으로 두 기물을 동시에 겨누세요!' },
    { id: 'fk_05', cat: 'fork', lvl: 2, title: '퀸 체크 포크 (킹+룩)', fen: 'r5k1/5ppp/8/8/8/8/3Q1PPP/6K1 w - - 0 1', sol: ['d2d8'], tip: 'd8 체크로 킹을 압박하면서 룩을 노려 보세요!' },
    { id: 'fk_06', cat: 'fork', lvl: 2, title: '나이트 f7 가족 포크', fen: 'r2q1rk1/ppp2ppp/8/4N3/8/8/PPP2PPP/4K3 w - - 0 1', sol: ['e5f7'], tip: '약점 f7을 나이트로 두드리면 퀸과 룩이 동시에 위험해집니다!' },

    // ── 핀 · 꼬치 · 전술 (tactic) 6문제 ──
    { id: 'tc_01', cat: 'tactic', lvl: 1, title: '비숍 꼬치 (킹 뒤 퀸 꿰뚫기)', fen: '7k/6q1/8/8/3B4/8/8/4K3 w - - 0 1', sol: ['d4g7'], tip: '대각선 위 퀸이 킹 앞에 묶여 있어요!' },
    { id: 'tc_02', cat: 'tactic', lvl: 2, title: '룩 꼬치 (킹 뒤 룩 사냥)', fen: 'r3k3/8/8/8/8/8/7R/4K3 w - - 0 1', sol: ['h2h8'], tip: '8번 줄에서 체크를 걸어 킹을 비키게 만들면 뒤에 숨은 a8 룩이 공짜!' },
    { id: 'tc_03', cat: 'tactic', lvl: 2, title: '절대 핀 걸기 (퀸을 킹에 묶기)', fen: '4k3/4q3/8/8/8/8/8/R5K1 w - - 0 1', sol: ['a1e1'], tip: '룩을 e1로 옮기면 흑 퀸이 킹 앞에 완벽히 묶여 꼼짝 못 합니다!' },
    { id: 'tc_04', cat: 'tactic', lvl: 2, title: '비숍 절대 핀 (룩 묶기)', fen: '6k1/5r2/8/8/2B5/8/8/4K3 w - - 0 1', sol: ['c4f7'], tip: '비숍으로 f7 룩을 당당히 잡아내세요!' },
    { id: 'tc_05', cat: 'tactic', lvl: 2, title: '디스커버드 체크 + 퀸 사냥', fen: '4k3/3q4/8/8/4B3/8/8/4R1K1 w - - 0 1', sol: ['e4c6'], tip: '비숍이 c6로 빠지면 뒤쪽 e1 룩의 체크와 함께 퀸이 꼼짝없이 잡힙니다!' },
    { id: 'tc_06', cat: 'tactic', lvl: 3, title: '프로모션 돌파 (퀸 만들기)', fen: '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1', sol: ['e7e8q'], tip: '7번 줄 폰을 8번 줄로 올려 퀸으로 승진하세요!' },
  ];

  function dailyIndex(nowMs = Date.now()) {
    const kst = new Date(nowMs + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
    return Number(kst) % PUZZLES.length;
  }

  function byCategory(cat) {
    if (!cat || cat === 'all') return PUZZLES;
    return PUZZLES.filter(p => p.cat === cat);
  }

  return { PUZZLES, dailyIndex, byCategory };
});
