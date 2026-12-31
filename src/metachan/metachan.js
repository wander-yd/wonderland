// Metachan 本人：載入模型，坐、站、走、眨眼、看人。
// Metachan: stands, sits, walks, breathes, blinks, folds and opens her wings, and turns her head to whoever comes near. She walks when you are her.
import { readModel } from '../model.js';
import { buildFigure } from '../people/figure.js';
import { createMotion } from '../people/motion.js';
import { resize, sized, createKnees } from '../shape.js';
import { createSprings } from '../people/springs.js';
import { createBody, raised, chain, roomIn } from '../people/body.js';
import { createSkirt } from './skirt.js';
import { createWings } from './wings.js';
import { createFace } from '../face/face.js';
import { dressUp } from '../wardrobe/wearers.js';
import measured from './measures.js';
import recorded from './gestures.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
import { D, clamp, glide, mix } from '../maths.js';
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/people/motion.js 的 MANNER 上面。
const MANNER = { casual: false, spread: 0.070, toesOut: 0.05, seatThick: 0.105, crouch: 0.0015, step: 0.03, rest: 0.7, pace: 1.5, lift: 0.0045, heel: 0.045, seatOut: 0.050, kneeOut: -0.1, lapOut: 0.085, lapUp: 0.125, lapOver: 0.008, lapAhead: 0.24, lapAlong: 0.55, lapIn: 0.85, lapTurn: 50, lapUneven: 0.02, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 0, reachOut: 0.0, elbow: 7, swing: 0.6 };
// 身高的比例：想要的高度除以模型原本的高度，兩個都連鞋底一起算。只想調自己看到的身高，用捏角色就好。
export const TALL = 1.76 / 1.6;                               // 175 cm and the soles of her shoes, from the 160 cm she was modeled at
// What she can wear. Every piece is a file of its own on the same skeleton as base.json. The layer the dress hides stays with her model (characters/metatron/moving), so the house needn't fetch it.
export const OUTFITS = { dress: { zh: '白裙與短披肩', pieces: ['dress'] } };

