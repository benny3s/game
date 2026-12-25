/* 베니 아케이드 — 공용 프로시저럴 Lo-Fi 라운지 / 미스터리 BGM 엔진 (common/bgm.js)
   · 외부 MP3/CDN 의존 없이 Web Audio API로 따뜻한 Rhodes 피아노 + 우드 베이스 + 브러시 리듬 합성
   · 무드 전환: BennyBgm.start("lounge") / BennyBgm.setMood("tension") / BennyBgm.stop()
   · 사용자 첫 터치/클릭 시 안전하게 오디오 컨텍스트 활성화, localStorage("benny.bgm.v1")로 켬/끔 기억 */
(() => {
  "use strict";
  const KEY = "benny.bgm.v1";
  const readOn = () => { try { return localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } };
  const saveOn = v => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {} };

  let enabled = readOn();
  let wantPlay = false;
  let mood = "lounge";
  let ac = null;
  let master = null;
  let noiseBuf = null;
  let timer = null;
  let step = 0;
  const boundBtns = new Set();

  // MIDI → Hz
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  // 따뜻한 Lo-Fi 보드카페 코드 진행 & 추리 긴장감 코드 진행
  const MOODS = {
    lounge: {
      bpm: 86,
      chords: [
        { bass: 48, notes: [60, 64, 67, 71, 74] }, // Cmaj9
        { bass: 45, notes: [57, 60, 64, 67, 71] }, // Am9
        { bass: 50, notes: [62, 65, 69, 72, 76] }, // Dm9
        { bass: 43, notes: [59, 62, 65, 69, 74] }, // G13
      ],
      arp: [0, 2, 1, 4, 2, 3, 1, 2],
    },
    tension: {
      bpm: 94,
      chords: [
        { bass: 45, notes: [57, 60, 64, 67] }, // Am7
        { bass: 41, notes: [57, 60, 64, 69] }, // Fmaj7
        { bass: 50, notes: [57, 62, 65, 69] }, // Dm
        { bass: 40, notes: [56, 59, 62, 68] }, // E7
      ],
      arp: [0, 1, 2, 1, 3, 2, 1, 0],
    },
  };

  function ensureCtx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = enabled ? 0.16 : 0.0001;
      master.connect(ac.destination);
      // 부드러운 브러시 하이햇용 노이즈 버퍼
      const len = Math.floor(ac.sampleRate * 0.25);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== "running" && ac.state !== "closed") ac.resume().catch(() => {});
    return ac;
  }

  function playRhodes(t, midi, dur, vol) {
    if (!ac || !master) return;
    const f = hz(midi);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator();
    const lpf = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = "sine"; o1.frequency.setValueAtTime(f, t);
    o2.type = "triangle"; o2.frequency.setValueAtTime(f * 2, t);
    lpf.type = "lowpass"; lpf.frequency.setValueAtTime(1150, t);
    lpf.frequency.exponentialRampToValueAtTime(420, t + dur);
    const g2 = ac.createGain(); g2.gain.value = 0.14;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(lpf); o2.connect(g2).connect(lpf);
    lpf.connect(g).connect(master);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.04); o2.stop(t + dur + 0.04);
  }

  function playBass(t, midi, dur, vol) {
    if (!ac || !master) return;
    const o = ac.createOscillator(), lpf = ac.createBiquadFilter(), g = ac.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(hz(midi), t);
    lpf.type = "lowpass"; lpf.frequency.value = 260;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lpf).connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function playBrush(t, vol) {
    if (!ac || !master || !noiseBuf) return;
    const src = ac.createBufferSource(), hpf = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    hpf.type = "bandpass"; hpf.frequency.value = 6200; hpf.Q.value = 1.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    src.connect(hpf).connect(g).connect(master);
    src.start(t); src.stop(t + 0.065);
  }

  function tick() {
    if (!enabled || !wantPlay || document.hidden) return;
    const a = ensureCtx();
    if (!a || a.state !== "running") return;
    const cfg = MOODS[mood] || MOODS.lounge;
    const beat = 60 / cfg.bpm;
    const sub = step % 8;
    const bar = Math.floor(step / 8) % cfg.chords.length;
    const ch = cfg.chords[bar];
    const now = a.currentTime + 0.02;

    if (sub === 0) {
      // 따뜻한 패드 코드
      ch.notes.slice(0, 4).forEach((m, i) => playRhodes(now + i * 0.025, m, beat * 3.6, mood === "tension" ? 0.14 : 0.17));
      playBass(now, ch.bass, beat * 1.9, 0.36);
    } else if (sub === 4) {
      playBass(now, ch.bass + (mood === "tension" ? 7 : 5), beat * 1.4, 0.28);
    }
    // 잔잔한 선율 포인트
    if (sub === 2 || sub === 5 || (mood === "tension" && sub === 7)) {
      const idx = cfg.arp[sub % cfg.arp.length] % ch.notes.length;
      playRhodes(now, ch.notes[idx] + 12, beat * 1.15, mood === "tension" ? 0.11 : 0.09);
    }
    if (sub === 2 || sub === 6) {
      playBrush(now, mood === "tension" ? 0.055 : 0.04);
    }
    step++;
  }

  function restartLoop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (!enabled || !wantPlay) return;
    const cfg = MOODS[mood] || MOODS.lounge;
    const eighthMs = Math.round((60 / cfg.bpm / 2) * 1000);
    tick();
    timer = setInterval(tick, eighthMs);
  }

  function syncButtons() {
    for (const btn of boundBtns) {
      if (!btn.isConnected) { boundBtns.delete(btn); continue; }
      btn.setAttribute("aria-pressed", String(enabled));
      if (btn.dataset.iconOnly === "1") {
        btn.textContent = enabled ? "🎵" : "🔇";
        btn.title = enabled ? "BGM 끄기" : "BGM 켜기";
      } else {
        btn.textContent = enabled ? "🎵 BGM 켬" : "🔇 BGM 끔";
      }
    }
  }

  // 첫 사용자 제스처에서 오디오 컨텍스트 잠금 해제 (iOS Safari는 touchend/pointerup/click 필요)
  const unlock = () => {
    if (!enabled || !wantPlay) return;
    const a = ensureCtx();
    if (a && a.state === "running" && !timer) restartLoop();
  };
  for (const ev of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) {
    addEventListener(ev, unlock, { passive: true, capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && enabled && wantPlay) {
      const a = ensureCtx();
      if (a && !timer) restartLoop();
    }
    if (!master || !ac) return;
    master.gain.setTargetAtTime(document.hidden || !enabled ? 0.0001 : 0.16, ac.currentTime, 0.08);
  });

  window.BennyBgm = {
    get on() { return enabled; },
    start(m = "lounge") {
      mood = MOODS[m] ? m : "lounge";
      wantPlay = true;
      if (enabled) { ensureCtx(); restartLoop(); }
      syncButtons();
    },
    setMood(m) {
      const next = MOODS[m] ? m : "lounge";
      if (next === mood && timer) return;
      mood = next;
      if (enabled && wantPlay) restartLoop();
    },
    stop() {
      wantPlay = false;
      if (timer) { clearInterval(timer); timer = null; }
    },
    toggle() {
      enabled = !enabled;
      saveOn(enabled);
      if (enabled) {
        ensureCtx();
        if (master && ac) master.gain.setTargetAtTime(0.16, ac.currentTime, 0.05);
        if (wantPlay) restartLoop();
      } else {
        if (timer) { clearInterval(timer); timer = null; }
        if (master && ac) master.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05);
      }
      syncButtons();
      return enabled;
    },
    bindButton(el) {
      if (!el) return;
      boundBtns.add(el);
      el.onclick = () => this.toggle();
      syncButtons();
    },
  };
})();
