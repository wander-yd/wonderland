// Lotus 房間的佈置：初雪。
// One way the room can look: snow. Loaded only while it is in use.
import { pour } from './pour.js';
import { shapeKit } from './kit.js';

export const id = 'snow', zh = '初雪';
// What you bump into, as in layout.js (all upstairs).
export const blocks = [
  { r: [0.12, 8.3, 3.2, 3.58], h: 0.12, k: 'tatami' }, { r: [0.6, 8.4, 2.08, 0.24], y: 0.12, h: 1.35, prop: true }, { r: [0.72, 8.83, 2.03, 1.4], y: 0.12, h: 0.2 },
  { r: [1.7, 10.8, 1.3, 0.7], y: 0.12, h: 0.35 }, { r: [3.4, 11.28, 1.5, 0.58], h: 1.85 },
  { r: [0.94, 10.95, 0.62, 0.4], y: 0.12, h: 1.4, k: 'lotus' },
];
export const seats = [{ at: [3.07, 11.13], h: 0.22, facing: -Math.PI / 2, look: [2.2, 4.0, 12.6], pose: 'sit', zh: '看雪的位子' }, { at: [1.0, 9.53], h: 0.36, facing: Math.PI / 2, look: [4.6, 4.2, 10.6], pose: 'lie', zh: '被鋪' }];
// Lotus's own place: the cushion at the table by the window.
export const lotus = { at: [1.27, 11.15], y: 0.205, h: 0, facing: Math.PI / 2, pose: 'kneel' };
// c is the colour of the light; kind 'none' has no lamp to see.
export const lamps = [{ at: [2.4, 2.1, 9.9], p: 2.6, c: [1, 0.9, 0.76], k: 'paper' }, { at: [0.55, 0.45, 10.75], p: 0.7, c: [1, 0.9, 0.76], k: 'paper' }, { at: [0.7, 1.6, 10.1], p: 0.8, c: [0.62, 0.78, 1], k: 'none' }, { at: [2.5, 1.7, 11.3], p: 0.8, c: [0.62, 0.78, 1], k: 'none' }];
export const fill = [0.5, 0.48, 0.46];               // light from all round, for the small things in props()

// The big pieces, which take part in the baked light.
export function build(s) {
  const { T, box, legs, wardrobe, futon, cushion } = shapeKit(s);
  wardrobe(0xb79a78, 0xc9ad8a, 0x17171a);
  futon(8.85, 0xf6f5f0, 0xe9edf2, 0xffffff);
  const lac = 0x1c1c20; legs(1.75, 10.85, 2.95, 11.45, 0.12, 0.42, 0.06, lac); box(1.7, 0.42, 10.8, 3.0, 0.46, 11.5, 'plain', 0x212126);
  cushion(1.34, 11.15, 0xdfe3e8); cushion(3.05 + 0.02, 11.15 - 0.02, 0xdfe3e8, 0.12, 0.22);
  // folding paper screen behind the futon
  const n = 4, w = 0.52; for (let i = 0; i < n; i++) { const x0 = 0.6 + i * w, x1 = x0 + w, a = i % 2 ? 8.42 : 8.62, b = i % 2 ? 8.62 : 8.42, y0 = T, y1 = T + 1.35;
    s.face([x0, y0, a], [x1, y0, b], [x1, y1, b], [x0, y1, a], 'linen', 0xf8f3e6, { cell: 0.2 });
    s.face([x1, y0, b], [x0, y0, a], [x0, y1, a], [x1, y1, b], 'linen', 0xf8f3e6, { cell: 0.2 });
    const bar = (u0, u1, v0, v1) => { const p = u => [x0 + (x1 - x0) * u, a + (b - a) * u + 0.012]; const [p0, q0] = p(u0), [p1, q1] = p(u1); const e = [[p0, y0 + v0, q0], [p1, y0 + v0, q1], [p1, y0 + v1, q1], [p0, y0 + v1, q0]]; s.face(...e, 'plain', 0x2a2622); s.face(...e.map(k => [k[0], k[1], k[2] - 0.024]).reverse(), 'plain', 0x2a2622); };
    bar(0, 0.05, 0, 1.35); bar(0.95, 1, 0, 1.35); bar(0, 1, 0, 0.04); bar(0, 1, 1.31, 1.35); for (const v of [0.35, 0.67, 0.99]) bar(0, 1, v, v + 0.012); for (const u of [0.35, 0.65]) bar(u, u + 0.018, 0, 1.35);
  }
}

// The small things, made when the page opens.
export function props(THREE, kit) {
  const { F, G, mat, add, ball, cup } = kit;
  const bk = mat(0x1b1b20, { roughness: 0.3 }), wt = mat(0xf2efe8); cup(2.15, 0.46, 11.12, wt); cup(2.62, 0.46, 11.05, wt); pour(THREE, kit, { id: 'tea-snow', pot: [2.62, 0.46, 11.3, bk, 0.9], cup: [2.62, 0.46, 11.05] });
  add(new THREE.LatheGeometry([[0.035, 0], [0.055, 0.05], [0.05, 0.11], [0.02, 0.17], [0.024, 0.2]].map(p => new THREE.Vector2(...p)), 28), mat(0x17171a, { roughness: 0.3, side: THREE.DoubleSide }), 1.93, 0.46, 11.2);
  const st = mat(0x7f9a55), X = 1.93, Z = 11.2; const stem = (dx, dz, y) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(X, F + 0.62, Z), new THREE.Vector3(X, F + 0.62 + (y - 0.62) * 0.7, Z), new THREE.Vector3(X + dx, F + y, Z + dz)); G.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.005, 6), st)); };
  const lily = (dx, dz, y, k) => { stem(dx, dz, y); const o = new THREE.Group(); o.position.set(X + dx, F + y, Z + dz); o.rotation.set(dz * 3, 0, -dx * 4); for (let i = 0; i < 6; i++) { const a = new THREE.Group(), t = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat(0xf7f3e0, { emissive: 0xf7f3e0, emissiveIntensity: 0.12 })); m.scale.set((i % 2 ? 0.026 : 0.02) * k, 0.055 * k, 0.005); m.position.y = 0.055 * k; t.rotation.x = 0.8; t.add(m); a.rotation.y = i * Math.PI / 3; a.add(t); o.add(a); } const th = new THREE.Mesh(new THREE.SphereGeometry(0.014 * k, 12, 8), mat(0xc9d06a)); th.position.y = 0.012; o.add(th); G.add(o); };
  lily(0.1, -0.04, 0.98, 1.2); lily(-0.09, -0.06, 0.88, 1); stem(0.02, 0.06, 1.05); const bd = ball(X + 0.02, 1.07, Z + 0.06, 0.013, 0.035, 0.013, mat(0xe6e8c0)); bd.name = 'b';
  for (const [dx, dz, y] of [[0.16, 0.05, 0.8], [-0.17, 0.03, 0.78], [0.05, -0.15, 0.76]]) stem(dx, dz, y);
}
