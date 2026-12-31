// node tests/fly.mjs : Lumo while you are him, without drawing: flying up and down, and walking on the floor.
// 1. Holding up rises to the ceiling and no further, letting go stays there, holding down stops just above the floor, down once more lands. From there up is a hop, and he flies off when it is pressed again in the air or held. He starts softly and glides on.
// 2. He walks up the stairs and down again with his paws on the floor, and can fly from the living room to the upper floor.
// 3. Flying and walking about at random never ends inside anything, above the roof or outside the forest.
import assert from 'node:assert/strict';
import { wholeWorld } from '../tools/world.mjs';
import { createPlayer } from '../src/player.js';
import { createFlight, TALL, HOVER, SKIM, PACE, BEAM } from '../src/lumo/fly.js';
import { outdoors, roofY } from '../src/layout.js';

const world = wholeWorld(), dt = 1 / 60, lumo = at => { const p = createPlayer(world); Object.assign(p, at); p.flight = createFlight(p, world); return p; };
const go = (p, s, rise = 0, x = 0, z = 0, run = false) => { for (let i = 0; i < s * 60; i++) { p.flight.rise = rise; p.update(dt, x, z, run); } return p.flight; };
{ const p = lumo({ x: 15, y: 0, z: 10.4 }), f = go(p, 0.5); assert(Math.abs(f.lift - HOVER) < 1e-6);
  go(p, 4, 1); const top = f.alt; assert(top + TALL < 2.81 && top > 1.9, `ceiling ${top}`); go(p, 2); assert(Math.abs(f.alt - top) < 0.02, 'does not stay'); assert.equal(p.y, 0);
  go(p, 0.5, -1); const mid = f.alt; go(p, 2); assert(mid - f.alt > 0.1 && mid - f.alt < 0.45 && !f.walking, 'does not stay half way');
  go(p, 4, -1); assert(!f.walking && Math.abs(f.lift - SKIM) < 0.02, `down stops at ${f.lift}`); go(p, 1); assert(!f.walking); { const low = f.lift; go(p, 1, 0, 0, -1); assert(!f.walking && Math.abs(f.lift - low) < 0.02 && p.speed > PACE.fly * 0.9, 'swims on just above the floor'); }
  go(p, 0.05, -1); go(p, 0.5); assert(f.walking && f.lift === 0, 'does not land'); go(p, 1, 0, 1, 0); assert(f.walking && p.speed > 0.4 && p.speed < 0.7, `walks at ${p.speed}`);
  { let most = 0, long = 0; go(p, 0.05, 1); while (!f.walking && long < 3) { go(p, dt); long += dt; most = Math.max(most, f.lift); } assert(most > 0.2 && most < 0.4 && long > 0.4 && long < 0.8, `a tap hops ${most.toFixed(2)} m high for ${long.toFixed(2)} s`); go(p, 1); assert(f.walking, 'a tap flies off'); }
  go(p, 0.05, 1); go(p, 0.15); go(p, 0.05, 1); go(p, 2); assert(!f.walking && Math.abs(f.lift - HOVER) < 0.05, `twice takes off to ${f.lift}`); go(p, 4, -1); go(p, 0.1); go(p, 0.05, -1); go(p, 0.5); assert(f.walking);
  go(p, 1.2, 1); go(p, 1); assert(!f.walking && f.lift > HOVER * 0.95, `held takes off to ${f.lift}`);
  f.lie(); go(p, 2); assert(f.lying && f.walking); go(p, 0.3, 0, 0, 1); assert(!f.lying); console.log(`rises to ${top.toFixed(2)} m under a ceiling of 2.80, lands, hops with a tap, takes off with two`); }
