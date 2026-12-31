// Coco 的眉毛：畫在瀏海上的兩筆，做表情時跟着動。
// Coco's brows are no part of the face picture. They are two strokes that lie on the fringe (part "hairline"), so here they move instead of being drawn: up, down, tilted, bent, closer together. At rest nothing is touched.
import { clamp } from '../maths.js';

// 可以改：眉毛動得多大。up 上下，tilt 傾斜，frown 生氣時再多斜一點（原本的眉尾是往下的），arch 彎，inn 靠攏（公尺，tilt 是弧度），out 是抬起時離開頭髮多少，免得陷進瀏海裏。
const MUCH = { up: 0.0036, tilt: 0.17, frown: 0.12, arch: 0.0022, inn: 0.0026, out: 0.35 }, HIGH = 1.485, FRONT = 0.08;

// size: how tall this Coco is, 1 as drawn.
export function createBrows({ group }, size = 1) {
  const mesh = group.children.find(o => o.name === 'hairline'); if (!mesh) return null;
  const P = mesh.geometry.attributes.position, own = P.array.slice(), sides = { R: [], L: [] }; for (let i = 0; i < P.count; i++) if (P.getY(i) > HIGH * size && P.getY(i) < (HIGH + 0.025) * size && P.getZ(i) > FRONT * size) sides[P.getX(i) > 0 ? 'L' : 'R'].push(i);
  const strokes = Object.entries(sides).filter(([, all]) => all.length).map(([side, all]) => { const xs = all.map(i => own[i * 3]), ys = all.map(i => own[i * 3 + 1]), x0 = Math.min(...xs), x1 = Math.max(...xs); return { side, all, dir: side === 'L' ? 1 : -1, x: (x0 + x1) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, long: (x1 - x0) / 2 }; });
  let was = '';
  return {
    // s: the face as it is now (src/face/face.js)
    show(s) {
      const now = strokes.map(({ side, dir }) => { const lone = dir < 0 ? -0.6 * s.uneven : 0; return [s['brow' + side] * MUCH.up * size, dir * ((s.tilt + lone) * MUCH.tilt + Math.min(0, s.tilt) * MUCH.frown), (s.arch + (dir > 0 ? s.uneven : 0)) * MUCH.arch * size, -dir * s.inn * MUCH.inn * size]; }), key = now.flat().map(v => v.toFixed(4)).join(); if (key === was) return; was = key;
      strokes.forEach(({ all, x, y, long }, n) => { const [up, tilt, arch, inn] = now[n], c = Math.cos(tilt), t = -Math.sin(tilt); for (const i of all) {
        const dx = own[i * 3] - x, dy = own[i * 3 + 1] - y, bend = arch * (1 - clamp(Math.abs(dx) / long) ** 2), X = dx * c - dy * t, Y = dx * t + dy * c + up + bend; P.setXYZ(i, x + X + inn, y + Y, own[i * 3 + 2] + MUCH.out * Math.abs(Y - dy)); } });
      P.needsUpdate = true;
    },
  };
}
