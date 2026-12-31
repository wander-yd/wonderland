// 你的身體：照輸入移動，撞牆會停，走樓梯會升高。
// Walking: input direction in, position out. No drawing here either.
import { outdoors, FLOOR_Y } from './layout.js';
import { landY, shape } from './land.js';
import { createMoves, SPEED, JUMP } from './moves.js';
import { clamp, turn, spin } from './maths.js';

// 你的身體佔多大，公尺。half 是半寬，改大了會過不了窄的地方。step 是不用跳就能踏上去的高度。
export const BODY = { half: 0.24, tall: 1.7, step: 0.35 };
// How high something may be before it is in the way of feet at this height. As high as a step is in the way too, or one walks through a low table.
// A mat or a cushion doesn't help you over it: what stops you on the floor beside it stops you there as well, so nobody steps from it into a table.
export const reach = (feet, step = BODY.step) => ((step === BODY.step ? FLOOR_Y.find(y => feet > y && feet < y + BODY.step - 0.001) : null) ?? feet) + step - 0.04;

// When something new stands where you are: to the nearest place that is free.
export function stepAside(p) {
  if (p.blocked(p.x, p.z, p.y)) for (let r = 0.05; r < 1.5; r += 0.05) for (let i = 0; i < 16; i++) { const x = p.x + r * Math.cos(i * Math.PI / 8), z = p.z + r * Math.sin(i * Math.PI / 8); if (!p.blocked(x, z, p.y)) return Object.assign(p, { x, z, vx: 0, vz: 0 }); }
}

// 可以改：GIVE 是身體比 half 寬的人（例如穿大裙子）離開牆邊的速度，每秒幾公尺。0 就是不讓開。
const GIVE = 0.35;

