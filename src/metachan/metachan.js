// Metachan 本人：載入模型，坐、站、走、眨眼、看人。
// Metachan: stands, sits, walks, breathes, blinks, folds and opens her wings, and turns her head to whoever comes near. She walks when you are her.
import { readModel } from '../model.js';
import * as THREE from 'three';
import { buildFigure } from './figure.js';
import { createMotion } from '../wander/motion.js';
import { resize, sized, createKnees } from '../shape.js';
import { createSprings } from '../wander/springs.js';
import { createSkirt } from './skirt.js';
import { createWings } from './wings.js';
import { dressUp } from '../wardrobe/wearers.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/wander/motion.js 的 MANNER 上面。
const MANNER = { casual: false, spread: 0.070, toesOut: 0.05, seatThick: 0.105, crouch: 0.0015, step: 0.03, rest: 0.7, pace: 1.5, lift: 0.0045, heel: 0.045, seatOut: 0.050, kneeOut: -0.1, lapOut: 0.085, lapUp: 0.125, lapOver: 0.008, lapAhead: 0.24, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 0, reachOut: 0.0, elbow: 7, swing: 0.6 };
// 身高的比例：想要的高度除以模型原本的高度，兩個都連鞋底一起算。只想調自己看到的身高，用捏角色就好。
export const TALL = 1.76 / 1.6;                               // 175 cm and the soles of her shoes, from the 160 cm she was modeled at
// What she can wear. Every piece is a file of its own on the same skeleton as base.json. The layer the dress hides stays with her model (characters/metatron/moving), so the house needn't fetch it.
export const OUTFITS = { dress: { zh: '白裙與短披肩', pieces: ['dress'] } };
const NEAR = 3.2, SEES = 115 * D, SIT = 1.5;            // how close, how far round, and how many seconds sitting down takes

