// 走路和跑步時，髖、膝、腳在每一刻的角度。
// How people walk and run: hip, knee and foot angles through one stride. 0 is the moment a heel touches, 1 the next touch of the same heel.
// The angles follow the usual gait-laboratory curves for an adult; what they mean in metres is worked out from the figure's own legs.
import { D } from '../maths.js';

const curve = points => {                            // a smooth closed curve through [part of the stride, degrees]
  const n = points.length, x = points.map(p => p[0]), y = points.map(p => p[1]), X = i => x[(i + n) % n] + Math.floor(i / n), Y = i => y[(i + n) % n], slope = i => (Y(i + 1) - Y(i - 1)) / (X(i + 1) - X(i - 1));
  return t => { t = ((t % 1) + 1) % 1; let i = n - 1; while (i > 0 && x[i] > t) i--; if (t < x[0]) { i = -1; } const a = X(i), h = X(i + 1) - a, u = (t - a) / h, v = 1 - u; return Y(i) * (1 + 2 * u) * v * v + slope(i) * h * u * v * v + Y(i + 1) * u * u * (3 - 2 * u) - slope(i + 1) * h * u * u * v; };
};
export const WALK = {
  down: 0.62, stride: 1.45, low: 0.05,               // share of the stride a foot is down, metres in a stride at an easy 1.4 m/s, when the hips are lowest
  hip: curve([[0, 28], [0.1, 24], [0.2, 15], [0.3, 5], [0.4, -4], [0.5, -10], [0.56, -9], [0.62, -2], [0.7, 13], [0.8, 26], [0.87, 30], [0.94, 29]]),
  knee: curve([[0, 5], [0.07, 13], [0.14, 18], [0.22, 15], [0.32, 8], [0.4, 5], [0.48, 9], [0.55, 22], [0.62, 40], [0.7, 58], [0.75, 60], [0.82, 45], [0.9, 16], [0.96, 3]]),
  foot: curve([[0, -18], [0.04, -8], [0.08, 0], [0.2, 0], [0.35, 0], [0.43, 3], [0.5, 14], [0.57, 36], [0.62, 52], [0.68, 55], [0.76, 30], [0.84, 2], [0.92, -15], [0.97, -19]]),
};
export const RUN = {
  down: 0.33, stride: 2.6, low: 0.16,
  hip: curve([[0, 32], [0.1, 27], [0.2, 12], [0.3, -3], [0.38, -10], [0.44, -8], [0.55, 12], [0.65, 33], [0.76, 46], [0.86, 45], [0.94, 37]]),
  knee: curve([[0, 16], [0.08, 30], [0.16, 40], [0.26, 32], [0.36, 18], [0.42, 24], [0.52, 62], [0.62, 92], [0.7, 95], [0.8, 70], [0.9, 32], [0.96, 17]]),
  foot: curve([[0, -6], [0.05, 0], [0.13, 0], [0.2, 14], [0.27, 36], [0.33, 56], [0.45, 76], [0.6, 80], [0.72, 55], [0.84, 18], [0.94, -4]]),
};

const N = 48;
// Where the ankle goes when the foot tips: over its ball with the heel up (positive), over its heel with the toes up. dz forward, h above the floor.
export const roller = (ankle, ball, heel) => a => { const p = a > 0 ? ball : -heel; return { dz: p * (1 - Math.cos(a)) + ankle * Math.sin(a), h: a > 0 ? ankle * Math.cos(a) + ball * Math.sin(a) : ankle * Math.cos(a) + heel * Math.sin(-a) }; };

// The way a foot travels through the air: how far along (0..1), how high, and its tilt, for t from lift to landing.
export function swingOf(g, thigh, shin, roll, hipHeight) {
  const at = p => { const h = g.hip(p) * D, k = g.knee(p) * D, a = g.foot(p) * D, r = roll(a); return { x: p * g.stride + thigh * Math.sin(h) + shin * Math.sin(h - k) - r.dz, y: hipHeight(p) - thigh * Math.cos(h) - shin * Math.cos(h - k) - r.h, a }; };
  const list = Array.from({ length: N + 1 }, (_, i) => at(g.down + (1 - g.down) * i / N - (i === N ? 1e-6 : 0))), a = list[0], b = list[N];
  const read = (k, t) => { const f = Math.min(N - 1e-6, Math.max(0, t * N)), i = Math.floor(f); return list[i][k] + (list[i + 1][k] - list[i][k]) * (f - i); };
  return { along: t => (read('x', t) - a.x) / (b.x - a.x), up: t => Math.max(0, read('y', t) - a.y - (b.y - a.y) * t), tilt: t => read('a', t), ahead: b.x - g.stride };
}
