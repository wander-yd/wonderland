// 擼 Lumo：按着他拖動，手就貼着毛走。
// Stroking Lumo: press on him and drag, with the mouse or a finger, and your hand goes over his fur after it.
// The pointer says where the hand wants to be; hide.js finds the way there over his skin, coat.js lays the fur down, petted.js says how he answers, and arm() below puts the palm on him.
// It ends when you walk off, or when nobody has touched him for a while. Nothing is counted, and there is nothing to win.
//
//   const stroke = createStroke({ player, lens, mine, pet });      mine: () => your figure's motion or null, pet: () => Lumo at home or null
//   stroke.begin(), stroke.end(), stroke.on
//   stroke.over(x, y), stroke.press(x, y) -> whether that is on him, stroke.drag(x, y), stroke.release()      in pixels of the page
//   stroke.lead([x, y, z], pace)      the hand goes to that spot by itself, on him as he was modelled
//   Beginning, waiting for him and the view: petting.js
//   stroke.step(dt)          once a picture, after Lumo has moved and before you do
import * as THREE from 'three';
import { actsOf } from './acts.js';
import { fingersOf } from '../live/fingers.js';
import { createAnswers, spotOf } from '../lumo/petted.js';
import { clamp, mix, smooth, turn, D } from '../maths.js';

// 可以改：手最快每秒走幾公尺（SPEED），手掌一半多寬（PALM），離手腕多遠算手心（MID），手離開他幾秒後放下（REST），幾秒沒摸就結束（LONG）。
const SPEED = 0.45, PALM = 0.036, REST = 0.45, LONG = 7;
// 可以改：手腕最多往上彎幾度（BEND）、往旁邊幾度（SIDE）。AHEAD 是他浮在你前面多遠，DOWN 是他的背比你肩膀低多少。
const BEND = 52, SIDE = 22, AHEAD = 0.42, DOWN = 0.25;
const THUMB = [0.8, 0.56, 0.02, 0.93, 0.36, 0.05, 0.96, 0.24, 0.05];         // along the edge of the hand, not into him
const EACH = 1 / 32;                              // seconds: how often the pointer is looked up on him, and the fur laid down; often enough for a hand
const AROUND = 0.25, FAR = 0.66;                  // how far round him a hand goes (1 would be the side he turns away from you), metres from your shoulder
// 可以改：AIR 是手換到遠一點的地方時，在空中每秒走幾公尺。
const AIR = 1.1;
const FINGER = 0.027, ON = 0.045, HIGH = 0.07;                     // metres: how wide a finger strokes; how far beside him a press still counts; how high the hand comes and goes
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIDES = { L: 1, R: -1 };

