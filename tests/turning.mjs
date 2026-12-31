// node tests/turning.mjs : somebody sets off or turns a corner while they look at you. The head stays on you as long as the neck allows, is never thrown round, and the body doesn't turn at full speed from one picture to the next. And whoever looks at you can still nod.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
import { PEOPLE } from '../tools/contact.mjs';
const { createPlayer } = await import('../src/player.js'), { actsOf } = await import('../src/life/acts.js'), { turn, D } = await import('../src/maths.js'), ground = Object.assign(() => 0, { wall: () => false }), DT = 1 / 30, floor = { surfaces: [{ x0: -50, z0: -50, x1: 50, z1: 50, y: 0 }], ramps: [], solids: [] };
// MOST: how quickly a head may go round, in degrees a second. PAST: how far it may point past you, in degrees. SOFT: how much quicker a body may turn from one picture to the next, in degrees a second. DIPS: how far a head goes down in a nod at least, in degrees.
const MOST = 420, PAST = 30, SOFT = 60, DIPS = 7, said = [];
for (const p of PEOPLE) {
  const her = await p.make(ground, 0, { outfit: p.outfit }), { bones, group } = her.motion.rig, head = () => { group.updateMatrixWorld(true); const e = bones.head.matrixWorld.elements; return { x: e[12], z: e[14], yaw: Math.atan2(e[8], e[10]), q: bones.head.getWorldQuaternion(new THREE.Quaternion()) }; };
  let quickest = 0, past = 0, jerk = 0;
  // They walk towards you, then the way turns off by so many degrees.
  for (const way of [50, -50, 80, -80, 130, -130, 180]) {
    const b = createPlayer(floor, { x: 0, y: 0, z: 0 }), you = { x: 0.8, y: 1.5, z: 3.4, far: 9 }; b.turns = [7, 5, 25]; her.place(0, 0, 0, 0); let was = null, spun = 0;
    for (let t = 0; t < 3; t += DT) {
      const a = t < 1.4 ? 0 : way * D, f = b.facing; b.update(DT, Math.sin(a), Math.cos(a), false, 1.2); const { x, y, z, facing, vx, vz, wx, wz } = b; Object.assign(her.body, { x, y, z, facing, vx, vz, wx, wz }); her.update(DT, you);
      const now = head(), off = Math.abs(turn(Math.atan2(you.x - now.x, you.z - now.z) - facing)), rate = turn(facing - f) / DT / D; if (t > 1) { quickest = Math.max(quickest, now.q.angleTo(was.q) / DT / D); if (off < 50 * D) past = Math.max(past, Math.abs(turn(now.yaw - Math.atan2(you.x - now.x, you.z - now.z))) / D); jerk = Math.max(jerk, Math.abs(rate) - Math.abs(spun)); }
      was = now; spun = rate;
    }
  }
  // The look puts the head back on you in every picture; a nod has to stay in it.
  const you = { x: 0.3, y: 1.5, z: 1.4, far: 9 }, a = actsOf(her.motion), down = () => { group.updateMatrixWorld(true); return -Math.asin(bones.head.matrixWorld.elements[9]) / D; }; her.place(0, 0, 0, 0); for (let i = 0; i < 90; i++) her.update(DT, you);
  const level = down(); let dips = 0, up = 0; a.play('nod'); for (let t = 0; t < 2.6; t += DT) { her.update(DT, you); dips = Math.max(dips, down() - level); up = Math.max(up, level - down()); }
  assert(dips > DIPS && up < 2, `${p.id}'s nod goes ${dips.toFixed(0)}° down and ${up.toFixed(0)}° up while they look at you`);
  said.push(`${p.id} ${quickest.toFixed(0)}°/s, ${past.toFixed(0)}° past you, nods ${dips.toFixed(0)}°`); assert(quickest < MOST, `${p.id}'s head is thrown round, ${quickest.toFixed(0)}° a second`); assert(past < PAST, `${p.id} looks ${past.toFixed(0)}° past you while turning`); assert(jerk < SOFT, `${p.id} turns ${jerk.toFixed(0)}° a second quicker from one picture to the next`);
}
console.log('turning while they look at you: ' + said.join('; '));
