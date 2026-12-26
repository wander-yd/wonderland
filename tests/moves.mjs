// node tests/moves.mjs : jumping, crouching, lying down and stairs, without drawing.
// 1. A jump goes as high as it should and lands where it started; you can land on furniture and get off again.
// 2. Jumping about at random never ends inside anything, under the floor or outside the forest. The seeds are ones that once failed; a number after the file name tries another.
// 3. A lying body never reaches into a wall, and always gets up again.
// 4. On the stairs every foot lands in the middle of a tread, the feet take turns, and no foot sinks in or slides.
// 5. Every pose keeps the limbs' lengths and the hands, knees and feet over the floor, and nothing jumps.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), { createMotion } = await import('../src/wander/motion.js'), { groundOf } = await import('../src/wander/walker.js');
const { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { furniture, outdoors, FLOOR_Y } = await import('../src/layout.js');
const world = buildWorld(), dt = 1 / 60;

{ const p = createPlayer(world), run = (n, x = 0, z = 0, fast = false) => { let top = -9; for (let i = 0; i < n; i++) { p.update(dt, x, z, fast); top = Math.max(top, p.y); } return top; };
  Object.assign(p, { x: 6.2, z: 15, y: -0.12 }); run(5); assert(p.moves.jump()); const top = run(80); assert(top > 0.4 && top < 0.6 && Math.abs(p.y + 0.12) < 1e-9 && !p.moves.air, `jumped to ${top}`);
  p.moves.held = true; p.moves.jump(); const most = run(100); assert(most > 0.85 && most < 1 && !p.moves.air, `held, jumped to ${most}`); p.moves.jump(); run(12); p.moves.held = false; const some = run(80); assert(some > top + 0.05 && some < most - 0.05, `let go half way, jumped to ${some}`); console.log(`held: ${(most + 0.12).toFixed(2)} m, let go half way ${(some + 0.12).toFixed(2)} m`);
  Object.assign(p, { x: 15, z: 10.4, y: 0 }); p.moves.held = true; p.moves.jump(); const under = run(100); p.moves.held = false; assert(under + 1.7 < 2.62 && under > 0.7, `head at ${under + 1.7} under the beams`);
  Object.assign(p, { x: 11.4, z: 5.2, y: 0 }); p.moves.jump(); run(20, 0, -1, true); run(60, 0, -1, true); for (let i = 0; i < 6; i++) { p.moves.jump(); run(50, 0, p.z > 1.8 ? -1 : 0, true); } assert(p.y > 1.2, 'fell through the stairs');
  // Onto something you can reach, and off again.
  const low = world.solids.filter(b => b.kind === 'item' && b.y1 > 0.4 && b.y1 < 0.55 && b.y0 === 0); let on = 0;
  for (const b of low) for (const [x, z, dx, dz] of [[b.x0 - 0.7, (b.z0 + b.z1) / 2, 1, 0], [b.x1 + 0.7, (b.z0 + b.z1) / 2, -1, 0], [(b.x0 + b.x1) / 2, b.z0 - 0.7, 0, 1], [(b.x0 + b.x1) / 2, b.z1 + 0.7, 0, -1]]) {
    if (p.blocked(x, z, 0) || p.floorAt(x, z, 0) > 0.03) continue; Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, vy: 0 }); p.moves.reset(); p.moves.jump(); run(28, dx, dz); run(40); if (p.y < b.y1 - 1e-6) continue; on++; run(90, -dx, -dz); assert(p.y < 0.1 && !p.blocked(p.x, p.z, p.y), 'did not get off again'); }
  assert(on > 4, `only ${on}`); console.log(`jump: ${(top + 0.12).toFixed(2)} m high, onto furniture ${on} times and off again`); }

