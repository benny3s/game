/* 체스 오늘의 묘수풀이 UI (chess/puzzles-ui.js) — 기존 대국 코드와 완전 분리된 독립 오버레이 */
(() => {
  'use strict';
  const Core = window.ChessCore;
  const P = window.ChessPuzzles;
  const BoardView = window.ChessBoardView;
  if (!Core || !P || !BoardView) return;

  const $ = id => document.getElementById(id);
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const CAT_KO = { all: '전체 (30)', mate1: '👑 1수 메이트', mate2: '⚔️ 2수 메이트', fork: '🔱 포크', tactic: '📌 핀·전술' };

  let overlay = null, board = null;
  let cat = 'all', idx = 0, stepIdx = 0, state = null, curPuzzle = null, busy = false, loadSeq = 0;
  let streak = 0, solvedSet = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem('chess.puzzles.v1') || '{}');
    if (Array.isArray(saved.solved)) solvedSet = new Set(saved.solved);
    streak = Number(saved.streak) || 0;
  } catch (e) {}
  function saveProg() {
    try { localStorage.setItem('chess.puzzles.v1', JSON.stringify({ solved: [...solvedSet], streak })); } catch (e) {}
  }

  function injectCss() {
    if (document.getElementById('chPzCss')) return;
    const s = document.createElement('style');
    s.id = 'chPzCss';
    s.textContent = `
      .chpz-ov{position:fixed;inset:0;z-index:45;background:radial-gradient(120% 90% at 50% 0%,#1d2542,#0d1222);color:#f1f5f9;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px calc(env(safe-area-inset-bottom,0px) + 12px);gap:8px;overflow:auto}
      .chpz-ov[hidden]{display:none!important}
      .chpz-bar{max-width:740px;width:100%;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .chpz-cats{max-width:740px;width:100%;margin:0 auto;display:flex;gap:5px;flex-wrap:wrap;justify-content:center}
      .chpz-cats button{padding:5px 10px;border-radius:99px;border:1px solid rgba(148,163,184,.28);background:rgba(15,23,42,.65);color:#cbd5e1;font:700 12px inherit;cursor:pointer}
      .chpz-cats button.on{background:#4f46e5;border-color:#a5b4fc;color:#fff}
      .chpz-stage{max-width:500px;width:100%;margin:0 auto;display:grid;gap:8px}
      .chpz-head{padding:10px 13px;border-radius:12px;background:rgba(15,23,42,.85);border:1px solid rgba(148,163,184,.22);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .chpz-head b{font-size:15px;color:#fde68a}
      .chpz-head small{font-size:12px;color:#93c5fd}
      .chpz-board{position:relative;width:min(420px,calc(100vw - 28px));height:min(420px,calc(100vw - 28px));margin:0 auto;border-radius:10px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.55),0 0 0 3px #3a2a1c,0 0 0 5px rgba(245,196,94,.35);touch-action:none;--bs:420px;--arrow:rgba(251,191,36,0.95)}
      .chpz-msg{text-align:center;min-height:24px;font:700 14px inherit;color:#e2e8f0}
      .chpz-msg.ok{color:#6ee7b7}.chpz-msg.bad{color:#fca5a5}
      .chpz-acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
    `;
    document.head.appendChild(s);
  }

  function listNow() { return P.byCategory(cat); }

  function canPick(sq) {
    if (!state || !curPuzzle || busy || state.over || stepIdx >= curPuzzle.sol.length) return false;
    return Core.legal(state, sq).length > 0;
  }

  function legalFrom(sq) {
    if (!canPick(sq)) return [];
    const seen = new Set();
    const out = [];
    for (const m of Core.legal(state, sq)) {
      if (seen.has(m.to)) continue;
      seen.add(m.to);
      out.push({ to: m.to, cap: !!m.captured });
    }
    return out;
  }

  function syncBoard(mv) {
    if (!board || !state) return;
    board.set(Core.board(state), mv);
    board.setMarks({
      last: state.last ? [state.last.from, state.last.to] : null,
      check: state.chess.inCheck() ? Core.kingSquare(state, Core.turn(state)) : null,
    });
  }

  function loadPuzzle(i) {
    const list = listNow();
    idx = ((i % list.length) + list.length) % list.length;
    curPuzzle = list[idx];
    stepIdx = 0;
    busy = false;
    loadSeq++;
    state = Core.create(curPuzzle.fen);
    const side = Core.turn(state);
    board.clearSel();
    board.setFlip(side === 'b');
    board.setArrow(null);
    syncBoard(null);
    const isDaily = P.PUZZLES[P.dailyIndex()].id === curPuzzle.id;
    $('chPzTitle').textContent = `${isDaily ? '🗓️ 오늘의 묘수 · ' : ''}${curPuzzle.title}`;
    $('chPzMeta').textContent = `${side === 'w' ? '⬜ 백 차례' : '⬛ 흑 차례'} · ${idx + 1}/${list.length} · ${solvedSet.has(curPuzzle.id) ? '✅ 해결함' : '도전 중'}`;
    $('chPzStreak').textContent = `🔥 ${streak}연속 · ✅ ${solvedSet.size}/${P.PUZZLES.length}`;
    const m = $('chPzMsg');
    m.className = 'chpz-msg';
    m.textContent = `${side === 'w' ? '백' : '흑'}의 최선의 묘수를 찾아 두세요!`;
  }

  function onUserMove(from, to) {
    if (!state || !curPuzzle || busy || stepIdx >= curPuzzle.sol.length) return;
    const want = curPuzzle.sol[stepIdx];
    const promo = want.length > 4 ? want[4] : undefined;
    const uci = from + to + (promo || '');
    const m = $('chPzMsg');

    // 정해와 일치하거나, 1수 메이트 퍼즐에서 동등한 1수 체크메이트인 경우도 정답 인정
    let isRight = uci === want;
    if (!isRight && curPuzzle.cat === 'mate1') {
      const test = Core.create(Core.fen(state));
      const ev = Core.step(test, { from, to, promotion: 'q' });
      if (ev[0] && ev[0].type === 'move' && test.reason === 'checkmate') isRight = true;
    }

    if (!isRight) {
      sfx('bad');
      streak = 0; saveProg();
      $('chPzStreak').textContent = `🔥 ${streak}연속 · ✅ ${solvedSet.size}/${P.PUZZLES.length}`;
      m.className = 'chpz-msg bad';
      m.textContent = '아쉬워요! 다른 묘수를 찾아 보세요. (막히면 💡 힌트)';
      syncBoard(null);
      return;
    }

    const ev = Core.step(state, { from, to, promotion: promo || 'q' });
    board.setArrow(null);
    stepIdx++;
    sfx('good');
    syncBoard(ev[0]);

    if (stepIdx >= curPuzzle.sol.length) {
      solvedSet.add(curPuzzle.id);
      streak++;
      saveProg();
      sfx('win');
      try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      m.className = 'chpz-msg ok';
      m.textContent = `🎉 정답! "${curPuzzle.title}" 해결!`;
      $('chPzStreak').textContent = `🔥 ${streak}연속 · ✅ ${solvedSet.size}/${P.PUZZLES.length}`;
      $('chPzMeta').textContent = `✅ 해결함 · ${idx + 1}/${listNow().length}`;
      if (window.GRank && GRank.result) {
        try { GRank.result('chess', { mode: 'ai', tier: 'puzzle', res: 'w', score: 1 }); } catch (e) {}
      }
      return;
    }

    // 2수 메이트 등 상대 강제 응수 자동 재생
    busy = true;
    const mySeq = loadSeq;
    m.className = 'chpz-msg ok';
    m.textContent = '👍 좋아요! 상대가 응수합니다…';
    setTimeout(() => {
      if (mySeq !== loadSeq || !state || !curPuzzle || stepIdx >= curPuzzle.sol.length) return;
      const rev = Core.step(state, curPuzzle.sol[stepIdx]);
      stepIdx++;
      busy = false;
      sfx('tap');
      syncBoard(rev[0]);
      m.className = 'chpz-msg';
      m.textContent = '마무리 2번째 결정타를 두세요!';
    }, 520);
  }

  function ensureOverlay() {
    if (overlay) return;
    injectCss();
    overlay = document.createElement('section');
    overlay.className = 'chpz-ov';
    overlay.id = 'chessPuzzleView';
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="chpz-bar">
        <button type="button" class="btn" id="chPzClose">‹ 체스 메뉴</button>
        <b style="font-size:17px">🧩 오늘의 묘수풀이</b>
        <span class="pill" id="chPzStreak">🔥 0연속</span>
      </div>
      <div class="chpz-cats" id="chPzCats">
        ${Object.entries(CAT_KO).map(([k, v]) => `<button type="button" data-c="${k}" class="${k === 'all' ? 'on' : ''}">${v}</button>`).join('')}
      </div>
      <div class="chpz-stage">
        <div class="chpz-head">
          <div><b id="chPzTitle">묘수풀이</b><br><small id="chPzMeta"></small></div>
          <button type="button" class="btn" id="chPzDaily" style="padding:6px 10px;font-size:12px">🗓️ 오늘의 문제</button>
        </div>
        <div class="chpz-board" id="chPzBoard"></div>
        <div class="chpz-msg" id="chPzMsg"></div>
        <div class="chpz-acts">
          <button type="button" class="btn" id="chPzPrev">◀ 이전</button>
          <button type="button" class="btn" id="chPzHint">💡 힌트</button>
          <button type="button" class="btn" id="chPzRetry">↺ 다시</button>
          <button type="button" class="btn primary" id="chPzNext">다음 묘수 ▶</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    board = new BoardView($('chPzBoard'), {
      canMove: sq => canPick(sq),
      legalFrom: sq => legalFrom(sq),
      onMove: (f, t) => onUserMove(f, t),
      pieceUrl: code => `vendor/pieces/chessnut/${code}.svg`,
    });
    // 본판(#play, hidden)과 SVG marker id 충돌 방지 → 힌트 화살표 항상 선명하게 표시
    const defs = board.arw.querySelector('defs');
    if (defs) defs.innerHTML = defs.innerHTML.replace(/id="cbHead/g, 'id="cbPzHead');
    const origDraw = board.drawArrow.bind(board);
    board.drawArrow = () => {
      origDraw();
      const g = board.arw.querySelector('g');
      if (g) g.innerHTML = g.innerHTML.replace(/url\(#cbHead/g, 'url(#cbPzHead');
    };

    $('chPzClose').onclick = () => { loadSeq++; busy = false; overlay.hidden = true; };
    $('chPzPrev').onclick = () => loadPuzzle(idx - 1);
    $('chPzNext').onclick = () => loadPuzzle(idx + 1);
    $('chPzRetry').onclick = () => loadPuzzle(idx);
    $('chPzDaily').onclick = () => {
      cat = 'all';
      overlay.querySelectorAll('#chPzCats button').forEach(b => b.classList.toggle('on', b.dataset.c === 'all'));
      loadPuzzle(P.dailyIndex());
    };
    $('chPzHint').onclick = () => {
      if (!curPuzzle || stepIdx >= curPuzzle.sol.length) return;
      const u = curPuzzle.sol[stepIdx];
      board.setArrow([u.slice(0, 2), u.slice(2, 4)]);
      $('chPzMsg').className = 'chpz-msg';
      $('chPzMsg').textContent = '💡 ' + curPuzzle.tip;
      sfx('tap');
    };
    $('chPzCats').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      cat = b.dataset.c;
      overlay.querySelectorAll('#chPzCats button').forEach(x => x.classList.toggle('on', x === b));
      loadPuzzle(0);
    };
  }

  function open(daily = true) {
    ensureOverlay();
    overlay.hidden = false;
    cat = 'all';
    overlay.querySelectorAll('#chPzCats button').forEach(b => b.classList.toggle('on', b.dataset.c === 'all'));
    loadPuzzle(daily ? P.dailyIndex() : 0);
  }

  const btn = $('tabPuzzle');
  if (btn) btn.onclick = () => { sfx('tap'); open(true); };
  window.ChessPuzzlesUI = { open };
})();
