// 廚房用的細緻形狀：圓角盒子、車出來的圓柱等。
// Finer shape helpers for things you see up close: rounded boxes, turned pieces
// and bent rods. They fill the same vertex lists as shapes.js, so no three.js here.
import { rgb } from '../shapes.js';

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Turns first about x, then z, then y, and then moves to "at".
export function turner({ at = [0, 0, 0], rx = 0, ry = 0, rz = 0 }) {
  const [a, b, c, d, e, f] = [rx, rz, ry].flatMap(t => [Math.cos(t), Math.sin(t)]);
  const n = ([x, y, z]) => { [y, z] = [y * a - z * b, y * b + z * a]; [x, y] = [x * c - y * d, x * d + y * c]; return [x * e + z * f, y, -x * f + z * e]; };
  // The same for a long list of numbers, three for each, from the given one on. The kitchen turns some hundred thousand while the house opens.
  const all = (list, from, moved) => { const [X, Y, Z] = moved ? at : [0, 0, 0]; for (let i = from; i < list.length; i += 3) { const x = list[i], v = list[i + 1], w = list[i + 2], y = v * a - w * b, z = v * b + w * a, u = x * c - y * d; list[i] = u * e + z * f + X; list[i + 1] = x * d + y * c + Y; list[i + 2] = -u * f + z * e + Z; } };
  return { n, p: v => n(v).map((q, i) => q + at[i]), all };
}

// coarse: fewer corners, for what is only seen now and then and in half light, such as the inside of a cupboard.
// Takes everything and draws nothing: for building one of two lists that are drawn side by side.
const nothing = () => {};
export const blank = { s: { moving: nothing, face: nothing, hexa: nothing, puff: nothing, box: nothing, opens: [], occluders: [{}] }, with: (_, fn) => fn(), ...Object.fromEntries(['shadow', 'contact', 'box', 'turn', 'rod', 'sheet', 'ball'].map(n => [n, nothing])) };