for (const seed of process.argv[2] ? [+process.argv[2]] : [11, 12, 157, 19, 22, 27, 30, 39, 45, 53, 59, 110, 114]) { let n = seed; const rnd = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296), [x0, z0, x1, z1] = outdoors.bounds; let jumps = 0, highest = 0, lies = 0, refused = 0;
  for (let k = 0; k < 80; k++) { const p = createPlayer(world); do { Object.assign(p, { x: rnd() * 18, z: rnd() * 17, y: rnd() < 0.5 ? 0 : 3 }); p.y = p.floorAt(p.x, p.z, p.y); } while (p.blocked(p.x, p.z, p.y) || p.y > 0.1 && p.y < 2.9); let a = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 35 === 0) a = rnd() * 6.283; if (rnd() < 0.03 && p.moves.jump()) { jumps++; p.moves.held = rnd() < 0.6; } if (rnd() < 0.02) p.moves.held = false; if (rnd() < 0.004) p.moves.take('crouch'); if (rnd() < 0.006) p.moves.take('prone') ? lies++ : refused++;
      p.update(rnd() < 0.05 ? 0.1 : dt, Math.sin(a), Math.cos(a), rnd() < 0.6); highest = Math.max(highest, p.y); const m = p.moves, at = `at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)} with seed ${seed}`;
      assert(!p.blocked(p.x, p.z, p.y, 0.351, 0.45), 'inside something ' + at); assert(p.y > -0.121 && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1, 'out of the world ' + at);
      if (!m.air && p.y > 0.4) assert(p.x > 0 && p.x < 18 || p.y < 1.2, 'on the roof ' + at); if (m.prone === 1 && m.stance === 'prone' && !m.busy) assert(m.lies(p.x, p.z, p.y, p.facing), 'lies in a wall ' + at);
    }
    p.moves.take('stand'); for (let i = 0; i < 90; i++) p.update(dt, 0, 0, false); if (p.moves.stance !== 'stand') { p.moves.jump(); for (let i = 0; i < 90; i++) p.update(dt, 0, 0, false); } assert.equal(p.moves.stance, 'stand', 'cannot get up'); }
  assert(jumps > 500 && lies > 50); console.log(`random ${seed}: ${jumps} jumps up to ${highest.toFixed(1)} m, lay down ${lies} times and not ${refused} times for lack of room, never inside anything`); }

