/* 베니 네온 드라이브 3D — Three.js WebGL 60fps 사이버 선셋 고속도로 엔진 */
import * as THREE from './vendor/three.module.js';

const Core = window.Neon3DCore;
const $ = id => document.getElementById(id);

let selectedTrack = 'sunset';
let camMode = 0; // 0: 추적, 1: 로우 GT, 2: 보닛 1인칭
const CAM_LABELS = ['🎥 추적', '🎥 로우', '🎥 보닛'];
let soundOn = true;
let sim = null;
let running = false;
let audioCtx = null;

const input = { left: false, right: false, boost: false };

function bestKey(tr) { return 'neon3d.best.' + tr; }
function getBest(tr) { try { return Number(localStorage.getItem(bestKey(tr)) || 0) || 0; } catch (e) { return 0; } }
function setBest(tr, sc) { try { if (sc > getBest(tr)) localStorage.setItem(bestKey(tr), String(Math.round(sc))); } catch (e) {} }

// ── Web Audio 신스 SFX (니트로 · 아슬아슬 · 오브 · 실드 · 충돌) ──
function tone(f0, f1, dur, type = 'sawtooth', vol = 0.08) {
  if (!soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) {}
}

// ── Three.js 3D 씬 구성 ──
const wrap = $('glWrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0520);
scene.fog = new THREE.FogExp2(0x1b0830, 0.0085);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 340);
camera.position.set(0, 3.6, 8.2);
camera.lookAt(0, 1.0, -25);

scene.add(new THREE.AmbientLight(0x9ec5ff, 0.65));
const dirLight = new THREE.DirectionalLight(0xffb4d2, 1.35);
dirLight.position.set(8, 22, 14);
scene.add(dirLight);
const underLight = new THREE.PointLight(0x38bdf8, 3.2, 16);
scene.add(underLight);

// 1. 도로 + 사이버 바닥 그리드
const roadGeo = new THREE.PlaneGeometry(Core.ROAD_HALF * 2, 320);
const roadMat = new THREE.MeshStandardMaterial({ color: 0x111326, roughness: 0.42, metalness: 0.55 });
const road = new THREE.Mesh(roadGeo, roadMat);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0, -130);
scene.add(road);

const gridHelper = new THREE.GridHelper(320, 48, 0x38bdf8, 0x3b1764);
gridHelper.position.set(0, -0.04, -130);
scene.add(gridHelper);

// 차선 점선
const dashes = [];
const dashGeo = new THREE.PlaneGeometry(0.18, 4.4);
const dashMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
for (const lx of [-2.6, 0, 2.6]) {
  for (let z = 12; z > -210; z -= 11) {
    const m = new THREE.Mesh(dashGeo, dashMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(lx, 0.02, z);
    scene.add(m);
    dashes.push(m);
  }
}

// 양쪽 네온 레일 + 네온 아치 + 스카이라인 빌딩
const railMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 320), railMat);
leftRail.position.set(-Core.ROAD_HALF - 0.12, 0.25, -130);
const rightRail = leftRail.clone();
rightRail.position.x = Core.ROAD_HALF + 0.12;
scene.add(leftRail, rightRail);

const arches = [];
const archMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
for (let z = -10; z > -240; z -= 32) {
  const g = new THREE.Group();
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.2, 0.35), archMat);
  pL.position.set(-Core.ROAD_HALF - 0.7, 3.6, 0);
  const pR = pL.clone(); pR.position.x = Core.ROAD_HALF + 0.7;
  const top = new THREE.Mesh(new THREE.BoxGeometry(Core.ROAD_HALF * 2 + 1.8, 0.28, 0.28), railMat);
  top.position.set(0, 7.2, 0);
  g.add(pL, pR, top);
  g.position.z = z;
  scene.add(g);
  arches.push(g);
}

const buildings = [];
const bMat1 = new THREE.MeshStandardMaterial({ color: 0x13112b, emissive: 0x1e1b4b, roughness: 0.7 });
const bMat2 = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0c4a6e, roughness: 0.65 });
for (let i = 0; i < 44; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const bw = 4 + (i * 7 % 7), bh = 10 + (i * 13 % 28), bd = 5 + (i * 5 % 6);
  const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), i % 3 === 0 ? bMat2 : bMat1);
  b.position.set(side * (Core.ROAD_HALF + 6 + (i * 11 % 16)), bh / 2 - 0.1, -i * 6.5);
  scene.add(b);
  buildings.push(b);
}

