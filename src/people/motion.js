// 四位人形角色共用的動作：站、走、跑、上樓梯、坐、躺。改這裏會影響所有人。
// Moves a figure: standing, walking, running, stairs, sitting, lying down and getting up. No recorded animation:
// the feet are planted on the real floor and the rest of the body follows them.
// Measured from the figure's own skeleton, so another character with the same bone names moves without changes.
import * as THREE from 'three';
import { WALK, RUN, roller, swingOf } from './gait.js';
import { airborne, lying } from './low.js';
import { heightOf } from '../roll.js';
import { clamp, mix, turn, D, smooth } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SIDES = [['L', 1], ['R', -1]];

// How far each of these may differ between people. Wander's numbers are the default; the others keep theirs in MANNER in their own files.
// kneeUp: how much higher the hands lie on the knees when crouching. chestOut: how much further from the chest a gesture keeps them. lapThick: how thick the cloth on the lap is; the hands lie flatter on it. Thick clothes need both (src/wardrobe/reach.js).
// 可以改：Wander 走路和坐下的樣子，也是其他人的預設值。長度是公尺，角度是度，除非另外寫明。
// 走路：spread 兩腳離中線多遠，toesOut 腳尖外開（弧度），crouch 站着時膝蓋彎多少，swing 手臂擺動幅度（1 是正常），hang 手臂垂下時離身體多開，elbow 手肘平常彎幾度。
// 坐下：seatThick 臀部比座面高多少，seatOut 兩腳分開，kneeOut 膝蓋往外的程度（沒有單位），lapOut、lapUp、lapAhead 手放在腿上的位置（往外、往上、往前），palm 手掌轉幾度。
// 手掌貼着腿時：lapAlong 從大腿根到膝蓋的哪裏（0 到 1），lapIn 往兩腿中間靠多少（0 在大腿正上方，1 在正中間，超過 0.5 就是左手疊在右手上），lapSide 再往外幾公尺，lapTurn 手指往內轉幾度，lapUneven 左右差多少，免得像照鏡子。
// seatThick 太小，身體會陷進椅子；lapUp 太小，手會穿進腿裏。改完要看站、走、坐三種樣子。
export const MANNER = { spread: 0.105, toesOut: 0.1, seatThick: 0.105, backThick: 0.17, swing: 1, crouch: 0.012,
  heel: 0.075, seatOut: 0.12, kneeOut: 0.1, lapOut: 0.13, lapUp: 0.13, lapAhead: 0.26, palm: 0, handSit: 25, step: 0.09, rest: 0, kneel: 0.185, pace: 1.55, lift: 0.0022, lapOver: 0, kneeUp: 0, chestOut: 0, lapThick: 0, handOut: 0, handOver: 0, hang: 1.5, reachOut: 0.03, elbow: 9, casual: true,
  lapAlong: 0.62, lapIn: 0.08, lapSide: 0, lapTurn: 12, lapUneven: 0.03 };      // casual: half lying with one knee up and the other leg stretched out; otherwise the knees stay together

