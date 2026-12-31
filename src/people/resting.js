// 躺下或半躺時，讓背貼著床墊或靠背，頭放在枕頭上。
// How somebody rests on what is really there. A seat only says roughly where one lies; mattresses, pillows and people differ. So once per seat this looks for the place along it, the height
// and the lean at which this back touches what is drawn behind it, and the bend of the neck at which this head does. No drawing here.
//
// The heights along the seat come from src/people/under.js, or from any other place that can give them.
//
//   const fitted = createFit(motion)            fitted(seat, dt) => the same seat, moved and with a tilt for the head: what everybody uses, people of the house and models that players bring
//   const fit = rest(heights, seat, shape)     { along, up, lean, tilt } to add to the seat: metres towards the feet, metres, degrees, degrees of the neck and head together
import { clamp, mix, D } from '../maths.js';

// 可以改：SINK 是背陷進床墊多深，HEAD 是頭陷進枕頭多深，SOFT 是半躺時背可以陷進靠背多深，BAG 是陷進懶骨頭多深（它兩邊會鼓起來，太深手臂就不見了），公尺。FAR 是最多往床頭或床尾移多遠。
const SINK = 0.02, HEAD = 0.02, SOFT = 0.09, BAG = 0.06, FAR = { up: -0.42, down: 0.24 };
// 可以改：脖子和頭合起來最多往後仰、往前彎幾度，從背的方向算起。改大了頭會折得不自然。
const NECK = [-17, 42];
export const FROM = -1.4, STEP = 0.03, LONG = 80;      // the heights: so many, so far apart, from here on, in metres along the seat. Seen from the head end
export const WALL = [0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6];      // at which heights over the seat it is looked how far ahead something upright behind it stands (under.js), metres

// How the upper body bends at rest, in degrees from upright, as src/people/motion.js does it: hips, spine, chest, neck, head, each over the one before.
const bends = (lie, lean) => lie ? [-87.3, 0, 4, 7, 10.5] : [-6 - 0.92 * lean, 5 + 0.03 * lean, 2.5 + 0.05 * lean, 0.32 * lean - 1, 0.38 * lean + 1.5];

// Where the pillow is: the first thing that stands out, seen from the head end, up to where it goes down to the mattress. A folded blanket further down is none, nor is a headboard or a ledge behind it. Nothing if all of it is level.
export function pillowOf(under, seat) {
  const n = u => Math.round((u - FROM) / STEP), board = under.findLastIndex((h, i) => i < n(0) && h > seat.h + 0.36), from = under.findIndex((h, i) => i > Math.max(n(-0.5), board) && Math.abs(h - seat.h) < 0.25), bed = [...under.slice(n(0.5), n(0.95))].sort((a, b) => a - b)[7]; if (from < 0) return null;
  let top = -9, first = from; for (let i = from; i < n(0.6); i++) {
    if (under[i] < top - 0.05) { if (under[i] < bed + 0.05) { while (under[first] < Math.min(top, bed + 0.1) - 0.05) first++; return [FROM + first * STEP, FROM + (i - 1) * STEP]; } top = under[i]; } top = Math.max(top, under[i]);      // a second pillow lower down belongs to it
  }
  return null;
}

// The same heights for somebody drawn k times as big, in their own metres. The pillow is looked for in the real ones. Edges stay edges: a headboard and a pillow have nothing halfway between them.
export function resized(under, seat, k) {
  const own = under.map((_, i) => { const n = clamp(((FROM + i * STEP) * k - FROM) / STEP, 0, LONG - 1.001), a = Math.floor(n), low = under[a], high = under[a + 1]; return (Math.abs(high - low) > 0.1 ? n - a < 0.5 ? low : high : mix(low, high, n - a)) / k; });
  own.pillow = pillowOf(under, seat)?.map(u => u / k) ?? null; return own;
}

