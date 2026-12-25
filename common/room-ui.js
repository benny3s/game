/* 베니 아케이드 — 로컬-퍼스트 통합 대기실 (common/room-ui.js)
   · Firebase 없이 0ms 즉시 렌더: 혼자(나+AI), 한 기기(나+사람/AI), 관전/TV 중계(AI 구경) 모두 같은 방 UI에서 해결
   · "🔗 친구 초대 · QR 방 열기" → ArenaUI.hostNow(..., { watch: meWatch, cfg }) 로 QR 대기실 직행
   · "🌐 친구 방 들어가기" → ArenaUI.open(...) 로 방 코드/열린 방 목록 입장 (권한 없는 손님도 바로 참가)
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
    return `▶ 바로 시작 (${n}명 · 혼자 vs AI)`;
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

    const optSlot = document.createElement("div");
    optSlot.className = "rm-opts";
    let optRendered = false;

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
        hostBtn.textContent = state.meWatch ? "🔗 TV 중계 · QR 방 열기" : "🔗 친구 초대 · QR 방 열기";
      }
    }

    function render() {
      state.seats[0].name = getMeName();
      const swId = `rmWatchSw_${String(opts.game || "room").replace(/[^a-z0-9_]/gi, "")}`;
      const slotsHtml = state.seats.map((s, i) => {
        if (s.kind === "me") {
          return `<div class="rm-slot me ${state.meWatch ? "watch" : ""}" data-idx="0">
            <span class="rm-av" aria-hidden="true">${state.meWatch ? "📺" : "👤"}</span>
            <div class="rm-smain">
              <b>${esc(s.name)} <span style="opacity:.68;font-weight:600;font-size:12px">${state.meWatch ? "(TV 중계/관전)" : "(나)"}</span></b>
              <small>${state.meWatch ? "자리에서 빠져 큰 화면으로 중계·구경해요" : "플레이어로 직접 참가해요"}</small>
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

      const footHtml = Array.isArray(opts.footerButtons) && opts.footerButtons.length
        ? `<div class="rm-foot">${opts.footerButtons.map((b, i) => `<button type="button" class="btn ghost" id="${esc(b.id || "")}" data-rm-foot="${i}">${esc(b.label)}</button>`).join("")}</div>`
        : "";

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
              ${(opts.onOnlineHost || opts.onOnlineJoin) ? `<div class="rm-subacts">
                ${opts.onOnlineHost ? `<button type="button" class="btn rm-btn-tv" data-rm-host></button>` : ""}
                ${opts.onOnlineJoin ? `<button type="button" class="btn rm-btn-join" data-rm-join>🌐 친구 방 들어가기</button>` : ""}
              </div>` : ""}
            </div>
            ${footHtml}
          </div>
        </div>
      `;

      const anchor = wrap.querySelector("[data-rm-opts-anchor]");
      if (anchor) anchor.replaceWith(optSlot);
      if (!optRendered && typeof opts.renderOptions === "function") {
        optRendered = true;
        opts.renderOptions(optSlot, Object.assign({}, state.cfg), setCfg);
      }
      updateHeaderAndButtons();
    }

    wrap.addEventListener("change", e => {
      if (e.target.matches("[data-rm-watch]")) {
        setWatch(state, e.target.checked);
        render();
      }
    });

    wrap.addEventListener("input", e => {
      const inp = e.target.closest("[data-rm-name]");
      if (!inp) return;
      const row = inp.closest("[data-idx]");
      if (!row) return;
      setSeatName(state, Number(row.dataset.idx), inp.value);
    });

    wrap.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      const row = b.closest("[data-idx]");
      const idx = row ? Number(row.dataset.idx) : -1;

      if (b.dataset.rmTier) {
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
        opts.onOnlineHost && opts.onOnlineHost({
          cfg: Object.assign({}, state.cfg),
          watch: state.meWatch,
          seats: exportSeats(state),
        });
      } else if (b.matches("[data-rm-join]")) {
        opts.onOnlineJoin && opts.onOnlineJoin({
          cfg: Object.assign({}, state.cfg),
        });
      } else if (b.dataset.rmFoot != null) {
        const fb = opts.footerButtons && opts.footerButtons[Number(b.dataset.rmFoot)];
        if (fb && typeof fb.onClick === "function") fb.onClick();
      }
    });

    if (root.GME && typeof root.GME.onChange === "function") {
      root.GME.onChange(() => {
        if (wrap.isConnected) render();
      });
    }

    render();

    return {
      get state() { return state; },
      get cfg() { return Object.assign({}, state.cfg); },
      get meWatch() { return state.meWatch; },
      setCfg,
      render,
      destroy() { wrap.remove(); },
    };
  }

  const RoomUI = { mount, _core };
  if (typeof module !== "undefined" && module.exports) module.exports = RoomUI;
  root.RoomUI = RoomUI;
})(typeof window !== "undefined" ? window : globalThis);
