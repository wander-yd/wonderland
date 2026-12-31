// node tests/onehand.mjs : every hand listens to one thing at a time. While somebody holds a hand, no gesture and no motion pulls it away, the other hand still keeps out of the body, and whatever is held lies in the free one.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
import { PEOPLE } from '../tools/contact.mjs';
const { ACTS, LAY, actsOf } = await import('../src/life/acts.js'), { createPlayer } = await import('../src/pose/library.js'), ground = Object.assign(() => 0, { wall: () => false });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dt = 1 / 30, still = { on: 'arm', to: [0.3, -0.6, 0.45], elbow: [0.3, -0.15, -1], twist: 0, wrist: [0, 0, 0] };
const quarter = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.4)).toArray(), NAMES = ['chest', 'head', 'upperArmL', 'upperArmR', 'lowerArmL', 'lowerArmR', 'handL', 'handR'];
const clip = () => createPlayer({ kind: 'person', pose: 'any', speed: 1, loop: true, keys: [0, 1].map(go => ({ go: go + 0.5, stay: 0.1, hip: [0, 1, 0], q: Object.fromEntries(NAMES.map(n => [n, quarter])) })) }, { loop: true });
let n = 0, most = 0;
for (const p of PEOPLE) {
  const her = await p.make(ground, 0, { outfit: p.outfit }), m = her.motion, a = actsOf(m), { group, bones } = m.rig, at = b => { group.updateMatrixWorld(true); return bones[b].getWorldPosition(V()); };
  const run = s => { for (let i = 0; i < s * 30; i++) her.update(dt); }, things = () => group.children.filter(o => o.isGroup && o.visible && o.children.length && !o.isBone);
  her.place(0, 0, 0, 0); run(1);
  for (const s of ['L', 'R']) {
    const other = s === 'L' ? 'R' : 'L', arm = m.arms[s].u.length() + m.arms[s].l.length(), to = at('upperArm' + s).add(V((s === 'L' ? 1 : -1) * 0.35, -0.6, 0.15).multiplyScalar(arm)); a.link = { [s]: { ...still, on: 'world', to } }; a.stop(); run(1.5);
    const held = name => { const d = at('hand' + s).distanceTo(to); n++; most = Math.max(most, d); assert(d < 0.03, `${p.id}, ${name}: the ${s} hand is pulled ${(d * 100).toFixed(1)} cm away from whoever holds it`); assert.equal(a.owner(s), 'link'); };
    held('nothing');
    for (const name in ACTS) {
      if (/hug|pat|draw|reach|blow|^lay$/.test(name)) continue;      // these ask for somebody, a table, a thing to use or a place to lay it
      a.play(name, { long: 3 }); run(1.8); held(name); const pose = ACTS[name].pose(1.8, {}, {});
      for (const o of things()) if (pose.holds) assert(o.getWorldPosition(V()).distanceTo(at('hand' + other)) < 0.16 * m.size, `${p.id}, ${name}: what is held is not in the free ${other} hand`);
      a.stop(); run(0.6);
    }
    // Using a thing with the free hand, a log in it (src/things/touch.js picks that hand).
    { const log = at('upperArm' + other).add(V(0, -0.5, 0.6).multiplyScalar(arm)); a.play('reach', { long: 3, with: () => ({ side: other, to: log, bend: 0, look: 0, holds: 'log' }) }); run(1.8); held('reach'); for (const o of things()) assert(o.getWorldPosition(V()).distanceTo(at('hand' + other)) < 0.16 * m.size, `${p.id}: the log is not in the free ${other} hand`); a.stop(); run(0.6); }
    // Laying a book down (src/life/answers.js moves v): the free hand brings it to its place, the held one doesn't come to help.
    { const place = at('upperArm' + other).add(V((other === 'L' ? 1 : -1) * 0.3, -0.7, 0.3).multiplyScalar(arm)), o = { v: 0, side: other, to: place, place: { x: place.x, y: place.y, z: place.z, facing: 0 }, here: null }; a.play('lay', o); for (; o.v < LAY.there + 0.3; o.v += dt) { her.update(dt); held('lay'); } const d = at('hand' + other).distanceTo(place); assert(d < 0.03, `${p.id}: the book is laid down ${(d * 100).toFixed(1)} cm away from its place`); a.stop(); run(0.6); }
    // The other hand is still kept out of the body.
    a.play2(clip()); run(1.5); held('a motion made by hand'); assert.equal(a.owner(other), 'motion'); a.play2({ hands: null, done: false, legs: false, apply() {}, stop() { this.done = true; } }); assert.equal(a.owner(other), null, 'a motion without hands takes one'); a.stop(); run(1); a.link = null; run(1); assert.equal(a.owner(s), null);
    const seen = []; m.guard.apply(dt, k => { seen.push(k); return true; }); assert.deepEqual(seen, ['L', 'R'], 'the guard asks for each hand');
  }
}
console.log(`onehand: ${n} times a hand is held during something else, at most ${(most * 100).toFixed(1)} cm away`);
