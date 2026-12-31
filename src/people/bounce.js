// 坐到沙發、扶手椅、懶骨頭上：身體先沉下去，彈回來一點，再靜下來；起身前也先往下壓一壓。
// Soft seats give and come back under whoever sits down. A seat says how soft it is by itself (`soft` in the lists of seats); hard ones have no such word and nothing moves on them.
//
//   motion.bounce = createBounce(motion)     motion: from createMotion()
//   motion.bounce(seat, dt)                  once a picture, seat or null, when motion.js has set the hips: metres to add to their height, exactly 0 once all is still
//   motion.bounce.y                          the same again, for sitting.js, which sets the hips after that and tells in .hips how high above the floor of the seat it had them
import { smooth, clamp } from '../maths.js';

// 可以改：BEAT 是一秒彈幾下，CALM 是多快靜下來（0 一直彈，1 不彈），DEEP 是最多沉幾公尺。
const BEAT = 1.7, CALM = 0.38, DEEP = 0.075;
// 可以改：LAND 是坐下時最少、最多用多快的速度壓下去（每秒公尺），PUSH 是起身前往下壓的速度。
const LAND = [0.7, 1.05], PUSH = 0.42;
const NEAR = 0.065, SOON = 0.11, STEP = 1 / 120;      // how far above where they end the hips are when they touch the seat; SOON: seconds a push of one metre a second takes, so that nothing jolts; the spring is reckoned in steps this short, so that a slow picture bounces like a quick one

export function createBounce(motion) {
  let y = 0, v = 0, push = 0, of = null, high = 0, landed = false, up = false; const { group, bones } = motion.rig, w = BEAT * Math.PI * 2;
  // For the shadow on the cushion (src/grounded.js), which stays where the cushion is: how far the body is in it now, and how high it is.
  const tell = (d, top = null) => { group.userData.sunk = d; group.userData.seatTop = top; return bounce.y = d; };
  function bounce(seat, dt) {
    if (!seat) { of = bounce.hips = null; y = v = push = 0; return tell(0); }
    const { soft = 0, share } = seat, at = seat.x * 97 + seat.z, now = bounce.hips ?? group.position.y + bones.hips.position.y - seat.y, top = seat.pose === 'sit' && share > 0.5 ? seat.y + seat.h + 0.005 : null; bounce.hips = null;
    // Somebody new to this seat: they are on their way down, or they sit there already and nothing moves.
    if (of !== at) { of = at; y = v = push = 0; up = !!seat.up; landed = share >= 1; high = now; }
    if (!soft || !dt) return tell(y = v = push = 0, top);
    const fall = (high - now) / dt; high = now;
    if (!seat.up && up) landed = share > 0.8; if (seat.up && !up && landed) push += PUSH * soft * motion.size; up = !!seat.up;
    if (!landed && !up && (share >= 1 || share > 0.3 && now < seat.h + motion.manner.seatThick + NEAR)) { landed = true; push += clamp(fall, ...LAND) * soft * motion.size; }
    for (let t = Math.min(dt, 0.1); t > 1e-9; t -= STEP) { const d = Math.min(t, STEP), now = Math.min(push, d / SOON); push -= now; v -= now + (w * w * y + 2 * CALM * w * v) * d; y = Math.max(-DEEP, y + v * d); }
    if (!push && Math.abs(y) < 2e-4 && Math.abs(v) < 4e-3) y = v = push = 0;
    return tell(up ? y * smooth(share, 0.65, 0.9) : y, top);
  }
  bounce.y = 0; bounce.hips = null; return bounce;
}
