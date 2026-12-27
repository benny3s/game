/* 베니 홀 시티 — 3D 블랙홀 대결 · 올인홀 · 굴려라 · 커스텀 맵 에디터 · 온라인 멀티 컨트롤러 */
import { createHoleWorld } from "./world3d.js";

const H = window.HoleCore;
const ED = window.HoleEditor;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toast = (m, ms = 2200) => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, ms); } catch (e) {} };

const TUTORIAL_STEPS = [
  { tag: "STEP 1 · 드래그 / WASD 이동", title: "작은 것부터 삼켜 점점 거대해지세요!", boardHtml: `<div style="font-size:34px;text-align:center">🚧 → 🚕 → 🚌 → 🏢 → 🗼</div>`, body: "화면 아무 곳이나 드래그하거나 WASD·방향키로 이동합니다. 구멍 테두리 XP 링이 차면 레벨업하며 빌딩·서울타워까지 통째로 삼킬 수 있어요!" },
  { tag: "STEP 2 · 3가지 꿀잼 모드", title: "도시 대결 · 올인홀 미션 · 굴려라(괴혼)!", boardHtml: `<div style="font-size:34px;text-align:center">⚔️ Hole.io · 🎯 All in Hole · 👑 괴혼</div>`, body: "⚔️ 대결은 친구/AI 6인 PvP 생존 경쟁! 🎯 올인홀은 목표 4종과 4종 무료 부스터(광고 0%)! 👑 굴려라는 공을 굴려 물건을 덕지덕지 붙이며 커져요!" },
  { tag: "STEP 3 · 🎨 커스텀 맵 에디터", title: "내 취향대로 서울·클린룸·복셀 맵 제작!", boardHtml: `<div style="font-size:34px;text-align:center">📐 V자 · ⭕ 원형 · ⊞ 3×3 → 🚀 즉시 플레이!</div>`, body: "상단 '🎨 나만의 맵 만들기'에서 5대 테마 바닥에 패턴 브러시로 오브젝트·기믹을 배치해 저장하거나 JSON으로 친구와 공유할 수 있어요." },
];

