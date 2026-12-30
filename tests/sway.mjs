// node tests/sway.mjs : hems and wide sleeves lag behind smoothly, without drawing (src/wardrobe/sway.js), for everybody in every outfit.
// A tear is the usual fault: points next to each other that swing differently. Trousers never swing. The lag is bounded, the same at any frame rate, gone when they stand still, and none in a seat.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { MAKE, person } from '../tools/clipping.mjs';
const { OUTFITS } = await import('../src/wardrobe/outfits.js'), ALL = Object.keys(OUTFITS), TEAR = 0.035; let pieces = 0;
for (const who in MAKE) {
  const { her } = await person(who), own = JSON.stringify(her.closet.wears), torn = [];
  for (const id of ALL) {
    if (await her.wear(id) === false || her.closet.own) continue; let swings = 0;
    her.group.traverse(o => {
      if (o.name !== 'cloth' || !o.visible) return; const l = o.geometry.attributes.loose, { slot } = o.userData; if (!l) return; swings++; pieces++;
      assert(!(slot === 'bottom' && OUTFITS[id].shape?.bottom?.legs), `${who} in ${id}: trousers swing`);
      // Along every edge the looseness changes no faster than the edge is long.
      const p = o.geometry.attributes.position, idx = o.geometry.index.array; let most = 0;
      for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const i = idx[t + a], j = idx[t + b], long = Math.hypot(p.getX(i) - p.getX(j), p.getY(i) - p.getY(j), p.getZ(i) - p.getZ(j)); for (const get of ['getX', 'getY', 'getZ']) most = Math.max(most, Math.abs(l[get](i) - l[get](j)) - long * 1.6); }
      if (most > TEAR) torn.push(`${who} in ${id}, ${slot}: ${(most * 100).toFixed(1)} cm`);
    });
    if (/^(dress|reading|yukata|coat)$/.test(id)) assert(swings, `${who} in ${id}: nothing swings`);
  }
  assert(!torn.length, `cloth would tear:\n  ${torn.join('\n  ')}`);

  await her.wear('reading'); if (her.closet.own) await her.wear('dress'); const { hem } = her.closet.sway, long = () => Math.hypot(hem.x, hem.z), at = {};
  for (const fps of [30, 60, 144]) {
    const p = { x: 0, y: 0, z: 0, facing: 0, speed: 0, vx: 0, vz: 0, moves: { crouch: 0, prone: 0, air: false, wind: 0, vy: 0 } }; her.place(0, 0, 0, 0); her.closet.sway.still(); let most = 0, behind = 0;
    const go = (sec, v, turn = 0) => { for (let i = 0; i < sec * fps; i++) { p.speed = p.vz = v; p.z += v / fps; p.facing += turn / fps; her.update(1 / fps, null, { player: p, seating: null }); most = Math.max(most, long()); behind = Math.min(behind, hem.z); } };
    go(0.5, 0); go(1.5, 3.4); const ahead = (() => { let a = 0; for (let i = 0; i < 0.6 * fps; i++) { p.speed = p.vz = 0; her.update(1 / fps, null, { player: p, seating: null }); a = Math.max(a, hem.z); most = Math.max(most, long()); } return a; })();
    assert(behind < -0.05, `${who}: the hem does not stay behind a runner (${behind.toFixed(3)})`); assert(ahead > 0.05, `${who}: the hem does not swing on after a stop (${ahead.toFixed(3)})`); assert(most < 0.4, `${who}: the hem swings too far (${most.toFixed(2)})`);
    go(3, 0); assert(long() < 0.02, `${who}: the hem does not come to rest (${long().toFixed(3)})`); at[fps] = behind;
  }
  assert(Math.abs(at[30] - at[144]) < 0.08, `${who}: the hem swings differently at 30 and 144 pictures a second (${at[30].toFixed(2)}, ${at[144].toFixed(2)})`);
  her.sit({ x: 0, y: 0, z: 0, facing: 0, h: 0.45, back: 0.4, wide: 0.62, deep: 0.5, front: 0.25, pose: 'sit' }); for (let i = 0; i < 180; i++) her.update(1 / 60); assert(long() < 1e-6, `${who}: the hem swings in a seat`);
  console.log(`${who}: hem ${(at[60] * 100).toFixed(0)} % behind at a run, rests when standing, still in a seat`);
}
console.log(`${pieces} pieces swing, none tears`);
