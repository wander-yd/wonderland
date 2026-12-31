// 擼 Lumo：按着他拖動，手就貼着毛走。
// Stroking Lumo: press on him and drag, with the mouse or a finger, and your hand goes over his fur after it.
// The pointer says where the hand wants to be; hide.js finds the way there over his skin, coat.js lays the fur down, petted.js says how he answers, and palm.js puts the palm on him.
// It ends when you walk off, or when nobody has touched him for a while. Nothing is counted, and there is nothing to win.
//
//   const stroke = createStroke({ player, lens, mine, pet });      mine: () => your figure's motion or null, pet: () => Lumo at home or null
//   stroke.begin(), stroke.end(), stroke.on
//   stroke.over(x, y, finger), stroke.press(x, y, finger) -> whether that is on him, stroke.drag(x, y), stroke.release()      in pixels of the page
//   stroke.lead([x, y, z], pace)      the hand goes to that spot by itself, on him as he was modelled
//   Beginning, waiting for him and the view: petting.js
// The same hand pats people on the head: pet() is then somebody made by pat.js, who has the parts of Lumo that are asked for here.
//   stroke.step(dt)          once a picture, after Lumo has moved and before you do
import * as THREE from 'three';
import { actsOf } from './acts.js';
import { createPalm } from './palm.js';
import { createAnswers, spotOf } from '../lumo/petted.js';
import { clamp, mix, smooth, turn, D } from '../maths.js';

