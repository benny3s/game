/* 베니 아일랜드 파티 — 3D 오픈월드 광장 + 마리오 파티 보드 메인 컨트롤러 */
import { createPartyWorld } from "./world3d.js";

const P = window.PartyCore;
const MG = window.PartyMinigames;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
const toast = (m, ms = 2200) => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, ms); } catch (e) {} };

const TUTORIAL_STEPS = [
  { tag: "STEP 1 · 3D 아케이드 광장", title: "섬을 걸어 다니며 6개 게임관으로 바로 이동!", boardHtml: `<div style="font-size:36px;text-align:center">🏝️ 🎴 💦 🕵️ 🧩 ♟️ 🌐</div>`, body: "WASD·방향키 또는 왼쪽 조이스틱으로 베니 아일랜드를 자유 탐험하세요! 6개 파빌리온 앞에 가면 베니 아케이드 본편 게임들을 바로 열 수 있어요." },
  { tag: "STEP 2 · 마리오 파티 보드", title: "주사위·갈림길·아이템으로 ⭐ 황금 별 쟁탈!", boardHtml: `<div style="font-size:34px;text-align:center">🎲 주사위 → 🛍️ 아이템 → ⭐ 20G 별 획득!</div>`, body: "28칸 분기형 3D 섬 보드에서 코인을 모아 황금 별(20G)을 사세요! 더블 주사위·황금 주사위·코인 자석·함정·별 워프로 역전극을 펼칠 수 있어요." },
  { tag: "STEP 3 · 6종 턴 종료 미니게임 & 보너스 별", title: "매 턴 끝 15초 미니게임 + 마지막 보너스 별 3종!", boardHtml: `<div style="font-size:34px;text-align:center">⚡ 🍎 🧠 🎯 🔢 💣 → 👑 슈퍼스타!</div>`, body: "모두가 한 턴씩 돌면 6종 내장 미니게임이 펼쳐져 1등 +10G! 마지막엔 부자 별·미니게임 별·해프닝 별 3종 보너스로 대역전 드라마가 완성됩니다." },
];

let world = null;
let mode = "plaza"; // 'plaza' | 'board'
let st = null;
let aiTimer = 0;
let setupHumans = 1;
let setupTurns = 7;
let ranked = false;
let overviewOn = false;

try {
  world = createPartyWorld($("glWrap"), P, {
    onNearZone(zone) {
      if (mode !== "plaza") return;
      renderZoneCard(zone);
    },
  });
} catch (e) {
  console.warn("WebGL unavailable:", e);
  $("glWrap").innerHTML = `<div style="padding:80px 20px;text-align:center;color:#94a3b8">3D WebGL을 불러올 수 없어 간략 모드로 실행합니다.</div>`;
}

// ── 상단 파빌리온 빠른 이동 바 ──
$("warpBar").innerHTML = [
  `<button type="button" class="pt-warp-chip" data-wx="0" data-wz="4">⭐ 별 분수대 (파티)</button>`,
  ...P.PAVILIONS.map(pv => `<button type="button" class="pt-warp-chip" data-wx="${pv.x * 0.78}" data-wz="${pv.z * 0.78}">${pv.em} ${esc(pv.name)}</button>`),
].join("");
$("warpBar").querySelectorAll("[data-wx]").forEach(b => {
  b.onclick = () => {
    if (world) world.teleportHero(Number(b.dataset.wx), Number(b.dataset.wz));
    sfx("tap");
  };
});

function renderZoneCard(zone) {
  const card = $("zoneCard");
  if (!zone) { card.hidden = true; return; }
  card.hidden = false;
  if (zone.kind === "party_start") {
    $("zoneTitle").textContent = zone.name;
    $("zoneDesc").textContent = zone.desc;
    $("zoneLinks").innerHTML = `<button type="button" id="zonePartyGo">🎲 베니 파티 보드 열기!</button>`;
    $("zonePartyGo").onclick = () => openSetupOrBoard();
  } else {
    $("zoneTitle").textContent = `${zone.em} ${zone.name}`;
    $("zoneDesc").textContent = zone.desc;
    $("zoneLinks").innerHTML = zone.games.map(g => `<a href="${esc(g.url)}">${esc(g.name)} →</a>`).join("");
  }
}

