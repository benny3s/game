/* 베니 아케이드 — 집 PC 전용 Godot 3D 게임 런처 (관리자 로그인 시에만 노출)
   클릭 → benny-pc://run|stop|folder/<football|racing> → D:\Apps\_launcher\benny_pc.py */
(() => {
  const $ = id => document.getElementById(id);

  const GAMES = {
    football: {
      id: "football",
      title: "⚽ 베니 풋볼",
      subtitle: "Godot 4.4 3D PC 축구 게임 · 로컬 전용 빌드",
      accent: "linear-gradient(135deg,#16a34a,#15803d)",
      controls: [
        "<b>공격</b>: 패스 ✕/S · 스루 △/W · 로빙/크로스 □/A · 슛 ○/D (위닝 배치 전환 가능)",
        "<b>수비</b>: 태클 ○/D · 슬라이딩 □/A · 선수 바꾸기 L1/Q · 동료 압박 R1/C · 따라붙기 ✕/S",
        "<b>편의</b>: 로비 <b>K / △(Y)</b> 키 배치(FC↔위닝) · <b>O / Share</b> 메뉴 확인(✕↔○) · 일시정지 다시 보기 · <b>F8</b> 이상한 장면 표시",
        "<b>종료</b>: 로비에서 <b>Esc / 취소 버튼 2회</b>, 경기 중 <b>일시정지 → 게임 종료</b>",
      ],
    },
    racing: {
      id: "racing",
      title: "🏎️ 베니 레이싱",
      subtitle: "Godot 4.4 3D PC 레이싱 게임 · 로컬 전용 빌드",
      accent: "linear-gradient(135deg,#dc2626,#991b1b)",
      controls: [
        "<b>주행</b>: 패드 R2 가속 · L2 브레이크 · 왼쪽 스틱 조향 (키보드 방향키)",
        "<b>카메라 · 편의</b>: Y / <b>C</b> 카메라 전환 · 일시정지(Esc/Start)에서 복기·리플레이·설정 변경",
        "<b>종료</b>: 시작 화면 <b>Esc</b>, 주행 중 <b>일시정지 → 게임 종료</b>",
      ],
    },
  };

  const q = new URLSearchParams(location.search);
  const rawId = (q.get("g") || "football").toLowerCase();
  const meta = GAMES[rawId] || GAMES.football;

  document.title = meta.title + " — Benny Arcade";
  $("title").textContent = meta.title;
  $("subtitle").textContent = meta.subtitle;
  $("btnRun").style.background = meta.accent;
  $("controls").innerHTML = meta.controls.map(line => "<div>" + line + "</div>").join("");
  $("switcher").innerHTML = Object.values(GAMES)
    .filter(g => g.id !== meta.id)
    .map(g => '<a class="btn" href="?g=' + g.id + '">' + g.title + " 열기</a>")
    .join("");

  function showGuest() {
    $("admin").classList.add("hidden");
    $("guest").classList.remove("hidden");
  }

  function showAdmin() {
    $("guest").classList.add("hidden");
    $("admin").classList.remove("hidden");
    $("btnRun").onclick = () => {
      location.href = "benny-pc://run/" + meta.id;
      $("st").textContent = meta.title + " 실행을 요청했습니다. (이미 켜져 있으면 해당 창을 앞으로 가져옵니다)";
    };
    $("btnStop").onclick = () => {
      location.href = "benny-pc://stop/" + meta.id;
      $("st").textContent = meta.title + " 종료를 요청했습니다.";
    };
    $("btnFolder").onclick = () => {
      location.href = "benny-pc://folder/" + meta.id;
      $("st").textContent = meta.title + " 폴더를 엽니다.";
    };
  }

  if (typeof Gate === "undefined" || !Gate.state) {
    showGuest();
    return;
  }
  const apply = s => {
    if (s && s.isAdmin) showAdmin();
    else showGuest();
  };
  apply(Gate.state);
  if (Gate.onChange) Gate.onChange(apply);
})();
