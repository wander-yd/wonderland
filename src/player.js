// Walking: input direction in, position out. No drawing here either.
import { outdoors } from './layout.js';
import { GROUND_Y } from './world.js';

export const BODY = { half: 0.24, tall: 1.7, step: 0.35 };
const WALK = 2.3, RUN = 5;

export function createPlayer(world, at = outdoors.start) {
  const p = { x: at.x, y: at.y ?? 0, z: at.z, vx: 0, vz: 0, vy: 0, facing: at.facing ?? 0, speed: 0 };

  const inside = (b, x, z) => x >= b.x0 - 1e-6 && x <= b.x1 + 1e-6 && z >= b.z0 - 1e-6 && z <= b.z1 + 1e-6;
  p.floorAt = (x, z, feet) => {
    let y = GROUND_Y;
    for (const s of world.surfaces) if (s.y > y && s.y <= feet + BODY.step && inside(s, x, z)) y = s.y;
    for (const r of world.ramps) if (inside(r, x, z)) {
      const h = r.yA + (r.yB - r.yA) * (r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0));
      if (h > y && h <= feet + BODY.step) y = h;
    }
    return y;
  };
  p.blocked = (x, z, feet) => world.solids.some(b =>
    x + BODY.half > b.x0 && x - BODY.half < b.x1 && z + BODY.half > b.z0 && z - BODY.half < b.z1 &&
    b.y1 > feet + BODY.step && b.y0 < feet + BODY.tall);

  // dx, dz: wanted direction in world space, length 0 to 1.
  p.update = (dt, dx, dz, run) => {
    const top = run ? RUN : WALK, ease = 1 - Math.exp(-dt * 12);
    p.wx = dx * top; p.wz = dz * top;                             // where you want to go: the feet need to know before the body gets there
    p.vx += (dx * top - p.vx) * ease;
    p.vz += (dz * top - p.vz) * ease;
    // Small moves, one axis at a time, so walls are slid along and never skipped.
    const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.08));
    const [x0, z0, x1, z1] = outdoors.bounds, ox = p.x, oz = p.z;
    for (let i = 0; i < n; i++) {
      const nx = Math.min(x1, Math.max(x0, p.x + p.vx * dt / n));
      if (!p.blocked(nx, p.z, p.y)) p.x = nx; else p.vx = 0;
      const nz = Math.min(z1, Math.max(z0, p.z + p.vz * dt / n));
      if (!p.blocked(p.x, nz, p.y)) p.z = nz; else p.vz = 0;
      const y = p.floorAt(p.x, p.z, p.y);
      if (y >= p.y) { p.y = y; p.vy = 0; }                       // stairs and steps up
      else if (p.y - y < 0.3 && p.vy === 0) p.y = y;             // stay on stairs going down
    }
    const floor = p.floorAt(p.x, p.z, p.y);
    if (p.y > floor) { p.vy -= 12 * dt; p.y = Math.max(floor, p.y + p.vy * dt); if (p.y === floor) p.vy = 0; }
    p.speed = dt ? Math.hypot(p.x - ox, p.z - oz) / dt : 0;
    if (Math.hypot(dx, dz) > 0.1) {
      const want = Math.atan2(dx, dz), d = Math.atan2(Math.sin(want - p.facing), Math.cos(want - p.facing));
      p.facing += d * (1 - Math.exp(-dt * 10));
    }
  };
  return p;
}
