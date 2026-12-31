// 屋外的水聲有多大：小溪整條都在響，小落差最響；瀑布遠遠就聽得到，越近越大聲。
// How loud the water outside is where you stand. A brook is no single spot: every metre of it is heard, each softer with its own distance, and the small falls more than the slow water between them.
// So it swells as you come to a small fall, also while the path keeps the same distance to the water, and goes on fading for a long way instead of being cut off after a few metres.
//
//   const hear = createHear({ line, quick, height, fall })      line: points [x, z, metres along it]; quick(s): metres a second; height(s): of the water; fall: [x, y, z]
//   hear(x, z)     { brook, fall }, each { at, much }. at: where it seems to come from, much: how loud, the distance already in it
import { clamp } from '../maths.js';

// 可以改：NEAR 是離多遠開始變小聲（公尺），越大傳得越遠。LOUD 是站在旁邊時多大聲。SLOW 是平緩的水比小落差小聲多少。STEEP 是遠近的差別有多大，1 最自然，越大走開時小聲得越快。
const NEAR = { brook: 1.6, fall: 6 }, LOUD = { brook: 0.8, fall: 0.9 }, SLOW = 0.1, HAZE = 45, STEEP = 1.45;
// Loses half with each doubling of the distance, and a little more far away, where trees and snow swallow it.
export const fades = (d, near) => Math.exp(-d / HAZE) / Math.hypot(1, d / near);

export function createHear({ line, quick, height, fall }) {
  const parts = []; let last = -9; for (const [x, z, s] of line) if (s - last >= 0.4) { last = s; const v = clamp((quick(s) - 0.35) / 0.55); parts.push({ at: [x, height(s) + 0.1, z], power: SLOW + (1 - SLOW) * v * v }); }
  const at = [0, 0, 0], sum = (x, z, f) => { let t = 0; for (const p of parts) t += f(p.power * fades(Math.hypot(p.at[0] - x, p.at[2] - z), NEAR.brook) ** 2, p); return t; };
  // Loudest beside a small fall: that is what LOUD stands for.
  const most = Math.max(...parts.map(p => sum(p.at[0], p.at[2], v => v)));
  return (x, z) => {
    at.fill(0); const all = sum(x, z, (v, p) => { const w = v * v; for (let i = 0; i < 3; i++) at[i] += p.at[i] * w; return v; }), heavy = sum(x, z, v => v * v);
    return { brook: { at: at.map(v => v / heavy), much: LOUD.brook * Math.sqrt(all / most) ** STEEP }, fall: { at: fall, much: LOUD.fall * fades(Math.hypot(fall[0] - x, fall[2] - z), NEAR.fall) ** STEEP } };
  };
}
