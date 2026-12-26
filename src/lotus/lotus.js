// Lotus 本人：載入模型，坐、站、走、眨眼、看人。
// Lotus: stands, sits, walks, breathes, blinks, and turns her head to whoever comes near. She walks when you are her, not yet on her own.
import { readModel } from '../model.js';
import * as THREE from 'three';
import { buildFigure } from '../wander/figure.js';
import { createMotion } from '../wander/motion.js';
import { resize, createKnees } from '../shape.js';
import { createSprings } from '../wander/springs.js';
import { createSkirt } from './skirt.js';
import { createLongSkirt } from './longskirt.js';
import { createWings } from './wings.js';
import { dressUp } from '../wardrobe/wearers.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/wander/motion.js 的 MANNER 上面。
const MANNER = { casual: false, spread: 0.0593, toesOut: 0.05, seatThick: 0.0796, crouch: 0.0015, step: 0.035, rest: 1, pace: 1.72, lift: 0.0045, heel: 0.045, seatOut: 0.0373, kneeOut: -0.16, lapOut: 0.0660, lapUp: 0.1390, lapOver: 0.012, lapAhead: 0.1387, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 2, reachOut: 0.0, level: 0, elbow: 7, swing: 0.8 };
// 身高的比例：想要的高度除以模型原本的高度，兩個都連鞋底一起算。只想調自己看到的身高，用捏角色就好。
export const TALL = 1.595 / 1.636;                            // 158 cm and the soles of her shoes, from the 162 cm she was modeled at
const NEAR = 3.2, SEES = 115 * D, SIT = 1.15;           // how close, how far round, and how many seconds sitting down takes

// Outfits: each is a complete dressed set. The first is what she wears by default.
// her: her own file with the hair laid over this outfit. manner: what these clothes add to the way she holds herself.
export const OUTFITS = [{ id: 'uniform', zh: '校服' }, { id: 'gown', zh: '燕尾蝶禮服', her: 'her-gown', manner: { lapAhead: 0.009 } }];

