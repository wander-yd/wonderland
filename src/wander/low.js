// 跳起來和趴下時，身體的形狀。
// The shapes of a jump and of lying face down, as numbers. motion.js puts the bones there.
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Where a foot is in the air: ahead of the body, above the lowest it can hang, and how far the toes point down.
// vy: how fast he rises, metres per second. v: how fast he goes ahead. lead: the leg that goes first.
export function airborne(vy, v, lead, size) {
  const go = smooth(v, 1.2, 4), rise = clamp(vy / 4, -1, 1), top = 1 - rise * rise, down = smooth(-rise, 0.35, 1);
  const spot = { ahead: lead ? 0.05 * top : -0.07 * top, up: (lead ? 0.17 : 0.13) * top, pitch: mix(0.75, 0.12, smooth(-rise, -0.4, 0.9)) }, leap = lead ? { ahead: 0.36, up: mix(0.24, 0.05, down), pitch: mix(0.1, -0.2, down) } : { ahead: mix(-0.42, -0.2, down), up: mix(0.26, 0.2, down), pitch: 1 };
  return { ahead: mix(spot.ahead, leap.ahead, go) * size, up: mix(spot.up, leap.up, go) * size, pitch: mix(spot.pitch, leap.pitch, go) };
}

// pr: 0 crouching, 1 flat on the floor. First the hands go down and the feet go back, then the hips sink.
// Turns are in degrees, places in metres from the spot on the floor under the hips.
export function lying(pr, { phase, crawl, reach, trunk, belly, breath }) {
  const w = phase * Math.PI * 2, s = Math.sin(w) * crawl;
  return {
    turn: smooth(pr, 0, 0.75), back: smooth(pr, 0, 0.6), sink: smooth(pr, 0.3, 1), plant: smooth(pr, 0.05, 0.45), hips: belly,
    hipsTurn: [88, 0, s * 7], spineTurn: [-13, 0, -s * 5], chestTurn: [-15 + breath * 0.5, 0, -s * 5], neckTurn: [-20, 0, 0], headTurn: [-24, 0, s * 3],
    foot(j) {                                                          // the leg on the side that reaches ahead is drawn up beside the body
      const draw = Math.max(0, Math.sin(w) * j) * crawl; return { x: j * (0.02 + 0.13 * draw), y: 0.055, z: 0.06 - reach * 0.985 + 0.25 * draw, lift: 0.05 * Math.sin(Math.PI * smooth(pr, 0, 0.6)), pitch: 2.75 };
    },
    hand(j) { const go = -Math.cos(w) * j * crawl; return { x: j * 0.15, y: 0.045 + 0.05 * Math.max(0, Math.sin(w) * j) * crawl, z: trunk * 0.93 + 0.15 + 0.11 * go }; },
  };
}
