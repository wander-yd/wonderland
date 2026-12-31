// 基本形狀：盒子、圓柱、枕頭等。房子就是用它們拼的。
// Collects simple shapes into vertex lists, one list per material. No three.js
// here, so tools/bake.mjs can build exactly the same vertices and light them.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => { v /= 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });

export class Shapes {
  groups = {};
  occluders = [];                 // boxes that stop light
  hung = [];                      // the vertices of lamps on a cord: { mat, from, to }
  marks = [];                     // which vertices belong to which lamp: { s, mat, from, to }
  parts = [];                     // which vertices one simple shape is made of, for what you bump into (src/bumps.js): lists of { mat, from, to }, with the line of src/layout.js when it is not there every day
  moves = [];                     // what moves by itself: { id, hinge, parts: [{ mat, idx }] }. Its corners stay in the lists above and are lit with the rest; its triangles are drawn apart (src/moving.js)
  covers = [];                    // the blankets of beds, which somebody can get under (src/covers.js): { mat, from, to, corners: [first, last], box, bed }. bed: how high the mattress is
  opens = [];                     // what can be opened in the kitchen (src/kitchen/cupboards.js)
  seed = 7;
  rnd() { return (this.seed = (this.seed * 1664525 + 1013904223) >>> 0) / 4294967296; }

  group(mat) {
    return this.groups[mat] ??= { pos: [], nor: [], uv: [], col: [], mid: [], idx: [] };
  }

  // All that fn draws becomes one piece that can turn round hinge, shift, or be put away.
  moving(id, hinge, fn) {
    const was = new Map(Object.entries(this.groups).map(([n, g]) => [n, g.idx.length])), first = this.parts.length; fn(); this.parts.length = first;      // nothing to bump into
    const parts = Object.entries(this.groups).map(([mat, g]) => ({ mat, idx: g.idx.splice(was.get(mat) ?? 0) })).filter(p => p.idx.length); this.moves.push({ id, hinge, parts });
  }

  // All the cushions fn draws are the blanket of one bed: they lie there with the rest of the room, and give way to a cloth when somebody gets in. bed: how high the mattress is.
  cover(bed, fn) {
    const was = this.parts.length, first = Object.fromEntries(Object.entries(this.groups).map(([m, g]) => [m, g.idx.length])); fn();
    for (const [{ mat, from, to }] of this.parts.slice(was)) {
      const { idx, pos } = this.groups[mat]; let a = first[mat] ?? 0; while (idx[a] < from) a += 3; let b = a; while (b < idx.length && idx[b] < to) b += 3;
      const box = [[], []]; for (let i = 0; i < 3; i++) { let lo = Infinity, hi = -Infinity; for (let k = from; k < to; k++) { lo = Math.min(lo, pos[k * 3 + i]); hi = Math.max(hi, pos[k * 3 + i]); } box[0].push(lo); box[1].push(hi); }
      this.covers.push({ mat, from, to, corners: [a, b], box, bed });
    }
  }

