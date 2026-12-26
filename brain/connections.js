/* 베니 두뇌 랩 — 🔗 오늘의 4×4 연상 묶기 (NYT Connections 한국어판, UMD)
   · 엄선 24개 한국어 4×4 보드 (총 96개 카테고리 · 384개 단어)
   · 4단계 난이도(🟨 쉬움 · 🟩 보통 · 🟦 까다로움 · 🟪 트릭/연상)
   · "1개만 달라요!" 판정 · 중복 시도 실수 차감 방지 · 오늘의 퍼즐 자동 선택 */
(function (root) {
  "use strict";

  const TIER_META = [
    { tier: 0, em: "🟨", label: "쉬움", bg: "#facc15", fg: "#422006" },
    { tier: 1, em: "🟩", label: "보통", bg: "#4ade80", fg: "#052e16" },
    { tier: 2, em: "🟦", label: "까다로움", bg: "#60a5fa", fg: "#172554" },
    { tier: 3, em: "🟪", label: "트릭·연상", bg: "#c084fc", fg: "#3b0764" },
  ];

  // 24개 한국어 4×4 연상 퍼즐 (각 퍼즐 정확히 4그룹 × 4단어 = 중복 없는 16단어)
  const PUZZLES = [
    {
      id: 1, title: "일상 속 숨은 연결",
      groups: [
        { title: "분식집 대표 메뉴", words: ["떡볶이", "순대", "어묵", "튀김"] },
        { title: "비가 올 때 챙기는 것", words: ["우산", "장화", "우비", "제습기"] },
        { title: "손목에 차거나 손에 쥐는 것", words: ["시계", "팔찌", "반지", "장갑"] },
        { title: "'눈'이 들어가는 표현", words: ["눈사람", "눈치", "눈썹", "눈요기"] },
      ],
    },
    {
      id: 2, title: "서울에서 제주까지",
      groups: [
        { title: "제주도 명소·특산물", words: ["한라산", "감귤", "돌하르방", "성산일출봉"] },
        { title: "서울 지하철 환승 거점", words: ["강남", "홍대입구", "잠실", "신도림"] },
        { title: "카페 주문 옵션", words: ["아이스", "샷추가", "디카페인", "두유변경"] },
        { title: "앞에 '물'을 붙이면 말이 되는 단어", words: ["안개", "거품", "고기", "놀이"] },
      ],
    },
    {
      id: 3, title: "주말 취미 생활",
      groups: [
        { title: "캠핑 필수 장비", words: ["텐트", "침낭", "랜턴", "화로대"] },
        { title: "보드게임·전통놀이", words: ["윷놀이", "오목", "체스", "장기"] },
        { title: "영화관에서 만나는 것", words: ["팝콘", "예고편", "자막", "매표소"] },
        { title: "끝이 '방'으로 끝나는 공간", words: ["노래", "PC", "찜질", "만화"] },
      ],
    },
    {
      id: 4, title: "맛있는 식탁",
      groups: [
        { title: "뜨끈한 국물 요리", words: ["김치찌개", "된장찌개", "설렁탕", "갈비탕"] },
        { title: "면 요리", words: ["짜장면", "칼국수", "냉면", "파스타"] },
        { title: "과일 이름", words: ["사과", "복숭아", "포도", "수박"] },
        { title: "요리할 때 넣는 양념", words: ["고추장", "간장", "참기름", "마늘"] },
      ],
    },
    {
      id: 5, title: "디지털과 아날로그",
      groups: [
        { title: "컴퓨터 입력·출력 장치", words: ["키보드", "마우스", "모니터", "스피커"] },
        { title: "학용품", words: ["연필", "지우개", "자", "형광펜"] },
        { title: "SNS에서 자주 누르는 버튼", words: ["좋아요", "구독", "공유", "댓글"] },
        { title: "'손'이 앞에 붙는 합성어", words: ["수건", "목", "편지", "잡이"] },
      ],
    },
    {
      id: 6, title: "스포츠 열전",
      groups: [
        { title: "공을 라켓으로 치는 종목", words: ["테니스", "배드민턴", "탁구", "스쿼시"] },
        { title: "겨울 스포츠", words: ["스키", "스노보드", "피겨", "컬링"] },
        { title: "야구 용어", words: ["홈런", "스트라이크", "도루", "만루"] },
        { title: "카드 게임·도구", words: ["조커", "스페이드", "포커", "원카드"] },
      ],
    },
    {
      id: 7, title: "우주와 자연",
      groups: [
        { title: "태양계 행성", words: ["수성", "금성", "화성", "토성"] },
        { title: "날씨 현상", words: ["태풍", "번개", "무지개", "서리"] },
        { title: "바다 생물", words: ["돌고래", "해파리", "문어", "불가사리"] },
        { title: "사계절을 상징하는 꽃·나무", words: ["벚꽃", "해바라기", "단풍", "동백"] },
      ],
    },
    {
      id: 8, title: "세계 여행 가방",
      groups: [
        { title: "유럽의 수도", words: ["파리", "런던", "로마", "베를린"] },
        { title: "해외여행 필수 준비물", words: ["여권", "환전", "어댑터", "캐리어"] },
        { title: "세계 유명 랜드마크", words: ["에펠탑", "피라미드", "콜로세움", "자유의여신상"] },
        { title: "항공·공항 용어", words: ["탑승구", "면세점", "수하물", "기내식"] },
      ],
    },
    {
      id: 9, title: "직장인의 하루",
      groups: [
        { title: "출근길 풍경", words: ["지옥철", "아아", "사원증", "알람"] },
        { title: "회의실에서 쓰는 말", words: ["안건", "마감", "피드백", "보고서"] },
        { title: "점심 인기 메뉴", words: ["제육볶음", "돈까스", "국밥", "쌀국수"] },
        { title: "퇴근 후 힐링", words: ["치맥", "넷플릭스", "헬스장", "산책"] },
      ],
    },
    {
      id: 10, title: "동물원 산책",
      groups: [
        { title: "고양이과 동물", words: ["호랑이", "사자", "치타", "표범"] },
        { title: "날지 못하는 새", words: ["펭귄", "타조", "키위", "에뮤"] },
        { title: "반려동물로 인기", words: ["강아지", "고양이", "햄스터", "앵무새"] },
        { title: "십이지신 동물(앞 4개)", words: ["쥐", "소", "토끼", "용"] },
      ],
    },
    {
      id: 11, title: "음악과 무대",
      groups: [
        { title: "현악기", words: ["바이올린", "첼로", "기타", "가야금"] },
        { title: "음악 장르", words: ["재즈", "발라드", "힙합", "클래식"] },
        { title: "콘서트 현장 요소", words: ["응원봉", "앙코르", "스탠딩", "티켓팅"] },
        { title: "계이름에 포함된 글자", words: ["도토리", "레몬", "미소", "솔방울"] },
      ],
    },
    {
      id: 12, title: "집 안 구석구석",
      groups: [
        { title: "거실 가구·가전", words: ["소파", "텔레비전", "에어컨", "러그"] },
        { title: "주방 조리도구", words: ["프라이팬", "도마", "국자", "냄비"] },
        { title: "욕실 용품", words: ["칫솔", "샴푸", "수건", "비누"] },
        { title: "침실 아이템", words: ["베개", "이불", "매트리스", "무드등"] },
      ],
    },
    {
      id: 13, title: "명절과 전통",
      groups: [
        { title: "설날·추석 음식", words: ["떡국", "송편", "전", "식혜"] },
        { title: "한국 전통 의복·장신구", words: ["저고리", "갓", "노리개", "버선"] },
        { title: "조선의 궁궐", words: ["경복궁", "창덕궁", "덕수궁", "창경궁"] },
        { title: "사물놀이 악기", words: ["꽹과리", "징", "장구", "북"] },
      ],
    },
    {
      id: 14, title: "색깔의 마법",
      groups: [
        { title: "신호등의 세 색 + 보행", words: ["빨강", "노랑", "초록", "점멸"] },
        { title: "무채색 계열", words: ["하양", "검정", "회색", "은색"] },
        { title: "보석 이름", words: ["다이아", "루비", "사파이어", "에메랄드"] },
        { title: "앞에 '금'을 붙이면 단어", words: ["반지", "메달", "요일", "붕어"] },
      ],
    },
    {
      id: 15, title: "학교 추억 소환",
      groups: [
        { title: "학교 공간", words: ["교실", "운동장", "급식실", "도서관"] },
        { title: "시험 기간 풍경", words: ["벼락치기", "족보", "오답노트", "OMR"] },
        { title: "예체능 과목", words: ["음악", "미술", "체육", "무용"] },
        { title: "방학에 하는 일", words: ["일기", "수영장", "캠프", "아르바이트"] },
      ],
    },
    {
      id: 16, title: "과학과 발명",
      groups: [
        { title: "금속 원소", words: ["철", "구리", "금", "알루미늄"] },
        { title: "물질의 상태·변화", words: ["고체", "액체", "기체", "플라즈마"] },
        { title: "노벨상 시상 분야", words: ["물리학", "화학", "문학", "평화"] },
        { title: "전기를 저장·공급", words: ["배터리", "콘센트", "충전기", "태양광"] },
      ],
    },
    {
      id: 17, title: "달콤한 디저트",
      groups: [
        { title: "베이커리 대표 빵", words: ["크루아상", "바게트", "식빵", "소금빵"] },
        { title: "차가운 디저트", words: ["빙수", "젤라토", "아이스크림", "슬러시"] },
        { title: "길거리 겨울 간식", words: ["붕어빵", "호떡", "군고구마", "호빵"] },
        { title: "초콜릿과 잘 어울리는 토핑", words: ["아몬드", "딸기", "마시멜로", "민트"] },
      ],
    },
    {
      id: 18, title: "영화와 드라마",
      groups: [
        { title: "영화 장르", words: ["스릴러", "로맨스", "액션", "판타지"] },
        { title: "제작 스태프 직군", words: ["감독", "작가", "촬영", "편집"] },
        { title: "추리물 단골 소재", words: ["알리바이", "지문", "밀실", "탐정"] },
        { title: "화면 전환·연출 용어", words: ["클로즈업", "슬로모션", "반전", "쿠키영상"] },
      ],
    },
    {
      id: 19, title: "탈것 총출동",
      groups: [
        { title: "레일 위를 달리는 것", words: ["KTX", "지하철", "트램", "모노레일"] },
        { title: "하늘을 나는 탈것", words: ["비행기", "헬리콥터", "열기구", "드론"] },
        { title: "바다 위 탈것", words: ["요트", "유람선", "잠수함", "카약"] },
        { title: "두 바퀴 탈것", words: ["자전거", "오토바이", "킥보드", "외발자전거"] },
      ],
    },
    {
      id: 20, title: "건강과 운동",
      groups: [
        { title: "맨몸 운동", words: ["스쿼트", "플랭크", "푸시업", "런지"] },
        { title: "단백질 식품", words: ["닭가슴살", "달걀", "두부", "연어"] },
        { title: "스트레칭·유연성", words: ["요가", "필라테스", "폼롤러", "호흡"] },
        { title: "스마트워치 측정 지표", words: ["심박수", "걸음수", "수면", "칼로리"] },
      ],
    },
    {
      id: 21, title: "프로그래밍과 AI",
      groups: [
        { title: "프로그래밍 언어", words: ["파이썬", "자바", "러스트", "스위프트"] },
        { title: "웹 개발 3대장 + DB", words: ["HTML", "CSS", "자바스크립트", "SQL"] },
        { title: "AI·머신러닝 용어", words: ["프롬프트", "토큰", "임베딩", "에이전트"] },
        { title: "개발자 일상 용어", words: ["커밋", "머지", "디버깅", "배포"] },
      ],
    },
    {
      id: 22, title: "시간과 달력",
      groups: [
        { title: "하루의 시간대", words: ["새벽", "정오", "황혼", "자정"] },
        { title: "24절기", words: ["입춘", "하지", "추분", "동지"] },
        { title: "기념일·공휴일", words: ["어린이날", "광복절", "한글날", "성탄절"] },
        { title: "시간을 재는 도구", words: ["모래시계", "스톱워치", "해시계", "메트로놈"] },
      ],
    },
    {
      id: 23, title: "한국의 맛과 멋",
      groups: [
        { title: "지역 대표 별미", words: ["전주비빔밥", "춘천닭갈비", "안동찜닭", "부산밀면"] },
        { title: "전통 차·음료", words: ["수정과", "오미자차", "유자차", "대추차"] },
        { title: "한국의 국립공원 산", words: ["설악산", "지리산", "북한산", "내장산"] },
        { title: "앞에 '김'을 붙이면 먹거리", words: ["밥", "치", "부각", "말이"] },
      ],
    },
    {
      id: 24, title: "두뇌 게임 마스터",
      groups: [
        { title: "베니 아케이드 인기작", words: ["냥도쿠", "코드네임", "웨이브랭스", "조커홀덤"] },
        { title: "논리 퍼즐 장르", words: ["스도쿠", "라이트업", "다리잇기", "노노그램"] },
        { title: "체스 기물", words: ["킹", "퀸", "나이트", "비숍"] },
        { title: "끝에 '수'가 붙는 바둑·장기 용어", words: ["묘", "악", "자충", "꼼"] },
      ],
    },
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

  function todayIndex() {
    const d = new Date();
    const dayNum = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return ((dayNum % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createBoard(puzzleIdx = todayIndex(), seed) {
    const idx = ((Number(puzzleIdx) || 0) % PUZZLES.length + PUZZLES.length) % PUZZLES.length;
    const puz = PUZZLES[idx];
    const rng = mulberry32(seed != null ? seed : (idx + 1) * 9973);
    const words = [];
    const groups = puz.groups.map((g, tier) => {
      for (const w of g.words) words.push(w);
      return { tier, title: g.title, words: g.words.slice(), meta: TIER_META[tier] };
    });
    return {
      puzzleIdx: idx,
      id: puz.id,
      title: puz.title,
      groups,
      remaining: shuffle(words, rng),
      solved: [], // 완료된 group 배열
      selected: [],
      mistakesLeft: 4,
      maxMistakes: 4,
      triedKeys: [],
      guessLog: [],
      status: "play", // 'play' | 'won' | 'lost'
      _rng: rng,
    };
  }

  function toggleWord(st, word) {
    if (!st || st.status !== "play") return false;
    if (!st.remaining.includes(word)) return false;
    const idx = st.selected.indexOf(word);
    if (idx >= 0) {
      st.selected.splice(idx, 1);
      return true;
    }
    if (st.selected.length >= 4) return false;
    st.selected.push(word);
    return true;
  }

  function deselectAll(st) {
    if (!st) return;
    st.selected = [];
  }

  function shuffleRemaining(st) {
    if (!st || st.status !== "play") return;
    st.remaining = shuffle(st.remaining, st._rng);
  }

  function submitGuess(st) {
    if (!st || st.status !== "play") return { ok: false, kind: "ended" };
    if (st.selected.length !== 4) return { ok: false, kind: "need4", msg: "단어를 정확히 4개 선택해 주세요!" };

    const key = st.selected.slice().sort().join("|");
    if (st.triedKeys.includes(key)) {
      return { ok: false, kind: "duplicate", msg: "이미 시도해 본 4개 조합이에요!" };
    }
    st.triedKeys.push(key);

    // 각 선택 단어의 실제 티어 이모지 기록 (NYT 스타일 공유용)
    const rowEmojis = st.selected.map(w => {
      const owner = st.groups.find(g => g.words.includes(w));
      return owner ? owner.meta.em : "⬜";
    });
    st.guessLog.push(rowEmojis);

    const selSet = new Set(st.selected);
    const unsolved = st.groups.filter(g => !st.solved.some(s => s.tier === g.tier));
    let bestOverlap = 0;
    let matchedGroup = null;

    for (const g of unsolved) {
      let overlap = 0;
      for (const w of g.words) if (selSet.has(w)) overlap++;
      if (overlap === 4) { matchedGroup = g; break; }
      if (overlap > bestOverlap) bestOverlap = overlap;
    }

    if (matchedGroup) {
      st.solved.push(matchedGroup);
      st.remaining = st.remaining.filter(w => !selSet.has(w));
      st.selected = [];
      if (st.solved.length === 4) st.status = "won";
      return { ok: true, kind: "match", group: matchedGroup, won: st.status === "won" };
    }

    st.mistakesLeft = Math.max(0, st.mistakesLeft - 1);
    if (st.mistakesLeft === 0) {
      st.status = "lost";
      // 남은 정답 자동 공개
      for (const g of unsolved) st.solved.push(g);
      st.remaining = [];
      st.selected = [];
      return { ok: false, kind: "lost", msg: "기회를 모두 썼어요! 정답 그룹을 공개합니다." };
    }
    if (bestOverlap === 3) {
      return { ok: false, kind: "one_away", msg: "🔥 딱 1개만 달라요! 아주 아까워요!" };
    }
    return { ok: false, kind: "miss", msg: "아쉽지만 이 4개는 같은 묶음이 아니에요." };
  }

  function getHint(st) {
    if (!st || st.status !== "play") return null;
    const unsolved = st.groups.filter(g => !st.solved.some(s => s.tier === g.tier));
    if (!unsolved.length) return null;
    const target = unsolved[0]; // 가장 쉬운 미해결 그룹 1개 안내
    return { tier: target.tier, em: target.meta.em, title: target.title, sampleWord: target.words[0] };
  }

  function getShareText(st) {
    if (!st) return "";
    const statusTxt = st.status === "won" ? `클리어! (남은 기회 ${st.mistakesLeft}/${st.maxMistakes})` : "도전 기록";
    const grid = (st.guessLog || []).map(row => row.join("")).join("\n");
    return `🔗 베니 4×4 연상 #${st.id} · ${st.title}\n${statusTxt}\n${grid}`.trim();
  }

  const api = {
    TIER_META,
    PUZZLES,
    todayIndex,
    createBoard,
    toggleWord,
    deselectAll,
    shuffleRemaining,
    submitGuess,
    getHint,
    getShareText,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BrainConnections = api;
})(typeof window !== "undefined" ? window : globalThis);
