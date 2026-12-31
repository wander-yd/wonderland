// 手和前臂下面那塊柔和的陰影：手靠近身體時才有，讓手看起來真的放在上面。
// The soft shade where forearms and hands lie on somebody: six round sticks that follow the arms. src/around.js darkens what is close under them.
//   const shade = createShade(fig, motion)
//   shade(k)          every picture, once the bones are where they will be drawn. k: how much of it, 0 to 1; 0 costs nothing
import * as THREE from 'three';
import { resting } from '../../around.js';

// 可以改：DEEP 是陰影有多深（0 是沒有，1 是最深）。FORE、PALM、FINGERS 是前臂、手掌、手指有多粗（公尺），越粗陰影越寬。
const DEEP = 1, FORE = 0.034, PALM = 0.03, FINGERS = 0.02;
const V = () => new THREE.Vector3(), elbow = V(), wrist = V(), knuckles = V(), ends = V();

export function createShade({ sun }, motion) {
  const { rig, size } = motion, { bones } = rig, { dark, limbs } = resting(sun);
  return k => {
    dark.value = DEEP * k; if (!k) return; let i = 0; const stick = (a, b, r, q = r) => { limbs.value[i++].set(a.x, a.y, a.z, r * size); limbs.value[i++].set(b.x, b.y, b.z, q * size); };
    for (const s of ['L', 'R']) {
      const hand = bones['hand' + s], f = rig.fingers?.sides[s]; elbow.setFromMatrixPosition(bones['lowerArm' + s].matrixWorld); wrist.setFromMatrixPosition(hand.matrixWorld);
      if (f) knuckles.copy(f.joints[6]).add(f.joints[9]).multiplyScalar(0.5); else knuckles.set(0, -0.085 * size, 0); knuckles.applyMatrix4(hand.matrixWorld);
      const middle = f?.list?.[7]; if (middle) ends.setFromMatrixPosition(middle.matrixWorld); else ends.copy(knuckles).sub(wrist).setLength(0.045 * size).add(knuckles);      // the middle of the fingers as they are bent now
      const thick = Math.min(motion.guard?.sleeve[s] ?? 1, FORE * size) / size; stick(elbow, wrist, thick, thick * 0.8); stick(wrist, knuckles, PALM * 0.9, PALM); stick(knuckles, ends, FINGERS * 1.2, FINGERS);
    }
  };
}
