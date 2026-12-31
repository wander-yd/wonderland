// Lotus 本人：載入模型，坐、站、走、眨眼、看人。
// Lotus: stands, sits, walks, breathes, blinks, and turns her head to whoever comes near. She walks when you are her, not yet on her own.
import { readModel } from '../model.js';
import { buildFigure } from '../people/figure.js';
import { createMotion } from '../people/motion.js';
import { resize, createKnees } from '../shape.js';
import { createSprings } from '../people/springs.js';
import { createBody, raised, chain, roomIn } from '../people/body.js';
import { createSkirt } from './skirt.js';
import { createLongSkirt } from './longskirt.js';
import { createWings } from './wings.js';
import { createFace } from '../face/face.js';
import { dressUp } from '../wardrobe/wearers.js';
import measured from './measures.js';
import recorded from './gestures.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
import { D, clamp, glide } from '../maths.js';
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/people/motion.js 的 MANNER 上面。
const MANNER = { casual: false, spread: 0.0593, toesOut: 0.05, seatThick: 0.0796, crouch: 0.0015, step: 0.035, rest: 1, pace: 1.72, lift: 0.0045, heel: 0.045, seatOut: 0.0373, kneeOut: -0.16, lapOut: 0.0660, lapUp: 0.1390, lapOver: 0.012, lapAhead: 0.1387, lapAlong: 0.5, lapIn: 0.9, lapTurn: 58, lapUneven: 0.02, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 2, reachOut: 0.0, level: 0, elbow: 7, swing: 0.8 };
// 身高的比例：想要的高度除以模型原本的高度，兩個都連鞋底一起算。只想調自己看到的身高，用捏角色就好。
export const TALL = 1.595 / 1.636;                            // 158 cm and the soles of her shoes, from the 162 cm she was modeled at

// Outfits: each is a complete dressed set. The first is what she wears by default.
// her: her own file with the hair laid over this outfit. manner: what these clothes add to the way she holds herself.
export const OUTFITS = [{ id: 'uniform', zh: '校服' }, { id: 'gown', zh: '燕尾蝶禮服', her: 'her-gown', manner: { lapAhead: 0.009 } }];