  // Four corners, counter-clockwise from outside. o.uv gives the corners their
  // own texture position; otherwise the texture lies in world metres, or along
  // the longer side when o.grain is set.
  face(a, b, c, d, mat, color, o = {}) {
    const g = this.group(mat), u = sub(b, a), v = sub(d, a), cell = o.cell ?? 0.3;
    let n = cross(u, v); if (len(n) < 1e-9) n = cross(sub(c, b), sub(d, b));
    const l = len(n) || 1; n = n.map(x => x / l);
    const nu = Math.max(1, Math.ceil(Math.max(len(u), len(sub(c, d))) / cell)), nv = Math.max(1, Math.ceil(Math.max(len(v), len(sub(c, b))) / cell));
    const base = g.pos.length / 3, tint = rgb(color), mid = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4);
    const lu = len(u), lv = len(v), long = lu >= lv, shift = o.shift ?? 0, p = [0, 0, 0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nv;
      for (let k = 0; k < 3; k++) p[k] = (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t;
      let q;
      if (o.uv) q = [0, 1].map(k => (o.uv[0][k] * (1 - s) + o.uv[1][k] * s) * (1 - t) + (o.uv[3][k] * (1 - s) + o.uv[2][k] * s) * t);
      else if (o.grain) q = long ? [s * lu + shift, t * lv + shift * 3.7] : [t * lv + shift, s * lu + shift * 3.7];
      else q = Math.abs(n[1]) > 0.6 ? (o.turn ? [p[2], p[0]] : [p[0], p[2]]) : Math.abs(n[0]) > Math.abs(n[2]) ? [p[2], p[1]] : [p[0], p[1]];
      g.pos.push(p[0], p[1], p[2]); g.nor.push(n[0], n[1], n[2]); g.uv.push(q[0], q[1]); g.col.push(tint[0], tint[1], tint[2]); g.mid.push(mid[0], mid[1], mid[2]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const e = base + j * (nu + 1) + i, f = e + nu + 1;
      g.idx.push(e, e + 1, f + 1, e, f + 1, f);
    }
  }

  // Eight corners: four below, then the four above them, each going
  // (x0,z0) (x1,z0) (x1,z1) (x0,z1). mat may be a list per side:
  // [top, bottom, north, east, south, west]; null leaves a side out.
  hexa(p, mat, color, o = {}) {
    const m = Array.isArray(mat) ? mat : Array(6).fill(mat), c = Array.isArray(color) ? color : Array(6).fill(color);
    const f = [[7, 6, 5, 4], [0, 1, 2, 3], [1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4]];
    const shift = this.rnd() * 9;
    const sides = [];
    f.forEach((q, i) => { if (!m[i]) return; const g = this.group(m[i]), from = g.pos.length / 3; this.face(...q.map(k => p[k]), m[i], c[i], { shift, grain: GRAIN.has(m[i]), ...o }); sides.push({ mat: m[i], from, to: g.pos.length / 3 }); });
    if (sides.length) this.parts.push(sides);
  }

  box(x0, y0, z0, x1, y1, z1, mat, color, o = {}) { this.slope(x0, z0, x1, z1, y0, y0, y1, y1, true, mat, color, o); }

  // A box whose floor and top may slope along x or z: heights at the low and high end.
  slope(x0, z0, x1, z1, loA, loB, hiA, hiB, alongX, mat, color, o = {}) {
    const at = (x, z, a, b) => (alongX ? x === x0 : z === z0) ? a : b;
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    this.hexa([...c.map(([x, z]) => [x, at(x, z, loA, loB), z]), ...c.map(([x, z]) => [x, at(x, z, hiA, hiB), z])], mat, color, o);
    const w = [x1 - x0, Math.max(hiA, hiB) - Math.min(loA, loB), z1 - z0].filter(v => v > 0.2).length;
    if (o.shade === false || w < 2) return;
    const flat = loA === loB && hiA === hiB, n = flat ? 1 : Math.ceil((alongX ? x1 - x0 : z1 - z0) / 0.4);
    for (let i = 0; i < n; i++) {
      const s = i / n, t = (i + 1) / n, m = (s + t) / 2, lo = loA + (loB - loA) * m, hi = hiA + (hiB - hiA) * m;
      this.occluders.push({
        lo: alongX ? [x0 + (x1 - x0) * s, lo, z0] : [x0, lo, z0 + (z1 - z0) * s],
        hi: alongX ? [x0 + (x1 - x0) * t, hi, z1] : [x1, hi, z0 + (z1 - z0) * t], col: rgb(Array.isArray(color) ? color[4] : color) });
    }
  }

  // A soft, rounded block for cushions and mattresses. k: 2 is a ball, 6 nearly a box.
  puff(x0, y0, z0, x1, y1, z1, mat, color, k = 4, n = 9) {
    const g = this.group(mat), base = g.pos.length / 3, tint = rgb(color), m = n >> 1;
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], r = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
    const e = v => Math.sign(v) * Math.abs(v) ** (2 / k), fl = v => Math.sign(v) * Math.abs(v) ** (2 - 2 / k);
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n * 2; i++) {
      const a = Math.PI * i / n + Math.PI / 4, b = Math.PI * (j / m - 0.5), d = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
      const s = [e(Math.cos(b)) * e(Math.cos(a)), e(Math.sin(b)), e(Math.cos(b)) * e(Math.sin(a))], p = s.map((v, q) => c[q] + v * r[q]);
      let w = [fl(Math.cos(b)) * fl(Math.cos(a)) / r[0], fl(Math.sin(b)) / r[1], fl(Math.cos(b)) * fl(Math.sin(a)) / r[2]];
      const l = len(w) || 1; w = l < 1e-6 ? d : w.map(v => v / l);
      g.pos.push(...p); g.nor.push(...w); g.uv.push(p[0] + p[1] * 0.5, p[2] + p[1] * 0.5); g.col.push(...tint); g.mid.push(...p.map((v, q) => v + w[q] * 0.05));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n * 2; i++) { const q = base + j * (n * 2 + 1) + i, f = q + n * 2 + 1; g.idx.push(q, f, f + 1, q, f + 1, q + 1); }
    this.parts.push([{ mat, from: base, to: g.pos.length / 3 }]);
    if (x1 - x0 > 0.5 && z1 - z0 > 0.5) this.occluders.push({ lo: [x0 + 0.03, y0 + 0.02, z0 + 0.03], hi: [x1 - 0.03, y1 - 0.04, z1 - 0.03], col: tint });
  }

  // A turned shape: [radius, height] from the bottom up.
  lathe(x, z, prof, mat, color, n = 10) {
    const g = this.group(mat), base = g.pos.length / 3, tint = rgb(color);
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], dl = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / dl, nr = (y1 - y0) / dl;
      const at = g.pos.length / 3;
      for (const [r, y, t] of [[r0, y0, 0], [r1, y1, dl]]) for (let i = 0; i <= n; i++) {
        const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const p = [x + c * r, y, z + s * r], w = [c * nr, ny, s * nr];
        g.pos.push(...p); g.nor.push(...w); g.uv.push(t, i / n * 0.5); g.col.push(...tint); g.mid.push(...p.map((v, q) => v + w[q] * 0.05));
      }
      for (let i = 0; i < n; i++) { const a = at + i, b = a + n + 1; g.idx.push(a, b, b + 1, a, b + 1, a + 1); }
    }
    this.parts.push([{ mat, from: base, to: g.pos.length / 3 }]);
    return base;
  }
}
const GRAIN = new Set(['timber', 'oak']);
