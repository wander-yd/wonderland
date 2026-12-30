// 屋子裏哪些東西可以點，要離多近。
// What in the house can be used by pointing at it, and from how far: seats, lamps and their switches, the television, the fridge, the closet, the switches by the
// doors that change a room, and whoever is near. point.js finds which one the pointer is on.
import { FLOOR_Y, seats, switches, roomPlates, lamps as fixtures } from './layout.js';
import { chainOf } from './lamps/chain.js';
import { roomAt } from './world.js';
import { clearShare, EYE } from './camera.js';
import { onPad } from './roll.js';
import { eyeOf } from './rest.js';

// 可以改：離每樣東西幾公尺內可以點它。sit 坐，lie 躺，lamp 燈，sign 換佈置的牌子，tv 電視。
const REACH = { sit: 1.9, lie: 2.2, lounge: 2.2, lamp: 2.6, sign: 3, tv: 3.6 };        // metres from you
const round = ([x, y, z], w, h = w, d = w) => [x - w, y - h, z - d, x + w, y + h, z + d];
const flat = (p, x, z) => Math.hypot(p.x - x, p.z - z), LONG = { sit: 0.25, lounge: 0.35, lie: 1.6 }, BACK = { sit: 0, lounge: 0.3, lie: 0 };      // how far the box of a seat reaches forwards and backwards

// The seat as a box: from the hips, or the head when you lie, along the way the body points.
export function seatBox(s) {
  const y = FLOOR_Y[s.f]; if (s.pad) return [s.pad[0], y, s.pad[1], s.pad[2], y + s.h + 0.1, s.pad[3]];
  const long = LONG[s.pose], back = BACK[s.pose], X = s.at[0] - Math.sin(s.facing) * back, Z = s.at[1] - Math.cos(s.facing) * back, x = s.at[0] + Math.sin(s.facing) * long, z = s.at[1] + Math.cos(s.facing) * long, w = s.pose === 'sit' ? 0.28 : 0.32;
  return [Math.min(X, x) - w, y, Math.min(Z, z) - w, Math.max(X, x) + w, y + s.h + (s.pose === 'lie' ? 0.15 : 0.4), Math.max(Z, z) + w];
}
export function seatsNear(world, p) {
  return seats.filter(s => !s.taken && !s.flat && !s.shut && Math.abs(p.y - FLOOR_Y[s.f]) < 0.3 && (s.pad ? onPad(s, p) : flat(p, ...s.at) < REACH[s.pose] && clearShare(world, [p.x, p.y + EYE, p.z], eyeOf(s)) === 1));
}
// Every lamp and every switch plate in the room you are in, with what it switches. hand and how: as in lamps.js, when a hand gets there.
export function lampsNear(p, rooms) {
  const here = roomAt(p.x, p.y + 0.5, p.z).id, out = [];
  const near = (s, l, f, w = 0.2) => { const [x, y, z] = l.at, floor = FLOOR_Y[f]; if (Math.abs(p.y - floor) < 0.7 && flat(p, x, z) < REACH.lamp && roomAt(x, floor + 1, z).id === here) out.push({ s, hand: chainOf({ ...l, f }), how: l.k === 'floor' || l.k === 'table' ? 'chain' : 'touch', box: round([x, floor + y, z], w) }); };
  const plate = (s, [x, y, z, side]) => { const [dx, dz] = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[side], floor = y > 3 ? 3 : 0; if (roomAt(x + dx * 0.1, floor + 1, z + dz * 0.1).id === here && Math.abs(p.y - floor) < 0.7 && flat(p, x, z) < REACH.lamp) out.push({ s, hand: [x + dx * 0.03, y, z + dz * 0.03], how: 'plate', box: round([x, y, z], 0.08) }); };
  for (const l of fixtures) if (l.s && l.k !== 'none' && l.k !== 'candle') near(l.s, l, l.f, l.k === 'chandelier' ? 0.5 : 0.2);
  for (const { s, plates = [] } of switches) for (const q of plates) plate(s, q);
  for (const r of rooms) if (r.id === here) { plate('look:' + r.id, roomPlates[r.id]); for (const l of r.room.look.lamps) if (l.k !== 'none') near('look:' + r.id, l, r.room.look.floor ?? 1); }
  return out;
}
export const within = (p, [x, y, z], far = REACH.sign) => flat(p, x, z) < far && Math.abs(p.y + 1.2 - y) < 1.6;
export const box = round, FAR = REACH;