// Letting go: he glides on, further when he was fast, and stops.
for (const [run, least, most] of [[false, 0.55, 0.85], [true, 0.8, 1.3]]) { const p = lumo({ x: 9, y: 0, z: 15 }), f = go(p, 2, 0, 1, 0, run); assert(Math.abs(p.speed - (run ? PACE.dash : PACE.fly)) < 0.1); const x = p.x; go(p, 3); const far = p.x - x; assert(far > least && far < most && p.speed < 0.02, `glides ${far.toFixed(2)} m`); const q = lumo({ x: 9, y: 0, z: 15 }); go(q, 0.1, 0, 1, 0, run); assert(q.speed < (run ? PACE.dash : PACE.fly) * 0.4, 'starts with a jerk'); assert.equal(f.land, false); }
{ const p = lumo({ x: 11.4, y: 0, z: 5 }), f = go(p, 0.2); go(p, 2, -1); go(p, 0.1); go(p, 0.5, -1); let high = 0; const to = (x, z) => { let n = 0; while (Math.hypot(x - p.x, z - p.z) > 0.12 && n++ < 1500) { const d = Math.hypot(x - p.x, z - p.z); go(p, 1 / 60, 0, (x - p.x) / d, (z - p.z) / d); assert(f.walking && f.lift < 1e-6, `off the stairs at ${p.x}, ${f.alt}, ${p.z}`); high = Math.max(high, f.alt); } assert(n < 1500, `stuck at ${[p.x, f.alt, p.z].map(v => v.toFixed(2))}`); };
  to(11.4, 1.7); assert(high > 1.3, `only ${high}`); to(9.9, 1.6); to(7.6, 1.6); assert(Math.abs(f.alt - 3) < 0.03, `upstairs ${f.alt}`); to(9.9, 1.6); to(11.4, 1.7); to(11.4, 5); assert(Math.abs(f.alt) < 0.03); console.log('walks up the stairs and down again'); }
for (const seed of process.argv[2] ? [+process.argv[2]] : [1, 2, 3, 4, 5, 6]) { let n = seed; const rnd = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296), [x0, z0, x1, z1] = outdoors.bounds; let land = 0, high = 0, up = 0, things = 0, out = 0;
  for (let k = 0; k < 40; k++) { const s = createPlayer(world); do { Object.assign(s, { x: rnd() * 18, z: rnd() * 17, y: rnd() < 0.5 ? 0 : 3 }); s.y = s.floorAt(s.x, s.z, s.y); } while (s.blocked(s.x, s.z, s.y) || s.y > 0.1 && s.y < 2.9); const p = lumo({ x: s.x, y: s.y, z: s.z }), f = p.flight; let a = 0, rise = 0, was = false, last = f.alt;
    for (let i = 0; i < 2400; i++) { if (i % 45 === 0) a = rnd() * 6.283; if (rnd() < 0.02) rise = [1, -1, -1, 0][Math.floor(rnd() * 4)]; if (rnd() < 0.002) f.lie(); const still = rnd() < 0.1, t = rnd() < 0.05 ? 0.1 : dt; f.rise = rise; p.update(t, still ? 0 : Math.sin(a), still ? 0 : Math.cos(a), rnd() < 0.6);
      const at = `at ${p.x.toFixed(2)}, ${f.alt.toFixed(2)}, ${p.z.toFixed(2)} with seed ${seed}`, b = f.touches().filter(b => b.kind !== 'step').find(b => b.y1 > f.alt + (f.lift < 0.36 && b.kind === 'slab' ? 0.38 : f.lift < 0.36 && b.kind === 'wall' ? 0.08 : 0.02) && (b.kind === 'slab' ? b.y0 + BEAM : b.y0) < f.alt + TALL - 0.02); assert(!b, `inside ${b?.k ?? b?.kind} ${at}`);
      assert(f.alt >= p.y - 1e-6 && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1, 'out of the world ' + at); if (p.x > 0 && p.x < 18 && p.z > 0 && p.z < 12) assert(f.alt + TALL < roofY(p.x) - 0.2, 'through the roof ' + at); else { out++; assert(f.alt < 3.6, 'too high outdoors ' + at); }
      assert(Math.abs(f.alt - last) < 0.55, `jumped ${(f.alt - last).toFixed(2)} ` + at); last = f.alt; if (f.walking && !was) { land++; if (f.lift > 0.3) things++; } was = f.walking; high = Math.max(high, f.alt); if (p.y > 2.9) up++; } }
  assert(land > 40); console.log(`random ${seed}: landed ${land} times, ${things} on furniture, up to ${high.toFixed(1)} m, never inside anything`); }
