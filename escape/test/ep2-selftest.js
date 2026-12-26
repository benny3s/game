'use strict';
const assert = require('assert');
const E = require('../ep2-core.js');

let st = E.initialState(1000);
assert.strictEqual(st.wall, 'S');
st = E.inspectSpot(st, 'lens_spot').state;
assert(st.inv.includes('brass_lens'));
st = E.inspectSpot(st, 'journal').state;
assert(st.flags.journalRead);

st = E.turnWall(st, 'E').state;
for (const p of ['mercury', 'venus', 'earth', 'mars']) st = E.pressOrrery(st, p).state;
assert(st.flags.orrerySolved);
st = E.takeItem(st, 'glow_crystal').state;
st = E.combineItems(st, 'brass_lens', 'glow_crystal').state;
assert(st.inv.includes('star_lens'));

st = E.turnWall(st, 'W').state;
st = E.inspectSpot(st, 'telescope').state;
assert(st.flags.telescopeMounted && st.flags.starCodeSeen);
assert.strictEqual(E.submitChestCode(st, '1234').ok, false);
st = E.submitChestCode(st, '7249').state;
assert(st.flags.chestOpen);
st = E.takeItem(st, 'astro_key').state;
st = E.takeItem(st, 'brass_gear').state;

st = E.turnWall(st, 'S').state;
st = E.selectItem(st, 'astro_key').state;
st = E.inspectSpot(st, 'desk_drawer').state;
assert(st.flags.drawerOpen);
st = E.takeItem(st, 'moon_plate').state;

st = E.turnWall(st, 'N').state;
assert.strictEqual(E.submitDoorCode(st, '475').ok, false); // must insert gear & moon first
st = E.selectItem(st, 'brass_gear').state;
st = E.inspectSpot(st, 'dome_door').state;
st = E.selectItem(st, 'moon_plate').state;
st = E.inspectSpot(st, 'dome_door').state;
const fin = E.submitDoorCode(st, '475');
assert.strictEqual(fin.ok, true);
assert.strictEqual(fin.state.flags.escaped, true);
console.log('Escape EP.02 full walkthrough selftest: PASSED!');