// ── 모드 전환 (광장 ↔ 파티 보드) ──
function switchMode(next) {
  mode = next === "board" ? "board" : "plaza";
  $("swPlazaBtn").setAttribute("aria-selected", String(mode === "plaza"));
  $("swBoardBtn").setAttribute("aria-selected", String(mode === "board"));
  $("plazaHud").hidden = mode !== "plaza";
  $("boardHud").hidden = mode !== "board";
  if (world) world.setMode(mode);
  if (mode === "plaza") {
    clearTimeout(aiTimer);
    $("barSub").textContent = "🏝️ 3D 아케이드 광장 · 자유 탐험 (WASD / 조이스틱)";
  } else {
    if (!st) openSetup();
    else {
      $("barSub").textContent = `🎲 베니 파티 · ${st.turn} / ${st.maxTurns} 턴`;
      if (world) world.syncBoard(st);
      renderBoard();
      scheduleAi();
    }
  }
}

function openSetup() {
  $("setupModal").hidden = false;
}
function openSetupOrBoard() {
  switchMode("board");
  if (!st) openSetup();
}

$("swPlazaBtn").onclick = () => switchMode("plaza");
$("swBoardBtn").onclick = () => openSetupOrBoard();
$("startPartyQuickBtn").onclick = () => openSetupOrBoard();
$("setupCloseBtn").onclick = () => {
  $("setupModal").hidden = true;
  if (!st && mode === "board") switchMode("plaza");
};

$("ptHumansSeg").querySelectorAll("button").forEach(b => {
  b.onclick = () => {
    setupHumans = Number(b.dataset.h);
    $("ptHumansSeg").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    sfx("tap");
  };
});
$("ptTurnsSeg").querySelectorAll("button").forEach(b => {
  b.onclick = () => {
    setupTurns = Number(b.dataset.t);
    $("ptTurnsSeg").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    sfx("tap");
  };
});

function myName() {
  try { return (window.GME && GME.me && GME.me.name) || localStorage.getItem("game.arena.name") || "베니"; } catch (e) { return "베니"; }
}

function startBoardGame(opts = {}) {
  clearTimeout(aiTimer);
  ranked = false;
  const hCnt = opts.humans != null ? opts.humans : setupHumans;
  const tCnt = opts.maxTurns != null ? opts.maxTurns : setupTurns;
  const defaults = [myName(), "다오", "배찌", "디지니"];
  const players = defaults.map((nm, i) => ({
    id: `p${i}`,
    name: i === 0 ? nm : (i < hCnt ? `플레이어 ${i + 1}` : nm),
    kind: i < hCnt ? "human" : "ai",
    tier: "normal",
  }));
  st = P.createGame({ players, maxTurns: tCnt, seed: opts.seed });
  $("setupModal").hidden = true;
  switchMode("board");
  if (world) world.syncBoard(st, true);
  renderBoard();
  scheduleAi();
  try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "solo", room: "" }); } catch (e) {}
}
$("setupGoBtn").onclick = () => startBoardGame();

