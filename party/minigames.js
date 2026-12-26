/* 베니 아일랜드 파티 — 6종 내장 15초 미니게임 아레나 모듈 */
(function (root) {
  "use strict";

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function runMinigame(container, mg, onDone) {
    let finished = false;
    let cleanupFns = [];
    const finish = score => {
      if (finished) return;
      finished = true;
      for (const f of cleanupFns) { try { f(); } catch (e) {} }
      cleanupFns = [];
      onDone(Math.max(0, Math.min(1000, Math.round(score))));
    };

    const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };

    // 1. ⚡ 번개 반응속도 대결
    if (mg.id === "reaction") {
      container.innerHTML = `<div class="mg-box">
        <p class="mg-sub">신호가 <b>초록색</b>으로 바뀌는 순간 번개처럼 누르세요!</p>
        <button type="button" class="mg-react-pad wait" id="mgReactBtn">🔴 기다리세요…</button>
        <div class="mg-meta" id="mgReactMsg">성급하게 누르면 감점이에요!</div>
      </div>`;
      const btn = container.querySelector("#mgReactBtn");
      let readyAt = 0;
      const delay = 1400 + Math.random() * 1900;
      const t = setTimeout(() => {
        if (finished) return;
        readyAt = performance.now();
        btn.className = "mg-react-pad go";
        btn.textContent = "🟢 지금 눌러요!!";
        sfx("good");
      }, delay);
      cleanupFns.push(() => clearTimeout(t));
      btn.onclick = () => {
        if (!readyAt) {
          sfx("bad");
          finish(120);
          return;
        }
        const ms = Math.round(performance.now() - readyAt);
        sfx("win");
        const sc = Math.max(150, 1000 - Math.max(0, ms - 170) * 2.1);
        finish(sc);
      };
      return () => finish(200);
    }

    // 2. 🍎 별코인 폭포 받기 (12초 캔버스 미니게임)
    if (mg.id === "coindrop") {
      container.innerHTML = `<div class="mg-box">
        <div class="mg-top-row"><b id="mgCdTimer">⏱ 12.0s</b><b id="mgCdScore">🪙 0점</b></div>
        <canvas id="mgCdCanvas" width="360" height="240" class="mg-canvas"></canvas>
        <div class="mg-meta">좌/우 드래그 또는 ← → 키로 별코인을 받고 💣 폭탄은 피하세요!</div>
      </div>`;
      const cv = container.querySelector("#mgCdCanvas");
      const ctx = cv.getContext("2d");
      let px = 180, score = 0, left = 12.0, spawnT = 0;
      const items = [];
      const keys = { l: false, r: false };
      let dragging = false;

      const onKeyD = e => { if (e.key === "ArrowLeft" || e.key === "a") keys.l = true; if (e.key === "ArrowRight" || e.key === "d") keys.r = true; };
      const onKeyU = e => { if (e.key === "ArrowLeft" || e.key === "a") keys.l = false; if (e.key === "ArrowRight" || e.key === "d") keys.r = false; };
      window.addEventListener("keydown", onKeyD);
      window.addEventListener("keyup", onKeyU);
      const setX = cx => { const r = cv.getBoundingClientRect(); px = Math.max(24, Math.min(336, ((cx - r.left) / r.width) * 360)); };
      cv.addEventListener("pointerdown", e => { dragging = true; setX(e.clientX); });
      cv.addEventListener("pointermove", e => { if (dragging || e.pointerType === "mouse") setX(e.clientX); });
      cv.addEventListener("pointerup", () => { dragging = false; });

      let last = performance.now(), raf = 0;
      const loop = now => {
        if (finished) return;
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        left -= dt;
        if (left <= 0) { finish(Math.min(1000, score)); return; }
        if (keys.l) px = Math.max(24, px - 270 * dt);
        if (keys.r) px = Math.min(336, px + 270 * dt);
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 0.34;
          const u = Math.random();
          items.push({ x: 24 + Math.random() * 312, y: -12, vy: 135 + Math.random() * 95, kind: u < 0.22 ? "bomb" : u < 0.42 ? "star" : "coin" });
        }
        ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, 360, 240);
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y += it.vy * dt;
          if (Math.abs(it.x - px) < 28 && it.y > 192 && it.y < 228) {
            if (it.kind === "bomb") { score = Math.max(0, score - 120); sfx("bad"); }
            else if (it.kind === "star") { score += 160; sfx("good"); }
            else { score += 75; sfx("tap"); }
            items.splice(i, 1); continue;
          }
          if (it.y > 255) { items.splice(i, 1); continue; }
          ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(it.kind === "bomb" ? "💣" : it.kind === "star" ? "⭐" : "🪙", it.x, it.y);
        }
        // 바구니
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(px - 26, 206, 52, 18);
        ctx.fillStyle = "#fff"; ctx.font = "16px sans-serif"; ctx.fillText("🐱", px, 198);
        container.querySelector("#mgCdTimer").textContent = `⏱ ${left.toFixed(1)}s`;
        container.querySelector("#mgCdScore").textContent = `🪙 ${score}점`;
      };
      raf = requestAnimationFrame(loop);
      cleanupFns.push(() => { cancelAnimationFrame(raf); window.removeEventListener("keydown", onKeyD); window.removeEventListener("keyup", onKeyU); });
      return () => finish(score);
    }

    // 3. 🧠 순간 기억력 플래시
    if (mg.id === "memory") {
      const seq = Array.from({ length: 5 }, () => Math.floor(Math.random() * 4));
      const colors = ["#ef4444", "#3b82f6", "#22c55e", "#eab308"];
      const labels = ["🔴", "🔵", "🟢", "🟡"];
      container.innerHTML = `<div class="mg-box">
        <div class="mg-meta" id="mgMemMsg">👀 반짝이는 5개 순서를 잘 기억하세요!</div>
        <div class="mg-mem-grid">
          ${[0,1,2,3].map(i => `<button type="button" class="mg-mem-btn" data-mi="${i}" style="--mc:${colors[i]}" disabled>${labels[i]}</button>`).join("")}
        </div>
      </div>`;
      const btns = [...container.querySelectorAll(".mg-mem-btn")];
      let step = 0, inputIdx = 0, startAt = 0;
      const playNext = () => {
        if (finished) return;
        if (step >= seq.length) {
          container.querySelector("#mgMemMsg").textContent = "👆 이제 순서대로 5번 눌러 주세요!";
          btns.forEach(b => { b.disabled = false; });
          startAt = performance.now();
          return;
        }
        const b = btns[seq[step]];
        b.classList.add("lit"); sfx("tap");
        const t1 = setTimeout(() => {
          b.classList.remove("lit");
          step++;
          const t2 = setTimeout(playNext, 200);
          cleanupFns.push(() => clearTimeout(t2));
        }, 430);
        cleanupFns.push(() => clearTimeout(t1));
      };
      const t0 = setTimeout(playNext, 500);
      cleanupFns.push(() => clearTimeout(t0));
      btns.forEach(b => {
        b.onclick = () => {
          const i = Number(b.dataset.mi);
          b.classList.add("lit");
          setTimeout(() => b.classList.remove("lit"), 150);
          if (i !== seq[inputIdx]) {
            sfx("bad");
            finish(inputIdx * 160);
            return;
          }
          sfx("good");
          inputIdx++;
          if (inputIdx >= seq.length) {
            const elapsed = (performance.now() - startAt) / 1000;
            finish(Math.max(550, 1000 - Math.round(elapsed * 45)));
          }
        };
      });
      return () => finish(inputIdx * 150);
    }

    // 4. 🎯 황금 타이밍 스톱 (3라운드)
    if (mg.id === "timing") {
      container.innerHTML = `<div class="mg-box">
        <div class="mg-top-row"><b id="mgTmRnd">라운드 1 / 3</b><b id="mgTmScore">0점</b></div>
        <div class="mg-bar-wrap"><div class="mg-gold-zone"></div><div class="mg-needle" id="mgNeedle"></div></div>
        <button type="button" class="btn primary big" id="mgStopBtn">🎯 지금 스톱!</button>
      </div>`;
      let pos = 0, dir = 1, rnd = 1, total = 0, last = performance.now(), raf = 0;
      const loop = now => {
        if (finished) return;
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const spd = 1.15 + rnd * 0.35;
        pos += dir * spd * dt;
        if (pos >= 1) { pos = 1; dir = -1; }
        if (pos <= 0) { pos = 0; dir = 1; }
        container.querySelector("#mgNeedle").style.left = `${(pos * 100).toFixed(1)}%`;
      };
      raf = requestAnimationFrame(loop);
      cleanupFns.push(() => cancelAnimationFrame(raf));
      container.querySelector("#mgStopBtn").onclick = () => {
        const diff = Math.abs(pos - 0.5);
        const pts = Math.max(0, Math.round((1 - diff * 2.2) * 340));
        total += pts;
        sfx(pts >= 240 ? "good" : "tap");
        if (rnd >= 3) { finish(Math.min(1000, total)); return; }
        rnd++;
        container.querySelector("#mgTmRnd").textContent = `라운드 ${rnd} / 3`;
        container.querySelector("#mgTmScore").textContent = `${total}점`;
      };
      return () => finish(total);
    }

    // 5. 🔢 초스피드 암산 레이스 (5문제)
    if (mg.id === "math") {
      let qIdx = 0, correct = 0;
      const startAt = performance.now();
      const renderQ = () => {
        const a = 4 + Math.floor(Math.random() * 14);
        const b = 3 + Math.floor(Math.random() * 12);
        const isAdd = Math.random() < 0.6;
        const ans = isAdd ? a + b : Math.abs(a - b);
        const expr = isAdd ? `${a} + ${b}` : `${Math.max(a, b)} - ${Math.min(a, b)}`;
        const opts = new Set([ans]);
        while (opts.size < 4) opts.add(Math.max(0, ans + Math.floor(Math.random() * 9) - 4));
        const list = [...opts].sort(() => Math.random() - 0.5);
        container.innerHTML = `<div class="mg-box">
          <div class="mg-top-row"><b>문제 ${qIdx + 1} / 5</b><b>정답 ${correct}개</b></div>
          <div class="mg-math-q">${esc(expr)} = ?</div>
          <div class="mg-math-opts">${list.map(v => `<button type="button" class="btn" data-mv="${v}">${v}</button>`).join("")}</div>
        </div>`;
        container.querySelectorAll("[data-mv]").forEach(btn => {
          btn.onclick = () => {
            if (Number(btn.dataset.mv) === ans) { correct++; sfx("good"); } else sfx("bad");
            qIdx++;
            if (qIdx >= 5) {
              const sec = (performance.now() - startAt) / 1000;
              finish(Math.max(100, correct * 190 - Math.round(sec * 12)));
            } else renderQ();
          };
        });
      };
      renderQ();
      return () => finish(correct * 150);
    }

    // 6. 💣 폭탄 퓨즈 치킨게임
    {
      container.innerHTML = `<div class="mg-box">
        <p class="mg-sub">게이지가 <b>100% 폭발하기 직전</b>에 멈추세요! 높을수록 고득점!</p>
        <div class="mg-fuse-val" id="mgFuseVal">0%</div>
        <div class="mg-bar-wrap"><div class="mg-fuse-fill" id="mgFuseFill"></div></div>
        <button type="button" class="btn primary big" id="mgFuseBtn">✋ 여기서 스톱!</button>
      </div>`;
      let pct = 0, last = performance.now(), raf = 0;
      const spd = 28 + Math.random() * 14;
      const loop = now => {
        if (finished) return;
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        pct += (spd + pct * 0.45) * dt;
        if (pct >= 100) {
          container.querySelector("#mgFuseVal").textContent = "💥 펑!!";
          sfx("bad");
          finish(60);
          return;
        }
        container.querySelector("#mgFuseVal").textContent = `${Math.floor(pct)}%`;
        container.querySelector("#mgFuseFill").style.width = `${pct.toFixed(1)}%`;
      };
      raf = requestAnimationFrame(loop);
      cleanupFns.push(() => cancelAnimationFrame(raf));
      container.querySelector("#mgFuseBtn").onclick = () => {
        sfx("win");
        finish(Math.round(pct * 10));
      };
      return () => finish(Math.round(pct * 8));
    }
  }

  root.PartyMinigames = { runMinigame };
})(typeof window !== "undefined" ? window : globalThis);
