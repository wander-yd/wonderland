// 馬桶的形狀：瓷的座和水箱、木頭的圈和蓋、銅的沖水鈕。
// The toilets as shapes: a porcelain bowl that is hollow, a tank on the wall, a wooden seat and lid, and a brass button. No three.js here, so the bake can light it.
// A toilet is a line in `furniture` (k: 'wc', back: 'n', with an id) in src/layout.js. The seat on it is a line in `seats` (wc: the same id).
import { egg, loft } from './loft.js';

// 可以改：WATER 是桶裏的水面多高，公尺。
export const WATER = 0.2;
const TANK = { deep: 0.17, half: 0.19, low: 0.4, top: 0.76 }, RIM = 0.4, TOP = 0.44;       // RIM: the height of the porcelain. TOP: that of the closed lid.
// Where things are, y from the floor it stands on: the middle of the bowl, the hinge of the lid, its front edge, and the button.
export function partsOf({ r: [x, z, w, d] }) { const m = x + w / 2; return { bowl: [m, RIM + 0.02, z + 0.4], hinge: [m, RIM + 0.012, z + TANK.deep + 0.055], edge: [m, TOP - 0.01, z + d - 0.03], button: [m, TANK.top + 0.035, z + TANK.deep / 2 + 0.018], drain: [m, WATER, z + 0.36] }; }

export function toiletShapes(s, f, y, { white, brass, wood }) {
  const { bowl: [m, , c], hinge } = partsOf(f), z = f.r[1], back = c - (z + TANK.deep + 0.02), no = { shade: false }, at = (up, a, front, rear = back, k = 2.2) => ({ y: y + up, ring: egg(m, c, a, front, rear, k) });
  // From the foot up over the rim and down to the water.
  loft(s, [at(0, 0.115, 0.13, back, 3), at(0.015, 0.12, 0.135, back, 3), at(0.05, 0.108, 0.115, back, 3), at(0.15, 0.104, 0.11, back, 2.8), at(0.24, 0.125, 0.145, back, 2.6), at(0.31, 0.16, 0.19, back, 2.4), at(0.36, 0.176, 0.212), at(0.385, 0.18, 0.217), at(RIM - 0.004, 0.176, 0.213), at(RIM, 0.166, 0.203, back - 0.012),
    at(RIM, 0.135, 0.172, 0.14, 2), at(RIM - 0.008, 0.124, 0.16, 0.128, 2), at(0.34, 0.122, 0.156, 0.126, 2), at(0.27, 0.1, 0.115, 0.115, 2), at(WATER, 0.07, 0.06, 0.09, 2), at(0.14, 0.045, 0.02, 0.07, 2)], 'plain', white, { shut: true });
  // The tank, a little rounder towards the front, with a lid of its own.
  const tank = (up, a, d, k = 7) => ({ y: y + up, ring: egg(m, z + 0.018 + d / 2, a, d / 2, d / 2, k) }), { half: h, deep: D, low, top } = TANK;
  loft(s, [tank(low - 0.03, 0.12, D - 0.05), tank(low, h - 0.03, D - 0.02), tank(low + 0.025, h - 0.012, D - 0.006), tank(top - 0.02, h - 0.004, D - 0.002), tank(top, h - 0.004, D - 0.002)], 'plain', white, { open: 0.012 });
  loft(s, [tank(top - 0.004, h - 0.012, D - 0.01), tank(top, h + 0.008, D + 0.012), tank(top + 0.018, h + 0.01, D + 0.014), tank(top + 0.027, h + 0.004, D + 0.008), tank(top + 0.03, h - 0.012, D - 0.008)], 'plain', white, { shut: true, fine: true, open: 0.012 });
  // What carries the tank: the back of the bowl, which widens upwards to the wall.
  { const deck = (up, a, front, k = 4) => ({ y: y + up, ring: egg(m, z + 0.14, a, front, 0.13, k) }); loft(s, [deck(0, 0.096, 0.1), deck(0.02, 0.098, 0.1), deck(0.2, 0.09, 0.1), deck(0.29, 0.102, 0.1), deck(0.35, 0.128, 0.1), deck(0.385, 0.14, 0.1), deck(RIM - 0.004, 0.138, 0.098)], 'plain', white, { shut: true, open: 0.012 }); }
  s.occluders.push({ lo: [m - 0.17, y + 0.4, z + 0.01], hi: [m + 0.17, y + top, z + D - 0.01], col: [0.8, 0.78, 0.74] });
  // The button on the tank, and the hinges.
  const { button: [bx, , bz] } = partsOf(f); s.lathe(bx, bz, [[0.03, y + top + 0.029], [0.03, y + top + 0.034], [0.024, y + top + 0.036]], 'plain', brass, 16);
  s.moving('button:' + f.id, [bx, y + top, bz], () => s.lathe(bx, bz, [[0.022, y + top + 0.03], [0.022, y + top + 0.041], [0.018, y + top + 0.044], [0, y + top + 0.045]], 'plain', brass, 16));
  for (const e of [-0.075, 0.075]) s.puff(m + e - 0.016, y + RIM, hinge[2] - 0.012, m + e + 0.016, y + RIM + 0.034, hinge[2] + 0.012, 'plain', brass, 3, 6);
  // The seat, and the lid, which folds back against the tank.
  const seat = (up, a, front, rear, k = 2.2) => ({ y: y + up, ring: egg(m, c, a, front, rear, k) }), R = back - 0.03;
  loft(s, [seat(RIM + 0.002, 0.118, 0.156, 0.122, 2), seat(RIM + 0.002, 0.178, 0.216, R), seat(RIM + 0.009, 0.185, 0.223, R + 0.003), seat(RIM + 0.018, 0.18, 0.218, R), seat(RIM + 0.021, 0.165, 0.2, R - 0.012), seat(RIM + 0.017, 0.122, 0.16, 0.126, 2), seat(RIM + 0.004, 0.117, 0.155, 0.121, 2)], 'timber', wood, { open: 0.015 });
  s.moving('lid:' + f.id, [hinge[0], y + hinge[1], hinge[2]], () => { const under = [[0, 0.35, 0.94], [0, 0.16, 0]]; loft(s, [seat(RIM + 0.023, 0.0005, 0.0005, 0.0005), seat(RIM + 0.023, 0.09, 0.11, 0.09), seat(RIM + 0.023, 0.18, 0.219, R)], 'timber', wood, { as: under }); loft(s, [seat(RIM + 0.023, 0.18, 0.219, R), seat(RIM + 0.028, 0.186, 0.225, R + 0.002), seat(RIM + 0.036, 0.182, 0.22, R), seat(RIM + 0.04, 0.162, 0.198, R - 0.015)], 'timber', wood, { shut: true, fine: true, open: 0.015 }); });
}
