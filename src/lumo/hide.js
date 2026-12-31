// Lumo 皮膚的簡化版：知道滑鼠指到哪裏、手怎麼沿着身體滑過去。
// A coarse copy of Lumo's skin, for a hand that strokes him (src/life/stroke.js): where a ray meets him, and the way over his body from one spot to another.
// The way is worked out on him as he was modelled, where nothing moves, so it is the same in every pose; only at the end a spot is carried to where he is now.
// Nothing here costs anything while nobody strokes him.
//
//   const hide = createHide({ meshes });               the head of a person has one too, with rules of its own (src/life/crown.js)
//   hide.move()              once a picture, when his bones are in place
//   hide.hit(from, way)      the spot under a ray, or the one closest to it: { p, n } as modelled, off: how far the ray passed him, metres
//   hide.slide(spot, to, far)      takes spot that far over the skin towards to
//   hide.palm(spot, wide, p, n)    the same for a palm that lies there
//   hide.at(spot, p, n)      where it is in the room now, and the way out of his skin there
import * as THREE from 'three';
const V = () => new THREE.Vector3();

// 可以改：CELL 是簡化的粗細，公尺，越小越準也越慢。BELOW 越大，手越不會從肚子底下繞過去。
const CELL = 0.019, BELOW = 3;
const NEAR = 0.05;                                 // how far round itself a spot looks for the next one, metres as modelled

// Where a palm doesn't belong on him: no(p), and how much longer the way counts elsewhere: far(bone, up).
function own(meshes) {
  const middle = name => new THREE.Box3().setFromBufferAttribute(meshes[name].geometry.attributes.position).getCenter(V()), spots = [[middle('eyeL'), 0.034], [middle('eyeR'), 0.034], [middle('mouth'), 0.024]];
  return { no: p => spots.some(([m, r]) => p.distanceTo(m) < r) || p.y < 0.065 && p.z > -0.12, far: (bone, up) => 1 + BELOW * Math.max(0, -up) + (/^(fore|hind)/.test(bone) ? 1.5 : 0) };
}

