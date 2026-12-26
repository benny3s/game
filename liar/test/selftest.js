'use strict';
const assert = require('assert');
const L = require('../core.js');

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('✔', name); };

ok('word DB has 8 topics x 14 words = 112 words with hints', () => {
  assert.strictEqual(L.TOPICS.length, 8);
  let total = 0;
  for (const t of L.TOPICS) {
    assert.strictEqual(t.words.length, 14, t.id);
    assert.ok(t.liarHints.length >= 4, t.id);
    for (const w of t.words) {
      assert.ok(w.w && Array.isArray(w.h) && w.h.length >= 3, w.w);
      total++;
    }
  }
  assert.strictEqual(total, 112);
});

ok('TV broadcast publicView(-1) never leaks secretWord/foolWord/liarIdx before result', () => {
  const st = L.createGame({
    players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    mode: 'normal',
    rounds: 1,
    seed: 42,
  });
  const checkClean = v => {
    assert.strictEqual(v.myIdx, -1);
    assert.strictEqual(v.myRole, 'spectator');
    assert.strictEqual(v.myWord, null);
    assert.strictEqual('secretWord' in v, false);
    assert.strictEqual('foolWord' in v, false);
    assert.strictEqual('liarIdx' in v, false);
    const json = JSON.stringify(v);
    assert.ok(!json.includes(st.secretWord), `leaked secretWord in phase ${v.phase}`);
  };
  checkClean(L.publicView(st, -1));
  for (let i = 0; i < 4; i++) L.markReady(st, i);
  assert.strictEqual(st.phase, 'clue');
  checkClean(L.publicView(st, -1));
  while (st.phase === 'clue') {
    const ti = L.currentTurnIdx(st);
    L.submitClue(st, ti, L.pickAiClue(st, ti));
    checkClean(L.publicView(st, -1));
  }
  assert.strictEqual(st.phase, 'vote');
  checkClean(L.publicView(st, -1));
  // force all voters to accuse liar so we enter guess phase
  for (let i = 0; i < 4; i++) {
    const target = i === st.liarIdx ? (i + 1) % 4 : st.liarIdx;
    L.submitVote(st, i, target);
  }
  assert.strictEqual(st.phase, 'guess');
  const gv = L.publicView(st, -1);
  assert.strictEqual('secretWord' in gv, false);
  assert.strictEqual('liarIdx' in gv, false);
  // guessChoices holds 12 topic candidates, not which one is secret
  assert.strictEqual(gv.guessChoices.length, 12);
});

ok('fool mode masks liar role and gives different word', () => {
  const st = L.createGame({
    players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
    mode: 'fool',
    seed: 99,
  });
  for (let i = 0; i < 3; i++) {
    const v = L.publicView(st, i);
    assert.strictEqual(v.myRole, 'citizen');
    if (i === st.liarIdx) assert.strictEqual(v.myWord, st.foolWord);
    else assert.strictEqual(v.myWord, st.secretWord);
  }
  assert.notStrictEqual(st.foolWord, st.secretWord);
});

ok('coachAdvice depends only on publicView (invariant across hidden liarIdx)', () => {
  const s1 = L.createGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], topicId: 'food', seed: 7 });
  const s2 = Object.assign({}, s1, { liarIdx: (s1.liarIdx + 1) % 3, ready: s1.ready.slice(), clues: [{ playerIdx: 0, round: 1, text: '맛있어요' }], votes: {} });
  s1.clues = [{ playerIdx: 0, round: 1, text: '맛있어요' }];
  s1.phase = s2.phase = 'vote';
  assert.deepStrictEqual(L.coachAdvice(L.publicView(s1, -1)), L.coachAdvice(L.publicView(s2, -1)));
});

ok('full simulation: citizens win, liar reverse win, and tie win', () => {
  // citizens win when liar misses guess
  const s1 = L.createGame({ players: [{ name: 'A', kind: 'ai' }, { name: 'B', kind: 'ai' }, { name: 'C', kind: 'ai' }], seed: 11 });
  for (let i = 0; i < 3; i++) L.markReady(s1, i);
  while (s1.phase === 'clue') L.submitClue(s1, L.currentTurnIdx(s1), '테스트 힌트');
  for (let i = 0; i < 3; i++) L.submitVote(s1, i, i === s1.liarIdx ? (i + 1) % 3 : s1.liarIdx);
  assert.strictEqual(s1.phase, 'guess');
  const wrong = s1.guessChoices.find(w => w !== s1.secretWord);
  L.submitLiarGuess(s1, s1.liarIdx, wrong);
  assert.strictEqual(s1.phase, 'result');
  assert.strictEqual(s1.winner, 'citizens');
  assert.strictEqual(L.publicView(s1, -1).secretWord, s1.secretWord);

  // liar reverse win
  const s2 = L.createGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], seed: 12 });
  for (let i = 0; i < 3; i++) L.markReady(s2, i);
  while (s2.phase === 'clue') L.submitClue(s2, L.currentTurnIdx(s2), '힌트');
  for (let i = 0; i < 3; i++) L.submitVote(s2, i, i === s2.liarIdx ? (i + 1) % 3 : s2.liarIdx);
  L.submitLiarGuess(s2, s2.liarIdx, s2.secretWord);
  assert.strictEqual(s2.winner, 'liar');

  // tie vote -> liar survives
  const s3 = L.createGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], seed: 13 });
  for (let i = 0; i < 3; i++) L.markReady(s3, i);
  while (s3.phase === 'clue') L.submitClue(s3, L.currentTurnIdx(s3), '힌트');
  L.submitVote(s3, 0, 1);
  L.submitVote(s3, 1, 2);
  L.submitVote(s3, 2, 0);
  assert.strictEqual(s3.phase, 'result');
  assert.strictEqual(s3.winner, 'liar');
});

