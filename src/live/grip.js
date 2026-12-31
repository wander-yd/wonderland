// 手指握住東西：每根手指慢慢彎，碰到杯子、書或手把就停。
// Fingers that close until they touch. Nothing here is posed by hand: every finger is bent a little more, joint after joint, until it meets the thing, so it fits any hand and any size.
// Works in the frame of a hand, on simple shapes that stand for the things in acts.js.
//
//   const grip = createGrip(fingersOf(motion), size);
//   grip.close('L', 'book', inHand, 1, dt)      inHand: where the thing is, seen from the hand (a matrix). 1: how much the hand holds it, 0 lets go
//   grip.hold('L', 1, dt)                       round another hand
//   grip.rest('L', dt)                          back to how the hand was modelled
//   grip.writing('L', 1, dt)                    round a pencil; grip.write('L') says where in the hand it lies
//   grip.deep('L', 'book', inHand)              how deep the palm is in the thing, metres
//   grip.middle('L')                            the middle of the palm, from the wrist
//   grip.web('L')                               the fork of thumb and index finger, from the wrist: this spot goes to the edge of what is held
import * as THREE from 'three';
import { clamp, D } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// How far a point is from a thing, less than nothing inside it, on Wander's size. The same shapes are drawn by PROPS in acts.js: change both. A stick: from a to b, r thick.
const box = (x, y, z, a, b, c) => { const p = Math.abs(x) - a, q = Math.abs(y) - b, r = Math.abs(z) - c; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(r, 0)) + Math.min(Math.max(p, q, r), 0); };
const stick = (x, y, z, a, b, r) => { const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], k = clamp(((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / (u * u + v * v + w * w), 0, 1); return Math.hypot(x - a[0] - u * k, y - a[1] - v * k, z - a[2] - w * k) - r; };
const half = (x, y, z, j) => { const c = Math.cos(0.22), s = Math.sin(0.22) * j; return box((x * c + y * s) * j - 0.057, y * c - x * s - 0.005, z, 0.0575, 0.008, 0.0825); };      // one side of an open book
export const FAR = {
  log: (x, y, z) => { const p = Math.hypot(y, z) - 0.0525, q = Math.abs(x) - 0.2; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0); },
  bar: (x, y, z) => stick(x, y, z, [-0.055, 1.047, -0.018], [0.055, 1.047, -0.018], 0.0145),      // and the piece across its end
  shaft: (x, y, z) => stick(x, y, z, [0, 0.36, -0.018], [0, 1.0, -0.018], 0.0155),      // of the shovel (src/snow/shovel.js)
  knife: (x, y, z) => Math.min(box(x, y - 0.0286, z - 0.171, 0.0062, 0.0105, 0.060) - 0.003, box(x, y - 0.025, z + 0.003, 0.0012, 0.021, 0.101)),      // its handle and its blade (src/cutting/look.js)
  ladle: (x, y, z) => stick(x, y, z, [0.034, 0.05, 0], [0.034, 0.285, 0], 0.0085),      // its handle (src/cooking/pot.js)
  veg: (x, y, z) => Math.min(Math.hypot(y, z) - 0.0195, y + 0.0195),      // what lies on the board under the other hand, and the board itself
  cup: (x, y, z) => { const p = Math.hypot(x, z) - 0.030, q = Math.abs(y) - 0.034; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0); },
  // What is carried about (src/carry/carry.js): a mug without its ear, a fruit, a shut book.
  mug: (x, y, z) => { const p = Math.hypot(x, z) - 0.038, q = Math.abs(y) - 0.0425; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0); },
  fruit: (x, y, z) => Math.hypot(x, y * 1.1, z) - 0.039, tome: (x, y, z) => box(x, y, z, 0.0165, 0.112, 0.082), disc: (x, y, z) => box(x, y, z, 0.0075, 0.095, 0.0675),      // disc: a film in its case
  book: (x, y, z) => Math.min(half(x, y, z, 1), half(x, y, z, -1)),
  pad: (x, y, z) => { const e = Math.abs(x); return Math.min(stick(x, y, z, [-0.04, 0, 0], [0.04, 0, 0], 0.024), stick(e, y, z, [0.056, -0.0104, -0.0063], [0.056, -0.0016, -0.0497], 0.018)); },
};
// 可以改：手指最多彎幾度，三節分開。LOOSE 是什麼都沒碰到時彎多少，1 是握拳。HAND 是牽手時彎多少。
// 可以改：空手時每根手指彎幾度，食指到小指，每根是 [張開, 第一節, 第二節, 第三節]。HANG 是手垂着，OPENED 是手舉着。
const HANG = [[1, 16, 24, 12], [0, 22, 32, 16], [-2, 26, 36, 18], [-4, 24, 30, 14]], OPENED = [[6, 2, 7, 3], [1, 6, 11, 5], [-3, 8, 13, 6], [-9, 1, 5, 2]];
const WIDE = [0.62, 0.74, -0.2, 0.82, 0.52, -0.2, 0.92, 0.36, -0.16];      // the thumb of a raised hand, well away from the others
const MOST = [78, 88, 55], LOOSE = 0.42, HAND = 0.5, STEPS = 16, ROLL = [0, 20, -20, 40, -40, 60, -60];
// The thumb, piece by piece, as seen from the palm: [towards the fingers, towards the index finger, towards the back of the hand], open and closed.
const OPEN = [[0.72, 0.62, -0.3], [0.85, 0.5, -0.2], [0.9, 0.42, -0.15]], SHUT = [[0.6, 0.2, -0.78], [0.62, -0.35, -0.7], [0.45, -0.75, -0.5]];