// ── Web Audio 뽀옥·꿀꺽 효과음 (콤보/레벨업 따라 음정 상승) ──
let actx = null;
let sndOn = true;
let lastPopAt = 0;
function playPop(tier = 1) {
  if (!sndOn) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!actx) actx = new AC();
    if (actx.state === "suspended") actx.resume();
    const now = actx.currentTime;
    if (now - lastPopAt < 0.045) return;
    lastPopAt = now;
    const osc = actx.createOscillator();
    const g = actx.createGain();
    const base = tier >= 5 ? 110 : tier >= 4 ? 165 : tier >= 3 ? 280 : tier >= 2 ? 420 : 580;
    osc.type = tier >= 4 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(tier >= 4 ? base * 0.45 : base * 1.65, now + (tier >= 4 ? 0.2 : 0.08));
    g.gain.setValueAtTime(tier >= 4 ? 0.14 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (tier >= 4 ? 0.24 : 0.095));
    osc.connect(g); g.connect(actx.destination);
    osc.start(now); osc.stop(now + 0.25);
  } catch (e) {}
}
function playChime(isWin = true) {
  if (!sndOn) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!actx) actx = new AC();
    if (actx.state === "suspended") actx.resume();
    const notes = isWin ? [523.25, 659.25, 783.99, 1046.5] : [330, 261.6];
    const t0 = actx.currentTime;
    notes.forEach((f, idx) => {
      const osc = actx.createOscillator();
      const g = actx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t0 + idx * 0.06);
      g.gain.setValueAtTime(0.11, t0 + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + idx * 0.06 + 0.24);
      osc.connect(g); g.connect(actx.destination);
      osc.start(t0 + idx * 0.06); osc.stop(t0 + idx * 0.06 + 0.25);
    });
  } catch (e) {}
}
function vibe(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

let world = null;
let st = null;
let modePick = "battle";
let themePick = "seoul";
let selectedCustom = null;
let onlineNet = null;
let isHost = true;
let myIdx = 0;
let isWatch = false;
let lastAiTier = "normal";
let lastRmPairIdx = 0;
let lastInitKey = "";
let curInitPkt = null;
let uidToIdx = {};
let offs = [];
let rafId = 0;
let lastTs = 0;
let ranked = false;
let feedTimer = 0;
let snapAccum = 0;
let inputAccum = 0;
let hudAccum = 0;

function myName() {
  try { return (window.GME && GME.me && GME.me.name) || localStorage.getItem("game.arena.name") || "베니"; } catch (e) { return "베니"; }
}

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function pushFeed(txt) {
  const box = $("feedBox");
  if (!box) return;
  const el = document.createElement("div");
  el.className = "hl-feed-msg";
  el.textContent = txt;
  box.appendChild(el);
  while (box.children.length > 2) box.removeChild(box.firstChild);
  clearTimeout(feedTimer);
  feedTimer = setTimeout(() => { box.innerHTML = ""; }, 2200);
}

// ── 로비 테마 카드 & 저장된 커스텀 맵 ──
function renderThemeGrid() {
  $("themeGrid").innerHTML = Object.values(H.THEMES).map(t => `
    <button type="button" class="hl-tcard" data-tid="${t.id}" aria-pressed="${!selectedCustom && themePick === t.id}">
      <span class="em">${t.em}</span>
      <b>${esc(t.name)}</b>
      <small>${esc(t.desc)}</small>
    </button>
  `).join("");
  $("themeGrid").querySelectorAll("[data-tid]").forEach(b => {
    b.onclick = () => {
      selectedCustom = null;
      themePick = b.dataset.tid;
      renderThemeGrid();
      renderCustomStrip();
    };
  });
}

function renderCustomStrip(listArg) {
  const list = listArg || ED.loadMaps();
  const strip = $("customStrip");
  if (!list.length) { strip.hidden = true; return; }
  strip.hidden = false;
  $("customList").innerHTML = list.map(m => `
    <span class="hl-cchip">
      <span>${(H.THEMES[m.themeId] || H.THEMES.seoul).em} ${esc(m.name)} (${m.props.length})</span>
      <button type="button" class="play-c" data-cp="${esc(m.id)}">▶</button>
      <button type="button" data-ce="${esc(m.id)}" title="편집">✏️</button>
      <button type="button" data-cd="${esc(m.id)}" title="삭제">🗑️</button>
    </span>
  `).join("");
  $("customList").querySelectorAll("[data-cp]").forEach(b => {
    b.onclick = () => {
      const m = list.find(x => x.id === b.dataset.cp);
      if (m) {
        selectedCustom = m;
        renderThemeGrid();
        startLocal({ customMap: m, mode: modePick });
      }
    };
  });
  $("customList").querySelectorAll("[data-ce]").forEach(b => {
    b.onclick = () => {
      const m = list.find(x => x.id === b.dataset.ce);
      if (m) editor.open(m);
    };
  });
  $("customList").querySelectorAll("[data-cd]").forEach(b => {
    b.onclick = () => editor.deleteMap(b.dataset.cd);
  });
}

const editor = ED.createEditor(
  $("editorModal"),
  (map, playMode) => {
    selectedCustom = map;
    modePick = playMode || modePick;
    startLocal({ customMap: map, mode: modePick });
  },
  list => renderCustomStrip(list),
  () => {
    if (st && st.phase !== "play" && !$("play").hidden) {
      $("overModal").hidden = false;
    }
  }
);
$("openEditorTopBtn").onclick = () => editor.open(null);
$("toEditorBtn").onclick = () => {
  $("overModal").hidden = true;
  editor.open(selectedCustom);
};

renderThemeGrid();
renderCustomStrip();

// ── 3D 월드 초기화 ──
function ensureWorld() {
  if (world) return world;
  try {
    world = createHoleWorld($("glWrap"), H);
    world.resize();
  } catch (e) {
    console.warn("WebGL unavailable:", e);
    $("glWrap").innerHTML = `<div style="padding:80px 20px;text-align:center;color:#94a3b8">3D WebGL을 불러올 수 없습니다.</div>`;
  }
  return world;
}

// ── 게임 시작 (로컬 / 온라인 공용) ──
function cleanupSession() {
  cancelAnimationFrame(rafId); rafId = 0;
  offs.forEach(fn => { try { fn(); } catch (e) {} });
  offs = [];
  onlineNet = null;
  resetInputs();
}

function enterPlayView() {
  $("home").hidden = true;
  $("play").hidden = false;
  $("overModal").hidden = true;
  $("feedBox").innerHTML = "";
  document.body.classList.add("playing");
  const w = ensureWorld();
  if (w) {
    w.resize();
    w.loadWorld(st, { myIdx, watch: isWatch });
  }
  const modeKo = st.mode === "allin" ? "올인홀 미션" : st.mode === "katamari" ? "굴려라 덩어리" : "도시 대결";
  $("barSub").textContent = `${st.mapName} · ${modeKo}${isWatch ? " · TV 중계" : ""}`;
  $("targetsBar").hidden = st.mode !== "allin";
  $("boosterBar").hidden = st.mode !== "allin" || isWatch;
  $("kataBar").hidden = st.mode !== "katamari";
  $("leaderboard").hidden = st.mode !== "battle";
  $("ctrlHint").hidden = isWatch;
  renderHud();
  if (window.BennyBgm && BennyBgm.on) BennyBgm.start("action");
  lastTs = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
}

function startLocal(opts = {}) {
  cleanupSession();
  isHost = true;
  isWatch = !!opts.watch;
  myIdx = 0;
  ranked = false;
  const mode = opts.mode || modePick;
  const customMap = opts.customMap || null;
  const themeId = customMap ? customMap.themeId : (opts.themeId || themePick);
  const seed = opts.seed != null ? opts.seed : (Date.now() & 0xffffff);
  const aiTier = opts.aiTier || "normal";
  lastAiTier = aiTier;
  lastRmPairIdx = 0;
  lastInitKey = "";
  const players = [{ id: "me", name: myName(), kind: isWatch ? "ai" : "human", tier: aiTier }];

  st = H.createGame({
    mode,
    themeId,
    customMap,
    seed,
    players,
    totalSlots: mode === "battle" ? 6 : 1,
    duration: opts.duration,
  });
  enterPlayView();
  try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "solo", room: "" }); } catch (e) {}
}

