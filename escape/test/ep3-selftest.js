'use strict';
const assert = require('assert');
const E = require('../ep3-core.js');

let st = E.initialState();
assert.strictEqual(st.wall, 'S');
assert.strictEqual(st.flags.escaped, false);

// 1. Pick brass punch on S
st = E.inspectSpot(st, 'punch_spot').state;
assert(st.inv.includes('brass_punch'));

// 2. Turn E, pick spirit lamp, melt frosty window
st = E.turnWall(st, 'E').state;
st = E.inspectSpot(st, 'lamp_spot').state;
st = E.selectItem(st, 'spirit_lamp').state;
st = E.inspectSpot(st, 'frost_window').state;
assert.strictEqual(st.flags.windowMelted, true);

// 3. Turn S, open suitcase with 835, take box_key + torn_ticket
st = E.turnWall(st, 'S').state;
st = E.submitSuitcaseCode(st, '000').state;
assert.strictEqual(st.flags.suitcaseOpen, false);
st = E.submitSuitcaseCode(st, '835').state;
assert.strictEqual(st.flags.suitcaseOpen, true);
st = E.takeItem(st, 'box_key').state;
st = E.takeItem(st, 'torn_ticket').state;

// 4. Combine brass_punch + torn_ticket -> punched_ticket (1927)
st = E.combineItems(st, 'brass_punch', 'torn_ticket').state;
assert.strictEqual(st.flags.ticketPunched, true);
assert(st.inv.includes('punched_ticket'));

// 5. Turn E, unlock music box with box_key, take conductor_badge
st = E.turnWall(st, 'E').state;
st = E.selectItem(st, 'box_key').state;
st = E.inspectSpot(st, 'music_box').state;
assert.strictEqual(st.flags.musicBoxOpen, true);
st = E.takeItem(st, 'conductor_badge').state;

// 6. Turn W, solve station bells (seoul -> daejeon -> daegu -> busan), take master_key
st = E.turnWall(st, 'W').state;
for (const s of ['seoul', 'daejeon', 'daegu', 'busan']) st = E.pressStation(st, s).state;
assert.strictEqual(st.flags.stationsSolved, true);
st = E.takeItem(st, 'master_key').state;

// 7. Turn N, insert master_key + conductor_badge, submit 1927 -> escape!
st = E.turnWall(st, 'N').state;
assert.strictEqual(E.submitDoorCode(st, '1927').state.flags.escaped, false);
st = E.selectItem(st, 'master_key').state;
st = E.inspectSpot(st, 'cabin_door').state;
st = E.selectItem(st, 'conductor_badge').state;
st = E.inspectSpot(st, 'cabin_door').state;
st = E.submitDoorCode(st, '1927').state;
assert.strictEqual(st.flags.escaped, true);

console.log('Escape EP.03 full walkthrough selftest: PASSED!');