// ── 보드 UI 렌더 ──
function renderBoard() {
  if (!st) return;
  $("barSub").textContent = `🎲 베니 파티 · ${st.turn} / ${st.maxTurns} 턴 · ⭐ ${st.starTile}번 칸 (${st.starCost}G)`;
  $("turnPill").textContent = `${st.turn} / ${st.maxTurns} 턴`;
  $("eventTxt").textContent = st.lastEventMsg;

  $("scoreboard").innerHTML = st.players.map((p, i) => `
    <div class="pt-pcard${i === st.activeIdx && st.phase !== "over" ? " active" : ""}">
      <div class="pt-pcard-top">
        <span>${p.avatar.em} ${esc(p.name)}${p.kind === "ai" ? " 🤖" : ""}</span>
        <span style="color:#94a3b8">#${p.tile}</span>
      </div>
      <div class="pt-pcard-stats">
        <span>⭐ ${p.stars}</span>
        <span>🪙 ${p.coins}G</span>
      </div>
      <div class="pt-pcard-items">${p.items.length ? p.items.map(id => P.ITEMS[id].em).join(" ") : "아이템 없음"}</div>
    </div>
  `).join("");

  const dock = $("boardDock");
  const cur = P.currentPlayer(st);

  if (st.phase === "over") {
    const win = st.standings[0];
    const bonusHtml = (st.bonusStars || []).map(b => `<span>${b.em} ${esc(b.title)}: <b>${esc(b.winners.join(", "))}</b> (+1⭐)</span>`).join(" · ");
    dock.innerHTML = `
      <div style="font-size:20px;font-weight:900;color:#fde047">👑 슈퍼스타: ${win.avatar.em} ${esc(win.name)} (⭐${win.stars} · 🪙${win.coins}G)</div>
      <div style="font-size:12px;color:#bae6fd">${bonusHtml}</div>
      <div class="pt-dock-row">
        <button type="button" class="btn primary" id="ptAgainBtn">🔄 새 파티 시작</button>
        <button type="button" class="btn ghost" id="ptToPlazaBtn">🏝️ 3D 광장으로</button>
        <button type="button" class="btn ghost" id="ptOverRankBtn">🏆 랭킹</button>
      </div>`;
    $("ptAgainBtn").onclick = () => openSetup();
    $("ptToPlazaBtn").onclick = () => switchMode("plaza");
    $("ptOverRankBtn").onclick = () => { if (window.GRank) GRank.open("party"); };
    if (!ranked) {
      ranked = true;
      const p0Won = st.standings[0].idx === 0;
      sfx(p0Won ? "win" : "lose");
      if (p0Won) try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      if (window.GRank && GRank.result) {
        try { GRank.result("party", { mode: "ai", res: p0Won ? "w" : "l", score: st.players[0].stars * 100 + st.players[0].coins }); } catch (e) {}
      }
    }
    return;
  }

  if (st.phase === "minigame") {
    dock.innerHTML = `<div style="font-size:14px;font-weight:800;color:#fde047">🎮 턴 종료 미니게임 준비 중: ${st.currentMinigame.em} ${esc(st.currentMinigame.name)}</div>`;
    openMinigameModal();
    return;
  }

  if (st.phase === "minigame_result" && st.lastMgResult) {
    const rows = st.lastMgResult.rows;
    dock.innerHTML = `
      <div style="font-size:14px;font-weight:800;color:#fde047">🏆 ${st.lastMgResult.minigame.em} ${esc(st.lastMgResult.minigame.name)} 결과</div>
      <div class="pt-dock-row" style="font-size:13px">${rows.map((r, i) => `<span>${i + 1}위 ${r.em} ${esc(r.name)} (${r.score}점 · <b>+${r.prize}G</b>)</span>`).join(" · ")}</div>
      <button type="button" class="btn primary big" id="ptNextTurnBtn">${st.turn >= st.maxTurns ? "👑 최종 보너스 별 시상식 ▶" : `🌅 ${st.turn + 1}턴 시작 ▶`}</button>`;
    $("ptNextTurnBtn").onclick = () => {
      P.nextTurnAfterMinigame(st);
      sfx("good");
      if (world) world.syncBoard(st);
      renderBoard();
      scheduleAi();
    };
    return;
  }

  if (cur.kind === "ai") {
    dock.innerHTML = `<div style="font-size:14px;color:#bae6fd;font-weight:700">🤖 ${cur.avatar.em} ${esc(cur.name)}이(가) 전략을 고민 중이에요…</div>`;
    return;
  }

  // 사람 차례 컨트롤
  if (st.phase === "turn_start") {
    const itemBtns = !st.usedItemThisTurn && cur.items.length
      ? cur.items.map((id, i) => `<button type="button" class="pt-item-btn" data-use="${i}">${P.ITEMS[id].em} ${esc(P.ITEMS[id].name)}</button>`).join("")
      : "";
    if (st.activeItem === "custom") {
      dock.innerHTML = `
        <div style="font-size:13.5px;color:#fde047;font-weight:800">🎯 황금 주사위! 이동할 칸 수(1~6)를 고르세요:</div>
        <div class="pt-dock-row">${[1,2,3,4,5,6].map(n => `<button type="button" class="btn primary" data-roll="${n}">🎲 ${n}칸</button>`).join("")}</div>`;
      dock.querySelectorAll("[data-roll]").forEach(b => { b.onclick = () => doRoll(Number(b.dataset.roll)); });
    } else {
      dock.innerHTML = `
        ${itemBtns ? `<div class="pt-dock-row">${itemBtns}</div>` : ""}
        <div class="pt-dock-row">
          <button type="button" class="btn primary big" id="ptRollBtn">${st.activeItem === "double" ? "🍄 더블 주사위 굴리기!" : `🎲 ${esc(cur.name)} 주사위 굴리기!`}</button>
          <button type="button" class="btn ghost" id="ptNewSetupBtn">⚙️ 설정</button>
        </div>`;
      dock.querySelectorAll("[data-use]").forEach(b => {
        b.onclick = () => {
          const r = P.useItem(st, Number(b.dataset.use));
          if (!r.ok) { toast(r.err); return; }
          sfx("good");
          if (world) world.syncBoard(st);
          renderBoard();
        };
      });
      $("ptRollBtn").onclick = () => doRoll(null);
      $("ptNewSetupBtn").onclick = () => openSetup();
    }
  } else if (st.phase === "choose_fork") {
    const tile = P.BOARD_TILES[cur.tile];
    const names = tile.forkNames || ["길 1", "길 2"];
    dock.innerHTML = `
      <div style="font-size:14px;color:#fde047;font-weight:800">🔀 갈림길 도착! (남은 이동: ${st.pendingSteps}칸) 어느 길로 갈까요?</div>
      <div class="pt-dock-row">
        <button type="button" class="btn primary" data-fk="0">⬅️ ${esc(names[0])}</button>
        <button type="button" class="btn primary" data-fk="1">➡️ ${esc(names[1])}</button>
      </div>`;
    dock.querySelectorAll("[data-fk]").forEach(b => {
      b.onclick = () => {
        P.chooseFork(st, Number(b.dataset.fk));
        sfx("tap");
        if (world) world.syncBoard(st);
        renderBoard();
      };
    });
  } else if (st.phase === "buy_star") {
    dock.innerHTML = `
      <div style="font-size:15px;color:#fde047;font-weight:900">⭐ 황금 별 스팟 도착! ${st.starCost}G로 별을 구매할까요? (보유: ${cur.coins}G)</div>
      <div class="pt-dock-row">
        <button type="button" class="btn primary big" id="ptBuyStar">⭐ 별 구매! (-${st.starCost}G)</button>
        <button type="button" class="btn ghost" id="ptSkipStar">건너뛰기</button>
      </div>`;
    $("ptBuyStar").onclick = () => {
      P.decideStar(st, true);
      sfx("win");
      try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      if (world) world.syncBoard(st);
      renderBoard();
    };
    $("ptSkipStar").onclick = () => {
      P.decideStar(st, false);
      sfx("tap");
      if (world) world.syncBoard(st);
      renderBoard();
    };
  } else if (st.phase === "shop") {
    dock.innerHTML = `
      <div style="font-size:14px;color:#fde047;font-weight:800">🛍️ 섬 아이템 상점 (보유 ${cur.coins}G · 아이템 ${cur.items.length}/3)</div>
      <div class="pt-dock-row">
        ${Object.values(P.ITEMS).map(it => `<button type="button" class="pt-item-btn" data-buy="${it.id}" ${cur.coins < it.price || cur.items.length >= 3 ? "disabled" : ""} title="${esc(it.desc)}">${it.em} ${esc(it.name)} (${it.price}G)</button>`).join("")}
        <button type="button" class="btn ghost" id="ptShopSkip">안 사고 나가기</button>
      </div>`;
    dock.querySelectorAll("[data-buy]").forEach(b => {
      b.onclick = () => {
        const r = P.shopAction(st, b.dataset.buy);
        if (!r.ok) { toast(r.err); return; }
        sfx("good");
        renderBoard();
      };
    });
    $("ptShopSkip").onclick = () => { P.shopAction(st, null); sfx("tap"); renderBoard(); };
  } else if (st.phase === "tile_done") {
    dock.innerHTML = `<button type="button" class="btn primary big" id="ptEndTurnBtn">다음 차례로 ▶</button>`;
    $("ptEndTurnBtn").onclick = () => {
      P.endPlayerTurn(st);
      sfx("tap");
      if (world) world.syncBoard(st);
      renderBoard();
      scheduleAi();
    };
  }
}

