/* 베니 두뇌 랩 — 🔗 오늘의 4×4 연상 묶기 UI 오버레이 */
(() => {
  "use strict";
  const BC = window.BrainConnections;
  if (!BC) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const toast = m => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, 2400); } catch (e) {} };

  const SOLVED_KEY = "benny.brain.conn.solved.v1";
  function loadSolvedIds() {
    try { return new Set(JSON.parse(localStorage.getItem(SOLVED_KEY) || "[]")); } catch (e) { return new Set(); }
  }
  function markSolvedId(id) {
    const s = loadSolvedIds();
    s.add(id);
    try { localStorage.setItem(SOLVED_KEY, JSON.stringify([...s])); } catch (e) {}
  }

  let ov = null;
  let st = null;
  let curIdx = BC.todayIndex();
  let pickerOpen = false;
  let shakingWords = new Set();

  function injectCss() {
    if (document.getElementById("bcConnCss")) return;
    const s = document.createElement("style");
    s.id = "bcConnCss";
    s.textContent = `
      .bc-ov{position:fixed;inset:0;z-index:46;background:radial-gradient(120% 90% at 50% 0%,#1a1f3c,#0a0f1d);color:#f1f5f9;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px calc(env(safe-area-inset-bottom,0px) + 14px);gap:10px;overflow:auto}
      .bc-ov[hidden]{display:none!important}
      .bc-bar{max-width:560px;width:100%;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .bc-stage{max-width:520px;width:100%;margin:0 auto;display:grid;gap:10px}
      .bc-picker{display:grid;grid-template-columns:repeat(auto-fill,minmax(135px,1fr));gap:6px;max-height:190px;overflow:auto;padding:10px;border-radius:12px;background:rgba(15,23,42,.92);border:1px solid rgba(56,189,248,.35)}
      .bc-picker[hidden]{display:none!important}
      .bc-pbtn{padding:7px 8px;border-radius:9px;border:1px solid rgba(148,163,184,.25);background:#1e293b;color:#e2e8f0;font:700 12px/1.25 inherit;text-align:left;cursor:pointer}
      .bc-pbtn.cur{border-color:#fde047;background:#1e3a8a;color:#fff}
      .bc-pbtn.done{border-color:#22c55e}
      .bc-info{padding:9px 12px;border-radius:11px;background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.24);font-size:13px;color:#cbd5e1;text-align:center}
      .bc-solved{display:grid;gap:7px}
      .bc-banner{border-radius:12px;padding:11px 12px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.22)}
      .bc-banner b{display:block;font-size:14.5px;margin-bottom:3px}
      .bc-banner span{font-size:12.5px;font-weight:700;opacity:.92}
      .bc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
      .bc-tile{min-height:62px;padding:6px 4px;border-radius:11px;border:1.5px solid rgba(148,163,184,.28);background:#1e293b;color:#f8fafc;font:800 clamp(12.5px,3.1vw,15px)/1.25 inherit;cursor:pointer;display:grid;place-items:center;text-align:center;word-break:keep-all;transition:transform .1s,background .12s,border-color .12s}
      .bc-tile:hover{border-color:#38bdf8}
      .bc-tile.sel{background:linear-gradient(135deg,#2563eb,#4f46e5);border-color:#93c5fd;color:#fff;transform:translateY(-2px);box-shadow:0 6px 14px rgba(37,99,235,.4)}
      .bc-tile.shake{animation:bcShake .36s ease}
      @keyframes bcShake{0%,100%{transform:translateX(0)}22%{transform:translateX(-6px)}50%{transform:translateX(6px)}78%{transform:translateX(-4px)}}
      .bc-mistakes{display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;color:#cbd5e1}
      .bc-dots{display:flex;gap:5px}
      .bc-dot{width:11px;height:11px;border-radius:50%;background:#f43f5e;transition:opacity .2s,transform .2s}
      .bc-dot.off{background:#334155;opacity:.45;transform:scale(.8)}
      .bc-acts{display:flex;gap:7px;justify-content:center;flex-wrap:wrap}
    `;
    document.head.appendChild(s);
  }

  function ensureOverlay() {
    if (ov) return ov;
    injectCss();
    ov = document.createElement("div");
    ov.className = "bc-ov";
    ov.id = "bcOverlay";
    ov.hidden = true;
    ov.innerHTML = `
      <div class="bc-bar">
        <button type="button" class="btn ghost" id="bcCloseBtn">‹ 두뇌 랩으로</button>
        <b id="bcTitle" style="font-size:15.5px">🔗 오늘의 4×4 연상 묶기</b>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <button type="button" class="btn ghost" id="bcListBtn" style="padding:6px 8px;font-size:12px">📋 24판</button>
          <button type="button" class="btn ghost" id="bcTodayBtn" style="padding:6px 8px;font-size:12px">📅 오늘</button>
          <button type="button" class="btn ghost" id="bcNextBtn" style="padding:6px 8px;font-size:12px">다음 ▶</button>
        </div>
      </div>
      <div class="bc-stage">
        <div class="bc-picker" id="bcPicker" hidden></div>
        <div class="bc-info" id="bcInfo">공통점이 있는 단어 4개를 골라 4개 그룹으로 묶어 보세요!</div>
        <div class="bc-solved" id="bcSolved"></div>
        <div class="bc-grid" id="bcGrid"></div>
        <div class="bc-mistakes">
          <span>남은 기회:</span>
          <div class="bc-dots" id="bcDots"></div>
        </div>
        <div class="bc-acts">
          <button type="button" class="btn ghost" id="bcShuffleBtn">🔀 섞기</button>
          <button type="button" class="btn ghost" id="bcHintBtn">💡 힌트</button>
          <button type="button" class="btn ghost" id="bcClearBtn">해제</button>
          <button type="button" class="btn primary" id="bcSubmitBtn">✅ 4개 제출</button>
          <button type="button" class="btn primary" id="bcShareBtn" hidden>📋 결과 복사</button>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    $("bcCloseBtn").onclick = () => { ov.hidden = true; };
    $("bcListBtn").onclick = () => { pickerOpen = !pickerOpen; renderPicker(); };
    $("bcTodayBtn").onclick = () => loadPuzzle(BC.todayIndex());
    $("bcNextBtn").onclick = () => loadPuzzle((curIdx + 1) % BC.PUZZLES.length);
    $("bcShuffleBtn").onclick = () => { BC.shuffleRemaining(st); sfx("tap"); render(); };
    $("bcClearBtn").onclick = () => { BC.deselectAll(st); render(); };
    $("bcHintBtn").onclick = () => {
      const h = BC.getHint(st);
      if (!h) return;
      sfx("tap");
      $("bcInfo").textContent = `💡 힌트: ${h.em} '${h.title}' 그룹을 찾아보세요! (예: ${h.sampleWord})`;
    };
    $("bcShareBtn").onclick = async () => {
      const txt = BC.getShareText(st);
      try {
        await navigator.clipboard.writeText(txt);
        toast("📋 이모지 결과를 클립보드에 복사했어요! 카톡에 붙여넣기 해보세요!");
      } catch (e) {
        toast(txt);
      }
    };
    $("bcSubmitBtn").onclick = handleSubmit;
    return ov;
  }

  function renderPicker() {
    const el = $("bcPicker");
    if (!el) return;
    el.hidden = !pickerOpen;
    if (!pickerOpen) return;
    const solvedIds = loadSolvedIds();
    el.innerHTML = BC.PUZZLES.map((p, i) => `
      <button type="button" class="bc-pbtn${i === curIdx ? " cur" : ""}${solvedIds.has(p.id) ? " done" : ""}" data-pi="${i}">
        ${solvedIds.has(p.id) ? "✅" : "⬜"} #${p.id} ${esc(p.title)}
      </button>
    `).join("");
    el.querySelectorAll("[data-pi]").forEach(b => {
      b.onclick = () => { pickerOpen = false; loadPuzzle(Number(b.dataset.pi)); };
    });
  }

  function loadPuzzle(idx) {
    curIdx = ((idx % BC.PUZZLES.length) + BC.PUZZLES.length) % BC.PUZZLES.length;
    st = BC.createBoard(curIdx);
    shakingWords.clear();
    const isToday = curIdx === BC.todayIndex();
    const doneCnt = loadSolvedIds().size;
    $("bcTitle").textContent = `🔗 ${isToday ? "오늘의 " : ""}4×4 연상 #${st.id} · ${st.title} (${doneCnt}/${BC.PUZZLES.length})`;
    $("bcInfo").textContent = "공통점이 있는 단어 4개를 골라 묶어 보세요! (🟨쉬움 → 🟪트릭)";
    renderPicker();
    render();
  }

  function handleSubmit() {
    if (!st || st.status !== "play") return;
    const attempted = st.selected.slice();
    const res = BC.submitGuess(st);
    if (res.kind === "match") {
      sfx(res.won ? "win" : "good");
      $("bcInfo").textContent = res.won
        ? `🎉 완벽 클리어! (남은 기회 ${st.mistakesLeft}/4)`
        : `${res.group.meta.em} '${res.group.title}' 묶기 성공!`;
      if (res.won) {
        markSolvedId(st.id);
        $("bcTitle").textContent = `🔗 4×4 연상 #${st.id} · ${st.title} (${loadSolvedIds().size}/${BC.PUZZLES.length})`;
        try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
        if (window.GRank && GRank.result) {
          try { GRank.result("brain", { mode: "ai", tier: "connections", res: "w", score: 60 + st.mistakesLeft * 10 }); } catch (e) {}
        }
      }
    } else if (res.kind === "one_away") {
      sfx("tap");
      shakingWords = new Set(attempted);
      setTimeout(() => { shakingWords.clear(); render(); }, 400);
      $("bcInfo").textContent = res.msg;
      toast(res.msg);
    } else if (res.kind === "duplicate" || res.kind === "need4") {
      toast(res.msg);
    } else if (res.kind === "lost") {
      sfx("lose");
      $("bcInfo").textContent = res.msg;
    } else {
      sfx("bad");
      shakingWords = new Set(attempted);
      setTimeout(() => { shakingWords.clear(); render(); }, 400);
      $("bcInfo").textContent = res.msg;
    }
    render();
  }

  function render() {
    if (!st) return;
    $("bcSolved").innerHTML = st.solved.map(g => `
      <div class="bc-banner" style="background:${g.meta.bg};color:${g.meta.fg}">
        <b>${g.meta.em} ${esc(g.title)}</b>
        <span>${g.words.map(esc).join(" · ")}</span>
      </div>
    `).join("");

    $("bcGrid").innerHTML = st.remaining.map(w => {
      const sel = st.selected.includes(w);
      const shk = shakingWords.has(w);
      return `<button type="button" class="bc-tile${sel ? " sel" : ""}${shk ? " shake" : ""}" data-w="${esc(w)}" aria-pressed="${sel}">${esc(w)}</button>`;
    }).join("");
    $("bcGrid").querySelectorAll("[data-w]").forEach(btn => {
      btn.onclick = () => {
        if (BC.toggleWord(st, btn.dataset.w)) { sfx("tap"); render(); }
      };
    });

    let dots = "";
    for (let i = 0; i < st.maxMistakes; i++) {
      dots += `<span class="bc-dot${i >= st.mistakesLeft ? " off" : ""}"></span>`;
    }
    $("bcDots").innerHTML = dots;
    $("bcSubmitBtn").disabled = st.status !== "play" || st.selected.length !== 4;
    $("bcShuffleBtn").disabled = st.status !== "play";
    $("bcHintBtn").disabled = st.status !== "play";
    $("bcClearBtn").disabled = st.status !== "play" || st.selected.length === 0;
    $("bcShareBtn").hidden = st.status === "play";
  }

  function openConnections(idx) {
    ensureOverlay();
    ov.hidden = false;
    loadPuzzle(idx != null ? idx : BC.todayIndex());
  }

  const btn = $("openConnBtn");
  if (btn) btn.onclick = () => openConnections();

  window.__brainConn = { open: openConnections, get st() { return st; } };
})();
