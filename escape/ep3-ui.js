/* 방탈출 EP.03 UI 컨트롤러 (escape/ep3-ui.js) — "밤기차 특실의 사라진 승객"
   · EP.01 / EP.02 와 완전 분리된 독립 뷰포트·인벤토리·줌인·자동저장 */
(() => {
  'use strict';
  const E = window.EscapeEP3;
  if (!E) return;
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'escape.ep3.save.v1';
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k === 'pickup' || k === 'unlock' || k === 'combine' || k === 'magic' ? 'good' : k === 'err' || k === 'lock' ? 'bad' : k === 'escape' ? 'win' : 'tap'); } catch (e) {} };

  const WALL_IMG = {
    N: 'assets/ep3_north.jpg?v=1',
    E: 'assets/ep3_east.jpg?v=1',
    S: 'assets/ep3_south.jpg?v=1',
    W: 'assets/ep3_west.jpg?v=1',
  };
  const HOTSPOTS = {
    S: [
      { id: 'punch_spot', label: '✂️ 황동 펀치',     x: 43, y: 50, w: 10, h: 14, hideWhen: f => f.punchPicked },
      { id: 'manifest',   label: '📜 승객 명부',     x: 52, y: 52, w: 10, h: 14 },
      { id: 'suitcase',   label: '🧳 가죽 여행 가방', x: 68, y: 56, w: 23, h: 20 },
    ],
    E: [
      { id: 'frost_window', label: '❄️ 서리 낀 창문', x: 37, y: 12, w: 26, h: 52 },
      { id: 'lamp_spot',    label: '🔥 알코올 램프',  x: 30, y: 55, w: 11, h: 28, hideWhen: f => f.lampPicked },
      { id: 'music_box',    label: '🎵 자개 오르골',  x: 53, y: 67, w: 18, h: 20 },
    ],
    W: [
      { id: 'wash_mirror',   label: '🪞 김 서린 거울', x: 23, y: 16, w: 15, h: 36 },
      { id: 'station_panel', label: '🔔 역 정차벨',   x: 61, y: 23, w: 18, h: 40 },
    ],
    N: [
      { id: 'cabin_door', label: '🚪 특실 출입문 · 비상 레버', x: 38, y: 18, w: 36, h: 72 },
    ],
  };

  let ov = null, st = null, combineMode = false, combineA = null;

  function loadSave() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (raw && raw.flags && Array.isArray(raw.inv) && Array.isArray(raw.stationSeq) && E.WALLS.includes(raw.wall)) return raw;
      return null;
    } catch (e) { return null; }
  }
  function saveNow() {
    try { if (st) localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function injectCss() {
    if (document.getElementById('ep3Css')) return;
    const s = document.createElement('style');
    s.id = 'ep3Css';
    s.textContent = `
      .ep3-ov{position:fixed;inset:0;z-index:48;background:#120b09;color:#f8f1e7;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 6px) 10px calc(env(safe-area-inset-bottom,0px) + 8px);gap:8px;overflow:hidden}
      .ep3-ov[hidden]{display:none!important}
      .ep3-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;max-width:980px;width:100%;margin:0 auto}
      .ep3-vp{position:relative;max-width:960px;width:100%;flex:1;min-height:0;margin:0 auto;border-radius:14px;overflow:hidden;border:1.5px solid rgba(251,191,36,.38);background:#0a0605;display:grid;place-items:center}
      .ep3-vp img{width:100%;height:100%;object-fit:contain;display:block}
      .ep3-hs{position:absolute;border:1.5px dashed rgba(251,191,36,.68);background:rgba(20,11,8,.36);border-radius:10px;cursor:pointer;color:#fde68a;font:700 12px inherit;display:flex;align-items:flex-end;justify-content:center;padding:4px;text-shadow:0 1px 4px #000;transition:background .14s,border-color .14s}
      .ep3-hs:hover{background:rgba(251,191,36,.22);border-color:#fde047}
      .ep3-nav{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:58px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(18,11,9,.82);color:#fff;font-size:20px;cursor:pointer;z-index:5}
      .ep3-nav.l{left:8px}.ep3-nav.r{right:8px}
      .ep3-zoom{position:absolute;inset:0;z-index:8;background:rgba(12,7,6,.93);backdrop-filter:blur(6px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;gap:12px;text-align:center;overflow:auto}
      .ep3-zoom[hidden]{display:none!important}
      .ep3-msg{max-width:960px;width:100%;margin:0 auto;padding:9px 13px;border-radius:10px;background:rgba(30,18,14,.92);border:1px solid rgba(251,191,36,.26);font-size:13.5px;color:#f5e6d3;text-align:center}
      .ep3-inv{max-width:960px;width:100%;margin:0 auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 8px;border-radius:11px;background:rgba(30,18,14,.88);border:1px solid rgba(251,191,36,.22)}
      .ep3-it{padding:6px 10px;border-radius:9px;border:1.5px solid rgba(251,191,36,.32);background:#251510;color:#fff;font:700 12.5px inherit;cursor:pointer}
      .ep3-it.sel{border-color:#fde047;background:rgba(251,191,36,.26);color:#fef08a}
      .ep3-dial{display:flex;gap:8px;align-items:center;justify-content:center}
      .ep3-dial input{width:144px;text-align:center;font:800 24px monospace;letter-spacing:.25em;padding:8px 12px;border-radius:10px;background:#160c09;border:2px solid #f59e0b;color:#fde047}
    `;
    document.head.appendChild(s);
  }

  function applyRes(r) {
    st = r.state;
    saveNow();
    sfx(r.sfx);
    $('ep3Msg').textContent = r.msg;
    if (st.flags.escaped) {
      try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      if (window.GRank && GRank.result) {
        try { GRank.result('escape', { mode: 'ai', tier: 'ep3', res: 'w', score: Math.max(10, 100 - st.hintsUsed * 15) }); } catch (e) {}
      }
    }
    render();
  }

  function renderZoom() {
    const z = $('ep3Zoom');
    if (st.flags.escaped) {
      z.hidden = false;
      z.innerHTML = `<h2 style="margin:0;color:#fde047">🚂 EP.03 밤기차 특실 탈출 성공!</h2>
        <p style="color:#e2d4c3;max-width:430px;margin:0">특실 문이 열리고 사라진 승객의 단서를 손에 넣었습니다! (행동 ${st.moves}회 · 힌트 ${st.hintsUsed}회)</p>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn primary" id="ep3Again">↺ EP.03 다시 하기</button>
          <button type="button" class="btn" id="ep3ExitWin">🏠 에피소드 선택</button>
        </div>`;
      $('ep3Again').onclick = () => { st = E.initialState(); saveNow(); render(); };
      $('ep3ExitWin').onclick = () => { ov.hidden = true; };
      return;
    }
    if (!st.zoom) { z.hidden = true; return; }
    z.hidden = false;
    const f = st.flags;
    let body = '';
    if (st.zoom === 'manifest') {
      body = `<h3 style="margin:0;color:#fde68a">📜 특실 승객 명부 & 급행 노선표</h3>
        <div style="max-width:430px;padding:14px;border-radius:12px;background:rgba(255,244,224,.1);border:1px solid rgba(251,191,36,.42);line-height:1.75;font-size:14px">
          "경부선 심야 특급 정차 순서: <b>① 서울 → ② 대전 → ③ 대구 → ④ 부산</b><br><br>
          동쪽 창문 서리에 따뜻한 <b>알코올 램프</b>를 대면 가방 다이얼 번호가 드러난다.<br>
          특실 문 발차 번호는 <b>황동 펀치</b>로 찢긴 승차권을 천공해야 확인된다."
        </div>`;
    } else if (st.zoom === 'window') {
      body = `<h3 style="margin:0;color:#7dd3fc">❄️ 서리가 녹은 설경 창문</h3>
        <div style="width:220px;height:150px;border-radius:16px;background:radial-gradient(circle,#1e3a5f,#040a18);border:4px solid #d97706;display:grid;place-items:center;box-shadow:0 0 32px rgba(125,211,252,.45)">
          <div style="font:900 44px monospace;color:#bae6fd;letter-spacing:.18em;text-shadow:0 0 14px #38bdf8">835</div>
        </div>
        <p style="margin:0;color:#bae6fd">얼음 서리 아래 숨겨져 있던 3자리 숫자 <b>835</b>!</p>`;
    } else if (st.zoom === 'suitcase') {
      body = `<h3 style="margin:0;color:#fde68a">🧳 가죽 여행 가방 (3자리 다이얼)</h3>` + (f.suitcaseOpen
        ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
            ${!f.boxKeyPicked ? `<button type="button" class="btn primary" data-take="box_key">🔑 오르골 열쇠 꺼내기</button>` : ''}
            ${!f.ticketPicked ? `<button type="button" class="btn primary" data-take="torn_ticket">🎟️ 찢긴 특실 승차권 꺼내기</button>` : ''}
            ${f.boxKeyPicked && f.ticketPicked ? `<span style="color:#a89b8c">여행 가방이 비어 있습니다.</span>` : ''}
          </div>`
        : `<form class="ep3-dial" id="ep3SuitF"><input type="text" id="ep3SuitIn" maxlength="3" inputmode="numeric" placeholder="000"><button type="submit" class="btn primary">열기</button></form>`);
    } else if (st.zoom === 'musicbox') {
      body = `<h3 style="margin:0;color:#fde68a">🎵 열린 자개 오르골</h3>` +
        (!f.badgePicked ? `<button type="button" class="btn primary" data-take="conductor_badge">🪙 은빛 차장 뱃지 꺼내기</button>` : `<span style="color:#a89b8c">잔잔한 멜로디만 남았습니다.</span>`);
    } else if (st.zoom === 'stations') {
      body = `<h3 style="margin:0;color:#fde68a">🔔 경부선 급행 정차벨 (${st.stationSeq.length}/4)</h3>
        <p style="margin:0;color:#cbbba8;font-size:13px">출발지부터 종착역 순서대로 4개 역을 누르세요.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
          ${[['daegu', '🔔 대구'], ['seoul', '🔔 서울'], ['busan', '🔔 부산'], ['daejeon', '🔔 대전']].map(([id, lb]) =>
            `<button type="button" class="btn${st.stationSeq.includes(id) ? ' primary' : ''}" data-st="${id}">${lb}</button>`).join('')}
        </div>
        ${f.stationsSolved ? (f.masterKeyPicked ? `<p style="color:#6ee7b7">비밀 칸은 비어 있습니다.</p>` : `<button type="button" class="btn primary" data-take="master_key">🗝️ 특실 마스터키 줍기</button>`) : ''}`;
    } else if (st.zoom === 'door') {
      body = `<h3 style="margin:0;color:#fde68a">🚪 특실 출입문 · 비상 레버</h3>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;font-size:13px">
          <span class="pill">🗝️ 마스터키: ${f.doorKeyDone ? '✅ 해제됨' : '잠김'}</span>
          <span class="pill">🪙 차장 뱃지: ${f.doorBadgeDone ? '✅ 장착됨' : '비어 있음'}</span>
        </div>
        <p style="margin:0;color:#cbbba8;font-size:13px">두 부품을 문에 끼운 뒤, 천공 승차권의 4자리 발차 번호를 입력하세요.</p>
        <form class="ep3-dial" id="ep3DoorF"><input type="text" id="ep3DoorIn" maxlength="4" inputmode="numeric" placeholder="0000"><button type="submit" class="btn primary">문 열기!</button></form>`;
    }
    z.innerHTML = `<button type="button" class="btn" id="ep3ZoomX" style="align-self:flex-start">← 물러나기</button>${body}`;
    $('ep3ZoomX').onclick = () => { st.zoom = null; render(); };
    z.querySelectorAll('[data-st]').forEach(b => { b.onclick = () => applyRes(E.pressStation(st, b.dataset.st)); });
    z.querySelectorAll('[data-take]').forEach(b => { b.onclick = () => applyRes(E.takeItem(st, b.dataset.take)); });
    if ($('ep3SuitF')) $('ep3SuitF').onsubmit = e => { e.preventDefault(); applyRes(E.submitSuitcaseCode(st, $('ep3SuitIn').value)); };
    if ($('ep3DoorF')) $('ep3DoorF').onsubmit = e => { e.preventDefault(); applyRes(E.submitDoorCode(st, $('ep3DoorIn').value)); };
  }

  function render() {
    if (!st) return;
    $('ep3WallLbl').textContent = E.WALL_NAMES[st.wall];
    ov.querySelectorAll('[data-w]').forEach(b => {
      const on = b.dataset.w === st.wall;
      b.classList.toggle('primary', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('ep3Img').src = WALL_IMG[st.wall];
    const hsBox = $('ep3Hs');
    hsBox.innerHTML = (HOTSPOTS[st.wall] || [])
      .filter(h => !h.hideWhen || !h.hideWhen(st.flags))
      .map(h => `<button type="button" class="ep3-hs" data-spot="${h.id}" style="left:${h.x}%;top:${h.y}%;width:${h.w}%;height:${h.h}%">${h.label}</button>`).join('');
    hsBox.querySelectorAll('.ep3-hs').forEach(b => { b.onclick = () => applyRes(E.inspectSpot(st, b.dataset.spot)); });

    const invBox = $('ep3InvItems');
    invBox.innerHTML = st.inv.length
      ? st.inv.map(id => {
          const it = E.ITEMS[id];
          const sel = st.selected === id || combineA === id;
          return `<button type="button" class="ep3-it${sel ? ' sel' : ''}" data-id="${id}">${it.icon} ${it.name}</button>`;
        }).join('')
      : `<span style="font-size:12px;color:#a89b8c">가방이 비어 있어요. 특실 안의 물건을 눌러 단서를 찾으세요.</span>`;
    invBox.querySelectorAll('.ep3-it').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id;
        if (combineMode) {
          if (!combineA) { combineA = id; $('ep3Msg').textContent = `🔗 ${E.ITEMS[id].name} 선택 — 합칠 두 번째 물건을 고르세요.`; render(); }
          else { const a = combineA; combineA = null; combineMode = false; $('ep3CombBtn').setAttribute('aria-pressed', 'false'); applyRes(E.combineItems(st, a, id)); }
        } else {
          applyRes(E.selectItem(st, id));
        }
      };
    });
    renderZoom();
  }

  function ensureOv() {
    if (ov) return;
    injectCss();
    ov = document.createElement('section');
    ov.className = 'ep3-ov';
    ov.id = 'ep3View';
    ov.hidden = true;
    ov.innerHTML = `
      <div class="ep3-bar">
        <button type="button" class="btn" id="ep3Back">‹ 에피소드</button>
        <b id="ep3WallLbl" style="font-size:14.5px;color:#fde68a">남쪽 · 침대석과 여행 가방</b>
        <div style="display:flex;gap:4px">
          ${E.WALLS.map(w => `<button type="button" class="btn" data-w="${w}" style="padding:5px 9px;font-size:12px">${w}</button>`).join('')}
        </div>
      </div>
      <div class="ep3-vp">
        <img id="ep3Img" alt="밤기차 특실 벽면">
        <div id="ep3Hs" style="position:absolute;inset:0"></div>
        <button type="button" class="ep3-nav l" id="ep3L" aria-label="왼쪽">◀</button>
        <button type="button" class="ep3-nav r" id="ep3R" aria-label="오른쪽">▶</button>
        <div class="ep3-zoom" id="ep3Zoom" hidden></div>
      </div>
      <div class="ep3-msg" id="ep3Msg">눈보라 속을 달리는 밤기차 7호 특실. 문이 잠겨 있다! 단서를 찾아 탈출하자.</div>
      <div class="ep3-inv">
        <button type="button" class="btn" id="ep3CombBtn" aria-pressed="false" style="padding:6px 10px;font-size:12px">🔗 합치기</button>
        <button type="button" class="btn" id="ep3HintBtn" style="padding:6px 10px;font-size:12px">🧑‍🏫 힌트</button>
        <div id="ep3InvItems" style="display:flex;gap:6px;flex-wrap:wrap;flex:1"></div>
      </div>`;
    document.body.appendChild(ov);
    $('ep3Back').onclick = () => { ov.hidden = true; };
    $('ep3L').onclick = () => applyRes(E.turnWall(st, -1));
    $('ep3R').onclick = () => applyRes(E.turnWall(st, 1));
    ov.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => applyRes(E.turnWall(st, b.dataset.w)); });
    $('ep3CombBtn').onclick = () => {
      combineMode = !combineMode; combineA = null;
      $('ep3CombBtn').setAttribute('aria-pressed', String(combineMode));
      $('ep3Msg').textContent = combineMode ? '🔗 합칠 첫 번째 물건을 가방에서 고르세요.' : '합치기를 취소했습니다.';
      render();
    };
    $('ep3HintBtn').onclick = () => {
      st.hintsUsed++; saveNow();
      $('ep3Msg').textContent = '🧑‍🏫 힌트: ' + E.getHint(st);
      sfx('tap');
    };
  }

  function open(reset = false) {
    ensureOv();
    st = (!reset && loadSave()) || E.initialState();
    ov.hidden = false;
    render();
  }

  const btn = $('startEp3Btn');
  if (btn) btn.onclick = () => open(false);
  window.EscapeEP3UI = { open };
})();
