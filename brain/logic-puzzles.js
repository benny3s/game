/* 베니 두뇌 랩 — 정통 Tatham 식 결정적 논리 퍼즐 2종 (💡 라이트업 / 아카리 · 🌉 다리 잇기 / 하시)
   Node & Browser 공용 UMD 모듈 — 생성 시 해답 보장 + 실시간 규칙 검증 + 힌트 제공 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.BrainLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  // ═══════════════════════════════════════════════════════════
  // 1) 💡 라이트업 (Akari / Light Up)
  //   - grid[r][c]: -2 = 빈칸, -1 = 빈 검은벽, 0..4 = 숫자 검은벽
  //   - player[r][c]: 0 = 비어있음, 1 = 💡 전구, 2 = × 금지표시
  // ═══════════════════════════════════════════════════════════
  function createLightUp(size = 7, seed = Date.now()) {
    const rng = mulberry32(seed);
    const grid = Array.from({ length: size }, () => Array(size).fill(-2));
    // 벽 배치 (~22%, 점대칭으로 깔끔한 레이아웃)
    const wallCount = Math.floor(size * size * 0.11);
    for (let k = 0; k < wallCount; k++) {
      const r = Math.floor(rng() * size), c = Math.floor(rng() * size);
      grid[r][c] = -1;
      grid[size - 1 - r][size - 1 - c] = -1;
    }

    // 해답 전구 배치: 서로 비추지 않으면서 모든 흰 칸을 100% 밝히는 그리디 커버
    const sol = Array.from({ length: size }, () => Array(size).fill(0));
    const lit = Array.from({ length: size }, () => Array(size).fill(false));
    const markLit = (r, c) => {
      lit[r][c] = true;
      for (const [dr, dc] of DIRS) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] === -2) {
          lit[nr][nc] = true; nr += dr; nc += dc;
        }
      }
    };
    const cells = [];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (grid[r][c] === -2) cells.push([r, c]);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    for (const [r, c] of cells) {
      if (!lit[r][c]) {
        sol[r][c] = 1;
        markLit(r, c);
      }
    }

    // 벽에 인접 전구 개수 숫자 부여 (약 75% 벽에 힌트 숫자 표시 → 논리적 단서 풍부)
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== -1) continue;
        let adj = 0;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && sol[nr][nc] === 1) adj++;
        }
        if (rng() < 0.78 || adj >= 2) grid[r][c] = adj;
      }
    }

    const player = Array.from({ length: size }, () => Array(size).fill(0));
    return { size, seed, grid, sol, player };
  }

  function evalLightUp(st) {
    const N = st.size;
    const lit = Array.from({ length: N }, () => Array(N).fill(false));
    const clash = Array.from({ length: N }, () => Array(N).fill(false));
    let clashCount = 0;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (st.grid[r][c] !== -2 || st.player[r][c] !== 1) continue;
        lit[r][c] = true;
        for (const [dr, dc] of DIRS) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < N && nc >= 0 && nc < N && st.grid[nr][nc] === -2) {
            lit[nr][nc] = true;
            if (st.player[nr][nc] === 1) { clash[r][c] = true; clash[nr][nc] = true; clashCount++; }
            nr += dr; nc += dc;
          }
        }
      }
    }

    const wallState = Array.from({ length: N }, () => Array(N).fill('none'));
    let wallBad = 0, unlit = 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const v = st.grid[r][c];
        if (v === -2) { if (!lit[r][c]) unlit++; continue; }
        if (v >= 0) {
          let adj = 0;
          for (const [dr, dc] of DIRS) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < N && nc >= 0 && nc < N && st.player[nr][nc] === 1) adj++;
          }
          if (adj === v) wallState[r][c] = 'ok';
          else if (adj > v) { wallState[r][c] = 'over'; wallBad++; }
          else { wallState[r][c] = 'under'; wallBad++; }
        }
      }
    }
    return { lit, clash, wallState, unlit, clashCount, wallBad, solved: unlit === 0 && clashCount === 0 && wallBad === 0 };
  }

  function hintLightUp(st) {
    const N = st.size;
    // 잘못 놓은 전구 먼저 지적
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (st.grid[r][c] === -2 && st.player[r][c] === 1 && st.sol[r][c] !== 1) {
          return { r, c, action: 'remove', msg: `(${r + 1}행 ${c + 1}열)의 전구를 빼 보세요.` };
        }
      }
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (st.grid[r][c] === -2 && st.sol[r][c] === 1 && st.player[r][c] !== 1) {
          return { r, c, action: 'place', msg: `(${r + 1}행 ${c + 1}열)에 💡 전구를 놓아 보세요!` };
        }
      }
    }
    return null;
  }

  // ═══════════════════════════════════════════════════════════
  // 2) 🌉 다리 잇기 (Hashiwokakero / Hashi)
  //   - islands: [{ id, r, c, target }]
  //   - bridges: Map key "minId-maxId" -> 0 | 1 | 2
  // ═══════════════════════════════════════════════════════════
  function edgeKey(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; }

  function segmentsCross(i1, i2, j1, j2) {
    const h1 = i1.r === i2.r, h2 = j1.r === j2.r;
    if (h1 === h2) return false;
    const hA = h1 ? i1 : j1, hB = h1 ? i2 : j2;
    const vA = h1 ? j1 : i1, vB = h1 ? j2 : i2;
    const hr = hA.r, hcMin = Math.min(hA.c, hB.c), hcMax = Math.max(hA.c, hB.c);
    const vc = vA.c, vrMin = Math.min(vA.r, vB.r), vrMax = Math.max(vA.r, vB.r);
    return vc > hcMin && vc < hcMax && hr > vrMin && hr < vrMax;
  }

  function createHashi(size = 7, targetIslands = 10, seed = Date.now()) {
    const rng = mulberry32(seed);
    const islands = [];
    const occ = Array.from({ length: size }, () => Array(size).fill(-1));
    const solBridges = {}; // key -> 1 | 2

    const canPlace = (r, c) => {
      if (r < 0 || r >= size || c < 0 || c >= size || occ[r][c] !== -1) return false;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && occ[nr][nc] !== -1) return false;
      }
      return true;
    };

    const cellOnExistingBridge = (r, c) => {
      for (const [k, cnt] of Object.entries(solBridges)) {
        if (!cnt) continue;
        const [u, v] = k.split('-').map(Number);
        const a = islands[u], b = islands[v];
        if (a.r === b.r && r === a.r && c > Math.min(a.c, b.c) && c < Math.max(a.c, b.c)) return true;
        if (a.c === b.c && c === a.c && r > Math.min(a.r, b.r) && r < Math.max(a.r, b.r)) return true;
      }
      return false;
    };

    const crossesExisting = (a, b) => {
      for (const [k, cnt] of Object.entries(solBridges)) {
        if (!cnt) continue;
        const [u, v] = k.split('-').map(Number);
        if (u === a.id || u === b.id || v === a.id || v === b.id) continue;
        if (segmentsCross(a, b, islands[u], islands[v])) return true;
      }
      return false;
    };

    const pathClear = (a, b) => {
      if (a.r === b.r) {
        const c0 = Math.min(a.c, b.c), c1 = Math.max(a.c, b.c);
        for (let c = c0 + 1; c < c1; c++) if (occ[a.r][c] !== -1) return false;
        return true;
      }
      if (a.c === b.c) {
        const r0 = Math.min(a.r, b.r), r1 = Math.max(a.r, b.r);
        for (let r = r0 + 1; r < r1; r++) if (occ[r][a.c] !== -1) return false;
        return true;
      }
      return false;
    };

    // 첫 섬 중앙 근처 배치
    const r0 = Math.floor(size / 2), c0 = Math.floor(size / 2);
    islands.push({ id: 0, r: r0, c: c0, target: 0 });
    occ[r0][c0] = 0;

    let tries = 0;
    while (islands.length < targetIslands && tries++ < 350) {
      const base = islands[Math.floor(rng() * islands.length)];
      const [dr, dc] = DIRS[Math.floor(rng() * 4)];
      const dist = 2 + Math.floor(rng() * (size - 2));
      const nr = base.r + dr * dist, nc = base.c + dc * dist;
      if (!canPlace(nr, nc) || cellOnExistingBridge(nr, nc)) continue;
      const cand = { id: islands.length, r: nr, c: nc, target: 0 };
      if (!pathClear(base, cand) || crossesExisting(base, cand)) continue;
      islands.push(cand);
      occ[nr][nc] = cand.id;
      solBridges[edgeKey(base.id, cand.id)] = rng() < 0.45 ? 2 : 1;
    }

    // 추가 루프 다리 몇 개 연결 (단순 트리보다 훨씬 재밌는 퍼즐!)
    for (let i = 0; i < islands.length; i++) {
      for (let j = i + 1; j < islands.length; j++) {
        const k = edgeKey(i, j);
        if (solBridges[k]) continue;
        if (pathClear(islands[i], islands[j]) && !crossesExisting(islands[i], islands[j]) && rng() < 0.28) {
          solBridges[k] = rng() < 0.4 ? 2 : 1;
        }
      }
    }

    // 섬 숫자 계산
    for (const [k, cnt] of Object.entries(solBridges)) {
      const [u, v] = k.split('-').map(Number);
      islands[u].target += cnt;
      islands[v].target += cnt;
    }

    return { size, seed, islands, solBridges, bridges: {} };
  }

  function findNeighbor(st, aId, bId) {
    const a = st.islands[aId], b = st.islands[bId];
    if (!a || !b || aId === bId) return false;
    if (a.r !== b.r && a.c !== b.c) return false;
    // 사이에 다른 섬이 없어야 함
    for (const other of st.islands) {
      if (other.id === aId || other.id === bId) continue;
      if (a.r === b.r && other.r === a.r && other.c > Math.min(a.c, b.c) && other.c < Math.max(a.c, b.c)) return false;
      if (a.c === b.c && other.c === a.c && other.r > Math.min(a.r, b.r) && other.r < Math.max(a.r, b.r)) return false;
    }
    return true;
  }

  function toggleBridge(st, aId, bId) {
    if (!findNeighbor(st, aId, bId)) return { ok: false, err: '가로·세로로 바로 마주보는 섬만 이을 수 있어요.' };
    const k = edgeKey(aId, bId);
    const cur = st.bridges[k] || 0;
    const next = (cur + 1) % 3;
    if (next > 0) {
      const a = st.islands[aId], b = st.islands[bId];
      for (const [okKey, cnt] of Object.entries(st.bridges)) {
        if (!cnt || okKey === k) continue;
        const [u, v] = okKey.split('-').map(Number);
        if (u === aId || u === bId || v === aId || v === bId) continue;
        if (segmentsCross(a, b, st.islands[u], st.islands[v])) {
          return { ok: false, err: '다른 다리와 교차할 수 없어요!' };
        }
      }
    }
    if (next === 0) delete st.bridges[k];
    else st.bridges[k] = next;
    return { ok: true, count: next };
  }

  function evalHashi(st) {
    const deg = Array(st.islands.length).fill(0);
    const adj = Array.from({ length: st.islands.length }, () => []);
    for (const [k, cnt] of Object.entries(st.bridges)) {
      if (!cnt) continue;
      const [u, v] = k.split('-').map(Number);
      deg[u] += cnt; deg[v] += cnt;
      adj[u].push(v); adj[v].push(u);
    }
    // BFS 전체 연결 확인
    const seen = new Set();
    if (st.islands.length) {
      const q = [0]; seen.add(0);
      while (q.length) {
        const u = q.shift();
        for (const v of adj[u]) if (!seen.has(v)) { seen.add(v); q.push(v); }
      }
    }
    const allConnected = seen.size === st.islands.length;
    let matched = 0, over = 0;
    const states = st.islands.map((isl, i) => {
      if (deg[i] === isl.target) { matched++; return 'ok'; }
      if (deg[i] > isl.target) { over++; return 'over'; }
      return 'under';
    });
    return { deg, states, allConnected, matched, total: st.islands.length, solved: matched === st.islands.length && allConnected && over === 0 };
  }

  function hintHashi(st) {
    // 해답 다리 중 아직 맞지 않는 첫 번째 다리 맞추기
    for (const [k, want] of Object.entries(st.solBridges)) {
      if ((st.bridges[k] || 0) !== want) {
        const [u, v] = k.split('-').map(Number);
        return { u, v, want };
      }
    }
    for (const k of Object.keys(st.bridges)) {
      if (!st.solBridges[k]) {
        const [u, v] = k.split('-').map(Number);
        return { u, v, want: 0 };
      }
    }
    return null;
  }

  return {
    createLightUp, evalLightUp, hintLightUp,
    createHashi, findNeighbor, toggleBridge, evalHashi, hintHashi, edgeKey,
  };
});
