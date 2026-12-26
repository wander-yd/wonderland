// 太陽的位置，和白天的光怎麼存起來。
// Where the sun stands, and how the light of the day is packed. No drawing here: the bake (tools/day.mjs) and the page both use it.
const toward = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
// x runs east, z runs south. In winter the sun stays low, so it comes in through the windows.
export const SUNS = { morning: toward(0.88, 0.36, 0.3), noon: toward(-0.28, 0.56, 0.78) };
export const SNOW = 0.65, FULL = 2;          // how bright the snow is beside the sky. FULL: the most light that fits
// Each value is one letter, 64 steps, as a root so that dark places get the finer ones.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', STEP = new Uint8Array(128); [...LETTERS].forEach((c, i) => { STEP[c.charCodeAt(0)] = Math.round(i * 255 / 63); });
export const pack = list => { let s = ''; for (const v of list) s += LETTERS[Math.round(63 * Math.sqrt(Math.min(1, Math.max(0, v) / FULL)))]; return s; };
// { sky, morning, noon }, a text each, to four bytes for each vertex, ready for the graphics chip.
export function unpack({ sky, morning, noon }) {
  const n = sky.length, a = new Uint8Array(n * 4); [sky, morning, noon].forEach((t, k) => { for (let i = 0; i < n; i++) a[i * 4 + k] = STEP[t.charCodeAt(i)]; }); return a;
}