// 지평선 네온 태양 + 별
const sunCanvas = document.createElement('canvas');
sunCanvas.width = sunCanvas.height = 256;
const sctx = sunCanvas.getContext('2d');
const sunTex = new THREE.CanvasTexture(sunCanvas);
function paintSun(top, bot) {
  sctx.clearRect(0, 0, 256, 256);
  const gr = sctx.createLinearGradient(0, 20, 0, 236);
  gr.addColorStop(0, top); gr.addColorStop(1, bot);
  sctx.fillStyle = gr;
  sctx.beginPath(); sctx.arc(128, 128, 108, 0, Math.PI * 2); sctx.fill();
  sctx.globalCompositeOperation = 'destination-out';
  for (let y = 148; y < 236; y += 14) sctx.fillRect(0, y, 256, 4 + (y - 148) * 0.05);
  sctx.globalCompositeOperation = 'source-over';
  sunTex.needsUpdate = true;
}
paintSun('#fde047', '#f43f5e');
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false }));
sunSprite.scale.set(78, 78, 1);
sunSprite.position.set(0, 26, -240);
scene.add(sunSprite);

// 별빛 파티클
const starPos = new Float32Array(360 * 3);
for (let i = 0; i < 360; i++) {
  starPos[i * 3] = (Math.random() - 0.5) * 260;
  starPos[i * 3 + 1] = 14 + Math.random() * 90;
  starPos[i * 3 + 2] = -60 - Math.random() * 220;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.7, fog: false })));

// 2. 플레이어 3D 스포츠카 모델
function makePlayerCar() {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.72, roughness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.15 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.52, 3.85), bodyMat);
  chassis.position.y = 0.48;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 1.85), darkMat);
  cabin.position.set(0, 0.92, -0.15);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 0.36), bodyMat);
  spoiler.position.set(0, 0.98, 1.65);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.08), tailMat);
  tailBar.position.set(0, 0.56, 1.94);
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), headMat);
  headL.position.set(-0.52, 0.5, -1.94);
  const headR = headL.clone(); headR.position.x = 0.52;

  // 바퀴 4개
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.26, 14);
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.86, -1.15], [0.86, -1.15], [-0.86, 1.15], [0.86, 1.15]]) {
    const w = new THREE.Mesh(wGeo, darkMat);
    w.position.set(wx, 0.32, wz);
    car.add(w);
  }

  // 니트로 불꽃 2개
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  const flameGeo = new THREE.ConeGeometry(0.18, 1.3, 8);
  flameGeo.rotateX(Math.PI / 2);
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.38, 0.38, 2.5);
  const flameR = flameL.clone(); flameR.position.x = 0.38;
  flameL.visible = flameR.visible = false;

  // 실드 돔
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.45 })
  );
  shieldMesh.position.y = 0.8;
  shieldMesh.visible = false;

  car.add(chassis, cabin, spoiler, tailBar, headL, headR, flameL, flameR, shieldMesh);
  car.userData = { flameL, flameR, shieldMesh };
  return car;
}

const playerCar = makePlayerCar();
scene.add(playerCar);

// 홀로그램 3D 고스트 라이벌 차량 (1회 생성 재사용)
function makeGhostCar() {
  const g = new THREE.Group();
  const holoMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.34, wireframe: false });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, wireframe: true, transparent: true, opacity: 0.7 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.54, 3.88), holoMat);
  chassis.position.y = 0.48;
  const wire = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 3.9), wireMat);
  wire.position.y = 0.48;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 1.85), holoMat);
  cabin.position.set(0, 0.92, -0.15);
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
  beacon.position.set(0, 1.72, 0);
  g.add(chassis, wire, cabin, beacon);
  g.visible = false;
  return g;
}
const ghostCar = makeGhostCar();
scene.add(ghostCar);

