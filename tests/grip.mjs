// node tests/grip.mjs : fingers close round what is held until they touch it, for everybody, and open again exactly as they were modelled. A hand that is held closes a little.
// How deep a hand is in a thing is measured on the real skin by tools/contact.mjs (hold).
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
import { PEOPLE } from '../tools/contact.mjs';
const { actsOf } = await import('../src/life/acts.js'), { FAR } = await import('../src/life/grip.js'), { fingersOf } = await import('../src/live/fingers.js'), ground = Object.assign(() => 0, { wall: () => false });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NEAR = 0.008;      // metres from the skin: hands and thing keep moving a little
let n = 0, spent = 0, plain = 0;
for (const p of PEOPLE) {
  const her = await p.make(ground, 0, { outfit: p.outfit }), m = her.motion, a = actsOf(m), { group } = m.rig, run = s => { for (let i = 0; i < s * 60; i++) her.update(1 / 60); };
  assert(m.rig.hand, `${p.id} has no measured hand: field hand in measures.js`); while (!fingersOf(m)) await new Promise(r => setTimeout(r, 5));
  const f = fingersOf(m), open = s => f.sides[s].list.every(b => Math.abs(b.quaternion.w) > 1 - 1e-9), prop = () => group.children.find(o => o.isGroup && o.visible && o.children.length && !o.isBone && !o.isSkinnedMesh);
  // The fingers of one hand that touch the thing: seen from their bones and how thick they are.
  const touching = (s, far, g) => { group.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert(), { list, tips, joints, thick } = f.sides[s]; return [0, 1, 2, 3, 4].filter(k => [0, 1, 2].some(i => { const b = list[k * 3 + i], end = i < 2 ? list[k * 3 + i + 1].position : tips[k].clone().sub(joints[k * 3 + 2]); return [0.3, 0.6, 0.9].some(t => { const q = end.clone().multiplyScalar(t).applyMatrix4(b.matrixWorld).applyMatrix4(back); return far(q.x, q.y, q.z) * m.size < thick[k * 3 + i] + NEAR; }); })); };
  her.place(0, 0, 0, 0); run(1); for (const s of 'LR') assert(open(s), `${p.id}: the ${s} hand is not as it was modelled while it holds nothing`);
  let t = performance.now(); run(4); plain += performance.now() - t;
  for (const [act, name, hands] of [['read', 'book', 'LR'], ['play', 'pad', 'LR'], ['drink', 'cup', 'R']]) {
    a.play(act, { long: Infinity }); run(2); t = performance.now(); if (act === 'play') { run(4); spent += performance.now() - t; } const g = prop(); assert(g, `${p.id} holds nothing during ${act}`);
    for (let i = 0; i < 4; i++, run(0.7)) for (const s of hands) { const on = touching(s, FAR[name], g); n++; assert(on.includes(0) && on.length >= 3, `${p.id}, ${act}: of the ${s} hand only these fingers touch the ${name}, thumb first: ${on}`); }
    a.stop(); run(2.5); for (const s of 'LR') assert(open(s), `${p.id}: the ${s} hand stays bent after ${act}`);
  }
  // A log for the fire lies on the open hand.
  { const u = m.rig.bones.upperArmR.getWorldPosition(V()), arm = m.arms.R.u.length() + m.arms.R.l.length(), to = u.add(V(0, -0.55 * arm, 0.55 * arm)); a.play('reach', { long: Infinity, with: () => ({ side: 'R', to, bend: 8, look: 10, holds: 'log' }) }); run(2); const on = touching('R', FAR.log, prop()); n++; assert(on.length >= 3, `${p.id}: only these fingers touch the log: ${on}`); a.stop(); run(2.5); assert(open('R')); }
  // The pencil: thumb and index finger meet on it, and its point stays on the sheet.
  const c = m.rig.bones.upperArmR.getWorldPosition(V()), arm = m.arms.R.u.length() + m.arms.R.l.length(), sheet = [c.x + 0.25 * arm, c.y - 0.72 * arm, c.z + 0.72 * arm]; a.play('draw', { long: Infinity, on: sheet }); run(2.5); let off = 0;
  for (let i = 0; i < 20; i++) { run(0.12); group.updateMatrixWorld(true); const q = V(0, -0.039, 0).applyMatrix4(prop().matrixWorld); off = Math.max(off, Math.abs(q.y - sheet[1])); } n++;
  assert(off < 0.012, `${p.id}: the point of the pencil is ${(off * 100).toFixed(1)} cm off the sheet`); { const g = prop(), pencil = (x, y, z) => Math.hypot(x, z) - 0.004; assert(touching('R', pencil, g).includes(0) && touching('R', pencil, g).includes(1), `${p.id}: thumb and index finger do not meet on the pencil`); } a.stop(); run(2.5); assert(open('R'));
  // Somebody holds the left hand while the right one has the cup.
  const to = m.rig.bones.upperArmL.getWorldPosition(V()).add(V(0.2, -0.35, 0.1)); a.link = { L: { on: 'world', to, elbow: [0.3, -0.15, -1], twist: 0, wrist: [0, 0, 0] } }; a.play('drink', { long: Infinity }); run(2);
  assert(!open('L'), `${p.id}: the hand that is held stays flat`); assert(touching('R', FAR.cup, prop()).length >= 3, `${p.id}: the free hand does not hold the cup`); n += 2; a.link = null; a.stop(); run(2.5); assert(open('L') && open('R')); n++;
}
console.log(`grip: ${n} times a hand holds something or is held, thumb and at least two fingers touch it (any three under a log), and it opens again. Holding costs ${((spent - plain) / PEOPLE.length / 240).toFixed(3)} ms a picture for one person here.`);
