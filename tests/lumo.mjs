// node tests/lumo.mjs : lets Lumo live for hours beside someone who walks, stands, sits and leaves, and checks that he
// never enters a wall or a thing, never jumps, does not stay in front of your eyes, and does all he should.
import assert from 'node:assert/strict';
import { wholeWorld } from '../tools/world.mjs';
import { seats, FLOOR_Y } from '../src/layout.js';
import { createPlayer } from '../src/player.js';
import { outsideOf, eyeOf } from '../src/rest.js';
import { clearShare } from '../src/camera.js';
import { createMind, SPOTS, MID } from '../src/lumo/mind.js';
import { TIGHT } from '../src/lumo/air.js';

const world = wholeWorld(), rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
for (const s of SPOTS) {                          // each place itself: room around him, apart from what he lies on
  const y = s.at[1] + (s.land ? MID : 0), air = createMind(world).air, g = air.gap(s.at[0], y + (s.land ? 0.1 : 0), s.at[2], b => s.land && b.y1 <= s.at[1] + 0.03);
  assert(g > 0.24, `${s.id} has only ${g.toFixed(2)} m`); assert(air.free(s.at[0], y + (s.land ? 0.62 : 0), s.at[2]), `${s.id}: no way in`);
}
const did = {}, went = {}; let hidden = 0, longest = 0, time = 0, tight = 9, waits = 0, slowest = 0;
for (let life = 0; life < 6; life++) {
  const random = rng(20261225 + life * 77), mind = createMind(world, { random }), { me, air } = mind, p = createPlayer(world), dt = 1 / 30;
  let plan = 0, seat = null, dx = 0, dz = 0, stuck = 0, yaw = 0, pitch = 0.18, own = false, blocked = 0, moved = 0, last = { ...me };
  for (let i = 0; i < 30 * 60 * 25; i++) {
    if ((plan -= dt) < 0) {
      if (seat) { seat = null; Object.assign(p, { x: 10.7, z: 10.2, y: 0 }); }
      const r = random(); plan = 3 + random() * 9; dx = dz = 0; own = random() < 0.3;
      if (r < 0.35) { seat = seats.filter(s => s.f === 0)[Math.floor(random() * 10)]; plan = 40; p.x = seat.at[0]; p.z = seat.at[1]; p.facing = seat.facing; if (!own) ({ yaw, pitch } = outsideOf(world, seat, 3.4, yaw)); }
      else if (r < 0.8) { const a = random() * 6.28; dx = Math.sin(a); dz = Math.cos(a); }
    }
    if (!seat) { p.update(dt, dx, dz, false); if (p.speed < 0.3 && (dx || dz)) { const a = random() * 6.28; dx = Math.sin(a); dz = Math.cos(a); } yaw = p.facing + Math.PI; pitch = 0.18; }
    const head = seat ? (own ? eyeOf(seat) : [p.x, seat.h + 0.48, p.z]) : [p.x, p.y + 1.5, p.z], back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]; if (seat && own) { const l = seat.look.map((v, k) => head[k] - v), n = Math.hypot(...l); for (let k = 0; k < 3; k++) back[k] = l[k] / n; }
    const far = own ? 0 : 3.4 * clearShare(world, head, head.map((v, k) => v + back[k] * 3.4)), at = head.map((v, k) => v + back[k] * far);
    const t0 = performance.now(); mind.update(dt, { x: p.x, y: p.y, z: p.z, facing: p.facing, speed: seat ? 0 : p.speed, seated: !!seat }, { at, way: back.map(v => -v), own }); slowest = Math.max(slowest, performance.now() - t0); time += dt;
    did[me.doing] = (did[me.doing] ?? 0) + dt; if (me.where !== last.where) went[me.where] = (went[me.where] ?? 0) + 1;
    assert([me.x, me.y, me.z, me.facing].every(Number.isFinite), 'lost');
    const step = Math.hypot(me.x - last.x, me.y - last.y, me.z - last.z); assert(step < 0.12, `jumped ${step.toFixed(2)} m while ${me.doing}`);
    if (me.down === 0) { const g = air.gap(me.x, me.y, me.z); tight = Math.min(tight, g); assert(g > TIGHT - 0.06, `${g.toFixed(2)} m from something at ${[me.x, me.y, me.z].map(v => v.toFixed(2))} while ${me.doing}`); }
    if (me.doing === 'stroll' && me.down === 1) { const b = world.solids.find(b => me.x > b.x0 - 0.2 && me.x < b.x1 + 0.2 && me.z > b.z0 - 0.2 && me.z < b.z1 + 0.2 && b.y0 < 0.4 && b.y1 > 0.06); assert(!b, `walks into ${b?.k ?? b?.kind}`); }
    // in front of your eyes while you sit or stand still
    const bad = me.down === 0 && p.speed < 0.1 && mind.inTheWay([me.x, me.y, me.z]); blocked = bad ? blocked + dt : 0; if (bad) hidden += dt; longest = Math.max(longest, blocked);
    last = { ...me };
  }
}
const share = Object.fromEntries(Object.entries(did).map(([k, v]) => [k, Math.round(v / time * 100) + '%']));
for (const k of ['stroll', 'hover', 'sit', 'lie', 'sleep', 'visit', 'along', 'travel']) assert(did[k] > 20, `he never does ${k}`);
for (const s of SPOTS) assert(went[s.id], `he never goes to ${s.id}`);
console.log(`Lumo lived ${Math.round(time / 60)} minutes:`, JSON.stringify(share), JSON.stringify(went));
console.log(`closest to anything ${tight.toFixed(2)} m, in front of your eyes ${(hidden / time * 100).toFixed(2)}% of the time, ${longest.toFixed(1)} s at most, slowest thought ${slowest.toFixed(0)} ms`);
assert(longest < 3, 'he stays in front of your eyes');

