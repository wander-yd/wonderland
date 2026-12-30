// node tests/sitting.mjs : sitting down and getting up, as recorded from real people (src/people/sitting.js), for whoever has it: from every side, on chairs of every height, and with a change of mind halfway. Nothing jolts, no foot slides, the feet stay on the floor and beside each other,
// and it ends in the very pose they sit or stand in otherwise. In every seat of every room: whoever gets up stands in front of it where there is room, never inside something.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { PEOPLE } = await import('../src/people/all.js'), V = () => new THREE.Vector3(), DT = 1 / 60, D = Math.PI / 180, WATCH = ['hips', 'head', 'handL', 'handR', 'toeL', 'toeR'];
const JOLT = 160, SLIDE = 0.12, APART = 0.055, SINK = 0.03;                      // metres a second squared; metres one foot slides in all; metres between the toes; metres into the floor
let tried = 0, worst = 0, slid = 0, close = 1, slow = 0, quick = 9;
for (const who of PEOPLE) {
  const her = await who.make(() => 0, 0), { motion } = her; if (!motion?.clip) continue; const { bones } = motion.rig, now = n => V().setFromMatrixPosition(bones[n].matrixWorld), all = () => Object.fromEntries(WATCH.map(n => [n, now(n)]));
  const step = () => { her.update(DT); her.group.updateMatrixWorld(true); };
  her.place(0, 0, 0, 0); for (let i = 0; i < 30; i++) step(); const sole = Math.min(now('toeL').y, now('toeR').y);
  for (const h of [0.4, 0.45, 0.52]) for (const deg of [0, 45, -45, 90, -90, 150, 180]) for (const mind of deg === 0 || deg === 90 ? [0, 0.3, 0.7] : [0]) {
    const title = `${who.id}, seat ${h}, ${deg} degrees round${mind ? `, changes their mind at ${mind}` : ''}`, x = Math.sin(deg * D) * 0.22, seat = { x: 0, y: 0, z: 0, facing: 0, h, back: 0.4, wide: 0.55, deep: 0.5, front: 0.22, pose: 'sit', step: 0.5 }; let was = null, before = null; const gone = { L: 0, R: 0 };
    const watch = (what, on) => { step(); const p = all(); if (was && before) for (const n of WATCH) { const j = p[n].clone().sub(was[n]).sub(was[n].clone().sub(before[n])).length() * 3600; worst = Math.max(worst, j); assert(j < JOLT, `${title}, ${what}: ${n} jolts, ${j.toFixed(0)} m/s² at share ${her.share.toFixed(2)}`); }
      if (was) for (const s of 'LR') { const n = 'toe' + s, d = Math.hypot(p[n].x - was[n].x, p[n].z - was[n].z); if (p[n].y < sole + 0.006 && d > 0.0006) gone[s] += d; assert(p[n].y > sole - SINK, `${title}, ${what}: ${n} is ${((sole - p[n].y) * 100).toFixed(1)} cm in the floor`); }
      if (on) { const d = p.toeL.distanceTo(p.toeR); close = Math.min(close, d); assert(d > APART, `${title}, ${what}: the feet are ${(d * 100).toFixed(1)} cm apart`); } before = was; was = p; };
    her.place(x, 0, 0.5, deg * D); for (let i = 0; i < 40; i++) step(); her.sit(seat); let t = 0; while (her.share < (mind || 1)) { watch('down', true); assert((t += DT) < 5, `${title}: never sits`); } if (!mind) { slow = Math.max(slow, t); quick = Math.min(quick, t); }
    if (mind) { her.stand(); for (let i = 0; i < 12; i++) watch('up', false); her.again(); t = 0; while (her.share < 1) { watch('down again', false); assert((t += DT) < 6, `${title}: never sits`); } }
    for (const s of 'LR') { slid = Math.max(slid, mind ? 0 : gone[s]); assert(mind || gone[s] < SLIDE, `${title}: foot ${s} slides ${(gone[s] * 100).toFixed(0)} cm on the way down`); gone[s] = 0; }
    for (let i = 0; i < 20; i++) watch('sits', false); assert(!motion.clip.running, `${title}: goes on after sitting down`);
    her.stand({ x: 0, y: 0, z: 0.42, facing: 0 }); t = 0; while (her.seated) { watch('up', false); assert((t += DT) < 5, `${title}: never gets up`); } for (let i = 0; i < 30; i++) watch('stands', false); for (const s of 'LR') { slid = Math.max(slid, gone[s]); assert(gone[s] < SLIDE, `${title}: foot ${s} slides ${(gone[s] * 100).toFixed(0)} cm on the way up`); } tried++;
  }
}
assert(tried, 'nobody has recorded ways of sitting down');
console.log(`sitting: ${tried} times down and up, in ${quick.toFixed(1)} to ${slow.toFixed(1)} s, strongest jolt ${worst.toFixed(0)} m/s², a foot slides ${(slid * 100).toFixed(0)} cm at most, the feet stay ${(close * 100).toFixed(0)} cm apart`);

