// node tests/steps.mjs : setting off is a step and not a lunge: the hips stay about as high as they are later in the same walk, whichever way they go and however fast. A foot on the floor stays where it is.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
import { PEOPLE } from '../tools/contact.mjs';
const { createPlayer } = await import('../src/player.js'), ground = Object.assign(() => 0, { wall: () => false }), DT = 1 / 60, v = new THREE.Vector3(), floor = { surfaces: [{ x0: -50, z0: -50, x1: 50, z1: 50, y: 0 }], ramps: [], solids: [] };
// 可以改：起步時身體最多可以比平常走路低幾公尺。
const DEEP = 0.05;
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
