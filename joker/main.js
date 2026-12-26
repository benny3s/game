/* 베니 조커 홀덤 — 인터랙티브 포커 덱빌더 UI 컨트롤러 */
(() => {
  "use strict";
  const J = window.JokerCore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const toast = (m, ms = 2200) => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, ms); } catch (e) {} };

  const TUTORIAL_STEPS = [
    { tag: "STEP 1 · 칩 × 배수", title: "포커 족보로 블라인드 목표 돌파!", boardHtml: `<div style="font-size:32px;text-align:center">🃏 <span style="color:#60a5fa">칩</span> × <span style="color:#fb7185">배수</span> = 💥 폭발 점수</div>`, body: "손패 8장 중 1~5장을 골라 포커 족보를 내세요. 남은 핸드 안에 블라인드 목표 점수를 넘으면 클리어!" },
    { tag: "STEP 2 · 조커 시너지", title: "20종 조커 & 행성으로 덱 빌딩!", boardHtml: `<div style="font-size:36px;text-align:center">🤡 조커(최대 5장) + 🪐 행성 Lv↑</div>`, body: "클리어 후 상점에서 조커와 행성(족보 영구 레벨업), 덱 강화를 사서 수만 점 콤보를 만드세요." },
    { tag: "STEP 3 · 보스 & 무한 모드", title: "앤티 8 정복 후 무한 모드 도전!", boardHtml: `<div style="font-size:36px;text-align:center">👑 보스 블라인드 → 🔥 무한 앤티</div>`, body: "매 앤티 3번째는 특수 규칙이 붙는 보스 블라인드! 8앤티를 깨면 무한 모드까지 도전할 수 있어요." },
  ];

  const ENH_LABEL = { bonus: "+30칩", mult: "+4배", glass: "×1.5배", gold: "+2G" };

  let actx = null;
  function playBigChime(high = false) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === "suspended") actx.resume();
      const notes = high ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 493.88, 587.33];
      const t0 = actx.currentTime;
      notes.forEach((f, idx) => {
        const osc = actx.createOscillator();
        const g = actx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t0 + idx * 0.055);
        g.gain.setValueAtTime(0.11, t0 + idx * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + idx * 0.055 + 0.24);
        osc.connect(g); g.connect(actx.destination);
        osc.start(t0 + idx * 0.055);
        osc.stop(t0 + idx * 0.055 + 0.25);
      });
    } catch (e) {}
  }

  let burstTimer = 0;
  function showScoreBurst(p) {
    const el = $("scoreBurst");
    if (!el) return;
    el.textContent = `💥 +${p.total.toLocaleString()}점 (${p.chips} × ${p.mult})`;
    el.classList.add("show");
    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => el.classList.remove("show"), 1150);
  }

  let st = null;
  let dailyMode = false;
  let ranked = false;

  function startRun(isDaily = dailyMode) {
    dailyMode = !!isDaily;
    st = J.createGame({ daily: dailyMode });
    ranked = false;
    $("dailyBtn").setAttribute("aria-pressed", String(dailyMode));
    $("lastLog").textContent = dailyMode
      ? `📅 오늘의 시드(${st.seed}) 시작! 카드를 1~5장 선택해 족보를 제출하세요.`
      : "카드를 1~5장 골라 포커 족보를 제출하세요!";
    render();
    try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "solo", room: "" }); } catch (e) {}
  }

  function recordRank(won) {
    if (ranked) return;
    ranked = true;
    if (window.GRank && GRank.result) {
      try { GRank.result("joker", { mode: st.daily ? "daily" : "solo", res: won ? "w" : "l", score: st.totalScore }); } catch (e) {}
    }
  }

  function render() {
    if (!st) return;
    const bName = J.BLIND_NAMES[st.blindIdx];
    $("barSub").textContent = `앤티 ${st.ante}${st.endless ? " (무한)" : " / " + st.maxAnte} · ${bName}${st.daily ? " · 📅일일" : ""}`;
    $("anteBadge").textContent = st.endless ? `🔥 무한 앤티 ${st.ante}` : `앤티 ${st.ante} / ${st.maxAnte}`;
    $("goldVal").textContent = `🪙 ${st.gold}G`;
    $("blindTitle").textContent = bName;

    if (st.bossMod) {
      $("bossMod").hidden = false;
      $("bossMod").textContent = `${st.bossMod.name} — ${st.bossMod.desc}`;
    } else {
      $("bossMod").hidden = true;
    }

    $("targetVal").textContent = st.targetScore.toLocaleString();
    $("blindScoreVal").textContent = st.blindScore.toLocaleString();
    const pct = Math.min(100, Math.round((st.blindScore / Math.max(1, st.targetScore)) * 100));
    $("scoreBarFill").style.width = `${pct}%`;

    $("handsLeft").textContent = String(st.handsLeft);
    $("discardsLeft").textContent = String(st.discardsLeft);
    $("jokerCnt").textContent = String(st.jokers.length);
    if ($("deckLeftCnt")) $("deckLeftCnt").textContent = String(st.drawPile.length);

    // 조커 선반
    const inShop = st.phase === "shop";
    let jHtml = st.jokers.map((jk, i) => {
      const sellVal = Math.max(1, Math.floor(jk.price / 2));
      return `<div class="jk-joker-slot">
        <div class="em">${jk.em}</div>
        <b>${esc(jk.name)}</b>
        <small>${esc(jk.desc)}</small>
        ${inShop ? `<button type="button" class="jk-sell-btn" data-sell="${i}">판매 (+${sellVal}G)</button>` : ""}
      </div>`;
    }).join("");
    for (let i = st.jokers.length; i < st.maxJokers; i++) {
      jHtml += `<div class="jk-joker-slot empty">빈 조커 슬롯</div>`;
    }
    $("jokerShelf").innerHTML = jHtml;
    $("jokerShelf").querySelectorAll("[data-sell]").forEach(btn => {
      btn.onclick = () => {
        const r = J.sellJoker(st, Number(btn.dataset.sell));
        if (r.ok) { sfx("tap"); toast(`${r.removed.name} 판매 (+${r.refund}G)`); render(); }
      };
    });

    // 화면 분기
    $("playArea").hidden = st.phase !== "play";
    $("shopArea").hidden = st.phase !== "shop";
    $("endArea").hidden = st.phase !== "won" && st.phase !== "over";

    if (st.phase === "play") renderPlay();
    else if (st.phase === "shop") renderShop();
    else renderEnd();
  }

  function renderPlay() {
    const prev = J.previewSelection(st);
    const scoringSet = new Set(prev ? prev.scoringIds : []);
    if (prev) {
      $("previewName").textContent = `${prev.name} (Lv.${prev.lv})`;
      $("previewChips").textContent = String(prev.chips);
      $("previewMult").textContent = String(prev.mult);
    } else {
      $("previewName").textContent = "카드를 선택해 주세요";
      $("previewChips").textContent = "0";
      $("previewMult").textContent = "0";
    }

    $("handWrap").innerHTML = st.hand.map(c => {
      const isRed = c.suit === "H" || c.suit === "D";
      const isSel = st.selectedIds.includes(c.id);
      const isSc = isSel && scoringSet.has(c.id);
      const enhCls = c.enh ? ` enh-${c.enh}` : "";
      return `<button type="button" class="jk-card${isRed ? " red" : ""}${isSel ? " sel" : ""}${isSc ? " scoring" : ""}${enhCls}" data-cid="${c.id}" aria-pressed="${isSel}">
        <div class="tl">${J.RANK_LABEL[c.rank]}${J.SUIT_SYM[c.suit]}</div>
        <div class="mid-suit">${J.SUIT_SYM[c.suit]}</div>
        <div class="enh-tag">${c.enh ? ENH_LABEL[c.enh] : `+${c.rank === 14 ? 11 : Math.min(10, c.rank)}칩`}</div>
      </button>`;
    }).join("");

    $("handWrap").querySelectorAll("[data-cid]").forEach(btn => {
      btn.onclick = () => {
        const ok = J.toggleSelect(st, Number(btn.dataset.cid));
        if (ok) { sfx("tap"); renderPlay(); }
        else toast("최대 5장까지만 선택할 수 있어요!");
      };
    });

    $("playHandBtn").disabled = st.selectedIds.length === 0;
    $("discardBtn").disabled = st.selectedIds.length === 0 || st.discardsLeft <= 0;
    $("sortBtn").textContent = st.sortBy === "rank" ? "정렬: 숫자순" : "정렬: 무늬순";
  }

  function renderShop() {
    if (!st.shop) return;
    if (st.lastPlay && st.lastPlay.reward) {
      const rw = st.lastPlay.reward;
      $("rewardMsg").textContent = `클리어 보상 +${rw.earned}G (기본 ${rw.baseReward} + 남은핸드 ${rw.handBonus} + 이자 ${rw.interest}${rw.pigBonus ? ` + 돼지 ${rw.pigBonus}` : ""})`;
    }
    const nb = J.nextBossPreview(st);
    const nbEl = $("nextBossPreview");
    if (nbEl && nb) {
      nbEl.hidden = false;
      nbEl.textContent = `${nb.isNextNow ? "⚠️ 바로 다음 보스" : `예고 보스 (앤티 ${nb.ante})`}: ${nb.mod.name} — ${nb.mod.desc}`;
    }
    $("rerollBtn").textContent = `🎲 리롤 (${st.rerollCost}G)`;
    $("rerollBtn").disabled = st.gold < st.rerollCost;

    $("shopJokers").innerHTML = st.shop.jokers.map((jk, i) => `
      <div class="jk-shop-item">
        <b>${jk.em} ${esc(jk.name)} <small style="color:#fde047">[${esc(jk.rarity)}]</small></b>
        <small>${esc(jk.desc)}</small>
        <button type="button" class="btn primary jk-shop-buy" data-buy-j="${i}" ${jk.bought || st.gold < jk.price || st.jokers.length >= st.maxJokers ? "disabled" : ""}>
          ${jk.bought ? "✓ 구매 완료" : `구매 (${jk.price}G)`}
        </button>
      </div>
    `).join("");

    const planetsHtml = st.shop.planets.map((p, i) => `
      <div class="jk-shop-item">
        <b>${esc(p.name)}</b>
        <small>${esc(p.desc)} (현재 Lv.${st.handLevels[p.handType]})</small>
        <button type="button" class="btn primary jk-shop-buy" data-buy-p="${i}" ${p.bought || st.gold < p.price ? "disabled" : ""}>
          ${p.bought ? "✓ 강화 완료" : `구매 (${p.price}G)`}
        </button>
      </div>
    `).join("");
    const packHtml = `
      <div class="jk-shop-item">
        <b>✨ 랜덤 덱 카드 2장 강화</b>
        <small>덱 속 카드 2장에 영구 강화(+30칩/+4배/×1.5배/+2G)를 부여합니다.</small>
        <button type="button" class="btn primary jk-shop-buy" id="buyPackBtn" ${st.shop.packBought || st.gold < st.shop.packPrice ? "disabled" : ""}>
          ${st.shop.packBought ? "✓ 강화 완료" : `강화 (${st.shop.packPrice}G)`}
        </button>
      </div>`;
    $("shopUpgrades").innerHTML = planetsHtml + packHtml;

    $("shopJokers").querySelectorAll("[data-buy-j]").forEach(btn => {
      btn.onclick = () => {
        const r = J.buyJoker(st, Number(btn.dataset.buyJ));
        if (!r.ok) { toast(r.err); sfx("bad"); return; }
        sfx("good"); toast(`${r.item.em} ${r.item.name} 영입!`); render();
      };
    });
    $("shopUpgrades").querySelectorAll("[data-buy-p]").forEach(btn => {
      btn.onclick = () => {
        const r = J.buyPlanet(st, Number(btn.dataset.buyP));
        if (!r.ok) { toast(r.err); sfx("bad"); return; }
        sfx("good"); toast(`${r.planet.name} 적용! → Lv.${r.newLv}`); render();
      };
    });
    if ($("buyPackBtn")) $("buyPackBtn").onclick = () => {
      const r = J.buyEnhancePack(st);
      if (!r.ok) { toast(r.err); sfx("bad"); return; }
      sfx("good"); toast(`✨ 강화 완료: ${r.enhanced.join(", ")}`); render();
    };
  }

  function renderEnd() {
    const won = st.phase === "won";
    $("endEm").textContent = won ? "👑" : "🃏";
    $("endTitle").textContent = won ? "🎉 앤티 8 정복 완료! 조커 마스터!" : `앤티 ${st.ante}에서 도전을 마쳤어요`;
    $("endStats").textContent = `누적 점수 ${st.totalScore.toLocaleString()}점 · 최고 단일 핸드 ${st.bestHandScore.toLocaleString()}점`;
    $("endlessBtn").hidden = !won;
    recordRank(won);
    if (won) {
      sfx("win");
      try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
    } else {
      sfx("lose");
    }
  }

  // 액션 버튼
  function doPlaySelected() {
    const r = J.playSelected(st);
    if (!r.ok) { toast(r.err); sfx("bad"); return; }
    const p = r.result;
    $("lastLog").textContent = `${p.name}: ${p.chips} × ${p.mult} = ${p.total.toLocaleString()}점! (${p.steps.slice(1).join(" · ") || "기본 족보"})`;
    showScoreBurst(p);
    if (p.cleared || p.total >= 500) playBigChime(p.cleared);
    sfx(p.cleared ? "win" : p.total >= 500 ? "good" : "tap");
    render();
  }
  $("playHandBtn").onclick = doPlaySelected;
  function doDiscardSelected() {
    const r = J.discardSelected(st);
    if (!r.ok) { toast(r.err); sfx("bad"); return; }
    sfx("tap");
    render();
  }
  $("discardBtn").onclick = doDiscardSelected;
  $("sortBtn").onclick = () => {
    J.sortHand(st, st.sortBy === "rank" ? "suit" : "rank");
    sfx("tap");
    renderPlay();
  };
  $("clearSelBtn").onclick = () => {
    st.selectedIds = [];
    renderPlay();
  };
  $("rerollBtn").onclick = () => {
    const r = J.rerollShop(st);
    if (!r.ok) { toast(r.err); sfx("bad"); return; }
    sfx("tap");
    render();
  };
  $("nextBlindBtn").onclick = () => {
    J.nextBlind(st);
    sfx("good");
    render();
  };
  $("endlessBtn").onclick = () => {
    J.nextBlind(st);
    toast("🔥 무한 앤티 모드 돌입!");
    render();
  };
  $("newRunBtn").onclick = () => startRun(dailyMode);
  $("endRetryBtn").onclick = () => startRun(dailyMode);
  $("dailyBtn").onclick = () => {
    startRun(!dailyMode);
    toast(dailyMode ? "📅 오늘의 시드 런을 시작했어요!" : "🎲 자유 런으로 전환했어요.");
  };
  $("rankBtn").onclick = () => { if (window.GRank) GRank.open("joker"); };
  $("endRankBtn").onclick = () => { if (window.GRank) GRank.open("joker"); };

  $("handsInfoBtn").onclick = () => {
    $("handsTableBody").innerHTML = Object.values(J.HAND_DEFS).map(d => {
      const hs = J.handStats(st, d.id);
      return `<div class="jk-hand-row"><b>${esc(d.name)} <small style="color:#38bdf8">Lv.${hs.lv}</small></b><span><b style="color:#60a5fa">${hs.chips}</b> × <b style="color:#fb7185">${hs.mult}</b></span></div>`;
    }).join("");
    $("handsModal").hidden = false;
  };
  $("handsCloseBtn").onclick = () => { $("handsModal").hidden = true; };
  $("handsModal").onclick = e => { if (e.target === $("handsModal")) $("handsModal").hidden = true; };

  function openDeckModal() {
    const d = J.getDeckSummary(st);
    if (!d) return;
    const ranksDesc = [14,13,12,11,10,9,8,7,6,5,4,3,2];
    $("deckModalBody").innerHTML = `
      <div style="font-size:13px;color:#cbd5e1">드로우 더미 <b style="color:#fde047">${d.drawTotal}장</b> · 현재 손패 ${d.handTotal}장 · 전체 덱 ${d.fullTotal}장 (✨ 강화 카드 ${d.deckEnhanced}장)</div>
      <div class="jk-deck-suits">
        <div class="jk-suit-pill">♠ ${d.bySuit.S}</div>
        <div class="jk-suit-pill red">♥ ${d.bySuit.H}</div>
        <div class="jk-suit-pill red">♦ ${d.bySuit.D}</div>
        <div class="jk-suit-pill">♣ ${d.bySuit.C}</div>
      </div>
      <div style="font-size:12px;color:#94a3b8;font-weight:700">남은 숫자별 장수 (플러시·스트레이트 계산용)</div>
      <div class="jk-deck-ranks">
        ${ranksDesc.map(r => `<div class="jk-rank-cell${d.byRank[r] === 0 ? " zero" : ""}"><span>${J.RANK_LABEL[r]}</span><b>${d.byRank[r]}</b></div>`).join("")}
      </div>`;
    $("deckModal").hidden = false;
  }
  if ($("deckInfoBtn")) $("deckInfoBtn").onclick = openDeckModal;
  if ($("deckCloseBtn")) $("deckCloseBtn").onclick = () => { $("deckModal").hidden = true; };
  if ($("deckModal")) $("deckModal").onclick = e => { if (e.target === $("deckModal")) $("deckModal").hidden = true; };

  // 키보드 단축키 (Enter/Space 제출 · D 버리기 · S 정렬 · Esc 닫기)
  window.addEventListener("keydown", ev => {
    if (ev.key === "Escape") {
      $("handsModal").hidden = true;
      if ($("deckModal")) $("deckModal").hidden = true;
      return;
    }
    if (!st || st.phase !== "play") return;
    if (document.querySelector(".tut-ov, .rk-ov, .overlay:not([hidden])")) return;
    if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((ev.key === "Enter" || ev.key === " ") && st.selectedIds.length > 0 && !(document.activeElement && document.activeElement.tagName === "BUTTON")) {
      ev.preventDefault();
      doPlaySelected();
    } else if (ev.key === "d" || ev.key === "D") {
      if (st.selectedIds.length > 0 && st.discardsLeft > 0) doDiscardSelected();
    } else if (ev.key === "s" || ev.key === "S") {
      J.sortHand(st, st.sortBy === "rank" ? "suit" : "rank");
      sfx("tap");
      renderPlay();
    }
  });

  $("rulesBtn").onclick = () => {
    if (window.Tutorial && Tutorial.open) Tutorial.open({ id: "joker", title: "🃏 베니 조커 홀덤 1분 규칙", autoplay: false, steps: TUTORIAL_STEPS });
    else if (window.Cozy && Cozy.howto) Cozy.howto("joker", "베니 조커 홀덤 하는 법", TUTORIAL_STEPS.map(x => `<b>${x.title}</b> — ${x.body}`), { force: true });
  };
  function syncBgm() {
    if (!window.BennyBgm) return;
    $("bgmBtn").textContent = BennyBgm.on ? "🎵" : "🔇";
    $("bgmBtn").setAttribute("aria-pressed", String(BennyBgm.on));
  }
  $("bgmBtn").onclick = () => {
    if (!window.BennyBgm) return;
    BennyBgm.toggle();
    if (BennyBgm.on) BennyBgm.start("lounge");
    syncBgm();
  };
  syncBgm();

  startRun(false);
  window.__joker = { get st() { return st; }, startRun, render };
})();
