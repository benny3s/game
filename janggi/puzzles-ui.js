/* 장기 오늘의 묘수·외통수 풀이 UI (janggi/puzzles-ui.js) — 기존 대국과 완전 분리된 독립 오버레이 */
(() => {
  'use strict';
  const Core = window.JanggiCore;
  const P = window.JanggiPuzzles;
  const BoardView = window.JanggiBoard;
  if (!Core || !P || !BoardView) return;

  const $ = id => document.getElementById(id);
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const CAT_KO = { all: `전체 (${P.PUZZLES.length})`, mate1: '👑 1수 외통', mate2: '⚔️ 2수 외통', tactic: '🎯 포·차·마 묘수' };

  let overlay = null, board = null;
  let cat = 'all', idx = 0, stepIdx = 0, state = null, curPuzzle = null, busy = false, loadSeq = 0;
  let streak = 0, solvedSet = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem('janggi.puzzles.v1') || '{}');
    if (Array.isArray(saved.solved)) solvedSet = new Set(saved.solved);
    streak = Number(saved.streak) || 0;
  } catch (e) {}
  function saveProg() {
    try { localStorage.setItem('janggi.puzzles.v1', JSON.stringify({ solved: [...solvedSet], streak })); } catch (e) {}
  }

  function injectCss() {
    if (document.getElementById('jgPzCss')) return;
    const s = document.createElement('style');
    s.id = 'jgPzCss';
    s.textContent = `
      .jgpz-ov{position:fixed;inset:0;z-index:45;background:radial-gradient(120% 90% at 50% 0%,#352012,#140c06);color:#fbf3e4;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px calc(env(safe-area-inset-bottom,0px) + 12px);gap:8px;overflow:auto}
      .jgpz-ov[hidden]{display:none!important}
      .jgpz-bar{max-width:740px;width:100%;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .jgpz-cats{max-width:740px;width:100%;margin:0 auto;display:flex;gap:5px;flex-wrap:wrap;justify-content:center}
      .jgpz-cats button{padding:5px 10px;border-radius:99px;border:1px solid rgba(232,176,74,.32);background:rgba(30,17,10,.72);color:#e2c9a2;font:700 12px inherit;cursor:pointer}
      .jgpz-cats button.on{background:#b45309;border-color:#fde68a;color:#fff}
      .jgpz-stage{max-width:460px;width:100%;margin:0 auto;display:grid;gap:8px}
      .jgpz-head{padding:9px 13px;border-radius:12px;background:rgba(30,17,10,.88);border:1px solid rgba(232,176,74,.28);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .jgpz-head b{font-size:15px;color:#fde68a}
      .jgpz-head small{font-size:12px;color:#fcd9a8}
      .jgpz-board{position:relative;width:min(380px,calc(100vw - 28px));aspect-ratio:9/10;margin:0 auto;border-radius:10px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.6),0 0 0 3px #4a2a14,0 0 0 5px rgba(232,176,74,.4);--arrow:#f59e0b}
      .jgpz-msg{text-align:center;min-height:24px;font:700 14px inherit;color:#fbf3e4}
      .jgpz-msg.ok{color:#6ee7b7}.jgpz-msg.bad{color:#fca5a5}
      .jgpz-acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
    `;
    document.head.appendChild(s);
  }

  function listNow() { return P.byCategory(cat); }

  function canPick(sq) {
    if (!state || !curPuzzle || busy || state.over || stepIdx >= curPuzzle.sol.length) return false;
    return Core.legal(state, sq).length > 0;
  }

  function targetsOf(sq) {
    if (!canPick(sq)) return [];
    return Core.legal(state, sq).map(m => ({ to: m.to, cap: !!m.captured }));
  }

  function syncBoard(mv) {
    if (!board || !state) return;
    board.set(Core.board(state), mv);
    board.setMarks({
      last: state.last && state.last.from != null ? [state.last.from, state.last.to] : null,
      check: state.check ? Core.lo.kingSq(state.b, state.turn) : -1,
    });
  }

  function loadPuzzle(i) {
    const list = listNow();
    idx = ((i % list.length) + list.length) % list.length;
    curPuzzle = list[idx];
    stepIdx = 0;
    busy = false;
    loadSeq++;
    state = Core.create({ fen: curPuzzle.fen, rules: { bik: 'off', pass: false, limit: 200 } });
    const side = Core.turn(state);
    board.clearSel();
    board.setFlip(side === Core.HAN);
    board.setArrow(null);
    syncBoard(null);
    const isDaily = P.PUZZLES[P.dailyIndex()].id === curPuzzle.id;
    $('jgPzTitle').textContent = `${isDaily ? '🗓️ 오늘의 묘수 · ' : ''}${curPuzzle.title}`;
    $('jgPzMeta').textContent = `${side === Core.CHO ? '🟢 초(楚) 차례' : '🔴 한(漢) 차례'} · ${idx + 1}/${list.length} · ${solvedSet.has(curPuzzle.id) ? '✅ 해결함' : '도전 중'}`;
    $('jgPzStreak').textContent = `🔥 ${streak}연속 · ✅ ${solvedSet.size}/${P.PUZZLES.length}`;
    const m = $('jgPzMsg');
    m.className = 'jgpz-msg';
    m.textContent = `${side === Core.CHO ? '초' : '한'}의 결정적인 한 수를 찾아 두세요!`;
  }

  function onUserMove(from, to) {
    if (!state || !curPuzzle || busy || stepIdx >= curPuzzle.sol.length) return;
    const uci = Core.sqName(from) + Core.sqName(to);
    const want = curPuzzle.sol[stepIdx];
    const m = $('jgPzMsg');

    let isRight = uci === want;
    if (!isRight && curPuzzle.cat === 'mate1') {
      const t = Core.fastClone(state);
      const ev = Core.step(t, uci);
      if (ev[0] && ev[0].type === 'move' && t.reason === 'mate') isRight = true;
    }

    if (!isRight) {
      sfx('bad');
      streak = 0; saveProg();
      $('jgPzStreak').textContent = `🔥 ${streak}연속 · ✅ ${solvedSet.size}/${P.PUZZLES.length}`;
      m.className = 'jgpz-msg bad';
      m.textContent = '아쉬워요! 다른 외통·묘수를 찾아 보세요. (막히면 💡 힌트)';
      syncBoard(null);
      return;
    }

    const ev = Core.step(state, uci);
    board.setArrow(null);
    stepIdx++;
    sfx('good');
    syncBoard({ from, to });

    if (stepIdx >= curPuzzle.sol.length) {
      solvedSet.add(curPuzzle.id);
      streak++;
      saveProg();
      sfx('win');
      try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      m.className = 'jgpz-msg ok';
      m.textContent = `🎉 외통·정답! "${curPuzzle.title}" 해결!`;
      $('jgPzStreak').textContent = `🔥 ${streak}연속 · ✅ ${solvedSet.size}/${P.PUZZLES.length}`;
      $('jgPzMeta').textContent = `✅ 해결함 · ${idx + 1}/${listNow().length}`;
      if (window.GRank && GRank.result) {
        try { GRank.result('janggi', { mode: 'ai', tier: 'puzzle', res: 'w', score: 1 }); } catch (e) {}
      }
      return;
    }

    busy = true;
    const mySeq = loadSeq;
    m.className = 'jgpz-msg ok';
    m.textContent = '👍 장군! 상대가 응수합니다…';
    setTimeout(() => {
      if (mySeq !== loadSeq || !state || !curPuzzle || stepIdx >= curPuzzle.sol.length) return;
      const ruci = curPuzzle.sol[stepIdx];
      const rf = Core.parseSq(ruci.slice(0, 2)), rt = Core.parseSq(ruci.slice(2, 4));
      Core.step(state, ruci);
      stepIdx++;
      busy = false;
      sfx('tap');
      syncBoard({ from: rf, to: rt });
      m.className = 'jgpz-msg';
      m.textContent = '마무리 2번째 외통 결정타를 두세요!';
    }, 520);
  }

  function ensureOverlay() {
    if (overlay) return;
    injectCss();
    overlay = document.createElement('section');
    overlay.className = 'jgpz-ov';
    overlay.id = 'janggiPuzzleView';
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="jgpz-bar">
        <button type="button" class="btn" id="jgPzClose">‹ 장기 메뉴</button>
        <b style="font-size:17px;color:#fde68a">🧩 오늘의 외통·묘수풀이</b>
        <span class="pill" id="jgPzStreak">🔥 0연속</span>
      </div>
      <div class="jgpz-cats" id="jgPzCats">
        ${Object.entries(CAT_KO).map(([k, v]) => `<button type="button" data-c="${k}" class="${k === 'all' ? 'on' : ''}">${v}</button>`).join('')}
      </div>
      <div class="jgpz-stage">
        <div class="jgpz-head">
          <div><b id="jgPzTitle">묘수풀이</b><br><small id="jgPzMeta"></small></div>
          <button type="button" class="btn" id="jgPzDaily" style="padding:6px 10px;font-size:12px">🗓️ 오늘의 문제</button>
        </div>
        <div class="jgpz-board" id="jgPzBoard"></div>
        <div class="jgpz-msg" id="jgPzMsg"></div>
        <div class="jgpz-acts">
          <button type="button" class="btn" id="jgPzPrev">◀ 이전</button>
          <button type="button" class="btn" id="jgPzHint">💡 힌트</button>
          <button type="button" class="btn" id="jgPzRetry">↺ 다시</button>
          <button type="button" class="btn primary" id="jgPzNext">다음 묘수 ▶</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    board = new BoardView($('jgPzBoard'), {
      canPick: sq => canPick(sq),
      targets: sq => targetsOf(sq),
      onMove: (f, t) => onUserMove(f, t),
      glyph: (t, side) => Core.glyph(t, side, 'chohan'),
    });
    // 본판(#play, hidden)과 SVG marker id 충돌 방지
    const defs = board.arw.querySelector('defs');
    if (defs) defs.innerHTML = defs.innerHTML.replace(/id="jbHead/g, 'id="jbPzHead');
    const origDraw = board.drawArrow.bind(board);
    board.drawArrow = () => {
      origDraw();
      const g = board.arw.querySelector('g');
      if (g) g.innerHTML = g.innerHTML.replace(/url\(#jbHead/g, 'url(#jbPzHead');
    };

    $('jgPzClose').onclick = () => { loadSeq++; busy = false; overlay.hidden = true; };
    $('jgPzPrev').onclick = () => loadPuzzle(idx - 1);
    $('jgPzNext').onclick = () => loadPuzzle(idx + 1);
    $('jgPzRetry').onclick = () => loadPuzzle(idx);
    $('jgPzDaily').onclick = () => {
      cat = 'all';
      overlay.querySelectorAll('#jgPzCats button').forEach(b => b.classList.toggle('on', b.dataset.c === 'all'));
      loadPuzzle(P.dailyIndex());
    };
    $('jgPzHint').onclick = () => {
      if (!curPuzzle || stepIdx >= curPuzzle.sol.length) return;
      const u = curPuzzle.sol[stepIdx];
      board.setArrow([Core.parseSq(u.slice(0, 2)), Core.parseSq(u.slice(2, 4))]);
      $('jgPzMsg').className = 'jgpz-msg';
      $('jgPzMsg').textContent = '💡 ' + curPuzzle.tip;
      sfx('tap');
    };
    $('jgPzCats').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      cat = b.dataset.c;
      overlay.querySelectorAll('#jgPzCats button').forEach(x => x.classList.toggle('on', x === b));
      loadPuzzle(0);
    };
  }

  function open(daily = true) {
    ensureOverlay();
    overlay.hidden = false;
    cat = 'all';
    overlay.querySelectorAll('#jgPzCats button').forEach(b => b.classList.toggle('on', b.dataset.c === 'all'));
    loadPuzzle(daily ? P.dailyIndex() : 0);
  }

  const btn = $('tabPuzzle');
  if (btn) btn.onclick = () => { sfx('tap'); open(true); };
  window.JanggiPuzzlesUI = { open };
})();
