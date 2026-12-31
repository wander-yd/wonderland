// 伸手去用東西：轉過去、靠近一點、伸手，碰到的那一刻才發生。
// The hand goes first: whoever uses something turns to it, comes as close as an arm needs, reaches out, and it happens at the touch.
// It never makes anybody wait: walking off, or using the next thing, does at once what was still to come. Who has no arms does it at once too.
//
//   const touch = createTouch();
//   touch.go(who, [[x, y, z], ...], k => { ... }, { act, holds, stay, deep, grip, palm, two, side, stand, walk })    one point after the other; the function is called at each touch. act: another gesture than `reach`. holds(k): what is in the hand on the way there. stay: how many seconds it stays at the last point, which may move meanwhile. deep: how many arms below the shoulder one goes down on one's heels. grip: how far the fingers close on it, 0 to 1, for something small that is taken along. palm(): 'up' or 'down', where the palm looks meanwhile; 'mouth': the hand comes from in front, its fingers towards the face; 'in': the thumb up, as round a stick held low; 'pinch': the fingertips up and forward, as with a dart
//       walk: from how far one goes there first, in metres, when that is more than FAR.
//       round(): what the fingers close round meanwhile, { shape, at } as `holds` in src/life/acts.js, for something that is really in the hand
//       two(): what the other hand does meanwhile, { at, grip, palm }, or nothing. side: which hand is the first, 'L' or 'R'. stand(): where one turns to and how far from it one stands, { at, far, on, eyes }, when that is not the first hand's own point. on: [x, z], the very place to stand on, also backwards. eyes: what one looks at
//   touch.step(dt)
//
// The movement itself is the gesture `reach` of src/life/acts.js, so a better one can take its place there.
import * as THREE from 'three';
import { turn, clamp } from '../maths.js';

// 可以改：TOUCH 是伸手到碰到要幾秒，NEXT 是碰第二樣再要幾秒，STAY 是碰到後手停多久。
const TOUCH = 0.42, NEXT = 0.34, STAY = 0.16;
// 可以改：離東西多遠（公尺）以內才伸手，更遠的直接發生。CLOSER 是靠近時每秒走幾公尺。
const FAR = 1.4, CLOSER = 1.3;
// 可以改：LEAN 是東西在桌子中間、走不近時，每秒彎低多少度去夠它，MOST 是最多彎多少度，LOWER 是站定了做事（例如撞球）、或拿着東西放到遠處時最多彎多少度，UPPER 是東西比肩膀高時最多彎多少度（再彎頭就鑽到手臂下面了）。
const LEAN = 75, MOST = 48, LOWER = 62, UPPER = 34;
// 可以改：要先走過去的，走到還差 GO 公尺時手才抬起來。
const GO = 0.4, SETS = 3.2;                                                     // SETS: how much faster one gets each second, setting off
const LATE = 1.2, PALM = 0.34, HELD = 0.2;                                       // LATE: seconds after which it happens even when the hand is not quite there. PALM: from the wrist to the fingertips, in arms.

