// 唱片機的樣子：矮櫃、唱盤、唱臂和櫃子裏的唱片。
// The record player in the living room: a low cabinet with sleeves, the platter and the arm. The last two move (src/moving.js); music.js turns them.
// It stands where src/layout.js puts the furniture of the kind 'record', with its back to the north wall.
import { FLOOR_Y, furniture } from '../layout.js';

const f = furniture.find(q => q.k === 'record'), [x, z, w, d] = f.r, y = FLOOR_Y[f.f], TOP = y + f.h, DECK = TOP + 0.095;
const DISC = [x + 0.38, DECK, z + 0.21], ARM = [x + 0.63, DECK, z + 0.1];
export const RECORD = { at: [DISC[0], DECK + 0.05, DISC[2]], hand: [ARM[0] - 0.02, DECK + 0.05, z + 0.3], box: [x, y, z, x + w, DECK + 0.08, z + d], floor: y };
// How far the arm swings from its rest to the first groove, and on to the last, in radians.
export const SWING = [0.63, 1.02];

export function recordShapes(s, C) {
  const no = { shade: false }, X = x + w, Z = z + d, t = 0.03, low = y + 0.14, mid = x + w * 0.52;
  for (const a of [x + 0.05, X - 0.09]) for (const b of [z + 0.04, Z - 0.08]) s.box(a, y, b, a + 0.04, low, b + 0.04, 'timber', C.dark, no);
  s.box(x, low, z, X, low + t, Z, 'oak', C.oak); s.box(x, TOP - t, z, X, TOP, Z, 'oak', C.oak); s.box(x, low + t, z, X, TOP - t, z + 0.02, 'timber', C.dark, no);
  for (const a of [x, mid, X - t]) s.box(a, low + t, z + 0.02, a + t, TOP - t, Z, 'oak', C.oak, no);
  // The sleeves, some of them leaning out a little, and a small stack beside the player.
  const COLOURS = [0x7c2f33, 0xd8c9a8, 0x3f5a4f, 0xb4763a, 0x2f4058, 0xc9b48c, 0x5c3a46, 0x8d9a7c, 0x4a3328, 0xa8503c]; let i = 0;
  for (const [a, b] of [[x + t + 0.01, mid - 0.05], [mid + t + 0.01, X - t - 0.08]]) for (let p = a; p < b; p += 0.017 + 0.008 * ((i * 7) % 3)) { const out = ((i * 5) % 4) * 0.008; s.box(p, low + t, z + 0.06, p + 0.012, low + t + 0.315, Z - 0.05 + out, 'plain', COLOURS[i++ % COLOURS.length], no); }
  s.box(X - 0.27, TOP, z + 0.06, X - 0.03, TOP + 0.012, z + 0.3, 'plain', 0x7c2f33, no); s.box(X - 0.265, TOP + 0.012, z + 0.075, X - 0.035, TOP + 0.022, z + 0.305, 'plain', 0xd8c9a8, no);
  // The deck.
  s.box(x + 0.16, TOP + 0.012, z + 0.03, x + 0.71, TOP + 0.075, Z - 0.03, 'timber', C.dark, no); s.box(x + 0.17, TOP + 0.075, z + 0.04, x + 0.70, TOP + 0.08, Z - 0.04, 'plain', 0x2b2622, no);
  for (const [a, b] of [[0.18, 0.05], [0.67, 0.05], [0.18, 0.35], [0.67, 0.35]]) s.lathe(x + a, z + b, [[0.014, TOP], [0.014, TOP + 0.014]], 'plain', 0x1c1a19, 10);
  s.lathe(x + 0.655, Z - 0.075, [[0.013, TOP + 0.08], [0.013, TOP + 0.095], [0, TOP + 0.095]], 'plain', C.brass, 14);
  const [cx, , cz] = DISC, [ax, , az] = ARM;
  s.moving('record', DISC, () => {
    s.lathe(cx, cz, [[0.148, DECK - 0.014], [0.152, DECK - 0.002], [0.15, DECK]], 'plain', 0x8c8880, 36); s.lathe(cx, cz, [[0.15, DECK], [0.146, DECK + 0.003], [0.052, DECK + 0.003]], 'plain', 0x17151a, 36);
    s.lathe(cx, cz, [[0.052, DECK + 0.0034], [0, DECK + 0.0034]], 'plain', 0xa63a45, 24); s.lathe(cx, cz, [[0.004, DECK + 0.003], [0.004, DECK + 0.014], [0, DECK + 0.015]], 'plain', 0xb9b2a4, 8);
    s.box(cx + 0.018, DECK + 0.0034, cz - 0.012, cx + 0.042, DECK + 0.0044, cz + 0.012, 'plain', 0xe6d9bd, no);          // the print on the label: it shows that the record turns
    for (const e of [-1, 1]) s.box(cx - 0.004 + e * 0.1, DECK + 0.003, cz - 0.03, cx + 0.004 + e * 0.1, DECK + 0.0036, cz + 0.03, 'plain', 0x3a363e, no);      // light on the grooves
  });
  s.lathe(ax, az, [[0.024, TOP + 0.08], [0.024, DECK + 0.012], [0.012, DECK + 0.03], [0, DECK + 0.03]], 'plain', 0xb9b2a4, 16);
  s.moving('arm', ARM, () => { s.box(ax - 0.004, DECK + 0.022, az - 0.04, ax + 0.004, DECK + 0.03, az + 0.2, 'plain', 0xcfc8ba, no); s.box(ax - 0.013, DECK + 0.014, az - 0.062, ax + 0.013, DECK + 0.038, az - 0.034, 'plain', 0x2b2622, no); s.box(ax - 0.011, DECK + 0.008, az + 0.19, ax + 0.009, DECK + 0.028, az + 0.225, 'plain', 0x2b2622, no); });
}
