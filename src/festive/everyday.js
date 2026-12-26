// 平時的樣子：深胡桃木的顏色，還有哪些家具和聖誕時不一樣。
// How the shared rooms look every day: dark walnut instead of light wood, and other sofas, shelves and plants. Christmas is the house as src/house.js builds it.
// Only the rooms that everybody shares change. The rooms with looks of their own keep their wood. No three.js here, so that the bake and the tests can use it.
import * as L from '../layout.js';
import { rgb } from '../shapes.js';
import { C } from '../colours.js';

// 可以改：左邊是聖誕時的顏色，右邊是平時的。只改右邊，不用重新烘焙。
const WOOD = {
  [C.floor]: 0x6e584b, [C.beam]: 0x5a4538, [C.rail]: 0x664d3e, [C.oak]: 0x7a5a47, [C.dark]: 0x4d392e, [C.ceiling]: 0x8f7763, 0x8d6243: 0x694e3e,       // floor, beams, rails, oak, dark wood, ceiling, stair doors
  [C.plaster]: 0xddd3c2, [C.stone]: 0xa29d98, 0xc4b8a8: 0x8f8a86, 0xb7a184: 0x6d3a3a, 0xa99275: 0x5e3030, [C.cream]: 0x6b5644, [C.iron]: 0x7d6236,       // walls, stone, hearth, curtains (two), cushions, iron lamps
};
const KITCHEN = {
  0x8a5f40: 0x6b4f3f, 0x82583b: 0x644a3a, 0x6b4730: 0x513c30, 0xa8825e: 0x7a573f, 0x7d583e: 0x573e2f, 0x7c543a: 0x644a3a, 0x84593c: 0x6b4f3f, 0xcdab8e: 0xa08d7e,       // cupboards, floor
  0x9c3a2c: 0x6a2a30, 0xa03c30: 0x6a2a30, 0x9a4a3c: 0x5a3a2c, 0xcbbb9d: 0x5a3a2c, 0xa3392b: 0x3b5048,                                              // red cloths, stools, the pot
};
const LAMP_FOOT = { 0x9c6b4a: 0xa98446 }, LIBRARY = 0x68766c;                    // 可以改：桌燈的燈座，還有書房牆的灰綠色
const MADE = new Set(['timber', 'oak', 'floor', 'ceiling', 'plaster', 'stone', 'linen', 'wool', 'metal', 'velvet', 'leather']);
const key = (r, g, b) => Math.round(r * 2000) * 4e6 + Math.round(g * 2000) * 2001 + Math.round(b * 2000), table = o => new Map(Object.entries(o).map(([k, v]) => [key(...rgb(+k)), rgb(v)]));
const wood = table(WOOD), kitchen = table({ ...WOOD, ...KITCHEN }), foot = table(LAMP_FOOT), green = rgb(LIBRARY);

// The rooms with a look of their own (src/rooms.js).
const OWN = new Set(['lotus', 'daisy', 'reserved', 'bedroom', 'game']), own = L.rooms.filter(r => OWN.has(r.id)), books = L.rooms.find(r => r.id === 'books').r;
const within = ([a, b, w, d], x, z, more = 0) => x > a - more && x < a + w + more && z > b - more && z < b + d + more;
// Whether a point belongs to the shared rooms. more: how far the other rooms reach beyond their walls, for a ceiling that goes on over them.
export const shared = (x, y, z, more = 0) => x > 0 && x < L.SIZE.w && z > 0 && z < L.SIZE.d && !own.some(r => r.f === (y > 2.9 ? 1 : 0) && within(r.r, x, z, more));

// The colours of finished shapes, every day: a Map from material to its list, only where something changes.
export function everydayColours(groups, inKitchen = false) {
  const out = new Map();
  for (const [mat, g] of Object.entries(groups)) {
    const colours = inKitchen ? kitchen : MADE.has(mat) ? wood : mat === 'plain' ? foot : null; if (!colours) continue; let list = null;
    for (let i = 0; i < g.col.length; i += 3) {
      let c = colours.get(key(g.col[i], g.col[i + 1], g.col[i + 2])); if (!c) continue;
      const [x, y, z] = [0, 1, 2].map(k => g.pos[i + k] + g.nor[i + k] * 0.05), high = mat === 'ceiling' || y > L.roofY(x) - 0.36;
      if (!inKitchen && !shared(x, y, z, high ? 0.31 : 0)) continue; if (mat === 'plaster' && y < 2.9 && within(books, x, z)) c = green;
      list ??= Float32Array.from(g.col); list.set(c, i);
    }
    if (list) out.set(mat, list);
  }
  return out;
}

// 可以改：沙發的布料和顏色。pal 是靠枕的顏色，由左到右。改顏色不用重新烘焙。
const VELVET = { mat: 'velvet', col: 0x75574a, pal: [0xb08a4a, 0xddd0b8, 0x5b6e78, 0xb08a4a] }, LEATHER = { mat: 'leather', col: 0x6c5145, pal: [0xb08a4a, 0xddd0b8, 0x5b6e78, 0xb08a4a] };
const READING = { mat: 'leather', col: 0x6c5145, pal: [0x5b6e78] }, BLUE = { mat: 'velvet', col: 0x4d5a80, pal: [0xb08a4a, 0xddd0b8, 0x7b5844, 0xb08a4a] };
// 可以改：書房的高書櫃，r 是 [x, z, 寬, 深]，h 是高。改完跑 npm run bake。
const CASES = [
  { f: 0, r: [0.12, 9.02, 0.35, 1.96], h: 0.75, k: 'shelf', face: 'e' }, { f: 0, r: [0.12, 8.27, 0.35, 0.73], h: 2.6, k: 'shelf', face: 'e' },
  { f: 0, r: [0.12, 11, 0.35, 0.86], h: 2.6, k: 'shelf', face: 'e' }, { f: 0, r: [3.62, 11.53, 1.38, 0.33], h: 2.6, k: 'shelf', face: 'n' },
];
// What takes the place of a line of `furniture` in layout.js: { gone, now, lay }. gone: true, or only what is made of these materials.
// now: the lines that stand there instead. lay: what lies on something else, so that nobody can bump into it. Nothing for what stays.
export function instead(f) {
  const [x, z, w, d] = f.r, y = L.FLOOR_Y[f.f]; if (f.kitchen || !shared(x + w / 2, y + 0.1, z + d / 2)) return null; const all = (...now) => ({ gone: true, now, lay: [] });
  if (f.id === 'low-case') return all(...CASES); if (f.id === 'book-wall') return all({ ...f, h: 2.6 });
  if (f.k === 'rug') return all({ ...f, art: 'persian', edge: 0x5b2a2c });
  if (f.k === 'pine') return all({ ...f, k: 'plant' });
  if (f.k === 'sofa') return all({ ...f, buttons: f.f ? BLUE : x < 5.1 ? READING : w * d < 1.55 ? LEATHER : VELVET });
  if (f.k === 'windowseat') return all({ ...f, pillows: [0x5b6e78, 0xb08a4a] });
  if (f.runner) return { gone: ['plaid'], now: [], lay: [{ ...f, k: 'runner', cloth: 0x8f7c64 }] };
  return null;
}
