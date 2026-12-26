/* 방탈출 EP.03 순수 규칙·상태 코어 (escape/ep3-core.js) — "밤기차 특실의 사라진 승객" (Node & Browser 공용)
   · 4면(S 남쪽 침대석 · E 동쪽 설경 창문 · W 서쪽 세면대/정차벨 · N 북쪽 특실 출입문)
   · 8단계 논리 퍼즐 체인, 소프트락 0, 단계별 AI 힌트 지원 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.EscapeEP3 = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WALLS = ['N', 'E', 'S', 'W'];
  const WALL_NAMES = {
    S: '남쪽 · 침대석과 여행 가방',
    E: '동쪽 · 설경 창문과 탁자',
    W: '서쪽 · 세면대와 역 정차벨',
    N: '북쪽 · 특실 출입문과 비상 레버',
  };

  const ITEMS = {
    brass_punch:     { id: 'brass_punch',     icon: '✂️', name: '황동 승차권 펀치', desc: '차장이 쓰던 묵직한 황동 펀치. 찢긴 승차권에 구멍을 뚫을 수 있다.' },
    spirit_lamp:     { id: 'spirit_lamp',     icon: '🔥', name: '알코올 램프',     desc: '은은한 열기를 내는 황동 램프. 얼어붙은 창문 서리를 녹일 수 있을 것 같다.' },
    box_key:         { id: 'box_key',         icon: '🔑', name: '오르골 열쇠',     desc: '동쪽 탁자 위 자개 오르골에 딱 맞는 작은 황동 열쇠.' },
    torn_ticket:     { id: 'torn_ticket',     icon: '🎟️', name: '찢긴 특실 승차권', desc: '반쯤 찢긴 침대칸 승차권. 펀치로 정식 천공하면 숨은 번호가 드러난다.' },
    punched_ticket:  { id: 'punched_ticket',  icon: '🎫', name: '천공된 특급 승차권', desc: '빛에 비추자 발차 암호 [1927]이 선명하게 떠올랐다!' },
    conductor_badge: { id: 'conductor_badge', icon: '🪙', name: '은빛 차장 뱃지',   desc: '북쪽 비상 레버 홈에 끼우는 차장 전용 원형 뱃지.' },
    master_key:      { id: 'master_key',      icon: '🗝️', name: '특실 마스터키',   desc: '북쪽 특실 출입문의 잠금장치를 여는 마스터 열쇠.' },
  };

  const STATION_ORDER = ['seoul', 'daejeon', 'daegu', 'busan'];
  const SUITCASE_CODE = '835';
  const DOOR_CODE = '1927';

  function initialState() {
    return {
      wall: 'S',
      inv: [],
      selected: null,
      zoom: null, // 'manifest' | 'window' | 'suitcase' | 'musicbox' | 'stations' | 'door'
      stationSeq: [],
      moves: 0,
      hintsUsed: 0,
      flags: {
        punchPicked: false,
        lampPicked: false,
        windowMelted: false,
        suitcaseOpen: false,
        boxKeyPicked: false,
        ticketPicked: false,
        musicBoxOpen: false,
        badgePicked: false,
        ticketPunched: false,
        stationsSolved: false,
        masterKeyPicked: false,
        doorKeyDone: false,
        doorBadgeDone: false,
        escaped: false,
      },
    };
  }

  function clone(st) {
    return {
      ...st,
      inv: st.inv.slice(),
      stationSeq: st.stationSeq.slice(),
      flags: { ...st.flags },
    };
  }

  function addItem(st, id) {
    if (!st.inv.includes(id)) st.inv.push(id);
  }
  function removeItem(st, id) {
    st.inv = st.inv.filter(x => x !== id);
    if (st.selected === id) st.selected = null;
  }

  function turnWall(st, dirOrWall) {
    const s = clone(st);
    s.zoom = null;
    if (typeof dirOrWall === 'string' && WALLS.includes(dirOrWall)) {
      s.wall = dirOrWall;
    } else {
      const idx = WALLS.indexOf(s.wall);
      s.wall = WALLS[(idx + (dirOrWall > 0 ? 1 : -1) + 4) % 4];
    }
    return { state: s, msg: WALL_NAMES[s.wall], sfx: 'tap' };
  }

  function selectItem(st, id) {
    const s = clone(st);
    if (!s.inv.includes(id)) return { state: s, msg: '가방에 없는 물건이에요.', sfx: 'err' };
    s.selected = s.selected === id ? null : id;
    const it = ITEMS[id];
    return { state: s, msg: s.selected ? `${it.icon} ${it.name} 선택 — ${it.desc}` : '선택을 해제했어요.', sfx: 'tap' };
  }

  function combineItems(st, a, b) {
    const s = clone(st);
    const pair = [a, b].sort().join('+');
    if (pair === 'brass_punch+torn_ticket' && s.inv.includes('brass_punch') && s.inv.includes('torn_ticket')) {
      removeItem(s, 'brass_punch');
      removeItem(s, 'torn_ticket');
      addItem(s, 'punched_ticket');
      s.flags.ticketPunched = true;
      s.selected = 'punched_ticket';
      s.moves++;
      return { state: s, msg: '✨ 찰칵! 승차권에 구멍을 뚫자 숨은 발차 번호 [1927]이 빛난다!', sfx: 'combine' };
    }
    return { state: s, msg: '이 두 물건은 합칠 수 없을 것 같아요.', sfx: 'err' };
  }

  function inspectSpot(st, spotId) {
    const s = clone(st);
    s.moves++;
    const f = s.flags;

    if (spotId === 'manifest') {
      s.zoom = 'manifest';
      return { state: s, msg: '📜 승객 명부와 특급 노선표를 펼쳤다.', sfx: 'tap' };
    }
    if (spotId === 'punch_spot') {
      if (f.punchPicked) return { state: s, msg: '탁자 위는 이제 비어 있다.', sfx: 'tap' };
      f.punchPicked = true;
      addItem(s, 'brass_punch');
      return { state: s, msg: '✂️ 탁자 위에서 "황동 승차권 펀치"를 주웠다!', sfx: 'pickup' };
    }
    if (spotId === 'suitcase') {
      s.zoom = 'suitcase';
      return { state: s, msg: f.suitcaseOpen ? '열린 가죽 여행 가방을 들여다보았다.' : '🔒 3자리 황동 다이얼이 걸린 고급 여행 가방이다.', sfx: 'tap' };
    }
    if (spotId === 'lamp_spot') {
      if (f.lampPicked) return { state: s, msg: '램프가 놓였던 자리다.', sfx: 'tap' };
      f.lampPicked = true;
      addItem(s, 'spirit_lamp');
      return { state: s, msg: '🔥 탁자 위에서 따뜻한 "알코올 램프"를 주웠다!', sfx: 'pickup' };
    }
    if (spotId === 'frost_window') {
      if (!f.windowMelted) {
        if (s.selected === 'spirit_lamp') {
          f.windowMelted = true;
          removeItem(s, 'spirit_lamp');
          s.zoom = 'window';
          return { state: s, msg: '❄️ 램프의 열기로 창문 서리가 녹으며 숫자 [835]가 선명하게 나타났다!', sfx: 'magic' };
        }
        return { state: s, msg: '창문에 두꺼운 겨울 서리가 얼어붙어 글씨가 안 보인다. 따뜻한 열기가 필요해 보인다.', sfx: 'lock' };
      }
      s.zoom = 'window';
      return { state: s, msg: '서리가 녹은 창문 유리에 [835]가 또렷이 적혀 있다.', sfx: 'tap' };
    }
    if (spotId === 'music_box') {
      if (!f.musicBoxOpen) {
        if (s.selected === 'box_key') {
          f.musicBoxOpen = true;
          removeItem(s, 'box_key');
          s.zoom = 'musicbox';
          return { state: s, msg: '🎵 오르골 열쇠를 돌리자 맑은 멜로디와 함께 덮개가 열렸다!', sfx: 'unlock' };
        }
        return { state: s, msg: '🔒 아름다운 자개 오르골이지만 작은 열쇠 구멍이 잠겨 있다.', sfx: 'lock' };
      }
      s.zoom = 'musicbox';
      return { state: s, msg: '열린 자개 오르골 안쪽을 살펴보았다.', sfx: 'tap' };
    }
    if (spotId === 'wash_mirror') {
      return { state: s, msg: '🪞 김 서린 거울 귀퉁이에 "경부선 급행: 서울 → 대전 → 대구 → 부산" 이라 적혀 있다.', sfx: 'tap' };
    }
    if (spotId === 'station_panel') {
      s.zoom = 'stations';
      return { state: s, msg: f.stationsSolved ? '역 정차벨 아래 비밀 칸이 열려 있다.' : '🔔 4개의 황동 정차벨 스위치다. 열차 정차 순서대로 눌러야 할 것 같다.', sfx: 'tap' };
    }
    if (spotId === 'cabin_door') {
      if (s.selected === 'master_key' && !f.doorKeyDone) {
        f.doorKeyDone = true;
        removeItem(s, 'master_key');
        s.zoom = 'door';
        return { state: s, msg: '🗝️ 특실 마스터키를 꽂아 주 잠금장치를 풀었다!', sfx: 'unlock' };
      }
      if (s.selected === 'conductor_badge' && !f.doorBadgeDone) {
        f.doorBadgeDone = true;
        removeItem(s, 'conductor_badge');
        s.zoom = 'door';
        return { state: s, msg: '🪙 은빛 차장 뱃지를 비상 레버 홈에 끼우자 녹색 램프가 켜졌다!', sfx: 'unlock' };
      }
      s.zoom = 'door';
      return { state: s, msg: '🚪 묵직한 특실 출입문이다. 마스터키, 차장 뱃지, 그리고 4자리 발차 번호가 필요하다.', sfx: 'tap' };
    }
    return { state: s, msg: '특별한 흔적이 보이지 않는다.', sfx: 'tap' };
  }

  function pressStation(st, id) {
    const s = clone(st);
    if (s.flags.stationsSolved) return { state: s, msg: '이미 비밀 칸이 열려 있다.', sfx: 'tap' };
    s.moves++;
    if (s.stationSeq.includes(id)) return { state: s, msg: '이미 누른 역 벨이에요.', sfx: 'tap' };
    s.stationSeq.push(id);
    if (s.stationSeq.length < 4) {
      return { state: s, msg: `🔔 정차벨 ${s.stationSeq.length}/4 선택됨.`, sfx: 'tap' };
    }
    if (s.stationSeq.join(',') === STATION_ORDER.join(',')) {
      s.flags.stationsSolved = true;
      return { state: s, msg: '✨ 경부선 급행 순서 일치! 아래 비밀 칸이 열리며 열쇠가 나타났다!', sfx: 'unlock' };
    }
    s.stationSeq = [];
    return { state: s, msg: '❌ 삐빅! 정차 순서가 틀렸다. 승객 명부나 거울에서 노선 순서를 확인하자.', sfx: 'err' };
  }

  function takeItem(st, itemId) {
    const s = clone(st);
    const f = s.flags;
    if (itemId === 'box_key' && f.suitcaseOpen && !f.boxKeyPicked) {
      f.boxKeyPicked = true; addItem(s, 'box_key');
      return { state: s, msg: '🔑 가방 안에서 "오르골 열쇠"를 꺼냈다!', sfx: 'pickup' };
    }
    if (itemId === 'torn_ticket' && f.suitcaseOpen && !f.ticketPicked) {
      f.ticketPicked = true; addItem(s, 'torn_ticket');
      return { state: s, msg: '🎟️ 가방 안쪽 주머니에서 "찢긴 특실 승차권"을 꺼냈다!', sfx: 'pickup' };
    }
    if (itemId === 'conductor_badge' && f.musicBoxOpen && !f.badgePicked) {
      f.badgePicked = true; addItem(s, 'conductor_badge');
      return { state: s, msg: '🪙 오르골 속에서 "은빛 차장 뱃지"를 획득했다!', sfx: 'pickup' };
    }
    if (itemId === 'master_key' && f.stationsSolved && !f.masterKeyPicked) {
      f.masterKeyPicked = true; addItem(s, 'master_key');
      return { state: s, msg: '🗝️ 비밀 칸에서 "특실 마스터키"를 획득했다!', sfx: 'pickup' };
    }
    return { state: s, msg: '이미 챙긴 물건이에요.', sfx: 'tap' };
  }

  function submitSuitcaseCode(st, code) {
    const s = clone(st);
    s.moves++;
    if (String(code || '').trim() === SUITCASE_CODE) {
      s.flags.suitcaseOpen = true;
      return { state: s, msg: '🔓 찰칵! 8-3-5! 가죽 여행 가방이 열렸다!', sfx: 'unlock' };
    }
    return { state: s, msg: '❌ 다이얼이 맞지 않는다. 동쪽 서리 창문에 숨겨진 숫자를 찾아보자.', sfx: 'err' };
  }

  function submitDoorCode(st, code) {
    const s = clone(st);
    s.moves++;
    const f = s.flags;
    if (!f.doorKeyDone || !f.doorBadgeDone) {
      return { state: s, msg: '🔒 먼저 특실 마스터키와 은빛 차장 뱃지를 모두 문에 끼워야 한다!', sfx: 'lock' };
    }
    if (String(code || '').trim() === DOOR_CODE) {
      f.escaped = true;
      s.zoom = null;
      return { state: s, msg: '🚂 끼이익—! 1927 발차 암호 일치! 특실 문이 열리고 밤기차 복도로 탈출했다!', sfx: 'escape' };
    }
    return { state: s, msg: '❌ 발차 번호가 틀렸다. 황동 펀치와 찢긴 승차권을 합쳐 확인해 보자.', sfx: 'err' };
  }

  function getHint(st) {
    const f = st.flags;
    if (!f.punchPicked) return '남쪽 침대칸 가운데 탁자 위의 "황동 승차권 펀치"를 챙기세요.';
    if (!f.lampPicked) return '동쪽(E) 설경 창문 아래 탁자에서 "알코올 램프"를 주우세요.';
    if (!f.windowMelted) return '가방에서 "알코올 램프"를 선택한 뒤, 동쪽 서리 창문을 눌러 서리를 녹이세요.';
    if (!f.suitcaseOpen) return '서리 창문에 드러난 숫자 835를 남쪽(S) 가죽 여행 가방 다이얼에 입력하세요.';
    if (!f.boxKeyPicked || !f.ticketPicked) return '열린 여행 가방에서 "오르골 열쇠"와 "찢긴 특실 승차권"을 모두 꺼내세요.';
    if (!f.ticketPunched) return '가방 하단 [🔗 합치기]로 "황동 승차권 펀치"와 "찢긴 특실 승차권"을 합쳐 발차 번호(1927)를 확인하세요.';
    if (!f.musicBoxOpen) return '"오르골 열쇠"를 선택해 동쪽(E) 탁자 위 자개 오르골을 여세요.';
    if (!f.badgePicked) return '열린 오르골 속에서 "은빛 차장 뱃지"를 꺼내세요.';
    if (!f.stationsSolved) return '서쪽(W) 역 정차벨을 [서울 → 대전 → 대구 → 부산] 순서대로 누르세요.';
    if (!f.masterKeyPicked) return '열린 서쪽 비밀 칸에서 "특실 마스터키"를 챙기세요.';
    if (!f.doorKeyDone) return '"특실 마스터키"를 선택한 뒤 북쪽(N) 특실 출입문을 누르세요.';
    if (!f.doorBadgeDone) return '"은빛 차장 뱃지"를 선택한 뒤 북쪽(N) 특실 출입문을 누르세요.';
    return '북쪽(N) 출입문 4자리 다이얼에 천공 승차권의 발차 번호 1927을 입력해 탈출하세요!';
  }

  return {
    WALLS, WALL_NAMES, ITEMS, STATION_ORDER, SUITCASE_CODE, DOOR_CODE,
    initialState, turnWall, selectItem, combineItems, inspectSpot,
    pressStation, takeItem, submitSuitcaseCode, submitDoorCode, getHint,
  };
});
