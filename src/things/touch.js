// 伸手去用東西：轉過去、靠近一點、伸手，碰到的那一刻才發生。
// The hand goes first: whoever uses something turns to it, comes as close as an arm needs, reaches out, and it happens at the touch.
// It never makes anybody wait: walking off, or using the next thing, does at once what was still to come. Who has no arms does it at once too.
//
//   const touch = createTouch();
//   touch.go(who, [[x, y, z], ...], k => { ... }, { act, holds, stay, deep, grip, palm })    one point after the other; the function is called at each touch. act: another gesture than `reach`. holds(k): what is in the hand on the way there. stay: how many seconds it stays at the last point, which may move meanwhile. deep: how many arms below the shoulder one goes down on one's heels. grip: how far the fingers close on it, 0 to 1, for something small that is taken along. palm(): 'up' or 'down', where the palm looks meanwhile; 'mouth': the hand comes from in front, its fingers towards the face
//   touch.step(dt)
//
// The movement itself is the gesture `reach` of src/life/acts.js, so a better one can take its place there.
import * as THREE from 'three';
import { turn, clamp } from '../maths.js';

// 可以改：TOUCH 是伸手到碰到要幾秒，NEXT 是碰第二樣再要幾秒，STAY 是碰到後手停多久。
const TOUCH = 0.42, NEXT = 0.34, STAY = 0.16;
// 可以改：離東西多遠（公尺）以內才伸手，更遠的直接發生。CLOSER 是靠近時每秒走幾公尺。
const FAR = 1.4, CLOSER = 1.3;
// 可以改：LEAN 是東西在桌子中間、走不近時，每秒彎低多少度去夠它，MOST 是最多彎多少度。
const LEAN = 75, MOST = 48;
const LATE = 1.2, PALM = 0.34, HELD = 0.2;                                       // LATE: seconds after which it happens even when the hand is not quite there. PALM: from the wrist to the fingertips, in arms.

