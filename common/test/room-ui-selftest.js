'use strict';
const assert = require('assert');
const RoomUI = require('../room-ui.js');
const C = RoomUI._core;

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('✔', name); };

ok('initial state defaults', () => {
  const s = C.createRoomState({ min: 3, max: 6, defaultAi: 2, meName: '베니' });
  assert.strictEqual(s.seats.length, 3);
  assert.strictEqual(C.seatedCount(s), 3);
  assert.strictEqual(C.aiCount(s), 2);
  assert.strictEqual(C.canStartLocal(s), true);
  assert.match(C.startLabel(s), /3명/);
});

ok('add and remove seats respect max', () => {
  const s = C.createRoomState({ min: 3, max: 4, defaultAi: 2 });
  assert.strictEqual(C.addSeat(s, 'ai'), true);
  assert.strictEqual(s.seats.length, 4);
  assert.strictEqual(C.addSeat(s, 'ai'), false);
  assert.strictEqual(C.removeSeat(s, 0), false);
  assert.strictEqual(C.removeSeat(s, 2), true);
  assert.strictEqual(s.seats.length, 3);
});

ok('watch mode excludes me and requires min AI', () => {
  const s = C.createRoomState({ min: 3, max: 8, defaultAi: 2 });
  assert.strictEqual(C.setWatch(s, true), true);
  assert.strictEqual(C.seatedCount(s), 2);
  assert.strictEqual(C.canStartLocal(s), false);
  assert.match(C.startLabel(s), /1명 더/);
  C.addSeat(s, 'ai');
  assert.strictEqual(C.seatedCount(s), 3);
  assert.strictEqual(C.canStartLocal(s), true);
  assert.match(C.startLabel(s), /구경/);
  const exp = C.exportSeats(s);
  assert.strictEqual(exp.length, 3);
  assert.strictEqual(exp.some(x => x.kind === 'me'), false);
});

ok('tier and hotseat toggling', () => {
  const s = C.createRoomState({ min: 2, max: 4, allowHotseat: true, defaultAi: 1 });
  assert.strictEqual(C.setSeatTier(s, 1, 'hard'), true);
  assert.strictEqual(s.seats[1].tier, 'hard');
  assert.strictEqual(C.setSeatTier(s, 1, 'bogus'), false);
  assert.strictEqual(C.toggleSeatKind(s, 1), true);
  assert.strictEqual(s.seats[1].kind, 'human');
  assert.strictEqual(C.localHumanCount(s), 2);
  assert.match(C.startLabel(s), /이 기기 2명/);
  assert.strictEqual(C.setSeatName(s, 1, '엄마'), true);
  assert.strictEqual(s.seats[1].name, '엄마');
  assert.strictEqual(C.toggleSeatKind(s, 1), true);
  assert.strictEqual(s.seats[1].kind, 'ai');
});

ok('allowWatch false blocks watch toggle', () => {
  const s = C.createRoomState({ min: 2, max: 4, allowWatch: false, defaultAi: 1 });
  assert.strictEqual(C.setWatch(s, true), false);
  assert.strictEqual(s.meWatch, false);
});

ok('validateRoomAccess accepts empty or 4-8 alnum pw and rejects invalid', () => {
  const r1 = C.validateRoomAccess('  베니 거실 파티  ', '');
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(r1.title, '베니 거실 파티');
  assert.strictEqual(r1.pw, '');
  const r2 = C.validateRoomAccess('비밀방', 'ab12');
  assert.strictEqual(r2.ok, true);
  assert.strictEqual(r2.pw, 'AB12');
  const r3 = C.validateRoomAccess('짧은비번', '123');
  assert.strictEqual(r3.ok, false);
  const r4 = C.validateRoomAccess('한글비번', '비밀번호');
  assert.strictEqual(r4.ok, false);
  assert.match(C.gameLabel('liar'), /베니 라이어/);
  assert.match(C.roomNavUrl('kua', 'AB34', true), /kua\/\?room=AB34&watch=1/);
});

console.log(`\nroom-ui selftest: ${pass}/${pass} passed`);
