// Daisy 本人：載入模型，坐、站、走、眨眼、看人。
// Daisy: stands, sits, walks, breathes, blinks, and turns her head to whoever comes near. She walks when you are her, not on her own. No speech.
import * as THREE from 'three';
import { buildFigure } from './figure.js';
import { createMotion } from '../wander/motion.js';
import { resize, sized, createKnees } from '../shape.js';
import { createSprings } from '../wander/springs.js';
import { createHem } from './hem.js';
import { dressUp, OUTFITS as CLOSET } from '../wardrobe/wearers.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// Her own numbers; the rest of the movement is shared with Wander and Lotus.
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/wander/motion.js 的 MANNER 上面。
const MANNER = { spread: 0.072, stand: 0.062, ahead: -0.010, straight: 0.9995, toesOut: 0.06, seatThick: 0.085, crouch: 0, step: 0.03, rest: 1, pace: 1.78, lift: 0.0045, heel: 0.085, seatOut: 0.075, kneeOut: -0.05, lapOut: 0.115, lapUp: 0.150, lapOver: 0.004, lapAhead: 0.200, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 0, reachOut: 0.03, elbow: 7 };
// What she can wear. Every piece is a file of its own on the same skeleton; see OUTFITS.md for adding one.
export const OUTFITS = { hoodie: { zh: '長外套', pieces: ['boots', 'legwear', 'hoodie'] }, base: { zh: '底層', pieces: ['boots', 'legwear'] } };
const NEAR = 3.2, SEES = 115 * D, SIT = 1.2;            // how close, how far round, and how many seconds sitting down takes

// How much higher her hands lie on a lap of thicker cloth, in metres.
const LAP = { uniform: 0.022, yukata: 0.060, reading: 0.060, coat: 0.066, gown: 0.075, dress: 0.075 };

