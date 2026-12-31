// 在大片軟墊上躺下和滾來滾去。
// Lying on a big soft floor and rolling about on it. A seat with `pad: [x0, z0, x1, z1]` is one: you lie down wherever you
// stand on it, and pushing a direction turns you across that direction and rolls you there. No drawing here; motion.js turns the figure.
import { clamp, turn } from './maths.js';

const LONG = 1.55, HALF = { wide: 0.2, thick: 0.12 }, ROUND = 0.165, SPEED = 1.05, SPIN = 2.6;      // metres from head to feet, half a body lying down, metres along for each radian, metres and radians a second
const ALONG = [-0.05, 0.4, 0.8, 1.2, 1.55];
// How high the middle of a body is over the floor, rolled this far (0: on the back).
export const heightOf = roll => Math.hypot(HALF.wide * Math.sin(roll), HALF.thick * Math.cos(roll)); heightOf.flat = HALF.thick;
const point = (at, facing, d) => [at[0] + Math.sin(facing) * d, at[1] + Math.cos(facing) * d];
export const onPad = (s, p) => p.x > s.pad[0] && p.x < s.pad[2] && p.z > s.pad[1] && p.z < s.pad[3];

// Keeps head and feet on the pad.
function keep(pad, at, facing) {
  const f = [Math.sin(facing) * LONG, Math.cos(facing) * LONG]; return at.map((v, i) => { const m = 0.16, lo = pad[i] + m - Math.min(0, f[i]), hi = pad[i + 2] - m - Math.max(0, f[i]); return clamp(v, lo, hi); });
}
// Whether someone else lies or sits there. Only closer counts, so that two who ended up together can part.
const near = (seats, at, facing) => { let least = Infinity; for (const s of seats) if (s.taken && s.tv && !s.floor) for (const d of [-0.55, -0.2, 0.2, 0.55, 0.85]) { const [x, z] = point(s.at, s.facing, d); for (const e of ALONG) { const [u, v] = point(at, facing, e); least = Math.min(least, Math.hypot(x - u, z - v)); } } return least; };

// Your own place on it: where you stand or point (x, z is the middle of the body), feet towards what the seat looks at.
export function lieOn(s, { x, z }) {
  const facing = s.facing, at = keep(s.pad, [x - Math.sin(facing) * LONG / 2, z - Math.cos(facing) * LONG / 2], facing); return { ...s, at, facing, roll: 0 };
}

// A place to lie beside whoever lies on it, half a metre to one side; null where there is no room.
export function besideOn(s, seats) {
  for (const way of [1, -1]) for (const d of [0.55, 0.62]) { const at = keep(s.pad, [s.at[0] + Math.cos(s.facing) * d * way, s.at[1] - Math.sin(s.facing) * d * way], s.facing); if (Math.hypot(at[0] - s.at[0], at[1] - s.at[1]) > 0.5 && near(seats.filter(q => q !== s), at, s.facing) > 0.36) return { ...s, at, roll: 0, rolling: false, taken: null, lent: true }; }
  return null;
}

// go: { x, z }, the wanted direction in the house. Without one, the roll you are in is finished, so that you end on your back.
export function rollOn(s, go, dt, seats = []) {
  const push = Math.min(1, Math.hypot(go.x, go.z)), was = { at: [...s.at], roll: s.roll }, free = (at, f) => { const d = near(seats, at, f); return d > 0.36 || d >= near(seats, s.at, s.facing) - 1e-6; };
  let along = 0;
  if (push > 0.2) {
    const want = Math.atan2(go.x, go.z), off = [want + Math.PI / 2, want - Math.PI / 2].map(a => turn(a - s.facing)).sort((a, b) => Math.abs(a) - Math.abs(b))[0], by = clamp(off, -SPIN * dt, SPIN * dt);
    const mid = point(s.at, s.facing, LONG / 2), f = s.facing + by, at = keep(s.pad, point(mid, f, -LONG / 2), f); if (free(at, f)) { s.at = at; s.facing = f; }
    along = (go.x * Math.cos(s.facing) - go.z * Math.sin(s.facing)) * SPEED * dt * Math.max(0, 1 - Math.abs(off) / 0.9);
  } else { const left = turn(s.roll); if (Math.abs(left) > 1e-3) along = Math.sign(left) * Math.min(Math.abs(left) * ROUND, SPEED * 0.8 * dt); }
  if (along) {                                                       // sideways, to where the left side points
    const to = keep(s.pad, [s.at[0] + Math.cos(s.facing) * along, s.at[1] - Math.sin(s.facing) * along], s.facing), went = (to[0] - s.at[0]) * Math.cos(s.facing) - (to[1] - s.at[1]) * Math.sin(s.facing);
    if (push <= 0.2 || went && free(to, s.facing)) { if (free(to, s.facing)) s.at = to; s.roll -= (push > 0.2 ? went : along) / ROUND; }      // at the edge you lie down where you are
  }
  s.rolling = Math.hypot(s.at[0] - was.at[0], s.at[1] - was.at[1]) + Math.abs(s.roll - was.roll) > 1e-3 * dt; return s.rolling;
}
// Where to stand up: beside the middle of the body.
export const middle = s => point(s.at, s.facing, LONG / 2);
