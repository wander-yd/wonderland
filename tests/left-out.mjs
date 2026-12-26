// node tests/left-out.mjs : nobody who can be seen may be left out of the picture.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), { buildWorld } = await import('../src/world.js'), { covered, covers, createUnseen } = await import('../src/unseen.js'), { hides } = await import('../src/mirror.js');

const world = buildWorld(), walls = covers(world.blocks), real = world.blocks.filter(b => ['wall', 'slab', 'stone'].includes(b.kind));
let seed = 7; const rnd = (a, b) => { seed = (seed * 1664525 + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };
let hidden = 0, all = 4000;
for (let i = 0; i < all; i++) {
  const up = rnd(0, 1) < 0.5 ? 0 : 3, eye = new THREE.Vector3(rnd(-3, 21), (rnd(0, 1) < 0.5 ? 0 : 3) + rnd(0.3, 2.3), rnd(-3, 15)), x = rnd(0.5, 17.5), z = rnd(0.5, 11.5);
  const box = new THREE.Box3(new THREE.Vector3(x - 0.6, up - 0.3, z - 0.6), new THREE.Vector3(x + 0.6, up + 2, z + 0.6));
  if (!covered(walls, eye, box)) continue; hidden++;
  for (let k = 0; k < 20; k++) { const p = [rnd(box.min.x, box.max.x), rnd(box.min.y, box.max.y), rnd(box.min.z, box.max.z)]; assert(hides(real, eye.toArray(), p) || real.some(b => p[0] >= b.x0 && p[0] <= b.x1 && p[1] >= b.y0 && p[1] <= b.y1 && p[2] >= b.z0 && p[2] <= b.z1), `a point at ${p} shows from ${eye.toArray()}`); }
}
assert(hidden > all * 0.2, `only ${hidden} of ${all} are left out`);

// A body with bones: drawn in front of the camera, not behind it, and visible again after the picture.
const body = new THREE.Group(), bone = new THREE.Bone(), skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); body.add(bone, skin); skin.bind(new THREE.Skeleton([bone]));
const lens = new THREE.PerspectiveCamera(60, 1, 0.05, 100), unseen = createUnseen({ world: { blocks: [] }, bodies: () => [body, null] });
lens.updateMatrixWorld(); const shown = z => { body.position.set(0, 0, z); body.updateMatrixWorld(true); unseen.hide(lens); const v = body.visible; unseen.back(); assert(body.visible); return v; };
assert(shown(-4)); assert(!shown(4)); assert(shown(0.2));
body.visible = false; unseen.hide(lens); unseen.back(); assert(!body.visible, 'who was hidden stays hidden');
console.log(`Unseen characters: ${hidden} of ${all} boxes behind one wall, none of them can be seen.`);