const dicePopEl = document.createElement("div");
dicePopEl.className = "pt-dice-pop";
document.body.appendChild(dicePopEl);
let dicePopTimer = 0;
function showDicePop(label) {
  dicePopEl.textContent = label;
  dicePopEl.classList.add("show");
  clearTimeout(dicePopTimer);
  dicePopTimer = setTimeout(() => dicePopEl.classList.remove("show"), 950);
}

function doRoll(customVal) {
  const res = P.rollDice(st, customVal);
  const roll = st.lastRoll || res;
  if (res && res.ok && roll && Number.isFinite(roll.total)) {
    const label = roll.rolls && roll.rolls.length > 1
      ? `🎲 ${roll.rolls.join(" + ")} = ${roll.total}!`
      : `🎲 ${roll.total}!`;
    showDicePop(label);
  }
  sfx("good");
  if (world) world.syncBoard(st);
  renderBoard();
}

function scheduleAi() {
  clearTimeout(aiTimer);
  if (mode !== "board" || !st || st.phase === "over" || st.phase === "minigame" || st.phase === "minigame_result") return;
  const cur = P.currentPlayer(st);
  if (!cur || cur.kind !== "ai") return;
  aiTimer = setTimeout(() => {
    if (mode !== "board" || !st) return;
    P.aiStep(st);
    sfx("tap");
    if (world) world.syncBoard(st);
    renderBoard();
    scheduleAi();
  }, 680);
}

