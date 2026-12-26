// 平時才有的家具：釘扣沙發、高背椅、圓葉盆栽，還有地毯和靠枕。
// The furniture that stands in the shared rooms every day, as shapes. No three.js here, so the bake and the tests can use it.
import { Shapes } from '../shapes.js';
import { FLOOR_Y } from '../layout.js';
import { furnitureShapes } from '../house.js';
import { everydayColours } from './everyday.js';

// swaps: from buildHouse.
export function everydayShapes({ swaps }) {
  const s = new Shapes(); for (const { now, lay } of swaps) for (const f of [...now, ...lay]) (f.buttons ? chesterfield : f.k === 'plant' ? plant : furnitureShapes)(s, f);
  for (const [mat, list] of everydayColours(s.groups)) s.groups[mat].col = Array.from(list);
  return s;
}

// Everything that stops light in the house every day.
export function everydayStops({ occluders, swaps }, shapes) { const gone = i => swaps.some(({ blocks: [a, b] }) => i >= a && i < b); return [...occluders.filter((_, i) => !gone(i)), ...shapes.occluders]; }

const darker = c => [16, 8, 0].reduce((v, k) => v | (c >> k & 255) * 0.55 << k, 0);
// A round roll from a to b, along x or z.
function roll(s, a, b, r, mat, col) { const X = a[0] === b[0] ? r : 0, Z = r - X; s.puff(Math.min(a[0], b[0]) - X, a[1] - r, Math.min(a[2], b[2]) - Z, Math.max(a[0], b[0]) + X, a[1] + r, Math.max(a[2], b[2]) + Z, mat, col, 3, 12); }
// A sofa with rolled arms and buttons. One that is less than a metre wide becomes a wing chair. The cushions are as high as those of the other sofas (seats in layout.js).
function chesterfield(s, f) {
  const [x, z, w, d] = f.r, y = FLOOR_Y[f.f], X = x + w, Z = z + d, { mat, col, pal } = f.buttons, long = f.back === 'n' || f.back === 's', one = w < 1 && d < 1;
  for (const a of [x + 0.05, X - 0.11]) for (const b of [z + 0.05, Z - 0.11]) s.lathe(a + 0.03, b + 0.03, [[0.022, y], [0.034, y + 0.05], [0.026, y + 0.07], [0.036, y + 0.13]], 'timber', 0x3a2a20, 8);
  s.box(x + 0.03, y + 0.12, z + 0.03, X - 0.03, y + 0.29, Z - 0.03, mat, col);
  // 可以改：arm 是扶手的寬，top 是椅背的高，at 是扶手的高。改完跑 npm run bake。
  const B = { n: [x, z, X, z + 0.2], s: [x, Z - 0.2, X, Z], w: [x, z, x + 0.2, Z], e: [X - 0.2, z, X, Z] }[f.back], arm = 0.17, top = one ? 1.08 : 0.74, at = one ? 0.62 : 0.68;
  s.puff(B[0], y + 0.12, B[1], B[2], y + top + 0.04, B[3], mat, col, 8);
  if (long) { const c = (B[1] + B[3]) / 2; roll(s, [x + 0.02, y + top, c], [X - 0.02, y + top, c], 0.095, mat, col); } else { const c = (B[0] + B[2]) / 2; roll(s, [c, y + top, z + 0.02], [c, y + top, Z - 0.02], 0.095, mat, col); }
  for (const e of [0, 1]) {
    const a = long ? [e ? X - arm : x, z, e ? X : x + arm, Z] : [x, e ? Z - arm : z, X, e ? Z : z + arm], c = long ? (a[0] + a[2]) / 2 : (a[1] + a[3]) / 2, h = y + at - 0.04;
    s.puff(a[0], y + 0.12, a[1], a[2], h, a[3], mat, col, 8); if (long) roll(s, [c, h, z + 0.02], [c, h, Z], 0.095, mat, col); else roll(s, [x, h, c], [X - 0.02, h, c], 0.095, mat, col);
    if (one) { const k = long ? [a[0] + 0.03, f.back === 'n' ? z + 0.05 : Z - 0.42, a[2] - 0.03, f.back === 'n' ? z + 0.42 : Z - 0.05] : a; s.puff(k[0], y + 0.5, k[1], k[2], y + 1.05, k[3], mat, col, 4); }      // the wings
  }
  const L0 = (long ? x : z) + arm, L1 = (long ? X : Z) - arm, n = Math.max(1, Math.round((L1 - L0) / 0.8)), first = f.back === 'n' || f.back === 'w', lo = long ? z : x, hi = long ? Z : X, c0 = first ? lo + 0.18 : lo, c1 = first ? hi : hi - 0.18;
  // along: from a to b along the seat. deep: from the back to the front.
  const soft = (a, b, y0, y1, c, e, ...more) => long ? s.puff(a, y0, c, b, y1, e, ...more) : s.puff(c, y0, a, e, y1, b, ...more);
  for (let i = 0; i < n; i++) soft(L0 + (L1 - L0) * i / n, L0 + (L1 - L0) * (i + 1) / n, y + 0.26, y + 0.47, c0, c1, mat, col, 7);
  const face = first ? c0 : c1, dir = first ? 1 : -1, m = Math.round((L1 - L0) / 0.19), knob = 0.016;
  for (let r = 0; r < (one ? 4 : 2); r++) for (let i = 0; i < m; i++) { const c = L0 + (L1 - L0) * (i + (r % 2 ? 1 : 0.5)) / m, h = y + 0.56 + r * 0.115, a = face - knob + dir * 0.012; if (c < L1 - 0.03) soft(c - knob, c + knob, h - knob, h + knob, a, a + 2 * knob, 'plain', darker(col), 2, 5); }
  (one ? [0.5] : n > 2 ? [0.1, 0.3, 0.88] : [0.14, 0.86]).forEach((t, i) => { const c = L0 + (L1 - L0) * t, a = face + dir * 0.03, b = a + dir * 0.16; soft(c - 0.19, c + 0.19, y + 0.46, y + 0.82, Math.min(a, b), Math.max(a, b), 'wool', pal[i], 3.4); });
}
// A plant with round leaves in a stone pot.
function plant(s, { f, r: [x0, z0, w, d], h }) {
  const x = x0 + w / 2, z = z0 + d / 2, y = FLOOR_Y[f] + 0.01;
  s.lathe(x, z, [[0.13, y], [0.17, y + 0.27], [0.15, y + 0.27], [0.14, y + 0.23], [0, y + 0.23]], 'plain', 0x6f6a66, 12); s.lathe(x, z, [[0.016, y + 0.2], [0.012, y + h * 0.75]], 'timber', 0x5a4332, 6);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, t = i / 46, r = (0.12 + 0.22 * Math.sin(Math.PI * (0.15 + 0.8 * t))) * (0.65 + 0.35 * ((i * 7) % 5) / 4), cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r, cy = y + 0.42 + (h - 0.5) * t, q = 0.075;
    s.puff(cx - q, cy - 0.018, cz - q, cx + q, cy + 0.03, cz + q, 'leaf', i % 3 ? 0x5d7258 : 0x6d8264, 2, 5);
  }
}
