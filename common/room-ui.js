/* 베니 아케이드 — 로컬-퍼스트 통합 대기실 v3 (common/room-ui.js)
   · 왼쪽: 전체 게임 통합 열린 방 목록 (크아/카트 스타일 · 방 제목 · 🔒/🔓 · 게임 배지 · [▶ 입장] · [📺 구경])
   · 오른쪽: 방 만들기(방 제목 · 🔒 비밀번호 선택 · TV 중계 스위치 · 게임 옵션) + 혼자 AI 바로 시작
   · 순수 상태 헬퍼를 RoomUI._core 로 노출해 Node 환경에서도 단위 검증 가능 */
(function (root) {
  "use strict";

  const TIER_META = {
    easy: { id: "easy", emoji: "🐣", label: "초급" },
    normal: { id: "normal", emoji: "🐱", label: "중급" },
    hard: { id: "hard", emoji: "🐯", label: "고급" },
  };
  const AI_NAMES = ["다오", "배찌", "디지니", "마리드", "모스", "우니", "에띠", "케피"];
  const HUMAN_AV = ["🙂", "😎", "🥳", "🦊", "🐼", "🐶", "😺", "🤠"];

  const GAME_META = {
    liar: { emoji: "🕵️", name: "베니 라이어" },
    codenames: { emoji: "🔤", name: "베니 코드네임" },
    wavelength: { emoji: "🌊", name: "베니 웨이브랭스" },
    hole: { emoji: "🕳️", name: "베니 홀 시티" },
    kua: { emoji: "💦", name: "베니 크아" },
    gostop: { emoji: "🎴", name: "고스톱·맞고" },
    seotda: { emoji: "🔥", name: "정통 섯다" },
    poker: { emoji: "♠️", name: "홀덤 포커" },
    onecard: { emoji: "☝️", name: "원카드" },
    cube: { emoji: "🀄", name: "베니큐브" },
    catch: { emoji: "🖍️", name: "베니캐치" },
    draw: { emoji: "🎨", name: "베니스트레이션" },
    genius: { emoji: "🧠", name: "베니 지니어스" },
    survival: { emoji: "🩸", name: "베니 서바이벌" },
    brain: { emoji: "🧩", name: "베니 두뇌 랩" },
    baduk: { emoji: "⚫", name: "바둑" },
    omok: { emoji: "⚪", name: "오목" },
    chess: { emoji: "♟️", name: "체스" },
    janggi: { emoji: "🏯", name: "장기" },
    yut: { emoji: "🪵", name: "윷놀이" },
    billiards: { emoji: "🎱", name: "당구" },
    volley: { emoji: "🏐", name: "냥냥 배구" },
    land: { emoji: "🖍️", name: "땅따먹기" },
    nyang: { emoji: "🐱", name: "냥도쿠" },
    snake: { emoji: "🐍", name: "지렁이 대결" },
  };

  function gameLabel(id) {
    const m = GAME_META[id];
    if (m) return `${m.emoji} ${m.name}`;
    const n = root.GRank && root.GRank.NAMES && root.GRank.NAMES[id];
    return `🎮 ${n || id}`;
  }

  function validateRoomAccess(title, pw) {
    const cleanTitle = String(title || "").trim().slice(0, 20);
    const rawPw = String(pw || "").trim();
    if (!rawPw) return { ok: true, title: cleanTitle, pw: "" };
    const up = rawPw.toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(up)) {
      return { ok: false, error: "비밀번호는 영문·숫자 4~8자로 입력해 주세요" };
    }
    return { ok: true, title: cleanTitle, pw: up };
  }

  function isKnownGame(id) {
    return typeof id === "string" && Object.prototype.hasOwnProperty.call(GAME_META, id);
  }

  function roomNavUrl(game, code, watch, basePrefix = "../") {
    if (!isKnownGame(game)) return basePrefix;
    const cleanCode = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    if (!cleanCode) return basePrefix;
    const parts = [`room=${encodeURIComponent(cleanCode)}`];
    if (watch) parts.push("watch=1");
    try {
      const cur = new URLSearchParams(location.search);
      if (cur.has("mock")) {
        const mv = cur.get("mock");
        parts.push(mv ? `mock=${encodeURIComponent(mv)}` : "mock");
      }
      if (cur.has("guest")) parts.push("guest");
    } catch (e) {}
    return `${basePrefix}${encodeURIComponent(game)}/?${parts.join("&")}`;
  }

  function normalizeTiers(tiers) {
    const src = Array.isArray(tiers) && tiers.length ? tiers : ["easy", "normal", "hard"];
    return src.map(t => (typeof t === "string" ? (TIER_META[t] || { id: t, emoji: "🤖", label: t }) : t));
  }

  function createRoomState(opts = {}) {
    const min = Math.max(1, Number(opts.min) || 2);
    const max = Math.max(min, Number(opts.max) || 4);
    const allowHotseat = !!opts.allowHotseat;
    const allowWatch = opts.allowWatch !== false;
    const tiers = normalizeTiers(opts.tiers);
    const defTier = tiers.find(t => t.id === (opts.defaultTier || "normal")) || tiers[0];
    const defaultAi = opts.defaultAi != null ? Math.max(0, Number(opts.defaultAi)) : Math.max(1, min - 1);
    const meName = String(opts.meName || "나").trim() || "나";

    const seats = [{ kind: "me", name: meName, emoji: "👤", watch: false }];
    const initAi = Math.min(defaultAi, max - 1);
    for (let i = 0; i < initAi; i++) {
      seats.push({
        kind: "ai",
        tier: defTier.id,
        name: AI_NAMES[i % AI_NAMES.length],
        emoji: defTier.emoji,
      });
    }

    return {
      min,
      max,
      allowHotseat,
      allowWatch,
      tiers,
      meWatch: false,
      seats,
      cfg: Object.assign({}, opts.defaultCfg || {}),
    };
  }

  function seatedCount(state) {
    let n = 0;
    for (const s of state.seats) {
      if (s.kind === "me" && state.meWatch) continue;
      n++;
    }
    return n;
  }

  function aiCount(state) {
    return state.seats.filter(s => s.kind === "ai").length;
  }

  function localHumanCount(state) {
    let n = state.meWatch ? 0 : 1;
    for (const s of state.seats) if (s.kind === "human") n++;
    return n;
  }

  function nextAiName(seats) {
    const used = new Set(seats.filter(s => s.kind === "ai").map(s => s.name));
    for (const name of AI_NAMES) if (!used.has(name)) return name;
    return `AI ${seats.length}`;
  }

  function addSeat(state, kind = "ai") {
    if (state.seats.length >= state.max) return false;
    const useKind = kind === "human" && state.allowHotseat ? "human" : "ai";
    if (useKind === "human") {
      const idx = state.seats.filter(s => s.kind === "human").length + 1;
      state.seats.push({
        kind: "human",
        name: `플레이어 ${idx + 1}`,
        emoji: HUMAN_AV[idx % HUMAN_AV.length],
      });
    } else {
      const defTier = state.tiers.find(t => t.id === "normal") || state.tiers[0];
      state.seats.push({
        kind: "ai",
        tier: defTier.id,
        name: nextAiName(state.seats),
        emoji: defTier.emoji,
      });
    }
    return true;
  }

  function removeSeat(state, idx) {
    if (idx <= 0 || idx >= state.seats.length) return false;
    state.seats.splice(idx, 1);
    return true;
  }

  function toggleSeatKind(state, idx) {
    if (!state.allowHotseat || idx <= 0 || idx >= state.seats.length) return false;
    const cur = state.seats[idx];
    if (cur.kind === "ai") {
      state.seats[idx] = {
        kind: "human",
        name: `플레이어 ${idx + 1}`,
        emoji: HUMAN_AV[idx % HUMAN_AV.length],
      };
    } else {
      const defTier = state.tiers.find(t => t.id === "normal") || state.tiers[0];
      state.seats[idx] = {
        kind: "ai",
        tier: defTier.id,
        name: nextAiName(state.seats),
        emoji: defTier.emoji,
      };
    }
    return true;
  }

  function setSeatTier(state, idx, tierId) {
    if (idx <= 0 || idx >= state.seats.length) return false;
    const s = state.seats[idx];
    if (s.kind !== "ai") return false;
    const t = state.tiers.find(x => x.id === tierId);
    if (!t) return false;
    s.tier = t.id;
    s.emoji = t.emoji;
    return true;
  }

  function setWatch(state, on) {
    if (!state.allowWatch) return false;
    state.meWatch = !!on;
    if (state.seats[0] && state.seats[0].kind === "me") state.seats[0].watch = state.meWatch;
    return true;
  }

  function setSeatName(state, idx, name) {
    if (idx < 0 || idx >= state.seats.length) return false;
    const clean = String(name || "").trim().slice(0, 12);
    state.seats[idx].name = clean || (idx === 0 ? "나" : `플레이어 ${idx + 1}`);
    return true;
  }

  function canStartLocal(state) {
    const n = seatedCount(state);
    return n >= state.min && n <= state.max;
  }

  function startLabel(state) {
    const n = seatedCount(state);
    if (n < state.min) {
      return state.meWatch
        ? `AI를 ${state.min - n}명 더 추가해 주세요 (${n}/${state.min}명)`
        : `자리를 ${state.min - n}개 더 추가해 주세요 (${n}/${state.min}명)`;
    }
    if (state.meWatch) return `📺 AI 대결 구경 시작 (${n}명)`;
    const h = localHumanCount(state);
    if (h > 1) return `▶ 바로 시작 (이 기기 ${h}명 + AI ${aiCount(state)})`;
    return `▶ 혼자 바로 시작 (${n}명 · vs AI)`;
  }

  function exportSeats(state) {
    const out = [];
    for (let i = 0; i < state.seats.length; i++) {
      const s = state.seats[i];
      if (i === 0 && state.meWatch) continue;
      out.push(Object.assign({}, s));
    }
    return out;
  }

  const _core = {
    GAME_META,
    gameLabel,
    validateRoomAccess,
    roomNavUrl,
    createRoomState,
    seatedCount,
    aiCount,
    localHumanCount,
    addSeat,
    removeSeat,
    toggleSeatKind,
    setSeatTier,
    setWatch,
    setSeatName,
    canStartLocal,
    startLabel,
    exportSeats,
    normalizeTiers,
  };

  function esc(s) {
    return String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function mount(container, opts = {}) {
    if (!container) throw new Error("RoomUI.mount: container is required");
    const state = createRoomState(opts);
    const wrap = document.createElement("div");
    wrap.className = "rm-wrap";
    container.innerHTML = "";
    container.appendChild(wrap);

    const showRooms = opts.showOpenRooms !== false && !!(opts.onOnlineHost || opts.onJoinRoom);
    const optSlot = document.createElement("div");
    optSlot.className = "rm-opts";
    let optRendered = false;

    let roomTitle = "";
    let roomPw = "";
    let pwErr = "";
    let seatsOpen = false;
    let roomScope = "all"; // "all" | "game"
    let roomSearch = "";
    let openRooms = [];
    let roomsLoading = showRooms;
    let roomsFailed = false;
    let pollTimer = null;
    let fetchSeq = 0;
    let unsubOnline = null;

    const getMeName = () => {
      try {
        if (root.GME && root.GME.me && root.GME.me.name) return root.GME.me.name;
      } catch (e) {}
      return opts.meName || "나";
    };

    const setCfg = patch => {
      state.cfg = Object.assign({}, state.cfg, patch || {});
      updateHeaderAndButtons();
      if (typeof opts.onCfgChange === "function") opts.onCfgChange(Object.assign({}, state.cfg));
    };

    function statusInfo() {
      const n = seatedCount(state);
      let ok = n >= state.min && n <= state.max;
      let text = `${n}명 / ${state.min}~${state.max}명`;
      if (state.meWatch) text += " · 📺 중계";
      if (typeof opts.describe === "function") {
        try {
          const r = opts.describe({
            seats: exportSeats(state),
            allSeats: state.seats.slice(),
            count: n,
            meWatch: state.meWatch,
            cfg: Object.assign({}, state.cfg),
          });
          if (typeof r === "string" && r) text = r;
          else if (r && typeof r === "object") {
            if (r.text) text = String(r.text);
            if (r.ok === false) ok = false;
          }
        } catch (e) {}
      }
      return { ok, text };
    }

    function updateHeaderAndButtons() {
      const st = wrap.querySelector("[data-rm-status]");
      const info = statusInfo();
      if (st) {
        st.textContent = info.text;
        st.classList.toggle("no", !info.ok);
      }
      const go = wrap.querySelector("[data-rm-start]");
      if (go) {
        go.disabled = !info.ok;
        go.textContent = info.ok ? startLabel(state) : (canStartLocal(state) ? info.text : startLabel(state));
      }
      const addAi = wrap.querySelector("[data-rm-add-ai]");
      const addHu = wrap.querySelector("[data-rm-add-hu]");
      const full = state.seats.length >= state.max;
      if (addAi) addAi.disabled = full;
      if (addHu) addHu.disabled = full;
      const hostBtn = wrap.querySelector("[data-rm-host]");
      if (hostBtn) {
        hostBtn.textContent = state.meWatch
          ? "📺 TV 중계 방 만들기 (공개 + QR)"
          : "🚀 방 만들기 (열린 방 공개 + QR)";
      }
      const seatSum = wrap.querySelector("[data-rm-seats-sum]");
      if (seatSum) {
        const n = seatedCount(state);
        seatSum.textContent = `${state.meWatch ? "중계" : "나"} + AI ${aiCount(state)}명 (총 ${n}명)`;
      }
    }

    function filteredRooms() {
      const q = roomSearch.trim().toLowerCase();
      return openRooms.filter(r => {
        if (roomScope === "game" && opts.game && r.game !== opts.game) return false;
        if (!q) return true;
        const gtxt = gameLabel(r.game).toLowerCase();
        const hay = `${r.code || ""} ${r.ti || ""} ${r.h || ""} ${r.m || ""} ${gtxt} ${r.game || ""}`.toLowerCase();
        return hay.includes(q);
      });
    }

    function renderRoomList() {
      const listEl = wrap.querySelector("[data-rm-rlist]");
      const cntEl = wrap.querySelector("[data-rm-rcnt]");
      if (!listEl) return;

      const scopedAll = roomScope === "game" && opts.game
        ? openRooms.filter(r => r.game === opts.game)
        : openRooms;
      if (cntEl) {
        cntEl.textContent = String(scopedAll.length);
        cntEl.classList.toggle("live", scopedAll.length > 0);
      }

      if (roomsLoading && !openRooms.length) {
        listEl.innerHTML = `<div class="rm-rempty">열린 방 목록을 불러오는 중…</div>`;
        return;
      }
      if (roomsFailed && !openRooms.length) {
        listEl.innerHTML = `<div class="rm-rempty"><b>목록을 잠시 못 불러왔어요</b>새로고침을 누르거나 오른쪽에서 새 방을 만들어 보세요.</div>`;
        return;
      }

      const rows = filteredRooms();
      if (!rows.length) {
        const msg = roomSearch.trim()
          ? `'${esc(roomSearch.trim())}'에 맞는 열린 방이 없어요. 4자리 방 코드를 적고 Enter를 누르면 바로 입장할 수 있어요.`
          : "아직 열려 있는 방이 없어요. 오른쪽에서 방 제목을 적어 새 방을 열거나, 혼자 AI와 바로 시작해 보세요!";
        listEl.innerHTML = `<div class="rm-rempty"><b>열린 방이 비어 있어요</b>${msg}</div>`;
        return;
      }

      listEl.innerHTML = rows.filter(r => r && isKnownGame(r.game)).map(r => {
        const n = Math.max(0, Number(r.n) | 0);
        const max = Math.max(1, (Number(r.max) | 0) || 2);
        const w = Math.max(0, Number(r.w) | 0);
        const busy = r.ph === "play";
        const full = n >= max;
        const stCls = busy ? "play" : full ? "full" : "";
        const stTxt = busy ? "게임 중" : full ? "꽉 참" : "대기 중";
        const nm = r.ti ? esc(r.ti) : `${esc(r.h || "방장")}의 방`;
        const isSame = opts.game && r.game === opts.game;
        const whoList = Array.isArray(r.ps) && r.ps.length
          ? `👥 ${r.ps.map(x => esc(String(x || "?").slice(0, 12))).join(", ")}`
          : `👑 ${esc(r.h || "?")}`;
        return `<div class="rm-rcard">
          <div class="rm-rcard-top">
            <span class="rm-rgame ${isSame ? "same" : ""}">${esc(gameLabel(r.game))}</span>
            <span class="rm-rtitle" title="${nm}">${r.lk ? "🔒 " : "🔓 "}${nm}</span>
            <span class="rm-rstate ${stCls}">${stTxt}</span>
          </div>
          <div class="rm-rcard-bot">
            <span class="rm-rmeta">${whoList} · ${n}/${max}명${w ? ` · 📺 ${w}` : ""}${r.m ? ` · ${esc(r.m)}` : ""} · #${esc(r.code)}</span>
            <div class="rm-rbtns">
              <button type="button" class="rm-rbtn" data-rm-join-game="${esc(r.game)}" data-rm-join-code="${esc(r.code)}" ${(busy || full) ? "disabled" : ""}>▶ 입장</button>
              <button type="button" class="rm-rbtn watch" data-rm-watch-game="${esc(r.game)}" data-rm-watch-code="${esc(r.code)}">📺 구경</button>
            </div>
          </div>
        </div>`;
      }).join("");
    }

    async function refreshRooms() {
      if (!showRooms || !root.Arena) return;
      const seq = ++fetchSeq;
      try {
        let rows = [];
        if (typeof root.Arena.listAllRooms === "function") {
          rows = await root.Arena.listAllRooms();
        } else if (typeof root.Arena.listRooms === "function" && opts.game) {
          rows = (await root.Arena.listRooms(opts.game)).filter(r => r && !r.empty);
        }
        if (seq !== fetchSeq || !wrap.isConnected) return;
        openRooms = Array.isArray(rows) ? rows : [];
        roomsLoading = false;
        roomsFailed = false;
      } catch (e) {
        if (seq !== fetchSeq || !wrap.isConnected) return;
        roomsLoading = false;
        roomsFailed = true;
      }
      renderRoomList();
    }

    function triggerJoin(game, code, watch) {
      if (!code) return;
      if (typeof opts.onJoinRoom === "function") {
        opts.onJoinRoom({ game, code, watch: !!watch, cfg: Object.assign({}, state.cfg) });
        return;
      }
      if (opts.game && game === opts.game && root.ArenaUI && root.ArenaUI.joinNow && typeof opts.getArenaOpt === "function") {
        root.ArenaUI.joinNow(opts.getArenaOpt(), code, { watch: !!watch });
        return;
      }
      location.href = roomNavUrl(game, code, !!watch, "../");
    }

    function renderSeatsHtml() {
      return state.seats.map((s, i) => {
        if (s.kind === "me") {
          return `<div class="rm-slot me ${state.meWatch ? "watch" : ""}" data-idx="0">
            <span class="rm-av" aria-hidden="true">${state.meWatch ? "📺" : "👤"}</span>
            <div class="rm-smain">
              <b><span data-rm-me-name>${esc(s.name)}</span> <span style="opacity:.68;font-weight:600;font-size:12px">${state.meWatch ? "(TV 중계/관전)" : "(나)"}</span></b>
              <small>${state.meWatch ? "비밀 정보 가림 · 큰 화면 중계" : "플레이어 참가"}</small>
            </div>
            <div class="rm-sacts"><span class="rm-mini" style="cursor:default;opacity:.8">1번</span></div>
          </div>`;
        }
        if (s.kind === "ai") {
          return `<div class="rm-slot" data-idx="${i}">
            <span class="rm-av" aria-hidden="true">${esc(s.emoji)}</span>
            <div class="rm-smain">
              <b>${esc(s.name)} <span style="opacity:.62;font-weight:600;font-size:11.5px">(AI)</span></b>
              <div class="rm-tiers" role="group" aria-label="${esc(s.name)} 난이도">
                ${state.tiers.map(t => `<button type="button" class="rm-tier" data-rm-tier="${esc(t.id)}" aria-pressed="${s.tier === t.id}">${esc(t.emoji)} ${esc(t.label)}</button>`).join("")}
              </div>
            </div>
            <div class="rm-sacts">
              ${state.allowHotseat ? `<button type="button" class="rm-mini" data-rm-kind title="이 기기 사람으로 바꾸기">🙋 사람</button>` : ""}
              <button type="button" class="rm-mini del" data-rm-del aria-label="${i + 1}번 자리 빼기">✕</button>
            </div>
          </div>`;
        }
        return `<div class="rm-slot" data-idx="${i}">
          <span class="rm-av" aria-hidden="true">${esc(s.emoji)}</span>
          <div class="rm-smain">
            <input type="text" class="rm-sname" data-rm-name maxlength="12" value="${esc(s.name)}" aria-label="${i + 1}번 플레이어 이름" autocomplete="off">
            <small>이 기기에서 함께 플레이</small>
          </div>
          <div class="rm-sacts">
            <button type="button" class="rm-mini" data-rm-kind title="AI로 바꾸기">🤖 AI</button>
            <button type="button" class="rm-mini del" data-rm-del aria-label="${i + 1}번 자리 빼기">✕</button>
          </div>
        </div>`;
      }).join("");
    }

    function render() {
      state.seats[0].name = getMeName();
      const swId = `rmWatchSw_${String(opts.game || "room").replace(/[^a-z0-9_]/gi, "")}`;
      const slotsHtml = renderSeatsHtml();
      const footHtml = Array.isArray(opts.footerButtons) && opts.footerButtons.length
        ? `<div class="rm-foot">${opts.footerButtons.map((b, i) => `<button type="button" class="btn ghost" id="${esc(b.id || "")}" data-rm-foot="${i}">${esc(b.label)}</button>`).join("")}</div>`
        : "";

      if (showRooms) {
        wrap.innerHTML = `
          <div class="rm-grid">
            <section class="rm-panel" aria-label="지금 열린 방 목록">
              <div class="rm-phead">
                <h3>🌐 지금 열린 방 <span class="rm-rcnt" data-rm-rcnt>0</span></h3>
                <div class="rm-rctrl">
                  <div class="rm-scope" role="group" aria-label="열린 방 표시 범위">
                    <button type="button" data-rm-scope="all" aria-pressed="${roomScope === "all"}">전체 게임</button>
                    <button type="button" data-rm-scope="game" aria-pressed="${roomScope === "game"}">이 게임만</button>
                  </div>
                  <button type="button" class="rm-rref" data-rm-refresh title="열린 방 새로고침">🔄 새로고침</button>
                </div>
              </div>
              <div class="rm-rsearch-row">
                <input type="text" class="rm-rsearch" data-rm-search maxlength="24" value="${esc(roomSearch)}" placeholder="방 제목 · 방장 · 게임 또는 4자리 코드 입력..." autocomplete="off">
                <button type="button" class="rm-rref" data-rm-codego title="방 코드로 바로 입장">코드 입장</button>
              </div>
              <div class="rm-rlist" data-rm-rlist aria-live="polite"></div>
              <div data-rm-online hidden></div>
            </section>

            <section class="rm-panel" aria-label="새 방 만들기 및 바로 시작">
              <div class="rm-phead">
                <h3>🎮 방 만들기 · 바로 시작</h3>
                <span class="rm-status" data-rm-status aria-live="polite"></span>
              </div>

              <div class="rm-create-fields">
                <div class="rm-fld-wrap">
                  <label for="${swId}_title">방 제목 (열린 방에 표시)</label>
                  <input id="${swId}_title" type="text" data-rm-title maxlength="20" value="${esc(roomTitle)}" placeholder="예: 베니 거실 파티" autocomplete="off">
                </div>
                <div class="rm-fld-wrap">
                  <label for="${swId}_pw">🔒 비밀번호 (선택 · 4~8자)</label>
                  <input id="${swId}_pw" type="text" data-rm-pw maxlength="8" value="${esc(roomPw)}" placeholder="비우면 누구나 입장" autocomplete="off" autocapitalize="off" spellcheck="false">
                </div>
              </div>
              <p class="rm-pwerr" data-rm-pwerr ${pwErr ? "" : "hidden"}>${esc(pwErr)}</p>

              ${state.allowWatch ? `
                <div class="rm-role-bar">
                  <label class="rm-role-txt" for="${swId}" style="cursor:pointer">
                    <b>📺 TV 중계 / 관전 모드</b>
                    <small>켜면 내 자리를 비우고 비밀 정보를 가린 채 큰 화면으로 중계해요</small>
                  </label>
                  <span class="rm-role-sw">
                    <input id="${swId}" type="checkbox" switch role="switch" data-rm-watch ${state.meWatch ? "checked" : ""}>
                    <span class="rm-sw" aria-hidden="true"></span>
                  </span>
                </div>` : ""}

              <div data-rm-opts-anchor></div>

              <div class="rm-actions">
                ${opts.onOnlineHost ? `<button type="button" class="btn big rm-btn-tv" data-rm-host></button>` : ""}
                <button type="button" class="btn primary big" data-rm-start></button>
              </div>

              <details class="rm-seats-det" data-rm-seats-det ${seatsOpen ? "open" : ""}>
                <summary>
                  <span>🤖 혼자 · AI 자리 설정</span>
                  <small data-rm-seats-sum></small>
                </summary>
                <div class="rm-seats-body">
                  <div class="rm-slots">${slotsHtml}</div>
                  <div class="rm-addrow">
                    <button type="button" class="rm-add" data-rm-add-ai>＋ 🤖 AI 추가</button>
                    ${state.allowHotseat ? `<button type="button" class="rm-add" data-rm-add-hu>＋ 🙋 이 기기 사람</button>` : ""}
                  </div>
                </div>
              </details>
            </section>
          </div>
          ${footHtml}
        `;
      } else {
        wrap.innerHTML = `
          <div class="rm-head">
            <div class="rm-title">🛋️ 대기실</div>
            <span class="rm-status" data-rm-status aria-live="polite"></span>
          </div>
          <div class="rm-grid">
            <div class="rm-col-seats">
              ${state.allowWatch ? `
                <div class="rm-role-bar">
                  <label class="rm-role-txt" for="${swId}" style="cursor:pointer">
                    <b>📺 TV 중계 / 관전 모드</b>
                    <small>켜면 내 자리를 비우고 패·비밀 정보를 가린 채 큰 화면으로 보여 줘요</small>
                  </label>
                  <span class="rm-role-sw">
                    <input id="${swId}" type="checkbox" switch role="switch" data-rm-watch ${state.meWatch ? "checked" : ""}>
                    <span class="rm-sw" aria-hidden="true"></span>
                  </span>
                </div>` : ""}
              <div class="rm-slots">${slotsHtml}</div>
              <div class="rm-addrow">
                <button type="button" class="rm-add" data-rm-add-ai>＋ 🤖 AI 추가</button>
                ${state.allowHotseat ? `<button type="button" class="rm-add" data-rm-add-hu>＋ 🙋 이 기기 사람</button>` : ""}
              </div>
            </div>
            <div class="rm-col-ctrl">
              <div data-rm-opts-anchor></div>
              <div class="rm-actions">
                <button type="button" class="btn primary big" data-rm-start></button>
              </div>
              ${footHtml}
            </div>
          </div>
        `;
      }

      const anchor = wrap.querySelector("[data-rm-opts-anchor]");
      if (anchor) anchor.replaceWith(optSlot);
      if (!optRendered && typeof opts.renderOptions === "function") {
        optRendered = true;
        opts.renderOptions(optSlot, Object.assign({}, state.cfg), setCfg);
      }
      const det = wrap.querySelector("[data-rm-seats-det]");
      if (det) det.addEventListener("toggle", () => { seatsOpen = det.open; });

      updateHeaderAndButtons();
      if (showRooms) {
        renderRoomList();
        if (unsubOnline) { unsubOnline(); unsubOnline = null; }
        const onBox = wrap.querySelector("[data-rm-online]");
        if (onBox && root.BennySocial && root.BennySocial.mountOnline) {
          unsubOnline = root.BennySocial.mountOnline(onBox);
        }
      }
    }

    function submitSearchCode() {
      const q = roomSearch.trim();
      const code = (root.Arena && root.Arena.cleanCode) ? root.Arena.cleanCode(q) : q.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
      const exact = openRooms.find(r => r.code === code);
      if (exact) { triggerJoin(exact.game, exact.code, false); return; }
      if (code.length === 4 && /^[A-Z0-9]{4}$/.test(q.toUpperCase()) && opts.game) {
        triggerJoin(opts.game, code, false);
        return;
      }
      const matches = filteredRooms();
      if (matches.length === 1) triggerJoin(matches[0].game, matches[0].code, false);
    }

    wrap.addEventListener("change", e => {
      if (e.target.matches("[data-rm-watch]")) {
        setWatch(state, e.target.checked);
        render();
      }
    });

    wrap.addEventListener("input", e => {
      if (e.target.matches("[data-rm-title]")) {
        roomTitle = e.target.value;
        return;
      }
      if (e.target.matches("[data-rm-pw]")) {
        roomPw = e.target.value;
        if (pwErr) {
          pwErr = "";
          const errEl = wrap.querySelector("[data-rm-pwerr]");
          if (errEl) { errEl.textContent = ""; errEl.hidden = true; }
        }
        return;
      }
      if (e.target.matches("[data-rm-search]")) {
        roomSearch = e.target.value;
        renderRoomList();
        return;
      }
      const inp = e.target.closest("[data-rm-name]");
      if (!inp) return;
      const row = inp.closest("[data-idx]");
      if (!row) return;
      setSeatName(state, Number(row.dataset.idx), inp.value);
    });

    wrap.addEventListener("keydown", e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter" && e.target.matches("[data-rm-search]")) {
        e.preventDefault();
        submitSearchCode();
      }
    });

    wrap.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      const row = b.closest("[data-idx]");
      const idx = row ? Number(row.dataset.idx) : -1;

      if (b.dataset.rmScope) {
        roomScope = b.dataset.rmScope === "game" ? "game" : "all";
        wrap.querySelectorAll("[data-rm-scope]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.rmScope === roomScope)));
        renderRoomList();
      } else if (b.matches("[data-rm-refresh]")) {
        roomsLoading = true;
        renderRoomList();
        refreshRooms();
      } else if (b.matches("[data-rm-codego]")) {
        submitSearchCode();
      } else if (b.dataset.rmJoinCode) {
        triggerJoin(b.dataset.rmJoinGame, b.dataset.rmJoinCode, false);
      } else if (b.dataset.rmWatchCode) {
        triggerJoin(b.dataset.rmWatchGame, b.dataset.rmWatchCode, true);
      } else if (b.dataset.rmTier) {
        if (setSeatTier(state, idx, b.dataset.rmTier)) render();
      } else if (b.matches("[data-rm-del]")) {
        if (removeSeat(state, idx)) render();
      } else if (b.matches("[data-rm-kind]")) {
        if (toggleSeatKind(state, idx)) render();
      } else if (b.matches("[data-rm-add-ai]")) {
        if (addSeat(state, "ai")) render();
      } else if (b.matches("[data-rm-add-hu]")) {
        if (addSeat(state, "human")) render();
      } else if (b.matches("[data-rm-start]")) {
        if (!canStartLocal(state)) return;
        opts.onLocalStart && opts.onLocalStart({
          seats: exportSeats(state),
          meWatch: state.meWatch,
          cfg: Object.assign({}, state.cfg),
        });
      } else if (b.matches("[data-rm-host]")) {
        const check = validateRoomAccess(roomTitle, roomPw);
        if (!check.ok) {
          pwErr = check.error;
          const errEl = wrap.querySelector("[data-rm-pwerr]");
          if (errEl) { errEl.textContent = pwErr; errEl.hidden = false; }
          const pwEl = wrap.querySelector("[data-rm-pw]");
          if (pwEl) pwEl.focus();
          return;
        }
        pwErr = "";
        opts.onOnlineHost && opts.onOnlineHost({
          cfg: Object.assign({}, state.cfg),
          watch: state.meWatch,
          seats: exportSeats(state),
          title: check.title,
          pw: check.pw,
        });
      } else if (b.dataset.rmFoot != null) {
        const fb = opts.footerButtons && opts.footerButtons[Number(b.dataset.rmFoot)];
        if (fb && typeof fb.onClick === "function") fb.onClick();
      }
    });

    if (root.GME && typeof root.GME.onChange === "function") {
      root.GME.onChange(() => {
        if (!wrap.isConnected) return;
        const nextName = getMeName();
        state.seats[0].name = nextName;
        const nmEl = wrap.querySelector("[data-rm-me-name]");
        if (nmEl) nmEl.textContent = nextName;
        else if (!wrap.contains(document.activeElement)) render();
      });
    }

    render();
    if (showRooms) {
      refreshRooms();
      pollTimer = setInterval(() => {
        if (!wrap.isConnected) { clearInterval(pollTimer); pollTimer = null; return; }
        if (!document.hidden && !document.body.classList.contains("playing")) refreshRooms();
      }, 15000);
    }

    return {
      get state() { return state; },
      get cfg() { return Object.assign({}, state.cfg); },
      get meWatch() { return state.meWatch; },
      setCfg,
      render,
      refreshRooms,
      destroy() {
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        if (unsubOnline) { unsubOnline(); unsubOnline = null; }
        wrap.remove();
      },
    };
  }

  const RoomUI = { mount, _core };
  if (typeof module !== "undefined" && module.exports) module.exports = RoomUI;
  root.RoomUI = RoomUI;
})(typeof window !== "undefined" ? window : globalThis);