// A pencil is too thin to close round, so it has a grip of its own: index to little finger as in bend(), and the thumb looks for the end of the index finger.
// 可以改：握筆時食指到小指各節彎幾度。
const WRITE = [[0, 42, 48, 12], [0, 55, 62, 25], [0, 66, 76, 38], [0, 72, 82, 42]];

export function createGrip(fingers, size) {
  const now = { L: null, R: null }, want = { L: null, R: null }, wait = { L: 0, R: 3 }, last = { L: new THREE.Matrix4(), R: new THREE.Matrix4() }, rolled = { L: 0, R: 0 }, under = { L: null, R: null }, much = { L: 0, R: 0 }, p = V(), dir = V(), at = V(), end = V(), back = new THREE.Matrix4(), plain = t => ({ bend: [0, 1, 2, 3].map(f => [0, ...MOST.map(m => m * t * (1 + 0.06 * f))]), thumb: OPEN.flatMap((o, i) => o.map((v, c) => v + (SHUT[i][c] - v) * t * 0.6)) });
  // Where a piece of the thumb points: between open and closed, rolled round the palm by some degrees, and no further from its own rest than a joint allows (the same as bend() in fingers.js).
  const thumb = (s, i, t, roll, out) => { const { palm: [d, b, n], ways } = fingers.sides[s], [x, y, z] = OPEN[i].map((v, c) => v + (SHUT[i][c] - v) * t), c = Math.cos(roll * D), w = Math.sin(roll * D); out.set(0, 0, 0).addScaledVector(d, x).addScaledVector(b, y * c - z * w).addScaledVector(n, y * w + z * c).normalize(); const a = out.angleTo(ways[i]), most = [45, 65, 85][i] * D; return a > most ? out.lerpVectors(ways[i], out, most / a).normalize() : out; };
  const mid = V();
  // One finger with these three amounts, 0 open to 1 shut. Returns the first of its pieces that touches, or 3. room: how near it came to the thing, less than nothing inside.
  let room = 0, lying = false;      // lying: on something flat a thumb may also go up from the palm, and the very tips count
  function touches(s, f, t, far, roll) {
    const { joints, tips, thick, palm: [d, , n] } = fingers.sides[s]; at.copy(joints[f * 3]); let sum = 0, hit = 3; room = 1;
    for (let i = 0; i < 3; i++) {
      const long = (i < 2 ? joints[f * 3 + i + 1] : tips[f]).distanceTo(joints[f * 3 + i]); if (f) { sum += MOST[i] * (i ? Math.max(0, t[i]) : t[i]) * D; dir.copy(d).multiplyScalar(Math.cos(sum)).addScaledVector(n, -Math.sin(sum)); } else thumb(s, i, t[i], roll, dir);
      end.copy(at).addScaledVector(dir, long); for (const k of i ? lying ? [0.35, 0.7, 1] : [0.35, 0.7, 0.9] : [0.6, 0.9]) { p.copy(at).lerp(end, k).applyMatrix4(back); const r = far(p.x, p.y, p.z) * size - thick[f * 3 + i]; room = Math.min(room, r); if (r < 0 && hit > i) hit = i; } at.copy(end);
    }
    return hit;
  }
  // Closes one finger from wide open. [amounts, whether it met the thing, how far it is inside it when open]
  function shut(s, f, far, roll = 0) {
    const t = [0, 0, 0], first = f ? -4 : lying ? -8 : 0; let from = 0, met = false, close = 0.02, by = 0; t.fill(first / STEPS); touches(s, f, t, far, roll); const inside = Math.max(0, -room);
    for (let k = first + 1; k <= STEPS && from < 3; k++) { for (let i = from; i < 3; i++) t[i] = k / STEPS; const i = touches(s, f, t, far, roll); if (!met && room < close) { close = room; by = k / STEPS; } if (i < 3) { met = true; let lo = (k - 1) / STEPS, hi = k / STEPS; for (let half = 0; half < 2; half++) { const mid = (lo + hi) / 2; t.fill(mid, from); if (touches(s, f, t, far, roll) < 3) hi = mid; else lo = mid; } t.fill(lo, from); from = Math.max(from, i) + 1; } }      // what has touched stays, the pieces beyond it go on
    if (!met) t.fill(!f && close < 0.02 ? by : LOOSE); return [t, met, inside + (met ? 0 : close)];      // a thumb that goes past stays where it came nearest
  }
  // The thumb round something thin or beside a blade: its last two pieces as close to the thing as they can get, clear of the index and middle finger. side: how much it keeps from stretching out sideways, towards the blade.
  function near(s, far, bends, side) {
    const { joints, tips, thick, palm: [d, b, n] } = fingers.sides[s], others = []; for (const f of [1, 2]) { at.copy(joints[f * 3]); let sum = 0; for (let i = 0; i < 3; i++) { sum += bends[f - 1][i + 1] * D; dir.copy(d).multiplyScalar(Math.cos(sum)).addScaledVector(n, -Math.sin(sum)); const long = (i < 2 ? joints[f * 3 + i + 1] : tips[f]).distanceTo(joints[f * 3 + i]); for (const k of [0.25, 0.6, 0.95]) others.push([at.clone().addScaledVector(dir, long * k), thick[f * 3 + i]]); at.addScaledVector(dir, long); } }
    const long = [0, 1, 2].map(i => (i < 2 ? joints[i + 1] : tips[0]).distanceTo(joints[i])), a = V(), z = V(), out = p => { q.copy(p).applyMatrix4(back); return far(q.x, q.y, q.z) * size; }, q = V(); let best = [[0, 0, 0], 0], least = Infinity;
    for (let roll = -75; roll <= 75; roll += 15) for (let k = 0; k <= 10; k += 2) for (let l = 0; l <= 10; l += 2) for (let m = 0; m <= 10; m += 5) {
      const t = [k / 10, l / 10, m / 10]; let bad = Math.abs(roll) * 0.00002; a.copy(joints[0]);
      for (let i = 0; i < 3; i++) { z.copy(a).addScaledVector(thumb(s, i, t[i], roll, dir), long[i]); for (const c of [0.5, 0.95]) { p.copy(a).lerp(z, c); const r = out(p) - thick[i]; bad += r < 0 ? -r * 6 : i ? r * (i === 2 ? 1 : 0.5) : 0; if (i) for (const [o, w] of others) bad += Math.max(0, w + thick[i] - p.distanceTo(o)) * 3; } a.copy(z); }
      bad += side * (Math.max(0, z.sub(joints[3]).dot(b)) + 0.006 * thumb(s, 0, t[0], roll, dir).angleTo(fingers.sides[s].ways[0])); if (bad < least) { least = bad; best = [t, roll]; }
    }
    return best;
  }
  function found(s, far) {
    const out = plain(0);
    for (let f = 1; f < 5; f++) { const [t] = shut(s, f, far); out.bend[f - 1] = [0, ...MOST.map((m, i) => m * (i ? Math.max(0, t[i]) : t[i]))]; }
    if (far === FAR.veg) for (const b of out.bend) b[3] = Math.min(b[3], b[2] * 0.7 + 6);      // fingertips that only lie on something don't hook
    let best = null, least = Infinity; for (const roll of ROLL) { const [t, met, inside] = shut(s, 0, far, roll), bad = inside * 100 + (met ? 0 : 0.5) + Math.abs(roll) / 200 + (want[s] && roll !== rolled[s] ? 0.4 : 0); if (bad < least) { least = bad; best = [t, roll]; } } rolled[s] = best[1];      // the thumb also looks for the side it can get past on, and stays there while it can
    if (far === FAR.veg || far === FAR.knife) best = near(s, far, out.bend, far === FAR.veg ? 1.5 : 0);
    out.thumb = [0, 1, 2].flatMap(i => { thumb(s, i, best[0][i], best[1], dir); return fingers.sides[s].palm.map(a => a.dot(dir)); }); return out;
  }
  // The pencil grip, once for each hand: { hand for bend(), pinch: where the pencil is held, along: the way to its blunt end }.
  const writes = {};
  function write(s) {
    if (writes[s]) return writes[s]; const { joints, tips, thick, palm: [d, b, n] } = fingers.sides[s], index = V().copy(joints[3]), t = [0, 0, 0]; let sum = 0;
    for (let i = 0; i < 3; i++) { sum += WRITE[0][i + 1] * D; index.addScaledVector(dir.copy(d).multiplyScalar(Math.cos(sum)).addScaledVector(n, -Math.sin(sum)), (i < 2 ? joints[4 + i] : tips[1]).distanceTo(joints[3 + i]) * (i < 2 ? 1 : 0.85)); }
    const want = thick[5] + thick[2] + 0.007 * size; let least = Infinity, best = null; const tip = V();
    for (let roll = -60; roll <= 60; roll += 10) for (let k = 0; k <= 20; k++) for (let l = 0; l <= 20; l += 2) { t[0] = t[1] = k / 20; t[2] = l / 20; at.copy(joints[0]); for (let i = 0; i < 3; i++) at.addScaledVector(thumb(s, i, t[i], roll, dir), (i < 2 ? joints[i + 1] : tips[0]).distanceTo(joints[i]) * (i < 2 ? 1 : 0.85)); const far = Math.abs(at.distanceTo(index) - want) + 0.6 * Math.max(0, at.clone().sub(index).dot(n) + 0.004); if (far < least) { least = far; best = [...t, roll]; tip.copy(at); } }
    const pinch = index.clone().lerp(tip, thick[5] / (thick[5] + thick[2])), along = joints[1].clone().add(joints[3]).multiplyScalar(0.5).addScaledVector(n, 0.012 * size).sub(pinch).normalize();
    return writes[s] = { hand: { bend: WRITE, thumb: [0, 1, 2].flatMap(i => { thumb(s, i, best[i], best[3], dir); return fingers.sides[s].palm.map(a => a.dot(dir)); }) }, pinch, along, least };
  }
  const moved = ({ elements: a }, { elements: b }, share = 1) => { let turn = 0, way = 0; for (let i = 0; i < 12; i++) turn = Math.max(turn, Math.abs(a[i] - b[i])); for (let i = 12; i < 15; i++) way = Math.max(way, Math.abs(a[i] - b[i])); return way > 0.0015 * share || turn > 0.025 * share; };
  function go(s, to, k, dt) {
    const e = 1 - Math.exp(-dt * 12); much[s] += (k - much[s]) * e; if (!to && much[s] < 0.01) { if (now[s]) { now[s] = null; much[s] = 0; fingers.bend(s, null); } return; }
    if (to) { if (!now[s]) now[s] = to; else { now[s].bend = now[s].bend.map((b, f) => b.map((v, i) => v + (to.bend[f][i] - v) * e)); now[s].thumb = now[s].thumb.map((v, i) => v + (to.thumb[i] - v) * e); } } if (now[s]) fingers.bend(s, now[s], much[s]);
  }
  return {
    close(s, name, inHand, k, dt) { fingers.fit(); if (!want[s] || --wait[s] < 0 && moved(last[s], inHand)) { wait[s] = 5; last[s].copy(inHand); back.copy(inHand).invert(); want[s] = found(s, FAR[name]); } go(s, want[s], k, dt); },      // looked at again only when the thing has moved in the hand
    // On something that is seen from the figure: far(x, y, z) in metres. hand: where the hand is. Looked at again when that is another surface, and after smaller moves than a thing in the hand: a little turn of the wrist puts the tips a long way into the cloth.
    lay(s, far, hand, dt) { fingers.fit(); if (!want[s] || --wait[s] < 0 && (under[s] !== far || moved(last[s], hand, 0.2))) { wait[s] = 4; under[s] = far; last[s].copy(hand); back.copy(hand); lying = true; want[s] = found(s, (x, y, z) => far(x, y, z) / size); lying = false; } go(s, want[s], 1, dt); },
    write, writing(s, k, dt) { fingers.fit(); want[s] = null; go(s, write(s).hand, k, dt); },
    hold(s, k, dt) { fingers.fit(); want[s] = null; go(s, plain(HAND), k, dt); },
    // A hand that is busy with nothing but talking or waving. up: how far it is raised, 0 to 1. Every finger has its own bend; raised they open and spread a little.
    free(s, up, k, dt) { fingers.fit(); want[s] = null; go(s, { bend: HANG.map((f, i) => f.map((v, c) => v + (OPENED[i][c] - v) * up)), thumb: plain(LOOSE).thumb.map((v, i) => v + (WIDE[i] - v) * up) }, k, dt); },
    rest(s, dt) { want[s] = null; if (now[s]) go(s, null, 0, dt); },
    // How deep the palm is in the thing, metres.
    deep(s, name, inHand) { if (!FAR[name]) return 0; back.copy(inHand).invert(); let least = 0; for (const a of fingers.sides[s].skin) { p.copy(a).applyMatrix4(back); least = Math.min(least, FAR[name](p.x, p.y, p.z)); } return -least * size; },
    web(s, out) { const { joints } = fingers.sides[s]; return out.copy(joints[1]).add(joints[3]).multiplyScalar(0.5); },
    middle: s => mid.copy(fingers.sides[s].joints[6]).multiplyScalar(0.62),
    palm: s => fingers.sides[s].palm,
  };
}
