// Lumo 飛的時候會碰到的形狀，照看得到的東西做，沒有空氣牆。
// What Lumo bumps into, as close as it is drawn. The boxes of the house (src/world.js, src/bumps.js) are made for people: a table is solid down to the floor and a lamp is a post.
// He is small enough to swim under a table and past a chain, so here each of those boxes is cut into thin upright pieces that hold only what is drawn in it. No drawing here, so the tests can use it.
//
//   const tight = createTight(world)      tight(box) gives the pieces of this box, or the box itself when nothing of it is drawn as shapes (a screen, say)
//   tight.ahead(boxes, 1)                 makes them ready before he gets there, a millisecond in each picture
import { FLOOR_Y } from '../layout.js';

// 可以改：切得多細，公尺。小一點更貼，但第一次變成 Lumo 時要算久一點。
export const FINE = 0.05;
const TALL = 0.42;                                   // he doesn't fit into a gap lower than this, so it counts as filled
export const LIGHT = /^(glow|flame|fire|floor|ground|snow|contact|rug)$/;      // nothing to bump into

export const DRAWN = /^(item|part|lamp)$/;          // the kinds of boxes that are taken as close as they are drawn

// One for each world, so that what is cut once stays cut when you become somebody else and Lumo again.
const made = new WeakMap();
export const tightOf = world => { if (!made.has(world)) made.set(world, createTight(world)); return made.get(world); };

