/* 베니 홀 시티 — Three.js 3D 블랙홀·서울 도심·복셀·클린룸·괴혼(Katamari) 렌더러 (오프라인 ES 모듈) */
import * as THREE from "../neon3d/vendor/three.module.js";

export function createHoleWorld(container, Core) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.FogExp2(0xb8e2f8, 0.0052);

  const camera = new THREE.PerspectiveCamera(
    52,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.5,
    340
  );
  camera.position.set(0, 26, 28);

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.25);
  sun.position.set(42, 68, 36);
  scene.add(sun);

  // 동적 레이어 그룹 (테마 재로드 시 일괄 정리)
  const envGroup = new THREE.Group();
  const propGroup = new THREE.Group();
  const actorGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  scene.add(envGroup, propGroup, actorGroup, fxGroup);

  // 캐시: 캔버스 텍스처(빌딩 창문, 헬기장 H, 지면 타일)
  const texCache = new Map();
  function makeWindowTexture(baseHex, litHex, cols = 4, rows = 8) {
    const key = `win_${baseHex}_${litHex}_${cols}_${rows}`;
    if (texCache.has(key)) return texCache.get(key);
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 256;
    const c = cv.getContext("2d");
    c.fillStyle = baseHex;
    c.fillRect(0, 0, 128, 256);
    const cw = 128 / cols, ch = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const bright = ((r * 7 + col * 13) % 5) !== 0;
        c.fillStyle = bright ? litHex : "rgba(15,23,42,0.45)";
        c.fillRect(col * cw + 5, r * ch + 6, cw - 10, ch - 12);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    texCache.set(key, tex);
    return tex;
  }

  function makeHelipadTexture(bgHex) {
    const key = `heli_${bgHex}`;
    if (texCache.has(key)) return texCache.get(key);
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
    const c = cv.getContext("2d");
    c.fillStyle = bgHex;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "#facc15";
    c.lineWidth = 8;
    c.beginPath(); c.arc(64, 64, 48, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#f8fafc";
    c.font = "900 58px system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("H", 64, 67);
    const tex = new THREE.CanvasTexture(cv);
    texCache.set(key, tex);
    return tex;
  }

  function makeGroundTexture(themeId) {
    const key = `gnd_${themeId}`;
    if (texCache.has(key)) return texCache.get(key);
    const cv = document.createElement("canvas");
    cv.width = 512; cv.height = 512;
    const c = cv.getContext("2d");

    if (themeId === "seoul") {
      // 아스팔트 + 블록 보도블록 + 횡단보도 + 공원 녹지
      c.fillStyle = "#3b4252";
      c.fillRect(0, 0, 512, 512);
      const cell = 128;
      for (let gx = 0; gx < 4; gx++) {
        for (let gz = 0; gz < 4; gz++) {
          const isPark = (gx === 1 && gz === 1) || (gx === 2 && gz === 2);
          c.fillStyle = isPark ? "#4ade80" : "#cbd5e1";
          c.fillRect(gx * cell + 16, gz * cell + 16, cell - 32, cell - 32);
          c.strokeStyle = isPark ? "#16a34a" : "#94a3b8";
          c.lineWidth = 3;
          c.strokeRect(gx * cell + 16, gz * cell + 16, cell - 32, cell - 32);
        }
      }
      // 점선 차선
      c.strokeStyle = "rgba(255,255,255,0.68)";
      c.setLineDash([12, 12]);
      c.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        const p = i * cell;
        c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 512); c.stroke();
        c.beginPath(); c.moveTo(0, p); c.lineTo(512, p); c.stroke();
      }
      c.setLineDash([]);
    } else if (themeId === "neon") {
      c.fillStyle = "#0b1024";
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "rgba(34,211,238,0.42)";
      c.lineWidth = 3;
      for (let i = 0; i <= 8; i++) {
        const p = i * 64;
        c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 512); c.stroke();
        c.beginPath(); c.moveTo(0, p); c.lineTo(512, p); c.stroke();
      }
      c.strokeStyle = "rgba(236,72,153,0.48)";
      c.lineWidth = 5;
      c.strokeRect(64, 64, 384, 384);
      c.strokeRect(192, 192, 128, 128);
    } else if (themeId === "voxel") {
      c.fillStyle = "#f3d5a5";
      c.fillRect(0, 0, 512, 512);
      for (let gx = 0; gx < 16; gx++) {
        for (let gz = 0; gz < 16; gz++) {
          c.fillStyle = (gx + gz) % 2 === 0 ? "#edd09f" : "#e3bc82";
          c.fillRect(gx * 32, gz * 32, 32, 32);
        }
      }
      // 오아시스 중앙 + 십자 사암 길
      c.fillStyle = "#d97706";
      c.globalAlpha = 0.22;
      c.fillRect(224, 0, 64, 512);
      c.fillRect(0, 224, 512, 64);
      c.globalAlpha = 1;
    } else if (themeId === "fab") {
      c.fillStyle = "#e2e8f0";
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "#cbd5e1";
      c.lineWidth = 2;
      for (let i = 0; i <= 16; i++) {
        const p = i * 32;
        c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 512); c.stroke();
        c.beginPath(); c.moveTo(0, p); c.lineTo(512, p); c.stroke();
      }
      // 안전 노란 유도선
      c.strokeStyle = "#facc15";
      c.lineWidth = 6;
      c.strokeRect(48, 48, 416, 416);
      c.strokeStyle = "#0ea5e9";
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(256, 0); c.lineTo(256, 512); c.stroke();
      c.beginPath(); c.moveTo(0, 256); c.lineTo(512, 256); c.stroke();
    } else {
      // island
      c.fillStyle = "#4ade80";
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "#22c55e";
      c.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(22,163,74,0.08)";
        c.fillRect(i * 64, 0, 32, 512);
      }
      c.fillStyle = "#fde68a";
      c.fillRect(0, 0, 512, 20); c.fillRect(0, 492, 512, 20);
      c.fillRect(0, 0, 20, 512); c.fillRect(492, 0, 20, 512);
      c.fillStyle = "#38bdf8";
      c.beginPath(); c.arc(256, 256, 36, 0, Math.PI * 2); c.fill();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    texCache.set(key, tex);
    return tex;
  }

  function makeNameSprite(text, borderHex) {
    const cv = document.createElement("canvas");
    cv.width = 256; cv.height = 56;
    const c = cv.getContext("2d");
    c.fillStyle = "rgba(9,13,26,0.84)";
    c.beginPath();
    c.moveTo(14, 6); c.arcTo(250, 6, 250, 50, 14); c.arcTo(250, 50, 6, 50, 14);
    c.arcTo(6, 50, 6, 6, 14); c.arcTo(6, 6, 250, 6, 14); c.closePath();
    c.fill();
    c.strokeStyle = borderHex;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#f8fafc";
    c.font = "900 23px system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, 128, 29);
    const tex = new THREE.CanvasTexture(cv);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(5.4, 1.2, 1);
    sp.renderOrder = 20;
    return sp;
  }

  // 스타일라이즈드 3D 프롭 빌더
  function buildPropMesh(spec, scaleOverride = 1) {
    const g = new THREE.Group();
    const r = spec.r * scaleOverride;
    const h = spec.h * scaleOverride;
    const col = new THREE.Color(spec.color);
    const acc = new THREE.Color(spec.accent);
    const matMain = new THREE.MeshStandardMaterial({ color: col, roughness: 0.58 });
    const matAcc = new THREE.MeshStandardMaterial({ color: acc, roughness: 0.42 });

    const s = spec.shape;
    if (s === "cone" || s === "xp_bolt") {
      if (s === "xp_bolt") {
        const bolt = new THREE.Mesh(
          new THREE.OctahedronGeometry(r * 0.9, 0),
          new THREE.MeshStandardMaterial({ color: col, emissive: acc, emissiveIntensity: 0.72, roughness: 0.2 })
        );
        bolt.position.y = h * 0.65;
        g.add(bolt);
      } else {
        const m = new THREE.Mesh(new THREE.ConeGeometry(r * 0.85, h, 8), matMain);
        m.position.y = h * 0.5;
        g.add(m);
      }
    } else if (s === "lamp") {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.22, h, 6), matMain);
      pole.position.y = h * 0.5;
      g.add(pole);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.55, 8, 8),
        new THREE.MeshStandardMaterial({ color: acc, emissive: acc, emissiveIntensity: 0.8 })
      );
      bulb.position.y = h;
      g.add(bulb);
    } else if (s === "bench") {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(r * 1.9, h * 0.35, r * 0.9), matMain);
      seat.position.y = h * 0.45; g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(r * 1.9, h * 0.48, r * 0.2), matAcc);
      back.position.set(0, h * 0.78, -r * 0.34); g.add(back);
    } else if (s === "bush") {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.9, 0), matMain);
      m.position.y = r * 0.75; g.add(m);
    } else if (s === "tree") {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.24, h * 0.55, 6), matAcc);
      trunk.position.y = h * 0.275; g.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, h * 0.65, 7), matMain);
      crown.position.y = h * 0.72; g.add(crown);
    } else if (s === "palm") {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.26, h * 0.85, 6), matAcc);
      trunk.position.y = h * 0.425; g.add(trunk);
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, r * 1.4, 5), matMain);
        leaf.position.set(Math.cos(a) * r * 0.45, h * 0.86, Math.sin(a) * r * 0.45);
        leaf.rotation.z = -Math.cos(a) * 1.05;
        leaf.rotation.x = Math.sin(a) * 1.05;
        g.add(leaf);
      }
    } else if (s === "taxi" || s === "truck" || s === "bus" || s === "boat" || s === "yacht") {
      const len = s === "bus" ? r * 1.95 : s === "yacht" ? r * 2.0 : r * 1.75;
      const wid = s === "bus" ? r * 0.95 : r * 0.92;
      const body = new THREE.Mesh(new THREE.BoxGeometry(wid, h * 0.58, len), matMain);
      body.position.y = h * 0.34; g.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.82, h * 0.38, len * 0.55), matAcc);
      cab.position.set(0, h * 0.74, s === "truck" ? len * 0.18 : 0); g.add(cab);
      if (s === "taxi") {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.35, h * 0.14, len * 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        sign.position.set(0, h * 0.98, 0); g.add(sign);
      }
    } else if (s === "shop" || s === "house" || s === "pavilion" || s === "wall") {
      const base = new THREE.Mesh(new THREE.BoxGeometry(r * 1.55, h * 0.68, r * 1.45), matMain);
      base.position.y = h * 0.34; g.add(base);
      const roof = new THREE.Mesh(
        s === "pavilion" ? new THREE.ConeGeometry(r * 1.25, h * 0.42, 4) : new THREE.BoxGeometry(r * 1.66, h * 0.24, r * 1.56),
        matAcc
      );
      if (s === "pavilion") roof.rotation.y = Math.PI / 4;
      roof.position.y = s === "pavilion" ? h * 0.88 : h * 0.78;
      g.add(roof);
    } else if (s === "apt" || s === "office" || s === "skyscraper" || s === "helipad_tower" || s === "citadel") {
      const tex = makeWindowTexture(spec.color, spec.accent, s === "skyscraper" ? 5 : 4, s === "skyscraper" ? 10 : 6);
      const sideMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: s === "skyscraper" ? 0.32 : 0.12 });
      const topMat = s === "helipad_tower"
        ? new THREE.MeshStandardMaterial({ map: makeHelipadTexture(spec.color), roughness: 0.5 })
        : new THREE.MeshStandardMaterial({ color: acc, roughness: 0.45 });
      const w = r * 1.42;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      body.position.y = h * 0.5;
      g.add(body);
      if (s === "skyscraper") {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.06, r * 0.16, h * 0.22, 6), matAcc);
        spire.position.y = h * 1.1; g.add(spire);
      } else if (s === "citadel") {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const tur = new THREE.Mesh(new THREE.BoxGeometry(r * 0.42, h * 0.25, r * 0.42), matAcc);
            tur.position.set(sx * r * 0.55, h * 1.05, sz * r * 0.55); g.add(tur);
          }
        }
      }
    } else if (s === "seoul_tower") {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.48, h * 0.72, 10), matMain);
      shaft.position.y = h * 0.36; g.add(shaft);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r * 0.55, h * 0.16, 12), matAcc);
      pod.position.y = h * 0.72; g.add(pod);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.04, r * 0.11, h * 0.26, 6), matAcc);
      ant.position.y = h * 0.92; g.add(ant);
    } else if (s === "pyramid") {
      const py = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, h, 4), matMain);
      py.rotation.y = Math.PI / 4; py.position.y = h * 0.5; g.add(py);
    } else if (s === "umbrella") {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scaleOverride, 0.08 * scaleOverride, h, 6), matAcc);
      pole.position.y = h * 0.5; g.add(pole);
      const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.15, h * 0.42, 8), matMain);
      top.position.y = h * 0.9; g.add(top);
    } else if (s === "fountain") {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.15, h * 0.25, 16), matMain);
      base.position.y = h * 0.12; g.add(base);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.42, 0), new THREE.MeshStandardMaterial({ color: acc, emissive: acc, emissiveIntensity: 0.7 }));
      star.position.y = h * 0.72; g.add(star);
    } else if (s === "wafer") {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, h, 18), new THREE.MeshStandardMaterial({ color: col, metalness: 0.72, roughness: 0.18 }));
      disc.position.y = h * 0.5; g.add(disc);
    } else if (s === "server_rack" || s === "euv_tool" || s === "holo_cube") {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(r * 1.35, h, r * 1.2),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: s === "holo_cube" ? col : 0x000000,
          emissiveIntensity: s === "holo_cube" ? 0.4 : 0,
          roughness: 0.35,
        })
      );
      box.position.y = h * 0.5; g.add(box);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(r * 1.4, h * 0.12, r * 1.24), new THREE.MeshBasicMaterial({ color: acc }));
      strip.position.y = h * 0.65; g.add(strip);
    } else if (s === "bomb") {
      const sp = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.85, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xef4444, emissiveIntensity: 0.55, roughness: 0.35 })
      );
      sp.position.y = r * 0.9; g.add(sp);
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scaleOverride, 0.12 * scaleOverride, 0.5 * scaleOverride, 6), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      fuse.position.y = r * 1.85; g.add(fuse);
    } else if (s === "hourglass" || s === "magnet_orb" || s === "speed_orb" || s === "drone") {
      const geo = s === "hourglass"
        ? new THREE.OctahedronGeometry(r * 0.85, 1)
        : s === "magnet_orb"
          ? new THREE.TorusGeometry(r * 0.65, r * 0.24, 10, 18)
          : new THREE.SphereGeometry(r * 0.72, 12, 10);
      const orb = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65, roughness: 0.2 })
      );
      orb.position.y = h * 0.6; g.add(orb);
    } else if (s === "cactus") {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.42, h, 7), matMain);
      m.position.y = h * 0.5; g.add(m);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.24, h * 0.45, 6), matMain);
      arm.position.set(r * 0.42, h * 0.62, 0); arm.rotation.z = -0.85; g.add(arm);
    } else if (s === "barrel") {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.7, h, 10), matMain);
      m.position.y = h * 0.5; g.add(m);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(r * 1.38, h, r * 1.38), matMain);
      box.position.y = h * 0.5; g.add(box);
    }
    return g;
  }

  // 공유 파티클 지오메트리·재질 풀 (GPU 메모리 누수 방지)
  const burstGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const burstMats = new Map();
  const cachedTexSet = () => new Set(texCache.values());

  function disposeMaterial(mat, keepTex) {
    if (!mat) return;
    if (mat.map && (!keepTex || !keepTex.has(mat.map))) mat.map.dispose();
    mat.dispose();
  }

  function disposeObject(obj, keepTex) {
    if (!obj) return;
    const burstMatSet = new Set(burstMats.values());
    obj.traverse(node => {
      if (node.geometry && node.geometry !== burstGeo) node.geometry.dispose();
      if (node.material) {
        if (Array.isArray(node.material)) {
          for (const mt of node.material) {
            if (!burstMatSet.has(mt)) disposeMaterial(mt, keepTex);
          }
        } else if (!burstMatSet.has(node.material)) {
          disposeMaterial(node.material, keepTex);
        }
      }
    });
  }

  function clearGroup(grp) {
    const keepTex = cachedTexSet();
    while (grp.children.length) {
      const ch = grp.children[0];
      grp.remove(ch);
      disposeObject(ch, keepTex);
    }
  }

  let propMeshes = new Map(); // id -> THREE.Group
  let actorViews = []; // [{ group, holeDisk, rim, xpArc, label, ball, arrow, shield, prevX, prevZ, attachedCount }]
  let targetBeacon = null;
  let burstParticles = [];
  let activeState = null;
  let myIdx = 0;
  let isTv = false;
  let shake = 0;

  function loadWorld(st, opts = {}) {
    activeState = st;
    myIdx = opts.myIdx != null ? opts.myIdx : 0;
    isTv = !!opts.watch;
    clearGroup(envGroup);
    clearGroup(propGroup);
    clearGroup(actorGroup);
    clearGroup(fxGroup);
    propMeshes.clear();
    actorViews = [];
    burstParticles = [];
    shake = 0;

    const theme = Core.THEMES[st.themeId] || Core.THEMES.seoul;
    scene.background = new THREE.Color(theme.sky);
    scene.fog = new THREE.FogExp2(theme.fog, st.themeId === "neon" ? 0.0068 : 0.0044);
    hemi.intensity = st.themeId === "neon" ? 0.62 : 1.08;
    sun.intensity = st.themeId === "neon" ? 0.78 : 1.28;

    // 바닥 지면 + 외곽 경계 바다/절벽
    const half = Core.ARENA_HALF;
    const gndTex = makeGroundTexture(st.themeId);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(half * 2, half * 2),
      new THREE.MeshStandardMaterial({ map: gndTex, roughness: st.themeId === "fab" ? 0.35 : 0.82 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    envGroup.add(ground);

    const outerColor = st.themeId === "island" ? 0x0284c7 : st.themeId === "neon" ? 0x060312 : st.themeId === "voxel" ? 0xb45309 : 0x1e293b;
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshStandardMaterial({ color: outerColor, roughness: 0.7 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -1.2;
    envGroup.add(outer);

    // 경기장 경계 네온/가드레일 림
    const borderMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.accent) });
    for (const [bx, bz, bw, bd] of [
      [0, -half, half * 2 + 1.6, 1.2], [0, half, half * 2 + 1.6, 1.2],
      [-half, 0, 1.2, half * 2 + 1.6], [half, 0, 1.2, half * 2 + 1.6],
    ]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.2, bd), borderMat);
      wall.position.set(bx, 0.6, bz);
      envGroup.add(wall);
    }

    // 모든 프롭 3D 생성
    for (const p of st.props) {
      const spec = Core.PROP_TYPES[p.type];
      if (!spec) continue;
      const m = buildPropMesh(spec, 1);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = p.rot || 0;
      propGroup.add(m);
      propMeshes.set(p.id, m);
    }

    // 플레이어 / AI 아바타 생성 (블랙홀 vs 굴려라 괴혼 구체)
    for (const h of st.holes) {
      const grp = new THREE.Group();
      const col = new THREE.Color(h.color);
      const view = { group: grp, prevX: h.x, prevZ: h.z, attachedCount: 0 };

      if (st.mode === "katamari") {
        const ball = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1, 2),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.12 })
        );
        ball.add(core);
        const stripe = new THREE.Mesh(
          new THREE.TorusGeometry(0.98, 0.1, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        ball.add(stripe);
        ball.scale.setScalar(h.r);
        ball.position.y = h.r;
        grp.add(ball);
        view.ball = ball;
      } else {
        // 블랙홀 어비스 디스크 + 팀 컬러 테두리 + XP 링
        const holeDisk = new THREE.Mesh(
          new THREE.CircleGeometry(1, 32),
          new THREE.MeshBasicMaterial({ color: 0x03060f })
        );
        holeDisk.rotation.x = -Math.PI / 2;
        holeDisk.position.y = 0.08;
        grp.add(holeDisk);

        const innerRing = new THREE.Mesh(
          new THREE.RingGeometry(0.84, 1.0, 32),
          new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide })
        );
        innerRing.rotation.x = -Math.PI / 2;
        innerRing.position.y = 0.09;
        grp.add(innerRing);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(1.02, 0.14, 10, 36),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.25 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.14;
        grp.add(rim);

        const shield = new THREE.Mesh(
          new THREE.RingGeometry(1.18, 1.32, 32),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
        );
        shield.rotation.x = -Math.PI / 2;
        shield.position.y = 0.16;
        grp.add(shield);

        view.holeDisk = holeDisk;
        view.rim = rim;
        view.shield = shield;
      }

      const label = makeNameSprite(`${h.name} · Lv.${h.lv}`, h.color);
      label.position.y = 3.2;
      grp.add(label);
      view.label = label;
      view.lastLv = h.lv;

      // 나침반 화살표 (내 구멍 전용)
      if (h.idx === myIdx) {
        const arrow = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 1.6, 6),
          new THREE.MeshBasicMaterial({ color: 0xfacc15 })
        );
        arrow.rotation.x = Math.PI / 2;
        arrow.visible = false;
        grp.add(arrow);
        view.arrow = arrow;
      }

      grp.position.set(h.x, 0, h.z);
      actorGroup.add(grp);
      actorViews.push(view);
    }

    // 나침반 목표 비콘
    targetBeacon = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 2.1, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    targetBeacon.rotation.x = -Math.PI / 2;
    targetBeacon.position.y = 0.25;
    targetBeacon.visible = false;
    fxGroup.add(targetBeacon);
  }

  function spawnBurst(x, z, colorHex, count = 7) {
    let mat = burstMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex) });
      burstMats.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      if (burstParticles.length >= 160) break;
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 6;
      const m = new THREE.Mesh(burstGeo, mat);
      m.position.set(x, 0.5, z);
      fxGroup.add(m);
      burstParticles.push({ m, vx: Math.cos(a) * spd, vy: 5 + Math.random() * 5, vz: Math.sin(a) * spd, life: 0.45 });
    }
  }

  function attachToKatamari(ev) {
    const view = actorViews[ev.holeIdx];
    if (!view || !view.ball || view.attachedCount >= 65) return;
    const spec = Core.PROP_TYPES[ev.propType];
    if (!spec) return;
    const h = activeState && activeState.holes[ev.holeIdx];
    const ballR = h ? Math.max(1.2, h.r) : 2.0;
    const mini = buildPropMesh(spec, Math.min(0.62, (spec.r * 0.65) / ballR + 0.16) / Math.max(0.5, spec.r));
    // 단위 구체 표면에 랜덤 방향 부착 (ball scale이 h.r이므로 거리 ~0.92)
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const nx = s * Math.cos(theta), ny = u, nz = s * Math.sin(theta);
    mini.position.set(nx * 0.9, ny * 0.9, nz * 0.9);
    mini.lookAt(nx * 2, ny * 2, nz * 2);
    view.ball.add(mini);
    view.attachedCount++;
  }

  function addShake(mag) {
    shake = Math.min(1.6, Math.max(shake, mag));
  }

  function updateLabel(view, h) {
    if (!view || view.lastLv === h.lv) return;
    view.lastLv = h.lv;
    if (view.label) {
      view.group.remove(view.label);
      disposeObject(view.label, cachedTexSet());
    }
    const nl = makeNameSprite(`${h.name} · Lv.${h.lv}`, h.color);
    nl.position.y = activeState && activeState.mode === "katamari" ? h.r * 2.25 + 1.2 : Math.max(3.2, h.r * 0.9 + 2.2);
    view.group.add(nl);
    view.label = nl;
  }

  let tAcc = 0;
  const _axis = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _camTarget = new THREE.Vector3();
  const _camPos = new THREE.Vector3();

  function renderFrame(dt) {
    if (!activeState) { renderer.render(scene, camera); return; }
    tAcc += dt;

    // 1. 프롭 상태 동기화 (기믹 회전, 구멍 낙하 기울기+축소)
    for (const p of activeState.props) {
      const m = propMeshes.get(p.id);
      if (!m) continue;
      if (p.state === "gone") {
        if (m.visible) m.visible = false;
        continue;
      }
      if (!m.visible) m.visible = true;
      const spec = Core.PROP_TYPES[p.type];
      if (p.state === "falling") {
        const k = Math.min(1, p.fallT);
        m.position.set(p.x, -k * k * Math.max(3.2, p.h * 0.65), p.z);
        m.rotation.z = k * 0.85;
        m.rotation.x = k * 0.55;
        const sc = Math.max(0.1, 1 - k * 0.72);
        m.scale.setScalar(sc);
      } else {
        m.position.x = p.x;
        m.position.z = p.z;
        if (spec && spec.gimmick) {
          m.rotation.y += dt * 2.4;
          m.position.y = Math.sin(tAcc * 4 + p.id) * 0.25;
        }
      }
    }

    // 2. 플레이어 / AI 구멍 or 괴혼 구체 업데이트
    for (let i = 0; i < activeState.holes.length; i++) {
      const h = activeState.holes[i];
      const view = actorViews[i];
      if (!view) continue;
      view.group.visible = h.alive;
      if (!h.alive) continue;

      const dx = h.x - view.prevX;
      const dz = h.z - view.prevZ;
      view.prevX = h.x;
      view.prevZ = h.z;
      view.group.position.set(h.x, 0, h.z);

      if (view.ball) {
        view.ball.scale.setScalar(h.r);
        view.ball.position.y = h.r;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001) {
          _axis.set(dz / dist, 0, -dx / dist).normalize();
          _q.setFromAxisAngle(_axis, dist / Math.max(0.6, h.r));
          view.ball.quaternion.premultiply(_q);
        }
        view.label.position.y = h.r * 2.15 + 1.5;
      } else {
        view.holeDisk.scale.setScalar(h.r);
        view.rim.scale.setScalar(h.r);
        view.shield.scale.setScalar(h.r);
        view.shield.visible = h.shieldTimer > 0 || h.magnetTimer > 0 || h.growTimer > 0;
        if (view.shield.visible) {
          view.shield.material.color.setHex(h.magnetTimer > 0 ? 0xec4899 : h.growTimer > 0 ? 0xfacc15 : 0xffffff);
        }
        view.label.position.y = Math.max(3.2, h.r * 0.8 + 2.2);
      }
      updateLabel(view, h);

      // 나침반 화살표 (allin 모드에서 compassTimer > 0 일 때 가장 가까운 목표 가리킴)
      if (view.arrow) {
        if (activeState.mode === "allin" && h.compassTimer > 0) {
          const tgt = Core.findNearestTarget(activeState, h);
          if (tgt) {
            const ang = Math.atan2(tgt.x - h.x, tgt.z - h.z);
            view.arrow.visible = true;
            view.arrow.position.set(Math.sin(ang) * (h.r + 2.0), 1.6, Math.cos(ang) * (h.r + 2.0));
            view.arrow.rotation.set(Math.PI / 2, 0, -ang);
            if (targetBeacon) {
              targetBeacon.visible = true;
              targetBeacon.position.set(tgt.x, 0.28, tgt.z);
              const pulse = 1 + Math.sin(tAcc * 9) * 0.25;
              targetBeacon.scale.setScalar(pulse);
            }
          } else {
            view.arrow.visible = false;
            if (targetBeacon) targetBeacon.visible = false;
          }
        } else {
          view.arrow.visible = false;
          if (targetBeacon && i === myIdx) targetBeacon.visible = false;
        }
      }
    }

    // 3. 버스트 파티클
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const bp = burstParticles[i];
      bp.life -= dt;
      bp.vy -= 18 * dt;
      bp.m.position.x += bp.vx * dt;
      bp.m.position.y += bp.vy * dt;
      bp.m.position.z += bp.vz * dt;
      bp.m.scale.setScalar(Math.max(0.01, bp.life * 2));
      if (bp.life <= 0) {
        fxGroup.remove(bp.m);
        burstParticles.splice(i, 1);
      }
    }

    // 4. 동적 추적 카메라 (TV 중계 시 전체 조감 카메라)
    if (isTv) {
      _camPos.set(Math.sin(tAcc * 0.08) * 18, 72, 68);
      _camTarget.set(0, 0, 0);
    } else {
      const me = activeState.holes[myIdx] || activeState.holes[0];
      const rad = me ? me.r : 2;
      _camPos.set(me.x, 15.5 + rad * 3.8, me.z + 13.5 + rad * 3.1);
      _camTarget.set(me.x, 0.4, me.z);
    }
    camera.position.lerp(_camPos, 1 - Math.exp(-5.2 * dt));
    if (shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake = Math.max(0, shake - dt * 3.8);
    }
    camera.lookAt(_camTarget);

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

  return {
    loadWorld,
    renderFrame,
    spawnBurst,
    attachToKatamari,
    addShake,
    resize,
    destroy() {
      window.removeEventListener("resize", resize);
      clearGroup(envGroup);
      clearGroup(propGroup);
      clearGroup(actorGroup);
      clearGroup(fxGroup);
      burstGeo.dispose();
      for (const mt of burstMats.values()) mt.dispose();
      burstMats.clear();
      for (const tx of texCache.values()) tx.dispose();
      texCache.clear();
      renderer.dispose();
    },
  };
}
