/* 베니 웨이브랭스 — 핵심 엔진 (UMD: 브라우저 + Node 단위 테스트 공용)
   Jackbox / Wavelength 스타일 180° 스펙트럼 다이얼 텔레파시 파티 게임
   · 56종 한국어 스펙트럼 카드 + 5단계 앵커(솔로 AI 초능력자 힌트 생성)
   · 협력 점수 도전(7라운드) & 레드 vs 블루 팀전(10점 선취 + 좌/우 보너스 예측)
   · publicView(st, { role }) 로 TV 중계·요원 화면에 비밀 목표 각도 0% 누출 보장 */
(function (root) {
  "use strict";

  // 56종 한국어 스펙트럼 카드 (anchors: [0..100 위치, 대표 힌트])
  const CARDS = [
    { id: "temp", left: "❄️ 아주 차가운", right: "🔥 아주 뜨거운", anchors: [[5,"남극 얼음"],[25,"아이스 아메리카노"],[50,"미지근한 물"],[75,"갓 끓인 라면"],[95,"용암"]] },
    { id: "meal", left: "🍱 혼밥 최적", right: "🍻 회식 최적", anchors: [[5,"편의점 삼각김밥"],[25,"국밥집 카운터석"],[50,"돈까스 정식"],[75,"삼겹살 구이"],[95,"대형 뷔페 단체석"]] },
    { id: "spicy", left: "🥛 전혀 안 매운", right: "🌶️ 극한으로 매운", anchors: [[5,"흰 우유"],[25,"진라면 순한맛"],[50,"신라면"],[75,"불닭볶음면"],[95,"청양고추 원액"]] },
    { id: "price", left: "🪙 엄청 싼", right: "💎 엄청 비싼", anchors: [[5,"동네 문방구 지우개"],[25,"편의점 커피"],[50,"브랜드 운동화"],[75,"최신 노트북"],[95,"강남 펜트하우스"]] },
    { id: "speed", left: "🐢 아주 느린", right: "🚀 아주 빠른", anchors: [[5,"달팽이 산책"],[25,"시내버스 정체"],[50,"자전거 출근"],[75,"KTX 고속열차"],[95,"빛의 속도"]] },
    { id: "size", left: "🔬 아주 작은", right: "🪐 아주 거대한", anchors: [[5,"모래알"],[25,"스마트폰"],[50,"소형 자동차"],[75,"축구 경기장"],[95,"목성"]] },
    { id: "hard", left: "🧸 너무 쉬운", right: "🤯 너무 어려운", anchors: [[5,"구구단 2단"],[25,"라면 물 맞추기"],[50,"운전면허 실기"],[75,"수능 킬러 문항"],[95,"양자역학 논문"]] },
    { id: "cute", left: "🦖 전혀 안 귀여운", right: "🐱 치명적으로 귀여운", anchors: [[5,"바퀴벌레"],[25,"길가 비둘기"],[50,"만화 캐릭터"],[75,"아기 강아지"],[95,"갓 태어난 아기 고양이"]] },
    { id: "scary", left: "🌼 전혀 안 무서운", right: "👻 소름 돋게 무서운", anchors: [[5,"낮잠 자는 햄스터"],[25,"어두운 복도"],[50,"놀이공원 롤러코스터"],[75,"심야 공포영화"],[95,"혼자 남은 폐병원"]] },
    { id: "healthy", left: "🍩 몸에 안 좋은", right: "🥗 몸에 아주 좋은", anchors: [[5,"새벽 야식 치킨+탄산"],[25,"인스턴트 컵라면"],[50,"백반 정식"],[75,"닭가슴살 샐러드"],[95,"매일 아침 조깅과 숙면"]] },
    { id: "famous", left: "🕵️ 아무도 모르는", right: "🌟 전 세계가 아는", anchors: [[5,"우리 동네 골목 분식집"],[25,"인디 밴드 보컬"],[50,"국내 인기 드라마"],[75,"올림픽 금메달"],[95,"손흥민과 BTS"]] },
    { id: "old", left: "🏛️ 아주 오래된", right: "🤖 최첨단 최신", anchors: [[5,"고인돌"],[25,"카세트테이프"],[50,"초기 스마트폰"],[75,"최신 폴더블폰"],[95,"휴머노이드 AI 로봇"]] },
    { id: "loud", left: "🤫 고요한", right: "📢 귀가 따가운", anchors: [[5,"새벽 도서관"],[25,"카페 백색소음"],[50,"점심시간 식당"],[75,"콘서트장 맨 앞줄"],[95,"전투기 이륙 소리"]] },
    { id: "soft", left: "🪨 아주 딱딱한", right: "☁️ 아주 부드러운", anchors: [[5,"다이아몬드"],[25,"생당근"],[50,"지우개"],[75,"마시멜로"],[95,"구름 같은 거위털 이불"]] },
    { id: "sweet", left: "🍋 전혀 안 단", right: "🍯 극도로 달콤한", anchors: [[5,"생레몬즙"],[25,"플레인 요거트"],[50,"딸기우유"],[75,"초코 브라우니"],[95,"설탕 코팅 탕후루"]] },
    { id: "useful", left: "🗑️ 쓸모없는", right: "🛠️ 인생 필수품", anchors: [[5,"부러진 플라스틱 숟가락"],[25,"장식용 마그넷"],[50,"보조배터리"],[75,"스마트폰"],[95,"물과 공기"]] },
    { id: "heavy", left: "🪶 깃털처럼 가벼운", right: "🐘 엄청 무거운", anchors: [[5,"비눗방울"],[25,"노트북 한 대"],[50,"생수 6병 묶음"],[75,"그랜드 피아노"],[95,"화물선 컨테이너"]] },
    { id: "bright", left: "🌑 칠흑같이 어두운", right: "☀️ 눈부시게 밝은", anchors: [[5,"불 꺼진 지하실"],[25,"초승달 밤길"],[50,"흐린 오후 실내"],[75,"한낮 해변가"],[95,"정오의 태양"]] },
    { id: "goodbad", left: "👿 최악의 습관", right: "😇 최고의 습관", anchors: [[5,"약속 시간 상습 지각"],[25,"자기 전 휴대폰 2시간"],[50,"커피 하루 두 잔"],[75,"매일 30분 걷기"],[95,"감사 일기와 규칙적 수면"]] },
    { id: "gift", left: "😅 받으면 난감한 선물", right: "🎁 받으면 감동인 선물", anchors: [[5,"유통기한 지난 쿠폰"],[25,"취향 안 맞는 머그컵"],[50,"백화점 상품권"],[75,"손편지와 원하던 가젯"],[95,"유럽 왕복 항공권"]] },
    { id: "work", left: "😴 월요병 유발", right: "🎉 퇴근 전날 기분", anchors: [[5,"월요일 아침 8시 지옥철"],[25,"갑작스런 야근 통보"],[50,"수요일 점심 커피"],[75,"금요일 오후 4시"],[95,"황금연휴 전날 칼퇴"]] },
    { id: "movie", left: "💤 졸린 영화", right: "🍿 숨 막히는 명작", anchors: [[5,"끝없는 독백 다큐"],[25,"뻔한 클리셰 로코"],[50,"무난한 팝콘 액션"],[75,"반전 있는 스릴러"],[95,"인생 영화 1위"]] },
    { id: "travel", left: "🏠 집콕 최고", right: "✈️ 당장 떠나고 싶은 여행", anchors: [[5,"장마철 방구석 침대"],[25,"동네 공원 산책"],[50,"강릉 당일치기"],[75,"제주도 3박 4일"],[95,"스위스 알프스 일주"]] },
    { id: "skill", left: "🍀 100% 운빨", right: "🧠 100% 실력", anchors: [[5,"로또 1등 당첨"],[25,"가위바위보"],[50,"홀덤 포커"],[75,"테니스 단식"],[95,"체스·바둑 프로 대국"]] },
    { id: "season", left: "⛄ 한겨울 느낌", right: "🏖️ 한여름 느낌", anchors: [[5,"붕어빵과 함박눈"],[25,"트렌치코트 낙엽"],[50,"봄바람 벚꽃"],[75,"수박과 선풍기"],[95,"폭염 해운대 파라솔"]] },
    { id: "clean", left: "🧹 어지러운", right: "✨ 티끌 없이 깔끔한", anchors: [[5,"이사 직전 창고방"],[25,"시험 기간 책상"],[50,"평소 우리 집 거실"],[75,"5성급 호텔 체크인 직후"],[95,"반도체 클린룸"]] },
    { id: "trust", left: "🤥 믿기 힘든 말", right: "📜 100% 진실", anchors: [[5,"내일부터 진짜 다이어트"],[25,"5분 뒤에 도착해"],[50,"일기예보 강수확률"],[75,"영수증에 찍힌 금액"],[95,"해는 동쪽에서 뜬다"]] },
    { id: "party", left: "🧘 혼자만의 힐링", right: "🎊 다 같이 광란의 파티", anchors: [[5,"새벽 산사 명상"],[25,"비 오는 날 독서"],[50,"친구 3명 보드게임"],[75,"노래방 떼창"],[95,"월드컵 거리응원"]] },
    { id: "smell", left: "🧦 코 막고 싶은 냄새", right: "🥐 기분 좋아지는 향기", anchors: [[5,"장마철 젖은 양말"],[25,"지하주차장 매연"],[50,"비 온 뒤 흙냄새"],[75,"갓 볶은 원두 커피"],[95,"아침 빵집 갓 구운 크루아상"]] },
    { id: "hero", left: "🦹 완벽한 빌런", right: "🦸 완벽한 히어로", anchors: [[5,"세상을 멸망시키려는 마왕"],[25,"이기적인 라이벌"],[50,"현실적인 회사원"],[75,"소방관과 구조대원"],[95,"모두를 구하는 슈퍼맨"]] },
    { id: "snack", left: "🥨 입 심심할 때 간식", right: "🥩 제대로 된 한 끼", anchors: [[5,"껌 한 통"],[25,"감자칩 한 봉지"],[50,"떡볶이와 순대"],[75,"제육덮밥 정식"],[95,"한우 코스 요리"]] },
    { id: "romance", left: "🧊 철벽 무드", right: "💘 심쿵 로맨틱", anchors: [[5,"업무용 이메일 답장"],[25,"동창회 단체 사진"],[50,"한강 치맥 산책"],[75,"노을 지는 바닷가 고백"],[95,"별 쏟아지는 밤 프러포즈"]] },
    { id: "fashion", left: "🩴 집 앞 마실룩", right: "🤵 레드카펫 풀세팅", anchors: [[5,"늘어난 목 티+삼선 슬리퍼"],[25,"후드티에 청바지"],[50,"깔끔한 비즈니스 캐주얼"],[75,"결혼식 하객 정장"],[95,"시상식 턱시도와 드레스"]] },
    { id: "animal", left: "🐟 순한 초식동물", right: "🦁 최상위 포식자", anchors: [[5,"토끼와 카피바라"],[25,"사슴과 양"],[50,"여우와 너구리"],[75,"회색 늑대"],[95,"백상아리와 호랑이"]] },
    { id: "color", left: "🌫️ 차분한 무채색", right: "🌈 화려한 네온 컬러", anchors: [[5,"흑백 신문지"],[25,"베이지 린넨 셔츠"],[50,"청바지 인디고"],[75,"형광펜 노란색"],[95,"사이버펑크 네온사인"]] },
    { id: "tech", left: "📝 아날로그 감성", right: "⚡ 풀 디지털 자동화", anchors: [[5,"만년필 손편지"],[25,"필름 카메라"],[50,"종이책과 이북 병행"],[75,"스마트홈 음성 제어"],[95,"완전 자율주행 AI 도시"]] },
    { id: "sport", left: "♟️ 정적인 두뇌 경기", right: "🥊 격렬한 몸싸움", anchors: [[5,"바둑·체스"],[25,"양궁과 당구"],[50,"배드민턴 복식"],[75,"축구와 농구"],[95,"종합격투기와 럭비"]] },
    { id: "time", left: "⚡ 눈 깜짝할 1초", right: "⏳ 영원 같은 시간", anchors: [[5,"재채기 한 번"],[25,"전자레인지 1분"],[50,"영화 한 편 2시간"],[75,"여름방학 한 달"],[95,"공룡 시대부터 현재까지"]] },
    { id: "danger", left: "🛟 완벽히 안전한", right: "🌋 목숨 건 스릴", anchors: [[5,"푹신한 침대 위 이불 속"],[25,"동네 자전거 도로"],[50,"스키장 중급 코스"],[75,"번지점프"],[95,"안전줄 없는 암벽등반"]] },
    { id: "rare", left: "🍃 사방에 흔한", right: "🦄 전설급 희귀템", anchors: [[5,"길가 아스팔트 돌멩이"],[25,"편의점 생수"],[50,"네잎클로버"],[75,"한정판 넘버링 피규어"],[95,"개기일식 속 별똥별"]] },
    { id: "funny", left: "😐 썰렁한 아재개그", right: "🤣 배꼽 빠지는 폭소", anchors: [[5,"왕이 넘어지면 킹콩"],[25,"어색한 분위기 농담"],[50,"친구와의 소소한 드립"],[75,"레전드 예능 명장면"],[95,"숨 못 쉴 만큼 웃긴 찐친 썰"]] },
    { id: "coffee", left: "💧 연한 보리차급", right: "☕ 심장 뛰는 고카페인", anchors: [[5,"디카페인 허브티"],[25,"연한 아메리카노"],[50,"카페라떼 투샷"],[75,"콜드브루 원액"],[95,"에스프레소 4샷+에너지드링크"]] },
    { id: "city", left: "🌾 한적한 시골 마을", right: "🏙️ 잠들지 않는 대도시", anchors: [[5,"논밭뿐인 외딴 마을"],[25,"바닷가 작은 어촌"],[50,"지방 소도시 역세권"],[75,"부산 해운대"],[95,"뉴욕 타임스스퀘어와 서울 강남"]] },
    { id: "hobby", left: "🪙 돈 안 드는 취미", right: "💸 지갑 털리는 취미", anchors: [[5,"동네 산책과 맨몸운동"],[25,"도서관 독서"],[50,"보드게임과 베이킹"],[75,"캠핑 풀장비와 골프"],[95,"슈퍼카·요트 수집"]] },
    { id: "music", left: "🌙 자장가 발라드", right: "🎸 심장 울리는 락·EDM", anchors: [[5,"빗소리 피아노 연주"],[25,"카페 어쿠스틱 기타"],[50,"드라이브 시티팝"],[75,"아이돌 댄스 타이틀곡"],[95,"페스티벌 헤비메탈·EDM 드랍"]] },
    { id: "memory", left: "💨 5초 만에 까먹는 일", right: "📸 평생 못 잊을 추억", anchors: [[5,"어제 점심 반찬 하나"],[25,"스쳐 지나간 광고 문구"],[50,"작년 생일 저녁 식사"],[75,"첫 해외여행 도착 순간"],[95,"결혼식과 인생 최고 합격 소식"]] },
    { id: "pet", left: "🪴 손 안 가는 반려", right: "🐕 24시간 관심 필요", anchors: [[5,"선인장 화분"],[25,"열대어 어항"],[50,"도도한 성묘 고양이"],[75,"산책 좋아하는 리트리버"],[95,"에너지 폭발 아기 비글"]] },
    { id: "dream", left: "📋 현실적인 목표", right: "🌌 몽상가적 판타지", anchors: [[5,"이번 주 책 한 권 읽기"],[25,"마라톤 10km 완주"],[50,"내 집 마련과 승진"],[75,"세계 일주 크루즈"],[95,"화성에 내 카페 차리기"]] },
    { id: "school", left: "🎨 자유로운 예체능", right: "📐 칼같은 이과 수식", anchors: [[5,"즉흥 추상화 그리기"],[25,"자유 주제 글쓰기"],[50,"역사 연표 외우기"],[75,"물리 역학 문제"],[95,"미적분 증명과 알고리즘 코딩"]] },
    { id: "weather", left: "🌧️ 우울한 궂은 날씨", right: "🌤️ 완벽한 나들이 날씨", anchors: [[5,"태풍 경보 폭우"],[25,"미세먼지 흐린 날"],[50,"구름 조금 낀 오후"],[75,"선선한 가을 맑은 하늘"],[95,"22도 맑고 바람 살랑이는 봄날"]] },
    { id: "food", left: "👶 초딩 입맛", right: "🍷 어른의 깊은 입맛", anchors: [[5,"소시지 케첩 볶음"],[25,"달콤한 치즈 피자"],[50,"김치찌개와 계란말이"],[75,"평양냉면과 홍어삼합"],[95,"에스프레소·숙성 위스키·성게알"]] },
    { id: "magic", left: "⚙️ 완전 현실 과학", right: "🪄 순수 판타지 마법", anchors: [[5,"지렛대의 원리"],[25,"전기차 배터리"],[50,"가상현실 VR 헤드셋"],[75,"투명 망토"],[95,"드래곤을 부르는 시간 정지 주문"]] },
    { id: "superpower", left: "🤷 소소한 초능력", right: "⚡ 세계관 최강 초능력", anchors: [[5,"항상 신호등 초록불"],[25,"모기에 절대 안 물림"],[50,"모든 외국어 즉시 통역"],[75,"순간이동"],[95,"시간을 자유롭게 되돌리기"]] },
    { id: "weekend", left: "🛋️ 아무것도 안 하기", right: "🏃 분 단위 갓생 스케줄", anchors: [[5,"하루 종일 이불 속 뒹굴기"],[25,"늦잠 후 배달음식"],[50,"오후 카페 들렀다 장보기"],[75,"등산 후 맛집 투어"],[95,"새벽 6시 러닝·공부·운동·모임 풀코스"]] },
    { id: "comfort", left: "🪑 허리 아픈 불편함", right: "🛋️ 천국 같은 편안함", anchors: [[5,"만원 지하철 서서 1시간"],[25,"딱딱한 나무 의자"],[50,"일반 영화관 좌석"],[75,"리클라이너 소파"],[95,"비즈니스석 풀플랫 침대"]] },
    { id: "drama", left: "🍵 잔잔한 일상물", right: "🔥 막장 도파민 폭발", anchors: [[5,"시골에서 밥 해먹는 힐링 예능"],[25,"캠퍼스 청춘 드라마"],[50,"수사물 형사 드라마"],[75,"재벌가 출생의 비밀"],[95,"김치 싸대기+기억상실+쌍둥이 복수"]] },
  ];

  // 시드 결정론 RNG (Mulberry32)
  function mulberry32(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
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

  function clampAngle(deg) {
    const n = Number(deg);
    if (!Number.isFinite(n)) return 90;
    return Math.max(0, Math.min(180, Math.round(n)));
  }

  // 판정: 4점(±5°), 3점(±13°), 2점(±23°), 0점(>23°)
  function scoreDial(targetAngle, guessAngle) {
    const diff = Math.abs(clampAngle(guessAngle) - clampAngle(targetAngle));
    if (diff <= 5) return { points: 4, diff, tier: "bullseye", label: "🎯 완벽 적중! (+4점)" };
    if (diff <= 13) return { points: 3, diff, tier: "close", label: "🔥 아주 가까워요! (+3점)" };
    if (diff <= 23) return { points: 2, diff, tier: "near", label: "👍 방향 적중! (+2점)" };
    return { points: 0, diff, tier: "miss", label: "💨 아쉽게 빗나갔어요 (0점)" };
  }

  function pickTargetAngle(rng) {
    // 양끝에서 최소 14° 여백을 두어 4/3/2 영역이 반원 안에 깔끔히 들어가게 함
    return Math.round(14 + rng() * 152);
  }

  function parseCustomCards(rawText) {
    const out = [];
    const lines = String(rawText || "").split(/\r?\n/);
    let idx = 1;
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split("|").map(s => s.trim()).filter(Boolean);
      if (parts.length < 2) continue;
      const left = parts[0].slice(0, 24);
      const right = parts[1].slice(0, 24);
      out.push({
        id: `custom_${idx++}`,
        left,
        right,
        anchors: [
          [10, `${left} 끝판왕`],
          [30, `${left} 쪽`],
          [50, "딱 중간 느낌"],
          [70, `${right} 쪽`],
          [90, `${right} 끝판왕`],
        ],
      });
      if (out.length >= 30) break;
    }
    return out;
  }

  function createGame(opts = {}) {
    const mode = opts.mode === "vs" ? "vs" : "coop"; // coop(협력 7라운드) | vs(팀전 10점 선취)
    const maxRounds = mode === "coop" ? (Number(opts.maxRounds) || 7) : 24;
    const winScore = mode === "vs" ? (Number(opts.winScore) || 10) : 999;
    const seed = opts.seed != null ? Number(opts.seed) : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    const rng = mulberry32(seed);
    const customList = Array.isArray(opts.customCards)
      ? opts.customCards.filter(c => c && c.left && c.right)
      : (typeof opts.customText === "string" ? parseCustomCards(opts.customText) : []);
    const deck = customList.length > 0
      ? [...shuffle(customList, rng), ...shuffle(CARDS, rng)]
      : shuffle(CARDS, rng);

    const st = {
      mode,
      seed,
      round: 1,
      maxRounds,
      winScore,
      activeTeam: "R", // coop 에서는 항상 'R', vs 에서는 R/B 교대
      scores: { R: 0, B: 0 },
      phase: "clue", // 'clue' | 'guess' | 'reveal' | 'over'
      deckIdx: 0,
      deck,
      card: deck[0],
      targetAngle: pickTargetAngle(rng),
      clue: "",
      clueBy: "",
      dialAngle: 90,
      lockedBy: "",
      sideBet: null, // vs 모드에서 상대팀의 'left' | 'right' 보너스 예측
      lastResult: null,
      history: [],
      winner: null, // 'R' | 'B' | 'COOP'
      _rngState: Math.floor(rng() * 0x7fffffff) + 1,
    };
    return st;
  }

  function nextRng(st) {
    st._rngState = (st._rngState + 0x9e3779b9) >>> 0;
    return mulberry32(st._rngState);
  }

  function submitClue(st, clueText, by = "초능력자") {
    if (!st || st.phase !== "clue") return { ok: false, err: "지금은 힌트를 입력할 차례가 아니에요." };
    const clean = String(clueText || "").trim().slice(0, 36);
    if (!clean) return { ok: false, err: "힌트 단어나 짧은 문구를 입력해 주세요!" };
    st.clue = clean;
    st.clueBy = String(by || "초능력자").slice(0, 14);
    st.dialAngle = 90;
    st.sideBet = null;
    st.phase = "guess";
    return { ok: true };
  }

  function setDial(st, angle) {
    if (!st || st.phase !== "guess") return { ok: false };
    st.dialAngle = clampAngle(angle);
    return { ok: true, dialAngle: st.dialAngle };
  }

  function setSideBet(st, side) {
    if (!st || st.mode !== "vs" || st.phase !== "guess") return { ok: false };
    if (side !== "left" && side !== "right" && side !== null) return { ok: false };
    st.sideBet = side;
    return { ok: true, sideBet: st.sideBet };
  }

  function lockGuess(st, by = "요원") {
    if (!st || st.phase !== "guess") return { ok: false, err: "지금은 다이얼을 확정할 차례가 아니에요." };
    const res = scoreDial(st.targetAngle, st.dialAngle);
    st.lockedBy = String(by || "요원").slice(0, 14);

    // 점수 반영
    st.scores[st.activeTeam] += res.points;

    // VS 모드 상대팀 좌/우 보너스 예측 (4점 완벽 적중이면 보너스 없음, 그 외 실제 목표 방향을 맞히면 +1)
    let sideBonusTeam = null;
    let sideBonusHit = false;
    if (st.mode === "vs" && st.sideBet) {
      const opp = st.activeTeam === "R" ? "B" : "R";
      if (res.points < 4 && st.targetAngle !== st.dialAngle) {
        const actualSide = st.targetAngle < st.dialAngle ? "left" : "right";
        if (actualSide === st.sideBet) {
          st.scores[opp] += 1;
          sideBonusTeam = opp;
          sideBonusHit = true;
        }
      }
    }

    const entry = {
      round: st.round,
      team: st.activeTeam,
      cardLeft: st.card.left,
      cardRight: st.card.right,
      clue: st.clue,
      clueBy: st.clueBy,
      targetAngle: st.targetAngle,
      dialAngle: st.dialAngle,
      points: res.points,
      diff: res.diff,
      tier: res.tier,
      label: res.label,
      sideBet: st.sideBet,
      sideBonusHit,
      sideBonusTeam,
    };
    st.lastResult = entry;
    st.history.push(entry);

    // 종료 체크
    if (st.mode === "coop" && st.round >= st.maxRounds) {
      st.phase = "over";
      st.winner = "COOP";
    } else if (st.mode === "vs" && (st.scores.R >= st.winScore || st.scores.B >= st.winScore || st.round >= st.maxRounds)) {
      st.phase = "over";
      st.winner = st.scores.R > st.scores.B ? "R" : st.scores.B > st.scores.R ? "B" : "DRAW";
    } else {
      st.phase = "reveal";
    }
    return { ok: true, result: entry };
  }

  function nextRound(st) {
    if (!st || st.phase !== "reveal") return { ok: false };
    const rng = nextRng(st);
    st.round += 1;
    if (st.mode === "vs") st.activeTeam = st.activeTeam === "R" ? "B" : "R";
    st.deckIdx += 1;
    if (st.deckIdx >= st.deck.length) {
      st.deck = shuffle(CARDS, rng);
      st.deckIdx = 0;
    }
    st.card = st.deck[st.deckIdx];
    st.targetAngle = pickTargetAngle(rng);
    st.clue = "";
    st.clueBy = "";
    st.dialAngle = 90;
    st.lockedBy = "";
    st.sideBet = null;
    st.lastResult = null;
    st.phase = "clue";
    return { ok: true };
  }

  // ★ TV 중계 / 요원 무누출 publicView:
  // reveal·over 가 아니고 role !== 'psychic' 이면 targetAngle = null!
  function publicView(st, opts = {}) {
    if (!st) return null;
    const role = opts.role || "operative"; // 'psychic' | 'operative' | 'tv'
    const canSeeTarget = (st.phase === "reveal" || st.phase === "over") || role === "psychic";
    return {
      mode: st.mode,
      round: st.round,
      maxRounds: st.maxRounds,
      winScore: st.winScore,
      activeTeam: st.activeTeam,
      scores: { R: st.scores.R, B: st.scores.B },
      phase: st.phase,
      card: { id: st.card.id, left: st.card.left, right: st.card.right },
      targetAngle: canSeeTarget ? st.targetAngle : null,
      clue: st.clue,
      clueBy: st.clueBy,
      dialAngle: st.dialAngle,
      lockedBy: st.lockedBy,
      sideBet: st.sideBet,
      lastResult: st.phase === "reveal" || st.phase === "over" ? st.lastResult : null,
      history: st.history.slice(-12),
      winner: st.winner,
    };
  }

  // AI 초능력자 힌트 생성 (앵커 중 targetAngle 에 가장 가까운 표현 선택 + 미세 뉘앙스 수식어)
  function aiClue(st) {
    if (!st || !st.card) return "중간쯤 느낌";
    const pct = (st.targetAngle / 180) * 100;
    const anchors = st.card.anchors || [];
    let best = anchors[0] || [50, "딱 중간"];
    let bestDist = Infinity;
    for (const a of anchors) {
      const d = Math.abs(a[0] - pct);
      if (d < bestDist) { bestDist = d; best = a; }
    }
    const delta = pct - best[0];
    if (Math.abs(delta) <= 7) return best[1];
    if (delta < -7) return `${best[1]}보다 살짝 왼쪽`;
    return `${best[1]}보다 살짝 오른쪽`;
  }

  // AI 요원 다이얼 예측 (초급/중급/고급 노이즈)
  function aiGuess(st, tier = "normal") {
    const rng = nextRng(st);
    const spread = tier === "hard" ? 9 : tier === "easy" ? 27 : 16;
    // 정규 근사 (두 균등난수 합)
    const offset = ((rng() + rng()) - 1) * spread;
    return clampAngle(st.targetAngle + offset);
  }

  function gradeForCoop(score, maxRounds = 7) {
    const ratio = score / Math.max(1, maxRounds * 4);
    if (ratio >= 0.8) return { grade: "S+", title: "🌌 완벽한 텔레파시 마스터!", desc: "마음이 완전히 통했어요!" };
    if (ratio >= 0.64) return { grade: "S", title: "⚡ 주파수 초동기화!", desc: "환상적인 호흡이에요!" };
    if (ratio >= 0.48) return { grade: "A", title: "🌊 찰떡 웨이브!", desc: "서로의 감각을 꽤 잘 읽네요!" };
    if (ratio >= 0.32) return { grade: "B", title: "📡 감 잡는 중!", desc: "한 판 더 하면 S등급 각!" };
    return { grade: "C", title: "📻 주파수 튜닝 필요!", desc: "서로 취향이 의외로 다르네요 😂" };
  }

  const api = {
    CARDS,
    parseCustomCards,
    clampAngle,
    scoreDial,
    createGame,
    submitClue,
    setDial,
    setSideBet,
    lockGuess,
    nextRound,
    publicView,
    aiClue,
    aiGuess,
    gradeForCoop,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WavelengthCore = api;
})(typeof window !== "undefined" ? window : globalThis);
