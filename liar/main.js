/* 베니 라이어 — RoomUI 통합 대기실 + TV 중계 비밀 가림 + 온라인 멀티(ArenaUI) + AI 선생님 */
(() => {
  "use strict";
  const L = window.BennyLiar;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let mode = "idle"; // idle | local | online
  let isHost = false;
  let isSpec = false;
  let net = null;
  let st = null;       // host/local authoritative state
  let view = null;     // publicView for this screen
  let revealOpen = false;
  let aiTimer = null;
  let coachOn = false;
  let coachUI = null;
  let roomCtl = null;
  let lastCfg = { topicId: "random", mode: "normal", rounds: 1, fillAi: true };
  let lastLocalOpts = null;
  let scoreReported = false;

  const stopAiTimer = () => { if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; } };

  function showPlay(on) {
    document.body.classList.toggle("playing", !!on);
    $("play").hidden = !on;
    $("home").hidden = !!on;
  }

  function updateCoach() {
    if (!coachOn || !view) {
      if (coachUI && coachUI.hide) coachUI.hide();
      return;
    }
    const adv = L.coachAdvice(view);
    const html = `<div style="display:grid;gap:6px;font-size:13px;line-height:1.45">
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

  function showRules() {
    const body = `
      <ul class="howto" style="text-align:left">
        <li>시민들은 같은 <b>비밀 제시어</b>를 받고, <b>라이어 1명</b>은 제시어를 모른 채 주제만 알아요. (바보 모드는 유사한 다른 단어!)</li>
        <li>돌아가며 한 줄 힌트를 말한 뒤, 투표로 라이어를 지목해요.</li>
        <li>라이어가 지목되면 최후 반격으로 제시어를 맞혀 역전할 수 있어요!</li>
        <li><b>TV 중계 모드</b>에서는 경기 종료 전까지 비밀 단어와 라이어가 절대 화면에 안 떠요.</li>
      </ul>`;
    if (window.Cozy && Cozy.modal) Cozy.modal("🕵️ 베니 라이어 규칙", body, [{ label: "닫기", primary: true }]);
    else alert("시민은 같은 단어, 라이어는 주제만! 힌트를 주고받아 투표로 라이어를 찾아보세요.");
  }

  function buildOptionUI(el, cfg, setCfg) {
    el.innerHTML = `
      <div class="lr-opt-row">
        <span>주제</span>
        <select id="lrTopicSel">
          <option value="random">🎲 무작위 주제</option>
          ${L.TOPICS.map(t => `<option value="${t.id}">${t.emoji} ${t.name}</option>`).join("")}
        </select>
      </div>
      <div class="lr-opt-row">
        <span>규칙 모드</span>
        <div class="seg" id="lrModeSeg">
          <button type="button" class="btn" data-v="normal" aria-pressed="${cfg.mode !== "fool"}">🕵️ 정통 라이어</button>
          <button type="button" class="btn" data-v="fool" aria-pressed="${cfg.mode === "fool"}">🤪 바보 모드</button>
        </div>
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
    sel.value = cfg.topicId || "random";
    sel.onchange = () => setCfg({ topicId: sel.value });
    el.querySelector("#lrModeSeg").onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      el.querySelectorAll("#lrModeSeg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      setCfg({ mode: b.dataset.v });
    };
    el.querySelector("#lrRoundSeg").onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      el.querySelectorAll("#lrRoundSeg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      setCfg({ rounds: Number(b.dataset.v) });
    };
  }

  // 온라인 방장: 플레이어별 맞춤 publicView 만 개별 전송 (TV 중계·관전자 = -1 마스킹 뷰)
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

  function commitHostState() {
    if (mode === "online") publishOnline();
    else refreshLocal();
  }

  function maybeReportScore() {
    if (scoreReported || !view || view.phase !== "result" || view.myIdx < 0) return;
    scoreReported = true;
    const won = (view.winner === "citizens" && view.myIdx !== view.liarIdx)
      || (view.winner === "liar" && view.myIdx === view.liarIdx);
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
          const txt = L.pickAiClue(st, ti);
          if (L.submitClue(st, ti, txt)) commitHostState();
        }, fast);
      }
    } else if (st.phase === "vote") {
      const pendingAi = st.players.find(p => p.kind === "ai" && st.votes[p.idx] == null);
      if (pendingAi) {
        aiTimer = setTimeout(() => {
          if (!st || st.phase !== "vote") return;
          const target = L.pickAiVote(st, pendingAi.idx);
          if (L.submitVote(st, pendingAi.idx, target)) commitHostState();
        }, 420);
      }
    } else if (st.phase === "guess") {
      if (st.players[st.liarIdx].kind === "ai") {
        aiTimer = setTimeout(() => {
          if (!st || st.phase !== "guess") return;
          const g = L.pickAiGuess(st);
          if (L.submitLiarGuess(st, st.liarIdx, g)) commitHostState();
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
    if (act.t === "ready") {
      if (L.markReady(st, actorIdx)) commitHostState();
    } else if (act.t === "clue") {
      if (L.submitClue(st, actorIdx, act.text)) commitHostState();
    } else if (act.t === "vote") {
      if (L.submitVote(st, actorIdx, Number(act.target))) commitHostState();
    } else if (act.t === "guess") {
      if (L.submitLiarGuess(st, actorIdx, act.word)) commitHostState();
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
        const big = revealOpen
          ? (liarUi ? "🕵️ 당신은 라이어!" : esc(v.myWord))
          : "👆 눌러서 확인";
        const sub = revealOpen
          ? (liarUi ? `주제 '${v.topicName}'만 참고해 자연스럽게 힌트를 내세요!` : "다시 누르면 가려져요. 옆 사람에게 보이지 않게 조심!")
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
        body.querySelector("#secretBtn").onclick = () => { revealOpen = !revealOpen; renderPlay(); };
        body.querySelector("#readyBtn").onclick = () => { revealOpen = false; sendAction({ t: "ready" }); };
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
        </div>`;
      if (myTurn) {
        const form = body.querySelector("#clueForm");
        const inp = body.querySelector("#clueIn");
        body.querySelectorAll(".lr-chip").forEach(c => { c.onclick = () => { inp.value = c.dataset.h; inp.focus(); }; });
        form.onsubmit = e => {
          e.preventDefault();
          const txt = inp.value.trim();
          if (!txt) return;
          sendAction({ t: "clue", text: txt });
        };
      }
    } else if (v.phase === "vote") {
      const voted = !isSpec && v.myVote != null;
      body.innerHTML = `
        <div class="lr-card">
          <h2>🗳️ 라이어 지목 투표 (${v.voteCount}/${v.players.length})</h2>
          <p>${isSpec ? "각자 폰에서 의심되는 사람을 지목하고 있어요." : voted ? "투표 완료! 다른 사람을 기다리는 중이에요." : "가장 수상한 힌트를 낸 사람을 눌러 주세요."}</p>
          ${cluesList}
          ${!isSpec && !voted ? `<div class="lr-votes">
            ${v.players.filter(p => p.idx !== v.myIdx).map(p => `<button type="button" class="btn" data-vote="${p.idx}">👉 ${esc(p.name)}</button>`).join("")}
          </div>` : playersGrid}
        </div>`;
      body.querySelectorAll("[data-vote]").forEach(b => {
        b.onclick = () => sendAction({ t: "vote", target: Number(b.dataset.vote) });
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
              : `<span class="btn" style="cursor:default;opacity:.75;text-align:center">${esc(w)}</span>`).join("")}
          </div>
          ${cluesList}
        </div>`;
      if (amLiar) {
        body.querySelectorAll("[data-guess]").forEach(b => {
          b.onclick = () => sendAction({ t: "guess", word: b.dataset.guess });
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
            <p>라이어: <b style="font-size:15px;color:#fca5a5">${esc(liarP ? liarP.name : "?")}</b>${v.foolWord ? ` · 바보 단어: ${esc(v.foolWord)}` : ""}</p>
          </div>
          <div style="display:grid;gap:6px">
            ${v.players.map((p, i) => `<div class="lr-score-row ${i === v.liarIdx ? "liar" : ""}">
              <span>${i === v.liarIdx ? "🕵️" : "🙂"} ${esc(p.name)}</span>
              <b>+${v.roundScores ? v.roundScores[i] : 0}점 (누적 ${p.score}점)</b>
            </div>`).join("")}
          </div>
          ${cluesList}
          ${canReplay ? `<div class="row" style="gap:8px">
            <button type="button" class="btn primary grow" id="againBtn">🔄 한 판 더</button>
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
        commitHostState();
      };
      const lobbyB = body.querySelector("#lobbyBtn");
      if (lobbyB) lobbyB.onclick = () => { if (window.ArenaUI && ArenaUI.toLobby) ArenaUI.toLobby(); };
      const homeB = body.querySelector("#homeBtn");
      if (homeB) homeB.onclick = () => exitToMenu();
    }

    updateCoach();
  }

  function startLocalMatch({ seats, meWatch, cfg }) {
    stopAiTimer();
    mode = "local";
    isHost = true;
    isSpec = !!meWatch;
    lastCfg = Object.assign({}, cfg);
    lastLocalOpts = { seats, meWatch, cfg };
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
        label: c => `${c.mode === "fool" ? "바보 모드" : "정통"} · ${c.rounds || 1}바퀴`,
        render(el, c, canEdit, update) {
          if (!canEdit) {
            el.innerHTML = `<p class="arn-soft">${c.mode === "fool" ? "🤪 바보 모드" : "🕵️ 정통 라이어"} · ${c.rounds || 1}바퀴 · 부족한 자리는 AI 자동 충원</p>`;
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
        mode = "online";
        net = ctx.net;
        isHost = ctx.role === "host";
        lastCfg = Object.assign({}, lastCfg, ctx.cfg || {});
        scoreReported = false;
        revealOpen = false;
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
            net.on("msg", (uid, m) => {
              if (!m || !st) return;
              if (m.t === "hello") {
                const seat = st.players.findIndex(p => p.id === uid);
                net.send(uid, { t: "lv", v: L.publicView(st, seat >= 0 ? seat : -1) }, true);
                return;
              }
              const actorIdx = st.players.findIndex(p => p.id === uid);
              if (actorIdx >= 0) handleAction(m, actorIdx);
            });
          }
          publishOnline();
        } else {
          const pl = net.players || {};
          isSpec = !!(pl[net.uid] && pl[net.uid].watch);
          if (net.on) {
            net.on("msg", m => {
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
        st = null;
        view = null;
        showPlay(false);
      },
      onLeave() {
        stopAiTimer();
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
      `${count}명 · ${cfg.mode === "fool" ? "바보 모드" : "정통"} · ${cfg.rounds || 1}바퀴${meWatch ? " · 📺 중계" : ""}`,
    onLocalStart: startLocalMatch,
    onOnlineHost: ({ cfg, watch }) => {
      lastCfg = Object.assign({}, lastCfg, cfg || {});
      if (window.ArenaUI && ArenaUI.hostNow) ArenaUI.hostNow(makeArenaOpt(), { cfg: lastCfg, watch });
      else if (window.ArenaUI) ArenaUI.open(makeArenaOpt());
    },
    onOnlineJoin: ({ cfg }) => {
      lastCfg = Object.assign({}, lastCfg, cfg || {});
      if (window.ArenaUI) ArenaUI.open(makeArenaOpt());
    },
    footerButtons: [
      { id: "rulesBtn", label: "❓ 하는 법", onClick: showRules },
      { id: "rankBtn", label: "🏆 랭킹", onClick: () => { if (window.GRank) GRank.open("liar"); } },
    ],
  });

  if (window.ArenaUI && ArenaUI.checkUrl) {
    ArenaUI.checkUrl(() => ArenaUI.open(makeArenaOpt()));
  }
})();
