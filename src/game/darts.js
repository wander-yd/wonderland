// 投飛鏢：從牆上小架子拿一支，瞄準，丟出去；三支都丟完就從靶上拔下來放回架子。
// Three darts. They lie on a small shelf by the window, are thrown one by one, and are pulled out of the board again after the third.
import { smooth, mix } from '../maths.js';

// 可以改：每一步在第幾秒。UP 舉到眼前，PULL 往後收，FLY 放手，HIT 射中；EACH 是拔一支要幾秒，GATHER 是三支都拔下來，BACK 是放回架子上。
const UP = 0.6, PULL = 1.05, FLY = 1.36, HIT = 1.58, LONG = 2.3, EACH = 0.5, GATHER = 3 * EACH, BACK = 3.2, LONG2 = 3.6;
// board: [x, y, z] of its face, on a north wall. shelf: [x, y, z] of its top, on the west wall.
export function darts(THREE, kit, { board, shelf }) {
  const { G, mat, part, use, box, F } = kit, brass = mat(0xc79a4e), steel = mat(0xb9bec8), wood = mat(0x4f3524), [sx, sy, sz] = shelf;
  box(sx, sy - 0.022, sz, 0.12, 0.022, 0.2, wood); box(sx - 0.05, sy - 0.075, sz, 0.018, 0.055, 0.14, wood); box(sx + 0.055, sy, sz, 0.01, 0.012, 0.2, wood);
  // One dart: its point is at the origin and it flies north.
  const make = c => part(0, 0, 0, g => {
    const tail = mat(c, { side: THREE.DoubleSide }), rod = (r0, r1, a, b, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, b - a, 10).rotateX(Math.PI / 2), m); q.position.set(0, F, (a + b) / 2); g.add(q); };
    rod(0.0006, 0.0014, 0, 0.03, steel); rod(0.0035, 0.0046, 0.03, 0.05, brass); rod(0.0046, 0.0036, 0.05, 0.085, brass); rod(0.0022, 0.0022, 0.085, 0.135, wood);
    for (const a of [0, Math.PI / 2]) { const s = new THREE.Shape([[-0.006, 0.112], [-0.021, 0.128], [-0.021, 0.152], [0.021, 0.152], [0.021, 0.128], [0.006, 0.112]].map(p => new THREE.Vector2(...p))), q = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).rotateZ(a + 0.785), tail); q.position.y = F; g.add(q); }
  });
  const all = [0xa8342e, 0x2f5d6e, 0xd9b650].map(make), lies = all.map((_, i) => [sx - 0.028 + i * 0.03, sy + 0.013, sz - 0.075]);
  // Where each one sticks this time. They differ from round to round.
  let spots = [[0.035, 0.05], [-0.08, 0.1], [0.05, -0.07]], who = null; const stuck = i => [board[0] + spots[i][0], board[1] + spots[i][1], board[2] - 0.012], line = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const HOLD = 0.062;                                                 // from the point of a dart to the fingers
  // The throw, as the thrower stands: drawn back beside the eye, then out in front.
  function held(t) {
    const b = who?.body ?? { x: board[0], y: F, z: board[2] + 1.4 }, high = 1.43 * (who?.acts?.()?.motion?.size ?? 1), to = stuck(0), a = Math.atan2(to[0] - b.x, to[2] - b.z), s = Math.sin(a), c = Math.cos(a), out = 0.27 - 0.15 * smooth(t, PULL, PULL + 0.17) + 0.4 * smooth(t, PULL + 0.17, FLY + 0.06) + 0.012 * Math.sin(t * 11) * smooth(t, UP, UP + 0.1) * (1 - smooth(t, PULL - 0.1, PULL)), up = b.y - F + high + 0.03 * smooth(t, PULL, PULL + 0.17) - 0.09 * smooth(t, FLY, FLY + 0.12);
    return [b.x + s * out - c * 0.15, up, b.z + c * out + s * 0.15];
  }
  const put = (d, [x, y, z], turn = 0, nod = 0) => { d.position.set(x, F + y, z); d.rotation.set(nod, turn, 0, 'YXZ'); };
  const aims = (d, p, to) => { const x = to[0] - p[0], y = to[1] - p[1], z = to[2] - p[2]; put(d, p, Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z))); };
  const inHand = (d, h, to) => { const l = Math.hypot(...to.map((v, i) => v - h[i])) || 1; aims(d, h.map((v, i) => v + (to[i] - v) / l * HOLD), to); };
  const from = i => [lies[i][0], lies[i][1], lies[i][2] + HOLD];
  // Pulling them out, one after the other, and back to the shelf.
  const front = () => { const c = who?.body, f = c?.facing ?? Math.PI; return c ? [c.x + Math.sin(f) * 0.34 - Math.cos(f) * 0.12, c.y - F + 1.12 * (who.acts?.()?.motion?.size ?? 1), c.z + Math.cos(f) * 0.34 + Math.sin(f) * 0.12] : from(1); };      // in front of the chest, while one walks with them
  const pulls = t => { const k = Math.min(2, Math.floor(t / EACH)), at = i => { const p = stuck(i); return [p[0], p[1], p[2] + HOLD]; }, u = t - k * EACH, q = t < GATHER ? line(at(k), at(Math.min(2, k + 1)), smooth(u, 0.22, EACH)) : at(2); if (t < GATHER) q[2] += 0.11 * smooth(u, 0.1, 0.25) * (k < 2 ? 1 - smooth(u, 0.36, EACH) : 1); else q[2] += 0.11; return line(line(q, front(), smooth(t, GATHER, GATHER + 0.6)), from(1), smooth(t, BACK - 0.75, BACK - 0.08)); };
  const game = use({
    id: 'darts', icon: 'dart', zh: n => n < 3 ? '投飛鏢' : '拔下飛鏢', at: from(1), where: n => n === 3 ? [board[0], board[1], board[2] + 0.05] : from(1), size: [0.12, 0.09, 0.12], steps: 4, near: n => n === 3 ? 1.95 : 1.15, long: LONG, stay: n => n === 4 ? BACK + 0.05 : FLY + 0.3, grip: 0.85, side: 'R', palm: (t, n) => n === 4 ? t < BACK - 0.6 ? 'pinch' : 'down' : n && t > 0.3 && t < FLY + 0.25 ? 'pinch' : null,
    aim(w) { who = w; }, start() { }, later: n => n === 4 ? [[BACK, 'latch']] : [[HIT, 'dart']],
    hand(t, n) { if (n === 4 || n === 3 && !t) return pulls(t); const i = Math.max(0, n - 1); return line(from(n > 0 && t ? i : Math.min(2, n)), held(t), smooth(t, 0.05, UP)); },
    stand: (t, n) => n === 4 ? t < GATHER ? { at: board, far: 0.5, eyes: board } : { at: shelf, far: 0.5 } : t > 0.3 ? { at: board, far: 3, on: [board[0] + 0.25, board[2] + 1.65], eyes: board } : null,
    run(t, n) {
      if (t === 0) game.long = n === 4 ? LONG2 : LONG; if (n === 1 && t === 0) spots = spots.map(() => { const a = Math.random() * 6.283, r = 0.17 * Math.sqrt(Math.random()); return [Math.cos(a) * r, Math.sin(a) * r]; });
      all.forEach((d, i) => {
        if (n === 4) { if (t >= BACK) put(d, lies[i]); else if (t < i * EACH + 0.08) put(d, stuck(i), 0, -0.1); else { const h = pulls(t), l = lies[i], k = smooth(t, BACK - 0.3, BACK), f = smooth(t, GATHER, GATHER + 0.3) * (1 - k) * ((((who?.body.facing ?? Math.PI) % 6.2832) + 6.2832) % 6.2832 - Math.PI), s = smooth(t, i * EACH + 0.08, i * EACH + 0.4) * (i - 1) * 0.009; put(d, line([h[0] - Math.sin(f) * HOLD + Math.cos(f) * s, h[1], h[2] - Math.cos(f) * HOLD - Math.sin(f) * s], l, k), f, -0.1 * (1 - k)); } return; }
        if (i > n - 1 || !n) return put(d, lies[i]); if (i < n - 1 || t >= HIT) return put(d, stuck(i), 0, -0.1 + (i < n - 1 ? 0 : 0.12 * Math.sin((t - HIT) * 60) * Math.exp(-(t - HIT) * 14)));
        const to = stuck(i); if (t < FLY) { const h = line(from(i), held(t), smooth(t, 0.05, UP)), k = smooth(t, 0.05, 0.4); if (k === 0) return put(d, lies[i]); return inHand(d, h, line([h[0], h[1], h[2] - 1], to, k)); }
        const a = held(FLY), k = (t - FLY) / (HIT - FLY), l = Math.hypot(...to.map((v, j) => v - a[j])), tip = a.map((v, j) => v + (to[j] - v) / l * HOLD), p = line(tip, to, k); p[1] += 0.05 * Math.sin(k * Math.PI); put(d, p, Math.atan2(-(to[0] - a[0]), -(to[2] - a[2])), 0.1 - 0.2 * k);
      });
    },
  });
}
