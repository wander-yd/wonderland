// 牆上的燈掣：撥桿向上是開，向下是關；開着時上面有一點小燈。
// The switches on the wall show whether their lamps burn: the lever is up and a small light glows over it, or it is down and dark.
import { switches, roomPlates } from '../layout.js';
import { C } from '../colours.js';

// Every plate: { id, s, at: [x, y, z], side }. s: what it switches, as lamps.js names it.
export const plates = [...switches.flatMap(({ s, plates = [] }) => plates.map((p, i) => [s, i, p])), ...Object.entries(roomPlates).map(([room, p]) => ['look:' + room, 0, p])].map(([s, i, [x, y, z, side]]) => ({ id: s + ':' + i, s, at: [x, y, z], side }));
const WAY = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

// 可以改：TILT 是撥桿上下各斜多少（弧度）。改完跑 npm run bake。
const TILT = 0.5;
export function plateShapes(s) {
  const no = { shade: false };
  for (const { id, at: [x, y, z], side } of plates) {
    const [dx, dz] = WAY[side], put = (half, y0, y1, d0, d1, mat, hex) => { const X = [x - Math.abs(dz) * half + dx * d0, x + Math.abs(dz) * half + dx * d1], Z = [z - Math.abs(dx) * half + dz * d0, z + Math.abs(dx) * half + dz * d1]; s.box(Math.min(...X), y0, Math.min(...Z), Math.max(...X), y1, Math.max(...Z), mat, hex, no); };
    put(0.042, y - 0.062, y + 0.062, -0.002, 0.012, 'plain', C.brass); put(0.013, y - 0.03, y + 0.018, 0.012, 0.0135, 'plain', 0x2a211c); put(0.007, y + 0.036, y + 0.05, 0.012, 0.0135, 'plain', 0x2a211c);
    s.moving('lit:' + id, [x, y, z], () => put(0.0062, y + 0.0368, y + 0.0492, 0.0135, 0.016, 'glow', 0xffb45a));
    // the lever, up as it is built
    const c = Math.cos(TILT), n = Math.sin(TILT), hinge = [x + dx * 0.012, y - 0.006, z + dz * 0.012], p = (out, up, w) => [hinge[0] + dx * (out * c - up * n) + dz * w, hinge[1] + out * n + up * c, hinge[2] + dz * (out * c - up * n) - dx * w];
    s.moving('lever:' + id, hinge, () => { const a = 0.0065, b = 0.009, l = 0.036; s.hexa([p(0, -a, -a), p(0, -a, a), p(l, -b, b), p(l, -b, -b), p(0, a, -a), p(0, a, a), p(l, b, b), p(l, b, -b)], 'plain', C.cream, no); });
  }
}
// on(s): whether these lamps burn.
export function createLevers({ moving, on }) {
  const known = new Map();
  return { step() {
    for (const { id, s, side } of plates) {
      const lit = on(s), was = known.get(id); if (lit === was) continue; known.set(id, lit); const [dx, dz] = WAY[side], a = lit ? 0 : -2 * TILT, to = { turn: [-dz * a, 0, dx * a] };
      moving.get('lit:' + id).show(lit); moving.go('lever:' + id, to, was === undefined ? 0.001 : 0.09);
    }
  } };
}
