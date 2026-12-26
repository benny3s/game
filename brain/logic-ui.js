/* 베니 두뇌 랩 — 정통 논리 퍼즐 2종 UI (💡 라이트업 / 아카리 · 🌉 다리 잇기 / 하시) */
(() => {
  'use strict';
  const L = window.BrainLogic;
  if (!L) return;
  const $ = id => document.getElementById(id);
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const toast = m => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, 2200); } catch (e) {} };

  let ov = null, kind = 'lightup', st = null, selIsland = null, timer = 0, sec = 0, solvedFlag = false;

  function injectCss() {
    if (document.getElementById('brLogCss')) return;
    const s = document.createElement('style');
    s.id = 'brLogCss';
    s.textContent = `
      .bl-ov{position:fixed;inset:0;z-index:45;background:radial-gradient(120% 90% at 50% 0%,#14233b,#0a111f);color:#f1f5f9;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px calc(env(safe-area-inset-bottom,0px) + 12px);gap:10px;overflow:auto}
      .bl-ov[hidden]{display:none!important}
      .bl-bar{max-width:620px;width:100%;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .bl-stage{max-width:520px;width:100%;margin:0 auto;display:grid;gap:10px;justify-items:center}
      .bl-info{width:100%;padding:9px 12px;border-radius:11px;background:rgba(15,23,42,.85);border:1px solid rgba(148,163,184,.24);font-size:13px;color:#cbd5e1;text-align:center}
      /* 라이트업 그리드 */
      .lu-grid{display:grid;gap:3px;padding:8px;border-radius:14px;background:#0b1322;border:1.5px solid rgba(56,189,248,.35);width:min(400px,calc(100vw - 28px));aspect-ratio:1/1}
      .lu-cell{border:0;border-radius:7px;font:800 clamp(16px,4vw,22px)/1 inherit;display:grid;place-items:center;cursor:pointer;transition:background .12s,transform .08s}
      .lu-cell.empty{background:#1e293b;color:#94a3b8}
      .lu-cell.lit{background:linear-gradient(145deg,#fef08a,#fde047);color:#713f12;box-shadow:inset 0 0 10px rgba(250,204,21,.6)}
      .lu-cell.clash{background:#ef4444!important;color:#fff!important}
      .lu-cell.wall{background:#020617;color:#94a3b8;cursor:default;border:1px solid rgba(148,163,184,.25)}
      .lu-cell.wall.ok{color:#4ade80;border-color:#22c55e}
      .lu-cell.wall.over{color:#f87171;border-color:#ef4444}
      /* 하시(다리 잇기) 보드 */
      .hs-wrap{position:relative;width:min(410px,calc(100vw - 28px));aspect-ratio:1/1;border-radius:14px;background:radial-gradient(circle at 50% 45%,#0f2942,#081525);border:1.5px solid rgba(56,189,248,.38);overflow:hidden}
      .hs-svg{position:absolute;inset:0;width:100%;height:100%}
      .hs-isl{position:absolute;transform:translate(-50%,-50%);width:42px;height:42px;border-radius:50%;border:2.5px solid #93c5fd;background:#1e293b;color:#fff;font:800 18px/1 inherit;display:grid;place-items:center;cursor:pointer;z-index:2;transition:transform .12s,background .14s,border-color .14s}
      .hs-isl.sel{transform:translate(-50%,-50%) scale(1.16);border-color:#fde047;box-shadow:0 0 16px rgba(253,224,71,.7);background:#1d4ed8}
      .hs-isl.ok{background:#059669;border-color:#6ee7b7;color:#fff}
      .hs-isl.over{background:#dc2626;border-color:#fca5a5}
      .bl-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
    `;
    document.head.appendChild(s);
  }

  function startTimer() {
    clearInterval(timer); sec = 0;
    const upd = () => { const el = $('blTime'); if (el) el.textContent = `⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
    upd();
    timer = setInterval(() => { if (!solvedFlag) { sec++; upd(); } }, 1000);
  }

  function onSolved(title) {
    solvedFlag = true;
    sfx('win');
    try { if (window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
    $('blInfo').innerHTML = `🎉 <b>${title} 클리어!</b> (${Math.floor(sec / 60)}분 ${sec % 60}초)`;
    if (window.GRank && GRank.result) {
      try { GRank.result('brain', { mode: 'ai', tier: kind, res: 'w', score: Math.max(10, 100 - Math.floor(sec / 3)) }); } catch (e) {}
    }
  }

  function newPuzzle(k = kind) {
    kind = k; solvedFlag = false; selIsland = null;
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    if (kind === 'lightup') {
      st = L.createLightUp(7, seed);
      $('blTitle').textContent = '💡 라이트업 (아카리)';
      $('blInfo').textContent = '모든 흰 칸을 💡 전구로 밝히세요! 전구끼리 가로·세로로 마주 보면 안 되고, 검은 벽 숫자와 인접 전구 수가 같아야 해요.';
    } else {
      st = L.createHashi(7, 10, seed);
      $('blTitle').textContent = '🌉 다리 잇기 (하시)';
      $('blInfo').textContent = '두 섬을 차례로 눌러 다리를 이으세요(1줄→2줄→해제). 모든 섬이 숫자와 일치하고 하나로 연결되면 완성!';
    }
    startTimer();
    render();
  }

  function render() {
    const box = $('blBoard');
    if (kind === 'lightup') {
      const ev = L.evalLightUp(st);
      const N = st.size;
      let html = `<div class="lu-grid" style="grid-template-columns:repeat(${N},1fr)">`;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const g = st.grid[r][c], pv = st.player[r][c];
          if (g >= -1) {
            const ws = ev.wallState[r][c];
            html += `<button type="button" class="lu-cell wall ${ws}" disabled>${g >= 0 ? g : ''}</button>`;
          } else {
            const cls = ['lu-cell', ev.clash[r][c] ? 'clash' : ev.lit[r][c] ? 'lit' : 'empty'];
            const txt = pv === 1 ? '💡' : pv === 2 ? '×' : '';
            html += `<button type="button" class="${cls.join(' ')}" data-r="${r}" data-c="${c}">${txt}</button>`;
          }
        }
      }
      html += '</div>';
      box.innerHTML = html;
      box.querySelectorAll('.lu-cell[data-r]').forEach(b => {
        b.onclick = () => {
          if (solvedFlag) return;
          const r = +b.dataset.r, c = +b.dataset.c;
          st.player[r][c] = (st.player[r][c] + 1) % 3;
          sfx(st.player[r][c] === 1 ? 'good' : 'tap');
          render();
          if (L.evalLightUp(st).solved) onSolved('💡 라이트업');
        };
      });
    } else {
      const ev = L.evalHashi(st);
      const N = st.size;
      const pct = v => ((v + 0.5) / N) * 100;
      let lines = '';
      for (const [k, cnt] of Object.entries(st.bridges)) {
        if (!cnt) continue;
        const [u, v] = k.split('-').map(Number);
        const a = st.islands[u], b = st.islands[v];
        const x1 = pct(a.c), y1 = pct(a.r), x2 = pct(b.c), y2 = pct(b.r);
        if (cnt === 1) {
          lines += `<line x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/>`;
        } else {
          const horiz = a.r === b.r;
          const dx = horiz ? 0 : 1.1, dy = horiz ? 1.1 : 0;
          lines += `<line x1="${x1 - dx}%" y1="${y1 - dy}%" x2="${x2 - dx}%" y2="${y2 - dy}%" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>`;
          lines += `<line x1="${x1 + dx}%" y1="${y1 + dy}%" x2="${x2 + dx}%" y2="${y2 + dy}%" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>`;
        }
      }
      const isls = st.islands.map((isl, i) => `
        <button type="button" class="hs-isl ${ev.states[i]}${selIsland === i ? ' sel' : ''}" data-i="${i}" style="left:${pct(isl.c)}%;top:${pct(isl.r)}%" title="필요 ${isl.target} / 현재 ${ev.deg[i]}">
          ${isl.target}
        </button>`).join('');
      box.innerHTML = `<div class="hs-wrap"><svg class="hs-svg">${lines}</svg>${isls}</div>`;
      box.querySelectorAll('.hs-isl').forEach(b => {
        b.onclick = () => {
          if (solvedFlag) return;
          const i = +b.dataset.i;
          if (selIsland === null) { selIsland = i; sfx('tap'); render(); return; }
          if (selIsland === i) { selIsland = null; render(); return; }
          const r = L.toggleBridge(st, selIsland, i);
          if (!r.ok) { toast(r.err); sfx('bad'); selIsland = i; render(); return; }
          selIsland = null;
          sfx(r.count ? 'good' : 'tap');
          render();
          if (L.evalHashi(st).solved) onSolved('🌉 다리 잇기');
        };
      });
    }
  }

  function ensureOv() {
    if (ov) return;
    injectCss();
    ov = document.createElement('section');
    ov.className = 'bl-ov';
    ov.id = 'brainLogicView';
    ov.hidden = true;
    ov.innerHTML = `
      <div class="bl-bar">
        <button type="button" class="btn" id="blClose">‹ 두뇌 랩</button>
        <b id="blTitle" style="font-size:17px">💡 라이트업</b>
        <span class="pill" id="blTime">⏱ 0:00</span>
      </div>
      <div class="bl-stage">
        <div class="bl-info" id="blInfo"></div>
        <div id="blBoard"></div>
        <div class="bl-acts">
          <button type="button" class="btn" id="blHint">💡 힌트 1칸</button>
          <button type="button" class="btn" id="blReset">↺ 비우기</button>
          <button type="button" class="btn primary" id="blNew">🎲 새 퍼즐</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    $('blClose').onclick = () => { clearInterval(timer); ov.hidden = true; };
    $('blNew').onclick = () => newPuzzle(kind);
    $('blReset').onclick = () => {
      if (kind === 'lightup') st.player = Array.from({ length: st.size }, () => Array(st.size).fill(0));
      else { st.bridges = {}; selIsland = null; }
      solvedFlag = false; sfx('tap'); render();
    };
    $('blHint').onclick = () => {
      if (solvedFlag) return;
      if (kind === 'lightup') {
        const h = L.hintLightUp(st);
        if (!h) return;
        st.player[h.r][h.c] = h.action === 'place' ? 1 : 0;
        toast(h.msg); sfx('good'); render();
        if (L.evalLightUp(st).solved) onSolved('💡 라이트업');
      } else {
        const h = L.hintHashi(st);
        if (!h) return;
        const k = L.edgeKey(h.u, h.v);
        if (h.want === 0) delete st.bridges[k]; else st.bridges[k] = h.want;
        toast(`💡 섬 ${st.islands[h.u].target} ↔ 섬 ${st.islands[h.v].target} 다리를 ${h.want}줄로 맞췄어요!`);
        sfx('good'); render();
        if (L.evalHashi(st).solved) onSolved('🌉 다리 잇기');
      }
    };
  }

  function open(k) { ensureOv(); ov.hidden = false; newPuzzle(k); }
  if ($('openLightUpBtn')) $('openLightUpBtn').onclick = () => { sfx('tap'); open('lightup'); };
  if ($('openHashiBtn')) $('openHashiBtn').onclick = () => { sfx('tap'); open('hashi'); };
  window.BrainLogicUI = { open };
})();