// ── 미니게임 모달 실행 (1P~4P 한 화면 핫시트 전원 순차 플레이 지원!) ──
let mgModalActive = false;
function openMinigameModal() {
  if (mgModalActive || !st || !st.currentMinigame) return;
  mgModalActive = true;
  const mg = st.currentMinigame;
  const humans = st.players.filter(p => p.kind === "human");
  const scores = {};
  let hIdx = 0;

  const runNextHuman = () => {
    if (hIdx >= humans.length) {
      mgModalActive = false;
      $("mgModal").hidden = true;
      P.finishMinigame(st, scores);
      renderBoard();
      return;
    }
    const hp = humans[hIdx++];
    $("mgTitle").textContent = humans.length > 1
      ? `${mg.em} ${mg.name} — ${hp.avatar.em} ${hp.name} 차례!`
      : `${mg.em} ${mg.name}`;
    $("mgModal").hidden = false;
    MG.runMinigame($("mgStage"), mg, sc => {
      scores[hp.idx] = sc;
      runNextHuman();
    });
  };
  runNextHuman();
}

// ── 광장 모드 조작 (WASD/방향키 + 모바일 조이스틱 + 점프 + 이모트) ──
const keys = { u: false, d: false, l: false, r: false };
const joy = { active: false, id: null, dx: 0, dz: 0 };

function pushHeroMove() {
  if (!world || mode !== "plaza") return;
  let dx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  let dz = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
  if (joy.active && (Math.abs(joy.dx) > 0.05 || Math.abs(joy.dz) > 0.05)) {
    dx = joy.dx; dz = joy.dz;
  }
  world.setMoveInput(dx, dz);
}