function buildOnlinePlayers() {
  const pls = (onlineNet && onlineNet.players) || {};
  const seated = Object.entries(pls).filter(([, p]) => p && !p.watch).sort((a, b) => a[0].localeCompare(b[0]));
  const map = {};
  const players = seated.map(([uid, p], idx) => {
    map[uid] = idx;
    return { id: uid, name: (p.name || "친구").slice(0, 12), kind: "human", tier: "normal" };
  });
  if (players.length === 0) {
    players.push({ id: "ai:0", name: "베니(AI)", kind: "ai", tier: "normal" });
  }
  return { players, map };
}

function startOnlineMatch(mode, themeId) {
  const { players, map } = buildOnlinePlayers();
  uidToIdx = map;
  myIdx = uidToIdx[onlineNet.uid] != null ? uidToIdx[onlineNet.uid] : 0;
  const seed = Date.now() & 0xffffff;
  const startedAt = Date.now();
  ranked = false;
  lastRmPairIdx = 0;
  st = H.createGame({ mode, themeId, seed, players, totalSlots: mode === "battle" ? 6 : players.length });
  enterPlayView();
  const initPkt = { t: "init", mode, themeId, seed, startedAt, players, totalSlots: st.holes.length };
  curInitPkt = initPkt;
  lastInitKey = `${seed}:${startedAt}`;
  if (onlineNet.setShared) {
    try { const pr = onlineNet.setShared("init", initPkt); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  }
  onlineNet.broadcast(initPkt, true);
  return initPkt;
}

function startOnline(ctx) {
  cleanupSession();
  onlineNet = ctx.net;
  isHost = ctx.role === "host";
  isWatch = !!(onlineNet.players && onlineNet.players[onlineNet.uid] && onlineNet.players[onlineNet.uid].watch);
  ranked = false;
  lastInitKey = "";
  lastRmPairIdx = 0;
  curInitPkt = null;

  if (isHost) {
    const cfg = ctx.cfg || {};
    const mode = cfg.mode || modePick;
    const themeId = cfg.themeId || themePick;
    startOnlineMatch(mode, themeId);

    // 중간 합류 관전자·게스트에게 현재 init + 이미 제거된 프롭 전달
    offs.push(onlineNet.on("join", uid => {
      if (!st || !curInitPkt) return;
      onlineNet.send(uid, curInitPkt, true);
      if (Array.isArray(st.removedPairs) && st.removedPairs.length) {
        onlineNet.send(uid, { t: "rm", items: st.removedPairs }, true);
      }
    }));

    // 게스트 입력·부스터 수신 (Arena host 규약: (uid, m) 순서!)
    offs.push(onlineNet.on("msg", (uid, m) => {
      if (!st || !m) return;
      const idx = uidToIdx[uid];
      if (idx == null) return;
      if (m.t === "in") {
        H.setInput(st, idx, m.dx, m.dz);
      } else if (m.t === "boost") {
        const r = H.useBooster(st, idx, m.kind);
        if (r.ok) pushFeed(`${st.holes[idx].name}: ${m.kind} 부스터!`);
      }
    }));
  } else {
    myIdx = 0;
    const applyInit = m => {
      if (!m || m.t !== "init") return;
      const key = `${m.seed}:${m.startedAt || 0}`;
      if (key === lastInitKey && st) return;
      lastInitKey = key;
      ranked = false;
      st = H.createGame({
        mode: m.mode, themeId: m.themeId, seed: m.seed,
        players: m.players, totalSlots: m.totalSlots,
      });
      const me = (m.players || []).findIndex(p => p.id === onlineNet.uid);
      myIdx = me >= 0 ? me : 0;
      enterPlayView();
    };
    if (onlineNet.watchShared) {
      onlineNet.watchShared("init", val => { if (val && val.t === "init") applyInit(val); });
    }
    offs.push(onlineNet.on("msg", m => {
      if (!m) return;
      if (m.t === "init") {
        applyInit(m);
      } else if (m.t === "rm" && st) {
        for (const pair of (m.items || [])) {
          const pid = Array.isArray(pair) ? pair[0] : pair;
          const by = Array.isArray(pair) ? pair[1] : -1;
          const pr = st.props.find(x => x.id === pid);
          if (pr && pr.state !== "gone") {
            pr.state = "gone";
            const spec = H.PROP_TYPES[pr.type];
            if (world && st.mode === "katamari" && by >= 0 && spec && !spec.gimmick) {
              world.attachToKatamari({ holeIdx: by, propType: pr.type });
            }
          }
        }
      } else if (m.t === "snap" && st) {
        H.applySnapshot(st, m.s);
        if (st.phase !== "play") showEndModal();
      }
    }));
  }
  try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "play", room: ctx.code || "" }); } catch (e) {}
}

