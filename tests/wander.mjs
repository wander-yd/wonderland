// node tests/wander.mjs : Wander's own movement, without drawing.
// Walks, runs, climbs the real stairs and uses every seat, and checks that planted feet do not slide,
// shoes stay out of the floor, limbs keep their length and nothing jumps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './setup/bare.mjs';
const THREE = await import('three'), { createMotion } = await import('../src/people/motion.js'), { groundOf } = await import('../src/people/ground.js');
const { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { seats, FLOOR_Y } = await import('../src/layout.js'), { createRest } = await import('../src/rest.js'), { createCamera } = await import('../src/camera.js');

const data = JSON.parse(readFileSync(new URL('../src/wander/wander.json', import.meta.url))), group = new THREE.Group(), bones = {}, at = {};
for (const b of data.bones) { const o = bones[b.name] = new THREE.Bone(); at[b.name] = new THREE.Vector3(...b.at); o.position.copy(at[b.name]).sub(at[b.parent] ?? new THREE.Vector3()); (bones[b.parent] ?? group).add(o); }
const world = buildWorld(), ground = groundOf(world), motion = createMotion({ group, bones, at }, ground), lens = { position: { set() {} }, lookAt() {} };
let steps = 0; motion.onStep(() => steps++);
const where = n => bones[n].getWorldPosition(new THREE.Vector3()), names = Object.keys(bones), long = [['upperLeg', 'lowerLeg'], ['lowerLeg', 'foot'], ['upperArm', 'lowerArm'], ['lowerArm', 'hand']];
let before = null, worst = { slide: 0, sink: 0, miss: 0, jump: 0 }, planted = {};
function look(dt, settled = false) {
  group.updateMatrixWorld(true); const now = Object.fromEntries(names.map(n => [n, where(n)]));
  for (const n of names) assert(Number.isFinite(now[n].x + now[n].y + now[n].z), `${n} is nowhere`);
  for (const s of 'LR') {
    for (const [a, b] of long) assert(Math.abs(now[a + s].distanceTo(now[b + s]) - at[a + s].distanceTo(at[b + s])) < 1e-4, `${a}${s} was stretched`);
    const F = motion.feet[s]; if (settled) continue;
    if (!F.air) { if (planted[s]) worst.slide = Math.max(worst.slide, Math.hypot(F.p.x - planted[s].x, F.p.z - planted[s].z)); planted[s] = F.p.clone(); worst.sink = Math.max(worst.sink, ground(F.p.x, F.p.z, F.p.y) - F.p.y);
      const flat = F.pitch === 0 && now['foot' + s]; if (flat) worst.miss = Math.max(worst.miss, Math.hypot(flat.x - F.p.x, flat.y - F.p.y - at['foot' + s].y, flat.z - F.p.z)); } else planted[s] = null;
  }
  if (before) for (const n of ['head', 'hips', 'handL', 'handR', 'footL', 'footR']) worst.jump = Math.max(worst.jump, now[n].distanceTo(before[n]) / dt);
  before = now;
}
const p = createPlayer(world), go = (tx, tz, run = false) => { let n = 0; for (; Math.hypot(tx - p.x, tz - p.z) > 0.12; n++) { assert(n < 1500, `stuck on the way to ${tx}, ${tz} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`); const d = Math.hypot(tx - p.x, tz - p.z); p.update(1 / 60, (tx - p.x) / d, (tz - p.z) / d, run); motion.update(1 / 60, p); look(1 / 60); } }, wait = t => { for (let i = 0; i < t * 60; i++) { p.update(1 / 60, 0, 0, false); motion.update(1 / 60, p); look(1 / 60); } };
const report = what => { console.log(`${what}: slide ${(worst.slide * 1000).toFixed(1)} mm, into the floor ${(worst.sink * 1000).toFixed(1)} mm, ankle off by ${(worst.miss * 1000).toFixed(1)} mm, fastest ${worst.jump.toFixed(1)} m/s`); assert(worst.slide < 0.002 && worst.sink < 0.002 && worst.miss < 0.1 && worst.jump < 20, what); worst = { slide: 0, sink: 0, miss: 0, jump: 0 }; };
Object.assign(p, { x: 11.4, z: 5.2, y: 0, facing: Math.PI }); motion.stand(p); wait(0.5); report('standing');
go(11.4, 1.7); go(9, 1.7); go(7.6, 1.7); assert(p.y > 2.9, 'not upstairs'); report('up the stairs'); go(11.4, 1.7); go(11.4, 5.2); assert(p.y < 0.1); report('down the stairs');
Object.assign(p, { x: 6.2, z: 15, y: -0.12 }); motion.stand(p); before = null; planted = {}; steps = 0; go(12.2, 15); const walked = steps; steps = 0; go(6.2, 15, true); report('walking and running outside'); assert(walked >= 6 && walked <= 10 && steps >= 3 && steps <= 7, `${walked} and ${steps} footfalls`);

// A steady walk is a person's walk: pace, the weight over the foot that stands, a knee that nearly straightens and then folds.
// The pace is timed from one footfall to another: whole steps in ten seconds say 120 or 126 for the same walk, depending on when one begins to count. It is 123, which is quick but still a person's (114 at this speed for an adult of ordinary height; shorter legs step quicker).
{ const at0 = { x: 0, y: 0, z: 0, facing: 0 }, m = createMotion({ group, bones, at }, () => 0); m.stand(at0); const falls = []; let i = 0, over = 0, bend = []; m.onStep(() => { if (i >= 300) falls.push(i); });
  for (; i < 900; i++) { at0.z += 1.4 / 60; m.update(1 / 60, at0); if (i < 300) continue; group.updateMatrixWorld(true); const a = where('upperLegL'), k = where('lowerLegL'), f = where('footL'), ph = m.state.phase; if (ph > 0.15 && ph < 0.45) over += where('hips').x; bend.push([ph, 180 - a.sub(k).angleTo(f.sub(k)) * 180 / Math.PI]); }
  const of = (lo, hi) => bend.filter(b => b[0] > lo && b[0] < hi).map(b => b[1]), late = Math.min(...of(0.3, 0.45)), fold = Math.max(...of(0.6, 0.85)), pace = (falls.length - 1) / (falls.at(-1) - falls[0]) * 3600; console.log(`walk: ${pace.toFixed(0)} steps a minute of ${(1.4 * 60 / pace).toFixed(2)} m, knee ${late.toFixed(0)} and ${fold.toFixed(0)} degrees`);
  assert(pace >= 105 && pace <= 124 && over > 0 && late < 14 && fold > 50 && fold < 70); motion.stand(p); }

// Turning does not make him limp: left and right take turns at an even pace, whichever way he goes round, and no leg is dragged out to the side.
{ const open = { surfaces: [{ x0: -99, x1: 99, z0: -99, z1: 99, y: 0 }], ramps: [], solids: [] }, ways = { 'a circle': t => t * 3.5, 'four keys in turn': t => Math.floor(t / 0.4) * Math.PI / 2, 'there and back': t => [0, 1, 2, 1][Math.floor(t / 0.3) % 4] * Math.PI / 2 };
  for (const [what, way] of Object.entries(ways)) for (const run of [false, true]) for (const side of [1, -1]) {
    const q = createPlayer(open, { x: 0, z: 0 }), m = createMotion({ group, bones, at }, () => 0); m.stand(q); let last = null, then = 0, out = 0; const gap = { L: [], R: [] };
    for (let i = 0; i < 540; i++) { const a = side * way(i / 60), up = { L: m.feet.L.air, R: m.feet.R.air }; q.update(1 / 60, Math.sin(a), Math.cos(a), run); m.update(1 / 60, q); if (i < 60) continue;
      for (const s of 'LR') { const F = m.feet[s]; if (!F.air) out = Math.max(out, Math.abs((F.p.x - q.x) * Math.cos(q.facing) - (F.p.z - q.z) * Math.sin(q.facing))); if (up[s] && !F.air) { assert(last !== s, `${what}: ${s} steps twice`); if (last) gap[s].push(i / 60 - then); last = s; then = i / 60; } } }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length; assert(Math.abs(mean(gap.L) - mean(gap.R)) < 0.05 && out < 0.45, `${what}, ${side > 0 ? 'left' : 'right'}: ${mean(gap.L).toFixed(2)} and ${mean(gap.R).toFixed(2)} s, foot ${out.toFixed(2)} m aside`);
  }
  console.log('turning: even steps to the left and to the right'); motion.stand(p); }

// Setting off, stopping and turning at random: no foot is left behind or stays in the air.
{ let n = 7, a = 0, on = 1; const rnd = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296), up = { L: 0, R: 0 }; let longest = 0;
  Object.assign(p, { x: 6.2, z: 15, y: -0.12 }); motion.stand(p); before = null; planted = {};
  for (let i = 0; i < 6000; i++) { if (i % 23 === 0) { a = rnd() * 6.283; on = rnd() < 0.3 ? 0 : 0.3 + rnd() * 0.7; } p.update(1 / 60, Math.sin(a) * on, Math.cos(a) * on, rnd() < 0.4); motion.update(1 / 60, p); look(1 / 60); for (const s of 'LR') longest = Math.max(longest, up[s] = motion.feet[s].air ? up[s] + 1 / 60 : 0); }
  console.log(`random: a foot is never up longer than ${longest.toFixed(2)} s, slide ${(worst.slide * 1000).toFixed(1)} mm, ankle off by ${(worst.miss * 1000).toFixed(0)} mm, fastest ${worst.jump.toFixed(1)} m/s`); assert(longest < 1.2 && worst.slide < 0.002 && worst.miss < 0.12); worst = { slide: 0, sink: 0, miss: 0, jump: 0 }; }

