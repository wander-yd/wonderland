// Coco 本人：載入模型，坐、站、走、眨眼、看人。頭髮、嫩芽、裙子、外套和布袋會跟着擺動。
// Coco: stands, sits, walks, breathes, blinks, and turns to whoever comes near. Hair, sprout, skirt, cardigan and bag swing along.
import { readModel } from '../model.js';
import { buildFigure } from '../people/figure.js';
import { createMotion } from '../people/motion.js';
import { resize, sized, createKnees } from '../shape.js';
import { createSprings } from '../people/springs.js';
import { createFace } from '../face/face.js';
import { createBrows } from './brows.js';
import { createBody, raised, chain, roomIn } from '../people/body.js';
import { createSkirt } from '../lotus/skirt.js';
import { createHem } from '../daisy-home/hem.js';
import { dressUp } from '../wardrobe/wearers.js';
import measured from './measures.js';
import { make } from '../maker/make.js';
import { hairChains } from '../maker/heads.js';
import { D, clamp, glide } from '../maths.js';
// 可以改：這位角色走路和坐下的樣子，只影響這一位。每個數字的意思寫在 src/people/motion.js 的 MANNER 上面。
const MANNER = { casual: false, spread: 0.067, toesOut: 0.05, seatThick: 0.088, crouch: 0.0015, step: 0.033, rest: 1, pace: 1.66, lift: 0.0045, heel: 0.05, seatOut: 0.045, kneeOut: -0.14, lapOut: 0.072, lapUp: 0.128, lapOver: 0.010, lapAhead: 0.150, lapAlong: 0.5, lapIn: 0.75, lapTurn: 58, lapUneven: 0, palm: 75, handSit: 0, handOut: 6, handOver: 0, hang: 3, reachOut: 0.0, elbow: 8, swing: 0.75 };
// 身高的比例，1 是模型原本的大小：赤腳 153 公分，鞋底 4.5 公分。
export const TALL = 1;
// What Coco can wear. Every piece is a file of its own on the skeleton of base.json.
export const OUTFITS = { cardigan: { zh: '藍色針織外套', pieces: ['blouse', 'skirt', 'cardigan', 'shoes', 'bag'] } };

