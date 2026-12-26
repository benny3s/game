/* 베니 네온 서바이버 — 60fps 캔버스 · 한손 가상 조이스틱 · 레벨업 3택 컨트롤러 */
(() => {
  "use strict";
  const SV = window.SurvivorCore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const toast = (m, ms = 2200) => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, ms); } catch (e) {} };

  const CW = 800, CH = 560;
  const TUTORIAL_STEPS = [
    { tag: "STEP 1 · 한 손 이동", title: "이동만 하세요! 무기는 자동 발사!", boardHtml: `<div style="font-size:36px;text-align:center">🕹️ WASD / 화면 드래그 → ⚡ 자동 사격</div>`, body: "PC는 WASD·방향키, 스마트폰은 화면 아무 곳이나 드래그해 한 손으로 이동합니다. 모든 무기는 자동으로 적을 추적해 발사돼요." },
    { tag: "STEP 2 · 3택 레벨업", title: "XP 보석 수집 → 6종 무기 빌드!", boardHtml: `<div style="font-size:34px;text-align:center">⚡ 🌀 💥 🌩️ 🚀 ❄️</div>`, body: "적을 쓰러뜨리고 떨어지는 보석을 먹으면 레벨업! 오비탈·충격파·번개·미사일·서리 오라를 조합해 무쌍 빌드를 만드세요." },
    { tag: "STEP 3 · 5분 생존", title: "보스 3연전 돌파 & 05:00 생존!", boardHtml: `<div style="font-size:36px;text-align:center">👑 1:30 · 3:00 · 4:30 → 🏆 승리!</div>`, body: "1:30 · 3:00 · 4:30마다 강력한 네온 보스가 등장해요. 5분(05:00)을 버티면 최종 승리!" },
  ];

  const canvas = $("arenaCanvas");
  const ctx = canvas.getContext("2d");

  let st = null;
  let dailyMode = false;
  let paused = false;
  let ranked = false;
  let lastTs = 0;
  let dmgFloats = [];
  let shakeMag = 0;
  let empFlash = 0;
  let actx = null;
  let lastShootSfx = 0;
  let lastXpSfx = 0;

  function playSynth(kind) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === "suspended") actx.resume();
      const now = actx.currentTime;
      const osc = actx.createOscillator();
      const g = actx.createGain();
      if (kind === "shoot") {
        if (now - lastShootSfx < 0.14) return;
        lastShootSfx = now;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(g); g.connect(actx.destination);
        osc.start(now); osc.stop(now + 0.07);
      } else if (kind === "xp") {
        if (now - lastXpSfx < 0.06) return;
        lastXpSfx = now;
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(1320, now + 0.07);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(g); g.connect(actx.destination);
        osc.start(now); osc.stop(now + 0.085);
      } else if (kind === "boom") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g); g.connect(actx.destination);
        osc.start(now); osc.stop(now + 0.25);
      }
    } catch (e) {}
  }

  const keys = { up: false, down: false, left: false, right: false };
  const joy = { active: false, id: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };

  function resetInputs() {
    keys.up = keys.down = keys.left = keys.right = false;
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    if (st) SV.setInput(st, 0, 0);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function renderWeaponsBar() {
    if (!st) return;
    $("weaponsBar").innerHTML = Object.entries(st.levels).map(([id, lv]) => {
      const u = SV.UPGRADES[id];
      return u ? `<span class="sv-wchip">${u.em} ${esc(u.name)} Lv.${lv}</span>` : "";
    }).join("");
  }

  function updateHud() {
    if (!st) return;
    const p = st.player;
    $("lvBadge").textContent = `Lv.${p.level}`;
    $("hpBadge").textContent = `❤️ ${Math.ceil(p.hp)} / ${p.maxHp}`;
    $("timerBadge").textContent = `${formatTime(st.time)} / 05:00`;
    $("killBadge").textContent = `💀 ${st.kills}`;
    $("scoreBadge").textContent = `⚡ ${st.score.toLocaleString()}`;
    $("xpFill").style.width = `${Math.min(100, (p.xp / Math.max(1, p.xpNext)) * 100)}%`;

    const boss = st.enemies.find(e => e.boss);
    if (boss) {
      $("bossBar").hidden = false;
      $("bossName").textContent = boss.name;
      $("bossFill").style.width = `${Math.max(0, (boss.hp / Math.max(1, boss.maxHp)) * 100)}%`;
    } else {
      $("bossBar").hidden = true;
    }
  }

  function showLevelUp() {
    resetInputs();
    $("levelTitle").textContent = `Lv.${st.player.level} 달성! 강화 1가지를 선택하세요 (1 · 2 · 3)`;
    $("choiceList").innerHTML = st.choices.map((c, i) => `
      <button type="button" class="sv-choice" data-idx="${i}">
        <span class="em">${c.em}</span>
        <div>
          <b>${esc(c.name)}</b>
          <div class="lv-tag">${c.curLv === 0 ? "NEW 획득!" : `Lv.${c.curLv} → Lv.${c.nextLv}`}</div>
          <small>${esc(c.desc)}</small>
        </div>
      </button>
    `).join("");
    $("choiceList").querySelectorAll("[data-idx]").forEach(b => {
      b.onclick = () => pickChoice(Number(b.dataset.idx));
    });
    $("levelModal").hidden = false;
    sfx("good");
  }

  function pickChoice(idx) {
    if (!st || st.phase !== "levelup") return;
    const r = SV.chooseUpgrade(st, idx);
    if (!r.ok) return;
    $("levelModal").hidden = true;
    sfx("tap");
    renderWeaponsBar();
    updateHud();
  }

  function showEnd(won) {
    resetInputs();
    $("endEm").textContent = won ? "🏆" : "💥";
    $("endTitle").textContent = won ? "🎉 5분 네온 생존 대성공!" : `생존 시간 ${formatTime(st.time)}`;
    $("endStats").textContent = `최종 점수 ${st.score.toLocaleString()}점 · 처치 ${st.kills}마리 · 도달 Lv.${st.player.level} · 보스 격파 ${st.bossesKilled}회`;
    $("endModal").hidden = false;
    sfx(won ? "win" : "lose");
    if (won) try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
    if (!ranked && window.GRank && GRank.result) {
      ranked = true;
      try { GRank.result("survivor", { mode: st.daily ? "daily" : "solo", res: won ? "w" : "l", score: st.score }); } catch (e) {}
    }
  }

  function startRun(isDaily = dailyMode) {
    dailyMode = !!isDaily;
    st = SV.createGame({ daily: dailyMode });
    paused = false;
    ranked = false;
    dmgFloats = [];
    shakeMag = 0;
    empFlash = 0;
    resetInputs();
    $("levelModal").hidden = true;
    $("pauseModal").hidden = true;
    $("endModal").hidden = true;
    $("dailyBtn").setAttribute("aria-pressed", String(dailyMode));
    $("pauseBtn").setAttribute("aria-pressed", "false");
    $("barSub").textContent = dailyMode ? `📅 오늘의 시드 (${st.seed}) · 5분 생존` : "5분 생존 도전 · WASD / 터치 조이스틱";
    renderWeaponsBar();
    updateHud();
    try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "solo", room: "" }); } catch (e) {}
  }

  function togglePause(force) {
    if (!st || st.phase !== "play") return;
    paused = typeof force === "boolean" ? force : !paused;
    $("pauseModal").hidden = !paused;
    $("pauseBtn").setAttribute("aria-pressed", String(paused));
    if (paused) resetInputs();
  }

  function render() {
    if (!st) return;
    const p = st.player;
    const camX = p.x - CW / 2;
    const camY = p.y - CH / 2;

    ctx.fillStyle = "#070b17";
    ctx.fillRect(0, 0, CW, CH);

    ctx.save();
    if (shakeMag > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    // 스크롤 네온 그리드
    const grid = 64;
    const offX = ((-camX % grid) + grid) % grid;
    const offY = ((-camY % grid) + grid) % grid;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.11)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offX; x < CW; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, CH); }
    for (let y = offY; y < CH; y += grid) { ctx.moveTo(0, y); ctx.lineTo(CW, y); }
    ctx.stroke();

    ctx.save();
    ctx.translate(-camX, -camY);

    // 서리 오라 링
    if (st.levels.frost) {
      const frR = 82 + st.levels.frost * 18;
      ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
      ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, frR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 필드 픽업 (🧲 메가 자석 · 🍗 나노 회복킷 · 💣 EMP 폭탄)
    for (const pk of st.pickups || []) {
      const spec = SV.PICKUPS[pk.kind] || { em: "⭐", color: "#fde047" };
      const pulse = 1 + Math.sin(st.time * 7 + pk.id) * 0.14;
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(spec.em, 0, 1);
      ctx.restore();
    }

    // XP 보석
    for (const g of st.gems) {
      ctx.fillStyle = g.big ? "#fde047" : "#22d3ee";
      const s = g.big ? 6 : 4;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - s);
      ctx.lineTo(g.x + s, g.y);
      ctx.lineTo(g.x, g.y + s);
      ctx.lineTo(g.x - s, g.y);
      ctx.closePath();
      ctx.fill();
    }

    // 시각 이펙트 (노바·폭발·번개·EMP)
    for (const f of st.fx) {
      const alpha = Math.max(0, f.life / f.maxLife);
      if (f.kind === "nova" || f.kind === "boom" || f.kind === "emp") {
        const curR = f.r * (1.1 - alpha * 0.45);
        ctx.strokeStyle = f.kind === "emp"
          ? `rgba(250,204,21,${alpha})`
          : (f.kind === "nova" ? `rgba(56,189,248,${alpha})` : `rgba(251,146,60,${alpha})`);
        ctx.lineWidth = f.kind === "emp" ? 8 : (f.kind === "nova" ? 5 : 4);
        ctx.beginPath();
        ctx.arc(f.x, f.y, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === "bolt") {
        ctx.strokeStyle = `rgba(253,224,71,${alpha})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(f.x1, f.y1);
        ctx.lineTo((f.x1 + f.x2) / 2 + 12, (f.y1 + f.y2) / 2);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
      }
    }

    // 적
    for (const e of st.enemies) {
      ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : (e.slow > 0 ? "#67e8f9" : e.color);
      ctx.beginPath();
      if (e.boss) {
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI * 2 * k) / 6 + st.time;
          const vx = e.x + Math.cos(a) * e.r;
          const vy = e.y + Math.sin(a) * e.r;
          if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
      } else if (e.kind === "dasher") {
        ctx.moveTo(e.x, e.y - e.r);
        ctx.lineTo(e.x + e.r, e.y);
        ctx.lineTo(e.x, e.y + e.r);
        ctx.lineTo(e.x - e.r, e.y);
        ctx.closePath();
      } else {
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      }
      ctx.fill();
      if (e.boss) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // 네온 오비탈 구체
    if (st.levels.orbit) {
      const cnt = 1 + st.levels.orbit;
      const orbR = 68 + st.levels.orbit * 8;
      for (let i = 0; i < cnt; i++) {
        const a = st.orbitAngle + (Math.PI * 2 * i) / cnt;
        const ox = p.x + Math.cos(a) * orbR;
        const oy = p.y + Math.sin(a) * orbR;
        ctx.fillStyle = "#c084fc";
        ctx.beginPath();
        ctx.arc(ox, oy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f5d0fe";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 투사체
    for (const b of st.bullets) {
      ctx.fillStyle = b.kind === "missile" ? "#fb923c" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 플레이어 기체 (네온 삼각/원형 코어 + 체력 바)
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#22d3ee";
    ctx.shadowColor = "#06b6d4";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.rotate(p.faceAng);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(p.r + 3, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 플레이어 아래 미니 HP 바
    const hpPct = Math.max(0, p.hp / Math.max(1, p.maxHp));
    ctx.fillStyle = "rgba(15,23,42,0.8)";
    ctx.fillRect(p.x - 18, p.y + 20, 36, 5);
    ctx.fillStyle = hpPct > 0.35 ? "#22c55e" : "#ef4444";
    ctx.fillRect(p.x - 18, p.y + 20, 36 * hpPct, 5);

    // 데미지 플로트
    ctx.font = "800 12px sans-serif";
    ctx.textAlign = "center";
    for (const df of dmgFloats) {
      ctx.globalAlpha = Math.max(0, df.life / df.maxLife);
      ctx.fillStyle = df.color;
      ctx.fillText(df.txt, df.x, df.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // world transform
    ctx.restore(); // screen shake

    // 화면 밖 보스 & 필드 픽업 방향 화살표 인디케이터
    const drawEdgeArrow = (wx, wy, color, icon) => {
      const sx = wx - camX, sy = wy - camY;
      if (sx > 18 && sx < CW - 18 && sy > 18 && sy < CH - 18) return;
      const ang = Math.atan2(sy - CH / 2, sx - CW / 2);
      const ax = Math.max(24, Math.min(CW - 24, CW / 2 + Math.cos(ang) * (CW / 2 - 26)));
      const ay = Math.max(24, Math.min(CH - 24, CH / 2 + Math.sin(ang) * (CH / 2 - 26)));
      ctx.save();
      ctx.translate(ax, ay);
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(icon, 0, 1);
      ctx.restore();
    };
    for (const e of st.enemies) if (e.boss) drawEdgeArrow(e.x, e.y, "#f43f5e", "👑");
    for (const pk of st.pickups || []) {
      const sp = SV.PICKUPS[pk.kind] || { em: "⭐", color: "#fde047" };
      drawEdgeArrow(pk.x, pk.y, sp.color, sp.em);
    }

    // EMP 화면 플래시
    if (empFlash > 0) {
      ctx.fillStyle = `rgba(250, 204, 21, ${empFlash * 0.35})`;
      ctx.fillRect(0, 0, CW, CH);
    }

    // 가상 터치 조이스틱 표시
    if (joy.active) {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(joy.ox, joy.oy, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
      ctx.beginPath();
      ctx.arc(joy.cx, joy.cy, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(ts) {
    requestAnimationFrame(tick);
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (!st) return;

    if (st.phase === "play" && !paused) {
      let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (joy.active && (Math.abs(joy.dx) > 0.05 || Math.abs(joy.dy) > 0.05)) {
        dx = joy.dx; dy = joy.dy;
      }
      SV.setInput(st, dx, dy);

      const evs = SV.step(st, dt);
      if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 28);
      if (empFlash > 0) empFlash = Math.max(0, empFlash - dt * 2.5);
      for (const ev of evs) {
        if (ev.type === "hit" && dmgFloats.length < 35) {
          dmgFloats.push({ x: ev.x, y: ev.y, txt: String(ev.dmg), color: "#fde047", life: 0.42, maxLife: 0.42 });
        } else if (ev.type === "shoot") {
          playSynth("shoot");
        } else if (ev.type === "xp") {
          playSynth("xp");
        } else if (ev.type === "nova") {
          shakeMag = Math.max(shakeMag, 6);
          playSynth("boom");
        } else if (ev.type === "hurt") {
          shakeMag = Math.max(shakeMag, 9);
        } else if (ev.type === "pickup") {
          const sp = SV.PICKUPS[ev.kind];
          if (sp) toast(`${sp.em} ${sp.name} 획득!`, 1800);
          if (ev.kind === "emp") { shakeMag = 14; empFlash = 1; playSynth("boom"); }
          else sfx("good");
        } else if (ev.type === "boss") {
          toast(`⚠️ 보스 출현! ${ev.name}`, 2800);
          shakeMag = 10;
          sfx("bad");
        } else if (ev.type === "bosskill") {
          toast(`👑 ${ev.name} 격파!! 체력 +35 회복 + 자석 드롭!`, 2600);
          shakeMag = 14;
          sfx("win");
        } else if (ev.type === "levelup") {
          showLevelUp();
        } else if (ev.type === "win") {
          showEnd(true);
        } else if (ev.type === "gameover") {
          showEnd(false);
        }
      }

      for (const df of dmgFloats) { df.y -= 28 * dt; df.life -= dt; }
      dmgFloats = dmgFloats.filter(df => df.life > 0);
      updateHud();
    }

    render();
  }

  // 포인터 기반 한손 가상 조이스틱
  function toCanvasXY(ev) {
    const rect = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - rect.left) / rect.width) * CW, y: ((ev.clientY - rect.top) / rect.height) * CH };
  }
  canvas.addEventListener("pointerdown", ev => {
    if (!st || st.phase !== "play" || paused) return;
    const pt = toCanvasXY(ev);
    joy.active = true; joy.id = ev.pointerId;
    joy.ox = pt.x; joy.oy = pt.y; joy.cx = pt.x; joy.cy = pt.y;
    joy.dx = 0; joy.dy = 0;
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
  });
  canvas.addEventListener("pointermove", ev => {
    if (!joy.active || ev.pointerId !== joy.id) return;
    const pt = toCanvasXY(ev);
    const maxR = 44;
    const dx = pt.x - joy.ox;
    const dy = pt.y - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      joy.cx = joy.ox + (dx / d) * maxR;
      joy.cy = joy.oy + (dy / d) * maxR;
      joy.dx = dx / d;
      joy.dy = dy / d;
    } else {
      joy.cx = pt.x; joy.cy = pt.y;
      joy.dx = dx / maxR; joy.dy = dy / maxR;
    }
  });
  const endJoy = ev => {
    if (!joy.active) return;
    if (ev && ev.pointerId != null && ev.pointerId !== joy.id) return;
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
  };
  canvas.addEventListener("pointerup", endJoy);
  canvas.addEventListener("pointercancel", endJoy);

  window.addEventListener("keydown", ev => {
    if (!st) return;
    if (st.phase === "levelup") {
      if (ev.key === "1") pickChoice(0);
      else if (ev.key === "2") pickChoice(1);
      else if (ev.key === "3") pickChoice(2);
      return;
    }
    if (ev.key === "Escape" || ev.key === "p" || ev.key === "P") { togglePause(); return; }
    if (ev.key === "ArrowUp" || ev.key === "w" || ev.key === "W") { keys.up = true; ev.preventDefault(); }
    else if (ev.key === "ArrowDown" || ev.key === "s" || ev.key === "S") { keys.down = true; ev.preventDefault(); }
    else if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") { keys.left = true; ev.preventDefault(); }
    else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") { keys.right = true; ev.preventDefault(); }
  });
  window.addEventListener("keyup", ev => {
    if (ev.key === "ArrowUp" || ev.key === "w" || ev.key === "W") keys.up = false;
    else if (ev.key === "ArrowDown" || ev.key === "s" || ev.key === "S") keys.down = false;
    else if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") keys.left = false;
    else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") keys.right = false;
  });
  window.addEventListener("blur", () => { resetInputs(); if (st && st.phase === "play") togglePause(true); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && st && st.phase === "play") togglePause(true); });

  $("pauseBtn").onclick = () => togglePause();
  $("resumeBtn").onclick = () => togglePause(false);
  $("pauseRestartBtn").onclick = () => startRun(dailyMode);
  $("retryBtn").onclick = () => startRun(dailyMode);
  $("dailyBtn").onclick = () => {
    startRun(!dailyMode);
    toast(dailyMode ? "📅 오늘의 서바이버 시드 시작!" : "🎲 자유 모드로 전환했어요.");
  };
  $("rankBtn").onclick = () => { if (window.GRank) GRank.open("survivor"); };
  $("endRankBtn").onclick = () => { if (window.GRank) GRank.open("survivor"); };
  $("rulesBtn").onclick = () => {
    if (st && st.phase === "play") togglePause(true);
    if (window.Tutorial && Tutorial.open) Tutorial.open({ id: "survivor", title: "⚔️ 베니 네온 서바이버 1분 규칙", autoplay: false, steps: TUTORIAL_STEPS });
    else if (window.Cozy && Cozy.howto) Cozy.howto("survivor", "베니 네온 서바이버 하는 법", TUTORIAL_STEPS.map(x => `<b>${x.title}</b> — ${x.body}`), { force: true });
  };
  function syncBgm() {
    if (!window.BennyBgm) return;
    $("bgmBtn").textContent = BennyBgm.on ? "🎵" : "🔇";
    $("bgmBtn").setAttribute("aria-pressed", String(BennyBgm.on));
  }
  $("bgmBtn").onclick = () => {
    if (!window.BennyBgm) return;
    BennyBgm.toggle();
    if (BennyBgm.on) BennyBgm.start("action");
    syncBgm();
  };
  syncBgm();

  startRun(false);
  requestAnimationFrame(tick);

  window.__survivor = { get st() { return st; }, startRun, pickChoice, togglePause };
})();
