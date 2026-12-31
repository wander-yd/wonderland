// 從畫出來的形狀得到會擋住人的形狀：燈罩、壁爐架、沙發靠背、水槽上的架子等。
// What you bump into, taken from what is drawn, so that nothing drawn is left out: every simple shape of the house and of a look
// becomes a box, or a row of boxes where it slants or is round. The plain boxes of the layout (src/world.js) stay; this adds what sticks out of them.
import { FLOOR_Y } from './layout.js';
import { BODY, reach } from './player.js';

// 可以改：多高以下的東西不用理會，公尺。改小了，連薄墊子也會變成一級。
const OVER = 0.13;
// 可以改：東西伸出原本的方塊多少才算數，公尺。改小了會多出很多方塊。
const OUT = 0.05;
// 可以改：牆上的框、窗簾和收起的門有多厚，仍然不會擋路，公尺。
const FLAT = 0.11;
const SLICE = 0.15, HIGH = 1.95;                                    // metres: how long the pieces of something slanting are, and above what nobody reaches
const LIGHT = /^(glow|flame|fire|floor|ground|snow)$/;              // no thing to bump into

const around = points => {
  const b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  for (let i = 0; i < points.length; i += 3) { const x = points[i], y = points[i + 1], z = points[i + 2]; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z; }
  return b;
};
// Boxes round the drawn shapes { groups, parts }, as { x0, x1, y0, y1, z0, z1, mat }. matters(box): whether it is worth a closer look, and 'flat' for what only hangs on a wall.
export function boxesOf({ groups, parts }, matters = () => true) {
  const out = [];
  // corners: numbers in threes. triangles(): the triangles of the shape, as a list of [group, first index].
  function add(corners, mat, triangles, line) {
    const b = { ...around(corners), line }, how = matters(b); if (!how) return; if (how === 'flat') return void out.push({ ...b, mat, flat: true });
    const long = b.x1 - b.x0 >= b.z1 - b.z0 ? 'x' : 'z', k = long === 'x' ? 0 : 2, from = b[long + '0'], far = b[long + '1'] - from, on = (v, lo, hi) => Math.abs(v - lo) < 1e-4 || Math.abs(v - hi) < 1e-4;
    let straight = far <= SLICE * 2; if (!straight) { straight = true; for (let i = 0; i < corners.length && straight; i += 3) straight = on(corners[i], b.x0, b.x1) || on(corners[i + 1], b.y0, b.y1) || on(corners[i + 2], b.z0, b.z1); }
    if (straight) return void out.push({ ...b, mat });              // a box that stands straight has every corner on the outside of the box round it
    const n = Math.ceil(far / SLICE), cut = Array.from({ length: n }, () => []);
    for (const [g, t] of triangles()) for (let e = 0; e < 3; e++) {  // along the edges, close enough that no slice stays empty
      const p = g.idx[t + e] * 3, q = g.idx[t + (e + 1) % 3] * 3, d = [0, 1, 2].map(i => g.pos[q + i] - g.pos[p + i]), m = Math.max(1, Math.ceil(Math.abs(d[k]) / (SLICE / 2)));
      for (let i = 0; i < m; i++) { const v = d.map((w, j) => g.pos[p + j] + w * i / m); cut[Math.max(0, Math.min(n - 1, Math.floor((v[k] - from) / far * n)))].push(...v); }
    }
    const rows = cut.flatMap((c, i) => c.length ? [{ ...around(c), line, mat, [long + '0']: from + far * i / n, [long + '1']: from + far * (i + 1) / n }] : []);
    if (rows.length === n && rows.every(s => [...long === 'x' ? 'z' : 'x', 'y'].every(a => Math.abs(s[a + '0'] - b[a + '0']) < OUT && Math.abs(s[a + '1'] - b[a + '1']) < OUT))) out.push({ ...b, mat }); else for (const s of rows) { const how = matters(s); if (how) out.push(how === 'flat' ? { ...s, flat: true } : s); }
  }
  const known = {}, first = {}; for (const m in groups) { known[m] = new Uint8Array(groups[m].pos.length / 3); first[m] = null; }
  const trianglesOf = (mat, from, to) => { const { idx, pos } = groups[mat]; if (!first[mat]) { const f = first[mat] = Array(pos.length / 3); for (let t = 0; t < idx.length; t += 3) (f[idx[t]] ??= []).push(t); } const list = []; for (let i = from; i < to; i++) for (const t of first[mat][i] ?? []) list.push([groups[mat], t]); return list; };
  for (const sides of parts) {
    const corners = []; for (const { mat, from, to } of sides) { known[mat].fill(1, from, to); if (!LIGHT.test(mat)) for (let i = from * 3; i < to * 3; i++) corners.push(groups[mat].pos[i]); }
    if (corners.length) add(corners, sides[0].mat, () => sides.flatMap(s => trianglesOf(s.mat, s.from, s.to)), sides.line);
  }
  // What was drawn point by point: whatever hangs together is one shape.
  for (const mat in groups) {
    if (LIGHT.test(mat)) continue; const g = groups[mat], up = Int32Array.from({ length: g.pos.length / 3 }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, sets = new Map();
    for (let t = 0; t < g.idx.length; t += 3) if (!known[mat][g.idx[t]]) { const a = root(g.idx[t]); up[root(g.idx[t + 1])] = a; up[root(g.idx[t + 2])] = a; }
    for (let t = 0; t < g.idx.length; t += 3) if (!known[mat][g.idx[t]]) { const r = root(g.idx[t]); sets.get(r)?.push(t) ?? sets.set(r, [t]); }
    for (const tri of sets.values()) { const corners = []; for (const t of tri) for (let e = 0; e < 3; e++) { const p = g.idx[t + e] * 3; corners.push(g.pos[p], g.pos[p + 1], g.pos[p + 2]); } add(corners, mat, () => tri.map(t => [g, t])); }
  }
  return out;
}

const holds = (a, b, e) => b.x0 >= a.x0 - e && b.x1 <= a.x1 + e && b.z0 >= a.z0 - e && b.z1 <= a.z1 + e, meets = (a, b, e) => a.x1 > b.x0 - e && a.x0 < b.x1 + e && a.z1 > b.z0 - e && a.z0 < b.z1 + e;
// Frames, curtains, pictures and folded doors: flat against a wall all along, so that nobody gets caught on them when walking along it.
function onWall(b, walls) {
  const near = walls.filter(w => meets(w, b, FLAT)); if (!near.length) return false; const long = b.x1 - b.x0 >= b.z1 - b.z0 ? 'x' : 'z', across = long === 'x' ? 'z' : 'x', n = Math.ceil((b[long + '1'] - b[long + '0']) / 0.2) + 1;
  for (let i = 0; i < n; i++) { const v = b[long + '0'] + (b[long + '1'] - b[long + '0']) * (n > 1 ? i / (n - 1) : 0.5); if (!near.some(w => v >= w[long + '0'] - FLAT && v <= w[long + '1'] + FLAT && b[across + '0'] >= w[across + '0'] - FLAT && b[across + '1'] <= w[across + '1'] + FLAT)) return false; }
  return true;
}
// What the layout does not know yet, as { solids, surfaces, flats } to add to the world: whatever is higher than a step stops you, whatever is lower gets stepped on.
// flats: what hangs flat on a wall stops nobody, but arms give way to it (src/people/guard.js), and whoever has room keeps clear of it. Not the skin of the walls: that runs across the doors.
export function bumps(shapes, { blocks, solids, surfaces }) {
  const walls = solids.filter(b => /^(wall|glass)$/.test(b.kind)), under = [...surfaces, ...blocks.filter(b => b.kind === 'step').map(b => ({ ...b, y: b.yA }))], upper = surfaces.filter(s => s.y > FLOOR_Y[1] - 0.1);
  // The floor it stands or hangs over: a mat under it counts as the floor.
  const floor = b => { const f = b.y1 > FLOOR_Y[1] + OVER && upper.some(s => meets(s, b, BODY.half)) ? FLOOR_Y[1] : FLOOR_Y[0]; return Math.max(f, ...surfaces.filter(s => s.y > f && s.y < b.y1 - OVER && s.y < f + BODY.step && holds(s, b, OUT)).map(s => s.y)); };
  const stops = f => s => s.y0 <= f + BODY.step && s.y1 > reach(f);
  const all = boxesOf(shapes, b => {
    const f = floor(b); if (b.y0 > f + HIGH || b.y1 < f + OVER) return false;
    if (under.some(s => s.y >= b.y1 - OUT && s.y < b.y1 + 0.4 && holds(s, b, OUT))) return false;                                     // part of something one walks on
    return !solids.some(s => holds(s, b, OUT) && (stops(f)(s) || s.y0 <= b.y0 + OUT && s.y1 >= b.y1 - OUT)) && (onWall(b, walls) ? 'flat' : true);      // on, in or under something that stops you anyway
  }), list = all.filter(b => !b.flat);
  // Big ones first: what lies inside another says nothing new.
  const size = b => (b.x1 - b.x0) * (b.z1 - b.z0) * (b.y1 - b.y0), only = (list, same) => { const kept = []; for (const b of list.sort((a, b) => size(b) - size(a))) if (!kept.some(k => (!k.line || k.line === b.line) && holds(k, b, OUT) && same(k, b))) kept.push(b); return kept; };
  const low = b => b.y1 <= reach(floor(b));
  return {
    solids: only(list.filter(b => !low(b)), (k, b) => stops(floor(b))(k) || k.y0 <= b.y0 + OUT && k.y1 >= b.y1 - OUT).map(({ mat, ...b }) => ({ kind: 'part', solid: true, cam: false, alongX: b.x1 - b.x0 >= b.z1 - b.z0, ...b, yA: b.y1, yB: b.y1, k: mat })),
    surfaces: only(list.filter(b => low(b) && Math.min(b.x1 - b.x0, b.z1 - b.z0) > 0.1), (k, b) => k.y1 >= b.y1 - OUT).map(b => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y: b.y1, line: b.line, k: b.mat })),
    flats: only(all.filter(b => b.flat && Math.min(b.x1 - b.x0, b.z1 - b.z0) > 0.01), (k, b) => k.y0 <= b.y0 + OUT && k.y1 >= b.y1 - OUT),
  };
}
// Adds them to the world and gives back what was added, so that a room can take it away again. world.drawn: the shapes themselves, for whoever lies on them (src/people/resting.js). gone: lines of the layout that don't stand there now.
export function thicken(world, shapes, gone = []) {
  const more = { solids: [], surfaces: [], flats: [] }, kinds = Object.keys(more);
  for (const s of [shapes, shapes.kitchen?.fixed]) if (s) { const b = bumps(s, world); for (const k of kinds) { const now = b[k].filter(q => !gone.includes(q.line)); world[k].push(...now); more[k].push(...now); } }
  more.drawn = [shapes, shapes.kitchen?.fixed].filter(Boolean).map(({ groups, covers }) => ({ groups, without: covers?.length ? covers : null })); (world.drawn ??= []).push(...more.drawn); return more;
}