for (const s of seats) {
  const q = createPlayer(world), cam = createCamera(lens, world), rest = createRest(world, q, cam), y = FLOOR_Y[s.f]; Object.assign(q, { x: s.at[0] + Math.sin(s.facing) * 0.6, z: s.at[1] + Math.cos(s.facing) * 0.6, y, facing: s.facing + 2 }); motion.stand(q); before = null;
  const run = t => { for (let i = 0; i < t * 60; i++) { rest.update(1 / 60, false); motion.update(1 / 60, q, rest.seat ? { ...s, x: s.at[0], z: s.at[1], y, share: rest.share, up: rest.up, from: rest.from } : null); look(1 / 60, true); } };
  rest.sit(s); run(2); const hips = where('hips'), head = where('head'); assert(Math.abs(hips.y - y - s.h - 0.13) < 0.08, `${s.zh}: hips at ${hips.y}`); assert(s.pose === 'lie' ? Math.abs(head.y - hips.y) < 0.2 : head.y - hips.y > 0.5, s.zh);
  assert(hips.distanceTo(new THREE.Vector3(s.at[0], hips.y, s.at[1])) < 0.8); rest.stand(); run(1.5); assert.equal(rest.seat, null); assert(where('hips').y > y + 0.8, `${s.zh}: did not get up`);
}
assert(worst.jump < 16, `jumped at ${worst.jump} m/s`); console.log(`seats: all ${seats.length}, fastest ${worst.jump.toFixed(1)} m/s`);
