/* 베니 홀 시티 — 2D 청사진 커스텀 맵 에디터 (로컬 저장 · 패턴 브러시 · JSON 공유 · 즉시 플레이) */
(function (root) {
  "use strict";
  const H = root.HoleCore;
  const STORAGE_KEY = "benny.hole.customMaps.v1";

  function loadMaps() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(arr) ? arr.filter(m => H.validateCustomMap(m).ok) : [];
    } catch (e) { return []; }
  }
  function saveMaps(arr) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(arr.slice(0, 20))); } catch (e) {}
  }

  function createEditor(modalEl, onPlayCustom, onMapsChanged, onClose) {
    const $ = sel => modalEl.querySelector(sel);
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    let curId = "";
    let themeId = "seoul";
    let brush = "single"; // single | v | ring | grid | cluster | erase
    let selectedType = "taxi";
    let props = [];
    let undoStack = [];
    let initialized = false;

    function buildDom() {
      if (initialized) return;
      initialized = true;
      modalEl.innerHTML = `
        <div class="hl-ed-card" role="dialog" aria-modal="true" aria-labelledby="hlEdTitle">
          <div class="hl-ed-hd">
            <h2 id="hlEdTitle">🎨 나만의 커스텀 맵 에디터</h2>
            <button type="button" class="iconbtn sm" id="hlEdClose" aria-label="닫기">✕</button>
          </div>
          <div class="hl-ed-top">
            <input type="text" id="hlEdName" maxlength="24" placeholder="맵 이름 (예: 강남역 테헤란로)" value="나만의 서울 맵">
            <select id="hlEdTheme" aria-label="바닥 테마">
              ${Object.values(H.THEMES).map(t => `<option value="${t.id}">${t.em} ${esc(t.name)}</option>`).join("")}
            </select>
            <select id="hlEdTime" aria-label="제한시간">
              <option value="90">⏱ 90초</option>
              <option value="120" selected>⏱ 120초</option>
              <option value="180">⏱ 180초</option>
            </select>
          </div>
          <div class="hl-ed-brushes" id="hlEdBrushes">
            <button type="button" data-b="single" aria-pressed="true">📍 1개</button>
            <button type="button" data-b="v" aria-pressed="false">📐 V자</button>
            <button type="button" data-b="ring" aria-pressed="false">⭕ 원형</button>
            <button type="button" data-b="grid" aria-pressed="false">⊞ 3×3</button>
            <button type="button" data-b="cluster" aria-pressed="false">✨ 군집</button>
            <button type="button" data-b="erase" aria-pressed="false">🧹 지우개</button>
            <button type="button" id="hlEdUndo">↩ 되돌리기</button>
            <button type="button" id="hlEdFill">🎲 랜덤</button>
            <button type="button" id="hlEdClear">🗑️ 비우기</button>
          </div>
          <div class="hl-ed-body">
            <div class="hl-ed-canvas-wrap">
              <canvas id="hlEdCanvas" width="420" height="420"></canvas>
              <div class="hl-ed-stat" id="hlEdStat">오브젝트 0 / 350</div>
            </div>
            <div class="hl-ed-side">
              <div class="hl-ed-pal-title">배치할 오브젝트 (T1~T5 · 기믹)</div>
              <div class="hl-ed-pal" id="hlEdPal"></div>
              <div class="hl-ed-json-row">
                <button type="button" class="btn ghost" id="hlEdExport">📋 JSON 복사</button>
                <button type="button" class="btn ghost" id="hlEdImport">📥 JSON 불러오기</button>
              </div>
            </div>
          </div>
          <div class="hl-ed-foot">
            <button type="button" class="btn" id="hlEdSave">💾 저장</button>
            <button type="button" class="btn primary" data-play="battle">⚔️ 대결로 플레이</button>
            <button type="button" class="btn primary" data-play="allin">🎯 올인홀 플레이</button>
            <button type="button" class="btn" data-play="katamari">👑 굴려라 플레이</button>
          </div>
        </div>
      `;

      const cv = $("#hlEdCanvas");
      const ctx = cv.getContext("2d");

      function pushUndo() {
        undoStack.push(props.map(p => Object.assign({}, p)));
        if (undoStack.length > 20) undoStack.shift();
      }

      function worldToCv(wx, wz) {
        return {
          x: ((wx + H.ARENA_HALF) / (H.ARENA_HALF * 2)) * cv.width,
          y: ((wz + H.ARENA_HALF) / (H.ARENA_HALF * 2)) * cv.height,
        };
      }
      function cvToWorld(cx, cy) {
        return {
          x: (cx / cv.width) * (H.ARENA_HALF * 2) - H.ARENA_HALF,
          z: (cy / cv.height) * (H.ARENA_HALF * 2) - H.ARENA_HALF,
        };
      }

      function draw() {
        const th = H.THEMES[themeId] || H.THEMES.seoul;
        ctx.fillStyle = th.ground;
        ctx.fillRect(0, 0, cv.width, cv.height);
        // 격자선
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 1;
        for (let i = 1; i < 12; i++) {
          const p = (cv.width / 12) * i;
          ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, cv.height); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(cv.width, p); ctx.stroke();
        }
        // 중앙 스폰 가이드
        ctx.strokeStyle = "rgba(56,189,248,0.65)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(cv.width / 2, cv.height / 2, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        for (const p of props) {
          const spec = H.PROP_TYPES[p.type];
          if (!spec) continue;
          const pt = worldToCv(p.x, p.z);
          const pr = Math.max(5.5, (spec.r / H.ARENA_HALF) * (cv.width / 2));
          ctx.fillStyle = spec.color;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (pr >= 8) {
            ctx.font = `${Math.min(18, Math.round(pr * 1.2))}px sans-serif`;
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(spec.em, pt.x, pt.y + 1);
          }
        }
        const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        for (const p of props) { const sp = H.PROP_TYPES[p.type]; if (sp) counts[sp.tier]++; }
        $("#hlEdStat").textContent = `오브젝트 ${props.length} / ${H.MAX_CUSTOM_PROPS} · T1:${counts[1]} T2:${counts[2]} T3:${counts[3]} T4:${counts[4]} T5:${counts[5]}`;
      }

      function renderPalette() {
        const pal = H.paletteForEditor(themeId);
        if (!pal.some(x => x.id === selectedType)) selectedType = pal[0].id;
        $("#hlEdPal").innerHTML = pal.map(p => `
          <button type="button" class="hl-ed-pitem${p.id === selectedType ? " sel" : ""}" data-pid="${p.id}" title="${esc(p.name)}">
            <span>${p.em}</span>
            <small>${esc(p.name)}</small>
            <em>${p.gimmick ? "기믹" : `T${p.tier}`}</em>
          </button>
        `).join("");
        $("#hlEdPal").querySelectorAll("[data-pid]").forEach(btn => {
          btn.onclick = () => {
            selectedType = btn.dataset.pid;
            brush = brush === "erase" ? "single" : brush;
            syncBrushBtns();
            renderPalette();
          };
        });
      }

      function syncBrushBtns() {
        modalEl.querySelectorAll("[data-b]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.b === brush)));
      }

      function applyBrush(wx, wz) {
        if (brush === "erase") {
          props = props.filter(p => Math.hypot(p.x - wx, p.z - wz) > 4.2);
          draw();
          return;
        }
        const spec = H.PROP_TYPES[selectedType];
        if (!spec) return;
        const step = Math.max(2.6, spec.r * 2.5);
        const pts = [];
        if (brush === "single") pts.push([wx, wz]);
        else if (brush === "v") {
          for (let i = -3; i <= 3; i++) pts.push([wx + i * step * 0.9, wz + Math.abs(i) * step * 0.85]);
        } else if (brush === "ring") {
          const rad = Math.max(5.5, step * 1.9);
          for (let i = 0; i < 8; i++) {
            const a = (Math.PI * 2 * i) / 8;
            pts.push([wx + Math.cos(a) * rad, wz + Math.sin(a) * rad]);
          }
        } else if (brush === "grid") {
          for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) pts.push([wx + gx * step, wz + gz * step]);
        } else if (brush === "cluster") {
          for (let i = 0; i < 6; i++) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.random() * step * 1.5;
            pts.push([wx + Math.cos(a) * d, wz + Math.sin(a) * d]);
          }
        }
        for (const [px, pz] of pts) {
          if (props.length >= H.MAX_CUSTOM_PROPS) break;
          const cx = Math.max(-H.PLAY_BOUND, Math.min(H.PLAY_BOUND, px));
          const cz = Math.max(-H.PLAY_BOUND, Math.min(H.PLAY_BOUND, pz));
          props.push({ type: selectedType, x: Math.round(cx * 100) / 100, z: Math.round(cz * 100) / 100 });
        }
        draw();
      }

      let painting = false;
      cv.addEventListener("pointerdown", e => {
        pushUndo();
        painting = true;
        const rect = cv.getBoundingClientRect();
        const pt = cvToWorld(((e.clientX - rect.left) / rect.width) * cv.width, ((e.clientY - rect.top) / rect.height) * cv.height);
        applyBrush(pt.x, pt.z);
      });
      cv.addEventListener("pointermove", e => {
        if (!painting || (brush !== "erase" && brush !== "single")) return;
        const rect = cv.getBoundingClientRect();
        const pt = cvToWorld(((e.clientX - rect.left) / rect.width) * cv.width, ((e.clientY - rect.top) / rect.height) * cv.height);
        if (brush === "single" && props.some(p => Math.hypot(p.x - pt.x, p.z - pt.z) < 2.2)) return;
        applyBrush(pt.x, pt.z);
      });
      window.addEventListener("pointerup", () => { painting = false; });

      modalEl.querySelectorAll("[data-b]").forEach(b => {
        b.onclick = () => { brush = b.dataset.b; syncBrushBtns(); };
      });
      $("#hlEdUndo").onclick = () => { if (undoStack.length) { props = undoStack.pop(); draw(); } };
      $("#hlEdClear").onclick = () => { pushUndo(); props = []; draw(); };
      $("#hlEdFill").onclick = () => {
        pushUndo();
        const gen = H.generateMap(themeId, Date.now() & 0xffff, "allin");
        props = gen.props.map(p => ({ type: p.type, x: p.x, z: p.z }));
        draw();
      };
      $("#hlEdTheme").onchange = e => {
        themeId = e.target.value;
        renderPalette();
        draw();
      };
      $("#hlEdClose").onclick = () => { modalEl.hidden = true; if (onClose) onClose(); };
      modalEl.addEventListener("click", e => { if (e.target === modalEl) { modalEl.hidden = true; if (onClose) onClose(); } });

      function buildCurrentRaw() {
        return {
          id: curId || `cm_${Date.now()}`,
          name: $("#hlEdName").value.trim() || "나만의 커스텀 맵",
          themeId,
          timeLimit: Number($("#hlEdTime").value) || 120,
          props: props.slice(),
        };
      }

      function saveCurrent() {
        const v = H.validateCustomMap(buildCurrentRaw());
        if (!v.ok) {
          if (root.Cozy && Cozy.toast) Cozy.toast(v.error, 2200);
          return null;
        }
        curId = v.map.id;
        const list = loadMaps().filter(m => m.id !== v.map.id);
        list.unshift({
          id: v.map.id, name: v.map.name, themeId: v.map.themeId, timeLimit: v.map.timeLimit,
          props: v.map.props.map(p => ({ type: p.type, x: p.x, z: p.z })),
        });
        saveMaps(list);
        if (onMapsChanged) onMapsChanged(list);
        if (root.Cozy && Cozy.toast) Cozy.toast(`💾 '${v.map.name}' 저장 완료! (${v.map.props.length}개 오브젝트)`, 2200);
        return v.map;
      }

      $("#hlEdSave").onclick = saveCurrent;
      modalEl.querySelectorAll("[data-play]").forEach(btn => {
        btn.onclick = () => {
          const map = saveCurrent();
          if (!map) return;
          modalEl.hidden = true;
          if (onPlayCustom) onPlayCustom(map, btn.dataset.play);
        };
      });

      $("#hlEdExport").onclick = async () => {
        const map = buildCurrentRaw();
        const json = H.serializeCustomMap(map);
        if (!json) { if (root.Cozy && Cozy.toast) Cozy.toast("최소 6개 이상 배치해야 내보낼 수 있어요!"); return; }
        try {
          await navigator.clipboard.writeText(json);
          if (root.Cozy && Cozy.toast) Cozy.toast("📋 맵 JSON을 클립보드에 복사했어요!");
        } catch (e) {
          window.prompt("아래 맵 JSON을 복사해 주세요:", json);
        }
      };

      $("#hlEdImport").onclick = () => {
        const raw = window.prompt("불러올 맵 JSON을 붙여넣어 주세요:");
        if (!raw) return;
        const r = H.parseCustomMapJson(raw);
        if (!r.ok) { if (root.Cozy && Cozy.toast) Cozy.toast(r.error); return; }
        pushUndo();
        curId = r.map.id;
        themeId = r.map.themeId;
        $("#hlEdName").value = r.map.name;
        $("#hlEdTheme").value = r.map.themeId;
        $("#hlEdTime").value = String(r.map.timeLimit);
        props = r.map.props.map(p => ({ type: p.type, x: p.x, z: p.z }));
        renderPalette();
        draw();
        if (root.Cozy && Cozy.toast) Cozy.toast(`📥 '${r.map.name}' 불러오기 완료!`);
      };

      // API 메서드를 모달 인스턴스에 저장
      modalEl._openMap = existing => {
        undoStack = [];
        if (existing) {
          curId = existing.id;
          themeId = H.THEMES[existing.themeId] ? existing.themeId : "seoul";
          $("#hlEdName").value = existing.name || "커스텀 맵";
          $("#hlEdTheme").value = themeId;
          $("#hlEdTime").value = String(existing.timeLimit || 120);
          props = (existing.props || []).map(p => ({ type: p.type, x: p.x, z: p.z }));
        } else {
          curId = "";
          themeId = "seoul";
          $("#hlEdName").value = "나만의 서울 맵";
          $("#hlEdTheme").value = "seoul";
          $("#hlEdTime").value = "120";
          const gen = H.generateMap("seoul", Date.now() & 0xffff, "allin");
          props = gen.props.slice(0, 120).map(p => ({ type: p.type, x: p.x, z: p.z }));
        }
        renderPalette();
        draw();
        modalEl.hidden = false;
      };
    }

    return {
      open(existingMap = null) {
        buildDom();
        modalEl._openMap(existingMap);
      },
      listSaved: loadMaps,
      deleteMap(id) {
        const next = loadMaps().filter(m => m.id !== id);
        saveMaps(next);
        if (onMapsChanged) onMapsChanged(next);
        return next;
      },
    };
  }

  root.HoleEditor = { createEditor, loadMaps, saveMaps };
})(typeof window !== "undefined" ? window : globalThis);
