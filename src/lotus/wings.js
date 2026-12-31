// 燕尾蝶翅膀：站着時張開，坐下時收起。
// The swallowtail wings: open while she stands, moving slowly as if breathing; folded upright and flat behind her back when she sits.
import { mix, D } from '../maths.js';

export function createWings({ bones, at }) {
  let time = 0; const parts = [['L', 1], ['R', -1]].flatMap(([s, k]) => [{ b: bones['wing' + s], k, up: 25, flat: 17, size: 0.8, back: -0.150 }, { b: bones['tail' + s], k, up: 112, flat: 19, size: 0.72, back: -0.128 }]); for (const p of parts) { p.b.rotation.order = 'ZYX'; p.home = p.b.position.clone(); }
  // fold: 0 open, 1 folded. calm: 0 keeps them still.
  // small: how much of them is gone, for somebody who lies on them or beside a headboard.
  function update(dt, fold, calm = 1, small = 0) {
    time += dt; const beat = (3.2 * Math.sin(time * 0.85) + 1.3 * Math.sin(time * 0.37 + 1)) * calm * (1 - 0.8 * fold);
    for (const { b, k, up, flat, size, back, home } of parts) { b.rotation.set(0, k * (mix(0, -flat, fold) + beat) * D, k * up * fold * D); b.scale.setScalar(mix(1, size, fold) * (1 - small)); b.position.copy(home); b.position.z += back * fold; }
  }
  return { update };
}
