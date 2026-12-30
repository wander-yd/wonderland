// 暫時放在身旁的東西：看到一半的書放在座位上，回來再拿起來。
// What somebody lays beside them when they get up for something: where on the seat it can lie, and the thing while it lies there.
// The hand that does it is the gesture `reach` (src/things/touch.js); when it happens is src/life/life.js.
//
//   const laid = createLaid({ world, seats });
//   laid.beside({ x, y, z, facing, h })    a free place next to whoever sits there: { x, y, z, side }, or null. y: the floor, h: how high the seat is. side: 'L' or 'R', the hand for it
//   laid.put(id, thing, place, facing, scene), laid.take(id)    thing: a loose one, from acts.loose()
import { FLOOR_Y } from '../layout.js';

// 可以改：ASIDE 是放在離身體中間多遠（公尺），AHEAD 是往前多少，ROOM 是離別的座位至少多遠。
const ASIDE = 0.3, AHEAD = 0.07, ROOM = 0.35;
// Seats that go on to the side, and how much of each end is not for sitting: the arms of a sofa.
const LONG = { sofa: 0.17, windowseat: 0, bench: 0 }, HALF = 0.06, SOFT = 0.12;

export function createLaid({ world, seats }) {
  const lying = new Map();
  return {
    beside({ x, y, z, facing, h }) {
      const s = Math.sin(facing), c = Math.cos(facing), along = Math.abs(c) > Math.abs(s) ? 'x' : 'z', top = y + h, by = p => Math.min(9, ...seats.filter(q => Math.abs(FLOOR_Y[q.f] - y) < 0.5 && Math.hypot(q.at[0] - x, q.at[1] - z) > 0.2).map(q => Math.hypot(q.at[0] - p.x, q.at[1] - p.z)));
      const b = world.blocks.find(b => b.k in LONG && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && Math.abs(b.y1 - top) < SOFT); if (!b) return null; const end = LONG[b.k] + HALF;
      const places = [['L', 1], ['R', -1]].map(([side, j]) => ({ side, x: x + j * c * ASIDE + s * AHEAD, y: top, z: z - j * s * ASIDE + c * AHEAD })).filter(p => p[along] > b[along + '0'] + end - 0.001 && p[along] < b[along + '1'] - end + 0.001 && by(p) >= ROOM);
      return places.sort((p, q) => by(q) - by(p))[0] ?? null;
    },
    put(id, thing, { x, y, z }, facing, scene) { this.take(id); thing.position.set(x, y, z); thing.rotation.y = facing; scene?.add(thing); lying.set(id, thing); },
    take(id) { const thing = lying.get(id); thing?.removeFromParent(); return lying.delete(id); },
    has: id => lying.has(id),
  };
}
