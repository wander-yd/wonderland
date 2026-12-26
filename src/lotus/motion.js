// Moves a figure: standing, walking, running, stairs, sitting, lying down and getting up. No recorded animation:
// the feet are planted on the real floor and the rest of the body follows them.
// Measured from the figure's own skeleton, so another character with the same bone names moves without changes.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), SIDES = [['L', 1], ['R', -1]];

// How far each of these may differ between people. Wander's numbers are the default.
export const MANNER = { spread: 0.105, toesOut: 0.1, seatThick: 0.105, backThick: 0.17, swing: 1, crouch: 0.012,
  heel: 0.075, seatOut: 0.12, kneeOut: 0.1, lapOut: 0.13, lapUp: 0.13, lapAhead: 0.26, palm: 0, handSit: 25, step: 0.09, rest: 0, kneel: 0.185, pace: 1.55, lift: 0.0022, lapOver: 0, handOut: 0, handOver: 0, hang: 1.5, reachOut: 0.03 };

export function createMotion({ group, bones, at }, ground, manner = {}) {
  const M = { ...MANNER, ...manner }, X = V(1, 0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), ma = new THREE.Matrix4();
  group.rotation.order = 'YXZ';
  const hipH = at.hips.y, legTop = at.upperLegL.clone().sub(at.hips), limb = (a, b, c) => ({ u: at[b].clone().sub(at[a]), l: at[c].clone().sub(at[b]) });
  const legs = {}, arms = {}; for (const [s] of SIDES) { legs[s] = limb('upperLeg' + s, 'lowerLeg' + s, 'foot' + s); arms[s] = limb('upperArm' + s, 'lowerArm' + s, 'hand' + s); }
  const reach = legs.L.u.length() + legs.L.l.length(), ankleH = at.footL.y, ball = at.toeL.z - at.footL.z, HEEL = M.heel;

  // Turns the two bones of a limb so that its end reaches `to`. Everything is measured in the frame of the upper bone's parent.
  // rest says how the limb lies unposed; bend is the side the knee or elbow points to, unposed and now.
  const frame = (dir, bend, out) => { const y = dir.clone().normalize(), x = V().crossVectors(bend, y).normalize(), z = V().crossVectors(x, y); return out.setFromRotationMatrix(ma.makeBasis(x, y, z)); };
  const solve = (() => {
    const rest = new THREE.Quaternion(), now = new THREE.Quaternion();
    return (upper, lower, { u, l }, to, bend0, bend) => {
      const a = u.length(), b = l.length(), root = upper.position, line = to.clone().sub(root), d = clamp(line.length(), Math.abs(a - b) + 0.02, (a + b) * 0.9995); line.normalize();
      const pole = bend.clone().addScaledVector(line, -bend.dot(line)).normalize(), k = (a * a + d * d - b * b) / (2 * a * d), h = Math.sqrt(Math.max(0, 1 - k * k));
      const knee = line.clone().multiplyScalar(a * k).addScaledVector(pole, a * h), foot = line.multiplyScalar(d);
      frame(u, bend0, rest); frame(knee, bend, now); upper.quaternion.copy(now).multiply(rest.invert()); const world = upper.quaternion.clone();
      frame(l, bend0, rest); frame(foot.sub(knee), bend, now); lower.quaternion.copy(world.invert()).multiply(now.multiply(rest.invert()));
    };
  })();

  // Each foot is a spot on the floor (under the ankle), a heading and a pitch: heel up is positive.
  const feet = {}; for (const [s, k] of SIDES) feet[s] = { k, p: V(), yaw: 0, pitch: 0, air: false, from: V(), fromYaw: 0, fromPitch: 0, t: 1, long: 0.3, lift: 0.05 };
  const st = { phase: 0, moving: false, x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, v: 0, hip: 0, lean: 0, turnV: 0, time: 0, fresh: true, onStep: null, wait: 0, amp: 0, run: 0, up: 0 };
  const home = (s, x, z, f, out = 0) => { const k = feet[s].k * (M.spread + out); return V(x + Math.cos(f) * k, 0, z - Math.sin(f) * k); };
  const floor = (x, z, y, f) => { const c = Math.cos(f), s = Math.sin(f); return Math.max(ground(x, z, y), ground(x + s * ball * 0.8, z + c * ball * 0.8, y)); };       // never through the edge of a stair
  // Feels its way from under the body to where a foot wants to go, so a foot never lands in a wall or over an edge.
  function find(to, b) {
    const dx = to.x - b.x, dz = to.z - b.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1)); let x = b.x, z = b.z, y = b.y;
    for (let i = 1; i <= n; i++) { const nx = b.x + dx * i / n, nz = b.z + dz * i / n; if (ground.wall?.(nx, nz, y)) break; const ny = ground(nx, nz, y); if (ny < y - 0.45) break; x = nx; z = nz; y = ny; }
    return to.set(x, floor(x, z, y, b.facing), z);
  }
  function stand(b) {                                // both feet under the body, at once
    for (const [s] of SIDES) { const F = feet[s]; F.p.copy(home(s, b.x, b.z, b.facing)); F.p.y = floor(F.p.x, F.p.z, b.y, b.facing); F.yaw = b.facing; F.pitch = 0; F.air = false; F.t = 1; }
    Object.assign(st, { x: b.x, y: b.y, z: b.z, facing: b.facing, vx: 0, vz: 0, v: 0, hip: 0, moving: false, amp: 0, fresh: false });
  }
  const lift = F => { F.air = true; F.own = false; F.to = null; F.sure = false; F.from.copy(F.p); F.fromYaw = F.yaw; F.fromPitch = F.pitch; F.t = 0; };
  const land = F => { F.air = false; F.t = 1; F.pitch = 0; st.onStep?.(); };
  function swing(F, to, yaw, t, high, strike, kick, dt) {
    const last = F.p.clone();
    F.s = t; const s = smooth(t), up = to.y - F.from.y, r = up > 0 ? smooth(t, 0, 0.62) : smooth(t, 0.35, 1);
    F.p.lerpVectors(F.from, to, s); F.p.y = mix(F.from.y, to.y, r) + high * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 1.2; const d = F.p.distanceTo(last), far = 15 * dt; if (d > far) F.p.lerpVectors(last, F.p.clone(), far / d); F.yaw = F.fromYaw + turn(yaw - F.fromYaw) * s;
    F.pitch = t < 0.45 ? mix(F.fromPitch, kick, smooth(t, 0, 0.45)) : mix(kick, -strike, smooth(t, 0.45, 0.92));
  }

  function walk(dt, b) {
    const L = mix(clamp(0.5 + 0.43 * st.v, 0.5, 1.5), 2.75, st.run) * (1 - 0.3 * Math.min(1, Math.abs(st.up) * 1.6)), duty = mix(0.6, 0.36, st.run), rate = Math.max(0.8, st.v / L), way = Math.atan2(st.vx, st.vz);
    if (!st.moving) { st.moving = true; const first = Math.abs(turn(way - b.facing)) > 0.1 && turn(way - b.facing) < 0 ? 'R' : 'L'; st.phase = first === 'L' ? duty - 0.001 : duty + 0.499; for (const [s] of SIDES) if (feet[s].air) { lift(feet[s]); feet[s].own = true; } }
    st.phase = (st.phase + rate * dt) % 1;
    for (const [s] of SIDES) {
      const F = feet[s], p = (st.phase + (s === 'L' ? 0 : 0.5)) % 1;
      if (!F.air && p < duty && Math.hypot(F.p.x - b.x, F.p.z - b.z) > 0.68) { lift(F); F.own = true; }      // left too far behind, as when he turns on his heel
      if (F.own && (F.t += dt / 0.24) >= 1) { F.own = false; F.p.copy(F.to ?? F.p); land(F); }      // such a step keeps its own time
      if (p < duty && !F.own) {                                // on the floor: the foot stays where it is and rolls from heel to toe
        if (F.air) { if (F.sure) F.p.copy(F.to); land(F); }
        const q = p / duty; F.pitch = q < 0.16 ? -mix(0.3, 0.12, st.run) * st.amp * (1 - q / 0.16) : mix(0.75, 0.95, st.run) * st.amp * smooth(q, 0.5, 1.05); F.yaw += turn(b.facing + F.k * M.toesOut - F.yaw) * (q < 0.2 ? 0.2 : 0);
      } else {
        if (!F.air) { lift(F); F.off = p < 0.9 ? duty : p; }
        const t = F.own ? F.t : clamp((p - F.off) / (1.001 - F.off), 0, 1), rest = F.own ? (1 - t) * 0.24 : (1 - p) / rate, ahead = L * duty * mix(0.46, 0.4, st.run), to = home(s, b.x, b.z, b.facing, -0.028), run = Math.sin(way), fwd = Math.cos(way);
        to.x += st.vx * rest + run * ahead; to.z += st.vz * rest + fwd * ahead; find(to, b); const g = to.y;
        if (!F.to) F.to = to; else if (t < 0.5) { F.to.x = to.x; F.to.z = to.z; F.to.y += (g - F.to.y) * (1 - Math.exp(-dt * 18)); F.sure = false; }      // past half way the landing spot is settled
        else if (!F.sure) { F.sure = true; find(F.to, b); }
        swing(F, F.to, b.facing + F.k * M.toesOut * 0.5, t, mix(0.055, 0.13, st.run) * (0.5 + 0.5 * st.amp) + Math.abs(g - F.from.y) * 0.1, 0.3 * st.amp * (Math.abs(st.up) > 0.2 ? 0 : 1), mix(0.55, 1.15, st.run) * st.amp, dt);
      }
    }
  }
  function idle(dt, b) {                             // steps back under the body, one foot at a time
    if (st.moving) for (const [s] of SIDES) if (feet[s].air) { lift(feet[s]); feet[s].long = 0.2; } st.moving = false; let busy = SIDES.some(([s]) => feet[s].air);
    for (const [s] of SIDES) {
      const F = feet[s], to = home(s, b.x, b.z, b.facing), yaw = b.facing + F.k * M.toesOut; find(to, b);
      if (F.air) { F.t += dt / F.long; if (F.t >= 1) { F.p.copy(to); F.yaw = yaw; land(F); } else swing(F, to, yaw, F.t, 0.045, 0, 0.25, dt); }
      else { F.pitch *= Math.exp(-dt * 14); const off = Math.hypot(F.p.x - to.x, F.p.z - to.z); if (off > 0.32) { lift(F); F.long = 0.2; busy = true; } else if (!busy && (off > 0.05 || Math.abs(turn(F.yaw - yaw)) > 0.4 || Math.abs(F.p.y - to.y) > 0.02)) { lift(F); F.long = 0.26; busy = true; } }
    }
  }

  // seat: { x, y, z, facing, h, pose, share } while sitting or lying; share runs 0..1 and back.
  function settle(b, seat) {
    if (!st.seated) { st.seated = true; st.moving = false; for (const [s] of SIDES) { const F = feet[s]; F.air = false; F.keep = home(s, seat.from.x, seat.from.z, seat.from.facing); F.keep.y = floor(F.keep.x, F.keep.z, seat.from.y, seat.from.facing); F.start = F.p.clone(); F.startYaw = F.yaw; } }
    const low = seat.h < 0.35 && seat.pose === 'sit', kneel = seat.pose === 'kneel', c = Math.cos(seat.facing), s0 = Math.sin(seat.facing), k = seat.share;
    for (const [s] of SIDES) {
      if (kneel) {                                             // the ball of the foot stays, the heel comes up and goes over: the shin lies down behind the knee
        const F = feet[s], o = F.k * 0.048, b0 = -0.045 - ball * 2; F.p.lerpVectors(st.rising ? F.keep : F.start, V(seat.x + c * o + s0 * b0, seat.y, seat.z - s0 * o + c * b0), smooth(k, 0, 0.4)); F.yaw = seat.facing; F.pitch = 2.95 * smooth(k, 0.12, 0.95); continue;
      }
      const F = feet[s], lie = seat.pose === 'lie', out = F.k * (low ? -0.1 : lie ? 0.1 : M.seatOut), front = low ? 0.27 : lie ? 1.46 : seat.along ? (F.k > 0 ? 0.8 : 0.42) : legs.L.u.length() + M.reachOut, to = V(seat.x + c * out + s0 * front, 0, seat.z - s0 * out + c * front);
      to.y = low ? seat.y + (F.k > 0 ? 0.11 : 0.06) : lie || seat.along ? seat.y + seat.h + 0.03 : Math.max(seat.y, seat.y + seat.h + 0.06 - legs.L.l.length() - ankleH - 0.02);
      const t = clamp((k - (F.k > 0 ? 0.05 : 0.35)) / 0.6, 0, 1), e = smooth(t); F.p.lerpVectors(st.rising ? F.keep : F.start, to, e); F.p.y += M.step * Math.sin(Math.PI * t) + (lie ? 0.35 * Math.sin(Math.PI * t) : 0);
      F.yaw = (st.rising ? seat.from.facing : F.startYaw) + turn(seat.facing + F.k * (low ? -0.9 : M.toesOut) - (st.rising ? seat.from.facing : F.startYaw)) * e; F.pitch = lie ? mix(0, -1.25, smooth(k, 0.4, 1)) : seat.along && F.k > 0 ? -1.2 * smooth(k, 0.4, 1) : 0;
    }
  }

  // b: { x, y, z, facing } of the body on the floor. Returns nothing; the bones and the group are set.
  function update(dt, b, seat = null, calm = 1) {
    st.time += dt; const jump = Math.hypot(b.x - st.x, b.z - st.z) > 0.9 || Math.abs(b.y - st.y) > 1;
    if (st.fresh || jump && !seat) stand(b);
    const ease = r => 1 - Math.exp(-dt * r), px = st.x, pz = st.z;
    if (dt > 0) { const vx = (b.x - px) / dt, vz = (b.z - pz) / dt; st.vx += (vx - st.vx) * ease(18); st.vz += (vz - st.vz) * ease(18); st.turnV += (turn(b.facing - st.facing) / dt - st.turnV) * ease(8); }
    const climbed = b.y - st.y, was = st.y; st.y = Math.abs(climbed) > 1 ? b.y : st.y + climbed * ease(14); st.x = b.x; st.z = b.z; st.facing = b.facing; st.v = Math.hypot(st.vx, st.vz);
    st.up += ((st.v > 0.2 && dt > 0 ? clamp((st.y - was) / dt / st.v, -1, 1) : 0) - st.up) * ease(10);
    st.run += (smooth(st.v, 2.7, 4.2) - st.run) * ease(8); st.amp += ((st.v > 0.15 && !seat ? clamp(st.v / 1.4, 0.3, 1) : 0) - st.amp) * ease(9);
    if (seat) { if (seat.up && !st.rising) st.rising = true; settle(b, seat); } else { st.seated = st.rising = false; if (st.v > 0.18) walk(dt, b); else idle(dt, b); }

    // At rest the weight goes over to one leg, for an uneven few seconds at a time: hips first, then the chest, then the head.
    if (M.rest) {
      if ((st.hold = (st.hold ?? 5) - dt) < 0) { st.hold = 4 + Math.random() * 4.5; st.lean = -Math.sign(st.lean ?? 1) * (0.55 + Math.random() * 0.45); }
      const on = (st.lean ??= 0.8) * M.rest * (seat ? 0 : 1 - st.amp) * Math.min(1, calm * 2), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; st.w ??= [[0, 0], [0, 0], [0, 0]];
      for (let i = 0; i < n; i++) st.w.forEach((a, q) => { a[1] += (((q ? st.w[q - 1][0] : on) - a[0]) * [14, 26, 26][q] - a[1] * [7.2, 9.5, 9.5][q]) * h; a[0] += a[1] * h; });
    }
    const [wh, wc, wd] = M.rest ? st.w.map(a => a[0]) : [0, 0, 0];

    // Hips: as high as the planted legs allow, or on the seat.
    const w = st.phase * Math.PI * 2, k = seat ? smooth(seat.share) : 0, lie = seat?.pose === 'lie' ? smooth(seat.share, 0.4, 1) : 0, low = seat && seat.h < 0.35 && seat.pose === 'sit' ? k : 0, breath = Math.sin(st.time * M.pace) * calm;
    group.position.set(b.x, st.y, b.z); group.rotation.set(0, b.facing, 0);
    const c = Math.cos(b.facing), sn = Math.sin(b.facing), local = p => { const x = p.x - b.x, z = p.z - b.z; return V(x * c - z * sn, p.y - st.y, x * sn + z * c); };
    const ankles = {}; for (const [s] of SIDES) {    // where the ankle is once the foot rolls on its heel or its ball
      const F = feet[s], a = F.pitch, y = turn(F.yaw - b.facing), pivot = a > 0 ? ball : -HEEL, roll = pivot * (1 - Math.cos(a)) + ankleH * Math.sin(a); let dz = roll;
      const h = a > 0 ? ankleH * Math.cos(a) + ball * Math.sin(a) : ankleH * Math.cos(a) + HEEL * Math.sin(-a), p = local(F.p), f = lie ? 0 : 1; if (seat?.along && a < 0) dz *= 1 - k; p.x += Math.sin(y) * dz * f; p.z += Math.cos(y) * dz * f; if (seat?.pose === 'kneel') p.y += Math.max(h, 0.048); else p.y += lie || seat?.along && a < 0 ? mix(h, 0.08, Math.max(lie, k)) : h; ankles[s] = { p, y, a };
    }
    let high = hipH - M.crouch - 0.035 * st.run * st.amp;
    const cap = (p, j) => { const hx = p.x - (M.rest ? (st.w[0][0] * 0.020) : 0) - j * legTop.x, hz = p.z - legTop.z, r = reach * 0.996; return p.y + Math.sqrt(Math.max(0.05, r * r - hx * hx - hz * hz)) - legTop.y; };
    for (const [s, j] of SIDES) if (!feet[s].air && !seat) high = Math.min(high, cap(ankles[s].p, j));
    for (const [s, j] of SIDES) { const F = feet[s]; if (F.air && F.sure && !seat && F.to.y < st.y - 0.05) { const at = local(F.to); at.y += ankleH; high = Math.min(high, mix(high, cap(at, j), smooth(F.s, 0.5, 1))); } }      // he sinks towards the next stair before he reaches it
    const flight = st.run * st.amp * 0.035 * Math.cos(w * 2 + 1.1), want = high - hipH; const hip = want < st.hip ? mix(st.hip, want, ease(30)) : mix(st.hip, want, ease(20)); st.hip += clamp(hip - st.hip, -2.2 * dt, 2.2 * dt); st.hip = Math.max(st.hip, -0.4);
    const pel = bones.hips.position, sit = seat ? { y: seat.y - st.y + seat.h + (seat.pose === 'kneel' ? M.kneel : mix(M.seatThick, M.backThick, lie)) + 0.03 * low, z: seat.pose === 'lie' ? 0.7 * k : 0.02 } : null;
    pel.set(-Math.sin(w) * 0.022 * st.amp * (1 - st.run), hipH + st.hip + flight, at.hips.z + 0.02 * st.run);
    if (!seat || k < 1) pel.x += Math.sin(st.time * 0.47) * 0.006 * calm * (1 - st.amp);
    if (seat) pel.set(pel.x * (1 - k), mix(pel.y, sit.y, smooth(seat.share, 0.1, 0.95)), mix(pel.z, sit.z, k));
    if (seat?.pose === 'kneel') for (const [s, j] of SIDES) { const p = ankles[s].p, r = reach * mix(0.996, 0.975, smooth(k, 0, 0.12)), hx = p.x - pel.x - j * legTop.x, hz = p.z - pel.z - legTop.z; pel.y = Math.min(pel.y, p.y + Math.sqrt(Math.max(0.05, r * r - hx * hx - hz * hz)) - legTop.y); }      // no leg is pulled straight on the way down

    pel.x += wh * 0.020; pel.y -= Math.abs(wh) * 0.003;

    // Spine and head.
    const R = (n, x, y = 0, z = 0) => bones[n].rotation.set(x * D, y * D, z * D), stride = -Math.cos(w) * st.amp, lean = st.amp * mix(3, 11, st.run) + clamp(st.up, 0, 1) * 9 * st.amp, bank = clamp(st.turnV * st.v * 0.9, -7, 7), swayN = Math.sin(st.time * 0.47) * calm * (1 - st.amp);
    const down = seat ? Math.sin(Math.PI * clamp(seat.share, 0, 1)) * (1 - lie) * (seat.pose === 'lie' ? 0.4 : 1) : 0;     // he leans forward on the way down and up
    bones.hips.rotation.set((lean * 0.35 - 6 * k * (1 - lie) + 22 * down) * D - lie * Math.PI / 2 * 0.97, stride * mix(7, 11, st.run) * D, (Math.sin(w) * 2.2 * st.amp - bank * 0.5) * D);
    R('spine', lean * 0.35 + 5 * k * (1 - lie) + 9 * down + low * 6, -stride * 5, -Math.sin(w) * 1.4 * st.amp - bank * 0.2 + swayN * 0.6); R('chest', lean * 0.3 + 2.5 * k * (1 - lie) + breath * 0.55 + lie * 4, -stride * mix(7, 12, st.run), -bank * 0.2 - swayN * 0.5);
    R('neck', -lean * 0.4 + lie * 7 - 1 * k - down * 8, stride * 2.5, bank * 0.2); R('head', -lean * 0.55 + Math.sin(st.time * 0.61) * 0.9 * calm + lie * 9 - down * 8 + 1.5, stride * 2.5 + Math.sin(st.time * 0.31) * 3.5 * calm * (1 - st.amp) + clamp(st.turnV * 5, -16, 16), bank * 0.3 + swayN * 0.8);

    if (wh || wc) { bones.hips.rotation.z += 2.6 * wh * D; bones.hips.rotation.y -= 2 * wh * D; bones.spine.rotation.z -= 2.4 * wc * D; bones.chest.rotation.z -= 1.9 * wc * D; bones.chest.rotation.y += 2.4 * wc * D; bones.neck.rotation.z += 0.6 * wd * D; bones.head.rotation.z += 1.4 * wd * D; }

    // Legs.
    bones.hips.updateMatrix(); const inv = bones.hips.matrix.clone().invert(), hipQ = bones.hips.quaternion.clone().invert();
    for (const [s, j] of SIDES) {
      const { p, y, a } = ankles[s], fold = low * smooth(seat?.share ?? 0, 0.3, 1), bend = V(Math.sin(y * 0.5) + j * (0.05 + 1.5 * fold + (seat?.pose === 'kneel' ? 0 : M.kneeOut) * k), 0.25 * k + 0.9 * lie + 0.12 * fold, Math.cos(y * 0.5) * (1 - lie * 0.8) * (1 - fold * 0.6)).normalize();
      solve(bones['upperLeg' + s], bones['lowerLeg' + s], legs[s], p.applyMatrix4(inv), V(0, 0, 1), bend.applyQuaternion(hipQ));
      qa.setFromAxisAngle(V(0, 1, 0), y).multiply(qb.setFromAxisAngle(X, a)); if (fold) qa.multiply(qb.setFromAxisAngle(V(0, 0, 1), -j * 0.75 * fold));      // the foot's own direction
      qc.copy(bones.hips.quaternion).multiply(bones['upperLeg' + s].quaternion).multiply(bones['lowerLeg' + s].quaternion); bones['foot' + s].quaternion.copy(qc.invert()).multiply(qa);
      bones['toe' + s].rotation.x = feet[s].air || seat ? 0 : -Math.max(0, a);
    }

    // Arms swing against the legs, and rest on the lap or the belly.
    bones.spine.updateMatrix(); bones.chest.updateMatrix(); const toChest = bones.hips.matrix.clone().multiply(bones.spine.matrix).multiply(bones.chest.matrix).invert(), chestQ = new THREE.Quaternion().setFromRotationMatrix(toChest);
    for (const [s, j] of SIDES) {
      const f = Math.cos(w) * -j * st.amp * M.swing, sh = bones['shoulder' + s], up = bones['upperArm' + s], lo = bones['lowerArm' + s], hand = bones['hand' + s];
      sh.position.copy(at['shoulder' + s]).sub(at.chest); sh.position.y += breath * M.lift; sh.rotation.set(0, f * -4 * D * j, 0);
      up.rotation.set((f * -mix(20, 38, st.run) + 14 * st.run * st.amp + 2) * D, 0, j * (M.hang + breath * 0.5 + 3 * st.run * st.amp) * D);
      lo.rotation.set(-(7 + j * 3 * wc + st.amp * mix(9 + 9 * Math.max(0, f), 72 + 12 * f, st.run)) * D, 0, -j * 5 * st.run * D); hand.rotation.set(-4 * D, 0, 0, 'XYZ');
      if (k > 0) {
        const o = [up, lo, hand].map(b => b.quaternion.clone()), kn = smooth(k, 0.3, 1), lap = lie ? V(j * mix(0.2, 0.075, lie), pel.y + 0.15, pel.z - 0.15) : V(j * M.lapOut, pel.y + mix(seat?.pose === 'kneel' ? M.kneelUp ?? M.lapUp : M.lapUp, 0.12, low) + j * M.lapOver, pel.z + mix(M.lapAhead, 0.2, low)), elbow = lie ? V(j * 1, -0.35, 0.35) : V(j * 0.75, -0.2, -0.7);
        sh.updateMatrix(); const target = lap.applyMatrix4(toChest).applyMatrix4(sh.matrix.clone().invert()), bend = elbow.normalize().applyQuaternion(chestQ);
        solve(up, lo, arms[s], target, V(0, 0, -1), bend); hand.rotation.set(lie ? -10 * D : M.handSit * D, lie ? 0 : -j * M.palm * D, lie ? 0 : j * (M.handOut - j * M.handOver) * D, 'ZXY');
        [up, lo, hand].forEach((b, i) => { b.quaternion.copy(o[i].slerp(b.quaternion, kn)); });
      }
    }
    st.k = k; st.lie = lie;
  }
  return { update, stand, feet, state: st, onStep: f => { st.onStep = f; } };
}