// 可以改：在平地起步後幾秒內，腳落後了就早一點跨下一步，身體才不會往下沉。0 就是不管。
const SETS = 1.5;
// 可以改：躺着時腳跟陷進床墊多深（HEELS），腳放在長椅上時鞋子陷進坐墊多深（SUNK，公尺）。
const HEELS = 0.02, SUNK = 0.005;
// 可以改：停多久才算真的停下（PAUSE，秒；被牽着走的人會一停一走，太短會亂踏步），站着挪一步要幾秒（PLACE，走得遠會再久一點），兩步之間停幾秒（REST），腳抬多高（RISE，公尺），一隻腳繞過另一隻腳時離開多遠（PASS，公尺）。
const PAUSE = 0.1, PLACE = 0.34, REST = 0.06, RISE = 0.04, PASS = 0.115;
export function createMotion({ group, bones, at }, ground, manner = {}) {
  const M = { ...MANNER, ...manner }, X = V(1, 0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), ma = new THREE.Matrix4();
  group.rotation.order = 'YXZ';
  const hipH = at.hips.y, legTop = at.upperLegL.clone().sub(at.hips), limb = (a, b, c) => ({ u: at[b].clone().sub(at[a]), l: at[c].clone().sub(at[b]) });
  const legs = {}, arms = {}; for (const [s] of SIDES) { legs[s] = limb('upperLeg' + s, 'lowerLeg' + s, 'foot' + s); arms[s] = limb('upperArm' + s, 'lowerArm' + s, 'hand' + s); }
  const reach = legs.L.u.length() + legs.L.l.length(), ankleH = at.footL.y, ball = at.toeL.z - at.footL.z, HEEL = M.heel, roll = roller(ankleH, ball, HEEL);
  // The hips are lowest just after a heel lands and highest as the body passes over the leg; in a run it is the other way round.
  const stand0 = at.upperLegL.y - M.crouch, size = reach / 0.816, dip = [0.021, 0.045].map(v => v * size), bob = [0.023, 0.034].map(v => v * size), rise = (g, i) => p => stand0 - dip[i] - bob[i] * Math.cos(4 * Math.PI * (p - g.low));
  const air = [WALK, RUN].map((g, i) => swingOf(g, legs.L.u.length(), legs.L.l.length(), roll, rise(g, i)));

  // Turns the two bones of a limb so that its end reaches `to`. Everything is measured in the frame of the upper bone's parent.
  // rest says how the limb lies unposed; bend is the side the knee or elbow points to, unposed and now.
  const frame = (dir, hinge, out) => { const y = dir.clone().normalize(), x = V().copy(hinge).addScaledVector(y, -hinge.dot(y)).normalize(), z = V().crossVectors(x, y); return out.setFromRotationMatrix(ma.makeBasis(x, y, z)); };
  const solve = (() => {
    const rest = new THREE.Quaternion(), now = new THREE.Quaternion();
    return (upper, lower, { u, l }, to, bend0, bend) => {
      const a = u.length(), b = l.length(), root = upper.position, line = to.clone().sub(root), d = clamp(line.length(), Math.abs(a - b) + 0.02, (a + b) * 0.9995); line.normalize();
      const pole = bend.clone().addScaledVector(line, -bend.dot(line)).normalize(), k = (a * a + d * d - b * b) / (2 * a * d), h = Math.sqrt(Math.max(0, 1 - k * k));
      const knee = line.clone().multiplyScalar(a * k).addScaledVector(pole, a * h), hinge = V().crossVectors(pole, line), foot = line.multiplyScalar(d);        // both bones turn about the one hinge, so a thigh that rises past the bend does not flip round
      frame(u, V().crossVectors(bend0, u), rest); frame(knee, hinge, now); upper.quaternion.copy(now).multiply(rest.invert()); const world = upper.quaternion.clone();
      frame(l, V().crossVectors(bend0, l), rest); frame(foot.sub(knee), hinge, now); lower.quaternion.copy(world.invert()).multiply(now.multiply(rest.invert()));
    };
  })();

  // Each foot is a spot on the floor (under the ankle), a heading and a pitch: heel up is positive.
  const feet = {}; for (const [s, k] of SIDES) feet[s] = { k, p: V(), yaw: 0, pitch: 0, air: false, from: V(), fromYaw: 0, fromPitch: 0, t: 1, long: 0.3, v: V(), v0: V(), high: 1, round: 0, soft: false };
  const st = { phase: 0, moving: false, x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, v: 0, hip: 0, hipV: 0, lean: 0, turnV: 0, time: 0, fresh: true, onStep: null, wait: 0, amp: 0, run: 0, up: 0, steer: 0, hurry: 0, sets: 0, trail: 0, still: 1, halts: 0,
    crouch: 0, low: 0, knees: 0, prone: 0, fly: 0, flying: false, fall: 0, give: 0, giving: 0, crawl: 0, tread: 0, climb: 0, lead: 'L' };      // the low poses, the jump and the stairs: how far into each, 0 to 1
  const home = (s, x, z, f, out = 0) => { const k = feet[s].k * (out ? M.spread + out : M.stand ?? M.spread), on = out ? 0 : (M.ahead ?? 0) + feet[s].k * 0.13 * size * st.crouch; return V(x + Math.cos(f) * k + Math.sin(f) * on, 0, z - Math.sin(f) * k + Math.cos(f) * on); };      // stand, ahead: how far apart and how far forward the feet are while standing. Crouching, one foot goes ahead of the other
  const floor = (x, z, y, f) => { const c = Math.cos(f), s = Math.sin(f); return Math.max(ground(x, z, y), ground(x + s * ball * 0.8, z + c * ball * 0.8, y)); };       // never through the edge of a stair
  // Feels its way from under the body to where a foot wants to go, so a foot never lands in a wall or over an edge.
  function find(to, b) {
    const dx = to.x - b.x, dz = to.z - b.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1)); let x = b.x, z = b.z, y = b.y;
    for (let i = 1; i <= n; i++) { const nx = b.x + dx * i / n, nz = b.z + dz * i / n; if (ground.wall?.(nx, nz, y)) break; const ny = ground(nx, nz, y); if (ny < y - 0.45) break; x = nx; z = nz; y = ny; }
    return to.set(x, floor(x, z, y, b.facing), z);
  }
  function stand(b) {                                // both feet under the body, at once
    for (const [s] of SIDES) { const F = feet[s]; F.p.copy(home(s, b.x, b.z, b.facing)); F.p.y = floor(F.p.x, F.p.z, b.y, b.facing); F.yaw = b.facing; F.pitch = 0; F.air = false; F.t = 1; }
    Object.assign(st, { x: b.x, y: b.y, z: b.z, facing: b.facing, vx: 0, vz: 0, v: 0, hip: 0, hipV: 0, moving: false, amp: 0, fresh: false });
  }
  const lift = F => { F.air = true; F.cap = 9; F.own = F.go = F.eased = F.hold = F.soft = false; F.to = null; F.sure = false; F.from.copy(F.p); F.fromYaw = F.yaw; F.fromPitch = F.pitch; F.t = 0; };
  const trod = F => { F.trod = (F.trod ?? 0) + 1; F.at = { x: F.p.x, y: F.p.y, z: F.p.z, yaw: F.yaw }; };      // how often this foot has come down, and where the last time: in a run it may be up again before anybody asks
  const land = F => { F.air = false; F.t = 1; F.pitch = 0; trod(F); st.onStep?.(); };
  // A step through the air. The shape of its path comes from gait.js; the ends are the real spots on the floor.
  function swing(F, to, yaw, t, k, dt) {
    const last = F.p.clone(), both = f => mix(air[0][f](t), air[1][f](t), st.run), up = to.y - F.from.y, r = up > 0 ? smooth(t, 0, 0.62) : smooth(t, 0.35, 1), s = mix(smooth(t), both('along'), k); F.s = t;
    F.p.lerpVectors(F.from, to, s); F.p.y = mix(F.from.y, to.y, r) + mix(0.045 * Math.sin(Math.PI * t), both('up'), k) + 0.03 * Math.min(1, Math.abs(up) * 6) * Math.sin(Math.PI * t); F.yaw = F.fromYaw + turn(yaw - F.fromYaw) * smooth(t);
    const d = F.p.distanceTo(last), far = 15 * dt; if (d > far) F.p.lerpVectors(last, F.p.clone(), far / d);
    under(F); if (dt) F.v.copy(F.p).sub(last).divideScalar(dt);
    const flat = Math.abs(up) > 0.08 ? smooth(t, 0.55, 0.9) : 0; F.pitch = mix(0.2 * Math.sin(Math.PI * t), both('tilt'), k) * (1 - flat) + (F.fromPitch - both('tilt') * k) * (1 - smooth(t, 0, 0.3)) * (t < 0.3 ? 1 : 0);
  }
  // A knee bends only so far: running up the stairs the foot would else come up to the hip, and the knee snap over it.
  function under(F) { const off = Math.hypot(F.p.x - st.x, F.p.z - st.z), near = 0.4 * reach; if (off < near) F.p.y = Math.min(F.p.y, Math.max(F.from.y, st.y + hipH + st.hip + legTop.y - ankleH - Math.sqrt(near * near - off * off))); }
  // A small step of its own, not one of a walk: on the spot, at a stop, or while turning. begin: the foot leaves the floor, or goes on from where it is in the air, with the speed it has.
  function begin(F, long) {
    const high = F.air ? F.p.y - floor(F.p.x, F.p.z, F.p.y, F.yaw) : 0; if (F.air) F.v0.copy(F.v); else F.v0.set(0, 0, 0); lift(F); F.long = long; F.high = 1 - clamp(high / RISE); F.round = 0; F.soft = true;
  }
  // It lifts and comes down softly, because a leg that is nearly straight bends a lot for a little, and it goes round the other leg instead of through it.
  function put(F, to, yaw, G, dt) {
    const t = F.t, last = F.p.clone(), { from, v0 } = F, s = smooth(t), on = t * (1 - t) * (1 - t) * F.long, hump = Math.sin(Math.PI * t) ** 2, dx = to.x - from.x, dz = to.z - from.z, way = Math.hypot(dx, dz), up = to.y - from.y, r = up > 0 ? smooth(t, 0, 0.62) : smooth(t, 0.35, 1), slow = Math.min(1, (1.5 * way + 0.05) / Math.max(0.01, Math.hypot(v0.x, v0.z) * F.long)) * on; F.s = t;
    F.p.set(from.x + dx * s + v0.x * slow, mix(from.y, to.y, r) + clamp(v0.y, -0.5, 0.3) * on + (RISE * F.high + 0.03 * Math.min(1, Math.abs(up) * 6) * (F.high === 1 ? 1 : 0)) * hump, from.z + dz * s + v0.z * slow);
    if (!G.air && way > 0.05) {
      const nx = dz / way, nz = -dx / way, q = ((G.p.x - from.x) * dx + (G.p.z - from.z) * dz) / (way * way), by = (from.x - G.p.x) * nx + (from.z - G.p.z) * nz; F.round ||= by < 0 ? -1 : 1;      // by: how far beside the other foot the straight way goes, round: on which side
      const near = (PASS * size - by * F.round) * smooth(q, 0, 0.15) * (1 - smooth(q, 0.85, 1)) * smooth(way, 0.05, 0.15); if (near > 0) { const k = near * F.round * Math.sin(Math.PI * s ** clamp(Math.log(0.5) / Math.log(clamp(q, 0.05, 0.95)), 0.5, 3)); F.p.x += nx * k; F.p.z += nz * k; }
    }
    under(F); if (dt) F.v.copy(F.p).sub(last).divideScalar(dt); F.yaw = F.fromYaw + turn(yaw - F.fromYaw) * s; F.pitch = 0.2 * hump + F.fromPitch * (1 - smooth(t, 0, 0.6));
  }

  // Where the body will be and face after t seconds, if you keep pushing the way you push now (the same easing as in player.js).
  function later(b, t) {
    const on = b.led, wx = on?.[0] ?? b.wx ?? st.vx, wz = on?.[1] ?? b.wz ?? st.vz, vx = on ? st.vx : b.vx ?? st.vx, vz = on ? st.vz : b.vz ?? st.vz, k = (1 - Math.exp(-12 * t)) / 12, go = Math.hypot(wx, wz) > 0.1, to = go ? Math.atan2(wx, wz) : b.facing;
    return { x: b.x + wx * t + (vx - wx) * k, z: b.z + wz * t + (vz - wz) * k, facing: b.facing + (on || b.wx === undefined ? 0 : turn(to - b.facing) * (1 - Math.exp(-10 * t))), way: go ? to : Math.atan2(vx, vz) };
  }
  function walk(dt, b) {
    const next = st.v > 0.2 ? ground(b.x + st.vx / st.v * 0.45, b.z + st.vz / st.v * 0.45, b.y + 0.1) - b.y : 0, steep = Math.min(1, Math.max(Math.abs(st.up), Math.abs(next) < 0.5 ? Math.abs(next) / 0.45 : 0) * 1.6);      // shorter steps on the stairs, from the last one before them
    const tread = ground.tread?.(b.x + Math.sin(st.dir) * 0.2, b.z + Math.cos(st.dir) * 0.2, b.y + 0.05) ?? ground.tread?.(b.x, b.z, b.y), two = st.v > 1.5 ? 2 : 1; st.tread += ((tread ? 1 : 0) - st.tread) * (1 - Math.exp(-dt * 16));      // on the stairs a step is one stair long, and two when he runs
    const L = mix(mix(Math.min(1.74, 1.23 * Math.sqrt(Math.max(st.v, 0.15))), 0.64 * st.v, st.run) * size * (1 - 0.42 * steep) * (1 - 0.38 * st.steer) * (1 - 0.25 * st.crouch), tread ? tread.deep * 2 * two : 0.6, st.tread), duty = mix(WALK.down - 0.05 * smooth(st.v, 1.4, 2.3), RUN.down - 0.04 * smooth(st.v, 3.5, 5), st.run), share = mix(mix(air[0].ahead / WALK.stride, air[1].ahead / RUN.stride, st.run), st.up > 0 ? 0.2 : 0.26, st.tread), way = Math.atan2(st.vx, st.vz);
    let rate = Math.max(0.75 * (1 - st.tread), st.v / L);
    if (!st.moving) { st.moving = true; const first = Math.abs(turn(way - b.facing)) > 0.1 && turn(way - b.facing) < 0 ? 'R' : 'L'; const level = [0.3, 0.6, 0.9].every(d => Math.abs(ground(b.x + Math.sin(way) * d, b.z + Math.cos(way) * d, b.y + 0.1) - b.y) < 0.1);
      // The other foot stands under the body, so it is already in the middle of its part of the stride, and the first step is half a one. Where stairs begin it is a whole one, or it would come down on them before the body is there.
      st.phase = (first === 'L' ? 0 : 0.5) + (level ? share + 0.5 : duty - 0.001); feet[first].sets = level; st.sets = level ? SETS : 0; for (const [s] of SIDES) if (feet[s].air) { const F = feet[s]; begin(F, 0.24); F.own = true; st.phase = (s === 'L' ? 1 : 1.5) - rate * 0.24; } }      // a foot already in the air comes down first
    // In a turn the standing foot ends up beside or behind him. Then both legs step quicker, so left and right keep taking turns evenly.
    let late = 0; const sn = Math.sin(b.facing), cs = Math.cos(b.facing), range = L * (duty - share) + 0.06, off = F => { const x = F.p.x - b.x, z = F.p.z - b.z, side = x * cs - z * sn - F.k * M.spread * 0.6, front = x * sn + z * cs; return Math.max(Math.abs(side) / 0.24, front < 0 ? -front / range : front / (L * share + 0.12)); };
    // Setting off, a foot comes down near and the body speeds up over it: it is soon further behind than its part of the stride says. Then too the next step comes sooner, or the body would sink into a lunge.
    const due = (F, p) => p < duty ? (share - ((F.p.x - b.x) * Math.sin(way) + (F.p.z - b.z) * Math.cos(way)) / L - p - 0.04) * 6 : 0; if (tread || steep > 0.02 || (st.sets -= dt) < 0) st.sets = 0;
    for (const [s] of SIDES) if (!feet[s].air) late = Math.max(late, off(feet[s]) - 1, st.sets && st.v > 0.3 ? due(feet[s], (st.phase + (s === 'L' ? 0 : 0.5)) % 1) : 0);
    st.hurry += (clamp(late * 1.6, 0, 1) - st.hurry) * (1 - Math.exp(-dt * 25)); rate *= 1 + 0.9 * st.hurry;
    st.phase = (st.phase + rate * dt) % 1;
    for (const [s, j] of SIDES) {
      const F = feet[s], G = feet[j > 0 ? 'R' : 'L'], p = (st.phase + (s === 'L' ? 0 : 0.5)) % 1;
      if (F.go && p < duty * 0.8) F.go = false;
      if (!F.air && (p < duty || F.hold) && (Math.hypot(F.p.x - b.x, F.p.z - b.z) > range + 0.14 && !G.air || F.p.y < b.y + 0.05 && F.cap < hipH + st.hip - 0.06)) { lift(F); if (p > duty * 0.8 && p < duty) { F.go = true; F.off = p; } else F.own = true; }      // out of reach all the same: near its end the step just starts early
      if (F.own && (F.t += dt / 0.24) >= 1) { F.own = false; F.p.copy(F.to ?? F.p); land(F); F.eased = true; F.hold = p > duty && (1 - p) / rate < 0.25; }      // such a step keeps its own time, and no other follows it at once
      if (F.hold && p < duty) F.hold = false;
      if ((p < duty || F.hold) && !F.own && !F.go) {                                // on the floor: the foot stays where it is and rolls from heel to toe
        if (F.air) { if (F.sure) F.p.copy(F.to); land(F); }
        const q = p / duty, a = F.hold ? 0 : mix(WALK.foot(q * WALK.down), RUN.foot(q * RUN.down), st.run) * D * st.amp * (q < 0.2 && Math.abs(st.up) > 0.2 ? 0 : 1); if (F.eased) F.pitch += (Math.max(0, a) - F.pitch) * (1 - Math.exp(-dt * 20)); else F.pitch = a;
        const twist = turn(b.facing + F.k * M.toesOut - F.yaw); F.yaw += twist * (q < 0.2 ? 0.1 : 0) + (twist - clamp(twist, -0.45, 0.45)) * (1 - Math.exp(-dt * 14));      // the shoe pivots on the spot when the body has turned too far over it
      } else {
        if (!F.air) { lift(F); F.off = p < 0.9 && !F.sets ? duty : p; F.sets = false; }
        const t = F.own ? F.t : clamp((p - F.off) / (1.001 - F.off), 0, 1), rest = F.own ? (1 - t) * 0.24 : (1 - p) / rate, n = later(b, rest), ahead = L * share * (1 - 0.35 * st.steer), to = home(s, n.x, n.z, n.facing, -0.05);
        to.x += Math.sin(n.way) * ahead; to.z += Math.cos(n.way) * ahead; find(to, b); if (st.tread > 0.3) onto(to, F, G, n.way, two); const g = to.y;
        if (!F.to) { F.to = to; F.toYaw = n.facing; }
        else if (Math.abs(to.y - F.from.y) < 0.05 && Math.abs(F.to.y - to.y) < 0.05) { const e = 1 - Math.exp(-dt * mix(40, 14, smooth(t, 0.5, 1))); F.to.x += (to.x - F.to.x) * e; F.to.z += (to.z - F.to.z) * e; F.to.y = floor(F.to.x, F.to.z, F.to.y + 0.05, b.facing); F.toYaw += turn(n.facing - F.toYaw) * e; }      // on a level floor the landing spot follows a turn to the end
        else if (t < 0.5) { F.to.x = to.x; F.to.z = to.z; F.to.y += (g - F.to.y) * (1 - Math.exp(-dt * 18)); F.sure = false; F.toYaw = n.facing; }      // on stairs it is settled past half way
        else if (!F.sure) { F.sure = true; find(F.to, b); }
        if (F.soft) put(F, F.to, F.toYaw + F.k * M.toesOut, G, dt); else swing(F, F.to, F.toYaw + F.k * M.toesOut, t, st.amp, dt);
      }
    }
  }
  // Puts a foot in the middle of a stair, on the one that comes after the other foot's.
  function onto(to, F, G, way, two) {
    let T = ground.tread?.(to.x, to.z, to.y); if (!T) return; const sx = Math.sin(way), sz = Math.cos(way), along = T.axis === 'x' ? sx : sz; if (Math.abs(along) < 0.6) return;
    const goal = to[T.axis], last = !G.air && ground.tread(G.p.x, G.p.z, G.p.y), dir = Math.sign(along); if (last && last.flight === T.flight && Math.abs((T.n - last.n) * dir - two) === 1) { const N = last.next(two * dir); if (N && Math.abs(N.mid - goal) < N.deep * 1.05) T = N; }
    const toes = dir * (ball - HEEL) * 0.5, c = T.mid - toes; if (T.axis === 'x') to.x = c; else to.z = c; to.y = T.y;
  }
  // Whether they are only slowing down: nobody pushes them on, and nothing else moves them.
  const halting = (b, dt) => !b.led && b.wx !== undefined && Math.hypot(b.wx, b.wz) < 0.1 && Math.hypot(st.sx, st.sz) < (Math.hypot(b.vx, b.vz) * 1.6 + 0.12) * dt;
  function idle(dt, b, halt) {                       // stopping, turning on the spot, standing: the feet step back under the body, one at a time
    // A foot comes down where they will stand and face by then. aim: what they turn to, if somebody says; no foot goes past that.
    const on = halt ? later(b, 9) : b, fresh = st.moving, left = b.aim == null ? 0.7 : Math.min(0.7, Math.abs(turn(b.aim - b.facing))), sn = Math.sin(b.facing), cs = Math.cos(b.facing), all = SIDES.map(([s]) => {
      const F = feet[s], face = b.facing + clamp(st.turnV * (0.2 + (F.air ? (1 - F.t) * F.long : PLACE)), -left, left), to = find(home(s, on.x, on.z, face), b), yaw = face + F.k * M.toesOut;
      return { F, to, yaw, way: Math.hypot(F.p.x - to.x, F.p.z - to.z), twist: Math.abs(turn(F.yaw - yaw)) };
    });
    st.moving = false; st.wait -= dt; if (fresh) for (const q of all) if (q.F.air) begin(q.F, 0.26 + 0.35 * q.way);
    const [L, R] = all, apart = (L.F.p.x - R.F.p.x) * cs - (L.F.p.z - R.F.p.z) * sn < 1.3 * (M.stand ?? M.spread), inner = Math.abs(st.turnV) > 0.4 ? Math.sign(st.turnV) * 0.12 : 0;      // apart: they need to be, the feet are too close or crossed. inner: turning, the foot on that side goes first
    for (const q of R.way + R.twist * 0.2 > L.way + L.twist * 0.2 + inner ? [R, L] : all) {
      const { F, to, yaw } = q, G = q === L ? R.F : L.F;
      if (F.air) { F.t += dt / F.long; if (F.t >= 1) { F.p.copy(to); F.yaw = yaw; land(F); st.wait = REST; } else put(F, to, yaw, G, dt); }
      else {
        const behind = (b.x - F.p.x) * sn + (b.z - F.p.z) * cs, up = Math.max(F.k < 0 ? 0.6 * st.crouch : 0, clamp((behind - 0.16) * 3, 0, 0.9)); F.pitch = up + (F.pitch - up) * Math.exp(-dt * 14);      // a foot left behind stands on its toes, or the hips would have to sink to it
        const far = turn(b.facing + F.k * M.toesOut - F.yaw); F.yaw += (far - clamp(far, -0.8, 0.8)) * (1 - Math.exp(-dt * 14));      // no knee is twisted further than this
        if (!G.air && st.wait <= 0 && (q.way > 0.075 || q.twist > 0.4 || Math.abs(F.p.y - to.y) > 0.02 || apart && q.way > 0.02) || Math.hypot(F.p.x - b.x, F.p.z - b.z) > 0.6 * reach) begin(F, PLACE + 0.3 * q.way);
      }
    }
  }

  // seat: { x, y, z, facing, h, pose, share } while sitting or lying; share runs 0..1 and back.
  // tuck: how far the feet go back under the seat, where something stands close in front of it.
  // pose 'lounge' half lies: lean says how far the back goes over (degrees), the legs lie on the seat, or stand on the floor with floor: true. mirror: the other knee is up.
  function settle(b, seat) {
    if (!st.seated) { st.seated = true; st.moving = false; for (const [s] of SIDES) { const F = feet[s]; F.air = false; F.keep = home(s, seat.from.x, seat.from.z, seat.from.facing); F.keep.y = floor(F.keep.x, F.keep.z, seat.from.y, seat.from.facing); F.start = F.p.clone(); F.startYaw = F.yaw; } }
    const low = seat.h < 0.35 && !seat.along && seat.pose === 'sit', kneel = seat.pose === 'kneel', c = Math.cos(seat.facing), s0 = Math.sin(seat.facing), k = seat.share;
    for (const [s] of SIDES) {
      if (kneel) {                                             // the ball of the foot stays, the heel comes up and goes over: the shin lies down behind the knee
        const F = feet[s], o = F.k * 0.048, down = M.kneel + legTop.y - 0.05, b0 = 0.02 + legTop.z + Math.sqrt(Math.max(0, legs.L.u.lengthSq() - down * down)) - legs.L.l.length() - roll(2.95).dz;      // as far back as the shin is long, so the knee comes down on the floor
        F.p.lerpVectors(st.rising ? F.keep : F.start, V(seat.x + c * o + s0 * b0, seat.y, seat.z - s0 * o + c * b0), smooth(k, 0, 0.4)); F.yaw = seat.facing; F.pitch = 2.95 * smooth(k, 0.12, 0.95); continue;
      }
      // Shins longer than the seat is high go forward, so the knees stay level with the lap.
      const room = seat.h + M.seatThick + (M.level ?? 0.05) - ankleH, shin = legs.L.l.length(), ahead = shin > room ? Math.min(0.3, Math.sqrt(shin * shin - room * room)) : 0;
      const F = feet[s], lie = seat.pose === 'lie', long = seat.mirror ? -F.k : F.k, neat = (seat.pose === 'lounge' || seat.pose === 'sit' && seat.along) && !M.casual, out = F.k * (low ? -0.1 : lie || seat.flat ? 0.1 : neat ? Math.min(0.05, M.seatOut) : M.seatOut), front = low ? 0.27 : lie ? 1.46 : seat.flat ? 0.76 * size : neat && seat.along ? (long > 0 ? 0.70 : 0.62) * size : seat.along ? (long > 0 ? 0.8 : 0.42) : legs.L.u.length() + M.reachOut + ahead - (seat.tuck ?? 0), tip = lie || seat.flat ? -1.25 : seat.along ? neat ? -0.35 : long > 0 ? -1.2 : 0 : 0, P = api.posture?.sits ? api.posture : null, to = V(seat.x + c * out + s0 * front, 0, seat.z - s0 * out + c * front);
      to.y = low ? seat.y + (F.k > 0 ? 0.11 : 0.06) : lie && seat.bed > 0 ? seat.y + seat.bed + roll(-1.25).h - 0.08 - HEELS : lie ? seat.y + seat.h + 0.03 : seat.along ? seat.y + seat.h + (M.below?.(tip) ?? roll(tip).h) - (tip ? 0.08 : ankleH) - SUNK : Math.max(seat.y, seat.y + seat.h + 0.06 - legs.L.l.length() - ankleH - 0.02); let toes = F.k * (low ? -0.9 : M.toesOut);
      if (P) { const g = P.foot(s, to.y - seat.y), z = Math.min(g.p.z, front + (seat.tuck ? -0.06 : 0.24)); to.x = seat.x + c * g.p.x + s0 * z; to.z = seat.z - s0 * g.p.x + c * z; toes = g.yaw; }      // as in the recording (seated/posture.js)
      else if (seat.floor && api.posture?.part) { const g = api.posture.apart(s); to.x += c * g.x + s0 * g.z; to.z += -s0 * g.x + c * g.z; toes = g.yaw; }      // half lying with the feet on the floor: one foot further ahead than the other
      const t = clamp((k - (F.k > 0 ? 0.05 : 0.35)) / 0.6, 0, 1), e = smooth(t); F.p.lerpVectors(st.rising ? F.keep : F.start, to, e); F.p.y += M.step * Math.sin(Math.PI * t) + (lie ? 0.35 * Math.sin(Math.PI * t) : 0);
      F.yaw = (st.rising ? seat.from.facing : F.startYaw) + turn(seat.facing + toes - (st.rising ? seat.from.facing : F.startYaw)) * e; F.pitch = tip * smooth(k, 0.4, 1);      // legs up along a seat: each shoe lies on it by its own heel (guard.js)
    }
  }

  // In a jump the legs hang from the body: together on the spot, one ahead of the other in a run.
  function fly(dt, b, was) {
    if (st.fly < 0.3 && !st.off) { st.off = true; st.lead = feet.L.air || !feet.R.air && (feet.L.p.x - b.x) * Math.sin(b.facing) + (feet.L.p.z - b.z) * Math.cos(b.facing) > (feet.R.p.x - b.x) * Math.sin(b.facing) + (feet.R.p.z - b.z) * Math.cos(b.facing) ? 'L' : 'R'; }
    st.seated = st.rising = st.moving = false; const e = 1 - Math.exp(-dt * 13), sn = Math.sin(b.facing), cs = Math.cos(b.facing);
    for (const [s] of SIDES) {
      const F = feet[s], { ahead, up, pitch } = airborne(b.moves.vy, st.v, s === st.lead, size), side = F.k * (M.spread + 0.015); F.air = true; F.own = F.go = F.hold = F.sure = false; F.to = null; F.t = 0; F.cap = 9; F.p.x += st.sx; F.p.z += st.sz; F.p.y += st.y - was;
      F.p.x += (b.x + cs * side + sn * ahead - F.p.x) * e; F.p.z += (b.z - sn * side + cs * ahead - F.p.z) * e; F.p.y = Math.max(floor(F.p.x, F.p.z, b.y, b.facing), F.p.y + (b.y + up - F.p.y) * e); F.pitch += (pitch - F.pitch) * e; F.yaw += turn(b.facing + F.k * M.toesOut - F.yaw) * e;
    }
  }
  // Down again: both feet take the floor where they are, and the knees give way as much as the fall was hard.
  function touch(b) {
    st.off = false; for (const [s] of SIDES) { const F = feet[s]; find(F.p, b); F.air = false; F.t = 1; F.pitch = 0; F.eased = true; trod(F); } st.moving = false; st.giving += Math.min(8, Math.max(0, -st.fall)) * 1.25; st.onStep?.();
  }

  // b: { x, y, z, facing } of the body on the floor. Returns nothing; the bones and the group are set.
  function update(dt, b, seat = null, calm = 1) {
    st.time += dt; const jump = Math.hypot(b.x - st.x, b.z - st.z) > 0.9 || Math.abs(b.y - st.y) > 1;
    if (st.fresh || jump && !seat) stand(b);
    const ease = r => 1 - Math.exp(-dt * r), px = st.x, pz = st.z; st.sx = b.x - px; st.sz = b.z - pz;
    if (dt > 0) { const vx = (b.x - px) / dt, vz = (b.z - pz) / dt; st.vx += (vx - st.vx) * ease(18); st.vz += (vz - st.vz) * ease(18); st.turnV += (turn(b.facing - st.facing) / dt - st.turnV) * ease(8); }
    const mv = seat ? null : b.moves, low3 = (n, to, k) => { st[n] += (to - st[n]) * ease(k); }, flew = st.flying; st.flying = !!mv?.air; st.crouch = seat ? st.crouch * (1 - ease(9)) : smooth(mv?.crouch ?? 0); st.prone = mv?.prone ?? 0; low3('low', mv?.low ?? 0, 8); low3('knees', mv?.narrow ? 0 : mv?.low ?? 0, 8); low3('fly', st.flying ? 1 : 0, st.flying ? 12 : 11);
    if (st.flying) st.fall = mv.vy; if (Math.hypot(st.vx, st.vz) > 0.2) st.dir = Math.atan2(st.vx, st.vz); st.dir ??= b.facing;
    const climbed = b.y - st.y, was = st.y; st.y = Math.abs(climbed) > 1 || st.flying || flew ? b.y : st.y + climbed * ease(14); st.x = b.x; st.z = b.z; st.facing = b.facing; st.v = Math.hypot(st.vx, st.vz);
    st.up += ((st.v > 0.2 && !st.flying && !flew && dt > 0 ? clamp((st.y - was) / dt / st.v, -1, 1) : 0) - st.up) * ease(10);
    st.run += (smooth(st.v, 2.5, 3.6) - st.run) * ease(8); st.amp += ((st.v > 0.15 && !seat && !st.flying && !st.prone ? clamp(st.v / 1.2, 0.3, 1) : 0) - st.amp) * ease(9);
    { const a = b.wx === undefined || Math.hypot(b.wx, b.wz) < 0.1 ? 0 : Math.abs(turn(Math.atan2(b.wx, b.wz) - b.facing)), want = Math.min(1, Math.max(Math.abs(st.turnV) / 4.5, a / 1.2)); st.steer += (want - st.steer) * ease(want > st.steer ? 25 : 7); }      // how hard he is turning, 0..1
    if (seat) { if (seat.up && !st.rising) { st.rising = true; for (const [s] of SIDES) { const { x, y, z, facing } = seat.from; feet[s].keep = home(s, x, z, facing); feet[s].keep.y = floor(feet[s].keep.x, feet[s].keep.z, y, facing); } } settle(b, seat); } else if (st.flying) fly(dt, b, was); else if (st.prone > 0) { st.moving = false; for (const [s] of SIDES) { const F = feet[s], to = home(s, b.x, b.z, b.facing); F.p.lerp(to.setY(floor(to.x, to.z, b.y, b.facing)), ease(14)); F.yaw += turn(b.facing + F.k * M.toesOut - F.yaw) * ease(14); F.air = false; F.t = 1; } } else { st.seated = st.rising = false; if (flew) touch(b); st.still = st.v > 0.18 ? 0 : st.still + dt; st.halts = halting(b, dt) ? st.halts + dt : 0; const halt = st.halts > PAUSE; if (!halt && (st.v > 0.18 || st.moving && st.still < 0.12)) walk(dt, b); else idle(dt, b, halt); }      // passing through zero in an about-face is not a stop

    // At rest the weight goes over to one leg, for an uneven few seconds at a time: hips first, then the chest, then the head. Off so far: lean begins at 0 and only its sign is flipped. Switched on, arms end up in the walls people stand beside (tests/contact.mjs), so it waits for the new standing poses.
    if (M.rest) {
      if ((st.hold = (st.hold ?? 5) - dt) < 0) { st.hold = 4 + Math.random() * 4.5; st.lean = -Math.sign(st.lean ?? 1) * (0.55 + Math.random() * 0.45); }
      const on = (st.lean ??= 0.8) * M.rest * (seat ? 0 : 1 - st.amp) * Math.min(1, calm * 2), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; st.w ??= [[0, 0], [0, 0], [0, 0]];
      for (let i = 0; i < n; i++) st.w.forEach((a, q) => { a[1] += (((q ? st.w[q - 1][0] : on) - a[0]) * [14, 26, 26][q] - a[1] * [7.2, 9.5, 9.5][q]) * h; a[0] += a[1] * h; });
    }
    const [wh, wc, wd] = M.rest ? st.w.map(a => a[0]) : [0, 0, 0];

    // Hips: as high as the planted legs allow, or on the seat.
    const w = st.phase * Math.PI * 2, k = seat ? smooth(seat.share) : 0, lie = seat?.pose === 'lie' ? smooth(seat.share, 0.4, 1) : 0, low = seat && seat.h < 0.35 && !seat.along && seat.pose === 'sit' ? k : 0, over0 = seat?.pose === 'lounge' ? smooth(seat.share, 0.35, 1) * seat.lean : 0, breath = Math.sin(st.time * M.pace) * calm, S = (seat && api.posture?.sits) || null;      // S: how somebody on a chair or a sofa holds themselves (seated/posture.js)
    group.position.set(b.x, st.y + (st.prone ? smooth(st.prone) * (ground.soft?.(b.x, b.z, b.y) ?? 0) : 0), b.z);      // lying, on the snow and not in it
    group.rotation.set(0, b.facing, 0);
    const c = Math.cos(b.facing), sn = Math.sin(b.facing), local = p => { const x = p.x - b.x, z = p.z - b.z; return V(x * c - z * sn, p.y - st.y, x * sn + z * c); };
    const ankles = {}; for (const [s] of SIDES) {    // where the ankle is once the foot rolls on its heel or its ball
      const F = feet[s], a = F.pitch, y = turn(F.yaw - b.facing), { h } = roll(a), p = local(F.p); let { dz } = roll(a); const f = lie ? 0 : 1; if (seat?.along && a < 0) dz *= 1 - k; p.x += Math.sin(y) * dz * f; p.z += Math.cos(y) * dz * f; if (seat?.pose === 'kneel') p.y += Math.max(h, 0.048); else p.y += lie || seat?.along && a < 0 ? mix(h, 0.08, Math.max(lie, k)) : h; ankles[s] = { p, y, a };
    }
    const sway = Math.min(1, st.v / 1.4), free = hipH - M.crouch, gaitY = i => -dip[i] - bob[i] * Math.cos(2 * w - 4 * Math.PI * [WALK, RUN][i].low); let high = free + mix(gaitY(0) * sway ** 2, gaitY(1), st.run) * st.amp;
    const cap = (p, j) => { const hx = p.x - wh * 0.020 - j * legTop.x, hz = p.z - legTop.z, r = reach * mix(M.straight ?? 0.996, 0.996, Math.min(1, st.amp * 4)); return p.y + Math.sqrt(Math.max(0.05, r * r - hx * hx - hz * hz)) - legTop.y; };
    if (!seat && !st.flying && !st.prone) high += Math.max(0, Math.min(feet.L.p.y, feet.R.p.y) - st.y) * (1 - st.amp);      // the body glides up a slope, the feet stand on real stairs: standing still, the hips go by the lower foot, or both knees stay bent
    { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { st.giving += (-170 * st.give - 25 * st.giving) * h; st.give += st.giving * h; } }
    const cr = st.crouch, pr = st.prone, dip3 = reach * cr * (mix(0.5, 0.33, Math.min(1, st.amp * 1.4)) + 0.15 * st.low) + (st.give + (mv?.wind ? 0.17 : 0)) * size; high -= dip3;
    for (const [s, j] of SIDES) if (!feet[s].air && !seat) high = Math.min(high, feet[s].cap = cap(ankles[s].p, j));      // cap: how high the hips may be before this foot has to let go
    for (const [s, j] of SIDES) { const F = feet[s]; if (F.air && F.sure && !seat && F.to.y < st.y - 0.05) { const at = local(F.to); at.y += ankleH; high = Math.min(high, mix(high, cap(at, j), smooth(F.s, 0.3, 0.92))); } }      // he sinks towards the next stair before he reaches it
    const want = high - hipH, hip = mix(st.hip, want, ease(want < st.hip ? 40 : 28)); { const free = seat || cr || st.flying || st.fly > 0.05 || st.give > 0.02 ? 1 : clamp(st.amp * 3), up = clamp(hip - st.hip, -3 * dt, (cr || st.flying ? 3.2 : mix(0.5, 2.2, free)) * dt); st.hipV = dt && free < 1 ? Math.min(up / dt, Math.max(0, st.hipV) + mix(3, 60, free) * dt) : dt ? up / dt : 0; st.hip += st.hipV * dt; } st.hip = Math.max(st.hip, -0.4 - 0.35 * Math.max(cr, st.give > 0.02 ? 1 : 0));      // standing, they come up softly once the foot that held them down lets go
    const pel = bones.hips.position, sit = seat ? { y: seat.y - st.y + seat.h + (seat.pose === 'kneel' ? M.kneel : mix(M.seatThick, M.backThick, Math.max(lie, over0 / 90)) + (api.posture?.rise ?? 0)) + 0.03 * low, x: S ? S.drift[0] : 0, z: seat.pose === 'lie' ? 0.7 * k : S ? S.now.z + S.drift[1] : api.posture?.part && seat.pose !== 'kneel' ? seat.along ? 0.055 : 0.03 : 0.02 } : null;
    pel.set(Math.sin(w - 0.3) * mix(0.024, 0.01, st.run) * st.amp, hipH + st.hip, at.hips.z + 0.02 * st.run);
    if (!seat || k < 1) pel.x += Math.sin(st.time * 0.47) * 0.006 * calm * (1 - st.amp);
    if (seat) pel.set(mix(pel.x, sit.x, k), mix(pel.y, sit.y, smooth(seat.share, 0.1, 0.95)), mix(pel.z, sit.z, k));

    if (seat?.pose === 'kneel') for (const [s, j] of SIDES) { const p = ankles[s].p, r = reach * mix(0.996, 0.975, smooth(k, 0, 0.12)), hx = p.x - pel.x - j * legTop.x, hz = p.z - pel.z - legTop.z; pel.y = Math.min(pel.y, p.y + Math.sqrt(Math.max(0.05, r * r - hx * hx - hz * hz)) - legTop.y); }      // no leg is pulled straight on the way down
    if (!seat) pel.z -= (0.1 * cr + 0.25 * Math.min(0.3, st.give)) * size;
    pel.x += wh * 0.020; pel.y -= Math.abs(wh) * 0.003;

    // Spine and head.
    const R = (n, x, y = 0, z = 0) => bones[n].rotation.set(x * D, y * D, z * D), stride = -Math.cos(w) * st.amp, late = -Math.cos(w - 0.4) * st.amp, over = Math.sin(w + 0.6) * st.amp, lean = st.amp * mix(1.5, 9, st.run) + (clamp(st.up, 0, 1) * 13 + clamp(st.up, -1, 0) * 3) * st.amp + (st.v > 2.5 ? 6 : 1) * st.fly, fold2 = seat ? 0 : cr + 1.6 * Math.min(0.3, st.give) + (mv?.wind ? 0.3 : 0), watch = clamp(-st.up, 0, 1) * st.amp * 11, bank = clamp(st.turnV * st.v * 0.9, -7, 7), swayN = Math.sin(st.time * 0.47) * calm * (1 - st.amp);
    const down = seat ? Math.sin(Math.PI * clamp(seat.share, 0, 1)) * (1 - lie) * (seat.pose === 'lie' ? 0.4 : 1) : 0;     // he leans forward on the way down and up
    const feetYaw = (turn(feet.L.yaw - b.facing - M.toesOut) + turn(feet.R.yaw - b.facing + M.toesOut)) / 2; st.trail += ((seat ? 0 : clamp(feetYaw * 0.45, -0.4, 0.4)) - st.trail) * ease(14); const trail = st.trail / D;      // in a turn the hips stay between the feet and the chest
    bones.hips.rotation.set((lean * 0.35 - 6 * k * (1 - lie) + 22 * down) * D - lie * Math.PI / 2 * 0.97 - over0 * 0.92 * D, (stride * mix(5, 8, st.run) + trail) * D, (over * 3.6 - bank * 0.5) * D);
    R('spine', lean * 0.35 + 5 * k * (1 - lie) + 9 * down + low * 6 + over0 * 0.03, -late * mix(4.5, 7, st.run) - trail * 0.6, -over * 2.6 - bank * 0.2 + swayN * 0.6); R('chest', lean * 0.3 + 2.5 * k * (1 - lie) + breath * 0.55 + lie * 4 + over0 * 0.05, -late * mix(5, 10, st.run) - trail * 0.4, -over * 1.6 - bank * 0.2 - swayN * 0.5);
    bones.chest.rotation.y += (api.twist ?? 0) * (1 - lie);      // looking to the side (look.js)
    const nod = (seat?.tilt ?? 0) * Math.max(lie, seat?.lean ? over0 / seat.lean : 0);      // how the head finds the pillow (src/people/resting.js)
    R('neck', nod * 0.45 - lean * 0.4 + lie * 7 + over0 * 0.32 - 1 * k - down * 8, late * mix(2, 4.5, st.run), over * 0.3 + bank * 0.2); R('head', nod * 0.55 - lean * 0.55 + Math.sin(st.time * 0.61) * 0.9 * calm + lie * 9 + over0 * 0.38 - down * 8 + 1.5, late * mix(2, 4.5, st.run) + Math.sin(st.time * 0.31) * 3.5 * calm * (1 - st.amp) + clamp(st.turnV * 5, -16, 16), bank * 0.3 + swayN * 0.8);

    if (wh || wc) { bones.hips.rotation.z += 2.6 * wh * D; bones.hips.rotation.y -= 2 * wh * D; bones.spine.rotation.z -= 2.4 * wc * D; bones.chest.rotation.z -= 1.9 * wc * D; bones.chest.rotation.y += 2.4 * wc * D; bones.neck.rotation.z += 0.6 * wd * D; bones.head.rotation.z += 1.4 * wd * D; }

    // Low down the trunk leans over the knees, and on the way down the stairs he watches his feet.
    if (!seat) { bones.hips.rotation.x += 14 * fold2 * D; bones.spine.rotation.x += 15 * fold2 * D; bones.chest.rotation.x += 7 * fold2 * D; bones.neck.rotation.x += (watch * 0.4 - 10 * fold2) * D; bones.head.rotation.x += (watch * 0.6 - 18 * fold2) * D; }
    if (S) api.posture.trunk(k, breath); else if (seat && api.posture?.part) api.posture.partly(k);
    api.live?.body?.(dt, !!seat);
    // Lying face down on the elbows. Hands and legs take turns when he crawls.
    st.crawl += ((pr && st.v > 0.06 ? clamp(st.v / 0.4, 0, 1) : 0) - st.crawl) * ease(8); if (pr) st.phase = (st.phase + st.v / 0.8 * dt) % 1;
    const flat = pr ? lying(pr, { phase: st.phase, crawl: st.crawl, reach, trunk: at.upperArmL.y - at.hips.y, belly: M.backThick * 0.72, breath }) : null;
    if (flat) {
      pel.set(mix(pel.x, 0, flat.turn), mix(pel.y, flat.hips, flat.sink), mix(pel.z, 0.06, flat.turn));
      for (const n of ['hips', 'spine', 'chest', 'neck', 'head']) { const r = bones[n].rotation, q = flat[n + 'Turn']; r.set(mix(r.x, q[0] * D, flat.turn), mix(r.y, q[1] * D, flat.turn), mix(r.z, q[2] * D, flat.turn)); }
      for (const [s, j] of SIDES) { const A = ankles[s], q = flat.foot(j); A.p.lerp(V(q.x + j * M.spread, q.y, q.z), flat.back); A.p.y += q.lift; A.a = mix(A.a, q.pitch, flat.back); A.y *= 1 - flat.back; }
    }

    // Legs.
    bones.hips.updateMatrix(); const inv = bones.hips.matrix.clone().invert(), hipQ = bones.hips.quaternion.clone().invert();
    for (const [s, j] of SIDES) {
      const { p, y, a } = ankles[s], fold = low * smooth(seat?.share ?? 0, 0.3, 1), bend = V(Math.sin(y * 0.5) + j * (0.05 + 1.5 * fold + (seat?.pose === 'kneel' ? 0 : (over0 || seat?.along) && !M.casual ? Math.min(-0.14, M.kneeOut) : M.kneeOut) * k), (seat?.along ? 1 : 0.25) * k + 0.9 * lie + 0.12 * fold, Math.cos(y * 0.5) * (1 - lie * 0.8) * (1 - fold * 0.6)); if (S) { const g = S.goal[s], root = V(j * legTop.x, legTop.y, legTop.z).applyQuaternion(S.hips).add(V(0, seat.h + M.seatThick, S.now.z)), line = V(g.p.x, g.p.y + ankleH, g.p.z).sub(root).normalize(), kn = V(g.knee.x, g.knee.y, g.knee.z).sub(root); kn.addScaledVector(line, -kn.dot(line)).normalize(); bend.normalize().lerp(kn, k); } if (cr) bend.x += j * (0.60 * st.knees - 0.13) * cr; if (flat) { bend.lerp(V(0, -1, 0.35).lerp(V(j, 0, 0.25), flat.sink), flat.back); } bend.normalize();
      solve(bones['upperLeg' + s], bones['lowerLeg' + s], legs[s], p.applyMatrix4(inv), V(0, 0, 1), bend.applyQuaternion(hipQ));
      qa.setFromAxisAngle(V(0, 1, 0), y).multiply(qb.setFromAxisAngle(X, a)); if (fold) qa.multiply(qb.setFromAxisAngle(V(0, 0, 1), -j * 0.75 * fold));      // the foot's own direction
      qc.copy(bones.hips.quaternion).multiply(bones['upperLeg' + s].quaternion).multiply(bones['lowerLeg' + s].quaternion); bones['foot' + s].quaternion.copy(qc.invert()).multiply(qa);
      bones['toe' + s].rotation.x = feet[s].air || seat || pr ? 0 : -Math.max(0, a);
    }

    // Arms swing against the legs, and rest on the lap or the belly.
    bones.spine.updateMatrix(); bones.chest.updateMatrix(); const toChest = bones.hips.matrix.clone().multiply(bones.spine.matrix).multiply(bones.chest.matrix).invert(), chestQ = new THREE.Quaternion().setFromRotationMatrix(toChest);
    for (const [s, j] of SIDES) {
      const f = Math.cos(w - 0.35) * -j * st.amp * M.swing, g = Math.cos(w - 0.95) * -j * st.amp * M.swing, e = Math.cos(w - 1.5) * -j * st.amp, sh = bones['shoulder' + s], up = bones['upperArm' + s], lo = bones['lowerArm' + s], hand = bones['hand' + s];
      sh.position.copy(at['shoulder' + s]).sub(at.chest); sh.position.y += breath * M.lift; sh.rotation.set(0, f * -4 * D * j, 0);
      up.rotation.set((f * -mix(17 + 6 * smooth(st.v, 1.4, 2.3), 34, st.run) + mix(5, 14, st.run) * st.amp + 2) * D, 0, j * (M.hang + breath * 0.5 + 3 * st.run * st.amp) * D);
      lo.rotation.set(-(M.elbow + j * 3 * wc + st.amp * mix(7, 70, st.run) + g * mix(7, 12, st.run)) * D, 0, -j * 5 * st.run * D); hand.rotation.set((-4 + e * mix(6, 3, st.run)) * D, 0, 0, 'XYZ');
      if (st.fly > 0.01 || mv?.wind) {                      // up they swing out for balance, before a jump they swing back
        const f = st.fly, v = clamp(st.fall / 4, -1, 1), go = smooth(st.v, 1.2, 4), opposite = (s === st.lead ? 1 : -1) * go;
        up.rotation.x += (mv?.wind ? 28 : (-22 - 20 * v + 34 * opposite) * f) * D; up.rotation.z += j * (16 + 20 * (1 - v) / 2 + 8 * (1 - go)) * f * D; lo.rotation.x -= (22 + 24 * go) * f * D;
      }
      const lowArm = seat ? 0 : cr * (1 - pr), easy = lowArm * smooth(1 - st.amp, 0.3, 1);
      if (lowArm) { up.rotation.x -= 16 * lowArm * st.amp * D; up.rotation.z += j * 9 * lowArm * D; lo.rotation.x -= 38 * lowArm * D; }
      if (easy > 0.01 || flat) {                             // hands on the knees, or on the floor ahead
        const o = [up, lo, hand].map(b => b.quaternion.clone()); let spot, bend;
        if (flat) { const q = flat.hand(j); spot = V(q.x, q.y, q.z + pel.z); bend = V(j * 0.75, -0.75, -0.45); }
        else { spot = bones['lowerLeg' + s].position.clone().applyQuaternion(bones['upperLeg' + s].quaternion).add(bones['upperLeg' + s].position).applyMatrix4(bones.hips.matrix).add(V(j * 0.02, 0.075 + M.kneeUp, 0.25 * M.kneeUp - 0.01).multiplyScalar(size)); bend = V(j * 0.9, -0.25, -0.5); }
        sh.updateMatrix(); spot.applyMatrix4(toChest).applyMatrix4(sh.matrix.clone().invert()); solve(up, lo, arms[s], spot, V(0, 0, -1), bend.normalize().applyQuaternion(chestQ));
        hand.rotation.set((flat ? 4 : 30 - 40 * smooth(M.kneeUp, 0, 0.1) - 15 * smooth(M.kneeUp, 0.1, 0.18)) * D, -j * M.palm * D, 0, 'ZXY'); const w3 = flat ? flat.plant : easy; [up, lo, hand].forEach((b, i) => { b.quaternion.copy(o[i].slerp(b.quaternion, w3)); });
      }
      if (k > 0) {
        const o = [up, lo, hand].map(b => b.quaternion.clone()), kn = smooth(k, 0.3, 1), lap = lie ? V(j * mix(0.2, 0.075, lie), pel.y + 0.15, pel.z - 0.15) : V(j * M.lapOut, pel.y + mix(seat?.pose === 'kneel' ? M.kneelUp ?? M.lapUp : M.lapUp, 0.12, low) + j * M.lapOver, pel.z + mix(M.lapAhead, 0.2, low)), elbow = lie ? V(j * 1, -0.35, 0.35) : V(j * 0.75, -0.2, -0.7);
        if (over0) { const a = over0 * D, up0 = 0.13 * size, out0 = 0.155 * size; lap.lerp(V(j * 0.075 * size, pel.y + up0 * Math.cos(a) + out0 * Math.sin(a), pel.z - up0 * Math.sin(a) + out0 * Math.cos(a)), kn); elbow.lerp(V(j * 0.9, -0.5 * Math.cos(a) - 0.1, 0.5 * Math.sin(a) - 0.35), kn); }      // the hands lie on the belly
        sh.updateMatrix(); const target = lap.applyMatrix4(toChest).applyMatrix4(sh.matrix.clone().invert()), bend = elbow.normalize().applyQuaternion(chestQ);
        solve(up, lo, arms[s], target, V(0, 0, -1), bend); hand.rotation.set(lie || over0 ? -10 * D : (M.handSit - 40 * smooth(M.lapThick, 0.02, 0.09)) * D, lie ? 0 : -j * M.palm * D, lie ? 0 : j * (M.handOut - j * M.handOver) * D, 'ZXY');
        [up, lo, hand].forEach((b, i) => { b.quaternion.copy(o[i].slerp(b.quaternion, kn)); });
        const on = lie ? 0 : (api.palms?.on(s) ?? 0) * kn; if (on > 0) rest(s, j, on, sh, toChest, chestQ);
      }
    }
    // Rolling over, about the line from head to feet.
    if (seat?.roll) { const y0 = seat.y - st.y + seat.h + heightOf.flat; group.rotation.z = seat.roll; group.position.add(V(0, y0 + heightOf(seat.roll) - heightOf.flat, 0)).sub(V(0, y0, 0).applyQuaternion(group.quaternion)); }
    st.k = k; st.lie = lie;
  }
  // The palm goes down on what is under it (seated/seated.js). Half of the turn that needs goes into the forearm, as in a real one.
  const AXIS = { L: arms.L.l.clone().normalize(), R: arms.R.l.clone().normalize() }, WRIST = 72 * D;
  function rest(s, j, on, sh, toChest, chestQ) {
    const three = [bones['upperArm' + s], bones['lowerArm' + s], bones['hand' + s]], [up, lo, hand] = three, o = three.map(b => b.quaternion.clone()); sh.quaternion.slerp(api.palms.shoulder(s), on); sh.updateMatrix();
    solve(up, lo, arms[s], api.palms.spot(s, bones.hips.position).clone().applyMatrix4(toChest).applyMatrix4(sh.matrix.clone().invert()), V(0, 0, -1), api.palms.pole(s).clone().applyQuaternion(chestQ).applyQuaternion(sh.quaternion.clone().invert()));
    qa.copy(chestQ).invert().multiply(sh.quaternion).multiply(up.quaternion).multiply(lo.quaternion).invert().multiply(api.palms.turned(s)); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w);
    const a = AXIS[s], twist = 2 * Math.atan2(qa.x * a.x + qa.y * a.y + qa.z * a.z, qa.w); qb.setFromAxisAngle(a, twist * 0.5); lo.quaternion.multiply(qb); hand.quaternion.copy(qb.invert()).multiply(qa);
    const far = hand.quaternion.angleTo(qc.identity()), most = WRIST + Math.abs(twist) / 2; if (far > most) hand.quaternion.slerp(qc, 1 - most / far);
    three.forEach((b, i) => { b.quaternion.copy(o[i].slerp(b.quaternion, on)); });
  }
  // On a slow computer one picture covers a long stretch of walking, so it is worked out in smaller pieces.
  function advance(dt, b, seat, calm) {
    api.posture?.step(dt, seat, calm); api.palms?.update(seat, dt, !!seat && seat.share >= 1 && !api.clip?.running);
    const n = seat || st.fresh || Math.hypot(b.x - st.x, b.z - st.z) > 0.9 ? 1 : Math.min(6, Math.ceil(dt * 60 - 0.2)), from = { x: st.x, y: seen.y, z: st.z, facing: st.facing };
    for (let i = 1; i < n; i++) { const k = i / n; update(dt / n, { ...b, x: mix(from.x, b.x, k), y: mix(from.y, b.y, k), z: mix(from.z, b.z, k), facing: from.facing + turn(b.facing - from.facing) * k }, null, calm); }
    update(n > 1 ? dt / n : dt, b, seat, calm); seen.y = b.y; api.clip?.apply(seat, dt); api.lie?.apply(seat, dt); if (st.prone) { if (api.act?.stop) api.act.stop(); else api.act = null; } if (!st.flying) api.act?.apply(api.rig, dt); else if (api.act?.link) api.act.apply(api.rig, dt, true); api.live?.apply(api.rig, dt); api.hold?.apply(api.rig, dt);
    // A recorded gesture brings the arms closer to the body than the calculated ones, so they keep off a little more.
    const lies = api.lie?.w > 0.3 && !api.act?.name && !api.live && !api.hold;      // a body that lies has worked out by itself where its arms go (lying/settle.js)
    if (!lies && api.guard?.apply(api.clip?.running ? dt * 0.4 : dt, s => !st.prone && !api.act?.link?.[s], !!seat && !api.clip?.busy, seat && (seat.share < 1 || seat.pose !== 'sit') || st.prone || st.flying ? null : ground.near?.(st.x, st.z, st.y), api.act?.recorded ? 0.018 * size : 0, api.clip?.running ? () => null : laid, !!api.clip?.running, rests)) { api.act?.follow?.(); api.guard.look(); }
    api.act?.fingers?.(dt); api.shoulder?.follow();
  }
  const seen = { y: 0 }, sits = s => st.k && !api.act?.owner?.(s) && !api.hold && !!api.palms?.on(s), rests = s => sits(s) ? api.palms.rests(s) : 0, laid = s => sits(s) ? api.palms.far(s, !!api.clip?.running) : null;      // if this hand lies on the lap already: how far a point is from what is under it
  // What may have the last word over the bones: act, a gesture (src/life/acts.js) or a motion, then live, someone in front of a camera (src/live/; its body() leans the trunk before arms and legs are placed), and after it hold, a pose set by hand (src/pose/). Each is null or
  // { apply(rig, dt), legs }. legs: whether it moves the legs too, so that skirts follow them (free). guard then keeps the arms out of body, clothes and the furniture beside them (guard.js), whatever put them there.
  const api = { update: advance, stand, feet, state: st, manner: M, onStep: f => { st.onStep = f; }, rig: { group, bones, at }, arms, legs, solve, size, ground, clip: null, act: null, live: null, hold: null, guard: null, palms: null, posture: null, shoulder: null, onLap: laid, get free() { return !!(api.act?.legs || api.hold?.legs || st.crouch > 0.02 || st.prone > 0 || st.fly > 0.05 || st.give > 0.02); } };
  return api;
}
