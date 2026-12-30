// 一位角色的身體怎麼活動：站、坐下、起身、跟著你走、看人、眨眼。Lotus、Daisy、Metachan 共用；她們自己的頭髮、裙子和翅膀寫在各自的資料夾。
// What moves a person, without a house: stands, sits down and gets up by themselves, or follows the player who is them.
// The house (src/people/home.js) is one user of this. Anything else that can call update(dt) once a picture can be another.
//
//   const her = createBody(fig, { motion, knees, closet, calm, long: 1.2, gaze: {}, blink: {} });
//   const him = createBody(fig, { ..., face });      with a moving face (src/face/face.js) instead of eyelids alone
//   her.early = dt => {}      after the pose and the clothes, before anything hangs from it: wings
//   her.cloth = dt => {}      skirts and hems
//   her.springs = createSprings(...); her.reset = () => skirt.reset();
//   her.update(dt, who, drive)
//     who: a point to look at, or null. drive: { player, seating } while you are them: player { x, y, z, facing, vx, vz, wx, wz, moves }, seating as src/place.js gives it.
//   hand: where their finger joints are (measures.js). moves: the gestures recorded for them (moves.js).
//   her.sit(seat), her.stand(), her.again(), her.place(x, y, z, facing)
import * as THREE from 'three';
import { createGaze, createBlink } from './look.js';
import { rest } from './resting.js';
import { clamp, glide, turn, D } from '../maths.js';

