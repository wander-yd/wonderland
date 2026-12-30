// node tests/resting.mjs : in every bed and wherever one lies flat, everybody's head ends up on the pillow and their back on the mattress (src/people/resting.js).
import assert from 'node:assert/strict';
import { PEOPLE } from '../tools/contact.mjs';
const { wholeWorld, wear, takeOff } = await import('../tools/world.mjs'), { upstairs } = await import('../src/room/shapes-of.js'), { groundOf } = await import('../src/people/ground.js'), { rest } = await import('../src/people/resting.js'), { FLOOR_Y } = await import('../src/layout.js');
const world = wholeWorld(), ground = groundOf(world), people = [], shapeOf = ({ guard: g, manner: m, rig, size }) => ({ at: rig.at, back: g.rear, skull: g.skull.back, top: 0.21 * size, seatThick: m.seatThick, backThick: m.backThick });
for (const p of PEOPLE) people.push([p.id, await p.make(ground, 0, { outfit: p.outfit })]);
let n = 0, most = -1, drawn = world.drawn.length;
for (const at of ['game', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), put = wear(world, look);
  for (const s of upstairs(look.seats)) if (!s.pad && (s.pose === 'lie' || s.flat)) for (const [who, her] of people) {
    const under = ground.under(s), f = rest(under, s, shapeOf(her.motion)), where = `${who} in ${at}/${id}, ${s.zh}`; n++; assert.equal(ground.under(s), under, 'the same seat is measured twice');
    assert(f, `${where}: no way to lie there`); assert(f.gap < 0.07 && f.gap > -0.05, `${where}: the head is ${(f.gap * 100).toFixed(1)} cm off the pillow`); assert(f.pillow > 0.5, `${where}: the head is not on a pillow`); most = Math.max(most, f.gap);
    // And the figure does what was worked out: the head comes down as far as that.
    const y = FLOOR_Y[s.f]; her.place(s.at[0], y, s.at[1], s.facing); her.sit({ ...s, x: s.at[0], z: s.at[1], y }); for (let i = 0; i < 120; i++) her.update(1 / 30); const { h } = her.seat; assert(Math.abs(h - s.h - f.up) < 1e-6 && Math.abs(her.seat.tilt - f.tilt) < 1e-6, `${where}: sits another way than was worked out`);
  }
  takeOff(world, put); assert.equal(world.drawn.length, drawn, `${at}/${id} leaves its shapes behind`);
}
// Furniture that is changed is measured afresh, and a seat with nothing under it leaves everybody as they were.
{ const s = { at: [40, 40], f: 0, h: 0.5, facing: 0, pose: 'lie' }; assert.equal(rest(ground.under(s), s, shapeOf(people[0][1].motion)), null, 'lies on nothing'); }
console.log(`resting: ${n} times somebody lies down, the head at most ${(most * 100).toFixed(1)} cm off its pillow`);