// ── 입력 (가상 드래그 조이스틱 + WASD) ──
const keys = { u: false, d: false, l: false, r: false };
const joy = { active: false, id: null, ox: 0, oy: 0, dx: 0, dz: 0 };

function resetInputs() {
  keys.u = keys.d = keys.l = keys.r = false;
  joy.active = false; joy.id = null; joy.dx = 0; joy.dz = 0;
  if ($("joyVis")) $("joyVis").hidden = true;
}

function getMoveVector() {
  let dx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  let dz = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
  if (joy.active && (Math.abs(joy.dx) > 0.04 || Math.abs(joy.dz) > 0.04)) {
    dx = joy.dx; dz = joy.dz;
  }
  return { dx, dz };
}

const glWrap = $("glWrap");
glWrap.addEventListener("pointerdown", e => {
  if ($("play").hidden || isWatch || !st || st.phase !== "play") return;
  joy.active = true; joy.id = e.pointerId;
  joy.ox = e.clientX; joy.oy = e.clientY;
  joy.dx = 0; joy.dz = 0;
  $("joyVis").hidden = false;
  $("joyVis").style.left = `${e.clientX}px`;
  $("joyVis").style.top = `${e.clientY}px`;
  $("joyKnob").style.transform = "";
  try { glWrap.setPointerCapture(e.pointerId); } catch (_) {}
});
glWrap.addEventListener("pointermove", e => {
  if (!joy.active || e.pointerId !== joy.id) return;
  const maxR = 42;
  const rx = e.clientX - joy.ox;
  const ry = e.clientY - joy.oy;
  const d = Math.hypot(rx, ry);
  const cl = Math.min(d, maxR);
  const ux = d > 1 ? rx / d : 0;
  const uy = d > 1 ? ry / d : 0;
  $("joyKnob").style.transform = `translate(${(ux * cl).toFixed(1)}px, ${(uy * cl).toFixed(1)}px)`;
  joy.dx = (ux * cl) / maxR;
  joy.dz = (uy * cl) / maxR;
});
const endJoy = e => {
  if (!joy.active || (e && e.pointerId != null && e.pointerId !== joy.id)) return;
  joy.active = false; joy.id = null; joy.dx = 0; joy.dz = 0;
  $("joyVis").hidden = true;
};
glWrap.addEventListener("pointerup", endJoy);
glWrap.addEventListener("pointercancel", endJoy);

