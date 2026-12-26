/* 베니 아케이드 — 집 PC 전용 게임 & AI/3D 쇼케이스 런처 (관리자 로그인 시에만 노출)
   클릭 → benny-pc://run|stop|folder/<football|racing|flight|retro> → D:\Apps\_launcher\benny_pc.py */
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
    flight: {
      id: "flight",
      title: "✈️ Cayley 3D 비행 시뮬레이터",
      subtitle: "MIT 오픈소스 Three.js 비행 시뮬 · 이 PC 로컬(8891)",
      accent: "linear-gradient(135deg,#0284c7,#0369a1)",
      controls: [
        "<b>출처</b>: github.com/lauramionel/cayley-flight-simulator (<b>MIT License</b>)",
        "<b>실행</b>: <code>benny-pc://run/flight</code> 로 로컬 웹서버(<code>127.0.0.1:8891</code>)가 자동 기동되고 브라우저가 열립니다.",
        "<b>종료</b>: 브라우저 탭을 닫은 뒤 위 <b>■ 게임 종료</b> 버튼으로 8891 로컬 서버를 정리할 수 있습니다.",
      ],
    },
    retro: {
      id: "retro",
      title: "🕹️ 레트로 픽셀 아케이드 12종",
      subtitle: "MIT 오픈소스 순수 HTML5 Canvas 모음 · 이 PC 로컬(8891)",
      accent: "linear-gradient(135deg,#7c3aed,#5b21b6)",
      controls: [
        "<b>출처</b>: github.com/humancto/legacy-games (코드 <b>MIT License</b>, 에셋은 원작자 라이선스)",
        "<b>수록</b>: Space Shooter · Flappy Chicken · Gothicvania · Tiny RPG · Warped City 등 12종",
        "<b>실행</b>: <code>benny-pc://run/retro</code> 로 로컬 웹서버(<code>127.0.0.1:8891</code>)가 열립니다.",
      ],
    },
    showcase: {
      id: "showcase",
      title: "🌐 AI · 3D 쇼케이스 & 로컬 MIT 허브",
      subtitle: "OpenAI GPT-6.3 Astra 공식 데모 바로가기 + 이 PC MIT 웹게임 런처",
      isShowcase: true,
    },
  };

  const LOCAL_MIT = [
    { id: "flight", title: "✈️ Cayley 3D 비행 시뮬레이터 (MIT)", desc: "Three.js 무빌드 비행 시뮬레이터 · D:\\Apps\\webgames\\flight", accent: "linear-gradient(135deg,#0284c7,#0369a1)" },
    { id: "retro", title: "🕹️ 레트로 픽셀 아케이드 12종 (MIT)", desc: "순수 HTML5 Canvas 레트로 모음 · D:\\Apps\\webgames\\retro", accent: "linear-gradient(135deg,#7c3aed,#5b21b6)" },
  ];

  const EXT_SHOWCASE = [
    { title: "🌐 베니 AI · 외부 명작 컬렉션 허브 (34종 검증 링크)", desc: "OpenAI Astra 16종 · 스마트대디 · 에용.zip · MIT 웹게임 전체 보기", url: "../showcase/" },
    { title: "🚀 OpenAI Developers Showcase Games (공식 36종)", desc: "LINEA GT · Parkbound · Void Explorer · Abyss · Métro Paris · Slopwater", url: "https://developers.openai.com/showcase/games" },
    { title: "📺 스마트대디 (@SmartDaddyAI) · 에용.zip 강남역 게임", desc: "한국 AI 바이브코딩 유튜버 채널 및 라이브 웹게임", url: "https://aeyongzip.github.io/lab/gangnam/" },
    { title: "🎰 Games Hub — MIT 오픈소스 브라우저 게임 140+종", desc: "Phaser · Three.js · 순수 JS 오픈소스 미니게임 라이브 허브", url: "https://sausi-7.github.io/games/" },
    { title: "📦 awesome-gpt-6.3-astra-games (GitHub)", desc: "Apex Grid · Tailfin · Aftershock · Sunwind 등 프롬프트·링크 모음", url: "https://github.com/JackChen-me/awesome-gpt-6.3-astra-games" },
    { title: "🧭 awesome-6.3astra (GitHub)", desc: "GPT-6.3 Astra 3D 데모 · 단일 HTML 게임 · 시뮬레이터 카탈로그", url: "https://github.com/dataelement/awesome-6.3astra" },
  ];

  const q = new URLSearchParams(location.search);
  const rawId = (q.get("g") || "football").toLowerCase();
  const meta = GAMES[rawId] || GAMES.football;

  document.title = meta.title + " — Benny Arcade";
  $("title").textContent = meta.title;
  $("subtitle").textContent = meta.subtitle;

  if (!meta.isShowcase) {
    $("btnRun").style.background = meta.accent;
    $("controls").innerHTML = meta.controls.map(line => "<div>" + line + "</div>").join("");
  }

  $("switcher").innerHTML = Object.values(GAMES)
    .filter(g => g.id !== meta.id)
    .map(g => '<a class="btn" href="?g=' + g.id + '">' + g.title + "</a>")
    .join("");

  function showGuest() {
    $("admin").classList.add("hidden");
    $("admin").hidden = true;
    $("guest").classList.remove("hidden");
    $("guest").hidden = false;
  }

  function showAdmin() {
    $("guest").classList.add("hidden");
    $("guest").hidden = true;
    $("admin").classList.remove("hidden");
    $("admin").hidden = false;

    if (meta.isShowcase) {
      $("singleMode").classList.add("hidden");
      $("singleMode").hidden = true;
      $("showcaseMode").classList.remove("hidden");
      $("showcaseMode").hidden = false;
      $("localMitList").innerHTML = LOCAL_MIT.map(item =>
        `<button class="btn go" type="button" data-run="${item.id}" style="background:${item.accent}">${item.title}<br><small style="font-weight:500;opacity:.9;font-size:12px">${item.desc}</small></button>`
      ).join("");
      $("localMitList").querySelectorAll("[data-run]").forEach(btn => {
        btn.onclick = () => {
          const gid = btn.dataset.run;
          location.href = "benny-pc://run/" + gid;
          $("stShow").textContent = `${gid} 로컬 실행을 요청했습니다 (http://127.0.0.1:8891/${gid}/).`;
        };
      });
      $("btnStopWeb").onclick = () => {
        location.href = "benny-pc://stop/flight";
        $("stShow").textContent = "로컬 웹게임 서버(8891) 종료를 요청했습니다.";
      };
      $("extShowcaseList").innerHTML = EXT_SHOWCASE.map(item =>
        `<a class="btn ext" href="${item.url}" target="_blank" rel="noopener noreferrer"><span>${item.title} ↗</span><small>${item.desc}</small></a>`
      ).join("");
      return;
    }

    $("showcaseMode").classList.add("hidden");
    $("showcaseMode").hidden = true;
    $("singleMode").classList.remove("hidden");
    $("singleMode").hidden = false;
    $("btnRun").onclick = () => {
      location.href = "benny-pc://run/" + meta.id;
      $("st").textContent = meta.title + " 실행을 요청했습니다. (이미 켜져 있으면 창을 앞으로 가져오거나 브라우저를 엽니다)";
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
