/* 베니 코드네임 — 통합 방(혼자 요원 · 혼자 팀장 · 친구랑 온라인 · TV 중계 QR) 컨트롤러 */
(() => {
  'use strict';
  const C = window.CodenamesCore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sfx = k => { try { if (window.Cozy && Cozy.sfx) Cozy.sfx.play(k); } catch (e) {} };
  const toast = (m, ms = 2400) => { try { if (window.Cozy && Cozy.toast) Cozy.toast(m, ms); } catch (e) {} };

  const TUTORIAL_STEPS = [
    { tag: 'STEP 1 · 5×5 단어판', title: '우리 팀 요원 단어를 모두 찾으세요!', boardHtml: '<div style="font-size:34px;text-align:center">🔴 9개 vs 🔵 8개</div>', body: '판 위 25개 단어 중 레드 팀(9개)과 블루 팀(8개)의 비밀 요원이 숨어 있어요. 먼저 우리 팀 단어를 모두 찾으면 승리!' },
    { tag: 'STEP 2 · 팀장 힌트', title: '팀장은 딱 한 단어 + 숫자!', boardHtml: '<div style="font-size:34px;text-align:center">🧠 "과일 · 2개"</div>', body: '팀장(스파이마스터)만 카드 색깔을 볼 수 있어요. 예: "과일 · 2개"처럼 우리 팀 단어를 묶는 한 단어 힌트를 냅니다.' },
    { tag: 'STEP 3 · 암살자 주의', title: '☠️ 암살자 카드를 피하세요!', boardHtml: '<div style="font-size:34px;text-align:center">☠️ 누르면 즉시 패배!</div>', body: '검은색 ☠️ 암살자 카드를 누르면 그 즉시 패배! TV 중계 방은 미공개 색과 암살자가 화면에 절대 표시되지 않아요.' },
  ];

  // BGM 연결
  function syncBgm() {
    if (!window.BennyBgm) return;
    const on = BennyBgm.on;
    if ($('bgmBtn')) { $('bgmBtn').textContent = on ? '🎵 BGM 켬' : '🔇 BGM 끔'; $('bgmBtn').setAttribute('aria-pressed', String(on)); }
    if ($('inBgmBtn')) { $('inBgmBtn').textContent = on ? '🎵' : '🔇'; $('inBgmBtn').setAttribute('aria-pressed', String(on)); }
  }
  const toggleBgm = () => {
    if (!window.BennyBgm) return;
    BennyBgm.toggle();
    if (BennyBgm.on) BennyBgm.start($('play').hidden ? 'lounge' : 'mystery');
    syncBgm();
  };
  if ($('bgmBtn')) $('bgmBtn').onclick = toggleBgm;
  if ($('inBgmBtn')) $('inBgmBtn').onclick = toggleBgm;
  syncBgm();

  const openRules = () => {
    if (window.Tutorial && Tutorial.open) Tutorial.open({ id: 'codenames', title: '🔤 베니 코드네임 1분 규칙', autoplay: false, steps: TUTORIAL_STEPS });
    else if (window.Cozy && Cozy.howto) Cozy.howto('codenames', '베니 코드네임 하는 법', TUTORIAL_STEPS.map(x => `<b>${x.title}</b> — ${x.body}`), { force: true });
  };
  if ($('inRulesBtn')) $('inRulesBtn').onclick = openRules;

  // 채팅 토글 (모바일)
  if ($('chatToggleBtn')) $('chatToggleBtn').onclick = () => {
    const open = $('sidePanel').classList.toggle('open');
    $('chatToggleBtn').setAttribute('aria-expanded', String(open));
  };
  if ($('chatCloseBtn')) $('chatCloseBtn').onclick = () => {
    $('sidePanel').classList.remove('open');
    $('chatToggleBtn').setAttribute('aria-expanded', 'false');
  };

  // 게임 세션 상태
  let G = null;
  let aiTimer = 0;

  function myDisplayName() {
    try {
      if (window.GME && GME.me && GME.me.name) return GME.me.name;
      return localStorage.getItem('game.arena.name') || '베니';
    } catch (e) { return '베니'; }
  }

  function clearTimers() {
    clearTimeout(aiTimer);
    aiTimer = 0;
  }

  function addChat(name, text, team = '') {
    if (!G) return;
    G.chats.push({ n: String(name || '?').slice(0, 14), m: String(text || '').slice(0, 90), team, t: Date.now() });
    if (G.chats.length > 40) G.chats.shift();
    renderSide();
  }

  // 온라인 상태 동기화: 각 플레이어 역할에 따라 무누출 publicView 전송!
  function broadcastView() {
    if (!G || !G.net || !G.net.isHost) return;
    const pls = G.net.players || {};
    for (const [uid, p] of Object.entries(pls)) {
      if (uid === G.net.uid) continue;
      const roleObj = G.roles[uid] || { team: 'R', role: (p && p.watch) ? 'tv' : 'operative' };
      const view = C.publicView(G.st, { role: (p && p.watch) ? 'tv' : roleObj.role });
      G.net.send(uid, { t: 'state', view, roles: G.roles, names: G.names, mode: G.soloRole }, true);
    }
  }

  function getMyRole() {
    if (!G) return { team: 'R', role: 'operative' };
    if (G.watch) return { team: 'TV', role: 'tv' };
    if (G.online) return G.roles[G.myId] || { team: 'R', role: 'operative' };
    return { team: 'R', role: G.soloRole }; // 혼자: 레드 요원 또는 레드 팀장
  }

  function currentView() {
    if (!G) return null;
    if (G.online && !G.isHost) return G.remoteView;
    const mr = getMyRole();
    return C.publicView(G.st, { role: (mr.role === 'spymaster' && !G.hideKey) ? 'spymaster' : mr.role === 'tv' ? 'tv' : 'operative' });
  }

  function scheduleAI() {
    clearTimers();
    if (!G || (G.online && !G.isHost) || !G.st || G.st.phase === 'over') return;
    const st = G.st;
    const turn = st.turn;
    // 현재 턴·단계를 사람이 조작해야 하는지 확인
    const hasHuman = (team, role) => {
      if (!G.online) return !G.watch && team === 'R' && G.soloRole === role;
      return Object.entries(G.roles).some(([uid, r]) => !uid.startsWith('ai_') && r.team === team && r.role === role);
    };
    const needRole = st.phase === 'clue' ? 'spymaster' : 'operative';
    if (hasHuman(turn, needRole)) return;

    aiTimer = setTimeout(() => {
      if (!G || !G.st || G.st.phase === 'over') return;
      if (G.st.phase === 'clue') {
        const clue = C.aiClue(G.st, G.st.turn);
        const nm = G.st.turn === 'R' ? '레드 AI 팀장' : '블루 AI 팀장';
        const res = C.submitClue(G.st, clue.word, clue.count, nm);
        if (res.ok) { sfx('good'); onStateChanged(); }
      } else if (G.st.phase === 'guess') {
        const dec = C.aiGuess(G.st, G.st.turn);
        const nm = G.st.turn === 'R' ? '레드 AI 요원' : '블루 AI 요원';
        if (dec.action === 'pass') {
          C.passTurn(G.st, nm);
          sfx('tap');
        } else {
          const r = C.guessCard(G.st, dec.cardIdx, nm);
          sfx(r.outcome === 'hit' ? 'good' : r.outcome === 'assassin' ? 'bad' : 'tap');
        }
        onStateChanged();
      }
    }, st.phase === 'clue' ? 1100 : 1250);
  }

  let rankedThisRound = false;
  function onStateChanged() {
    broadcastView();
    renderAll();
    if (G && G.st && G.st.phase === 'over' && !rankedThisRound) {
      rankedThisRound = true;
      const mr = getMyRole();
      const won = !G.watch && mr.team === G.st.winner;
      sfx(won ? 'win' : 'lose');
      try { if (won && window.Cozy && Cozy.confetti) Cozy.confetti(); } catch (e) {}
      if (!G.watch && window.GRank && GRank.result) {
        try {
          GRank.result('codenames', { mode: G.online ? 'friend' : 'ai', res: won ? 'w' : 'l', score: won ? 1 : 0 });
        } catch (e) {}
      }
    }
    scheduleAI();
  }

  // 액션 실행 (온라인 손님은 방장에게 전송)
  function actClue(word, count) {
    if (!G) return;
    if (G.online && !G.isHost) {
      G.net.send({ t: 'clue', word, count }, true);
      return;
    }
    const r = C.submitClue(G.st, word, count, myDisplayName());
    if (!r.ok) { toast(r.err); sfx('bad'); return; }
    sfx('good');
    onStateChanged();
  }

  function actGuess(cardIdx) {
    if (!G) return;
    if (G.online && !G.isHost) {
      G.net.send({ t: 'guess', cardIdx }, true);
      return;
    }
    const r = C.guessCard(G.st, cardIdx, myDisplayName());
    if (!r.ok) { toast(r.err); return; }
    sfx(r.outcome === 'hit' ? 'good' : r.outcome === 'assassin' ? 'bad' : 'tap');
    onStateChanged();
  }

  function actPass() {
    if (!G) return;
    if (G.online && !G.isHost) {
      G.net.send({ t: 'pass' }, true);
      return;
    }
    const r = C.passTurn(G.st, myDisplayName());
    if (!r.ok) { toast(r.err); return; }
    sfx('tap');
    onStateChanged();
  }

  function renderAll() {
    const v = currentView();
    if (!v) return;
    const mr = getMyRole();
    const tName = v.turn === 'R' ? '레드 팀' : '블루 팀';

    $('scRed').textContent = `🔴 ${v.remaining.R}`;
    $('scBlue').textContent = `🔵 ${v.remaining.B}`;
    $('tvBanner').hidden = !G.watch;
    $('barSub').textContent = G.watch
      ? '📺 TV 실시간 중계'
      : `${mr.team === 'R' ? '🔴 레드' : '🔵 블루'} · ${mr.role === 'spymaster' ? '🧠 팀장' : '🕵️ 요원'}`;

    const tp = $('turnPill');
    tp.className = 'cn-turn-pill' + (v.phase === 'over' ? ' over' : v.turn === 'B' ? ' blue' : '');
    tp.textContent = v.phase === 'over'
      ? `🏆 ${v.winner === 'R' ? '레드' : '블루'} 팀 승리!`
      : `${v.turn === 'R' ? '🔴' : '🔵'} ${tName} ${v.phase === 'clue' ? '힌트 차례' : '추리 차례'}`;

    const cb = $('clueBox');
    if (v.phase === 'over') {
      cb.innerHTML = esc(v.winReason);
    } else if (v.clue) {
      cb.innerHTML = `힌트 <b>${esc(v.clue.word)} · ${v.clue.count}개</b> <small style="color:#cbd5e1">(남은 추리 ${v.guessesLeft}회)</small>`;
    } else {
      cb.textContent = `${tName} 팀장이 한 단어 힌트를 준비하고 있어요…`;
    }

    // 팀장 키카드 가림 토글 (폰에서 옆사람 눈 가리기)
    const ra = $('roleActs');
    if (mr.role === 'spymaster' && v.phase !== 'over') {
      ra.innerHTML = `<button type="button" class="btn" id="peekKeyBtn" style="padding:5px 10px;font-size:12px">${G.hideKey ? '👁️ 키카드 보기' : '🙈 키카드 가리기'}</button>`;
      $('peekKeyBtn').onclick = () => { G.hideKey = !G.hideKey; renderAll(); };
    } else {
      ra.innerHTML = '';
    }

    // 5×5 카드 보드
    const canGuess = v.phase === 'guess' && !G.watch && mr.role === 'operative' && mr.team === v.turn;
    const grid = $('boardGrid');
    grid.innerHTML = v.cards.map(c => {
      const cls = ['cn-card'];
      let sub = '';
      if (c.revealed) {
        cls.push('rev', 'rev-' + c.team);
        sub = c.team === 'X' ? '☠️ 암살자' : c.team === 'R' ? '🔴 레드' : c.team === 'B' ? '🔵 블루' : '😐 시민';
      } else if (c.team) {
        cls.push('key-' + c.team);
        if (c.team === 'X') sub = '☠️ 암살자';
      }
      return `<button type="button" class="${cls.join(' ')}" data-idx="${c.i}"${(!canGuess || c.revealed) ? ' disabled' : ''}>
        <i class="cn-mark" aria-hidden="true"></i>
        <span>${esc(c.w)}</span>
        ${sub ? `<small>${sub}</small>` : ''}
      </button>`;
    }).join('');
    grid.querySelectorAll('.cn-card:not(:disabled)').forEach(b => {
      b.onclick = () => actGuess(Number(b.dataset.idx));
    });

    // 하단 컨트롤
    const ctrl = $('ctrlPanel');
    if (v.phase === 'over') {
      const canRestart = !G.online || G.isHost;
      ctrl.innerHTML = `
        <span style="font-weight:700;color:#fde68a">${esc(v.winReason)}</span>
        ${canRestart ? `<button type="button" class="btn primary" id="againBtn">🔄 새 판 시작</button>` : `<span style="color:var(--soft)">방장이 새 판을 시작할 수 있어요</span>`}
        <button type="button" class="btn" id="backMenuBtn">🏠 대기실로</button>`;
      if ($('againBtn')) $('againBtn').onclick = () => restartRound();
      $('backMenuBtn').onclick = () => leaveGame();
    } else if (v.phase === 'clue' && !G.watch && mr.role === 'spymaster' && mr.team === v.turn) {
      ctrl.innerHTML = `<form class="cn-clue-form" id="clueForm">
        <input type="text" id="clueWordIn" maxlength="14" placeholder="연상 한 단어 (예: 과일)" autocomplete="off" required>
        <select id="clueCntIn" aria-label="연결 개수">
          ${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${n === 2 ? ' selected' : ''}>${n}개</option>`).join('')}
        </select>
        <button type="submit" class="btn primary">📨 힌트 전송</button>
        <button type="button" class="btn" id="aiClueAssist">💡 추천</button>
      </form>`;
      const form = $('clueForm'), inp = $('clueWordIn');
      let comp = false;
      inp.addEventListener('compositionstart', () => { comp = true; });
      inp.addEventListener('compositionend', () => { comp = false; });
      form.onsubmit = e => {
        e.preventDefault();
        if (comp) return;
        actClue(inp.value, Number($('clueCntIn').value));
      };
      $('aiClueAssist').onclick = () => {
        if (!G.st) return;
        const rec = C.aiClue(G.st, v.turn);
        inp.value = rec.word;
        $('clueCntIn').value = String(Math.min(5, rec.count));
        toast(`💡 추천 힌트: "${rec.word}" (${rec.count}개)`);
      };
    } else if (canGuess) {
      ctrl.innerHTML = `
        <span style="font-size:13.5px;color:#e2e8f0">위 단어판에서 우리 팀 단어를 눌러 추리하세요! (남은 횟수 <b>${v.guessesLeft}</b>회)</span>
        <button type="button" class="btn" id="passBtn"${v.guessedThisTurn < 1 ? ' disabled' : ''}>⏭️ 추리 멈추고 차례 넘기기</button>`;
      $('passBtn').onclick = actPass;
    } else {
      ctrl.innerHTML = `<span style="font-size:13px;color:var(--soft)">${G.watch ? '📺 거실 TV로 실시간 중계 중 — 각자 폰에서 추리하고 있어요!' : '다른 팀원·상대 팀이 행동하는 중이에요…'}</span>`;
    }

    renderSide();
  }

  function renderSide() {
    const v = currentView();
    if (!v || !G) return;
    // 팀 명단
    const teamHtml = t => {
      const list = Object.entries(G.roles).filter(([, r]) => r.team === t);
      return list.map(([uid, r]) => `<span>${r.role === 'spymaster' ? '🧠' : '🕵️'} ${esc(G.names[uid] || uid)}</span>`).join('');
    };
    $('teamsBox').innerHTML = `
      <div class="cn-tbox red"><b>🔴 레드 팀 (${v.remaining.R})</b>${teamHtml('R')}</div>
      <div class="cn-tbox blue"><b>🔵 블루 팀 (${v.remaining.B})</b>${teamHtml('B')}</div>`;

    const logEl = $('logBox');
    const items = [
      ...v.log.map(l => `<div class="cn-litem ${l.team || ''}"><b>${l.team === 'R' ? '🔴' : '🔵'} ${esc(l.by || '')}</b> ${esc(l.text)}</div>`),
      ...G.chats.slice(-12).map(ch => `<div class="cn-litem chat"><b>💬 ${esc(ch.n)}</b> ${esc(ch.m)}</div>`),
    ];
    logEl.innerHTML = items.length ? items.join('') : `<div style="color:var(--soft);font-size:12px;padding:8px">작전이 시작되면 힌트와 추리 기록이 여기에 쌓여요.</div>`;
    logEl.scrollTop = logEl.scrollHeight;
  }

  const CUSTOM_KEY = 'codenames.customWords.v1';
  const loadCustomRaw = () => { try { return localStorage.getItem(CUSTOM_KEY) || ''; } catch (e) { return ''; } };
  const saveCustomRaw = v => { try { localStorage.setItem(CUSTOM_KEY, String(v || '')); } catch (e) {} };
  const ALLOWED_REACT = new Set(['👍', '🤔', '🔥', '😱', '🎯', '😂']);
  function popReaction(em, who) {
    if (!ALLOWED_REACT.has(em)) return;
    const el = document.createElement('div');
    el.className = 'cn-float-em';
    el.style.left = `${40 + Math.random() * 20}%`;
    el.textContent = `${em} ${String(who || '').slice(0, 12)}`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
  const reactBar = $('reactBar');
  if (reactBar) {
    reactBar.onclick = e => {
      const b = e.target.closest('button[data-em]');
      if (!b || !G) return;
      const em = b.dataset.em;
      const nm = myDisplayName();
      sfx('tap');
      popReaction(em, nm);
      if (G.online && G.net) {
        try {
          if (G.isHost) {
            addChat(nm, `${em} 리액션!`, getMyRole().team);
            G.net.broadcast({ t: 'react', em, n: nm, from: G.myId }, false);
          } else {
            G.net.send({ t: 'react', em, n: nm }, false);
          }
        } catch (_) {}
      } else {
        addChat(nm, `${em} 리액션!`, getMyRole().team);
      }
    };
  }

  // 팀 채팅 입력
  const chatForm = $('chatForm'), chatIn = $('chatInput');
  let chatComp = false;
  chatIn.addEventListener('compositionstart', () => { chatComp = true; });
  chatIn.addEventListener('compositionend', () => { chatComp = false; });
  chatForm.onsubmit = e => {
    e.preventDefault();
    if (chatComp || !G) return;
    const msg = chatIn.value.trim();
    if (!msg) return;
    chatIn.value = '';
    if (G.online && G.net) G.net.chat(msg);
    else addChat(myDisplayName(), msg, getMyRole().team);
  };

  function assignRoles(players, myUid, soloRole) {
    const roles = {}, names = {};
    const active = Object.entries(players || {}).filter(([, p]) => !(p && p.watch));
    if (!active.length) {
      roles['ai_r_spy'] = { team: 'R', role: 'spymaster' }; names['ai_r_spy'] = '레드 AI 팀장';
      roles['ai_r_op'] = { team: 'R', role: 'operative' }; names['ai_r_op'] = '레드 AI 요원';
      roles['ai_b_spy'] = { team: 'B', role: 'spymaster' }; names['ai_b_spy'] = '블루 AI 팀장';
      roles['ai_b_op'] = { team: 'B', role: 'operative' }; names['ai_b_op'] = '블루 AI 요원';
      return { roles, names };
    }
    if (active.length === 1) {
      const [uid, p] = active[0];
      roles[uid] = { team: 'R', role: soloRole }; names[uid] = (p && p.name) || myDisplayName();
      const otherR = soloRole === 'operative' ? 'spymaster' : 'operative';
      roles['ai_r_p'] = { team: 'R', role: otherR }; names['ai_r_p'] = otherR === 'spymaster' ? '레드 AI 팀장' : '레드 AI 요원';
      roles['ai_b_spy'] = { team: 'B', role: 'spymaster' }; names['ai_b_spy'] = '블루 AI 팀장';
      roles['ai_b_op'] = { team: 'B', role: 'operative' }; names['ai_b_op'] = '블루 AI 요원';
      return { roles, names };
    }
    // 2인 이상 온라인: 레드/블루 교대 배정, 각 팀 첫 번째가 팀장
    const red = [], blue = [];
    active.forEach(([uid, p], idx) => {
      names[uid] = (p && p.name) || `플레이어${idx + 1}`;
      (idx % 2 === 0 ? red : blue).push(uid);
    });
    const assignTeam = (uids, team, ko) => {
      if (uids.length === 1) {
        // 1명뿐인 팀은 요원 역할 + AI 팀장 지원
        roles[uids[0]] = { team, role: 'operative' };
        roles[`ai_${team}_spy`] = { team, role: 'spymaster' };
        names[`ai_${team}_spy`] = `${ko} AI 팀장`;
      } else {
        roles[uids[0]] = { team, role: 'spymaster' };
        for (let i = 1; i < uids.length; i++) roles[uids[i]] = { team, role: 'operative' };
      }
    };
    assignTeam(red, 'R', '레드');
    assignTeam(blue, 'B', '블루');
    return { roles, names };
  }

  function startSession(opts) {
    clearTimers();
    rankedThisRound = false;
    const soloRole = opts.soloRole || 'operative';
    const isOnline = !!opts.net;
    const isHost = !isOnline || opts.role === 'host';
    const watch = !!opts.watch;
    const myId = isOnline ? opts.net.uid : 'me';

    const players = isOnline
      ? (opts.net.players || {})
      : { me: Object.assign({ name: myDisplayName() }, watch ? { watch: 1 } : {}) };
    const { roles, names } = assignRoles(players, myId, soloRole);
    const customWords = C.parseCustomWords(loadCustomRaw());
    const st = isHost ? C.createGame({ first: 'R', customWords }) : null;

    G = {
      online: isOnline,
      isHost,
      net: opts.net || null,
      watch,
      myId,
      soloRole,
      roles,
      names,
      st,
      remoteView: null,
      hideKey: false,
      chats: [],
      offs: [],
    };

    if (isOnline && G.net) {
      const ON = (ev, fn) => { const off = G.net.on(ev, fn); if (typeof off === 'function') G.offs.push(off); };
      ON('chat', c => { if (c && c.m) addChat(c.n, c.m); });
      if (isHost) {
        ON('msg', (uid, m) => {
          if (!m || !G || !G.st) return;
          if (m.t === 'hello') { broadcastView(); return; }
          if (m.t === 'react' && ALLOWED_REACT.has(m.em)) {
            const nm = G.names[uid] || m.n || '참가자';
            popReaction(m.em, nm);
            addChat(nm, `${m.em} 리액션!`);
            try { G.net.broadcast({ t: 'react', em: m.em, n: nm, from: uid }, false); } catch (_) {}
            return;
          }
          const r = G.roles[uid];
          if (!r) return;
          if (m.t === 'clue' && r.role === 'spymaster' && r.team === G.st.turn) {
            const res = C.submitClue(G.st, m.word, m.count, G.names[uid]);
            if (res.ok) onStateChanged();
          } else if (m.t === 'guess' && r.role === 'operative' && r.team === G.st.turn) {
            const res = C.guessCard(G.st, m.cardIdx, G.names[uid]);
            if (res.ok) onStateChanged();
          } else if (m.t === 'pass' && r.role === 'operative' && r.team === G.st.turn) {
            const res = C.passTurn(G.st, G.names[uid]);
            if (res.ok) onStateChanged();
          }
        });
        ON('players', curPl => {
          if (!G || !G.st || G.st.phase === 'over') return;
          const map = curPl || {};
          let changed = false;
          for (const uid of Object.keys(G.roles)) {
            if (!uid.startsWith('ai_') && !map[uid]) {
              const nm = G.names[uid] || '참가자';
              delete G.roles[uid];
              addChat('', `🤖 ${nm} 님이 자리를 비워 AI가 이어서 진행해요.`);
              changed = true;
            }
          }
          if (changed) onStateChanged();
        });
      } else {
        ON('msg', m => {
          if (!m || !G) return;
          if (m.t === 'react' && ALLOWED_REACT.has(m.em)) {
            if (m.from !== G.myId) popReaction(m.em, m.n || '참가자');
            addChat(m.n || '참가자', `${m.em} 리액션!`);
            return;
          }
          if (m.t === 'state') {
            G.remoteView = m.view;
            if (m.roles) G.roles = m.roles;
            if (m.names) G.names = m.names;
            renderAll();
          }
        });
        try { G.net.send({ t: 'hello' }, true); } catch (e) {}
      }
    }

    $('home').hidden = true;
    $('play').hidden = false;
    document.body.classList.add('playing');
    if (window.Gate && Gate.setActivity) Gate.setActivity({ act: isOnline ? 'play' : 'solo', room: isOnline && G.net ? G.net.code : '' });
    if (window.BennyBgm && BennyBgm.on) BennyBgm.start('mystery');

    if (isHost) onStateChanged();
    else renderAll();
  }

  function restartRound() {
    if (!G || (G.online && !G.isHost)) return;
    clearTimers();
    rankedThisRound = false;
    G.st = C.createGame({ customWords: C.parseCustomWords(loadCustomRaw()) });
    onStateChanged();
  }

  function leaveGame(fromArena = false) {
    clearTimers();
    if (G && G.offs) G.offs.forEach(f => { try { f(); } catch (e) {} });
    const wasOnline = !!(G && G.online);
    const wasHost = !!(G && G.isHost);
    G = null;
    $('play').hidden = true;
    $('home').hidden = false;
    document.body.classList.remove('playing');
    if (window.Gate && Gate.setActivity) Gate.setActivity({ act: 'lobby', room: '' });
    if (!fromArena && wasOnline && window.ArenaUI) {
      if (wasHost && ArenaUI.toLobby) ArenaUI.toLobby();
      else if (!wasHost && ArenaUI.leave) ArenaUI.leave();
    }
  }

  if (window.Cozy && Cozy.backGuard) Cozy.backGuard($('backBtn'), () => leaveGame(false));
  else $('backBtn').onclick = () => leaveGame(false);

  // RoomUI 통합 로비 마운트
  let soloRolePick = 'operative';
  function makeArenaOpt(extra) {
    return Object.assign({
      game: 'codenames',
      title: '🔤 베니 코드네임',
      max: 8,
      min: 1,
      describe: n => n <= 1 ? '혼자 AI 팀장·요원과 대결해요 (TV 중계 QR도 가능)' : `${n}명이 레드·블루 팀으로 나뉘어 대결해요`,
      onStart: ctx => startSession({ net: ctx.net, role: ctx.role, watch: !!(ctx.net.players && ctx.net.players[ctx.net.uid] && ctx.net.players[ctx.net.uid].watch), soloRole: soloRolePick }),
      onLobby: () => leaveGame(true),
      onLeave: () => leaveGame(true),
    }, extra || {});
  }
  function openOnline(extra) {
    if (!window.ArenaUI) return toast('온라인 모듈을 불러오지 못했어요');
    ArenaUI.open(makeArenaOpt(extra));
  }

  if (window.RoomUI && RoomUI.mount) {
    RoomUI.mount($('roomMount'), {
      game: 'codenames',
      title: '🔤 베니 코드네임',
      max: 8,
      min: 2,
      defaultAi: 3,
      allowHotseat: false,
      allowWatch: true,
      renderOptions(el) {
        const curCustom = loadCustomRaw();
        const cnt = C.parseCustomWords(curCustom).length;
        el.innerHTML = `<div style="display:grid;gap:6px">
          <span style="font-size:12.5px;color:#94a3b8;font-weight:700">혼자 할 때 내 역할</span>
          <div class="seg" id="cnRoleSeg">
            <button type="button" class="btn" data-r="operative" aria-pressed="true">🕵️ 요원 (AI 팀장 힌트 맞히기)</button>
            <button type="button" class="btn" data-r="spymaster" aria-pressed="false">🧠 팀장 (AI 요원에게 힌트 내기)</button>
          </div>
          <details class="cn-custom-det"${cnt ? ' open' : ''}>
            <summary>✍️ 우리끼리 커스텀 단어팩 (<span id="cnCustCnt">${cnt ? `${cnt}개 적용 중` : '기본 252어'}</span>)</summary>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">
              ${Object.entries(C.CUSTOM_PRESETS).map(([k, p]) => `<button type="button" class="btn" data-preset="${k}" style="padding:4px 8px;font-size:11.5px">${p.label}</button>`).join('')}
              <button type="button" class="btn" id="cnCustClr" style="padding:4px 8px;font-size:11.5px">기본으로</button>
            </div>
            <textarea id="cnCustInput" placeholder="가족·친구 이름이나 우리끼리 밈을 쉼표(,)로 구분해 적어 주세요! (예: 베니, 치맥, 제주도 · 부족한 칸은 기본 단어로 자동 채움)">${esc(curCustom)}</textarea>
          </details>
        </div>`;
        el.querySelectorAll('#cnRoleSeg button').forEach(b => {
          b.onclick = () => {
            soloRolePick = b.dataset.r;
            el.querySelectorAll('#cnRoleSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
            sfx('tap');
          };
        });
        const ta = el.querySelector('#cnCustInput'), cntEl = el.querySelector('#cnCustCnt');
        const syncCust = () => {
          saveCustomRaw(ta.value);
          const n = C.parseCustomWords(ta.value).length;
          cntEl.textContent = n ? `${n}개 적용 중` : '기본 252어';
        };
        ta.addEventListener('input', syncCust);
        el.querySelectorAll('[data-preset]').forEach(b => {
          b.onclick = () => { ta.value = C.CUSTOM_PRESETS[b.dataset.preset].words.join(', '); syncCust(); sfx('tap'); };
        });
        el.querySelector('#cnCustClr').onclick = () => { ta.value = ''; syncCust(); sfx('tap'); };
      },
      onLocalStart: st => startSession({ soloRole: soloRolePick, watch: !!st.meWatch }),
      onOnlineHost: ({ watch, title, pw } = {}) => {
        if (window.ArenaUI && ArenaUI.hostNow) ArenaUI.hostNow(makeArenaOpt(), { watch, title, pw });
        else openOnline();
      },
      onJoinRoom: ({ game, code, watch }) => {
        if (game === 'codenames' && window.ArenaUI && ArenaUI.joinNow) {
          ArenaUI.joinNow(makeArenaOpt(), code, { watch });
        } else if (window.RoomUI && RoomUI._core) {
          location.href = RoomUI._core.roomNavUrl(game, code, watch, '../');
        }
      },
      footerButtons: [
        { id: 'cnRulesFoot', label: '❓ 하는 법', onClick: openRules },
        { id: 'cnRankFoot', label: '🏆 랭킹 · 전적', onClick: () => { if (window.GRank) GRank.open('codenames'); } },
      ],
    });
  }

  if (window.ArenaUI && ArenaUI.checkUrl) ArenaUI.checkUrl(() => openOnline());

  // 테스트용 훅
  window.__codenames = { get G() { return G; }, startSession, currentView };
})();
