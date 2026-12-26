/* 베니 라이어 (game/liar/core.js) — 결정적 Node·브라우저 공용 엔진
   · 8개 주제 × 14단어 = 112개 제시어 DB + AI 힌트/투표/추리
   · 정통(normal) / 바보(fool) 모드, 3~8명, 1~2라운드 한 줄 힌트
   · publicView(st, viewerIdx): TV 중계(-1)에는 경기 중 secretWord·foolWord·liarIdx 절대 미노출
   · coachAdvice(pubView): 공개 정보만으로 의심 후보와 근거를 분석 (비밀 정보 참조 불가) */
(function (root) {
  "use strict";

  const TOPICS = [
    {
      id: "food",
      name: "음식",
      emoji: "🍽️",
      liarHints: ["따뜻할 때 맛있어요", "식당에서 자주 보여요", "생각보다 호불호가 있어요", "가끔 야식으로 떠올라요", "냄새가 꽤 강한 편이에요", "한국인이 많이 찾아요"],
      words: [
        { w: "김치찌개", h: ["빨갛고 뜨거워요", "밥 한 공기 뚝딱", "집밥 대표 메뉴"] },
        { w: "비빔밥", h: ["여러 재료를 섞어요", "고추장이 잘 어울려요", "돌솥으로도 나와요"] },
        { w: "떡볶이", h: ["쫄깃하고 매콤해요", "학교 앞 간식 느낌", "어묵 국물이 짝꿍"] },
        { w: "삼겹살", h: ["불판에 구워 먹어요", "쌈 채소랑 같이 먹어요", "회식 단골 메뉴"] },
        { w: "라면", h: ["3~4분이면 완성", "늦은 밤 유혹", "계란 하나 넣으면 좋아요"] },
        { w: "초밥", h: ["한입 크기예요", "와사비와 간장 조합", "신선함이 생명"] },
        { w: "피자", h: ["조각으로 나눠 먹어요", "치즈가 쭉 늘어나요", "배달 박스하면 떠올라요"] },
        { w: "치킨", h: ["바삭한 튀김옷", "무랑 같이 와요", "스포츠 경기 볼 때 최고"] },
        { w: "짜장면", h: ["검은 소스에 비벼요", "단무지랑 잘 어울려요", "이사 날 생각나는 메뉴"] },
        { w: "냉면", h: ["살얼음이 동동 떠요", "식초와 겨자를 살짝", "더운 날 찾기 좋아요"] },
        { w: "햄버거", h: ["빵 사이에 패티", "감자튀김과 세트", "손으로 잡고 먹어요"] },
        { w: "칼국수", h: ["넓은 면발이 특징", "뜨끈한 국물 요리", "비 오는 날 당겨요"] },
        { w: "붕어빵", h: ["겨울 길거리 간식", "속에 팥이나 슈크림", "꼬리부터 먹을까 머리부터"] },
        { w: "아이스크림", h: ["차갑고 달콤해요", "녹기 전에 먹어야 해요", "콘이나 컵으로 골라요"] },
      ],
    },
    {
      id: "animal",
      name: "동물",
      emoji: "🐾",
      liarHints: ["크기가 제각각이에요", "텔레비전에 자주 나와요", "눈빛이 꽤 인상적이에요", "은근히 빠른 편이에요", "동물원이나 자연에서 봐요", "생각보다 똑똑해요"],
      words: [
        { w: "고양이", h: ["높은 곳을 좋아해요", "골골 소리를 내요", "도도하지만 매력 있어요"] },
        { w: "강아지", h: ["산책을 정말 좋아해요", "꼬리로 기분을 말해요", "주인을 반겨 줘요"] },
        { w: "호랑이", h: ["줄무늬가 멋져요", "옛날이야기에 자주 나와요", "강한 포식자예요"] },
        { w: "기린", h: ["목이 유독 길어요", "높은 나뭇잎을 먹어요", "점박이 무늬가 있어요"] },
        { w: "펭귄", h: ["날개는 있지만 못 날아요", "뒤뚱뒤뚱 걸어요", "추운 바다에 살아요"] },
        { w: "돌고래", h: ["점프를 잘해요", "무리 지어 헤엄쳐요", "지능이 높다고 유명해요"] },
        { w: "코끼리", h: ["긴 코로 물건을 잡아요", "귀가 무척 커요", "육지에서 가장 덩치가 커요"] },
        { w: "토끼", h: ["귀가 길쭉해요", "깡충깡충 뛰어요", "당근을 좋아한다는 이미지"] },
        { w: "판다", h: ["흑백 털색이 귀여워요", "대나무를 많이 먹어요", "느긋하게 쉬는 모습이 유명"] },
        { w: "독수리", h: ["시력이 엄청 좋아요", "하늘 높이 날아다녀요", "강한 발톱을 가졌어요"] },
        { w: "거북이", h: ["단단한 등껍질", "서두르지 않고 느려요", "오래 사는 동물로 유명"] },
        { w: "하마", h: ["입이 엄청 크게 벌어져요", "물속에서 시간을 많이 보내요", "묵직한 몸집이에요"] },
        { w: "카멜레온", h: ["몸 색을 바꿀 수 있어요", "긴 혀로 사냥해요", "눈이 따로 움직여요"] },
        { w: "부엉이", h: ["밤에 주로 활동해요", "동그란 큰 눈", "고개가 많이 돌아가요"] },
      ],
    },
    {
      id: "job",
      name: "직업",
      emoji: "💼",
      liarHints: ["유니폼이 떠오르기도 해요", "체력이 꽤 필요해요", "책임감이 큰 일이에요", "사람을 많이 만나요", "전문 지식이 중요해요", "자격증이 도움 돼요"],
      words: [
        { w: "소방관", h: ["붉은 차를 타고 출동", "위험한 현장에 먼저 가요", "안전 장비가 무거워요"] },
        { w: "요리사", h: ["주방에서 일해요", "칼질 솜씨가 중요해요", "맛으로 평가받아요"] },
        { w: "의사", h: ["진료실에서 만나요", "하얀 가운이 상징", "아픈 곳을 살펴봐요"] },
        { w: "선생님", h: ["칠판 앞에 서요", "가르치고 지도해요", "방학이 반가워요"] },
        { w: "경찰관", h: ["치안을 지켜요", "순찰을 돌아요", "신고를 받고 출동해요"] },
        { w: "파일럿", h: ["조종석에 앉아요", "긴 비행을 책임져요", "관제탑과 교신해요"] },
        { w: "변호사", h: ["법정을 자주 가요", "논리로 설득해요", "사건 기록을 꼼꼼히 봐요"] },
        { w: "개발자", h: ["모니터를 오래 봐요", "버그를 잡는 게 일상", "키보드 소리가 쉴 새 없어요"] },
        { w: "디자이너", h: ["색감과 배치를 고민해요", "시안 수정이 잦아요", "눈에 보이는 결과를 만들어요"] },
        { w: "사진작가", h: ["빛과 구도를 찾아요", "순간을 포착해요", "렌즈 장비가 많아요"] },
        { w: "가수", h: ["무대 위에서 주목받아요", "마이크가 필수예요", "목 관리가 중요해요"] },
        { w: "건축가", h: ["도면과 모형을 만들어요", "공간 동선을 설계해요", "건물의 뼈대를 구상해요"] },
        { w: "우주비행사", h: ["무중력을 경험해요", "특수복을 입어요", "훈련 강도가 아주 높아요"] },
        { w: "barista", wDisplay: "바리스타", h: ["향긋한 냄새 속에서 일해요", "원두와 온도를 조절해요", "라테 아트도 그려요"] },
      ],
    },
    {
      id: "place",
      name: "장소",
      emoji: "📍",
      liarHints: ["주말에 사람이 많아요", "사진 찍기 괜찮아요", "계절마다 느낌이 달라요", "친구랑 가기 좋아요", "생각보다 오래 머물게 돼요", "입구에서 줄 설 때도 있어요"],
      words: [
        { w: "놀이공원", h: ["비명 소리가 들려요", "자유이용권을 끊어요", "야간 퍼레이드가 볼만해요"] },
        { w: "도서관", h: ["조용히 있어야 해요", "책 냄새가 가득해요", "자리 잡기가 치열해요"] },
        { w: "공항", h: ["여권을 챙겨야 해요", "전광판에 도시 이름이 떠요", "설레는 출발점이에요"] },
        { w: "영화관", h: ["어두운 공간에 앉아요", "팝콘 냄새가 나요", "큰 화면으로 몰입해요"] },
        { w: "해수욕장", h: ["모래가 신발에 들어가요", "여름에 북적여요", "파도 소리가 들려요"] },
        { w: "병원", h: ["대기 번호를 불러요", "접수부터 해야 해요", "소독약 냄새가 나요"] },
        { w: "마트", h: ["카트를 밀고 다녀요", "시식 코너가 반가워요", "계획보다 더 사게 돼요"] },
        { w: "카페", h: ["음료와 대화를 즐겨요", "노트북 펴는 사람도 많아요", "원두 향이 좋아요"] },
        { w: "지하철역", h: ["환승 통로가 길 때도 있어요", "카드를 찍고 들어가요", "출퇴근 시간에 붐벼요"] },
        { w: "캠핑장", h: ["밤하늘 별이 잘 보여요", "장비를 챙겨 가야 해요", "불멍하기 좋아요"] },
        { w: "박물관", h: ["오래된 유물을 봐요", "눈으로만 감상해요", "설명을 읽으면 재밌어요"] },
        { w: "스키장", h: ["리프트를 타고 올라가요", "겨울에 제일 핫해요", "두꺼운 옷이 필수예요"] },
        { w: "노래방", h: ["리모컨으로 예약해요", "목소리를 크게 내요", "시간 추가를 자주 해요"] },
        { w: "야구장", h: ["응원가가 울려 퍼져요", "치킨 먹기 좋아요", "이닝마다 분위기가 바뀌어요"] },
      ],
    },
    {
      id: "sport",
      name: "스포츠",
      emoji: "🏆",
      liarHints: ["땀이 꽤 많이 나요", "규칙을 알면 훨씬 재밌어요", "호흡이 정말 중요해요", "연습량이 실력으로 나와요", "응원하는 맛이 있어요", "체력 소모가 큰 편이에요"],
      words: [
        { w: "축구", h: ["발로 패스하고 슛해요", "오프사이드 규칙이 있어요", "골망이 흔들릴 때 짜릿해요"] },
        { w: "농구", h: ["높은 링에 넣어야 해요", "드리블 소리가 리드미컬해요", "역전이 자주 나와요"] },
        { w: "야구", h: ["방망이로 공을 쳐요", "베이스를 돌아야 해요", "투수 싸움이 흥미로워요"] },
        { w: "테니스", h: ["라켓과 네트를 써요", "듀스 접전이 쫄깃해요", "코트 바닥 종류가 여러 개"] },
        { w: "배구", h: ["공이 땅에 닿으면 안 돼요", "스파이크가 시원해요", "세터 역할이 중요해요"] },
        { w: "수영", h: ["물속에서 기록을 겨뤄요", "숨 고르기가 핵심이에요", "관절 부담이 적은 운동"] },
        { w: "볼링", h: ["핀을 다 쓰러뜨려요", "스핀을 주면 잘 맞아요", "레인 위에서 굴려요"] },
        { w: "골프", h: ["넓은 잔디에서 쳐요", "타수가 적을수록 좋아요", "클럽을 상황에 맞게 골라요"] },
        { w: "탁구", h: ["작은 공이 엄청 빨라요", "반사신경이 생명이에요", "실내에서 즐기기 좋아요"] },
        { w: "배드민턴", h: ["깃털 달린 걸 쳐요", "바람 없는 날이 좋아요", "동네 공원에서도 많이 해요"] },
        { w: "마라톤", h: ["끝까지 페이스를 지켜요", "오래 달리는 인내 싸움", "완주 자체가 큰 성취예요"] },
        { w: "태권도", h: ["발차기 기술이 화려해요", "도복과 띠가 있어요", "예절을 강조해요"] },
        { w: "양궁", h: ["흔들림 없는 집중력이 필수", "10점 과녁을 노려요", "숨을 멈추고 쏴요"] },
        { w: "스케이트", h: ["얼음 위를 미끄러져요", "균형 감각이 중요해요", "날이 달린 신발을 신어요"] },
      ],
    },
    {
      id: "media",
      name: "영화·장르",
      emoji: "🎬",
      liarHints: ["몰입하면 시간이 빨라요", "음악이 분위기를 살려요", "결말이 오래 기억에 남아요", "취향을 꽤 타는 편이에요", "주인공 매력이 중요해요", "명장면 하나씩은 있어요"],
      words: [
        { w: "공포영화", h: ["소리를 줄이고 보기도 해요", "갑자기 튀어나올 때 놀라요", "밤에 혼자 보기 무서워요"] },
        { w: "액션영화", h: ["추격 장면이 박진감 넘쳐요", "큰 화면에서 볼 맛 나요", "몸을 아끼지 않는 연기"] },
        { w: "추리소설", h: ["단서를 하나씩 맞춰 봐요", "반전 결말이 매력이에요", "범인이 누굴까 고민해요"] },
        { w: "애니메이션", h: ["상상력이 자유로워요", "어른도 울고 웃어요", "성우 연기가 생생해요"] },
        { w: "다큐멘터리", h: ["실제 기록을 담아요", "차분한 내레이션", "보고 나면 시야가 넓어져요"] },
        { w: "로맨스", h: ["두 사람 감정선이 중심", "설레는 대사가 많아요", "엇갈릴 때 애가 타요"] },
        { w: "SF영화", h: ["미래나 우주가 자주 배경", "과학 상상력이 돋보여요", "시각효과가 화려해요"] },
        { w: "코미디", h: ["웃음 타이밍이 중요해요", "가볍게 기분 전환하기 좋아요", "엉뚱한 상황이 이어져요"] },
        { w: "뮤지컬", h: ["대사 사이에 노래가 나와요", "무대 에너지가 엄청나요", "라이브 가창력이 핵심"] },
        { w: "판타지", h: ["마법이나 이세계가 나와요", "세계관 설정이 방대해요", "모험을 떠나는 이야기"] },
        { w: "예능", h: ["웃긴 자막이 재미를 더해줘요", "출연진 케미가 좋아요", "밥 먹으며 보기 딱이에요"] },
        { w: "뉴스", h: ["오늘의 소식을 빠르게 전해요", "앵커가 차분히 진행해요", "팩트 전달이 핵심이에요"] },
        { w: "웹툰", h: ["세로로 스크롤해서 봐요", "다음 화 기다리기 힘들어요", "스마트폰으로 틈틈이 봐요"] },
        { w: "오디션", h: ["긴장감 넘치는 무대 평가", "투표로 결과가 갈려요", "숨은 실력자가 떠요"] },
      ],
    },
    {
      id: "object",
      name: "일상 물건",
      emoji: "🧰",
      liarHints: ["없으면 꽤 불편해져요", "집이나 가방에 하나쯤 있어요", "은근히 잃어버리기 쉬워요", "매일 보게 되는 물건이에요", "종류와 디자인이 다양해요", "살 때 가성비를 따지게 돼요"],
      words: [
        { w: "우산", h: ["비 오는 날 꼭 찾아요", "지하철에 자주 두고 내려요", "펼치고 접는 게 번거로워요"] },
        { w: "스마트폰", h: ["손에서 잘 안 떨어져요", "배터리 잔량을 계속 봐요", "알람부터 결제까지 다 해요"] },
        { w: "칫솔", h: ["하루 두세 번 써요", "너무 오래 쓰면 갈아야 해요", "화장실 컵에 꽂혀 있어요"] },
        { w: "지갑", h: ["카드를 여러 장 챙겨요", "잃어버리면 멘붕 와요", "주머니나 가방 필수품"] },
        { w: "충전기", h: ["여행 갈 때 꼭 확인해요", "선이 엉킬 때가 많아요", "빌려 달라는 말 자주 들어요"] },
        { w: "안경", h: ["김이 서릴 때 불편해요", "없으면 앞이 흐릿해요", "자주 닦아 줘야 해요"] },
        { w: "에어컨", h: ["여름의 구원자예요", "리모컨이 어디 갔나 찾아요", "전기세 걱정을 부르기도"] },
        { w: "청소기", h: ["먼지를 쭉 빨아들여요", "소리가 꽤 큰 편이에요", "주말 집안일 단골"] },
        { w: "이어폰", h: ["출퇴근길 필수템이에요", "한쪽만 잃어버리기도 해요", "나만의 세상을 만들어 줘요"] },
        { w: "드라이기", h: ["샤워 후 바로 찾아요", "바람 세기와 온도를 조절해요", "아침에 급할 때 써요"] },
        { w: "거울", h: ["외출 전에 꼭 한 번 봐요", "깨지면 찜찜하다는 말", "빛을 반사해요"] },
        { w: "알람시계", h: ["아침마다 미운 존재", "5분만 더를 부르는 물건", "소리나 진동으로 깨워요"] },
        { w: "텀블러", h: ["음료 온도를 오래 지켜요", "뚜껑을 꼼꼼히 씻어야 해요", "환경 생각하면 좋아요"] },
        { w: "가위", h: ["포장 뜯을 때 편해요", "날카로워서 조심해야 해요", "두 날을 교차해 잘라요"] },
      ],
    },
    {
      id: "country",
      name: "나라·도시",
      emoji: "🌍",
      liarHints: ["여행지로 자주 언급돼요", "고유한 음식이 유명해요", "사진만 봐도 분위기 달라요", "비행기 타면 가고 싶어져요", "거리 풍경이 인상적이에요", "기념품 사 올 게 많아요"],
      words: [
        { w: "서울", h: ["강이 도시 가운데를 흘러요", "궁궐과 빌딩이 공존해요", "밤에도 불빛이 화려해요"] },
        { w: "부산", h: ["바다와 야경이 멋져요", "사투리가 정겹고 매력적", "해산물 먹으러 많이 가요"] },
        { w: "제주도", h: ["바람과 돌이 많아요", "귤이 대표 특산물이에요", "렌터카로 돌기 좋아요"] },
        { w: "도쿄", h: ["편의점과 골목 문화", "지하철 노선이 복잡해요", "가까운 해외여행 1순위"] },
        { w: "파리", h: ["철탑 야경이 로맨틱해요", "미술관과 카페 거리", "빵 냄새가 좋을 것 같아요"] },
        { w: "뉴욕", h: ["자유의 상징이 떠올라요", "높은 빌딩 숲이 끝없어요", "잠들지 않는 도시예요"] },
        { w: "런던", h: ["빨간 2층 버스가 다녀요", "비가 자주 오는 이미지", "시계탑이 유명해요"] },
        { w: "로마", h: ["고대 유적이 도시 곳곳에", "젤라토랑 파스타가 유명", "걸어 다니는 박물관 같아요"] },
        { w: "스위스", h: ["하얀 설산과 호수 풍경", "기차 여행이 환상적이에요", "물가가 꽤 높은 편이에요"] },
        { w: "이집트", h: ["사막 위 거대한 건축물", "오랜 문명이 남아 있어요", "낙타와 강이 떠올라요"] },
        { w: "호주", h: ["남반구에 있는 넓은 나라", "독특한 야생동물이 많아요", "자연 스케일이 커요"] },
        { w: "베트남", h: ["따뜻한 국수와 커피", "오토바이가 거리에 가득", "가성비 여행지로 인기예요"] },
        { w: "태국", h: ["야시장과 열대 과일", "마사지로 피로를 풀어요", "화려한 사원이 많아요"] },
        { w: "하와이", h: ["휴양지 신혼여행 단골", "서핑하기 좋은 파도", "꽃 목걸이 환영 인사"] },
      ],
    },
  ];

  // 단어 표시명 정규화
  for (const t of TOPICS) {
    for (const item of t.words) {
      if (item.wDisplay) { item.w = item.wDisplay; delete item.wDisplay; }
    }
  }

  // 스파이폴 모드 전용: 16개 장소 × 7개 고유 직업 + 장소별 힌트
  const SPYFALL_SPY_HINTS = [
    "오늘따라 유난히 바쁜 분위기네요",
    "생각보다 여기 자주 오게 되는 편이에요",
    "주변 사람들 복장이 제각각인 것 같아요",
    "여기서 일하거나 머무르면 시간 금방 가요",
    "규칙을 잘 지켜야 편하게 지낼 수 있어요",
    "가끔 예상 못 한 일이 벌어지기도 해요",
  ];
  const SPYFALL_LOCATIONS = [
    { name: "국제공항", jobs: ["파일럿", "승무원", "보안검색요원", "면세점 직원", "출국 승객", "관제사", "수하물 담당"], hints: ["여권과 탑승권을 꼭 확인해요", "안내 방송이 수시로 나와요", "설레는 표정으로 줄을 서 있어요", "전광판 시간이 아주 중요해요"] },
    { name: "종합병원", jobs: ["외과의사", "간호사", "환자", "약사", "응급구조사", "접수 직원", "면회객"], hints: ["조용하고 청결을 유지해야 해요", "대기 번호가 전광판에 떠요", "하얀 가운이나 유니폼이 많아요", "특유의 소독 냄새가 나요"] },
    { name: "고등학교", jobs: ["담임선생님", "학생회장", "급식 영양사", "보건선생님", "전학생", "교장선생님", "체육선생님"], hints: ["종소리에 맞춰 움직여요", "점심시간이 제일 활기차요", "시험 기간엔 분위기가 팽팽해요", "복도에 게시판이 쭉 붙어 있어요"] },
    { name: "영화관", jobs: ["영사기사", "매표소 직원", "관객", "청소 스태프", "매점 직원", "영화 평론가", "지배인"], hints: ["시작하면 불이 꺼져요", "고소한 버터 냄새가 퍼져요", "휴대폰을 무음으로 바꿔야 해요", "좌석 번호를 보고 찾아 앉아요"] },
    { name: "놀이공원", jobs: ["어트랙션 직원", "퍼레이드 배우", "방문객", "안전요원", "기념품점 점원", "사진기사", "매표원"], hints: ["신나는 음악과 환호성이 들려요", "주말엔 줄이 엄청 길어요", "머리띠를 쓴 사람들이 많아요", "밤이 되면 조명이 화려해져요"] },
    { name: "크루즈 여객선", jobs: ["선장", "항해사", "뷔페 셰프", "승객", "선상 가수", "기관사", "객실 매니저"], hints: ["사방이 탁 트인 수평선이에요", "며칠 동안 여기서 먹고 자요", "갑판 위로 나가면 바람이 세요", "구명조끼 위치를 미리 확인해요"] },
    { name: "우주정거장", jobs: ["사령관", "우주비행사", "과학 연구원", "엔지니어", "통신 담당", "우주 관광객", "의료 담당"], hints: ["물건이 둥둥 떠다녀요", "창밖으로 지구가 보여요", "식사가 특수 포장돼 있어요", "산소와 기압 체크가 필수예요"] },
    { name: "해적선", jobs: ["해적 선장", "항해사", "대포수", "감시병", "요리사", "포로", "보물 관리인"], hints: ["깃발이 바람에 펄럭여요", "지도와 나침반을 자주 봐요", "나무 바닥이 삐걱거려요", "보물 이야기가 끊이지 않아요"] },
    { name: "고급 레스토랑", jobs: ["총괄 셰프", "소믈리에", "웨이터", "VIP 손님", "음식 평론가", "파티시에", "지배인"], hints: ["예약 없이는 들어오기 힘들어요", "은은한 조명과 클래식 음악", "코스가 차례로 나와요", "테이블 매너에 신경 써요"] },
    { name: "시중 은행", jobs: ["지점장", "창구 직원", "청원경찰", "VIP 고객", "대출 심사역", "현금수송원", "신입 행원"], hints: ["번호표를 뽑고 기다려요", "보안 카메라가 곳곳에 있어요", "신분증을 꼭 챙겨야 해요", "오후 4시 전에 와야 해요"] },
    { name: "방송국", jobs: ["메인 PD", "아나운서", "카메라 감독", "출연 연예인", "방송 작가", "음향 감독", "메이크업 아티스트"], hints: ["빨간 'ON AIR' 불이 켜져요", "조명과 장비가 가득해요", "큐 사인에 맞춰 진행해요", "대본 수정이 수시로 일어나요"] },
    { name: "경찰서", jobs: ["강력계 형사", "서장", "과학수사대", "신고자", "순찰 경찰", "교통 경찰", "변호사"], hints: ["긴급 출동 대기가 잦아요", "사건 기록과 증거를 다뤄요", "24시간 불이 꺼지지 않아요", "무전기 소리가 종종 들려요"] },
    { name: "특급 호텔", jobs: ["총지배인", "벨보이", "프런트 직원", "투숙객", "하우스키퍼", "컨시어지", "조식 셰프"], hints: ["카드키로 엘리베이터를 타요", "체크인과 체크아웃 시간이 있어요", "로비에서 은은한 향기가 나요", "아침 식사가 인기예요"] },
    { name: "겨울 스키장", jobs: ["스키 강사", "패트롤 구조대", "리프트 요원", "보더", "장비 렌탈 직원", "초보 스키어", "매점 직원"], hints: ["고글과 장갑이 필수예요", "높은 곳으로 줄 서서 올라가요", "넘어져도 하얗게 푹신해요", "뜨끈한 어묵이 최고예요"] },
    { name: "여름 해수욕장", jobs: ["인명구조원", "서핑 강사", "피서객", "튜브 대여원", "비치발리볼 선수", "푸드트럭 사장", "사진작가"], hints: ["선크림을 수시로 덧발라요", "파도 소리가 계속 들려요", "발바닥에 모래가 묻어요", "파라솔이 줄지어 서 있어요"] },
    { name: "대형 백화점", jobs: ["매장 매니저", "VIP 고객", "보안요원", "안내 데스크", "식품관 직원", "주차 안내원", "쇼퍼"], hints: ["층마다 분위기가 확 달라요", "세일 기간엔 발 디딜 틈 없어요", "지하에서 맛있는 냄새가 나요", "에스컬레이터로 오르내려요"] },
  ];

  function hash32(seed) {
    let h = 2166136261 >>> 0;
    const s = String(seed ?? "liar");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function makeRng(seed) {
    let x = hash32(seed) || 0x12345678;
    return () => {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17; x >>>= 0;
      x ^= x << 5; x >>>= 0;
      return (x >>> 0) / 4294967296;
    };
  }

  function findTopic(id) {
    return TOPICS.find(t => t.id === id) || null;
  }

  function pickGuessChoices(topic, secretWord, rng) {
    const pool = topic.words.map(x => x.w).filter(w => w !== secretWord);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picks = [secretWord, ...pool.slice(0, Math.min(11, pool.length))];
    for (let i = picks.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    return picks;
  }

  function createGame(cfg = {}) {
    const rng = makeRng(cfg.seed != null ? cfg.seed : Date.now());
    const rawPlayers = Array.isArray(cfg.players) ? cfg.players : [];
    const players = rawPlayers.map((p, i) => ({
      idx: i,
      id: p.id != null ? String(p.id) : `p${i}`,
      name: String(p.name || `플레이어 ${i + 1}`).slice(0, 14),
      kind: p.kind === "ai" ? "ai" : "human",
      tier: p.tier || "normal",
      score: Number(p.score) || 0,
    }));
    if (players.length < 3) throw new Error("베니 라이어는 최소 3명이 필요해요");

    const mode = cfg.mode === "fool" ? "fool" : cfg.mode === "spyfall" ? "spyfall" : "normal";
    const rounds = cfg.rounds === 2 ? 2 : 1;
    const liarIdx = Math.floor(rng() * players.length);
    const firstTurn = Math.floor(rng() * players.length);
    const ready = players.map(p => p.kind === "ai");

    if (mode === "spyfall") {
      const loc = SPYFALL_LOCATIONS[Math.floor(rng() * SPYFALL_LOCATIONS.length)];
      const jobPool = loc.jobs.slice();
      for (let i = jobPool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [jobPool[i], jobPool[j]] = [jobPool[j], jobPool[i]];
      }
      const jobs = {};
      let ji = 0;
      for (let i = 0; i < players.length; i++) {
        jobs[i] = i === liarIdx ? null : jobPool[ji++ % jobPool.length];
      }
      const otherLocs = SPYFALL_LOCATIONS.map(l => l.name).filter(n => n !== loc.name);
      for (let i = otherLocs.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [otherLocs[i], otherLocs[j]] = [otherLocs[j], otherLocs[i]];
      }
      const choices = [loc.name, ...otherLocs.slice(0, 11)];
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      return {
        seed: cfg.seed != null ? cfg.seed : 1,
        mode,
        rounds,
        topicId: "spyfall",
        topicName: "스파이폴 (장소+직업)",
        topicEmoji: "🧳",
        secretWord: loc.name,
        secretHints: loc.hints.slice(),
        foolWord: null,
        foolHints: [],
        jobs,
        liarIdx,
        guessChoices: choices,
        players,
        phase: ready.every(Boolean) ? "clue" : "reveal",
        ready,
        roundNum: 1,
        turnOffset: 0,
        firstTurn,
        clues: [],
        votes: {},
        accusedIdx: null,
        voteTally: {},
        liarGuess: null,
        winner: null,
        winReason: "",
        roundScores: players.map(() => 0),
      };
    }

    const topic = findTopic(cfg.topicId) || TOPICS[Math.floor(rng() * TOPICS.length)];
    const wIdx = Math.floor(rng() * topic.words.length);
    const wordObj = topic.words[wIdx];
    let fIdx = Math.floor(rng() * (topic.words.length - 1));
    if (fIdx >= wIdx) fIdx++;
    const foolObj = topic.words[fIdx];

    return {
      seed: cfg.seed != null ? cfg.seed : 1,
      mode,
      rounds,
      topicId: topic.id,
      topicName: topic.name,
      topicEmoji: topic.emoji,
      secretWord: wordObj.w,
      secretHints: wordObj.h.slice(),
      foolWord: foolObj.w,
      foolHints: foolObj.h.slice(),
      jobs: null,
      liarIdx,
      guessChoices: pickGuessChoices(topic, wordObj.w, rng),
      players,
      phase: ready.every(Boolean) ? "clue" : "reveal", // reveal | clue | vote | guess | result
      ready,
      roundNum: 1,
      turnOffset: 0,
      firstTurn,
      clues: [], // [{ playerIdx, round, text }]
      votes: {}, // { voterIdx: targetIdx }
      accusedIdx: null,
      voteTally: {},
      liarGuess: null,
      winner: null, // "citizens" | "liar"
      winReason: "",
      roundScores: players.map(() => 0),
    };
  }

  function currentTurnIdx(st) {
    if (st.phase !== "clue") return -1;
    return (st.firstTurn + st.turnOffset) % st.players.length;
  }

  function markReady(st, idx) {
    if (st.phase !== "reveal") return false;
    if (!Number.isInteger(idx) || idx < 0 || idx >= st.players.length) return false;
    st.ready[idx] = true;
    if (st.ready.every(Boolean)) {
      st.phase = "clue";
      st.turnOffset = 0;
      st.roundNum = 1;
    }
    return true;
  }

  function submitClue(st, idx, text) {
    if (st.phase !== "clue") return false;
    if (currentTurnIdx(st) !== idx) return false;
    const clean = String(text || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 32);
    if (!clean) return false;
    st.clues.push({ playerIdx: idx, round: st.roundNum, text: clean });
    st.turnOffset++;
    const n = st.players.length;
    if (st.turnOffset >= n) {
      if (st.roundNum < st.rounds) {
        st.roundNum++;
        st.turnOffset = 0;
      } else {
        st.phase = "vote";
      }
    }
    return true;
  }

  function finalizeVotes(st) {
    const tally = {};
    for (const [, target] of Object.entries(st.votes)) {
      tally[target] = (tally[target] || 0) + 1;
    }
    st.voteTally = tally;
    let maxV = 0;
    let leaders = [];
    for (const [k, v] of Object.entries(tally)) {
      const idx = Number(k);
      if (v > maxV) { maxV = v; leaders = [idx]; }
      else if (v === maxV) leaders.push(idx);
    }
    if (leaders.length !== 1) {
      // 동률이면 라이어 생존 승
      st.accusedIdx = null;
      finishGame(st, "liar", "투표가 동률이 되어 라이어가 빠져나갔어요!");
      return;
    }
    st.accusedIdx = leaders[0];
    if (st.accusedIdx !== st.liarIdx) {
      finishGame(st, "liar", `${st.players[st.accusedIdx].name} 님이 지목됐지만 라이어가 아니었어요!`);
      return;
    }
    if (st.mode === "fool") {
      finishGame(st, "citizens", `바보 모드! ${st.players[st.liarIdx].name} 님(다른 단어: ${st.foolWord})을 정확히 찾아냈어요!`);
      return;
    }
    st.phase = "guess";
  }

  function submitVote(st, voterIdx, targetIdx) {
    if (st.phase !== "vote") return false;
    if (!Number.isInteger(voterIdx) || !Number.isInteger(targetIdx)) return false;
    if (voterIdx < 0 || voterIdx >= st.players.length) return false;
    if (targetIdx < 0 || targetIdx >= st.players.length) return false;
    if (voterIdx === targetIdx) return false;
    st.votes[voterIdx] = targetIdx;
    if (Object.keys(st.votes).length >= st.players.length) {
      finalizeVotes(st);
    }
    return true;
  }

  function submitLiarGuess(st, idx, word) {
    if (st.phase !== "guess") return false;
    if (idx !== st.liarIdx) return false;
    const clean = String(word || "").trim();
    if (!clean) return false;
    st.liarGuess = clean;
    if (clean === st.secretWord) {
      finishGame(st, "liar", `라이어가 정체가 들켰지만 제시어 '${st.secretWord}'을(를) 맞혀 역전승했어요!`);
    } else {
      finishGame(st, "citizens", `라이어가 '${clean}'(으)로 빗맞혀 시민들이 승리했어요!`);
    }
    return true;
  }

  // 스파이폴 전용: 스파이가 힌트/투표 중 장소를 확신하면 즉시 지목해 승부 결정!
  function submitEarlySpyGuess(st, idx, locationName) {
    if (!st || st.mode !== "spyfall") return false;
    if (st.phase !== "clue" && st.phase !== "vote") return false;
    if (idx !== st.liarIdx) return false;
    const clean = String(locationName || "").trim();
    if (!SPYFALL_LOCATIONS.some(l => l.name === clean)) return false;
    st.liarGuess = clean;
    if (clean === st.secretWord) {
      finishGame(st, "liar", `⚡ 스파이가 비밀 장소 '${st.secretWord}'을(를) 즉시 간파해 대역전승했어요!`);
    } else {
      finishGame(st, "citizens", `⚡ 스파이의 즉시 장소 지목('${clean}')이 빗나가 시민들이 승리했어요!`);
    }
    return true;
  }

  function finishGame(st, winner, reason) {
    st.phase = "result";
    st.winner = winner;
    st.winReason = reason;
    st.roundScores = st.players.map((_, i) => {
      if (winner === "citizens") return i === st.liarIdx ? 0 : 2;
      return i === st.liarIdx ? 3 : 0;
    });
    for (let i = 0; i < st.players.length; i++) {
      st.players[i].score += st.roundScores[i];
    }
  }

  // 철저한 비밀 마스킹 뷰 — TV 중계(viewerIdx < 0)는 경기 중 secretWord/foolWord/liarIdx 절대 미노출
  function publicView(st, viewerIdx) {
    const isResult = st.phase === "result";
    const isViewer = viewerIdx >= 0 && viewerIdx < st.players.length;
    const isLiar = isViewer && viewerIdx === st.liarIdx;

    let myRole = "spectator";
    let myWord = null;
    let myJob = null;
    if (isViewer) {
      if (st.mode === "fool") {
        myRole = "citizen"; // 바보 모드: 본인도 라이어인지 모름
        myWord = isLiar ? st.foolWord : st.secretWord;
      } else {
        myRole = isLiar ? "liar" : "citizen";
        myWord = isLiar ? null : st.secretWord;
        if (st.mode === "spyfall" && !isLiar && st.jobs) myJob = st.jobs[viewerIdx] || null;
      }
    }

    const view = {
      mode: st.mode,
      rounds: st.rounds,
      topicId: st.topicId,
      topicName: st.topicName,
      topicEmoji: st.topicEmoji,
      phase: st.phase,
      roundNum: st.roundNum,
      turnIdx: currentTurnIdx(st),
      players: st.players.map((p, i) => ({
        idx: i,
        id: p.id,
        name: p.name,
        kind: p.kind,
        tier: p.tier,
        score: p.score,
        ready: !!st.ready[i],
        voted: st.votes[i] != null,
      })),
      clues: st.clues.map(c => ({ playerIdx: c.playerIdx, round: c.round, text: c.text })),
      voteCount: Object.keys(st.votes).length,
      myIdx: isViewer ? viewerIdx : -1,
      myRole,
      myWord,
      myJob,
      myVote: isViewer && st.votes[viewerIdx] != null ? st.votes[viewerIdx] : null,
      accusedIdx: isResult || st.phase === "guess" ? st.accusedIdx : null,
      guessChoices: st.phase === "guess" || isResult ? st.guessChoices.slice() : [],
    };

    if (isResult) {
      view.secretWord = st.secretWord;
      view.foolWord = st.mode === "fool" ? st.foolWord : null;
      if (st.mode === "spyfall" && st.jobs) view.jobs = Object.assign({}, st.jobs);
      view.liarIdx = st.liarIdx;
      view.votes = Object.assign({}, st.votes);
      view.voteTally = Object.assign({}, st.voteTally);
      view.liarGuess = st.liarGuess;
      view.winner = st.winner;
      view.winReason = st.winReason;
      view.roundScores = st.roundScores.slice();
    }
    return view;
  }

  // AI 행동: 해당 AI가 실제로 아는 정보만 사용
  function vaguePoolFor(topicId) {
    if (topicId === "spyfall") return SPYFALL_SPY_HINTS;
    const topic = findTopic(topicId) || TOPICS[0];
    return topic.liarHints;
  }

  function pickAiClue(st, idx, seedExtra = 0) {
    const p = st.players[idx];
    const rng = makeRng(`${st.seed}|clue|${st.roundNum}|${idx}|${seedExtra}`);
    const used = new Set(st.clues.map(c => c.text));
    const isLiar = idx === st.liarIdx;

    if (isLiar && (st.mode === "normal" || st.mode === "spyfall")) {
      const vagueList = vaguePoolFor(st.topicId);
      const pool = vagueList.filter(h => !used.has(h));
      const src = pool.length ? pool : vagueList;
      return src[Math.floor(rng() * src.length)];
    }

    const baseHints = isLiar && st.mode === "fool" ? st.foolHints : st.secretHints;
    const pool = baseHints.filter(h => !used.has(h));
    const src = pool.length ? pool : baseHints;
    if (p.tier === "hard") {
      return src[src.length - 1 - Math.floor(rng() * Math.min(2, src.length))];
    }
    return src[Math.floor(rng() * src.length)];
  }

  function pickAiVote(st, idx) {
    const rng = makeRng(`${st.seed}|vote|${idx}`);
    const cands = st.players.map((_, i) => i).filter(i => i !== idx);
    const vagueSet = new Set(vaguePoolFor(st.topicId));

    // 두루뭉술한(라이어 풀과 일치하는) 힌트를 낸 사람 가중 의심
    const scores = cands.map(ci => {
      let s = rng() * 0.8;
      const myClues = st.clues.filter(c => c.playerIdx === ci);
      for (const c of myClues) {
        if (vagueSet.has(c.text)) s += 1.4;
        if (c.text.length <= 6) s += 0.35;
        if (st.clues.some(o => o.playerIdx !== ci && o.text === c.text)) s += 0.6;
      }
      return { ci, s };
    });
    scores.sort((a, b) => b.s - a.s);
    if (st.players[idx].tier === "easy" && rng() < 0.45) {
      return cands[Math.floor(rng() * cands.length)];
    }
    return scores[0].ci;
  }

  function pickAiGuess(st) {
    const rng = makeRng(`${st.seed}|guess|${st.liarIdx}`);
    const choices = st.guessChoices.length ? st.guessChoices : [st.secretWord];
    const tier = (st.players[st.liarIdx] && st.players[st.liarIdx].tier) || "normal";
    const hitProb = tier === "hard" ? 0.55 : tier === "normal" ? 0.3 : 0.15;
    if (rng() < hitProb) return st.secretWord;
    const wrong = choices.filter(w => w !== st.secretWord);
    return wrong.length ? wrong[Math.floor(rng() * wrong.length)] : choices[0];
  }

  // 플레이어가 쓸 수 있는 빠른 추천 힌트 칩 (자기에게 보이는 정보만!)
  function quickHintsForView(pub) {
    if (pub.myIdx < 0) return [];
    if (pub.mode === "spyfall") {
      if (pub.myRole === "liar") return SPYFALL_SPY_HINTS.slice(0, 4);
      const loc = SPYFALL_LOCATIONS.find(l => l.name === pub.myWord);
      return loc ? loc.hints.slice(0, 3).concat(SPYFALL_SPY_HINTS[0]) : SPYFALL_SPY_HINTS.slice(0, 3);
    }
    const topic = findTopic(pub.topicId) || TOPICS[0];
    if (pub.myRole === "liar") return topic.liarHints.slice(0, 4);
    const wObj = topic.words.find(x => x.w === pub.myWord);
    return wObj ? wObj.h.slice(0, 3).concat(topic.liarHints[0]) : topic.liarHints.slice(0, 3);
  }

  // 공정한 🧑‍🏫 AI 추리 선생님: 오직 publicView 만 읽고 추리 (숨은 liarIdx·secretWord 참조 불가)
  function coachAdvice(pub) {
    if (!pub) return { title: "대기 중", opp: "", me: "", tip: "" };
    if (pub.phase === "reveal") {
      return {
        title: "역할 확인 단계",
        opp: "아직 아무도 힌트를 내지 않았어요.",
        me: pub.myRole === "liar"
          ? "당신은 라이어예요! 주제만 보고 자연스럽게 묻어가야 해요."
          : pub.myIdx >= 0
            ? `제시어 '${pub.myWord}'를(을) 너무 대놓고 말하지 말고 감각적으로 묘사해 보세요.`
            : "TV 중계 화면에서는 비밀 단어와 라이어를 가린 채 진행 상황을 보여 줘요.",
        tip: "너무 짧은 힌트나 흔한 문장은 의심받기 쉬워요.",
      };
    }
    if (pub.phase === "clue") {
      const n = pub.clues.length;
      const vague = pub.clues.filter(c => /느낌|편이에요|자주|호불호|제각각|괜찮아요|있어요$/.test(c.text));
      return {
        title: `힌트 라운드 (${pub.roundNum}/${pub.rounds})`,
        opp: n ? `지금까지 힌트 ${n}개가 나왔어요. ${vague.length ? `다소 포괄적인 힌트(${vague.length}개)를 주목해 보세요.` : "아직 다들 구체적으로 설명 중이에요."}` : "첫 힌트를 기다리는 중이에요.",
        me: pub.myRole === "liar"
          ? "앞사람 힌트에서 공통분모를 잡아 주제 안에서 무난하게 연결해 보세요."
          : pub.myIdx >= 0
            ? "라이어가 못 알아채면서도 시민끼리는 통하는 두 번째 특징을 꺼내 보세요."
            : "누가 남의 말에 기대거나 지나치게 넓은 표현을 쓰는지 함께 보세요.",
        tip: "중복 표현이나 너무 포괄적인 형용사가 가장 좋은 단서예요.",
      };
    }
    if (pub.phase === "vote" || pub.phase === "guess") {
      const vagueSet = new Set(vaguePoolFor(pub.topicId));
      const ranked = pub.players.map(p => {
        const cs = pub.clues.filter(c => c.playerIdx === p.idx);
        let score = 0;
        const reasons = [];
        for (const c of cs) {
          if (vagueSet.has(c.text)) { score += 2; reasons.push("주제 전반에 통하는 넓은 표현"); }
          else if (c.text.length <= 7) { score += 1; reasons.push("짧고 추상적인 힌트"); }
        }
        return { p, score, reasons: [...new Set(reasons)] };
      }).filter(x => x.p.idx !== pub.myIdx).sort((a, b) => b.score - a.score);
      const top = ranked[0];
      if (pub.phase === "guess") {
        return {
          title: "라이어 최후 반격",
          opp: "지목된 라이어가 정체를 인정하고 제시어 맞추기에 도전 중이에요.",
          me: pub.myRole === "liar"
            ? "시민들의 힌트에서 공통된 감각·장소·형태를 좁혀 찍어 보세요."
            : "우리가 힌트를 너무 쉽게 줬다면 역전당할 수 있어요!",
          tip: "다음 판에서는 정답 단어를 바로 연상시키는 핵심 키워드를 조금 늦게 꺼내 보세요.",
        };
      }
      return {
        title: "투표 추리 요약",
        opp: top && top.score > 0
          ? `가장 눈에 띄는 후보: ${top.p.name} (${top.reasons.join(", ") || "모호한 묘사"})`
          : "모든 힌트가 비슷하게 구체적이라 말의 미묘한 어긋남을 비교해야 해요.",
        me: pub.myRole === "liar"
          ? "표가 다른 사람에게 쏠리도록 흐름을 타는 게 유리해요."
          : "가장 핵심 특징을 비켜 간 사람에게 표를 던져 보세요.",
        tip: top && top.score > 0 ? `${top.p.name} 님의 힌트를 다시 한 번 읽어 보세요.` : "동률이 되면 라이어가 승리하니 한쪽으로 모으는 것도 중요해요.",
      };
    }
    return {
      title: "결과 복기",
      opp: pub.winReason || "",
      me: pub.winner === "citizens" ? "시민 팀이 정확한 추리로 막아냈어요!" : "라이어가 심리전에서 한 수 앞섰어요!",
      tip: "새 판을 열어 바보 모드나 2바퀴 설명에도 도전해 보세요.",
    };
  }

  // AI 토론 대사 (비밀 단어/라이어 정체를 절대 누설하지 않음)
  function pickAiChat(st, event, extra = {}) {
    if (!st || !Array.isArray(st.players)) return null;
    const ais = st.players.filter(p => p.kind === "ai" && p.idx !== extra.excludeIdx);
    if (!ais.length) return null;
    const rng = makeRng(`${st.seed}|chat|${event}|${st.clues.length}|${extra.seq || 0}`);
    const speaker = ais[Math.floor(rng() * ais.length)];
    const vagueSet = new Set(vaguePoolFor(st.topicId));

    if (event === "clue") {
      const last = st.clues[st.clues.length - 1];
      if (!last) return null;
      const author = st.players[last.playerIdx];
      const isVague = vagueSet.has(last.text) || last.text.length <= 7;
      const vagueLines = [
        `${author.name}님 힌트가 좀 넓은 것 같은데요? 🤔`,
        `음… ${author.name}님 조금 애매하게 말하신 느낌!`,
        `그건 다른 단어에도 다 해당되는 말 아니에요?`,
      ];
      const solidLines = [
        `오, ${author.name}님 힌트 딱 감이 오네요 👍`,
        `아~ 그 특징 저도 떠올렸어요!`,
        `${author.name}님은 확실히 알고 말하시는 듯해요.`,
      ];
      const pool = isVague ? vagueLines : solidLines;
      return { playerIdx: speaker.idx, name: speaker.name, text: pool[Math.floor(rng() * pool.length)] };
    }

    if (event === "vote") {
      const targetIdx = pickAiVote(st, speaker.idx);
      const target = st.players[targetIdx];
      const lines = [
        `저는 ${target.name}님 힌트가 제일 수상해 보여요.`,
        `${target.name}님 쪽에 한 표 던져 볼게요!`,
        `다시 읽어 보니 ${target.name}님이 살짝 어긋난 느낌이에요.`,
      ];
      return { playerIdx: speaker.idx, name: speaker.name, text: lines[Math.floor(rng() * lines.length)] };
    }

    if (event === "reply") {
      const msg = String(extra.text || "");
      const lines = /수상|의심|라이어|거짓/.test(msg)
        ? ["저 아니에요! 제 힌트 다시 읽어 보세요 😅", "저도 방금 그분 조금 걸렸어요!", "어디서 어긋났는지 같이 비교해 봐요."]
        : /시민|확실|진짜/.test(msg)
          ? ["다들 그렇게 말하던데요? 👀", "오 자신 있으시네요! 투표 때 지켜볼게요.", "저도 이번 판은 감이 꽤 좋아요."]
          : ["맞아요, 힌트 표현이 핵심인 것 같아요.", "조금만 더 생각해 보고 투표할게요!", "은근히 헷갈리네요 ㅎㅎ"];
      return { playerIdx: speaker.idx, name: speaker.name, text: lines[Math.floor(rng() * lines.length)] };
    }
    return null;
  }

  const BennyLiar = {
    TOPICS,
    SPYFALL_LOCATIONS,
    SPYFALL_SPY_HINTS,
    findTopic,
    createGame,
    currentTurnIdx,
    markReady,
    submitClue,
    submitVote,
    submitLiarGuess,
    submitEarlySpyGuess,
    publicView,
    pickAiClue,
    pickAiVote,
    pickAiGuess,
    pickAiChat,
    quickHintsForView,
    coachAdvice,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = BennyLiar;
  root.BennyLiar = BennyLiar;
})(typeof window !== "undefined" ? window : globalThis);
