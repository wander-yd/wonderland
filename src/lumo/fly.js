// 你是 Lumo 時，怎麼飛和怎麼走。
// How Lumo gets about while you are him: he swims through the air at the height you choose, and walks once he is on the floor.
// No drawing here, so the tests can use it. player.y stays the floor under him, so that the house still knows which floor you are on;
// player.flight.alt is how high his paws are, and lift how far that is above the floor.
import { roofY, SIZE, lamps, slabs, FLOOR_Y, outdoors } from '../layout.js';
import { tightOf, DRAWN } from './tight.js';
import { landY, lift } from '../land.js';

export const BEAM = 0.18;                          // how far the beams hang below the floor above
export const HOVER = 0.85, TALL = 0.42;           // how high his paws are when he takes off, and his height with the gills
// 可以改：你是 Lumo 時的速度，每秒幾公尺。rise 往上，sink 往下，walk、run 在地上，fly、dash 在空中。
export const PACE = { rise: 1.3, sink: 1.5, fall: 1.9, walk: 0.55, run: 1.2, fly: 1.6, dash: 3 };       // metres per second
// 可以改：游動的手感。go 越小，起步越慢；stop 越小，放手後滑得越遠（距離約是速度除以 stop）；upDown 是上下的，越小越飄。
export const FEEL = { go: 3.5, stop: 2.3, upDown: 4 };
// 可以改：往下飛會停在離地幾公尺，再按一次往下才着地。
export const SKIM = 0.12;
// 可以改：在地上按一下是小跳。up 是起跳的速度，pull 是往下拉多快；高度約是 up × up ÷ (2 × pull)，現在約 28 公分。
export const HOP = { up: 2, pull: 7 };
const HALF = 0.24, STEP = 0.35, TOP = 3.5;        // half his width, the highest step he walks up, and how high he goes outdoors
const WIDE = 0.3;                                 // a thing at least this wide is something to stand on
const EDGE = { step: STEP + 0.02, slab: STEP + 0.02, wall: 0.07 };       // how far the edges that belong to the stairs may stick up before him while he is close to the floor

// The lamps are not in the world's blocks, but he can reach them. A lamp hangs from the floor above it, or from the roof where there is none.
export const hanging = lamps.filter(l => !l.out && ['pendant', 'chandelier'].includes(l.k)).map(l => { const [x, y, z] = l.at, r = l.k === 'chandelier' ? 0.6 : 0.2, at = FLOOR_Y[l.f] + y; return { kind: 'lamp', x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: at - 0.2, y1: l.f === 0 && slabs.some(([a, b, w, d]) => x > a && x < a + w && z > b && z < b + d) ? FLOOR_Y[1] - BEAM : 9 }; });
// 可以改：每一格最多花幾毫秒，先把附近的東西算好。
const AHEAD = 1.5;
const UP = 0.1;                                    // how far he steps up from one cushion to the next

// A pine is a thin trunk with branches further up, as src/forest.js draws it; for people it is one post (src/world.js).
const pines = world => (world.trees ?? []).flatMap(({ x, z, h }) => { const base = landY(x, z), low = base - 0.03 + h * 0.11, box = (r, y0, y1) => ({ kind: 'pine', x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0, y1 }); return [box(h * 0.022, base, low), box(h * 0.13, low, 4 + lift(x, z))]; });

