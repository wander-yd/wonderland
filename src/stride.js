// 走路時，讓裙子跟着腿走，腿不會穿出來。
// Skirts while their wearer walks: the legs carry the cloth, so no leg comes through it. A leg that goes forward takes the front of the skirt
// along, a leg behind takes the back, and below and beside it the cloth follows less and less. Standing still, nothing changes.
import * as THREE from 'three';
const V = () => new THREE.Vector3();

// now: the skirt's knots in the hips' own frame, now[column][row], row 0 at the waist. radii: how thick a leg is at the hip, the knee, the ankle and the toes, with room for the cloth.
// down, beside: how much of the push the next knot below and the next column take over.
export function createStride({ bones }, now, radii, { down = 0.88, beside = 0.6 } = {}) {
  const N = now.length, R = now[0].length - 1, legs = ['L', 'R'].map(s => ({ up: bones['upperLeg' + s], low: bones['lowerLeg' + s], foot: bones['foot' + s], toe: bones['toe' + s], at: [V(), V(), V(), V()] })), q = new THREE.Quaternion();
  const cos = now.map((_, c) => Math.cos(c / N * Math.PI * 2)), out = [1, -1].map(side => ({ side, by: now.map(() => new Float32Array(R + 1)), next: new Float32Array(N) }));
  // How far forward (side 1) or back (side -1) the legs reach at this height and this far to the side, or null.
  function reach(x, y, side) {
    let far = null; const ball = (cx, cy, cz, r) => { const e = r * r - (x - cx) ** 2 - (y - cy) ** 2; if (e > 0) { const z = side * cz + Math.sqrt(e); if (far === null || z > far) far = z; } };
    for (const { at } of legs) for (let i = 0; i < 3; i++) for (let t = 0; t <= 1; t += 0.125) { const a = at[i], b = at[i + 1]; ball(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, radii[i] + (radii[i + 1] - radii[i]) * t); }
    return far;
  }
  const place = () => { for (const { up, low, foot, toe, at: [hip, knee, ankle, ball] } of legs) { hip.copy(up.position); knee.copy(low.position).applyQuaternion(up.quaternion).add(hip); q.copy(up.quaternion).multiply(low.quaternion); ankle.copy(foot.position).applyQuaternion(q).add(knee); ball.copy(toe.position).applyQuaternion(q.multiply(foot.quaternion)).add(ankle); } };
  // Lying face down, the cloth lies on the legs, and on the floor beside them, instead of standing out behind like a bell.
  const up = V(), REST = 0.012;
  function sink() {
    const lay = Math.max(0, Math.min(1, (up.set(0, 1, 0).applyQuaternion(bones.hips.quaternion).z - 0.6) / 0.35)); if (!lay) return; place();
    for (let i = 1; i <= R; i++) {
      let y = 0; for (let c = 0; c < N; c++) y += now[c][i].y / N;
      const high = [1, -1].map(side => Math.max(...legs.map(({ at: [hip, knee, ankle] }) => { const [a, b] = y > knee.y ? [hip, knee] : [knee, ankle], t = Math.max(0, Math.min(1, (a.y - y) / (a.y - b.y || 1))); return reach(a.x + (b.x - a.x) * t, Math.min(y, hip.y), side) ?? radii[1]; })) + REST);
      for (let c = 0; c < N; c++) { const p = now[c][i], side = p.z < 0 ? -1 : 1, over = Math.max(0, side * p.z - high[side < 0 ? 1 : 0]); p.z -= side * over * lay; p.x += Math.sign(p.x) * over * 0.3 * lay; }
    }
  }
  // amount: 0 standing still, 1 in full stride. The legs themselves say how far they reach, so a slow step pushes the cloth in full too; only the first moment of it is eased. behind: the same for the back of the skirt, where something else holds up the front.
  const full = v => Math.min(1, v * 4);
  return (amount, behind = amount) => {
    amount = full(amount); behind = full(behind);
    if (Math.max(amount, behind) < 0.02) return sink();
    place();
    for (const { side, by, next } of out) {
      for (let c = 0; c < N; c++) { by[c].fill(0); if (cos[c] * side < 0.05) continue; for (let i = 1; i <= R; i++) { const p = now[c][i], far = reach(p.x, p.y, side); if (far !== null) by[c][i] = Math.max(0, far - side * p.z); } }
      for (let c = 0; c < N; c++) { for (let i = 2; i <= R; i++) by[c][i] = Math.max(by[c][i], by[c][i - 1] * down); for (let i = R - 1; i > 0; i--) by[c][i] = Math.max(by[c][i], by[c][i + 1] * 0.45); }
      for (let i = 1; i <= R; i++) for (let pass = 0; pass < 3; pass++) { for (let c = 0; c < N; c++) next[c] = Math.max(by[c][i], beside * Math.max(by[(c + 1) % N][i], by[(c + N - 1) % N][i])); for (let c = 0; c < N; c++) by[c][i] = next[c]; }
      for (let c = 0; c < N; c++) for (let i = 1; i <= R; i++) now[c][i].z += side * by[c][i] * (side > 0 ? amount : behind);
    }
    sink();
  };
}
