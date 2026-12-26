/* 베니 코드네임 (codenames/core.js) — 5×5 한국어 단어 추리 파티 게임 순수 코어 (Node & Browser 공용)
   · 252개 큐레이션 한국어 단어 + 의미 태그 클러스터(AI 팀장·AI 요원 지원)
   · 9/8/7/1 정통 배분 + +1 보너스 추리 + 암살자 즉패 + 무누출 TV/요원 publicView() */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CodenamesCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 18개 의미 묶음 × 14개 = 252개 고유 한국어 단어 (단어별 의미 태그 2~3개 부여 → AI 팀장이 자연스러운 연상 힌트 생성)
  const WORD_GROUPS = [
    ['과일', [
      ['사과', ['빨강', '달콤', '나무']], ['바나나', ['노랑', '열대', '달콤']], ['수박', ['여름', '초록', '시원']],
      ['딸기', ['빨강', '봄', '달콤']], ['포도', ['보라', '와인', '덩굴']], ['복숭아', ['분홍', '여름', '달콤']],
      ['오렌지', ['주황', '주스', '비타민']], ['레몬', ['노랑', '새콤', '주스']], ['체리', ['빨강', '작음', '케이크']],
      ['망고', ['노랑', '열대', '달콤']], ['키위', ['초록', '새콤', '털']], ['감귤', ['주황', '겨울', '제주']],
      ['파인애플', ['노랑', '열대', '가시']], ['블루베리', ['보라', '작음', '요거트']],
    ]],
    ['음식', [
      ['김밥', ['소풍', '밥', '한식']], ['떡볶이', ['빨강', '매콤', '분식']], ['라면', ['면', '국물', '야식']],
      ['치킨', ['바삭', '야식', '배달']], ['피자', ['치즈', '둥글', '배달']], ['초밥', ['생선', '밥', '일본']],
      ['삼겹살', ['고기', '불판', '저녁']], ['붕어빵', ['겨울', '달콤', '간식']], ['아이스크림', ['차가움', '여름', '달콤']],
      ['케이크', ['생일', '달콤', '초']], ['만두', ['찜', '겨울', '분식']], ['카레', ['노랑', '향신료', '밥']],
      ['햄버거', ['빵', '고기', '패스트']], ['파스타', ['면', '이탈리아', '치즈']],
    ]],
    ['동물', [
      ['호랑이', ['줄무늬', '맹수', '산']], ['고양이', ['반려', '야옹', '수염']], ['강아지', ['반려', '충성', '꼬리']],
      ['코끼리', ['코', '거대', '초원']], ['기린', ['목', '초원', '노랑']], ['펭귄', ['남극', '얼음', '새']],
      ['판다', ['대나무', '흑백', '곰']], ['토끼', ['귀', '당근', '깡충']], ['여우', ['꼬리', '영리', '주황']],
      ['독수리', ['날개', '하늘', '맹수']], ['부엉이', ['밤', '날개', '지혜']], ['다람쥐', ['도토리', '나무', '꼬리']],
      ['거북이', ['등껍질', '느림', '바다']], ['공룡', ['화석', '거대', '고대']],
    ]],
    ['바다', [
      ['고래', ['거대', '분수', '동물']], ['상어', ['이빨', '지느러미', '위험']], ['문어', ['다리', '먹물', '연체']],
      ['산호', ['화려', '바닷속', '암초']], ['진주', ['조개', '보석', '하양']], ['등대', ['빛', '항구', '밤']],
      ['해변', ['모래', '여름', '파도']], ['파도', ['서핑', '물결', '시원']], ['잠수함', ['심해', '기계', '군사']],
      ['해적', ['보물', '안대', '배']], ['인어', ['전설', '노래', '꼬리']], ['갈매기', ['하늘', '새', '항구']],
      ['섬', ['고립', '휴양', '지도']], ['닻', ['쇠', '항구', '배']],
    ]],
    ['우주', [
      ['태양', ['불꽃', '낮', '별']], ['보름달', ['밤', '둥글', '토끼']], ['은하수', ['별빛', '밤', '강']],
      ['혜성', ['꼬리', '얼음', '별빛']], ['블랙홀', ['중력', '어둠', '신비']], ['화성', ['빨강', '행성', '탐사']],
      ['토성', ['고리', '행성', '우주']], ['로켓', ['발사', '불꽃', '탐사']], ['위성', ['통신', '궤도', '기계']],
      ['외계인', ['접시', '신비', '초록']], ['운석', ['충돌', '돌', '하늘']], ['별자리', ['밤', '신화', '지도']],
      ['망원경', ['렌즈', '관측', '밤']], ['우주복', ['헬멧', '산소', '하양']],
    ]],
    ['자연', [
      ['무지개', ['비', '일곱빛', '하늘']], ['번개', ['폭풍', '전기', '빛']], ['태풍', ['바람', '비', '여름']],
      ['눈보라', ['겨울', '하양', '추위']], ['화산', ['용암', '폭발', '산']], ['폭포', ['물줄기', '시원', '절벽']],
      ['사막', ['모래', '더위', '낙타']], ['빙하', ['얼음', '추위', '극지']], ['안개', ['흐림', '새벽', '하양']],
      ['오로라', ['극지', '초록', '밤']], ['벚꽃', ['봄', '분홍', '나무']], ['단풍', ['가을', '빨강', '산']],
      ['선인장', ['가시', '사막', '초록']], ['동굴', ['어둠', '박쥐', '탐험']],
    ]],
    ['학교', [
      ['칠판', ['분필', '교실', '초록']], ['교과서', ['공부', '책', '시험']], ['연필', ['필기', '나무', '흑연']],
      ['지우개', ['고무', '실수', '필기']], ['도서관', ['조용', '책', '공부']], ['운동장', ['달리기', '모래', '체육']],
      ['급식', ['점심', '식판', '음식']], ['방학', ['휴식', '여행', '여름']], ['졸업', ['꽃다발', '사진', '이별']],
      ['실험실', ['과학', '비커', '가운']], ['성적표', ['시험', '점수', '긴장']], ['동아리', ['취미', '친구', '활동']],
      ['소풍', ['도시락', '봄', '놀이']], ['수학', ['숫자', '공식', '시험']],
    ]],
    ['음악', [
      ['피아노', ['건반', '흑백', '클래식']], ['기타', ['줄', '밴드', '나무']], ['바이올린', ['활', '클래식', '나무']],
      ['드럼', ['리듬', '스틱', '밴드']], ['마이크', ['노래', '무대', '소리']], ['콘서트', ['무대', '환호', '티켓']],
      ['오케스트라', ['지휘자', '클래식', '합주']], ['멜로디', ['노래', '리듬', '감성']], ['악보', ['음표', '종이', '연주']],
      ['헤드폰', ['귀', '음악', '기계']], ['노래방', ['마이크', '친구', '점수']], ['재즈', ['밤', '색소폰', '리듬']],
      ['하모니카', ['입', '작음', '바람']], ['트럼펫', ['금빛', '바람', '관악']],
    ]],
    ['스포츠', [
      ['축구', ['공', '골대', '잔디']], ['야구', ['배트', '홈런', '글러브']], ['농구', ['링', '덩크', '공']],
      ['배구', ['네트', '스매시', '해변']], ['테니스', ['라켓', '코트', '노랑']], ['수영', ['물', '레인', '여름']],
      ['스키', ['눈', '겨울', '슬로프']], ['양궁', ['화살', '과녁', '집중']], ['볼링', ['핀', '스트라이크', '공']],
      ['마라톤', ['달리기', '인내', '결승선']], ['골프', ['홀', '잔디', '클럽']], ['태권도', ['발차기', '띠', '무술']],
      ['올림픽', ['메달', '성화', '세계']], ['심판', ['호루라기', '카드', '규칙']],
    ]],
    ['여행', [
      ['여권', ['공항', '도장', '신분']], ['비행기', ['하늘', '날개', '공항']], ['캐리어', ['바퀴', '짐', '가방']],
      ['호텔', ['침대', '휴식', '열쇠']], ['지도', ['길', '나침반', '탐험']], ['카메라', ['사진', '렌즈', '추억']],
      ['캠핑', ['텐트', '모닥불', '산']], ['기차', ['레일', '역', '풍경']], ['크루즈', ['배', '바다', '휴양']],
      ['온천', ['뜨거움', '겨울', '휴식']], ['기념품', ['선물', '추억', '상점']], ['나침반', ['방향', '자석', '탐험']],
      ['야시장', ['밤', '먹거리', '불빛']], ['전망대', ['높음', '야경', '풍경']],
    ]],
    ['직업', [
      ['의사', ['병원', '청진기', '하양']], ['소방관', ['불꽃', '물', '영웅']], ['경찰', ['수갑', '사이렌', '정의']],
      ['요리사', ['칼', '앞치마', '음식']], ['탐정', ['돋보기', '추리', '비밀']], ['마술사', ['모자', '트릭', '무대']],
      ['화가', ['붓', '물감', '캔버스']], ['과학자', ['실험', '발명', '안경']], ['파일럿', ['비행기', '제복', '하늘']],
      ['건축가', ['설계', '건물', '도면']], ['우체부', ['편지', '가방', '배달']], ['농부', ['밭', '수확', '모자']],
      ['배우', ['영화', '무대', '연기']], ['바리스타', ['커피', '향기', '카페']],
    ]],
    ['물건', [
      ['열쇠', ['자물쇠', '비밀', '금속']], ['거울', ['반사', '유리', '얼굴']], ['시계', ['시간', '바늘', '째깍']],
      ['우산', ['비', '손잡이', '펼침']], ['안경', ['렌즈', '시력', '얼굴']], ['촛불', ['불꽃', '어둠', '생일']],
      ['가위', ['자름', '종이', '금속']], ['풍선', ['바람', '파티', '하늘']], ['자석', ['끌림', '금속', '극']],
      ['책갈피', ['책', '종이', '표시']], ['손전등', ['빛', '어둠', '캠핑']], ['도장', ['잉크', '이름', '빨강']],
      ['모래시계', ['시간', '모래', '유리']], ['열기구', ['하늘', '불꽃', '여행']],
    ]],
    ['집', [
      ['소파', ['거실', '휴식', '푹신']], ['냉장고', ['차가움', '음식', '주방']], ['침대', ['잠', '이불', '밤']],
      ['텔레비전', ['거실', '화면', '리모컨']], ['욕조', ['거품', '물', '휴식']], ['커튼', ['창문', '햇빛', '천']],
      ['책장', ['책', '나무', '정리']], ['벽난로', ['불꽃', '겨울', '따뜻']], ['베개', ['잠', '푹신', '꿈']],
      ['화분', ['식물', '흙', '창가']], ['알람', ['아침', '소리', '시계']], ['현관', ['신발', '문', '입구']],
      ['다락방', ['비밀', '지붕', '먼지']], ['옥상', ['바람', '야경', '하늘']],
    ]],
    ['도시', [
      ['지하철', ['레일', '출근', '역']], ['신호등', ['빨강', '초록', '길']], ['다리', ['강', '연결', '야경']],
      ['편의점', ['야식', '불빛', '24시']], ['영화관', ['팝콘', '어둠', '화면']], ['박물관', ['역사', '유물', '조용']],
      ['놀이공원', ['회전목마', '환호', '주말']], ['카페', ['커피', '대화', '향기']], ['빵집', ['고소', '오븐', '아침']],
      ['광장', ['분수', '사람', '만남']], ['터널', ['어둠', '산', '도로']], ['공항', ['비행기', '여행', '활주로']],
      ['시장', ['활기', '과일', '흥정']], ['성당', ['종소리', '유리', '조용']],
    ]],
    ['판타지', [
      ['드래곤', ['불꽃', '날개', '전설']], ['마법사', ['지팡이', '주문', '모자']], ['유니콘', ['뿔', '하양', '전설']],
      ['성', ['왕관', '기사', '탑']], ['보물', ['금빛', '지도', '상자']], ['검', ['기사', '금속', '전투']],
      ['방패', ['방어', '금속', '기사']], ['요정', ['날개', '숲', '작음']], ['유령', ['밤', '투명', '공포']],
      ['타임머신', ['시간', '미래', '기계']], ['미로', ['길', '탈출', '비밀']], ['왕관', ['금빛', '보석', '왕']],
      ['물약', ['병', '회복', '마법']], ['주문', ['책', '마법', '비밀']],
    ]],
    ['감정', [
      ['꿈', ['밤', '잠', '소원']], ['비밀', ['열쇠', '속삭임', '숨김']], ['추억', ['사진', '과거', '마음']],
      ['용기', ['영웅', '도전', '마음']], ['행운', ['네잎클로버', '복권', '기쁨']], ['질투', ['초록', '마음', '경쟁']],
      ['약속', ['손가락', '믿음', '시간']], ['기적', ['빛', '희망', '행운']], ['자유', ['날개', '하늘', '바람']],
      ['우정', ['친구', '웃음', '믿음']], ['사랑', ['하트', '빨강', '따뜻']], ['호기심', ['탐험', '질문', '눈']],
      ['긴장', ['시험', '심장', '땀']], ['평화', ['비둘기', '휴식', '하양']],
    ]],
    ['기술', [
      ['로봇', ['기계', '미래', '금속']], ['드론', ['날개', '카메라', '하늘']], ['인공지능', ['미래', '컴퓨터', '두뇌']],
      ['스마트폰', ['화면', '통신', '주머니']], ['컴퓨터', ['키보드', '화면', '작업']], ['배터리', ['전기', '충전', '에너지']],
      ['레이저', ['빛', '빨강', '미래']], ['가상현실', ['안경', '게임', '미래']], ['비밀번호', ['자물쇠', '숫자', '보안']],
      ['와이파이', ['신호', '통신', '인터넷']], ['해커', ['컴퓨터', '어둠', '보안']], ['칩', ['실리콘', '작음', '컴퓨터']],
      ['전기자동차', ['충전', '바퀴', '미래']], ['홀로그램', ['빛', '투명', '미래']],
    ]],
    ['명절', [
      ['한복', ['전통', '색동', '명절']], ['윷놀이', ['나무', '가족', '전통']], ['송편', ['추석', '달', '떡']],
      ['연날리기', ['바람', '하늘', '전통']], ['불꽃놀이', ['밤', '축제', '화려']], ['산타', ['겨울', '선물', '빨강']],
      ['트리', ['겨울', '불빛', '나무']], ['선물', ['리본', '상자', '기쁨']], ['폭죽', ['파티', '소리', '불꽃']],
      ['세뱃돈', ['봉투', '새해', '기쁨']], ['카네이션', ['꽃', '빨강', '감사']], ['등불', ['밤', '소원', '빛']],
      ['가면', ['축제', '비밀', '얼굴']], ['풍물', ['북', '전통', '리듬']],
    ]],
  ];

  // 평탄화 + 중복 제거
  const WORDS = [];
  const WORD_MAP = Object.create(null);
  for (const [group, items] of WORD_GROUPS) {
    for (const [w, extras] of items) {
      if (WORD_MAP[w]) continue;
      const tags = Array.from(new Set([group, ...extras]));
      const entry = { w, group, tags };
      WORDS.push(entry);
      WORD_MAP[w] = entry;
    }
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

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function otherTeam(t) { return t === 'R' ? 'B' : 'R'; }

  const CUSTOM_PRESETS = {
    family: { label: '👨‍👩‍👧‍👦 우리끼리 일상', words: ['치맥', '거실', '리모컨', '배달앱', '주말여행', '카톡', '커피숍', '노래방', '냉장고', '소파', '고양이', '강아지', '생일파티', '보드게임', '심야영화', '캠핑카', '제주도', '단톡방', '에어컨', '선풍기'] },
    movie: { label: '🎬 영화·드라마', words: ['기생충', '오징어게임', '인터스텔라', '어벤져스', '해리포터', '명량', '범죄도시', '타이타닉', '겨울왕국', '센과치히로', '인셉션', '아바타', '매트릭스', '아이언맨', '스파이더맨', '반지의제왕', '라라랜드', '극한직업'] },
    food: { label: '🍽️ 야식·맛집', words: ['엽떡', '교촌치킨', '마라탕', '탕후루', '삼겹살', '곱창', '족발', '보쌈', '초밥', '라멘', '붕어빵', '호떡', '팥빙수', '티라미수', '아메리카노', '생맥주', '소주', '김치찌개', '된장찌개', '파전'] },
  };

  function parseCustomWords(raw) {
    const arr = Array.isArray(raw) ? raw : String(raw || '').split(/[,，\n\r/]+/);
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const w = String(item || '').trim().replace(/\s+/g, ' ').slice(0, 14);
      if (!w || seen.has(w)) continue;
      seen.add(w);
      out.push(w);
      if (out.length >= 40) break;
    }
    return out;
  }

  function createGame(opts = {}) {
    const seed = (opts.seed != null ? (opts.seed >>> 0) : ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0));
    const rng = mulberry32(seed);
    const first = (opts.first === 'R' || opts.first === 'B') ? opts.first : (rng() < 0.5 ? 'R' : 'B');
    const second = otherTeam(first);

    // 커스텀 단어팩이 있으면 우선 포함하고 부족한 칸은 기본 큐레이션 풀에서 보충
    const customList = parseCustomWords(opts.customWords || []);
    const chosenGroups = shuffle(WORD_GROUPS, rng).slice(0, 9);
    const pool = [];
    for (const [, items] of chosenGroups) for (const [w] of items) if (WORD_MAP[w]) pool.push(WORD_MAP[w]);
    const customEntries = shuffle(customList, rng).slice(0, 25).map(w => WORD_MAP[w] || { w, group: '우리단어', tags: ['우리단어', '파티'] });
    const usedW = new Set(customEntries.map(e => e.w));
    const pad = shuffle(pool.filter(e => !usedW.has(e.w)), rng).slice(0, Math.max(0, 25 - customEntries.length));
    const picked = shuffle(customEntries.concat(pad), rng).slice(0, 25);

    const roles = shuffle([
      ...Array(9).fill(first),
      ...Array(8).fill(second),
      ...Array(7).fill('N'),
      'X',
    ], rng);

    const cards = picked.map((entry, idx) => ({
      i: idx,
      w: entry.w,
      group: entry.group,
      team: roles[idx],
      revealed: false,
      by: null,
    }));

    return {
      seed,
      first,
      turn: first,
      phase: 'clue', // 'clue' | 'guess' | 'over'
      cards,
      clue: null, // { word, count, team, by }
      guessesLeft: 0,
      guessedThisTurn: 0,
      winner: null,
      winReason: '',
      log: [], // [{ team, kind:'clue'|'guess'|'pass', text, cardIdx?, result? }]
    };
  }

  function remaining(st) {
    let R = 0, B = 0;
    for (const c of st.cards) {
      if (!c.revealed) {
        if (c.team === 'R') R++;
        else if (c.team === 'B') B++;
      }
    }
    return { R, B };
  }

  function validateClue(st, rawWord, rawCount) {
    if (!st || st.phase !== 'clue') return { ok: false, err: '지금은 힌트를 낼 차례가 아니에요.' };
    const word = String(rawWord || '').trim().replace(/\s+/g, '');
    const count = Number(rawCount) | 0;
    if (!word || word.length > 14) return { ok: false, err: '힌트 단어는 1~14글자 한 단어로 적어 주세요.' };
    if (count < 1 || count > 9) return { ok: false, err: '연결 개수는 1~9 사이로 골라 주세요.' };
    const low = word.toLowerCase();
    for (const c of st.cards) {
      if (c.revealed) continue;
      const cw = c.w.toLowerCase();
      if (cw === low || cw.includes(low) || low.includes(cw)) {
        return { ok: false, err: `판 위에 있는 단어("${c.w}")와 겹치는 힌트는 쓸 수 없어요.` };
      }
    }
    return { ok: true, word, count };
  }

  function submitClue(st, rawWord, rawCount, byName = '') {
    const v = validateClue(st, rawWord, rawCount);
    if (!v.ok) return v;
    st.clue = { word: v.word, count: v.count, team: st.turn, by: String(byName || '').slice(0, 14) };
    st.phase = 'guess';
    st.guessesLeft = v.count + 1; // 정통 규칙: 제시 숫자 + 1번 보너스 추리 가능
    st.guessedThisTurn = 0;
    st.log.push({ team: st.turn, kind: 'clue', text: `"${v.word}" · ${v.count}개`, by: st.clue.by });
    return { ok: true, clue: st.clue };
  }

  function guessCard(st, cardIdx, byName = '') {
    if (!st || st.phase !== 'guess') return { ok: false, err: '지금은 카드를 고를 차례가 아니에요.' };
    const card = st.cards[cardIdx];
    if (!card || card.revealed) return { ok: false, err: '이미 열린 카드예요.' };

    card.revealed = true;
    card.by = String(byName || '').slice(0, 14);
    st.guessedThisTurn++;
    st.guessesLeft = Math.max(0, st.guessesLeft - 1);

    const team = st.turn;
    const enemy = otherTeam(team);
    let outcome = 'neutral';

    if (card.team === 'X') {
      outcome = 'assassin';
      st.phase = 'over';
      st.winner = enemy;
      st.winReason = `${team === 'R' ? '레드' : '블루'} 팀이 암살자("${card.w}")를 건드려 즉시 패배했어요!`;
      st.log.push({ team, kind: 'guess', cardIdx, result: outcome, text: `☠️ "${card.w}" — 암살자!`, by: card.by });
      return { ok: true, outcome, card };
    }

    const rem = remaining(st);
    if (card.team === team) {
      outcome = 'hit';
      st.log.push({ team, kind: 'guess', cardIdx, result: outcome, text: `✅ "${card.w}" 적중!`, by: card.by });
      if (rem[team] === 0) {
        st.phase = 'over';
        st.winner = team;
        st.winReason = `${team === 'R' ? '레드' : '블루'} 팀이 모든 요원을 먼저 찾았어요!`;
        return { ok: true, outcome, card };
      }
      if (st.guessesLeft <= 0) {
        st.turn = enemy;
        st.phase = 'clue';
        st.clue = null;
      }
      return { ok: true, outcome, card };
    }

    if (card.team === enemy) {
      outcome = 'enemy';
      st.log.push({ team, kind: 'guess', cardIdx, result: outcome, text: `💥 "${card.w}" — 상대 팀 요원!`, by: card.by });
      if (rem[enemy] === 0) {
        st.phase = 'over';
        st.winner = enemy;
        st.winReason = `${enemy === 'R' ? '레드' : '블루'} 팀의 마지막 요원이 열려 승리했어요!`;
        return { ok: true, outcome, card };
      }
    } else {
      outcome = 'neutral';
      st.log.push({ team, kind: 'guess', cardIdx, result: outcome, text: `😐 "${card.w}" — 중립 시민`, by: card.by });
    }

    st.turn = enemy;
    st.phase = 'clue';
    st.clue = null;
    st.guessesLeft = 0;
    return { ok: true, outcome, card };
  }

  function passTurn(st, byName = '') {
    if (!st || st.phase !== 'guess') return { ok: false, err: '지금은 차례를 넘길 수 없어요.' };
    if (st.guessedThisTurn < 1) return { ok: false, err: '최소 1장은 추리한 뒤에 차례를 넘길 수 있어요.' };
    const team = st.turn;
    st.log.push({ team, kind: 'pass', text: '⏭️ 여기서 멈추고 차례 넘김', by: String(byName || '').slice(0, 14) });
    st.turn = otherTeam(team);
    st.phase = 'clue';
    st.clue = null;
    st.guessesLeft = 0;
    return { ok: true };
  }

  // ── 무누출 공개 뷰 (TV 중계 / 요원에게는 미공개 카드의 색·암살자 절대 제거) ──
  function publicView(st, viewer = {}) {
    const canSeeKey = st.phase === 'over' || viewer.role === 'spymaster';
    return {
      seed: st.seed,
      first: st.first,
      turn: st.turn,
      phase: st.phase,
      clue: st.clue ? { ...st.clue } : null,
      guessesLeft: st.guessesLeft,
      guessedThisTurn: st.guessedThisTurn,
      winner: st.winner,
      winReason: st.winReason,
      remaining: remaining(st),
      log: st.log.slice(-24),
      cards: st.cards.map(c => ({
        i: c.i,
        w: c.w,
        revealed: c.revealed,
        by: c.by,
        team: (canSeeKey || c.revealed) ? c.team : null,
      })),
    };
  }

  // ── 스마트 AI 팀장: 암살자 회피 + 우리 팀 단어 2~3개 묶는 의미 태그 탐색 ──
  function aiClue(st, team, rng = Math.random) {
    const unrev = st.cards.filter(c => !c.revealed);
    const enemy = otherTeam(team);
    const usedClues = new Set(st.log.filter(l => l.kind === 'clue').map(l => (l.text.match(/"([^"]+)"/) || [])[1]));
    const tagMap = new Map();

    for (const c of unrev) {
      const entry = WORD_MAP[c.w];
      const tags = entry ? entry.tags : [c.group];
      for (const tg of tags) {
        if (!tagMap.has(tg)) tagMap.set(tg, { own: [], enemy: [], neutral: [], assassin: false });
        const bucket = tagMap.get(tg);
        if (c.team === team) bucket.own.push(c.w);
        else if (c.team === enemy) bucket.enemy.push(c.w);
        else if (c.team === 'X') bucket.assassin = true;
        else bucket.neutral.push(c.w);
      }
    }

    const candidates = [];
    for (const [tag, b] of tagMap.entries()) {
      if (!b.own.length || usedClues.has(tag)) continue;
      if (!validateClue(st, tag, b.own.length).ok) continue;
      let score = b.own.length * 14 - b.enemy.length * 20 - b.neutral.length * 5 - (b.assassin ? 500 : 0);
      if (b.own.length === 2) score += 6;
      if (b.own.length >= 3 && !b.assassin && b.enemy.length === 0) score += 10;
      score += rng() * 2;
      candidates.push({ word: tag, count: Math.min(3, b.own.length), score, own: b.own, assassin: b.assassin });
    }
    candidates.sort((a, b) => b.score - a.score);
    if (candidates.length && !candidates[0].assassin) {
      return { word: candidates[0].word, count: candidates[0].count };
    }
    // 안전한 폴백: 커스텀 단어팩에 폴백 단어가 겹치더라도 validateClue 통과 보장
    const fallbackTags = ['연결', '신호', '힌트', '단서', '요원', '암호', '작전', '지령', '비밀', '열쇠', '방향', '목표'];
    for (const fb of fallbackTags) {
      if (!usedClues.has(fb) && validateClue(st, fb, 1).ok) return { word: fb, count: 1 };
    }
    for (let k = 1; k <= 50; k++) {
      const w = `코드${k}`;
      if (!usedClues.has(w) && validateClue(st, w, 1).ok) return { word: w, count: 1 };
    }
    return { word: '알파', count: 1 };
  }

  // ── 스마트 AI 요원: 현재 힌트 단어와 태그 유사도 높은 미공개 카드 선택 ──
  function aiGuess(st, team, rng = Math.random) {
    if (!st.clue) return { action: 'pass' };
    // 이미 제시 개수만큼 다 맞혔으면 안전하게 패스 (보너스 무리 안 함)
    if (st.guessedThisTurn >= st.clue.count) return { action: 'pass' };

    const clueWord = st.clue.word;
    const unrev = st.cards.filter(c => !c.revealed);
    const clueEntry = WORD_MAP[clueWord];
    const clueTags = new Set([clueWord, ...(clueEntry ? clueEntry.tags : [])]);

    let best = null;
    for (const c of unrev) {
      const entry = WORD_MAP[c.w];
      const tags = entry ? entry.tags : [c.group];
      let score = 0;
      for (const tg of tags) {
        if (tg === clueWord) score += 30;
        else if (clueTags.has(tg)) score += 12;
        else if (tg.includes(clueWord) || clueWord.includes(tg)) score += 10;
      }
      // 글자 겹침 약한 가중치 (사용자 커스텀 한국어 힌트 대응!)
      for (const ch of clueWord) if (ch.length && c.w.includes(ch)) score += 4;
      score += rng() * 3.5;
      if (!best || score > best.score) best = { card: c, score };
    }
    if (!best) return { action: 'pass' };
    // 1장 이상 맞혔고 남은 후보 점수가 너무 낮으면 안전 패스
    if (st.guessedThisTurn >= 1 && best.score < 9) return { action: 'pass' };
    return { action: 'guess', cardIdx: best.card.i };
  }

  return {
    WORDS,
    WORD_MAP,
    WORD_GROUPS,
    CUSTOM_PRESETS,
    parseCustomWords,
    otherTeam,
    createGame,
    remaining,
    validateClue,
    submitClue,
    guessCard,
    passTurn,
    publicView,
    aiClue,
    aiGuess,
  };
});
