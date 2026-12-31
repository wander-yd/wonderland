// node tests/dye.mjs : colours and patterns on clothes, without drawing.
// Checks that a choice with colours stays sound, that every piece of the closet has colours to change and takes them, and that taking them off gives back exactly what was there.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './setup/bare.mjs';
const THREE = await import('three');
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(u))), get body() { return new Response(readFileSync(new URL(u))).body; } });
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { slotsOf, pieces, change, tidy, recall, note } = await import('../src/wardrobe/pieces.js'), { PRINTED } = await import('../src/wardrobe/dye.js'), { PRINTS, bringPrint, dropPrint } = await import('../src/wardrobe/prints.js'), { PEOPLE } = await import('../src/people/all.js');
// Just enough of a canvas for a pattern to be made.
const pen = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) }) : () => ({ addColorStop() {} }), set: (t, k, v) => (t[k] = v, true) });
const canvas = f => { const had = globalThis.document; globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: pen }) }; try { return f(); } finally { if (had) globalThis.document = had; else delete globalThis.document; } };

// What is asked for is kept as it is; what is unknown or out of range goes, and nothing else with it.
const paint = { top: '#8e3b4c', 'top.second': '#e9e6ee', 'top.print': 'check', 'top.ink': '#c9a26a', 'top.big': 1.5, 'top.turn': 45 };
assert.deepEqual(tidy({ top: 'knit', paint }), { top: 'knit', paint }); assert.deepEqual(recall(note({ top: 'knit', paint })), { top: 'knit', paint });
assert.deepEqual(tidy({ top: 'knit', paint: { top: 'red', bottom: '#8e3b4c', 'top.print': 'constructor', 'top.big': 9 } }), { top: 'knit' });
assert.deepEqual(tidy({ top: 'knit', paint: { top: '#8E3B4C', 'top.print': 'dots', 'top.big': 99, 'top.turn': 0 } }).paint, { top: '#8e3b4c', 'top.print': 'dots', 'top.big': 3 });
assert.deepEqual(tidy({ top: 'knit' }), { top: 'knit' }, 'choices from before there were colours');
// A picture that is gone takes only the pattern with it.
const own = { top: 'knit', paint: { top: '#8e3b4c', 'top.second': '#e9e6ee', 'top.print': 'print-test', 'top.big': 2 } };
assert.deepEqual(tidy(own), { top: 'knit', paint: { top: '#8e3b4c', 'top.second': '#e9e6ee' } }); canvas(() => bringPrint('print-test', { width: 40, height: 20 })); assert.deepEqual(tidy(own), own); dropPrint('print-test'); assert.equal(tidy(own).paint['top.print'], undefined);
// Another piece in a slot starts in its own colours; the others keep theirs.
assert.deepEqual(change({ top: 'knit', bottom: 'knit', paint: { ...paint, bottom: '#2f3f63' } }, 'top', 'uniform'), { top: 'uniform', bottom: 'knit', paint: { bottom: '#2f3f63' } });

let made = 0;
for (const who of PEOPLE.filter(q => q.id === 'lotus' || q.id === 'wander')) {
  const her = await who.make(() => 0, 1), looks = slot => her.closet.meshesOf(slot).map(m => [m.material.customProgramCacheKey(), m.material.map?.uuid, m.geometry.index.count]);
  for (const { id: slot } of slotsOf(who.id)) for (const { id } of pieces(slot)) {
    const at = `${who.id}: ${slot} of ${id}`; await her.wear({ [slot]: id }); const before = looks(slot), found = her.closet.coloursIn(slot);
    assert(found.length, `${at} has no colour to change`); assert(Math.abs(found.reduce((s, c) => s + c.area, 0) - 1) < 0.02, `${at}: shares of its colours`); for (const c of found) assert([...c.rgb, ...c.lab, c.luma].every(Number.isFinite), at);
    await her.wear({ [slot]: id, paint: { [slot]: '#8e3b4c' } }); assert.deepEqual(her.closet.wears.paint, { [slot]: '#8e3b4c' }); assert(looks(slot).some(([k]) => / dye1$/.test(k)), `${at} takes no colour`);
    if (PRINTED.has(slot)) {
      const wish = { [slot]: id, paint: { [slot + '.print']: Object.keys(PRINTS)[made % 9] } }, had = globalThis.document; globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: pen }) }; await her.wear(wish); if (had) globalThis.document = had; else delete globalThis.document; let printed = 0;
      for (const m of her.closet.meshesOf(slot)) { if (!/ dye2$/.test(m.material.customProgramCacheKey())) continue; printed++; const g = m.geometry, w = g.attributes.wrap, n = g.attributes.position.count; assert.equal(w.count, n, at); for (const k in g.attributes) assert.equal(g.attributes[k].count, n, `${at}: ${k}`); for (const v of w.array) assert(Number.isFinite(v), `${at}: a corner lies nowhere on the cloth`); }
      assert(printed, `${at} takes no pattern`);
    }
    await her.wear({ [slot]: id }); assert.deepEqual(looks(slot), before, `${at}: not the same without its colour`); made++;
  }
}
console.log(`dye: ${made} pieces take colours and patterns, and give them back`);
