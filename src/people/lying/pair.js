// 兩個人躺在同一張床上：都側躺，面對面，靠得很近。
// Two people in one bed, each on their side, face to face. This says where each of them lies; how, comes out of settle.js: a plane halfway between them is as solid as a wall for both, so that
// neither arms nor knees go into the other.
//
//   const two = pairIn(bed, sizes)      bed: ground.bed(seat). sizes: [a, b], motion.size of who lies on the left (+x) and on the right of the bed, seen lying in it
//     undefined while the bed is still being measured (ask again in the next picture), null if it is too narrow, else { places: [seat, seat], hands: { x, y, z } in the world }
//   A place has beside: 1 or -1, on which side of the middle it is, and gap: how far the middle is from it. Give it to sit() as any other lying seat.
import { clamp } from '../../maths.js';

// 可以改：NEAR 是兩個人的頭的中心相距多少公尺（身高 1.6 公尺的人）；BACK 是背後最少要留多少。
const NEAR = 0.4, BACK = 0.2, HANDS = 0.36;         // HANDS: how far below the middle of the heads their hands meet

export function pairIn(bed, [a, b]) {
  if (!bed) return undefined; const { seat, edges, walls, pillow, flat } = bed, side = s => Math.min(0.78, ...[...edges.map(e => [e, 0]), ...walls].map(w => w[0] ?? w).filter(e => e.x !== undefined && e.side === -s).map(e => Math.abs(e.x))), left = side(1), right = side(-1), apart = NEAR * (a + b) / 2, ga = apart * a / (a + b), gb = apart - ga, need = [ga + BACK * a, gb + BACK * b];
  if (left + right < need[0] + need[1]) return null; const mid = clamp(pillow?.mid ?? 0, need[1] - right, left - need[0]), sin = Math.sin(seat.facing), cos = Math.cos(seat.facing), x0 = seat.x ?? seat.at[0], z0 = seat.z ?? seat.at[1];
  const at = (x, z = 0) => [x0 + x * cos + z * sin, z0 - x * sin + z * cos], place = (x, beside, gap) => { const [x1, z1] = at(x); return { ...seat, at: [x1, z1], ...seat.x !== undefined && { x: x1, z: z1 }, beside, gap }; }, [hx, hz] = at(mid, (pillow?.z ?? 0) + HANDS * (a + b) / 2);
  return { places: [place(mid + ga, 1, ga), place(mid - gb, -1, gb)], hands: { x: hx, y: (seat.y ?? 0) + flat + 0.1, z: hz } };
}
