// 窗簾的布和窗簾桿。
// Curtains as shapes: a rod, and two pieces of cloth that hang pushed aside. No three.js here, so the bake can light it.
// Each piece has all its folds from the start, pressed together; src/curtains/curtains.js draws it by making it wider from its outer edge, and the folds spread as real ones do.
//
// A pair of curtains is a line: `curtains` in src/layout.js for the house itself, `curtains` in the file of a look for a room that changes, which then calls curtainShapes for each in build().
//   { id, f, along, at, room, x: [from, to], y: [from, to], open, deep, mat, cols, rod, bed }
//   f: the floor, 1 unless it says 0. along: 'x' (usual) or 'z', the way it is drawn. at: where the middle of the cloth hangs, on the other axis. room: which way the room lies from there, 1 or -1.
//   reach: from how far it can be drawn, where a bed stands before it.
//   wall: how far the cloth hangs from the wall, for the arms that hold the rod.
//   lean: how far up from its hem something soft may stand against it, a cushion or the back of a sofa.
//   lit: from how far up the light is taken for what hangs below it, where furniture hides the hem. As lean if left out.
//   x: the outer edges. y: from and to, above that floor. open: how wide each half is when it is pushed aside. deep: how deep the folds are then. cols: the light and the dark colour of the folds. rod: its colour, or null for none. bed: at a bed
import { rgb } from '../shapes.js';
import { FLOOR_Y } from '../layout.js';

// 可以改：FOLD 是合上時每道摺子多寬，DEEP 是拉開時摺子多深（公尺），COLOURS 是摺子亮的和暗的顏色。改完跑 npm run bake。
export const DEEP = 0.055, FLAT = 0.55;                               // FLAT: what is left of that depth when they are drawn
const FOLD = 0.27, COLOURS = [0xbfa988, 0x8f7a5c];
const STEPS = 8, HIGH = 0.45, OVER = 0.028;                          // pieces of a fold, metres between two rows of corners, how far the cloth stands above the rod

export const floorOf = c => FLOOR_Y[c.f ?? 1], isX = c => c.along !== 'z';
// The two halves: { id, from, end, to, wide } along the wall. from: the outer edge. end: the inner edge when pushed aside. to: the same when drawn. wide: how many times wider it is then.
export const sidesOf = c => { const mid = (c.x[0] + c.x[1]) / 2; return c.x.map((from, i) => { const to = mid + (i ? -0.02 : 0.02), end = from + (i ? -c.open : c.open); return { id: `curtain:${c.id}:${i}`, from, end, to, wide: (to - from) / (end - from) }; }); };
// A point beside the wall: u along it, y up, d into the room from the middle of the cloth.
export const place = (c, u, y, d = 0) => { const v = c.at + c.room * d; return isX(c) ? [u, y, v] : [v, y, u]; };

export function curtainShapes(s, c) {
  const [y0, y1] = c.y.map(y => y + floorOf(c)), box = (u0, u1, a, b, d0, d1) => { const p = place(c, u0, a, d0), q = place(c, u1, b, d1); s.box(Math.min(p[0], q[0]), a, Math.min(p[2], q[2]), Math.max(p[0], q[0]), b, Math.max(p[2], q[2]), 'plain', c.rod, { shade: false }); };
  if (c.rod != null) { box(c.x[0] - 0.06, c.x[1] + 0.06, y1 - 0.005, y1 + 0.017, -0.011, 0.011); c.x.forEach((x, i) => { const e = i ? 1 : -1, [a, , b] = place(c, x + e * 0.075, 0); if (c.wall) box(x + e * 0.02 - 0.01, x + e * 0.02 + 0.01, y1 - 0.015, y1 + 0.025, -c.wall, 0); s.puff(a - 0.026, y1 - 0.02, b - 0.026, a + 0.026, y1 + 0.032, b + 0.026, 'plain', c.rod, 2, 6); }); }
  for (const q of sidesOf(c)) s.moving(q.id, place(c, q.from, y0), () => cloth(s, c, q, y0, y1));
}
function cloth(s, c, { from, end, to }, y0, y1) {
  const g = s.group(c.mat ?? 'linen'), long = Math.abs(to - from), folds = Math.max(4, Math.round(long / FOLD)), n = folds * STEPS, rows = Math.ceil((y1 - y0) / HIGH), way = Math.sign(end - from), deep = c.deep ?? DEEP, [light, dark] = (c.cols ?? COLOURS).map(rgb), turned = c.room * (isX(c) ? 1 : -1), top = y1 + (c.rod == null ? 0 : OVER);
  // No two folds are the same: some are narrower and some lie further back, and further down they wander a little to the side.
  const odd = i => { const v = Math.sin(i * 12.9898 + c.at * 7 + from) * 43758.5; return v - Math.floor(v); }, edge = Array.from({ length: folds + 1 }, (_, i) => i && i < folds ? (i + (odd(i) - 0.5) * 0.5) / folds : i / folds), low = Array.from({ length: folds + 1 }, (_, i) => i && i < folds ? (odd(i + 50) - 0.5) * 0.35 / folds : 0), tall = Array.from({ length: folds + 1 }, (_, i) => 0.7 + 0.3 * odd(i + 90));
  const drawn = g.drawn ??= new Map();
  for (const face of [1, -1]) {                                       // to the room, and away from it
    const base = g.pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const k = Math.min(folds - 1, Math.floor(i / STEPS)), r = i / STEPS - k, a = r * Math.PI * 2, out = Math.cos(a), size = tall[k] + (tall[k + 1] - tall[k]) * r, slope = -Math.sin(a) * size * 0.95, l = Math.hypot(1, slope);      // the light of folds that are half spread, which looks right both ways
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, y = y0 + (top - y0) * t, u = edge[k] + (edge[k + 1] - edge[k]) * r + (low[k] + (low[k + 1] - low[k]) * r) * (1 - t), d = (out * size + (1 - size)) * deep * (1 - 0.25 * t) + face * 0.003, p = place(c, from + (end - from) * u, y, d), along = -slope * way * face / l, off = face / l * c.room, w = isX(c) ? [along, 0, off] : [off, 0, along], shade = (1 - out * face) / 2;
        // Its light is taken where it hangs when it is drawn: so the two halves meet in one light. Not inside the cushions below, nor in the wood above.
        g.pos.push(...p); g.nor.push(...w); g.uv.push(u * long, y); g.col.push(...light.map((v, q) => v + (dark[q] - v) * shade));
        drawn.set(g.pos.length / 3 - 1, place(c, from + (to - from) * u, Math.min(y1 - 0.15, Math.max(y, y0 + (c.lit ?? c.lean ?? 0) + 0.08)), d * FLAT)); g.mid.push(...p.map((v, q) => v + w[q] * 0.06));
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const a = base + i * (rows + 1) + j, b = a + rows + 1; g.idx.push(...(face * way * turned > 0 ? [a, b, b + 1, a, b + 1, a + 1] : [a, b + 1, b, a, a + 1, b + 1])); }
  }
}
