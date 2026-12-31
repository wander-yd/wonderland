// 記住一個人現在這一刻的樣子，讓後面幾十個畫面慢慢算衣服和頭髮時，身體不會跑掉。
// Somebody at one moment: where every bone is, kept apart from the figure, so that cloth and hair can be worked out over many pictures.
//
//   const still = stillOf(group)      still.at(bone) => its matrix in the world;  still.turn(bone) => its turn;  still.put(bone, matrix)
//   momentOf(group, pose)             the same for a pose that they only take for this: pose() may move any bone, and all is put back
//   yield* turnsOf(mesh, still)       for each point of a mesh the matrix that skinning gives it, 12 numbers each;  go(...) uses one, back(...) undoes it
import * as THREE from 'three';

export function stillOf(group) {
  const all = new Map(); group.updateMatrixWorld(true); group.traverse(o => { if (o.isBone || o === group) all.set(o, o.matrixWorld.clone()); });
  const at = b => all.get(b) ?? b.matrixWorld;
  const still = { at, spot: (b, out) => out.setFromMatrixPosition(at(b)), turn: (b, out = new THREE.Quaternion()) => { at(b).decompose(new THREE.Vector3(), out, new THREE.Vector3()); return out; }, known: new Map(), lies: new Map(), put(b, m) { all.set(b, m); still.known.clear(); }, size: new THREE.Vector3().setFromMatrixScale(group.matrixWorld).x };
  return still;
}

export function momentOf(group, pose) {
  const was = []; group.traverse(o => { if (o.isBone) was.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
  pose(); const still = stillOf(group); for (const [o, p, q, s] of was) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } group.updateMatrixWorld(true); return still;
}

export function* turnsOf(mesh, still) {
  if (still.known.has(mesh)) return still.known.get(mesh);
  const { skinIndex: I, skinWeight: W, position: P } = mesh.geometry.attributes, m = new THREE.Matrix4(), B = mesh.skeleton.bones.map((b, i) => m.multiplyMatrices(still.at(b), mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix).elements.slice()), out = new Float32Array(P.count * 12);
  still.known.set(mesh, out); yield;
  for (let v = 0; v < P.count; v++) {
    if (v % 3000 === 2999) yield;
    let sum = 0; for (let k = 0; k < 4; k++) sum += W.getComponent(v, k);
    for (let k = 0; k < 4; k++) { const w = W.getComponent(v, k) / (sum || 1); if (!w) continue; const e = B[I.getComponent(v, k)]; if (!e) continue; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) out[v * 12 + c * 3 + r] += w * e[c * 4 + r]; }
  }
  return out;
}
export function go(M, v, x, y, z, o, i) { const m = v * 12; o[i] = M[m] * x + M[m + 3] * y + M[m + 6] * z + M[m + 9]; o[i + 1] = M[m + 1] * x + M[m + 4] * y + M[m + 7] * z + M[m + 10]; o[i + 2] = M[m + 2] * x + M[m + 5] * y + M[m + 8] * z + M[m + 11]; }
export function back(M, v, x, y, z, o, i) {
  const m = v * 12, a = M[m], b = M[m + 3], c = M[m + 6], d = M[m + 1], e = M[m + 4], f = M[m + 7], g = M[m + 2], h = M[m + 5], k = M[m + 8]; x -= M[m + 9]; y -= M[m + 10]; z -= M[m + 11];
  const A = e * k - f * h, B = f * g - d * k, C = d * h - e * g, D = a * A + b * B + c * C || 1e-12;
  o[i] = (A * x + (c * h - b * k) * y + (b * f - c * e) * z) / D; o[i + 1] = (B * x + (a * k - c * g) * y + (c * d - a * f) * z) / D; o[i + 2] = (C * x + (b * g - a * h) * y + (a * e - b * d) * z) / D;
}