export async function createCoco(ground = () => 0, calm = 1, { shape = null } = {}) {
  const base = new URL('./', import.meta.url).href, load = async n => [n, await readModel(base + n + '.json')], { pieces: worn } = OUTFITS.cardigan;
  const pieces = Object.fromEntries(await Promise.all(['base', ...worn].map(load))), made = await make('coco', Object.values(pieces), shape), K = TALL * made.k; if (K !== 1) for (const n in pieces) resize(pieces[n], K);
  const fig = await buildFigure(pieces, base, made.blink ?? { from: 'face.webp', to: 'shut.webp' }), { group, bones, at, tips } = fig, knees = createKnees(fig), motion = createMotion(fig, ground, sized(made.manner(MANNER), K));
  const skirt = createSkirt(fig, pieces.base.waist, { across: 1.04 * K * made.across, along: 0.97 * K * made.along, rump: 0.01, lap: 0.01 }), hem = createHem(fig, 0.055 * K, 12, 0.38), closet = dressUp(fig, 'coco', 'cardigan', made.fit, motion), room = roomIn(closet);
  // Another face, other eyes or another skin tone from the character creator is a picture of its own: that one only blinks.
  const face = made.blink ? null : await createFace(fig, 'coco', createBrows(fig, K)).catch(e => { console.warn('no moving face:', e); return null; });
  const her = createBody(fig, { hand: measured.hand, motion, knees, closet, calm, face, long: 1.25, gaze: { most: 50, neck: 0.34 } });

  for (const [c, f] of hem.flaps.entries()) { const d = tips['hem' + c].clone().sub(at['hem' + c]); f.rest = Math.atan2(Math.hypot(d.x, d.z), -d.y); }

  // Hair stays outside the body and what is on it, off the seat, and behind the shoulders where it was made to be.
  const outside = (gap, behind = null) => (p, i) => {
    p.applyMatrix4(her.inv).add(at.chest); if (behind) p.z = Math.min(p.z, behind[i]);
    const [wide, front, back] = room(p.y); if (wide) { const own = closet.own ? (behind ? 0.042 : 0.03) * K : 0, w = wide + gap + own, ahead = p.z > 0 && !behind, d = (ahead ? front : -back) + gap + own, r = Math.hypot(p.x / w, p.z / d); if (r < 1) p.z = (ahead ? d : -d) * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2)); }
    p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); const { seat, share } = her; if (seat && share > 0.4 && p.y < seat.y + seat.h + 0.03) p.y = seat.y + seat.h + 0.03;
  };
  // How far back the cardigan with its hood reaches, for each spot of the back: hair hangs outside it, as far off as it was made.
  const CELL = 0.02 * K, shell = new Map(), spot = (x, y) => Math.round(x / CELL) * 1000 + Math.round(y / CELL); {
    const { position: q } = group.getObjectByName('cardigan').geometry.attributes; for (let i = 0; i < q.count; i++) { const z = q.getZ(i); if (z < -0.03 * K) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = spot(q.getX(i) + a * CELL, q.getY(i) + b * CELL); if (!(shell.get(k) < z)) shell.set(k, z); } }
  }
  const off = (n, long = 4) => { const free = Array.from({ length: long }, (_, i) => { const t = at[n + (i + 1)] ?? tips[n + i]; return Math.min((shell.get(spot(t.x, t.y)) ?? 0) - t.z, 0.03 * K); }); return (p, i) => { if (!closet.own) return; p.applyMatrix4(her.inv).add(at.chest); const z = shell.get(spot(p.x, p.y)); if (z !== undefined && p.z < 0.02) p.z = Math.min(p.z, z - free[i]); p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); }; };
  const both = (f, g) => (p, i) => { f(p, i); g(p, i); };
  const back = n => outside(0.024 * K, Array.from({ length: 4 }, (_, i) => (at[n + (i + 1)] ?? tips[n + i]).z + 0.02 * K));
  // The tails of the bow stay on the blouse.
  const front = (p, i) => { p.applyMatrix4(her.inv).add(at.chest); p.z = Math.max(p.z, (at['tie' + (i + 1)] ?? tips['tie' + i]).z); p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); };
  // An arm that swings or reaches forward pushes the bag outwards.
  const palm = at.chest.clone(), ahead = () => her.seat ? 0 : glide(clamp((palm.setFromMatrixPosition(bones.handR.matrixWorld).applyMatrix4(her.inv).z / K - 0.04) / 0.16, 0, 1));
  // The bag hangs from the shoulder. On a seat it lies beside them, on the ground it stands.
  const beside = p => {
    p.applyMatrix4(her.inv).add(at.chest); p.x = Math.min(p.x, -(0.335 + Math.max(0.085 * (her.seat ? her.share : 0), 0.12 * ahead())) * K); p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld);
    const { seat, share } = her, k = Math.max(ground(p.x, p.z, her.body.y), seat && share > 0.3 ? seat.y + seat.h * glide(clamp((share - 0.3) / 0.6, 0, 1)) : -9) + 0.012; p.y = Math.max(p.y, k);
  };
  // The vine and long hair hang in front of a wall beside or behind them, not in it.
  const walls = [], from = { x: 1e9, z: 0 }, clearOf = (p, i, room = 0.025) => {
    const { x, y, z } = her.body; if (Math.hypot(x - from.x, z - from.z) > 0.02) { walls.length = 0; walls.push(...ground.near?.(x, z, y) ?? []); from.x = x; from.z = z; }
    // Out on the side where the body is: a wall is thinner than hair can swing.
    for (const b of walls) {
      if (p.y < b.y0 || p.y > b.y1) continue; const out = [x < b.x0 ? p.x - b.x0 : 9, x > b.x1 ? b.x1 - p.x : 9, z < b.z0 ? p.z - b.z0 : 9, z > b.z1 ? b.z1 - p.z : 9].map(d => d + room * K), least = Math.min(...out), way = out.indexOf(least);
      if (least > 0 && least < 0.3 && p.x > b.x0 - room && p.x < b.x1 + room && p.z > b.z0 - room && p.z < b.z1 + room) p[way < 2 ? 'x' : 'z'] += way % 2 ? least : -least;
    }
  };
  const freeOf = room => (p, i) => clearOf(p, i, room);      // how far the curls of a lock stand off from its joints
  const springs = createSprings(fig, [
    ...(made.hair ? hairChains(made.hair, fig, { calm, room, seat: () => her.seat && { ...her.seat, share: her.share } }) : [
      ...[0, 1, 2, 3, 4].map(c => ({ names: chain('back' + c, 4), part: 'back', hair: true, along: 0.65, stiff: 3.2, drag: 0.16, fall: 1.0, sway: 0.16 * calm, limit: 0.7, keep: both(both(back('back' + c), off('back' + c)), freeOf(0.10)) })),
      ...['L', 'R'].map(s => ({ names: chain('lock' + s, 4), part: 'lock', hair: true, along: 0.65, stiff: 3.6, drag: 0.18, fall: 1.3, sway: 0.12 * calm, limit: 0.6, keep: outside(0.020 * K) })),
      ...['L', 'R'].map(s => ({ names: chain('wisp' + s, 3), part: 'wisp', hair: true, along: 0.65, stiff: 2.6, drag: 0.14, fall: 0.8, sway: 0.28 * calm, limit: 0.7, keep: both(off('wisp' + s, 3), freeOf(0.18)) })) ]),
    { names: ['sprout'], part: 'sprout', along: 0.3, stiff: 11, drag: 0.09, fall: 0, sway: 0.9 * calm, limit: 0.5 },
    { names: chain('tie', 2), part: 'tie', along: 0.6, stiff: 4, drag: 0.2, fall: 0.8, sway: 0.1 * calm, limit: 0.35, keep: front },
    { names: ['bag'], part: 'bag', along: 0.6, stiff: 0.5, drag: 0.10, fall: 5, sway: 0, limit: 0.9, keep: beside, away: true },
    { names: chain('trail', 3), part: 'creeper', along: 0.7, stiff: 1.2, drag: 0.2, fall: 4, sway: 0.1 * calm, limit: 1, keep: clearOf },
  ]);
  springs.guard = motion.guard;

  const least = new Float32Array(12), wide = new Float32Array(12), home = hem.flaps.map(f => f.bone.position.clone());
  her.springs = springs; her.reset = () => { skirt.reset(); hem.reset(); };
  her.cloth = dt => {
    if (!closet.own) return; const { seat, share } = her, up = s => raised(bones, s), free = motion.free && !seat, low = free ? Math.max(motion.state.crouch, Math.min(1, motion.state.fly * 2.5)) : 0, side = s => { const a = up(s); return { k: glide(clamp((a - 0.2) / 1.1, 0, 1)), lap: 90 * D - a }; };
    const thigh = free ? Math.min(up('L'), up('R')) + low * Math.abs(up('L') - up('R')) / 2 : up('L'), open = free ? glide(clamp((thigh - 0.2) / 1.1, 0, 1)) : clamp(thigh / (76 * D), 0, 1), sway = her.level === 'high' ? calm : 0;
    skirt.update(dt, free || seat && seat.pose !== 'lie' ? open : 0, sway, 90 * D - thigh, free ? 1 - low : seat ? 0 : Math.max(motion.state.amp, clamp(Math.max(Math.abs(up('L')), Math.abs(up('R'))) / 0.12, 0, 1)), low ? { w: low, L: side('L'), R: side('R') } : null);
    // Crouching, the cloth beside the thighs stays under the cardigan, whose waist is narrower than a skirt spread on a seat.
    if (low) for (let c = 0; c < 12; c++) for (let i = 1; i < 4; i++) { const p = skirt.now[c][i], over = Math.abs(p.x) - 0.142 * K; if (over > 0) bones[`skirt${c}_${i}`].position.x = p.x = Math.sign(p.x) * (0.142 * K + over * (1 - 0.5 * low)); }
    // The cardigan hangs outside the skirt: each of its flaps stands out as far as the column of cloth under it.
    hem.flaps.forEach((f, c) => { const o = c / 12 * 2 * Math.PI, sn = Math.sin(o), cs = Math.cos(o), at = f.bone.position, far = p => { const out = (p.x - at.x) * sn + (p.z - at.z) * cs + 0.036 * K, down = at.y - p.y; return down > 0.03 ? Math.atan2(out, down) : 0; }; least[c] = seat ? 0 : clamp(Math.max(far(skirt.now[c][2]), far(skirt.now[c][3])) - f.rest, 0, 1.2); });
    // Where thighs or a gathered skirt lie as high as the hem's own joints, turning the flaps is not enough: they also move outwards.
    hem.flaps.forEach((f, c) => { const o = c / 12 * 2 * Math.PI, sn = Math.sin(o), cs = Math.cos(o), at = home[c]; let out = 0; if (!seat) for (const b of [c, (c + 1) % 12, (c + 11) % 12]) for (const p of [skirt.now[b][1], skirt.now[b][2], skirt.now[b][3]]) out = Math.max(out, ((p.x - at.x) * sn + (p.z - at.z) * cs + 0.040 * K) * glide(clamp((p.y - at.y + 0.12 * K) / (0.08 * K), 0, 1))); wide[c] = Math.min(out, 0.11 * K); });
    hem.flaps.forEach((f, c) => { const o = c / 12 * 2 * Math.PI, w = Math.max(wide[c], 0.55 * wide[(c + 1) % 12], 0.55 * wide[(c + 11) % 12]); f.bone.position.x = home[c].x + Math.sin(o) * w; f.bone.position.z = home[c].z + Math.cos(o) * w; });
    hem.update(dt, ['L', 'R'].map(s => Math.max(0, up(s))), seat ? seat.y + seat.h : null, share, sway, least);
  };
  // How much work this is: high moves everything, medium keeps the hair, the bag and the sprout, low also stops those, the ink line and wide turns of the head.
  // The bow, the bag and the vine rest while other clothes are worn.
  const OWN = new Set(['tie', 'bag']), STILL = new Set(['tie']), moves = () => springs.only(c => (closet.own || !OWN.has(c.part)) && (her.level === 'high' || her.level === 'medium' && !STILL.has(c.part)));
  function detail(l) { her.level = l; moves(); group.getObjectByName('ink').visible = l !== 'low'; closet.detail(l); face?.detail(l); }
  async function wear(what) { const on = await closet.wear(what); if (on) moves(); return on; }
  moves(); return Object.assign(her, fig, { face, tall: made.k, closet, skirt, hem, knees, detail, wear });
}