// 네온 빗길 파티클 (90개 1회 생성 재사용) + 사이버 터널 리브 (12개 1회 생성 재사용)
const rainGroup = new THREE.Group();
const rainGeo = new THREE.BoxGeometry(0.03, 1.45, 0.03);
const rainMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.58 });
const rainDrops = [];
for (let i = 0; i < 90; i++) {
  const m = new THREE.Mesh(rainGeo, rainMat);
  m.position.set((Math.random() - 0.5) * 26, Math.random() * 14, -Math.random() * 56 + 4);
  m.rotation.z = 0.08;
  rainGroup.add(m);
  rainDrops.push(m);
}
rainGroup.visible = false;
scene.add(rainGroup);

const tunnelGroup = new THREE.Group();
const tunnelRibMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b, transparent: true, opacity: 0.85 });
const tunnelNeonMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
const tunnelRibs = [];
for (let i = 0; i < 12; i++) {
  const rib = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(Core.ROAD_HALF * 2 + 2.4, 0.55, 2.6), tunnelRibMat);
  top.position.set(0, 6.2, 0);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.4, 2.6), tunnelRibMat);
  sideL.position.set(-Core.ROAD_HALF - 1.1, 3.1, 0);
  const sideR = sideL.clone(); sideR.position.x = Core.ROAD_HALF + 1.1;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(Core.ROAD_HALF * 1.9, 0.12, 0.28), tunnelNeonMat);
  strip.position.set(0, 5.88, 0);
  rib.add(top, sideL, sideR, strip);
  rib.position.z = -i * 14;
  tunnelGroup.add(rib);
  tunnelRibs.push(rib);
}
tunnelGroup.visible = false;
scene.add(tunnelGroup);

function ghostKey(trackId) {
  if (trackId === 'daily') return `neon3d.ghost.daily.${Core.dailySeed()}`;
  return `neon3d.ghost.${trackId}`;
}
function loadGhost(trackId) {
  try {
    const raw = JSON.parse(localStorage.getItem(ghostKey(trackId)) || 'null');
    if (raw && Array.isArray(raw.frames) && raw.frames.length >= 4) return raw;
  } catch (e) {}
  return Core.makeAiPaceGhost(trackId);
}
function saveGhost(trackId, score, frames) {
  try {
    if (!frames || frames.length < 4) return;
    localStorage.setItem(ghostKey(trackId), JSON.stringify({ label: '🏆 내 최고 고스트', score, frames: frames.slice(0, 600) }));
  } catch (e) {}
}
let activeGhost = null, recFrames = [], recAcc = 0, ghostWasAhead = true, curZone = 'clear';