export function createTouch() {
  const going = new Map(), shoulder = new THREE.Vector3();
  // The shoulder on that side and the length of the arm, as the figure stands now.
  function measure(motion, side) { const { bones, at, group } = motion.rig; group.updateWorldMatrix(true, true); bones['upperArm' + side].getWorldPosition(shoulder); return (at['lowerArm' + side].distanceTo(at['upperArm' + side]) + at['hand' + side].distanceTo(at['lowerArm' + side])) * group.scale.x; }
  function aim(g) {
    const [x, y, z] = g.points[g.k], { body, rest } = g.who, across = (x - body.x) * Math.cos(body.facing) - (z - body.z) * Math.sin(body.facing);
    const held = g.acts.link; if (held?.R || held?.L) g.side = held.R ? 'L' : 'R'; else if (!g.side) g.side = rest.seat && across > 0.05 ? 'L' : 'R'; const arm = measure(g.motion, g.side), low = shoulder.y - y;
    g.arm = arm; g.low = low; g.want = Math.sqrt(Math.max(0.09, (arm * 1.22) ** 2 - Math.min(Math.abs(low), arm) ** 2)); g.t = 0;      // want: how far away one may stand
    g.bend = clamp((low - arm * 0.75) * 62, 0, 40); g.look = clamp((body.y + 1.35 - y) * 24, low < 0 ? -34 : -14, 26);
    if (low > arm * g.deep && !rest.seat && body.moves?.stance === 'stand' && !g.down) { g.down = body.moves.take('crouch'); if (low < arm * 1.95) g.bend = 8; }      // on one's heels the hand is there already, and the head stays clear of what is above
  }
  function place(g, p = g.points[g.k], side = g.side, grip = g.grip, f = grip && facing(g)) {
    measure(g.motion, side); const wrist = new THREE.Vector3(...p);
    if (f) return wrist.addScaledVector(f.along, -g.arm * HELD * (f.tips ? 1.35 : 0.9)).addScaledVector(new THREE.Vector3(...f.face), f.face[1] > 0 ? 0.01 : f.tips ? -0.045 : -0.032);      // what is held lies in the palm
    wrist.sub(shoulder); const d = wrist.length() || 1; return wrist.multiplyScalar(Math.max(0.12, d - g.arm * (grip ? HELD : PALM)) / d).add(shoulder);
  }
  const other = g => g.side === 'R' ? 'L' : 'R';
  // The other hand, unless somebody holds it.
  function second(g) { const o = g.did && !g.acts.link && g.two(); if (!o) return null; const f = facing(g, o.palm, o.at, other(g)); return { to: place(g, o.at, other(g), o.grip ?? 0, f), grip: o.grip ?? 0, ...f }; }
  const FACES = { up: [0, 1, 0], down: [0, -1, 0], mouth: [0, 0.8, 0], in: [1, 0, 0], pinch: [0, -0.55, 0] }, along = new THREE.Vector3();
  function facing(g, now = g.palm(), p = g.points[g.k], side = g.side) {
    const f = FACES[now]; if (!f) return null;
    if (now === 'in') { const a = g.who.body.facing, s = side === 'R' ? 1 : -1; return { face: [Math.cos(a) * s, 0, -Math.sin(a) * s], along: new THREE.Vector3(Math.sin(a) * 0.45, -0.8, Math.cos(a) * 0.45).normalize() }; }
    if (now === 'pinch') { const a = g.who.body.facing, x = Math.sin(a), z = Math.cos(a); return { tips: true, face: [x * 0.83, -0.55, z * 0.83], along: new THREE.Vector3(x * 0.55, 0.83, z * 0.55) }; }
    if (now === 'mouth') { const a = g.who.body.facing, s = side === 'R' ? 1 : -1; return { face: f, along: new THREE.Vector3(-Math.sin(a) * 0.6 + Math.cos(a) * 0.7 * s, 0.35, -Math.cos(a) * 0.6 - Math.sin(a) * 0.7 * s).normalize() }; }
    along.set(p[0] - g.who.body.x, 0, p[2] - g.who.body.z).normalize(); return { face: f, along: along.clone() };
  }
  const from = (g, side, p) => { measure(g.motion, side); return Math.hypot(shoulder.x - p[0], shoulder.y - p[1], shoulder.z - p[2]); }, gap = g => from(g, g.side, g.points[g.k]);
  const wrist = new THREE.Vector3(), reached = g => { const p = g.points[g.k], hand = g.motion.rig.bones['hand' + g.side]; if (!hand) return 0; hand.getWorldPosition(wrist); return Math.hypot(wrist.x - p[0], wrist.y - p[1], wrist.z - p[2]); };
  function end(g) { going.delete(g.who.id); g.who.body.led = null; if (g.acts.name === g.act) g.acts.stop(); if (g.down && g.who.body.moves.stance === 'crouch') g.who.body.moves.take('stand'); }
  function finish(g) { end(g); for (; g.k < g.points.length; g.k++) if (!g.did) g.at(g.k); else g.did = false; }
  return {
    get busy() { return going.size > 0; }, of: id => going.has(id),
    go(who, points, at, { act = 'reach', holds = () => null, stay = STAY, deep = 1.95, grip = 0, palm = () => null, round = () => null, two = () => null, side = null, stand = () => null, walk = 0 } = {}) {
      const was = going.get(who.id); if (was) finish(was);
      const acts = who.acts?.(), { body } = who, reach = points.length && points.every(([x, , z]) => Math.hypot(x - body.x, z - body.z) < Math.max(FAR, walk)) && points.every(p => p[1] - body.y < 2.1);
      if (!acts?.motion || !reach || acts.link?.R && acts.link?.L) { for (let k = 0; k < Math.max(1, points.length); k++) at(k); return; }
      const g = { who, points, at, acts, motion: acts.motion, k: 0, t: 0, lean: 0, did: false, side: holds(points.length - 1) ? 'R' : side, down: false, act, stay, deep, grip, palm, round, two, stand }; aim(g); going.set(who.id, g);
      const play = () => acts.play(act, { with: () => ({ side: g.side, to: place(g), bend: Math.min(LOWER, g.bend + g.lean), look: g.look, grip: g.did ? g.grip : 0, round: g.round(), ...facing(g), two: second(g), holds: holds(g.k + (g.did ? 1 : 0)) && (!g.did || g.k + 1 < points.length) ? holds(points.length - 1) : null }) });
      const s = stand(); if (Math.hypot((s?.on?.[0] ?? points[0][0]) - body.x, (s?.on?.[1] ?? points[0][2]) - body.z) - (s?.on ? 0 : s?.far ?? g.want) > GO && (s?.on || walk > FAR)) g.wait = play; else play();
    },
    step(dt) {
      for (const g of going.values()) {
        const { body, rest } = g.who, s = g.stand(), [x, , z] = s?.at ?? g.points[g.k], want = s?.far ?? g.want, dx = x - body.x, dz = z - body.z, d = Math.hypot(dx, dz); g.t += dt;
        if (!g.wait && g.acts.name !== g.act || Math.hypot(body.wx ?? 0, body.wz ?? 0) > 0.5) { finish(g); continue; }
        let onWay = false, stuck = !!rest.seat;                                       // sitting, or something stands between: what is too far away for the arm is reached by bending over to it
        if (!rest.seat && d > 0.05) {
          body.facing += turn(Math.atan2(dx, dz) - body.facing) * (1 - Math.exp(-dt * 12));
          const [px, pz] = s?.on ? [s.on[0] - body.x, s.on[1] - body.z] : [dx, dz], e = Math.hypot(px, pz) || 1; onWay = !!s?.on && Math.hypot(px, pz) > 0.12; const left = s?.on ? e : d - want, soft = s || g.wait; g.v = soft ? Math.min(CLOSER, (g.v || 0.15) + SETS * dt, Math.sqrt(Math.max(0, 5 * left)) + 0.08) : CLOSER; const v = Math.min(g.v * dt, left); body.led = left > 0.01 ? [px / e * v / dt, pz / e * v / dt] : null; if (left < 0.01) g.v = 0; if (v > (soft ? 1e-4 : 1e-3) && !body.flight) for (const [a, b] of [[px / e * v, 0], [0, pz / e * v]]) if (!body.blocked(body.x + a, body.z + b, body.y)) { body.x += a; body.z += b; } else if (Math.hypot(a, b) > v * 0.3) stuck = true;
          if (g.wait) { const left = s?.on ? Math.hypot(s.on[0] - body.x, s.on[1] - body.z) : d - want; if (left > GO * 0.7 && !(stuck && g.t > LATE) && g.t < 2.4) continue; }
        }
        if (g.wait) { g.wait(); g.wait = null; g.t = 0; }
        const pair = s && !g.acts.link && g.two(), far = Math.max(gap(g), pair ? from(g, other(g), pair.at) : 0); if (s) stuck = !onWay;      // two hands on it: bend as far as the further one needs
        const long1 = pair ? 1.12 : 1.22; if (stuck && far > g.arm * long1) g.lean = Math.min((s ? LOWER : g.low < 0 ? UPPER : g.grip ? LOWER : MOST) - g.bend, g.lean + LEAN * dt); else if (g.lean > 0 && far < g.arm * (pair ? 1.02 : 1.05)) g.lean = Math.max(0, g.lean - LEAN * 0.5 * dt);
        // what the hand follows goes up from the floor, or down to it: they get up, or go down on their heels
        if (s && !rest.seat && body.moves) { const high = g.points[g.k][1] - body.y, rises = (high - (g.high ?? high)) / (dt || 1) > 0.15; g.high = high; if (g.down && g.did && (high > 0.8 || rises && high > 0.36)) { body.moves.take('stand'); g.down = false; } else if (!g.down && high < 0.7 && !rises && body.moves.stance === 'stand') { g.down = body.moves.take('crouch'); g.lean = 0; g.bend = 8; } }
        if (s?.eyes) { const [ex, ey, ez] = s.eyes, down = Math.atan2(body.y + 1.42 * (g.motion.size ?? 1) - ey, Math.hypot(ex - body.x, ez - body.z)) * 57.3 - (g.bend + g.lean) * 0.9; g.look += (clamp(down, -38, 26) - g.look) * (1 - Math.exp(-dt * 6)); }
        const long = g.k ? NEXT : TOUCH;
        const near = s ? 0 : reached(g); g.still = near && g.t > 0.1 && (g.near ?? 9) - near < 0.15 * dt ? (g.still ?? 0) + dt : 0; g.near = near;      // the hand has come as close as it gets
        if (!g.did && g.t >= long && (g.still > 0.08 || rest.seat || d < g.want + 0.04 && !stuck || far < g.arm * (s && !onWay ? 1.24 : g.grip ? 1.14 : 1.26) || g.t > (onWay ? 2.4 : LATE))) { g.did = true; g.done = g.t; g.at(g.k); }
        if (g.did && g.t > g.done + (g.k + 1 < g.points.length ? STAY : g.stay)) { if (g.k + 1 < g.points.length) { g.k++; g.did = false; aim(g); } else end(g); }
      }
    },
  };
}
