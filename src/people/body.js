// 一位角色的身體怎麼活動：站、坐下、起身、跟著你走、看人、眨眼。Lotus、Daisy、Metachan 共用；她們自己的頭髮、裙子和翅膀寫在各自的資料夾。
// What moves a person, without a house: stands, sits down and gets up by themselves, or follows the player who is them.
// The house (src/people/home.js) is one user of this. Anything else that can call update(dt) once a picture can be another.
//
//   const her = createBody(fig, { motion, knees, closet, calm, long: 1.2, gaze: {}, blink: {} });
//   const him = createBody(fig, { ..., face });      with a moving face (src/face/face.js) instead of eyelids alone
//   her.early = dt => {}      after the pose and the clothes, before anything hangs from it: wings
//   her.cloth = dt => {}      skirts and hems
//   her.lies = () => {}       what of the sleeves is different once the arms lie on the lap (seated/)
//   her.springs = createSprings(...); her.reset = () => skirt.reset();
//   her.update(dt, who, drive)
//     who: a point to look at, or null. drive: { player, seating } while you are them: player { x, y, z, facing, vx, vz, wx, wz, moves, aim, led }, seating as src/place.js gives it. led: [x, z], how fast something else moves them, as the walk up to what they use (src/things/touch.js). aim: where they turn to on the spot, for their feet, if somebody knows.
//   hand: where their finger joints are (measures.js). gestures: the ones recorded for them (gestures.js). sits: which recorded ways of sitting down and getting up they have (measures.js).
//   her.sit(seat), her.stand(), her.again(), her.place(x, y, z, facing)
import * as THREE from 'three';
import { createGaze, createBlink } from './look.js';
import { createFit } from './resting.js';
import { createClips } from './sitting.js';
import { createLying } from './lying/lying.js';
import { createDressed } from './lying/dressed.js';
import { momentOf } from './lying/still.js';
import { skinsOf, skirtOf } from './lying/contact.js';
import { createPosture } from './seated/posture.js';
import { createSeated } from './seated/seated.js';
import { clamp, glide, turn, D } from '../maths.js';

