// 換細緻程度時，每個角色的每一塊都拿到同樣的東西，也能先把另一級的顯示程式準備好。
// node tests/finish.mjs : what the parts of everybody hand to the graphics card at every level of detail (src/finish/finish.js).
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { MAKE, person } from '../tools/clipping.mjs';
const shader = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <alphamap_fragment>\n#include <color_fragment>' });
let parts = 0;
for (const who in MAKE) {
  const { her } = await person(who), all = new Set(); her.group.traverse(o => { for (const m of [o.material].flat()) if (m?.userData.early) all.add(m); }); assert(all.size > 3, `${who} has no parts that can be made ready ahead`); parts += all.size;
  await her.finish.ready; const names = m => { const s = shader(); m.onBeforeCompile(s, null); return Object.keys(s.uniforms).sort().join(); }, key = m => [m.customProgramCacheKey(), m.alphaToCoverage].join('|');
  // three.js keeps only what a material handed over last. Coming back to a program it already has, it draws with that: hair lost its strands that way, once the quality had been low.
  const given = {}, keys = {}; for (const level of ['high', 'medium', 'low']) { her.finish.detail(level); for (const m of all) { (given[m.uuid] ??= new Set()).add(names(m)); keys[level + m.uuid] = key(m); } }
  for (const m of all) assert.equal(given[m.uuid].size, 1, `${who}, ${m.name || m.type}: another level hands over something else: ${[...given[m.uuid]].join(' / ')}`);
  // Made ready ahead: asked for exactly as it will be after the change, and as before afterwards.
  her.finish.detail('high'); for (const m of all) for (const level of ['medium', 'low']) { let asked = null; const v = m.version; m.userData.early.take(level, () => { asked = key(m); assert(m.version > v); }); assert.equal(asked, keys[level + m.uuid], `${who}: made ready for something else`); assert.equal(key(m), keys['high' + m.uuid], `${who}: stays as it is until the change`); }
}
console.log(`finish: ${parts} parts hand over the same at every level and can be made ready ahead`);
