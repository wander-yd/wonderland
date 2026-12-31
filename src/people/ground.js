// 腳踩在哪裏：地板、每一級樓梯、家具上面和雪地。
// What feet stand on in this house. A place without a house can give its own: a function (x, z, y) => height, with wall, tread and soft on it.
import { landY, shape } from '../land.js';
import { snowY } from '../house.js';
import { createUnder } from './under.js';

// The top of what a foot at x, z would land on, when the body is at height y. Real stair treads, not the slope the player glides on.
export const groundOf = world => {
  const steps = world.blocks.filter(b => b.kind === 'step'), things = world.solids;
  // The stairs one by one, in flights: n counts up along x or z.
  const flights = (world.ramps ?? []).map(r => { const list = steps.filter(b => b.x0 >= r.x0 - 1e-6 && b.x1 <= r.x1 + 1e-6 && b.z0 >= r.z0 - 1e-6 && b.z1 <= r.z1 + 1e-6), a = r.axis; list.sort((p, q) => p[a + '0'] - q[a + '0']); const all = list.map((b, n) => ({ ...b, axis: a, flight: r, n, y: b.yA, mid: (b[a + '0'] + b[a + '1']) / 2, deep: b[a + '1'] - b[a + '0'], next: by => all[n + by] })); return all; }).flat();
  const ground = (x, z, y) => {
    let top = landY(x, z); const see = (b, h) => { if (h > top && h <= y + 0.36 && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && (!b.on || b.on(x, z))) top = h; };
    const hill = world.hill?.(x, z, y) ?? -9; if (hill > top && hill <= y + 0.36) top = hill;      // the floor of a snow house (src/snow/site.js)
    for (const s of world.surfaces) see(s, s.y); for (const s of steps) see(s, s.yA);
    if (y > top + 0.3) for (const b of things) if (b.y1 > top + 0.31 && b.y1 <= y + 0.06 && x > b.x0 - 0.02 && x < b.x1 + 0.02 && z > b.z0 - 0.02 && z < b.z1 + 0.02) top = b.y1;      // on top of furniture
    return top;
  };
  ground.wall = (x, z, y) => world.solids.some(b => x > b.x0 - 0.05 && x < b.x1 + 0.05 && z > b.z0 - 0.05 && z < b.z1 + 0.05 && b.y1 > y + 0.36 && b.y0 < y + 1);
  // What stands or hangs beside somebody at x, z, at the height of their arms: they give way to it (src/people/guard.js). One list, made again at every call.
  const beside = [], FAR = 0.62; ground.near = (x, z, y) => {
    beside.length = 0; for (const list of [world.solids, world.flats ?? []]) for (const b of list) if (b.x0 < x + FAR && b.x1 > x - FAR && b.z0 < z + FAR && b.z1 > z - FAR && b.y0 < y + 1.9 && b.y1 > y + 0.4 && !(x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) if (b.parts) beside.push(...b.parts); else beside.push(b);      // parts: what is lower in its middle, as a pool table is inside its edge
    return beside;
  };
  // How high everything drawn under a seat is, for whoever lies on it (src/people/under.js).
  world.under ??= createUnder(world); ground.under = seat => world.under(seat); ground.bed = seat => world.under.bed(seat); ground.lap = seat => world.under.lap(seat);
  // How far the snow comes up over the ground that feet stand on.
  ground.soft = (x, z, y) => { const land = landY(x, z); return y < land + 0.02 ? Math.max(0, (shape.soft ? land + shape.soft(x, z) : snowY(x, z)) - Math.max(y, land)) : 0; };
  // The stair at this spot, or nothing.
  ground.tread = (x, z, y) => flights.find(t => x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1 && Math.abs(t.y - y) < 0.4);
  return ground;
};