export function createKit(s, coarse = false) {
  const k = { s };

  // Everything drawn inside fn is turned and moved as one piece.
  k.with = (move, fn) => {
    const was = new Map(Object.entries(s.groups).map(([n, g]) => [n, g.pos.length])), boxes = s.occluders.length, moves = s.moves.length, opens = s.opens.length, m = turner(move);
    fn();
    for (const name in s.groups) { const g = s.groups[name], from = was.get(name) ?? 0; m.all(g.pos, from, true); m.all(g.mid, from, true); m.all(g.nor, from, false); }
    const turned = o => { const a = m.p(o.lo), b = m.p(o.hi); o.lo = a.map((v, i) => Math.min(v, b[i])); o.hi = a.map((v, i) => Math.max(v, b[i])); };
    s.occluders.slice(boxes).forEach(turned); for (const o of s.moves.slice(moves)) o.hinge = m.p(o.hinge);
    for (const o of s.opens.slice(opens)) { turned(o); turned(o.wide); for (const n of ['hand', 'held']) o[n] = m.p(o[n]); for (const n of ['turn', 'shift', 'way']) o[n] = m.n(o[n]); o.line = o.line.map(m.p); }
  };

  k.shadow = (x0, y0, z0, x1, y1, z1, col = 0x8a7a68) => s.occluders.push({ lo: [x0, y0, z0], hi: [x1, y1, z1], col: rgb(col) });

  // The soft dark patch where something stands on a surface.
  k.contact = (x, y, z, w, d = w) => s.face([x - w, y + 0.0015, z + d], [x + w, y + 0.0015, z + d], [x + w, y + 0.0015, z - d], [x - w, y + 0.0015, z - d], 'contact', 0xffffff, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], cell: 9 });

  // A box with rounded edges of radius b. grain runs the texture along the longest side.
  // skip leaves sides out: 'x' 'X' 'y' 'Y' 'z' 'Z', capitals being the high side.
  k.box = (x0, y0, z0, x1, y1, z1, mat, col, { b = 0.004, seg = 1, cell = 0.3, grain = mat === 'k-wood', skip = '' } = {}) => {
    const g = s.group(mat), lo = [x0, y0, z0], hi = [x1, y1, z1], size = sub(hi, lo), tint = rgb(col), sharp = coarse && b < 0.006, r = sharp ? 0 : Math.min(b, ...size.map(v => v / 2.01)), mid = lo.map((v, i) => (v + hi[i]) / 2);
    const ease = sharp ? [] : Array.from({ length: coarse ? 1 : seg }, (_, j) => r - r * Math.tan(Math.PI / 4 * (1 - j / seg)));
    const cuts = i => { const n = Math.max(1, Math.ceil((size[i] - 2 * r) / cell)); return [...ease.map(v => lo[i] + v), ...Array.from({ length: n + 1 }, (_, j) => lo[i] + r + (size[i] - 2 * r) * j / n), ...ease.map(v => hi[i] - v).reverse()]; };
    const long = size.indexOf(Math.max(...size)), shift = grain ? [s.rnd() * 7, s.rnd() * 7] : [0, 0], q = [0, 0, 0], c = [0, 0, 0], n = [0, 0, 0], p = [0, 0, 0];
    for (let a = 0; a < 3; a++) for (const e of [-1, 1]) {
      if (skip.includes('xyz'[a]) && e < 0 || skip.includes('XYZ'[a]) && e > 0) continue;
      const i1 = (a + 1) % 3, i2 = (a + 2) % 3, U = cuts(i1), V = cuts(i2), base = g.pos.length / 3, across = [0, 1, 2].find(i => i !== long && i !== a);
      for (const v of V) for (const u of U) {
        q[a] = e < 0 ? lo[a] : hi[a]; q[i1] = u; q[i2] = v;
        for (let i = 0; i < 3; i++) { c[i] = Math.min(hi[i] - r, Math.max(lo[i] + r, q[i])); n[i] = r ? q[i] - c[i] : i === a ? e : 0; }
        if (r) { const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; } for (let i = 0; i < 3; i++) p[i] = c[i] + n[i] * r;
        if (!grain) g.uv.push(a === 0 ? p[2] : p[0], a === 1 ? p[2] : p[1]); else if (a === long) g.uv.push(p[i1] * 0.15 + shift[0], p[i2] + shift[1]); else g.uv.push(p[long] + shift[0], p[across] + shift[1] + a * 0.37);
        g.pos.push(p[0], p[1], p[2]); g.nor.push(n[0], n[1], n[2]); g.col.push(tint[0], tint[1], tint[2]); for (let i = 0; i < 3; i++) g.mid.push(p[i] + (mid[i] - p[i]) * (i === a ? 0 : 0.5));
      }
      const w = U.length; for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i + 1 < w; i++) { const m = base + j * w + i, n = m + w; e > 0 ? g.idx.push(m, m + 1, n + 1, m, n + 1, n) : g.idx.push(m, n + 1, m + 1, m, n, n + 1); }
    }
  };

  const strip = (rows, mat, col) => {                       // rows of { p, n, uv }, all the same length
    const g = s.group(mat), base = g.pos.length / 3, tint = rgb(col), w = rows[0].length;
    for (const row of rows) for (const { p, n, uv } of row) { g.pos.push(...p); g.nor.push(...n); g.uv.push(...uv); g.col.push(...tint); g.mid.push(...p.map((v, i) => v + n[i] * 0.05)); }
    return { g, at: (j, i) => base + j * w + i };
  };

  // A turned piece around the point (x, y, z). prof is [radius, height] pairs, outside
  // first from the bottom up; walk back down the inside for a hollow one. Corners sharper
  // than about 40 degrees stay sharp.
  k.turn = (x, y, z, prof, mat, col, n = 20) => {
    if (coarse) n = Math.min(n, 13);
    const dir = prof.slice(1).map((q, i) => unit([q[1] - prof[i][1], prof[i][0] - q[0], 0])), rows = []; let run = 0;
    const row = (q, d) => rows.push(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), t = Math.sin(a); return { p: [x + c * q[0], y + q[1], z + t * q[0]], n: [c * d[0], d[1], t * d[0]], uv: mat === 'k-wood' ? [x + c * q[0], z + t * q[0]] : [i / n * 0.6, run] }; }));
    for (let i = 0; i + 1 < prof.length; i++) {
      const near = j => dir[j] && dot(dir[i], dir[j]) > 0.75 ? unit([dir[i][0] + dir[j][0], dir[i][1] + dir[j][1], 0]) : dir[i];
      row(prof[i], near(i - 1)); run += Math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]); row(prof[i + 1], near(i + 1));
    }
    const { g, at } = strip(rows, mat, col);
    for (let j = 0; j + 1 < rows.length; j += 2) for (let i = 0; i < n; i++) g.idx.push(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i), at(j + 1, i + 1), at(j, i + 1));
  };

  // A round rod bent through the points.
  k.rod = (pts, r, mat, col, { n = 8, smooth = 4 } = {}) => {
    if (coarse) { n = Math.min(n, 4); smooth = Math.min(smooth, 3); }
    const path = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]], m = pts.length > 2 ? smooth : 1;
      for (let j = 0; j < m; j++) { const t = j / m; path.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
    }
    path.push(pts.at(-1));
    let side = null; const rows = path.map((p, j) => {
      const t = unit(sub(path[Math.min(j + 1, path.length - 1)], path[Math.max(j - 1, 0)]));
      if (!side) side = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      side = unit(sub(side, t.map(v => v * dot(side, t)))); const up = cross(t, side);
      return Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2, d = side.map((v, q) => v * Math.cos(a) + up[q] * Math.sin(a)); return { p: p.map((v, q) => v + d[q] * r), n: d, uv: [j * 0.05, i / n * 0.1] }; });
    });
    const { g, at } = strip(rows, mat, col);
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) g.idx.push(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j, i), at(j + 1, i + 1), at(j + 1, i));
  };

  // Hanging or lying cloth: f(u, v) gives a point, u and v from 0 to 1, col may be a function of u and v.
  k.sheet = (f, w, h, nu, nv, mat, col) => {
    const eps = 1e-3, rows = [];
    for (let j = 0; j <= nv; j++) rows.push(Array.from({ length: nu + 1 }, (_, i) => { const u = i / nu, v = j / nv; return { p: f(u, v), n: unit(cross(sub(f(u, v + eps), f(u, v - eps)), sub(f(u + eps, v), f(u - eps, v)))), uv: [u * w, v * h] }; }));
    const { g, at } = strip(rows, mat, 0xffffff);
    if (typeof col === 'function') for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const c = rgb(col(i / nu, j / nv)), q = at(j, i) * 3; for (let m = 0; m < 3; m++) g.col[q + m] = c[m]; }
    else { const c = rgb(col); for (let q = at(0, 0) * 3; q < g.col.length; q++) g.col[q] = c[q % 3]; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) g.idx.push(at(j, i), at(j + 1, i + 1), at(j, i + 1), at(j, i), at(j + 1, i), at(j + 1, i + 1));
  };

  k.ball = (x, y, z, r, mat, col, squash = 1, n = 8) => s.puff(x - r, y - r * squash, z - r, x + r, y + r * squash, z + r, mat, col, 2, coarse ? Math.min(n, 5) : n);
  return k;
}
