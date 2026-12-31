// node tests/shade.mjs : the shade outside (src/outdoors/shade.js), without drawing. Every tree gets into the parts of the picture where its shade falls, snow that is heaped up has its parts drawn again and no others,
// a body in fewer corners keeps every bone and no web between the legs, and every shader that looks shade up is given the pictures.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '' };
const THREE = await import('three'), { createShade, few, SHADE } = await import('../src/outdoors/shade.js'), { GROUND_Y } = await import('../src/land.js'), { SUNS } = await import('../src/sky/sun.js');
const { solid, FOG } = await import('../src/outdoors/outside.js'), { createFall } = await import('../src/outdoors/fall.js'), { createLeaves } = await import('../src/outdoors/leaves.js');

// A renderer that draws nothing, but remembers which trees were asked for.
const drawn = []; let target = null;
const renderer = { autoClear: true, getRenderTarget: () => target, setRenderTarget(t) { target = t; }, getClearColor: c => c, getClearAlpha: () => 1, setClearColor() {}, clear() {}, copyFramebufferToTexture() {},
  render(scene) { const trees = scene.children.find(m => m.isInstancedMesh && m.name === 'firm' && m.userData.all); if (!trees) return; const at = []; for (let i = 0; i < trees.count; i++) at.push(trees.instanceMatrix.array[i * 16 + 12] + ',' + trees.instanceMatrix.array[i * 16 + 14]); drawn.push(at); } };
const BOX = [-40, -40, 40, 40], PARTS = 4, places = []; for (let x = -36; x <= 36; x += 6) for (let z = -36; z <= 36; z += 6) places.push([x, z]);
const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 5).translate(0, 3, 0), new THREE.MeshBasicMaterial(), places.length); places.forEach(([x, z], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, GROUND_Y, z)));
const shade = createShade({ renderer, trees: [{ mesh }], box: BOX, floor: () => GROUND_Y }), lit = { morning: { value: new THREE.Vector3(1, 1, 1) }, noon: { value: new THREE.Vector3() } }, at = new THREE.Vector3(0, GROUND_Y, 0), part = v => Math.floor((v + 40) / 80 * PARTS);
shade.dress('winter'); shade.step([], at, lit); for (let i = 0; i < 40; i++) shade.step([], at, lit);
assert.equal(drawn.length, PARTS * PARTS, 'every part is drawn once and then left alone');
const s = SUNS.morning;
for (const [x, z] of places) for (const h of [0, 1.5, 3, 4.5, 6]) { const i = part(x - h * s[0] / s[1]), j = part(z - h * s[2] / s[1]); if (i < 0 || j < 0 || i >= PARTS || j >= PARTS) continue; assert(drawn[j * PARTS + i].includes(x + ',' + z), `the shade of the tree at ${x}, ${z} is missing ${h} m up`); }
assert(drawn.every(l => l.length < places.length), 'only the trees that reach a part are drawn into it');

// Heaped snow.
drawn.length = 0; const block = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2).translate(15, GROUND_Y + 1, 16)), hills = new THREE.Group(); hills.add(block); for (let i = 0; i < 20; i++) shade.step([], at, lit, { hills });
assert(drawn.length > 0 && drawn.length <= 4, `a heap of snow has ${drawn.length} parts drawn again`); const once = drawn.length; for (let i = 0; i < 20; i++) shade.step([], at, lit, { hills }); assert.equal(drawn.length, once, 'a heap that stays as it is is not drawn again'); hills.clear(); for (let i = 0; i < 20; i++) shade.step([], at, lit, { hills }); assert(drawn.length > once, 'the shade of snow that is gone goes too');

// Two legs a finger's breadth apart, each on a bone of its own.
const legs = [0, 1].map(k => { const g = new THREE.CylinderGeometry(0.07, 0.07, 0.8, 80, 80).translate(k * 0.15, 0.4, 0), n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: n }, () => [k, 0, 0, 0]).flat(), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4)); return g; }), one = few(legs), bone = i => one.attributes.skinIndex.getX(i), idx = one.index.array;
assert.equal(new Set(Array.from({ length: one.attributes.position.count }, (_, i) => bone(i))).size, 2, 'a bone was lost'); assert(one.attributes.position.count < legs[0].attributes.position.count, 'the body has not become simpler');
for (let i = 0; i < idx.length; i += 3) assert(bone(idx[i]) === bone(idx[i + 1]) && bone(idx[i]) === bone(idx[i + 2]), 'a web between the legs');

// Shaders: whatever names a picture or a number is given it. A missing one is black or full sun without a word.
const scene = { fog: new THREE.Fog(0, 1, 2) }, picture = Object.fromEntries(['net', 'net2', 'box', 'cells'].map(k => [k, { value: null }])), found = [solid(scene), solid(scene, { off: 1 })]; createFall({ scene }).group.traverse(o => o.material && found.push(o.material)); createLeaves({ scene, leafy: [], water: { way: [[0, 0, 0, 0, 1, 0], [1, 1, 0, 0, 1, 0]] }, picture }).group.traverse(o => o.material && found.push(o.material)); let many = 0;
for (const m of found) if (m.isShaderMaterial) { const text = m.vertexShader + '\n' + m.fragmentShader; if (text.includes(SHADE)) many++; for (const [, names] of text.replace(/\/\/[^\n]*/g, '').matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?\w+\s+([^;]+);/g)) for (const n of names.split(',').map(v => v.trim().replace(/\[.*/, ''))) assert(m.uniforms[n], `a shader outside asks for ${n} and nobody gives it`); }
assert(many >= 5 && FOG.includes('hazy'), 'the things outside do not look their shade up'); console.log(`shade: ${places.length} trees in ${PARTS * PARTS} parts, ${found.length} shaders have what they ask for`);