// girth: { side, deep }, half of how wide and how deep they really are with their clothes on (src/people/guard.js). BODY is what fits through every door; whoever is wider keeps further from
// walls and furniture where there is room, and stays in the middle where there is not. gives: false while they have to come to one exact spot.
// me: who this is, so that they are not in their own way. The others who walk about are in world.people: { id, x, y, z, r, on }.
export function createPlayer(world, at = outdoors.start, me = null) {
  const p = { x: at.x, y: at.y ?? 0, z: at.z, vx: 0, vz: 0, vy: 0, facing: at.facing ?? 0, speed: 0, girth: null, gives: true, turns: [10, Infinity, Infinity], spin: 0 }, moves = p.moves = createMoves(p, world);

  const inside = (b, x, z) => x >= b.x0 - 1e-6 && x <= b.x1 + 1e-6 && z >= b.z0 - 1e-6 && z <= b.z1 + 1e-6;
  const within = (b, x, z, feet) => b.hollow && feet > b.hollow.y - 0.02 && feet < b.y1 + 2 && inside(b.hollow, x, z);
  p.over = (b, x, z, half = BODY.half) => x + half > b.x0 && x - half < b.x1 && z + half > b.z0 && z - half < b.z1;
  p.rampAt = (x, z, feet) => world.ramps.find(r => { if (!inside(r, x, z)) return false; const h = heightOf(r, x, z); return Math.abs(h - feet) < 0.4; });
  const heightOf = (r, x, z) => r.yA + (r.yB - r.yA) * (r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0));
  p.floorAt = (x, z, feet, onto = BODY.step) => {                // onto: how far above the feet furniture may be to count as underfoot
    let y = landY(x, z);
    for (const s of world.surfaces) if (s.y > y && s.y <= feet + BODY.step && inside(s, x, z) && (!s.on || s.on(x, z))) y = s.y;      // on: the shape inside the box, for what lies at an angle
    for (const r of world.ramps) if (inside(r, x, z)) { const h = heightOf(r, x, z); if (h > y && h <= feet + BODY.step) y = h; }
    if (world.hill) y = Math.max(y, world.hill(x, z, feet));              // snow that somebody heaped up (src/snow/site.js)
    for (const b of world.solids) if (within(b, x, z, feet)) return b.hollow.y;                       // in a bathtub, or over it
    // On top of furniture, once a jump has brought you there. From the floor nothing changes: you walk round it.
    if (feet > y + BODY.step - 0.05) { const base = y; for (const b of world.solids) if (b.y1 > reach(base) && b.y1 > y && b.y1 <= feet + onto && p.over(b, x, z)) y = b.y1; }
    return y;
  };
  p.solid = (x, z, feet, step = BODY.step, tall = BODY.tall, half = BODY.half) => { const low = reach(feet, step); return world.solids.some(b => p.over(b, x, z, half) && b.y1 > low && b.y0 < feet + tall && !within(b, x, z, feet)); };
  // Someone else is only in the way of coming closer, so that two who ended up together can always part.
  // mate: the one whose hand you hold is not in your way either.
  // through: walks through people for now, for whoever is stuck between them. met: who was in the way of the last move.
  const met = (x, z, feet) => !p.through && world.people?.some(q => q.on && q.id !== me && q.id !== p.mate && Math.abs(q.y - feet) < 1.2 && Math.hypot(x - q.x, z - q.z) < Math.min(q.r, Math.hypot(p.x - q.x, p.z - q.z) - 1e-4) && !!(p.met = q));
  p.meets = met;
  p.blocked = (x, z, feet, step, tall) => met(x, z, feet) || p.solid(x, z, feet, step, tall);

  // Away from what is closer than they are wide. wx, wz: where they are walking: nobody is pushed back from what they walk towards.
  function giveWay(dt, wx, wz, tall) {
    const g = p.girth; if (!g || !p.gives || g.side <= BODY.half && g.deep <= BODY.half) return; const s = Math.sin(p.facing), c = Math.cos(p.facing), ex = clamp(Math.hypot(c * g.side, s * g.deep), BODY.half, 0.5), ez = clamp(Math.hypot(s * g.side, c * g.deep), BODY.half, 0.5), low = reach(p.y); let left = 0, right = 0, back = 0, ahead = 0;
    for (const list of [world.solids, world.flats ?? []]) for (const b of list) {
      if (b.x0 >= p.x + ex || b.x1 <= p.x - ex || b.z0 >= p.z + ez || b.z1 <= p.z - ez || b.y1 <= low || b.y0 >= p.y + tall || within(b, p.x, p.z, p.y)) continue;
      const x = b.x0 >= p.x ? p.x + ex - b.x0 : b.x1 <= p.x ? b.x1 - p.x + ex : Infinity, z = b.z0 >= p.z ? p.z + ez - b.z0 : b.z1 <= p.z ? b.z1 - p.z + ez : Infinity;      // how far they are in it, seen from their middle
      if (x < z) { if (b.x0 >= p.x) right = Math.max(right, x); else left = Math.max(left, x); } else if (z < Infinity) { if (b.z0 >= p.z) ahead = Math.max(ahead, z); else back = Math.max(back, z); }
    }
    const by = v => Math.sign(v) * Math.min(GIVE * dt, Math.abs(v) * (1 - Math.exp(-dt * 8))), mx = left - right, mz = back - ahead;
    const go = (x, z) => { if (p.blocked(x, z, p.y, BODY.step, tall)) return; const y = p.floorAt(x, z, p.y); if (Math.abs(y - p.y) < 0.03 && !p.solid(x, z, y, BODY.step, tall)) Object.assign(p, { x, y, z }); };
    if (Math.abs(mx) > 0.002 && mx * wx >= -0.05) go(p.x + by(mx), p.z); if (Math.abs(mz) > 0.002 && mz * wz >= -0.05) go(p.x, p.z + by(mz));
  }

  // dx, dz: wanted direction in world space, length 0 to 1. pace: metres per second at full length, for whoever walks at their own.
  p.update = (dt, dx, dz, run, pace = run ? SPEED.run : SPEED.walk) => {
    if (p.flight) return p.flight.update(dt, dx, dz, run, pace);         // Lumo flies: src/lumo/fly.js
    p.met = null; moves.ease(dt); if (moves.busy) dx = dz = 0;
    if (moves.wind && (moves.wind -= dt) <= 0) { moves.wind = 0; moves.air = true; moves.high = moves.held; p.vy = JUMP; }
    const push = Math.hypot(dx, dz), crawl = moves.stance === 'prone', slow = moves.stance === 'crouch', stairs = !moves.air && push > 0.1 && [0.05, 0.25, 0.45].some(d => p.rampAt(p.x + dx / push * d, p.z + dz / push * d, p.y));      // slower from just before the first stair
    if (crawl && push > 0.1) {                                    // a lying body turns first and only goes the way it points
      const d = turn(Math.atan2(dx, dz) - p.facing), by = Math.max(-1.7 * dt, Math.min(1.7 * dt, d)), back = Math.abs(d) > 1.9 && !moves.lies(p.x, p.z, p.y, p.facing + by);
      if (moves.lies(p.x, p.z, p.y, p.facing + by)) p.facing += by;
      const go = push * (back ? -0.7 : Math.max(0, Math.cos(d))); dx = Math.sin(p.facing) * go; dz = Math.cos(p.facing) * go;
    }
    const top = crawl ? SPEED.prone : slow ? run ? SPEED.crouchRun : SPEED.crouch : stairs ? Math.min(pace, run ? SPEED.stairsRun : SPEED.stairs) : pace, ease = 1 - Math.exp(-dt * (moves.air ? 2.5 : shape.slip?.(p.x, p.z, p.y) ? 1.1 : 12));      // in the air you keep most of your speed, and on ice you slide
    p.wx = dx * top; p.wz = dz * top;                             // where you want to go: the feet need to know before the body gets there
    p.vx += (p.wx - p.vx) * ease;
    p.vz += (p.wz - p.vz) * ease;
    // Small moves, one axis at a time, so walls are slid along and never skipped.
    const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.08)), tall = moves.tall();
    const cliff = (a, b) => landY(p.x + a * 0.5, p.z + b * 0.5) - p.y > BODY.step && !shape.lid?.(p.x + a * 0.5, p.z + b * 0.5);      // ground that rises more than a step within half a metre is a wall, also in the air: from there a jump would lift you up it
    const [x0, z0, x1, z1] = outdoors.bounds, ox = p.x, oz = p.z, step = () => moves.air ? 0.08 : crawl ? 0.12 : BODY.step, free = (x, z) => !p.blocked(x, z, p.y, step(), tall) && (!crawl || moves.prone < 1 || moves.lies(x, z, p.y, p.facing));
    for (let i = 0; i < n; i++) {
      const bx = p.x, bz = p.z, nx = Math.min(x1, Math.max(x0, p.x + p.vx * dt / n));
      if (free(nx, p.z) && !cliff(Math.sign(p.vx), 0)) p.x = nx; else p.vx = 0;
      const nz = Math.min(z1, Math.max(z0, p.z + p.vz * dt / n));
      if (free(p.x, nz) && !cliff(0, Math.sign(p.vz))) p.z = nz; else p.vz = 0;
      if (moves.air) continue;
      const y = p.floorAt(p.x, p.z, p.y);
      if (y !== p.y && Math.abs(y - p.y) < 0.36 && p.solid(p.x, p.z, y, step(), tall)) { p.x = bx; p.z = bz; p.vx = p.vz = 0; }      // up on a mattress your head may not end up in the lamp above it
      else if (y >= p.y) { p.y = y; p.vy = 0; }                       // stairs and steps up
      else if (p.y - y < 0.3) p.y = y;                           // stay on stairs going down
      else { moves.air = true; p.vy = 0; }                       // over an edge: from here on the rest of this move is in the air too
    }
    if (moves.air) {
      const was = p.y, lid = p.vy > 0 ? moves.ceiling() : Infinity; const pull = moves.pull(); p.y += p.vy * dt - pull * dt * dt / 2; p.vy -= pull * dt; if (p.y > lid) { p.y = Math.max(was, lid); p.vy = Math.min(0, p.vy); }
      const floor = p.floorAt(p.x, p.z, was, 0.08); if (p.vy > 0) p.y = Math.max(p.y, floor);       // up a flight of stairs in mid-jump
      else if (p.y <= floor) { p.y = floor; moves.air = false; p.vy = 0; if (moves.stance !== 'stand') moves.stance = 'stand'; }
    }
    // Nobody balances on the rim of a bathtub: from there you slide in.
    if (!moves.air && push < 0.1) for (const b of world.solids) if (b.hollow && Math.abs(p.y - b.y1) < 0.01 && p.over(b, p.x, p.z)) {
      const h = b.hollow, dx = Math.min(h.x1, Math.max(h.x0, p.x)) - p.x, dz = Math.min(h.z1, Math.max(h.z0, p.z)) - p.z, far = Math.hypot(dx, dz), k = far ? Math.min(1, 1.4 * dt / far) : 1; p.x += dx * k; p.z += dz * k;
    }
    if (!moves.air && !crawl && moves.prone === 0) giveWay(dt, dx, dz, tall);
    moves.vy = p.vy;
    p.speed = dt ? Math.hypot(p.x - ox, p.z - oz) / dt : 0;
    p.spin = !crawl && push > 0.1 ? spin(turn(Math.atan2(dx, dz) - p.facing), p.spin, dt, moves.air ? [4, ...p.turns.slice(1)] : p.turns) : 0; p.facing += p.spin * dt;
  };
  return p;
}
