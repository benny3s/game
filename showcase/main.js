/* 베니 아케이드 — AI · 외부 명작 컬렉션 인터랙션 */
(() => {
  "use strict";
  const CAT = window.ShowcaseCatalog;
  if (!CAT) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = m => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, 2200); } catch (e) {} };

  const FAV_KEY = "benny.showcase.favs.v1";
  const REV_KEY = "benny.showcase.review.v1";

  function loadJson(key, fb) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fb; } catch (e) { return fb; }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  let activeCat = "all";
  let query = "";
  let favOnly = false;
  let isAdmin = false;
  let favs = new Set(loadJson(FAV_KEY, []));
  let reviews = loadJson(REV_KEY, {});

  function visibleItems() {
    const q = query.trim().toLowerCase();
    return CAT.ITEMS.filter(it => {
      if (it.cat === "local" && !isAdmin) return false;
      if (activeCat !== "all" && it.cat !== activeCat) return false;
      if (favOnly && !favs.has(it.id)) return false;
      if (!q) return true;
      const hay = [it.title, it.desc, it.note, it.badge, it.license, ...(it.tags || [])].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function renderTabs() {
    const cats = CAT.CATEGORIES.filter(c => c.id !== "local" || isAdmin);
    $("catTabs").innerHTML = cats.map(c => {
      const cnt = CAT.ITEMS.filter(it => (it.cat !== "local" || isAdmin) && (c.id === "all" || it.cat === c.id)).length;
      const sel = c.id === activeCat;
      return `<button type="button" class="sc-tab" role="tab" data-cat="${esc(c.id)}" aria-selected="${sel}">${c.em} ${esc(c.label)}<span class="cnt">${cnt}</span></button>`;
    }).join("");
    $("catTabs").querySelectorAll(".sc-tab").forEach(btn => {
      btn.onclick = () => {
        activeCat = btn.dataset.cat;
        renderTabs();
        renderGrid();
      };
    });
  }

  function renderGrid() {
    const items = visibleItems();
    const totalAll = CAT.ITEMS.filter(it => it.cat !== "local" || isAdmin).length;
    const revDone = Object.keys(reviews).length;
    $("countLabel").textContent = `표시 ${items.length}개 · 즐겨찾기 ${favs.size}개 · 검토 표시 ${revDone}개`;
    if ($("revProgressPill")) $("revProgressPill").textContent = `검토 진행: ${revDone} / ${totalAll}`;
    $("emptyState").hidden = items.length > 0;
    $("cardGrid").innerHTML = items.map(it => {
      const isFav = favs.has(it.id);
      const rev = reviews[it.id] || "";
      const targetAttr = it.internal ? "" : ' target="_blank" rel="noopener noreferrer"';
      const playLabel = it.internal ? "🖥️ 런처 열기 →" : "▶ 새 탭에서 열기 ↗";
      return `<article class="sc-card${it.featured ? " featured" : ""}" data-id="${esc(it.id)}">
        <div class="sc-card-hd">
          <div class="sc-badges">
            <span class="sc-pill">${esc(it.badge)}</span>
            <span class="sc-pill lic">${esc(it.license)}</span>
            <span class="sc-pill dev">${esc(it.device)}</span>
          </div>
          <button type="button" class="sc-fav" data-fav="${esc(it.id)}" aria-pressed="${isFav}" aria-label="즐겨찾기">${isFav ? "★" : "☆"}</button>
        </div>
        <h2 class="sc-title">${it.em} ${esc(it.title)}</h2>
        <p class="sc-desc">${esc(it.desc)}</p>
        <div class="sc-note">${esc(it.note)}</div>
        <div class="sc-review-row" aria-label="검토 표시">
          <button type="button" class="sc-rev-btn${rev === "keep" ? " on-keep" : ""}" data-rev="keep" data-id="${esc(it.id)}">👍 유지</button>
          <button type="button" class="sc-rev-btn${rev === "later" ? " on-later" : ""}" data-rev="later" data-id="${esc(it.id)}">📌 이식 검토</button>
          <button type="button" class="sc-rev-btn${rev === "drop" ? " on-drop" : ""}" data-rev="drop" data-id="${esc(it.id)}">🗑️ 제외</button>
        </div>
        <div class="sc-actions">
          <a class="sc-play" href="${esc(it.url)}"${targetAttr}>${playLabel}</a>
          ${it.repo ? `<a class="sc-repo" href="${esc(it.repo)}" target="_blank" rel="noopener noreferrer">${esc(it.repoLabel || "소스 ↗")}</a>` : ""}
        </div>
      </article>`;
    }).join("");

    $("cardGrid").querySelectorAll("[data-fav]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.fav;
        if (favs.has(id)) favs.delete(id);
        else favs.add(id);
        saveJson(FAV_KEY, [...favs]);
        renderGrid();
        if (!$("reviewPanel").hidden) renderReviewSummary();
      };
    });
    $("cardGrid").querySelectorAll("[data-rev]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        const val = btn.dataset.rev;
        if (reviews[id] === val) delete reviews[id];
        else reviews[id] = val;
        saveJson(REV_KEY, reviews);
        renderGrid();
        if (!$("reviewPanel").hidden) renderReviewSummary();
      };
    });
  }

  function buildReviewText() {
    const groups = { keep: [], later: [], drop: [] };
    for (const it of CAT.ITEMS) {
      const r = reviews[it.id];
      if (r && groups[r]) groups[r].push(`- ${it.title} (${it.url})`);
    }
    const lines = [
      "=== 베니 아케이드 AI·외부 컬렉션 검토 메모 ===",
      `[👍 유지 (${groups.keep.length})]`,
      ...(groups.keep.length ? groups.keep : ["- 없음"]),
      "",
      `[📌 직접 이식 검토 (${groups.later.length})]`,
      ...(groups.later.length ? groups.later : ["- 없음"]),
      "",
      `[🗑️ 제외 (${groups.drop.length})]`,
      ...(groups.drop.length ? groups.drop : ["- 없음"]),
    ];
    return lines.join("\n");
  }

  function renderReviewSummary() {
    $("reviewBody").textContent = buildReviewText();
  }

  $("searchInput").addEventListener("input", e => {
    query = e.target.value || "";
    renderGrid();
  });
  $("favOnlyBtn").onclick = () => {
    favOnly = !favOnly;
    $("favOnlyBtn").setAttribute("aria-pressed", String(favOnly));
    renderGrid();
  };
  $("reviewBtn").onclick = () => {
    const open = $("reviewPanel").hidden;
    $("reviewPanel").hidden = !open;
    $("reviewBtn").setAttribute("aria-pressed", String(open));
    if (open) renderReviewSummary();
  };
  $("closeReviewBtn").onclick = () => {
    $("reviewPanel").hidden = true;
    $("reviewBtn").setAttribute("aria-pressed", "false");
  };
  $("copyReviewBtn").onclick = async () => {
    try {
      await navigator.clipboard.writeText(buildReviewText());
      toast("검토 메모를 클립보드에 복사했어요!");
    } catch (e) {
      toast("복사에 실패했어요. 위 텍스트를 직접 선택해 주세요.");
    }
  };

  function applyGate(s) {
    isAdmin = !!(s && s.isAdmin);
    $("pcHubBtn").hidden = !isAdmin;
    if (!isAdmin && activeCat === "local") activeCat = "all";
    renderTabs();
    renderGrid();
    try { if (window.Gate && Gate.setActivity) Gate.setActivity({ act: "showcase", room: "" }); } catch (e) {}
  }

  if (window.Gate && Gate.state) {
    applyGate(Gate.state);
    if (Gate.onChange) Gate.onChange(applyGate);
  } else {
    applyGate(null);
  }
})();
