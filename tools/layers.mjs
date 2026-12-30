// Finds every place where two surfaces lie in the same plane, or nearly, and works out which one is drawn on top (see src/layers.js).
// node tools/layers.mjs          writes src/layers-data.js; needed after any change of the house, the furniture or a room's look, and part of "npm run bake"
// node tools/layers.mjs list     only lists the places
import { writeFileSync } from 'fs';
import { buildWorld } from '../src/world.js';
import { buildHouse } from '../src/house.js';
import { buildNooks } from '../src/kitchen/kitchen.js';
import { shapesOf } from '../src/room/shapes-of.js';
import { everydayShapes } from '../src/festive/everyday-shapes.js';
import { STEP } from '../src/layers.js';
import { SETS } from './bake.mjs';

export const NEAR = 0.008, LEAST = 5e-5;                               // how close is looked at, in metres, and the smallest overlap that counts, in square metres
// Where two lie in exactly the same place, the one further on in this list is on top. Between two of a kind, or two that aren't named, it is the one built last.
const RANK = ['ground', 'siding', 'stone', 'plaster', 'floor', 'k-floor', 'timber', 'metal', 'k-metal', 'wool', 'k-cloth', 'books', 'picture', 'snow', 'glow', 'glass', 'contact'];
const TWO = new Set(['metal', 'shade', 'glass', 'k-cloth']), ONE = new Set(['k-wood', 'k-marble', 'k-floor', 'k-glaze']), SHEER = new Set(['glass', 'contact']);      // seen from both sides; see-through, which never hide each other
const rank = m => { const r = RANK.indexOf(m); return r < 0 ? 6.5 : r; }, area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const v = q[i], w = q[(i + 1) % q.length]; s += v[0] * w[1] - w[0] * v[1]; } return s / 2; };

