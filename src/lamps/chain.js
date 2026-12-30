// 燈的拉鏈在哪裏，手就伸到哪裏。
// Where a hand touches a lamp that stands or hangs within reach: the bead of its chain, or the lamp itself. No three.js here, so the bake and the tests can use it.
import { rooms, FLOOR_Y } from '../layout.js';

// 可以改：拉鏈離燈柱多遠、比燈心低多少，公尺。改完跑 npm run bake。
const CHAIN = { floor: [0.13, 0.25], table: [0.09, 0.19] };
const TOUCH = { sconce: [0.06, 0.12], lantern: [0.1, 0], paper: [0.16, 0.05] }, HIGH = 1.8;      // HIGH: above this a paper lantern is out of reach

// l: a line of lamps, with f. The point [x, y, z] in the house, on the side of the lamp that the room is on; null for what hangs overhead.
export function chainOf(l) {
  const [out, down] = CHAIN[l.k] ?? TOUCH[l.k] ?? []; if (out === undefined || l.at[1] > HIGH) return null;
  const f = l.f ?? 1, [x, h, z] = l.at, r = rooms.find(q => q.f === f && !q.open && x >= q.r[0] && x < q.r[0] + q.r[2] && z >= q.r[1] && z < q.r[1] + q.r[3])?.r;
  const dx = r ? r[0] + r[2] / 2 - x : 0, dz = r ? r[1] + r[3] / 2 - z : 1, d = Math.hypot(dx, dz) || 1; return [x + dx / d * out, FLOOR_Y[f] + h - down, z + dz / d * out];
}