export function createHide({ meshes }, rules = own) {
  const { geometry: g, skeleton } = meshes.body, P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, all = g.index.array;
  // Points of the skin within one cell become one, but not the two sides of something thin.
  const cells = new Map(), ids = [], to0 = new Uint16Array(P.count), list0 = []; for (let i = 0; i < P.count; i++) { const key = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v / CELL)).join() + [N.getX(i), N.getY(i), N.getZ(i)].map(v => v < -0.6 ? -1 : v > 0.6 ? 1 : 0).join(); let v = cells.get(key); if (v === undefined) { cells.set(key, v = ids.length); ids.push(i); } to0[i] = v; }
  for (let i = 0; i < all.length; i += 3) { const x = to0[all[i]], y = to0[all[i + 1]], z = to0[all[i + 2]]; if (x !== y && y !== z && x !== z) list0.push(x, y, z); } const count = ids.length, tris = Uint16Array.from(list0), many = tris.length / 3;
  const rest = new Float32Array(count * 3), out = new Float32Array(count * 3), now = new Float32Array(count * 3), joint = new Uint8Array(count * 4), share = new Float32Array(count * 4), names = skeleton.bones.map(b => b.name), a = V(), b = V(), c = V(), n = V(), q = V(), best = V();
  ids.forEach((i, v) => { for (let k = 0; k < 4; k++) { joint[v * 4 + k] = J.getComponent(i, k); share[v * 4 + k] = W.getComponent(i, k); } a.fromBufferAttribute(P, i).toArray(rest, v * 3); a.fromBufferAttribute(N, i).normalize().toArray(out, v * 3); });

  // Where a palm doesn't belong: on his eyes, his mouth, and low on his legs and under his belly, where an arm would have to go through him. Over his legs and under his belly the way counts as longer.
  const bad = new Uint8Array(count), hard = new Float32Array(count); { const { no, far } = rules(meshes); for (let v = 0; v < count; v++) { a.fromArray(rest, v * 3); let k = 0; for (let e = 1; e < 4; e++) if (share[v * 4 + e] > share[v * 4 + k]) k = e; bad[v] = no(a) ? 1 : 0; hard[v] = far(names[joint[v * 4 + k]], out[v * 3 + 1]) + bad[v] * 6; } }

  // Which points are next to each other, and which triangles are near one.
  const beside = Array.from({ length: count }, () => new Map()), join = (v, w) => { const d = Math.hypot(rest[v * 3] - rest[w * 3], rest[v * 3 + 1] - rest[w * 3 + 1], rest[v * 3 + 2] - rest[w * 3 + 2]) * (hard[v] + hard[w]) / 2; beside[v].set(w, d); beside[w].set(v, d); };
  for (let i = 0; i < all.length; i += 3) for (let k = 0; k < 3; k++) { const v = to0[all[i + k]], w = to0[all[i + (k + 1) % 3]]; if (v !== w && !beside[v].has(w)) join(v, w); }
  // His skin has seams where a point stands twice: the way goes on across them.
  const twins = new Map(); for (let i = 0; i < P.count; i++) { const key = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 1e5)).join(), v = to0[i], w = twins.get(key); if (w === undefined) twins.set(key, v); else if (w !== v && !beside[v].has(w)) join(v, w); }
  const of = Array.from({ length: count }, () => []); for (let t = 0; t < many; t++) for (let k = 0; k < 3; k++) of[tris[t * 3 + k]].push(t);
  const rings = new Map(), far2 = (v, w) => (rest[v * 3] - rest[w * 3]) ** 2 + (rest[v * 3 + 1] - rest[w * 3 + 1]) ** 2 + (rest[v * 3 + 2] - rest[w * 3 + 2]) ** 2;
  // The patch of skin round a point, along the skin, so that the other side of a thin tail is not in it.
  function ring(v) { let r = rings.get(v); if (r) return r; const seen = new Set([v]), list = [v]; for (const w of list) for (const x of beside[w].keys()) if (!seen.has(x) && far2(v, x) < NEAR * NEAR) { seen.add(x); list.push(x); } r = { points: list, tris: [...new Set(list.flatMap(w => of[w]))] }; rings.set(v, r); return r; }
  // How far every point is from this one, over the skin. Kept, for a hand goes to the same spots again and again.
  const fields = new Map();
  function field(v) {
    let d = fields.get(v); if (d) return d; if (fields.size > 200) fields.clear(); d = new Float64Array(count).fill(Infinity); d[v] = 0; const heap = [[0, v]];
    while (heap.length) {
      const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[i] = heap[k]; i = k; } heap[i] = last; }
      if (top[0] > d[top[1]]) continue; for (const [w, l] of beside[top[1]]) { const e = top[0] + l; if (e < d[w]) { d[w] = e; let i = heap.push([e, w]) - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { const o = (i - 1) >> 1; [heap[i], heap[o]] = [heap[o], heap[i]]; i = o; } } }
    }
    fields.set(v, d); return d;
  }

  // A spot: a triangle and the shares of its corners, and with them the point p and the way out n, as modelled.
  const spot = () => ({ t: 0, s: [1, 0, 0], v: 0, p: V(), n: V() }), copy = (to, o) => { to.t = o.t; to.v = o.v; for (let k = 0; k < 3; k++) to.s[k] = o.s[k]; to.p.copy(o.p); to.n.copy(o.n); return to; };
  function put(o, t, x, y, z) { o.t = t; o.s[0] = x; o.s[1] = y; o.s[2] = z; o.v = tris[t * 3 + (x >= y && x >= z ? 0 : y >= z ? 1 : 2)]; o.p.set(0, 0, 0); o.n.set(0, 0, 0); for (let k = 0; k < 3; k++) { const v = tris[t * 3 + k] * 3, w = o.s[k]; o.p.x += rest[v] * w; o.p.y += rest[v + 1] * w; o.p.z += rest[v + 2] * w; o.n.x += out[v] * w; o.n.y += out[v + 1] * w; o.n.z += out[v + 2] * w; } o.n.normalize(); return o; }
  const corner = (o, v) => { const t = of[v][0] ?? 0; put(o, t, +(tris[t * 3] === v), +(tris[t * 3 + 1] === v), +(tris[t * 3 + 2] === v)); return o; };
  const tri = new THREE.Triangle(), bary = V();
  // The spot of this patch closest to a point.
  function onto(o, p, list) { let least = Infinity, t = 0; for (const i of list) { tri.a.fromArray(rest, tris[i * 3] * 3); tri.b.fromArray(rest, tris[i * 3 + 1] * 3); tri.c.fromArray(rest, tris[i * 3 + 2] * 3); tri.closestPointToPoint(p, q); const d = q.distanceToSquared(p); if (d < least) { least = d; t = i; best.copy(q); } } tri.a.fromArray(rest, tris[t * 3] * 3); tri.b.fromArray(rest, tris[t * 3 + 1] * 3); tri.c.fromArray(rest, tris[t * 3 + 2] * 3); if (!tri.getBarycoord(best, bary)) return o; return put(o, t, bary.x, bary.y, bary.z); }
  // Off the eyes: the closest point where a palm may lie.
  function allowed(o) { if (!bad[o.v]) return o; let least = Infinity, v = o.v; for (let w = 0; w < count; w++) if (!bad[w]) { const d = far2(o.v, w); if (d < least) { least = d; v = w; } } return corner(o, v); }

  const bones = skeleton.bones.map(() => new THREE.Matrix4()), ab = V(), ac = V(), h = V(), goal = V(), normal = new THREE.Matrix3();
  const hide = {
    spot, copy, count, many,
    move() {
      skeleton.bones.forEach((o, i) => bones[i].multiplyMatrices(o.matrixWorld, skeleton.boneInverses[i]));
      for (let v = 0; v < count; v++) { const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2]; let X = 0, Y = 0, Z = 0; for (let k = v * 4; k < v * 4 + 4; k++) { const w = share[k]; if (!w) continue; const e = bones[joint[k]].elements; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); } now[v * 3] = X; now[v * 3 + 1] = Y; now[v * 3 + 2] = Z; }
    },
    hit(from, way, o = spot()) {
      let first = Infinity, t = -1, u = 0, w = 0;
      for (let i = 0; i < many; i++) {
        a.fromArray(now, tris[i * 3] * 3); ab.fromArray(now, tris[i * 3 + 1] * 3).sub(a); ac.fromArray(now, tris[i * 3 + 2] * 3).sub(a); h.crossVectors(way, ac); const det = ab.dot(h); if (det < 1e-10) continue;      // only what faces the ray
        c.copy(from).sub(a); const U = c.dot(h) / det; if (U < 0 || U > 1) continue; h.crossVectors(c, ab); const T = way.dot(h) / det; if (T < 0 || U + T > 1) continue; const s = ac.dot(h) / det; if (s > 0 && s < first) { first = s; t = i; u = U; w = T; }
      }
      if (t >= 0) { put(o, t, 1 - u - w, u, w); o.off = 0; return allowed(o); }
      let least = Infinity, v = 0; for (let i = 0; i < count; i++) { a.fromArray(now, i * 3).sub(from); const s = Math.max(0, a.dot(way)), d = a.addScaledVector(way, -s).lengthSq() + s * s * 1e-5; if (d < least) { least = d; v = i; } }
      corner(o, v); o.off = Math.sqrt(least); return allowed(o);
    },
    // The spot itself if a hand can lie there, or the closest one where it can. ok(p, n): whether it can, for a place in the room and the way out of him there.
    near(o, ok) {
      const good = v => !bad[v] && ok(h.fromArray(now, v * 3), b.fromArray(out, v * 3).transformDirection(bones[joint[v * 4]])); if (good(o.v)) return o; let least = Infinity, v = -1;
      for (let w = 0; w < count; w++) { const d = far2(o.v, w); if (d < least && good(w)) { least = d; v = w; } } return v < 0 ? o : corner(o, v);
    },
    // The spot closest to a point as he was modelled.
    find(p, o = spot()) { let least = Infinity, v = 0; for (let i = 0; i < count; i++) { const d = (rest[i * 3] - p.x) ** 2 + (rest[i * 3 + 1] - p.y) ** 2 + (rest[i * 3 + 2] - p.z) ** 2; if (d < least) { least = d; v = i; } } return onto(corner(o, v), p, ring(v).tris); },
    // How far it is over the skin, metres as modelled.
    far: (o, to) => field(to.v)[o.v],
    slide(o, to, step) {
      const r = ring(o.v), straight = o.p.distanceTo(to.p); if (straight <= step && r.points.includes(to.v)) return copy(o, to);
      if (straight < NEAR * 0.9 && r.points.includes(to.v)) goal.copy(to.p);
      else { const d = field(to.v); let least = Infinity, v = to.v; for (const w of r.points) { const l = Math.hypot(rest[w * 3] - o.p.x, rest[w * 3 + 1] - o.p.y, rest[w * 3 + 2] - o.p.z); if (l < NEAR * 0.5) continue; const e = d[w] + l * hard[w]; if (e < least) { least = e; v = w; } } goal.fromArray(rest, v * 3); }
      goal.sub(o.p); const l0 = goal.length(); if (l0 < 1e-6) return copy(o, to); goal.addScaledVector(o.n, -goal.dot(o.n)); const l = goal.length();
      // In a hollow, such as the back of his neck, the way goes straight out of the skin: from there it goes on from corner to corner, no faster than elsewhere.
      if (l < 0.3 * l0) { const d = field(to.v); let v = o.v; for (const w of beside[o.v].keys()) if (d[w] < d[v]) v = w; if (v === o.v) return copy(o, to); o.wait = (o.wait ?? 0) + step; if (o.wait < far2(o.v, v) ** 0.5) return o; o.wait = 0; return corner(o, v); } return onto(o, goal.multiplyScalar(Math.min(1, step / l)).add(o.p), r.tris);
    },
    at(o, p, out3) {
      p.set(0, 0, 0); n.set(0, 0, 0); for (let k = 0; k < 3; k++) { const v = tris[o.t * 3 + k], w = o.s[k]; p.x += now[v * 3] * w; p.y += now[v * 3 + 1] * w; p.z += now[v * 3 + 2] * w; }
      hide.turn(o, o.n, out3); return p;
    },
    // The same for a palm, which is no point: it lies on whatever stands out most under it, so it goes over a hollow and not into it. wide: half its breadth, metres.
    palm(o, wide, p, out3) {
      hide.at(o, p, out3); const { points } = ring(o.v); h.copy(out3); for (const v of points) { a.fromArray(now, v * 3); const k = 1 - a.distanceToSquared(p) / (wide * wide * 2.2); if (k > 0) h.addScaledVector(b.fromArray(out, v * 3).transformDirection(bones[joint[v * 4]]), k * 0.5); } out3.copy(h.normalize());
      const w2 = wide * wide * 0.6; let up = 0; for (const v of points) { a.fromArray(now, v * 3).sub(p); const y = a.dot(out3), side = a.lengthSq() - y * y; if (side < w2) up = Math.max(up, y * (1 - (side / w2) ** 2)); } return p.addScaledVector(out3, up);
    },
    // A way on his skin as he was modelled, as it points in the room now.
    turn(o, way, into) { n.set(0, 0, 0); const v = o.v * 4; for (let k = 0; k < 4; k++) if (share[v + k]) n.addScaledVector(q.copy(way).transformDirection(bones[joint[v + k]]), share[v + k]); return into.copy(n).normalize(); },
    // How far a point of the room is out of his skin, less than nothing inside. Good to a few millimetres, close to him.
    out(p, o = null) { let least = Infinity, v = 0; for (let i = 0; i < count; i++) { const d = (now[i * 3] - p.x) ** 2 + (now[i * 3 + 1] - p.y) ** 2 + (now[i * 3 + 2] - p.z) ** 2; if (d < least) { least = d; v = i; } } if (o) { corner(o, v); } let most = -Infinity; for (const t of of[v]) { a.fromArray(now, tris[t * 3] * 3); ab.fromArray(now, tris[t * 3 + 1] * 3).sub(a); ac.fromArray(now, tris[t * 3 + 2] * 3).sub(a); h.crossVectors(ab, ac).normalize(); most = Math.max(most, h.dot(c.copy(p).sub(a))); } return most; },
    // Which bone carries this spot most.
    bone(o) { let k = 0; for (let e = 1; e < 4; e++) if (share[o.v * 4 + e] > share[o.v * 4 + k]) k = e; return names[joint[o.v * 4 + k]]; },
  };
  return hide;
}