// The figures, by their skeletons alone.
const rigOf = file => { const data = JSON.parse(readFileSync(new URL('../src/' + file, import.meta.url))), group = new THREE.Group(), bones = {}, at = {}; for (const b of data.bones) { const o = bones[b.name] = new THREE.Bone(); at[b.name] = new THREE.Vector3(...b.at); o.position.copy(at[b.name]).sub(at[b.parent] ?? new THREE.Vector3()); (bones[b.parent] ?? group).add(o); } return { group, bones, at }; };
const LONG = [['upperLeg', 'lowerLeg'], ['lowerLeg', 'foot'], ['upperArm', 'lowerArm'], ['lowerArm', 'hand']], ENDS = ['head', 'hips', 'handL', 'handR', 'footL', 'footR', 'lowerLegL', 'lowerLegR', 'lowerArmL', 'lowerArmR'];
for (const [who, file] of [['Wander', 'wander/wander.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json'], ['smallest base', 'bases/a/base.json']]) {
  const rig = rigOf(file), { group, bones, at } = rig, ground = groundOf(world), m = createMotion(rig, ground), p = createPlayer(world), where = n => bones[n].getWorldPosition(new THREE.Vector3()); let before = null, tops = '', lowest = '', fastest = 0, what = '', low = Infinity, steps = [], up = { L: false, R: false }, planted = {}, slide = 0;
  const go = (seconds, x = 0, z = 0, run = false) => { for (let i = 0; i < seconds * 60; i++) {
    p.update(dt, x, z, run); m.update(dt, p); group.updateMatrixWorld(true); const now = Object.fromEntries(ENDS.map(n => [n, where(n)]));
    for (const s of 'LR') for (const [a, b] of LONG) assert(Math.abs(where(a + s).distanceTo(where(b + s)) - at[a + s].distanceTo(at[b + s])) < 1e-4, `${who}, ${what}: ${a}${s} was stretched`);
    for (const n of ENDS) { assert(Number.isFinite(now[n].y), n); if (now[n].y - group.position.y < low) { low = now[n].y - group.position.y; lowest = n + ' at ' + (i * dt).toFixed(2) + ' of ' + seconds; } if (before) { const v = now[n].distanceTo(before[n]) / dt; if (v > fastest) { fastest = v; tops = n + ' at ' + (i * dt).toFixed(2) + ' of ' + seconds; } } }
    for (const s of 'LR') { const F = m.feet[s]; if (up[s] && !F.air) steps.push([s, ground.tread(F.p.x, F.p.z, F.p.y), { ...F.p }]); up[s] = F.air; if (!F.air && planted[s] && !p.moves.prone && !p.moves.air) slide = Math.max(slide, Math.hypot(F.p.x - planted[s].x, F.p.z - planted[s].z)); planted[s] = F.air || p.moves.prone || p.moves.air ? null : F.p.clone(); }
    before = now; } };
  const begin = (n, spot) => { what = n; p.moves.reset(); Object.assign(p, spot, { vx: 0, vz: 0, vy: 0 }); m.stand(p); before = null; planted = {}; fastest = slide = 0; low = Infinity; go(0.5); }, OUT = { x: 11, y: -0.12, z: 15, facing: 0 }, line = [];
  const report = (most, least) => { line.push(`${what} ${fastest.toFixed(0)} m/s, ${(low * 100).toFixed(0)} cm`); assert(fastest < most && low > least && slide < 0.002, `${who}: ${line.at(-1)} (${tops}; ${lowest}), slide ${slide}`); };
  begin('jump', OUT); p.moves.jump(); go(1.5); assert(!m.state.flying && m.state.give < 0.02); report(20, 0);
  begin('leap', OUT); go(0.8, 1, 0, true); p.moves.jump(); go(1.2, 1, 0, true); go(0.6); report(24, 0);
  begin('crouch', OUT); p.moves.take('crouch'); go(1); const squat = where('hips').y - group.position.y; assert(squat < at.hips.y * 0.68, `${who} hardly crouches: ${squat}`); go(2, -1, 0); go(1); p.moves.take('crouch'); go(1); assert(where('hips').y - group.position.y > at.hips.y * 0.93); report(12, 0);
  begin('lie down', OUT); p.moves.take('prone'); go(1.5); assert(where('hips').y - group.position.y < 0.2 && where('head').y - group.position.y < 0.55 && Math.abs(where('footL').y - group.position.y) < 0.12, 'not flat'); const x = p.x; go(3, -1, 0); assert(x - p.x > 0.7, 'does not crawl'); p.moves.jump(); go(1.5); assert(where('hips').y - group.position.y > at.hips.y * 0.93); report(14, 0);
  // Stairs: the middle of each tread, one after the other, the feet in turn. Running, two at a time.
  for (const [n, from, z, run, by] of [['up', { x: 11.4, y: 0, z: 5.4, facing: Math.PI }, -1, false, 1], ['down', { x: 11.4, y: 1.41, z: 1.6, facing: 0 }, 1, false, 1], ['running up', { x: 11.4, y: 0, z: 5.4, facing: Math.PI }, -1, true, 2]]) {
    begin(n, from); steps = []; go(run ? 2.4 : 4, 0, z, run); const on = steps.filter(s => s[1]); let even = 0; for (let i = 1; i < on.length; i++) { assert(on[i][0] !== on[i - 1][0], `${who}, ${n}: ${on[i][0]} steps twice`); if (Math.abs(on[i][1].n - on[i - 1][1].n) === by) even++; }
    assert(even >= on.length - 2 && on.length >= (by === 1 ? 6 : 3), `${who}, ${n}: ${on.map(s => s[0] + s[1].n)}`); report(20, -0.25); line[line.length - 1] = `${n} ${on.map(s => s[1].n).join('')}`;
  }
  // Whatever is pressed halfway up or down, at any moment of the step, the body goes on in one piece.
  for (const press of ['jump', 'crouch', 'prone']) for (let n = 0; n < 16; n++) { const down = n % 2, run = n % 4 > 1; begin(press + ' on the stairs', { x: 11.4, y: down ? 1.41 : 0, z: down ? 1.6 : 5.4, facing: down ? 0 : Math.PI }); go(0.7 + n * 0.045, 0, down ? 1 : -1, run); press === 'jump' ? p.moves.jump() : p.moves.take(press); go(1, 0, down ? 1 : -1, run); press === 'jump' ? p.moves.jump() : p.moves.take('stand'); go(0.7); for (const b of ENDS) assert(Number.isFinite(where(b).y), `${who} is lost`); }
  console.log(`${who}: ${line.join('; ')}`);
}