let order = 0;
// Every flat piece: { mat, verts, tris }, the triangles of one plane that hang together. side: whether it faces the way that counts as "up" for its plane, so that two back to back share one plane.
export function pieces(groups, where) {
  const out = [];
  for (const [mat, g] of Object.entries(groups)) {
    const at = i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], corner = new Map(), up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, tris = [], of = new Map();
    for (let i = 0; i < g.idx.length; i += 3) {
      const ids = [g.idx[i], g.idx[i + 1], g.idx[i + 2]], p = ids.map(at), u = p[1].map((v, q) => v - p[0][q]), w = p[2].map((v, q) => v - p[0][q]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-8) continue; n = n.map(v => v / l);
      const side = Math.sign(n.find(v => Math.abs(v) > 1e-4)), key = side + n.map(v => Math.round(v * 500)).join(), me = tris.length; up.push(me);
      for (const v of ids) { const k = v + ' ' + key, o = corner.get(k); if (o === undefined) corner.set(k, me); else up[root(me)] = root(o); }
      n = n.map(v => v * side); const ax = n.map(Math.abs), k = ax.indexOf(Math.max(...ax)), [a, b] = [0, 1, 2].filter(v => v !== k), flat = p.map(v => [v[a], v[b]]), xs = flat.map(v => v[0]), ys = flat.map(v => v[1]);
      tris.push({ ids, side, n, d: n[0] * p[0][0] + n[1] * p[0][1] + n[2] * p[0][2], k, a, b, flat: area(flat) < 0 ? flat.reverse() : flat, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    }
    tris.forEach((t, i) => { const r = root(i); let q = of.get(r); if (!q) { q = { mat, where, side: t.side, order: order++, layer: 0, two: TWO.has(mat) || mat.startsWith('k-') && !ONE.has(mat), verts: new Set(), tris: [] }; of.set(r, q); out.push(q); } t.piece = q; q.tris.push(t); for (const v of t.ids) q.verts.add(v); });
  }
  return out;
}
// The size of what two triangles share, and its middle.
function shared(A, B) {
  let s = A.flat; const c = B.flat;
  for (let e = 0; e < 3 && s.length; e++) {
    const p = c[e], q = c[(e + 1) % 3], next = [], side = v => (q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]);
    for (let m = 0; m < s.length; m++) { const v = s[m], w = s[(m + 1) % s.length], x = side(v), y = side(w); if (x >= 0) next.push(v); if (x > 0 && y < 0 || x < 0 && y > 0) next.push([v[0] + (w[0] - v[0]) * x / (x - y), v[1] + (w[1] - v[1]) * x / (x - y)]); }
    s = next;
  }
  return s.length > 2 ? { size: Math.abs(area(s)) / Math.abs(A.n[A.k]), x: s.reduce((v, q) => v + q[0], 0) / s.length, y: s.reduce((v, q) => v + q[1], 0) / s.length } : null;
}
// Remembers surfaces by their plane and place. meet(list) gives the pairs between list and what is there already, or within it, and keeps list with keep.
export function finder() {
  const planes = new Map(), WAY = 0.05, CELL = 0.5, steps = v => [Math.round(v / WAY)];
  const cells = (t, go) => { for (let a = Math.floor(t.x0 / CELL); a <= t.x1 / CELL; a++) for (let b = Math.floor(t.y0 / CELL); b <= t.y1 / CELL; b++) go(a * 65536 + b); };
  const name = (t, d) => t.n.map(v => steps(v)[0]).join() + ',' + d;
  return function meet(list, keep = true) {
    const pairs = new Map(), mine = keep ? planes : new Map();
    const look = (map, t) => {
      const at = Math.floor(t.d / NEAR), seen = new Set();
      for (const d of [at - 1, at, at + 1]) { const plane = map.get(name(t, d)); if (plane) cells(t, c => {
        for (const o of plane.get(c) ?? []) {
          if (o.piece === t.piece || seen.has(o)) continue; seen.add(o); if (o.x1 <= t.x0 || o.x0 >= t.x1 || o.y1 <= t.y0 || o.y0 >= t.y1 || o.k !== t.k) continue;
          if (o.side !== t.side && !o.piece.two && !t.piece.two || SHEER.has(o.piece.mat) && SHEER.has(t.piece.mat)) continue;
          if (o.n[0] * t.n[0] + o.n[1] * t.n[1] + o.n[2] * t.n[2] < 0.99999) continue; const s = shared(o, t); if (!s || s.size < 1e-9) continue;
          const deep = q => (q.d - q.n[q.a] * s.x - q.n[q.b] * s.y) / q.n[q.k], y = deep(o), up = (deep(t) - y) * t.n[t.k]; if (Math.abs(up) >= NEAR) continue;
          const [low, high] = [o, t].sort((a, b) => Math.abs(up) > 3e-4 ? (a === t ? up : 0) - (b === t ? up : 0) : a.side !== b.side ? b.side - a.side : a.side * (rank(a.piece.mat) - rank(b.piece.mat) || a.piece.order - b.piece.order));
          const id = low.piece.order + ' ' + high.piece.order, was = pairs.get(id), spot = [0, 0, 0]; spot[t.a] = s.x; spot[t.b] = s.y; spot[t.k] = y;
          if (was) { was.size += s.size; was.gap = Math.min(was.gap, Math.abs(up)); } else pairs.set(id, { low: low.piece, high: high.piece, gap: Math.abs(up), size: s.size, spot, n: t.n });
        }
      }); }
    };
    for (const p of list) for (const t of p.tris) { look(planes, t); if (mine !== planes) look(mine, t); const id = name(t, Math.floor(t.d / NEAR)), plane = mine.get(id) ?? mine.set(id, new Map()).get(id); cells(t, c => { const l = plane.get(c); if (l) l.push(t); else plane.set(c, [t]); }); }
    return [...pairs.values()].filter(p => p.size > LEAST);
  };
}
// How far apart the two are drawn, in steps.
export const apart = p => p.gap / STEP + p.high.layer * p.high.side - p.low.layer * p.low.side;
// Raises what lies on top until every pair is a step apart. fixed: pieces that keep their layer.
export function settle(pairs, fixed = () => false) {
  // Heights are counted one way for each plane, whichever way a piece faces. All that is fixed goes up and down together, as "ground"; what counts is only who is above whom.
  const still = fixed, high = new Map(), all = new Set(pairs.flatMap(p => [p.low, p.high])); let ground = 0;
  const at = p => still(p) ? ground + p.layer * p.side : high.get(p) ?? 0, need = p => Math.ceil(0.999 - p.gap / STEP), miss = p => at(p.low) + need(p) - at(p.high);
  for (let i = 0; i < 200; i++) { let moved = false; for (const p of pairs) { const m = miss(p); if (m <= 0 || still(p.low) && still(p.high)) continue; moved = true; if (still(p.high)) ground += m; else high.set(p.high, at(p.high) + m); } if (!moved) break; }
  for (const p of all) if (!still(p)) high.set(p, at(p) - ground); ground = 0;
  // Then each goes back as near to its real place as its neighbours allow.
  const by = new Map([...all].map(p => [p, []])); for (const p of pairs) { by.get(p.low).push(p); by.get(p.high).push(p); }
  for (let i = 0; i < 20; i++) for (const p of all) if (!still(p)) {
    let lo = -Infinity, hi = Infinity; for (const q of by.get(p)) if (q.high === p) lo = Math.max(lo, at(q.low) + need(q)); else hi = Math.min(hi, at(q.high) - need(q));
    if (lo <= hi) high.set(p, Math.max(lo, Math.min(hi, 0)));
  }
  for (const p of all) if (!still(p)) p.layer = high.get(p) * p.side || 0;
  return pairs.filter(p => apart(p) < 0.99);
}
// Neighbouring pairs of the same kind count as one place.
export function places(pairs) {
  const by = new Map(); for (const p of pairs) { const key = [p.low.where, p.low.mat, p.high.where, p.high.mat, p.n.map(v => v.toFixed(1)), Math.round(p.spot.reduce((s, v, i) => s + v * p.n[i], 0) * 20)].join(' '); const w = by.get(key); if (w) { w.size += p.size; w.pairs++; } else by.set(key, { ...p, pairs: 1 }); }
  return [...by.values()].sort((a, b) => b.size - a.size);
}

