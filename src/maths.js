// 到處都用得到的小計算。
// The small sums that everything uses. No house, no three.js: just numbers.
export const D = Math.PI / 180;                                                                    // degrees times D are radians
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;                                                    // k 0: a, 1: b
export const glide = t => t * t * (3 - 2 * t);                                                      // 0 to 1, slow at both ends. t has to be between them
export const smooth = (v, a = 0, b = 1) => glide(clamp((v - a) / (b - a)));                         // the same for any v: 0 up to a, 1 from b
export const smoothstep = (a, b, v) => smooth(v, a, b);                                             // in the order that shaders have it
export const turn = a => Math.atan2(Math.sin(a), Math.cos(a));                                      // the short way round, -half a turn to half a turn