export function createFlight(p, world) {
  const f = { alt: 0, lift: HOVER, vy: 0, land: false, lying: false, rise: 0, hop: false, rest: 0, slope: 0, under: 0 };
  let sank = false, rose = false;                   // whether down, or up, was held a moment ago
  let goal = null, held = true, put = true, last = [0, 0, 0], solids = null, things = null, stamp;
  // The house can change its furniture, so the list is made again when it does.
  const all = () => { if (solids !== world.solids || things.n !== world.solids.length || stamp !== world.stamp) { solids = world.solids; stamp = world.stamp; things = [...world.solids.filter(b => !b.tree).map(b => b.kind === 'slab' ? { ...b, y0: b.y0 - BEAM } : b), ...world.blocks.filter(b => b.kind === 'step'), ...hanging, ...pines(world)]; things.n = world.solids.length; } return things; };
  const over = (b, x, z) => x + HALF > b.x0 && x - HALF < b.x1 && z + HALF > b.z0 && z - HALF < b.z1;
  // Everything over or under this spot, piece by piece. The pieces of a thing are made when he first comes to it, or before that, a little in each picture.
  const tight = tightOf(world); let spot = null, next = null;
  const here = (x, z) => { const list = all(); if (spot?.x === x && spot.z === z && spot.list === list) return spot.found; const found = []; for (const b of list) if (over(b, x, z)) { if (!DRAWN.test(b.kind)) found.push(b); else for (const q of tight(b)) if (over(q, x, z)) found.push(q); } spot = { x, z, list, found }; return found; };
  f.touches = (x = p.x, z = p.z) => here(x, z);
  const floor = (x, z, alt) => p.floorAt(x, z, alt, -99);          // the floor or the stairs, never furniture
  // The first steps ahead and the edge of the upper floor count as part of the stairs he is on.
  const hits = (x, z, alt, low) => here(x, z).find(b => b.y1 > alt + (low ? EDGE[b.kind] ?? 0.005 : 0.005) && b.y0 < alt + TALL);
  const roof = x => Math.min(roofY(x - HALF), roofY(x + HALF)) - 0.3 - TALL, inside = (x, z) => x > 0 && x < SIZE.w && z > 0 && z < SIZE.d;
  const lid = (x, z) => inside(x, z) ? roof(x) : TOP + lift(x, z);
  // The top of whatever is under him, and whether he can stand on it.
  function under(x, z, alt) {
    const base = floor(x, z, alt); let y = base, firm = true;
    const tops = here(x, z).filter(b => b.kind !== 'step' && !(EDGE[b.kind] && b.y1 < base + STEP) && b.y1 > base && b.y1 <= alt + 0.006); for (const b of tops) y = Math.max(y, b.y1);
    if (y > base) { const flat = tops.filter(b => b.y1 > y - 0.06), wide = a => Math.max(...flat.map(b => b[a + '1'])) - Math.min(...flat.map(b => b[a + '0'])); firm = wide('x') > WIDE && wide('z') > WIDE; }
    return { y, firm };
  }
  // Where his paws would be over there, or null if there is no room. The floor carries him up and down the stairs; over an edge he keeps his height.
  function there(x, z) {
    const now = floor(p.x, p.z, f.alt), next = floor(x, z, f.alt), low = f.alt - now < STEP, free = y => y >= next - 1e-9 && y <= lid(x, z) + 1e-9 && !hits(x, z, y, low);
    const high = Math.min(lid(x, z), Math.max(next, f.alt + (Math.abs(next - now) < 0.5 && f.alt - now < 1.4 ? next - now : 0)));
    if (f.on && f.on.y > now + 0.01) { const y = Math.max(f.alt, next, ...here(x, z).filter(b => b.y1 <= f.alt + UP).map(b => b.y1)); return free(y) ? y : null; }       // walking on furniture
    return free(high) ? high : free(Math.max(f.alt, next)) ? Math.max(f.alt, next) : null;
  }

  // He starts in the air. Whoever moves the player elsewhere may do so after this, so the height is taken when he next moves.
  f.reset = () => { Object.assign(f, { alt: p.y + HOVER, lift: HOVER, vy: 0, land: false, lying: false, hop: false, slope: 0, under: p.y }); f.on = null; goal = null; held = put = true; };
  // At this height from now on, where the player already stands, if there is room for him. Says whether there is.
  f.start = alt => { if (hits(p.x, p.z, alt, alt - p.y < STEP) || alt > lid(p.x, p.z) + 0.05) return false; Object.assign(f, { alt, lift: alt - p.y, vy: 0 }); put = false; last = [p.x, p.y, p.z]; return true; };
  // Down to the floor to lie there, and up on his paws again.
  f.lie = () => { f.lying = !f.lying; if (f.lying) { f.land = true; goal = null; } };
  // To a height above the floor by himself, as when somebody strokes him.
  f.to = lift => { goal = lift; f.land = f.lying = f.hop = false; };
  Object.defineProperties(f, { walking: { get: () => f.land && !!f.on }, over: { get: () => (f.lift - HOVER) * (1 - f.rest) } });      // over: how much higher than usual he is, for the camera

  // dx, dz: which way, length 0 to 1. f.rise: 1 up, -1 down, 0 stay. In the air he swims: he starts softly and glides on when you let go.
  f.update = (dt, dx, dz, run, pace = Infinity) => {
    if (!(dt > 0)) return; p.met = null; { const list = all(), far = b => Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.z0 + b.z1) / 2 - p.z) + Math.abs(b.y0 - p.y); if (next?.of !== list) { next = list.filter(b => DRAWN.test(b.kind)).sort((a, b) => far(a) - far(b)); next.of = list; } if (next.length) tight.ahead(next, AHEAD); } if (!put && (p.y !== last[1] || Math.hypot(p.x - last[0], p.z - last[2]) > 0.5)) f.reset();
    if (put) { put = false; f.alt = p.y + HOVER; } const was = f.alt; let rise = f.rise; if (held) { if (rise) rise = 0; else held = false; }     // a key still down from getting up does not count
    const push = Math.hypot(dx, dz); if (f.lying && (push > 0.1 || rise > 0)) f.lying = false;
    // From the floor up is a hop first. Up once more in the air, or still held at the top of it, and he swims off. In the air up is up.
    const fresh = rise > 0 && !rose; rose = rise > 0;
    if (rise > 0 && f.land && f.on && !f.hop) { if (fresh) { f.hop = true; f.vy = HOP.up; } }
    else if (rise > 0 && !(f.hop && !fresh && f.vy > 0)) { if (f.land) goal = HOVER; f.land = f.hop = false; if (goal !== null && f.lift >= goal) goal = null; }
    if (rise < 0) goal = null; const pressed = rise < 0 && !sank; sank = f.rise < 0;

    // Up and down first.
    const s = under(p.x, p.z, f.alt), d = goal === null ? 0 : goal - f.lift, gap = f.alt - s.y - SKIM;
    if (pressed && s.firm && gap < 0.06) f.land = true;      // down once more, just above the floor
    // Before he lands on purpose he stops just above whatever is under him, however long down is held.
    const want = rise > 0 ? PACE.rise : f.land ? -PACE.fall : rise < 0 || goal === null && gap < 0 ? Math.max(-PACE.sink, Math.min(PACE.rise, -gap * 3)) : goal === null ? 0 : Math.max(-PACE.sink, Math.min(PACE.rise, d * 2)); if (goal !== null && Math.abs(d) < 0.02 && Math.abs(f.vy) < 0.05) goal = null;
    if (f.hop) f.vy -= HOP.pull * dt; else f.vy += (want - f.vy) * (1 - Math.exp(-dt * (f.land ? 7 : goal !== null ? 8 : FEEL.upDown))); f.on = null;
    let y = Math.min(f.alt + f.vy * dt, lid(p.x, p.z)); if (!f.land && f.vy < 0) { const low = Math.min(f.alt, s.y + SKIM); if (y < low) { y = low; f.vy = 0; } }
    if (f.vy > 0) for (const b of here(p.x, p.z)) if (b.y0 >= f.alt + TALL - 0.01 && y > b.y0 - TALL) { y = Math.max(f.alt, b.y0 - TALL); f.vy = 0; }
    if (y <= s.y + 0.002) { y = s.y; if (f.vy <= 0) { f.vy = 0; if (s.firm && f.land) { f.on = s; f.hop = false; } } }
    f.alt = y; f.under = s.y;

    // Then ahead: in small moves, one axis at a time, so that he slides along things.
    const top = Math.min(pace, f.land ? run ? PACE.run : PACE.walk : run ? PACE.dash : PACE.fly), ease = 1 - Math.exp(-dt * (f.land ? 12 : push > 0.1 ? FEEL.go : Math.max(FEEL.stop, p.speed * 1.25)));
    p.wx = dx * top; p.wz = dz * top; p.vx += (p.wx - p.vx) * ease; p.vz += (p.wz - p.vz) * ease;
    const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.06)), [x0, z0, x1, z1] = outdoors.bounds, ox = p.x, oz = p.z;
    for (let i = 0; i < n; i++) for (const [k, v, lo, hi] of [['x', 'vx', x0, x1], ['z', 'vz', z0, z1]]) {
      const q = { x: p.x, z: p.z }; q[k] = Math.min(hi, Math.max(lo, p[k] + p[v] * dt / n));
      const a = f.lift < 1.6 && p.meets(q.x, q.z, p.y) ? null : there(q.x, q.z); if (a === null) p[v] = 0; else { p[k] = q[k]; f.alt = a; }
    }
    p.y = floor(p.x, p.z, f.alt); f.lift = f.alt - p.y; last = [p.x, p.y, p.z]; p.vy = (f.alt - was) / dt; p.speed = Math.hypot(p.x - ox, p.z - oz) / dt;
    if (push > 0.1) { const t = Math.atan2(dx, dz) - p.facing; p.facing += Math.atan2(Math.sin(t), Math.cos(t)) * (1 - Math.exp(-dt * (f.on ? 7 : 6))); }
    // On the stairs his body lies along the slope.
    const a = Math.sin(p.facing) * 0.18, b = Math.cos(p.facing) * 0.18, tilt = f.on && f.on.y < p.y + 0.01 ? Math.atan2(floor(p.x + a, p.z + b, f.alt) - floor(p.x - a, p.z - b, f.alt), 0.36) : 0;
    f.slope += ((Math.abs(tilt) < 0.75 ? tilt : 0) - f.slope) * (1 - Math.exp(-dt * 10));
  };
  f.reset(); return f;
}
