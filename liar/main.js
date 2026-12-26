/* 베니 라이어 v3 — 통합 열린 방 목록 + 방 제목·비밀번호 + 단일 선명 다크 라운지 + Lo-Fi BGM + 실시간 토론 */
(() => {
  "use strict";
  const L = window.BennyLiar;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sfx = name => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(name); } catch (e) {} };

  const STATS_KEY = "liar.stats.v1";

  let mode = "idle"; // idle | local | online
  let isHost = false;
  let isSpec = false;
  let net = null;
  let st = null;
  let view = null;
  let revealOpen = false;
  let spyRefOpen = false;
  let aiTimer = null;
  let coachOn = false;
  let coachUI = null;
  let roomCtl = null;
  let lastCfg = { topicId: "random", mode: "normal", rounds: 1, fillAi: true };
  let scoreReported = false;
  let chatSeq = 0;
  let chatUnread = 0;
  let chatOffFn = null;
  let msgOffFn = null;
  let playersOffFn = null;

  const stopAiTimer = () => { if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; } };
  const cleanupNetListeners = () => {
    if (chatOffFn) { chatOffFn(); chatOffFn = null; }
    if (msgOffFn) { msgOffFn(); msgOffFn = null; }
    if (playersOffFn) { playersOffFn(); playersOffFn = null; }
  };

  // ── 1. 공용 Lo-Fi 라운지 / 미스터리 BGM 연결 (로비·인게임 토글 동기화)
  if (window.BennyBgm) {
    BennyBgm.bindButton($("bgmBtn"));
    BennyBgm.bindButton($("inBgmBtn"));
    BennyBgm.start("lounge");
  }

  // ── 2. 로컬 전적 저장소 (오프라인·온라인 통합 풍부한 통계)
  function loadStats() {
    try {
      const raw = JSON.parse(localStorage.getItem(STATS_KEY) || "null");
      if (raw && typeof raw === "object") return raw;
    } catch (e) {}
    return { n: 0, w: 0, l: 0, pts: 0, streak: 0, bestStreak: 0, citN: 0, citW: 0, liarN: 0, liarW: 0, revW: 0, hist: [] };
  }
  function saveStats(s) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function recordLocalStats(v, won) {
    const s = loadStats();
    const wasLiar = v.myIdx === v.liarIdx;
    const gained = (v.roundScores && v.roundScores[v.myIdx]) || 0;
    s.n++;
    if (won) { s.w++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); }
    else { s.l++; s.streak = 0; }
    s.pts += gained;
    if (wasLiar) {
      s.liarN++;
      if (won) s.liarW++;
      if (won && v.liarGuess === v.secretWord) s.revW++;
    } else {
      s.citN++;
      if (won) s.citW++;
    }
    s.hist = [{
      t: Date.now(),
      topic: v.topicName,
      word: v.secretWord,
      role: wasLiar ? "라이어" : "시민",
      won,
      pts: gained,
    }].concat(s.hist || []).slice(0, 8);
    saveStats(s);
  }

  // ── 3. 실시간 토론 대화창 (오프라인 AI 토론 + 온라인 방 채팅 통합)
  function clearChat(tagText) {
    $("chatLog").innerHTML = "";
    $("chatModeTag").textContent = tagText || "실시간 토론";
    chatUnread = 0;
    syncUnread();
  }
  function syncUnread() {
    const el = $("chatUnread");
    if (!el) return;
    const isMobile = window.innerWidth < 860;
    const panelOpen = $("chatPanel").classList.contains("open");
    if (!isMobile || panelOpen) chatUnread = 0;
    el.hidden = chatUnread <= 0;
    el.textContent = chatUnread > 9 ? "9+" : String(chatUnread);
  }
  function pushChat(who, text, kind = "other") {
    const log = $("chatLog");
    if (!log) return;
    const row = document.createElement("div");
    row.className = `lr-cmsg ${kind}`;
    row.innerHTML = kind === "sys"
      ? `<span>${esc(text)}</span>`
      : `<b>${esc(who)}</b><span>${esc(text)}</span>`;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
    if (kind !== "me" && window.innerWidth < 860 && !$("chatPanel").classList.contains("open")) {
      chatUnread++;
      syncUnread();
    }
  }
  function maybeAiChatter(event, extra = {}) {
    if (mode !== "local" || !st || st.phase === "result") return;
    const msg = L.pickAiChat(st, event, Object.assign({ seq: ++chatSeq }, extra));
    if (msg) setTimeout(() => { if (mode === "local" && st) pushChat(`${msg.name} (AI)`, msg.text, "other"); }, 350);
  }
  function sendDiscussion(raw) {
    const txt = String(raw || "").trim().slice(0, 100);
    if (!txt) return;
    if (mode === "online" && net && net.chat) {
      net.chat(txt).catch(() => {});
    } else {
      const meName = (view && view.myIdx >= 0 && view.players[view.myIdx] && view.players[view.myIdx].name) || "나";
      pushChat(meName, txt, "me");
      maybeAiChatter("reply", { text: txt, excludeIdx: view ? view.myIdx : -1 });
    }
  }

  let chatComposing = false;
  $("chatInput").addEventListener("compositionstart", () => { chatComposing = true; });
  $("chatInput").addEventListener("compositionend", () => { chatComposing = false; });
  $("chatInput").addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.isComposing || e.keyCode === 229 || chatComposing)) e.preventDefault();
  });
  $("chatForm").addEventListener("submit", e => {
    e.preventDefault();
    if (chatComposing) return;
    const inp = $("chatInput");
    sendDiscussion(inp.value);
    inp.value = "";
  });
  $("chatQuick").addEventListener("click", e => {
    const b = e.target.closest("[data-q]");
    if (b) sendDiscussion(b.dataset.q);
  });
  $("chatToggleBtn").onclick = () => {
    const open = $("chatPanel").classList.toggle("open");
    $("chatToggleBtn").setAttribute("aria-expanded", String(open));
    syncUnread();
    if (open) $("chatLog").scrollTop = $("chatLog").scrollHeight;
  };
  $("chatCloseBtn").onclick = () => {
    $("chatPanel").classList.remove("open");
    $("chatToggleBtn").setAttribute("aria-expanded", "false");
  };

  function showPlay(on) {
    document.body.classList.toggle("playing", !!on);
    $("play").hidden = !on;
    $("home").hidden = !!on;
    if (!on) {
      $("chatPanel").classList.remove("open");
      document.body.classList.remove("is-tv");
      if (window.BennyBgm) BennyBgm.setMood("lounge");
      if (roomCtl && roomCtl.refreshRooms) roomCtl.refreshRooms();
    }
  }

  // ── 4. ❓ 하는 법 — 1분 움직이는 규칙 브리핑 (Tutorial.open) + 안전 폴백
  function showRules() {
    if (window.Tutorial && Tutorial.open) {
      Tutorial.open({
        id: "liar",
        title: "🕵️ 베니 라이어 1분 규칙 브리핑",
        autoplay: false,
        steps: [
          {
            tag: "STEP 1 · 비밀 역할 배정",
            title: "시민은 제시어를, 라이어는 주제만 알아요!",
            boardHtml: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:340px">
              <div style="padding:12px;border-radius:12px;background:rgba(99,102,241,.22);border:1.5px solid #818cf8;text-align:center">
                <div style="font-size:24px">🙂</div><b style="color:#fff">시민</b><div style="color:#fde68a;font-weight:800;margin-top:4px">떡볶이</div>
              </div>
              <div style="padding:12px;border-radius:12px;background:rgba(239,68,68,.22);border:1.5px solid #f87171;text-align:center">
                <div style="font-size:24px">🕵️</div><b style="color:#fff">라이어</b><div style="color:#fca5a5;font-weight:800;margin-top:4px">주제: 음식 (?)</div>
              </div>
            </div>`,
            body: "각자 카드를 눌러 <b>비밀 제시어</b>를 확인합니다. <b>바보 모드</b>를 고르면 라이어가 같은 주제의 살짝 다른 단어(예: 라면)를 받아 본인도 라이어인지 모르게 돼요!",
          },
          {
            tag: "STEP 2 · 한 줄 힌트 & 실시간 토론",
            title: "들키지 않게 설명하고, 대화창에서 추리해요!",
            boardHtml: `<div style="display:grid;gap:6px;width:100%;max-width:360px;font-size:13px">
              <div style="padding:8px 11px;border-radius:10px;background:rgba(255,255,255,.08)"><b>다오:</b> 쫄깃하고 매콤해요!</div>
              <div style="padding:8px 11px;border-radius:10px;background:rgba(255,255,255,.08)"><b>배찌:</b> 학교 앞 간식 느낌이에요</div>
              <div style="padding:8px 11px;border-radius:10px;background:rgba(239,68,68,.18);border:1px solid #f87171"><b>디지니:</b> 따뜻할 때 맛있어요… (수상!)</div>
            </div>`,
            body: "시민은 라이어가 눈치채지 못할 만큼만 힌트를 주고, 라이어는 앞사람 말에서 감을 잡아 자연스럽게 묻어가야 해요. 오른쪽 <b>💬 토론 대화창</b>에서 자유롭게 의심하고 반박해 보세요!",
          },
          {
            tag: "STEP 3 · 투표 & 라이어 최후 반격",
            title: "라이어를 잡아도 제시어를 맞히면 역전승!",
            boardHtml: `<div style="display:grid;gap:8px;text-align:center;width:100%;max-width:340px">
              <div style="padding:10px;border-radius:12px;background:rgba(16,185,129,.18);border:1px solid #34d399;color:#d1fae5"><b>시민 승 (+2점)</b>: 라이어 지목 + 반격 실패</div>
              <div style="padding:10px;border-radius:12px;background:rgba(245,158,11,.18);border:1px solid #fbbf24;color:#fef3c7"><b>라이어 승 (+3점)</b>: 투표 생존/동률 또는 제시어 역전 맞히기!</div>
            </div>`,
            body: "다수결로 라이어를 지목하면, 라이어에게 <b>주제 후보 12개 중 제시어를 맞힐 마지막 기회</b>가 주어져요. 엉뚱한 시민을 찍거나 동률이면 라이어 즉시 승리!",
          },
          {
            tag: "STEP 4 · TV 중계 & 폰 멀티",
            title: "거실 TV는 중계 보드, 폰은 비밀 카드!",
            boardHtml: `<div style="display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap">
              <div style="padding:12px 16px;border-radius:12px;background:rgba(2,132,199,.22);border:1.5px solid #38bdf8;text-align:center">📺 <b>TV 중계 화면</b><br><small style="color:#bae6fd">제시어·라이어 완전 가림</small></div>
              <span style="font-size:20px">⇄</span>
              <div style="padding:12px 16px;border-radius:12px;background:rgba(99,102,241,.22);border:1.5px solid #818cf8;text-align:center">📱 <b>각자 스마트폰</b><br><small style="color:#e0e7ff">QR 스캔 → 내 역할만 확인</small></div>
            </div>`,
            body: "대기실에서 <b>📺 TV 중계 / 관전 모드</b>를 켜고 <b>🔗 TV 중계 · QR 방 열기</b>를 누르면 PC/TV는 자리에서 빠져 비밀 단어가 절대 새지 않는 중계 보드만 보여 줘요.",
          },
        ],
      });
      return;
    }
    if (window.Cozy && Cozy.modal) {
      Cozy.modal({
        title: "🕵️ 베니 라이어 하는 법",
        html: `<ul class="howto" style="text-align:left">
          <li>시민들은 같은 <b>비밀 제시어</b>를, 라이어 1명은 주제만 받아요. (바보 모드는 유사 단어!)</li>
          <li>돌아가며 한 줄 힌트를 내고, <b>💬 토론 대화창</b>에서 수상한 사람을 추리해요.</li>
          <li>투표로 라이어를 지목하면 라이어가 제시어를 맞힐 마지막 반격 기회가 생겨요!</li>
          <li><b>📺 TV 중계 모드</b>에서는 경기 종료 전까지 비밀 단어와 라이어가 절대 안 보여요.</li>
        </ul>`,
        buttons: [{ label: "알겠어요", primary: true }],
        dismiss: true,
      });
    }
  }

  // ── 5. 🏆 풍부한 전적 & 글로벌 랭킹 2탭 모달
  function openRanking() {
    const s = loadStats();
    const rate = (w, n) => (n ? Math.round((w / n) * 100) : 0);
    const html = `
      <div class="lr-rk-tabs" role="tablist">
        <button type="button" class="btn primary" data-rktab="mine" aria-pressed="true">📊 내 전적 · 통계</button>
        <button type="button" class="btn" data-rktab="global" aria-pressed="false">🏆 전체 · 친구 랭킹</button>
      </div>
      <div id="lrRkMine">
        <div class="lr-stat-grid">
          <div class="lr-stat-box"><span>총 판수</span><b>${s.n}판</b></div>
          <div class="lr-stat-box"><span>전체 승률</span><b>${rate(s.w, s.n)}%</b></div>
          <div class="lr-stat-box"><span>누적 점수</span><b>${s.pts}점</b></div>
          <div class="lr-stat-box"><span>최고 연승</span><b>🔥 ${s.bestStreak}</b></div>
          <div class="lr-stat-box"><span>라이어 역전승</span><b>⚡ ${s.revW}회</b></div>
          <div class="lr-stat-box"><span>현재 연승</span><b>${s.streak}연승</b></div>
        </div>
        <div class="lr-role-bars">
          <div class="lr-rbar">
            <div class="lr-rbar-hd"><span>🙂 시민 승률 (${s.citW}승 / ${s.citN}판)</span><b>${rate(s.citW, s.citN)}%</b></div>
            <div class="lr-rbar-tr"><i style="width:${rate(s.citW, s.citN)}%"></i></div>
          </div>
          <div class="lr-rbar">
            <div class="lr-rbar-hd"><span>🕵️ 라이어 승률 (${s.liarW}승 / ${s.liarN}판)</span><b>${rate(s.liarW, s.liarN)}%</b></div>
            <div class="lr-rbar-tr"><i style="width:${rate(s.liarW, s.liarN)}%"></i></div>
          </div>
        </div>
        <div style="text-align:left;font:800 0.86rem var(--round);margin-bottom:6px;color:var(--ink)">📜 최근 기록</div>
        <div class="lr-hist">
          ${s.hist && s.hist.length
            ? s.hist.map(h => `<div class="lr-hist-row">
                <span>${h.won ? "✅" : "❌"} <b>${esc(h.word)}</b> <small style="color:var(--soft)">(${esc(h.topic)} · ${esc(h.role)})</small></span>
                <b style="color:var(--gold)">+${h.pts}점</b>
              </div>`).join("")
            : `<p style="margin:6px 0;color:var(--soft);font-size:0.86rem">아직 플레이 기록이 없어요. 첫 판을 끝내면 역할별 승률과 기록이 바로 쌓여요!</p>`}
        </div>
      </div>
      <div id="lrRkGlobal" hidden>
        <div id="lrRkMount"></div>
      </div>
    `;
    if (window.Cozy && Cozy.modal) {
      Cozy.modal({
        title: "🏆 베니 라이어 랭킹 · 전적",
        html,
        buttons: [
          { label: "🌐 전체 아케이드 랭킹", onClick: () => { if (window.GRank) GRank.open("liar"); } },
          { label: "닫기", primary: true },
        ],
        dismiss: true,
      });
      const ov = document.querySelector(".overlay:last-of-type");
      if (!ov) return;
      let mounted = false;
      ov.querySelectorAll("[data-rktab]").forEach(btn => {
        btn.onclick = () => {
          const isMine = btn.dataset.rktab === "mine";
          ov.querySelectorAll("[data-rktab]").forEach(x => {
            const on = x === btn;
            x.classList.toggle("primary", on);
            x.setAttribute("aria-pressed", String(on));
          });
          ov.querySelector("#lrRkMine").hidden = !isMine;
          ov.querySelector("#lrRkGlobal").hidden = isMine;
          if (!isMine && !mounted) {
            mounted = true;
            if (window.GRank && GRank.mount) GRank.mount(ov.querySelector("#lrRkMount"), "liar");
          }
        };
      });
    } else if (window.GRank) {
      GRank.open("liar");
    }
  }

  function updateCoach() {
    if (!coachOn || !view) {
      if (coachUI && coachUI.hide) coachUI.hide();
      return;
    }
    const adv = L.coachAdvice(view);
    const html = `<div style="display:grid;gap:6px;font-size:13.5px;line-height:1.5">
      <div><b>👀 흐름</b>: ${esc(adv.opp)}</div>
      <div><b>📊 상황</b>: ${esc(adv.me)}</div>
      <div><b>💡 팁</b>: ${esc(adv.tip)}</div>
    </div>`;
    if (window.CoachPanel && CoachPanel.create) {
      if (!coachUI) coachUI = CoachPanel.create({ title: "🧑‍🏫 AI 추리 선생님", onClose: () => { coachOn = false; $("coachBtn").setAttribute("aria-pressed", "false"); } });
      if (coachUI.show) coachUI.show();
      if (coachUI.set) coachUI.set(html);
      else if (coachUI.update) coachUI.update(html);
    } else if (window.Cozy && Cozy.toast) {
      Cozy.toast(`🧑‍🏫 ${adv.tip}`, 2800);
    }
  }

  $("coachBtn").onclick = () => {
    coachOn = !coachOn;
    $("coachBtn").setAttribute("aria-pressed", String(coachOn));
    updateCoach();
  };
  $("inRulesBtn").onclick = showRules;

  function modeKo(m) {
    if (m === "spyfall") return "🧳 스파이폴";
    if (m === "fool") return "🤪 바보 모드";
    return "🕵️ 정통 라이어";
  }

  function buildOptionUI(el, cfg, setCfg) {
    el.innerHTML = `
      <div class="lr-opt-row">
        <span>규칙 모드</span>
        <div class="seg" id="lrModeSeg">
          <button type="button" class="btn" data-v="normal" aria-pressed="${cfg.mode !== "fool" && cfg.mode !== "spyfall"}">🕵️ 정통</button>
          <button type="button" class="btn" data-v="fool" aria-pressed="${cfg.mode === "fool"}">🤪 바보</button>
          <button type="button" class="btn" data-v="spyfall" aria-pressed="${cfg.mode === "spyfall"}">🧳 스파이폴</button>
        </div>
      </div>
      <div class="lr-opt-row" id="lrTopicRow" ${cfg.mode === "spyfall" ? "hidden" : ""}>
        <span>주제</span>
        <select id="lrTopicSel">
          <option value="random">🎲 무작위 주제</option>
          ${L.TOPICS.map(t => `<option value="${t.id}">${t.emoji} ${t.name}</option>`).join("")}
        </select>
      </div>
      <div class="lr-opt-row">
        <span>설명 바퀴</span>
        <div class="seg" id="lrRoundSeg">
          <button type="button" class="btn" data-v="1" aria-pressed="${cfg.rounds !== 2}">1바퀴</button>
          <button type="button" class="btn" data-v="2" aria-pressed="${cfg.rounds === 2}">2바퀴</button>
        </div>
      </div>
    `;
    const sel = el.querySelector("#lrTopicSel");
    const topicRow = el.querySelector("#lrTopicRow");
    sel.value = cfg.topicId || "random";
    sel.onchange = () => setCfg({ topicId: sel.value });
    el.querySelector("#lrModeSeg").onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      el.querySelectorAll("#lrModeSeg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      if (topicRow) topicRow.hidden = b.dataset.v === "spyfall";
      setCfg({ mode: b.dataset.v });
    };
    el.querySelector("#lrRoundSeg").onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      el.querySelectorAll("#lrRoundSeg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      setCfg({ rounds: Number(b.dataset.v) });
    };
  }

  function publishOnline() {
    if (mode !== "online" || !isHost || !net || !st) return;
    const pl = net.players || {};
    const seatByUid = new Map();
    for (const p of st.players) if (p.id && !p.id.startsWith("ai:")) seatByUid.set(p.id, p.idx);

    const watchView = L.publicView(st, -1);
    for (const uid of Object.keys(pl)) {
      if (uid === net.uid) continue;
      const v = seatByUid.has(uid) ? L.publicView(st, seatByUid.get(uid)) : watchView;
      net.send(uid, { t: "lv", v }, true);
    }

    const mySeat = seatByUid.has(net.uid) ? seatByUid.get(net.uid) : -1;
    view = mySeat >= 0 ? L.publicView(st, mySeat) : watchView;
    isSpec = mySeat < 0;
    renderPlay();
    scheduleAi();
    maybeReportScore();
  }

  function refreshLocal() {
    if (!st) return;
    const meIdx = st.players.findIndex(p => p.kind === "human");
    view = L.publicView(st, isSpec ? -1 : meIdx);
    renderPlay();
    scheduleAi();
    maybeReportScore();
  }

  function commitHostState(prevPhase) {
    if (st && prevPhase && prevPhase !== st.phase) {
      if (st.phase === "clue") pushChat("", `💬 힌트 라운드 시작! 주제: ${st.topicName}`, "sys");
      else if (st.phase === "vote") {
        pushChat("", "🗳️ 모든 힌트가 나왔어요! 대화창에서 토론하고 라이어를 지목하세요.", "sys");
        maybeAiChatter("vote");
      } else if (st.phase === "guess") {
        pushChat("", "⚡ 라이어가 지목됐어요! 최후 반격으로 제시어를 맞힐 수 있을까요?", "sys");
      } else if (st.phase === "result") {
        pushChat("", `🏁 결과 공개: 제시어 '${st.secretWord}' · ${st.winReason}`, "sys");
      }
    }
    if (mode === "online") publishOnline();
    else refreshLocal();
  }

  function maybeReportScore() {
    if (scoreReported || !view || view.phase !== "result" || view.myIdx < 0) return;
    scoreReported = true;
    const won = (view.winner === "citizens" && view.myIdx !== view.liarIdx)
      || (view.winner === "liar" && view.myIdx === view.liarIdx);
    sfx(won ? "win" : "lose");
    recordLocalStats(view, won);
    if (window.GRank && GRank.result) {
      try {
        GRank.result("liar", {
          mode: mode === "online" ? "friend" : "ai",
          res: won ? "w" : "l",
          beat: won ? 1 : 0,
          score: (view.roundScores && view.roundScores[view.myIdx]) || 0,
        });
      } catch (e) {}
    }
  }

  function scheduleAi() {
    stopAiTimer();
    if (!st || (mode === "online" && !isHost) || st.phase === "result") return;
    const fast = mode === "local" && isSpec ? 550 : 750;

    if (st.phase === "clue") {
      const ti = L.currentTurnIdx(st);
      if (ti >= 0 && st.players[ti].kind === "ai") {
        aiTimer = setTimeout(() => {
          if (!st || st.phase !== "clue") return;
          const prev = st.phase;
          const txt = L.pickAiClue(st, ti);
          if (L.submitClue(st, ti, txt)) {
            maybeAiChatter("clue", { excludeIdx: ti });
            commitHostState(prev);
          }
        }, fast);
      }
    } else if (st.phase === "vote") {
      const pendingAi = st.players.find(p => p.kind === "ai" && st.votes[p.idx] == null);
      if (pendingAi) {
        aiTimer = setTimeout(() => {
          if (!st || st.phase !== "vote") return;
          const prev = st.phase;
          const target = L.pickAiVote(st, pendingAi.idx);
          if (L.submitVote(st, pendingAi.idx, target)) commitHostState(prev);
        }, 420);
      }
    } else if (st.phase === "guess") {
      if (st.players[st.liarIdx].kind === "ai") {
        aiTimer = setTimeout(() => {
          if (!st || st.phase !== "guess") return;
          const prev = st.phase;
          const g = L.pickAiGuess(st);
          if (L.submitLiarGuess(st, st.liarIdx, g)) commitHostState(prev);
        }, 900);
      }
    }
  }

  function sendAction(act) {
    if (mode === "local") {
      handleAction(act, view ? view.myIdx : -1);
    } else if (mode === "online" && net) {
      if (isHost) handleAction(act, view ? view.myIdx : -1);
      else net.sendToHost ? net.sendToHost(act, true) : net.send(act, true);
    }
  }

  function handleAction(act, actorIdx) {
    if (!st || !act || actorIdx < 0 || actorIdx >= st.players.length) return;
    const prev = st.phase;
    if (act.t === "ready") {
      if (L.markReady(st, actorIdx)) commitHostState(prev);
    } else if (act.t === "clue") {
      if (L.submitClue(st, actorIdx, act.text)) {
        maybeAiChatter("clue", { excludeIdx: actorIdx });
        commitHostState(prev);
      }
    } else if (act.t === "vote") {
      if (L.submitVote(st, actorIdx, Number(act.target))) commitHostState(prev);
    } else if (act.t === "guess") {
      if (L.submitLiarGuess(st, actorIdx, act.word)) commitHostState(prev);
    } else if (act.t === "early_spy_guess") {
      if (L.submitEarlySpyGuess(st, actorIdx, act.word)) commitHostState(prev);
    }
  }

  function phaseLabel(v) {
    if (v.phase === "reveal") return "역할 확인";
    if (v.phase === "clue") return `힌트 (${v.roundNum}/${v.rounds})`;
    if (v.phase === "vote") return `투표 (${v.voteCount}/${v.players.length})`;
    if (v.phase === "guess") return "라이어 최후 반격";
    return "결과 공개";
  }

  function renderPlay() {
    if (!view) return;
    const v = view;
    if (window.BennyBgm) {
      BennyBgm.setMood((v.phase === "vote" || v.phase === "guess") ? "tension" : "lounge");
    }
    $("tvBanner").hidden = !isSpec;
    document.body.classList.toggle("is-tv", mode === "online" && isSpec);
    $("topicBadge").textContent = `${v.topicEmoji} 주제: ${v.topicName}`;
    $("phaseBadge").textContent = phaseLabel(v);
    $("barSub").textContent = `${v.topicName} · ${phaseLabel(v)}${isSpec ? " · TV 중계" : ""}`;

    const body = $("stageBody");
    const playersGrid = `<div class="lr-plist">
      ${v.players.map(p => {
        const isTurn = v.phase === "clue" && v.turnIdx === p.idx;
        const done = (v.phase === "reveal" && p.ready) || (v.phase === "vote" && p.voted);
        const tag = isTurn ? "💬 차례" : done ? "✅" : p.kind === "ai" ? "🤖" : "👤";
        return `<div class="lr-pchip ${isTurn ? "turn" : ""} ${done ? "done" : ""}">
          <span>${esc(p.name)}</span><span>${tag}</span>
        </div>`;
      }).join("")}
    </div>`;

    const cluesList = v.clues.length
      ? `<div class="lr-clues">${v.clues.map(c => {
          const p = v.players[c.playerIdx];
          return `<div class="lr-clue"><b>${esc(p ? p.name : "?")}</b><span>${esc(c.text)}</span><em>${c.round}바퀴</em></div>`;
        }).join("")}</div>`
      : `<p>아직 등록된 힌트가 없어요.</p>`;

    // 스파이폴 16개 장소 공개 참고표 (TV·시민·스파이 모두 안전하게 공유) + 스파이 전용 즉시 지목
    const spyRefHtml = v.mode === "spyfall" && (v.phase === "clue" || v.phase === "vote") ? `
      <details id="lrSpyRefDet" ${spyRefOpen ? "open" : ""} style="margin-top:8px;padding:8px 10px;border-radius:11px;background:rgba(15,23,42,.55);border:1px solid rgba(56,189,248,.28);text-align:left">
        <summary style="cursor:pointer;font-weight:800;font-size:12.5px;color:#7dd3fc">🗺️ 스파이폴 16개 전체 장소 목록 보기 (참고용)</summary>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px">
          ${L.SPYFALL_LOCATIONS.map(loc => `<span style="padding:4px 8px;border-radius:8px;background:rgba(30,41,59,.85);border:1px solid rgba(148,163,184,.25);font-size:12px;color:#e2e8f0">${esc(loc.name)}</span>`).join("")}
        </div>
      </details>
      ${!isSpec && v.myRole === "liar" ? `
      <details style="margin-top:6px;padding:8px 10px;border-radius:11px;background:rgba(127,29,29,.28);border:1px solid rgba(248,113,113,.45);text-align:left">
        <summary style="cursor:pointer;font-weight:800;font-size:12.5px;color:#fca5a5">⚡ 스파이 즉시 장소 지목 (맞히면 바로 승리 · 틀리면 즉패!)</summary>
        <div class="lr-guess-grid" style="margin-top:8px">
          ${L.SPYFALL_LOCATIONS.map(loc => `<button type="button" class="btn" data-early-spy="${esc(loc.name)}">${esc(loc.name)}</button>`).join("")}
        </div>
      </details>` : ""}
    ` : "";

    if (v.phase === "reveal") {
      if (isSpec) {
        body.innerHTML = `
          <div class="lr-card">
            <h2>각자 폰에서 역할을 확인 중이에요</h2>
            <p>모두 확인 버튼을 누르면 바로 힌트 라운드가 시작됩니다. 이 화면에는 제시어가 표시되지 않아요.</p>
            ${playersGrid}
          </div>`;
      } else {
        const liarUi = v.myRole === "liar";
        const isSpy = v.mode === "spyfall";
        const big = revealOpen
          ? (liarUi
              ? (isSpy ? "🕵️ 당신은 스파이!" : "🕵️ 당신은 라이어!")
              : (isSpy ? `📍 ${esc(v.myWord)}<br><small style="font-size:.6em;color:#7dd3fc">🪪 직업: ${esc(v.myJob || "시민")}</small>` : esc(v.myWord)))
          : "👆 눌러서 확인";
        const sub = revealOpen
          ? (liarUi
              ? (isSpy ? "장소를 모릅니다! 다른 사람들의 힌트를 듣고 장소를 눈치채세요!" : `주제 '${v.topicName}'만 참고해 자연스럽게 힌트를 내세요!`)
              : (isSpy ? "내 직업 시점에서 이 장소를 은근히 묘사하세요. 스파이가 장소를 눈치채지 못하게!" : "다시 누르면 가려져요. 옆 사람에게 보이지 않게 조심!"))
          : "확인한 뒤 아래 '확인 완료'를 눌러 주세요";
        const meDone = v.players[v.myIdx] && v.players[v.myIdx].ready;
        body.innerHTML = `
          <div class="lr-card">
            <h2>내 비밀 카드</h2>
            <button type="button" class="lr-secret-btn ${liarUi ? "is-liar" : ""}" id="secretBtn" aria-pressed="${revealOpen}">
              <span class="bigw">${big}</span>
              <small>${esc(sub)}</small>
            </button>
            <button type="button" class="btn primary big" id="readyBtn" ${meDone ? "disabled" : ""}>${meDone ? "다른 사람 확인 대기 중…" : "✅ 확인 완료 · 시작하기"}</button>
            ${playersGrid}
          </div>`;
        body.querySelector("#secretBtn").onclick = () => { revealOpen = !revealOpen; sfx("flip"); renderPlay(); };
        body.querySelector("#readyBtn").onclick = () => { revealOpen = false; sfx("pop"); sendAction({ t: "ready" }); };
      }
    } else if (v.phase === "clue") {
      const turnP = v.players[v.turnIdx];
      const myTurn = !isSpec && v.turnIdx === v.myIdx;
      const chips = myTurn ? L.quickHintsForView(v) : [];
      body.innerHTML = `
        <div class="lr-card">
          <h2>${myTurn ? "🎤 내 차례! 한 줄 힌트를 적어 주세요" : `💬 ${esc(turnP ? turnP.name : "?")} 님의 힌트 차례`}</h2>
          ${playersGrid}
          ${cluesList}
          ${myTurn ? `
            <form class="lr-form" id="clueForm">
              <input type="text" id="clueIn" maxlength="32" placeholder="예: 빨갛고 뜨거워요 (정답 직접 언급 금지)" autocomplete="off" required>
              <div class="lr-chips">${chips.map(h => `<button type="button" class="lr-chip" data-h="${esc(h)}">${esc(h)}</button>`).join("")}</div>
              <button type="submit" class="btn primary big">힌트 제출</button>
            </form>` : ""}
          ${spyRefHtml}
        </div>`;
      if (myTurn) {
        const form = body.querySelector("#clueForm");
        const inp = body.querySelector("#clueIn");
        body.querySelectorAll(".lr-chip").forEach(c => { c.onclick = () => { inp.value = c.dataset.h; inp.focus(); }; });
        form.onsubmit = e => {
          e.preventDefault();
          const txt = inp.value.trim();
          if (!txt) return;
          sfx("pop");
          sendAction({ t: "clue", text: txt });
        };
      }
    } else if (v.phase === "vote") {
      const voted = !isSpec && v.myVote != null;
      body.innerHTML = `
        <div class="lr-card">
          <h2>🗳️ 라이어 지목 투표 (${v.voteCount}/${v.players.length})</h2>
          <p>${isSpec ? "각자 폰에서 의심되는 사람을 지목하고 있어요." : voted ? "투표 완료! 다른 사람을 기다리는 중이에요." : "대화창으로 토론하고 가장 수상한 사람을 눌러 주세요."}</p>
          ${cluesList}
          ${!isSpec && !voted ? `<div class="lr-votes">
            ${v.players.filter(p => p.idx !== v.myIdx).map(p => `<button type="button" class="btn" data-vote="${p.idx}">👉 ${esc(p.name)}</button>`).join("")}
          </div>` : playersGrid}
          ${spyRefHtml}
        </div>`;
      body.querySelectorAll("[data-vote]").forEach(b => {
        b.onclick = () => { sfx("place"); sendAction({ t: "vote", target: Number(b.dataset.vote) }); };
      });
    } else if (v.phase === "guess") {
      const accused = v.players[v.accusedIdx];
      const amLiar = !isSpec && v.myIdx === v.accusedIdx && v.myRole === "liar";
      body.innerHTML = `
        <div class="lr-card">
          <h2>⚡ 라이어 적발! ${esc(accused ? accused.name : "?")} 님의 최후 반격</h2>
          <p>${amLiar ? "제시어를 맞히면 역전승합니다! 하나를 골라 주세요." : "라이어가 비밀 제시어를 맞히려고 고민 중이에요…"}</p>
          <div class="lr-guess-grid">
            ${v.guessChoices.map(w => amLiar
              ? `<button type="button" class="btn" data-guess="${esc(w)}">${esc(w)}</button>`
              : `<span class="btn" style="cursor:default;opacity:.78;text-align:center">${esc(w)}</span>`).join("")}
          </div>
          ${cluesList}
        </div>`;
      if (amLiar) {
        body.querySelectorAll("[data-guess]").forEach(b => {
          b.onclick = () => { sfx("tap"); sendAction({ t: "guess", word: b.dataset.guess }); };
        });
      }
    } else {
      const liarP = v.players[v.liarIdx];
      const canReplay = mode === "local" || (mode === "online" && isHost);
      body.innerHTML = `
        <div class="lr-card">
          <div class="lr-result-hero">
            <b>${v.winner === "citizens" ? "🎉 시민 승리!" : "🕵️ 라이어 승리!"}</b>
            <span class="word">${esc(v.secretWord)}</span>
            <p>${esc(v.winReason)}</p>
            <p>라이어: <b style="font-size:1rem;color:#ef4444">${esc(liarP ? liarP.name : "?")}</b>${v.foolWord ? ` · 바보 단어: ${esc(v.foolWord)}` : ""}</p>
          </div>
          <div style="display:grid;gap:6px">
            ${v.players.map((p, i) => {
              const jobTag = v.mode === "spyfall" ? (i === v.liarIdx ? " · 스파이" : (v.jobs && v.jobs[i] ? ` · 🪪 ${v.jobs[i]}` : "")) : "";
              return `<div class="lr-score-row ${i === v.liarIdx ? "liar" : ""}">
              <span>${i === v.liarIdx ? "🕵️" : "🙂"} ${esc(p.name)}${esc(jobTag)}</span>
              <b>+${v.roundScores ? v.roundScores[i] : 0}점 (누적 ${p.score}점)</b>
            </div>`;
            }).join("")}
          </div>
          ${cluesList}
          ${canReplay ? `<div class="row" style="gap:8px">
            <button type="button" class="btn primary grow" id="againBtn">🔄 한 판 더</button>
            <button type="button" class="btn" id="resRankBtn">🏆 전적</button>
            ${mode === "online" ? `<button type="button" class="btn grow" id="lobbyBtn">🛋️ 대기실로</button>` : `<button type="button" class="btn grow" id="homeBtn">🏠 방으로</button>`}
          </div>` : `<p style="text-align:center">방장이 다음 판을 열면 바로 시작돼요.</p>`}
        </div>`;
      const again = body.querySelector("#againBtn");
      if (again) again.onclick = () => {
        scoreReported = false;
        revealOpen = false;
        const prevScores = st.players.map(p => ({ id: p.id, name: p.name, kind: p.kind, tier: p.tier, score: p.score }));
        st = L.createGame({
          players: prevScores,
          topicId: lastCfg.topicId === "random" ? null : lastCfg.topicId,
          mode: lastCfg.mode,
          rounds: lastCfg.rounds,
          seed: Date.now() ^ Math.floor(Math.random() * 1e9),
        });
        pushChat("", `🔄 새 판 시작! 주제: ${st.topicName}`, "sys");
        commitHostState();
      };
      const rb = body.querySelector("#resRankBtn");
      if (rb) rb.onclick = openRanking;
      const lobbyB = body.querySelector("#lobbyBtn");
      if (lobbyB) lobbyB.onclick = () => { if (window.ArenaUI && ArenaUI.toLobby) ArenaUI.toLobby(); };
      const homeB = body.querySelector("#homeBtn");
      if (homeB) homeB.onclick = () => exitToMenu();
    }

    const refDet = body.querySelector("#lrSpyRefDet");
    if (refDet) refDet.addEventListener("toggle", () => { spyRefOpen = refDet.open; });

    body.querySelectorAll("[data-early-spy]").forEach(b => {
      b.onclick = () => {
        sfx("tap");
        sendAction({ t: "early_spy_guess", word: b.dataset.earlySpy });
      };
    });

    updateCoach();
  }

  function startLocalMatch({ seats, meWatch, cfg }) {
    stopAiTimer();
    cleanupNetListeners();
    mode = "local";
    isHost = true;
    isSpec = !!meWatch;
    lastCfg = Object.assign({}, cfg);
    scoreReported = false;
    revealOpen = false;

    st = L.createGame({
      players: seats.map((s, i) => ({
        id: s.kind === "me" ? "me" : `ai:${i}`,
        name: s.name,
        kind: s.kind === "ai" ? "ai" : "human",
        tier: s.tier || "normal",
        score: 0,
      })),
      topicId: cfg.topicId === "random" ? null : cfg.topicId,
      mode: cfg.mode,
      rounds: cfg.rounds,
      seed: Date.now() ^ Math.floor(Math.random() * 1e9),
    });
    clearChat(isSpec ? "AI 구경 토론" : "AI 실시간 토론");
    pushChat("", `🕵️ 새 판 시작! 주제: ${st.topicName} (${modeKo(st.mode)})`, "sys");
    showPlay(true);
    refreshLocal();
  }

  function makeArenaOpt() {
    return {
      game: "liar",
      title: "베니 라이어",
      min: 2,
      max: 8,
      settings: {
        defaults: Object.assign({ topicId: "random", mode: "normal", rounds: 1, fillAi: true }, lastCfg),
        label: c => `${modeKo(c.mode)} · ${c.rounds || 1}바퀴`,
        render(el, c, canEdit, update) {
          if (!canEdit) {
            el.innerHTML = `<p class="arn-soft">${modeKo(c.mode)} · ${c.rounds || 1}바퀴 · 부족한 자리는 AI 자동 충원</p>`;
            return;
          }
          buildOptionUI(el, c, patch => update(patch));
        },
      },
      describe(n) {
        if (n < 3) return { text: `현재 ${n}명 · 부족한 자리는 AI로 채워 최소 3명으로 시작해요`, ok: n >= 1 };
        return `${n}명이서 바로 시작할 수 있어요!`;
      },
      onStart(ctx) {
        stopAiTimer();
        cleanupNetListeners();
        mode = "online";
        net = ctx.net;
        isHost = ctx.role === "host";
        lastCfg = Object.assign({}, lastCfg, ctx.cfg || {});
        scoreReported = false;
        revealOpen = false;
        clearChat(`방 ${ctx.code} 채팅`);
        pushChat("", `🌐 온라인 방 ${ctx.code} 토론 대화창이 연결됐어요!`, "sys");
        if (net && net.on) {
          chatOffFn = net.on("chat", c => {
            if (!c || !c.m) return;
            pushChat(c.n || "친구", c.m, c.u === net.uid ? "me" : "other");
          });
        }
        showPlay(true);

        if (isHost) {
          const pl = net.players || {};
          const seated = Object.entries(pl)
            .filter(([, p]) => !(p && p.watch))
            .sort((a, b) => (a[1].t || 0) - (b[1].t || 0))
            .map(([uid, p]) => ({ id: uid, name: (p && p.name) || "친구", kind: "human", score: 0 }));
          const aiNames = ["다오", "배찌", "디지니", "마리드"];
          let aiIdx = 0;
          while (seated.length < 3) {
            seated.push({ id: `ai:${aiIdx}`, name: aiNames[aiIdx % aiNames.length], kind: "ai", tier: "normal", score: 0 });
            aiIdx++;
          }
          st = L.createGame({
            players: seated,
            topicId: lastCfg.topicId === "random" ? null : lastCfg.topicId,
            mode: lastCfg.mode,
            rounds: lastCfg.rounds,
            seed: Date.now() ^ Math.floor(Math.random() * 1e9),
          });
          isSpec = !!(pl[net.uid] && pl[net.uid].watch);
          if (net.on) {
            msgOffFn = net.on("msg", (uid, m) => {
              if (!m || !st) return;
              if (m.t === "hello") {
                const seat = st.players.findIndex(p => p.id === uid);
                net.send(uid, { t: "lv", v: L.publicView(st, seat >= 0 ? seat : -1) }, true);
                return;
              }
              const actorIdx = st.players.findIndex(p => p.id === uid);
              if (actorIdx >= 0) handleAction(m, actorIdx);
            });
            playersOffFn = net.on("players", curPl => {
              if (!st || st.phase === "result") return;
              const map = curPl || {};
              let changed = false;
              for (const p of st.players) {
                if (p.kind === "human" && p.id && !p.id.startsWith("ai:") && !map[p.id]) {
                  p.kind = "ai";
                  p.tier = "normal";
                  if (st.phase === "reveal" && !st.ready[p.idx]) L.markReady(st, p.idx);
                  pushChat("", `🤖 ${p.name} 님이 자리를 비워 AI가 대신 이어갑니다.`, "sys");
                  changed = true;
                }
              }
              if (changed) commitHostState();
            });
          }
          publishOnline();
        } else {
          const pl = net.players || {};
          isSpec = !!(pl[net.uid] && pl[net.uid].watch);
          if (net.on) {
            msgOffFn = net.on("msg", m => {
              if (!m || m.t !== "lv" || !m.v) return;
              view = m.v;
              isSpec = view.myIdx < 0;
              renderPlay();
              maybeReportScore();
            });
          }
          net.send({ t: "hello" }, true);
        }
      },
      onLobby() {
        stopAiTimer();
        cleanupNetListeners();
        st = null;
        view = null;
        showPlay(false);
      },
      onLeave() {
        stopAiTimer();
        cleanupNetListeners();
        mode = "idle";
        net = null;
        st = null;
        view = null;
        showPlay(false);
      },
    };
  }

  function exitToMenu() {
    stopAiTimer();
    cleanupNetListeners();
    if (mode === "online" && window.ArenaUI) {
      if (isHost && ArenaUI.toLobby) { ArenaUI.toLobby(); return; }
      if (ArenaUI.leave) ArenaUI.leave();
    }
    mode = "idle";
    st = null;
    view = null;
    isSpec = false;
    showPlay(false);
  }

  $("backBtn").onclick = exitToMenu;

  roomCtl = RoomUI.mount($("roomMount"), {
    game: "liar",
    title: "베니 라이어",
    min: 3,
    max: 8,
    defaultAi: 3,
    allowHotseat: false,
    allowWatch: true,
    defaultCfg: lastCfg,
    renderOptions: buildOptionUI,
    describe: ({ count, meWatch, cfg }) =>
      `${count}명 · ${modeKo(cfg.mode)} · ${cfg.rounds || 1}바퀴${meWatch ? " · 📺 중계" : ""}`,
    onLocalStart: startLocalMatch,
    onOnlineHost: ({ cfg, watch, title, pw }) => {
      lastCfg = Object.assign({}, lastCfg, cfg || {});
      if (window.ArenaUI && ArenaUI.hostNow) ArenaUI.hostNow(makeArenaOpt(), { cfg: lastCfg, watch, title, pw });
      else if (window.ArenaUI) ArenaUI.open(makeArenaOpt());
    },
    onJoinRoom: ({ game, code, watch }) => {
      if (game === "liar" && window.ArenaUI && ArenaUI.joinNow) {
        ArenaUI.joinNow(makeArenaOpt(), code, { watch });
      } else {
        location.href = RoomUI._core.roomNavUrl(game, code, watch, "../");
      }
    },
    footerButtons: [
      { id: "rulesBtn", label: "❓ 하는 법", onClick: showRules },
      { id: "rankBtn", label: "🏆 랭킹 · 전적", onClick: openRanking },
    ],
  });

  if (window.ArenaUI && ArenaUI.checkUrl) {
    ArenaUI.checkUrl(() => ArenaUI.open(makeArenaOpt()));
  }
})();