// A gown down to the floor stays a gown, also while she turns round: its cloth goes by the way she faces, not by where she is going.
{ const lotus = PEOPLE.find(p => p.id === 'lotus'), her = await lotus.make(() => 0, 0, { outfit: 'gown' }), { bones } = her.motion.rig, cloth = Object.values(bones).filter(b => /^skirt/.test(b.name)), top = () => { her.group.updateMatrixWorld(true); const hips = V().setFromMatrixPosition(bones.hips.matrixWorld).y; return Math.max(...cloth.map(b => V().setFromMatrixPosition(b.matrixWorld).y - hips)); }; assert(cloth.length, 'the gown has no cloth');
  let high = -9; for (const deg of [0, 90, 150, 180]) { her.place(0.1, 0, 0.55, deg * D); for (let i = 0; i < 40; i++) her.update(DT); her.sit({ x: 0, y: 0, z: 0, facing: 0, h: 0.45, back: 0.4, wide: 0.55, deep: 0.5, front: 0.22, pose: 'sit' }); while (her.share < 1) { her.update(DT); high = Math.max(high, top()); } her.stand(); while (her.seated) { her.update(DT); high = Math.max(high, top()); } }
  assert(high < 0.25, `the gown flies ${(high * 100).toFixed(0)} cm over her hips`); console.log(`her gown stays below ${(high * 100).toFixed(0)} cm over her hips`); }

// In the house: whoever gets up has a free place to stand, and faces the way they sat.
{ const { wholeWorld } = await import('../tools/world.mjs'), { createPlayer } = await import('../src/player.js'), { createRest } = await import('../src/rest.js'), { createCamera } = await import('../src/camera.js'), { seats, FLOOR_Y } = await import('../src/layout.js'), looks = await Promise.all(['room/study', 'daisy/boxbed', 'meta/halo', 'game/billiards', 'bedroom/maps'].map(f => import(`../src/${f}.js`)));
  const world = wholeWorld(looks), player = createPlayer(world), rest = createRest(world, player, createCamera(new THREE.PerspectiveCamera(60, 1, 0.1, 60), world)), { upstairs } = await import('../src/room/shapes-of.js'); rest.lasts = () => 2; let n = 0, ahead = 0;
  for (const s of [...seats, ...looks.flatMap(l => upstairs(l.seats))]) if (s.pose === 'sit' && s.h >= 0.35 && !s.along) for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, x = s.at[0] + Math.sin(a) * 0.75, z = s.at[1] + Math.cos(a) * 0.75, y = player.floorAt(x, z, FLOOR_Y[s.f] + 0.05); if (Math.abs(y - FLOOR_Y[s.f]) > 0.1 || player.blocked(x, z, y)) continue; Object.assign(player, { x, y, z, facing: a + Math.PI });
    assert(rest.sit(s)); for (let t = 0; t < 2.1; t += DT) rest.update(DT, false); assert.equal(rest.share, 1); rest.stand(); let was = [player.x, player.z]; while (rest.seat) { rest.update(DT, false); assert(Math.hypot(player.x - was[0], player.z - was[1]) < 0.05, `${s.zh}: leaps on the way up`); was = [player.x, player.z]; }
    n++; assert(!player.blocked(player.x, player.z, player.y), `${s.zh} at ${s.at}: ends inside something`); assert(Math.cos(player.facing - s.facing) > 0.99, `${s.zh}: turns round while getting up`); if ((player.x - s.at[0]) * Math.sin(s.facing) + (player.z - s.at[1]) * Math.cos(s.facing) > 0.3) ahead++;
  }
  assert(n > 40, 'hardly a seat was tried'); console.log(`in the house: up from a seat ${n} times, ${ahead} of them to the place in front of it`); }