export function createTight(world) {
  const known = new WeakMap(), sorted = new Map(), PART = 400;      // PART: how many triangles between two chances to pause
  // The triangles of one set of shapes, by square metre.
  function* byMetre(d) {
    const was = sorted.get(d.groups); if (was && was.gone === d.gone) return was.cells;
    const cells = new Map(); for (const mat in d.groups) {
      if (LIGHT.test(mat)) continue; const { pos, idx } = d.groups[mat], away = (d.gone ?? []).filter(g => g.mat === mat).map(g => g.corners);      // gone: what doesn't stand there now, such as the sofas of Christmas. But blankets too, which whoever lies in bed leaves out (d.without): he lands on them
      for (let t = 0; t < idx.length; t += 3) {
        if (t % (PART * 9) === 0) yield;
        if (away.some(([from, to]) => t >= from && t < to)) continue; const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, one = [pos, a, b, c];
        for (let i = Math.floor(Math.min(pos[a], pos[b], pos[c])); i <= Math.max(pos[a], pos[b], pos[c]); i++) for (let k = Math.floor(Math.min(pos[a + 2], pos[b + 2], pos[c + 2])); k <= Math.max(pos[a + 2], pos[b + 2], pos[c + 2]); k++) { const key = i * 1000 + k; cells.get(key)?.push(one) ?? cells.set(key, [one]); }
      }
    }
    sorted.set(d.groups, { gone: d.gone, cells }); return cells;
  }
  function* cut(box) {
    const nx = Math.max(1, Math.ceil((box.x1 - box.x0) / FINE - 1e-6)), nz = Math.max(1, Math.ceil((box.z1 - box.z0) / FINE - 1e-6)), wx = (box.x1 - box.x0) / nx || 1, wz = (box.z1 - box.z0) / nz || 1, low = box.y0 + (FLOOR_Y.some(y => Math.abs(y - box.y0) < 0.15) ? 0.04 : 0), top = box.y1 + 0.01;
    const columns = Array.from({ length: nx * nz }, () => []), done = new Set(), e = 0.01, x0 = box.x0 - e, x1 = box.x1 + e, z0 = box.z0 - e, z1 = box.z1 + e, col = (v, from, w, n) => Math.max(0, Math.min(n - 1, Math.floor((v - from) / w))); let fills = 0;
    const put = (x, y, z) => { if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && y >= low && y <= top) add(columns[col(x, box.x0, wx, nx) * nz + col(z, box.z0, wz, nz)], y); };
    // Halves a triangle until it is small, and leaves out at once what lies beside the box.
    function fill(ax, ay, az, bx, by, bz, cx, cy, cz) {
      if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(ay, by, cy) < low || Math.min(ay, by, cy) > top || Math.max(az, bz, cz) < z0 || Math.min(az, bz, cz) > z1) return; fills++;
      const ab = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2, bc = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2, ca = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2, most = Math.max(ab, bc, ca);
      if (most < (FINE * 0.9) ** 2) { put(ax, ay, az); put(bx, by, bz); put(cx, cy, cz); return; }
      if (most !== ab && most === bc) return fill(bx, by, bz, cx, cy, cz, ax, ay, az); if (most !== ab) return fill(cx, cy, cz, ax, ay, az, bx, by, bz);
      const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; fill(ax, ay, az, x, y, z, cx, cy, cz); fill(x, y, z, bx, by, bz, cx, cy, cz);
    }
    for (const d of world.drawn) { const cells = yield* byMetre(d); for (let i = Math.floor(box.x0); i <= box.x1; i++) for (let k = Math.floor(box.z0); k <= box.z1; k++) for (const one of cells.get(i * 1000 + k) ?? []) {
      if (fills > PART) { fills = 0; yield; }
      if (done.has(one)) continue; done.add(one); const [p, a, b, c] = one;
      fill(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
    } }
    if (!columns.some(c => c.length)) return [box];
    // Neighbours that are alike become one piece, first along z and then along x.
    const { yA, yB, hollow, ...rest } = box, out = [], alike = (a, b) => Math.abs(a.y0 - b.y0) < 0.02 && Math.abs(a.y1 - b.y1) < 0.02; let open = [];
    for (let i = 0; i < nx; i++) {
      const row = []; for (let k = 0; k < nz; k++) for (const [y0, y1] of columns[i * nz + k]) { const last = row.findLast(q => q.k1 === k && alike(q, { y0, y1 })); if (last) { last.k1++; last.y0 = Math.min(last.y0, y0); last.y1 = Math.max(last.y1, y1); } else row.push({ i0: i, i1: i + 1, k0: k, k1: k + 1, y0, y1 }); }
      const next = []; for (const q of row) { const was = open.find(o => o.k0 === q.k0 && o.k1 === q.k1 && alike(o, q)); if (was) { open.splice(open.indexOf(was), 1); was.i1++; was.y0 = Math.min(was.y0, q.y0); was.y1 = Math.max(was.y1, q.y1); next.push(was); } else { out.push(q); next.push(q); } } open = next;
    }
    return out.map(q => ({ ...rest, x0: box.x0 + q.i0 * wx, x1: box.x0 + q.i1 * wx, z0: box.z0 + q.k0 * wz, z1: box.z0 + q.k1 * wz, y0: q.y0, y1: Math.min(q.y1, box.y1) }));
  }
  // A height joins the stretch it is near enough to, and closes the gap between two.
  function add(list, y) {
    let into = null; for (let i = 0; i < list.length; i++) { const s = list[i]; if (y < s[0] - TALL || y > s[1] + TALL) continue; if (!into) { into = s; if (y < s[0]) s[0] = y; if (y > s[1]) s[1] = y; } else { into[0] = Math.min(into[0], s[0]); into[1] = Math.max(into[1], s[1]); list.splice(i--, 1); } }
    if (!into) list.push([y, y]);
  }
  let doing = null, making = null;
  const finish = () => { let r; do r = making.next(); while (!r.done); known.set(doing, r.value); making = null; };
  const tight = box => { let k = known.get(box); if (!k) { if (doing !== box || !making) { doing = box; making = cut(box); } finish(); k = known.get(box); } return k; };
  // A little of the work ahead, ms at most: list is what he may come to, the nearest first.
  tight.ahead = (list, ms) => {
    const end = performance.now() + ms; for (;;) {
      if (!making) { while (list.length && known.has(list[0])) list.shift(); if (!list.length) return; doing = list[0]; making = cut(doing); }
      const r = making.next(); if (r.done) { known.set(doing, r.value); making = null; } if (performance.now() > end) return;
    }
  };
  return tight;
}