window.addEventListener("keydown", e => {
  if (mode !== "plaza") return;
  if (document.querySelector(".tut-ov, .rk-ov, .overlay:not([hidden])")) return;
  if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") { keys.u = true; pushHeroMove(); }
  else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") { keys.d = true; pushHeroMove(); }
  else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") { keys.l = true; pushHeroMove(); }
  else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") { keys.r = true; pushHeroMove(); }
  else if (e.key === " ") { e.preventDefault(); if (world) world.jumpHero(); sfx("tap"); }
});
window.addEventListener("keyup", e => {
  if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") keys.u = false;
  else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") keys.d = false;
  else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") keys.l = false;
  else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") keys.r = false;
  pushHeroMove();
});
window.addEventListener("blur", () => {
  keys.u = keys.d = keys.l = keys.r = false;
  joy.active = false; joy.dx = 0; joy.dz = 0;
  $("joyKnob").style.transform = "";
  pushHeroMove();
});

const joyPad = $("joyPad");
const joyKnob = $("joyKnob");
function updateJoy(ev) {
  const rect = joyPad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  const dx = ev.clientX - cx;
  const dy = ev.clientY - cy;
  const d = Math.hypot(dx, dy);
  const clamped = Math.min(d, maxR);
  const ux = d > 1 ? dx / d : 0;
  const uy = d > 1 ? dy / d : 0;
  joyKnob.style.transform = `translate(${(ux * clamped).toFixed(1)}px, ${(uy * clamped).toFixed(1)}px)`;
  joy.dx = (ux * clamped) / maxR;
  joy.dz = (uy * clamped) / maxR;
  pushHeroMove();
}
joyPad.addEventListener("pointerdown", e => {
  joy.active = true; joy.id = e.pointerId;
  try { joyPad.setPointerCapture(e.pointerId); } catch (_) {}
  updateJoy(e);
});
joyPad.addEventListener("pointermove", e => { if (joy.active && e.pointerId === joy.id) updateJoy(e); });
const stopJoy = e => {
  if (!joy.active || (e && e.pointerId != null && e.pointerId !== joy.id)) return;
  joy.active = false; joy.id = null; joy.dx = 0; joy.dz = 0;
  joyKnob.style.transform = "";
  pushHeroMove();
};
joyPad.addEventListener("pointerup", stopJoy);
joyPad.addEventListener("pointercancel", stopJoy);

$("jumpBtn").onclick = () => { if (world) world.jumpHero(); sfx("tap"); };
$("emoteBar").querySelectorAll("button").forEach(b => {
  b.onclick = () => { toast(`${myName()}: ${b.dataset.em}`, 1800); sfx("tap"); };
});
$("camToggleBtn").onclick = () => {
  overviewOn = !overviewOn;
  $("camToggleBtn").setAttribute("aria-pressed", String(overviewOn));
  $("camToggleBtn").textContent = overviewOn ? "🎥 내 캐릭터 추적" : "🎥 전체 보기";
  if (world) world.setOverview(overviewOn);
};

// ── 상단 공용 버튼 (BGM · 규칙 · 랭킹) ──
$("rulesBtn").onclick = () => {
  if (window.Tutorial && Tutorial.open) Tutorial.open({ id: "party", title: "🎪 베니 아일랜드 파티 1분 규칙", autoplay: false, steps: TUTORIAL_STEPS });
  else if (window.Cozy && Cozy.howto) Cozy.howto("party", "베니 아일랜드 파티 하는 법", TUTORIAL_STEPS.map(x => `<b>${x.title}</b> — ${x.body}`), { force: true });
};
$("rankBtn").onclick = () => { if (window.GRank) GRank.open("party"); };
function syncBgm() {
  if (!window.BennyBgm) return;
  $("bgmBtn").textContent = BennyBgm.on ? "🎵" : "🔇";
  $("bgmBtn").setAttribute("aria-pressed", String(BennyBgm.on));
}
$("bgmBtn").onclick = () => {
  if (!window.BennyBgm) return;
  BennyBgm.toggle();
  if (BennyBgm.on) BennyBgm.start("party");
  syncBgm();
};
syncBgm();

try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "solo", room: "" }); } catch (e) {}

window.__party = {
  get mode() { return mode; },
  get st() { return st; },
  switchMode,
  startBoardGame,
  world,
};
