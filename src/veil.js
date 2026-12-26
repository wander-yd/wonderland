// 吊燈擋在你和鏡頭中間時，暫時縮起來。
// A lamp that hangs between you and the camera draws in to nothing while it is in the way: its corners move to the middle of the cord, which costs no drawing time. Which lamps: those on a cord (hung in src/house.js marks their vertices).
import { FLOOR_Y } from './layout.js';

export const MOST = 3, REACH = 0.34;                                   // how many can do so at once, and how close to the line from the camera to you, in metres, counts as in the way
export const HUNG = 32;                                                // added to the layer of what hangs (src/layers.js)
export const cords = l => ['pendant', 'paper'].includes(l.k);

// How much of the way from a to b passes a cord: 1 when it is right through it, 0 when it is clear. a, b: [x, y, z]; l: { x, z, y0 }.
export function inTheWay(a, b, l) {
  const dx = b[0] - a[0], dz = b[2] - a[2], d2 = dx * dx + dz * dz, t = d2 ? Math.max(0, Math.min(1, ((l.x - a[0]) * dx + (l.z - a[2]) * dz) / d2)) : 0;
  if (t > 0.92 || a[1] + (b[1] - a[1]) * t < l.y0 - 0.15) return 0;    // over your own head, or the line passes below the lamp
  return Math.max(0, Math.min(1, (REACH - Math.hypot(a[0] + dx * t - l.x, a[2] + dz * t - l.z)) / 0.12));
}

export function createVeil(uniform) {
  const share = new Map(); let known = [], from = null;
  const spots = list => list.filter(cords).map(l => ({ x: l.at[0], z: l.at[2], y0: FLOOR_Y[l.f ?? 1] + l.at[1] }));
  // lists: the lamps there are now, the house's and each look's. eye: the camera. you: your feet; tall: how high your eyes are. off: all stay, as when you look through your own eyes.
  return function update(dt, lists, eye, you, tall, off) {
    if (!from || lists.some((l, i) => l !== from[i])) { from = lists; known = lists.flatMap(spots); share.clear(); }
    for (const l of known) {
      const now = share.get(l) ?? 0, want = off || Math.hypot(l.x - eye.x, l.z - eye.z) > 9 ? 0 : Math.max(...[tall, tall * 0.55, 0.15].map(h => inTheWay([eye.x, eye.y, eye.z], [you.x, you.y + h, you.z], l)));
      const next = want > now ? Math.min(want, now + dt * 6) : Math.max(want, now - dt * 3); if (next) share.set(l, next); else share.delete(l);
    }
    const top = [...share].sort((a, b) => b[1] - a[1]); for (let i = 0; i < MOST; i++) { const [l, k] = top[i] ?? [null, 0]; uniform.set([l?.x ?? 0, l?.z ?? 0, k * k * (3 - 2 * k)], i * 3); }
  };
}