// 可以改：手最快每秒走幾公尺（SPEED），手掌一半多寬（PALM），離手腕多遠算手心（MID），手離開他幾秒後放下（REST），幾秒沒摸就結束（LONG）。
const SPEED = 0.45, PALM = 0.036, REST = 0.45, LONG = 7;
// 可以改：AHEAD 是他浮在你前面多遠，DOWN 是他的背比你肩膀低多少。
const AHEAD = 0.42, DOWN = 0.25;
const EACH = 1 / 32;                              // seconds: how often the pointer is looked up on him, and the fur laid down; often enough for a hand
const AROUND = 0.25, FAR = 0.66;                  // how far round him a hand goes (1 would be the side he turns away from you), metres from your shoulder
// 可以改：AIR 是手換到遠一點的地方時，在空中每秒走幾公尺。
const AIR = 1.1;
const FINGER = 0.027, ON = 0.045;                     // metres: how wide a finger strokes; how far beside him a press still counts
// 可以改：TIP 是在手機上，手指按在他旁邊多少點以內也算按到他。
const TIP = 22;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createStroke({ player, lens, mine, pet, random = Math.random }) {
  let hop = 0, on = false, held = null, to = null, spot = null, side = 'R', idle = 0, since = 0, answers = null, hand = null, lumo = null, speed = 0, facing = 0, lies = false, fresh = true, arc = 0, turns = 0;
  const at = V(), out = V(0, 1, 0), way = V(), raw = V(), n = V(), was = V(), goal = V(), from = V(), ray = V(), step0 = V(), last = V(), gone = V(), state = { at: [0, 0, 0], facing: 0, lean: [0, 0, 0], look: null, eyes: 1, turn: 0, joy: 0, play: 0, purr: 0, flick: false, hand: null };
  const aim = (x, y) => { from.setFromMatrixPosition(lens.matrixWorld); ray.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(lens).sub(from).normalize(); };
  // A fingertip covers more of the screen than a pointer, however far away he is.
  const near = (h, finger) => h.off <= (finger ? Math.max(ON, TIP * from.distanceTo(lumo0().hide.at(h, goal, n)) * 2 * Math.tan(lens.fov * D / 2) / innerHeight) : ON), lumo0 = () => on ? lumo : pet();
  const on3 = { at, out, way, get arc() { return arc; }, get lies() { return lies; }, get lumo() { return lumo; }, get up() { return !!lumo?.how; } };      // what palm.js follows
  // How high your shoulder is over the floor now, standing, sitting or on your heels.
  let seek = 0, moved = false, laid = 0, found = null, tall = 1.33, owner = null, led = null, pace = SPEED, long0 = LONG; const shoulder = () => tall, measure = () => { const m = mine(); if (m) { m.rig.group.updateMatrixWorld(true); tall = goal.setFromMatrixPosition(m.rig.bones.upperArmL.matrixWorld).y - player.y; full = m.rig.at.upperArmL.y / 1.33; } }; let full = 1;

  const s = {
    get on() { return on; }, get pressed() { return !!held; }, get spot() { return spot && { p: at, n: out }; }, get at() { return at; }, get answers() { return answers; }, get hand() { return hand; }, get side() { return side; }, get tall() { return tall; }, get full() { return full; }, measure,
    over(x, y, finger) { const l = pet(); if (!l) return false; l.hide.move(); aim(x, y); return near(l.hide.hit(from, ray), finger); },
    // Whether he floats within reach of an arm from where you stand.
    reaches() { const l = pet(); if (!l) return false; const { me } = l.mind, up = me.y - player.y; if (me.down > 0) return false; return Math.hypot(me.x - player.x, me.z - player.z) < 0.95 && up > 0.1 && up < shoulder() + 0.45; },
    // hand0: 'L' or 'R', for one who lies beside you.
    begin(hand0 = null) {
      if (on) return true; lumo = pet(); const m = mine(); if (!lumo || !m) return false; on = true; owner = m; led = found = null; long0 = LONG; measure(); idle = since = hop = arc = 0; spot = to = held = null; answers = lumo.answers?.(random) ?? createAnswers(random); lies = lumo.mind.me.down > 0; lumo.hide.move();
      // He floats across in front of you, turned to whichever side is closer. The hand on the side of his tail strokes him, so that your arm doesn't lie over his face.
      const { me } = lumo.mind; facing = [1.4, -1.4].map(a => turn(player.facing + a)).sort((a, b) => Math.abs(turn(a - me.facing)) - Math.abs(turn(b - me.facing)))[0]; side = hand0 ?? (turn(facing - player.facing) > 0 ? 'R' : 'L'); where(); lumo.mind.petted = state; return true;
    },
    end() { if (!on) return; on = false; held = null; lumo?.hide.free?.(); if (lumo?.mind.petted === state) lumo.mind.petted = null; if (!lies) lumo?.mind.start('hover'); hand?.stop(); hand = null; },
    // from here on x and y are where the pointer is.
    press(x, y, finger) { if (!on) return false; aim(x, y); lumo.hide.free?.(); const h = lumo.hide.hit(from, ray); if (!near(h, finger)) return false; lumo.hide.take?.(h, from, ray); held = [x, y]; led = null; pace = SPEED; long0 = LONG; fresh = true; if (!spot) spot = lumo.hide.copy(lumo.hide.spot(), h); to = h; reachable(mine()); lumo.hide.near(to, can); if (hand && spot.p.distanceTo(to.p) > 0.09) { hop = at.distanceTo(lumo.hide.at(to, goal, n)) + 0.001; lumo.hide.copy(spot, to); } else if (idle > REST) lumo.hide.copy(spot, to); idle = 0; raw.set(0, 0, 0); return true; },
    drag(x, y) { if (held && !led) held = [x, y]; },
    release() { held = led = null; lumo?.hide.free?.(); },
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
        if (!hand && held) { hand = createPalm(m, side, on3); actsOf(m).play2(hand); }
      }
      if (hand) { hand.down = !!held && !hop; if (!held && idle > REST) { hand.stop(); if (hand.done) hand = null; } else if (held && hand.leaving) { if (actsOf(m).busy) hand.back(); else hand = null; } }
      Object.assign(state, answers.step(dt, held && spot && hand?.touch > 0.5 ? { at, n: out, spot: spotOf(hide.bone(spot), spot.p, spot.n), speed } : null)); state.facing = facing; where(dt);
    },
    // What you look at while your hand is on him.
    look: V(), get eyes() { return on && spot && hand ? s.look.copy(at) : on && lumo ? s.look.copy(lumo.group.position).setY(lumo.group.position.y + 0.25) : null; },
  };
  const into = p => { const x = p.x - player.x, z = p.z - player.z, sn = Math.sin(player.facing), c = Math.cos(player.facing); return [x * c - z * sn, x * sn + z * c]; };      // to your left, ahead of you
  // What this arm can stroke: the side of him that is turned to you or up, and his chin; around the far side of him no wrist bends. On the floor also no further than the arm is long: he doesn't come under the hand there.
  let far = FAR; const S = V(), reachable = m => { S.setFromMatrixPosition(m.rig.bones['upperArm' + side].matrixWorld); const l = m.arms[side]; far = lies || lumo.how ? l.u.length() + l.l.length() + (lies ? 0.065 : 0.1) * full : FAR * full; }, can = (p, n) => { const x = p.x - S.x, y = p.y - S.y, z = p.z - S.z, l = Math.hypot(x, y, z); return (x * n.x + y * n.y + z * n.z) / l < AROUND && l < far && n.y > -0.75; };
  // Where he floats: across in front of you, and a little to the side, so that whatever you stroke comes under your hand, higher when your wrist would have to bend far, and closer when your arm is too short. When the hand has gone he comes after it.
  let shift = 0, close = 0, rise = 0, nearer = 0;
  function where(dt = 0) {
    const { me } = lumo.mind, sn = Math.sin(player.facing), c = Math.cos(player.facing); if (spot && held) { const [x, z] = into(at), [X, Z] = into(me); const e = 1 - Math.exp(-dt * 2.5); shift += (clamp(-(x - X) * 0.9 + (side === 'R' ? -0.06 : 0.06), -0.32, 0.32) - shift) * e; close += (clamp(0.4 * full - (z - Z) - AHEAD * full, -0.05, 0.07) - close) * e; } { if (held && hand?.touch > 0.5) rise = clamp(rise + clamp((hand.wrist - 32) / 20, -0.4, 1) * dt * 0.12, 0, 0.07); else rise *= 1 - Math.min(1, dt * 0.8); }
    if (held && hand?.touch > 0.5) nearer = clamp(nearer + (hand.short > 0.003 ? Math.min(1, hand.short * 30) : -0.1) * dt * 0.25, 0, 0.15); else nearer *= 1 - Math.min(1, dt * 0.8);      // the arm is too short for his far end: he comes closer
    const size = full, ahead = AHEAD * size + 0.04 + close - nearer; state.at[0] = player.x + sn * ahead + c * shift; state.at[1] = player.y + shoulder() - DOWN * size + 0.02 + rise - answers.sink; state.at[2] = player.z + c * ahead - sn * shift;
    if (answers.follow) { const k = Math.min(1, answers.gone * 2) * answers.FOLLOW; for (let i = 0; i < 3; i++) { const p = i === 0 ? player.x : i === 1 ? player.y + shoulder() - 0.1 : player.z, d = p - state.at[i]; state.at[i] += clamp(d, -k, k) * (i === 1 ? 0.5 : 0.7); } }
  }

  return s;
}
