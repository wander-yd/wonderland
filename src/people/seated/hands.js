// 兩隻手放到哪裏：在錄影的位置附近找最托得住手掌的地方，貼平，再讓手臂的重量沉下去；兩手靠近時一隻疊在另一隻上。
// Where both hands of somebody who sits come to rest in one posture, on the lap or seat they really have. The recorded place is only where the search begins, since every body and every seat is another one:
// a palm that comes down on something goes where most of it has something under it, and lies flat on that. Then the arms sink with their weight (arms.js) until nothing moves any more.
//
//   const hands = createHands(motion, arms, grid)          arms.js, heights.js
//   const out = yield* hands.both({ want, chest, tubes, map, lap, add })
//     want: { L, R } as posture.wants(name) gives it. chest, tubes: the trunk as they sit. map, lap: heights.js. add(s, arm, map): gives a map in which this arm lies, too, as it is drawn, with its fingers
//     out: { L, R, order, holding, maps }     each arm as arms.settle() gives it, and slid: how far the wrist went after it had come down. order: the lower hand first
//   const fell = yield* hands.letGo(out, the same)         lets go of both once more: { L: { wrist, elbow }, R }, how far they come down, in metres. Somebody whose arms lie on something doesn't move; whoever holds them in the air drops
//   const arm = yield* hands.alone(s, the same)              one hand without the other
//   hands.far(map)                                          how far a point is from what lies there, for the fingers (src/live/grip.js)
import * as THREE from 'three';
import { D } from '../../maths.js';

// 可以改：HOLDING 是錄影裏兩隻手腕離多近算握在一起，CLOSE 是離多近時一隻手可能碰到另一隻（公尺）。HOLD 是放下時手臂有多想留在錄影的姿勢，LET 是放好以後還剩多少（0 到 1）。
const HOLDING = 0.17, CLOSE = 0.26, HOLD = 0.4, LET = 0.25;
// 可以改：NEAR 是手掌可以離錄影的位置多遠去找更托得住的地方（公尺），LEAST 是手掌至少要有多少碰得到東西才算找到（0 到 1）。
const NEAR = 0.13, LEAST = 0.45;
const STILL = 0.003, TURN = 2 * D, AGAIN = 12, SUNK = 0.002;                       // an arm is at rest when the wrist moves less than 3 mm and the palm turns less than 2 degrees; so often it is asked at most; and fingers sink in 2 mm
const ACROSS = [-0.034, -0.017, 0, 0.017, 0.034], ALONG = [0.012, 0.03, 0.05, 0.07, 0.09, 0.11, 0.13, 0.15], FOOT = ALONG.flatMap(a => ACROSS.map(c => [a, c, a < 0.095 ? 1 : 0.4]));      // the points of a hand that are looked at, from the wrist: along it, across it, how much they count. Fingers bend, so they count less
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1), OTHER = { L: 'R', R: 'L' };