// long: how many seconds sitting down takes where no recording of it fits. seat: what a seat has unless it says otherwise. lap(seat): changes the seat you take as them, like kneeling on low ones.
// takes(seat): hears of the seat, every picture while you are them, and once when they sit down by themselves. sleeps: the eyes close after a while of lying down.
export function createBody(fig, { motion, hand = null, gestures = null, sits = null, lies, seated = null, knees, closet, calm = 1, long = 1.2, seat: usual = {}, step = s => s.step ?? 0.36, lap = null, takes = null, face = null, sleeps = false, gaze: how, blink }) {
  motion.rig.hand = hand; motion.gestures = gestures; motion.clip = sits && createClips(motion, sits); motion.lie = createLying(motion, { lies, skins: () => skinsOf(fig.group), skirt: () => skirtOf(fig.group, fig.at) }); motion.posture = seated && createPosture(motion, seated); const { group, bones } = fig, body = { x: 0, y: 0, z: 0, facing: 0 }, gaze = createGaze(fig, motion, how), eyes = createBlink(fig.shut, blink); let lying = 0;
  // The head joins in with an expression, the neck does a third of it. Not while somebody poses it, a camera moves it, or it lies on a pillow.
  const join = ([y, x, z], much) => { for (const [o, k] of [[bones.neck, 0.3 * D * much], [bones.head, 0.7 * D * much]]) { o.rotation.x += x * k; o.rotation.y += y * k; o.rotation.z += z * k; } };
  const fitted = createFit(motion);      // lying and half lying they fit themselves to what is really there (resting.js)
  // Lying, clothes and hair come to rest and then stay as they are (lying/dressed.js). On the way up they swing again from where they are.
  const settle = dt => { const { lie } = motion, held = laid.holds; laid.update(dt, lie.now?.bed, lie.key && `${lie.key} ${worn()}`, lie.w, b.up); if (held && !laid.holds) b.springs.wake(); };
  const worn = () => typeof closet.wears === 'string' ? closet.wears : JSON.stringify(closet.wears);
  const swings = () => b.springs.all.map(o => o.bone), hanging = Object.keys(bones).filter(n => /^(skirt|hem|cuff)/.test(n)).map(n => bones[n]);
  // Them as they will lie, with everything that hangs as it was modelled.
  const moment = () => { const still = momentOf(group, () => { motion.lie.strike(); knees.update(); for (const o of hanging) { o.quaternion.identity(); o.position.subVectors(fig.at[o.name], fig.at[o.parent.name]); } for (const o of swings()) o.quaternion.identity(); }); knees.update(); return still; };
  const laid = createDressed(fig, { tape: lies?.tape, moment, swings }); motion.laid = laid;
  // Them as they will sit, for their hands (seated/seated.js): there, with trunk and limbs as pose() puts them, and skirt and hem over that.
  const sitting = (seat, there, pose) => {
    const was = [b.seat, b.share, b.up, motion.clip], from = group.position.clone(), turned = group.quaternion.clone(); [b.seat, b.share, b.up, motion.clip] = [{ ...seat, up: false }, 1, false, null]; group.position.copy(there.position); group.quaternion.copy(there.quaternion);
    const still = momentOf(group, () => { pose(); motion.shoulder?.follow(); knees.update(); b.cloth?.(0); b.lies?.(); }); [b.seat, b.share, b.up, motion.clip] = was; group.position.copy(from); group.quaternion.copy(turned); knees.update(); group.updateMatrixWorld(true); return still;
  };
  motion.palms = motion.posture && createSeated(fig, motion, { moment: sitting, meshes: () => group.children.filter(o => o.isSkinnedMesh), names: mesh => mesh.skeleton.bones.map(o => o.name.replace(/_(half|swing|mid)$/, '')) });      // the helpers of a joined shoulder (shoulder.js) count as the upper arm
  const b = {
    body, gaze, motion, laid, seat: null, share: 0, up: false, level: 'high', springs: null, early: null, cloth: null, lies: null, reset() {}, inv: new THREE.Matrix4(),      // inv: from the world into the chest, for hair that keeps clear of it
    get seated() { return !!b.seat; }, get leaving() { return b.up; },
    // The player's own walking and sitting move them.
    follow({ player, seating }, dt) {
      if (Math.hypot(player.x - body.x, player.z - body.z) > 0.9 || Math.abs(player.y - body.y) > 1) { b.springs.reset(); b.reset(); }
      const { x, y, z, facing, vx, vz, wx, wz, moves, aim, led } = player; Object.assign(body, { x, y, z, facing, vx, vz, wx, wz, moves, aim, led }); b.seat = seating; b.share = seating?.share ?? 0; b.up = !!seating?.up;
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
      motion.update(dt, body, seat && { ...seat, share, up }, calm); motion.lie.fingers(dt); gaze.still = motion.lie.w > 0.3; gaze.look(dt, who, motion.clip?.running ? group.rotation.y : body.facing, b.level === 'low'); if (face && !motion.hold && !motion.live?.head) join(face.head, seat?.pose === 'lie' ? 1 - share : 1); knees.update(); closet.update(dt, seat ? clamp(share * 1.5, 0, 1) : 0, calm, motion.lie.wings); b.early?.(dt); group.updateMatrixWorld(true);
      if (!laid.holds) { b.cloth?.(dt); motion.palms?.lap(); group.updateMatrixWorld(true); }
      if (b.soak) { b.springs.wet = b.soak.heavy; if (closet.sway) closet.sway.wet = b.soak.heavy; }      // wet hair and cloth are heavy
      b.inv.copy(bones.chest.matrixWorld).invert(); if (!laid.holds) b.springs.update(dt, seat && { basin: seat.basin, share, chest: seat.pose === 'lounge' || seat.pose === 'lie' ? bones.chest : null });
      settle(dt); group.updateMatrixWorld(true); motion.palms?.shade(+(b.level !== 'low'));
      lying = sleeps && seat?.pose === 'lie' && !seat.tv && !seat.beside && share === 1 ? lying + dt : 0; const { act } = motion, closed = lying > 2.5 || !!act?.shut;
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
    already() { if (b.seat && !b.up) b.share = 1; },      // sits there from the start, without the way down
    place(x, y, z, facing) { Object.assign(body, { x, y, z, facing }); b.seat = null; b.share = 0; motion.palms?.update(null); motion.stand(body); b.springs.reset(); b.reset(); },
  };
  return b;
}

export { raised } from './raised.js';
export const chain = (name, count) => Array.from({ length: count }, (_, i) => name + i);
// How wide the clothes are at this height, for hair from the character creator.
export const roomIn = closet => y => closet.body.wide(y / closet.scale).map((v, i) => v * closet.scale + (i === 2 ? -closet.room : closet.room));
