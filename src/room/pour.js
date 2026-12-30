// 倒茶：茶壺提起來、傾斜、茶流進杯裏，再放回去。
// Pouring tea. The pot of a look rises, tips over a cup and goes back to its place, with a hand on its handle.
import { smooth } from '../maths.js';

// 可以改：LONG 是整個動作幾秒，TIP 是壺傾斜多少（弧度），HIGH 是壺嘴離杯口多高（公尺）。
const LONG = 4.6, TIP = 0.62, HIGH = 0.05;
// kit: from props(). pot: [x, y, z, material, size], cup: [x, y, z]. side: 1 pours towards the east, -1 towards the west.
export function pour(THREE, kit, { id, pot, cup, side = 1, tea = 0x8a4a22 }) {
  const { part, mat, cyl, use } = kit, [px, py, pz, m, k = 1] = pot, [cx, cy, cz] = cup, F = kit.F;
  const jug = part(px, py, pz, () => kit.pot(px, py, pz, m, k)), wet = mat(tea, { roughness: 0.2, emissive: tea, emissiveIntensity: 0.15 });
  const drink = part(cx, cy, cz, () => cyl(cx, cy, cz, 0.037, 0.037, 0.0015, wet)), jet = part(cx, cy, cz, () => cyl(cx, cy, cz, 0.0028, 0.0034, 1, wet));
  // The end of the spout, tipped, seen from the foot of the pot; and where the pot has to be so that it is over the cup.
  const mouth = a => [side * k * (0.132 * Math.cos(a) + 0.106 * Math.sin(a)), k * (0.106 * Math.cos(a) - 0.132 * Math.sin(a))], [mx, my] = mouth(TIP), over = [cx - mx, cy + 0.055 + HIGH - my, cz]; jug.rotation.order = 'YXZ';
  const start = side < 0 ? Math.PI : 0;
  // Up, across, down to the cup, and the same way back.
  const place = t => {
    const go = t < LONG / 2 ? smooth(t, 0, 1.35) : 1 - smooth(t, LONG - 1.4, LONG - 0.05), up = Math.sin(go * Math.PI) * 0.05;
    return [px + (over[0] - px) * smooth(go, 0.15, 1), py + (over[1] - py) * smooth(go, 0, 0.75) + up, pz + (over[2] - pz) * smooth(go, 0.15, 1)];
  }, tip = t => TIP * smooth(t, 1.2, 1.6) * (1 - smooth(t, 2.95, 3.25));
  let had = false;                                                      // whether tea is in the cup already: then it is filled up again
  return use({
    id, icon: 'tea', zh: () => '倒茶', at: [px, py + 0.1 * k, pz], size: 0.11 * k, steps: 1, near: 0.85, long: LONG, stay: LONG - 0.05, grip: 0.75, palm: () => 'down', sound: () => 'latch',
    hand(t) { const [x, y, z] = place(t), a = tip(t); return [x + side * Math.sin(a) * 0.17 * k, y + Math.cos(a) * 0.17 * k, z]; },
    run(t, n) {
      const [x, y, z] = place(t), a = tip(t), flow = t > 1.5 && t < 3.05, full = !n ? 0 : had ? 1 - 0.35 * smooth(t, 0, 1) * (1 - smooth(t, 1.6, 3.05)) : smooth(t, 1.6, 3.05); if (n && t >= LONG) had = true;
      jug.position.set(x, F + y, z); jug.rotation.set(0, smooth(t, 0.2, 1.1) * (1 - smooth(t, LONG - 1.1, LONG - 0.2)) * start, -a);
      drink.visible = full > 0.02; drink.position.y = F + cy + 0.02 + 0.026 * full; drink.scale.set(0.62 + 0.38 * full, 1, 0.62 + 0.38 * full);
      const from = y + mouth(a)[1], to = cy + 0.02 + 0.026 * full; jet.visible = flow; jet.position.set(x + mouth(a)[0], F + to, z); jet.scale.y = Math.max(0.001, from - to);
    },
    later: [[1.5, 'pour'], [LONG - 0.15, 'latch']],
  });
}
