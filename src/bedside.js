// 坐在床邊：每張床旁邊可以並肩坐的兩個位子，躺着的人旁邊的位子，和兩個人一起躺的位子。
// Places beside somebody for two who hold hands: two on the edge of a bed, one next to whoever lies in it, and one beside you on a soft floor.
// They are not in the lists of the rooms. They come from the bed and from what stands round it, so that every bed has them, also in a new room. No drawing here.
//
//   edges(world, player, bed)       [two seats side by side on one edge of this bed], or [] where nobody can get at it
//   beside(world, player, seat)     the seat next to whoever lies in `seat`: on the edge of the bed, or lying on the same pad; or null
//   shared(world, player, bed, sizes, mate)   both in the bed itself, face to face (src/people/lying/pair.js): { you, them }, undefined while the bed is still being measured, null where two have no room
//   clearEdges()                   the furniture has changed
//   lend(s), sweep(inUse)           a place is in the list of all seats only while somebody has it
import { FLOOR_Y, seats } from './layout.js';
import { besideOn } from './roll.js';
import { pairIn } from './people/lying/pair.js';

// 可以改：IN 是坐的位子離床邊多少公尺，APART 是兩個人相隔多少公尺，NEXT 是坐在躺着的人旁邊時，離枕頭多遠。
const IN = 0.16, APART = 0.6, NEXT = 0.95;
const LEGS = 0.2, BOARD = 0.14;      // where the legs hang before the edge; how much higher than the bed a board may stand there

// To the sides of whoever lies there, 1 is left, or over the foot, 0: along is then across.
const at = (s, along, out, way) => { const [a, b] = way ? [along, out * way] : [out, along], sin = Math.sin(s.facing), cos = Math.cos(s.facing); return [s.at[0] + sin * a + cos * b, s.at[1] + cos * a - sin * b]; };
const within = (b, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
// How far the bed goes that way: its solid, or, for bedding on the floor, as far as one would stand on it.
function rim(world, player, s, along, way) {
  const y = FLOOR_Y[s.f], [x, z] = at(s, along, way ? 0 : 0.8, way), b = world.solids.find(b => within(b, x, z) && b.y0 < y + 0.3 && b.y1 > y + 0.2 && b.y1 < y + 0.8), on = b ? (x, z) => within(b, x, z) : (x, z) => player.floorAt(x, z, y + 0.4) > y + s.h - 0.1;
  let d = way ? 0.2 : 1; for (; d < 2.2; d += 0.02) if (!on(...at(s, along, d, way))) break; return d;
}
function place(world, player, s, along, way) {
  const y = FLOOR_Y[s.f], out = rim(world, player, s, along, way), [x, z] = at(s, along, out + LEGS, way); if (out > (way ? 1.5 : 2.1) || player.solid(x, z, y, 0.24, 1.5, 0.13) || Math.abs(player.floorAt(x, z, y + 0.05) - y) > 0.3) return null;
  const facing = s.facing + way * Math.PI / 2, on = at(s, along, out - IN, way); if (world.solids.some(b => b.y1 > y + s.h + BOARD && b.y0 < y + 1.4 && [-0.12, IN + 0.05].some(d => within(b, ...at(s, along, out - IN + d, way))))) return null;
  return { f: s.f, at: on, h: s.h, facing, pose: 'sit', bed: s, lent: true, look: [on[0] + Math.sin(facing) * 2.5, y + 1.1, on[1] + Math.cos(facing) * 2.5] };
}
const free = s => s && !seats.some(q => q !== s && q.taken && q.f === s.f && Math.hypot(q.at[0] - s.at[0], q.at[1] - s.at[1]) < 0.45 && q.pose !== 'lie');
// Every pair of places on a bed's edges is worked out once, until the furniture changes: this is asked several times a second.
let known = new Map(), stamp = ''; export const clearEdges = () => { known = new Map(); };
function pairs(world, player, s) {
  const now = `${world.solids.length} ${world.stamp ?? ''}`; if (now !== stamp) { stamp = now; clearEdges(); } let list = known.get(s); if (list) return list; known.set(s, list = []);
  for (const way of [1, -1, 0]) for (let a = way ? 0.25 : -0.5; a + APART < (way ? 1.75 : 0.6); a += 0.1) { const two = [a, a + APART].map(d => place(world, player, s, d, way)); if (two.every(Boolean)) { [two[0].pair, two[1].pair] = [two[1], two[0]]; list.push({ two, cost: Math.abs(a - (way ? 0.55 : -0.3)) * 0.5 + (way ? 0 : 0.5) }); } }
  return list;
}
export function edges(world, player, s) {
  if (s.pose !== 'lie' || s.pad) return []; let best = [], least = Infinity;
  for (const { two, cost } of pairs(world, player, s)) { const far = Math.min(...two.map(q => Math.hypot(q.at[0] - player.x, q.at[1] - player.z))) + cost; if (far < least && two.every(free)) { least = far; best = two; } }
  return best;
}
export function beside(world, player, s) {
  if (s.pad) return besideOn(s, seats); let best = null, least = Infinity;
  for (const way of [1, -1]) for (const a of [NEXT, NEXT + 0.2, NEXT - 0.2, NEXT + 0.4]) { const q = place(world, player, s, a, way); if (!free(q)) continue; const far = Math.hypot(q.at[0] - player.x, q.at[1] - player.z) + Math.abs(a - NEXT); if (far < least) { least = far; best = q; } }
  return best;
}
// sizes: [yours, theirs], their motion.size. mate: where they are now. They get the side they can get at, so that nobody climbs over you.
export function shared(world, player, s, [yours, theirs], mate) {
  if (s.pose !== 'lie' || s.pad || !world.under) return null; const y = FLOOR_Y[s.f], across = (mate.x - s.at[0]) * Math.cos(s.facing) - (mate.z - s.at[1]) * Math.sin(s.facing);
  const [way] = [1, -1].filter(way => [0, 0.2, -0.2, 0.4].some(d => place(world, player, s, NEXT + d, way))).sort((a, b) => (b - a) * across); if (!way) return null;
  const two = pairIn(world.under.bed({ ...s, x: s.at[0], z: s.at[1], y }), way > 0 ? [theirs, yours] : [yours, theirs]); if (!two) return two;
  const [them, you] = way > 0 ? two.places : [...two.places].reverse(), looks = ({ at }) => [at[0], y + s.h + 0.2, at[1]];
  Object.assign(you, { look: looks(them), pair: them }); Object.assign(them, { look: looks(you), pair: you }); for (const q of [you, them]) Object.assign(q, { bed: s, lent: true, taken: null, hands: two.hands });
  return { you, them };
}
export const lend = s => { if (s.lent && !seats.includes(s)) seats.push(s); return s; };
export function sweep(inUse) { for (let i = seats.length - 1; i >= 0; i--) if (seats[i].lent && !seats[i].taken && !inUse.includes(seats[i])) seats.splice(i, 1); }