window.addEventListener("keydown", e => {
  if ($("play").hidden || !st || st.phase !== "play") return;
  if (document.querySelector(".overlay:not([hidden]), .tut-ov, .rk-ov")) return;
  if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = true;
  else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = true;
  else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = true;
  else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = true;
  else if (st.mode === "allin" && !isWatch) {
    if (e.key === "1") triggerBooster("grow");
    else if (e.key === "2") triggerBooster("magnet");
    else if (e.key === "3") triggerBooster("compass");
    else if (e.key === "4") triggerBooster("freeze");
  }
});
window.addEventListener("keyup", e => {
  if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = false;
  else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = false;
  else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = false;
  else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = false;
});
window.addEventListener("blur", resetInputs);

function triggerBooster(kind) {
  if (!st || st.mode !== "allin" || st.phase !== "play" || isWatch) return;
  if (onlineNet && !isHost) {
    const inv = (st.boosters && st.boosters[myIdx]) || {};
    if (!inv[kind] || inv[kind] <= 0) { toast("남은 부스터가 없어요."); return; }
    playChime(true);
    vibe(12);
    pushFeed({ grow: "🧁 크기 업 요청 전송!", magnet: "🧲 자석 흡수 요청 전송!", compass: "🧭 목표 나침반 요청 전송!", freeze: "❄️ 시간 정지 요청 전송!" }[kind] || "부스터 사용!");
    onlineNet.send({ t: "boost", kind }, true);
    return;
  }
  const r = H.useBooster(st, myIdx, kind);
  if (!r.ok) { toast(r.err); return; }
  playChime(true);
  vibe(14);
  const label = { grow: "🧁 크기 업 발동! (9초)", magnet: "🧲 자석 흡수 발동! (8초)", compass: "🧭 목표 나침반 ON!", freeze: "❄️ 시간 정지! (12초)" }[kind];
  pushFeed(label);
  renderHud();
}
$("boosterBar").querySelectorAll("[data-boost]").forEach(btn => {
  btn.onclick = () => triggerBooster(btn.dataset.boost);
});

// ── HUD 렌더링 ──
function renderHud() {
  if (!st) return;
  const me = st.holes[myIdx] || st.holes[0];
  $("timerPill").textContent = `${st.freezeTimer > 0 ? "❄️ " : ""}${fmtTime(st.timeLeft)}`;
  $("timerPill").classList.toggle("freeze", st.freezeTimer > 0);
  $("lvText").textContent = `Lv.${me.lv}`;
  $("scoreText").textContent = `${me.score.toLocaleString()}점`;
  $("xpFill").style.width = `${Math.round((me.lvPct || 0) * 100)}%`;

  if (st.mode === "allin") {
    $("targetsBar").innerHTML = st.targets.map(t => {
      const sp = H.PROP_TYPES[t.type];
      const rem = Math.max(0, t.need - t.got);
      const done = rem === 0;
      return `<div class="hl-tg-card${done ? " done" : ""}"><span>${sp ? sp.em : "📦"}</span><b>${done ? "✓" : rem}</b></div>`;
    }).join("");
    const inv = st.boosters[myIdx] || { grow: 0, magnet: 0, compass: 0, freeze: 0 };
    for (const [k, elId] of [["grow", "bcGrow"], ["magnet", "bcMagnet"], ["compass", "bcCompass"], ["freeze", "bcFreeze"]]) {
      $(elId).textContent = String(inv[k] || 0);
      const b = $("boosterBar").querySelector(`[data-boost="${k}"]`);
      if (b) b.disabled = (inv[k] || 0) <= 0;
    }
  } else if (st.mode === "katamari") {
    const curD = (me.r * 2).toFixed(1);
    const goalD = (st.katamariGoalR * 2).toFixed(1);
    const pct = Math.min(100, Math.round(((me.r - 1.38) / Math.max(0.5, st.katamariGoalR - 1.38)) * 100));
    $("kataSizeTxt").textContent = `지름 ${curD}m / 목표 ${goalD}m (${me.swallowed}개 부착)`;
    $("kataFill").style.width = `${pct}%`;
  } else if (st.mode === "battle") {
    const sorted = st.holes.slice().sort((a, b) => b.score - a.score || b.r - a.r);
    $("leaderboard").innerHTML = sorted.slice(0, 6).map((h, i) => `
      <div class="hl-lb-row${h.idx === myIdx ? " me" : ""}">
        <span>${i + 1}. ${h.em} ${esc(h.name)}</span>
        <b>${h.score.toLocaleString()}</b>
      </div>
    `).join("");
  }
}