export function createTouch() {
  const going = new Map(), shoulder = new THREE.Vector3(), wrist = new THREE.Vector3();
  // The shoulder on that side and the length of the arm, as the figure stands now.
  function measure(motion, side) { const { bones, at, group } = motion.rig; group.updateWorldMatrix(true, true); bones['upperArm' + side].getWorldPosition(shoulder); return (at['lowerArm' + side].distanceTo(at['upperArm' + side]) + at['hand' + side].distanceTo(at['lowerArm' + side])) * group.scale.x; }
  function aim(g) {
    const [x, y, z] = g.points[g.k], { body, rest } = g.who, across = (x - body.x) * Math.cos(body.facing) - (z - body.z) * Math.sin(body.facing);
    const held = g.acts.link; if (held?.R || held?.L) g.side = held.R ? 'L' : 'R'; else if (!g.side) g.side = rest.seat && across > 0.05 ? 'L' : 'R'; const arm = measure(g.motion, g.side), low = shoulder.y - y;
    g.arm = arm; g.want = Math.sqrt(Math.max(0.09, (arm * 1.22) ** 2 - Math.min(Math.abs(low), arm) ** 2)); g.t = 0;      // want: how far away one may stand
    g.bend = clamp((low - arm * 0.75) * 62, 0, 40); g.look = clamp((body.y + 1.35 - y) * 24, -14, 26);
    if (low > arm * g.deep && !rest.seat && body.moves?.stance === 'stand' && !g.down) { g.down = body.moves.take('crouch'); if (low < arm * 1.95) g.bend = 8; }      // on one's heels the hand is there already, and the head stays clear of what is above
  }
  function place(g) {
    const p = g.points[g.k]; measure(g.motion, g.side); const f = g.grip && facing(g);
    if (f) { wrist.set(...p).addScaledVector(f.along, -g.arm * HELD * 0.9).addScaledVector(new THREE.Vector3(...f.face), f.face[1] > 0 ? 0.01 : -0.032); return wrist; }      // what is held lies in the palm
    wrist.set(...p).sub(shoulder); const d = wrist.length() || 1; return wrist.multiplyScalar(Math.max(0.12, d - g.arm * (g.grip ? HELD : PALM)) / d).add(shoulder);
  }
  const FACES = { up: [0, 1, 0], down: [0, -1, 0], mouth: [0, 0.8, 0] }, along = new THREE.Vector3();
  function facing(g) {
    const now = g.palm(), f = FACES[now]; if (!f) return null;
    if (now === 'mouth') { const a = g.who.body.facing, s = g.side === 'R' ? 1 : -1; return { face: f, along: new THREE.Vector3(-Math.sin(a) * 0.6 + Math.cos(a) * 0.7 * s, 0.35, -Math.cos(a) * 0.6 - Math.sin(a) * 0.7 * s).normalize() }; }
    along.set(g.points[g.k][0] - g.who.body.x, 0, g.points[g.k][2] - g.who.body.z).normalize(); return { face: f, along: along.clone() };
  }
  const gap = g => { measure(g.motion, g.side); return Math.hypot(shoulder.x - g.points[g.k][0], shoulder.y - g.points[g.k][1], shoulder.z - g.points[g.k][2]); };
  function end(g) { going.delete(g.who.id); if (g.acts.name === g.act) g.acts.stop(); if (g.down && g.who.body.moves.stance === 'crouch') g.who.body.moves.take('stand'); }
  function finish(g) { end(g); for (; g.k < g.points.length; g.k++) if (!g.did) g.at(g.k); else g.did = false; }
  return {
    get busy() { return going.size > 0; }, of: id => going.has(id),
    go(who, points, at, { act = 'reach', holds = () => null, stay = STAY, deep = 1.95, grip = 0, palm = () => null } = {}) {
      const was = going.get(who.id); if (was) finish(was);
      const acts = who.acts?.(), { body } = who, reach = points.length && points.every(([x, , z]) => Math.hypot(x - body.x, z - body.z) < FAR) && points.every(p => p[1] - body.y < 2.1);
      if (!acts?.motion || !reach || acts.link?.R && acts.link?.L) { for (let k = 0; k < Math.max(1, points.length); k++) at(k); return; }
      const g = { who, points, at, acts, motion: acts.motion, k: 0, t: 0, lean: 0, did: false, side: holds(points.length - 1) ? 'R' : null, down: false, act, stay, deep, grip, palm }; aim(g); going.set(who.id, g);
      acts.play(act, { with: () => ({ side: g.side, to: place(g), bend: Math.min(MOST, g.bend + g.lean), look: g.look, grip: g.did ? g.grip : 0, ...facing(g), holds: holds(g.k + (g.did ? 1 : 0)) && (!g.did || g.k + 1 < points.length) ? holds(points.length - 1) : null }) });
    },
    step(dt) {
      for (const g of going.values()) {
        const { body, rest } = g.who, [x, , z] = g.points[g.k], dx = x - body.x, dz = z - body.z, d = Math.hypot(dx, dz); g.t += dt;
        if (g.acts.name !== g.act || Math.hypot(body.wx ?? 0, body.wz ?? 0) > 0.5) { finish(g); continue; }
        let stuck = !!rest.seat;                                       // sitting, or something stands between: what is too far away for the arm is reached by bending over to it
        if (!rest.seat && d > 0.05) {
          body.facing += turn(Math.atan2(dx, dz) - body.facing) * (1 - Math.exp(-dt * 12));
          const v = Math.min(CLOSER * dt, d - g.want); if (v > 0 && !body.flight) for (const [a, b] of [[dx / d * v, 0], [0, dz / d * v]]) if (!body.blocked(body.x + a, body.z + b, body.y)) { body.x += a; body.z += b; } else if (Math.hypot(a, b) > v * 0.3) stuck = true;
        }
        const far = gap(g); if (stuck && far > g.arm * 1.22) g.lean = Math.min(MOST - g.bend, g.lean + LEAN * dt); else if (g.lean > 0 && far < g.arm * 1.05) g.lean = Math.max(0, g.lean - LEAN * 0.5 * dt);
        const long = g.k ? NEXT : TOUCH;
        if (!g.did && g.t >= long && (rest.seat || d < g.want + 0.04 && !stuck || far < g.arm * (g.grip ? 1.14 : 1.26) || g.t > LATE)) { g.did = true; g.done = g.t; g.at(g.k); }
        if (g.did && g.t > g.done + (g.k + 1 < g.points.length ? STAY : g.stay)) { if (g.k + 1 < g.points.length) { g.k++; g.did = false; aim(g); } else end(g); }
      }
    },
  };
}
