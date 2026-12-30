// 更衣間的衣櫃：兩扇推拉門，裏面掛着大衣。
// The wardrobe in the dressing room as shapes: a hollow case, two sliding doors with a mirror each (`mirrors` in src/layout.js), and what hangs inside. No three.js here, so the bake can light it.
// It opens to the east. The south door stands still; the north one runs in front of it (src/closet/doors.js).
import { rgb } from '../shapes.js';

// 可以改：COATS 是掛着的衣服，[顏色, 長度（公尺）]。改完跑 npm run bake。
const COATS = [[0x5b6780, 1.02], [0x7d4444, 0.92], [0xb9a98c, 1.05], [0x5d6c52, 0.86], [0x5a5260, 1.04], [0x8a6a4c, 0.8], [0xd8cdb8, 0.96], [0x6d5a78, 0.98], [0x6b7a86, 0.9], [0x6e5a50, 1.0]];
export const THICK = 0.016, SKIRT = 0.1;                              // of a door; the plinth under them
// Where the doors are along z, shut: the north one, the south one. slide: how far the north one runs.
export const doorsOf = ({ r: [, z, , d] }) => { const a = z + 0.03, b = z + d - 0.03, mid = (a + b) / 2; return { north: [a, mid + 0.02], south: [mid - 0.02, b], slide: mid - 0.02 - a - 0.03 }; };

