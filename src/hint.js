// 點一下會用到什麼，就讓那樣東西亮起來。
// The light on what a click would use. One piece for the whole house: it works out by itself where to draw, so new furniture needs nothing extra.
//  - A seat (seat: a line of `seats`) lights up the place your body will take, from its position, direction, height and pose.
//  - Everything else gets an edge in its own shape: the triangles of the house that lie in its box.
//  - Something painted on a flat board has no shape of its own: flat: true gives an edge round the box.
// It lies in the house, not over the picture, so people and furniture in front cover it.
import * as THREE from 'three';
import { FLOOR_Y } from './layout.js';

// 可以改：EDGE 是亮邊的顏色，FILL 是座位上那片光的顏色，PX 是亮邊有幾個像素寬。
const EDGE = 0xffbd5c, FILL = 0xfff0d0, PX = 3.2;                    // the colour of the edge and of the light on a seat; how wide the edge is, in pixels
const GROW = 0.03, SOME = 128;                                       // metres round a box that still belong to it; triangles looked at together
const NOT = new Set(['plaster', 'ceiling', 'floor', 'glass', 'contact']);      // never part of a thing

// The body on a seat, seen from above: [head or 0, start and end of the trunk along the way it faces, half width at both], in metres from the seat's own point.
const BODY = { lie: [0.02, 0.36, 1.5, 0.21, 0.12], lounge: [-0.12, 0.2, 0.98, 0.21, 0.13], sit: [null, 0, 0.12, 0.2, 0.2] };
export function bodyOf(s) {
  const [head, from, to, a, b] = BODY[s.pose], dir = [Math.sin(s.facing), Math.cos(s.facing)], y = FLOOR_Y[s.f] + s.h, ends = [(head ?? from) - 0.24, to + 0.24].map(d => [s.at[0] + dir[0] * d, s.at[1] + dir[1] * d]);
  const lo = [0, 1].map(i => Math.min(ends[0][i], ends[1][i]) - 0.24), hi = [0, 1].map(i => Math.max(ends[0][i], ends[1][i]) + 0.24);
  return { head, from, to, a, b, dir, at: s.at, y, box: [lo[0], y - 0.16, lo[1], hi[0], y + 0.14, hi[1]] };
}

