// 用手做事時的鏡頭：移到自己的眼睛、低頭看着手，做完回到原來的地方。切菜和煮湯都用。
// The view while your hands work at something in one place: over to your own eyes, looking down, and back again afterwards.
//   const eyes = createEyes({ camera, may })     may(): whether nothing else has the view, such as clothes or posing
//   eyes.begin({ ahead, pitch })                 ahead(): where to look, asked for in every picture on the way
//   eyes.end(walks, gone)                        walks: somebody walks off, so the view keeps its direction. gone: they are somewhere else already
//   eyes.turned(), eyes.walked()                 somebody turns the view themselves; somebody walks while it goes back
//   eyes.glide(yaw)                              over to another place meanwhile
//   eyes.step(dt, on)                            on: whether somebody is at it
import { turn, smooth } from '../maths.js';

// 可以改：OVER 是鏡頭移過去要幾秒。
const OVER = 0.55;

export function createEyes({ camera, may }) {
  let before = null, late = null, back = null, glide = null, from = null, over = 0;
  const home = b => { camera.zoom = b.zoom; back = { pitch: b.pitch, yaw: b.yaw, t: OVER }; };
  return {
    get moving() { return over > 0; },
    begin({ ahead, pitch }) { before = late ?? { zoom: camera.zoom, pitch: camera.pitch, yaw: camera.yaw }; late = back = glide = null; from = { yaw: camera.yaw, pitch: camera.pitch, dist: camera.dist, ahead, down: pitch }; over = OVER; },
    end(walks = false, gone = false) { camera.least = 0; if (before && (over > 0 || camera.zoom < 1)) { if (walks || gone) before.yaw = null; if (may()) home(before); else late = { ...before, left: camera.zoom }; } before = null; over = 0; },
    turned() { if (from) from.free = true; glide = null; }, walked() { if (back) back.yaw = null; }, glide(yaw) { glide = { yaw, t: 1.2 }; },
    step(dt, on) {
      // Another page has the view (clothes, posing): it gives back what it found, and then the view from before the work comes back.
      if (late && may()) { if (camera.zoom < 1 || camera.zoom === late.left) home(late); late = null; }
      if (back) { back.t -= dt; const k = 1 - Math.exp(-dt * 7); camera.pitch += (back.pitch - camera.pitch) * k; if (back.yaw !== null) camera.yaw += turn(back.yaw - camera.yaw) * k; if (back.t <= 0 || on) back = null; }
      if (!on) return;
      // Whoever turns the view meanwhile has its direction; it still goes all the way to the eyes.
      if (over > 0) {
        over = Math.max(0, over - dt); const k = smooth(1 - over / OVER); if (!from.free) { camera.yaw = from.yaw + turn(from.ahead() - from.yaw) * k; camera.pitch = from.pitch + (from.down - from.pitch) * k; } if (from.dist > 0) { camera.least = 0.05; camera.zoom = k < 0.8 ? Math.max(0.1, from.dist * (1 - k / 0.8)) : 0; } if (!over) { camera.zoom = 0; camera.least = 0; }
      }
      if (glide) { camera.yaw += turn(glide.yaw - camera.yaw) * (1 - Math.exp(-dt * 6)); if ((glide.t -= dt) <= 0) glide = null; }
    },
  };
}