// shape: { at, back(bone, share), skull, top, seatThick, backThick }: where the joints stand, how thick they are behind these with their clothes on, the back and the top of the head over its joint. size: how many times as big they are drawn: for small models the bed is long and high, so they may move further.
export function rest(under, seat, { at, back, skull, top, seatThick, backThick, size: drawn = 1 }) {
  const size = Math.min(1, drawn), lie = seat.pose === 'lie', flat = !lie && seat.lean > 60, far = lie || flat ? FAR : { up: -0.24, down: 0.12 }, height = u => { const i = clamp((u - FROM) / STEP, 0, LONG - 1.001), n = Math.floor(i); return mix(under[n], under[n + 1], i - n); };
  const bed = lie ? [...under.slice(Math.round((0.5 - FROM) / STEP), Math.round((0.95 - FROM) / STEP))].sort((a, b) => a - b)[7] : undefined;      // how high the mattress is where the legs lie
  const cushion = !lie ? null : under.pillow === undefined ? pillowOf(under, seat) : under.pillow;
  // How far a point is from what is drawn; less than nothing inside it.
  const away = (u, y) => {
    const n = Math.round((u - FROM) / STEP); let best = 0.3 * 0.3;
    for (let i = Math.max(0, n - 8); i < Math.min(LONG - 1, n + 8); i++) { const a = FROM + i * STEP - u, b = under[i] - y, h = under[i + 1] - under[i], k = clamp(-(a * STEP + b * h) / (STEP * STEP + h * h), 0, 1), p = a + STEP * k, q = b + h * k, d = p * p + q * q; if (d < best) best = d; }
    return Math.sqrt(best) * (height(u) > y ? -1 : 1);
  };
  // The points of back and head for a lean and a tilt, seen from the hips: [towards the feet, up].
  const chain = ['hips', 'spine', 'chest', 'neck', 'head'], steps = chain.slice(1).map((n, i) => [at[n].z - at[chain[i]].z, at[n].y - at[chain[i]].y]), behind = Object.fromEntries(['hips', 'spine', 'chest'].map(n => [n, [0.15, 0.5, 0.85].map(s => back(n, s))]));
  function pose(lean, tilt) {
    const a = bends(lie, lean), trunk = [], head = []; let turned = 0, u = 0, y = 0; a[3] += tilt * 0.45; a[4] += tilt * 0.55;
    chain.forEach((n, i) => {
      turned += a[i] * D; const s = Math.sin(turned), c = Math.cos(turned), put = (z, h) => [u + z * c + h * s, y + h * c - z * s];
      if (i < 3) behind[n].forEach((b, k) => trunk.push(put(-b, steps[i][1] * [0.15, 0.5, 0.85][k]))); else if (i === 4) { for (const h of [0.35, 0.5, 0.65]) head.push(put(-skull, top * h)); head.push(put(0, top)); }
      if (i < 4) [u, y] = put(...steps[i]);
    }); return { trunk, head };
  }
  const about = lie ? 0.7 : 0.02, tilts = [], poses = new Map(), of = (lean, tilt) => { const k = lean * 100 + tilt; if (!poses.has(k)) poses.set(k, pose(lean, tilt)); return poses.get(k); }; for (let t = -80; t <= 24; t += 8) tilts.push(t);
  const own = lie ? 0 : seat.lean, leans = lie ? [0] : (flat ? [-4, 0, 4, 8, 12, 14] : [-16, -12, -8, -4, 0, 4, 8, 12, 16]).map(d => own + d).filter(l => l > 10 && l < 90); let best = null, least = Infinity;
  for (let s = far.up / size; s <= far.down / size + 1e-6; s += cushion ? 0.015 : 0.03) for (const lean of leans) {
    const { trunk } = of(lean, 0), hips = about + s; let y, cost = Math.abs(s) * size * (lie || flat ? 0.8 : 1.4) + Math.abs(lean - own) / (flat ? 150 : 35);
    if (lie || flat) { y = -9; for (const [u, h] of trunk) y = Math.max(y, height(hips + u) - SINK - h); let loose = 0; for (const [u, h] of trunk) loose += Math.max(0, y + h - height(hips + u) - 0.03) / trunk.length; cost += 6 * loose; }      // on top of the highest it lies on, and with as much of the back as can be
    else {
      const on = Math.min(height(hips), height(hips + 0.06), height(hips + 0.12)); y = on + mix(seatThick, backThick, lean / 90); let least = 0.3, deep = 0; for (const [u, h] of trunk.slice(3)) { const d = away(hips + u, y + h); least = Math.min(least, d); deep = Math.max(deep, -d); }
      cost += 4 * clamp(least + SINK, 0, 0.2) + 8 * Math.max(0, deep - (seat.floor ? BAG : SOFT));
    }
    if (Math.abs(y - seat.h - (lie ? backThick : mix(seatThick, backThick, own / 90))) > (lie || flat ? 0.2 : 0.08) / size || cost > least) continue;      // that is another thing than the seat
    const [, , , n, h] = bends(lie, lean), low = seat.h + (lie ? backThick : mix(seatThick, backThick, lean / 90)), deep = trunk[7][0]; let first = null, well = Infinity;
    const attempt = tilt => {
      if (n + h + tilt < NECK[0] || n + h + tilt > NECK[1] && tilt > 0) return;
      const { head } = of(lean, tilt), gaps = head.map(([u, h]) => away(hips + u, y + h)), gap = Math.min(gaps[0], gaps[1], gaps[2]), now = cost + Math.abs(tilt) / (lie || flat ? 140 : 70) + (gap < -HEAD ? 12 * (-HEAD - gap) : (lie || flat ? 7 : 4) * Math.min(lie || flat ? 0.3 : 0.12, gap + HEAD)) + 12 * Math.max(0, -gaps[3] - 0.01);
      const u = hips + head[1][0], pillow = cushion ? clamp(1 - Math.max(cushion[0] - u, u - cushion[1] + 0.03) * size / 0.1, 0, 1) : lie ? clamp((height(u) - height(hips + deep)) / 0.05, 0, 1) : 1, all = now + (cushion ? 0.9 : 0.35) * (1 - pillow);
      if (all < well) { well = all; first = tilt; } if (all < least) { least = all; best = { along: s, up: y - low, lean: lean - own, tilt, gap, pillow, bed }; }
    };
    for (const tilt of tilts) attempt(tilt); if (first !== null && well < least + 0.12) { const t = first; for (const d of [-6, -4, -2, 2, 4, 6]) attempt(t + d); }      // roughly, then finely where it is good
  }
  return best;
}

