// Daisy 本人：載入模型，坐、站、走、眨眼、看人。
// Daisy: stands, sits, walks, breathes, blinks, and turns her head to whoever comes near. She walks when you are her, not on her own. No speech.
import { readModel } from '../model.js';
import { buildFigure } from '../people/figure.js';
import { createMotion } from '../people/motion.js';
import { resize, sized, createKnees } from '../shape.js';
import { createSprings } from '../people/springs.js';
import { createBody, raised, chain, roomIn } from '../people/body.js';
import { createHem } from './hem.js';
import { createFace } from '../face/face.js';
import { dressUp } from '../wardrobe/wearers.js';
import measured from './measures.js';
import recorded from './gestures.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
import { withHead } from '../people/newer.js';
import person from './person.js';
import { clamp, glide } from '../maths.js';
// Her own numbers; the rest of the movement is shared with Wander and Lotus.
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/people/motion.js 的 MANNER 上面。
const MANNER = { casual: false, spread: 0.072, stand: 0.062, ahead: -0.010, straight: 0.9995, toesOut: 0.06, seatThick: 0.085, crouch: 0, step: 0.03, rest: 1, pace: 1.78, lift: 0.0045, heel: 0.085, seatOut: 0.075, kneeOut: -0.05, lapOut: 0.115, lapUp: 0.150, lapOver: 0.004, lapAhead: 0.200, lapAlong: 0.66, lapIn: 0.05, lapTurn: 24, lapUneven: 0.03, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 0, reachOut: 0.03, elbow: 7 };
// What she can wear. Every piece is a file of its own on the same skeleton; see OUTFITS.md for adding one.
export const OUTFITS = { hoodie: { zh: '長外套', pieces: ['boots', 'legwear', 'hoodie'] }, base: { zh: '底層', pieces: ['boots', 'legwear'] } };

export async function createDaisy(ground = () => 0, calm = 1, { shape = null } = {}) {
  const base = new URL('./', import.meta.url).href, read = async n => [n, await readModel(base + n + '.json')];
  const pieces = Object.fromEntries(await Promise.all(['base', ...new Set(Object.values(OUTFITS).flatMap(o => o.pieces))].map(read))), fresh = await withHead(person, pieces.base, shape), made = await make('daisy', Object.values(pieces), shape), M = sized(made.manner(MANNER), made.k); if (made.k !== 1) for (const n in pieces) resize(pieces[n], made.k);
  const fig = await buildFigure(pieces, base, made.blink ?? fresh?.blink ?? { from: 'face.webp', to: 'shut.webp' }, { back: 'clip' }), { group, bones, at } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, M), hem = createHem(fig);
  // Another face, other eyes or another skin tone from the character creator is a picture of its own: that one only blinks.
  const face = made.blink ? null : await createFace(fig, fresh?.face ?? 'daisy').catch(e => { console.warn('no moving face:', e); return null; });
  if (fresh) fig.folds = [fresh.face];
  fig.wear(OUTFITS.hoodie.pieces); const closet = dressUp(fig, 'daisy', 'hoodie', made.fit, motion); let outfit = 'hoodie';
  const her = createBody(fig, { hand: measured.hand, gestures: recorded, sits: measured.sits, lies: measured.lying, motion, knees, closet, calm, face, long: 1.2, seat: { wide: 0.46, front: 0.2 }, step: () => 0.36, gaze: { most: 54, neck: 0.34, chest: 0.14 } });      // when the head can't turn far enough the chest helps a little

  // Ribbons stay off the floor and lie on the seat; the braid stays in the hood; the ends of her hair stay outside her neck.
  const onto = (p, i) => {
    const { seat, share } = her; p.y = Math.max(p.y, her.body.y + 0.012); if (!seat || share < 0.3) return;
    const s = Math.sin(seat.facing), c = Math.cos(seat.facing), dx = p.x - seat.x, dz = p.z - seat.z, side = dx * c - dz * s, ahead = dx * s + dz * c, top = seat.y + seat.h * glide(clamp((share - 0.3) / 0.6, 0, 1)) + 0.008;
    if (Math.abs(side) < seat.wide / 2 + 0.01 && ahead > -(seat.back ?? 0.25) && ahead < seat.front + 0.01 && p.y < top || i === 0 && p.y < top && Math.abs(side) < seat.wide / 2 + 0.10) { if (i === 0) { p.y = top; return; } const out = seat.wide / 2 + 0.01 - Math.abs(side), k = Math.sign(side) || 1; if (out < 0.05 && p.y < top - 0.04) { p.x += c * k * out; p.z -= s * k * out; } else p.y = top; }
  };
  const nest = p => { p.applyMatrix4(her.inv).add(at.chest); p.x = clamp(p.x, -0.035, 0.065); p.z = clamp(p.z, -0.085 - closet.room * 2, -0.062 - closet.room * 1.3); p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); };
  const neck = p => { p.applyMatrix4(her.inv).add(at.chest); const x = p.x, z = p.z - at.neck.z, r = Math.hypot(x, z); if (r < 0.062) { p.x = x / r * 0.062; p.z = at.neck.z + z / r * 0.062; } p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); };
  const springs = createSprings(fig, [
    ...(made.hair ? hairChains(made.hair, fig, { calm, room: roomIn(closet), seat: () => her.seat && { ...her.seat, share: her.share } }) : [...[0, 1, 2, 3, 4, 5].map(i => ({ names: ['bob' + i], part: 'bob', hair: true, along: 0.5, stiff: 12, drag: 0.15, fall: 0.8, sway: 0.5 * calm, limit: 0.42, keep: neck })),
    { names: chain('braid', 3), part: 'braid', hair: true, along: 0.5, stiff: 3.4, drag: 0.22, fall: 0.8, sway: 0.08 * calm, limit: 0.7, keep: (p, i) => nest(p) }]),
    { names: ['hood'], part: 'hood', stiff: 9, drag: 0.24, fall: 0.6, sway: 0.10 * calm, limit: 0.12 },
    ...['La', 'Ra', 'Lb', 'Rb'].map((r, i) => ({ names: chain('ribbon' + r, 4), part: 'ribbon', along: 0.5, stiff: 0.35, drag: 0.12, fall: 2.2, sway: (r[1] === 'a' ? 0.20 : 0.28) * calm, limit: 2, keep: onto })),
  ]);
  springs.guard = motion.guard;

  her.springs = springs; her.reset = () => hem.reset();
  her.cloth = dt => { const { seat, share } = her; hem.update(dt, ['L', 'R'].map(s => Math.max(0, raised(bones, s))), seat ? seat.y + seat.h : null, share, her.level === 'high' ? calm : 0); };
  // How much work she is: high moves everything, medium stills only the hem, low also stops the hair, the ink line and wide turns of the head.
  // Without the hoodie its hood and ribbons need no work, whatever the level.
  const moves = () => springs.only(c => (outfit === 'hoodie' || c.part !== 'hood' && c.part !== 'ribbon') && (her.level !== 'low' || c.part === 'ribbon'));
  async function wear(name) { if (!await closet.wear(name)) return false; outfit = name; moves(); return true; }
  moves();
  function detail(l) { her.level = l; moves(); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); face?.detail(l); }
  Object.assign(her, fig, { face, tall: made.k, closet, hem, knees, detail, wear }); return Object.defineProperty(her, 'outfit', { get: () => outfit });
}
