/* 베니 웨이브랭스 — 180° 다이얼 · 통합 방 · 온라인 동기화 · TV 무누출 컨트롤러 */
(() => {
  "use strict";
  const W = window.WavelengthCore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const toast = (m, ms = 2200) => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, ms); } catch (e) {} };

  const TUTORIAL_STEPS = [
    { tag: "STEP 1 · 180° 텔레파시", title: "양쪽 극단 사이의 감각을 맞춰요!", boardHtml: `<div style="font-size:40px;text-align:center">❄️ ◀ 🌊 180° ▶ 🔥</div>`, body: "화면 양쪽에 '❄️ 차가운 ↔ 🔥 뜨거운' 같은 반대 개념이 나타나요. 셔터 아래 숨겨진 목표 각도를 마음으로 맞춰 보세요!" },
    { tag: "STEP 2 · 초능력자 힌트", title: "목표 각도를 보고 한 마디 힌트!", boardHtml: `<div style="font-size:38px;text-align:center">🔮 "갓 끓인 라면"</div>`, body: "초능력자만 비밀 목표 각도를 볼 수 있어요. 예: 목표가 75%라면 '갓 끓인 라면'처럼 절묘한 힌트를 던집니다." },
    { tag: "STEP 3 · 셔터 오픈 & TV 중계", title: "4점 · 3점 · 2점 정밀 타격!", boardHtml: `<div style="font-size:36px;text-align:center">🎯 +4점 · 🔥 +3점 · 👍 +2점</div>`, body: "요원들이 다이얼 바늘을 드래그해 맞힌 뒤 셔터를 열면 점수 공개! TV 중계 화면에서는 셔터가 열릴 때까지 목표가 100% 숨겨집니다." },
  ];

  // BGM 동기화
  function syncBgm() {
    if (!window.BennyBgm) return;
    const on = BennyBgm.on;
    if ($("bgmBtn")) { $("bgmBtn").textContent = on ? "🎵 BGM 켬" : "🔇 BGM 끔"; $("bgmBtn").setAttribute("aria-pressed", String(on)); }
    if ($("inBgmBtn")) { $("inBgmBtn").textContent = on ? "🎵" : "🔇"; $("inBgmBtn").setAttribute("aria-pressed", String(on)); }
  }
  const toggleBgm = () => {
    if (!window.BennyBgm) return;
    BennyBgm.toggle();
    if (BennyBgm.on) BennyBgm.start($("play").hidden ? "lounge" : "party");
    syncBgm();
  };
  if ($("bgmBtn")) $("bgmBtn").onclick = toggleBgm;
  if ($("inBgmBtn")) $("inBgmBtn").onclick = toggleBgm;
  syncBgm();

  const openRules = () => {
    if (window.Tutorial && Tutorial.open) Tutorial.open({ id: "wavelength", title: "🌊 베니 웨이브랭스 1분 규칙", autoplay: false, steps: TUTORIAL_STEPS });
    else if (window.Cozy && Cozy.howto) Cozy.howto("wavelength", "베니 웨이브랭스 하는 법", TUTORIAL_STEPS.map(x => `<b>${x.title}</b> — ${x.body}`), { force: true });
  };
  if ($("inRulesBtn")) $("inRulesBtn").onclick = openRules;

  if ($("chatToggleBtn")) $("chatToggleBtn").onclick = () => {
    const open = $("sidePanel").classList.toggle("open");
    $("chatToggleBtn").setAttribute("aria-expanded", String(open));
  };
  if ($("chatCloseBtn")) $("chatCloseBtn").onclick = () => {
    $("sidePanel").classList.remove("open");
    $("chatToggleBtn").setAttribute("aria-expanded", "false");
  };

  // SVG 기하 유틸 (0° = 좌측 끝 (32,204), 90° = 상단 (200,36), 180° = 우측 끝 (368,204))
  const CX = 200, CY = 204, R = 164;
  function degToXY(deg, r = R) {
    const rad = Math.PI - (W.clampAngle(deg) * Math.PI) / 180;
    return { x: CX + Math.cos(rad) * r, y: CY - Math.sin(rad) * r };
  }
  function wedgePath(a1, a2, r = R) {
    const s = Math.max(0, Math.min(180, a1));
    const e = Math.max(0, Math.min(180, a2));
    if (e <= s) return "";
    const p1 = degToXY(s, r);
    const p2 = degToXY(e, r);
    const largeArc = (e - s) > 180 ? 1 : 0;
    return `M ${CX} ${CY} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z`;
  }

  // 눈금 초기화 + 0%·25%·50%·75%·100% 퍼센트 라벨
  (function buildTicks() {
    const g = $("dialTicks");
    if (!g) return;
    let html = "";
    for (let d = 0; d <= 180; d += 10) {
      const major = d % 30 === 0;
      const p1 = degToXY(d, R + 2);
      const p2 = degToXY(d, R - (major ? 12 : 6));
      html += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="rgba(148,163,184,${major ? ".55" : ".25"})" stroke-width="${major ? 2 : 1}"/>`;
    }
    for (const [deg, lbl, anchor, fx, fy] of [
      [0, "0%", "start", 2, 207],
      [45, "25%", "middle", null, null],
      [90, "50%", "middle", null, null],
      [135, "75%", "middle", null, null],
      [180, "100%", "end", 398, 207],
    ]) {
      const lp = degToXY(deg, R + 13);
      const tx = fx != null ? fx : lp.x;
      const ty = fy != null ? fy : (lp.y + 3);
      html += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" fill="#94a3b8" font-size="10.5" font-weight="800">${lbl}</text>`;
    }
    g.innerHTML = html;
  })();

  let G = null;
  let aiTimer = 0;
  let rankedThisGame = false;

  function myDisplayName() {
    try {
      if (window.GME && GME.me && GME.me.name) return GME.me.name;
      return localStorage.getItem("game.arena.name") || "베니";
    } catch (e) { return "베니"; }
  }

  function clearTimers() {
    clearTimeout(aiTimer);
    aiTimer = 0;
  }

  function addChat(name, text) {
    if (!G) return;
    G.chats.push({ n: String(name || "?").slice(0, 14), m: String(text || "").slice(0, 90) });
    if (G.chats.length > 40) G.chats.shift();
    renderSide();
  }

  function currentPsychicUid() {
    if (!G || !G.online) return null;
    const activeIds = G.order.filter(uid => !G.watchUids.has(uid));
    if (!activeIds.length) return null;
    return activeIds[(G.st.round - 1) % activeIds.length];
  }

  function roleForUid(uid) {
    if (!G) return "operative";
    if (!G.online) {
      if (G.watch) return "tv";
      return G.soloRole; // 'operative' | 'psychic'
    }
    if (G.watchUids.has(uid)) return "tv";
    return uid === currentPsychicUid() ? "psychic" : "operative";
  }

  function myRole() {
    if (!G) return "operative";
    if (G.watch) return "tv";
    if (!G.online) return G.soloRole;
    return roleForUid(G.myId);
  }

  function currentView() {
    if (!G) return null;
    if (G.online && !G.isHost) return G.remoteView;
    return W.publicView(G.st, { role: myRole() });
  }

  function broadcastView() {
    if (!G || !G.online || !G.isHost || !G.net) return;
    const pls = G.net.players || {};
    for (const [uid, p] of Object.entries(pls)) {
      if (uid === G.net.uid) continue;
      if (p && p.watch) G.watchUids.add(uid);
      const role = roleForUid(uid);
      const view = W.publicView(G.st, { role });
      G.net.send(uid, { t: "state", view, myRole: role, psychicName: G.names[currentPsychicUid()] || "초능력자" }, true);
    }
  }

  function scheduleAI() {
    clearTimers();
    if (!G || (G.online && !G.isHost) || !G.st || G.st.phase === "over") return;
    const st = G.st;

    // 온라인 2인 이상이면 사람이 조작; 혼자 또는 TV 관전 단독일 때만 AI 가 빈 역할 수행
    const humanIds = G.online ? G.order.filter(u => !G.watchUids.has(u)) : (G.watch ? [] : ["me"]);
    const psychicIsAI = (!G.online && (G.watch || G.soloRole === "operative")) || (G.online && humanIds.length === 0);
    const guesserIsAI = (!G.online && (G.watch || G.soloRole === "psychic")) || (G.online && humanIds.length <= 1);

    if (st.phase === "clue" && psychicIsAI) {
      aiTimer = setTimeout(() => {
        if (!G || !G.st || G.st.phase !== "clue") return;
        const clue = W.aiClue(G.st);
        W.submitClue(G.st, clue, "AI 초능력자");
        sfx("good");
        onStateChanged();
      }, 950);
    } else if (st.phase === "guess" && guesserIsAI) {
      aiTimer = setTimeout(() => {
        if (!G || !G.st || G.st.phase !== "guess") return;
        const target = W.aiGuess(G.st, G.aiTier || "normal");
        W.setDial(G.st, target);
        renderDial(currentView());
        aiTimer = setTimeout(() => {
          if (!G || !G.st || G.st.phase !== "guess") return;
          const r = W.lockGuess(G.st, "AI 요원");
          if (r.ok) sfx(r.result.points >= 3 ? "good" : r.result.points === 2 ? "tap" : "bad");
          onStateChanged();
        }, 700);
      }, 1100);
    }
  }

  function onStateChanged() {
    broadcastView();
    renderAll();
    if (G && G.st && G.st.phase === "over" && !rankedThisGame) {
      rankedThisGame = true;
      const total = G.st.mode === "coop" ? G.st.scores.R : Math.max(G.st.scores.R, G.st.scores.B);
      const good = G.st.mode === "coop" ? total >= 14 : G.st.winner === "R";
      sfx(good ? "win" : "lose");
      try { if (good && window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      if (!G.watch && window.GRank && GRank.result) {
        try { GRank.result("wavelength", { mode: G.online ? "friend" : "ai", res: good ? "w" : "l", score: total }); } catch (e) {}
      }
    }
    scheduleAI();
  }

  function renderDial(view) {
    if (!view) return;
    const svg = $("dialSvg");
    const targetLayer = $("targetLayer");
    const shutterLayer = $("shutterLayer");
    const canSee = view.targetAngle != null;

    if (canSee) {
      const t = view.targetAngle;
      targetLayer.innerHTML =
        `<path d="${wedgePath(t - 23, t + 23)}" fill="rgba(56,189,248,0.52)"/>` +
        `<path d="${wedgePath(t - 13, t + 13)}" fill="rgba(251,191,36,0.72)"/>` +
        `<path d="${wedgePath(t - 5, t + 5)}" fill="rgba(244,63,94,0.94)"/>`;
      shutterLayer.classList.add("open");
      $("shutterTxt").classList.add("open");
      $("shutterTxt").textContent = view.phase === "clue"
        ? `🔮 초능력자 비밀 목표: ${t}° (${Math.round((t / 180) * 100)}%)`
        : `✨ 셔터 오픈! 정답 목표: ${t}° (${Math.round((t / 180) * 100)}%)`;
    } else {
      targetLayer.innerHTML = "";
      shutterLayer.classList.remove("open");
      $("shutterTxt").classList.remove("open");
      $("shutterTxt").textContent = view.phase === "clue" ? "🔒 초능력자 힌트 작성 중" : "🔒 다이얼 맞힌 뒤 셔터 공개!";
    }

    const tip = degToXY(view.dialAngle, R - 4);
    $("needleLine").setAttribute("x2", tip.x.toFixed(1));
    $("needleLine").setAttribute("y2", tip.y.toFixed(1));
    $("angleReadout").textContent = `${view.dialAngle}° (${Math.round((view.dialAngle / 180) * 100)}%)`;

    const canDrag = canOperateDial(view);
    svg.classList.toggle("locked", !canDrag);
  }

  function canOperateDial(view) {
    if (!G || !view || view.phase !== "guess") return false;
    if (G.watch) return false;
    const role = G.online && !G.isHost ? G.remoteRole : myRole();
    return role === "operative";
  }

  function canGiveClue(view) {
    if (!G || !view || view.phase !== "clue") return false;
    if (G.watch) return false;
    const role = G.online && !G.isHost ? G.remoteRole : myRole();
    return role === "psychic";
  }

  function renderAll() {
    const view = currentView();
    if (!view) return;

    $("tvBanner").hidden = !G.watch;
    $("barSub").textContent = view.mode === "coop"
      ? `${view.round} / ${view.maxRounds} 라운드 · 협력`
      : `${view.round} 라운드 · 목표 ${view.winScore}점`;
    $("scorePill").textContent = view.mode === "coop"
      ? `🌊 ${view.scores.R}점`
      : `🔴 ${view.scores.R} : ${view.scores.B} 🔵`;

    $("specLeft").textContent = view.card.left;
    $("specRight").textContent = view.card.right;

    const role = G.online && !G.isHost ? G.remoteRole : myRole();
    const badgeMap = {
      clue: role === "psychic" ? "🔮 내 차례: 초능력자 출제" : "🔮 초능력자 힌트 대기",
      guess: role === "operative" ? "🎯 다이얼을 맞춰 주세요!" : "📡 요원들이 다이얼 조준 중",
      reveal: "✨ 셔터 오픈! 결과 공개",
      over: "🏆 게임 종료!",
    };
    $("phaseBadge").textContent = badgeMap[view.phase] || "";
    $("clueDisplay").textContent = view.clue ? `"${view.clue}" — ${view.clueBy}` : "초능력자가 스펙트럼 힌트를 생각하고 있어요…";

    renderDial(view);
    renderCtrl(view, role);
    renderSide(view);
  }

  function renderCtrl(view, role) {
    const el = $("ctrlPanel");
    if (view.phase === "clue") {
      if (canGiveClue(view)) {
        el.innerHTML = `<div style="font-size:13px;color:#7dd3fc;font-weight:700">🔮 초능력자 비밀 목표: <b>${view.targetAngle}°</b> (빨간 4점 존을 보고 절묘한 힌트를 적어 주세요!)</div>
          <form class="wl-clue-form" id="clueForm">
            <input type="text" id="clueInput" class="wl-clue-input" maxlength="36" placeholder="예: 갓 끓인 라면, KTX 고속열차..." autocomplete="off">
            <button type="submit" class="btn primary">힌트 전송 🚀</button>
          </form>`;
        $("clueForm").onsubmit = e => {
          e.preventDefault();
          actSubmitClue($("clueInput").value);
        };
      } else {
        el.innerHTML = `<div class="wl-result-sub" style="text-align:center">초능력자가 <b>${esc(view.card.left)} ↔ ${esc(view.card.right)}</b> 힌트를 입력할 때까지 잠시만 기다려 주세요…</div>`;
      }
      return;
    }

    if (view.phase === "guess") {
      if (canOperateDial(view)) {
        let sideHtml = "";
        if (view.mode === "vs") {
          sideHtml = `<div class="wl-sidebet">
            <span>상대팀 보너스 예측 (+1점):</span>
            <button type="button" class="btn ghost" data-sb="left" aria-pressed="${view.sideBet === "left"}">◀ 목표가 더 왼쪽</button>
            <button type="button" class="btn ghost" data-sb="right" aria-pressed="${view.sideBet === "right"}">목표가 더 오른쪽 ▶</button>
          </div>`;
        }
        el.innerHTML = `<div class="wl-nudge-row">
            <button type="button" data-d="-10">-10°</button>
            <button type="button" data-d="-3">-3°</button>
            <button type="button" data-d="-1">-1°</button>
            <button type="button" data-d="1">+1°</button>
            <button type="button" data-d="3">+3°</button>
            <button type="button" data-d="10">+10°</button>
          </div>
          ${sideHtml}
          <button type="button" class="btn primary big" id="lockBtn">🎯 이 각도(${view.dialAngle}°)로 셔터 열기!</button>`;
        el.querySelectorAll("[data-d]").forEach(b => {
          b.onclick = () => actSetDial(view.dialAngle + Number(b.dataset.d));
        });
        el.querySelectorAll("[data-sb]").forEach(b => {
          b.onclick = () => actSetSideBet(view.sideBet === b.dataset.sb ? null : b.dataset.sb);
        });
        $("lockBtn").onclick = () => actLockGuess();
      } else {
        el.innerHTML = `<div class="wl-result-sub" style="text-align:center">요원들이 다이얼을 맞추고 있어요! (현재 바늘: <b>${view.dialAngle}°</b>)</div>`;
      }
      return;
    }

    if (view.phase === "reveal" && view.lastResult) {
      const r = view.lastResult;
      const bonusTxt = r.sideBonusHit ? ` · 상대팀 방향 예측 보너스 +1점!` : "";
      const canNext = !G.online || G.isHost;
      el.innerHTML = `<div class="wl-result-box">
        <div class="wl-result-big">${esc(r.label)}</div>
        <div class="wl-result-sub">목표 <b>${r.targetAngle}°</b> · 선택 <b>${r.dialAngle}°</b> (오차 ${r.diff}°)${esc(bonusTxt)}</div>
        ${canNext ? `<button type="button" class="btn primary big" id="nextRoundBtn">다음 라운드 ▶</button>` : `<div class="wl-result-sub">방장이 다음 라운드를 시작합니다…</div>`}
      </div>`;
      if ($("nextRoundBtn")) $("nextRoundBtn").onclick = () => actNextRound();
      return;
    }

    if (view.phase === "over") {
      const g = W.gradeForCoop(view.scores.R, view.maxRounds);
      const headline = view.mode === "coop"
        ? `최종 ${view.scores.R}점 / ${view.maxRounds * 4}점 · ${g.grade}등급 — ${g.title}`
        : (view.winner === "R" ? "🔴 레드 팀 승리!" : view.winner === "B" ? "🔵 블루 팀 승리!" : "🤝 극적인 무승부!");
      const canRestart = !G.online || G.isHost;
      el.innerHTML = `<div class="wl-result-box">
        <div class="wl-result-big">${esc(headline)}</div>
        <div class="wl-result-sub">${view.mode === "coop" ? esc(g.desc) : `최종 점수 🔴 ${view.scores.R} : ${view.scores.B} 🔵`}</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          ${canRestart ? `<button type="button" class="btn primary" id="againBtn">🔄 새 판 다시하기</button>` : ""}
          <button type="button" class="btn ghost" id="overRankBtn">🏆 랭킹 보기</button>
        </div>
      </div>`;
      if ($("againBtn")) $("againBtn").onclick = () => restartRound();
      if ($("overRankBtn")) $("overRankBtn").onclick = () => { if (window.GRank) GRank.open("wavelength"); };
    }
  }

  function renderSide(view) {
    const v = view || currentView();
    if (v && $("histBox")) {
      $("histBox").innerHTML = v.history.length
        ? v.history.slice().reverse().map(h =>
          `<div class="wl-hist-row"><span>R${h.round} "${esc(h.clue)}"</span><b>+${h.points}점 (${h.diff}°)</b></div>`
        ).join("")
        : `<div style="color:#64748b;text-align:center;padding:6px">아직 완료된 라운드가 없어요</div>`;
    }
    if (G && $("logBox")) {
      $("logBox").innerHTML = G.chats.map(c => `<div class="wl-chat-msg"><b>${esc(c.n)}</b>${esc(c.m)}</div>`).join("");
      $("logBox").scrollTop = $("logBox").scrollHeight;
    }
  }

  // 액션 디스패치
  function actSubmitClue(text) {
    if (!G) return;
    if (G.online && !G.isHost) { G.net.send({ t: "clue", text }, true); return; }
    const r = W.submitClue(G.st, text, myDisplayName());
    if (!r.ok) { toast(r.err); sfx("bad"); return; }
    sfx("good");
    onStateChanged();
  }
  function actSetDial(deg) {
    if (!G) return;
    const clamped = W.clampAngle(deg);
    if (G.online && !G.isHost) {
      if (G.remoteView) { G.remoteView.dialAngle = clamped; renderDial(G.remoteView); if ($("lockBtn")) $("lockBtn").textContent = `🎯 이 각도(${clamped}°)로 셔터 열기!`; }
      G.net.send({ t: "dial", angle: clamped }, false);
      return;
    }
    W.setDial(G.st, clamped);
    onStateChanged();
  }
  function actSetSideBet(side) {
    if (!G) return;
    if (G.online && !G.isHost) { G.net.send({ t: "sidebet", side }, true); return; }
    W.setSideBet(G.st, side);
    sfx("tap");
    onStateChanged();
  }
  function actLockGuess() {
    if (!G) return;
    if (G.online && !G.isHost) { G.net.send({ t: "lock" }, true); return; }
    const r = W.lockGuess(G.st, myDisplayName());
    if (!r.ok) { toast(r.err || "확정할 수 없어요"); return; }
    sfx(r.result.points >= 3 ? "good" : r.result.points === 2 ? "tap" : "bad");
    onStateChanged();
  }
  function actNextRound() {
    if (!G || (G.online && !G.isHost)) return;
    W.nextRound(G.st);
    sfx("tap");
    onStateChanged();
  }

  // SVG 다이얼 드래그 (PC 마우스 + 모바일 터치)
  let dragging = false;
  function pointerToAngle(ev) {
    const svg = $("dialSvg");
    const rect = svg.getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / rect.width) * 400;
    const sy = ((ev.clientY - rect.top) / rect.height) * 242;
    const dx = sx - CX;
    const dy = CY - sy;
    let deg = 180 - (Math.atan2(Math.max(0, dy), dx) * 180) / Math.PI;
    return W.clampAngle(deg);
  }
  $("dialSvg").addEventListener("pointerdown", ev => {
    const view = currentView();
    if (!canOperateDial(view)) return;
    dragging = true;
    $("dialSvg").classList.add("dragging");
    try { $("dialSvg").setPointerCapture(ev.pointerId); } catch (e) {}
    actSetDial(pointerToAngle(ev));
  });
  $("dialSvg").addEventListener("pointermove", ev => {
    if (!dragging) return;
    actSetDial(pointerToAngle(ev));
  });
  const endDrag = () => { dragging = false; $("dialSvg").classList.remove("dragging"); };
  $("dialSvg").addEventListener("pointerup", endDrag);
  $("dialSvg").addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", endDrag);

  // 키보드 미세 조절
  window.addEventListener("keydown", ev => {
    if (!G || $("play").hidden) return;
    if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const view = currentView();
    if (!canOperateDial(view)) return;
    if (ev.key === "ArrowLeft") { ev.preventDefault(); actSetDial(view.dialAngle - (ev.shiftKey ? 5 : 1)); }
    else if (ev.key === "ArrowRight") { ev.preventDefault(); actSetDial(view.dialAngle + (ev.shiftKey ? 5 : 1)); }
  });

  // 채팅 & 리액션
  function sendOnlineChat(nm, txt) {
    if (!G || !G.online || !G.net) return;
    const pkt = { t: "chat", n: nm, m: txt, from: G.myId };
    if (G.isHost) { if (G.net.broadcast) G.net.broadcast(pkt, true); }
    else { if (G.net.send) G.net.send(pkt, true); }
  }
  $("chatForm").onsubmit = e => {
    e.preventDefault();
    const txt = $("chatInput").value.trim();
    if (!txt || !G) return;
    $("chatInput").value = "";
    const nm = myDisplayName();
    addChat(nm, txt);
    sendOnlineChat(nm, txt);
  };
  $("reactBar").querySelectorAll("button").forEach(b => {
    b.onclick = () => {
      if (!G) return;
      const em = b.dataset.em;
      const nm = myDisplayName();
      addChat(nm, em);
      sfx("tap");
      sendOnlineChat(nm, em);
    };
  });

  const CUSTOM_KEY = "benny.wavelength.custom.v1";
  function loadCustomText() {
    try { return localStorage.getItem(CUSTOM_KEY) || ""; } catch (e) { return ""; }
  }
  function saveCustomText(txt) {
    try { localStorage.setItem(CUSTOM_KEY, String(txt || "").slice(0, 1200)); } catch (e) {}
  }

  function startSession(opts = {}) {
    clearTimers();
    rankedThisGame = false;
    const isOnline = !!opts.net;
    const isHost = !isOnline || opts.net.isHost;
    const mode = opts.mode || modePick;
    const customCards = W.parseCustomCards(loadCustomText());

    G = {
      online: isOnline,
      net: opts.net || null,
      isHost,
      myId: isOnline ? opts.net.uid : "me",
      watch: !!opts.watch,
      soloRole: opts.soloRole || soloRolePick,
      aiTier: opts.aiTier || "normal",
      mode,
      st: isHost ? W.createGame({ mode, customCards }) : null,
      remoteView: null,
      remoteRole: opts.watch ? "tv" : "operative",
      order: [],
      watchUids: new Set(),
      names: {},
      chats: [{ n: "시스템", m: "🌊 웨이브랭스 시작! 힌트를 보고 180° 다이얼을 맞춰 보세요." }],
      offs: [],
    };

    if (isOnline && G.net) {
      const syncPlayers = () => {
        const pls = G.net.players || {};
        G.order = Object.keys(pls).sort();
        G.watchUids = new Set();
        for (const [uid, p] of Object.entries(pls)) {
          G.names[uid] = (p && p.name) || "게스트";
          if (p && p.watch) G.watchUids.add(uid);
        }
      };
      syncPlayers();
      if (isHost) {
        G.offs.push(G.net.on("players", () => { syncPlayers(); broadcastView(); renderAll(); scheduleAI(); }));
        G.offs.push(G.net.on("msg", (from, m) => {
          if (!G || !m) return;
          if (m.t === "hello") { syncPlayers(); broadcastView(); return; }
          if (m.t === "chat") {
            const nm = G.names[from] || m.n || "게스트";
            addChat(nm, m.m);
            if (G.net.broadcast) G.net.broadcast({ t: "chat", n: nm, m: m.m, from }, true);
            return;
          }
          const r = roleForUid(from);
          if (m.t === "clue" && r === "psychic") {
            const res = W.submitClue(G.st, m.text, G.names[from] || "초능력자");
            if (res.ok) { sfx("good"); onStateChanged(); }
          } else if (m.t === "dial" && r === "operative") {
            W.setDial(G.st, m.angle);
            onStateChanged();
          } else if (m.t === "sidebet" && r === "operative") {
            W.setSideBet(G.st, m.side);
            onStateChanged();
          } else if (m.t === "lock" && r === "operative") {
            const res = W.lockGuess(G.st, G.names[from] || "요원");
            if (res.ok) { sfx(res.result.points >= 3 ? "good" : "tap"); onStateChanged(); }
          }
        }));
      } else {
        G.offs.push(G.net.on("msg", m => {
          if (!G || !m) return;
          if (m.t === "chat") {
            if (m.from && m.from === G.myId) return;
            addChat(m.n, m.m);
            return;
          }
          if (m.t === "state") {
            G.remoteView = m.view;
            if (m.myRole) G.remoteRole = m.myRole;
            renderAll();
          }
        }));
        try { G.net.send({ t: "hello" }, true); } catch (e) {}
      }
    }

    $("home").hidden = true;
    $("play").hidden = false;
    document.body.classList.add("playing");
    if (window.Gate && Gate.setActivity) Gate.setActivity({ act: isOnline ? "play" : "solo", room: isOnline && G.net ? G.net.code : "" });
    if (window.BennyBgm && BennyBgm.on) BennyBgm.start("party");

    if (isHost) onStateChanged();
    else renderAll();
  }

  function restartRound() {
    if (!G || (G.online && !G.isHost)) return;
    clearTimers();
    rankedThisGame = false;
    G.st = W.createGame({ mode: G.mode, customCards: W.parseCustomCards(loadCustomText()) });
    onStateChanged();
  }

  function leaveGame(fromArena = false) {
    clearTimers();
    if (G && G.offs) G.offs.forEach(f => { try { f(); } catch (e) {} });
    const wasOnline = !!(G && G.online);
    const wasHost = !!(G && G.isHost);
    G = null;
    $("play").hidden = true;
    $("home").hidden = false;
    document.body.classList.remove("playing");
    if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "lobby", room: "" });
    if (!fromArena && wasOnline && window.ArenaUI) {
      if (wasHost && ArenaUI.toLobby) ArenaUI.toLobby();
      else if (!wasHost && ArenaUI.leave) ArenaUI.leave();
    }
  }

  if (window.Cozy && Cozy.backGuard) Cozy.backGuard($("backBtn"), () => leaveGame(false));
  else $("backBtn").onclick = () => leaveGame(false);

  let soloRolePick = "operative";
  let modePick = "coop";

  function makeArenaOpt(extra) {
    return Object.assign({
      game: "wavelength",
      title: "🌊 베니 웨이브랭스",
      max: 8,
      min: 1,
      describe: n => n <= 1 ? "혼자 AI 초능력자·요원과 텔레파시 도전 (TV 중계 QR 가능)" : `${n}명이 돌아가며 초능력자가 되어 180° 다이얼을 맞혀요`,
      onStart: ctx => startSession({ net: ctx.net, role: ctx.role, watch: !!(ctx.net.players && ctx.net.players[ctx.net.uid] && ctx.net.players[ctx.net.uid].watch), soloRole: soloRolePick, mode: modePick }),
      onLobby: () => leaveGame(true),
      onLeave: () => leaveGame(true),
    }, extra || {});
  }

  function openOnline(extra) {
    if (!window.ArenaUI) return toast("온라인 모듈을 불러오지 못했어요");
    ArenaUI.open(makeArenaOpt(extra));
  }

  if (window.RoomUI && RoomUI.mount) {
    RoomUI.mount($("roomMount"), {
      game: "wavelength",
      title: "🌊 베니 웨이브랭스",
      max: 8,
      min: 2,
      defaultAi: 2,
      allowHotseat: false,
      allowWatch: true,
      renderOptions(el) {
        const savedCustom = loadCustomText();
        const savedCnt = W.parseCustomCards(savedCustom).length;
        el.innerHTML = `<div style="display:grid;gap:8px">
          <div style="display:grid;gap:5px">
            <span style="font-size:12.5px;color:#94a3b8;font-weight:700">게임 모드</span>
            <div class="seg" id="wlModeSeg">
              <button type="button" class="btn" data-m="coop" aria-pressed="true">🌊 협력 7라운드 (최고 점수)</button>
              <button type="button" class="btn" data-m="vs" aria-pressed="false">⚔️ 팀전 (10점 선취 · 보너스)</button>
            </div>
          </div>
          <div style="display:grid;gap:5px">
            <span style="font-size:12.5px;color:#94a3b8;font-weight:700">혼자 할 때 내 역할</span>
            <div class="seg" id="wlRoleSeg">
              <button type="button" class="btn" data-r="operative" aria-pressed="true">🎯 요원 (AI 힌트 보고 다이얼 맞히기)</button>
              <button type="button" class="btn" data-r="psychic" aria-pressed="false">🔮 초능력자 (내가 힌트 내고 AI가 맞히기)</button>
            </div>
          </div>
          <details class="wl-custom-det">
            <summary id="wlCustomSum">✍️ 우리끼리 커스텀 스펙트럼 추가 (${savedCnt}장 등록됨)</summary>
            <textarea id="wlCustomTa" class="wl-custom-ta" placeholder="한 줄에 '왼쪽|오른쪽' 형식으로 입력해 주세요&#10;예) 집밥 느낌|미슐랭 3스타&#10;예) 아침형 인간|새벽 올빼미">${esc(savedCustom)}</textarea>
          </details>
        </div>`;
        el.querySelectorAll("#wlModeSeg button").forEach(b => {
          b.onclick = () => {
            modePick = b.dataset.m;
            el.querySelectorAll("#wlModeSeg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
            sfx("tap");
          };
        });
        el.querySelectorAll("#wlRoleSeg button").forEach(b => {
          b.onclick = () => {
            soloRolePick = b.dataset.r;
            el.querySelectorAll("#wlRoleSeg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
            sfx("tap");
          };
        });
        const ta = el.querySelector("#wlCustomTa");
        const sum = el.querySelector("#wlCustomSum");
        if (ta) {
          ta.oninput = () => {
            saveCustomText(ta.value);
            const cnt = W.parseCustomCards(ta.value).length;
            if (sum) sum.textContent = `✍️ 우리끼리 커스텀 스펙트럼 추가 (${cnt}장 등록됨)`;
          };
        }
      },
      onLocalStart: st => {
        const aiSeat = (st.seats || []).find(s => s.kind === "ai");
        startSession({ soloRole: soloRolePick, mode: modePick, watch: !!st.meWatch, aiTier: aiSeat ? aiSeat.tier : "normal" });
      },
      onOnlineHost: ({ watch, title, pw } = {}) => {
        if (window.ArenaUI && ArenaUI.hostNow) ArenaUI.hostNow(makeArenaOpt(), { watch, title, pw });
        else openOnline();
      },
      onJoinRoom: ({ game, code, watch }) => {
        if (game === "wavelength" && window.ArenaUI && ArenaUI.joinNow) ArenaUI.joinNow(makeArenaOpt(), code, { watch });
        else if (window.RoomUI && RoomUI._core) location.href = RoomUI._core.roomNavUrl(game, code, watch, "../");
      },
      footerButtons: [
        { id: "wlRulesFoot", label: "❓ 하는 법", onClick: openRules },
        { id: "wlRankFoot", label: "🏆 랭킹 · 전적", onClick: () => { if (window.GRank) GRank.open("wavelength"); } },
      ],
    });
  }

  if (window.ArenaUI && ArenaUI.checkUrl) ArenaUI.checkUrl(() => openOnline());

  window.__wavelength = { get G() { return G; }, startSession, currentView, actSubmitClue, actSetDial, actLockGuess, actNextRound };
})();