// 트래픽·픽업·파티클 풀 & 재사용 Geometry/Material 캐시 (WebGL 메모리 누수 방지)
const trafficMeshes = new Map();
const pickupMeshes = new Map();
const sparks = [];
const geoCache = new Map();
const matCache = new Map();
const boxGeo = (w, h, l) => {
  const k = `${w.toFixed(2)}_${h.toFixed(2)}_${l.toFixed(2)}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, l));
  return geoCache.get(k);
};
const trafficMat = color => {
  const k = `t_${color}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.32, emissive: color, emissiveIntensity: 0.18 }));
  return matCache.get(k);
};
const SHARED_CABIN_MAT = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
const SHARED_TAIL_MAT = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const SHARED_PICKUP_GEO = new THREE.OctahedronGeometry(0.68, 0);
const SHARED_PICKUP_MAT = {
  shield: new THREE.MeshBasicMaterial({ color: 0x34d399 }),
  nitro: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
};
const SHARED_SPARK_GEO = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const sparkMat = color => {
  const k = `s_${color}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color }));
  return matCache.get(k);
};

function makeTrafficMesh(c) {
  const g = new THREE.Group();
  const h = c.kind === 'truck' ? 1.45 : 0.62;
  const body = new THREE.Mesh(boxGeo(c.w * 1.95, h, c.l * 1.95), trafficMat(c.color));
  body.position.y = h / 2 + 0.25;
  g.add(body);
  if (c.kind !== 'truck') {
    const top = new THREE.Mesh(boxGeo(c.w * 1.5, 0.42, c.l * 0.95), SHARED_CABIN_MAT);
    top.position.set(0, h + 0.42, 0.1);
    g.add(top);
  }
  const tail = new THREE.Mesh(boxGeo(c.w * 1.6, 0.14, 0.08), SHARED_TAIL_MAT);
  tail.position.set(0, 0.52, c.l * 0.98);
  g.add(tail);
  return g;
}

function makePickupMesh(pk) {
  const mesh = new THREE.Mesh(SHARED_PICKUP_GEO, pk.kind === 'shield' ? SHARED_PICKUP_MAT.shield : SHARED_PICKUP_MAT.nitro);
  mesh.position.y = 1.05;
  return mesh;
}

function spawnSparks(x, z, color = 0xfde047, n = 16) {
  const mat = sparkMat(color);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(SHARED_SPARK_GEO, mat);
    m.position.set(x, 0.7, z);
    scene.add(m);
    sparks.push({ m, vx: (Math.random() - 0.5) * 14, vy: 3 + Math.random() * 7, vz: (Math.random() - 0.5) * 14, life: 0.55 });
  }
}

function applyTrackTheme(tr) {
  scene.background = new THREE.Color(tr.skyTop);
  scene.fog = new THREE.FogExp2(tr.fog, 0.0085);
  railMat.color.setHex(tr.railColor);
  archMat.color.setHex(tr.accent);
  paintSun(tr.sunTop, tr.sunBot);
}

// ── UI & 콜아웃 ──
let callT = 0;
function showCallout(txt) {
  const el = $('callout');
  el.textContent = txt;
  el.classList.add('show');
  clearTimeout(callT);
  callT = setTimeout(() => el.classList.remove('show'), 950);
}

function renderTrackMenu() {
  $('trackList').innerHTML = Object.values(Core.TRACKS).map(t => `
    <button type="button" class="tr-btn${t.id === selectedTrack ? ' on' : ''}" data-tr="${t.id}">
      <div><b>${t.name}</b><small>${t.sub}</small></div>
      <span style="font:700 12px var(--mono);color:#fde047">최고 ${getBest(t.id).toLocaleString()}</span>
    </button>`).join('');
  $('trackList').querySelectorAll('.tr-btn').forEach(b => {
    b.onclick = () => { selectedTrack = b.dataset.tr; applyTrackTheme(Core.TRACKS[selectedTrack]); renderTrackMenu(); tone(520, 680, 0.06, 'sine', 0.05); };
  });
  $('bestBadge').textContent = `🏆 최고 ${getBest(selectedTrack).toLocaleString()}점`;
}

function clearMeshes() {
  for (const m of trafficMeshes.values()) scene.remove(m);
  trafficMeshes.clear();
  for (const m of pickupMeshes.values()) scene.remove(m);
  pickupMeshes.clear();
  for (const sp of sparks.splice(0)) scene.remove(sp.m);
}

function resetInput() {
  input.left = false; input.right = false; input.boost = false;
  ['btnLeft', 'btnRight', 'btnNitro'].forEach(id => { const el = $(id); if (el) el.classList.remove('on'); });
}

function startRun(trackId = selectedTrack) {
  selectedTrack = trackId;
  resetInput();
  clearMeshes();
  sim = Core.createSim({ track: selectedTrack });
  activeGhost = loadGhost(selectedTrack);
  recFrames = [[0, 0, 0, 0]]; recAcc = 0; ghostWasAhead = true; curZone = 'clear';
  rainGroup.visible = false; tunnelGroup.visible = false;
  applyTrackTheme(sim.track);
  running = true;
  $('menuOv').hidden = true;
  $('overOv').hidden = true;
  $('hudTop').hidden = false;
  $('hudNitro').hidden = false;
  $('touchPad').hidden = false;
  $('hudGhostBox').hidden = !activeGhost;
  if (window.Gate && Gate.setActivity) Gate.setActivity({ act: 'solo', room: '' });
  if (soundOn && window.BennyBgm) { if (!BennyBgm.on) BennyBgm.toggle(); BennyBgm.start('arcade'); }
  tone(330, 880, 0.22, 'triangle', 0.08);
}

function finishRun() {
  running = false;
  resetInput();
  ghostCar.visible = false;
  const sc = Math.round(sim.score);
  const prevBest = getBest(sim.track.id);
  setBest(sim.track.id, sc);
  if (sc >= prevBest && recFrames.length >= 4) saveGhost(sim.track.id, sc, recFrames);
  $('overTrack').textContent = sim.track.name;
  $('resScore').textContent = sc.toLocaleString();
  $('resDist').textContent = (sim.dist / 1000).toFixed(2) + ' km';
  $('resNear').textContent = sim.nearMisses + '회';
  $('resMax').textContent = sim.maxKmh + ' km/h';
  $('overOv').hidden = false;
  $('touchPad').hidden = true;
  if (window.Gate && Gate.setActivity) Gate.setActivity({ act: 'lobby', room: '' });
  if (window.GRank && GRank.result) {
    try { GRank.result('neon3d', { mode: 'ai', res: sc >= 2500 ? 'w' : 'l', score: sc, tier: sim.track.id }); } catch (e) {}
  }
}

function backToMenu() {
  running = false;
  resetInput();
  sim = null;
  ghostCar.visible = false;
  rainGroup.visible = false;
  tunnelGroup.visible = false;
  clearMeshes();
  $('hudTop').hidden = true;
  $('hudNitro').hidden = true;
  $('touchPad').hidden = true;
  $('overOv').hidden = true;
  $('menuOv').hidden = false;
  renderTrackMenu();
  if (window.Gate && Gate.setActivity) Gate.setActivity({ act: 'lobby', room: '' });
}

// ── 입력 바인딩 (키보드 + 터치 + 포커스 이탈 자동 초기화) ──
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetInput(); });
window.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'Shift') {
    input.boost = true;
    if (running && e.key === ' ') e.preventDefault();
  }
  if ((e.key === 'c' || e.key === 'C') && running) {
    camMode = (camMode + 1) % 3;
    $('camBtn').textContent = CAM_LABELS[camMode];
  }
  if (e.key === 'Escape' && running) backToMenu();
});
window.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'Shift') input.boost = false;
});

function bindTouch(el, key) {
  const on = e => { e.preventDefault(); input[key] = true; el.classList.add('on'); };
  const off = e => { e.preventDefault(); input[key] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
}
bindTouch($('btnLeft'), 'left');
bindTouch($('btnRight'), 'right');
bindTouch($('btnNitro'), 'boost');

const toggleSound = () => {
  soundOn = !soundOn;
  $('bgmMenuBtn').textContent = soundOn ? '🎵 사운드 켬' : '🔇 사운드 끔';
  $('bgmInBtn').textContent = soundOn ? '🎵' : '🔇';
  if (window.BennyBgm) { if (soundOn && !BennyBgm.on) BennyBgm.toggle(); else if (!soundOn && BennyBgm.on) BennyBgm.toggle(); }
};
$('bgmMenuBtn').onclick = toggleSound;
$('bgmInBtn').onclick = toggleSound;
$('camBtn').onclick = () => { camMode = (camMode + 1) % 3; $('camBtn').textContent = CAM_LABELS[camMode]; };
$('startBtn').onclick = () => startRun();
$('retryBtn').onclick = () => startRun();
$('menuBackBtn').onclick = backToMenu;
$('overMenuBtn').onclick = backToMenu;
$('rankBtn').onclick = () => { if (window.GRank) GRank.open('neon3d'); };
$('overRankBtn').onclick = () => { if (window.GRank) GRank.open('neon3d'); };

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── 메인 60fps 3D 루프 ──
let prevT = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevT) / 1000);
  prevT = now;

  const spd = running && sim ? sim.speed : 26;
  // 배경 도로·아치·빌딩 무한 스크롤
  for (const d of dashes) { d.position.z += spd * dt; if (d.position.z > 16) d.position.z -= 220; }
  for (const a of arches) { a.position.z += spd * dt; if (a.position.z > 18) a.position.z -= 256; }
  for (const b of buildings) { b.position.z += spd * dt * 0.85; if (b.position.z > 20) b.position.z -= 286; }

  if (running && sim) {
    const evs = Core.step(sim, dt, input);
    for (const ev of evs) {
      if (ev.type === 'nearmiss') {
        showCallout(`🔥 아슬아슬 ×${ev.combo}! +${ev.pts}`);
        spawnSparks(sim.px, -0.5, 0xf472b6, 10);
        tone(520 + ev.combo * 80, 960 + ev.combo * 90, 0.14, 'triangle', 0.08);
      } else if (ev.type === 'orb') {
        spawnSparks(ev.x, 0, 0x38bdf8, 8);
        tone(660, 1180, 0.12, 'sine', 0.07);
      } else if (ev.type === 'shield_get') {
        showCallout('🛡️ 에너지 실드 장착!');
        tone(440, 880, 0.25, 'sine', 0.08);
      } else if (ev.type === 'shield_break') {
        showCallout('💥 실드로 충돌 방어!');
        spawnSparks(sim.px, 0, 0x34d399, 26);
        tone(220, 80, 0.3, 'sawtooth', 0.11);
      } else if (ev.type === 'crash') {
        spawnSparks(sim.px, 0, 0xf43f5e, 34);
        tone(160, 42, 0.45, 'sawtooth', 0.13);
        finishRun();
      }
    }

    // 플레이어 차 위치·기울기·니트로 불꽃·실드 반영
    playerCar.position.set(sim.px, 0, 0);
    playerCar.rotation.z = sim.roll;
    playerCar.rotation.y = -sim.pvx * 0.015;
    playerCar.visible = sim.invuln <= 0 || Math.floor(now / 70) % 2 === 0;
    const { flameL, flameR, shieldMesh } = playerCar.userData;
    flameL.visible = flameR.visible = sim.boosting;
    if (sim.boosting) {
      const sc = 0.85 + Math.random() * 0.55;
      flameL.scale.set(1, 1, sc); flameR.scale.set(1, 1, sc);
    }
    shieldMesh.visible = sim.shield;
    if (sim.shield) shieldMesh.rotation.y += dt * 1.8;

    // 고스트 궤적 기록 + 홀로그램 라이벌 위치 & 추월 판정
    recAcc += dt;
    if (recAcc >= 0.2 && recFrames.length < 600) {
      recAcc = 0;
      recFrames.push([Number(sim.time.toFixed(2)), Number(sim.dist.toFixed(1)), Number(sim.px.toFixed(2)), Number(sim.roll.toFixed(3))]);
    }
    if (activeGhost && activeGhost.frames) {
      const gs = Core.sampleGhost(activeGhost.frames, sim.time);
      if (gs) {
        const diff = sim.dist - gs.dist; // +면 내가 앞섬
        const relZ = -diff; // 음수면 내 앞
        ghostCar.visible = relZ > -145 && relZ < 24;
        if (ghostCar.visible) {
          ghostCar.position.set(gs.px, 0, relZ);
          ghostCar.rotation.z = gs.roll || 0;
        }
        if (ghostWasAhead && diff > 4 && sim.time > 2.5) {
          ghostWasAhead = false;
          sim.score += 300;
          showCallout('👻 고스트 추월!! +300');
          tone(587, 1175, 0.18, 'triangle', 0.09);
        } else if (!ghostWasAhead && diff < -6) {
          ghostWasAhead = true;
        }
        const hg = $('hudGhost');
        if (hg) {
          const m = Math.round(diff);
          hg.textContent = `👻 ${m >= 0 ? '+' : ''}${m}m`;
          hg.style.color = m >= 0 ? '#6ee7b7' : '#fda4af';
        }
      }
    }

    // 동적 구간 날씨(네온 빗길 · 사이버 터널) 전환 및 애니메이션
    const nextZ = Core.weatherZone(sim.dist);
    if (nextZ !== curZone) {
      curZone = nextZ;
      rainGroup.visible = curZone === 'rain';
      tunnelGroup.visible = curZone === 'tunnel';
      if (curZone === 'rain') { showCallout('🌧️ 네온 빗길 구간 진입!'); scene.fog.density = 0.011; }
      else if (curZone === 'tunnel') { showCallout('🚇 사이버 하이퍼 터널!'); scene.fog.density = 0.013; }
      else { showCallout('🌌 네온 하이웨이 복귀!'); scene.fog.density = 0.0085; }
    }
    if (rainGroup.visible) {
      for (const d of rainDrops) {
        d.position.y -= 28 * dt; d.position.z += spd * 0.75 * dt;
        if (d.position.y < 0 || d.position.z > 8) { d.position.set((Math.random() - 0.5) * 26, 10 + Math.random() * 6, -Math.random() * 54); }
      }
    }
    if (tunnelGroup.visible) {
      for (const rib of tunnelRibs) { rib.position.z += spd * dt; if (rib.position.z > 14) rib.position.z -= 12 * 14; }
    }
    underLight.position.set(sim.px, 1.2, 0);

    // 카메라 3종 + 니트로 다이나믹 FOV
    const wantFov = sim.boosting ? 76 : 62;
    camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
    if (camMode === 0) {
      camera.position.set(sim.px * 0.62, 3.6, 8.2);
      camera.lookAt(sim.px * 0.45, 1.0, -24);
    } else if (camMode === 1) {
      camera.position.set(sim.px * 0.78, 1.9, 5.4);
      camera.lookAt(sim.px * 0.65, 0.9, -28);
    } else {
      camera.position.set(sim.px, 1.38, -0.4);
      camera.lookAt(sim.px, 1.15, -36);
    }

    // 트래픽 메시 동기화
    const aliveIds = new Set();
    for (const c of sim.traffic) {
      aliveIds.add(c.id);
      let m = trafficMeshes.get(c.id);
      if (!m) { m = makeTrafficMesh(c); scene.add(m); trafficMeshes.set(c.id, m); }
      m.position.set(c.x, 0, c.z);
    }
    for (const [id, m] of trafficMeshes.entries()) {
      if (!aliveIds.has(id)) { scene.remove(m); trafficMeshes.delete(id); }
    }

    // 픽업 메시 동기화
    const alivePks = new Set();
    for (const pk of sim.pickups) {
      alivePks.add(pk.id);
      let m = pickupMeshes.get(pk.id);
      if (!m) { m = makePickupMesh(pk); scene.add(m); pickupMeshes.set(pk.id, m); }
      m.position.set(pk.x, 1.05 + Math.sin(now * 0.006 + pk.id) * 0.2, pk.z);
      m.rotation.y += dt * 3;
    }
    for (const [id, m] of pickupMeshes.entries()) {
      if (!alivePks.has(id)) { scene.remove(m); pickupMeshes.delete(id); }
    }

    // HUD 업데이트
    $('hudScore').textContent = Math.round(sim.score).toLocaleString();
    $('hudSpeed').textContent = String(Math.round(sim.speed * 3.1));
    $('hudDist').textContent = (sim.dist / 1000).toFixed(2) + ' km';
    $('nitroFill').style.width = `${Math.round(sim.nitro)}%`;
    $('hudShield').textContent = sim.shield ? '🛡️ 실드 활성 · ⚡ NITRO' : '⚡ NITRO';
    $('hudComboBox').hidden = sim.combo <= 0;
    if (sim.combo > 0) $('hudCombo').textContent = `×${sim.combo}`;
  } else {
    // 메뉴 배경: 차가 부드럽게 좌우로 크루징하는 쇼룸 연출
    playerCar.position.set(Math.sin(now * 0.0009) * 2.2, 0, 0);
    playerCar.rotation.z = -Math.cos(now * 0.0009) * 0.08;
    camera.position.set(Math.sin(now * 0.0005) * 3.2, 3.2, 7.6);
    camera.lookAt(0, 1.1, -18);
  }

  // 스파크 파티클 업데이트
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.life -= dt;
    if (sp.life <= 0) { scene.remove(sp.m); sparks.splice(i, 1); continue; }
    sp.vy -= 22 * dt;
    sp.m.position.x += sp.vx * dt; sp.m.position.y = Math.max(0.1, sp.m.position.y + sp.vy * dt); sp.m.position.z += sp.vz * dt;
    sp.m.scale.setScalar(sp.life * 1.8);
  }

  renderer.render(scene, camera);
}

renderTrackMenu();
applyTrackTheme(Core.TRACKS[selectedTrack]);
requestAnimationFrame(animate);

window.__neon3d = { startRun, get sim() { return sim; } };