export function closetShapes(s, f, y, { rail, oak, brass }) {
  const [x, z, w, d] = f.r, h = f.h, X = x + w, Z = z + d, no = { shade: false }, back = X - 0.045, t = 0.03, { north, south } = doorsOf(f);
  // the case, open in front; it keeps the light out all round
  s.box(x, y, z, X, y + SKIRT, Z, 'timber', rail); s.box(x, y + h - 0.07, z, X, y + h, Z, 'timber', rail); s.box(x, y + SKIRT, z, X, y + h - 0.07, z + t, 'timber', rail); s.box(x, y + SKIRT, Z - t, X, y + h - 0.07, Z, 'timber', rail); s.box(x, y + SKIRT, z + t, x + 0.02, y + h - 0.07, Z - t, 'timber', oak);
  // a shelf with folded things, the rail under it, shoeboxes below
  s.box(x + 0.02, y + 1.66, z + t, back - 0.05, y + 1.68, Z - t, 'timber', oak, no); s.box(x + 0.27, y + 1.575, z + t, x + 0.29, y + 1.595, Z - t, 'plain', brass, no);
  for (const [a, cols] of [[z + 0.08, [0x8a4a4a, 0xcbb99e, 0x4d5a44]], [z + 0.52, [0x4a5568, 0xd8cdb8]], [z + 1.02, [0xcbb99e, 0x6d3a3a, 0x54445e]]]) cols.forEach((c, i) => s.puff(x + 0.08, y + 1.68 + i * 0.062, a, x + 0.42, y + 1.745 + i * 0.062, a + 0.32, 'wool', c, 6, 8));
  for (const [a, l, c] of [[z + 0.07, 0.32, 0x7a5c46], [z + 0.43, 0.3, 0x5b4650], [z + 1.0, 0.34, 0x7a5c46]]) { s.box(x + 0.1, y + SKIRT, a, x + 0.4, y + SKIRT + 0.12, a + l, 'plain', c, no); s.box(x + 0.095, y + SKIRT + 0.1, a - 0.005, x + 0.405, y + SKIRT + 0.135, a + l + 0.005, 'plain', c, no); }
  COATS.forEach(([col, long], i) => coat(s, x + 0.28, y + 1.585, z + 0.13 + i * (d - 0.26) / (COATS.length - 1), col, long, brass));
  // the doors. The one that stands still is further in, behind the track of the other.
  const door = ([a, b], out, knob) => { s.box(out - THICK, y + SKIRT + 0.005, a, out, y + h - 0.075, b, 'timber', oak, no); s.box(out, y + 0.95, knob, out + 0.012, y + 1.13, knob + 0.018, 'plain', brass, no); };
  door(south, X, south[1] - 0.04); s.moving('closet', [X, y, north[0]], () => door(north, X + THICK + 0.003, north[1] - 0.045));
  s.box(X - 0.01, y + h - 0.078, z + 0.02, X + THICK + 0.012, y + h - 0.07, Z - 0.02, 'plain', brass, no); s.box(X - 0.01, y + SKIRT - 0.004, z + 0.02, X + THICK + 0.012, y + SKIRT + 0.003, Z - 0.02, 'plain', brass, no);
}
// A coat on its hanger, seen from the side: collar, sloping shoulders, a sleeve at either edge that hangs a little before the body, a straight hem.
function coat(s, x, y, z, col, long, brass) {
  const g = s.group('wool'), no = { shade: false }, light = rgb(col), deep = light.map(v => v * 0.3), n = 20;
  // rows: [middle along x, half its width, how far down, half as thick, dark?], from the top. round: 0 is an ellipse, more is squarer.
  const tube = (rows, round, folds) => {
    const base = g.pos.length / 3, power = v => Math.sign(v) * Math.abs(v) ** (1 - round);
    rows.forEach(([mid, r, down, thick, inner], j) => { const [, r0, d0, t0] = rows[Math.max(0, j - 1)], [, r1, d1, t1] = rows[Math.min(rows.length - 1, j + 1)], up = inner ? -1 : (r1 + t1 - r0 - t0) / Math.max(0.02, Math.hypot(d1 - d0, r1 + t1 - r0 - t0));
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), l = Math.hypot(c / Math.max(r, 0.01), q / Math.max(thick, 0.01)) || 1, f = 1 + folds * Math.min(1, down / long) * Math.cos(a * 5 + z * 40), nor = [c / Math.max(r, 0.01) / l, up, q / Math.max(thick, 0.01) / l].map(v => v / Math.hypot(1, up)), p = [x + mid + power(c) * r, y - down, z + power(q) * thick * f]; g.pos.push(...p); g.nor.push(...nor); g.uv.push(i / n * 0.6, p[1]); g.col.push(...(inner ? deep : light)); g.mid.push(...p.map((v, k) => v + nor[k] * 0.03)); } });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; g.idx.push(a, a + 1, b + 1, a, b + 1, b); }
  };
  const body = [[0, 0.05, 0.06, 0.02, true], [0, 0.064, 0.044, 0.034], [0, 0.072, 0.05, 0.04], [0, 0.076, 0.072, 0.04], [0, 0.078, 0.078, 0.033], [0, 0.13, 0.105, 0.034], [0, 0.185, 0.135, 0.036], [0, 0.2, 0.18, 0.04], [0, 0.195, long * 0.5, 0.036], [0, 0.215, long, 0.044], [0, 0.2, long - 0.012, 0.036, true], [0, 0, long - 0.03, 0, true]];
  tube(body, 0.35, 0.22);
  // its front, on the side one sees: a dark V where it is open, then the edge it is buttoned at
  const out = down => { const j = body.findIndex((r, i) => i > 3 && r[2] >= down), [, , d0, t0] = body[j - 1], [, , d1, t1] = body[j], t = t0 + (t1 - t0) * (down - d0) / (d1 - d0); return t * (1 + 0.22 * Math.min(1, down / long) * Math.cos(Math.PI * 2.5 + z * 40)) + 0.0025; };
  const strip = (from, to, wide, tint) => { const base = g.pos.length / 3, m = 12; for (let j = 0; j <= m; j++) { const down = from + (to - from) * j / m, r = wide(j / m); for (const e of [-1, 1]) { const p = [x + e * r, y - down, z + out(down)]; g.pos.push(...p); g.nor.push(0, 0, 1); g.uv.push(e * r, p[1]); g.col.push(...tint); g.mid.push(p[0], p[1], p[2] + 0.03); } if (j) { const a = base + j * 2; g.idx.push(a - 2, a + 1, a - 1, a - 2, a, a + 1); } } };
  strip(0.08, 0.34, t => 0.052 * (1 - t) + 0.002, deep); strip(0.34, long - 0.01, () => 0.003, deep);
  for (let d = 0.38; d < long * 0.75; d += 0.13) s.box(x + 0.012, y - d - 0.007, z + out(d) - 0.004, x + 0.026, y - d + 0.007, z + out(d) + 0.003, 'plain', 0x2c2420, no);
  for (const e of [1, -1]) tube([[e * 0.165, 0.004, 0.142, 0.004], [e * 0.175, 0.028, 0.148, 0.024], [e * 0.187, 0.042, 0.175, 0.036], [e * 0.197, 0.045, 0.25, 0.041], [e * 0.206, 0.041, 0.46, 0.037], [e * 0.212, 0.036, 0.62, 0.031], [e * 0.212, 0.039, 0.63, 0.034], [e * 0.214, 0.039, 0.7, 0.034], [e * 0.214, 0.031, 0.695, 0.026, true], [e * 0.214, 0, 0.66, 0, true]], 0.1, 0.05);
  // the hanger: its wooden neck in the collar, the hook over the rail
  s.box(x - 0.05, y - 0.075, z - 0.007, x + 0.05, y - 0.038, z + 0.007, 'plain', 0xa8794c, no); const h = (a, b, c, d) => s.box(x + a, y + b, z - 0.0025, x + c, y + d, z + 0.0025, 'plain', brass, no);
  h(-0.0025, -0.05, 0.0025, -0.012); h(-0.0025, -0.016, 0.021, -0.011); h(0.016, -0.016, 0.021, 0.018); h(-0.016, 0.013, 0.021, 0.018); h(-0.016, 0.004, -0.011, 0.018);
}
