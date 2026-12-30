// Lotus 房間的佈置：蓮花水光。
// One way the room can look: water. Loaded only while it is in use.
import { smooth, turn } from '../maths.js';
import { pour } from './pour.js';
import { shapeKit, no } from './kit.js';

export const id = 'water', zh = '蓮花水光';
// What you bump into, as in layout.js (all upstairs).
export const blocks = [
  { r: [0.12, 8.3, 3.2, 3.58], h: 0.12, k: 'tatami' }, { r: [0.13, 8.32, 0.58, 1.66], h: 1.04 }, { r: [0.72, 10.33, 2.03, 1.4], y: 0.12, h: 0.2 },
  { r: [1.7, 9.1, 0.9, 0.8], y: 0.12, h: 0.4 }, { r: [3.4, 11.28, 1.5, 0.58], h: 1.85 },
  { r: [1.9, 8.52, 0.62, 0.4], y: 0.12, h: 1.4, k: 'lotus' },
];
export const seats = [{ at: [2.95, 9.5], h: 0.22, facing: -Math.PI / 2, look: [0.45, 3.8, 9.15], pose: 'sit', zh: '水族箱前' }, { at: [1.0, 11.03], h: 0.36, facing: Math.PI / 2, look: [4.6, 4.2, 9.9], pose: 'lie', zh: '被鋪' }];
// Lotus's own place: the green cushion, facing the tank.
export const lotus = { at: [2.26, 8.72], y: 0.205, h: 0, facing: -Math.PI / 2 + 0.12, pose: 'kneel', tight: 0.7 };
// c is the colour of the light; kind 'none' has no lamp to see.
export const lamps = [{ at: [0.42, 0.86, 8.7], p: 0.5, c: [0.2, 0.62, 1], k: 'none' }, { at: [0.42, 0.86, 9.6], p: 0.5, c: [0.2, 0.62, 1], k: 'none' }, { at: [1.1, 1.5, 9.2], p: 0.28, c: [0.2, 0.62, 1], k: 'none' },
      { at: [2.95, 0.42, 11.62], p: 1.25, c: [1, 0.66, 0.36], k: 'paper' }, { at: [2.6, 2.1, 9.9], p: 0.3, c: [1, 0.66, 0.36], k: 'none' }, { at: [3.7, 1.5, 10.2], p: 0.32, c: [1, 0.66, 0.36], k: 'none' }];
export const fill = [0.16, 0.2, 0.25];               // light from all round, for the small things in props()

// The big pieces, which take part in the baked light.
export function build(s) {
  const { box, legs, wardrobe, futon, cushion } = shapeKit(s);
  wardrobe(0x6a4a35, 0x7a573f, 0xc79a4e);
  box(0.13, 0, 8.32, 0.7, 0.45, 9.98, 'timber', 0x3a302b); for (let i = 0; i < 4; i++) box(0.7, 0.16, 8.36 + i * 0.4, 0.712, 0.42, 8.74 + i * 0.4, 'timber', 0x463a33, no);
  futon(10.35, 0xd9d6cc, 0x3d4a72, 0xe6e2d6);
  legs(1.75, 9.15, 2.55, 9.85, 0.12, 0.42, 0.06, 0x3b2a20); box(1.7, 0.42, 9.1, 2.6, 0.47, 9.9, 'oak', 0x4a3528);
  cushion(2.95, 9.5, 0x2f4a6b); cushion(2.2, 8.72, 0x2f6f73);
}

