// 切蛋糕：拿起刀，切下一塊，放到小碟上，再吃掉。六塊都吃完就端上新的。
// The strawberry cake of the maple room, in six pieces. One is cut and goes onto the small plate, then it is eaten, then the next; when all are gone a new cake comes.
import { smooth } from '../maths.js';

// 可以改：COUNT 是切幾塊，WIDE 是每塊多大（弧度），六塊就是 0.9，FRONT 是切的那一塊朝哪邊（弧度，Math.PI 是向着房門那邊）。PLATE 是小碟在哪裏，KNIFE 是刀放在哪裏、朝哪邊。
const FIRST = 2, WIDE = 0.9, COUNT = 6, FRONT = Math.PI, PLATE = [2.42, 0.72, 7.355], KNIFE = [2.21, 0.728, 7.52, -1.35], LONG = 4.2;
// The stand turns after each piece, so that the next one lies in front of whoever cuts.
// X, Z: the middle of the cake; Y: the top of its stand. sp, cr, red, wt: sponge, cream, strawberries, china.
export function cutCake(T, { mat, add, cyl, ball, box, part, use, F }, { X, Y, Z, sp, cr, red, wt }) {
  const crumb = mat(0xf4dfb4, { side: T.DoubleSide }), steel = mat(0xc9ced4, { roughness: 0.25 }), grip = mat(0x5a3a28), face = mat(0xfffbf2, { side: T.DoubleSide });
  const pieces = Array.from({ length: COUNT }, (_, i) => {
    const a = FIRST + i * WIDE, m = a + WIDE / 2, x = X + Math.sin(m) * 0.07, z = Z + Math.cos(m) * 0.07;
    return { a, m, x, z, it: part(x, Y, z, () => {
      const layer = (h, c, y0, r = 0.12) => add(new T.CylinderGeometry(r, r, h, 8, 1, false, a, WIDE), c, X, y0 + h / 2, Z); layer(0.035, sp, Y, 0.117); layer(0.012, cr, Y + 0.035); layer(0.035, sp, Y + 0.047, 0.117); layer(0.022, cr, Y + 0.082);
      for (const [b, e] of [[a, 0.0006], [a + WIDE, -0.0006]]) for (const [y0, h, c, r] of [[0, 0.035, crumb, 0.117], [0.035, 0.012, cr, 0.12], [0.047, 0.035, crumb, 0.117], [0.082, 0.022, cr, 0.12]]) { const w = add(new T.PlaneGeometry(r, h), c === cr ? face : c, X + Math.sin(b + e) * r / 2, Y + y0 + h / 2, Z + Math.cos(b + e) * r / 2); w.rotation.y = b + Math.PI / 2 + Math.PI; }
      ball(X + Math.sin(m) * 0.085, Y + 0.122, Z + Math.cos(m) * 0.085, 0.018, 0.024, 0.018, red);
    }) };
  });
  cyl(PLATE[0], PLATE[1], PLATE[2], 0.055, 0.078, 0.009, wt);
  const knife = part(KNIFE[0], KNIFE[1], KNIFE[2], () => { box(KNIFE[0] - 0.05, KNIFE[1], KNIFE[2], 0.16, 0.022, 0.0025, steel); box(KNIFE[0] + 0.08, KNIFE[1] + 0.003, KNIFE[2], 0.1, 0.018, 0.014, grip); }); knife.rotation.order = 'YXZ';
  const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w), near = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const count = n => Math.min(COUNT, Math.max(1, n)), turned = n => FRONT - pieces[COUNT - count(n)].a - WIDE;        // so far the stand is turned while the n-th piece is cut
  const EDGE = FRONT, OUT = FRONT - WIDE / 2, start = [X + Math.sin(OUT) * 0.07, Y, Z + Math.cos(OUT) * 0.07];                                     // the same movement for every piece
  function pieceAt(t) { const w = smooth(t, 1.6, 2.6), out = 0.09 * smooth(t, 1.5, 1.85) * (1 - w), at = mix(start, [PLATE[0], PLATE[1] + 0.0095, PLATE[2]], w); return [at[0] + Math.sin(OUT) * out, at[1] + 0.045 * Math.sin(Math.PI * smooth(t, 1.5, 2.6)), at[2] + Math.cos(OUT) * out]; }
  // The knife t seconds after the touch: to the cake, down twice, along with the piece, and back onto the table. Its handle points at whoever cuts.
  function knifeAt(t) {
    const lies = KNIFE.slice(0, 3), out = [Math.sin(EDGE), Math.cos(EDGE)], yaw = near(EDGE - Math.PI / 2, KNIFE[3]), saw = 0.075 * (1 - Math.max(smooth(t, 0.7, 0.95) * (1 - smooth(t, 0.95, 1.12)) * 0.6, smooth(t, 1.12, 1.45)));
    const cuts = [X + out[0] * 0.1, Y + 0.018 + saw + 0.04, Z + out[1] * 0.1], go = smooth(t, 0, 0.7), home = smooth(t, 2.75, 3.6), [dx, dy, dz] = pieceAt(t).map((v, i) => v - start[i]), there = cuts.map((v, i) => v + [dx, Math.max(0, dy), dz][i] * 0.9);
    const w = go * (1 - home), at = mix(lies, there, w); at[1] += 0.1 * Math.sin(Math.PI * (t < 1 ? go : home)); return { at, yaw: KNIFE[3] + (yaw - KNIFE[3]) * w, roll: -0.12 * w };
  }
  // Eating: the piece goes from the plate to the mouth of whoever eats, and gets smaller with each of three bites.
  const plate = [PLATE[0], PLATE[1] + 0.0095, PLATE[2]], BITES = [1.4, 2.1, 2.8], head = new T.Vector3(); let eater = null;
  function mouth() { const bone = eater?.acts?.()?.motion?.rig?.bones?.head; if (!bone) return [plate[0], plate[1] + 0.5, plate[2] - 0.2]; bone.getWorldPosition(head); const { facing } = eater.body; return [head.x + Math.sin(facing) * 0.13, head.y - F - 0.03, head.z + Math.cos(facing) * 0.13]; }
  const eaten = t => { const at = mix(plate, mouth(), smooth(t, 0.1, 1.2)); return { at, left: 1 - BITES.filter(b => t > b).length / 3 }; };
  const LAST = 2 * COUNT + 1, step = n => ({ cut: n > 0 && n < LAST && n % 2 === 1, eat: n > 0 && n < LAST && n % 2 === 0, k: Math.ceil(n / 2) });      // the n-th use, and which piece it is about
  return use({
    id: 'cake', icon: 'cake', zh: n => n === LAST - 1 ? '端上新蛋糕' : n % 2 ? '吃蛋糕' : '切蛋糕', at: [X, Y + 0.06, Z], size: [0.15, 0.09, 0.15], steps: LAST, long: LONG, sound: () => null, later: n => step(n).cut ? [[1.4, 'pat'], [2.6, 'latch']] : step(n).eat ? BITES.map(b => [b, 'crumbs']) : [[0.8, 'latch']],
    stay: n => step(n).cut ? 3.6 : step(n).eat ? 3 : 0.3, grip: 0.8, palm: (t, n) => step(t ? n : n + 1).eat && t > 0.3 ? 'up' : 'down', start(who) { eater = who; },
    hand(t, n) { const s = step(t ? n : n + 1); if (s.eat) { const { at } = eaten(Math.min(t, 2.8)); return [at[0], at[1] + 0.03 * (1 - smooth(t, 0.3, 0.7)), at[2]]; } if (!s.cut) return [X, Y + 0.02, Z - 0.12]; const { at, yaw } = knifeAt(t); return [at[0] + Math.cos(yaw) * 0.09, at[1] + 0.012, at[2] - Math.sin(yaw) * 0.09]; },
    run(t, n) {
      const { cut, eat, k } = step(n), whole = !cut && !eat, lies = { at: KNIFE.slice(0, 3), yaw: KNIFE[3], roll: 0 }, kn = cut ? knifeAt(t) : lies, now = turned(whole ? 1 : k), next = turned(whole ? 1 : k + 1), angle = now + (cut && k < COUNT ? near(next - now, 0) * smooth(t, 3.4, LONG) : eat ? near(next - now, 0) : 0);
      knife.position.set(kn.at[0], F + kn.at[1], kn.at[2]); knife.rotation.set(0, kn.yaw, kn.roll);
      pieces.forEach((q, i) => {
        const taken = COUNT - i, off = !whole && taken === k, a = off ? now : angle, m = q.m + a, bite = off && eat ? eaten(t) : null, at = bite ? bite.at : off ? pieceAt(t) : [X + Math.sin(m) * 0.07, Y, Z + Math.cos(m) * 0.07];
        q.it.visible = whole || taken > k || off && (!bite || bite.left > 0.01); q.it.scale.setScalar(bite ? Math.max(0.01, bite.left) ** 0.6 : 1); q.it.rotation.y = a; q.it.position.set(at[0], F + at[1] + (whole && n ? 0.12 * (1 - smooth(t, 0, 0.8)) : 0), at[2]);
      });
    },
  });
}