// build: the folder with her own file (her.json: skeleton, head, hair) and one file for each outfit.
export async function createLotus(ground = () => 0, calm = 1, { outfit = OUTFITS[0].id, build = 'six', shape = null } = {}) {
  const wear = OUTFITS.find(o => o.id === outfit) ?? OUTFITS[0], base = new URL('./', import.meta.url).href, load = n => readModel(`${base}${build}/${n}.json`);
  const [hers, set] = await Promise.all([load(wear.her ?? 'her'), load(wear.id)]), all = { ...set, size: hers.size, bones: [...hers.bones, ...(set.bones ?? [])], parts: [...hers.parts, ...set.parts] }, made = await make('lotus', [all], shape), K = TALL * made.k, data = resize(all, K), across = data.size.across / made.across, along = data.size.along / made.along;
  let manner = { ...MANNER, seatThick: MANNER.seatThick * across, kneel: 0.2579 * across, lapUp: MANNER.lapUp * across + (along - 1) * 0.05, ...(along > K && { kneelUp: 0.0818 * across }), lapOut: MANNER.lapOut * across, lapAhead: MANNER.lapAhead * along }; for (const k in wear.manner) manner[k] = (manner[k] ?? 0) + wear.manner[k]; manner = made.manner(manner);
  const fig = await buildFigure(data, base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group, bones, at, tips } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, manner), floorLong = !!data.rows, skirt = floorLong ? createLongSkirt(fig, data.waist, data.rows, data.size) : data.waist ? createSkirt(fig, data.waist, data.size) : { update() {}, reset() {} }, wings = bones.wingL && createWings(fig);
  // Another face, other eyes or another skin tone from the character creator is a picture of its own: that one only blinks.
  const face = made.blink ? null : await createFace(fig, 'lotus').catch(e => { console.warn('no moving face:', e); return null; });
  const closet = dressUp(fig, 'lotus', wear.id, made.fit, motion);
  // Layers under a skirt are drawn a little further from the eye, so they never come through the cloth where it folds up.
  group.traverse(o => { const k = o.userData.look?.sink; if (!k) return; const first = o.material.onBeforeCompile; o.material.onBeforeCompile = s => { first(s); s.vertexShader = s.vertexShader.replace(/}\s*$/, `gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 + ${k.toFixed(3)} / length(mvPosition.xyz)), 1.0);\n}`); }; });
  // On something low she kneels when you are her, as she does at home.
  const lap = (seat, body, share) => { if (seat.pose !== 'sit' || seat.along || seat.h >= 0.35) return seat; const low = { ...seat, pose: 'kneel', y: seat.y + seat.h, h: 0 }; body.y += seat.h * glide(share); return low; };
  const her = createBody(fig, { hand: measured.hand, gestures: recorded, sits: measured.sits, lies: measured.lying, seated: measured.seated, motion, knees, closet, calm, face, long: 1.15, lap, step: s => s.pose === 'kneel' ? -0.17 : s.step ?? 0.36 }), T = data.trunk, step = T.y[0] - T.y[1];

  // Hair stays outside her jacket. The jacket is the one in the drawing's measures, carried by the chest.
  const read = (list, y) => { const i = clamp((T.y[0] - y) / step, 0, list.length - 1.001), k = Math.floor(i); return list[k] + (list[k + 1] - list[k]) * (i - k); };
  const clear = (gap, most) => (p, i) => {                  // most: how far forward each point of the back hair may come
    const { seat, share } = her; p.applyMatrix4(her.inv).add(at.chest); if (most) p.z = Math.min(p.z, most[i]);
    if (p.y < T.y[0] + 0.02) {
      const room = gap + closet.room, w = read(T.w, p.y) + room, z = p.z - T.z, d = (z > 0 ? read(T.f, p.y) - T.z : T.z - read(T.b, p.y)) + room, r = Math.hypot(p.x / w, z / d);
      if (r < 1) { if (z > 0 && !most && Math.abs(p.x) < w) p.z = T.z + d * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2)); else p.z = T.z - d * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2)); }
    }
    p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld);
    if (seat && share > 0.4 && p.y < seat.y + seat.h + 0.03) p.y = seat.y + seat.h + 0.03;
    if (seat && share > 0.4 && seat.back) { const s0 = Math.sin(seat.facing), c0 = Math.cos(seat.facing), d = (p.x - seat.x) * s0 + (p.z - seat.z) * c0 + seat.back - 0.02; if (d < 0) { p.x -= s0 * d; p.z -= c0 * d; } }      // in front of the chair's back
  };
  const back = (n, count) => clear(0.030, Array.from({ length: count }, (_, i) => (at[n + (i + 1)] ?? tips[n + i]).z + 0.02)), lock = clear(0.026);
  const springs = createSprings(fig, made.hair ? hairChains(made.hair, fig, { calm, room: roomIn(closet), seat: () => her.seat && { ...her.seat, share: her.share } }) : [
    ...[0, 1, 2, 3, 4].map(c => ({ names: chain('back' + c, 3), part: 'back', hair: true, along: 0.65, pace: 0.7, stiff: 3.2, drag: 0.16, fall: 1.0, sway: 0.16 * calm, limit: 0.8, keep: back('back' + c, 3) })),
    ...['L', 'R'].map(s => ({ names: chain('lock' + s, 2), part: 'lock', hair: true, along: 0.65, stiff: 3.4, drag: 0.18, fall: 1.4, sway: 0.12 * calm, limit: 0.7, keep: lock })),
    ...['L', 'R'].map(s => ({ names: chain('wisp' + s, 3), part: 'wisp', hair: true, along: 0.6, stiff: 2.2, drag: 0.12, fall: 0.8, sway: 0.34 * calm, limit: 0.8, keep: back('wisp' + s, 3) })),
  ]);
  springs.guard = motion.guard;

  her.springs = springs; her.reset = () => skirt.reset();
  let tight = 0;      // how far the wings stay folded while she stands, where there is no room for them
  her.cloth = dt => {
    const { seat, share, level } = her, up = s => raised(bones, s), free = motion.free && !seat, low = free ? Math.max(motion.state.crouch, Math.min(1, motion.state.fly * 2.5)) : 0, side = s => { const a = up(s); return { k: glide(clamp((a - 0.2) / 1.1, 0, 1)), lap: 90 * D - a }; };
    // On the way down to a seat or up from it, one knee may be higher than the other, and the front of the skirt lies on the thighs long before the back goes under her.
    const moving = seat && motion.clip?.running, lap = s => { const a = up(s); return { k: glide(clamp(a / (30 * D), 0, 1)), lap: 90 * D - a }; };
    const thigh = free ? Math.min(up('L'), up('R')) + low * Math.abs(up('L') - up('R')) / 2 : moving ? (up('L') + up('R')) / 2 : up('L'), open = free ? glide(clamp((thigh - 0.2) / 1.1, 0, 1)) : clamp(thigh / (76 * D), 0, 1), sway = level === 'high' ? calm : 0;
    if (closet.own) skirt.update(dt, free || seat && seat.pose !== 'lie' ? open : 0, sway, !floorLong ? 90 * D - thigh : free ? { pose: 'sit', h: Math.max(0, bones.hips.position.y - 0.12), own: low > 0 } : seat, free ? floorLong ? 1 : 1 - low : seat ? 0 : motion.state.amp, low ? { w: low, L: side('L'), R: side('R') } : moving && !floorLong ? { w: 1, back: 0, rear: { k: open, lap: 90 * D - thigh }, L: lap('L'), R: lap('R') } : null);
    wings?.update(dt, Math.max(tight, seat ? glide(clamp(share * 1.5, 0, 1)) : 0), sway, motion.lie.wings);
  };
  // How much work she is: high moves everything, medium moves her hair and stills her clothes, low also stops the hair, the ink line and wide turns of the head.
  function detail(l) { her.level = l; springs.only(l === 'low' ? () => false : null); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); face?.detail(l); }
  if (outfit !== wear.id) await closet.wear(outfit);
  return Object.assign(her, fig, { face, keepFolded(k = 0) { tight = k; }, tall: made.k, closet, wear: closet.wear, skirt, knees, detail });
}
