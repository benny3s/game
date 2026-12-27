/* 베니 아케이드 — 공용 실시간 접속 · 최근 접속 · 말 걸기/초대/답장 · 지인 라운지 · 전 게임 PS5/Steam 오버레이 (common/social.js v2)
   · 허용된 친구·가족 + 관리자 전용 (외부 미승인 손님은 차단)
   · gate.js 가 허용 기기에서 자동 로드 → 포털(오른쪽 소셜 레일) + 전 게임(좌측 🎮 오버레이 + 우상단 초대·답장 배너) 일괄 제공
   · ?mock 환경에서는 BroadcastChannel("arcade-social-mock")로 멀티탭 테스트 100% 동일 동작 */
(function (root) {
  "use strict";
  if (root.BennySocial && root.BennySocial._loaded) return;

  const GAME_META = {
    portal: { emoji: "🏠", name: "첫 화면" },
    liar: { emoji: "🕵️", name: "베니 라이어" },
    codenames: { emoji: "🔤", name: "베니 코드네임" },
    neon3d: { emoji: "🏎️", name: "네온 드라이브 3D" },
    hole: { emoji: "🕳️", name: "베니 홀 시티" },
    party: { emoji: "🎪", name: "베니 아일랜드 파티" },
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
  const INVITE_GAMES = ["liar", "codenames", "hole", "kua", "gostop", "seotda", "poker", "onecard", "cube", "catch", "draw", "genius", "survival", "baduk", "omok", "chess", "janggi", "yut", "billiards", "volley", "land", "nyang", "snake"];
  const ACT_LABEL = {
    portal: "둘러보기",
    lobby: "대기실",
    solo: "혼자 플레이 중",
    room: "멀티 대기방",
    play: "멀티 게임 중",
  };
  const DAY_MS = 24 * 3600 * 1000;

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
  function fmtAgo(ts, nowMs = Date.now()) {
    const diff = Math.max(0, Math.floor((nowMs - (Number(ts) || 0)) / 1000));
    if (diff < 60) return "방금 전";
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
    if (diff < 172800) return "어제";
    return `${Math.floor(diff / 86400)}일 전`;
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
    const liveCut = nowMs - 6 * 60000;
    const recentCut = nowMs - 7 * DAY_MS;
    const byPerson = new Map();
    let adminOnline = false;
    for (const [uid, p] of Object.entries(rawMap || {})) {
      if (!p || !p.t || p.t < recentCut) continue;
      const isLive = p.online !== false && p.t >= liveCut;
      if (p.admin && isLive) adminOnline = true;
      if (uid === myUid) continue;
      const nm = String(p.name || "친구").trim().slice(0, 16) || "친구";
      const key = "n:" + nm.toLowerCase();
      const prev = byPerson.get(key);
      const better = !prev || (isLive && !prev.live) || (isLive === prev.live && p.t > prev.t);
      if (better) {
        byPerson.set(key, {
          uid,
          name: nm,
          game: String(p.game || "portal").slice(0, 20),
          act: String(p.act || "lobby").slice(0, 20),
          room: isLive ? String(p.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) : "",
          admin: !!p.admin,
          live: isLive,
          t: Number(p.t) || nowMs,
        });
      }
    }
    const all = [...byPerson.values()];
    const friends = all.filter(x => x.live).sort((a, b) => (b.admin - a.admin) || (b.t - a.t));
    const recent = all.filter(x => !x.live).sort((a, b) => b.t - a.t).slice(0, 10);
    return { friends, recent, adminOnline };
  }

  const _core = {
    GAME_META,
    INVITE_GAMES,
    ACT_LABEL,
    isPlayableGame,
    gameText,
    fmtAgo,
    formatOnlineStatus,
    buildInviteUrl,
    dedupeOnline,
  };

  if (typeof document === "undefined") {
    const exp = { _loaded: true, _core };
    if (typeof module !== "undefined" && module.exports) module.exports = exp;
    root.BennySocial = exp;
    return;
  }

  const curScript = document.currentScript && document.currentScript.src;
  const IS_PORTAL = /(?:^|\/game)\/(?:index\.html)?$/.test(location.pathname);
  const BASE_URL = curScript
    ? curScript.replace(/\/common\/[^/]+$/, "/")
    : (IS_PORTAL ? "./" : "../");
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
      .bsoc-on-hd b{font:800 0.92rem/1.2 var(--round,sans-serif);color:#f8fafc;display:flex;align-items:center;gap:6px}
      .bsoc-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981;display:inline-block;flex:none}
      .bsoc-dot.off{background:#64748b;box-shadow:none}
      .bsoc-list{display:flex;flex-wrap:wrap;gap:8px}
      .bsoc-chip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:12px;background:rgba(30,45,71,.82);border:1px solid rgba(148,163,184,.24);color:#f1f5f9;font-size:13px}
      .bsoc-chip-info{display:grid;gap:1px;min-width:0}
      .bsoc-chip-info b{font:800 13px/1.2 var(--round,sans-serif);color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bsoc-chip-info small{font-size:11.5px;color:#93c5fd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bsoc-chip-acts{display:flex;gap:5px;margin-left:auto}
      .bsoc-b{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#f8fafc;border-radius:8px;padding:5px 9px;font:700 12px/1.1 var(--round,sans-serif);cursor:pointer;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:4px}
      .bsoc-b:hover{border-color:#fbbf24;color:#fff}
      .bsoc-b.pri{background:linear-gradient(135deg,#4f46e5,#0284c7);border-color:rgba(186,230,253,.45);color:#fff}
      .bsoc-b.go{background:linear-gradient(135deg,#10b981,#047857);border-color:rgba(110,231,183,.45);color:#fff}
      .bsoc-b.call{background:rgba(245,158,11,.18);border-color:rgba(251,191,36,.5);color:#fde68a}
      .bsoc-empty{font-size:12.5px;color:#94a3b8;line-height:1.45}
      /* ── 포털 오른쪽 소셜 사이드바 (Discord × Steam) ── */
      .bsoc-side{display:flex;flex-direction:column;gap:10px;height:100%;min-height:0}
      .bsoc-ssec{display:grid;gap:7px;padding:11px 12px;border-radius:13px;background:rgba(15,23,36,.9);border:1px solid rgba(148,163,184,.2)}
      .bsoc-ssec-hd{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .bsoc-ssec-hd b{font:800 12.5px/1.2 var(--round,sans-serif);color:#e2e8f0;display:flex;align-items:center;gap:6px;letter-spacing:.01em}
      .bsoc-srows{display:grid;gap:6px;max-height:210px;overflow:auto}
      .bsoc-srow{display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:10px;background:rgba(30,45,71,.72);border:1px solid rgba(148,163,184,.18)}
      .bsoc-srow.off{background:rgba(15,23,42,.55);opacity:.86}
      .bsoc-srow-tx{flex:1;min-width:0;display:grid;gap:1px}
      .bsoc-srow-tx b{font:700 13px/1.2 var(--round,sans-serif);color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bsoc-srow-tx small{font-size:11px;color:#93c5fd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .bsoc-srow.off .bsoc-srow-tx small{color:#94a3b8}
      .bsoc-sacts{display:flex;gap:4px;flex:none}
      .bsoc-sacts .bsoc-b{padding:4px 7px;font-size:11.5px}
      .bsoc-addbar{display:flex;gap:6px;flex-wrap:wrap}
      .bsoc-addbar .bsoc-b{flex:1;justify-content:center;padding:7px 8px}
      .bsoc-side-lounge{flex:1;min-height:190px;display:flex;flex-direction:column}
      .bsoc-side-lounge .bsoc-lounge{flex:1;display:flex;flex-direction:column;min-height:0}
      .bsoc-side-lounge .bsoc-llog{flex:1;max-height:none;min-height:86px}
      /* ── 지인 라운지 ── */
      .bsoc-lounge{display:grid;gap:8px;padding:11px 12px;border-radius:13px;background:rgba(15,23,36,.9);border:1px solid rgba(102,192,244,.25)}
      .bsoc-lounge-hd{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .bsoc-lounge-hd b{font:800 13px var(--round,sans-serif);color:#f8fafc}
      .bsoc-lounge-hd small{font-size:11px;color:#94a3b8}
      .bsoc-llog{max-height:170px;overflow:auto;display:grid;gap:5px;align-content:start}
      .bsoc-lmsg{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;padding:6px 8px;border-radius:9px;background:rgba(30,45,71,.62);font-size:12.5px;color:#e2e8f0;line-height:1.4}
      .bsoc-lmsg.me{background:rgba(99,102,241,.22);border:1px solid rgba(129,140,248,.35)}
      .bsoc-lmsg b{color:#fde68a;font-size:12px;white-space:nowrap}
      .bsoc-lmsg span{overflow-wrap:anywhere;flex:1;min-width:100px}
      .bsoc-lquick{display:flex;gap:5px;flex-wrap:wrap}
      .bsoc-lquick button{border:1px solid rgba(148,163,184,.28);background:rgba(15,23,42,.65);color:#cbd5e1;border-radius:99px;padding:4px 8px;font-size:11px;cursor:pointer}
      .bsoc-lquick button:hover{border-color:#66c0f4;color:#fff}
      .bsoc-lform{display:flex;gap:6px}
      .bsoc-lform input{flex:1;min-width:0;background:#0e1622;border:1px solid #2a3f5a;color:#fff;border-radius:9px;padding:7px 10px;font-size:13px}
      .bsoc-lform input:focus{outline:none;border-color:#66c0f4}
      /* ── 전역 실시간 초대·톡 배너 ── */
      .bsoc-stack{position:fixed;top:calc(env(safe-area-inset-top,0px) + 12px);right:12px;z-index:94;display:grid;gap:8px;width:min(350px,calc(100vw - 24px));pointer-events:none}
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
      /* ── 전 게임 공통 PS5/Steam 식 슬라이드 허브 오버레이 ── */
      .bsoc-hub-tab{position:fixed;left:0;top:calc(60% - 44px);z-index:85;width:30px;height:38px;border:1px solid rgba(102,192,244,.38);border-left:0;border-radius:0 12px 12px 0;background:rgba(15,23,42,.82);color:#f8fafc;font-size:16px;cursor:pointer;display:grid;place-items:center;padding:0;box-shadow:0 4px 12px rgba(0,0,0,.35)}
      .bsoc-hub-tab:hover{background:rgba(30,45,71,.95);border-color:#66c0f4}
      .bsoc-hub-tab i{position:absolute;top:4px;right:4px;width:7px;height:7px;border-radius:50%;background:#10b981;box-shadow:0 0 6px #10b981}
      .bsoc-hub-tab i[hidden]{display:none}
      .bsoc-drawer-bg{position:fixed;inset:0;z-index:91;background:rgba(3,7,14,.62);backdrop-filter:blur(4px);display:flex}
      .bsoc-drawer-bg[hidden]{display:none!important}
      .bsoc-drawer{width:min(365px,92vw);height:100%;background:#0e1726;border-right:1.5px solid rgba(102,192,244,.32);box-shadow:14px 0 40px rgba(0,0,0,.65);display:flex;flex-direction:column;gap:10px;padding:14px;overflow:auto;color:#f1f5f9}
      .bsoc-dr-hd{display:flex;align-items:center;gap:8px;padding-bottom:8px;border-bottom:1px solid rgba(148,163,184,.2)}
      .bsoc-dr-hd b{font:800 15px var(--round,sans-serif);color:#fff;flex:1}
      .bsoc-dr-rooms{display:grid;gap:6px}
      /* ── 초대/말걸기 모달 ── */
      .bsoc-ov{position:fixed;inset:0;z-index:96;display:grid;place-items:center;padding:16px;background:rgba(4,9,18,.78);backdrop-filter:blur(6px)}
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
  let hubDotEl = null;

  function emitOnline() {
    const res = dedupeOnline(onlineMap, myUid(), Date.now());
    if (hubDotEl) hubDotEl.hidden = res.friends.length === 0;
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
    const data = { from: uid, fn: myName(), kind, msg, t: Date.now() };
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

    const dismiss = () => { markPingSeen(bucket, id); card.remove(); };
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

  function copyArcadeInvite() {
    const url = location.origin + location.pathname.replace(/[^/]*$/, "");
    const done = ok => {
      if (root.Cozy && root.Cozy.toast) root.Cozy.toast(ok ? "🔗 아케이드 초대 링크를 복사했어요!" : url, 2400);
      else alert(ok ? "초대 링크를 복사했어요:\n" + url : url);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => done(true), () => done(false));
    } else done(false);
  }

  // ── UI 마운트 1: 컴팩트 온라인 친구 칩 (RoomUI · 오버레이용) ──
  function mountOnline(container, opts = {}) {
    if (!container) return () => {};
    injectStyle();
    start();
    const showRecent = !!opts.showRecent;
    const render = ({ friends, recent, adminOnline }) => {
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
        : `<span class="bsoc-empty">지금 접속 중인 다른 친구가 없어요.</span>`;

      const recHtml = showRecent && recent.length
        ? `<div style="display:grid;gap:5px;padding-top:6px;border-top:1px solid rgba(148,163,184,.16)">
            <small style="color:#94a3b8;font-weight:700">🕒 최근 접속</small>
            ${recent.slice(0, 5).map(r => `<div class="bsoc-srow off">
              <span class="bsoc-dot off" aria-hidden="true"></span>
              <div class="bsoc-srow-tx">
                <b>${r.admin ? "👑 " : ""}${esc(r.name)}</b>
                <small>${esc(fmtAgo(r.t))} · ${esc(gameText(r.game))}</small>
              </div>
              <button type="button" class="bsoc-b" data-chat-uid="${esc(r.uid)}" data-chat-name="${esc(r.name)}">💬</button>
            </div>`).join("")}
          </div>`
        : "";

      container.innerHTML = `<div class="bsoc-on">
        <div class="bsoc-on-hd">
          <b><span class="bsoc-dot" aria-hidden="true"></span>지금 접속 중 (${friends.length}명)</b>
          ${showCallBenny ? `<button type="button" class="bsoc-b call" data-call-admin>📣 베니 부르기</button>` : ""}
        </div>
        <div class="bsoc-list">${chips}</div>
        ${recHtml}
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
    const offGate = (root.Gate && root.Gate.onChange) ? root.Gate.onChange(() => render(dedupeOnline(onlineMap, myUid(), Date.now()))) : null;
    return () => { onlineSubs.delete(render); if (offGate) offGate(); };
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
          <small>가족·친구 전용</small>
        </div>
        <div class="bsoc-llog" data-llog aria-live="polite"></div>
        <div class="bsoc-lquick">
          <button type="button" data-lq="누구 같이 한 판 할 사람? 🙋">같이 할 사람? 🙋</button>
          <button type="button" data-lq="방 열었어요! 바로 들어와요 🚀">방 열었어요! 🚀</button>
          <button type="button" data-lq="5분 뒤에 시작해요!">5분 뒤!</button>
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

  // ── UI 마운트 3: 포털 오른쪽 소셜 사이드바 (Discord × Steam 친구창) ──
  function mountSidebar(container, opts = {}) {
    if (!container) return () => {};
    injectStyle();
    start();
    let loungeOff = null;
    let builtAllowed = null;
    let liveBody = null, recBody = null, liveCnt = null, callWrap = null;

    const renderState = ({ friends, recent, adminOnline }) => {
      const allowed = isAllowedUser();
      if (typeof opts.onCount === "function") opts.onCount(friends.length);
      if (!allowed) {
        if (builtAllowed !== false) {
          builtAllowed = false;
          if (loungeOff) { loungeOff(); loungeOff = null; }
          container.innerHTML = `<div class="bsoc-side">
            <div class="bsoc-ssec">
              <div class="bsoc-ssec-hd"><b>👥 친구 · 라운지</b></div>
              <p class="bsoc-empty" style="margin:0">가족·지인 로그인을 하면 지금 누가 어떤 게임을 하는지, 몇 시간 전에 들어왔는지, 같이하기 초대와 라운지 대화가 바로 열립니다.</p>
              <button type="button" class="bsoc-b pri" data-sb-login style="justify-content:center;padding:9px">🔑 로그인 · 허용 신청</button>
            </div>
          </div>`;
          const lb = container.querySelector("[data-sb-login]");
          if (lb) lb.onclick = () => { if (root.Gate && root.Gate.showLogin) root.Gate.showLogin({}); };
        }
        return;
      }

      if (builtAllowed !== true) {
        builtAllowed = true;
        const adm = isAdminUser();
        container.innerHTML = `<div class="bsoc-side">
          <div class="bsoc-ssec">
            <div class="bsoc-ssec-hd">
              <b><span class="bsoc-dot" aria-hidden="true"></span>지금 접속 중 (<span data-sb-cnt>0</span>)</b>
              <span data-sb-call></span>
            </div>
            <div class="bsoc-srows" data-sb-live></div>
          </div>
          <div class="bsoc-ssec">
            <div class="bsoc-ssec-hd"><b>🕒 최근 접속</b></div>
            <div class="bsoc-srows" data-sb-rec></div>
            <div class="bsoc-addbar">
              ${adm ? `<button type="button" class="bsoc-b call" data-sb-adm>👑 기기 허용</button>` : ""}
              <button type="button" class="bsoc-b" data-sb-invite>➕ 친구 초대 링크</button>
            </div>
          </div>
          <div class="bsoc-side-lounge" data-sb-lounge></div>
        </div>`;
        liveBody = container.querySelector("[data-sb-live]");
        recBody = container.querySelector("[data-sb-rec]");
        liveCnt = container.querySelector("[data-sb-cnt]");
        callWrap = container.querySelector("[data-sb-call]");
        const admB = container.querySelector("[data-sb-adm]");
        if (admB) admB.onclick = () => { if (root.Gate && root.Gate.openAdminModal) root.Gate.openAdminModal(); };
        const invB = container.querySelector("[data-sb-invite]");
        if (invB) invB.onclick = copyArcadeInvite;
        loungeOff = mountLounge(container.querySelector("[data-sb-lounge]"));
      }

      if (liveCnt) liveCnt.textContent = String(friends.length);
      if (callWrap) {
        callWrap.innerHTML = (!isAdminUser() && !adminOnline)
          ? `<button type="button" class="bsoc-b call" data-call-admin style="padding:4px 7px;font-size:11px">📣 베니 부르기</button>`
          : "";
        const cb = callWrap.querySelector("[data-call-admin]");
        if (cb) cb.onclick = () => openPingModal({ uid: "admin", name: "베니" }, "invite");
      }
      if (liveBody) {
        liveBody.innerHTML = friends.length
          ? friends.map(f => {
              const watchUrl = f.room && isPlayableGame(f.game) ? buildInviteUrl(f.game, f.room, "", BASE_URL, true) : "";
              return `<div class="bsoc-srow">
                <span class="bsoc-dot" aria-hidden="true"></span>
                <div class="bsoc-srow-tx">
                  <b>${f.admin ? "👑 " : ""}${esc(f.name)}</b>
                  <small>${esc(formatOnlineStatus(f))}</small>
                </div>
                <div class="bsoc-sacts">
                  <button type="button" class="bsoc-b pri" data-inv-uid="${esc(f.uid)}" data-inv-name="${esc(f.name)}" title="같이하기 초대">🎮</button>
                  <button type="button" class="bsoc-b" data-chat-uid="${esc(f.uid)}" data-chat-name="${esc(f.name)}" title="말 걸기">💬</button>
                  ${watchUrl ? `<a class="bsoc-b" href="${esc(watchUrl)}" title="구경하기">📺</a>` : ""}
                </div>
              </div>`;
            }).join("")
          : `<span class="bsoc-empty">지금 접속 중인 친구가 없어요. 친구가 들어오면 여기에 바로 뜹니다.</span>`;
        liveBody.querySelectorAll("[data-inv-uid]").forEach(b => {
          b.onclick = () => openPingModal({ uid: b.dataset.invUid, name: b.dataset.invName }, "invite");
        });
        liveBody.querySelectorAll("[data-chat-uid]").forEach(b => {
          b.onclick = () => openPingModal({ uid: b.dataset.chatUid, name: b.dataset.chatName }, "chat");
        });
      }
      if (recBody) {
        recBody.innerHTML = recent.length
          ? recent.slice(0, 6).map(r => `<div class="bsoc-srow off">
              <span class="bsoc-dot off" aria-hidden="true"></span>
              <div class="bsoc-srow-tx">
                <b>${r.admin ? "👑 " : ""}${esc(r.name)}</b>
                <small>${esc(fmtAgo(r.t))} · ${esc(gameText(r.game))}</small>
              </div>
              <div class="bsoc-sacts">
                <button type="button" class="bsoc-b" data-chat-uid="${esc(r.uid)}" data-chat-name="${esc(r.name)}" title="메시지 남기기">💬</button>
              </div>
            </div>`).join("")
          : `<span class="bsoc-empty">최근 7일 오프라인 기록이 아직 없어요.</span>`;
        recBody.querySelectorAll("[data-chat-uid]").forEach(b => {
          b.onclick = () => openPingModal({ uid: b.dataset.chatUid, name: b.dataset.chatName }, "chat");
        });
      }
    };

    onlineSubs.add(renderState);
    renderState(dedupeOnline(onlineMap, myUid(), Date.now()));
    const offGate = (root.Gate && root.Gate.onChange) ? root.Gate.onChange(() => renderState(dedupeOnline(onlineMap, myUid(), Date.now()))) : null;
    const tick = setInterval(() => { if (!document.hidden && builtAllowed) renderState(dedupeOnline(onlineMap, myUid(), Date.now())); }, 60000);
    return () => {
      onlineSubs.delete(renderState);
      if (offGate) offGate();
      if (loungeOff) loungeOff();
      clearInterval(tick);
    };
  }

  // ── 전 게임 공통 PS5/Steam 식 슬라이드 허브 오버레이 (포털·PC 런처 제외) ──
  let overlayMounted = false;
  function ensureBgmLoaded() {
    if (root.BennyBgm) return Promise.resolve(root.BennyBgm);
    return new Promise(resolve => {
      const s = document.createElement("script");
      s.src = BASE_URL + "common/bgm.js?v=1";
      s.onload = () => resolve(root.BennyBgm || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }
  function initGameOverlay() {
    if (overlayMounted || IS_PORTAL || /\/pc\//i.test(location.pathname)) return;
    if (!document.body || document.getElementById("bsocHubTab")) return;
    overlayMounted = true;
    injectStyle();

    const tab = document.createElement("button");
    tab.id = "bsocHubTab";
    tab.type = "button";
    tab.className = "bsoc-hub-tab";
    tab.setAttribute("aria-label", "아케이드 허브(친구·열린 방·BGM)");
    tab.title = "친구 · 열린 방 · BGM 허브";
    tab.innerHTML = `🎮<i hidden></i>`;
    hubDotEl = tab.querySelector("i");

    const bg = document.createElement("div");
    bg.className = "bsoc-drawer-bg";
    bg.id = "bsocDrawerBg";
    bg.hidden = true;
    bg.innerHTML = `<aside class="bsoc-drawer" role="dialog" aria-modal="true" aria-label="아케이드 허브">
      <div class="bsoc-dr-hd">
        <b>🎮 아케이드 허브</b>
        <a class="bsoc-b" href="${esc(BASE_URL)}">🏠 포털</a>
        <button type="button" class="bsoc-b" data-dr-close aria-label="닫기">✕</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="bsoc-b pri" data-dr-bgm style="flex:1;justify-content:center">🎵 라운지 BGM 켜기/끄기</button>
        <button type="button" class="bsoc-b" data-dr-ref>🔄 방 새로고침</button>
      </div>
      <div class="bsoc-ssec">
        <div class="bsoc-ssec-hd"><b>🌐 지금 열린 방</b></div>
        <div class="bsoc-dr-rooms" data-dr-rooms><span class="bsoc-empty">불러오는 중…</span></div>
      </div>
      <div data-dr-online></div>
      <div data-dr-lounge></div>
    </aside>`;

    let offOn = null, offLg = null;
    const refreshDrawerRooms = async () => {
      const box = bg.querySelector("[data-dr-rooms]");
      if (!box) return;
      if (!root.Arena || typeof root.Arena.listAllRooms !== "function") {
        box.innerHTML = `<span class="bsoc-empty">포털에서 전체 열린 방을 볼 수 있어요.</span>`;
        return;
      }
      box.innerHTML = `<span class="bsoc-empty">찾는 중…</span>`;
      try {
        const rows = (await root.Arena.listAllRooms()).filter(r => r && isPlayableGame(r.game));
        box.innerHTML = rows.length
          ? rows.slice(0, 8).map(r => {
              const n = Math.max(0, Number(r.n) | 0), max = Math.max(1, (Number(r.max) | 0) || 2);
              const who = Array.isArray(r.ps) && r.ps.length ? r.ps.map(x => esc(String(x).slice(0, 10))).join(", ") : esc(r.h || "?");
              const uJoin = buildInviteUrl(r.game, r.code, "", BASE_URL, false);
              const uWatch = buildInviteUrl(r.game, r.code, "", BASE_URL, true);
              return `<div class="bsoc-srow">
                <div class="bsoc-srow-tx">
                  <b>${r.lk ? "🔒 " : ""}${esc(r.ti || `${r.h || "방장"}의 방`)}</b>
                  <small>${esc(gameText(r.game))} · 👥 ${who} (${n}/${max})</small>
                </div>
                <div class="bsoc-sacts">
                  ${uJoin ? `<a class="bsoc-b go" href="${esc(uJoin)}">입장</a>` : ""}
                  ${uWatch ? `<a class="bsoc-b" href="${esc(uWatch)}">📺</a>` : ""}
                </div>
              </div>`;
            }).join("")
          : `<span class="bsoc-empty">지금 열려 있는 멀티 방이 없어요.</span>`;
      } catch (e) {
        box.innerHTML = `<span class="bsoc-empty">열린 방을 못 불러왔어요.</span>`;
      }
    };

    const bgmBtn = bg.querySelector("[data-dr-bgm]");
    const syncBgmBtn = () => {
      if (!root.BennyBgm) { bgmBtn.textContent = "🎵 라운지 BGM 켜기"; return; }
      bgmBtn.textContent = root.BennyBgm.on ? "🎵 라운지 BGM 켬" : "🔇 라운지 BGM 끔";
    };
    bgmBtn.onclick = async () => {
      const b = await ensureBgmLoaded();
      if (!b) return;
      if (!b.on) { b.toggle(); b.start("lounge"); }
      else { b.toggle(); }
      syncBgmBtn();
    };
    bg.querySelector("[data-dr-ref]").onclick = refreshDrawerRooms;

    const close = () => {
      bg.hidden = true;
      if (offOn) { offOn(); offOn = null; }
      if (offLg) { offLg(); offLg = null; }
    };
    const open = () => {
      bg.hidden = false;
      syncBgmBtn();
      refreshDrawerRooms();
      offOn = mountOnline(bg.querySelector("[data-dr-online]"), { showRecent: true });
      offLg = mountLounge(bg.querySelector("[data-dr-lounge]"));
    };
    tab.onclick = () => (bg.hidden ? open() : close());
    bg.querySelector("[data-dr-close]").onclick = close;
    bg.onclick = e => { if (e.target === bg) close(); };
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !bg.hidden) close(); });

    document.body.append(tab, bg);
    emitOnline();
  }

  // ── 시작: Mock(BroadcastChannel) 또는 실서버(Firebase RTDB) ──
  function startMock() {
    const uid = myUid();
    const myPres = (online = true) => {
      const a = myActivity();
      return { name: myName(), game: a.game, act: a.act, room: a.room, admin: isAdminUser(), online, t: Date.now() };
    };
    try { mockBc = new BroadcastChannel("arcade-social-mock"); } catch (e) { return; }
    mockBc.onmessage = e => {
      const d = e.data || {};
      if (d.k === "who?") {
        mockBc.postMessage({ k: "here!", uid, data: myPres(true) });
      } else if (d.k === "here!" && d.uid && d.uid !== uid) {
        onlineMap[d.uid] = d.data;
        emitOnline();
      } else if (d.k === "bye" && d.uid) {
        if (onlineMap[d.uid]) onlineMap[d.uid] = Object.assign({}, onlineMap[d.uid], { online: false, t: Date.now() });
        emitOnline();
      } else if (d.k === "ping" && (d.toUid === uid || (d.toUid === "admin" && isAdminUser()))) {
        showIncomingPing(d.toUid, d.id, d.data);
      } else if (d.k === "lounge" && d.data) {
        loungeItems.push(Object.assign({ id: d.id }, d.data));
        emitLounge();
      }
    };
    // Optional fixture injection for recent offline friends in E2E tests
    if (root.__SOCIAL_FIXTURE && typeof root.__SOCIAL_FIXTURE === "object") {
      Object.assign(onlineMap, root.__SOCIAL_FIXTURE);
    }
    const announce = () => { if (mockBc) mockBc.postMessage({ k: "here!", uid, data: myPres(true) }); };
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
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initGameOverlay, { once: true });
    else initGameOverlay();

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

  const api = { _loaded: true, start, mountOnline, mountLounge, mountSidebar, sendPing, sendLounge, openPingModal, _core };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BennySocial = api;
})(typeof window !== "undefined" ? window : globalThis);
