// 誰在水裏、誰在雪中、誰在火邊：告訴每個人該濕、該積雪，還是該乾。
// Where everybody is in this house, for how wet and how snowed on they get (src/people/soak.js).
//
//   sky.shown: the weather of the moment, hearth.level: how high the fire burns, 0 to 1
//   const weathered = createWeathered(baths, sky, hearth);  weathered.update(dt, figures)     figures: everyone, whether they are in the picture or not: { group, soak }
import { fire } from './layout.js';
import { roomAt } from './world.js';
import { basinOf } from './bath/tub.js';
import { WEATHERS } from './sky/times.js';
import { clamp } from './maths.js';
import { shape } from './land.js';

// 可以改：WARM 是離火多近才乾得快（公尺）。
const WARM = 2.6;
export function createWeathered(baths, sky, hearth) {
  const now = { water: null, snow: 0, warm: 0, cold: false };
  function look({ x, y, z }) {
    now.cold = /^(forest|petyard)$/.test(roomAt(x, y, z).id); now.snow = now.cold && shape.snowy ? sky.shown.flakes * sky.shown.fall / (WEATHERS.storm.flakes * WEATHERS.storm.fall) : 0;
    now.warm = y > 1.9 ? 0 : clamp((WARM - Math.hypot(x - fire.at[0], z - fire.at[2])) / (WARM - 1)) * hearth.level;
    { const w = shape.wet?.(x, z) ?? null; now.water = w !== null && y < w ? w : null; } for (const b of baths.list) { const c = basinOf(b.f); if (b.level > 0.05 && Math.abs(y - b.y) < 0.6 && x > c.x0 - 0.05 && x < c.x1 + 0.05 && z > c.z0 - 0.05 && z < c.z1 + 0.05) now.water = b.y + b.up; }
    return now;
  }
  return { look, update(dt, figures) { for (const f of figures) f.soak?.update(dt, look(f.group.position)); } };
}
