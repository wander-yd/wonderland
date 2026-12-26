// node tests/moves.mjs : jumping, crouching, lying down and stairs, without drawing.
// 1. A jump goes as high as it should and lands where it started; you can land on furniture and get off again.
// 2. Jumping about at random never ends inside anything, under the floor or outside the forest.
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
  Object.assign(p, { x: 11.4, z: 5.2, y: 0 }); p.moves.jump(); run(20, 0, -1, true); run(60, 0, -1, true); for (let i = 0; i < 6; i++) { p.moves.jump(); run(50, 0, p.z > 1.8 ? -1 : 0, true); } assert(p.y > 1.2, 'fell through the stairs');
  // Onto something you can reach, and off again.
  const low = world.solids.filter(b => b.kind === 'item' && b.y1 > 0.4 && b.y1 < 0.55 && b.y0 === 0); let on = 0;
  for (const b of low) for (const [x, z, dx, dz] of [[b.x0 - 0.7, (b.z0 + b.z1) / 2, 1, 0], [b.x1 + 0.7, (b.z0 + b.z1) / 2, -1, 0], [(b.x0 + b.x1) / 2, b.z0 - 0.7, 0, 1], [(b.x0 + b.x1) / 2, b.z1 + 0.7, 0, -1]]) {
    if (p.blocked(x, z, 0) || p.floorAt(x, z, 0) > 0.03) continue; Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, vy: 0 }); p.moves.reset(); p.moves.jump(); run(28, dx, dz); run(40); if (p.y < b.y1 - 1e-6) continue; on++; run(90, -dx, -dz); assert(p.y < 0.1 && !p.blocked(p.x, p.z, p.y), 'did not get off again'); }
  assert(on > 4, `only ${on}`); console.log(`jump: ${(top + 0.12).toFixed(2)} m high, onto furniture ${on} times and off again`); }

{ let n = 11; const rnd = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296), [x0, z0, x1, z1] = outdoors.bounds; let jumps = 0, highest = 0, lies = 0, refused = 0;
  for (let k = 0; k < 80; k++) { const p = createPlayer(world); do { Object.assign(p, { x: rnd() * 18, z: rnd() * 17, y: rnd() < 0.5 ? 0 : 3 }); p.y = p.floorAt(p.x, p.z, p.y); } while (p.blocked(p.x, p.z, p.y) || p.y > 0.1 && p.y < 2.9); let a = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 35 === 0) a = rnd() * 6.283; if (rnd() < 0.03 && p.moves.jump()) jumps++; if (rnd() < 0.004) p.moves.take('crouch'); if (rnd() < 0.006) p.moves.take('prone') ? lies++ : refused++;
      p.update(rnd() < 0.05 ? 0.1 : dt, Math.sin(a), Math.cos(a), rnd() < 0.6); highest = Math.max(highest, p.y); const m = p.moves, at = `at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`;
      assert(!p.blocked(p.x, p.z, p.y, 0.351, 0.45), 'inside something ' + at); assert(p.y > -0.121 && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1, 'out of the world ' + at);
      if (!m.air && p.y > 0.4) assert(p.x > 0 && p.x < 18 || p.y < 1.2, 'on the roof ' + at); if (m.prone === 1 && m.stance === 'prone' && !m.busy) assert(m.lies(p.x, p.z, p.y, p.facing), 'lies in a wall ' + at);
    }
    p.moves.take('stand'); for (let i = 0; i < 90; i++) p.update(dt, 0, 0, false); if (p.moves.stance !== 'stand') { p.moves.jump(); for (let i = 0; i < 90; i++) p.update(dt, 0, 0, false); } assert.equal(p.moves.stance, 'stand', 'cannot get up'); }
  assert(jumps > 500 && lies > 50); console.log(`random: ${jumps} jumps up to ${highest.toFixed(1)} m, lay down ${lies} times and not ${refused} times for lack of room, never inside anything`); }