// Beside somebody who stays in one place he flies somewhere and rests there. He doesn't go to and fro past them for minutes, unable to settle.
{
  let most = 0, at = null; for (let life = 0; life < 6; life++) {
    const random = rng(991 + life * 77), mind = createMind(world, { random }), { me } = mind, dt = 1 / 30; let p = null, left = 0, busy = 0;
    for (let i = 0; i < 30 * 60 * 25; i++) {
      if ((left -= dt) < 0) { const [x, z, seated] = [[10.2, 10.4], [9.3, 7.7, 1], [7, 5.5], [14.3, 9.6], [4, 10.5], [11.5, 8]][Math.floor(random() * 6)]; left = 60 + random() * 120; busy = 0; p = { x, y: 0, z, facing: random() * 6.28, speed: 0, seated: !!seated }; }
      const yaw = p.facing + Math.PI; mind.update(dt, p, { at: [p.x + Math.sin(yaw) * 3, p.y + 2, p.z + Math.cos(yaw) * 3], way: [-Math.sin(yaw), -0.18, -Math.cos(yaw)], own: false });
      busy = ['sit', 'lie', 'sleep', 'hover', 'stroll'].includes(me.doing) && me.speed < 0.05 || me.doing === 'visit' && me.curious || me.doing === 'stroll' ? 0 : busy + dt; if (busy > most) { most = busy; at = [p.x, p.z]; }
    }
  }
  console.log(`beside somebody who stays: ${most.toFixed(0)} s without a rest at most`); assert(most < 60, `he flies about for ${most.toFixed(0)} s without a rest near ${at}`);
}

// Wherever you stand still downstairs, whichever way you look: in ten minutes he never spends most of the time flying to and fro, and never hangs in the air for good.
{
  const you0 = createPlayer(world); let n = 0; const bad = [];
  for (let x = 5.8; x < 17.5; x += 0.9) for (let z = 3.6; z < 11.6; z += 0.9) for (const f of [0, 1.57, 3.14, -1.57]) {
    if (you0.blocked(x, z, 0)) continue; n++; const mind = createMind(world, { random: rng(n * 13 + 5) }), { me } = mind, head = [x, 1.5, z], yaw = f + Math.PI, back = [Math.sin(yaw) * Math.cos(0.18), Math.sin(0.18), Math.cos(yaw) * Math.cos(0.18)], far = 3.4 * clearShare(world, head, head.map((v, k) => v + back[k] * 3.4)), cam = { at: head.map((v, k) => v + back[k] * far), way: back.map(v => -v), own: false };
    let busy = 0; const you = { x, y: 0, z, facing: f, speed: 0, seated: false }; for (let t = 0; t < 600; t += 1 / 20) { mind.update(1 / 20, you, cam); if (me.doing === 'travel' || me.doing === 'dodge') busy += 1 / 20; } if (busy > 420) bad.push(`${x.toFixed(1)} ${z.toFixed(1)} ${f}: ${Math.round(busy)} s, at the end at ${[me.x, me.y, me.z].map(v => v.toFixed(2))}`);
  }
  console.log(`you stand in ${n} places and ways: he settles down everywhere`); assert(n > 200); assert.deepEqual(bad, [], 'he cannot settle down');
}

// Someone who strolls round the sofas, with the camera behind: Lumo should come along, near but not underfoot.
{
  const mind = createMind(world, { random: rng(5) }), { me } = mind, p = createPlayer(world), dt = 1 / 60, round = [[6, 5], [11, 4.8], [12.4, 4.8], [12.4, 10.6], [7.4, 10.5], [6, 9.4]]; Object.assign(p, { x: 6, z: 9, y: 0 });
  let n = 0, near = 0, sum = 0, along = 0, bad = 0, close = 9, yaw = 0, run = 0, most = 0; me.doing = 'hover'; mind.start('along');
  for (let i = 0; i < 60 * 18; i++) {
    const [x, z] = round[n]; if (Math.hypot(x - p.x, z - p.z) < 0.4) n = (n + 1) % round.length; const d = Math.hypot(x - p.x, z - p.z) || 1; p.update(dt, (x - p.x) / d, (z - p.z) / d, false);
    yaw += Math.atan2(Math.sin(p.facing + Math.PI - yaw), Math.cos(p.facing + Math.PI - yaw)) * dt * 2; const head = [p.x, p.y + 1.5, p.z], back = [Math.sin(yaw) * 0.98, 0.18, Math.cos(yaw) * 0.98], far = 3.4 * clearShare(world, head, head.map((v, k) => v + back[k] * 3.4));
    mind.update(dt, { x: p.x, y: p.y, z: p.z, facing: p.facing, speed: p.speed, seated: false }, { at: head.map((v, k) => v + back[k] * far), way: back.map(v => -v), own: false });
    const l = Math.hypot(me.x - p.x, me.z - p.z); if (i > 240) { sum++; if (l < 2.2) near++; if (me.doing === 'along') along++; if (mind.inTheWay([me.x, me.y, me.z])) { bad++; run += dt; } else run = 0; most = Math.max(most, run); close = Math.min(close, l); }
  }
  console.log(`on a stroll: near ${Math.round(near / sum * 100)}%, along ${Math.round(along / sum * 100)}%, in the picture's middle ${Math.round(bad / sum * 100)}%, ${most.toFixed(1)} s at most, closest ${close.toFixed(2)} m`);
  assert(near / sum > 0.7, 'he does not keep up'); assert(bad / sum < 0.2 && most < 1.6 && close > 0.45, 'he is in the way on a stroll');
}