// Everything there is, each with its pairs and whatever could not be settled. solve: work the layers out; without it they are taken from kept (what src/layers-data.js holds).
export async function everywhere(kept) {
  const house = buildHouse(buildWorld()), parts = { house: house.groups, ...Object.fromEntries(['fixed', 'small', 'cold', 'door'].map(n => ['kitchen/' + n, house.kitchen[n].groups])), festive: house.festive.groups };
  { const { groups, moves } = buildNooks(); for (const { parts: p } of moves) for (const { mat, idx } of p) for (const i of idx) groups[mat].idx.push(i); parts['kitchen/nooks'] = groups; }      // with what opens in its place, open
  // Layers are kept for each vertex: src/layers.js reads them. On a rounded edge two pieces share vertices, and each goes with the piece that faces its way.
  const owners = (list, g) => { const of = new Map(); for (const p of list) { const n = p.tris[0].n; for (const v of p.verts) { const d = (g.nor[v * 3] * n[0] + g.nor[v * 3 + 1] * n[1] + g.nor[v * 3 + 2] * n[2]) * p.side, was = of.get(v); if (!was || d > was.d + 1e-6) of.set(v, { p, d }); } } return of; };
  const wear = (name, list, groups) => { if (!kept) return; for (const [mat, r] of Object.entries(kept[name] ?? {})) { const of = new Map(); let at = 0; for (let i = 0; i < r.length; i += 3) { at += r[i]; for (const end = at + r[i + 1]; at < end; at++) of.set(at, r[i + 2]); } const mine = list.filter(p => p.mat === mat), who = owners(mine, groups[mat]); for (const p of mine) { const own = [...p.verts].filter(v => who.get(v).p === p), all = (own.length ? own : [...p.verts]).map(v => of.get(v) ?? 0); p.layer = all.reduce((a, v) => Math.abs(v) < Math.abs(a) ? v : a); } } };
  const pack = (list, groups) => { const o = {}; for (const mat of new Set(list.map(p => p.mat))) { const mine = list.filter(p => p.mat === mat), who = owners(mine, groups[mat]), of = new Map([...who].filter(([, w]) => w.p.layer).map(([v, w]) => [v, w.p.layer])), rich = new Set([...who.values()].map(w => w.p)); for (const p of mine) if (p.layer && !rich.has(p)) for (const v of p.verts) if (!of.has(v)) of.set(v, p.layer); const r = []; let end = 0; for (const [v, layer] of [...of].sort((a, b) => a[0] - b[0])) { const n = r.length; if (n && end === v && r[n - 1] === layer) r[n - 2]++; else r.push(v - end, 1, layer); end = v + 1; } if (r.length) o[mat] = r; } return o; };
  const meet = finder(), base = Object.entries(parts).flatMap(([n, g]) => { const l = pieces(g, n); wear(n, l, g); return l; }), all = {};
  const pairs = meet(base), data = {}; all.house = { pairs, left: kept ? pairs.filter(p => apart(p) < 0.99) : settle(pairs) }; for (const n of Object.keys(parts)) data[n] = pack(base.filter(p => p.where === n), parts[n]);
  { // Every day other things stand in the shared rooms, and some of the house is gone.
    const name = 'festive/everyday', { groups } = everydayShapes(house), away = house.swaps.flatMap(q => q.parts), stays = base.filter(p => p.where !== 'house' || !away.some(q => q.mat === p.mat && [...p.verts].some(v => v >= q.points[0] && v < q.points[1])));
    const own = pieces(groups, name), daily = finder(); daily(stays); wear(name, own, groups); const pairs = daily(own, false); all[name] = { pairs, left: kept ? pairs.filter(p => apart(p) < 0.99) : settle(pairs, p => p.where !== name) }; data[name] = pack(own, groups);
  }
  for (const [at, looks] of Object.entries(SETS)) for (const { id } of looks) {
    const name = `${at}/${id}`, { groups } = shapesOf(await import(`../src/${name}.js`)), own = pieces(groups, name); wear(name, own, groups); const pairs = meet(own, false);
    all[name] = { pairs, left: kept ? pairs.filter(p => apart(p) < 0.99) : settle(pairs, p => p.where !== name) }; data[name] = pack(own, groups);
  }
  return { all, data };
}
export const say = p => `${p.low.where} ${p.low.mat} under ${p.high.where} ${p.high.mat}, ${(p.size * 1e4).toFixed(1)} cm2, ${(p.gap * 1000).toFixed(1)} mm apart, at ${p.spot.map(v => v.toFixed(2))}`;

if (process.argv[1].endsWith('tools/layers.mjs')) {
  const { all, data } = await everywhere(), list = process.argv[2] === 'list'; let bad = 0;
  for (const [name, { pairs, left }] of Object.entries(all)) {
    const close = places(pairs.filter(p => p.gap < STEP * 0.99)); console.log(`${name}: ${close.length} places where two surfaces share a plane${left.length ? `, ${left.length} NOT SETTLED` : ''}`);
    if (list) for (const p of close) console.log('  ' + say(p)); for (const p of left) { bad++; console.log('  not settled: ' + say(p)); }
  }
  const tops = Object.values(data).flatMap(o => Object.values(o).flatMap(r => r.filter((_, i) => i % 3 === 2))); console.log('layers from', Math.min(...tops), 'to', Math.max(...tops));
  if (!list) writeFileSync(new URL('../src/layers-data.js', import.meta.url), '// Made by tools/layers.mjs. Do not edit.\nexport default {\n' + Object.entries(data).map(([n, o]) => `  '${n}': ${JSON.stringify(o)},\n`).join('') + '};\n');
  if (bad) process.exitCode = 1;
}
