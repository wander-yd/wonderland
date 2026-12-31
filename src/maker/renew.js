// 捏好之後，把舊的身體換成新的。
// Swaps someone's figure for one with another look, while they are at home or being played.
// build(look): makes the new figure. put(figure): takes it in, in place of the old one. Returns remake(look): asks that come while one is being made wait, and only the last of them counts.
export function renewer(build, put) {
  let wanted = null, running = null;
  return look => {
    wanted = { look }; return running ??= (async () => { try { while (wanted) { const { look } = wanted; wanted = null; const next = await build(look); if (wanted) discard(next.group); else put(next, look); } } finally { running = null; } })();
  };
}
// The new figure in what the old one wears. Clothes may be changed meanwhile, so it looks again.
export async function dressed(next, old) { const as = () => JSON.stringify(old().closet.wears); for (let i = 0; i < 4 && JSON.stringify(next.closet.wears) !== as(); i++) await next.wear(old().closet.wears); return next; }
export function discard(group) { group.removeFromParent(); group.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.lids?.dispose(); m.dispose(); } o.skeleton?.dispose(); }); }
// The box round someone's hair, in the frame of their head: { matrix, min, max }.
const boxes = new WeakMap(), HAIR = new Set(['hair', 'inner', 'slit', 'braid', 'bangs', 'sidehair', 'fronthair']);
export function hairBox({ group, bones, at }) {
  if (!boxes.has(group)) {
    const min = at.head.clone().setScalar(9), max = min.clone().setScalar(-9), p = min.clone(); group.traverse(o => { if (!o.isSkinnedMesh || !HAIR.has(o.name)) return; const { position } = o.geometry.attributes, I = o.geometry.index; for (let i = 0; i < I.count; i += 5) { p.fromBufferAttribute(position, I.getX(i)).sub(at.head); min.min(p); max.max(p); } });
    boxes.set(group, { min, max });
  }
  return { matrix: bones.head.matrixWorld, ...boxes.get(group) };
}