export function createStroke({ player, lens, mine, pet, random = Math.random }) {
  let hop = 0, on = false, held = null, to = null, spot = null, side = 'R', idle = 0, since = 0, answers = null, hand = null, lumo = null, speed = 0, facing = 0, lies = false, fresh = true, arc = 0, turns = 0;
  const at = V(), out = V(0, 1, 0), way = V(), raw = V(), n = V(), was = V(), goal = V(), from = V(), ray = V(), step0 = V(), last = V(), gone = V(), state = { at: [0, 0, 0], facing: 0, lean: [0, 0, 0], look: null, eyes: 1, turn: 0, joy: 0, play: 0, purr: 0, flick: false, hand: null };
  const aim = (x, y) => { from.setFromMatrixPosition(lens.matrixWorld); ray.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(lens).sub(from).normalize(); };
  // How high your shoulder is over the floor now, standing, sitting or on your heels.
  let seek = 0, moved = false, laid = 0, found = null, tall = 1.33, owner = null, led = null, pace = SPEED, long0 = LONG; const shoulder = () => tall, measure = () => { const m = mine(); if (m) { m.rig.group.updateMatrixWorld(true); tall = goal.setFromMatrixPosition(m.rig.bones.upperArmL.matrixWorld).y - player.y; full = m.rig.at.upperArmL.y / 1.33; } }; let full = 1;

  const s = {
    get on() { return on; }, get pressed() { return !!held; }, get spot() { return spot && { p: at, n: out }; }, get answers() { return answers; }, get hand() { return hand; }, get side() { return side; }, get tall() { return tall; }, get full() { return full; }, measure,
    over(x, y) { const l = pet(); if (!l) return false; l.hide.move(); aim(x, y); return l.hide.hit(from, ray).off <= ON; },
    // Whether he floats within reach of an arm from where you stand.
    reaches() { const l = pet(); if (!l) return false; const { me } = l.mind, up = me.y - player.y; if (me.down > 0) return false; return Math.hypot(me.x - player.x, me.z - player.z) < 0.95 && up > 0.1 && up < shoulder() + 0.45; },
    // hand0: 'L' or 'R', for one who lies beside you.
    begin(hand0 = null) {
      if (on) return true; lumo = pet(); const m = mine(); if (!lumo || !m) return false; on = true; owner = m; led = found = null; long0 = LONG; measure(); idle = since = hop = arc = 0; spot = to = held = null; answers = createAnswers(random); lies = lumo.mind.me.down > 0; lumo.hide.move();
      // He floats across in front of you, turned to whichever side is closer. The hand on the side of his tail strokes him, so that your arm doesn't lie over his face.
      const { me } = lumo.mind; facing = [1.4, -1.4].map(a => turn(player.facing + a)).sort((a, b) => Math.abs(turn(a - me.facing)) - Math.abs(turn(b - me.facing)))[0]; side = hand0 ?? (turn(facing - player.facing) > 0 ? 'R' : 'L'); where(); lumo.mind.petted = state; return true;
    },
    end() { if (!on) return; on = false; held = null; if (lumo?.mind.petted === state) lumo.mind.petted = null; if (!lies) lumo?.mind.start('hover'); hand?.stop(); hand = null; },
    // from here on x and y are where the pointer is.
    press(x, y) { if (!on) return false; aim(x, y); const h = lumo.hide.hit(from, ray); if (h.off > ON) return false; held = [x, y]; led = null; pace = SPEED; long0 = LONG; fresh = true; if (!spot) spot = lumo.hide.copy(lumo.hide.spot(), h); to = h; reachable(mine()); lumo.hide.near(to, can); if (hand && spot.p.distanceTo(to.p) > 0.09) { hop = at.distanceTo(lumo.hide.at(to, goal, n)) + 0.001; lumo.hide.copy(spot, to); } else if (idle > REST) lumo.hide.copy(spot, to); idle = 0; raw.set(0, 0, 0); return true; },
    drag(x, y) { if (held && !led) held = [x, y]; },
    release() { held = led = null; },
    lead(p, by) { if (!on) return; if (!held) { fresh = true; reachable(mine()); lumo.hide.move(); to = lumo.hide.find(goal.set(...p)); lumo.hide.near(to, can); if (!spot || idle > REST) spot = lumo.hide.copy(lumo.hide.spot(), to); else if (hand && spot.p.distanceTo(to.p) > 0.09) { hop = at.distanceTo(lumo.hide.at(to, goal, n)) + 0.001; lumo.hide.copy(spot, to); } idle = 0; } held = led = p; pace = by; },
    // How many seconds without a hand on him until it is over.
    rest(s) { long0 = s; },
    step(dt) {
      if (!on || !(dt > 0)) return; const l = pet(), m = mine(); if (l !== lumo || m !== owner || player.speed > 0.5 || hand && !hand.done && !hand.leaving && since > 0.1 && !actsOf(m).has(hand)) return s.end(); const { hide, coat, mind, group } = lumo, long = group.scale.y; hide.move(); since += dt;
      if (held) {
        was.copy(ray); if (!led) aim(...held); const quick = led ? Math.min(pace, spot.p.distanceTo(to.p) * 9) : was.distanceTo(ray) * from.distanceTo(at) / dt; if (led) { if (led !== found) to = hide.find(goal.set(...(found = led))); } else if ((seek -= dt) <= 0 || fresh) { seek = EACH; if (fresh || quick > 0.004 || moved) to = hide.hit(from, ray, to); moved = false; } else moved ||= quick > 0.004; reachable(m); if (seek === EACH || led || fresh) hide.near(to, can); if (since < dt * 2 || !hand) hide.near(spot, can); speed += (Math.min(1.5, fresh ? 0 : quick) - speed) * (1 - Math.exp(-dt * 8)); fresh = false; idle = 0;     // how fast the pointer goes, seen at his distance: over an edge of him the place under it jumps, the pointer doesn't
        last.copy(spot.p); const far = to.p.distanceTo(spot.p) * long; hide.slide(spot, to, Math.min(pace, far * 9) * dt / long); step0.copy(spot.p).sub(last);
        // Which way the stroke goes, on him as he was modelled; it is kept while the hand rests.
        raw.lerp(step0.divideScalar(dt), 1 - Math.exp(-dt * 9)); gone.add(step0.multiplyScalar(dt)); if (hand && (laid += dt) >= EACH) { const goes = !hop && raw.length() * long > 0.02 ? gone : null, dt = laid; laid = 0; coat.press(spot, goes, dt, hand.touch); turns ^= 1; for (let i = turns; i < hand.marks.length; i += 2) { const m = hand.marks[i]; if (m.gap < 0.045) coat.press(m, goes, dt, hand.touch * 0.8, FINGER); } gone.set(0, 0, 0); }
      } else { idle += dt; speed *= Math.exp(-dt * 6); if (idle > long0) return s.end(); }
      if (spot) {
        const e = 1 - Math.exp(-dt * 12); hide.palm(spot, PALM, goal, n); if (since === dt || idle > REST || !hand) { at.copy(goal); out.copy(n); } out.lerp(n, hop ? 1 - Math.exp(-dt * 7) : e).normalize();
        // To a place further off the hand goes through the air, in a bow on your side of him.
        if (hop) { const left = at.distanceTo(goal), p = clamp(1 - left / hop), go = Math.min(1, AIR * Math.min(1, 0.3 + 3 * Math.min(p, 1 - p)) * dt / Math.max(left, 1e-3)); at.lerp(goal, go); hop = left < 0.012 ? 0 : Math.max(hop, left); arc = hop ? Math.sin(Math.PI * clamp(left / hop)) * hop * 0.42 : 0; } else { at.lerp(goal, 1 - Math.exp(-dt * 30)); arc = 0; }
        if (raw.length() * long > 0.03) hide.turn(spot, n.copy(raw).normalize(), way);
        state.hand = hand?.round ?? null;
        if (!hand && held) { hand = arm(m, side); actsOf(m).play2(hand); }
      }
      if (hand) { hand.down = !!held && !hop; if (!held && idle > REST) { hand.stop(); if (hand.done) hand = null; } else if (held && hand.leaving) { if (actsOf(m).busy) hand.back(); else hand = null; } }
      Object.assign(state, answers.step(dt, held && spot && hand?.touch > 0.5 ? { at, n: out, spot: spotOf(hide.bone(spot), spot.p, spot.n), speed } : null)); state.facing = facing; where(dt);
    },
    // What you look at while your hand is on him.
    look: V(), get eyes() { return on && spot && hand ? s.look.copy(at) : on && lumo ? s.look.copy(lumo.group.position).setY(lumo.group.position.y + 0.25) : null; },
  };
  const into = p => { const x = p.x - player.x, z = p.z - player.z, sn = Math.sin(player.facing), c = Math.cos(player.facing); return [x * c - z * sn, x * sn + z * c]; };      // to your left, ahead of you
  // What this arm can stroke: the side of him that is turned to you or up, and his chin; around the far side of him no wrist bends. On the floor also no further than the arm is long: he doesn't come under the hand there.
  let far = FAR; const S = V(), reachable = m => { S.setFromMatrixPosition(m.rig.bones['upperArm' + side].matrixWorld); const l = m.arms[side]; far = lies ? l.u.length() + l.l.length() + 0.065 * full : FAR * full; }, can = (p, n) => { const x = p.x - S.x, y = p.y - S.y, z = p.z - S.z, l = Math.hypot(x, y, z); return (x * n.x + y * n.y + z * n.z) / l < AROUND && l < far && n.y > -0.75; };
  // Where he floats: across in front of you, and a little to the side, so that whatever you stroke comes under your hand, higher when your wrist would have to bend far, and closer when your arm is too short. When the hand has gone he comes after it.
  let shift = 0, close = 0, rise = 0, nearer = 0;
  function where(dt = 0) {
    const { me } = lumo.mind, sn = Math.sin(player.facing), c = Math.cos(player.facing); if (spot && held) { const [x, z] = into(at), [X, Z] = into(me); const e = 1 - Math.exp(-dt * 2.5); shift += (clamp(-(x - X) * 0.9 + (side === 'R' ? -0.06 : 0.06), -0.32, 0.32) - shift) * e; close += (clamp(0.4 * full - (z - Z) - AHEAD * full, -0.05, 0.07) - close) * e; } { if (held && hand?.touch > 0.5) rise = clamp(rise + clamp((hand.wrist - 32) / 20, -0.4, 1) * dt * 0.12, 0, 0.07); else rise *= 1 - Math.min(1, dt * 0.8); }
    if (held && hand?.touch > 0.5) nearer = clamp(nearer + (hand.short > 0.003 ? Math.min(1, hand.short * 30) : -0.1) * dt * 0.25, 0, 0.15); else nearer *= 1 - Math.min(1, dt * 0.8);      // the arm is too short for his far end: he comes closer
    const size = full, ahead = AHEAD * size + 0.04 + close - nearer; state.at[0] = player.x + sn * ahead + c * shift; state.at[1] = player.y + shoulder() - DOWN * size + 0.02 + rise - answers.sink; state.at[2] = player.z + c * ahead - sn * shift;
    if (answers.follow) { const k = Math.min(1, answers.gone * 2) * answers.FOLLOW; for (let i = 0; i < 3; i++) { const p = i === 0 ? player.x : i === 1 ? player.y + shoulder() - 0.1 : player.z, d = p - state.at[i]; state.at[i] += clamp(d, -k, k) * (i === 1 ? 0.5 : 0.7); } }
  }

  // Your arm: a player for acts.play2(). It puts the palm where at and out say, the fingers along the stroke as far as a wrist goes.
  function arm(motion, s0) {
    const { rig: { group, bones, at: joints }, arms, solve, size } = motion, j = SIDES[s0], l = arms[s0], long1 = l.u.length(), long2 = l.l.length(), axis = l.l.clone().normalize();
    const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), S = V(), H = V(), E = V(), C = V(), N = V(), d = V(), f = V(), b = V(), line = V(), pole = V(), side3 = V(), best = V(), x = V(), y = V(), t = V(), qs = new THREE.Quaternion(), qh = new THREE.Quaternion(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), R = new THREE.Matrix4(), R0 = new THREE.Matrix4(), old = [0, 1, 2].map(() => new THREE.Quaternion()), body = [V(), V(), V()];
    let w = 0, leaving = false, tip = 0, bow = 0, yaw = 0, swivel = null, first = true, height = 1, tilt = 0; const bends = [0, 0, 0, 0].map(() => [0, 8, 12, 6]);
    // The palm of this hand: which ways it has, where its middle is and how thick it is there.
    const shape = () => { const F = fingersOf(motion), o = F?.sides[s0]; if (!o) return { F: null, palm: [V(0, -1, 0), V(0, 0, 1), V(j, 0, 0)], mid: V(0, -0.062 * size, 0), thick: 0.014 * size, knuckle: 0.095 * size, long: 0.08 * size }; let deep = 0.01 * size; for (const p of o.skin) deep = Math.max(deep, -p.dot(o.palm[2])); return { F, o, palm: o.palm, mid: o.joints[6].clone().multiplyScalar(0.62), thick: deep * 0.8, knuckle: o.joints[6].length(), long: o.joints[6].distanceTo(o.tips[2]) }; };
    let hand0 = shape();
    const me = {
      hands: s0, marks: [], round: null, touch: 0, down: true, wrist: 0, aside: 0, elbow: E, get leaving() { return leaving; }, get done() { return leaving && w <= 0; }, stop() { leaving = true; }, back() { leaving = false; },
      apply(_, dt) {
        if (!hand0.F) hand0 = shape(); w = clamp(w + (leaving ? -dt / 0.6 : dt / 0.7)); const share = smooth(w), ease = r => 1 - Math.exp(-dt * r); height += ((me.down && !leaving && w > 0.7 ? 0 : 1) - height) * ease(leaving ? 5 : 9); me.touch = share * (1 - smooth(height, 0.03, 0.3));
        // The body leans and turns towards what the arm alone doesn't reach. tip: which way it leans; down beside him he is not straight ahead of you.
        for (const [n, k] of [['spine', 0.45], ['chest', 0.55]]) { bones[n].rotation.x += bow * Math.cos(tip) * k * share; bones[n].rotation.z -= bow * Math.sin(tip) * k * share; bones[n].rotation.y += yaw * k * share; } bones.neck.rotation.x -= bow * 0.35 * Math.cos(tip) * share; bones.neck.rotation.z += bow * 0.35 * Math.sin(tip) * share;
        group.updateWorldMatrix(true, false); inv.copy(group.matrixWorld).invert(); M.identity(); for (const n of ['hips', 'spine', 'chest', 'shoulder' + s0]) { bones[n].updateMatrix(); M.multiply(bones[n].matrix); } M.decompose(x, qs, y); S.copy(bones['upperArm' + s0].position).applyMatrix4(M);
        N.copy(out).transformDirection(inv); C.copy(at).applyMatrix4(inv).addScaledVector(N, HIGH * smooth(height) + 0.13 * (1 - share)).addScaledVector(x.copy(S).sub(C).normalize(), 0.12 * Math.sin(Math.PI * share)); if (arc) C.addScaledVector(x.copy(S).sub(C).normalize(), arc); const { palm, mid, thick, knuckle, long } = hand0;
        // Fingers: along the stroke, whichever end of it the arm points to; without one, straight on from the arm.
        x.copy(C).sub(S); f.copy(first ? x : f).normalize(); t.copy(way).transformDirection(inv); t.addScaledVector(N, -t.dot(N)); y.copy(f).setZ(f.z + 0.7).addScaledVector(N, -N.dot(y)); if (y.lengthSq() < 1e-4) y.set(0, 0, 1).addScaledVector(N, -N.z); y.normalize();
        let a = 0; if (way.lengthSq() && t.lengthSq() > 0.05) { t.normalize(); if (t.dot(y) < 0) t.negate(); a = Math.atan2(x.crossVectors(y, t).dot(N), y.dot(t)); a = clamp(a, -SIDE * D, SIDE * D) * smooth(1.45 - Math.abs(a), 0, 0.5); }
        tilt += (a - tilt) * ease(first ? 1e3 : 7); d.copy(y).applyAxisAngle(N, tilt); me.aside = tilt / D;
        // The hand lies flat, but no wrist bends further than it can: then the heel of the hand comes off him.
        b.crossVectors(d, N).multiplyScalar(j); const bend = Math.asin(clamp(-f.dot(N), -1, 1)), over = bend > BEND * D ? bend - BEND * D : bend < -60 * D ? bend + 60 * D : 0; const nh = N.clone(), dh = d.clone(); if (over) { nh.applyAxisAngle(x.crossVectors(d, N).normalize(), -over); dh.applyAxisAngle(x, -over); } me.wrist = (bend - over) / D;
        R.makeBasis(b, dh, x.copy(nh).multiplyScalar(j)); R0.makeBasis(palm[1], palm[0], x.copy(palm[2]).multiplyScalar(j)).transpose(); R.multiply(R0); qh.setFromRotationMatrix(R);
        H.copy(mid).addScaledVector(palm[2], -thick).applyQuaternion(qh).negate().add(C);
        const far = H.distanceTo(S), most = (long1 + long2) * 0.94; me.short = Math.max(0, far - (long1 + long2) * 0.999);
        bow = clamp(bow + clamp((far - most) * 14, -0.12, lies ? 1.9 : 1.1) * share * dt - (far < most ? dt * 0.12 : 0), 0, lies ? 1.25 : 0.62); tip += ((lies ? clamp(Math.atan2(C.x, Math.max(0.05, C.z)), -0.9, 0.9) : 0) - tip) * ease(4); yaw += (clamp(Math.atan2(C.x - j * -0.02, Math.max(0.2, C.z)) * 0.55, -0.5, 0.5) - yaw) * ease(4);
        // The elbow goes round on its circle to where the wrist bends least, out of him and out of yourself.
        line.copy(H).sub(S); const reach = clamp(line.length(), Math.abs(long1 - long2) + 0.02, (long1 + long2) * 0.9995); line.normalize(); const k = (long1 * long1 + reach * reach - long2 * long2) / (2 * long1 * reach), wide = long1 * Math.sqrt(Math.max(0, 1 - k * k));
        pole.set(j * 0.55, -0.85, -0.3); pole.addScaledVector(line, -pole.dot(line)).normalize(); side3.crossVectors(line, pole);
        for (const [i, name] of ['tail2', 'chest', 'head'].entries()) body[i].setFromMatrixPosition(lumo.move.rig.bones[name].matrixWorld).applyMatrix4(inv);
        let least = Infinity, pick = 0; for (let i = -4; i <= 4; i++) {
          const turn0 = i * 0.24, c = Math.cos(turn0), sn = Math.sin(turn0); E.copy(S).addScaledVector(line, long1 * k).addScaledVector(pole, wide * c).addScaledVector(side3, wide * sn); x.copy(H).sub(E).normalize(); const up = Math.asin(clamp(-x.dot(N), -1, 1)) / (BEND * D); y.copy(x).addScaledVector(N, -x.dot(N)).normalize();
          let cost = up * up + (1 - y.dot(d)) * 2 + turn0 * turn0 * 0.35 + (swivel === null ? 0 : (turn0 - swivel) ** 2 * 0.8); for (const [p, q3] of [[body[0], body[1]], [body[1], body[2]]]) for (const share3 of [0, 0.4, 0.7]) { x.copy(E).lerp(H, share3); y.copy(q3).sub(p); const u = clamp(x.clone().sub(p).dot(y) / y.lengthSq()), gap = x.distanceTo(y.multiplyScalar(u).add(p)); cost += 40 * Math.max(0, 0.155 - gap); }
          cost += 12 * Math.max(0, 0.17 * size - j * E.x) * +(E.z < 0.16); if (cost < least) { least = cost; pick = turn0; }
        }
        swivel = swivel === null ? pick : swivel + (pick - swivel) * ease(6); E.copy(S).addScaledVector(line, long1 * k).addScaledVector(pole, wide * Math.cos(swivel)).addScaledVector(side3, wide * Math.sin(swivel)); x.copy(H).sub(E).normalize(); f.lerp(x, first ? 1 : ease(14)).normalize(); best.copy(E).sub(S); best.addScaledVector(line, -best.dot(line)).normalize();
        const up = bones['upperArm' + s0], lo = bones['lowerArm' + s0], ha = bones['hand' + s0], three = [up, lo, ha]; three.forEach((o, i) => old[i].copy(o.quaternion)); M.invert();
        solve(up, lo, l, H.clone().applyMatrix4(M), V(0, 0, -1), best.clone().transformDirection(M)); q.copy(qs).multiply(up.quaternion).multiply(lo.quaternion).invert().multiply(qh);
        // Turning the palm over is shared between forearm and wrist.
        const spin = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w), part = turn(spin) * 0.6; q2.setFromAxisAngle(axis, part); lo.quaternion.multiply(q2); ha.quaternion.copy(q2.invert().multiply(q)); three.forEach((o, i) => o.quaternion.copy(old[i].slerp(o.quaternion, share)));
        if (hand0.F) fingers(dt, share); first = false;
        // What his gills give way to: the hand, the forearm and your face.
        const round = me.round ??= [0.065, 0.085, 0.09, 0.09, 0.09, 0.15].map(r => Object.assign(V(), { r })); [C, H].forEach((p, i) => round[i].copy(p)); round[2].copy(H).lerp(E, 0.33); round[3].copy(H).lerp(E, 0.66); round[4].copy(E); round[5].copy(bones.head.getWorldPosition(x)).applyMatrix4(inv); round[5].y += 0.08 * size; for (const o of round) { o.applyMatrix4(group.matrixWorld); }
      },
    };
    // Every finger bends as far as his body falls away under it.
    function fingers(dt, share) {
      const { F, o, palm: [d0, b0, n0] } = hand0, e = 1 - Math.exp(-dt * 12), p = V(), world = V();
      for (let i = 0; i < 4; i++) {
        const k = o.joints[(i + 1) * 3], tip = o.tips[i + 1], long = k.distanceTo(tip), thick = o.thick[(i + 1) * 3 + 1] ?? 0.007, gaps = [0.45, 0.95].map((u, c) => { const mark = me.marks[i * 2 + c] ??= lumo.hide.spot(); p.copy(k).addScaledVector(d0, long * u).applyQuaternion(qh).add(H).applyMatrix4(group.matrixWorld); return mark.gap = lumo.hide.out(p, mark) - thick - HIGH * smooth(height); });
        const one = clamp(Math.atan2(gaps[0], long * 0.45) / D, -14, 55), two = clamp(Math.atan2(gaps[1] - gaps[0] , long * 0.5) / D, -14, 80), goal = me.down ? [(1.5 - i) * -2.2, clamp(one * 0.85, -14, 34), clamp(two - one * 0.5, 0, 42) * 0.7 + 4, clamp(two - one * 0.5, 0, 36) * 0.4 + 3] : [(1.5 - i) * -1.5, 8 + i * 3, 16 + i * 4, 9]; bends[i] = bends[i].map((v, c) => v + (goal[c] - v) * e);
      }
      F.fit(); F.bend(s0, w > 0 ? { bend: bends, thumb: THUMB } : null, share);
    }
    return me;
  }
  return s;
}
