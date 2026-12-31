// node tests/touched.mjs : being touched (src/life/touched.js, src/people/boxes.js), for everybody. A finger in front of a part finds that part, every answer comes and goes without a jolt with the feet where they were,
// the same place touched again gets the next answer and in the end only a glance, and after a while it begins anew.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { PEOPLE } = await import('../src/people/all.js'), { createTouched, ANSWERS, USUAL } = await import('../src/life/touched.js'), { turn } = await import('../src/maths.js'), V = (...a) => new THREE.Vector3(...a), DT = 1 / 60, YOU = V(0.2, 1.5, 2);
const JOLT = 95, SLIDE = 0.012, PARTS = Object.keys(USUAL); let worst = 0, tried = 0;      // metres a second squared, as in gestures.mjs; metres
for (const who of PEOPLE) {
  const her = await who.make(() => 0, 1), { bones } = her.motion.rig, touched = createTouched(her, who.touch), now = n => V().setFromMatrixPosition(bones[n].matrixWorld), step = () => { her.update(DT, touched.step(DT, YOU)); her.group.updateMatrixWorld(true); }, wait = s => { for (let t = 0; t < s; t += DT) step(); };
  her.place(0, 0, 0, 0); wait(1);
  for (const part in who.touch ?? {}) assert(PARTS.includes(part), `${who.id}: no part ${part}`); for (const [part, row] of Object.entries({ ...USUAL, ...who.touch })) for (const n of row) assert(ANSWERS[n], `${who.id}, ${part}: no answer ${n}`);
  // A line from in front, and from behind, straight at each part.
  const aim = (p, z = 2) => touched.at(new THREE.Ray(V(p.x, p.y, p.z + z), V(0, 0, -Math.sign(z)))), mid = n => { const b = touched.boxes.list.find(b => b.name === n); assert(!b.box.isEmpty(), `${who.id}: no box for ${n}`); const p = b.box.getCenter(V()); aim(p); return p.applyMatrix4(b.world); }; aim(V());
  for (const b of touched.boxes.list) { const s = b.box.getSize(V()); assert(!b.box.isEmpty() && Math.max(s.x, s.y, s.z) < 0.6, `${who.id}: the box of ${b.name} is ${b.box.isEmpty() ? 'empty' : s.toArray().map(v => v.toFixed(2)).join(' x ')}`); }
  const seen = (n, z) => { const h = aim(mid(n), z); return h && h.part + (h.side ?? ''); };
  assert.equal(seen('spine'), 'belly', who.id); assert.equal(seen('spine', -2).replace(/[LR]/, ''), 'back', who.id); assert.equal(seen('lowerLegL'), 'legL', who.id); assert.equal(seen('lowerLegR'), 'legR', who.id); assert.equal(seen('head', -2), 'head', who.id);
  const crown = mid('head'); crown.y += touched.boxes.list.find(b => b.name === 'head').box.getSize(V()).y * 0.4; assert.equal(aim(crown).part, 'head', who.id); for (const s of 'LR') assert.equal(aim(now('hand' + s).add(V(0, -0.06, 0)))?.part, 'hand', `${who.id}: hand${s}`);
  for (const s of 'LR') { const h = aim(now('upperArm' + s)); assert.equal(h && h.part + h.side, 'shoulder' + s, `${who.id}: shoulder${s}`); }
  assert.equal(aim(V(1, 1, 0)), null);
  // Every answer.
  for (const name in ANSWERS) for (const at of ['head', 'handL', 'upperArmR', 'spine']) {
    const t = createTouched(her, { x: [name] }), go = () => { her.update(DT, t.step(DT, YOU)); her.group.updateMatrixWorld(true); }; for (let i = 0; i < 80; i++) go(); const start = { footL: now('footL'), footR: now('footR'), handL: now('handL'), handR: now('handR'), head: now('head') }, was = {}, before = {}; tried++;
    assert.equal(t.feel({ name: at, part: 'x', side: /[LR]$/.test(at) ? at.at(-1) : null, point: now(at).add(V(0.03, 0, 0.1)) }), name); t.let();
    for (let s = 0; s < ANSWERS[name].long + 1.6; s += DT) { go(); for (const n in start) { const p = now(n); if (before[n]) { const j = p.clone().sub(was[n]).sub(was[n].clone().sub(before[n])).length() * 3600; worst = Math.max(worst, j); assert(j < JOLT, `${who.id}, ${name} at ${at}: ${n} jolts at ${s.toFixed(2)} s, ${j.toFixed(0)}`); } before[n] = was[n]; was[n] = p; if (n.startsWith('foot')) assert(p.distanceTo(start[n]) < SLIDE, `${who.id}, ${name}: ${n} slides`); } }
    assert.equal(t.name, null); for (const n in start) assert(was[n].distanceTo(start[n]) < 0.05, `${who.id}, ${name} at ${at}: ${n} ends ${(was[n].distanceTo(start[n]) * 100).toFixed(0)} cm off`);
  }
  // Again and again, then after a while; and a finger that stays on the head.
  const row = who.touch?.head ?? USUAL.head, tap = () => { const p = mid('head'); p.y += 0.09; const h = aim(p), n = touched.feel(h); touched.let(); return n; }, got = []; assert.equal(tap(), row[0]); assert.equal(tap(), null, 'trembles'); for (let i = 1; i < row.length + 2; i++) { wait(1); got.push(tap()); }
  assert.deepEqual(got, [...row.slice(1), row.at(-1), row.at(-1)], who.id); wait(16); assert.equal(tap(), row[0], `${who.id}: doesn't begin anew`); wait(4); wait(14);
  // Touched from behind: looks over the shoulder, then turns round, with the feet on the floor.
  { const t = createTouched(her, who.touch, { turns: true }), you = V(-0.6, 1.5, -1.6); her.place(0, 0, 0, 0); const go = s => { for (let i = 0; i < s / DT; i++) { her.update(DT, t.step(DT, you)); her.group.updateMatrixWorld(true); } }; go(0.5); assert.equal(t.feel({ ...aim(mid('spine'), -2) }), 'over', who.id); go(6); assert(Math.abs(turn(Math.atan2(you.x, you.z) - her.body.facing)) < 0.2, `${who.id} doesn't turn round`); assert(Math.max(now('footL').y, now('footR').y) < 0.2); her.place(0, 0, 0, 0); wait(1); }
  const p = mid('head'); p.y += 0.09; touched.feel(aim(p)); wait(8); assert.equal(touched.name, row[0], 'a stroked head goes away under the hand'); touched.let(); wait(4); assert.equal(touched.name, null);
}
console.log(`touched: ${PEOPLE.length} people, ${tried} answers, hardest jolt ${worst.toFixed(0)} of ${JOLT} m/s²`);