export function createHands(motion, arms, grid) {
  const { rig, size } = motion, { at } = rig, h = new Float64Array(FOOT.length), k = new Float64Array(FOOT.length), basis = (x, y, z) => new THREE.Matrix4().makeBasis(x, y, z);

  // Moves the hand of a wanted arm to the best place near it. Nothing here knows thighs: it reads only how high things are.
  function* place(s, high, chest, want) {
    const P = rig.fingers?.sides[s]?.palm; if (!P) return want; const { wrist, turn } = arms.reach(s, chest, want), d = P[0].clone().applyQuaternion(turn), n = P[2].clone().applyQuaternion(turn); if (n.y < 0.5) return want;
    const ahead = d.clone().setY(0).normalize(), aside = V(ahead.z, 0, -ahead.x), up = V(), { pos, part, n: count } = yield* arms.skin(s); let thick = 0, best = null;
    for (let i = 0; i < count; i++) if (part[i] === 3) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], a = x * P[0].x + y * P[0].y + z * P[0].z; if (a > 0.02 * size && a < 0.08 * size) thick = Math.max(thick, -(x * P[2].x + y * P[2].y + z * P[2].z)); }      // from the bone down to the skin of the palm
    for (let i = -12; i <= 12; i++) {
      yield; for (let j = -3; j <= 3; j++) {
        const u = i * 0.01, w = j * 0.02, far = Math.hypot(u, w); if (far > NEAR) continue; let sum = 0, mean = 0; for (let m = 0; m < FOOT.length; m++) { const [a, c, q] = FOOT[m], y = high(wrist.x + (ahead.x * (a + w) + aside.x * (c + u)) * size, wrist.z + (ahead.z * (a + w) + aside.z * (c + u)) * size) / size; h[m] = y; if (y >= -1) { sum += q; mean += q * y; } } if (sum < 8) continue;
        // The plane that fits best what is under the hand. What lies deep, like the gap between the legs, must not tip it.
        let fa = 0, fc = 0, f0 = mean / sum; for (let t = 0; t < 4; t++) {
          let w0 = 0, wa = 0, wc = 0, wh = 0, aa = 1e-4, cc = 1e-4, ac = 0, ah = 0, ch = 0; for (let m = 0; m < FOOT.length; m++) { if (h[m] < -1) { k[m] = 0; continue; } const [a, c, q] = FOOT[m], v = k[m] = q / (1 + (Math.max(0, f0 + fa * a + fc * c - h[m]) / 0.012) ** 2); w0 += v; wa += v * a; wc += v * c; wh += v * h[m]; } wa /= w0; wc /= w0; wh /= w0;
          for (let m = 0; m < FOOT.length; m++) { if (!k[m]) continue; const x = FOOT[m][0] - wa, y = FOOT[m][1] - wc, z = h[m] - wh; aa += k[m] * x * x; cc += k[m] * y * y; ac += k[m] * x * y; ah += k[m] * x * z; ch += k[m] * y * z; } const det = aa * cc - ac * ac; fa = (ah * cc - ch * ac) / det; fc = (ch * aa - ah * ac) / det; f0 = wh - fa * wa - fc * wc;
        }
        let lift = -9, good = 0, all = 0; for (let m = 0; m < FOOT.length; m++) if (h[m] >= -1 && FOOT[m][2] === 1) lift = Math.max(lift, h[m] - (f0 + fa * FOOT[m][0] + fc * FOOT[m][1])); lift -= 0.004; for (let m = 0; m < FOOT.length; m++) { const [a, c, q] = FOOT[m]; all += q; if (h[m] >= -1 && f0 + fa * a + fc * c + lift - h[m] < 0.008) good += q; }
        up.set(-(fa * ahead.x + fc * aside.x), 1, -(fa * ahead.z + fc * aside.z)).normalize(); const score = good / all - 2 * far - 0.35 * (up.angleTo(n) / 0.8) ** 2; if (!best || score > best.score) best = { score, share: good / all, u, w, up: up.clone(), high: lift + f0 };
      }
    }
    if (!best || best.share < LEAST) return want; const e = best.up, to = V(wrist.x + (ahead.x * best.w + aside.x * best.u) * size, best.high * size, wrist.z + (ahead.z * best.w + aside.z * best.u) * size).addScaledVector(e, thick), way = d.addScaledVector(e, -d.dot(e)).normalize();
    return { ...bend(s, chest, want, to, Q().setFromRotationMatrix(basis(way, V().crossVectors(e, way), e).multiply(basis(P[0], V().crossVectors(P[2], P[0]), P[2]).transpose()))), found: true };
  }
  // Brings the wrist of a wanted arm to a place: the elbow opens or closes, then the whole arm turns there. The hand gets the turn it is given.
  function bend(s, chest, want, to, turn) {
    const root = Q().setFromRotationMatrix(chest), base = root.clone().multiply(want.shoulder), from = V().setFromMatrixPosition(chest).add(at['shoulder' + s].clone().sub(at.chest).applyQuaternion(root)).add(at['upperArm' + s].clone().sub(at['shoulder' + s]).applyQuaternion(base)), upper = at['lowerArm' + s].clone().sub(at['upperArm' + s]), fore = at['hand' + s].clone().sub(at['lowerArm' + s]), long = to.distanceTo(from), q = Q(), v = V(), reach = k => v.copy(fore).applyQuaternion(want.lowerArm).applyQuaternion(q.setFromAxisAngle(X, k)).add(upper);
    const bent = k => { q.setFromAxisAngle(X, k).multiply(want.lowerArm); return -2 * Math.atan2(q.x * (q.w < 0 ? -1 : 1), Math.abs(q.w)); }; let lo = -1.2, hi = 1.2; while (lo < hi && bent(lo) > 2.5) lo += 0.05; while (hi > lo && bent(hi) < 0.12) hi -= 0.05; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (reach(m).length() < long) lo = m; else hi = m; }
    const k = (lo + hi) / 2, line = reach(k).clone().applyQuaternion(base.clone().multiply(want.upperArm)).normalize(), lowerArm = Q().setFromAxisAngle(X, k).multiply(want.lowerArm), upperArm = base.clone().invert().multiply(Q().setFromUnitVectors(line, to.clone().sub(from).normalize())).multiply(base).multiply(want.upperArm);
    return { shoulder: want.shoulder, upperArm, lowerArm, hand: base.multiply(upperArm).multiply(lowerArm).invert().multiply(turn) };
  }

  const calm = (a, b) => a.wrist.distanceTo(b.wrist) < STILL * size && a.turn.angleTo(b.turn) < TURN;
  function* both({ want, chest, tubes, map, lap, add }) {
    const low4 = grid.high(map), now = {}, was = {}, still = { L: false, R: false };
    // Hands that held each other in the recording go on doing so: each pulls the other back to where it was beside it.
    const off = arms.reach('L', chest, want.L).wrist.sub(arms.reach('R', chest, want.R).wrist), holding = off.length() < HOLDING * size; if (holding && off.length() > 0.09 * size) off.setLength(0.09 * size); const tie = s => holding && now[OTHER[s]] ? now[OTHER[s]].wrist.clone().addScaledVector(off, s === 'L' ? 1 : -1) : null;
    const to = holding ? want : { L: yield* place('L', low4, chest, want.L), R: yield* place('R', low4, chest, want.R) }, one = (s, high, how) => arms.settle(s, { chest, high, behind: lap?.behind ?? null, tubes, limit: to[s], tie: tie(s), ...how }), more = { hold: LET, keep: true, stuck: true, rounds: 400 };
    // First into that pose, then the joints give up what they still held, until nothing moves any more: so whatever is left really lies there.
    for (const s of ['R', 'L']) { now[s] = yield* one(s, low4, { want: to[s], hold: HOLD, stuck: to[s].found ? 'fresh' : false }); was[s] = now[s].wrist.clone(); }
    for (let n = 0; n < AGAIN && !(still.L && still.R); n++) for (const s of ['R', 'L']) { if (still[s] && !holding) continue; const next = yield* one(s, low4, { want: now[s].local, ...more }); still[s] = calm(next, now[s]); now[s] = next; }
    // Where they are close, the one that is higher comes down on the other, too.
    const order = now.L.wrist.y < now.R.wrist.y ? ['L', 'R'] : ['R', 'L'], [under, over] = order, maps = { L: map, R: map };
    if (now.L.wrist.distanceTo(now.R.wrist) < CLOSE * size) { maps[over] = yield* add(under, now[under], map); const high = grid.high(maps[over]); for (let n = 0; n < AGAIN; n++) { const next = yield* one(over, high, { want: now[over].local, ...more }), done = calm(next, now[over]); now[over] = next; if (done) break; } }
    for (const s of 'LR') now[s].slid = was[s].distanceTo(now[s].wrist); return { L: now.L, R: now.R, order, holding, maps };
  }
  // One hand by itself, for as long as the other is busy elsewhere: what lay on that one comes down to the lap.
  function* alone(s, { want, chest, tubes, map, lap }) {
    const high = grid.high(map), to = yield* place(s, high, chest, want[s]), one = how => arms.settle(s, { chest, high, behind: lap?.behind ?? null, tubes, limit: to, ...how }); let now = yield* one({ want: to, hold: HOLD, stuck: to.found ? 'fresh' : false });
    for (let n = 0; n < AGAIN; n++) { const next = yield* one({ want: now.local, hold: LET, keep: true, stuck: true, rounds: 400 }), done = calm(next, now); now = next; if (done) break; } return now;
  }
  function* letGo(out, { chest, tubes, lap }) {
    const fell = {}; for (const s of out.order) { const { local, wrist, elbow } = out[s], r = yield* arms.settle(s, { chest, tubes, want: local, high: grid.high(out.maps[s]), behind: lap?.behind ?? null, hold: LET, keep: true, rounds: 500 }); fell[s] = { wrist: wrist.y - r.wrist.y, elbow: elbow.y - r.elbow.y }; } return fell;
  }
  // Measured across the slope there, so that a finger beside a thigh isn't taken for one high above the seat.
  function far(map) { const h = grid.high(map), e = 0.009 * size; return Object.assign((x, y, z) => { const top = h(x, z), low = top - 0.1; if (top < -1) return 0.05; const gx = (Math.max(h(x + e, z), low) - Math.max(h(x - e, z), low)) / (2 * e), gz = (Math.max(h(x, z + e), low) - Math.max(h(x, z - e), low)) / (2 * e); return (y - top) / Math.sqrt(1 + gx * gx + gz * gz) + SUNK; }, { drape: true }); }
  return { both, alone, letGo, far };
}
