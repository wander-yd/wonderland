// node tests/cuffs.mjs : a cuff stays with the hand. No point of a sleeve follows a finger because it happens to be near one: it would stand out of the sleeve like a thorn when the hand turns or closes (src/live/fingers.js).
import assert from 'node:assert/strict';
import { PEOPLE } from '../tools/contact.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { groundOf } = await import('../src/people/ground.js'), { fingersOf } = await import('../src/live/fingers.js'), { OUTFITS } = await import('../src/wardrobe/wearers.js');
const ground = groundOf(wholeWorld()), faults = []; let n = 0;
for (const p of PEOPLE) {
  const her = await p.make(ground, 0, { outfit: p.outfit }); for (let i = 0; i < 200 && !fingersOf(her.motion); i++) await new Promise(r => setTimeout(r, 20)); assert(fingersOf(her.motion), `${p.id} has no fingers`);
  const look = what => { n++; her.motion.rig.group.traverse(o => {
    if (!o.isSkinnedMesh || !o.visible || o.name === 'ink' || o.name.endsWith('Line')) return; const { skinIndex: I, skinWeight: W, position: { count } } = o.geometry.attributes, share = (i, of) => [0, 1, 2, 3].reduce((s, k) => s + (of.test(o.skeleton.bones[I.getComponent(i, k)].name) ? W.getComponent(i, k) : 0), 0);
    let few = 0, all = 0; for (let i = 0; i < count; i++) { const f = share(i, /^(finger|thumb)/); if (f > 0.05) few++; if (f + share(i, /^hand/) > 0.02) all++; } if (few && few < all * 0.3) faults.push(`${p.id}, ${what}: ${few} of ${all} points of ${o.name} follow a finger`);
  }); };
  look('own clothes'); for (const id of Object.keys(OUTFITS).filter(id => !OUTFITS[id].single)) { await her.wear(id); for (let i = 0; i < 5; i++) her.update(1 / 60); look(id); }
}
assert(!faults.length, `cuffs:\n  ${faults.join('\n  ')}`); console.log(`cuffs: ${n} outfits, no sleeve hangs on a finger`); process.exit();
