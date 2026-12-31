// 角色自己的座位：他坐着時留給他，他走開了誰都可以坐。
// A place someone has in the house while you are not them: nobody walks through them there. While they are up and about, anybody may sit on it.
import { seats, furniture, FLOOR_Y } from './layout.js';
import { basinOf } from './bath/tub.js';

// P: { x, z, facing } of a seat downstairs, k: whose it is. keep() holds the place, free() gives it back. Hold every place before Lumo is made: he learns once what is in his way.
export function createPlace(world, P, k) {
  const c = Math.round(Math.cos(P.facing)), s = Math.round(Math.sin(P.facing)), reach = (at, d, side) => d ? (d > 0 ? [at - 0.3, at + 0.62] : [at - 0.62, at + 0.3]) : [at - side, at + side], [x0, x1] = reach(P.x, s, 0.27), [z0, z1] = reach(P.z, c, 0.27);
  const block = { kind: 'someone', k, x0, x1, z0, z1, y0: 0, y1: 1.65, yA: 1.65, yB: 1.65, solid: true, cam: false, alongX: false }, lists = [world.blocks, world.solids];
  const i = seats.findIndex(q => q.f === 0 && Math.hypot(q.at[0] - P.x, q.at[1] - P.z) < 0.3), seat = seats[i]; let kept = false;
  const wall = on => { for (const l of lists) if (l.includes(block) !== on) on ? l.push(block) : l.splice(l.indexOf(block), 1); };
  const offer = on => { if (seat && seats.includes(seat) !== on) on ? seats.splice(i, 0, seat) : seats.splice(seats.indexOf(seat), 1); }; if (seat) seat.whose = k;
  const place = {
    block, seat,
    keep() { if (kept) return; kept = true; wall(true); offer(false); },
    free() { if (!kept) return; kept = false; wall(false); offer(true); },
    // Up and about: you can walk there, and sit there too.
    empty(on) { if (kept) { wall(!on); offer(on); } },
  };
  place.keep(); return place;
}
// The block a room's look puts where its resident is. It sinks out of the way while you are that resident.
export function clearBlock(world, k, away) {
  for (const b of world.blocks) if (b.k === k) { b.high ??= [b.y0, b.y1]; [b.y0, b.y1] = away ? [-9, -9] : b.high; }
}

// How you sit, for whoever you are: where, how far down already, and where you stood. Used by every figure's own way of sitting.
export function createSeating(world) {
  // Whether the seat goes on under the knees, like a window bench you sit along: then the legs rest on it.
  const benches = new Map(), bench = s => {
    if (!benches.has(s)) { const x = s.at[0] + Math.sin(s.facing) * 0.6, z = s.at[1] + Math.cos(s.facing) * 0.6, top = FLOOR_Y[s.f] + s.h; benches.set(s, s.pose === 'sit' && s.h >= 0.35 && world.blocks.some(b => b.kind === 'item' && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && Math.abs(b.y1 - top) < 0.12)); }
    return benches.get(s);
  };
  return rest => rest?.seat ? { ...rest.seat, along: rest.seat.pose === 'lounge' ? !rest.seat.floor : rest.seat.along || bench(rest.seat), basin: rest.seat.tub ? basinOf(furniture.find(f => f.id === rest.seat.tub)) : null, x: rest.seat.at[0], z: rest.seat.at[1], y: FLOOR_Y[rest.seat.f], share: rest.share, up: rest.up, from: rest.from } : null;
}
// The seat a resident has in this look of her room, for when she isn't on it: you are her, or she is about the house. whose: her id.
export const ownSeat = ({ at, y = FLOOR_Y[1], h, facing }, whose) => ({ f: 1, at, h: y - FLOOR_Y[1] + h, facing, look: [at[0] + Math.sin(facing) * 2, FLOOR_Y[1] + 1.1, at[1] + Math.cos(facing) * 2], pose: 'sit', zh: '自己的位子', own: true, whose });
// Puts one seat in the list, or takes it out again. The same place gives the same seat, so whoever sits there already goes on sitting. now: that seat, also while it isn't in the list.
export function createOwnSeat(whose) {
  let on = null, of = null; const own = p => { if (p && p !== of) { own(null); of = p; own.now = ownSeat(p, whose); } if (on && !p) seats.splice(seats.indexOf(on), 1); if (p && !on) seats.push(own.now); on = p ? own.now : null; };
  own.now = null; own.move = p => { if (p !== of) { own(null); of = p; own.now = p && ownSeat(p, whose); } }; return own;
}