ok('all-AI game skips reveal deadlock and invalid vote targets are rejected', () => {
  const aiOnly = L.createGame({
    players: [
      { name: 'A', kind: 'ai' },
      { name: 'B', kind: 'ai' },
      { name: 'C', kind: 'ai' },
    ],
    seed: 21,
  });
  assert.strictEqual(aiOnly.phase, 'clue');
  while (aiOnly.phase === 'clue') L.submitClue(aiOnly, L.currentTurnIdx(aiOnly), 'AI 힌트');
  assert.strictEqual(aiOnly.phase, 'vote');
  assert.strictEqual(L.submitVote(aiOnly, 0, NaN), false);
  assert.strictEqual(L.submitVote(aiOnly, 0, 1.5), false);
  assert.strictEqual(L.submitVote(aiOnly, 0, '1'), false);
  assert.strictEqual(L.submitVote(aiOnly, 0, 0), false);
  assert.strictEqual(L.submitVote(aiOnly, 0, 1), true);
});

ok('pickAiChat generates safe Korean banter without leaking secretWord', () => {
  const st = L.createGame({
    players: [{ name: '나', kind: 'human' }, { name: '다오', kind: 'ai' }, { name: '배찌', kind: 'ai' }],
    topicId: 'food',
    seed: 55,
  });
  L.markReady(st, 0);
  const ti = L.currentTurnIdx(st);
  L.submitClue(st, ti, '따뜻할 때 맛있어요');
  const c1 = L.pickAiChat(st, 'clue', { excludeIdx: ti, seq: 1 });
  assert.ok(c1 && c1.text && !c1.text.includes(st.secretWord), 'clue chat leaked or empty');
  const c2 = L.pickAiChat(st, 'vote', { seq: 2 });
  assert.ok(c2 && c2.text && !c2.text.includes(st.secretWord), 'vote chat leaked or empty');
  const c3 = L.pickAiChat(st, 'reply', { text: '좀 수상한데요?', seq: 3 });
  assert.ok(c3 && c3.text && !c3.text.includes(st.secretWord), 'reply chat leaked or empty');
});

ok('spyfall mode assigns 16 locations, unique jobs per citizen, and keeps TV zero-leak', () => {
  assert.ok(L.SPYFALL_LOCATIONS.length >= 16);
  const st = L.createGame({
    players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    mode: 'spyfall',
    rounds: 1,
    seed: 2026,
  });
  assert.strictEqual(st.mode, 'spyfall');
  const seenJobs = new Set();
  for (let i = 0; i < 4; i++) {
    const v = L.publicView(st, i);
    if (i === st.liarIdx) {
      assert.strictEqual(v.myRole, 'liar');
      assert.strictEqual(v.myWord, null);
      assert.strictEqual(v.myJob, null);
    } else {
      assert.strictEqual(v.myRole, 'citizen');
      assert.strictEqual(v.myWord, st.secretWord);
      assert.ok(v.myJob && !seenJobs.has(v.myJob), 'unique job per citizen');
      seenJobs.add(v.myJob);
    }
  }
  // TV broadcast (-1) must NOT leak location or jobs during reveal/clue/vote
  const tv = L.publicView(st, -1);
  assert.strictEqual(tv.myJob, null);
  assert.strictEqual('jobs' in tv, false);
  assert.ok(!JSON.stringify(tv).includes(st.secretWord), 'TV leaked spyfall location');
  // Complete full spyfall game
  for (let i = 0; i < 4; i++) L.markReady(st, i);
  while (st.phase === 'clue') {
    const ti = L.currentTurnIdx(st);
    L.submitClue(st, ti, L.pickAiClue(st, ti));
  }
  for (let i = 0; i < 4; i++) L.submitVote(st, i, i === st.liarIdx ? (i + 1) % 4 : st.liarIdx);
  assert.strictEqual(st.phase, 'guess');
  L.submitLiarGuess(st, st.liarIdx, st.secretWord);
  assert.strictEqual(st.phase, 'result');
  assert.strictEqual(st.winner, 'liar');
  const tvRes = L.publicView(st, -1);
  assert.strictEqual(tvRes.secretWord, st.secretWord);
  assert.ok(tvRes.jobs && Object.keys(tvRes.jobs).length === 4);

  // Early Spy Guess (hit & miss & non-spy rejection)
  const spHit = L.createGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], mode: 'spyfall', seed: 303 });
  for (let i = 0; i < 3; i++) L.markReady(spHit, i);
  const nonSpy = (spHit.liarIdx + 1) % 3;
  assert.strictEqual(L.submitEarlySpyGuess(spHit, nonSpy, spHit.secretWord), false, 'citizen cannot early spy guess');
  assert.strictEqual(L.submitEarlySpyGuess(spHit, spHit.liarIdx, spHit.secretWord), true);
  assert.strictEqual(spHit.phase, 'result');
  assert.strictEqual(spHit.winner, 'liar');

  const spMiss = L.createGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], mode: 'spyfall', seed: 304 });
  for (let i = 0; i < 3; i++) L.markReady(spMiss, i);
  const wrongLoc = L.SPYFALL_LOCATIONS.find(l => l.name !== spMiss.secretWord).name;
  assert.strictEqual(L.submitEarlySpyGuess(spMiss, spMiss.liarIdx, wrongLoc), true);
  assert.strictEqual(spMiss.phase, 'result');
  assert.strictEqual(spMiss.winner, 'citizens');
});

console.log(`\nliar selftest: ${pass}/${pass} passed`);
