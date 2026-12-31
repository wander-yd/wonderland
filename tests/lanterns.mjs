// node tests/lanterns.mjs : the light of the lanterns in the snow (src/outdoors/lanterns.js), without drawing. What is taken out of the ground is exactly what the bake put in, the old light is the standard,
// and people near a lantern get its light from one place only.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '' };
const THREE = await import('three'), { createLanterns, lanternParts } = await import('../src/outdoors/lanterns.js'), { createTracer, sources } = await import('../src/light.js'), { LANTERNS } = await import('../src/outdoors/choice.js');
let drawn = 0; const renderer = { getRenderTarget: () => null, setRenderTarget() {}, render() { drawn++; } }, it = createLanterns({ renderer, top: () => -0.1 }), mine = sources.filter(s => s.s === 'lanterns');
assert.equal(LANTERNS.now, 'plain', 'the old light is the standard'); assert(!it.on && mine.length === 2 && !mine.some(s => s.near));

const tracer = createTracer([]); let most = 0;
for (let x = 2; x < 17; x += 0.37) for (let z = 12.9; z < 21; z += 0.41) { const p = [x, -0.1, z], was = mine.reduce((sum, s) => sum + tracer.lamp(p, [0, 1, 0], s), 0); most = Math.max(most, was); assert(Math.abs(was - it.taken(...p)) < 1e-6, `at ${x.toFixed(1)}, ${z.toFixed(1)} the ground keeps some of the old light`); if (was > 0.004) assert(it.near(x, z), 'old light is left where the new one does not reach'); }
assert(most > 0.5, 'there is light to compare');

const body = new THREE.Group(); body.position.set(9, 0, 15.5); it.step(1, [{ group: body }], []); assert.equal(drawn, 0, 'nothing is drawn while the old light is on');
it.set(true); assert(mine.every(s => s.near)); for (let i = 0; i < 5; i++) it.step(0.1, [{ group: body }], []); assert.equal(drawn, 1, 'the picture is drawn once while nobody moves'); body.position.x += 0.1; it.step(0.1, [{ group: body }], []); assert.equal(drawn, 2, 'and again when somebody does');
for (const s of mine) s.p = 0; for (let i = 0; i < 60; i++) it.step(0.1, [], []); assert(lanternParts.lanternOn.value.length() < 0.01, 'a lantern that is switched off gives no light');
it.set(false); assert(!mine.some(s => s.near)); console.log('lanterns: fine');
