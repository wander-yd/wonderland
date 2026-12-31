// 現成的手勢，每根手指彎幾度。
// 可以改：下面每個手勢裏手指彎多少度。
// Hand shapes. bend: index to little finger [sideways, first, second, last joint] in degrees; sideways towards the thumb is positive.
// thumb: the way its three pieces point, seen from the palm: [towards the fingers, towards the index finger, towards the back of the hand] each (src/live/fingers.js).
const UP = [0.35, 0.93, 0.05, 0.12, 0.99, 0.02, 0.02, 1, 0.05], OUT = [0.62, 0.76, -0.18, 0.72, 0.69, -0.05, 0.75, 0.66, 0.05], EASE = [0.72, 0.55, -0.42, 0.86, 0.4, -0.32, 0.92, 0.28, -0.28], OVER = [0.66, 0.3, -0.7, 0.6, -0.3, -0.74, 0.35, -0.86, -0.38];
const SHUT = [0, 82, 98, 58];
export const SHAPES = [
  { id: 'easy', zh: '放鬆', bend: [[2, 10, 16, 9], [0, 15, 20, 11], [-2, 20, 24, 13], [-5, 25, 28, 15]], thumb: EASE },
  { id: 'open', zh: '張開', bend: [[13, -4, 2, 0], [3, -5, 2, 0], [-8, -4, 2, 0], [-20, -2, 3, 0]], thumb: OUT },
  { id: 'fist', zh: '握拳', bend: [SHUT, SHUT, SHUT, SHUT], thumb: OVER },
  { id: 'point', zh: '指', bend: [[0, 0, 4, 2], SHUT, SHUT, SHUT], thumb: OVER },
  { id: 'two', zh: '比耶', bend: [[12, 0, 3, 0], [-11, 0, 3, 0], SHUT, SHUT], thumb: OVER },
  { id: 'good', zh: '讚', bend: [SHUT, SHUT, SHUT, SHUT], thumb: UP },
  { id: 'ok', zh: 'OK', bend: [[4, 52, 58, 30], [2, 14, 16, 8], [-6, 6, 10, 5], [-16, 0, 6, 3]], thumb: [0.8, 0.32, -0.5, 0.86, 0.12, -0.5, 0.86, 0.1, -0.5] },
];
export const shape = id => SHAPES.find(s => s.id === id);
// Between two shapes.
export const between = (a, b, k) => ({ bend: a.bend.map((f, i) => f.map((v, c) => v + (b.bend[i][c] - v) * k)), thumb: a.thumb.map((v, i) => v + (b.thumb[i] - v) * k) });