// The triangles of a mesh in small bundles with a box each, made the first time, so that a look only touches what is close.
const known = new WeakMap();
function bundles(g) {
  let list = known.get(g); if (list) return list; list = []; known.set(g, list);
  const p = g.attributes.position, idx = g.userData.whole ?? g.index?.array, n = idx?.length ?? p.count;
  for (let i = 0; i < n; i += SOME * 3) {
    const to = Math.min(n, i + SOME * 3), b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let j = i; j < to; j++) { const v = idx ? idx[j] : j, q = [p.getX(v), p.getY(v), p.getZ(v)]; for (let k = 0; k < 3; k++) { if (q[k] < b[k]) b[k] = q[k]; if (q[k] > b[k + 3]) b[k + 3] = q[k]; } }
    list.push([i, to, new THREE.Box3(new THREE.Vector3(...b.slice(0, 3)), new THREE.Vector3(...b.slice(3)))]);
  }
  return list;
}
const near = new THREE.Box3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), one = new THREE.Matrix4();
// Every triangle inside the box. up: only those one could lie on, and also those that reach out of it.
export function inside(roots, box, up = false) {
  const out = [], all = new THREE.Box3(new THREE.Vector3(...box.slice(0, 3)).subScalar(GROW), new THREE.Vector3(...box.slice(3)).addScalar(GROW)); all.min.y = Math.max(all.min.y, box[1] - 0.001);
  const look = o => {
    if (!o.visible || o.userData.noHint) return; for (const k of o.children) look(k);
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh && !o.userData.each || NOT.has(o.name) || o.material.transparent && !o.material.depthWrite || !o.geometry.attributes.position) return;      // no glow, no shadow
    const p = o.geometry.attributes.position, idx = o.geometry.index?.array;
    for (let w = 0; w < (o.isInstancedMesh ? o.count : 1); w++) { const m = o.isInstancedMesh ? (o.getMatrixAt(w, one), one.premultiply(o.matrixWorld)) : o.matrixWorld;      // many drawn at once light up only when they say so: userData.each
    for (const [i, to, own] of bundles(o.geometry)) if (near.copy(own).applyMatrix4(m).intersectsBox(all)) for (let j = i; j < to; j += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, idx ? idx[j + k] : j + k).applyMatrix4(m));
      if (up) { e.copy(c).sub(b).cross(near.min.copy(a).sub(b)); if (e.y < 0.25 * e.length() || Math.min(a.y, b.y, c.y) < all.min.y || Math.max(a.y, b.y, c.y) > all.max.y || Math.min(a.x, b.x, c.x) > all.max.x || Math.max(a.x, b.x, c.x) < all.min.x || Math.min(a.z, b.z, c.z) > all.max.z || Math.max(a.z, b.z, c.z) < all.min.z) continue; }
      else if (!all.containsPoint(a) || !all.containsPoint(b) || !all.containsPoint(c)) continue;
      out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    } }
  };
  for (const r of roots) look(r); return out;
}
// A thin frame round a flat board, across the thinnest side of the box and a little on the side of the eye.
function frame([x0, y0, z0, x1, y1, z1], eye) {
  const X = x1 - x0 < z1 - z0, m = X ? (x0 + x1) / 2 : (z0 + z1) / 2, f = m + 0.03 * Math.sign(eye[X ? 0 : 2] - m), [a, b] = X ? [z0, z1] : [x0, x1], w = 0.003, at = (u, y) => X ? [f, y, u] : [u, y, f];
  const four = d => [[a - d, y0 - d], [b + d, y0 - d], [b + d, y1 + d], [a - d, y1 + d]].map(q => at(...q)), p = four(0), q = four(w); return [0, 1, 2, 3].flatMap(i => { const n = (i + 1) % 4; return [p[i], q[i], q[n], p[i], q[n], p[n]].flat(); });
}
// A place to lie where nothing was found, just over the seat.
const mat = ([x0, , z0, x1, , z1], y) => [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]].flatMap(([x, z]) => [x, y + 0.02, z]);

