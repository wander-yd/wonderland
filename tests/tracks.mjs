// node tests/tracks.mjs : footprints in the snow, without drawing them.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createTracks, MOST } = await import('../src/tracks.js'), { snowTop } = await import('../src/house.js'), { GROUND_Y } = await import('../src/world.js');
const tracks = createTracks(), at = tracks.mesh.geometry.attributes.place, high = tracks.mesh.geometry.attributes.high;
const foot = (x, z, y = GROUND_Y) => ({ p: { x, y, z }, yaw: 0, air: false }), motion = { feet: { L: foot(6, 16), R: foot(6.2, 16) } }, step = (s, x, z, y = GROUND_Y, snow = 0) => { const F = motion.feet[s]; F.air = true; tracks.update([{ motion }], snow); Object.assign(F.p, { x, y, z }); F.air = false; tracks.update([{ motion }], snow); };

// Standing leaves nothing, and neither do those who float or have no feet. Nothing is drawn before the first step.
tracks.update([{ motion }, { group: {}, small: true }, {}]); assert.equal(tracks.many, 0); assert.equal(tracks.mesh.visible, false);
// One print a step, on the snow as it is drawn, with the time it was made. Indoors and on the porch there are none.
step('L', 6, 15.5, GROUND_Y, 7); assert.equal(tracks.many, 1); assert(tracks.mesh.visible); assert.equal(at.getW(0), 7); for (let i = 0; i < 4; i++) assert(Math.abs(high.array[i] - snowTop(6, 15.5)) < 0.05, 'the print is not on the snow');
step('R', 8, 9, 0); step('L', 6.2, 12.6, 0); assert.equal(tracks.many, 1, 'a print on the floor of the house');
// Where somebody trod before, the new print takes the place of the old one.
step('L', 6.02, 15.52, GROUND_Y, 9); assert.equal(tracks.many, 1); assert.equal(at.getW(0), 9);
// There is an end to them: the oldest goes first.
for (let i = 0; i < MOST + 20; i++) step(i % 2 ? 'L' : 'R', -20 + (i % 40) * 0.6, 25 + Math.floor(i / 40) * 0.6); assert.equal(tracks.many, MOST); assert.equal(tracks.mesh.geometry.instanceCount, MOST);
console.log(`tracks: a print for every step in the snow, ${MOST} at most, none indoors`);
