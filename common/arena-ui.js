/* 게임 공통 '친구랑' 화면 — 방 만들기 · 코드나 초대 링크로 들어가기 · 열린 방 목록 · 대기실(참가자·설정·시작)
   common/arena.js(연결) + common/me.js(사이트 공통 이름) 위에서 동작. 색·글꼴은 게임의 CSS 변수를 따름
   (--card --ink --soft --accent --line --round --text, 없으면 기본값)
   쓰는 법:
     ArenaUI.open({
       game: "volley", title: "냥냥 배구", max: 2, min: 2,
       settings: { defaults: { pts: 11 }, label: cfg => cfg.pts + "점", render(el, cfg, canEdit, update) { … update({ pts: 15 }) … } },
       describe(count, cfg) { return count >= 3 ? "3명이면 고스톱" : "2명이면 맞고"; },   // (선택) 지금 인원이면 어떻게 되는지 한 줄
       coach: true,      // (선택) 대기실에 'AI 선생님 (모두에게 보이기)' 켜기 — 방장만 바꿈, cfg.coach(true/false, 기본 false)
       onStart(ctx) {},  // 경기 시작: ctx = { net, role: "host"|"guest", code, cfg, players, uid } — 실제 인원은 ctx.players 로
       onLobby(ctx) {},  // 방장이 모두를 대기실로 되돌림 (게임 화면 정리)
       onLeave(why) {},  // 방을 나감 (메뉴로)
     });
   · 인원은 미리 정하지 않음: 방장이 방을 열면 최대(max) 인원까지 들어오고, min 명 이상이면 방장이 아무 때나 시작
     describe 가 { text, ok: false } 를 돌려주면 시작 버튼을 잠금 (예: 이 설정은 4명이어야 해요)
   · 방 만들기는 관리자·허용된 기기만. 권한이 없으면 Gate.requestHost() 창(기기 허용 / 방 링크 받기)을 띄움
     ArenaUI.toLobby()  — 방장: 판이 끝난 뒤 모두 대기실로 · ArenaUI.leave() · ArenaUI.net (지금 연결)
   · 방 제목·비밀번호(선택): 방 만들기 아래 '🔐 제목·비밀번호' 를 펴서 적음 (안 적으면 '{방장}의 방' · 누구나). 대기실에서 방장이 고칠 수 있음
     비밀번호 방은 목록·코드로 들어갈 때(구경 포함) 물음 — 초대 링크(&rk=토큰)로 오면 안 물음, 한 번 통과하면 이 탭은 다시 안 물음
     (게임 쪽은 그대로: net.players · watch 는 같음, net.meta.title · net.meta.lock 으로 제목·🔒를 알 수 있음) */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 자체 오프라인 ISO/IEC 18004 QR SVG 생성기 (V1~V10, Byte 모드, ECC M — 외부 서버 불필요)
  function makeQrMatrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text || "")));
    const V = [
      null,
      [16, 10, 1, 16, 0, 0, []],
      [28, 16, 1, 28, 0, 0, [6, 18]],
      [44, 26, 1, 44, 0, 0, [6, 22]],
      [64, 18, 2, 32, 0, 0, [6, 26]],
      [86, 24, 2, 43, 0, 0, [6, 30]],
      [108, 16, 4, 27, 0, 0, [6, 34]],
      [124, 18, 4, 31, 0, 0, [6, 22, 38]],
      [154, 22, 2, 38, 2, 39, [6, 24, 42]],
      [182, 22, 3, 36, 2, 37, [6, 26, 46]],
      [216, 26, 4, 43, 1, 44, [6, 28, 50]],
    ];
    let ver = 0;
    for (let v = 1; v < V.length; v++) {
      if ((4 + (v >= 10 ? 16 : 8)) + bytes.length * 8 <= V[v][0] * 8) { ver = v; break; }
    }
    if (!ver) return null;
    const [totData, ecLen, b1, d1, b2, d2, aligns] = V[ver], size = ver * 4 + 17;
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
    const rsGen = n => { let g = [1]; for (let i = 0; i < n; i++) { const nx = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { nx[j] ^= g[j]; nx[j + 1] ^= mul(g[j], EXP[i]); } g = nx; } return g; };
    const rsRem = (data, n) => { const gen = rsGen(n), rem = new Array(n).fill(0); for (const b of data) { const f = b ^ rem.shift(); rem.push(0); if (f) for (let i = 0; i < n; i++) rem[i] ^= mul(gen[i + 1], f); } return rem; };
    const bits = [], push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(4, 4); push(bytes.length, ver >= 10 ? 16 : 8);
    for (const b of bytes) push(b, 8);
    push(0, Math.min(4, totData * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const dcw = [];
    for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; dcw.push(v); }
    for (let p = 0; dcw.length < totData; p++) dcw.push(p & 1 ? 0x11 : 0xec);
    const dBlocks = [], eBlocks = []; let off = 0;
    for (let i = 0; i < b1; i++) { const blk = dcw.slice(off, off + d1); off += d1; dBlocks.push(blk); eBlocks.push(rsRem(blk, ecLen)); }
    for (let i = 0; i < b2; i++) { const blk = dcw.slice(off, off + d2); off += d2; dBlocks.push(blk); eBlocks.push(rsRem(blk, ecLen)); }
    const cw = [], maxD = Math.max(d1, d2);
    for (let i = 0; i < maxD; i++) for (const blk of dBlocks) if (i < blk.length) cw.push(blk[i]);
    for (let i = 0; i < ecLen; i++) for (const blk of eBlocks) cw.push(blk[i]);
    const mat = Array.from({ length: size }, () => new Uint8Array(size)), fn = Array.from({ length: size }, () => new Uint8Array(size));
    const setFn = (r, c, v) => { if (r >= 0 && c >= 0 && r < size && c < size) { mat[r][c] = v ? 1 : 0; fn[r][c] = 1; } };
    const finder = (r0, c0) => { for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) { const a = Math.max(Math.abs(dr - 3), Math.abs(dc - 3)); setFn(r0 + dr, c0 + dc, a !== 2 && a !== 4); } };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { setFn(6, i, (i & 1) === 0); setFn(i, 6, (i & 1) === 0); }
    for (const r of aligns) for (const c of aligns) {
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setFn(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
    for (let i = 0; i <= 8; i++) if (i !== 6) { setFn(8, i, 0); setFn(i, 8, 0); }
    for (let i = 0; i < 8; i++) { setFn(8, size - 1 - i, 0); setFn(size - 1 - i, 8, 0); }
    setFn(size - 8, 8, 1);
    if (ver >= 7) {
      let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const vb = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) { const bit = (vb >>> i) & 1, a = Math.floor(i / 3), b = size - 11 + (i % 3); setFn(a, b, bit); setFn(b, a, bit); }
    }
    let bi = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const up = (((right + 1) & 2) === 0);
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let k = 0; k < 2; k++) {
          const c = right - k; if (fn[r][c]) continue;
          mat[r][c] = bi < cw.length * 8 ? (cw[bi >>> 3] >>> (7 - (bi & 7))) & 1 : 0; bi++;
        }
      }
    }
    const masks = [
      (r, c) => (r + c) % 2 === 0, (r, c) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];
    const drawFmt = (m, k) => {
      const data = k; let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const fb = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) m[8][i] = (fb >>> (14 - i)) & 1;
      m[8][7] = (fb >>> 8) & 1; m[8][8] = (fb >>> 7) & 1; m[7][8] = (fb >>> 6) & 1;
      for (let i = 9; i < 15; i++) m[14 - i][8] = (fb >>> (14 - i)) & 1;
      for (let i = 0; i < 8; i++) m[8][size - 1 - i] = (fb >>> i) & 1;
      for (let i = 0; i < 7; i++) m[size - 7 + i][8] = (fb >>> (14 - i)) & 1;
      m[size - 8][8] = 1;
    };
    const pen = m => {
      let s = 0, dk = 0;
      for (let r = 0; r < size; r++) {
        let rr = 1, rc = 1;
        for (let c = 0; c < size; c++) {
          dk += m[r][c];
          if (c) {
            if (m[r][c] === m[r][c - 1]) rr++; else { if (rr >= 5) s += rr - 2; rr = 1; }
            if (m[c][r] === m[c - 1][r]) rc++; else { if (rc >= 5) s += rc - 2; rc = 1; }
          }
          if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) s += 3;
        }
        if (rr >= 5) s += rr - 2; if (rc >= 5) s += rc - 2;
      }
      return s + Math.floor(Math.abs(dk * 100 / (size * size) - 50) / 5) * 10;
    };
    let best = null, bestS = Infinity;
    for (let k = 0; k < 8; k++) {
      const m = mat.map((row, r) => row.map((v, c) => (!fn[r][c] && masks[k](r, c) ? v ^ 1 : v)));
      drawFmt(m, k);
      const sc = pen(m); if (sc < bestS) { bestS = sc; best = m; }
    }
    return best;
  }
  function qrSvg(url, label) {
    const m = makeQrMatrix(url);
    if (!m) return "";
    const n = m.length, pad = 3, tot = n + pad * 2;
    let d = "";
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!m[r][c]) { c++; continue; }
        let e = c; while (e < n && m[r][e]) e++;
        d += `M${c + pad} ${r + pad}h${e - c}v1h-${e - c}z`;
        c = e;
      }
    }
    return `<svg class="arn-qrsvg" role="img" aria-label="${esc(label || "방 초대 QR 코드")}" viewBox="0 0 ${tot} ${tot}" shape-rendering="crispEdges"><rect width="${tot}" height="${tot}" fill="#ffffff"/><path fill="#0f172a" d="${d}"/></svg>`;
  }
  const css = `
.arn-ov{position:fixed;inset:0;z-index:60;background:rgba(4,9,16,.76);backdrop-filter:blur(8px);display:grid;place-items:center;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px calc(env(safe-area-inset-bottom,0px) + 12px);-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.arn-box{position:relative;background:var(--card,#142030);border:1.5px solid var(--card-border,rgba(255,255,255,.15));color:var(--ink,#f1f5f9);border-radius:22px;padding:22px 18px 18px;width:min(440px,100%);max-height:100%;overflow:auto;display:grid;gap:14px;box-shadow:0 24px 60px rgba(0,0,0,.65);font:15px/1.5 var(--text,system-ui,"Malgun Gothic",sans-serif)}
.arn-box h2{margin:0;font:800 22px/1.2 var(--round,inherit);color:#fde68a;padding-right:40px}
.arn-box p{margin:0}
.arn-soft{color:var(--soft,#94a3b8);font-size:13.5px}
.arn-x{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:var(--ink,#f1f5f9);font-size:16px;cursor:pointer}
.arn-btn{font:700 15px/1 var(--round,inherit);border:1px solid rgba(255,255,255,.15);border-radius:12px;padding:13px 16px;cursor:pointer;background:rgba(255,255,255,.08);color:var(--ink,#f1f5f9);transition:transform .08s,background .15s}
.arn-btn:hover:not(:disabled){background:rgba(255,255,255,.14)}
.arn-btn:active{transform:translateY(1px)}
.arn-btn:disabled{opacity:.42;cursor:default}
.arn-btn.pri{background:linear-gradient(135deg,var(--accent,#10b981),var(--accent-d,#047857));border-color:rgba(255,255,255,.22);color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.35)}
.arn-btn.tv{background:linear-gradient(135deg,#0284c7,#4f46e5);border-color:rgba(186,230,253,.35);color:#fff;box-shadow:0 4px 14px rgba(2,132,199,.28)}
.arn-btn.tv:hover:not(:disabled){background:linear-gradient(135deg,#0ea5e9,#6366f1)}
.arn-btn.tvsm{background:rgba(56,189,248,.16);border-color:rgba(125,211,252,.42);color:#bae6fd;padding:9px 11px;font-size:13.5px}
.arn-btn.tvsm:hover:not(:disabled){background:rgba(56,189,248,.28);color:#fff}
.arn-btn:focus-visible,.arn-qrbtn:focus-visible,.arn-x:focus-visible{outline:3px solid var(--gold,#f59e0b);outline-offset:2px}
.arn-rbtns{margin-left:auto;display:flex;gap:6px;flex:none;align-items:center}
.arn-rbtns .arn-btn{margin-left:0}
.arn-invite{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 14px}
.arn-inv-left{display:grid;gap:3px;justify-items:start;min-width:0}
.arn-inv-left small{font-size:11.5px;color:var(--soft,#94a3b8)}
.arn-qrbtn{flex:none;border:0;padding:5px;border-radius:12px;background:#fff;cursor:pointer;line-height:0;box-shadow:0 4px 14px rgba(0,0,0,.32);transition:transform .12s}
.arn-qrbtn:hover{transform:scale(1.04)}
.arn-qrsvg{display:block;width:96px;height:96px}
.arn-invite.zoom{flex-direction:column;justify-items:center;text-align:center}
.arn-invite.zoom .arn-inv-left{justify-items:center}
.arn-invite.zoom .arn-qrsvg{width:220px;height:220px}
.arn-tvsw{border-color:rgba(56,189,248,.32);background:rgba(2,132,199,.12)}
.arn-pl .tvb{font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:99px;background:rgba(56,189,248,.2);border:1px solid rgba(125,211,252,.4);color:#bae6fd;white-space:nowrap}
.arn-tvbar{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);transform:translateX(-50%);z-index:56;display:inline-flex;align-items:center;gap:8px;padding:5px 10px 5px 12px;border-radius:99px;background:rgba(15,23,42,.88);color:#bae6fd;border:1px solid rgba(56,189,248,.5);box-shadow:0 6px 18px rgba(0,0,0,.42);font:700 12.5px/1.2 var(--round,system-ui,sans-serif);backdrop-filter:blur(6px)}
.arn-tvbar[hidden]{display:none}
.arn-tvbar button{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.12);color:#fff;border-radius:99px;padding:4px 9px;font:700 11.5px/1 var(--round,system-ui,sans-serif);cursor:pointer}
.arn-tvbar button:hover{background:rgba(255,255,255,.22)}
.arn-row{display:flex;gap:8px;align-items:center}
.arn-row>*{min-width:0}
.arn-me{display:flex;align-items:center;gap:8px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:9px 12px}
.arn-me b{font:700 15.5px var(--round,inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arn-me button{margin-left:auto;border:0;background:none;color:var(--soft,#94a3b8);font:600 13px var(--text,inherit);cursor:pointer;padding:4px 6px}
.arn-code{flex:1;font:800 20px/1 var(--round,inherit);letter-spacing:6px;text-transform:uppercase;text-align:center;border:1.5px solid var(--line,rgba(255,255,255,.18));background:rgba(0,0,0,.28);color:var(--ink,#f1f5f9);border-radius:12px;padding:11px 10px;outline:none;width:100%}
.arn-code:focus{border-color:var(--gold,#f59e0b)}
.arn-list{display:grid;gap:8px}
.arn-room{display:flex;align-items:center;gap:10px;border:1px solid var(--line,rgba(255,255,255,.12));background:rgba(0,0,0,.22);border-radius:14px;padding:10px 12px}
.arn-room .who{display:grid;line-height:1.3;min-width:0}
.arn-room .who b{font:700 15.5px var(--round,inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arn-room .who span{font-size:12.5px;color:var(--soft,#94a3b8)}
.arn-room .arn-btn{margin-left:auto;padding:9px 14px;font-size:14px;white-space:nowrap}
.arn-big{display:grid;justify-items:center;gap:4px;background:rgba(0,0,0,.32);border:1px solid rgba(245,158,11,.35);border-radius:16px;padding:14px}
.arn-big.arn-invite{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 14px}
.arn-big.arn-invite.zoom{flex-direction:column;justify-content:center;text-align:center}
.arn-big span{font-size:12.5px;color:var(--soft,#94a3b8)}
.arn-big b{font:900 36px/1.05 var(--round,inherit);color:#fde68a;letter-spacing:8px}
.arn-pl{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;background:rgba(0,0,0,.24);border:1px solid rgba(255,255,255,.07)}
.arn-pl b{font:700 15px var(--round,inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arn-pl i{font-style:normal;font-size:12px;color:var(--soft,#8b7b70);white-space:nowrap}
.arn-pl .dot{width:9px;height:9px;border-radius:50%;flex:none;background:#c9c0b8}
.arn-pl .dot.ok{background:#3fae7a}.arn-pl .dot.slow{background:#f5b942}
.arn-pl .kick{margin-left:auto;border:0;background:none;color:var(--soft,#8b7b70);cursor:pointer;font-size:13px;padding:4px}
.arn-set:empty{display:none}
.arn-set{display:grid;gap:8px}
.arn-msg{min-height:1.3em;font-size:13.5px;color:var(--bad,#e5536b)}
.arn-wait{text-align:center;color:var(--soft,#8b7b70);font-size:14px;padding:4px 0}
.arn-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:13px;color:var(--soft,#94a3b8)}
.arn-desc{text-align:center;font:700 14px/1.4 var(--round,inherit);color:var(--ink,#f1f5f9);background:rgba(127,127,127,.12);border:1px dashed var(--line,rgba(255,255,255,.2));border-radius:12px;padding:8px 10px}
.arn-desc.no{color:var(--bad,#e5536b)}
.arn-coach{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;background:rgba(0,0,0,.2);border:1px solid var(--line,rgba(255,255,255,.1));font-size:14px;cursor:pointer;user-select:none}
.arn-coach.ro{cursor:default}
.arn-coach span{flex:1;min-width:0}
.arn-coach small{display:block;font-size:12px;color:var(--soft,#94a3b8)}
.arn-sw{position:relative;flex:none;width:44px;height:26px;border-radius:99px;background:rgba(127,127,127,.35);transition:background .15s}
.arn-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .15s}
.arn-coach input{position:absolute;opacity:0;pointer-events:none}
.arn-coach input:checked+.arn-sw{background:var(--accent,#10b981)}
.arn-coach input:checked+.arn-sw::after{transform:translateX(18px)}
.arn-coach input:focus-visible+.arn-sw{outline:2px solid var(--gold,#f59e0b);outline-offset:2px}
.arn-coach .st{font-weight:800;font-size:13px}
.arn-wait::after{content:"";display:inline-block;width:1.2em;text-align:left;animation:arn-dots 1.2s steps(4) infinite}
@keyframes arn-dots{0%{content:""}25%{content:"."}50%{content:".."}75%{content:"..."}}
.arn-ctab{position:fixed;left:0;top:44%;z-index:55;width:38px;height:46px;border:1px solid rgba(255,255,255,.22);border-left:0;border-radius:0 14px 14px 0;background:rgba(15,23,42,.72);color:#fff;font-size:19px;cursor:pointer;display:grid;place-items:center;box-shadow:0 4px 14px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent}
.arn-ctab i{position:absolute;top:-5px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#ef4444;color:#fff;font:800 11px/18px system-ui,sans-serif;font-style:normal;text-align:center}
.arn-cbub{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 54px);transform:translateX(-50%);z-index:56;max-width:min(86vw,420px);display:grid;gap:6px;pointer-events:none}
.arn-cbub div{background:rgba(15,23,42,.9);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:7px 12px;font:600 14.5px/1.35 var(--text,system-ui,"Malgun Gothic",sans-serif);box-shadow:0 6px 18px rgba(0,0,0,.4);animation:arn-bub .25s ease-out;overflow-wrap:anywhere}
.arn-cbub b{color:#fde68a;margin-right:6px}
@keyframes arn-bub{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.arn-cpan{position:fixed;left:50%;bottom:0;transform:translateX(-50%);z-index:57;width:min(440px,100%);background:var(--card,#142030);color:var(--ink,#f1f5f9);border:1.5px solid rgba(255,255,255,.15);border-bottom:0;border-radius:20px 20px 0 0;padding:12px 12px calc(env(safe-area-inset-bottom,0px) + 12px);display:grid;gap:8px;box-shadow:0 -12px 40px rgba(0,0,0,.5);font:15px/1.45 var(--text,system-ui,"Malgun Gothic",sans-serif)}
.arn-cpan .hd{display:flex;align-items:center;justify-content:space-between;font:800 16px var(--round,inherit)}
.arn-cpan .hd button{width:34px;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:inherit;cursor:pointer}
.arn-clog{max-height:min(34vh,260px);overflow:auto;display:grid;gap:4px;align-content:start;background:rgba(0,0,0,.22);border-radius:12px;padding:8px 10px;font-size:14px}
.arn-clog:empty::before{content:"아직 대화가 없어요";color:var(--soft,#94a3b8)}
.arn-clog div{overflow-wrap:anywhere}.arn-clog b{color:#fde68a;margin-right:6px}.arn-clog .me b{color:#86efac}
.arn-cq{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:2px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.arn-ctip{font:800 14.5px/1.3 var(--round,system-ui,sans-serif);color:#fde68a;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.45);border-radius:10px;padding:6px 10px;text-align:center}
.arn-ctip.hot{color:#fecaca;background:rgba(239,68,68,.2);border-color:rgba(239,68,68,.6)}
.arn-cq button{flex:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:inherit;border-radius:99px;padding:7px 11px;font:600 13.5px var(--text,inherit);cursor:pointer;white-space:nowrap}
.arn-cin{flex:1;min-width:0;border:1.5px solid var(--line,rgba(255,255,255,.18));background:rgba(0,0,0,.28);color:inherit;border-radius:12px;padding:10px 12px;font:15px var(--text,inherit);outline:none}
.arn-cpan.inl{position:static;transform:none;width:auto;z-index:auto;border:1px solid var(--line,rgba(255,255,255,.12));border-radius:14px;padding:10px;box-shadow:none;background:rgba(0,0,0,.12);gap:6px}
.arn-cpan.inl .hd{display:none}.arn-cpan.inl .arn-clog{max-height:96px;min-height:40px;font-size:13.5px}
.arn-cpan.inl .arn-cq{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.arn-cpan.inl .arn-cq::-webkit-scrollbar{display:none}
.arn-cpan.inl .arn-cin{padding:8px 10px}
.arn-box [data-start]{position:sticky;bottom:0;z-index:2;box-shadow:0 -8px 16px var(--card,#142030)}
.arn-box [data-start]:disabled{opacity:1;background:#1e293b;border-color:rgba(255,255,255,.16);color:#94a3b8}
.arn-opts{border:1px solid var(--line,rgba(255,255,255,.12));border-radius:14px;background:rgba(0,0,0,.1)}
.arn-opts>summary{cursor:pointer;list-style:none;padding:10px 12px;font:800 14px var(--round,inherit);display:flex;gap:6px;align-items:baseline}
.arn-opts>summary::-webkit-details-marker{display:none}
.arn-opts>summary::after{content:"펼치기 ▾";margin-left:auto;flex:none;font-size:12px;color:var(--soft,#94a3b8)}.arn-opts[open]>summary::after{content:"접기 ▴"}
.arn-opts>summary small{font-weight:600;font-size:12.5px;color:var(--soft,#94a3b8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.arn-optb{display:grid;gap:10px;padding:0 10px 10px}
.arn-fld{width:100%;box-sizing:border-box;border:1.5px solid var(--line,rgba(255,255,255,.18));background:rgba(0,0,0,.28);color:inherit;border-radius:12px;padding:10px 12px;font:15px var(--text,inherit);outline:none}
.arn-fld:focus{border-color:var(--gold,#f59e0b)}
.arn-rt{text-align:center;font:700 15px/1.3 var(--round,inherit);margin:-6px 0 -2px;overflow-wrap:anywhere}
.arn-rt:empty{display:none}
.arn-vbar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.2);border:1px solid var(--line,rgba(255,255,255,.12))}
.arn-vbar b{font-size:13px;color:var(--soft,#94a3b8);margin-right:auto}
.arn-vbtn{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:var(--ink,#f1f5f9);border-radius:99px;padding:6px 11px;font:700 12.5px var(--round,inherit);cursor:pointer}
.arn-vbtn.on{background:#059669;border-color:#34d399;color:#fff}
.arn-vbtn.ls{background:#2563eb;border-color:#60a5fa;color:#fff}
.arn-pl .vmic{font-size:12px;padding:2px 7px;border-radius:99px;background:rgba(16,185,129,.18);color:#6ee7b7;white-space:nowrap}
.arn-pl .vmic.ls{background:rgba(59,130,246,.2);color:#93c5fd}
.arn-pl .vreq{border:1px solid rgba(251,191,36,.45);background:rgba(245,158,11,.14);color:#fde68a;border-radius:99px;padding:4px 9px;font:700 12px var(--text,inherit);cursor:pointer;white-space:nowrap}
.arn-pl .vmic+.vreq,.arn-pl b+.vreq,.arn-pl i+.vreq,.arn-pl .dot+.vreq{margin-left:auto}
.arn-pl .vreq+.kick{margin-left:4px}
.arn-vtab{position:fixed;left:0;top:calc(44% + 54px);z-index:55;width:38px;height:44px;border:1px solid rgba(255,255,255,.22);border-left:0;border-radius:0 14px 14px 0;background:rgba(15,23,42,.72);color:#fff;font-size:18px;cursor:pointer;display:grid;place-items:center;box-shadow:0 4px 14px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent;transition:box-shadow .15s,border-color .15s}
.arn-vtab.on{background:rgba(5,150,105,.88);border-color:#34d399}
.arn-vtab.ls{background:rgba(37,99,235,.88);border-color:#60a5fa}
.arn-vtab.speaking{box-shadow:0 0 0 3px rgba(52,211,153,.85),0 0 18px rgba(16,185,129,.75)!important}
.arn-vtab i{position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:50%;background:#f59e0b;border:2px solid #0f172a}
.arn-ptt{position:fixed;left:0;top:calc(44% + 106px);z-index:55;min-width:44px;height:40px;padding:0 10px 0 8px;border:1px solid rgba(251,191,36,.5);border-left:0;border-radius:0 14px 14px 0;background:rgba(15,23,42,.86);color:#fde68a;font:700 12px var(--round,inherit);cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 4px 14px rgba(0,0,0,.4);user-select:none;-webkit-user-select:none;touch-action:none}
.arn-ptt.live{background:#059669;border-color:#6ee7b7;color:#fff;box-shadow:0 0 16px rgba(16,185,129,.75)}
.arn-ptt[hidden]{display:none}
.arn-pl.speaking{border-color:#34d399;background:rgba(16,185,129,.12);box-shadow:0 0 0 1px rgba(52,211,153,.4)}
.arn-vvol{width:70px;accent-color:#34d399;cursor:pointer;margin-left:auto}
.arn-vpan{position:fixed;left:50%;bottom:0;transform:translateX(-50%);z-index:58;width:min(440px,100%);background:var(--card,#142030);color:var(--ink,#f1f5f9);border:1.5px solid rgba(255,255,255,.15);border-bottom:0;border-radius:20px 20px 0 0;padding:12px 12px calc(env(safe-area-inset-bottom,0px) + 14px);display:grid;gap:10px;box-shadow:0 -12px 40px rgba(0,0,0,.55);font:14.5px/1.4 var(--text,system-ui,"Malgun Gothic",sans-serif)}
.arn-vpan[hidden]{display:none}
.arn-vpan .hd{display:flex;align-items:center;justify-content:space-between;font:800 16px var(--round,inherit)}
.arn-vpan .hd button{width:34px;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:inherit;cursor:pointer}
.arn-vacts{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
.arn-vlist{max-height:min(30vh,220px);overflow:auto;display:grid;gap:6px}
.arn-vbub{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 12px);transform:translateX(-50%);z-index:66;width:min(92vw,400px);display:grid;gap:8px;pointer-events:auto}
.arn-vbub[hidden]{display:none}
.arn-vtoast{background:rgba(15,23,42,.95);color:#fff;border:1.5px solid rgba(251,191,36,.55);border-radius:16px;padding:11px 13px;display:grid;gap:8px;box-shadow:0 12px 32px rgba(0,0,0,.55);animation:arn-bub .2s ease-out;font:14px/1.4 var(--text,system-ui,sans-serif)}
.arn-vtoast .btns{display:flex;gap:6px;flex-wrap:wrap}
.arn-vmicrow{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;background:rgba(0,0,0,.24);border:1px solid rgba(255,255,255,.1)}
.arn-vmicrow[hidden]{display:none}
.arn-vmicrow select{flex:1;min-width:0;border:1px solid rgba(255,255,255,.16);background:#0f172a;color:var(--ink,#f1f5f9);border-radius:8px;padding:5px 8px;font:600 12.5px var(--text,inherit);cursor:pointer}
.arn-vmeter{width:56px;height:7px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;flex:none}
.arn-vmeter i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#34d399,#fbbf24);transition:width .1s}`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); };

  let opt = null, net = null, ov = null, box = null, me = null, listT = null, offs = [], cfg = null, playing = false;
  const clearList = () => { clearInterval(listT); listT = null; };
  // ── 💬 채팅 (방에 있는 동안 모든 게임 공통): 왼쪽 가장자리 손잡이 · 새 말은 위에 말풍선
  const QUICK = ["👍 좋아요", "😂 ㅋㅋㅋ", "⏰ 빨리 해요~", "🤔 잠깐만요", "🔥 고!", "✋ 스톱!", "😭 아이고", "🎉 한 판 더!"];
  // 빠른 말 (10-31 베니 님: 폰은 치기 불편 · 순서가 자꾸 바뀌면 헷갈림): 순서는 그대로 두고,
  //   직접 친 짧은 말을 두 번 쓰면 맨 끝에 붙음 (넘치면 가장 덜 쓴 것 하나 빠짐) · 길게 누르면 빼기. 이 기기에 저장
  const QKEY = "arena.chat.quick.v1", QMAX = 12;
  const qLoad = () => { try { const d = JSON.parse(localStorage.getItem(QKEY) || "null"); if (d && Array.isArray(d.list) && d.cnt) return d; } catch (e) {} return { list: QUICK.slice(), cnt: {} }; };
  const qSave = d => { try { localStorage.setItem(QKEY, JSON.stringify(d)); } catch (e) {} };
  function qUse(t) {
    if (!t || t.length > 20) return;                          // 긴 문장은 단추로 안 만듦
    const d = qLoad();
    d.cnt[t] = (d.cnt[t] || 0) + 1;
    if (d.list.indexOf(t) < 0 && d.cnt[t] >= 2) {
      d.list.push(t);
      while (d.list.length > QMAX) {
        let k = -1, low = Infinity;
        d.list.forEach((x, i) => { if (x !== t && (d.cnt[x] || 0) < low) { low = d.cnt[x] || 0; k = i; } });
        if (k < 0) break; d.list.splice(k, 1);
      }
    }
    const ks = Object.keys(d.cnt);
    if (ks.length > 80) ks.filter(k => d.list.indexOf(k) < 0).sort((a, b) => d.cnt[a] - d.cnt[b]).slice(0, ks.length - 60).forEach(k => delete d.cnt[k]);
    qSave(d);
  }
  function qRemove(t) { const d = qLoad(); const i = d.list.indexOf(t); if (i >= 0) { d.list.splice(i, 1); d.cnt[t] = -99; qSave(d); } }   // 다시 쳐도 바로 안 돌아오게
  let chat = null;
  function chatOn() {
    style();
    if (!chat) {
      const tab = document.createElement("button"); tab.className = "arn-ctab"; tab.type = "button"; tab.setAttribute("aria-label", "채팅"); tab.innerHTML = "💬";
      const bub = document.createElement("div"); bub.className = "arn-cbub";
      const pan = document.createElement("div"); pan.className = "arn-cpan"; pan.hidden = true;
      pan.innerHTML = `<div class="hd"><span>💬 채팅</span><button type="button" data-cx aria-label="닫기">✕</button></div><div class="arn-ctip" hidden></div><div class="arn-clog"></div>
        <div class="arn-cq"></div>
        <div class="arn-row"><input class="arn-cin" maxlength="120" placeholder="말 보내기 (두 번 친 말은 빠른 말로)" enterkeyhint="send"><button class="arn-btn pri" type="button" data-cs>보내기</button></div>`;
      document.body.append(tab, bub, pan);
      chat = { tab, bub, pan, log: pan.querySelector(".arn-clog"), inp: pan.querySelector(".arn-cin"), tip: pan.querySelector(".arn-ctip"), cq: pan.querySelector(".arn-cq"), unread: 0, quietUntil: 0 };
      const badge = () => { tab.innerHTML = "💬" + (chat.unread ? `<i>${chat.unread > 9 ? "9+" : chat.unread}</i>` : ""); };
      chat.badge = badge;
      const qDraw = () => { chat.cq.innerHTML = qLoad().list.map(q => `<button type="button">${esc(q)}</button>`).join(""); };
      const send = t => { t = String(t || "").trim().slice(0, 120); if (!t || !net || !net.chat) return; net.chat(t).catch(() => {}); qUse(t); };
      tab.onclick = () => { pan.hidden = !pan.hidden; if (!pan.hidden) { qDraw(); chat.unread = 0; badge(); chat.log.scrollTop = 1e9; } };
      // 빠른 말 길게 누르기(PC 는 오른쪽 클릭) → 빼기
      let lp = 0, lpFired = false;
      const lpEnd = () => clearTimeout(lp);
      const lpAsk = b => { lpFired = true; const t = b.textContent; if (confirm(`'${t}' 을(를) 빠른 말에서 뺄까요?`)) { qRemove(t); qDraw(); } };
      chat.cq.addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (!b) return; lpFired = false; lpEnd(); lp = setTimeout(() => lpAsk(b), 650); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(ev => chat.cq.addEventListener(ev, lpEnd));
      chat.cq.addEventListener("contextmenu", e => { const b = e.target.closest("button"); if (!b) return; e.preventDefault(); lpEnd(); lpAsk(b); });
      pan.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.matches("[data-cx]")) pan.hidden = true;
        else if (b.matches("[data-cs]")) { send(chat.inp.value); chat.inp.value = ""; }
        else if (b.parentNode === chat.cq) { if (lpFired) { lpFired = false; return; } send(b.textContent); if (!pan.classList.contains("inl")) pan.hidden = true; }
      });
      chat.inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing) { send(chat.inp.value); chat.inp.value = ""; } });
      // 채팅 글자가 게임 단축키(Enter=패 내기 · 숫자=패 고르기 · 방향키·WASD=움직이기)로 새지 않게 — 창 쪽 keydown 처리기는 여기까지 못 옴
      // (keyup 은 그대로 보냄: 누르고 있던 키를 채팅창에서 떼도 게임이 '뗐다'를 알게)
      chat.inp.addEventListener("keypress", e => e.stopPropagation());
    }
    const inl = chat.pan.classList.contains("inl");
    chat.log.innerHTML = ""; chat.unread = 0; chat.badge(); chat.pan.hidden = !inl; chat.tab.hidden = inl; chat.tip.hidden = true;
    chat.quietUntil = Date.now() + 1500;                      // 들어올 때 받는 지난 대화는 말풍선 없이 기록에만
  }
  // 대기실에선 채팅창을 대기실 안에 펼쳐 둠 (slot), 게임이 시작되면 다시 💬 단추로 (slot 없이 부름)
  function chatDock(slot) {
    if (!chat) return;
    const { pan, tab } = chat;
    if (slot) {
      pan.classList.add("inl"); pan.hidden = false; tab.hidden = true; slot.appendChild(pan);
      chat.cq.innerHTML = qLoad().list.map(q => `<button type="button">${esc(q)}</button>`).join("");
      chat.unread = 0; chat.badge(); chat.log.scrollTop = 1e9;
    } else if (pan.classList.contains("inl")) {
      pan.classList.remove("inl"); pan.hidden = true; document.body.appendChild(pan);
      tab.hidden = !net;
    }
  }
  // ── 📊 방 기록 (모든 게임 공통, 관리자만 읽음): logs/{게임}/{날짜}/{세션} — 방 · 참가자 들어옴·나감 · 판 시작 · 채팅. 방장만 씀
  let logSid = null;
  let log = null, logSeen = new Set();
  const logTS = () => firebase.database.ServerValue.TIMESTAMP;
  const logSafe = p => { if (p && p.catch) p.catch(() => {}); };
  function logStart() {
    log = null; logSid = null; logSeen = new Set();
    if (!net || !net.isHost || Arena.mock || Arena.GUEST || !window.firebase || !Arena.db) return;
    try {
      const t = new Date(Date.now() + 9 * 3600e3).toISOString();
      const sid = logSid = `${t.slice(0, 10)}/${t.slice(11, 19).replace(/:/g, "")}_${net.code}`;
      log = Arena.db().ref(`logs/${opt.game}/${sid}`);
      logSafe(log.child("info").set({ game: opt.game, room: net.code, host: net.uid, hostName: (me && me.name) || "", created: logTS(), updated: logTS() }));
    } catch (e) { log = null; }
  }
  function logPlayers(pl) {
    if (!log) return;
    const now = new Set(Object.keys(pl || {}));
    for (const u of now) if (!logSeen.has(u)) logSafe(log.child(`players/${u}`).update({ name: (pl[u] && pl[u].name) || "?", role: u === net.uid ? "방장" : pl[u] && pl[u].watch ? "구경" : "참가", joined: logTS() }));
    for (const u of logSeen) if (!now.has(u)) logSafe(log.child(`players/${u}`).update({ left: logTS() }));
    logSeen = now;
  }
  function logMatch() {
    if (!log || !net || opt.ownMatchLog) return;                            // ownMatchLog: 게임이 GLOG.use(ArenaUI.logSid) 로 판을 직접 남김
    const pl = net.players || {};
    logSafe(log.child("matches").push({ start: logTS(), players: Object.keys(pl).map(u => (pl[u] && pl[u].name) || "?").join(", "), cfg: opt.settings && opt.settings.label ? String(opt.settings.label(curCfg()) || "").slice(0, 80) : "" }));
  }
  function logChat(c) { if (log && c && c.m) logSafe(log.child("chat").push({ u: c.u || "", n: c.n || "", m: String(c.m).slice(0, 120), t: c.t || logTS() })); }
  function logEnd() { if (log) logSafe(log.child("info").update({ closed: logTS(), updated: logTS() })); log = null; }

  // 🐢 서버 경유 표시: 직접 연결(WebRTC)이 안 되면 모든 움직임이 서버를 거쳐 느려짐 (실시간 게임에서 화면 끊김·입력 늦음)
  let badge = null, badgeT = null;
  function connBadge() {
    clearTimeout(badgeT);
    badgeT = setTimeout(() => {
      if (!net || !playing) { if (badge) badge.hidden = true; return; }
      let slow = false;
      if (net.isHost) { const pl = net.players || {}; slow = (net.peers ? net.peers() : []).some(([u, o]) => !o && pl[u] && !pl[u].watch); }
      else slow = net.p2p === false;
      if (!badge) { style(); badge = document.createElement("div"); badge.className = "arena-slow"; badge.style.cssText = "position:fixed;right:6px;top:calc(env(safe-area-inset-top,0px) + 6px);z-index:56;font:700 11.5px/1 system-ui,sans-serif;padding:5px 8px;border-radius:99px;background:rgba(120,53,15,.85);color:#fde68a;border:1px solid rgba(253,230,138,.4);pointer-events:none"; badge.textContent = "🐢 서버 경유 · 느릴 수 있어요"; document.body.appendChild(badge); }
      badge.hidden = !slow;
    }, 4000);   // 처음 연결은 몇 초 걸리니 조금 기다렸다가
  }

  // 📺 TV 중계 중 상단 알약 (방장/구경꾼이 중계 모드로 게임 중일 때 표시)
  let tvBar = null;
  const isMeWatch = () => !!(net && net.players && net.players[net.uid] && net.players[net.uid].watch);
  function updateTvBar() {
    const on = !!(net && playing && isMeWatch());
    if (!on) { if (tvBar) tvBar.hidden = true; return; }
    style();
    if (!tvBar) {
      tvBar = document.createElement("div");
      tvBar.className = "arn-tvbar";
      tvBar.addEventListener("click", e => {
        const b = e.target.closest("[data-tvlobby]");
        if (b && net && net.isHost && window.ArenaUI && ArenaUI.toLobby) ArenaUI.toLobby();
      });
      document.body.appendChild(tvBar);
    }
    tvBar.hidden = false;
    tvBar.innerHTML = `<span>📺 TV 중계 중 · 방 ${esc(net.code)}</span>${net.isHost ? `<button type="button" data-tvlobby>대기실</button>` : ""}`;
  }

  function chatOff() { if (badge) badge.hidden = true; if (tvBar) tvBar.hidden = true; if (!chat) return; chat.tab.hidden = true; chat.pan.hidden = true; chat.bub.innerHTML = ""; }

  // ── 🎤 P2P/TURN 저지연 음성 대화 (2~8인 온디맨드 메시, 켜짐 알림 + 음성 요청/음소거) ─────────
  const MIC_KEY = "arena.voice.micId.v1";
  const VIRT_MIC_RE = /SYNCROOM|Virtual|VB-Audio|CABLE|Stereo Mix|Loopback|BlackHole|VoiceMeeter|Wave Link/i;
  const savedMicId = () => { try { return localStorage.getItem(MIC_KEY) || ""; } catch (e) { return ""; } };
  const saveMicId = id => { try { if (id) localStorage.setItem(MIC_KEY, id); } catch (e) {} };
  const vSt = {
    mic: 0,                  // 0=끔, 1=상시말하기, 2=듣기만, 3=무전기(누르고 말하기)
    pttDown: false,
    stream: null,            // MediaStream
    micId: savedMicId(),     // 사용자가 선택한 마이크 deviceId
    devices: [],             // AudioInputDevice 목록
    peers: new Map(),        // uid -> { pc, iceWait, audio, analyser, data }
    vols: new Map(),         // uid -> 0..100
    speaking: new Set(),     // 지금 말하는 중 uid
    preIce: new Map(),       // uid -> early RTCIceCandidateInit[]
    muted: new Set(),        // 내 기기에서 소리 끈 상대 uid
    knownOn: new Set(),      // 이미 '켜짐 알림'을 띄운 uid
    initChecked: false,
    reqCool: new Map(),      // uid -> last timestamp
    actx: null, localAna: null, localData: null, vadT: null,
    tab: null, pttBtn: null, pan: null, bub: null,
  };
  async function refreshVoiceDevices() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
      const list = await navigator.mediaDevices.enumerateDevices();
      vSt.devices = list.filter(d => d.kind === "audioinput" && d.deviceId);
    } catch (e) { vSt.devices = []; }
    return vSt.devices;
  }
  async function acquireAudioStream(devId) {
    const devPart = devId ? { deviceId: { exact: devId } } : {};
    const attempts = [
      { audio: { ...devPart, echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
      ...(devId ? [{ audio: { ...devPart } }] : []),
      { audio: true },
    ];
    let lastErr;
    for (const c of attempts) {
      try { return await navigator.mediaDevices.getUserMedia(c); } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("mic open failed");
  }
  function pickPreferredRealMic(devs) {
    const labeled = devs.filter(d => d.label && d.deviceId !== "default" && d.deviceId !== "communications");
    return labeled.find(d => !VIRT_MIC_RE.test(d.label)) || null;
  }
  async function openMicStream(explicitId) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error("no mic api"); err.noApi = true; throw err;
    }
    const devs0 = await refreshVoiceDevices();
    let wantId = explicitId || vSt.micId || "";
    if (wantId && devs0.length && !devs0.some(d => d.deviceId === wantId)) wantId = "";
    if (!wantId && devs0.length) {
      const defDev = devs0.find(d => d.deviceId === "default") || devs0[0];
      if (defDev && defDev.label && VIRT_MIC_RE.test(defDev.label)) {
        const real = pickPreferredRealMic(devs0);
        if (real) wantId = real.deviceId;
      }
    }
    let stream = await acquireAudioStream(wantId);
    const devs1 = await refreshVoiceDevices();
    const tr = stream.getAudioTracks()[0];
    const usedId = (tr && tr.getSettings && tr.getSettings().deviceId) || wantId;
    if (!explicitId && tr && VIRT_MIC_RE.test(tr.label || "")) {
      const real = pickPreferredRealMic(devs1);
      if (real && real.deviceId !== usedId) {
        try {
          const realStream = await acquireAudioStream(real.deviceId);
          stream.getTracks().forEach(t => t.stop());
          stream = realStream;
          saveMicId(real.deviceId);
          vSt.micId = real.deviceId;
          if (window.Cozy && Cozy.toast) Cozy.toast(`🎤 가상 장치 대신 '${real.label.slice(0, 24)}'로 연결했어요`, 2400);
          return stream;
        } catch (e) {}
      }
    }
    const finalTr = stream.getAudioTracks()[0];
    const finalId = (finalTr && finalTr.getSettings && finalTr.getSettings().deviceId) || usedId || "";
    if (finalId) { vSt.micId = finalId; if (explicitId) saveMicId(finalId); }
    return stream;
  }
  async function switchMicDevice(deviceId) {
    if (!net || (vSt.mic !== 1 && vSt.mic !== 3)) return;
    try {
      const nextStream = await openMicStream(deviceId);
      const oldStream = vSt.stream;
      const newTr = nextStream.getAudioTracks()[0] || null;
      if (newTr) newTr.enabled = (vSt.mic === 1 || (vSt.mic === 3 && vSt.pttDown));
      vSt.stream = nextStream;
      const aInfo = attachAnalyser(nextStream);
      vSt.localAna = aInfo ? aInfo.ana : null;
      vSt.localData = aInfo ? aInfo.data : null;
      for (const [, vp] of vSt.peers) {
        if (!vp.pc || !newTr) continue;
        const sender = vp.pc.getSenders().find(s => s.track && s.track.kind === "audio");
        if (sender) sender.replaceTrack(newTr).catch(() => {});
      }
      if (oldStream) oldStream.getTracks().forEach(t => t.stop());
      renderVoicePan();
    } catch (e) {
      if (window.Cozy && Cozy.toast) Cozy.toast("선택한 마이크 장치를 열 수 없어요", 2200);
    }
  }
  function lowLatSdp(sdp) {
    try {
      return String(sdp || "").replace(/a=fmtp:(\d+) ([^\r\n]+)/g, (all, pt, pars) => {
        if (!sdp.includes(`a=rtpmap:${pt} opus`)) return all;
        let p = pars;
        if (!/minptime=/.test(p)) p += ";minptime=10";
        if (!/useinbandfec=/.test(p)) p += ";useinbandfec=1";
        return `a=fmtp:${pt} ${p}`;
      });
    } catch (e) { return sdp; }
  }
  function attachAnalyser(stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !stream || !stream.getAudioTracks().length) return null;
      if (!vSt.actx) vSt.actx = new AC();
      if (vSt.actx.state === "suspended") vSt.actx.resume().catch(() => {});
      const src = vSt.actx.createMediaStreamSource(stream);
      const ana = vSt.actx.createAnalyser();
      ana.fftSize = 256;
      src.connect(ana);
      return { ana, data: new Uint8Array(ana.frequencyBinCount) };
    } catch (e) { return null; }
  }
  function sampleLevel(ana, data) {
    if (!ana || !data) return 0;
    ana.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    return sum / data.length;
  }
  function startVadLoop() {
    if (vSt.vadT) return;
    vSt.vadT = setInterval(() => {
      if (!net || !vSt.mic) return;
      const nextSpk = new Set();
      const myLive = (vSt.mic === 1 || (vSt.mic === 3 && vSt.pttDown));
      const myLvl = myLive && vSt.localAna ? sampleLevel(vSt.localAna, vSt.localData) : 0;
      if (myLvl > 12) nextSpk.add(net.uid);
      if (vSt.pan && !vSt.pan.hidden) {
        const bar = vSt.pan.querySelector("[data-vlevel]");
        if (bar) bar.style.width = Math.min(100, Math.round(myLvl * 2.4)) + "%";
      }
      for (const [uid, vp] of vSt.peers) {
        if (!vSt.muted.has(uid) && vp.ana && sampleLevel(vp.ana, vp.data) > 12) nextSpk.add(uid);
      }
      let changed = nextSpk.size !== vSt.speaking.size;
      if (!changed) for (const u of nextSpk) if (!vSt.speaking.has(u)) { changed = true; break; }
      if (!changed) return;
      vSt.speaking = nextSpk;
      if (vSt.tab) vSt.tab.classList.toggle("speaking", nextSpk.size > 0);
      if (vSt.pan && !vSt.pan.hidden) {
        vSt.pan.querySelectorAll("[data-vuid]").forEach(row => row.classList.toggle("speaking", nextSpk.has(row.dataset.vuid)));
      }
    }, 130);
  }
  function stopVadLoop() {
    if (vSt.vadT) { clearInterval(vSt.vadT); vSt.vadT = null; }
    vSt.speaking.clear();
    vSt.localAna = null; vSt.localData = null;
  }
  function setPttHold(on) {
    if (vSt.mic !== 3 || !vSt.stream) return;
    vSt.pttDown = !!on;
    vSt.stream.getAudioTracks().forEach(t => { t.enabled = vSt.pttDown; });
    if (vSt.pttBtn) vSt.pttBtn.classList.toggle("live", vSt.pttDown);
  }
  function voiceUiInit() {
    style();
    if (!vSt.tab) {
      const tab = document.createElement("button");
      tab.className = "arn-vtab"; tab.type = "button"; tab.setAttribute("aria-label", "음성 대화"); tab.hidden = true;
      const pttBtn = document.createElement("button");
      pttBtn.className = "arn-ptt"; pttBtn.type = "button"; pttBtn.hidden = true;
      pttBtn.innerHTML = "🎙️ <span>꾹 눌러 말하기</span>";
      const pan = document.createElement("div");
      pan.className = "arn-vpan"; pan.hidden = true;
      pan.innerHTML = `<div class="hd"><span>🎤 음성 대화</span><button type="button" data-vx aria-label="닫기">✕</button></div>
        <div class="arn-vacts" data-vacts></div>
        <div class="arn-vmicrow" data-vmicrow hidden></div>
        <div class="arn-soft" data-vtip style="font-size:12.5px"></div>
        <div class="arn-vlist" data-vlist></div>`;
      const bub = document.createElement("div");
      bub.className = "arn-vbub"; bub.hidden = true;
      document.body.append(tab, pttBtn, pan, bub);
      tab.onclick = () => { pan.hidden = !pan.hidden; if (!pan.hidden) renderVoicePan(); };
      pttBtn.addEventListener("pointerdown", e => { e.preventDefault(); setPttHold(true); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(ev => pttBtn.addEventListener(ev, () => setPttHold(false)));
      document.addEventListener("keydown", e => {
        if (e.code === "Space" && !e.repeat && vSt.mic === 3 && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) {
          e.preventDefault(); setPttHold(true);
        }
      });
      document.addEventListener("keyup", e => { if (e.code === "Space" && vSt.mic === 3 && vSt.pttDown) setPttHold(false); });
      pan.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.matches("[data-vx]")) pan.hidden = true;
        else if (b.dataset.vmode != null) setVoice(Number(b.dataset.vmode));
        else if (b.dataset.vmute) togglePeerMute(b.dataset.vmute);
        else if (b.dataset.vreq) sendVoiceReq(b.dataset.vreq);
      });
      pan.addEventListener("input", e => {
        const rng = e.target.closest("[data-vvol]");
        if (!rng) return;
        const uid = rng.dataset.vvol;
        const val = Math.max(0, Math.min(100, Number(rng.value)));
        vSt.vols.set(uid, val);
        const vp = vSt.peers.get(uid);
        if (vp && vp.audio) vp.audio.volume = val / 100;
      });
      pan.addEventListener("change", e => {
        const sel = e.target.closest("[data-vmicdev]");
        if (sel && sel.value) switchMicDevice(sel.value);
      });
      if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
        navigator.mediaDevices.addEventListener("devicechange", () => {
          if (vSt.pan && !vSt.pan.hidden) refreshVoiceDevices().then(renderVoicePan);
        });
      }
      vSt.tab = tab; vSt.pttBtn = pttBtn; vSt.pan = pan; vSt.bub = bub;
    }
  }
  function voiceClosePeer(uid) {
    const vp = vSt.peers.get(uid);
    if (!vp) return;
    vSt.peers.delete(uid);
    try { vp.pc.close(); } catch (e) {}
    if (vp.audio) try { vp.audio.srcObject = null; vp.audio.remove(); } catch (e) {}
  }
  function voiceSend(to, pkt) {
    if (!net) return;
    if (typeof net.sys === "function") net.sys(to, pkt);
  }
  async function voiceEnsurePeer(uid, initiate) {
    if (!net || !vSt.mic || !uid || uid === net.uid || !window.RTCPeerConnection) return null;
    if (vSt.peers.has(uid)) return vSt.peers.get(uid);
    let ice = { iceServers: [] };
    try { ice = (Arena.ensureIce ? await Arena.ensureIce() : Arena.getIce ? Arena.getIce() : ice) || ice; } catch (e) {}
    if (!net || !vSt.mic) return null;
    const pc = new RTCPeerConnection(ice);
    const queued = vSt.preIce.get(uid) || [];
    vSt.preIce.delete(uid);
    const vp = { pc, iceWait: queued, audio: null };
    vSt.peers.set(uid, vp);
    if (vSt.stream) {
      vSt.stream.getAudioTracks().forEach(tr => pc.addTrack(tr, vSt.stream));
    } else {
      try { pc.addTransceiver("audio", { direction: "recvonly" }); } catch (e) {}
    }
    pc.onicecandidate = e => {
      if (e.candidate) voiceSend(uid, { k: "vi", cand: JSON.stringify(e.candidate) });
    };
    pc.ontrack = e => {
      const stream = (e.streams && e.streams[0]) || new MediaStream([e.track]);
      if (!vp.audio) {
        const au = document.createElement("audio");
        au.autoplay = true; au.playsInline = true; au.muted = vSt.muted.has(uid);
        au.volume = (vSt.vols.has(uid) ? vSt.vols.get(uid) : 100) / 100;
        document.body.appendChild(au);
        vp.audio = au;
      }
      vp.audio.srcObject = stream;
      vp.audio.play().catch(() => {});
      const aInfo = attachAnalyser(stream);
      if (aInfo) { vp.ana = aInfo.ana; vp.data = aInfo.data; startVadLoop(); }
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "closed"].includes(pc.connectionState) && vSt.peers.get(uid) === vp) {
        voiceClosePeer(uid);
      }
    };
    if (initiate) {
      try {
        const off = await pc.createOffer({ offerToReceiveAudio: true });
        off.sdp = lowLatSdp(off.sdp);
        await pc.setLocalDescription(off);
        voiceSend(uid, { k: "vo", sdp: off.sdp });
      } catch (e) {}
    }
    return vp;
  }
  function reconcileVoicePeers() {
    if (!net) return;
    const pl = net.players || {};
    if (!vSt.mic) {
      for (const uid of [...vSt.peers.keys()]) voiceClosePeer(uid);
      return;
    }
    const want = new Set();
    Object.entries(pl).forEach(([uid, p]) => {
      if (uid !== net.uid && p && p.mic > 0) want.add(uid);
    });
    for (const uid of [...vSt.peers.keys()]) {
      if (!want.has(uid)) voiceClosePeer(uid);
    }
    for (const uid of want) {
      if (!vSt.peers.has(uid) && String(net.uid) < String(uid)) {
        voiceEnsurePeer(uid, true);
      }
    }
  }
  function updateVoiceBtnUi() {
    voiceUiInit();
    const pl = (net && net.players) || {};
    const anyOtherOn = Object.entries(pl).some(([u, p]) => u !== (net && net.uid) && p && p.mic > 0);
    if (vSt.tab) {
      vSt.tab.hidden = !net || !playing;
      vSt.tab.classList.toggle("on", vSt.mic === 1 || vSt.mic === 3);
      vSt.tab.classList.toggle("ls", vSt.mic === 2);
      vSt.tab.innerHTML = (vSt.mic === 2 ? "🎧" : vSt.mic === 3 ? "🎙️" : "🎤") + (vSt.mic === 0 && anyOtherOn ? "<i></i>" : "");
    }
    if (vSt.pttBtn) {
      vSt.pttBtn.hidden = !net || !playing || vSt.mic !== 3;
      if (vSt.mic !== 3) setPttHold(false);
    }
    if (box && !playing) {
      const vb = box.querySelector("[data-lvoice]");
      if (vb) {
        vb.innerHTML = `<b>🎤 음성 대화</b>
          <button type="button" class="arn-vbtn${vSt.mic === 1 ? " on" : ""}" data-lv="1">${vSt.mic === 1 ? "🎤 켜짐 (말하기)" : "🎤 말하기"}</button>
          <button type="button" class="arn-vbtn${vSt.mic === 3 ? " on" : ""}" data-lv="3">${vSt.mic === 3 ? "🎙️ 무전기 켜짐" : "🎙️ 무전기"}</button>
          <button type="button" class="arn-vbtn${vSt.mic === 2 ? " ls" : ""}" data-lv="2">${vSt.mic === 2 ? "🎧 듣기만 중" : "🎧 듣기만"}</button>
          ${vSt.mic ? `<button type="button" class="arn-vbtn" data-lv="0">🔕 끄기</button>` : ""}`;
      }
    }
    if (vSt.pan && !vSt.pan.hidden) renderVoicePan();
  }
  function renderVoicePan() {
    if (!vSt.pan || !net) return;
    const acts = vSt.pan.querySelector("[data-vacts]");
    const micRow = vSt.pan.querySelector("[data-vmicrow]");
    const tip = vSt.pan.querySelector("[data-vtip]");
    const list = vSt.pan.querySelector("[data-vlist]");
    acts.innerHTML = `
      <button type="button" class="arn-vbtn${vSt.mic === 1 ? " on" : ""}" data-vmode="1">🎤 말하기</button>
      <button type="button" class="arn-vbtn${vSt.mic === 3 ? " on" : ""}" data-vmode="3">🎙️ 무전기</button>
      <button type="button" class="arn-vbtn${vSt.mic === 2 ? " ls" : ""}" data-vmode="2">🎧 듣기만</button>
      <button type="button" class="arn-vbtn${vSt.mic === 0 ? " on" : ""}" style="${vSt.mic === 0 ? "background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.4)" : ""}" data-vmode="0">🔕 끄기</button>`;
    if (micRow) {
      const showMicSel = (vSt.mic === 1 || vSt.mic === 3) && vSt.devices.length > 0;
      micRow.hidden = !showMicSel;
      if (showMicSel) {
        const curTr = vSt.stream && vSt.stream.getAudioTracks()[0];
        const curId = (curTr && curTr.getSettings && curTr.getSettings().deviceId) || vSt.micId || "";
        const optsHtml = vSt.devices.map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === curId ? " selected" : ""}>${esc(d.label || `마이크 ${i + 1}`)}</option>`).join("");
        micRow.innerHTML = `<span style="font-size:12px;color:var(--soft,#94a3b8);white-space:nowrap">🎙️ 마이크</span><select data-vmicdev aria-label="마이크 장치">${optsHtml}</select><div class="arn-vmeter" title="내 마이크 입력 크기"><i data-vlevel></i></div>`;
      }
    }
    const pl = net.players || {};
    const onCount = Object.values(pl).filter(p => p && p.mic > 0).length;
    tip.textContent = vSt.mic === 3
      ? "무전기 모드: 왼쪽 '🎙️ 꾹 눌러 말하기' 또는 스페이스바를 누르는 동안만 목소리가 나가요."
      : onCount >= 5
        ? "5명 이상 함께할 땐 '🎙️ 무전기' 모드로 전환하면 소리가 훨씬 또렷해요."
        : "같은 방 친구와 직접 통화해요 (원할 때만 켜고 끄세요).";
    list.innerHTML = Object.entries(pl).map(([uid, p]) => {
      const mine = uid === net.uid;
      const m = mine ? vSt.mic : (p && p.mic) || 0;
      const spk = vSt.speaking.has(uid);
      const badge = m === 1 ? '<span class="vmic">🎤 통화중</span>' : m === 3 ? '<span class="vmic">🎙️ 무전기</span>' : m === 2 ? '<span class="vmic ls">🎧 듣기만</span>' : '<span class="arn-soft" style="font-size:12px">미참여</span>';
      let act = "";
      if (!mine) {
        if (m > 0) {
          const isMuted = vSt.muted.has(uid);
          const vol = vSt.vols.has(uid) ? vSt.vols.get(uid) : 100;
          act = `<input class="arn-vvol" type="range" min="0" max="100" value="${vol}" data-vvol="${esc(uid)}" aria-label="음량"><button type="button" class="vreq" style="margin-left:4px" data-vmute="${esc(uid)}">${isMuted ? "🔇 켜기" : "🔊 끄기"}</button>`;
        } else {
          act = `<button type="button" class="vreq" data-vreq="${esc(uid)}">📞 요청</button>`;
        }
      }
      return `<div class="arn-pl${spk ? " speaking" : ""}" data-vuid="${esc(uid)}"><b>${esc((p && p.name) || "?")}</b>${mine ? "<i>나</i>" : ""}${badge}${act}</div>`;
    }).join("");
  }
  function showVoiceToast(html, onAct) {
    voiceUiInit();
    if (!vSt.bub) return;
    const card = document.createElement("div");
    card.className = "arn-vtoast";
    card.innerHTML = html;
    vSt.bub.innerHTML = "";
    vSt.bub.appendChild(card);
    vSt.bub.hidden = false;
    const close = () => { card.remove(); if (!vSt.bub.children.length) vSt.bub.hidden = true; };
    const t = setTimeout(close, 9000);
    card.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      clearTimeout(t);
      close();
      if (onAct) onAct(b);
    });
  }
  async function setVoice(mode) {
    if (!net) return;
    const next = mode === 1 || mode === 2 || mode === 3 ? mode : 0;
    const hadStream = !!vSt.stream;

    if (next === 0) {
      vSt.mic = 0; vSt.pttDown = false;
      stopVadLoop();
      if (vSt.stream) { vSt.stream.getTracks().forEach(t => t.stop()); vSt.stream = null; }
      for (const uid of [...vSt.peers.keys()]) { voiceSend(uid, { k: "vb" }); voiceClosePeer(uid); }
      try { await net.setMe({ mic: 0 }); } catch (e) {}
      updateVoiceBtnUi();
      if (!playing) drawPlayers();
      return;
    }

    if (next === 1 || next === 3) {
      if (!vSt.stream) {
        try {
          vSt.stream = await openMicStream();
          const aInfo = attachAnalyser(vSt.stream);
          if (aInfo) { vSt.localAna = aInfo.ana; vSt.localData = aInfo.data; }
        } catch (e) {
          const msg = e && e.noApi
            ? "🔒 보안 주소(https)가 아니라서 마이크가 막혀 '🎧 듣기만'으로 연결할게요"
            : "마이크를 열 수 없어 '🎧 듣기만'으로 연결할게요";
          if (window.Cozy && Cozy.toast) Cozy.toast(msg, 2800);
          return setVoice(2);
        }
      } else {
        await refreshVoiceDevices();
      }
      vSt.pttDown = false;
      vSt.stream.getAudioTracks().forEach(t => { t.enabled = (next === 1); });
    } else if (next === 2 && vSt.stream) {
      vSt.pttDown = false;
      vSt.stream.getAudioTracks().forEach(t => { t.enabled = false; });
    }

    const upgradingFromListen = !hadStream && (next === 1 || next === 3) && vSt.peers.size > 0;
    vSt.mic = next;
    startVadLoop();
    try { await net.setMe({ mic: next }); } catch (e) {}
    if (upgradingFromListen) {
      const oldUids = [...vSt.peers.keys()];
      for (const uid of oldUids) { voiceSend(uid, { k: "vb" }); voiceClosePeer(uid); }
      for (const uid of oldUids) voiceEnsurePeer(uid, true);
    } else {
      reconcileVoicePeers();
    }
    updateVoiceBtnUi();
    if (!playing) drawPlayers();
  }
  function togglePeerMute(uid) {
    if (vSt.muted.has(uid)) vSt.muted.delete(uid); else vSt.muted.add(uid);
    const vp = vSt.peers.get(uid);
    if (vp && vp.audio) vp.audio.muted = vSt.muted.has(uid);
    renderVoicePan();
  }
  function sendVoiceReq(uid) {
    if (!net) return;
    const now = Date.now();
    if (now - (vSt.reqCool.get(uid) || 0) < 4000) {
      if (window.Cozy && Cozy.toast) Cozy.toast("잠시 뒤에 다시 요청해 주세요", 1400);
      return;
    }
    vSt.reqCool.set(uid, now);
    voiceSend(uid, { k: "vrq", name: (me && me.name) || "친구" });
    const targetNm = (net.players && net.players[uid] && net.players[uid].name) || "친구";
    if (window.Cozy && Cozy.toast) Cozy.toast(`📞 ${targetNm}님에게 음성 대화 요청을 보냈어요`, 1800);
  }
  async function onVoiceSys(a, b) {
    const m = b && typeof b === "object" ? b : a;
    const from = (b && typeof b === "object" && typeof a === "string") ? a : (m && m.from);
    if (!m || !from || !net || from === net.uid) return;
    if (m.k === "vrq") {
      if (vSt.mic === 1) return;
      showVoiceToast(
        `<div>📞 <b>${esc(m.name || "친구")}</b>님이 음성 대화를 요청했어요!</div>
         <div class="btns">
           <button type="button" class="arn-vbtn on" data-va="1">🎤 수락하고 켜기</button>
           <button type="button" class="arn-vbtn ls" data-va="2">🎧 듣기만</button>
           <button type="button" class="arn-vbtn" data-va="no">거절</button>
         </div>`,
        btn => {
          const a0 = btn.dataset.va;
          if (a0 === "1" || a0 === "2") setVoice(Number(a0));
          else voiceSend(from, { k: "vrq_no", name: (me && me.name) || "친구" });
        }
      );
    } else if (m.k === "vrq_no") {
      if (window.Cozy && Cozy.toast) Cozy.toast(`🔕 ${m.name || "친구"}님이 지금은 음성이 어렵대요`, 2400);
    } else if (m.k === "vo") {
      if (!vSt.mic) return;
      voiceClosePeer(from);
      const vp = await voiceEnsurePeer(from, false);
      if (!vp || !net || !vSt.mic) return;
      try {
        await vp.pc.setRemoteDescription({ type: "offer", sdp: m.sdp });
        for (const c of vp.iceWait.splice(0)) await vp.pc.addIceCandidate(c).catch(() => {});
        const ans = await vp.pc.createAnswer();
        ans.sdp = lowLatSdp(ans.sdp);
        await vp.pc.setLocalDescription(ans);
        voiceSend(from, { k: "va", sdp: ans.sdp });
      } catch (e) {}
    } else if (m.k === "va") {
      const vp = vSt.peers.get(from);
      if (!vp) return;
      try {
        await vp.pc.setRemoteDescription({ type: "answer", sdp: m.sdp });
        for (const c of vp.iceWait.splice(0)) await vp.pc.addIceCandidate(c).catch(() => {});
      } catch (e) {}
    } else if (m.k === "vi") {
      let cand; try { cand = JSON.parse(m.cand); } catch (e) { return; }
      const vp = vSt.peers.get(from);
      if (!vp) {
        const q = vSt.preIce.get(from) || [];
        if (q.length < 30) { q.push(cand); vSt.preIce.set(from, q); }
        return;
      }
      if (vp.pc.remoteDescription) vp.pc.addIceCandidate(cand).catch(() => {});
      else vp.iceWait.push(cand);
    } else if (m.k === "vb") {
      vSt.preIce.delete(from);
      voiceClosePeer(from);
    }
  }
  function onVoicePlayers(pl) {
    if (!net) return;
    const pMap = pl || {};
    const newlyOn = [];
    Object.entries(pMap).forEach(([uid, p]) => {
      if (uid === net.uid) return;
      if (p && p.mic > 0) {
        if (!vSt.knownOn.has(uid)) {
          vSt.knownOn.add(uid);
          newlyOn.push(p.name || "친구");
        }
      } else {
        vSt.knownOn.delete(uid);
      }
    });
    if (newlyOn.length && vSt.mic === 0) {
      const who = newlyOn.length === 1 ? newlyOn[0] : `${newlyOn[0]} 외 ${newlyOn.length - 1}명`;
      showVoiceToast(
        `<div>🔊 <b>${esc(who)}</b>님이 음성 대화를 켰어요!</div>
         <div class="btns">
           <button type="button" class="arn-vbtn on" data-va="1">🎤 나도 켜기</button>
           <button type="button" class="arn-vbtn ls" data-va="2">🎧 듣기만</button>
           <button type="button" class="arn-vbtn" data-va="0">닫기</button>
         </div>`,
        btn => {
          const a0 = btn.dataset.va;
          if (a0 === "1" || a0 === "2") setVoice(Number(a0));
        }
      );
    }
    vSt.initChecked = true;
    reconcileVoicePeers();
    updateVoiceBtnUi();
  }
  function voiceOff() {
    vSt.mic = 0;
    vSt.pttDown = false;
    stopVadLoop();
    vSt.knownOn.clear();
    vSt.muted.clear();
    vSt.vols.clear();
    vSt.preIce.clear();
    vSt.reqCool.clear();
    vSt.initChecked = false;
    if (vSt.stream) { vSt.stream.getTracks().forEach(t => t.stop()); vSt.stream = null; }
    for (const uid of [...vSt.peers.keys()]) voiceClosePeer(uid);
    if (vSt.tab) vSt.tab.hidden = true;
    if (vSt.pttBtn) { vSt.pttBtn.hidden = true; vSt.pttBtn.classList.remove("live"); }
    if (vSt.pan) vSt.pan.hidden = true;
    if (vSt.bub) { vSt.bub.innerHTML = ""; vSt.bub.hidden = true; }
  }
  function onChat(c) {
    if (!chat || !c || !c.m) return;
    const mine = net && c.u === net.uid;
    const d = document.createElement("div"); if (mine) d.className = "me";
    d.innerHTML = `<b>${esc(c.n || "?")}</b>${esc(c.m)}`;
    chat.log.appendChild(d); while (chat.log.children.length > 60) chat.log.firstChild.remove();
    chat.log.scrollTop = 1e9;
    if (mine || Date.now() < chat.quietUntil || chat.pan.classList.contains("inl")) return;   // 대기실(펼친 채팅)에선 말풍선 없이
    if (chat.pan.hidden) { chat.unread++; chat.badge(); }
    const b = document.createElement("div"); b.innerHTML = `<b>${esc(c.n || "?")}</b>${esc(c.m)}`;
    chat.bub.appendChild(b); while (chat.bub.children.length > 3) chat.bub.firstChild.remove();
    setTimeout(() => b.remove(), 4500);
  }

  const show = () => { chatDock(null); style(); if (!ov) { ov = document.createElement("div"); ov.className = "arn-ov"; ov.innerHTML = '<div class="arn-box"></div>'; document.body.appendChild(ov); box = ov.firstChild; } ov.hidden = false; };
  const hide = () => { chatDock(null); clearList(); if (ov) ov.hidden = true; };
  const setUrlRoom = code => { try { const u = new URL(location.href); if (!code || u.searchParams.get("room") !== code) u.searchParams.delete("rk"); if (code) u.searchParams.set("room", code); else u.searchParams.delete("room"); history.replaceState(null, "", u.pathname + (u.search || "") + u.hash); } catch (e) {} if (!code && window.Gate && Gate.roomLinkEnded) Gate.roomLinkEnded(); };

  async function myName() {
    if (window.GME && !Arena.mock) {
      if (!GME.me && ov) ov.hidden = true;
      me = await GME.ensure(Arena.db());
      if (!me) return null;
      if (ov) ov.hidden = false;
      return me.name;
    }
    let n = ""; try { n = localStorage.getItem("game.arena.name") || ""; } catch (e) {}
    me = { name: n || "친구" + Math.floor(Math.random() * 90 + 10) }; return me.name;
  }

  // ── 첫 화면: 방 만들기(관리자·허용된 기기 — 아니면 누를 때 기기 허용 창) · 코드로 들어가기 · 열린 방
  function home(msg = "") {
    show(); clearList();
    const canHost = Arena.canHost !== false;
    const isAdmin = !!Arena.isAdmin;
    box.innerHTML = `<button class="arn-x" id="arLeave" data-x aria-label="닫기">✕</button>
      <h2>친구랑 ${esc(opt.title)}</h2>
      <div class="arn-me">👤 <b>${esc(me ? me.name : "")}</b>${canHost ? '<span style="font-size:12px;background:rgba(63,174,122,.16);color:#2d8a5e;padding:3px 8px;border-radius:99px;white-space:nowrap">✅ 방 만들기 가능</span>' : ''}${window.GME && !Arena.mock ? '<button data-rename>이름 바꾸기</button>' : ""}</div>
      <button class="arn-btn${canHost ? " pri" : ""}" id="arCreate" data-host>🏠 방 만들기 (친구 초대)</button>
      ${canHost ? `<button class="arn-btn tv" id="arCreateTv" data-host-tv>📺 TV 중계 방 만들기 (PC→TV · 폰 참가)</button>` : ""}
      ${canHost ? `<details class="arn-opts" data-newopt><summary>🔐 제목·비밀번호 <small>(선택) 안 적으면 누구나</small></summary><div class="arn-optb">
        <input class="arn-fld" data-ntitle maxlength="20" placeholder="방 제목 (비우면 ‘${esc(me ? me.name : "")}의 방’)" autocomplete="off" enterkeyhint="next">
        <input class="arn-fld" data-npw maxlength="8" placeholder="비밀번호 (영문·숫자 4~8자, 비우면 없음)" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">
        <p class="arn-soft">비밀번호를 걸면 목록·코드로 들어올 때 비밀번호를 물어요. 초대 링크로 오면 안 물어요.</p></div></details>` : ""}
      ${canHost ? "" : `<p class="arn-soft" style="margin-top:-6px">방 만들기는 허용된 기기만 돼요. 친구가 보낸 <b>방 링크</b>나 <b>코드</b>로는 바로 들어갈 수 있어요.</p>`}
      <div class="arn-row"><input class="arn-code" maxlength="20" placeholder="방 코드 또는 방 이름 (예: 베니)" autocomplete="off" spellcheck="false" enterkeyhint="go"><button class="arn-btn" data-join>들어가기</button></div>
      <div class="arn-msg">${esc(msg)}</div>
      ${window.GRank ? `<button class="arn-btn" data-rank>🏆 ${esc(opt.title)} 랭킹</button>` : ""}
      <p class="arn-soft">열린 방</p><div class="arn-list"><p class="arn-soft">찾는 중…</p></div>
      ${isAdmin && !Arena.mock && window.Gate && Gate.openAdminModal ? `<div style="border-top:1px solid var(--line,rgba(0,0,0,.08));padding-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="arn-soft" style="font-size:12.5px">👑 다른 기기 허용하기 (코드·요청)</span><button class="arn-btn" data-admin style="padding:8px 12px;font-size:13px">기기 관리</button></div>` : ""}`;
    const inp = box.querySelector(".arn-code");
    inp.addEventListener("keydown", e => { if (e.key === "Enter") box.querySelector("[data-join]").click(); });
    const draw = async () => {
      const el = box && box.querySelector(".arn-list"); if (!el) return;
      let rows = [];
      try { rows = await Arena.listRooms(opt.game); } catch (e) { el.innerHTML = `<p class="arn-soft">목록을 못 불러왔어요</p>`; return; }
      if (!box || !box.contains(el)) return;
      el.innerHTML = rows.length ? rows.map(r => {
        const full = r.n >= r.max, busy = r.ph === "play";
        const state = r.empty ? "빈 방" : busy ? "게임 중" : full ? "꽉 참" : "기다리는 중";
        const btn = r.empty
          ? `<button class="arn-btn" data-del="${esc(r.code)}">지우기</button>`
          : busy
            ? `<button class="arn-btn tvsm" data-watch="${esc(r.code)}">📺 구경하기</button>`
            : `<div class="arn-rbtns"><button class="arn-btn" data-code="${esc(r.code)}" ${full ? "disabled" : ""}>들어가기</button><button class="arn-btn tvsm" data-watch="${esc(r.code)}" title="TV 중계·구경으로 미리 들어가기">📺 구경</button></div>`;
        const nm = r.ti ? esc(r.ti) : esc(r.h || "?") + "의 방";
        return `<div class="arn-room"><div class="who"><b>${r.lk ? "🔒 " : ""}${nm}</b><span>${r.ti ? esc(r.h || "?") + " · " : ""}${esc(state)} · ${r.n}/${r.max}명${r.w ? ` · 📺 ${r.w}` : ""}${r.m ? " · " + esc(r.m) : ""}</span></div>${btn}</div>`;
      }).join("") : `<p class="arn-soft">${canHost ? "아직 열린 방이 없어요. 방을 만들고 친구에게 초대 링크를 보내 보세요." : "지금 열린 방이 없어요. 초대 링크나 방 코드를 받으면 들어갈 수 있어요."}</p>`;
    };
    draw(); listT = setInterval(draw, 4000);
  }

  // ── 대기실
  function lobby() {
    show(); clearList(); updateTvBar();
    if (window.Gate && Gate.setActivity && net) Gate.setActivity({ act: "room", room: net.code });
    const isHost = net.isHost;
    box.innerHTML = `<button class="arn-x" data-leave aria-label="나가기">✕</button>
      <h2>${esc(opt.title)} 대기실</h2>
      <div class="arn-rt" data-rt></div>
      <div class="arn-big arn-invite" data-invbox>
        <div class="arn-inv-left">
          <span>방 코드</span>
          <b id="arCode">${esc(net.code)}</b>
          <small>폰으로 QR 찍어 바로 입장</small>
        </div>
        <button type="button" class="arn-qrbtn" data-qrzoom aria-label="방 초대 QR 코드 크게 보기" title="눌러서 QR 크게 보기"></button>
      </div>
      <button class="arn-btn" data-share>🔗 초대 링크 보내기</button>
      <div data-tvbox></div>
      ${isHost ? `<details class="arn-opts" data-acc><summary>🔐 방 제목·비밀번호 <small data-accsum></small></summary><div class="arn-optb">
        <input class="arn-fld" data-atitle maxlength="20" placeholder="방 제목 (비우면 ‘${esc(me ? me.name : "")}의 방’)" autocomplete="off">
        <input class="arn-fld" data-apw maxlength="8" placeholder="비밀번호 (영문·숫자 4~8자, 비우면 없음)" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button class="arn-btn" type="button" data-accsave>저장</button>
        <p class="arn-soft" data-accmsg>초대 링크로 오면 비밀번호 없이 들어와요. 이미 앉은 사람은 그대로예요.</p></div></details>` : ""}
      <div class="arn-head"><span>참가자</span><span data-count></span></div>
      <div class="arn-vbar" data-lvoice></div>
      <div class="arn-list" data-pl></div>
      <div class="arn-desc" data-desc hidden></div>
      <div data-lchat></div>
      <details class="arn-opts" data-opts${optsOpen ? " open" : ""}><summary>⚙️ 설정 <small data-sum></small></summary><div class="arn-optb">
        <div class="arn-set" data-set></div>
        ${opt.coach ? `<div data-coach></div>` : ""}
      </div></details>
      <div class="arn-msg" data-msg></div>
      ${isHost ? `<button class="arn-btn pri" id="arStart" data-start disabled>시작하기</button>` : `<p class="arn-wait">방장이 시작하면 바로 시작돼요</p>`}
      <button class="arn-btn" id="arLeave" data-leave>나가기</button>`;
    const det = box.querySelector("[data-opts]"); det.addEventListener("toggle", () => { optsOpen = det.open; });
    drawQr(); drawTvToggle(); drawPlayers(); drawSettings(); drawCoach(); drawAccess(true); updateVoiceBtnUi();
    chatDock(box.querySelector("[data-lchat]"));
  }
  function drawQr() {
    if (!box || !net) return;
    const btn = box.querySelector("[data-qrzoom]"); if (!btn) return;
    btn.innerHTML = qrSvg(Arena.inviteUrl(net.code), `방 ${net.code} 초대 QR 코드`);
  }
  function drawTvToggle() {
    if (!box || !net) return;
    const el = box.querySelector("[data-tvbox]"); if (!el) return;
    const on = isMeWatch(), host = net.isHost;
    const title = host ? "📺 TV 중계 전용 (자리 비우고 중계만)" : "📺 TV 중계(구경)로 보기";
    const sub = host
      ? (on ? "켜짐 · TV 화면은 숨은 패 가림 · 폰 참가자만 플레이해요" : "켜면 방장 PC는 TV 중계만 맡고 폰들끼리 플레이해요")
      : (on ? "켜짐 · 자리에 안 앉고 중계 화면으로 봐요" : "켜면 대기실부터 구경(TV 중계)으로 들어가요");
    let inp = el.querySelector("#arnTvSw");
    if (inp) {
      inp.checked = on;
      const tEl = el.querySelector("[data-tvt]"), sEl = el.querySelector("[data-tvs]");
      if (tEl) tEl.textContent = title;
      if (sEl) sEl.textContent = sub;
      return;
    }
    el.innerHTML = `<label class="arn-coach arn-tvsw" for="arnTvSw"><span><b data-tvt style="font-weight:700">${title}</b><small data-tvs>${sub}</small></span><input id="arnTvSw" type="checkbox" switch role="switch" data-tv-sw ${on ? "checked" : ""}><i class="arn-sw" aria-hidden="true"></i></label>`;
    inp = el.querySelector("#arnTvSw");
    inp.addEventListener("change", () => {
      if (!net || playing) return;
      const wantWatch = !!inp.checked;
      const msg = box.querySelector("[data-msg]");
      if (!wantWatch && seatedIds().length >= maxOf()) {
        inp.checked = true;
        if (msg) msg.textContent = `플레이어 자리가 꽉 찼어요 (최대 ${maxOf()}명)`;
        return;
      }
      if (msg) msg.textContent = "";
      net.setMe({ watch: wantWatch ? 1 : null });
      drawTvToggle();
      drawPlayers();
    });
  }
  // 방 제목·🔒 표시 (모두) + 방장 입력칸 (처음 한 번만 채움 — 치는 도중 meta 가 와도 안 지워지게)
  const accOf = () => { const m = (net && net.meta) || {}, a = (net && net.isHost && net.access) || null; return { title: m.title || "", lock: !!m.lock, pw: (a && a.pw) || "" }; };
  function drawAccess(fill) {
    if (!box || !net) return; const rt = box.querySelector("[data-rt]"); if (!rt) return;
    const a = accOf();
    rt.textContent = a.title ? (a.lock ? "🔒 " : "") + a.title : a.lock ? "🔒 비밀번호 방" : "";
    const sum = box.querySelector("[data-accsum]"); if (sum) sum.textContent = a.lock ? "🔒 비밀번호 있음" : a.title ? "비밀번호 없음" : "";
    if (fill && net.isHost) { const t = box.querySelector("[data-atitle]"), p = box.querySelector("[data-apw]"); if (t) t.value = a.title; if (p) p.value = a.pw; }
  }
  async function saveAccess() {
    if (!net || !net.isHost || !net.setAccess) return;
    const t = box.querySelector("[data-atitle]"), p = box.querySelector("[data-apw]"), m = box.querySelector("[data-accmsg]"); if (!t || !p) return;
    const say = (txt, bad) => { if (m) { m.textContent = txt; m.style.color = bad ? "var(--bad,#e5536b)" : "var(--good,#3fae7a)"; } };
    if (p.value.trim() && !Arena.okPw(p.value)) { say("비밀번호는 영문·숫자 4~8자로 적어 주세요", true); return; }
    try { await net.setAccess({ title: t.value, pw: p.value.trim() ? Arena.normPw(p.value) : "" }); drawAccess(true); drawQr(); say(p.value.trim() ? "저장했어요. 목록·코드로 오는 사람은 비밀번호를 물어요" : "저장했어요. 누구나 들어올 수 있어요"); }
    catch (e) { say("저장하지 못했어요: " + e.message, true); }
  }
  let optsOpen = false;                                       // 설정은 접어 두고 한 줄 요약만 (펼친 걸 기억)
  function drawSum() {
    const el = box && box.querySelector("[data-sum]"); if (!el) return;
    const c = curCfg(), parts = [];
    try { const l = opt.settings && opt.settings.label ? opt.settings.label(c) : opt.renderConfig ? opt.renderConfig(c) : ""; if (l) parts.push(String(l)); } catch (e) {}
    if (opt.coach) parts.push(`🧑‍🏫 ${c.coach ? "켬" : "끔"}`);
    el.textContent = parts.join(" · ");
    const det = box.querySelector("[data-opts]"), set = box.querySelector("[data-set]");
    if (det) det.hidden = !opt.coach && !(set && set.childNodes.length);
  }
  const maxOf = () => (net && net.meta && net.meta.max) || opt.max || opt.maxPlayers || 2;
  const minOf = () => opt.min || opt.minPlayers || 2;
  const curCfg = () => (net && net.meta && net.meta.cfg) || cfg || (opt.settings && opt.settings.defaults) || {};
  // 게임이 새 설정을 만들 때도 공통 설정(AI 선생님)은 그대로 이어감
  const keepCommon = next => { const c = curCfg(); next = { ...(next || {}) }; if (opt.coach && !("coach" in next)) next.coach = !!c.coach; return next; };
  // 실제 인원 (구경꾼 제외)
  const seatedIds = () => { const pl = (net && net.players) || {}; return Object.keys(pl).filter(u => !(pl[u] && pl[u].watch)); };
  function describe(n) {
    if (typeof opt.describe !== "function") return null;
    try {
      const r = opt.describe(n, curCfg());
      if (r == null || r === "") return null;
      return typeof r === "object" ? { text: String(r.text || ""), ok: r.ok !== false } : { text: String(r), ok: true };
    } catch (e) { console.error(e); return null; }
  }
  function drawPlayers() {
    if (!box || !net) return; const el = box.querySelector("[data-pl]"); if (!el) return;
    const pl = net.players || {}, host = net.meta && net.meta.host, peers = net.isHost ? new Map(net.peers()) : null;
    const ids = Object.keys(pl).sort((a, b) => (b === host) - (a === host) || (pl[a].t || 0) - (pl[b].t || 0));
    el.innerHTML = ids.map(uid => {
      const p = pl[uid] || {}, mine = uid === net.uid;
      const dot = uid === host ? "" : peers ? `<span class="dot ${peers.get(uid) ? "ok" : "slow"}" title="${peers.get(uid) ? "직접 연결" : "서버 경유"}"></span>` : "";
      const vm = mine ? vSt.mic : (p.mic || 0);
      const micBadge = vm === 1 ? '<span class="vmic">🎤</span>' : vm === 3 ? '<span class="vmic">🎙️</span>' : vm === 2 ? '<span class="vmic ls">🎧</span>' : "";
      const vreqBtn = !mine && vm === 0 ? `<button type="button" class="vreq" data-vreq="${esc(uid)}" title="음성 대화 요청">📞 요청</button>` : "";
      return `<div class="arn-pl">${uid === host ? "👑" : "🙂"} <b>${esc(p.name || "?")}</b>${mine ? "<i>나</i>" : ""}${p.watch ? '<span class="tvb">📺 중계</span>' : ""}${micBadge}${dot}${vreqBtn}${net.isHost && !mine ? `<button class="kick" data-kick="${esc(uid)}">내보내기</button>` : ""}</div>`;
    }).join("");
    const n = seatedIds().length, w = Object.keys(pl).length - n, min = minOf(), max = maxOf();
    const cnt = box.querySelector("[data-count]"); if (cnt) cnt.textContent = (min === max ? `${n}/${max}명` : `${n}명 · ${min}~${max}명까지`) + (w ? ` · 📺 ${w}` : "");
    const d = describe(n), dEl = box.querySelector("[data-desc]");
    if (dEl) { dEl.hidden = !d || !d.text; if (d) { dEl.textContent = d.text; dEl.classList.toggle("no", !d.ok); } }
    const btn = box.querySelector("[data-start]");
    if (btn) {
      const okDesc = !d || d.ok, tvHost = isMeWatch();
      btn.disabled = n < min || !okDesc;
      btn.textContent = n < min
        ? (tvHost ? `폰 참가자를 기다리는 중 (${n}/${min}명)` : `친구를 기다리는 중 (${n}/${min}명)`)
        : !okDesc ? "지금 인원으로는 못 해요" : `시작하기 (${n}명${tvHost ? " · 📺 TV 중계" : ""})`;
    }
    drawTvToggle();
  }
  function drawSettings() {
    if (!box || !net) return; const el = box.querySelector("[data-set]"); if (!el) return;
    const c = curCfg();
    if (opt.settings && opt.settings.render) {
      el.innerHTML = "";
      opt.settings.render(el, c, net.isHost, patch => { if (!net.isHost) return; cfg = { ...c, ...patch }; net.setPhase("lobby", cfg); drawSettings(); });
    } else if (opt.buildConfig && opt.buildConfig.length >= 1 && net.isHost) {
      if (!el._built) {                                       // 한 번만 그림 (다시 그리면 고른 값이 처음으로 돌아가고 듣기가 겹침) — 아래 요약은 매번
        el._built = true; el.innerHTML = "";
        const fn = opt.buildConfig(el);
        if (typeof fn === "function") {
          opt._getBuiltCfg = fn;
          const upd = () => setTimeout(() => { if (!net || !net.isHost || playing) return; cfg = keepCommon(fn()); net.setPhase("lobby", cfg); }, 0);
          el.addEventListener("click", upd); el.addEventListener("change", upd);
          upd();                                              // 보이는 값 = 쓰는 값 (대기실로 돌아왔을 때도)
        }
      }
    } else if (opt.extraOptionsHtml && net.isHost) {
      if (!el._built) {
        el._built = true; el.innerHTML = opt.extraOptionsHtml;
        el.addEventListener("change", () => {
          if (opt.buildConfig) { cfg = keepCommon(opt.buildConfig()); net.setPhase("lobby", cfg); }
        });
      }
    } else if (opt.renderConfig) {
      el.innerHTML = `<p class="arn-soft" style="text-align:center">${esc(opt.renderConfig(c))}</p>`;
    } else el.innerHTML = "";
    drawPlayers(); drawSum();                                 // 설정이 바뀌면 describe 글·요약도 다시
  }
  // 'AI 선생님 (모두에게 보이기)' — 방장만 바꾸고, 친구는 보기만
  function drawCoach() {
    if (!box || !net || !opt.coach) return; const el = box.querySelector("[data-coach]"); if (!el) return;
    const on = !!curCfg().coach;
    drawSum();
    if (net.isHost) {
      const inp = el.querySelector("input");
      if (inp) { inp.checked = on; return; }
      el.innerHTML = `<label class="arn-coach"><span>🧑‍🏫 AI 선생님 (모두에게 보이기)<small>켜면 모두의 화면에 추천 수와 까닭이 떠요</small></span><input type="checkbox" data-coach-sw ${on ? "checked" : ""}><i class="arn-sw" aria-hidden="true"></i></label>`;
      el.querySelector("input").addEventListener("change", e => {
        if (!net || !net.isHost) return;
        cfg = { ...curCfg(), coach: !!e.target.checked }; net.setPhase("lobby", cfg);
      });
    } else {
      el.innerHTML = `<div class="arn-coach ro"><span>🧑‍🏫 AI 선생님 (모두에게 보이기)<small>방장이 정해요</small></span><b class="st" style="color:${on ? "var(--good,#3fae7a)" : "var(--soft,#94a3b8)"}">${on ? "켜짐" : "꺼짐"}</b></div>`;
    }
  }
  const ctx = () => ({ net, role: net.isHost ? "host" : "guest", code: net.code, cfg: (net.meta && net.meta.cfg) || cfg, players: net.players, uid: net.uid, name: me && me.name });

  // ↩️ 방에 있는 동안 뒤로 가기(폰 뒤로·브라우저 뒤로)는 두 번 눌러야 나감 — 한 번은 실수로 튕기지 않게 (11-01 베니 님)
  let backArmed = false, backAt = 0;
  function onBack() {
    if (!net) { backArmed = false; return; }
    if (Date.now() - backAt < 2000) { backArmed = false; end(""); return; }   // 두 번째: 방에서 나가 게임 첫 화면으로 (사이트는 그대로)
    backAt = Date.now();
    try { history.pushState({ arnGuard: 1 }, ""); } catch (e) {}
    try { if (window.Cozy && Cozy.toast) Cozy.toast("↩️ 한 번 더 누르면 방에서 나가요", 1800); else { const m = box && box.querySelector("[data-msg]"); if (m) m.textContent = "↩️ 한 번 더 누르면 방에서 나가요"; } } catch (e) {}
  }
  function armBack() {
    if (window.BackNav) return;                               // 모든 게임 공통 뒤로(common/backnav.js)가 있으면 그쪽이 맡음 (두 번 누르기·창 닫기)
    if (backArmed) return; backArmed = true;
    try { history.pushState({ arnGuard: 1 }, ""); } catch (e) {}
  }
  addEventListener("popstate", () => { if (backArmed) onBack(); });

  function wire() {
    offs.forEach(f => f()); offs = [];
    armBack();
    chatOn(); voiceUiInit(); offs.push(net.on("chat", onChat)); offs.push(net.on("sys", onVoiceSys));
    if (net.isHost) {
      logStart(); offs.push(net.on("players", logPlayers)); offs.push(net.on("chat", logChat));
      offs.push(net.on("p2p", (uid, o) => { if (log && uid) logSafe(log.child(`players/${uid}`).update({ p2p: o ? 1 : 0 })); connBadge(); }));
    } else offs.push(net.on("p2p", () => connBadge()));
    connBadge();
    offs.push(net.on("players", pl => { onVoicePlayers(pl); if (!playing) drawPlayers(); }));
    if (net.isHost) offs.push(net.on("p2p", () => { if (!playing) drawPlayers(); }));
    offs.push(net.on("meta", m => {
      if (!m) return;
      if (m.phase === "play" && !playing) { playing = true; hide(); logMatch(); connBadge(); updateVoiceBtnUi(); updateTvBar(); if (window.Gate && Gate.setActivity && net) Gate.setActivity({ act: "play", room: net.code }); opt.onStart && opt.onStart(ctx()); }
      else if (m.phase === "lobby" && playing) { playing = false; opt.onLobby && opt.onLobby(ctx()); updateVoiceBtnUi(); updateTvBar(); lobby(); }
      else if (!playing) { drawSettings(); drawCoach(); drawAccess(false); }
    }));
    if (!net.isHost) {
      offs.push(net.on("closed", () => end("방장이 방을 닫았어요")));
      offs.push(net.on("kicked", () => end("방장이 방에서 내보냈어요")));
      offs.push(net.on("conn", (c, why) => { const m = box && box.querySelector("[data-msg]"); if (m && !playing) m.textContent = c ? "" : why || ""; }));
    }
  }
  function end(why) {
    backArmed = false;
    logEnd();
    const was = net; net = null; playing = false; offs.forEach(f => f()); offs = []; chatOff(); voiceOff();
    if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "lobby", room: "" });
    if (was) was.leave();
    setUrlRoom(null);
    hide();
    opt.onLeave && opt.onLeave(why || "");
    if (why) { home(why); }
  }

  let draft = { title: "", pw: "", watch: false };                          // 방 만들기 창에서 적은 제목·비밀번호·TV 중계 여부 (기기 허용 창을 거쳐도 남음)
  async function doHost() {
    const b = box.querySelector(draft.watch ? "[data-host-tv]" : "[data-host]"); if (b) { b.disabled = true; b.textContent = "방 만드는 중…"; }
    try {
      let built = {};
      if (opt.buildConfig) {
        if (opt.buildConfig.length >= 1) {
          const tmp = document.createElement("div");
          const fn = opt.buildConfig(tmp);
          built = typeof fn === "function" ? fn() : (fn || {});
        } else {
          built = opt.buildConfig() || {};
        }
      }
      cfg = { ...(opt.settings && opt.settings.defaults || {}), ...built, ...(cfg || {}) };
      if (opt.coach) cfg.coach = false;                       // 새 방은 AI 선생님 꺼진 채로 시작
      const acc = draft; draft = { title: "", pw: "", watch: false };
      net = await Arena.host(opt.game, { name: me.name, me: me.pid ? { pid: me.pid } : {}, cfg, max: opt.max || opt.maxPlayers || 2, label: (opt.settings && opt.settings.label) || opt.renderConfig, title: acc.title, pw: acc.pw, watch: !!acc.watch });
      playing = false; wire(); setUrlRoom(net.code); lobby();
    } catch (e) { home("방을 못 만들었어요: " + e.message); }
  }
  // 방 만들기 권한이 없으면 기기 허용 창(Gate) → 허용되면 바로 방 만들기
  async function tryHost() {
    if (Arena.canHost !== false) return doHost();
    if (!window.Gate || !Gate.requestHost) { home("방 만들기는 허용된 기기만 돼요. 친구에게 방 링크를 받아 주세요"); return; }
    if (ov) ov.hidden = true;
    let ok = false;
    try { ok = await Gate.requestHost({ game: opt.game, title: opt.title }); } catch (e) { console.warn(e); }
    if (ok && Arena.refreshPerms) { try { await Arena.refreshPerms(); } catch (e) {} }
    if (net) return;                                          // 그 사이 다른 방에 들어감
    if (ok && Arena.canHost !== false) { show(); doHost(); }
    else home(ok ? "허용은 됐는데 확인이 늦어요. 잠시 뒤 다시 눌러 주세요" : "");
  }
  // 🔒 비밀번호 방: 링크·저장된 열쇠로 못 들어가면 물어봄 (틀리면 다시)
  let pendingWatch = false;
  function askPw(code, msg, watch) {
    pendingWatch = !!watch;
    show();
    box.innerHTML = `<button class="arn-x" data-x aria-label="닫기">✕</button><h2>🔒 비밀번호</h2>
      <p class="arn-soft">방 ${esc(code)} 은(는) 비밀번호가 있어요. 방장에게 물어보거나, 방장이 보낸 초대 링크로 들어오세요. (구경도 같아요)</p>
      <input class="arn-fld" data-pw maxlength="8" placeholder="비밀번호" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
      <div class="arn-msg" data-msg>${esc(msg || "")}</div>
      <div class="arn-row"><button class="arn-btn" data-pwno>취소</button><button class="arn-btn pri" data-pwgo="${esc(code)}" style="flex:1">${pendingWatch ? "📺 구경 입장" : "들어가기"}</button></div>`;
    const inp = box.querySelector("[data-pw]");
    inp.addEventListener("keydown", e => { if (e.key === "Enter") box.querySelector("[data-pwgo]").click(); });
    setTimeout(() => { try { inp.focus(); } catch (e) {} }, 50);
  }
  async function doJoin(code, pw, watch) {
    code = Arena.cleanCode(code);
    if (code.length !== 4) { const m = box.querySelector(".arn-msg"); if (m) m.textContent = "코드 4글자를 적어 주세요"; return; }
    show(); box.innerHTML = `<h2>${watch ? "📺 중계 연결 중…" : "들어가는 중…"}</h2><p class="arn-wait">방 ${esc(code)}</p>`;
    try {
      net = await Arena.join(opt.game, code, { name: me.name, me: me.pid ? { pid: me.pid } : {}, pw, watch: !!watch });
      playing = false; wire(); setUrlRoom(net.code);
      if (net.meta && net.meta.phase === "play") { playing = true; hide(); connBadge(); updateVoiceBtnUi(); updateTvBar(); opt.onStart && opt.onStart(ctx()); }   // 판이 이미 진행 중이면 바로 (게임이 알아서 구경·다음 판)
      else lobby();
    } catch (e) {
      net = null;
      if (e && e.needPw) { askPw(code, e.wrong ? e.message : "", watch); return; }   // 방 주소(?room=)는 그대로 둠 — 비밀번호를 맞추면 이어서
      setUrlRoom(null);
      if (e && e.own) Arena.deleteRoom(opt.game, code).catch(() => {});   // 내가 만든 방 (방장이 새로 고침) → 닫고 처음 화면으로
      home(e.message);
    }
  }
  async function share() {
    const url = Arena.inviteUrl(net.code), m = box.querySelector("[data-msg]");
    const text = `${opt.title} 같이 해요! 방 코드 ${net.code}`;
    try { if (navigator.share) { await navigator.share({ title: opt.title, text, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); if (m) { m.style.color = "var(--good,#3fae7a)"; m.textContent = "링크를 복사했어요. 친구에게 붙여 넣어 보내세요"; } }
    catch (e) { if (m) { m.style.color = ""; m.textContent = url; } }
  }

  // 방 코드 또는 방 이름('베니의 방' · '베니')으로 들어가기: 열린 방 목록에서 코드 → 이름 순으로 찾음
  async function findJoin(text) {
    const q = String(text || "").trim(), code = Arena.cleanCode(q), msg = box && box.querySelector(".arn-msg");
    if (!q) { if (msg) msg.textContent = "방 코드나 방 이름을 적어 주세요"; return; }
    let rows = []; try { rows = await Arena.listRooms(opt.game); } catch (e) {}
    const open = rows.filter(r => !r.empty);
    if (code.length === 4 && open.some(r => r.code === code)) return doJoin(code);
    const k = s => String(s || "").toLowerCase().replace(/\s+/g, "").replace(/의방$/, "");
    const kq = k(q), like = s => { const a = k(s); return !!a && !!kq && (a.includes(kq) || kq.includes(a)); };   // 방장 이름 또는 방 제목
    const hit = open.filter(r => like(r.h) || like(r.ti));
    if (hit.length === 1) return doJoin(hit[0].code);
    if (hit.length > 1) { if (msg) msg.textContent = `'${q}' 이름의 방이 ${hit.length}개예요 — 아래 목록에서 골라 주세요`; return; }
    if (code.length === 4 && /^[A-Z0-9]{4}$/.test(q.toUpperCase())) return doJoin(code);   // 목록에 안 보이는 방도 코드로는 시도
    if (msg) msg.textContent = `'${q}' 방을 못 찾았어요`;
  }

  function onClick(e) {
    const t = e.target.closest("button"); if (!t || !ov || !ov.contains(t)) return;
    if (t.matches("[data-x]")) { if (!net) setUrlRoom(null); hide(); opt.onLeave && opt.onLeave(""); }
    else if (t.matches("[data-rename]")) { if (ov) ov.hidden = true; GME.pick(Arena.db(), { canClose: true }).then(m => { if (m) me = m; home(); }); }
    else if (t.matches("[data-host], [data-host-tv]")) {
      const nt = box.querySelector("[data-ntitle]"), np = box.querySelector("[data-npw]");
      draft = { title: nt ? nt.value.trim() : "", pw: np ? np.value.trim() : "", watch: t.matches("[data-host-tv]") };
      if (draft.pw && !Arena.okPw(draft.pw)) { const d = box.querySelector("[data-newopt]"); if (d) d.open = true; const m = box.querySelector(".arn-msg"); if (m) m.textContent = "비밀번호는 영문·숫자 4~8자로 적어 주세요"; return; }
      tryHost();
    }
    else if (t.matches("[data-qrzoom]")) { const inv = box.querySelector("[data-invbox]"); if (inv) inv.classList.toggle("zoom"); }
    else if (t.matches("[data-pwgo]")) { const v = box.querySelector("[data-pw]").value.trim(); if (!v) { const m = box.querySelector("[data-msg]"); if (m) m.textContent = "비밀번호를 적어 주세요"; } else doJoin(t.dataset.pwgo, v, pendingWatch); }
    else if (t.matches("[data-pwno]")) { setUrlRoom(null); home(); }
    else if (t.matches("[data-accsave]")) saveAccess();
    else if (t.matches("[data-join]")) findJoin(box.querySelector(".arn-code").value);
    else if (t.matches("[data-admin]")) { if (window.Gate && Gate.openAdminModal) Gate.openAdminModal(); }
    else if (t.dataset.watch) doJoin(t.dataset.watch, undefined, true);
    else if (t.dataset.code) doJoin(t.dataset.code);
    else if (t.dataset.del) { t.disabled = true; Arena.deleteRoom(opt.game, t.dataset.del).catch(() => {}).then(() => home()); }
    else if (t.matches("[data-rank]")) { if (window.GRank) GRank.open(opt.game); }
    else if (t.matches("[data-share]")) share();
    else if (t.matches("[data-start]")) { if (net && net.isHost) { const c = (net.meta && net.meta.cfg) || cfg; net.setPhase("play", c); } }
    else if (t.dataset.lv != null) setVoice(Number(t.dataset.lv));
    else if (t.dataset.vreq) sendVoiceReq(t.dataset.vreq);
    else if (t.dataset.kick) { if (net && net.isHost) net.kick(t.dataset.kick); }
    else if (t.matches("[data-leave]")) end("");
  }

  async function prepare(o) {
    opt = o; style(); show();
    box.innerHTML = `<button class="arn-x" data-x aria-label="닫기">✕</button><h2>친구랑 ${esc(o.title)}</h2><p class="arn-wait">연결하는 중</p>`;
    if (!ov.dataset.wired) { ov.addEventListener("click", onClick); ov.dataset.wired = "1"; }
    try {
      await Arena.init();
      const picked = await myName();
      if (!picked) { setUrlRoom(null); hide(); opt.onLeave && opt.onLeave(""); return false; }
    } catch (e) {
      show();
      box.innerHTML = `<button class="arn-x" data-x>✕</button><h2>연결하지 못했어요</h2><p class="arn-soft">인터넷 연결을 확인하고 다시 해 주세요. (${esc(e.message)})</p>`;
      return false;
    }
    if (net && net.gone) { offs.forEach(f => f()); offs = []; net = null; playing = false; chatOff(); voiceOff(); }   // 게임 쪽에서 이미 나간 방이면 잊고 새로
    if (net) { playing ? hide() : lobby(); return false; }
    return true;
  }

  async function open(o) {
    if (!(await prepare(o))) return;
    const sp = new URLSearchParams(location.search);
    const code = Arena.roomFromUrl();
    if (code) doJoin(code, undefined, Arena.watchFromUrl && Arena.watchFromUrl());
    else if (sp.get("room") === "host" && sp.get("watch") === "1") {
      draft = { title: "", pw: "", watch: true };
      tryHost();
    } else home();
  }

  async function hostNow(o, hostOpt = {}) {
    if (!(await prepare(o))) return;
    if (hostOpt.cfg && typeof hostOpt.cfg === "object") {
      cfg = { ...(o.settings && o.settings.defaults || {}), ...hostOpt.cfg };
    }
    draft = { title: hostOpt.title || "", pw: hostOpt.pw || "", watch: !!hostOpt.watch };
    tryHost();
  }

  async function joinNow(o, code, joinOpt = {}) {
    if (!(await prepare(o))) return;
    doJoin(code, joinOpt.pw, !!joinOpt.watch);
  }

  window.ArenaUI = { get logSid() { return logSid; },
    open,
    hostNow,
    joinNow,
    currentRoom() {
      if (!net || !opt) return null;
      let rk = "";
      try { rk = new URL(Arena.inviteUrl(net.code)).searchParams.get("rk") || ""; } catch (e) {}
      return { game: opt.game, code: net.code, rk, playing: !!playing };
    },
    toLobby() { if (net && net.isHost) { playing = false; net.setPhase("lobby"); opt.onLobby && opt.onLobby(ctx()); lobby(); } },
    leave() { if (net) end(""); },
    get net() { return net; }, get playing() { return playing; }, get me() { return me; },
    get chatOpen() { return !!(chat && !chat.pan.hidden && !chat.tab.hidden); },
    // 채팅 창 맨 위 한 줄 (게임이 씀: '⏱ 내 차례 12초' 등). hot = 빨갛게 · 빈 글이면 숨김
    chatTip(text, hot) { if (!chat) return; chat.tip.textContent = text || ""; chat.tip.hidden = !text; chat.tip.classList.toggle("hot", !!hot); },
    hasInvite: () => !!Arena.roomFromUrl(),
    checkUrl(fn) {
      const sp = new URLSearchParams(location.search);
      if (Arena.roomFromUrl() || sp.get("room") === "host") {
        setTimeout(() => {
          if (typeof fn === "function") fn();
          else if (fn && typeof fn === "object") open(fn);
        }, 60);
      }
    },
  };
})();
