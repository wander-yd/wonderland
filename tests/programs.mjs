// 每個人身上的衣服、皮膚和頭髮共用幾支繪圖程式，交給顯示卡的有沒有整數。打開屋子要等多久，大半看這兩樣。
// node tests/programs.mjs : how many programs everybody needs, as they come and in every outfit, and whether whole numbers go to the graphics card (src/own.js, src/bytes.js).
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { MAKE, person } from '../tools/clipping.mjs';
const THREE = await import('three'), { OUTFITS } = await import('../src/wardrobe/wearers.js');

// 可以改：COME 是五個人照原本的樣子一共最多幾支，WORN 是換過每一套衣服、每一級畫質之後一共最多幾支。每多一支，Windows 第一次打開就多等。
const COME = 20, WORN = 26;
const { vertexShader, fragmentShader } = THREE.ShaderLib.basic, known = new Map(), first = new Map();
// What three.js looks at to tell one program from another, and the text that comes out of it.
const kind = (o, m) => [m.customProgramCacheKey(), !!m.map, m.vertexColors, m.side === THREE.DoubleSide, m.alphaTest > 0, m.alphaToCoverage, !m.transparent, m.fog, !!o.isSkinnedMesh].join(' | ');
const text = m => { const s = { uniforms: {}, vertexShader, fragmentShader }; m.onBeforeCompile(s, null); return s.vertexShader + s.fragmentShader; };
function look(body, who) {
  const used = new Set(); body.traverse(o => {
    if (!o.isMesh || !o.geometry.index?.count) return; const m = o.material, called = `${who}, ${o.name}`;
    if (m.type === 'MeshBasicMaterial') {
      const k = kind(o, m), t = text(m); used.add(k); if (!known.has(k)) { known.set(k, t); first.set(k, called); }
      assert.equal(t, known.get(k), `${called}: another text than ${first.get(k)} under the same name "${k}", so one of them is drawn with the program of the other`);
    }
    for (const [name, a] of Object.entries(o.geometry.attributes)) assert(a.normalized || /^Float/.test(a.array.constructor.name), `${called}: "${name}" goes to the graphics card as whole numbers (${a.array.constructor.name}). Windows translates the program once more for them, while drawing and at every opening: use halves() of src/bytes.js, or normalize them`);
  }); return used;
}
const come = new Set(); for (const who in MAKE) {
  const { her } = await person(who); await her.finish.ready; for (const k of look(her.group, who)) come.add(k);
  for (const level of ['high', 'medium', 'low']) { her.finish.detail(level); const now = look(her.group, `${who}, ${level}`); if (level === 'high') for (const k of now) come.add(k); }
  her.finish.detail('high'); for (const id of Object.keys(OUTFITS)) { await her.closet.wear(id); look(her.group, `${who} in ${id}`); }
}
const names = set => [...set].map(k => `${first.get(k)}: ${k}`).join('\n  ');
assert(come.size <= COME, `${come.size} programs for everybody as they come. What differs from part to part belongs beside the program, as a number (src/own.js):\n  ${names(come)}`);
assert(known.size <= WORN, `${known.size} programs with every outfit and level:\n  ${names(known.keys())}`);
console.log(`programs: everybody together needs ${come.size}, ${known.size} with every outfit and level; no whole numbers for the graphics card`);
