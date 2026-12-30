// 屋外的路線圖：小路、小溪、水潭、高地在哪裏。
// The way it lies outside, as data: metres, x east, z south, as in src/layout.js. Heights are metres above the flat ground round the house. land.js makes the ground from it.
// 可以改：每一條線都是一串點 [x, z]。改了以後執行 node tests/outdoors.mjs，看每條路走不走得通、有多斜。
export const BOUNDS = [-31, -34, 49, 46];
export const SMALL = [[6.2, 15.5], [8.6, 20], [14, 21.5], [19.8, 20.9], [24.4, 17], [26, 8], [23, -4], [12, -11], [-1, -10], [-10, -3], [-11, 9], [-5, 17], [2, 19.5]];      // the ring round the house, south of the place for snow houses
export const PATHS = {
  door: [[6.2, 12.2], [6.2, 15.5]],
  south: [[17.4, 21.4], [19.6, 23.6], [20.4, 26], [22, 29.5], [26, 35], [33, 39.5], [41, 38], [45, 31], [43.5, 22], [40, 13], [40.5, 3], [42.5, -7], [42, -16]],
  over: [[42, -16], [43, -23], [40.5, -28.5], [34.5, -30.5], [27, -30], [18, -28], [7, -26]],
  west: [[7, -26], [-6, -24.5], [-17, -20], [-25, -11], [-27, 1], [-25, 12], [-19, 22], [-9, 27], [0, 25], [2, 19.5]],
  brook: [[22.9, -4.2], [27, -9.3], [31, -13], [36, -15.2], [42, -16]],
  pool: [[36, -15.2], [33.5, -17], [29.8, -17.6], [25.5, -20.8], [17, -20.6], [9, -19]],
  north: [[7, -26], [9, -19], [8, -10.7]],
  spring: [[-10.6, 3], [-16, 6.5], [-21, 6], [-26.4, 5]],
  log: [[20.4, 25.8], [25, 25.9], [29.5, 23], [35, 19], [41.1, 16]],
};
export const BROOK = [[34, -22.5], [30, -16.5], [25, -11.5], [19.6, -6.4], [20.9, 0], [21.7, 7], [21.7, 12], [21.9, 16.5], [24.1, 21.4], [27.4, 26.3], [33, 30]];
export const TOP_BROOK = [[36, -42], [34.8, -34], [34.4, -30], [34, -26.6]], OUTFLOW = [[36.5, 34], [37.6, 39.3], [36.3, 45], [37.5, 53]];
export const POOL = [34, -23, 4.4, 3.4], POND = [36, 31, 6, 4.6];                      // middle, half as wide, half as deep
// What stays as level as it is today: [x, z, wide, deep, how far round it]. The house, the pet yard, the place for snow houses, the snowman.
export const LEVEL = [[0, 0, 18, 12, 2.2], [-6.6, 3.6, 6.48, 5.4, 1.2], [10.5, 12.9, 9.5, 6.5, 0.8], [8.6, 15.2, 2, 2, 1]];
// The foot of the high ground, from east to west: x, z, how wide the slope is there. 0.7 is a cliff, 13 a gentle hill.
export const EDGE = [[70, -12, 14], [52, -18, 13], [43.4, -22.6, 11], [40.6, -24.6, 1.6], [38, -26.2, 0.7], [34, -26.6, 0.7], [29.5, -26.2, 0.7], [26, -24.8, 1.6], [21.5, -25, 7], [14, -27, 13], [4, -33, 16], [-10, -44, 16]];
// 可以改：TOP 是高地有多高，公尺。WIDE 是小溪一半有多寬，DEEP 是中間多深。
export const TOP = 4, WIDE = 1.15, DEEP = 0.3;
// The brook is a row of level stretches with a small fall between them: [metres from the pool, height of the water].
export const LEVELS = [[0, 0.32], [7.5, 0.32], [7.9, 0.12], [16, 0.12], [16.4, -0.08], [24.5, -0.08], [24.9, -0.26], [41, -0.26], [41.4, -0.42], [52, -0.42], [52.4, -0.6], [80, -0.6]];
// How one gets over the water. kind: wood (a bridge with rails), slab (flat stones), log, stones (to step on). at: a place in the middle of the water. jump: beside the paths, with gaps.
// 可以改：哪裏有橋、哪一種。
export const CROSSINGS = [
  { kind: 'wood', path: 'small', at: [22.9, 18.9] }, { kind: 'slab', path: 'small', at: [19.8, -7.1] }, { kind: 'wood', path: 'south', at: [37.8, 39.3] }, { kind: 'slab', path: 'over', at: [34.2, -30.5] },
  { kind: 'stones', path: 'pool', at: [30.6, -17.5] }, { kind: 'log', path: 'log', at: [26.6, 25.1] }, { kind: 'stones', jump: true, at: [25, -11.5] },
];
// Stone steps where a path is steeper than one likes to walk.
export const STEPS = [{ path: 'over', from: [42.1, -16.8], to: [42.3, -25.7] }, { path: 'over', from: [9.4, -26.4], to: [20.8, -28.6] }];
