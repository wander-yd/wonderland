// Lumo 的毛往哪裏長：從鼻子一路順到尾巴，再順着腳往下。
// Where on him the hair runs: a coordinate for each point of the body, from its nose to its tail and round it. Patterns of fur need it: a flat picture laid over a round body crosses itself where it turns away.
// It comes from his bones: each has a piece of the way and an up, and a point follows them by its weights, so it runs on smoothly where one piece meets the next.
import * as THREE from 'three';

// The way of the hair as a line, nose first: [bone, from, to] in metres at rest. A leg begins as far along as the body is there.
const HEAD = 0.215;
export function hairway(at, nose = 0.262) {
  const v = a => new THREE.Vector3(0, a[1], a[2]), chain = [['head', [0, HEAD, nose], [0, HEAD, at.head[2] - 0.05]], ['neck', [0, at.head[1] + 0.02, at.neck[2] - 0.01], at.neck], ['chest', at.neck, at.chest], ['hips', at.chest, at.tail1]];
  for (let i = 1; i < 6; i++) chain.push(['tail' + i, at['tail' + i], at['tail' + (i + 1)] ?? [0, at.tail5[1] - 0.015, at.tail5[2] - 0.06]]);
  const ways = {}; let gone = 0; for (const [name, a, b] of chain) { const from = v(a), way = v(b).sub(from), long = way.length(); way.divideScalar(long); ways[name] = { from, way, up: new THREE.Vector3(0, -way.z, way.y), gone }; gone += long; }
  for (const [leg, on] of [['foreL', 'chest'], ['foreR', 'chest'], ['hindL', 'hips'], ['hindR', 'hips']]) ways[leg] = { from: new THREE.Vector3(...at[leg]), way: new THREE.Vector3(0, -1, 0), up: new THREE.Vector3(0, 0, -1), gone: ways[on].gone + 0.03 };
  return ways;
}
// Gives the body its attribute `hairs`: how far along, and how far from the middle to the side and up. bones: their names in the order of skinIndex.
export function comb(g, bones, at) {
  const ways = hairway(at), { position: P, skinIndex: J, skinWeight: W } = g.attributes, out = new Float32Array(P.count * 3), p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); let all = 0, a = 0, x = 0, y = 0;
    for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c), o = w && ways[bones[J.getComponent(i, c)]]; if (!o) continue; q.copy(p).sub(o.from); all += w; a += w * (o.gone + q.dot(o.way)); x += w * q.x; y += w * q.dot(o.up); }
    if (all) { out[i * 3] = a / all; out[i * 3 + 1] = x / all; out[i * 3 + 2] = y / all; }
  }
  g.setAttribute('hairs', new THREE.BufferAttribute(out, 3)); return ways;
}
