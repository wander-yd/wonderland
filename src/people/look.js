// 看人和眨眼：頭會慢慢轉向走近的人，眼睛隔一會兒眨一下。四位人形角色共用。
// Looking and blinking, for everyone with a neck and eyelids. No house in here: who to look at comes in as a point.
import * as THREE from 'three';

export const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// 可以改：NEAR 是走到幾公尺內會看你，SEES 是能看到多側面的人，往左右各幾度。
export const NEAR = 3.2, SEES = 115 * D;

// The head follows within what a neck can do. most: how far round, in degrees, and low: the same in the lowest level of detail.
// pull, slow: the spring that turns it. neck: the neck's share of the turn, the head has the rest. chest: how much the chest helps, later than the head.
export function createGaze({ bones }, motion, { most = 52, low = 28, pull = 22, slow = 9.4, neck = 0.32, chest = 0 } = {}) {
  // yaw, pitch: where the head is turned. on: somebody is being looked at. allow: false keeps the head still. eyes: [side, up] for eyes that move, -1 to 1 and more; they get there before the head.
  const gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0, chest: 0, on: false, eyes: null, allow: true, look }, eye = new THREE.Vector3();
  function look(dt, who, facing, lowest = false) {
    gaze.on = false; gaze.eyes = null;
    if (motion.hold || motion.live?.head) { Object.assign(gaze, { yaw: 0, pitch: 0, vy: 0, vp: 0, chest: 0 }); return; }      // posed by hand: the head stays as it was put
    let yaw = 0, pitch = 0;
    if (who && gaze.allow) {
      bones.head.getWorldPosition(eye); const dx = who.x - eye.x, dz = who.z - eye.z, flat = Math.hypot(dx, dz), a = turn(Math.atan2(dx, dz) - facing);
      if (flat < NEAR && Math.abs(a) < SEES) { const end = (lowest ? low : most) * D; gaze.on = true; yaw = clamp(a, -end, end); pitch = clamp(-Math.atan2(who.y - eye.y - 0.06, flat), -22 * D, 20 * D); gaze.eyes = [(a - gaze.yaw) / (30 * D), (gaze.pitch - pitch) / (18 * D)]; }
    }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { gaze.vy += ((yaw - gaze.yaw) * pull - gaze.vy * slow) * h; gaze.vp += ((pitch - gaze.pitch) * pull - gaze.vp * slow) * h; gaze.yaw += gaze.vy * h; gaze.pitch += gaze.vp * h; if (chest) gaze.chest += (gaze.yaw * chest - gaze.chest) * 2.2 * h; }
    const rest = gaze.yaw - gaze.chest; if (chest) bones.chest.rotation.y += gaze.chest;
    bones.neck.rotation.y += rest * neck; bones.head.rotation.y += rest * (1 - neck); bones.neck.rotation.x += gaze.pitch * 0.3; bones.head.rotation.x += gaze.pitch * 0.7;
  }
  return gaze;
}

// 可以改：first 是第一次眨眼前等幾秒，long 是閉多久，least 和 more 是兩次之間至少等幾秒、最多再加幾秒，twice 是連眨兩下的機會（1 是每次）。
export function createBlink(shut, { first = 2.2, long = 0.13, least = 2.4, more = 3.8, twice = 0.15, again = 0.28 } = {}) {
  let next = first, left = 0;
  // closed: the eyes are kept shut by something else, like sleep or a yawn.
  return (dt, closed = false) => { if ((next -= dt) < 0) { left = long; next = Math.random() < twice ? again : least + Math.random() * more; } left -= dt; shut(left > 0 || closed); };
}
