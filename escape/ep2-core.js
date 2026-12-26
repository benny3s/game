/* 방탈출 EP.02 코어 (escape/ep2-core.js) — "잠긴 천문대의 별자리 시계" (Node & Browser UMD)
   · 4면(N/E/S/W) 탐색 · 행성 모형 오르골 · 발광 렌즈 조합 · 대형 망원경 별좌표(7249) · 돔 천문 시계(475) · 3단계 AI 힌트 */
((root, factory) => {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.EscapeEP2 = mod;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const WALLS = ['N', 'E', 'S', 'W'];
  const WALL_NAMES = {
    N: '북쪽 · 돔 출구와 별자리 시계',
    E: '동쪽 · 천문 서가와 행성 모형',
    S: '남쪽 · 천문학자의 책상',
    W: '서쪽 · 대형 망원경과 성도 금고',
  };
  const ORRERY_TARGET = ['mercury', 'venus', 'earth', 'mars'];
  const ORRERY_KO = { mercury: '수성', venus: '금성', earth: '지구', mars: '화성' };

  const ITEMS = {
    brass_lens:   { id: 'brass_lens',   name: '황동 렌즈',        icon: '🔭', desc: '정교하게 연마된 볼록 렌즈. 어두운 별빛을 보려면 빛을 증폭할 결정이 필요할 듯하다.' },
    glow_crystal: { id: 'glow_crystal', name: '축광 크리스털',    icon: '💎', desc: '푸른 별빛을 머금고 은은하게 빛나는 수정 프리즘.' },
    star_lens:    { id: 'star_lens',    name: '발광 망원경 렌즈', icon: '✨', desc: '황동 렌즈에 축광 크리스털을 끼웠다! 망원경 경통에 장착하면 숨은 별좌표가 보일 것이다.' },
    astro_key:    { id: 'astro_key',    name: '천문 열쇠',        icon: '🔑', desc: '별 문양이 새겨진 황동 열쇠. 책상 오른쪽 서랍에 맞을 것 같다.' },
    brass_gear:   { id: 'brass_gear',   name: '황동 톱니바퀴',    icon: '⚙️', desc: '정밀한 천문 시계용 톱니바퀴. 출구 문 옆 기어 홈에 끼울 수 있다.' },
    moon_plate:   { id: 'moon_plate',   name: '은빛 초승달 판',   icon: '🌙', desc: '출구 별자리 시계 중앙에 끼우는 은빛 달 문양 메달.' },
  };

  function initialState(now = Date.now()) {
    return {
      ep: 2,
      wall: 'S',
      inv: [],
      selected: null,
      zoom: null,
      orrerySeq: [],
      flags: {
        lensPicked: false,
        journalRead: false,
        orrerySolved: false,
        crystalPicked: false,
        telescopeMounted: false,
        starCodeSeen: false,
        chestOpen: false,
        keyPicked: false,
        gearPicked: false,
        drawerOpen: false,
        moonPicked: false,
        doorGearDone: false,
        doorMoonDone: false,
        escaped: false,
      },
      hintsUsed: 0,
      moves: 0,
      startedAt: now,
      finishedAt: 0,
    };
  }

  const clone = s => JSON.parse(JSON.stringify(s));
  const addInv = (s, id) => { if (!s.inv.includes(id)) s.inv.push(id); };
  const remInv = (s, id) => { s.inv = s.inv.filter(x => x !== id); if (s.selected === id) s.selected = null; };
  const res = (state, ok, msg, sfx = 'tap', extra = {}) => ({ state, ok, msg, sfx, ...extra });

  function turnWall(state, dir) {
    const st = clone(state);
    if (typeof dir === 'string' && WALLS.includes(dir)) st.wall = dir;
    else st.wall = WALLS[(WALLS.indexOf(st.wall) + (dir < 0 ? 3 : 1)) % 4];
    st.zoom = null;
    return res(st, true, WALL_NAMES[st.wall], 'whoosh');
  }

  function selectItem(state, id) {
    const st = clone(state);
    if (!id || st.selected === id) { st.selected = null; return res(st, true, '손을 비웠습니다.'); }
    if (!st.inv.includes(id)) return res(st, false, '가방에 없는 물건입니다.', 'err');
    st.selected = id;
    return res(st, true, `${ITEMS[id].icon} ${ITEMS[id].name} 선택 — 알맞은 곳에 사용해 보세요.`);
  }

  function combineItems(state, a, b) {
    const st = clone(state);
    if (!a || !b || a === b || !st.inv.includes(a) || !st.inv.includes(b)) return res(st, false, '서로 다른 두 물건을 골라 주세요.', 'err');
    const pair = [a, b].sort().join('+');
    if (pair === 'brass_lens+glow_crystal') {
      remInv(st, 'brass_lens'); remInv(st, 'glow_crystal');
      addInv(st, 'star_lens'); st.selected = 'star_lens'; st.moves++;
      return res(st, true, '✨ 황동 렌즈와 축광 크리스털을 결합해 "발광 망원경 렌즈"를 완성했다!', 'combine');
    }
    return res(st, false, '이 두 물건은 합칠 수 없을 것 같다.', 'err');
  }

  function inspectSpot(state, spot) {
    const st = clone(state), f = st.flags;
    st.moves++;
    switch (spot) {
      case 'lens_spot':
        if (f.lensPicked) return res(st, true, '황동 렌즈가 놓여 있던 자리다.');
        f.lensPicked = true; addInv(st, 'brass_lens');
        return res(st, true, '🔭 책상 위에서 "황동 렌즈"를 주웠다!', 'pickup');
      case 'journal':
        f.journalRead = true; st.zoom = 'journal';
        return res(st, true, '천문학자의 별자리 관측 일지를 펼쳐 보았다.', 'paper');
      case 'desk_drawer':
        if (f.drawerOpen) {
          if (!f.moonPicked) { st.zoom = 'drawer'; return res(st, true, '열려 있는 서랍 안에 은빛 초승달 판이 보인다.'); }
          return res(st, true, '이미 비어 있는 책상 서랍이다.');
        }
        if (st.selected !== 'astro_key') return res(st, false, '책상 서랍이 잠겨 있다. 별 문양 열쇠 구멍이 보인다.', 'lock');
        f.drawerOpen = true; remInv(st, 'astro_key'); st.zoom = 'drawer';
        return res(st, true, '🔓 천문 열쇠로 서랍을 열었다! 안에 은빛 초승달 판이 놓여 있다.', 'unlock');
      case 'orrery':
        st.zoom = 'orrery';
        return res(st, true, f.orrerySolved ? '행성 모형 아래 비밀 칸이 열려 있다.' : '태양에서 가까운 순서대로 행성을 눌러 정렬해 보자.');
      case 'telescope':
        if (f.telescopeMounted) {
          f.starCodeSeen = true; st.zoom = 'telescope';
          return res(st, true, '🔭 망원경 너머 밤하늘에 푸른 별자리 좌표 "7249"가 또렷하게 빛난다!', 'magic');
        }
        if (st.selected === 'star_lens') {
          f.telescopeMounted = true; f.starCodeSeen = true; remInv(st, 'star_lens'); st.zoom = 'telescope';
          return res(st, true, '✨ 발광 망원경 렌즈를 장착하자 밤하늘 성도 좌표 "7249"가 선명하게 드러났다!', 'magic');
        }
        return res(st, false, '거대한 황동 굴절 망원경. 접안 렌즈 자리가 비어 있어 아무것도 보이지 않는다.', 'lock');
      case 'star_chest':
        st.zoom = 'chest';
        return res(st, true, f.chestOpen ? '열려 있는 성도 금고다.' : '4자리 숫자 다이얼이 달린 성도 금고다.');
      case 'dome_door':
        if (st.selected === 'brass_gear' && !f.doorGearDone) {
          f.doorGearDone = true; remInv(st, 'brass_gear'); st.zoom = 'door';
          return res(st, true, '⚙️ 돔 문 왼쪽 기어 홈에 황동 톱니바퀴를 끼워 맞물렸다!', 'unlock');
        }
        if (st.selected === 'moon_plate' && !f.doorMoonDone) {
          f.doorMoonDone = true; remInv(st, 'moon_plate'); st.zoom = 'door';
          return res(st, true, '🌙 별자리 시계 중앙에 은빛 초승달 판을 장착했다!', 'unlock');
        }
        st.zoom = 'door';
        return res(st, true, '거대한 천문대 돔 출구 문. 톱니 홈, 초승달 홈, 그리고 3자리 별자리 시계가 보인다.');
      default:
        return res(st, true, '별다른 특이점은 보이지 않는다.');
    }
  }

  function pressOrrery(state, planet) {
    const st = clone(state);
    if (st.flags.orrerySolved) return res(st, true, '이미 행성 모형 비밀 칸이 열려 있다.');
    const idx = st.orrerySeq.length;
    st.moves++;
    if (ORRERY_TARGET[idx] !== planet) {
      st.orrerySeq = [];
      return res(st, false, '행성 궤도가 어긋나며 원래 자리로 돌아갔다. (태양에서 가까운 순서: 수→금→지→화)', 'err');
    }
    st.orrerySeq.push(planet);
    if (st.orrerySeq.length === 4) {
      st.flags.orrerySolved = true;
      return res(st, true, '🔓 수→금→지→화 정렬 완료! 행성 모형 아래 비밀 칸이 열리며 축광 크리스털이 나타났다!', 'unlock');
    }
    return res(st, true, `${ORRERY_KO[planet]} 고정! (${st.orrerySeq.length}/4)`, 'click');
  }

  function takeItem(state, id) {
    const st = clone(state), f = st.flags;
    const map = {
      glow_crystal: ['orrerySolved', 'crystalPicked', '💎 축광 크리스털을 얻었다!'],
      astro_key:    ['chestOpen', 'keyPicked', '🔑 천문 열쇠를 얻었다!'],
      brass_gear:   ['chestOpen', 'gearPicked', '⚙️ 황동 톱니바퀴를 얻었다!'],
      moon_plate:   ['drawerOpen', 'moonPicked', '🌙 은빛 초승달 판을 얻었다!'],
    };
    const m = map[id];
    if (!m || !f[m[0]]) return res(st, false, '아직 열리지 않았습니다.', 'lock');
    if (f[m[1]]) return res(st, true, '이미 챙긴 물건입니다.');
    f[m[1]] = true; addInv(st, id); st.moves++;
    return res(st, true, m[2], 'pickup');
  }

  function submitChestCode(state, code) {
    const st = clone(state);
    st.moves++;
    if (String(code || '').replace(/\D/g, '') === '7249') {
      st.flags.chestOpen = true;
      return res(st, true, '🔓 7249! 성도 금고가 열리며 천문 열쇠와 황동 톱니바퀴가 나타났다!', 'unlock');
    }
    return res(st, false, '다이얼이 맞지 않아 열리지 않는다.', 'err');
  }

  function submitDoorCode(state, code) {
    const st = clone(state), f = st.flags;
    st.moves++;
    if (!f.doorGearDone || !f.doorMoonDone) {
      return res(st, false, '먼저 황동 톱니바퀴와 은빛 초승달 판을 모두 문에 장착해야 시계가 작동해요!', 'lock');
    }
    if (String(code || '').replace(/\D/g, '') === '475') {
      f.escaped = true; st.finishedAt = Date.now(); st.zoom = null;
      return res(st, true, '🎉 4·7·5 별자리 시계가 울리며 천문대 돔이 밤하늘을 향해 활짝 열렸다! 탈출 성공!', 'escape');
    }
    return res(st, false, '별자리 숫자가 맞지 않는다. (책상 위 관측 일지의 별 개수를 확인해 보자)', 'err');
  }

  function getHint(state) {
    const f = state.flags;
    if (!f.lensPicked) return '남쪽(S) 책상 위에 놓인 황동 렌즈를 먼저 주워 보세요.';
    if (!f.journalRead) return '남쪽(S) 책상 위의 별자리 관측 일지를 펼쳐 단서를 읽어 보세요.';
    if (!f.orrerySolved) return '동쪽(E) 행성 모형을 태양에서 가까운 순서(수성→금성→지구→화성)대로 눌러 보세요.';
    if (!f.crystalPicked) return '동쪽(E) 열린 행성 모형 비밀 칸에서 축광 크리스털을 꺼내세요.';
    if (!state.inv.includes('star_lens') && !f.telescopeMounted) return '가방에서 [🔗 합치기]를 눌러 "황동 렌즈 + 축광 크리스털"을 결합해 보세요!';
    if (!f.telescopeMounted) return '서쪽(W) 대형 망원경에 "발광 망원경 렌즈"를 장착해 별좌표를 확인하세요.';
    if (!f.chestOpen) return '서쪽(W) 성도 금고에 망원경에서 본 4자리 숫자(7249)를 입력해 보세요.';
    if (!f.keyPicked || !f.gearPicked) return '서쪽(W) 열린 금고 안에서 천문 열쇠와 황동 톱니바퀴를 모두 챙기세요.';
    if (!f.drawerOpen || !f.moonPicked) return '남쪽(S) 책상 서랍을 천문 열쇠로 열고 "은빛 초승달 판"을 꺼내세요.';
    if (!f.doorGearDone || !f.doorMoonDone) return '북쪽(N) 돔 출구 문에 황동 톱니바퀴와 은빛 초승달 판을 각각 장착하세요.';
    return '북쪽(N) 별자리 시계에 관측 일지 순서(북극성4 · 오리온7 · 카시오페이아5 → 475)를 입력하세요!';
  }

  return {
    WALLS, WALL_NAMES, ITEMS, ORRERY_TARGET, ORRERY_KO,
    initialState, turnWall, selectItem, combineItems, inspectSpot, pressOrrery, takeItem, submitChestCode, submitDoorCode, getHint,
  };
});