export async function createDaisy(ground = () => 0, calm = 1, shape = null) {
  const base = new URL('./', import.meta.url).href, read = async n => { const r = await fetch(base + n + '.json'); if (!r.ok) throw new Error(n + '.json ' + r.status); return [n, await r.json()]; };
  const pieces = Object.fromEntries(await Promise.all(['base', ...new Set(Object.values(OUTFITS).flatMap(o => o.pieces))].map(read))), made = await make('daisy', Object.values(pieces), shape), M = sized(made.manner(MANNER), made.k); if (made.k !== 1) for (const n in pieces) resize(pieces[n], made.k);
  const fig = await buildFigure(pieces, base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group, bones, at } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, M), hem = createHem(fig);
  fig.wear(OUTFITS.hoodie.pieces); const closet = dressUp(fig, 'daisy', 'hoodie', made.fit), body = { x: 0, y: 0, z: 0, facing: 0 }, inv = new THREE.Matrix4(); let seat = null, share = 0, up = false, level = 'high', outfit = 'hoodie';

  // Ribbons stay off the floor and lie on the seat; the braid stays in the hood; the ends of her hair stay outside her neck.
  const onto = (p, i) => {
    p.y = Math.max(p.y, body.y + 0.012); if (!seat || share < 0.3) return;
    const s = Math.sin(seat.facing), c = Math.cos(seat.facing), dx = p.x - seat.x, dz = p.z - seat.z, side = dx * c - dz * s, ahead = dx * s + dz * c, top = seat.y + seat.h * smooth(clamp((share - 0.3) / 0.6, 0, 1)) + 0.008;
    if (Math.abs(side) < seat.wide / 2 + 0.01 && ahead > -(seat.back ?? 0.25) && ahead < seat.front + 0.01 && p.y < top || i === 0 && p.y < top && Math.abs(side) < seat.wide / 2 + 0.10) { if (i === 0) { p.y = top; return; } const out = seat.wide / 2 + 0.01 - Math.abs(side), k = Math.sign(side) || 1; if (out < 0.05 && p.y < top - 0.04) { p.x += c * k * out; p.z -= s * k * out; } else p.y = top; }
  };
  const nest = p => { p.applyMatrix4(inv).add(at.chest); p.x = clamp(p.x, -0.035, 0.065); p.z = clamp(p.z, -0.085 - closet.room * 2, -0.062 - closet.room * 1.3); p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); };
  const neck = p => { p.applyMatrix4(inv).add(at.chest); const x = p.x, z = p.z - at.neck.z, r = Math.hypot(x, z); if (r < 0.062) { p.x = x / r * 0.062; p.z = at.neck.z + z / r * 0.062; } p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); };
  const chain = (n, count) => Array.from({ length: count }, (_, i) => n + i);
  const room = y => closet.body.wide(y / closet.scale).map((v, i) => v * closet.scale + (i === 2 ? -closet.room : closet.room));
  const springs = createSprings(fig, [
    ...(made.hair ? hairChains(made.hair, fig, { calm, room, seat: () => seat && { ...seat, share } }) : [...[0, 1, 2, 3, 4, 5].map(i => ({ names: ['bob' + i], part: 'bob', along: 0.5, stiff: 5.5, drag: 0.20, fall: 0.5, sway: 0.16 * calm, limit: 0.35, keep: neck })),
    { names: chain('braid', 3), part: 'braid', along: 0.5, stiff: 3.4, drag: 0.22, fall: 0.8, sway: 0.08 * calm, limit: 0.7, keep: (p, i) => nest(p) }]),
    { names: ['hood'], part: 'hood', stiff: 9, drag: 0.24, fall: 0.6, sway: 0.10 * calm, limit: 0.12 },
    ...['La', 'Ra', 'Lb', 'Rb'].map((r, i) => ({ names: chain('ribbon' + r, 4), part: 'ribbon', along: 0.5, stiff: 0.35, drag: 0.12, fall: 2.2, sway: (r[1] === 'a' ? 0.20 : 0.28) * calm, limit: 2, keep: onto })),
  ]);

  // Looking: the head follows within what a neck can do; when that isn't enough the chest helps a little, later than the head.
  const gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0, chest: 0, on: false, allow: true }, eye = new THREE.Vector3();
  function look(dt, who) {
    if (motion.hold) { Object.assign(gaze, { yaw: 0, pitch: 0, vy: 0, vp: 0, chest: 0 }); return; }      // posed by hand: the head stays as it was put
    let yaw = 0, pitch = 0; gaze.on = false;
    if (who && gaze.allow) {
      bones.head.getWorldPosition(eye); const dx = who.x - eye.x, dz = who.z - eye.z, flat = Math.hypot(dx, dz), a = turn(Math.atan2(dx, dz) - body.facing);
      if (flat < NEAR && Math.abs(a) < SEES) { gaze.on = true; const most = (level === 'low' ? 28 : 54) * D; yaw = clamp(a, -most, most); pitch = clamp(-Math.atan2(who.y - eye.y - 0.06, flat), -22 * D, 20 * D); }
    }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { gaze.vy += ((yaw - gaze.yaw) * 22 - gaze.vy * 9.4) * h; gaze.vp += ((pitch - gaze.pitch) * 22 - gaze.vp * 9.4) * h; gaze.yaw += gaze.vy * h; gaze.pitch += gaze.vp * h; gaze.chest += (gaze.yaw * 0.14 - gaze.chest) * 2.2 * h; }
    const rest = gaze.yaw - gaze.chest; bones.chest.rotation.y += gaze.chest; bones.neck.rotation.y += rest * 0.34; bones.head.rotation.y += rest * 0.66; bones.neck.rotation.x += gaze.pitch * 0.3; bones.head.rotation.x += gaze.pitch * 0.7;
  }

  const down = new THREE.Vector3(), raised = s => { down.set(0, -1, 0).applyQuaternion(bones['upperLeg' + s].quaternion); return Math.max(0, Math.atan2(down.z, -down.y)); };
  // While you are her, the player's own walking and sitting move her.
  function follow(dt, { player, seating }) {
    if (Math.hypot(player.x - body.x, player.z - body.z) > 0.9 || Math.abs(player.y - body.y) > 1) { springs.reset(); hem.reset(); }
    const { x, y, z, facing, vx, vz, wx, wz, moves } = player; Object.assign(body, { x, y, z, facing, vx, vz, wx, wz, moves }); seat = seating; share = seating?.share ?? 0; up = !!seating?.up;
  }

  let next = 2.2, blink = 0;
  // who: the player's eyes in the world, or null. drive: { player, seating } while you are her.
  function update(dt, who = null, drive = null) {
    if (!drive) body.moves = null;
    if (drive) follow(dt, drive);
    else if (seat) {
      share = clamp(share + (up ? -dt : dt) / SIT, 0, 1); const e = smooth(share), f = seat.from; body.x = f.x + (seat.x - f.x) * e; body.z = f.z + (seat.z - f.z) * e; body.y = f.y + (seat.y - f.y) * e; body.facing = f.facing + turn(seat.facing - f.facing) * e;
      if (up && share === 0) { seat = null; up = false; }
    }
    motion.update(dt, body, seat && { ...seat, share, up }, calm); look(dt, who); knees.update(); closet.update(dt, seat ? clamp(share * 1.5, 0, 1) : 0, calm); group.updateMatrixWorld(true);
    hem.update(dt, [raised('L'), raised('R')], seat ? seat.y + seat.h : null, share, level === 'high' ? calm : 0);
    group.updateMatrixWorld(true); inv.copy(bones.chest.matrixWorld).invert(); springs.update(dt); group.updateMatrixWorld(true);
    if ((next -= dt) < 0) { blink = 0.13; next = Math.random() < 0.15 ? 0.28 : 2.4 + Math.random() * 3.8; } blink -= dt; fig.shut(blink > 0 || !!motion.act?.shut);
  }
  // s: { x, y, z, facing, h, back, wide, front } the middle of the seat, its floor, the cushion's height, how far behind her the back stands, and the cushion's width and front edge.
  const sit = s => { if (seat) return false; const d = 0.36; seat = { pose: 'sit', y: 0, facing: 0, wide: 0.46, front: 0.2, ...s }; seat.from = { x: seat.x + Math.sin(seat.facing) * d, y: seat.y, z: seat.z + Math.cos(seat.facing) * d, facing: seat.facing }; if (Math.hypot(body.x - seat.from.x, body.z - seat.from.z) < 0.6) seat.from = { ...body }; share = 0; up = false; return true; };
  const stand = () => { if (!seat || up) return false; up = true; return true; };
  const again = () => { if (seat) { up = false; motion.state.rising = false; } };      // sits back down when asked halfway up
  const place = (x, y, z, facing) => { Object.assign(body, { x, y, z, facing }); seat = null; share = 0; motion.stand(body); springs.reset(); hem.reset(); };
  // How much work she is: high moves everything, medium keeps the ribbons and the braid, low stops the sway, the ink line and wide turns of the head.
  // Without the hoodie its hood and ribbons need no work, whatever the level.
  const moves = () => springs.only(c => (outfit === 'hoodie' || c.part !== 'hood' && c.part !== 'ribbon') && (level === 'high' || c.part === 'ribbon' || level === 'medium' && c.part === 'braid'));
  // Her arms hang close and her hands lie low, as the short hoodie allows. Everything else is thicker there.
  async function wear(name) { if (!await closet.wear(name)) return false; const lap = name?.outer === 'coat' ? 'coat' : name?.bottom ?? (name?.top === 'yukata' ? 'yukata' : name); outfit = name; const bare = name === 'hoodie'; Object.assign(motion.manner, { hang: M.hang + (bare ? 0 : 8), lapUp: M.lapUp + (bare ? 0 : LAP[lap] ?? 0.042) }); moves(); return true; }
  moves();
  function detail(l) { level = l; moves(); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); }
  return { ...fig, tall: made.k, closet, motion, springs, hem, knees, gaze, body, update, sit, stand, again, place, detail, wear, get outfit() { return outfit; }, get seated() { return !!seat; }, get share() { return share; } };
}
