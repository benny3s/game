/* 방탈출 EP.02 UI 컨트롤러 (escape/ep2-ui.js) — "잠긴 천문대의 별자리 시계"
   · EP.01 코드를 전혀 건드리지 않고 독립 뷰포트·인벤토리·줌인·자동저장으로 완벽 동작 */
(() => {
  'use strict';
  const E = window.EscapeEP2;
  if (!E) return;
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'escape.ep2.save.v1';
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k === 'pickup' || k === 'unlock' || k === 'combine' || k === 'magic' ? 'good' : k === 'err' || k === 'lock' ? 'bad' : k === 'escape' ? 'win' : 'tap'); } catch (e) {} };

  const WALL_IMG = {
    N: 'assets/ep2_north.jpg?v=1',
    E: 'assets/ep2_east.jpg?v=1',
    S: 'assets/ep2_south.jpg?v=1',
    W: 'assets/ep2_west.jpg?v=1',
  };
  const HOTSPOTS = {
    S: [
      { id: 'journal',     label: '📜 관측 일지',  x: 40, y: 49, w: 18, h: 16 },
      { id: 'lens_spot',   label: '🔭 황동 렌즈',  x: 52, y: 50, w: 11, h: 12, hideWhen: f => f.lensPicked },
      { id: 'desk_drawer', label: '🗄️ 잠긴 서랍',  x: 58, y: 61, w: 12, h: 15 },
    ],
    E: [
      { id: 'orrery', label: '🪐 행성 모형 오르골', x: 54, y: 28, w: 28, h: 44 },
    ],
    W: [
      { id: 'telescope',  label: '🔭 대형 망원경', x: 24, y: 24, w: 40, h: 52 },
      { id: 'star_chest', label: '🧰 성도 금고',   x: 64, y: 54, w: 22, h: 28 },
    ],
    N: [
      { id: 'dome_door', label: '🚪 돔 출구 · 별자리 시계', x: 38, y: 26, w: 24, h: 62 },
    ],
  };

  let ov = null, st = null, combineMode = false, combineA = null;

  function loadSave() {
    try { const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return raw && raw.flags ? raw : null; } catch (e) { return null; }
  }
  function saveNow() {
    try { if (st) localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function injectCss() {
    if (document.getElementById('ep2Css')) return;
    const s = document.createElement('style');
    s.id = 'ep2Css';
    s.textContent = `
      .ep2-ov{position:fixed;inset:0;z-index:48;background:#090d1a;color:#f1f5f9;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 6px) 10px calc(env(safe-area-inset-bottom,0px) + 8px);gap:8px;overflow:hidden}
      .ep2-ov[hidden]{display:none!important}
      .ep2-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;max-width:980px;width:100%;margin:0 auto}
      .ep2-vp{position:relative;max-width:960px;width:100%;flex:1;min-height:0;margin:0 auto;border-radius:14px;overflow:hidden;border:1.5px solid rgba(125,211,252,.35);background:#050814;display:grid;place-items:center}
      .ep2-vp img{width:100%;height:100%;object-fit:contain;display:block}
      .ep2-hs{position:absolute;border:1.5px dashed rgba(251,191,36,.65);background:rgba(15,23,42,.35);border-radius:10px;cursor:pointer;color:#fde68a;font:700 12px inherit;display:flex;align-items:flex-end;justify-content:center;padding:4px;text-shadow:0 1px 4px #000;transition:background .14s,border-color .14s}
      .ep2-hs:hover{background:rgba(251,191,36,.2);border-color:#fde047}
      .ep2-nav{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:58px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(9,13,26,.78);color:#fff;font-size:20px;cursor:pointer;z-index:5}
      .ep2-nav.l{left:8px}.ep2-nav.r{right:8px}
      .ep2-zoom{position:absolute;inset:0;z-index:8;background:rgba(6,10,22,.92);backdrop-filter:blur(6px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;gap:12px;text-align:center;overflow:auto}
      .ep2-zoom[hidden]{display:none!important}
      .ep2-msg{max-width:960px;width:100%;margin:0 auto;padding:9px 13px;border-radius:10px;background:rgba(15,23,42,.92);border:1px solid rgba(148,163,184,.25);font-size:13.5px;color:#e2e8f0;text-align:center}
      .ep2-inv{max-width:960px;width:100%;margin:0 auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 8px;border-radius:11px;background:rgba(15,23,42,.88);border:1px solid rgba(148,163,184,.2)}
      .ep2-it{padding:6px 10px;border-radius:9px;border:1.5px solid rgba(148,163,184,.3);background:#162033;color:#fff;font:700 12.5px inherit;cursor:pointer}
      .ep2-it.sel{border-color:#fde047;background:rgba(251,191,36,.22);color:#fef08a}
      .ep2-dial{display:flex;gap:8px;align-items:center;justify-content:center}
      .ep2-dial input{width:140px;text-align:center;font:800 24px monospace;letter-spacing:.25em;padding:8px 12px;border-radius:10px;background:#0d1526;border:2px solid #38bdf8;color:#fde047}
    `;
    document.head.appendChild(s);
  }

  function applyRes(r) {
    st = r.state;
    saveNow();
    sfx(r.sfx);
    $('ep2Msg').textContent = r.msg;
    if (st.flags.escaped) {
      try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      if (window.GRank && GRank.result) {
        try { GRank.result('escape', { mode: 'ai', tier: 'ep2', res: 'w', score: Math.max(10, 100 - st.hintsUsed * 15) }); } catch (e) {}
      }
    }
    render();
  }

  function renderZoom() {
    const z = $('ep2Zoom');
    if (st.flags.escaped) {
      z.hidden = false;
      z.innerHTML = `<h2 style="margin:0;color:#fde047">🌌 EP.02 잠긴 천문대 탈출 성공!</h2>
        <p style="color:#cbd5e1;max-width:420px;margin:0">별자리 시계가 울리며 천문대 돔이 밤하늘을 향해 열렸습니다! (행동 ${st.moves}회 · 힌트 ${st.hintsUsed}회)</p>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn primary" id="ep2Again">↺ EP.02 다시 하기</button>
          <button type="button" class="btn" id="ep2ExitWin">🏠 에피소드 선택</button>
        </div>`;
      $('ep2Again').onclick = () => { st = E.initialState(); saveNow(); render(); };
      $('ep2ExitWin').onclick = () => { ov.hidden = true; };
      return;
    }
    if (!st.zoom) { z.hidden = true; return; }
    z.hidden = false;
    const f = st.flags;
    let body = '';
    if (st.zoom === 'journal') {
      body = `<h3 style="margin:0;color:#fde68a">📜 천문학자의 관측 일지</h3>
        <div style="max-width:420px;padding:14px;border-radius:12px;background:rgba(255,248,230,.1);border:1px solid rgba(251,191,36,.4);line-height:1.7;font-size:14px">
          "돔의 별자리 시계는 세 별자리의 빛나는 별 개수 순서대로 열린다.<br>
          <b>① 북극성(4) → ② 오리온(7) → ③ 카시오페이아(5)</b><br><br>
          어두운 망원경으로 성도 좌표를 보려면 <b>황동 렌즈</b>에 동쪽 행성 모형 속 <b>축광 크리스털</b>을 결합하라."
        </div>`;
    } else if (st.zoom === 'orrery') {
      body = `<h3 style="margin:0;color:#fde68a">🪐 태양계 행성 모형</h3>
        <p style="margin:0;color:#94a3b8;font-size:13px">태양에서 가까운 순서대로 4개 행성을 눌러 정렬하세요 (${st.orrerySeq.length}/4)</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
          ${[['mars', '🔴 화성'], ['mercury', '⚪ 수성'], ['earth', '🌍 지구'], ['venus', '🟡 금성']].map(([id, lb]) =>
            `<button type="button" class="btn${st.orrerySeq.includes(id) ? ' primary' : ''}" data-pl="${id}">${lb}</button>`).join('')}
        </div>
        ${f.orrerySolved ? (f.crystalPicked ? `<p style="color:#6ee7b7">비밀 칸은 비어 있습니다.</p>` : `<button type="button" class="btn primary" data-take="glow_crystal">💎 축광 크리스털 줍기</button>`) : ''}`;
    } else if (st.zoom === 'telescope') {
      body = `<h3 style="margin:0;color:#38bdf8">🔭 대형 망원경 시야</h3>
        <div style="width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,#1e3a8a,#020617);border:4px solid #fbbf24;display:grid;place-items:center;box-shadow:0 0 36px rgba(56,189,248,.5)">
          <div style="font:900 38px monospace;color:#7dd3fc;letter-spacing:.15em;text-shadow:0 0 14px #38bdf8">7249</div>
        </div>
        <p style="margin:0;color:#bae6fd">밤하늘 성도 좌표 <b>7249</b>가 푸르게 빛나고 있다!</p>`;
    } else if (st.zoom === 'chest') {
      body = `<h3 style="margin:0;color:#fde68a">🧰 성도 금고 (4자리 다이얼)</h3>` + (f.chestOpen
        ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
            ${!f.keyPicked ? `<button type="button" class="btn primary" data-take="astro_key">🔑 천문 열쇠 줍기</button>` : ''}
            ${!f.gearPicked ? `<button type="button" class="btn primary" data-take="brass_gear">⚙️ 황동 톱니바퀴 줍기</button>` : ''}
            ${f.keyPicked && f.gearPicked ? `<span style="color:#94a3b8">금고가 비어 있습니다.</span>` : ''}
          </div>`
        : `<form class="ep2-dial" id="ep2ChestF"><input type="text" id="ep2ChestIn" maxlength="4" inputmode="numeric" placeholder="0000"><button type="submit" class="btn primary">열기</button></form>`);
    } else if (st.zoom === 'drawer') {
      body = `<h3 style="margin:0;color:#fde68a">🗄️ 열린 책상 서랍</h3>` +
        (!f.moonPicked ? `<button type="button" class="btn primary" data-take="moon_plate">🌙 은빛 초승달 판 줍기</button>` : `<span style="color:#94a3b8">비어 있습니다.</span>`);
    } else if (st.zoom === 'door') {
      body = `<h3 style="margin:0;color:#fde68a">🚪 돔 출구 · 별자리 시계</h3>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;font-size:13px">
          <span class="pill">⚙️ 톱니: ${f.doorGearDone ? '✅ 장착됨' : '비어 있음'}</span>
          <span class="pill">🌙 초승달 판: ${f.doorMoonDone ? '✅ 장착됨' : '비어 있음'}</span>
        </div>
        <p style="margin:0;color:#94a3b8;font-size:13px">부품 두 개를 가방에서 골라 문에 끼운 뒤, 3자리 별자리 숫자를 입력하세요.</p>
        <form class="ep2-dial" id="ep2DoorF"><input type="text" id="ep2DoorIn" maxlength="3" inputmode="numeric" placeholder="000"><button type="submit" class="btn primary">돔 열기!</button></form>`;
    }
    z.innerHTML = `<button type="button" class="btn" id="ep2ZoomX" style="align-self:flex-start">← 물러나기</button>${body}`;
    $('ep2ZoomX').onclick = () => { st.zoom = null; render(); };
    z.querySelectorAll('[data-pl]').forEach(b => { b.onclick = () => applyRes(E.pressOrrery(st, b.dataset.pl)); });
    z.querySelectorAll('[data-take]').forEach(b => { b.onclick = () => applyRes(E.takeItem(st, b.dataset.take)); });
    if ($('ep2ChestF')) $('ep2ChestF').onsubmit = e => { e.preventDefault(); applyRes(E.submitChestCode(st, $('ep2ChestIn').value)); };
    if ($('ep2DoorF')) $('ep2DoorF').onsubmit = e => { e.preventDefault(); applyRes(E.submitDoorCode(st, $('ep2DoorIn').value)); };
  }

  function render() {
    if (!st) return;
    $('ep2WallLbl').textContent = E.WALL_NAMES[st.wall];
    ov.querySelectorAll('[data-w]').forEach(b => {
      const on = b.dataset.w === st.wall;
      b.classList.toggle('primary', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('ep2Img').src = WALL_IMG[st.wall];
    const hsBox = $('ep2Hs');
    hsBox.innerHTML = (HOTSPOTS[st.wall] || [])
      .filter(h => !h.hideWhen || !h.hideWhen(st.flags))
      .map(h => `<button type="button" class="ep2-hs" data-spot="${h.id}" style="left:${h.x}%;top:${h.y}%;width:${h.w}%;height:${h.h}%">${h.label}</button>`).join('');
    hsBox.querySelectorAll('.ep2-hs').forEach(b => { b.onclick = () => applyRes(E.inspectSpot(st, b.dataset.spot)); });

    const invBox = $('ep2InvItems');
    invBox.innerHTML = st.inv.length
      ? st.inv.map(id => {
          const it = E.ITEMS[id];
          const sel = st.selected === id || combineA === id;
          return `<button type="button" class="ep2-it${sel ? ' sel' : ''}" data-id="${id}">${it.icon} ${it.name}</button>`;
        }).join('')
      : `<span style="font-size:12px;color:#94a3b8">가방이 비어 있어요. 화면의 물건을 눌러 살펴보세요.</span>`;
    invBox.querySelectorAll('.ep2-it').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id;
        if (combineMode) {
          if (!combineA) { combineA = id; $('ep2Msg').textContent = `🔗 ${E.ITEMS[id].name} 선택 — 합칠 두 번째 물건을 고르세요.`; render(); }
          else { const a = combineA; combineA = null; combineMode = false; $('ep2CombBtn').setAttribute('aria-pressed', 'false'); applyRes(E.combineItems(st, a, id)); }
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
    ov.className = 'ep2-ov';
    ov.id = 'ep2View';
    ov.hidden = true;
    ov.innerHTML = `
      <div class="ep2-bar">
        <button type="button" class="btn" id="ep2Back">‹ 에피소드</button>
        <b id="ep2WallLbl" style="font-size:14.5px;color:#fde68a">남쪽 · 천문학자의 책상</b>
        <div style="display:flex;gap:4px">
          ${E.WALLS.map(w => `<button type="button" class="btn" data-w="${w}" style="padding:5px 9px;font-size:12px">${w}</button>`).join('')}
        </div>
      </div>
      <div class="ep2-vp">
        <img id="ep2Img" alt="천문대 벽면">
        <div id="ep2Hs" style="position:absolute;inset:0"></div>
        <button type="button" class="ep2-nav l" id="ep2L" aria-label="왼쪽">◀</button>
        <button type="button" class="ep2-nav r" id="ep2R" aria-label="오른쪽">▶</button>
        <div class="ep2-zoom" id="ep2Zoom" hidden></div>
      </div>
      <div class="ep2-msg" id="ep2Msg">잠긴 천문대 안, 별빛만이 희미하다. 책상 위부터 살펴보자.</div>
      <div class="ep2-inv">
        <button type="button" class="btn" id="ep2CombBtn" aria-pressed="false" style="padding:6px 10px;font-size:12px">🔗 합치기</button>
        <button type="button" class="btn" id="ep2HintBtn" style="padding:6px 10px;font-size:12px">🧑‍🏫 힌트</button>
        <div id="ep2InvItems" style="display:flex;gap:6px;flex-wrap:wrap;flex:1"></div>
      </div>`;
    document.body.appendChild(ov);
    $('ep2Back').onclick = () => { ov.hidden = true; };
    $('ep2L').onclick = () => applyRes(E.turnWall(st, -1));
    $('ep2R').onclick = () => applyRes(E.turnWall(st, 1));
    ov.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => applyRes(E.turnWall(st, b.dataset.w)); });
    $('ep2CombBtn').onclick = () => {
      combineMode = !combineMode; combineA = null;
      $('ep2CombBtn').setAttribute('aria-pressed', String(combineMode));
      $('ep2Msg').textContent = combineMode ? '🔗 합칠 첫 번째 물건을 가방에서 고르세요.' : '합치기를 취소했습니다.';
      render();
    };
    $('ep2HintBtn').onclick = () => {
      st.hintsUsed++; saveNow();
      $('ep2Msg').textContent = '🧑‍🏫 힌트: ' + E.getHint(st);
      sfx('tap');
    };
  }

  function open(reset = false) {
    ensureOv();
    st = (!reset && loadSave()) || E.initialState();
    ov.hidden = false;
    render();
  }

  const btn = $('startEp2Btn');
  if (btn) btn.onclick = () => open(false);
  window.EscapeEP2UI = { open };
})();
