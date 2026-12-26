// node tests/layers.mjs : no two surfaces share a plane without the house knowing which one is on top, so nothing flickers.
// It looks at the whole house and what is around it, the kitchen, the Christmas decorations and every look of every room, with its small things.
// If it fails: `node tools/layers.mjs` works the layers out again. Small things made in props() have no layers: give them a gap of 1 mm or more, or let one sink into the other.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
// A browser that takes every brush stroke and draws nothing.
const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : k === 'width' ? 10 : any(), apply: any, set: () => true });
const thing = () => ({ style: {}, getContext: any, addEventListener() {}, setAttribute() {}, play: async () => {} }); globalThis.document = { createElement: thing, createElementNS: thing };
const THREE = await import('three'), { pieces, finder, apart, everywhere, places, say } = await import('../tools/layers.mjs'), { SETS } = await import('../tools/bake.mjs'), { default: kept } = await import('../src/layers-data.js');
const { STEP, spread } = await import('../src/layers.js'), { inTheWay } = await import('../src/veil.js'), { FLOOR_Y } = await import('../src/layout.js'), { buildHouse } = await import('../src/house.js'), { buildWorld } = await import('../src/world.js'), { shapesOf } = await import('../src/room/shapes-of.js'), { propKit } = await import('../src/room/kit.js');

// The finder itself: a rug in the plane of a floor is found and put on top, one a hand higher is left alone.
{ const flat = (y, a, b) => ({ pos: [a, y, a, a, y, b, b, y, b, b, y, a], idx: [0, 1, 2, 0, 2, 3] }), look = y => { const l = pieces({ floor: flat(0, 0, 4), wool: flat(y, 1, 2) }, 'x'); return finder()(l); };
  const [p, ...more] = look(0); assert(p && !more.length && p.low.mat === 'floor' && p.high.mat === 'wool' && Math.abs(p.size - 1) < 1e-6); assert.equal(look(0.1).length, 0); assert.equal(look(-0.002)[0].high.mat, 'floor');
  assert.deepEqual([...spread([1, 1, -2], [0, 1, 0, 0, 0, -1])], [0, 0, 0, 0, 0, 0, -127, -2]); }
// A lamp on a cord is in the way only between the camera and you.
{ const l = { x: 0, z: 0, y0: 2 }, eye = [2, 3, 0]; assert.equal(inTheWay(eye, [-2, 1.2, 0], l), 1); assert.equal(inTheWay(eye, [0, 1.2, 0], l), 0); assert.equal(inTheWay(eye, [-2, 1.2, 3], l), 0); assert.equal(inTheWay([2, 1.2, 0], [-2, 1.2, 0], l), 0); assert.deepEqual([...spread([], [0, 1, 0], [{ from: 0, to: 1 }])], [0, 0, 0, 32]); }

const { all } = await everywhere(kept), bad = Object.entries(all).flatMap(([name, { left }]) => places(left).map(p => `${name}: ${say(p)}`));
assert(!bad.length, `${bad.length} places would flicker. Run "node tools/layers.mjs".\n` + bad.slice(0, 12).join('\n')); const known = Object.values(all).reduce((n, { pairs }) => n + places(pairs.filter(p => p.gap < STEP * 0.99)).length, 0); assert(known > 300);

// The small things in the rooms. Two of one colour may touch: nobody can see which is in front.
const base = pieces(buildHouse(buildWorld()).groups, 'house'), wrong = []; let small = 0;
for (const [at, looks] of Object.entries(SETS)) for (const { id } of looks) {
  const look = await import(`../src/${at}/${id}.js`), kit = propKit(THREE, FLOOR_Y[look.floor ?? 1]), { G } = kit; look.props(THREE, kit); G.updateMatrixWorld(true); const own = pieces(shapesOf(look).groups, id);
  G.traverseVisible(o => {
    const m = [o.material].flat()[0], P = o.geometry?.attributes.position; if (!o.isMesh || o.parent.userData.move || !m.depthWrite || m.polygonOffset) return; small++;
    const pos = [], idx = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), ix = o.geometry.index?.array ?? [...Array(P.count).keys()];
    for (let c = 0; c < (o.isInstancedMesh ? o.count : 1); c++) { if (o.isInstancedMesh) { o.getMatrixAt(c, M); M.premultiply(o.matrixWorld); } else M.copy(o.matrixWorld); const from = pos.length / 3; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); } for (const i of ix) idx.push(i + from); }
    own.push(...pieces({ [(m.map ? 'painted ' + o.id : 'plain ' + m.color?.getHexString())]: { pos, idx } }, 'small'));
  });
  const meet = finder(); meet(base); wrong.push(...places(meet(own, false).filter(p => [p.low, p.high].some(q => q.where === 'small') && p.low.mat !== p.high.mat && p.gap < STEP * 0.9)).map(p => `${at}/${id}: ${say(p)}`));
}
assert(!wrong.length, 'Small things in one plane with something else:\n' + wrong.join('\n')); assert(small > 1000);
console.log(`layers: ${known} places where two surfaces touch, each with one on top; ${small} small things clear of the rest`);
