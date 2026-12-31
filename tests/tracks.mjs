// node tests/tracks.mjs : footprints in the snow, without drawing them.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createTracks, MOST } = await import('../src/tracks.js'), { snowTop } = await import('../src/house.js'), { GROUND_Y } = await import('../src/world.js');
const tracks = createTracks(), at = tracks.mesh.geometry.attributes.place, high = tracks.mesh.geometry.attributes.high;
const foot = (x, z, y = GROUND_Y) => ({ p: { x, y, z }, yaw: 0, air: false }), motion = { feet: { L: foot(6, 16), R: foot(6.2, 16) } }, step = (s, x, z, y = GROUND_Y, snow = 0) => { const F = motion.feet[s]; F.air = true; tracks.update([{ motion }], snow); Object.assign(F.p, { x, y, z }); F.air = false; F.trod = (F.trod ?? 0) + 1; F.at = { x, y, z, yaw: 0 }; tracks.update([{ motion }], snow); };

// Standing leaves nothing, and neither do those who float or have no feet. Nothing is drawn before the first step.
tracks.update([{ motion }, { group: {}, small: true }, {}]); assert.equal(tracks.many, 0); assert.equal(tracks.mesh.visible, false);
// One print a step, on the snow as it is drawn, with the time it was made. Indoors and on the porch there are none.
step('L', 6, 15.5, GROUND_Y, 7); assert.equal(tracks.many, 1); assert(tracks.mesh.visible); assert.equal(at.getW(0), 7); for (let i = 0; i < 4; i++) assert(Math.abs(high.array[i] - snowTop(6, 15.5)) < 0.05, 'the print is not on the snow');
step('R', 8, 9, 0); step('L', 6.2, 12.6, 0); assert.equal(tracks.many, 1, 'a print on the floor of the house');
// Where somebody trod before, the new print takes the place of the old one.
step('L', 6.02, 15.52, GROUND_Y, 9); assert.equal(tracks.many, 1); assert.equal(at.getW(0), 9);
// There is an end to them: the oldest goes first.
for (let i = 0; i < MOST + 20; i++) step(i % 2 ? 'L' : 'R', -20 + (i % 40) * 0.6, 25 + Math.floor(i / 40) * 0.6); assert.equal(tracks.many, MOST); assert.equal(tracks.mesh.geometry.instanceCount, MOST);

// Real legs in the snow: running and jumping again and again leaves prints all along the way and is heard as steps in snow, also on a slow computer that shows few pictures, and also when nobody sees you.
{
  const { THREE } = await import('./setup/plain.mjs'), { wholeWorld } = await import('../tools/world.mjs'), { createPlayer } = await import('../src/player.js'), { PEOPLE } = await import('../src/people/all.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js');
  const { underfoot } = await import('../src/sound.js'), world = wholeWorld(), lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, felt = { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) };
  for (const id of ['wander', 'lotus']) { const player = createPlayer(world, undefined, 'you'), rest = createRest(world, player, createCamera(lens, world)), home = await PEOPLE.find(p => p.id === id).home({ scene, lens, tracer, world, player, place: undefined }); home.away(true);
    for (const [what, run, jump] of [['walks', false, false], ['runs', true, false], ['runs and jumps', true, true]]) for (const fps of [60, 30, 15]) for (const seen of [true, false]) {
      Object.assign(player, { x: -14, y: GROUND_Y, z: -4, facing: Math.PI / 2, vx: 0, vz: 0, vy: 0 }); const heard = []; home.her.motion.onStep(at => heard.push(underfoot(at.x, at.y, at.z))); const mine = createTracks(), place = mine.mesh.geometry.attributes.place; for (let i = 0; i < 5 * fps; i++) { if (jump) player.moves.jump(); player.update(1 / fps, 1, 0, run); home.play(1 / fps, { player, rest, seen, who: null, felt, eye: lens.position }); mine.update([home.her], 0); }
      const xs = Array.from({ length: mine.many }, (_, i) => place.getX(i)).sort((a, b) => a - b), gap = Math.max(...xs.slice(1).map((x, i) => x - xs[i])); assert(xs.length > 7 && gap < 4.5, `${id} ${what} at ${fps} pictures a second: ${xs.length} prints in ${(player.x + 14).toFixed(1)} m, ${gap.toFixed(1)} m without one`);
      assert(heard.length >= xs.length * (jump ? 0.5 : 1) - 1 && heard.every(on => on === 'snow'), `${id} ${what} at ${fps}: ${heard.length} steps heard for ${xs.length} prints, ${heard.filter(on => on !== 'snow').length} of them not in snow`);
    } }
}
console.log(`tracks: a print for every step in the snow, ${MOST} at most, none indoors`);
