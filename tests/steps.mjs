// node tests/steps.mjs : setting off, stopping, turning on the spot and standing. Setting off is a step and not a lunge: the hips stay about as high as they are later in the same walk.
// Stopping takes a step or two and turning a few, no leg goes through the other, no knee snaps, and whoever only stands puts their weight on one leg and then on the other.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
import { PEOPLE } from '../tools/contact.mjs';
const { createPlayer } = await import('../src/player.js'), ground = Object.assign(() => 0, { wall: () => false }), DT = 1 / 60, v = new THREE.Vector3(), floor = { surfaces: [{ x0: -50, z0: -50, x1: 50, z1: 50, y: 0 }], ramps: [], solids: [] };
// 可以改：起步時身體最多可以比平常走路低幾公尺。
const DEEP = 0.05;
// 可以改：停下後最多幾秒要站定（DONE），原地轉身時兩腳最少離多遠（APART，公尺），膝蓋在一格畫面裏最多彎幾度（SNAP），臀部一格最多突然上下幾公尺（HOP）。
const DONE = 1.1, APART = 0.04, SNAP = { stops: 20, turns: 15 }, HOP = { stops: 0.013, turns: 0.004 };
let n = 0, worst = 0;
for (const p of PEOPLE) {
  const her = await p.make(ground, 0, { outfit: p.outfit }), { bones, group } = her.motion.rig, hips = () => { group.updateMatrixWorld(true); return bones.hips.getWorldPosition(v).y; };
  // How they set off: metres a second, and whether that comes little by little, as with those who walk on their own (src/life/life.js).
  for (const [name, pace, gently, run] of [['calm', 1.2, true], ['at a normal pace', 1.9, false], ['running', 4.2, false, true]]) for (const way of [0, 45, 90, 180]) {
    const b = createPlayer(floor, { x: 0, y: 0, z: 0 }), a = way * Math.PI / 180, low = [9, 9]; let was = null, slid = 0; her.place(0, 0, 0, 0); for (let i = 0; i < 60; i++) her.update(DT);
    for (let t = 0; t < 4; t += DT) {
      b.update(DT, Math.sin(a), Math.cos(a), !!run, pace * (gently ? 0.35 + 0.65 * Math.min(1, t * 2) : 1)); const { x, y, z, facing, vx, vz, wx, wz } = b; Object.assign(her.body, { x, y, z, facing, vx, vz, wx, wz }); her.update(DT);
      const i = t < 1.4 ? 0 : t > 2.5 ? 1 : -1; if (i >= 0) low[i] = Math.min(low[i], hips());
    }
    const deep = low[1] - low[0]; worst = Math.max(worst, deep); n++; assert(deep < DEEP, `${p.id}, ${name}, ${way}° aside: sinks ${(deep * 100).toFixed(1)} cm deeper at the first steps than later`);
  }
}
console.log(`steps: ${n} times somebody sets off, at most ${(worst * 100).toFixed(1)} cm lower than later in the same walk`);

{
  const { turn, spin, D } = await import('../src/maths.js'), DT = 1 / 30, SIDES = ['L', 'R'], at = (bones, b) => new THREE.Vector3().setFromMatrixPosition(bones[b].matrixWorld), said = [];
  for (const p of PEOPLE) {
    const her = await p.make(ground, 0, { outfit: p.outfit }), m = her.motion, { bones, group } = m.rig, top = { steps: 0, done: 0, apart: 9, stops: 0, turns: 0, hop: 0 };
    // Walks and stops at any moment of a stride, or turns where they stand.
    for (const { stop, to } of [...[1.5, 1.6, 1.7, 1.8, 1.9, 2].map(stop => ({ stop, to: 0 })), ...[60, -60, 90, -90, 135, 180].map(to => ({ stop: 0, to }))]) {
      const b = createPlayer(floor, { x: 0, y: 0, z: 0 }), kind = stop ? 'stops' : 'turns', said = `${p.id}, ${stop ? `stopping after ${stop} s` : `turning ${to}° on the spot`}`; let spun = 0, was = null, steps = 0, done = 0; her.place(0, 0, 0, 0); for (let i = 0; i < 20; i++) her.update(DT);
      for (let i = 0; i < (stop + 2.6) / DT; i++) {
        const t = i * DT, go = t < stop, up = SIDES.map(s => m.feet[s].air); b.update(DT, 0, go ? 1 : 0, false, 1.25); if (!go && to) { spun = spin(turn(to * D - b.facing), spun, DT, [5, 2.6, 10]); b.facing += spun * DT; }
        const { x, y, z, facing, vx, vz, wx, wz } = b; Object.assign(her.body, { x, y, z, facing, vx, vz, wx, wz }); her.update(DT); group.updateMatrixWorld(true); const now = { hip: at(bones, 'hips').y, knee: SIDES.map(s => at(bones, 'lowerLeg' + s).sub(at(bones, 'upperLeg' + s)).angleTo(at(bones, 'foot' + s).sub(at(bones, 'lowerLeg' + s))) / D) };
        if (t > stop + 0.1) {
          SIDES.forEach((s, j) => { if (m.feet[s].air) { done = t - stop; if (!up[j]) steps++; } const bend = Math.abs(now.knee[j] - was.knee[j]); top[kind] = Math.max(top[kind], bend); assert(bend < SNAP[kind], `${said}: a knee snaps ${bend.toFixed(0)}° from one picture to the next`); });
          const hop = Math.abs(now.hip - 2 * was.hip + was.last); top.hop = Math.max(top.hop, hop); assert(hop < HOP[kind], `${said}: the hips hop ${(hop * 1000).toFixed(0)} mm`);
          if (!stop) { const l = at(bones, 'footL').sub(at(bones, 'footR')), apart = l.x * Math.cos(facing) - l.z * Math.sin(facing); top.apart = Math.min(top.apart, apart); assert(apart > APART, `${said}: the feet are ${(apart * 100).toFixed(0)} cm apart`); }
        }
        now.last = was?.hip; was = now;
      }
      assert(steps <= (stop ? 2 : 4), `${said}: ${steps} steps`); if (stop) { top.done = Math.max(top.done, done); assert(done < DONE, `${said}: stands still only after ${done.toFixed(1)} s`); } n++;
    }
    // Only standing, for a while.
    if (m.manner.rest) { const calm = await p.make(ground, 1, { outfit: p.outfit }), hips = []; calm.place(0, 0, 0, 0); for (let t = 0; t < 24; t += DT) { calm.update(DT); calm.motion.rig.group.updateMatrixWorld(true); hips.push(at(calm.motion.rig.bones, 'hips').x); } const far = Math.max(...hips) - Math.min(...hips); assert(far > 0.02, `${p.id} stands like a statue: the hips move ${(far * 100).toFixed(1)} cm in 24 s`); }
    said.push(`${p.id} stands after ${top.done.toFixed(1)} s, feet at least ${(top.apart * 100).toFixed(0)} cm apart, knees at most ${top.stops.toFixed(0)}° and ${top.turns.toFixed(0)}° a picture`);
  }
  console.log(`stopping and turning: ${said.join('; ')}`);
}
