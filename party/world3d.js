/* 베니 아일랜드 파티 — Three.js 3D 오픈월드 광장 + 마리오 파티 보드 렌더러 (오프라인 ES 모듈) */
import * as THREE from "../neon3d/vendor/three.module.js";

export function createPartyWorld(container, Core, callbacks = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7dd3fc);
  scene.fog = new THREE.FogExp2(0x93c5fd, 0.0085);

  const camera = new THREE.PerspectiveCamera(
    52,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.5,
    260
  );
  camera.position.set(0, 24, 34);

  // 조명 (화창한 닌텐도 리조트 섬 감성)
  const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x166534, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff7ed, 1.35);
  sun.position.set(28, 46, 22);
  scene.add(sun);

  // ── 1. 바다 · 해변 · 메인 섬 · 중앙 별빛 호수 ──
  const oceanGeo = new THREE.PlaneGeometry(360, 360);
  const oceanMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.12 });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.85;
  scene.add(ocean);

  const sand = new THREE.Mesh(
    new THREE.CylinderGeometry(40, 44, 1.0, 48),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.85 })
  );
  sand.position.y = -0.5;
  scene.add(sand);

  const grass = new THREE.Mesh(
    new THREE.CylinderGeometry(35.5, 37.5, 1.0, 48),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.82 })
  );
  grass.position.y = -0.35;
  scene.add(grass);

  // 중앙 별빛 호수 + 별 분수대 (파티 모드 진입 지점)
  const lake = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.2 })
  );
  lake.position.set(0, 0.12, -2);
  scene.add(lake);

  const fountainBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.4, 0.9, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
  );
  fountainBase.position.set(0, 0.45, -2);
  scene.add(fountainBase);

  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 5.1, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.set(0, 0.22, -2);
  scene.add(centerRing);

  // 야자수 & 구름 장식
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  const palmPos = [
    [-32, -4], [-30, -22], [32, -4], [30, -22], [-22, 31], [22, 31],
    [0, -32], [-12, -28], [12, -28], [33, 18], [-33, 18],
  ];
  for (const [px, pz] of palmPos) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 4.4, 7), trunkMat);
    trunk.position.y = 2.2;
    g.add(trunk);
    for (let k = 0; k < 5; k++) {
      const a = (Math.PI * 2 * k) / 5;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.0, 5), leafMat);
      leaf.position.set(Math.cos(a) * 1.1, 4.4, Math.sin(a) * 1.1);
      leaf.rotation.z = -Math.cos(a) * 0.95;
      leaf.rotation.x = Math.sin(a) * 0.95;
      g.add(leaf);
    }
    g.position.set(px, 0.15, pz);
    scene.add(g);
  }

  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (j === 1 ? 0.9 : 0), 10, 8), cloudMat);
      puff.position.set((j - 1) * 2.1, j === 1 ? 0.6 : 0, 0);
      cg.add(puff);
    }
    const ang = (Math.PI * 2 * i) / 9;
    cg.position.set(Math.cos(ang) * 46, 22 + (i % 3) * 3, Math.sin(ang) * 46);
    cg.userData = { ang, rad: 44 + (i % 3) * 8, spd: 0.04 + (i % 2) * 0.02 };
    scene.add(cg);
    clouds.push(cg);
  }

  // ── 캔버스 스프라이트 간판 & 타일 아이콘 텍스처 유틸 ──
  function makeSignSprite(text, bgColor = "#0f172a", borderColor = "#fde047") {
    const cv = document.createElement("canvas");
    cv.width = 320; cv.height = 76;
    const c = cv.getContext("2d");
    c.fillStyle = bgColor;
    c.beginPath();
    c.moveTo(18, 6); c.arcTo(314, 6, 314, 70, 16); c.arcTo(314, 70, 6, 70, 16);
    c.arcTo(6, 70, 6, 6, 16); c.arcTo(6, 6, 314, 6, 16); c.closePath();
    c.fill();
    c.lineWidth = 4; c.strokeStyle = borderColor; c.stroke();
    c.fillStyle = "#ffffff";
    c.font = "900 26px system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, 160, 40);
    const tex = new THREE.CanvasTexture(cv);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(6.8, 1.65, 1);
    return sp;
  }

  function makeTileTopMat(bgHex, glyph, fg = "#ffffff") {
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
    const c = cv.getContext("2d");
    c.fillStyle = bgHex;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "rgba(255,255,255,0.45)";
    c.lineWidth = 8;
    c.beginPath(); c.arc(64, 64, 54, 0, Math.PI * 2); c.stroke();
    c.fillStyle = fg;
    c.font = "900 54px system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(glyph, 64, 67);
    const tex = new THREE.CanvasTexture(cv);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
  }

  const centerSign = makeSignSprite("⭐ 마리오 파티 광장", "rgba(15,23,42,0.88)", "#fde047");
  centerSign.position.set(0, 6.2, -2);
  scene.add(centerSign);

  // ── 2. 6개 아케이드 파빌리온 건물 (3D 오픈월드 광장 포털 + 공중 간판) ──
  const pavilionRings = [];
  for (const pv of Core.PAVILIONS) {
    const g = new THREE.Group();
    const col = new THREE.Color(pv.color);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 3.4, 4.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    base.position.y = 1.7;
    g.add(base);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.4, 2.5, 4),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.6;
    g.add(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.2, 0.3),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45 })
    );
    door.position.set(0, 1.1, 2.3);
    g.add(door);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.2 })
    );
    gem.position.y = 6.9;
    g.add(gem);

    const sign = makeSignSprite(`${pv.em} ${pv.name.split("·")[0].trim()}`, "rgba(15,23,42,0.88)", pv.color);
    sign.position.set(0, 8.6, 0);
    g.add(sign);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.1, 28),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.2, 3.8);
    g.add(ring);

    g.position.set(pv.x, 0.12, pv.z);
    g.lookAt(0, 0.12, 0);
    scene.add(g);
    pavilionRings.push({ pv, gem, ring });
  }

  // ── 3. 마리오 파티 28칸 3D 보드 타일 + 아이콘 텍스처 + 연결선 + 황금 별 + 함정 마커 ──
  const TILE_META = {
    start:  { hex: "#eab308", glyph: "GO", fg: "#422006" },
    blue:   { hex: "#2563eb", glyph: "+3", fg: "#ffffff" },
    red:    { hex: "#dc2626", glyph: "-3", fg: "#ffffff" },
    event:  { hex: "#9333ea", glyph: "?",  fg: "#fef08a" },
    shop:   { hex: "#f59e0b", glyph: "🛍", fg: "#ffffff" },
    bowser: { hex: "#7f1d1d", glyph: "😈", fg: "#fca5a5" },
    lucky:  { hex: "#10b981", glyph: "🍀", fg: "#ffffff" },
  };
  const tileSideMats = {};
  const tileTopMats = {};
  for (const [k, v] of Object.entries(TILE_META)) {
    tileSideMats[k] = new THREE.MeshStandardMaterial({ color: new THREE.Color(v.hex), roughness: 0.42 });
    tileTopMats[k] = makeTileTopMat(v.hex, v.glyph, v.fg);
  }
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const linkMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.72 });

  for (const t of Core.BOARD_TILES) {
    const k = TILE_META[t.type] ? t.type : "blue";
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.54, 0.28, 22),
      [tileSideMats[k], tileTopMats[k], tileSideMats[k]]
    );
    disc.position.set(t.x, 0.26, t.z);
    disc.rotation.y = Math.PI / 2;
    boardGroup.add(disc);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.09, 8, 24), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(t.x, 0.41, t.z);
    boardGroup.add(rim);

    for (const nxtId of t.next) {
      const nt = Core.BOARD_TILES[nxtId];
      const dx = nt.x - t.x;
      const dz = nt.z - t.z;
      const len = Math.hypot(dx, dz);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, Math.max(0.5, len - 2.6)), linkMat);
      bar.position.set((t.x + nt.x) * 0.5, 0.22, (t.z + nt.z) * 0.5);
      bar.rotation.y = Math.atan2(dx, dz);
      boardGroup.add(bar);
    }
  }

  // 거대 황금 별 비콘 (보드 모드에서는 starTile 위, 광장 모드에서는 중앙 분수대 위)
  const starGroup = new THREE.Group();
  const starMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.35, 0),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.75, roughness: 0.15, metalness: 0.4 })
  );
  starGroup.add(starMesh);
  const starBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.9, 10, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
  );
  starBeam.position.y = 4.5;
  starGroup.add(starBeam);
  starGroup.position.set(0, 3.2, -2);
  scene.add(starGroup);

  // 함정 마커 그룹
  const trapGroup = new THREE.Group();
  scene.add(trapGroup);
  const trapGeo = new THREE.SphereGeometry(0.42, 10, 10);
  const trapMat = new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xef4444, emissiveIntensity: 0.65 });

  // ── 4. 4인 3D 캐릭터 아바타 (귀여운 고양이 귀 + 둥근 몸통 + 그림자) ──
  function makeAvatar(colorHex) {
    const g = new THREE.Group();
    const col = new THREE.Color(colorHex);
    const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.55 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    g.add(shadow);

    const rig = new THREE.Group();
    g.add(rig);

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 0.65, 6, 12), bodyMat);
    body.position.y = 0.92;
    rig.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), headMat);
    head.position.y = 1.82;
    rig.add(head);

    // 고양이 귀
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 5), bodyMat);
      ear.position.set(s * 0.34, 2.34, 0);
      ear.rotation.z = -s * 0.26;
      rig.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
      eye.position.set(s * 0.2, 1.88, 0.5);
      rig.add(eye);
    }

    g.userData = { rig, shadow };
    return g;
  }

  const pawns = Core.AVATARS.map((av, idx) => {
    const m = makeAvatar(av.color);
    m.position.set((idx - 1.5) * 2.2, 0.2, 10);
    scene.add(m);
    return m;
  });

  // AI 광장 배회 상태
  const roamers = pawns.slice(1).map((m, i) => ({
    mesh: m,
    targetX: Core.PAVILIONS[i].x * 0.55,
    targetZ: Core.PAVILIONS[i].z * 0.55,
    wait: 1 + i,
  }));

  // ── 상태 변수 ──
  let viewMode = "plaza"; // 'plaza' | 'board'
  let overviewCam = false;
  let boardState = null;
  let activePawnIdx = 0;

  // 플레이어 오픈월드 자유 이동 물리
  const hero = { x: 0, y: 0.2, z: 9, vy: 0, yaw: Math.PI, grounded: true };
  const moveInput = { dx: 0, dz: 0 };
  let lastZoneId = null;

  // 보드 폰 목표 보간 좌표 + 칸별 순차 점프 큐
  const pawnTargets = pawns.map(() => ({ x: 0, z: 18, hop: 0, queue: [] }));

  function syncBoard(st, snapImmediate = false) {
    boardState = st;
    if (!st) return;
    activePawnIdx = st.activeIdx || 0;
    const offsets = [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]];
    st.players.forEach((p, i) => {
      const tile = Core.BOARD_TILES[p.tile] || Core.BOARD_TILES[0];
      const [ox, oz] = offsets[i % 4];
      const nx = tile.x + ox;
      const nz = tile.z + oz;
      if (snapImmediate) {
        pawns[i].position.set(nx, 0.42, nz);
        pawnTargets[i].x = nx;
        pawnTargets[i].z = nz;
        pawnTargets[i].hop = 0;
        pawnTargets[i].queue = [];
      } else if (i === st.activeIdx && Array.isArray(st.pathTrail) && st.pathTrail.length > 1 && st.pathTrail[st.pathTrail.length - 1] === p.tile) {
        pawnTargets[i].queue = st.pathTrail.slice(1).map(tid => {
          const tt = Core.BOARD_TILES[tid] || tile;
          return { x: tt.x + ox, z: tt.z + oz };
        });
        st.pathTrail = [];
        const first = pawnTargets[i].queue.shift();
        if (first) { pawnTargets[i].x = first.x; pawnTargets[i].z = first.z; pawnTargets[i].hop = 1.0; }
      } else if (Math.hypot(pawnTargets[i].x - nx, pawnTargets[i].z - nz) > 0.3) {
        pawnTargets[i].x = nx;
        pawnTargets[i].z = nz;
        pawnTargets[i].hop = 1.0;
      }
    });

    while (trapGroup.children.length) trapGroup.remove(trapGroup.children[0]);
    for (const tileKey of Object.keys(st.traps || {})) {
      const t = Core.BOARD_TILES[Number(tileKey)];
      if (!t) continue;
      const tm = new THREE.Mesh(trapGeo, trapMat);
      tm.position.set(t.x, 0.68, t.z);
      trapGroup.add(tm);
    }
  }

  function setMode(m) {
    viewMode = m === "board" ? "board" : "plaza";
    if (viewMode === "board" && boardState) syncBoard(boardState);
  }

  function setOverview(on) { overviewCam = !!on; }
  function setMoveInput(dx, dz) { moveInput.dx = dx; moveInput.dz = dz; }
  function jumpHero() {
    if (viewMode === "plaza" && hero.grounded) {
      hero.vy = 9.5;
      hero.grounded = false;
    }
  }
  function teleportHero(x, z) {
    hero.x = x; hero.z = z; hero.y = 0.2; hero.vy = 0; hero.grounded = true;
  }

  // 애니메이션 루프
  let lastT = performance.now();
  let tAcc = 0;
  let rafId = 0;
  const camTarget = new THREE.Vector3();
  const camDesired = new THREE.Vector3();

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    tAcc += dt;

    // 구름 & 파빌리온 보석 & 별 회전
    for (const c of clouds) {
      c.userData.ang += c.userData.spd * dt;
      c.position.x = Math.cos(c.userData.ang) * c.userData.rad;
      c.position.z = Math.sin(c.userData.ang) * c.userData.rad;
    }
    for (const pr of pavilionRings) {
      pr.gem.rotation.y += dt * 1.4;
      pr.gem.position.y = 6.9 + Math.sin(tAcc * 2.5) * 0.35;
    }
    starMesh.rotation.y += dt * 1.8;
    starMesh.rotation.x = Math.sin(tAcc * 2) * 0.2;

    if (viewMode === "plaza") {
      // 황금 별은 중앙 분수대 위에
      starGroup.position.set(0, 3.0 + Math.sin(tAcc * 2.6) * 0.35, -2);

      // 플레이어 3인칭 이동
      const spd = 11.5;
      const len = Math.hypot(moveInput.dx, moveInput.dz);
      if (len > 0.05) {
        const nx = moveInput.dx / Math.max(1, len);
        const nz = moveInput.dz / Math.max(1, len);
        hero.x += nx * spd * dt;
        hero.z += nz * spd * dt;
        // 섬 반경 35 안쪽으로 클램프
        const rad = Math.hypot(hero.x, hero.z);
        if (rad > 34) { hero.x = (hero.x / rad) * 34; hero.z = (hero.z / rad) * 34; }
        hero.yaw = Math.atan2(nx, nz);
        pawns[0].userData.rig.position.y = Math.abs(Math.sin(tAcc * 12)) * 0.22;
      } else {
        pawns[0].userData.rig.position.y *= 0.85;
      }

      if (!hero.grounded) {
        hero.vy -= 26 * dt;
        hero.y += hero.vy * dt;
        if (hero.y <= 0.2) { hero.y = 0.2; hero.vy = 0; hero.grounded = true; }
      }
      pawns[0].position.set(hero.x, hero.y, hero.z);
      pawns[0].rotation.y = hero.yaw;

      // AI 친구들 자유 산책
      for (const rm of roamers) {
        const dx = rm.targetX - rm.mesh.position.x;
        const dz = rm.targetZ - rm.mesh.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.2) {
          rm.wait -= dt;
          rm.mesh.userData.rig.position.y *= 0.85;
          if (rm.wait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const r = 8 + Math.random() * 19;
            rm.targetX = Math.cos(ang) * r;
            rm.targetZ = Math.sin(ang) * r;
            rm.wait = 1.5 + Math.random() * 2.5;
          }
        } else {
          rm.mesh.position.x += (dx / d) * 4.5 * dt;
          rm.mesh.position.z += (dz / d) * 4.5 * dt;
          rm.mesh.position.y = 0.2;
          rm.mesh.rotation.y = Math.atan2(dx, dz);
          rm.mesh.userData.rig.position.y = Math.abs(Math.sin(tAcc * 9)) * 0.16;
        }
      }

      // 근접 파빌리온 / 중앙 분수대(파티 시작) 감지
      let nearZone = null;
      if (Math.hypot(hero.x - 0, hero.z - (-2)) < 6.2) {
        nearZone = { kind: "party_start", id: "party_start", name: "🎪 베니 파티 보드 광장", desc: "중앙 별 분수대! 주사위·아이템·미니게임 마리오 파티 모드를 시작합니다." };
      } else {
        for (const pv of Core.PAVILIONS) {
          if (Math.hypot(hero.x - pv.x, hero.z - pv.z) < 7.5) {
            nearZone = Object.assign({ kind: "pavilion" }, pv);
            break;
          }
        }
      }
      const nextId = nearZone ? nearZone.id : null;
      if (nextId !== lastZoneId) {
        lastZoneId = nextId;
        if (callbacks.onNearZone) callbacks.onNearZone(nearZone);
      }

      // 부드러운 3인칭 추적 카메라
      camDesired.set(hero.x, 12.5, hero.z + 15.5);
      camera.position.lerp(camDesired, 1 - Math.exp(-5.5 * dt));
      camTarget.set(hero.x, 1.5, hero.z);
      camera.lookAt(camTarget);
    } else {
      // 보드 모드: 별 비콘을 현재 starTile 위에 띄우기
      const sTile = boardState ? (Core.BOARD_TILES[boardState.starTile] || Core.BOARD_TILES[7]) : Core.BOARD_TILES[7];
      starGroup.position.set(sTile.x, 2.8 + Math.sin(tAcc * 3.2) * 0.4, sTile.z);

      // 4명 폰 순차 보간 이동 + 톡톡 점프
      for (let i = 0; i < pawns.length; i++) {
        const pt = pawnTargets[i];
        const m = pawns[i];
        const dx = pt.x - m.position.x;
        const dz = pt.z - m.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          const step = Math.min(dist, 20 * dt);
          m.position.x += (dx / dist) * step;
          m.position.z += (dz / dist) * step;
          m.rotation.y = Math.atan2(dx, dz);
        } else if (pt.queue && pt.queue.length > 0) {
          const nxt = pt.queue.shift();
          pt.x = nxt.x; pt.z = nxt.z; pt.hop = 1.0;
        }
        if (pt.hop > 0) pt.hop = Math.max(0, pt.hop - dt * 3.0);
        const hopY = Math.sin(pt.hop * Math.PI) * 1.85;
        const activeBob = i === activePawnIdx ? Math.abs(Math.sin(tAcc * 5.5)) * 0.25 : 0;
        m.position.y = 0.42 + hopY + activeBob;
      }

      // 카메라: 전체 섬 조감도 vs 현재 플레이어 추적
      if (overviewCam) {
        camDesired.set(0, 38, 34);
        camTarget.set(0, 0, 1);
      } else {
        const focus = pawns[activePawnIdx] || pawns[0];
        camDesired.set(focus.position.x * 0.72, 16.5, focus.position.z * 0.72 + 16.5);
        camTarget.set(focus.position.x, 1.2, focus.position.z);
      }
      camera.position.lerp(camDesired, 1 - Math.exp(-4.5 * dt));
      camera.lookAt(camTarget);
    }

    renderer.render(scene, camera);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", resize);
  rafId = requestAnimationFrame(tick);

  return {
    setMode,
    setOverview,
    setMoveInput,
    jumpHero,
    teleportHero,
    syncBoard,
    resize,
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      renderer.dispose();
    },
  };
}
