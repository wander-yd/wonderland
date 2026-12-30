// node tests/gestures.mjs : the gestures recorded from real people (src/<who>/gestures.js), on whoever has them, both ways round: nothing jolts, the feet stay where they are, the hand that belongs at the chin gets there, the other holds the elbow,
// every finger has its own bend and a raised hand is more open than a hanging one, and everybody ends as they began, fingers too. Sitting down or being held by the hand in the middle goes on with the plain ones. How deep hands go into clothes is measured by tests/clipping.mjs.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { fingersOf } = await import('../src/live/fingers.js'), { PEOPLE } = await import('../src/people/all.js'), { actsOf } = await import('../src/life/acts.js'), V = () => new THREE.Vector3(), DT = 1 / 60, SEAT = { x: 0, y: 0, z: 0, facing: 0, h: 0.45, back: 0.4, wide: 0.62, deep: 0.5, front: 0.25, pose: 'sit' };
const JOLT = 95, SLIDE = 0.012, NEAR = 0.035, CHANGE = 6;                      // metres a second squared; metres; metres; metres a second when one kind takes over from the other
const OTHER = { L: 'R', R: 'L' }, WATCH = ['handL', 'handR', 'head', 'hips', 'footL', 'footR'];
let people = 0, clips = 0, worst = 0, off = 0, held = 0, slid = 0;
for (const who of PEOPLE) {
  const her = await who.make(() => 0, 1), { motion } = her, { bones, at } = motion.rig ?? {}; if (!motion?.gestures) continue; people++; const acts = actsOf(motion), now = n => V().setFromMatrixPosition(bones[n].matrixWorld);
  const step = () => { her.update(DT); her.group.updateMatrixWorld(true); }, calm = () => { acts.drop(); acts.stop(); her.place(0, 0, 0, 0); for (let i = 0; i < 50; i++) step(); };
  for (const [name, clip] of Object.entries(motion.gestures)) for (const flip of [false, true]) {
    const title = `${who.id}, ${name}${flip ? ', the other way round' : ''}`; calm(); const start = Object.fromEntries(WATCH.map(n => [n, now(n)])), was = {}, before = {}; motion.manner.raise = 1; acts.play(name, { flip, long: clip.seconds }); step();
    const recorded = acts.owner(flip && clip.hands !== 'both' ? OTHER[clip.hands] : clip.hands === 'both' ? 'L' : clip.hands); assert.equal(recorded, 'gesture', `${title}: nobody has the hand`);
    let best = 1; for (let t = 0; t < clip.seconds + 1; t += DT) {
      step(); for (const n of WATCH) { const p = now(n); if (before[n]) { const j = p.clone().sub(was[n]).sub(was[n].clone().sub(before[n])).length() * 3600; worst = Math.max(worst, j); assert(j < JOLT, `${title}: ${n} jolts at ${t.toFixed(2)} s, ${j.toFixed(0)} m/s²`); } before[n] = was[n]; was[n] = p; }
      for (const n of ['footL', 'footR']) { const d = was[n].distanceTo(start[n]); slid = Math.max(slid, d); assert(d < SLIDE, `${title}: ${n} slides ${(d * 100).toFixed(1)} cm at ${t.toFixed(2)} s`); }
      // The fingertips against the chin, both as they are drawn, measured in the middle of the time they should be there.
      const l = flip ? 'L' : 'R', a = clip.aim?.R; if (a && t > (a.from + a.till) / 2 && best === 1) { best = tip(l).distanceTo(chin()); if (clip.aim.L) { const hand = now('hand' + OTHER[l]), elbow = now('lowerArm' + l), gap = hand.distanceTo(elbow); held = Math.max(held, gap); assert(gap < 0.29 && hand.y < elbow.y + 0.03, `${title}: the other hand is ${(gap * 100).toFixed(0)} cm from the elbow it should be under, ${((hand.y - elbow.y) * 100).toFixed(0)} cm up`); } }
    }
    const bends = ways => [1, 2, 3, 4].map(f => 2 * Math.acos(Math.min(1, Math.abs(ways[f].w))) * 180 / Math.PI), f = fingersOf(motion); if (f) for (const s of 'LR') assert(f.sides[s].list.every(b => b.quaternion.angleTo(new THREE.Quaternion()) < 0.02), `${title}: the fingers of ${s} stay bent`);
    if (f && name === 'wave') {      // looked at while the hand is up
      const s = flip ? OTHER[clip.hands] : clip.hands, whole = l => [0, 1, 2, 3, 4].map(n => f.sides[l].list.slice(n * 3, n * 3 + 3).reduce((q, b) => q.multiply(b.quaternion), new THREE.Quaternion())); calm(); acts.play(name, { flip }); for (let i = 0; i < 70; i++) step();
      const p = f.points(s), q = f.points(OTHER[s]), reach = P => [5, 6, 7, 8].map(i => P[i].length() / f.sides[s].tips[i - 4].length()), high = reach(p), low = reach(q); assert(high.reduce((a, b) => a + b) > low.reduce((a, b) => a + b) + 0.05, `${title}: the raised hand is no more open than the other`); const b = bends(whole(OTHER[s])); assert(Math.max(...b) - Math.min(...b) > 4, `${title}: all fingers bend alike`);
    }
    if (clip.aim?.R) { off = Math.max(off, best); assert(best < NEAR + 0.02, `${title}: the fingertips are ${(best * 100).toFixed(1)} cm from the chin`); }
    for (const n of WATCH) { const d = was[n].distanceTo(start[n]); assert(d < 0.06, `${title}: ${n} ends ${(d * 100).toFixed(0)} cm from where it began`); } clips++;
  }
  // They sit down in the middle of one, and somebody takes a hand: the plain gesture goes on, without a leap of the hands.
  for (const [what, act] of [['sits down', () => her.sit({ ...SEAT })], ['is held', () => { acts.link = { R: { on: 'world', to: V().set(-0.35, 0.8, 0.1), elbow: [0.3, -0.15, -1], wrist: [0, 0, 0] } }; }]]) { acts.link = null; calm(); acts.play('think', { long: Infinity, flip: false }); for (let i = 0; i < 90; i++) step(); act(); let p = [now('handL'), now('handR')]; for (let i = 0; i < 150; i++) { step(); const q = [now('handL'), now('handR')]; q.forEach((v, k) => assert(v.distanceTo(p[k]) / DT < CHANGE, `${who.id} ${what} while thinking: a hand leaps, ${(v.distanceTo(p[k]) / DT).toFixed(1)} m/s`)); p = q; } assert(!acts.recorded && acts.name === 'think', `${who.id} ${what}: the gesture for standing goes on`); her.stand?.(); for (let i = 0; i < 120; i++) step(); }

  // Measured on what is drawn: how long the hand is, and the lowest point of the front of the face.
  function tip(l) { const d = at['hand' + l].clone().sub(at['lowerArm' + l]).normalize(); return bones['hand' + l].localToWorld(d.multiplyScalar(size().hand)); }
  function chin() { return bones.head.localToWorld(size().chin.clone()); }
  function size() {
    if (her.sized) return her.sized; const p = V(), out = { hand: 0 }, middle = []; her.group.traverse(({ isSkinnedMesh, name, geometry, skeleton }) => { if (!isSkinnedMesh) return; const { position, skinIndex, skinWeight } = geometry.attributes, h = skeleton.bones.indexOf(bones.handR);
      for (let i = 0; i < position.count; i++) { p.fromBufferAttribute(position, i); if (name === 'face' && Math.abs(p.x) < 0.012) middle.push(p.clone()); if (name !== 'ink') for (let c = 0; c < 4; c++) if (skinIndex.getComponent(i, c) === h && skinWeight.getComponent(i, c) > 0.5) out.hand = Math.max(out.hand, p.distanceTo(at.handR)); } });
    const front = Math.max(...middle.map(v => v.z)); out.chin = V().set(0, Math.min(...middle.filter(v => v.z > front * 0.62).map(v => v.y)), front).sub(at.head); return her.sized = out;
  }
}
assert(people >= 4, 'somebody lost their gestures'); console.log(`${clips} gestures of ${people} people: strongest jolt ${worst.toFixed(0)} m/s², feet stay within ${(slid * 1000).toFixed(0)} mm, fingertips within ${(off * 100).toFixed(1)} cm of the chin, the other wrist within ${(held * 100).toFixed(0)} cm of the elbow`);
