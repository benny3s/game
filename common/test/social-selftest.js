'use strict';
const assert = require('assert');
const Social = require('../social.js');
const C = Social._core;

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('✔', name); };

ok('formatOnlineStatus distinguishes portal, solo, room, and play', () => {
  assert.match(C.formatOnlineStatus({ game: 'portal', act: 'portal' }), /포털 구경 중/);
  assert.match(C.formatOnlineStatus({ game: 'gostop', act: 'solo' }), /고스톱.*혼자 플레이 중/);
  assert.match(C.formatOnlineStatus({ game: 'liar', act: 'room', room: 'ab12' }), /베니 라이어.*대기방 #AB12/);
  assert.match(C.formatOnlineStatus({ game: 'liar', act: 'play', room: 'ab12' }), /베니 라이어.*게임 중 #AB12/);
});

ok('buildInviteUrl validates game allowlist and blocks path traversal', () => {
  assert.strictEqual(C.buildInviteUrl('../evil', 'AB12', '', '/game/'), '');
  assert.strictEqual(C.buildInviteUrl('portal', 'AB12', '', '/game/'), '');
  assert.strictEqual(C.buildInviteUrl('liar', 'ab12', 't_abc', '/game/'), '/game/liar/?room=AB12&rk=t_abc');
  assert.strictEqual(C.buildInviteUrl('codenames', 'xy99', '', '/game/', true), '/game/codenames/?room=XY99&watch=1');
  assert.strictEqual(C.buildInviteUrl('nyang', '', '', '/game/'), '/game/nyang/');
});

ok('fmtAgo formats Korean relative timestamps cleanly', () => {
  const now = 10_000_000_000;
  assert.strictEqual(C.fmtAgo(now - 30_000, now), '방금 전');
  assert.strictEqual(C.fmtAgo(now - 12 * 60_000, now), '12분 전');
  assert.strictEqual(C.fmtAgo(now - 2 * 3600_000, now), '2시간 전');
  assert.strictEqual(C.fmtAgo(now - 30 * 3600_000, now), '어제');
  assert.strictEqual(C.fmtAgo(now - 3 * 86400_000, now), '3일 전');
});

ok('dedupeOnline splits online friends vs recent offline friends cleanly', () => {
  const now = 10_000_000_000;
  const map = {
    u_me: { name: '나', game: 'liar', act: 'lobby', online: true, t: now - 1000 },
    u_ancient: { name: '아주옛날', game: 'baduk', act: 'solo', online: false, t: now - 10 * 86400_000 },
    u_off1: { name: '철수', game: 'baduk', act: 'solo', online: false, t: now - 2 * 3600_000 },
    u_off2: { name: '수지', game: 'nyang', act: 'solo', online: true, t: now - 20 * 60_000 }, // stale > 6m -> recent
    u_a1: { name: '민수', game: 'gostop', act: 'lobby', online: false, t: now - 40000 },
    u_a2: { name: '민수', game: 'gostop', act: 'solo', online: true, t: now - 5000 },
    u_adm: { name: '베니', game: 'liar', act: 'room', room: 'D648', admin: true, online: true, t: now - 2000 },
  };
  const { friends, recent, adminOnline } = C.dedupeOnline(map, 'u_me', now);
  assert.strictEqual(adminOnline, true);
  assert.strictEqual(friends.length, 2);
  assert.strictEqual(friends[0].name, '베니');
  assert.strictEqual(friends[1].name, '민수');
  assert.strictEqual(friends[1].act, 'solo');
  assert.strictEqual(recent.length, 2);
  assert.strictEqual(recent[0].name, '수지'); // newest offline first
  assert.strictEqual(recent[1].name, '철수');
});

console.log(`\nsocial selftest: ${pass}/${pass} passed`);
