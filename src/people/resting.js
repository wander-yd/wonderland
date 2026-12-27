// 躺下或半躺時，讓背貼著床墊或靠背，頭放在枕頭上。
// How somebody rests on what is really there. A seat only says roughly where one lies; mattresses, pillows and people differ. So once per seat this looks for the place along it, the height
// and the lean at which this back touches what is drawn behind it, and the bend of the neck at which this head does. No drawing here.
//
// The heights along the seat come from src/people/under.js, or from any other place that can give them.
//
//   const fit = rest(heights, seat, shape)     { along, up, lean, tilt } to add to the seat: metres towards the feet, metres, degrees, degrees of the neck and head together
import { clamp, mix, D } from '../maths.js';

// 可以改：SINK 是背陷進床墊多深，HEAD 是頭陷進枕頭多深，SOFT 是半躺時背可以陷進靠背或懶骨頭多深，公尺。FAR 是最多往床頭或床尾移多遠。
const SINK = 0.02, HEAD = 0.02, SOFT = 0.09, FAR = { up: -0.42, down: 0.24 };
// 可以改：脖子和頭合起來最多往後仰、往前彎幾度，從背的方向算起。改大了頭會折得不自然。
const NECK = [-17, 42];
export const FROM = -1.4, STEP = 0.03, LONG = 80;      // the heights: so many, so far apart, from here on, in metres along the seat. Seen from the head end

// How the upper body bends at rest, in degrees from upright, as src/people/motion.js does it: hips, spine, chest, neck, head, each over the one before.
const bends = (lie, lean) => lie ? [-87.3, 0, 4, 7, 10.5] : [-6 - 0.92 * lean, 5 + 0.03 * lean, 2.5 + 0.05 * lean, 0.32 * lean - 1, 0.38 * lean + 1.5];

// shape: { at, back(bone, share), skull, top, seatThick, backThick }: where the joints stand, how thick they are behind these with their clothes on, the back and the top of the head over its joint.
export function rest(under, seat, { at, back, skull, top, seatThick, backThick }) {
  const lie = seat.pose === 'lie', flat = !lie && seat.lean > 60, far = lie || flat ? FAR : { up: -0.24, down: 0.12 }, height = u => { const i = clamp((u - FROM) / STEP, 0, LONG - 1.001), n = Math.floor(i); return mix(under[n], under[n + 1], i - n); };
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
  for (let s = far.up; s <= far.down + 1e-6; s += 0.03) for (const lean of leans) {
    const { trunk } = of(lean, 0), hips = about + s; let y, cost = Math.abs(s) * (lie || flat ? 0.8 : 1.4) + Math.abs(lean - own) / (flat ? 150 : 35);
    if (lie || flat) { y = -9; for (const [u, h] of trunk) y = Math.max(y, height(hips + u) - SINK - h); let loose = 0; for (const [u, h] of trunk) loose += Math.max(0, y + h - height(hips + u) - 0.03) / trunk.length; cost += 6 * loose; }      // on top of the highest it lies on, and with as much of the back as can be
    else {
      const on = Math.min(height(hips), height(hips + 0.06), height(hips + 0.12)); y = on + mix(seatThick, backThick, lean / 90); let least = 0.3, deep = 0; for (const [u, h] of trunk.slice(3)) { const d = away(hips + u, y + h); least = Math.min(least, d); deep = Math.max(deep, -d); }
      cost += 4 * clamp(least + SINK, 0, 0.2) + 8 * Math.max(0, deep - SOFT);
    }
    if (Math.abs(y - seat.h - (lie ? backThick : mix(seatThick, backThick, own / 90))) > 0.14 || cost > least) continue;      // that is another thing than the seat
    const [, , , n, h] = bends(lie, lean), low = seat.h + (lie ? backThick : mix(seatThick, backThick, lean / 90)), deep = trunk[7][0]; let first = null, well = Infinity;
    const attempt = tilt => {
      if (n + h + tilt < NECK[0] || n + h + tilt > NECK[1] && tilt > 0) return;
      const { head } = of(lean, tilt), gaps = head.map(([u, h]) => away(hips + u, y + h)), gap = Math.min(gaps[0], gaps[1], gaps[2]), now = cost + Math.abs(tilt) / (lie || flat ? 140 : 70) + (gap < -HEAD ? 12 * (-HEAD - gap) : (lie || flat ? 7 : 4) * Math.min(lie || flat ? 0.3 : 0.12, gap + HEAD)) + 12 * Math.max(0, -gaps[3] - 0.01);
      const pillow = lie ? clamp((height(hips + head[1][0]) - height(hips + deep)) / 0.05, 0, 1) : 1, all = now + 0.35 * (1 - pillow);
      if (all < well) { well = all; first = tilt; } if (all < least) { least = all; best = { along: s, up: y - low, lean: lean - own, tilt, gap, pillow }; }
    };
    for (const tilt of tilts) attempt(tilt); if (first !== null && well < least + 0.12) { const t = first; for (const d of [-6, -4, -2, 2, 4, 6]) attempt(t + d); }      // roughly, then finely where it is good
  }
  return best;
}