function showEndModal() {
  if (!st || !$("overModal").hidden) return;
  resetInputs();
  const me = st.holes[myIdx] || st.holes[0] || { swallowed: 0, score: 0 };
  const rows = st.standings || st.holes.slice().sort((a, b) => b.score - a.score || b.r - a.r);
  const myRank = Math.max(1, rows.findIndex(r => r.idx === myIdx) + 1);
  const won = st.phase === "won" && (st.mode !== "battle" || myRank === 1);
  const isGuestOnline = !!(onlineNet && !isHost);
  $("overEm").textContent = won ? "🏆" : st.mode === "battle" ? `#${myRank}` : "⏱️";
  $("overTitle").textContent = st.mode === "allin"
    ? (st.phase === "won" ? "🎉 올인홀 미션 완벽 클리어!" : "아쉽게 시간이 끝났어요!")
    : st.mode === "katamari"
      ? (st.phase === "won" ? "👑 대왕 덩어리 달성!!" : "굴리기 종료!")
      : (myRank === 1 ? "👑 도시 지배자 1등!!" : `최종 ${myRank}위 완료!`);
  $("overSub").textContent = `${st.mapName} · 삼킨 개수 ${me.swallowed}개 · 최종 점수 ${me.score.toLocaleString()}점${isGuestOnline ? " · 방장이 다시 시작하면 자동으로 이어져요" : ""}`;
  $("standingsBox").innerHTML = rows.slice(0, 6).map((r, i) => `
    <div class="hl-st-row${i === 0 ? " top" : ""}">
      <span><b>${i + 1}위</b> ${r.em || "🕳️"} ${esc(r.name)} (Lv.${r.lv})</span>
      <b>${r.score.toLocaleString()}점${st.mode === "battle" ? ` · ${r.kills || 0}킬` : ""}</b>
    </div>
  `).join("");
  $("againBtn").hidden = isGuestOnline;
  $("againBtn").disabled = isGuestOnline;
  $("overModal").hidden = false;

  if (!ranked) {
    ranked = true;
    playChime(won);
    if (won) try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
    if (!isWatch && window.GRank && GRank.result) {
      try { GRank.result("hole", { mode: onlineNet ? "friend" : "ai", res: won ? "w" : "l", score: me.score }); } catch (e) {}
    }
  }
}

// ── 메인 루프 ──
function loop(ts) {
  if ($("play").hidden || !st) return;
  rafId = requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  const mv = getMoveVector();
  if (onlineNet && !isHost) {
    inputAccum += dt;
    if (inputAccum >= 0.05) {
      inputAccum = 0;
      onlineNet.send({ t: "in", dx: mv.dx, dz: mv.dz }, false);
    }
  } else if (st.phase === "play") {
    if (!isWatch) H.setInput(st, myIdx, mv.dx, mv.dz);
    const evs = H.step(st, dt);
    for (const ev of evs) {
      if (ev.type === "swallow") {
        if (ev.holeIdx === myIdx) {
          playPop(ev.tier);
          if (ev.tier >= 4) { vibe(18); if (world) world.addShake(0.65); }
        }
        if (world) world.spawnBurst(ev.x, ev.z, (H.PROP_TYPES[ev.propType] || {}).color || "#38bdf8", ev.tier >= 4 ? 10 : 5);
      } else if (ev.type === "attach" && world) {
        world.attachToKatamari(ev);
      } else if (ev.type === "pickup") {
        if (ev.holeIdx === myIdx) {
          playChime(true);
          const lbl = { xp: "⚡ XP 번개 +20!", time: "⏳ 시간 +15초!", magnet: "🧲 자석 구슬 발동!", speed: "💨 터보 부스트!" }[ev.gimmick];
          if (lbl) pushFeed(lbl);
        }
      } else if (ev.type === "bomb") {
        if (ev.holeIdx === myIdx) {
          playChime(false); vibe(35);
          if (world) world.addShake(1.1);
          pushFeed("💣 폭탄! 잠깐 스턴 (-40점)");
        }
      } else if (ev.type === "levelup" && ev.holeIdx === myIdx) {
        playChime(true);
        pushFeed(`🔥 LEVEL UP! Lv.${ev.lv}`);
      } else if (ev.type === "pvp_eat") {
        pushFeed(`👑 ${ev.predatorName} 님이 ${ev.victimName} 님을 삼켰어요!`);
        if (ev.predatorIdx === myIdx && world) world.addShake(0.9);
      } else if (ev.type === "win" || ev.type === "over") {
        showEndModal();
      }
    }
    if (onlineNet && isHost) {
      if (Array.isArray(st.removedPairs) && st.removedPairs.length > lastRmPairIdx) {
        const batch = st.removedPairs.slice(lastRmPairIdx);
        lastRmPairIdx = st.removedPairs.length;
        onlineNet.broadcast({ t: "rm", items: batch }, true);
      }
      snapAccum += dt;
      if (snapAccum >= 0.065 || st.phase !== "play") {
        snapAccum = 0;
        onlineNet.broadcast({ t: "snap", s: H.makeSnapshot(st) }, st.phase !== "play");
      }
    }
  }

  if (world) world.renderFrame(dt);
  hudAccum += dt;
  if (hudAccum >= 0.12) { hudAccum = 0; renderHud(); }
}