// build: the folder with her own file (her.json: skeleton, head, hair) and one file for each outfit.
export async function createLotus(ground = () => 0, calm = 1, { outfit = OUTFITS[0].id, build = 'six', shape = null } = {}) {
  const wear = OUTFITS.find(o => o.id === outfit) ?? OUTFITS[0], base = new URL('./', import.meta.url).href, load = n => readModel(`${base}${build}/${n}.json`);
  const [her, set] = await Promise.all([load(wear.her ?? 'her'), load(wear.id)]), all = { ...set, size: her.size, bones: [...her.bones, ...(set.bones ?? [])], parts: [...her.parts, ...set.parts] }, made = await make('lotus', [all], shape), K = TALL * made.k, data = resize(all, K), across = data.size.across / made.across, along = data.size.along / made.along;
  let manner = { ...MANNER, seatThick: MANNER.seatThick * across, kneel: 0.2579 * across, lapUp: MANNER.lapUp * across + (along - 1) * 0.05, ...(along > K && { kneelUp: 0.0818 * across }), lapOut: MANNER.lapOut * across, lapAhead: MANNER.lapAhead * along }; for (const k in wear.manner) manner[k] = (manner[k] ?? 0) + wear.manner[k]; manner = made.manner(manner);
  const fig = await buildFigure(data, base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group, bones, at, tips } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, manner), floorLong = !!data.rows, skirt = floorLong ? createLongSkirt(fig, data.waist, data.rows, data.size) : data.waist ? createSkirt(fig, data.waist, data.size) : { update() {}, reset() {} }, wings = bones.wingL && createWings(fig);
  const closet = dressUp(fig, 'lotus', wear.id, made.fit, motion);
  // Layers under a skirt are drawn a little further from the eye, so they never come through the cloth where it folds up.
  group.traverse(o => { const k = o.userData.look?.sink; if (!k) return; const first = o.material.onBeforeCompile; o.material.onBeforeCompile = s => { first(s); s.vertexShader = s.vertexShader.replace(/}\s*$/, `gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 + ${k.toFixed(3)} / length(mvPosition.xyz)), 1.0);\n}`); }; });
  const body = { x: 0, y: 0, z: 0, facing: 0 }, T = data.trunk, step = T.y[0] - T.y[1], inv = new THREE.Matrix4(), hipInv = new THREE.Matrix4(); let seat = null, share = 0, up = false, level = 'high';

  // Hair stays outside her jacket. The jacket is the one in the drawing's measures, carried by the chest.
  const read = (list, y) => { const i = clamp((T.y[0] - y) / step, 0, list.length - 1.001), k = Math.floor(i); return list[k] + (list[k + 1] - list[k]) * (i - k); };
  const clear = (gap, most) => (p, i) => {                  // most: how far forward each point of the back hair may come
    p.applyMatrix4(inv).add(at.chest); if (most) p.z = Math.min(p.z, most[i]);
    if (p.y < T.y[0] + 0.02) {
      const room = gap + closet.room, w = read(T.w, p.y) + room, z = p.z - T.z, d = (z > 0 ? read(T.f, p.y) - T.z : T.z - read(T.b, p.y)) + room, r = Math.hypot(p.x / w, z / d);
      if (r < 1) { if (z > 0 && !most && Math.abs(p.x) < w) p.z = T.z + d * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2)); else p.z = T.z - d * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2)); }
    }
    p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld);
    if (seat && share > 0.4 && p.y < seat.y + seat.h + 0.03) p.y = seat.y + seat.h + 0.03;
    if (seat && share > 0.4 && seat.back) { const s0 = Math.sin(seat.facing), c0 = Math.cos(seat.facing), d = (p.x - seat.x) * s0 + (p.z - seat.z) * c0 + seat.back - 0.02; if (d < 0) { p.x -= s0 * d; p.z -= c0 * d; } }      // in front of the chair's back
  };
  const back = (n, count) => clear(0.030, Array.from({ length: count }, (_, i) => (at[n + (i + 1)] ?? tips[n + i]).z + 0.02)), lock = clear(0.026), chain = (n, count) => Array.from({ length: count }, (_, i) => n + i);
  const room = y => closet.body.wide(y / closet.scale).map((v, i) => v * closet.scale + (i === 2 ? -closet.room : closet.room));
  const springs = createSprings(fig, made.hair ? hairChains(made.hair, fig, { calm, room, seat: () => seat && { ...seat, share } }) : [
    ...[0, 1, 2, 3, 4].map(c => ({ names: chain('back' + c, 3), part: 'back', along: 0.65, stiff: 3.2, drag: 0.16, fall: 1.0, sway: 0.16 * calm, limit: 0.8, keep: back('back' + c, 3) })),
    ...['L', 'R'].map(s => ({ names: chain('lock' + s, 2), part: 'lock', along: 0.65, stiff: 3.4, drag: 0.18, fall: 1.4, sway: 0.12 * calm, limit: 0.7, keep: lock })),
    ...['L', 'R'].map(s => ({ names: chain('wisp' + s, 3), part: 'wisp', along: 0.6, stiff: 2.2, drag: 0.12, fall: 0.8, sway: 0.34 * calm, limit: 0.8, keep: back('wisp' + s, 3) })),
  ]);
  springs.guard = motion.guard;

  // Looking: the head follows within what a neck can do, the eyes are painted, so the head does all of it.
  const gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0, on: false, allow: true }, eye = new THREE.Vector3(), q = new THREE.Quaternion();
  function look(dt, who) {
    if (motion.hold || motion.live?.head) { Object.assign(gaze, { yaw: 0, pitch: 0, vy: 0, vp: 0 }); return; }      // posed by hand: the head stays as it was put
    let yaw = 0, pitch = 0; gaze.on = false;
    if (who && gaze.allow) {
      bones.head.getWorldPosition(eye); const dx = who.x - eye.x, dz = who.z - eye.z, flat = Math.hypot(dx, dz), a = turn(Math.atan2(dx, dz) - body.facing);
      if (flat < NEAR && Math.abs(a) < SEES) { gaze.on = true; const most = (level === 'low' ? 28 : 52) * D; yaw = clamp(a, -most, most); pitch = clamp(-Math.atan2(who.y - eye.y - 0.06, flat), -22 * D, 20 * D); }
    }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { gaze.vy += ((yaw - gaze.yaw) * 22 - gaze.vy * 9.4) * h; gaze.vp += ((pitch - gaze.pitch) * 22 - gaze.vp * 9.4) * h; gaze.yaw += gaze.vy * h; gaze.pitch += gaze.vp * h; }
    bones.neck.rotation.y += gaze.yaw * 0.32; bones.head.rotation.y += gaze.yaw * 0.68; bones.neck.rotation.x += gaze.pitch * 0.3; bones.head.rotation.x += gaze.pitch * 0.7;
  }

  // While you are her, the player's own walking and sitting move her.
  function follow(dt, { player, seating }) {
    if (Math.hypot(player.x - body.x, player.z - body.z) > 0.9 || Math.abs(player.y - body.y) > 1) { springs.reset(); skirt.reset(); }
    const { x, y, z, facing, vx, vz, wx, wz, moves } = player; Object.assign(body, { x, y, z, facing, vx, vz, wx, wz, moves }); seat = seating; share = seating?.share ?? 0; up = !!seating?.up;
    if (seat?.pose === 'sit' && !seat.along && seat.h < 0.35) { seat = { ...seat, pose: 'kneel', y: seat.y + seat.h, h: 0 }; body.y += (seat.y - y) * smooth(share); }      // on something low she kneels, as she does at home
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
    const raised = s => { const v = eye.set(0, -1, 0).applyQuaternion(bones['upperLeg' + s].quaternion); return Math.atan2(v.z, -v.y); }, free = motion.free && !seat, low = free ? Math.max(motion.state.crouch, Math.min(1, motion.state.fly * 2.5)) : 0, side = s => { const a = raised(s); return { k: smooth(clamp((a - 0.2) / 1.1, 0, 1)), lap: 90 * D - a }; }, thigh = free ? Math.min(raised('L'), raised('R')) + low * Math.abs(raised('L') - raised('R')) / 2 : raised('L'), open = free ? smooth(clamp((thigh - 0.2) / 1.1, 0, 1)) : clamp(thigh / (76 * D), 0, 1);
    if (closet.own) skirt.update(dt, free || seat && seat.pose !== 'lie' ? open : 0, level === 'high' ? calm : 0, !floorLong ? 90 * D - thigh : free ? { pose: 'sit', h: Math.max(0, bones.hips.position.y - 0.12), own: low > 0 } : seat, free ? floorLong ? 1 : 1 - low : seat ? 0 : motion.state.amp, low ? { w: low, L: side('L'), R: side('R') } : null); wings?.update(dt, Math.max(tight, seat ? smooth(clamp(share * 1.5, 0, 1)) : 0), level === 'high' ? calm : 0);
    group.updateMatrixWorld(true); inv.copy(bones.chest.matrixWorld).invert(); springs.update(dt, seat && { basin: seat.basin, share }); group.updateMatrixWorld(true);
    if ((next -= dt) < 0) { blink = 0.13; next = Math.random() < 0.15 ? 0.28 : 2.4 + Math.random() * 3.8; } blink -= dt; fig.shut(blink > 0 || !!motion.act?.shut);
  }
  // s: { x, y, z, facing, h, back } the middle of the seat, its floor, the height of the cushion, and how far behind her the chair's back stands.
  const sit = s => { if (seat) return false; const d = s.pose === 'kneel' ? -0.17 : s.step ?? 0.36; seat = { pose: 'sit', y: 0, facing: 0, ...s }; seat.from = { x: seat.x + Math.sin(seat.facing) * d, y: seat.y, z: seat.z + Math.cos(seat.facing) * d, facing: seat.facing }; if (Math.hypot(body.x - seat.from.x, body.z - seat.from.z) < 0.6) seat.from = { ...body }; share = 0; up = false; return true; };
  const stand = () => { if (!seat || up) return false; up = true; return true; };
  const again = () => { if (seat) { up = false; motion.state.rising = false; } };      // sits back down when asked halfway up
  const place = (x, y, z, facing) => { Object.assign(body, { x, y, z, facing }); seat = null; share = 0; motion.stand(body); springs.reset(); skirt.reset(); };
  // How much work she is: high moves everything, medium keeps her front locks and drops the rest of the sway, low also stops those, the ink line and wide turns of the head.
  function detail(l) { level = l; springs.only(l === 'high' ? null : l === 'medium' ? c => c.part !== 'wisp' : () => false); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); }
  let tight = 0;      // how far the wings stay folded while she stands, where there is no room for them
  if (outfit !== wear.id) await closet.wear(outfit);
  return { keepFolded(k = 0) { tight = k; }, ...fig, tall: made.k, closet, wear: closet.wear, motion, springs, skirt, knees, gaze, body, update, sit, stand, again, place, detail, get seated() { return !!seat; }, get share() { return share; } };
}
