// node tests/hands.mjs [who] : no hand goes through the clothes, without drawing.
// Counts how many edges of a hand cut through cloth while its owner stands, sits, crouches and waves in every outfit. Cloth on the same arm only counts for
// Daisy's own jacket, whose wide cuffs once let the hand out through their side; other sleeves end at the wrist, where hand and cloth meet anyway.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three');
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(u))) });
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const flat = { blocks: [], surfaces: [{ x0: -50, x1: 50, z0: -50, z1: 50, y: 0 }], solids: [] }, V = (...a) => new THREE.Vector3(...a);
const { OUTFITS } = await import('../src/wardrobe/wearers.js'), { reach } = await import('../src/wardrobe/reach.js'), { actsOf } = await import('../src/life/acts.js');
const { createWander } = await import('../src/wander/walker.js'), { createLotus } = await import('../src/lotus/lotus.js'), { createDaisy } = await import('../src/daisy-home/daisy.js'), { createMetachan } = await import('../src/metachan/metachan.js');
const WHO = { wander: () => createWander(flat, 1), lotus: () => createLotus(() => 0, 1), daisy: () => createDaisy(() => 0, 1), metachan: () => createMetachan(() => 0, 1) };
const FEW = 80, HAND = new Set(['body', 'hands', 'hand', 'skin']), HEAD = /^(face|hair|front|under|flow|ear|inner|scalp|glow|halo|wing|ink)/;      // FEW: of about 2000 edges, a fold that touches a fingertip

// Which bone moves a corner most.
const main = (m, i) => { const { skinIndex: j, skinWeight: w } = m.geometry.attributes; let b = 0; for (let c = 1; c < 4; c++) if (w.getComponent(i, c) > w.getComponent(i, b)) b = c; return m.skeleton.bones[j.getComponent(i, b)].name; };
function cuts(her) {
  her.group.updateMatrixWorld(true); const all = []; her.group.traverse(m => { if (m.isSkinnedMesh && m.visible && m.material.side !== THREE.BackSide && !HEAD.test(m.name)) all.push(m); });
  const hands = all.filter(m => HAND.has(m.name)), skin = new Set(hands.map(m => m.geometry.attributes.position)), cloth = all.filter(m => !skin.has(m.geometry.attributes.position)), out = { sleeve: 0, other: 0, edges: 0 };
  const placed = m => { const { position: p } = m.geometry.attributes, a = m.geometry.index.array, done = new Uint8Array(p.count), P = Array(p.count); for (const i of a) if (!done[i]) { done[i] = 1; m.getVertexPosition(i, P[i] = V()); } return { m, a, P }; }, worn = cloth.map(placed);
  for (const side of 'LR') {
    const mine = new RegExp(`^(hand|finger|thumb).*${side}$`), arm = new RegExp(`^(upperArm|lowerArm|hand|cuff|finger|thumb).*${side}`), edges = [], box = new THREE.Box3(), had = new Set();
    for (const m of hands) { const a = m.geometry.index.array, P = new Map(), at = i => { if (!P.has(i)) { P.set(i, m.getVertexPosition(i, V())); box.expandByPoint(P.get(i)); } return P.get(i); }; for (let t = 0; t < a.length; t += 3) for (let e = 0; e < 3; e++) { const i = a[t + e], j = a[t + (e + 1) % 3], k = m.id + ':' + Math.min(i, j) + ':' + Math.max(i, j); if (had.has(k) || !mine.test(main(m, i)) || !mine.test(main(m, j))) continue; had.add(k); edges.push(new THREE.Line3(at(i), at(j))); } }
    assert(edges.length > 100, `hand ${side} is missing`); out.edges += edges.length; const boxes = edges.map(l => new THREE.Box3().setFromPoints([l.start, l.end])), hit = new Set(), tri = new THREE.Triangle(), b = new THREE.Box3(), ray = new THREE.Ray(), p = V();
    for (const { m, a, P } of worn) for (let t = 0; t < a.length; t += 3) {
      tri.set(P[a[t]], P[a[t + 1]], P[a[t + 2]]); b.setFromPoints([tri.a, tri.b, tri.c]); if (!b.intersectsBox(box)) continue; let kind;
      edges.forEach((l, e) => { if (hit.has(e) || !b.intersectsBox(boxes[e])) return; const long = l.distance(); if (long < 1e-6) return; ray.origin.copy(l.start); l.delta(ray.direction).divideScalar(long); if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, p) && p.distanceTo(l.start) <= long) { hit.add(e); out[kind ??= arm.test(main(m, a[t])) ? 'sleeve' : 'other']++; } });
    }
  }
  return out;
}

for (const who in WHO) {
  if (process.argv[2] && process.argv[2] !== who) continue; const her = await WHO[who](), own = her.closet.wears, player = { x: 0, y: 0, z: 0, facing: 0, speed: 0, vx: 0, vz: 0 }, light = { sum: new THREE.Color(1, 1, 1), dir: V(0, 1, 0) }, eye = V(0, 1.4, 3), acts = actsOf(her.motion);
  const go = (pose, n = 100) => { player.moves = { crouch: pose === 'crouch' ? 1 : 0, prone: 0, air: false, wind: 0 }; const chair = { at: [0, 0], f: 0, h: 0.45, facing: 0, pose: 'sit', zh: '' }; if (who !== 'wander') { her.place(0, 0, 0, 0); if (pose === 'sit') her.sit({ x: 0, y: 0, z: 0, facing: 0, h: 0.45, back: 0.4, wide: 0.62, deep: 0.5, front: 0.25, pose: 'sit' }); }
    for (let i = 0; i < n; i++) if (who === 'wander') her.update(1 / 60, player, pose === 'sit' ? { seat: chair, share: 1, up: false, from: { x: 0, y: 0, z: 0.4, facing: 0 } } : null, light, eye); else her.update(1 / 60, null, pose === 'crouch' ? { player, seating: null } : undefined); };
  for (const id of new Set([own, ...Object.keys(OUTFITS).filter(id => !OUTFITS[id].single)])) {
    assert(await her.wear(id)); const seen = {};
    for (const pose of ['stand', 'sit', 'crouch', 'wave']) { acts.drop(); acts.stop(); if (pose === 'wave') acts.play('wave', { long: Infinity }); go(pose === 'wave' ? 'sit' : pose); const n = cuts(her); seen[pose] = n.other; assert(n.other < FEW, `${who} in ${id}, ${pose}: ${n.other} edges of the hands go through the clothes; see src/wardrobe/reach.js`); if (who === 'daisy' && id === own) assert(n.sleeve < 10, `Daisy's cuff, ${pose}: ${n.sleeve}`); }
    acts.stop(); console.log(who, id, JSON.stringify(seen));
  }
  assert(await her.wear(own)); const M = her.motion.manner, lap = M.lapUp; await her.wear('coat'); assert(M.lapUp > lap); await her.wear(own); assert.equal(M.lapUp, lap);
}
// Pieces: the thickest one counts, and a robe worn as a top lies on the lap too.
assert.deepEqual(reach('wander', { outer: 'coat', bottom: 'knit' }, OUTFITS), reach('wander', 'coat', OUTFITS)); assert(reach('wander', { top: 'yukata' }, OUTFITS)[0] > 0); assert.equal(reach('wander', { top: 'knit' }, OUTFITS)[0], 0);
console.log('hands ok');
