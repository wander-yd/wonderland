// node tests/floor.mjs : one key sits you down on the floor and gets you up again, from every stance, everywhere there is room.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createFloor, SITS } = await import('../src/floor.js'), { POSES } = await import('../src/pose/presets.js'), { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { FLOOR_Y } = await import('../src/layout.js');
for (const s of SITS) assert.equal(POSES.find(p => 'pose:' + p.id === s)?.in, 'floor', s);
const world = buildWorld(), player = createPlayer(world), rest = { seat: null }, wearer = { worn: '', body: () => true, fits: () => true, wear(n) { this.worn = n; }, drop() { this.worn = ''; } }; let busy = false, full = 0;
const floor = createFloor({ player, rest, wearer, poses: POSES, free: () => !busy, full: () => full++ }), run = (s, x = 0, z = 0) => { for (let i = 0; i < s * 60; i++) { floor.step(1 / 60, !!(x || z)); player.update(1 / 60, x, z, false); } }, put = (x, z, y = 0, facing = 0) => { player.moves.reset(); Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0, speed: 0 }); wearer.worn = ''; };
const free = []; for (const y of FLOOR_Y.slice(0, 2)) for (let x = 0.5; x < 17.6; x += 0.5) for (let z = 0.5; z < 11.6; z += 0.5) if (!player.blocked(x, z, y) && Math.abs(player.floorAt(x, z, y) - y) < 0.01) free.push([x, z, y]);
const open = free.find(([x, z, y]) => [0, 1, 2, 3].every(i => player.moves.lies(x, z, y, i * Math.PI / 4)));
put(...open); assert(floor.press()); assert(floor.on); run(0.5); assert.equal(wearer.worn, SITS[0]); assert(floor.press()); assert.equal(wearer.worn, '', 'the same key gets you up');
put(...open); player.moves.take('crouch'); run(0.5); floor.press(); run(1); assert.equal(wearer.worn, SITS[0], 'from crouching'); put(...open); player.moves.take('prone'); run(1.5); floor.press(); run(1.2); assert.equal(wearer.worn, SITS[0], 'from lying down');
put(...open); player.vx = 2; player.speed = 2; floor.press(); run(1); assert.equal(wearer.worn, SITS[0], 'out of walking'); put(...open); floor.press(); player.moves.take('crouch'); run(0.6, 0, 1); assert(!floor.on, 'walking on calls it off');
wearer.worn = 'pose:lotus'; floor.step(0.1); wearer.worn = ''; put(...open); floor.press(); run(0.5); assert.equal(wearer.worn, 'pose:lotus', 'the way you sat last');
put(...open); busy = true; assert(!floor.press()); busy = false; rest.seat = {}; assert(!floor.press()); rest.seat = null; player.moves.jump(); run(0.2); assert(!floor.press(), 'in the air'); assert.equal(full, 0);
// The whole house: where it sits you down, nothing is in the way of your legs, and it says so where there is no room.
let sat = 0, not = 0; for (const [x, z, y] of free) { put(x, z, y); if (floor.press()) { run(0.7); assert.equal(wearer.worn, 'pose:lotus', `at ${x}, ${z}`); assert(player.moves.lies(player.x, player.z, player.y, player.facing), `legs in something at ${x}, ${z}`); sat++; } else not++; } assert.equal(full, not); assert(sat > not, `${sat} of ${free.length}`);
console.log(`floor: sits at ${sat} of ${free.length} places in the house, and says so at the others`);