export async function createMetachan(ground = () => 0, calm = 1, { shape = null } = {}) {
  const base = new URL('./', import.meta.url).href, load = async n => [n, await readModel(base + n + '.json')];
  const pieces = Object.fromEntries(await Promise.all(['base', ...OUTFITS.dress.pieces].map(load))), data = pieces.base, made = await make('metachan', Object.values(pieces), shape), K = TALL * made.k; for (const n in pieces) resize(pieces[n], K);
  const fig = await buildFigure(pieces, base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }, { back: 'metres' }), { group, bones, at, tips } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, sized(made.manner(MANNER), K)), skirt = createSkirt(fig, data.waist, data.rows, K * made.across), wings = createWings(fig, data.wings);
  group.traverse(o => { if (o.name === 'glow') { o.material.transparent = true; o.material.depthWrite = false; o.renderOrder = 3; } });
  // Another face, other eyes or another skin tone from the character creator is a picture of its own: that one only blinks.
  const face = made.blink ? null : await createFace(fig, 'metachan').catch(e => { console.warn('no moving face:', e); return null; });
  const closet = dressUp(fig, 'metachan', 'dress', made.fit, motion), T = data.trunk, step = T.y[0] - T.y[1];
  const her = createBody(fig, { hand: measured.hand, gestures: recorded, sits: measured.sits, lies: measured.lying, seated: measured.seated, motion, knees, closet, calm, face, long: 1.5, gaze: { most: 50, pull: 18, slow: 8.5 }, blink: { first: 2.6, long: 0.14, twice: 0.12, again: 0.3, least: 2.8, more: 4 } }), { body } = her;

  // Hair stays outside her cape and dress, whose measures the chest carries.
  const read = (list, y) => { const i = clamp((T.y[0] - y) / step, 0, list.length - 1.001), k = Math.floor(i); return list[k] + (list[k + 1] - list[k]) * (i - k); };
  const clear = (gap, most) => (p, i) => {                  // most: how far forward each point of the back hair may come
    const { seat, share } = her; p.applyMatrix4(her.inv).add(at.chest); if (most) p.z = Math.min(p.z, most[i]);
    if (p.y < T.y[0] + 0.02 && p.y > T.y.at(-1)) {
      const w = read(T.w, p.y) + gap, z = p.z - T.z, d = (z > 0 ? read(T.f, p.y) - T.z : T.z - read(T.b, p.y)) + gap;
      if (Math.hypot(p.x / w, z / d) < 1) p.z = T.z + (z > 0 && !most ? d : -d) * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2));
    }
    p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld);
    if (seat && share > 0.4 && p.y < seat.y + seat.h + 0.02 && Math.hypot(p.x - seat.x, p.z - seat.z) < 0.34) p.y = seat.y + seat.h + 0.02;
  };
  const back = (n, count) => clear(0.012, Array.from({ length: count }, (_, i) => (at[n + (i + 1)] ?? tips[n + i]).z + 0.02));
  // The wide cuffs hang from the forearm, whichever way it points; on the lap they lie on the skirt. Over a raised arm they stay up, or they would cover her head.
  // Once her arms have come to rest (people/seated/), cloth that long would reach a hand's length past the fingers and stand out beside the legs. Cloth that lies bunches up, so the cuffs get shorter and keep in line with the arm.
  // 可以改：BUNCH 是手放好以後寬袖口剩多長、多寬（1 是原本的大小）。
  const BUNCH = [0.5, 0.8], laid = () => her.seat && motion.palms?.rests() || 0, bunch = k => { const [long, wide] = BUNCH.map(v => mix(1, v, k)); for (const s of ['L', 'R']) bones[`cuff${s}0`].scale.set(wide, long, wide); };
  const cuff = k => p => {                                  // k: 1 for her left. On the lap a cuff falls over the outside of the thigh.
    const { seat, share } = her; if (!seat || share < 0.3 || laid() > 0.5) return; const s0 = Math.sin(body.facing), c0 = Math.cos(body.facing), dx = p.x - body.x, dz = p.z - body.z, side = (dx * c0 - dz * s0) * k, ahead = dx * s0 + dz * c0, e = glide(clamp((share - 0.3) / 0.6, 0, 1)), top = seat.y + seat.h + 0.24;
    if (ahead < 0.5 && p.y < top && side < 0.27) { const d = (0.27 - side) * e * Math.min(1, (top - p.y) / 0.05); p.x += c0 * d * k; p.z -= s0 * d * k; } if (p.y < seat.y + seat.h + 0.01 && ahead < 0.24 && side < (seat.wide ?? 0.5) / 2 + 0.01) p.y = seat.y + seat.h + 0.01;
  };
  const springs = createSprings(fig, [
    ...(made.hair ? hairChains(made.hair, fig, { calm, room: roomIn(closet), seat: () => her.seat && { ...her.seat, share: her.share } }) : [...[0, 1, 2, 3, 4].map(c => ({ names: chain('back' + c, 4), part: 'back', hair: true, along: 0.7, stiff: 3.0, drag: 0.16, fall: 1.0, sway: 0.13 * calm, limit: 0.8, keep: back('back' + c, 4) })),
    ...['L', 'R'].map(s => ({ names: chain('lock' + s, 2), part: 'lock', along: 0.7, stiff: 3.4, drag: 0.18, fall: 1.4, sway: 0.08 * calm, limit: 0.7, keep: clear(0.006) }))]),
    ...['L', 'R'].map(s => ({ names: chain('cuff' + s, 2), part: 'cuff', along: 0.6, stiff: 0.5, drag: 0.2, fall: 3.2, sway: 0.06 * calm, limit: way => mix(1.9 - 1.5 * glide(clamp((way.y + 0.1) / 0.6, 0, 1)), 0.01, laid()), keep: cuff(s === 'L' ? 1 : -1) })),
  ]);
  springs.guard = motion.guard;

  her.springs = springs; her.reset = () => skirt.reset();
  let time = 0; const spot = { y: 0, z: 0, wide: 0 };
  her.early = dt => { const { seat, share } = her; time += dt; bones.halo.position.y = at.halo.y - at.head.y + Math.sin(time * 0.8) * 0.004 * calm; wings.update(dt, calm, seat ? glide(share) : 0, Math.max(seat?.basin ? 0.56 * glide(share) : 0, 0.86 * motion.lie.back)); };
  her.lies = () => bunch(1); her.cloth = dt => {
    bunch(laid()); const { seat, share } = her, up = s => clamp(raised(bones, s) / (76 * D), 0, 1), free = motion.free && !seat, bent = free ? glide(clamp((Math.min(up('L'), up('R')) - 0.15) / 0.85, 0, 1)) : seat && motion.clip?.running ? glide(clamp(((up('L') + up('R')) / 2 - 0.15) / 0.85, 0, 1)) : up('L'), sat = seat && seat.pose !== 'lie';
    if (seat) { const h = bones.hips.position; spot.y = seat.h - h.y + 0.006; spot.z = (motion.posture?.front ?? (seat.deep ?? 0.44) / 2) - h.z + 0.012; spot.wide = (seat.wide ?? 0.5) / 2; }
    if (closet.own) skirt.update(dt, sat || free ? bent : 0, her.level === 'high' ? calm : 0, sat && share > 0.85 ? spot : null, free ? 1 : seat ? 0 : motion.state.amp);
  };
  // high moves everything; medium keeps cuffs, front locks and back hair but stills the skirt; low also stops the hair, the ink line and wide turns of the head. The cuffs always hang, or they would stand out stiffly.
  function detail(l) { her.level = l; springs.only(l === 'low' ? c => c.part === 'cuff' : null); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); face?.detail(l); }
  return Object.assign(her, fig, { face, tall: made.k, closet, wear: closet.wear, skirt, knees, wings, detail });
}