export async function createMetachan(ground = () => 0, calm = 1, shape = null) {
  const base = new URL('./', import.meta.url).href, load = async n => [n, await readModel(base + n + '.json')];
  const pieces = Object.fromEntries(await Promise.all(['base', ...OUTFITS.dress.pieces].map(load))), data = pieces.base, made = await make('metachan', Object.values(pieces), shape), K = TALL * made.k; for (const n in pieces) resize(pieces[n], K);
  const fig = await buildFigure(pieces, base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group, bones, at, tips } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, sized(made.manner(MANNER), K)), skirt = createSkirt(fig, data.waist, data.rows, K * made.across), wings = createWings(fig, data.wings);
  group.traverse(o => { if (o.name === 'glow') { o.material.transparent = true; o.material.depthWrite = false; o.renderOrder = 3; } });
  const closet = dressUp(fig, 'metachan', 'dress', made.fit, motion), body = { x: 0, y: 0, z: 0, facing: 0 }, T = data.trunk, step = T.y[0] - T.y[1], inv = new THREE.Matrix4(); let seat = null, share = 0, up = false, level = 'high', time = 0;

  // Hair stays outside her cape and dress, whose measures the chest carries.
  const read = (list, y) => { const i = clamp((T.y[0] - y) / step, 0, list.length - 1.001), k = Math.floor(i); return list[k] + (list[k + 1] - list[k]) * (i - k); };
  const clear = (gap, most) => (p, i) => {                  // most: how far forward each point of the back hair may come
    p.applyMatrix4(inv).add(at.chest); if (most) p.z = Math.min(p.z, most[i]);
    if (p.y < T.y[0] + 0.02 && p.y > T.y.at(-1)) {
      const w = read(T.w, p.y) + gap, z = p.z - T.z, d = (z > 0 ? read(T.f, p.y) - T.z : T.z - read(T.b, p.y)) + gap;
      if (Math.hypot(p.x / w, z / d) < 1) p.z = T.z + (z > 0 && !most ? d : -d) * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2));
    }
    p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld);
    if (seat && share > 0.4 && p.y < seat.y + seat.h + 0.02 && Math.hypot(p.x - seat.x, p.z - seat.z) < 0.34) p.y = seat.y + seat.h + 0.02;
  };
  const chain = (n, count) => Array.from({ length: count }, (_, i) => n + i), back = (n, count) => clear(0.012, Array.from({ length: count }, (_, i) => (at[n + (i + 1)] ?? tips[n + i]).z + 0.02));
  // The wide cuffs hang from the forearm, whichever way it points; on the lap they lie on the skirt. Over a raised arm they stay up, or they would cover her head.
  const cuff = k => p => {                                  // k: 1 for her left. On the lap a cuff falls over the outside of the thigh.
    if (!seat || share < 0.3) return; const s0 = Math.sin(body.facing), c0 = Math.cos(body.facing), dx = p.x - body.x, dz = p.z - body.z, side = (dx * c0 - dz * s0) * k, ahead = dx * s0 + dz * c0, e = smooth(clamp((share - 0.3) / 0.6, 0, 1)), top = seat.y + seat.h + 0.20;
    if (ahead < 0.5 && p.y < top && side < 0.18) { const d = (0.18 - side) * e * Math.min(1, (top - p.y) / 0.05); p.x += c0 * d * k; p.z -= s0 * d * k; } if (p.y < seat.y + seat.h + 0.01 && ahead < 0.24 && side < (seat.wide ?? 0.5) / 2 + 0.01) p.y = seat.y + seat.h + 0.01;
  };
  const room = y => closet.body.wide(y / closet.scale).map((v, i) => v * closet.scale + (i === 2 ? -closet.room : closet.room));
  const springs = createSprings(fig, [
    ...(made.hair ? hairChains(made.hair, fig, { calm, room, seat: () => seat && { ...seat, share } }) : [...[0, 1, 2, 3, 4].map(c => ({ names: chain('back' + c, 4), part: 'back', along: 0.7, stiff: 3.0, drag: 0.16, fall: 1.0, sway: 0.13 * calm, limit: 0.8, keep: back('back' + c, 4) })),
    ...['L', 'R'].map(s => ({ names: chain('lock' + s, 2), part: 'lock', along: 0.7, stiff: 3.4, drag: 0.18, fall: 1.4, sway: 0.08 * calm, limit: 0.7, keep: clear(0.006) }))]),
    ...['L', 'R'].map(s => ({ names: chain('cuff' + s, 2), part: 'cuff', along: 0.6, stiff: 0.5, drag: 0.2, fall: 3.2, sway: 0.06 * calm, limit: way => 1.9 - 1.5 * smooth(clamp((way.y + 0.1) / 0.6, 0, 1)), keep: cuff(s === 'L' ? 1 : -1) })),
  ]);
  springs.guard = motion.guard;

  const gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0, on: false, allow: true }, eye = new THREE.Vector3(), v = new THREE.Vector3();
  function look(dt, who) {
    if (motion.hold || motion.live?.head) { Object.assign(gaze, { yaw: 0, pitch: 0, vy: 0, vp: 0 }); return; }      // posed by hand: the head stays as it was put
    let yaw = 0, pitch = 0; gaze.on = false;
    if (who && gaze.allow) {
      bones.head.getWorldPosition(eye); const dx = who.x - eye.x, dz = who.z - eye.z, flat = Math.hypot(dx, dz), a = turn(Math.atan2(dx, dz) - body.facing);
      if (flat < NEAR && Math.abs(a) < SEES) { gaze.on = true; const most = (level === 'low' ? 28 : 50) * D; yaw = clamp(a, -most, most); pitch = clamp(-Math.atan2(who.y - eye.y - 0.06, flat), -22 * D, 20 * D); }
    }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { gaze.vy += ((yaw - gaze.yaw) * 18 - gaze.vy * 8.5) * h; gaze.vp += ((pitch - gaze.pitch) * 18 - gaze.vp * 8.5) * h; gaze.yaw += gaze.vy * h; gaze.pitch += gaze.vp * h; }
    bones.neck.rotation.y += gaze.yaw * 0.32; bones.head.rotation.y += gaze.yaw * 0.68; bones.neck.rotation.x += gaze.pitch * 0.3; bones.head.rotation.x += gaze.pitch * 0.7;
  }

  // While you are her, the player's own walking and sitting move her.
  function follow(dt, { player, seating }) {
    if (Math.hypot(player.x - body.x, player.z - body.z) > 0.9 || Math.abs(player.y - body.y) > 1) { springs.reset(); skirt.reset(); }
    const { x, y, z, facing, vx, vz, wx, wz, moves } = player; Object.assign(body, { x, y, z, facing, vx, vz, wx, wz, moves }); seat = seating; share = seating?.share ?? 0; up = !!seating?.up;
  }

  let next = 2.6, blink = 0; const spot = { y: 0, z: 0, wide: 0 };
  // who: the player's eyes in the world, or null. drive: { player, seating } while you are her.
  function update(dt, who = null, drive = null) {
    time += dt;
    if (!drive) body.moves = null;
    if (drive) follow(dt, drive);
    else if (seat) {
      share = clamp(share + (up ? -dt : dt) / SIT, 0, 1); const e = smooth(share), f = seat.from; body.x = f.x + (seat.x - f.x) * e; body.z = f.z + (seat.z - f.z) * e; body.y = f.y + (seat.y - f.y) * e; body.facing = f.facing + turn(seat.facing - f.facing) * e;
      if (up && share === 0) { seat = null; up = false; }
    }
    motion.update(dt, body, seat && { ...seat, share, up }, calm); look(dt, who); knees.update(); closet.update(dt, seat ? clamp(share * 1.5, 0, 1) : 0, calm); bones.halo.position.y = at.halo.y - at.head.y + Math.sin(time * 0.8) * 0.004 * calm; wings.update(dt, calm, seat ? smooth(share) : 0, seat?.basin ? smooth(share) : 0); group.updateMatrixWorld(true);
    const raised = s => { v.set(0, -1, 0).applyQuaternion(bones['upperLeg' + s].quaternion); return clamp(Math.atan2(v.z, -v.y) / (76 * D), 0, 1); }, free = motion.free && !seat, bent = free ? smooth(clamp((Math.min(raised('L'), raised('R')) - 0.15) / 0.85, 0, 1)) : raised('L');
    if (seat) { const h = bones.hips.position; spot.y = seat.h - h.y + 0.006; spot.z = (seat.deep ?? 0.44) / 2 - h.z + 0.012; spot.wide = (seat.wide ?? 0.5) / 2; }
    const sat = seat && seat.pose !== 'lie'; if (closet.own) skirt.update(dt, sat || free ? bent : 0, level === 'high' ? calm : 0, sat && share > 0.85 ? spot : null, free ? 1 : seat ? 0 : motion.state.amp);
    group.updateMatrixWorld(true); inv.copy(bones.chest.matrixWorld).invert(); springs.update(dt, seat && { basin: seat.basin, share }); group.updateMatrixWorld(true);
    if ((next -= dt) < 0) { blink = 0.14; next = Math.random() < 0.12 ? 0.3 : 2.8 + Math.random() * 4; } blink -= dt; fig.shut(blink > 0 || !!motion.act?.shut);
  }
  // s: { x, y, z, facing, h, wide, deep } the middle of the seat, its floor, the height of the cushion, and its size. No back: that is where her wings are.
  const sit = s => { if (seat) return false; const d = s.step ?? 0.36; seat = { pose: 'sit', y: 0, facing: 0, ...s }; seat.from = { x: seat.x + Math.sin(seat.facing) * d, y: seat.y, z: seat.z + Math.cos(seat.facing) * d, facing: seat.facing }; if (Math.hypot(body.x - seat.from.x, body.z - seat.from.z) < 0.6) seat.from = { ...body }; share = 0; up = false; return true; };
  // to: where she ends up, if that is not where she sat down from.
  const stand = to => { if (!seat || up) return false; if (to) seat.from = { ...to }; up = true; return true; };
  const again = () => { if (seat) { up = false; motion.state.rising = false; } };      // sits back down when asked halfway up
  const place = (x, y, z, facing) => { Object.assign(body, { x, y, z, facing }); seat = null; share = 0; motion.stand(body); springs.reset(); skirt.reset(); };
  // high moves everything; medium keeps cuffs, front locks and back hair but stills the skirt; low also stops the hair, the ink line and wide turns of the head. The cuffs always hang, or they would stand out stiffly.
  function detail(l) { level = l; springs.only(l === 'low' ? c => c.part === 'cuff' : null); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); }
  return { ...fig, tall: made.k, closet, wear: closet.wear, motion, springs, skirt, knees, wings, gaze, body, update, sit, stand, again, place, detail, get seated() { return !!seat; }, get leaving() { return up; }, get share() { return share; } };
}
