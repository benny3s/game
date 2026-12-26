/* 베니 아케이드 — 공용 실시간 접속 · 말 걸기 · 같이하기 초대 · 라운지 채팅 (common/social.js)
   · 허용된 친구·가족 + 관리자 전용 (외부 미승인 손님은 차단)
   · gate.js 가 허용된 기기에서 자동 로드 → 포털·혼자 게임 중(냥도쿠·고스톱·바둑 등 모든 화면)에도
     상단 알림 배너로 "같이할래?" 초대·톡·한 줄 답장을 실시간 주고받을 수 있음
   · ?mock 환경에서는 BroadcastChannel("arcade-social-mock")로 멀티탭 테스트 100% 동일 동작 */
(function (root) {
  "use strict";
  if (root.BennySocial && root.BennySocial._loaded) return;

  const GAME_META = {
    portal: { emoji: "🏠", name: "첫 화면" },
    liar: { emoji: "🕵️", name: "베니 라이어" },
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
    brain: { emoji: "🧩", name: "두뇌 랩" },
    baduk: { emoji: "⚫", name: "바둑" },
    omok: { emoji: "⚪", name: "오목" },
    chess: { emoji: "♟️", name: "체스" },
    janggi: { emoji: "🏯", name: "장기" },
    yut: { emoji: "🪵", name: "윷놀이" },
    billiards: { emoji: "🎱", name: "당구" },
    volley: { emoji: "🏐", name: "냥냥 배구" },
    land: { emoji: "🖍️", name: "땅따먹기" },
    nyang: { emoji: "🐱", name: "냥도쿠" },
    snake: { emoji: "🐍", name: "지렁이" },
    escape: { emoji: "🗝️", name: "방탈출" },
    autochess: { emoji: "🐧", name: "롤토체스" },
    sc: { emoji: "🚀", name: "스타크래프트" },
    pc: { emoji: "🖥️", name: "PC 게임" },
  };
  const INVITE_GAMES = ["liar", "kua", "gostop", "seotda", "poker", "onecard", "cube", "catch", "draw", "genius", "survival", "baduk", "omok", "chess", "janggi", "yut", "billiards", "volley", "land", "nyang", "snake"];
  const ACT_LABEL = {
    portal: "포털 구경 중",
    lobby: "대기실",
    solo: "혼자 플레이 중",
    room: "멀티 대기방",
    play: "멀티 게임 중",
  };

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function isPlayableGame(id) {
    return typeof id === "string" && id !== "portal" && id !== "pc" && Object.prototype.hasOwnProperty.call(GAME_META, id);
  }
  function gameText(id) {
    const m = GAME_META[id];
    return m ? `${m.emoji} ${m.name}` : `🎮 ${id || "게임"}`;
  }
  function formatOnlineStatus(entry) {
    if (!entry) return "";
    const g = entry.game || "portal";
    const act = entry.act || (g === "portal" ? "portal" : "lobby");
    const room = entry.room ? String(entry.room).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) : "";
    if (g === "portal") return "🏠 포털 구경 중";
    if (room) return `${gameText(g)} · ${act === "play" ? "게임 중" : "대기방"} #${room}`;
    return `${gameText(g)} · ${ACT_LABEL[act] || "접속 중"}`;
  }
  function buildInviteUrl(game, room, rk, baseUrl = "", watch = false) {
    if (!isPlayableGame(game)) return "";
    const cleanRoom = String(room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    const cleanRk = String(rk || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
    const qs = [];
    if (cleanRoom.length === 4) qs.push(`room=${encodeURIComponent(cleanRoom)}`);
    if (cleanRk) qs.push(`rk=${encodeURIComponent(cleanRk)}`);
    if (watch && cleanRoom.length === 4) qs.push("watch=1");
    try {
      if (typeof location !== "undefined" && location.search) {
        const cur = new URLSearchParams(location.search);
        if (cur.has("mock")) {
          const mv = cur.get("mock");
          qs.push(mv ? `mock=${encodeURIComponent(mv)}` : "mock");
        }
        if (cur.has("guest")) qs.push("guest");
      }
    } catch (e) {}
    const prefix = baseUrl ? (baseUrl.endsWith("/") ? baseUrl : baseUrl + "/") : "";
    return `${prefix}${encodeURIComponent(game)}/${qs.length ? "?" + qs.join("&") : ""}`;
  }
  function dedupeOnline(rawMap, myUid, nowMs = Date.now()) {
    const cutoff = nowMs - 6 * 60000;
    const byPerson = new Map();
    let adminOnline = false;
    for (const [uid, p] of Object.entries(rawMap || {})) {
      if (!p || !p.t || p.t < cutoff) continue;
      if (p.admin) adminOnline = true;
      if (uid === myUid) continue;
      const nm = String(p.name || "친구").trim().slice(0, 16) || "친구";
      const key = "n:" + nm.toLowerCase();
      const prev = byPerson.get(key);
      if (!prev || p.t > prev.t) {
        byPerson.set(key, {
          uid,
          name: nm,
          game: String(p.game || "portal").slice(0, 20),
          act: String(p.act || "lobby").slice(0, 20),
          room: String(p.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4),
          admin: !!p.admin,
          t: Number(p.t) || nowMs,
        });
      }
    }
    const friends = [...byPerson.values()].sort((a, b) => (b.admin - a.admin) || (b.t - a.t));
    return { friends, adminOnline };
  }

  const _core = {
    GAME_META,
    INVITE_GAMES,
    ACT_LABEL,
    isPlayableGame,
    gameText,
    formatOnlineStatus,
    buildInviteUrl,
    dedupeOnline,
  };

  if (typeof document === "undefined") {
    const exp = { _core };
    if (typeof module !== "undefined" && module.exports) module.exports = exp;
    root.BennySocial = exp;
    return;
  }

  const curScript = document.currentScript && document.currentScript.src;
  const BASE_URL = curScript
    ? curScript.replace(/\/common\/[^/]+$/, "/")
    : (/(?:^|\/game)\/(?:index\.html)?$/.test(location.pathname) ? "./" : "../");
  const sp = new URLSearchParams(location.search);
  const IS_MOCK = sp.has("mock") || sp.get("arena") === "mock";

  let styled = false;
  function injectStyle() {
    if (styled || document.getElementById("bsoc-css")) { styled = true; return; }
    styled = true;
    const s = document.createElement("style");
    s.id = "bsoc-css";
    s.textContent = `
      .bsoc-on{display:grid;gap:10px;padding:12px 14px;border-radius:14px;background:rgba(16,26,42,.88);border:1.5px solid rgba(52,211,153,.35)}
      .bsoc-on-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .bsoc-on-hd b{font:800 0.94rem/1.2 var(--round,sans-serif);color:#f8fafc;display:flex;align-items:center;gap:6px}
      .bsoc-dot{width:9px;height:9px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981;display:inline-block}
      .bsoc-list{display:flex;flex-wrap:wrap;gap:8px}
      .bsoc-chip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 11px;border-radius:12px;background:rgba(30,45,71,.82);border:1px solid rgba(148,163,184,.26);color:#f1f5f9;font-size:13px}
      .bsoc-chip-info{display:grid;gap:1px}
      .bsoc-chip-info b{font:800 13.5px/1.2 var(--round,sans-serif);color:#fff}
      .bsoc-chip-info small{font-size:11.5px;color:#93c5fd}
      .bsoc-chip-acts{display:flex;gap:5px;margin-left:4px}
      .bsoc-b{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#f8fafc;border-radius:8px;padding:5px 9px;font:700 12px/1.1 var(--round,sans-serif);cursor:pointer;text-decoration:none;white-space:nowrap}
      .bsoc-b:hover{border-color:#fbbf24;color:#fff}
      .bsoc-b.pri{background:linear-gradient(135deg,#4f46e5,#0284c7);border-color:rgba(186,230,253,.45);color:#fff}
      .bsoc-b.go{background:linear-gradient(135deg,#10b981,#047857);border-color:rgba(110,231,183,.45);color:#fff}
      .bsoc-b.call{background:rgba(245,158,11,.18);border-color:rgba(251,191,36,.5);color:#fde68a}
      .bsoc-empty{font-size:12.5px;color:#94a3b8}
      .bsoc-lounge{display:grid;gap:8px;padding:12px 14px;border-radius:14px;background:rgba(16,24,38,.88);border:1.5px solid rgba(102,192,244,.28)}
      .bsoc-lounge-hd{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .bsoc-lounge-hd b{font:800 0.92rem var(--round,sans-serif);color:#f8fafc}
      .bsoc-lounge-hd small{font-size:11.5px;color:#94a3b8}
      .bsoc-llog{max-height:170px;overflow:auto;display:grid;gap:6px;align-content:start}
      .bsoc-lmsg{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;padding:6px 9px;border-radius:10px;background:rgba(30,45,71,.62);font-size:13px;color:#e2e8f0;line-height:1.4}
      .bsoc-lmsg.me{background:rgba(99,102,241,.2);border:1px solid rgba(129,140,248,.35)}
      .bsoc-lmsg b{color:#fde68a;font-size:12.5px;white-space:nowrap}
      .bsoc-lmsg span{overflow-wrap:anywhere;flex:1;min-width:120px}
      .bsoc-lquick{display:flex;gap:5px;flex-wrap:wrap}
      .bsoc-lquick button{border:1px solid rgba(148,163,184,.28);background:rgba(15,23,42,.65);color:#cbd5e1;border-radius:99px;padding:4px 9px;font-size:11.5px;cursor:pointer}
      .bsoc-lquick button:hover{border-color:#66c0f4;color:#fff}
      .bsoc-lform{display:flex;gap:6px}
      .bsoc-lform input{flex:1;min-width:0;background:#0e1622;border:1px solid #2a3f5a;color:#fff;border-radius:9px;padding:8px 10px;font-size:13.5px}
      .bsoc-lform input:focus{outline:none;border-color:#66c0f4}
      /* ── 전역 실시간 초대·톡 배너 ── */
      .bsoc-stack{position:fixed;top:calc(env(safe-area-inset-top,0px) + 12px);right:12px;z-index:92;display:grid;gap:8px;width:min(350px,calc(100vw - 24px));pointer-events:none}
      .bsoc-pop{pointer-events:auto;display:grid;gap:8px;padding:12px 14px;border-radius:15px;background:rgba(15,23,42,.97);border:1.5px solid rgba(99,102,241,.65);box-shadow:0 14px 36px rgba(0,0,0,.62);color:#f8fafc;animation:bsocIn .2s ease-out}
      .bsoc-pop.reply{border-color:rgba(16,185,129,.65)}
      @keyframes bsocIn{from{opacity:0;transform:translateY(-8px) scale(.97)}}
      .bsoc-pop-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .bsoc-pop-top b{font:800 13.5px/1.25 var(--round,sans-serif);color:#fde68a}
      .bsoc-pop-x{border:0;background:transparent;color:#94a3b8;font-size:16px;cursor:pointer;padding:2px 6px}
      .bsoc-pop-msg{font-size:14px;line-height:1.45;color:#fff;overflow-wrap:anywhere}
      .bsoc-pop-tag{display:inline-flex;align-items:center;gap:5px;width:max-content;max-width:100%;padding:3px 9px;border-radius:99px;background:rgba(59,130,246,.22);border:1px solid rgba(96,165,250,.45);color:#dbeafe;font-size:12px;font-weight:700}
      .bsoc-pop-acts{display:flex;gap:6px;flex-wrap:wrap}
      .bsoc-reply-box{display:grid;gap:6px;padding-top:4px;border-top:1px solid rgba(148,163,184,.2)}
      .bsoc-reply-box[hidden]{display:none}
      /* ── 초대/말걸기 모달 ── */
      .bsoc-ov{position:fixed;inset:0;z-index:95;display:grid;place-items:center;padding:16px;background:rgba(4,9,18,.78);backdrop-filter:blur(6px)}
      .bsoc-card{width:min(400px,100%);display:grid;gap:11px;padding:18px;border-radius:18px;background:#142033;border:1.5px solid rgba(102,192,244,.38);color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,.68)}
      .bsoc-card h3{margin:0;font:800 17px var(--round,sans-serif);color:#fde68a}
      .bsoc-card label{display:grid;gap:4px;font-size:12.5px;color:#cbd5e1}
      .bsoc-card select,.bsoc-card input{width:100%;background:#0c1421;border:1.5px solid #2e4763;border-radius:10px;padding:9px 11px;color:#fff;font:600 14px inherit}
      .bsoc-card select:focus,.bsoc-card input:focus{outline:none;border-color:#fbbf24}
      .bsoc-row{display:flex;gap:8px;justify-content:flex-end;margin-top:2px}
    `;
    document.head.appendChild(s);
  }

  function isAllowedUser() {
    if (IS_MOCK) return true;
    const st = root.Gate && root.Gate.state;
    return !!(st && (st.isAdmin || st.allowed));
  }
  function isAdminUser() {
    if (IS_MOCK) return sp.get("admin") === "1" || !sp.has("nohost");
    return !!(root.Gate && root.Gate.state && root.Gate.state.isAdmin);
  }
  function myUid() {
    if (IS_MOCK) {
      let u = "";
      try { u = sessionStorage.getItem("arena.mock.uid") || ""; } catch (e) {}
      if (!u) {
        u = "sm" + Math.random().toString(36).slice(2, 9);
        try { sessionStorage.setItem("arena.mock.uid", u); } catch (e) {}
      }
      return u;
    }
    return (root.Gate && root.Gate.state && root.Gate.state.uid) || (root.Arena && root.Arena.uid) || "";
  }
  function myName() {
    if (IS_MOCK && sp.get("me")) {
      const m = String(sp.get("me")).trim().slice(0, 12);
      if (m) return m;
    }
    try {
      if (root.GME && root.GME.me && root.GME.me.name) {
        const n = String(root.GME.me.name).trim().slice(0, 12);
        if (n) return n;
      }
      if (root.Gate && root.Gate.state && root.Gate.state.name) {
        const n = String(root.Gate.state.name).trim().slice(0, 12);
        if (n) return n;
      }
      const n = String(localStorage.getItem("game.arena.name") || "").trim().slice(0, 12);
      if (n) return n;
    } catch (e) {}
    return "친구";
  }
  function myActivity() {
    if (root.Gate && root.Gate.activity) return root.Gate.activity;
    const m = location.pathname.match(/\/game\/([a-z0-9_-]+)/i) || location.pathname.match(/\/([a-z0-9_-]+)\/(?:index\.html)?$/i);
    const g = (!m || m[1].toLowerCase() === "game") ? "portal" : m[1].toLowerCase();
    return { game: g, act: g === "portal" ? "portal" : (document.body && document.body.classList.contains("playing") ? "solo" : "lobby"), room: "" };
  }

  // ── 상태 & 구독자 ──────────────────────────────────────────
  let started = false;
  let boundUid = "";
  let boundAdmin = false;
  let fbOffs = [];
  let onlineMap = {};
  let loungeItems = [];
  const onlineSubs = new Set();
  const loungeSubs = new Set();
  const shownPings = new Set();
  let mockBc = null;
  let stackEl = null;

  function emitOnline() {
    const res = dedupeOnline(onlineMap, myUid(), Date.now());
    for (const fn of onlineSubs) { try { fn(res); } catch (e) {} }
  }
  function emitLounge() {
    const list = loungeItems.slice(-30);
    for (const fn of loungeSubs) { try { fn(list); } catch (e) {} }
  }

  function ensureStack() {
    injectStyle();
    if (!stackEl) {
      stackEl = document.createElement("div");
      stackEl.className = "bsoc-stack";
      stackEl.setAttribute("aria-live", "polite");
      document.body.appendChild(stackEl);
    }
    return stackEl;
  }

  async function sendPing(toUid, payload) {
    if (!isAllowedUser()) throw new Error("허용된 기기만 보낼 수 있어요");
    const uid = myUid();
    if (!uid) throw new Error("연결 확인 중이에요");
    const msg = String((payload && payload.msg) || "").trim().slice(0, 120);
    if (!msg) throw new Error("메시지를 적어 주세요");
    const kind = (payload && /^(invite|chat|reply)$/.test(payload.kind)) ? payload.kind : "chat";
    const data = {
      from: uid,
      fn: myName(),
      kind,
      msg,
      t: Date.now(),
    };
    if (payload && payload.toName) data.toName = String(payload.toName).slice(0, 16);
    if (payload && isPlayableGame(payload.game)) data.game = payload.game;
    const rm = payload && payload.room ? String(payload.room).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) : "";
    if (rm.length === 4) data.room = rm;
    const rk = payload && payload.rk ? String(payload.rk).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) : "";
    if (rk) data.rk = rk;

    if (IS_MOCK) {
      const id = "p" + Math.random().toString(36).slice(2, 9);
      if (mockBc) mockBc.postMessage({ k: "ping", toUid, id, data });
      return id;
    }
    if (!root.Gate || !root.Gate.ensureFirebase) throw new Error("연결할 수 없어요");
    await root.Gate.ensureFirebase();
    const db = root.Gate.db && root.Gate.db();
    if (!db) throw new Error("데이터베이스 연결 전이에요");
    const fbData = Object.assign({}, data, { t: firebase.database.ServerValue.TIMESTAMP });
    const ref = await db.ref("arcade_pings/" + toUid).push(fbData);
    return ref.key;
  }

  async function markPingSeen(bucket, id) {
    if (IS_MOCK || !bucket || !id) return;
    try {
      const db = root.Gate && root.Gate.db && root.Gate.db();
      if (!db) return;
      if (bucket === myUid()) db.ref(`arcade_pings/${bucket}/${id}`).remove().catch(() => {});
      else db.ref(`arcade_pings/${bucket}/${id}`).update({ seen: true }).catch(() => {});
    } catch (e) {}
  }

  async function sendLounge(rawText, attachRoom = false) {
    if (!isAllowedUser()) return false;
    const uid = myUid();
    const text = String(rawText || "").trim().slice(0, 120);
    if (!uid || !text) return false;
    const cur = attachRoom && root.ArenaUI && root.ArenaUI.currentRoom ? root.ArenaUI.currentRoom() : null;
    const data = { u: uid, n: myName(), m: text, t: Date.now() };
    if (cur && isPlayableGame(cur.game) && cur.code) {
      data.game = cur.game;
      data.room = String(cur.code).toUpperCase().slice(0, 4);
    }
    if (IS_MOCK) {
      const id = "l" + Math.random().toString(36).slice(2, 9);
      loungeItems.push(Object.assign({ id }, data));
      emitLounge();
      if (mockBc) mockBc.postMessage({ k: "lounge", id, data });
      return true;
    }
    try {
      await root.Gate.ensureFirebase();
      const db = root.Gate.db && root.Gate.db();
      if (!db) return false;
      const fbData = Object.assign({}, data, { t: firebase.database.ServerValue.TIMESTAMP });
      await db.ref("arcade_lounge").push(fbData);
      return true;
    } catch (e) { return false; }
  }

  function showIncomingPing(bucket, id, p) {
    if (!p || !p.msg || shownPings.has(id)) return;
    if (p.from === myUid() || p.seen) return;
    shownPings.add(id);
    try { if (root.Cozy && root.Cozy.sfx) root.Cozy.sfx.play("good"); } catch (e) {}

    const stack = ensureStack();
    const card = document.createElement("div");
    card.className = `bsoc-pop ${p.kind === "reply" ? "reply" : ""}`;
    card.dataset.pingId = id;
    const heading = p.kind === "invite"
      ? `🎮 ${esc(p.fn || "친구")} 님의 같이하기 초대`
      : p.kind === "reply"
        ? `💬 ${esc(p.fn || "친구")} 님의 답장`
        : `💬 ${esc(p.fn || "친구")} 님의 톡`;
    const joinUrl = p.game ? buildInviteUrl(p.game, p.room || "", p.rk || "", BASE_URL, false) : "";
    const tagHtml = p.game
      ? `<span class="bsoc-pop-tag">${esc(gameText(p.game))}${p.room ? ` · 방 #${esc(p.room)}` : ""}</span>`
      : "";

    card.innerHTML = `
      <div class="bsoc-pop-top">
        <b>${heading}</b>
        <button type="button" class="bsoc-pop-x" data-close aria-label="닫기">✕</button>
      </div>
      ${tagHtml}
      <div class="bsoc-pop-msg">${esc(p.msg)}</div>
      <div class="bsoc-pop-acts">
        ${joinUrl ? `<a class="bsoc-b go" href="${esc(joinUrl)}" data-join>✅ 바로 입장</a>` : ""}
        ${p.from ? `<button type="button" class="bsoc-b pri" data-open-reply>💬 답장</button>` : ""}
      </div>
      <div class="bsoc-reply-box" data-reply-box hidden>
        <div class="bsoc-lquick">
          <button type="button" data-qr="지금 바로 갈게요! 🙌">지금 갈게요!</button>
          <button type="button" data-qr="이 판만 끝내고 5분 뒤에 갈게요!">5분 뒤에!</button>
          <button type="button" data-qr="지금은 잠깐 어려워요 😅 다음에 같이해요!">다음에!</button>
        </div>
        <form class="bsoc-lform" data-reply-form>
          <input type="text" maxlength="120" placeholder="한 줄 답장 보내기..." autocomplete="off">
          <button type="submit" class="bsoc-b pri">전송</button>
        </form>
      </div>
    `;

    const dismiss = () => {
      markPingSeen(bucket, id);
      card.remove();
    };
    card.querySelector("[data-close]").onclick = dismiss;
    const jBtn = card.querySelector("[data-join]");
    if (jBtn) jBtn.onclick = () => { markPingSeen(bucket, id); };
    const rOpen = card.querySelector("[data-open-reply]");
    const rBox = card.querySelector("[data-reply-box]");
    if (rOpen && rBox) {
      rOpen.onclick = () => {
        rBox.hidden = !rBox.hidden;
        if (!rBox.hidden) { const inp = rBox.querySelector("input"); if (inp) inp.focus(); }
      };
    }
    const doReply = async text => {
      const clean = String(text || "").trim();
      if (!clean) return;
      try {
        await sendPing(p.from, { kind: "reply", msg: clean, toName: p.fn || "" });
        if (root.Cozy && root.Cozy.toast) root.Cozy.toast(`💬 ${p.fn || "친구"}님께 답장을 보냈어요`, 2200);
        dismiss();
      } catch (e) {
        if (root.Cozy && root.Cozy.toast) root.Cozy.toast("답장을 보내지 못했어요", 2200);
      }
    };
    card.querySelectorAll("[data-qr]").forEach(b => { b.onclick = () => doReply(b.dataset.qr); });
    const rForm = card.querySelector("[data-reply-form]");
    if (rForm) {
      const inp = rForm.querySelector("input");
      let comp = false;
      inp.addEventListener("compositionstart", () => { comp = true; });
      inp.addEventListener("compositionend", () => { comp = false; });
      inp.addEventListener("keydown", e => { if (e.key === "Enter" && (e.isComposing || e.keyCode === 229 || comp)) e.preventDefault(); });
      rForm.onsubmit = e => { e.preventDefault(); if (!comp) doReply(inp.value); };
    }

    stack.appendChild(card);
    while (stack.children.length > 4) stack.firstChild.remove();
  }

  function openPingModal(target, defaultKind = "invite") {
    injectStyle();
    const curRoom = root.ArenaUI && root.ArenaUI.currentRoom ? root.ArenaUI.currentRoom() : null;
    const ov = document.createElement("div");
    ov.className = "bsoc-ov";
    const isCallAdmin = target.uid === "admin";
    const title = isCallAdmin
      ? "📣 베니님께 폰 알림 보내기"
      : defaultKind === "invite"
        ? `🎮 ${target.name}님에게 같이하기 초대`
        : `💬 ${target.name}님에게 말 걸기`;
    const curGame = myActivity().game;
    const defGame = (curRoom && isPlayableGame(curRoom.game)) ? curRoom.game : (isPlayableGame(curGame) ? curGame : "liar");

    ov.innerHTML = `<div class="bsoc-card" role="dialog" aria-modal="true">
      <h3>${esc(title)}</h3>
      ${defaultKind === "invite" ? `
        ${curRoom ? `<div class="bsoc-pop-tag">🔗 현재 열린 내 방 #${esc(curRoom.code)} 자동 첨부 (비밀번호 자동 통과)</div>` : ""}
        <label>
          <span>같이할 게임</span>
          <select id="bsocGameSel">
            ${INVITE_GAMES.map(g => `<option value="${g}"${g === defGame ? " selected" : ""}>${esc(gameText(g))}</option>`).join("")}
          </select>
        </label>` : ""}
      <div class="bsoc-lquick">
        ${defaultKind === "invite"
          ? `<button type="button" data-q="같이 한 판 해요! 🙌">같이 한 판 해요!</button>
             <button type="button" data-q="방 열었어요! 바로 들어와요 🚀">방 열었어요!</button>
             <button type="button" data-q="지금 시간 돼요? 같이 놀아요!">지금 시간 돼요?</button>`
          : `<button type="button" data-q="안녕하세요! 지금 뭐 하고 계세요?">뭐 하고 계세요?</button>
             <button type="button" data-q="끝나면 같이 한 판 해요! 😊">끝나면 같이해요!</button>
             <button type="button" data-q="잠깐 구경 가도 돼요? 👀">구경 가도 돼요?</button>`}
      </div>
      <label>
        <span>메시지</span>
        <input id="bsocMsgIn" type="text" maxlength="120" value="${defaultKind === "invite" ? (curRoom ? "방 열었어요! 바로 들어와요 🚀" : "같이 한 판 해요! 🙌") : ""}" placeholder="보낼 말을 적어 주세요..." autocomplete="off">
      </label>
      <div class="bsoc-row">
        <button type="button" class="bsoc-b" data-cancel>취소</button>
        <button type="button" class="bsoc-b pri" data-send>📨 보내기</button>
      </div>
    </div>`;

    const close = () => ov.remove();
    ov.onclick = e => { if (e.target === ov) close(); };
    ov.querySelector("[data-cancel]").onclick = close;
    const inp = ov.querySelector("#bsocMsgIn");
    ov.querySelectorAll("[data-q]").forEach(b => { b.onclick = () => { inp.value = b.dataset.q; inp.focus(); }; });
    const go = async () => {
      const msg = inp.value.trim();
      if (!msg) { inp.focus(); return; }
      const sel = ov.querySelector("#bsocGameSel");
      const chosenGame = sel ? sel.value : "";
      const attachCur = curRoom && chosenGame === curRoom.game;
      const sendBtn = ov.querySelector("[data-send]");
      sendBtn.disabled = true;
      try {
        await sendPing(target.uid, {
          kind: defaultKind,
          msg,
          toName: target.name || "",
          game: defaultKind === "invite" ? chosenGame : "",
          room: attachCur ? curRoom.code : "",
          rk: attachCur ? curRoom.rk : "",
        });
        if (root.Cozy && root.Cozy.toast) root.Cozy.toast(`📨 ${target.name}님께 보냈어요!`, 2200);
        close();
      } catch (e) {
        sendBtn.disabled = false;
        if (root.Cozy && root.Cozy.toast) root.Cozy.toast("보내지 못했어요: " + (e.message || e), 2600);
      }
    };
    ov.querySelector("[data-send]").onclick = go;
    let comp = false;
    inp.addEventListener("compositionstart", () => { comp = true; });
    inp.addEventListener("compositionend", () => { comp = false; });
    inp.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && !comp) { e.preventDefault(); go(); }
    });
    document.body.appendChild(ov);
    setTimeout(() => { try { inp.focus(); } catch (e) {} }, 40);
  }

  // ── UI 마운트 1: 지금 접속 중인 친구·가족 ───────────────────
  function mountOnline(container) {
    if (!container) return () => {};
    injectStyle();
    start();
    const render = ({ friends, adminOnline }) => {
      if (!isAllowedUser()) { container.hidden = true; container.innerHTML = ""; return; }
      container.hidden = false;
      const showCallBenny = !isAdminUser() && !adminOnline;
      const chips = friends.length
        ? friends.map(f => {
            const watchUrl = f.room && isPlayableGame(f.game) ? buildInviteUrl(f.game, f.room, "", BASE_URL, true) : "";
            return `<div class="bsoc-chip">
              <div class="bsoc-chip-info">
                <b>${f.admin ? "👑 " : "✅ "}${esc(f.name)}</b>
                <small>${esc(formatOnlineStatus(f))}</small>
              </div>
              <div class="bsoc-chip-acts">
                <button type="button" class="bsoc-b pri" data-inv-uid="${esc(f.uid)}" data-inv-name="${esc(f.name)}">🎮 같이하자</button>
                <button type="button" class="bsoc-b" data-chat-uid="${esc(f.uid)}" data-chat-name="${esc(f.name)}">💬 톡</button>
                ${watchUrl ? `<a class="bsoc-b" href="${esc(watchUrl)}">📺 구경</a>` : ""}
              </div>
            </div>`;
          }).join("")
        : `<span class="bsoc-empty">지금 접속 중인 다른 친구가 없어요. 친구가 혼자 게임하거나 들어오면 여기에 바로 뜹니다.</span>`;

      container.innerHTML = `<div class="bsoc-on">
        <div class="bsoc-on-hd">
          <b><span class="bsoc-dot" aria-hidden="true"></span>지금 접속 중 (${friends.length}명)</b>
          ${showCallBenny ? `<button type="button" class="bsoc-b call" data-call-admin>📣 베니 부르기 (폰 알림)</button>` : ""}
        </div>
        <div class="bsoc-list">${chips}</div>
      </div>`;

      container.querySelectorAll("[data-inv-uid]").forEach(b => {
        b.onclick = () => openPingModal({ uid: b.dataset.invUid, name: b.dataset.invName }, "invite");
      });
      container.querySelectorAll("[data-chat-uid]").forEach(b => {
        b.onclick = () => openPingModal({ uid: b.dataset.chatUid, name: b.dataset.chatName }, "chat");
      });
      const callBtn = container.querySelector("[data-call-admin]");
      if (callBtn) callBtn.onclick = () => openPingModal({ uid: "admin", name: "베니" }, "invite");
    };
    onlineSubs.add(render);
    render(dedupeOnline(onlineMap, myUid(), Date.now()));
    return () => onlineSubs.delete(render);
  }

  // ── UI 마운트 2: 지인 공용 라운지 대화창 ────────────────────
  function mountLounge(container) {
    if (!container) return () => {};
    injectStyle();
    start();
    let built = false;
    let logEl = null;
    const ensureShell = () => {
      if (built) return;
      built = true;
      container.innerHTML = `<div class="bsoc-lounge">
        <div class="bsoc-lounge-hd">
          <b>💬 지인 라운지 대화</b>
          <small>허용된 가족·친구만 보여요</small>
        </div>
        <div class="bsoc-llog" data-llog aria-live="polite"></div>
        <div class="bsoc-lquick">
          <button type="button" data-lq="누구 같이 한 판 할 사람? 🙋">같이 할 사람? 🙋</button>
          <button type="button" data-lq="방 열었어요! 열린 방에서 바로 들어와요 🚀">방 열었어요! 🚀</button>
          <button type="button" data-lq="5분 뒤에 시작해요!">5분 뒤 시작!</button>
        </div>
        <form class="bsoc-lform" data-lform>
          <input type="text" maxlength="120" placeholder="지인들에게 한 마디 남기기..." autocomplete="off">
          <button type="submit" class="bsoc-b pri">전송</button>
        </form>
      </div>`;
      logEl = container.querySelector("[data-llog]");
      container.querySelectorAll("[data-lq]").forEach(b => { b.onclick = () => sendLounge(b.dataset.lq, true); });
      const form = container.querySelector("[data-lform]");
      const inp = form.querySelector("input");
      let comp = false;
      inp.addEventListener("compositionstart", () => { comp = true; });
      inp.addEventListener("compositionend", () => { comp = false; });
      inp.addEventListener("keydown", e => { if (e.key === "Enter" && (e.isComposing || e.keyCode === 229 || comp)) e.preventDefault(); });
      form.onsubmit = async e => {
        e.preventDefault();
        if (comp) return;
        const txt = inp.value.trim();
        if (!txt) return;
        inp.value = "";
        await sendLounge(txt, true);
      };
    };

    const draw = list => {
      if (!isAllowedUser()) { container.hidden = true; return; }
      ensureShell();
      container.hidden = false;
      const uid = myUid();
      logEl.innerHTML = list.length
        ? list.map(m => {
            const url = (m.game && m.room) ? buildInviteUrl(m.game, m.room, "", BASE_URL, false) : "";
            return `<div class="bsoc-lmsg${m.u === uid ? " me" : ""}">
              <b>${esc(m.n || "?")}</b>
              <span>${esc(m.m || "")}</span>
              ${url ? `<a class="bsoc-b go" href="${esc(url)}">${esc(gameText(m.game))} #${esc(m.room)}</a>` : ""}
            </div>`;
          }).join("")
        : `<span class="bsoc-empty">아직 대화가 없어요. "같이 할 사람?" 한 마디 남겨 보세요!</span>`;
      logEl.scrollTop = logEl.scrollHeight;
    };
    loungeSubs.add(draw);
    draw(loungeItems.slice(-30));
    const offGate = (root.Gate && root.Gate.onChange) ? root.Gate.onChange(() => draw(loungeItems.slice(-30))) : null;
    return () => { loungeSubs.delete(draw); if (offGate) offGate(); };
  }

  // ── 시작: Mock(BroadcastChannel) 또는 실서버(Firebase RTDB) ──
  function startMock() {
    const uid = myUid();
    const myPres = () => {
      const a = myActivity();
      return { name: myName(), game: a.game, act: a.act, room: a.room, admin: isAdminUser(), t: Date.now() };
    };
    try { mockBc = new BroadcastChannel("arcade-social-mock"); } catch (e) { return; }
    mockBc.onmessage = e => {
      const d = e.data || {};
      if (d.k === "who?") {
        mockBc.postMessage({ k: "here!", uid, data: myPres() });
      } else if (d.k === "here!" && d.uid && d.uid !== uid) {
        onlineMap[d.uid] = d.data;
        emitOnline();
      } else if (d.k === "bye" && d.uid) {
        delete onlineMap[d.uid];
        emitOnline();
      } else if (d.k === "ping" && (d.toUid === uid || (d.toUid === "admin" && isAdminUser()))) {
        showIncomingPing(d.toUid, d.id, d.data);
      } else if (d.k === "lounge" && d.data) {
        loungeItems.push(Object.assign({ id: d.id }, d.data));
        emitLounge();
      }
    };
    const announce = () => { if (mockBc) mockBc.postMessage({ k: "here!", uid, data: myPres() }); };
    announce();
    mockBc.postMessage({ k: "who?" });
    addEventListener("benny:activity", announce);
    addEventListener("pagehide", () => { try { mockBc && mockBc.postMessage({ k: "bye", uid }); } catch (e) {} });
    setInterval(() => { if (!document.hidden) announce(); }, 15000);
  }

  function stopFirebase() {
    for (const fn of fbOffs.splice(0)) { try { fn(); } catch (e) {} }
    boundUid = "";
    boundAdmin = false;
  }

  async function startFirebase() {
    if (!root.Gate || !root.Gate.ensureFirebase) return;
    await root.Gate.ensureFirebase();
    const db = root.Gate.db && root.Gate.db();
    const uid = myUid();
    const adm = isAdminUser();
    if (!db || !uid || !isAllowedUser()) { stopFirebase(); return; }
    if (boundUid === uid && boundAdmin === adm && fbOffs.length) return;
    stopFirebase();
    boundUid = uid;
    boundAdmin = adm;

    const bootAt = Date.now() - 120000;
    const onRef = db.ref("arcade_online");
    const onCb = s => { onlineMap = s.val() || {}; emitOnline(); };
    onRef.on("value", onCb, () => {});
    fbOffs.push(() => onRef.off("value", onCb));

    const watchInbox = bucket => {
      const q = db.ref("arcade_pings/" + bucket).limitToLast(12);
      const cb = s => {
        const p = s.val();
        if (!p || p.seen || (p.t && p.t < bootAt)) return;
        showIncomingPing(bucket, s.key, p);
      };
      q.on("child_added", cb, () => {});
      fbOffs.push(() => q.off("child_added", cb));
    };
    watchInbox(uid);
    if (adm) watchInbox("admin");

    const lq = db.ref("arcade_lounge").limitToLast(30);
    const lcb = s => {
      const val = s.val() || {};
      loungeItems = Object.entries(val).map(([id, v]) => Object.assign({ id }, v)).sort((a, b) => (a.t || 0) - (b.t || 0));
      emitLounge();
    };
    lq.on("value", lcb, () => {});
    fbOffs.push(() => lq.off("value", lcb));
  }

  function start() {
    if (!isAllowedUser()) {
      if (!IS_MOCK) stopFirebase();
      return;
    }
    if (IS_MOCK) {
      if (started) return;
      started = true;
      startMock();
      return;
    }
    started = true;
    startFirebase().catch(() => { stopFirebase(); started = false; });
  }

  if (root.Gate && root.Gate.onChange) {
    root.Gate.onChange(() => { start(); });
  }
  start();

  const api = { _loaded: true, start, mountOnline, mountLounge, sendPing, sendLounge, openPingModal, _core };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BennySocial = api;
})(typeof window !== "undefined" ? window : globalThis);
