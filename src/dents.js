// 有人躺著時，床墊和枕頭陷下去，身體旁邊有淡影；起來就慢慢彈回來。
// Beds give way under whoever lies there. How far, src/people/lying/ has worked out; here the bed that is drawn follows: the triangles near the body are drawn again, cut finer, with the
// colours and the light of the old ones, and go down with it. While nobody lies there a bed is a part of the room like any other and costs nothing.
//
//   const dents = createDents({ scene, rooms })      rooms: from createRooms(), each with r.room
//   dents.update(people)                             once a picture. people: [{ who }], with who.motion.laid (src/people/lying/dressed.js)
//   dents.on                                         the rooms with a bed that is pressed now, for tests
import * as THREE from 'three';
import { smooth, clamp } from './maths.js';
import { piece } from './turns.js';
import { read, outside, N } from './people/lying/bed.js';
import { frameOf } from './people/lying/press.js';

const HARD = /^(timber|wood|metal|glass|stone|brass|iron|wall|floor|glow|shade|plaster|ceiling)/;      // never gives way
// 可以改：FINE 是陷下去的地方切多細（公尺），越小越圓滑、越花力氣。
const FINE = 0.0126, SOFT = 0.0225, WIDE = 0.06;     // the longest edges where the bed bends most, where it is pressed, and where there is only shade
const BEND = 0.0012, LOW = 0.004, DARK = 0.985, DEEP = 24;

