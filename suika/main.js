/* 베니 냥합치기 — 60fps 고양이 일러스트 캔버스 · Web Audio 음계 팝 · 일일 시드 */
(() => {
  "use strict";
  const S = window.SuikaCore;
  const $ = id => document.getElementById(id);
  const toast = m => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, 2000); } catch (e) {} };

  const BEST_KEY = "benny.suika.best.v1";
  const BEST_DAILY_KEY = "benny.suika.daily.v1";

  const TUTORIAL_STEPS = [
    { tag: "STEP 1 · 톡! 합체", title: "같은 고양이끼리 만나면 진화!", boardHtml: `<div style="font-size:38px;text-align:center">🐾 + 🐾 → 🐭 → 🐣 → 🐱</div>`, body: "원하는 위치에 터치(클릭)해서 고양이를 떨어뜨려요. 같은 단계 고양이 둘이 만나면 한 단계 더 큰 고양이로 진화합니다!" },
    { tag: "STEP 2 · 연쇄 콤보", title: "연달아 합체하면 콤보 보너스 폭발!", boardHtml: `<div style="font-size:36px;text-align:center">🦁 → 🐯 → 👑 대왕 냥!</div>`, body: "연달아 합체하면 콤보 배수가 올라가요. 11단계 👑 대왕 냥을 만들고, 두 마리를 더 합치면 초거대 보너스!" },
    { tag: "STEP 3 · 위기 탈출", title: "빨간 점선 주의 & 📦 흔들기 찬스", boardHtml: `<div style="font-size:36px;text-align:center">📦 흔들기 (판당 2회) · 📅 오늘의 시드</div>`, body: "고양이가 상단 점선 위로 2초 넘게 넘치면 게임 오버! 막힐 땐 '📦 흔들기'로 합체 각을 노려 보세요." },
  ];

  // Web Audio 경쾌한 마림바 음계 합체 SFX (콤보/티어 따라 음정 상승)
  let actx = null;
  let sndOn = true;
  function playPop(tier, combo) {
    if (!sndOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === "suspended") actx.resume();
      const now = actx.currentTime;
      const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0, 1046.5];
      const base = scale[Math.min(scale.length - 1, Math.max(0, tier))] * (1 + Math.min(0.45, (combo - 1) * 0.08));
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(base * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(actx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } catch (e) {}
  }
  function playDrop() {
    if (!sndOn) return;
    try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play("tap"); } catch (e) {}
  }

  // Safari 호환 둥근 사각형 헬퍼
  function drawRoundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  let st = null;
  let dailyMode = false;
  let particles = [];
  let rings = [];
  let floats = [];
  let shakeTime = 0;
  let rafId = 0;
  let lastTs = 0;
  let ranked = false;
  let keys = { left: false, right: false };
  let nextBumpTimer = 0;
  function bumpNextPreview() {
    const el = $("nextPreview");
    if (!el) return;
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
    clearTimeout(nextBumpTimer);
    nextBumpTimer = setTimeout(() => el.classList.remove("bump"), 220);
  }

  function loadBest(isDaily) {
    try {
      if (isDaily) {
        const raw = JSON.parse(localStorage.getItem(BEST_DAILY_KEY) || "{}");
        return raw.seed === S.todaySeed() ? (Number(raw.score) || 0) : 0;
      }
      return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch (e) { return 0; }
  }
  function saveBest(isDaily, score) {
    try {
      if (isDaily) {
        if (score > loadBest(true)) localStorage.setItem(BEST_DAILY_KEY, JSON.stringify({ seed: S.todaySeed(), score }));
      } else if (score > loadBest(false)) {
        localStorage.setItem(BEST_KEY, String(score));
      }
    } catch (e) {}
  }

  function renderEvoList() {
    const maxT = st ? st.maxTier : 0;
    $("evoList").innerHTML = S.TIERS.map(t =>
      `<span class="sk-evo-chip${t.tier <= maxT ? " unlocked" : ""}">${t.em} ${t.name}</span>`
    ).join("");
  }

  function updateHud() {
    if (!st) return;
    $("scoreVal").textContent = String(st.score);
    const best = Math.max(st.score, loadBest(st.daily));
    $("bestVal").textContent = String(best);
    const nt = S.TIERS[st.nextTier];
    $("nextPreview").textContent = nt.em;
    $("nextPreview").title = nt.name;
    $("nudgeCnt").textContent = String(st.nudgesLeft);
    $("nudgeBtn").disabled = st.nudgesLeft <= 0 || st.over;
    $("modeSub").textContent = st.daily ? `📅 오늘의 시드 (${st.seed}) · 공정 대결` : "자유 모드 · 11단계 진화";
    renderEvoList();
  }

  function startNewGame(isDaily = dailyMode) {
    dailyMode = !!isDaily;
    st = S.createGame({ daily: dailyMode });
    particles = [];
    rings = [];
    floats = [];
    shakeTime = 0;
    ranked = false;
    keys.left = false;
    keys.right = false;
    $("overOverlay").hidden = true;
    $("modeDailyBtn").setAttribute("aria-pressed", String(dailyMode));
    updateHud();
    try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "solo", room: "" }); } catch (e) {}
  }

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 35, r: 3 + Math.random() * 4, color, life: 0.55, maxLife: 0.55 });
    }
  }

  function drawCatOrb(ctx, x, y, r, tierIdx, ang = 0, pop = 0, vy = 0) {
    const t = S.TIERS[tierIdx];
    const scale = 1 + Math.sin(pop * Math.PI) * 0.16;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(scale, scale);

    // 고양이 귀 (티어 2 이상)
    if (tierIdx >= 2) {
      ctx.fillStyle = t.ear;
      ctx.strokeStyle = t.stroke;
      ctx.lineWidth = Math.max(1.8, r * 0.05);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.7, -r * 0.48);
        ctx.lineTo(side * r * 0.9, -r * 1.06);
        ctx.lineTo(side * r * 0.24, -r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 분홍 속귀
        ctx.fillStyle = "rgba(251, 113, 133, 0.42)";
        ctx.beginPath();
        ctx.moveTo(side * r * 0.65, -r * 0.56);
        ctx.lineTo(side * r * 0.8, -r * 0.92);
        ctx.lineTo(side * r * 0.36, -r * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = t.ear;
      }
    }

    // 메인 구슬 + 광택 그라데이션
    const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.36, r * 0.08, 0, 0, r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, t.fill);
    grad.addColorStop(1, t.ear);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.055);
    ctx.strokeStyle = t.stroke;
    ctx.stroke();

    // 이마 줄무늬 (치즈/고등어/호랑이 등 중상위 티어)
    if (tierIdx >= 4 && tierIdx <= 9) {
      ctx.strokeStyle = t.stroke;
      ctx.lineWidth = Math.max(1.6, r * 0.045);
      ctx.lineCap = "round";
      for (const ox of [-0.18, 0, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(ox * r, -r * 0.88);
        ctx.lineTo(ox * r * 0.85, -r * 0.62);
        ctx.stroke();
      }
    }

    // 볼터치
    ctx.fillStyle = "rgba(244, 63, 94, 0.28)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.44, r * 0.14, r * 0.16, r * 0.095, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.44, r * 0.14, r * 0.16, r * 0.095, 0, 0, Math.PI * 2);
    ctx.fill();

    // 표정 (티어 0 발바닥만 미니 발바닥 패턴, 티어 1~10은 OS 무관 일관된 벡터 고양이 얼굴!)
    if (tierIdx === 0) {
      ctx.fillStyle = t.stroke;
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      for (const [px, py] of [[-0.3, -0.22], [0, -0.34], [0.3, -0.22]]) {
        ctx.beginPath();
        ctx.arc(px * r, py * r, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const happy = pop > 0.22;
      const surprised = vy > 210 && !happy;
      ctx.strokeStyle = "#3b1f0d";
      ctx.fillStyle = "#3b1f0d";
      ctx.lineWidth = Math.max(1.8, r * 0.065);
      ctx.lineCap = "round";

      // 눈
      for (const side of [-1, 1]) {
        const ex = side * r * 0.28;
        const ey = -r * 0.08;
        if (happy) {
          ctx.beginPath();
          ctx.arc(ex, ey + r * 0.04, r * 0.13, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else {
          const er = surprised ? r * 0.13 : r * 0.11;
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ex - er * 0.32, ey - er * 0.32, er * 0.38, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#3b1f0d";
        }
      }

      // 분홍 코
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.moveTo(0, r * 0.09);
      ctx.lineTo(-r * 0.09, r * 0.01);
      ctx.lineTo(r * 0.09, r * 0.01);
      ctx.closePath();
      ctx.fill();

      // 입 ('w' 웃는 입 or 깜짝 'o' 입)
      if (surprised) {
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = "#3b1f0d";
        ctx.lineWidth = Math.max(1.5, r * 0.055);
        ctx.beginPath();
        ctx.arc(-r * 0.1, r * 0.15, r * 0.1, 0.1 * Math.PI, 0.92 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.1, r * 0.15, r * 0.1, 0.08 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }

      // 수염 (티어 3 이상)
      if (tierIdx >= 3) {
        ctx.strokeStyle = "rgba(69, 39, 16, 0.55)";
        ctx.lineWidth = Math.max(1.2, r * 0.032);
        for (const side of [-1, 1]) {
          for (const dy of [-0.03, 0.11]) {
            ctx.beginPath();
            ctx.moveTo(side * r * 0.45, r * dy);
            ctx.lineTo(side * r * 0.78, r * (dy + 0.04));
            ctx.stroke();
          }
        }
      }

      // 중대형 구슬 하단 작은 티어 번호 배지
      if (r >= 32) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.beginPath();
        ctx.arc(0, r * 0.62, Math.max(8, r * 0.17), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#452710";
        ctx.font = `900 ${Math.max(10, Math.round(r * 0.21))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(tierIdx + 1), 0, r * 0.63);
      }
    }

    // 대왕 냥(티어 10) 황금 왕관 + 반짝이 링
    if (tierIdx === 10) {
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.82);
      ctx.lineTo(-r * 0.32, -r * 1.24);
      ctx.lineTo(-r * 0.12, -r * 1.0);
      ctx.lineTo(0, -r * 1.32);
      ctx.lineTo(r * 0.12, -r * 1.0);
      ctx.lineTo(r * 0.32, -r * 1.24);
      ctx.lineTo(r * 0.38, -r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  const canvas = $("gameCanvas");
  const ctx = canvas.getContext("2d");

  function render() {
    if (!st) return;
    ctx.save();
    ctx.clearRect(0, 0, S.W, S.H);

    // 상자 흔들림 연출
    if (shakeTime > 0) {
      const mag = shakeTime * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 배경 웜 크림 + 바닥 나무 선반 느낌
    ctx.fillStyle = "#fff9ee";
    ctx.fillRect(0, 0, S.W, S.H);

    // 은은한 세로 줄무늬 벽지
    ctx.fillStyle = "rgba(230, 207, 168, 0.18)";
    for (let x = 0; x < S.W; x += 38) ctx.fillRect(x, 0, 19, S.H);

    // 위험선 (점선 + 초과 시 빨간 경고 바)
    const dangerRatio = Math.min(1, st.dangerTimer / S.DANGER_LIMIT);
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = dangerRatio > 0.1 ? 3 : 2;
    ctx.strokeStyle = dangerRatio > 0.1
      ? `rgba(239, 68, 68, ${0.55 + Math.sin(st.time * 16) * 0.35})`
      : "rgba(180, 123, 71, 0.42)";
    ctx.beginPath();
    ctx.moveTo(6, S.DANGER_Y);
    ctx.lineTo(S.W - 6, S.DANGER_Y);
    ctx.stroke();
    ctx.restore();

    if (dangerRatio > 0.08) {
      ctx.fillStyle = "rgba(239, 68, 68, 0.16)";
      ctx.fillRect(0, 0, S.W, S.DANGER_Y);
      drawRoundRect(ctx, S.W / 2 - 74, 8, 148, 14, 7);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fill();
      drawRoundRect(ctx, S.W / 2 - 72, 10, 144 * (1 - dangerRatio), 10, 5);
      ctx.fillStyle = "#ef4444";
      ctx.fill();
      const leftSec = Math.max(0, S.DANGER_LIMIT - st.dangerTimer);
      ctx.fillStyle = "#b91c1c";
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`⚠️ 넘침 주의! ${leftSec.toFixed(1)}초`, S.W / 2, 36);
    }

    // 드롭 가이드 라인 + 현재 대기 냥이
    if (!st.over && st.cooldown <= 0) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = "rgba(180, 123, 71, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(st.aimX, S.DROP_Y + S.TIERS[st.curTier].r);
      ctx.lineTo(st.aimX, S.H - 4);
      ctx.stroke();
      ctx.restore();
      drawCatOrb(ctx, st.aimX, S.DROP_Y, S.TIERS[st.curTier].r, st.curTier, 0, 0);
    }

    // 모든 물리 바디 렌더
    for (const b of st.bodies) {
      drawCatOrb(ctx, b.x, b.y, b.r, b.tier, b.ang, b.pop, b.vy);
    }

    // 합체 충격파 링
    for (const rg of rings) {
      const k = 1 - rg.life / rg.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.78);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1.5, 5 * (1 - k));
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r0 + k * rg.grow, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 파티클
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 플로팅 점수 & 콤보 텍스트
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `900 ${f.big ? 19 : 15}px sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#fff";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function handleGameOver() {
    saveBest(st.daily, st.score);
    updateHud();
    $("overScore").textContent = String(st.score);
    const topT = S.TIERS[st.maxTier] || S.TIERS[0];
    $("overMeta").textContent = `최고 진화: ${topT.em} ${topT.name} · 총 합체 ${st.merges}회`;
    $("overOverlay").hidden = false;
    try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play("lose"); } catch (e) {}
    if (!ranked && window.GRank && GRank.result) {
      ranked = true;
      try { GRank.result("suika", { mode: st.daily ? "daily" : "solo", res: st.score >= 800 ? "w" : "l", score: st.score }); } catch (e) {}
    }
  }

  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.033, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (!st) return;

    if (!st.over) {
      if (keys.left) S.setAimX(st, st.aimX - 280 * dt);
      if (keys.right) S.setAimX(st, st.aimX + 280 * dt);
    }
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    const events = S.step(st, dt);
    if (events.length) {
      let hudDirty = false;
      for (const ev of events) {
        if (ev.type === "merge" || ev.type === "superpop") {
          hudDirty = true;
          const t = S.TIERS[ev.tier];
          spawnBurst(ev.x, ev.y, t.stroke, ev.type === "superpop" ? 28 : 14);
          rings.push({ x: ev.x, y: ev.y, r0: t.r * 0.75, grow: t.r * 0.95 + 22, color: ev.combo >= 2 ? "#f43f5e" : t.stroke, life: 0.38, maxLife: 0.38 });
          if (ev.combo >= 2 || ev.king) {
            rings.push({ x: ev.x, y: ev.y, r0: t.r * 0.5, grow: t.r * 1.45 + 34, color: "#facc15", life: 0.48, maxLife: 0.48 });
          }
          const label = ev.combo >= 2 ? `+${ev.pts} 🔥${ev.combo}연쇄!` : `+${ev.pts}`;
          floats.push({ x: ev.x, y: ev.y - 10, text: label, color: ev.combo >= 2 ? "#dc2626" : "#d97706", big: ev.combo >= 2 || ev.king, life: 0.95, maxLife: 0.95 });
          playPop(ev.tier, ev.combo);
          if (ev.king || ev.type === "superpop") {
            toast(ev.type === "superpop" ? "👑 대왕 냥 초합체!! +400 보너스!" : "👑 대왕 냥 탄생!! 축하해요!");
            try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
          }
          saveBest(st.daily, st.score);
        } else if (ev.type === "gameover") {
          handleGameOver();
        }
      }
      if (hudDirty) updateHud();
    }

    // 파티클·링·플로팅 업데이트
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.life -= dt; }
    particles = particles.filter(p => p.life > 0);
    for (const rg of rings) rg.life -= dt;
    rings = rings.filter(rg => rg.life > 0);
    for (const f of floats) { f.y -= 42 * dt; f.life -= dt; }
    floats = floats.filter(f => f.life > 0);

    render();
  }

  // 포인터(마우스 + 터치) 조작
  function clientToBoardX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * S.W;
  }
  let pointerDown = false;
  canvas.addEventListener("pointerdown", ev => {
    if (!st || st.over) return;
    pointerDown = true;
    S.setAimX(st, clientToBoardX(ev.clientX));
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
  });
  canvas.addEventListener("pointermove", ev => {
    if (!st || st.over) return;
    if (pointerDown || ev.pointerType === "mouse") S.setAimX(st, clientToBoardX(ev.clientX));
  });
  canvas.addEventListener("pointerup", ev => {
    if (!pointerDown || !st || st.over) return;
    pointerDown = false;
    S.setAimX(st, clientToBoardX(ev.clientX));
    const r = S.drop(st);
    if (r.ok) { playDrop(); bumpNextPreview(); updateHud(); }
  });
  canvas.addEventListener("pointercancel", () => { pointerDown = false; });

  window.addEventListener("keydown", ev => {
    if (!st || st.over) return;
    if (document.querySelector(".tut-ov, .rk-ov, .overlay:not([hidden]), .cozy-ov")) return;
    if (document.activeElement && /BUTTON|INPUT|TEXTAREA|A/.test(document.activeElement.tagName) && (ev.key === " " || ev.key === "Enter")) return;
    if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") { keys.left = true; ev.preventDefault(); }
    else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") { keys.right = true; ev.preventDefault(); }
    else if (ev.key === " " || ev.key === "ArrowDown" || ev.key === "Enter") {
      ev.preventDefault();
      const r = S.drop(st);
      if (r.ok) { playDrop(); bumpNextPreview(); updateHud(); }
    }
  });
  window.addEventListener("keyup", ev => {
    if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") keys.left = false;
    if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") keys.right = false;
  });
  window.addEventListener("blur", () => { keys.left = false; keys.right = false; pointerDown = false; });

  // 버튼 바인딩
  $("modeDailyBtn").onclick = () => {
    startNewGame(!dailyMode);
    toast(dailyMode ? "📅 오늘의 시드 모드 시작! 모두 같은 순서로 나와요." : "🎲 자유 모드로 전환했어요.");
  };
  let nudgeDir = 1;
  $("nudgeBtn").onclick = () => {
    if (!st) return;
    const r = S.nudgeBox(st, nudgeDir);
    nudgeDir = -nudgeDir;
    if (r.ok) {
      shakeTime = 0.28;
      playDrop();
      updateHud();
    } else {
      toast("흔들기 찬스를 모두 사용했거나 상자가 비어 있어요!");
    }
  };
  $("restartBtn").onclick = () => startNewGame(dailyMode);
  $("retryBtn").onclick = () => startNewGame(dailyMode);
  $("rankBtn").onclick = () => { if (window.GRank) GRank.open("suika"); };
  $("overRankBtn").onclick = () => { if (window.GRank) GRank.open("suika"); };
  $("rulesBtn").onclick = () => {
    if (window.Tutorial && Tutorial.open) Tutorial.open({ id: "suika", title: "🐱 베니 냥합치기 1분 규칙", autoplay: false, steps: TUTORIAL_STEPS });
    else if (window.Cozy && Cozy.howto) Cozy.howto("suika", "베니 냥합치기 하는 법", TUTORIAL_STEPS.map(x => `<b>${x.title}</b> — ${x.body}`), { force: true });
  };
  $("sndBtn").onclick = () => {
    sndOn = !sndOn;
    $("sndBtn").textContent = sndOn ? "🔊" : "🔇";
    $("sndBtn").setAttribute("aria-pressed", String(sndOn));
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

  startNewGame(false);
  rafId = requestAnimationFrame(tick);

  window.__suika = { get st() { return st; }, startNewGame, drop: x => { const r = S.drop(st, x); if (r.ok) updateHud(); return r; } };
})();
