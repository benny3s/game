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
  assert.strictEqual(C.buildInviteUrl('kua', 'xy99', '', '/game/', true), '/game/kua/?room=XY99&watch=1');
  assert.strictEqual(C.buildInviteUrl('nyang', '', '', '/game/'), '/game/nyang/');
});

ok('dedupeOnline drops stale entries, excludes self, and detects admin', () => {
  const now = 1_000_000;
  const map = {
    u_me: { name: '나', game: 'liar', act: 'lobby', t: now - 1000 },
    u_old: { name: '예전', game: 'baduk', act: 'solo', t: now - 10 * 60000 },
    u_a1: { name: '민수', game: 'gostop', act: 'lobby', t: now - 40000 },
    u_a2: { name: '민수', game: 'gostop', act: 'solo', t: now - 5000 },
    u_adm: { name: '베니', game: 'liar', act: 'room', room: 'D648', admin: true, t: now - 2000 },
  };
  const { friends, adminOnline } = C.dedupeOnline(map, 'u_me', now);
  assert.strictEqual(adminOnline, true);
  assert.strictEqual(friends.length, 2);
  assert.strictEqual(friends[0].name, '베니'); // admin first
  assert.strictEqual(friends[1].name, '민수');
  assert.strictEqual(friends[1].act, 'solo'); // newest device wins
});

console.log(`\nsocial selftest: ${pass}/${pass} passed`);