// long: how many seconds sitting down takes. seat: what a seat has unless it says otherwise. lap(seat): changes the seat you take as them, like kneeling on low ones.
// takes(seat): hears of the seat, every picture while you are them, and once when they sit down by themselves. sleeps: the eyes close after a while of lying down.
export function createBody(fig, { motion, hand = null, moves = null, knees, closet, calm = 1, long = 1.2, seat: usual = {}, step = s => s.step ?? 0.36, lap = null, takes = null, face = null, sleeps = false, gaze: how, blink }) {
  motion.rig.hand = hand; motion.moves = moves; const { group, bones } = fig, body = { x: 0, y: 0, z: 0, facing: 0 }, gaze = createGaze(fig, motion, how), eyes = createBlink(fig.shut, blink); let lying = 0;
  // The head joins in with an expression, the neck does a third of it. Not while somebody poses it, a camera moves it, or it lies on a pillow.
  const join = ([y, x, z], much) => { for (const [o, k] of [[bones.neck, 0.3 * D * much], [bones.head, 0.7 * D * much]]) { o.rotation.x += x * k; o.rotation.y += y * k; o.rotation.z += z * k; } };
  // Lying and half lying they fit themselves to what is really there: a little up or down the seat, and the neck to the pillow. Worked out once for a seat, and again when furniture or clothes change.
  const { manner: M, rig, size } = motion; let fit = null, on = null, clothes = null, again = 0;
  function fitted(seat, dt = 0) {
    const { guard, ground } = motion; if (seat.pose !== 'lie' && seat.pose !== 'lounge' || !guard || !ground?.under) return seat; const key = seat.at ?? `${seat.x},${seat.z}`;
    if (key !== on || (again -= dt) < 0) {
      const same = on; on = key; again = 1; if (!(seat.rolling && fit)) { const under = ground.under(seat), worn = `${guard.girth.side}${guard.skull.back}`; if (same !== key || !fit || under !== fit.under || worn !== clothes) { clothes = worn; fit = { along: 0, up: 0, lean: 0, tilt: 0, ...rest(under, seat, { at: rig.at, back: guard.rear, skull: guard.skull.back, top: 0.21 * size, seatThick: M.seatThick, backThick: M.backThick }), under }; } }
    }
    if (!fit) return seat; const flat = seat.roll === undefined ? 1 : Math.max(0, Math.cos(seat.roll)), along = seat.roll === undefined ? fit.along : 0;      // whoever rolls about stays where they are, only the head goes down
    return { ...seat, x: seat.x + Math.sin(seat.facing) * along, z: seat.z + Math.cos(seat.facing) * along, h: seat.h + fit.up * flat, ...seat.lean !== undefined && { lean: seat.lean + fit.lean }, tilt: fit.tilt * flat, along: seat.along };
  }
  const b = {
    body, gaze, motion, seat: null, share: 0, up: false, level: 'high', springs: null, early: null, cloth: null, reset() {}, inv: new THREE.Matrix4(),      // inv: from the world into the chest, for hair that keeps clear of it
    get seated() { return !!b.seat; }, get leaving() { return b.up; },
    // The player's own walking and sitting move them.
    follow({ player, seating }, dt) {
      if (Math.hypot(player.x - body.x, player.z - body.z) > 0.9 || Math.abs(player.y - body.y) > 1) { b.springs.reset(); b.reset(); }
      const { x, y, z, facing, vx, vz, wx, wz, moves } = player; Object.assign(body, { x, y, z, facing, vx, vz, wx, wz, moves }); b.seat = seating; b.share = seating?.share ?? 0; b.up = !!seating?.up;
      if (b.seat) { const s = b.seat, e = glide(b.share); b.seat = fitted(s, dt); body.x += (b.seat.x - s.x) * e; body.z += (b.seat.z - s.z) * e; }
      if (lap && b.seat) b.seat = lap(b.seat, body, b.share); if (b.seat) takes?.(b.seat);
    },
    update(dt, who = null, drive = null) {
      if (drive) b.follow(drive, dt);
      else {
        body.moves = null;
        if (b.seat) {
          b.share = clamp(b.share + (b.up ? -dt : dt) / (motion.clip?.seconds?.(b) || long), 0, 1); const e = glide(b.share), { seat } = b, f = seat.from; body.x = f.x + (seat.x - f.x) * e; body.z = f.z + (seat.z - f.z) * e; body.y = f.y + (seat.y - f.y) * e; body.facing = f.facing + turn(seat.facing - f.facing) * e;
          if (b.up && b.share === 0) { b.seat = null; b.up = false; }
        }
      }
      const { seat, share, up } = b;
      motion.update(dt, body, seat && { ...seat, share, up }, calm); gaze.look(dt, who, body.facing, b.level === 'low'); if (face && !motion.hold && !motion.live?.head) join(face.head, seat?.pose === 'lie' ? 1 - share : 1); knees.update(); closet.update(dt, seat ? clamp(share * 1.5, 0, 1) : 0, calm); b.early?.(dt); group.updateMatrixWorld(true);
      b.cloth?.(dt); group.updateMatrixWorld(true);
      b.inv.copy(bones.chest.matrixWorld).invert(); b.springs.update(dt, seat && { basin: seat.basin, share, chest: seat.pose === 'lounge' || seat.pose === 'lie' ? bones.chest : null }); group.updateMatrixWorld(true);
      lying = sleeps && seat?.pose === 'lie' && !seat.tv && share === 1 ? lying + dt : 0; const { act } = motion, closed = lying > 2.5 || !!act?.shut;
      if (face) face.update(dt, { shut: closed, talk: act?.name === 'talk', look: gaze.eyes, act: act?.name, calm: !calm }); else eyes(dt, closed);
    },
    // s: { x, y, z, facing, h, back, wide, front, deep } the middle of the seat, its floor, the height of the cushion, how far behind them the chair's back stands, and its size.
    sit(s) {
      if (b.seat) return false; const d = step(s), seat = b.seat = fitted({ pose: 'sit', y: 0, facing: 0, ...usual, ...s }); seat.from = { x: seat.x + Math.sin(seat.facing) * d, y: seat.y, z: seat.z + Math.cos(seat.facing) * d, facing: seat.facing };
      if (Math.hypot(body.x - seat.from.x, body.z - seat.from.z) < 0.6) seat.from = { ...body }; b.share = 0; b.up = false; takes?.(seat); return true;
    },
    // to: where they end up, if that is not where they sat down from.
    stand(to) { if (!b.seat || b.up) return false; if (to) b.seat.from = { ...to }; b.up = true; return true; },
    again() { if (b.seat) { b.up = false; motion.state.rising = false; } },      // sits back down when asked halfway up
    place(x, y, z, facing) { Object.assign(body, { x, y, z, facing }); b.seat = null; b.share = 0; motion.stand(body); b.springs.reset(); b.reset(); },
  };
  return b;
}

// How far each thigh is raised, in radians: 0 hanging down, a quarter turn when sitting.
const down = new THREE.Vector3();
export const raised = (bones, s) => { down.set(0, -1, 0).applyQuaternion(bones['upperLeg' + s].quaternion); return Math.atan2(down.z, -down.y); };
export const chain = (name, count) => Array.from({ length: count }, (_, i) => name + i);
// How wide the clothes are at this height, for hair from the character creator.
export const roomIn = closet => y => closet.body.wide(y / closet.scale).map((v, i) => v * closet.scale + (i === 2 ? -closet.room : closet.room));
