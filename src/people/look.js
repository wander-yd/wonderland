// 看人和眨眼：頭會慢慢轉向走近的人，眼睛隔一會兒眨一下。四位人形角色共用。
// Looking and blinking, for everyone with a neck and eyelids. No house in here: who to look at comes in as a point.
import * as THREE from 'three';
import { clamp, turn, D } from '../maths.js';

// 可以改：NEAR 是走到幾公尺內會看你，SEES 是能看到多側面的人，往左右各幾度。
export const NEAR = 3.2, SEES = 115 * D;
// 可以改：HELPS 是頭轉到底還看不到時，上半身最多再幫忙轉幾度。
const HELPS = 18;

// 可以改：頭從一邊肩膀轉到另一邊，相差幾度以上時要先回到正面，才不會甩頭。
const OVER = 75;

// who.far: seen from further than NEAR, such as somebody who speaks. The head follows within what a neck can do. most: how far round, in degrees, and low: the same in the lowest level of detail.
// pull, slow: the spring that turns it. neck: the neck's share of the turn, the head has the rest. chest: how much the chest helps, later than the head.
export function createGaze({ bones }, motion, { most = 52, low = 28, pull = 22, slow = 9.4, neck = 0.32, chest = 0.12 } = {}) {
  // yaw, pitch: where the head is turned. on: somebody is being looked at. allow: false keeps the head still. from: which way the body faced then. eyes: [side, up] for eyes that move, -1 to 1 and more; they get there before the head.
  // still: the head lies on a pillow, so only the eyes move.
  const gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0, chest: 0, on: false, from: null, eyes: null, allow: true, still: false, look }, back = new THREE.Matrix4(), eye = new THREE.Vector3(), front = new THREE.Vector3();
  function look(dt, who, facing, lowest = false) {
    gaze.on = false; gaze.eyes = null;
    if (motion.hold || motion.live?.head) { Object.assign(gaze, { yaw: 0, pitch: 0, vy: 0, vp: 0, chest: 0 }); motion.twist = 0; Object.assign(turned, { on: false, neck: [0, 0], head: [0, 0] }); return; }      // posed by hand: the head stays as it was put
    let yaw = 0, pitch = 0;
    if (who && gaze.allow && gaze.still) {
      eye.set(who.x, who.y, who.z).applyMatrix4(back.copy(bones.head.matrixWorld).invert()); const a = Math.atan2(eye.x, eye.z), b = Math.atan2(eye.y - 0.06, Math.hypot(eye.x, eye.z)); if (eye.length() < (who.far ?? NEAR) && Math.abs(a) < 50 * D && Math.abs(b) < 40 * D) { gaze.on = true; gaze.eyes = [a / (30 * D), b / (18 * D)]; }
    } else if (who && gaze.allow) {
      bones.head.getWorldPosition(eye); const dx = who.x - eye.x, dz = who.z - eye.z, flat = Math.hypot(dx, dz), a = turn(Math.atan2(dx, dz) - facing);
      if (flat < (who.far ?? NEAR) && Math.abs(a) < SEES) { const end = (lowest ? low : most + HELPS) * D; gaze.on = true; 
        // Where the head points without looking: a gesture may have bent it over a book. That is taken off, so that they really look up, but not a nod. (Its matrix is fresh: getWorldPosition made it.)
        front.setFromMatrixColumn(bones.head.matrixWorld, 2); const has = clamp(turn(Math.atan2(front.x, front.z) - facing) - gaze.chest, -40 * D, 40 * D), bent = clamp(-Math.asin(clamp(front.y, -1, 1)), -40 * D, 40 * D) - (motion.nods ?? 0) * D;
        yaw = clamp(a - has, -end, end); pitch = clamp(-Math.atan2(who.y - eye.y - 0.06, flat), -22 * D, 20 * D) - bent; gaze.eyes = [(a - has - gaze.yaw) / (30 * D), (gaze.pitch - pitch) / (18 * D)]; }
    }
    // From one shoulder to the other only by way of the middle: whoever turns their back on somebody would throw their head round to see them again on the other side.
    if (yaw * gaze.yaw < 0 && Math.abs(yaw - gaze.yaw) > OVER * D) yaw = pitch = 0;
    // The head stays on whom it looks at while the body turns under it, or it would be thrown past them and back.
    if (gaze.on) { if (gaze.from !== null) { const end = (most + HELPS) * D; gaze.yaw = clamp(gaze.yaw - turn(facing - gaze.from), -end, end); } gaze.from = facing; } else gaze.from = null;
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { gaze.vy += ((yaw - gaze.yaw) * pull - gaze.vy * slow) * h; gaze.vp += ((pitch - gaze.pitch) * pull - gaze.vp * slow) * h; gaze.yaw += gaze.vy * h; gaze.pitch += gaze.vp * h; if (chest) gaze.chest += (Math.sign(gaze.yaw) * Math.max(Math.abs(gaze.yaw) * chest, Math.abs(gaze.yaw) - most * D) - gaze.chest) * 3 * h; }
    const rest = clamp(gaze.yaw - gaze.chest, -most * D, most * D); motion.twist = gaze.chest;      // motion.js turns the chest in the next picture, before the arms, so that hands stay where they lie
    turned.on = gaze.on; turned.neck = [gaze.pitch * 0.3, rest * neck]; turned.head = [gaze.pitch * 0.7, rest * (1 - neck)]; turned.add(1);
  }
  // How far the look has turned neck and head in the last picture. A hand that goes to the face is placed before the look comes on top: src/life/acts.js adds it for that sum, and takes it off again.
  const turned = motion.turned = { on: false, neck: [0, 0], head: [0, 0], add(k) { for (const n of ['neck', 'head']) { bones[n].rotation.x += turned[n][0] * k; bones[n].rotation.y += turned[n][1] * k; } } };
  return gaze;
}

// 可以改：first 是第一次眨眼前等幾秒，long 是閉多久，least 和 more 是兩次之間至少等幾秒、最多再加幾秒，twice 是連眨兩下的機會（1 是每次）。
export function createBlink(shut, { first = 2.2, long = 0.13, least = 2.4, more = 3.8, twice = 0.15, again = 0.28 } = {}) {
  let next = first, left = 0;
  // closed: the eyes are kept shut by something else, like sleep or a yawn.
  return (dt, closed = false) => { if ((next -= dt) < 0) { left = long; next = Math.random() < twice ? again : least + Math.random() * more; } left -= dt; shut(left > 0 || closed); };
}