// A little up or down the seat, and the neck to the pillow. Worked out once for a seat, and again when furniture or clothes change.
// more: () => { back, top, size }, for whoever has a head or a size of another kind than the people of the house: how far the head reaches behind its joint and over it, and size as in rest().
export function createFit(motion, more = () => ({ back: motion.guard.skull.back, top: 0.21 * motion.size })) {
  const { manner: M, rig } = motion; let fit = null, on = null, clothes = null, again = 0;
  return (seat, dt = 0) => {
    const { guard, ground } = motion; if (seat.pose !== 'lie' && seat.pose !== 'lounge' || !guard || !ground?.under) return seat; const key = seat.at ?? `${seat.x},${seat.z}`;
    if (key !== on || (again -= dt) < 0) {
      const same = on; on = key; again = 1;
      if (!(seat.rolling && fit)) {
        const under = ground.under(seat), { back, top, size } = more(), worn = `${guard.girth.side}${back}`;
        if (same !== key || !fit || under !== fit.under || worn !== clothes) { clothes = worn; fit = { along: 0, up: 0, lean: 0, tilt: 0, ...rest(under, seat, { at: rig.at, back: guard.rear, skull: back, top, seatThick: M.seatThick, backThick: M.backThick, size }), under }; }
      }
    }
    if (!fit) return seat; const flat = seat.roll === undefined ? 1 : Math.max(0, Math.cos(seat.roll)), along = seat.roll === undefined ? fit.along : 0;      // whoever rolls about stays where they are, only the head goes down
    return { ...seat, place: seat, x: seat.x + Math.sin(seat.facing) * along, z: seat.z + Math.cos(seat.facing) * along, h: seat.h + fit.up * flat, ...seat.lean !== undefined && { lean: seat.lean + fit.lean }, tilt: fit.tilt * flat, along: seat.along, bed: fit.bed };
  };
}