// ── 버튼 · 나가기 · RoomUI ──
function leaveToLobby(fromArena = false) {
  const wasOnline = !!onlineNet;
  const wasHost = isHost;
  curInitPkt = null;
  if (wasOnline && wasHost && onlineNet.setShared) {
    try { const pr = onlineNet.setShared("init", null); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  }
  cleanupSession();
  st = null;
  $("play").hidden = true;
  $("overModal").hidden = true;
  $("home").hidden = false;
  document.body.classList.remove("playing");
  if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "lobby", room: "" });
  if (!fromArena && wasOnline && window.ArenaUI) {
    if (wasHost && ArenaUI.toLobby) ArenaUI.toLobby();
    else if (!wasHost && ArenaUI.leave) ArenaUI.leave();
  }
}
if (window.Cozy && Cozy.backGuard) Cozy.backGuard($("backBtn"), () => leaveToLobby(false));
else $("backBtn").onclick = () => leaveToLobby(false);
$("toLobbyBtn").onclick = () => leaveToLobby(false);
$("againBtn").onclick = () => {
  if (onlineNet && !isHost) return;
  $("overModal").hidden = true;
  if (onlineNet && isHost) {
    startOnlineMatch(st.mode, st.themeId);
  } else if (!onlineNet) {
    startLocal({ mode: st.mode, themeId: st.themeId, customMap: selectedCustom, watch: isWatch, aiTier: lastAiTier });
  }
};

const openRules = () => {
  if (window.Tutorial && Tutorial.open) Tutorial.open({ id: "hole", title: "🕳️ 베니 홀 시티 1분 규칙", autoplay: false, steps: TUTORIAL_STEPS });
};
$("rulesBtn").onclick = openRules;
$("rankBtn").onclick = () => { if (window.GRank) GRank.open("hole"); };
$("sndBtn").onclick = () => {
  sndOn = !sndOn;
  $("sndBtn").textContent = sndOn ? "🔊" : "🔇";
  $("sndBtn").setAttribute("aria-pressed", String(sndOn));
};
function syncBgm() {
  if (!window.BennyBgm) return;
  const on = BennyBgm.on;
  $("bgmBtn").textContent = on ? "🎵 BGM 켬" : "🔇 BGM 끔";
  $("bgmBtn").setAttribute("aria-pressed", String(on));
  $("inBgmBtn").textContent = on ? "🎵" : "🔇";
  $("inBgmBtn").setAttribute("aria-pressed", String(on));
}
const toggleBgm = () => {
  if (!window.BennyBgm) return;
  BennyBgm.toggle();
  if (BennyBgm.on) BennyBgm.start($("play").hidden ? "lounge" : "action");
  syncBgm();
};
$("bgmBtn").onclick = toggleBgm;
$("inBgmBtn").onclick = toggleBgm;
syncBgm();