// The small things, made when the page opens.
export function props(THREE, kit) {
  const { F, G, tex, mat, add, cyl, ball, box, cup, butterfly, part, use } = kit;
  const x0 = 0.23, x1 = 0.67, z0 = 8.36, z1 = 9.94, y0 = 0.47, y1 = 1.04, wy = 0.98, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // painted water: light from above, shafts, sand
  const c = document.createElement('canvas'); c.width = 1024; c.height = 370; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 370);
  q.addColorStop(0, '#7fe0dc'); q.addColorStop(0.18, '#3aa6ab'); q.addColorStop(0.6, '#1d6470'); q.addColorStop(1, '#123c4c'); g.fillStyle = q; g.fillRect(0, 0, 1024, 370);
  for (let i = 0; i < 16; i++) { const x = (i * 397) % 1024, w = 20 + (i * 53) % 60, s = g.createLinearGradient(0, 0, 0, 340); s.addColorStop(0, 'rgba(200,255,245,.26)'); s.addColorStop(1, 'rgba(200,255,245,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - 60, 340); g.lineTo(x - 110, 340); g.fill(); }
  const w = new THREE.MeshBasicMaterial({ map: tex(c), side: THREE.DoubleSide }); w.color.setScalar(1.25);
  const back = add(new THREE.PlaneGeometry(z1 - z0, wy - y0), w, x0, (y0 + wy) / 2, cz); back.rotation.y = Math.PI / 2;
  for (const z of [z0, z1]) add(new THREE.PlaneGeometry(x1 - x0, wy - y0), new THREE.MeshBasicMaterial({ color: 0x2b8088, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), cx, (y0 + wy) / 2, z);
  box(cx, y0, cz, x1 - x0 - 0.01, 0.05, z1 - z0 - 0.01, mat(0x8f8670)); box(cx, y0 - 0.02, cz, x1 - x0 + 0.02, 0.02, z1 - z0 + 0.02, mat(0x111214));
  const top = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ color: 0x8fe6e2, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), cx, wy, cz); top.rotation.set(-Math.PI / 2, 0, 0); top.geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  const front = add(new THREE.PlaneGeometry(z1 - z0, wy - y0), new THREE.MeshBasicMaterial({ color: 0x2f9aa2, transparent: true, opacity: 0.16 }), x1, (y0 + wy) / 2, cz); front.rotation.y = Math.PI / 2; front.renderOrder = 5;
  const rim = mat(0x141518); for (const y of [y1 - 0.012]) { for (const x of [x0, x1]) box(x, y, cz, 0.012, 0.012, z1 - z0, rim); for (const z of [z0, z1]) box(cx, y, z, x1 - x0, 0.012, 0.012, rim); } for (const x of [x0, x1]) for (const z of [z0, z1]) box(x, y0, z, 0.012, y1 - y0, 0.012, rim);
  // stones, weeds
  for (const [z, x, r] of [[8.62, 0.35, 0.1], [8.76, 0.45, 0.06], [9.62, 0.32, 0.12], [9.78, 0.42, 0.07], [9.2, 0.3, 0.05]]) ball(x, y0 + 0.05 + r * 0.3, z, r, r * 0.75, r * 1.1, mat(0x4d5a60));
  for (let i = 0; i < 46; i++) { const z = [8.45, 8.55, 9.72, 9.84, 9.05][i % 5] + Math.sin(i * 7.1) * 0.06, x = 0.24 + (i * 0.37 % 1) * 0.22, h = 0.14 + (i * 0.61 % 1) * 0.22, m = add(new THREE.ConeGeometry(0.011, h, 5), mat([0x4f9a5a, 0x2f7a55, 0x7ab56a][i % 3]), x, y0 + 0.05 + h / 2, z); m.rotation.set(Math.sin(i * 3) * 0.2, 0, Math.cos(i * 5) * 0.15); }
  // lotus stems, pads and flower
  const petal = (ry, tilt, len, col, X, Y, Z) => { const h = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat(col, { roughness: 0.75, emissive: col, emissiveIntensity: 0.12 })); m.scale.set(len * 0.36, len * 0.5, len * 0.1); m.position.y = len * 0.5; const t = new THREE.Group(); t.rotation.x = tilt; t.add(m); h.rotation.y = ry; h.add(t); h.position.set(X, F + Y, Z); G.add(h); };
  const flower = (X, Y, Z, k) => { for (let i = 0; i < 9; i++) petal(i / 9 * 6.283, 1.15, 0.125 * k, 0xf3b9cb, X, Y, Z); for (let i = 0; i < 8; i++) petal(i / 8 * 6.283 + 0.3, 0.75, 0.12 * k, 0xf8d0dc, X, Y, Z); for (let i = 0; i < 6; i++) petal(i / 6 * 6.283, 0.35, 0.1 * k, 0xfdebef, X, Y, Z); ball(X, Y + 0.035 * k, Z, 0.022 * k, 0.03 * k, 0.022 * k, mat(0xe2b84a)); };
  const pad = (x, y, z, r, a = 0) => { const p = add(new THREE.CylinderGeometry(r, r * 0.9, 0.008, 32, 1, false, a, 5.9), mat(0x3f8a55, { side: THREE.DoubleSide }), x, y, z); p.rotation.x = 0.04; const st = cyl(x, y0 + 0.05, z, 0.006, 0.006, y - y0 - 0.05, mat(0x5a8a4e)); st.name = 's'; };
  pad(0.42, wy + 0.012, 9.28, 0.13, 1); pad(0.32, wy + 0.012, 9.02, 0.1, 3); pad(0.46, wy + 0.012, 8.84, 0.08, 5); pad(0.33, wy + 0.012, 9.5, 0.09, 2); pad(0.3, wy + 0.17, 9.12, 0.12, 4);
  cyl(0.42, y0 + 0.05, 9.14, 0.008, 0.007, 0.62, mat(0x5a8a4e)); flower(0.42, 1.14, 9.14, 1.15); cyl(0.4, y0 + 0.05, 8.96, 0.007, 0.006, 0.55, mat(0x5a8a4e)); const bud = ball(0.4, 1.1, 8.96, 0.028, 0.05, 0.028, mat(0xf0a5bc)); bud.name = 'b';
  // food for them: a pinch over the open side of the tank, which sinks slowly while they come up to it
  const FOOD = [0.52, 9.38], flake = mat(0xc9793a, { emissive: 0xc9793a, emissiveIntensity: 0.3 }), flakes = [0, 1, 2].map(i => part(FOOD[0], wy, FOOD[1], () => { for (let n = 0; n < 7; n++) { const a = n * 2.4 + i, r = 0.012 + 0.011 * ((n * 5 + i * 3) % 7); box(Math.min(x1 - 0.02, FOOD[0] + Math.cos(a) * r), wy + 0.012 * Math.sin(n * 3 + i), FOOD[1] + Math.sin(a) * r, 0.006, 0.002, 0.005, flake); } }));
  const meal = use({ id: 'fish', icon: 'fish', zh: () => '餵魚', at: [0.56, 1.0, FOOD[1]], size: [0.12, 0.2, 0.5], steps: 1, long: 15, stay: 1.1, sound: () => null, later: [[0.25, 'crumbs']],
    hand: t => [FOOD[0] + 0.02, wy + 0.17 + 0.006 * Math.sin(t * 34) * (t > 0 && t < 0.9 ? 1 : 0), FOOD[1]],
    run(t, n) { flakes.forEach((q, i) => { const s = t - 0.1 - i * 0.22, fall = Math.min(1, Math.max(0, s / 0.22)) ** 2; q.visible = n > 0 && s > 0 && t < 6.5 + i * 2.2; q.position.y = F + wy + 0.15 * (1 - fall) + 0.004 - (s > 0.22 ? 0.022 * (s - 0.22) : 0); }); } });
  // small fish; each one swims its own stretch of the tank
  [[8.75, 0.72, 0xff8a3a], [8.95, 0.62, 0xffb03a], [9.08, 0.8, 0xe8f0f4], [9.35, 0.66, 0x3f8cff], [9.45, 0.72, 0x3f8cff], [9.41, 0.6, 0x3f8cff], [9.65, 0.8, 0xff6a4a], [8.6, 0.86, 0x3f8cff], [9.25, 0.87, 0xffb03a]].forEach(([z, y, k], i) => {
    const fish = new THREE.Group(), m = mat(k, { emissive: k, emissiveIntensity: 0.35 }), part = (g, x, y, z, a, b, c) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.scale.set(a, b, c); fish.add(q); return q; };
    part(new THREE.SphereGeometry(1, 14, 10), 0, 0, 0, 0.01, 0.019, 0.038); part(new THREE.ConeGeometry(0.02, 0.034, 4), 0, 0, -0.046, 0.25, 1, 1).rotation.x = Math.PI / 2; part(new THREE.SphereGeometry(1, 8, 6), 0, 0.016, 0, 0.003, 0.014, 0.014);
    const x = 0.5 + (i % 3) * 0.035, mid = Math.min(9.68, Math.max(8.62, z)), reach = 0.1 + (i * 0.37 % 1) * 0.12, pace = 0.35 + (i * 0.23 % 1) * 0.3;
    const at = new THREE.Vector3(), last = new THREE.Vector3(); let yaw = null, when = 0;
    fish.userData.move = t => { const a = t * pace + i * 1.9, v = Math.cos(a); fish.position.set(x, F + y + 0.012 * Math.sin(t * 0.7 + i), mid + reach * Math.sin(a)); fish.rotation.y = v > 0.25 ? 0 : v < -0.25 ? Math.PI : Math.PI / 2 * (1 - v * 4);
      // To the food: each one in its own small round under it, the way it swims in front, and back again.
      const s = meal.t - i * 0.14, w = smooth(s, 0.7, 2.6) * (1 - smooth(s, 10.5, 13.5)); if (!meal.n || w <= 0) { yaw = null; return; }
      const b = t * (1.3 + 0.2 * (i % 4)) * (i % 2 ? 1 : -1) + i * 0.7, p = fish.position; p.lerp(at.set(Math.min(x1 - 0.045, FOOD[0] - 0.02 + 0.05 * Math.cos(b)), F + wy - 0.05 - 0.016 * (i % 5), FOOD[1] + 0.09 * Math.sin(b) + 0.02 * (i - 4)), w);
      const dx = p.x - last.x, dz = p.z - last.z, dt = Math.min(0.1, Math.max(0, t - when)); yaw ??= fish.rotation.y; if (Math.hypot(dx, dz) > 1e-4) yaw += turn(Math.atan2(dx, dz) - yaw) * (1 - Math.exp(-dt * 7)); fish.rotation.y += turn(yaw - fish.rotation.y) * smooth(w, 0, 0.3); last.copy(p); when = t; };
    G.add(fish);
  });
  // black tea set, butterfly inlay
  const bk = mat(0x45454f); box(2.15, 0.47, 9.5, 0.5, 0.012, 0.32, mat(0x8a6a4c)); pour(THREE, kit, { id: 'tea-water', pot: [2.12, 0.482, 9.42, bk], cup: [2.27, 0.482, 9.58] }); cup(2.27, 0.482, 9.58, bk); cup(2.02, 0.482, 9.6, bk);
  const b = add(new THREE.PlaneGeometry(0.27, 0.27), new THREE.MeshStandardMaterial({ map: tex(butterfly(512, null, '#8ea3a8')), transparent: true, roughness: 0.3, emissive: 0x334044, polygonOffset: true, polygonOffsetFactor: -2 }), 3.6, 1.3, 11.28); b.rotation.y = Math.PI;
}
