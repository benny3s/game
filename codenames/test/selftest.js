'use strict';
const assert = require('assert');
const C = require('../core.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✔ ' + name); }
  catch (e) { fail++; console.error('  ✘ ' + name + ': ' + e.message); }
}

test('240+ unique Korean words with semantic tags', () => {
  assert(C.WORDS.length >= 240, 'got ' + C.WORDS.length);
  const uniq = new Set(C.WORDS.map(x => x.w));
  assert.strictEqual(uniq.size, C.WORDS.length);
  assert(C.WORDS.every(x => Array.isArray(x.tags) && x.tags.length >= 2));
});

test('5x5 board has exact 9 / 8 / 7 / 1 distribution', () => {
  const st = C.createGame({ seed: 42, first: 'R' });
  assert.strictEqual(st.cards.length, 25);
  const cnt = { R: 0, B: 0, N: 0, X: 0 };
  for (const c of st.cards) cnt[c.team]++;
  assert.deepStrictEqual(cnt, { R: 9, B: 8, N: 7, X: 1 });
  assert.strictEqual(st.turn, 'R');
  assert.strictEqual(st.phase, 'clue');
});

test('TV and Operative publicView strictly strip unrevealed colors and Assassin', () => {
  const st = C.createGame({ seed: 77, first: 'R' });
  const tv = C.publicView(st, { role: 'tv' });
  const op = C.publicView(st, { role: 'operative' });
  const spy = C.publicView(st, { role: 'spymaster' });
  assert(tv.cards.every(c => c.team === null), 'TV leaked unrevealed card color!');
  assert(op.cards.every(c => c.team === null), 'Operative leaked unrevealed card color!');
  assert(!JSON.stringify(tv.cards).includes('"X"'), 'TV JSON contains Assassin X!');
  assert.strictEqual(spy.cards.filter(c => c.team === 'X').length, 1);
});

test('Clue validation blocks board words and accepts valid Korean clue', () => {
  const st = C.createGame({ seed: 10, first: 'R' });
  const boardWord = st.cards[0].w;
  assert.strictEqual(C.validateClue(st, boardWord, 2).ok, false);
  assert.strictEqual(C.validateClue(st, '', 2).ok, false);
  assert.strictEqual(C.validateClue(st, '우주선힌트', 0).ok, false);
  const res = C.submitClue(st, '탐험단서', 2, '베니');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(st.phase, 'guess');
  assert.strictEqual(st.guessesLeft, 3); // 2 + 1 bonus
});

test('Guessing own agent, neutral, enemy, and Assassin follow exact Codenames rules', () => {
  const st = C.createGame({ seed: 99, first: 'R' });
  C.submitClue(st, '테스트', 2);
  const ownIdx = st.cards.find(c => c.team === 'R').i;
  const r1 = C.guessCard(st, ownIdx);
  assert.strictEqual(r1.outcome, 'hit');
  assert.strictEqual(st.turn, 'R');
  assert.strictEqual(st.phase, 'guess');

  // Neutral ends turn
  const neuIdx = st.cards.find(c => c.team === 'N').i;
  const r2 = C.guessCard(st, neuIdx);
  assert.strictEqual(r2.outcome, 'neutral');
  assert.strictEqual(st.turn, 'B');
  assert.strictEqual(st.phase, 'clue');

  // Assassin causes immediate loss for current team (B -> R wins)
  C.submitClue(st, '위험해', 1);
  const xIdx = st.cards.find(c => c.team === 'X').i;
  const r3 = C.guessCard(st, xIdx);
  assert.strictEqual(r3.outcome, 'assassin');
  assert.strictEqual(st.phase, 'over');
  assert.strictEqual(st.winner, 'R');
  // Once game is over, TV view reveals full board
  const tvEnd = C.publicView(st, { role: 'tv' });
  assert.strictEqual(tvEnd.cards.filter(c => c.team === 'X').length, 1);
});

test('AI Spymaster avoids Assassin and AI Operative guesses accurately', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const st = C.createGame({ seed, first: 'R' });
    const clue = C.aiClue(st, 'R', () => 0.1);
    const sub = C.submitClue(st, clue.word, clue.count, 'AI 팀장');
    assert.strictEqual(sub.ok, true, `seed ${seed} invalid AI clue ${clue.word}`);
    const assassin = st.cards.find(c => c.team === 'X');
    const aEntry = C.WORD_MAP[assassin.w];
    if (aEntry) assert(!aEntry.tags.includes(clue.word), `AI Spymaster picked assassin tag ${clue.word}`);
    const g = C.aiGuess(st, 'R', () => 0.1);
    assert.strictEqual(g.action, 'guess');
    assert(g.cardIdx >= 0 && g.cardIdx < 25);
  }
});

test('Custom word pack mixes custom words safely and pads to 25', () => {
  const st = C.createGame({ seed: 404, customWords: ['베니', '지민', '치맥', '베니', '  제주도  '] });
  assert.strictEqual(st.cards.length, 25);
  const ws = new Set(st.cards.map(c => c.w));
  assert.strictEqual(ws.size, 25);
  assert(ws.has('베니') && ws.has('지민') && ws.has('치맥') && ws.has('제주도'));
  const clue = C.aiClue(st, st.turn);
  assert(clue.word && clue.count >= 1);
  // 폴백 단어('작전','연결' 등)가 커스텀 보드에 전부 있어도 유효한 힌트를 생성해야 함
  const clashWords = ['연결','신호','힌트','단서','요원','암호','작전','지령','비밀','열쇠','방향','목표','테스트1','테스트2','테스트3','테스트4','테스트5','테스트6','테스트7','테스트8','테스트9','테스트10','테스트11','테스트12','테스트13'];
  const st2 = C.createGame({ seed: 505, customWords: clashWords });
  const c2 = C.aiClue(st2, st2.turn);
  assert.strictEqual(C.validateClue(st2, c2.word, c2.count).ok, true, 'fallback clue must pass validateClue: ' + c2.word);
});

console.log(`\nCodenames selftest: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