function makeArenaOpt(extra) {
  return Object.assign({
    game: "hole",
    title: "🕳️ 베니 홀 시티",
    min: 1,
    max: 6,
    settings: {
      defaults: { mode: modePick, themeId: themePick },
      label: c => `${c.mode === "allin" ? "🎯 올인홀" : c.mode === "katamari" ? "👑 굴려라" : "⚔️ 대결"} · ${(H.THEMES[c.themeId] || H.THEMES.seoul).name}`,
      render(el, c, canEdit, update) {
        if (!canEdit) { el.innerHTML = `<p class="arn-soft">${esc(c.mode)} · ${esc(c.themeId)}</p>`; return; }
        el.innerHTML = `<div class="seg" id="hlArMode">
          <button type="button" class="btn" data-m="battle" aria-pressed="${c.mode !== "allin" && c.mode !== "katamari"}">⚔️ 대결</button>
          <button type="button" class="btn" data-m="allin" aria-pressed="${c.mode === "allin"}">🎯 올인홀</button>
          <button type="button" class="btn" data-m="katamari" aria-pressed="${c.mode === "katamari"}">👑 굴려라</button>
        </div>`;
        el.querySelectorAll("button").forEach(b => {
          b.onclick = () => {
            el.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
            update({ mode: b.dataset.m });
          };
        });
      },
    },
    describe: n => n <= 1 ? "혼자 AI 5명과 도시를 삼켜요" : `${n}명이 실시간 3D 도시를 함께 삼키며 경쟁해요!`,
    onStart: ctx => startOnline(ctx),
    onLobby: () => leaveToLobby(true),
    onLeave: () => leaveToLobby(true),
  }, extra || {});
}

if (window.RoomUI && RoomUI.mount) {
  RoomUI.mount($("roomMount"), {
    game: "hole",
    title: "🕳️ 베니 홀 시티",
    min: 1,
    max: 6,
    defaultAi: 5,
    allowHotseat: false,
    allowWatch: true,
    renderOptions(el) {
      el.innerHTML = `<div style="display:grid;gap:6px">
        <span style="font-size:12.5px;color:#94a3b8;font-weight:700">플레이 모드</span>
        <div class="seg" id="hlModeSeg">
          <button type="button" class="btn" data-m="battle" aria-pressed="true">⚔️ 도시 대결 (Hole.io 6인)</button>
          <button type="button" class="btn" data-m="allin" aria-pressed="false">🎯 올인홀 미션 (4목표+부스터)</button>
          <button type="button" class="btn" data-m="katamari" aria-pressed="false">👑 굴려라 (괴혼 모드)</button>
        </div>
      </div>`;
      el.querySelectorAll("button").forEach(b => {
        b.onclick = () => {
          modePick = b.dataset.m;
          el.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        };
      });
    },
    onLocalStart: rs => {
      const aiSeat = (rs.seats || []).find(s => s.kind === "ai");
      startLocal({ mode: modePick, themeId: themePick, customMap: selectedCustom, watch: !!rs.meWatch, aiTier: aiSeat ? aiSeat.tier : "normal" });
    },
    onOnlineHost: ({ watch, title, pw } = {}) => {
      if (window.ArenaUI && ArenaUI.hostNow) {
        ArenaUI.hostNow(makeArenaOpt(), { watch, title, pw, cfg: { mode: modePick, themeId: themePick } });
      }
    },
    onJoinRoom: ({ game, code, watch }) => {
      if (game === "hole" && window.ArenaUI && ArenaUI.joinNow) ArenaUI.joinNow(makeArenaOpt(), code, { watch });
      else if (window.RoomUI && RoomUI._core) location.href = RoomUI._core.roomNavUrl(game, code, watch, "../");
    },
    footerButtons: [
      { id: "hlEdFoot", label: "🎨 맵 에디터", onClick: () => editor.open(null) },
      { id: "hlRulesFoot", label: "❓ 하는 법", onClick: openRules },
      { id: "hlRankFoot", label: "🏆 랭킹", onClick: () => { if (window.GRank) GRank.open("hole"); } },
    ],
  });
}

if (window.ArenaUI && ArenaUI.checkUrl) ArenaUI.checkUrl(() => ArenaUI.open(makeArenaOpt()));

window.__hole = {
  get st() { return st; },
  get world() { return world; },
  startLocal,
  openEditor: m => editor.open(m || null),
  triggerBooster,
  leaveToLobby,
};