export function createDents({ scene, rooms }) {
  const on = new Map();                                // a room's mesh => { list: [{ who, dent, w }], ... } as it is drawn, and `next` while somebody else lies down there or gets up

  // How the surface goes down at a place of the world, and the shade on it.
  function shapeOf({ bed, H, shade }) {
    const { seat } = bed, f = frameOf(seat), D = new Float32Array(N); for (let k = 0; k < N; k++) if (bed.H[k] > -8) D[k] = Math.max(0, bed.H[k] - H[k]); const { y } = seat;
    const over = (x, z) => { const u = f.x(x, z), v = f.z(x, z); return outside(u, v) ? null : [u, v]; };
    return { x: seat.x, z: seat.z, y, drop(x, h, z) { const p = over(x, z); if (!p) return 0; const d = read(D, ...p); if (!d) return 0; const top = highest(bed.H, ...p); return top < 0 ? 0 : d * smooth((h - y - (top - 0.1)) / 0.09); }, shade(x, z) { const p = over(x, z); return p ? read(shade, ...p) : 1; }, near(x, h, z) { const p = over(x, z); if (!p) return false; const top = highest(bed.H, ...p); return top > 0 && h - y > top - 0.14 && h - y < top + 0.05; } };
  }
  const highest = (H, u, v) => Math.max(read(H, u, v), read(H, u + 0.01, v), read(H, u, v + 0.01));

  function* take(one, main, shapes) {
    const all = one.list.map(o => shapeOf(o.dent)); yield; const [first] = all, s = first, drop = (x, h, z) => { let d = 0; for (const o of all) d = Math.max(d, o.drop(x, h, z)); return d; }, shade = (x, z) => { let d = 1; for (const o of all) d = Math.min(d, o.shade(x, z)); return d; }, near = (x, h, z) => all.some(o => o.near(x, h, z)), blankets = shapes.covers;
    for (const m of main.children) {
      const g = m.geometry, P = g.attributes.position.array, ix = one.whole(g); if (HARD.test(m.name) || !ix || !shapes.groups[m.name]) continue; const mine = blankets.filter(c => c.mat === m.name), cut = [], in_ = i => { const x = P[i * 3], h = P[i * 3 + 1], z = P[i * 3 + 2]; return all.some(s => Math.abs(x - s.x) < 3 && Math.abs(z - s.z) < 3 && h > s.y + 0.15 && h < s.y + 1.2); };
      for (let t = 0; t < ix.length; t += 3) { if (t % 60000 === 59997) yield; const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (a === b || b === c || !in_(a) || !in_(b) || !in_(c) || mine.some(q => t >= q.corners[0] && t < q.corners[1])) continue; if (touched(P, a, b, c)) cut.push(t); }
      yield; if (!cut.length) continue;
      // Every new point is a share of the three old ones, so that whatever they carry can be read again when the light changes.
      const of = [], share = [], idx = [], known = new Map(); let count = 0;
      for (const t of cut) {
        const A = ix[t], B = ix[t + 1], C = ix[t + 2]; known.clear(); const point = (u, v) => { const k = u * 8192 * 65536 + v * 8192; let i = known.get(k); if (i === undefined) { known.set(k, i = count++); of.push(A, B, C); share.push(1 - u - v, u, v); } return i; };
        const at = (p, k) => P[A * 3 + k] * (1 - p[0] - p[1]) + P[B * 3 + k] * p[0] + P[C * 3 + k] * p[1], todo = [[[0, 0], [1, 0], [0, 1], 0]];
        while (todo.length) {
          if (++one.count % 300 === 0) yield; const [a, b, c, deep] = todo.pop(), e = [[a, b], [b, c], [c, a]].map(([p, q]) => edge(at(p, 0), at(p, 1), at(p, 2), at(q, 0), at(q, 1), at(q, 2))); let k = -1, most = 0; for (let i = 0; i < 3; i++) if (e[i].cut && e[i].long > most) { most = e[i].long; k = i; }
          if (k < 0) { const l = Math.max(...e.map(o => o.long)); if (l > WIDE && inside(at, a, b, c, l)) k = e.findIndex(o => o.long === l); } if (k < 0 || deep > DEEP) { idx.push(point(...a), point(...b), point(...c)); continue; }
          const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][k], h = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; todo.push([p, h, r, deep + 1], [h, q, r, deep + 1]);
        }
      }
      yield; const geo = new THREE.BufferGeometry(), from = { g, of: Int32Array.from(of), share: Float32Array.from(share) }, seen = {};
      for (const [n, a] of Object.entries(g.attributes)) { geo.setAttribute(n, new THREE.BufferAttribute(new a.array.constructor(count * a.itemSize), a.itemSize, a.normalized)); if (n !== 'position') seen[n] = -1; mix(from, g.attributes[n], geo.attributes[n]); yield; } geo.setIndex(idx);
      const p = geo.attributes.position.array, was = p.slice(), down = new Float32Array(count), downs = [], darks = []; for (const o of all) { const d = new Float32Array(count), l = new Float32Array(count); downs.push(d); darks.push(l); for (let i = 0; i < count; i++) { d[i] = o.drop(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); l[i] = o.shade(p[i * 3], p[i * 3 + 2]); down[i] = Math.max(down[i], d[i]); if (i % 3000 === 2999) yield; } }
      const mesh = new THREE.Mesh(geo, m.material); mesh.name = m.name; mesh.renderOrder = m.renderOrder; mesh.userData.shared = true; mesh.matrixAutoUpdate = false; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.x, s.y + 0.5, s.z), 9);
      one.meshes.push({ mesh, from, was, down, downs, darks, seen, normal: geo.attributes.normal && (yield* normalsOf(was, down, idx, geo.attributes.normal.array)) }); one.undo.push({ g, list: cut.map(t => [t, ix[t], ix[t + 1], ix[t + 2]]) }); yield;
    }
    // Whether somebody presses here or throws a shade: looked at every few centimetres.
    function touched(P, a, b, c) {
      const X = i => P[i * 3], Y = i => P[i * 3 + 1], Z = i => P[i * 3 + 2], long = Math.max(Math.hypot(X(a) - X(b), Z(a) - Z(b)), Math.hypot(X(c) - X(b), Z(c) - Z(b)), Math.hypot(X(a) - X(c), Z(a) - Z(c))), n = Math.max(1, Math.min(60, Math.ceil(long / 0.05)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = X(a) * w + X(b) * u + X(c) * v, h = Y(a) * w + Y(b) * u + Y(c) * v, z = Z(a) * w + Z(b) * u + Z(c) * v; if (near(x, h, z) && (drop(x, h, z) > 1e-4 || shade(x, z) < DARK)) return true; } return false;
    }
    // An edge is judged by itself, so that the two triangles beside it are cut at the same place and no gap opens between them.
    function edge(x0, h0, z0, x1, h1, z1) {
      const long = Math.hypot(x1 - x0, h1 - h0, z1 - z0); if (long <= FINE) return { long, cut: false }; const n = Math.max(4, Math.min(40, Math.ceil(long / 0.03))), d0 = drop(x0, h0, z0), d1 = drop(x1, h1, z1); let most = 0, off = 0, dark = 1;
      for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, h = h0 + (h1 - h0) * t, z = z0 + (z1 - z0) * t, d = drop(x, h, z); most = Math.max(most, d); off = Math.max(off, Math.abs(d - d0 - (d1 - d0) * t)); dark = Math.min(dark, shade(x, z)); }
      return { long, cut: off > BEND || long > (most > LOW ? SOFT : WIDE) && (most > 1e-4 || dark < DARK) };
    }
    function inside(at, a, b, c, long) { const n = Math.min(24, Math.ceil(long / 0.05)); for (let i = 1; i < n; i++) for (let j = 1; j < n - i; j++) { const u = i / n, v = j / n, p = [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v], x = at(p, 0), z = at(p, 2); if (shade(x, z) < DARK || drop(x, at(p, 1), z) > 1e-4) return true; } return false; }
  }
  // Which way the pressed surface looks. Points of the same place that looked the same way share it.
  function* normalsOf(was, down, idx, old) {
    const now = old.slice(), sums = new Map(), key = i => Math.round(was[i * 3] * 4e3) + ',' + Math.round(was[i * 3 + 1] * 4e3) + ',' + Math.round(was[i * 3 + 2] * 4e3) + ',' + Math.round(old[i * 3] * 2) + ',' + Math.round(old[i * 3 + 2] * 2), keys = Array.from({ length: down.length }, (_, i) => key(i)); yield;
    const P = (i, k) => was[i * 3 + k] - (k === 1 ? down[i] : 0); for (let t = 0; t < idx.length; t += 3) { if (t % 6000 === 5997) yield; const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], ax = P(b, 0) - P(a, 0), ay = P(b, 1) - P(a, 1), az = P(b, 2) - P(a, 2), bx = P(c, 0) - P(a, 0), by = P(c, 1) - P(a, 1), bz = P(c, 2) - P(a, 2), n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; for (const i of [a, b, c]) { let s = sums.get(keys[i]); if (!s) sums.set(keys[i], s = [0, 0, 0]); s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; } } yield;
    for (let i = 0; i < down.length; i++) { if (down[i] < 0.002) continue; const s = sums.get(keys[i]), l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) now[i * 3 + k] = s[k] / l; } return { old: old.slice(), now };
  }
  function mix({ of, share }, a, to) { const A = a.array, T = to.array, n = a.itemSize; for (let i = 0; i < to.count; i++) { const p = of[i * 3] * n, q = of[i * 3 + 1] * n, r = of[i * 3 + 2] * n, u = share[i * 3], v = share[i * 3 + 1], w = share[i * 3 + 2]; for (let k = 0; k < n; k++) T[i * n + k] = A[p + k] * u + A[q + k] * v + A[r + k] * w; } to.needsUpdate = true; }

  function swap(one, away) {
    for (const { g, list } of one.undo) { const { array } = g.index; let lo = Infinity, hi = 0; for (const [t, a, b, c] of list) { array[t + 1] = away ? a : b; array[t + 2] = away ? a : c; lo = Math.min(lo, t); hi = Math.max(hi, t + 3); } g.index.addUpdateRange(lo, hi - lo); g.index.needsUpdate = true; }
    for (const { mesh } of one.meshes) if (away) scene.add(mesh); else { mesh.removeFromParent(); mesh.geometry.dispose(); }
  }
  // Everybody's dent as deep as they lie by now; where two come together, the deeper one.
  function draw(one) {
    const ks = one.list.map(o => o.w), moved = !one.ks || ks.some((k, i) => k !== one.ks[i]); one.ks = ks;
    for (const { mesh: { geometry: { attributes: A } }, from, was, down, downs, darks, seen, normal } of one.meshes) {
      if (moved) {
        const P = A.position.array, T = normal && A.normal.array; for (let i = 0; i < down.length; i++) { let d = 0; for (let j = 0; j < ks.length; j++) d = Math.max(d, downs[j][i] * ks[j]); P[i * 3 + 1] = was[i * 3 + 1] - d; if (T) { const t = down[i] ? d / down[i] : 0; for (let c = i * 3; c < i * 3 + 3; c++) T[c] = normal.old[c] + (normal.now[c] - normal.old[c]) * t; } }
        A.position.needsUpdate = true; if (T) A.normal.needsUpdate = true;
      }
      for (const n in seen) { const a = from.g.attributes[n]; if (n === 'normal' || a.version === seen[n] && !(moved && n === 'color')) continue; seen[n] = a.version; mix(from, a, A[n]); if (n === 'color') { const C = A.color.array, s = A.color.itemSize; for (let i = 0; i < was.length / 3; i++) { let d = 1; for (let j = 0; j < ks.length; j++) d = Math.min(d, 1 + (darks[j][i] - 1) * ks[j]); for (let j = 0; j < 3; j++) C[i * s + j] *= d; } } }
    }
  }
  const drop = one => { if (one.shown) swap(one, false); else for (const { mesh } of one.meshes) mesh.geometry.dispose(); one.shown = false; };
  // The room whose bed this is, in the look it has now: the one with something soft of its own under them.
  function roomOf({ bed: { seat } }) { const { x, y, z } = seat, sin = Math.sin(seat.facing), cos = Math.cos(seat.facing); return rooms.find(({ room: { shapes, blocks } }) => shapes && has(shapes, x + sin * 0.7, y + seat.h, z + cos * 0.7)); }
  const has = (shapes, x, y, z) => Object.entries(shapes.groups).some(([mat, { pos, idx }]) => { if (HARD.test(mat)) return false; for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; if (Math.min(pos[a], pos[b], pos[c]) > x || Math.max(pos[a], pos[b], pos[c]) < x || Math.min(pos[a + 2], pos[b + 2], pos[c + 2]) > z || Math.max(pos[a + 2], pos[b + 2], pos[c + 2]) < z) continue; if (Math.abs(pos[a + 1] - y) < 0.3) return true; } return false; });

  const homes = new WeakMap(), homeOf = dent => { let h = homes.get(dent); if (!h || h.room && (h.room.room.main !== h.main || !rooms.includes(h.room))) { const room = roomOf(dent) ?? null; homes.set(dent, h = { room, main: room?.room.main }); } return h.room; }, same = (a, b) => a.length === b.length && a.every((o, i) => o.dent === b[i].dent);
  return {
    get on() { return [...on.values()].map(r => r.now ?? r.next); },
    update(people) {
      const beds = new Map(); for (const { who } of people) { const m = who?.motion, dent = m?.laid?.dent; if (!dent) continue; const r = homeOf(dent); if (r) { const { main } = r.room; if (!beds.has(main)) beds.set(main, { room: r.room, list: [] }); beds.get(main).list.push({ who: m, dent, w: 0 }); } }
      for (const [main, r] of on) if (!beds.has(main) || !rooms.some(q => q.room.main === main)) { if (r.now) drop(r.now); if (r.next) drop(r.next); on.delete(main); }
      for (const [main, { room, list }] of beds) {
        let r = on.get(main); if (!r) on.set(main, r = { now: null, next: null }); const latest = r.next ?? r.now;
        if (!latest || !same(latest.list, list)) {
          if (r.next) drop(r.next); r.next = null;
          if (!r.now || !same(r.now.list, list)) { const one = r.next = { room, main, list, meshes: [], undo: [], job: null, count: 0, shown: false, whole: g => whole(r, g) }; one.job = take(one, main, room.shapes); }
        }
        const { now, next } = r; for (const o of [...now?.list ?? [], ...next?.list ?? []]) { const { laid } = o.who, w = laid.dent === o.dent ? smooth(clamp(laid.k)) : 0; o.w = laid.up || !w ? Math.min(o.w, w) : Math.min(w, o.w + 0.03); }
        if (next && piece(next.job)) { for (const o of next.list) o.w = now?.list.find(q => q.dent === o.dent)?.w ?? 0; if (now) drop(now); next.job = null; r.now = next; r.next = null; draw(next); swap(next, true); next.shown = true; continue; }
        if (now && (now.list.some((o, i) => o.w !== now.ks[i]) || changed(now))) draw(now);
      }
    },
  };
  // The triangles of a room's mesh as they are without the dents that are drawn now.
  function whole(r, g) { const had = r.now?.undo.filter(u => u.g === g); if (!g.index) return null; if (!had?.length) return g.index.array; const a = g.index.array.slice(); for (const { list } of had) for (const [t, x, y, z] of list) { a[t] = x; a[t + 1] = y; a[t + 2] = z; } return a; }
}
const changed = one => one.meshes.some(({ from, seen }) => Object.keys(seen).some(n => n !== 'normal' && from.g.attributes[n].version !== seen[n]));
