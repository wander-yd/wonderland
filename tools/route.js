// 固定的路線：每次都用同樣的方式走過全屋，用來比較改動前後的速度和畫面。
// The same walk through the whole house every time: tools/same.cjs records what happens on it, tools/speed.html how long each picture takes.
// It drives a house that was opened with ?still, one picture at a time, by its own input. Chance is the same every time too (lucky()).
//
//   const go = createRoute(window.wonderland); for (const name in STRETCHES) while (go(name)) { ... }      one call of go() is one step of the house
//
// 可以改：STRETCHES 是每一段經過的點 [x, z]。點要走得到，不然會跳過去，並記在 go.lost。
export const STRETCHES = {
  arrive: [[6, 11], [6.45, 9.45], [7.8, 9], [8.1, 8.55], [8.85, 8.55]],
  kitchen: [[8.55, 8.55], [7.8, 5.85], [8.25, 4.8], [12.45, 4.65], [13.05, 3], [14.55, 1.5], [12.9, 3.3], [12.9, 9.15]],
  game: [[12.9, 6], [11.85, 6], [9.75, 5.1], [5.7, 5.7], [4.95, 6.15], [3.75, 2.5], [4.5, 5.85], [5.55, 8.25], [5.1, 8.7], [2.25, 8.7]],
  stairs: [[5.55, 8.55], [6.3, 6], [9.6, 4.8], [11.25, 4.5], [11.1, 1.8], [8.1, 1.5], [8.1, 1.05]],
  lotus: [[6, 2.85], [5.7, 9], [4.65, 9.15]],
  metachan: [[5.7, 9], [5.4, 6.9], [4.8, 6.9]],
  bath: [[5.7, 6.6], [5.4, 4.5], [3.6, 4.8]],
  daisy: [[5.7, 4.35], [5.4, 2.25], [4.65, 2.25]],
  wander: [[5.4, 2.25], [7.5, 1.35], [8.4, 0.6], [12.6, 0.75], [12.9, 1.05], [13.2, 6.4], [13.2, 8.2], [15.15, 8.55]],
  down: [[13.5, 8.1], [13.2, 7.05], [12.6, 0.9], [12.15, 0.6], [8.1, 0.75], [8.25, 1.65], [11.25, 1.95], [11.1, 4.8], [7.8, 5.4], [8.1, 7.05], [8.55, 8.55], [8.85, 8.55]],
};
export const DT = 1 / 60, TURN = 240;                         // seconds a step, and how many steps the look round at the end of a stretch takes

// Put this in a page before its own scripts: Math.random() then gives the same row of numbers every time.
export const lucky = (win = globalThis, seed = 7) => { let s = seed; win.Math.random = () => { let t = (s = (s + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function createRoute(w, run = true) {
  const { player, camera, input } = w; let name = '', left = [], round = 0, long = 0, go = null; const lost = [];
  const read = input.read; input.read = dt => go ?? read(dt);
  function step(to) {
    if (to !== name) { name = to; left = [...STRETCHES[to]]; round = 0; long = 0; }
    if (left.length) {
      const [x, z] = left[0], dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
      if (d < 0.18) { left.shift(); long = 0; }
      else if (++long > 600) { lost.push([name, x, z]); player.x = x; player.z = z; left.shift(); long = 0; }
      go = d ? { x: dx / d, z: dz / d, run: run && d > 0.8, rise: 0 } : { x: 0, z: 0, run: false, rise: 0 };
      const by = player.facing + Math.PI - camera.yaw; camera.yaw += Math.atan2(Math.sin(by), Math.cos(by)) * 0.06;
    } else if (round++ < TURN) { go = { x: 0, z: 0, run: false, rise: 0 }; camera.yaw += Math.PI * 2 / TURN; }
    else { go = null; return false; }
    w.step(DT); return true;
  }
  return Object.assign(step, { lost, end() { input.read = read; go = null; } });
}