// roots(): what of the scene can be lit up.
export function createHint({ scene, roots }) {
  const group = new THREE.Group(), grown = { value: 0 }, size = { value: new THREE.Vector2(1, 1) }, trunk = { value: new THREE.Vector4() }, head = { value: 9 }, at = { value: new THREE.Vector2() }, dir = { value: new THREE.Vector2(1, 0) };
  // The edge: the shape eight times, moved a few pixels to every side, everywhere but on the shape itself. mask marks where that is (the stencil buffer).
  const rim = new THREE.InstancedBufferGeometry(); rim.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]).flat()), 2)); rim.instanceCount = 8;
  const edge = new THREE.Mesh(rim, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, uniforms: { grown, size, colour: { value: new THREE.Color(EDGE).convertLinearToSRGB() } },
    vertexShader: 'attribute vec2 off; uniform float grown; uniform vec2 size; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_Position.xy += off * grown * 2.0 / size * gl_Position.w; }',
    fragmentShader: 'uniform vec3 colour; void main() { gl_FragColor = vec4(colour, 1.0); }',
  }));
  const mask = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }));
  const place = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { grown, trunk, head, at, dir, colour: { value: new THREE.Color(FILL).convertLinearToSRGB() }, line: { value: new THREE.Color(EDGE).convertLinearToSRGB() } },
    vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 w; uniform float grown, head; uniform vec2 at, dir; uniform vec4 trunk; uniform vec3 colour, line;
      void main() {
        vec2 q = w.xz - at, p = vec2(dot(q, dir), dot(q, vec2(-dir.y, dir.x))); float t = clamp((p.x - trunk.x) / (trunk.y - trunk.x), 0.0, 1.0), d = length(p - vec2(mix(trunk.x, trunk.y, t), 0.0)) - mix(trunk.z, trunk.w, t);
        d = min(d, length(p - vec2(head, 0.0)) - 0.125); float f = fwidth(d), rim = 1.0 - smoothstep(0.008, 0.008 + 1.5 * f, abs(d)), inner = 1.0 - smoothstep(-f, f, d), a = max(rim * 0.95, inner * 0.5) * grown / ${PX.toFixed(1)}; if (a < 0.01) discard;
        gl_FragColor = vec4(mix(colour, line, rim), a); }`,
  }));
  for (const m of [mask, edge, place]) { m.frustumCulled = false; m.renderOrder = m === mask ? 0.9 : 1; m.userData.noHint = true; m.matrixAutoUpdate = false; group.add(m); }
  scene.add(group); group.visible = false;
  const none = new Float32Array(9), fill = (m, v) => { const was = m.geometry.attributes.position, now = new THREE.BufferAttribute(v.length ? new Float32Array(v) : none, 3); if (was) m.geometry.dispose(); m.geometry.setAttribute('position', now); };
  for (const m of [mask, edge, place]) fill(m, []);
  const same = (p, q) => p && q && p.pose === q.pose && Math.abs(p.at[0] - q.at[0]) + Math.abs(p.at[1] - q.at[1]) < 0.004;
  let on = null, seat = null, share = 0, left = 0;
  // What is lit for a thing: the triangles, and whether they are the thing's own. Also for the tests.
  function shapeOf(o, eye = [0, 0, 0]) {
    if (o.seat) { const body = bodyOf(o.seat), b = body.box; if (o.spot) for (const i of [0, 2, 3, 5]) b[i] = o.box[i]; const v = inside(roots(), b, true);      // a place anywhere on something big: all of it, once
      return { own: v.length > 0, v: v.length ? v : mat(body.box, body.y) }; }
    const b = o.lit ?? o.box, v = o.flat ? [] : inside(roots(), b); return { own: v.length > 0, v: v.length ? v : frame(b, eye) };
  }
  return {
    shapeOf, group,                                                    // group: only shown for the picture on the screen, not in mirrors, which have no stencil buffer
    get on() { return on; },
    // thing: { id, zh, box, lit, seat, flat, word }, or null. eye: where the camera is. w, h: the size of the screen.
    show(thing, dt, eye, w, h) {
      if (thing?.word) thing = null; size.value.set(w, h); left -= dt;
      const other = !!thing && (on?.id !== thing.id || !share), moved = !!thing?.seat && !same(seat, thing.seat);
      if (thing && (other || moved && !thing.spot || !thing.seat && (left < 0 || on.zh !== thing.zh))) {
        const { v, own } = shapeOf(thing, eye), flat = !!thing.seat; left = 0.25; if (other) share = 0; fill(edge, flat ? [] : v); fill(mask, own && !flat ? v : []); fill(place, flat ? v : []);
      }
      if (other || moved) { on = thing; seat = thing.seat; if (seat) { const b = bodyOf(seat); trunk.value.set(b.from, b.to, b.a, b.b); head.value = b.head ?? b.from; at.value.set(...b.at); dir.value.set(...b.dir); } }
      if (thing) on = thing;
      share = Math.max(0, Math.min(1, share + (thing ? dt / 0.12 : -dt / 0.15))); grown.value = PX * share; mask.visible = edge.visible = place.visible = share > 0 && !!on; if (!thing && !share) on = seat = null;
    },
    // Bundles for what is new in the scene, one mesh at a time, so that the first look costs nothing either.
    prepare() { let done = false; const look = o => { if (done || !o.visible || o.userData.noHint) return; if (o.isMesh && !o.isSkinnedMesh && !NOT.has(o.name) && !known.has(o.geometry) && o.geometry.attributes.position) { bundles(o.geometry); done = true; return; } for (const k of o.children) look(k); }; for (const r of roots()) look(r); },
  };
}
