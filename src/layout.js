// 屋子的平面圖：房間、牆、家具、座位、燈。想搬東西就改這裏，改完跑 npm run bake。
// The house, described once. Everything else (visible walls, collision, camera
// blocking, the map) is generated from this file.
//
// Units are metres. x runs west to east, z runs north to south, y is up.
// f is the floor: 0 is downstairs, 1 is upstairs.

export const SIZE = { w: 18, d: 12 };
export const FLOOR_Y = [0, 3];
export const SLAB = 0.2;          // thickness of the upstairs floor
export const DOOR_H = 2.1;
export const EAVE = 5.6;          // roof height above the west and east walls
export const PITCH = 0.36;        // roof rise per metre towards the ridge at x = 9

export const roofY = x => EAVE + (SIZE.w / 2 - Math.abs(x - SIZE.w / 2)) * PITCH;

// [x, z, width, depth]. The first match wins, so small places come before the
// living room around them. "open" ones have no floor of their own.
export const rooms = [
  { id: 'entry',    f: 0, zh: '玄關',     en: 'Entry',          r: [5.1, 10, 2.3, 2],    tint: 0xc9b384 },
  { id: 'toilet',   f: 0, zh: '廁所',     en: 'Toilet',         r: [5.1, 0, 1.6, 3],     tint: 0xb3c4c9 },
  { id: 'lobby',    f: 0, zh: '小前室',   en: 'Lobby',          r: [6.7, 1.5, 1.8, 1.5], tint: 0xbcc4c6 },
  { id: 'storage',  f: 0, zh: '儲物間',   en: 'Storage',        r: [6.7, 0, 1.8, 1.5],   tint: 0xb9c0bf },
  { id: 'closet',   f: 0, zh: '樓梯下收納', en: 'Under the stairs', r: [8.5, 0, 3.5, 1.1], tint: 0xbcc4c6 },
  { id: 'stairs',   f: 0, zh: '樓梯',     en: 'Stairs',         r: [8.5, 1.1, 3.5, 1.9], tint: 0xc2bdb4 },
  { id: 'kitchen',  f: 0, zh: '廚房',     en: 'Kitchen',        r: [12, 0, 6, 5],        tint: 0xcdb6a6 },
  { id: 'dining',   f: 0, zh: '餐廳',     en: 'Dining',         r: [12, 5, 6, 7],        tint: 0xcbc0a4 },
  { id: 'game',     f: 0, zh: '遊戲室',   en: 'Game room',      r: [0, 0, 5.1, 5.3],     tint: 0xb4bfaf },
  { id: 'petnook',  f: 0, zh: '寵物角',   en: 'Pet corner',     r: [0, 5.3, 5.1, 2.8],   tint: 0xccb79a },
  { id: 'books',    f: 0, zh: '書房',     en: 'Book room',      r: [0, 8.1, 5.1, 3.9],   tint: 0xc4b0a0 },
  { id: 'living',   f: 0, zh: '客廳',     en: 'Living room',    r: [5.1, 3, 6.9, 9],     tint: 0xccbfa9 },

  { id: 'daisy',    f: 1, zh: 'Daisy 的臥室', en: "Daisy's room", r: [0, 0, 5.1, 3.6],   tint: 0xcbb5bc },
  { id: 'bath',     f: 1, zh: '公共浴室', en: 'Shared bath',    r: [0, 3.6, 5.1, 1.9],   tint: 0xb3c4c9 },
  { id: 'reserved', f: 1, zh: 'Metachan 的臥室', en: "Metachan's room",  r: [0, 5.5, 5.1, 2.7],   tint: 0xc3bfca },
  { id: 'lotus',    f: 1, zh: 'Lotus 的臥室', en: "Lotus's room", r: [0, 8.2, 5.1, 3.8], tint: 0xbab3cb },
  { id: 'landing',  f: 1, zh: '走廊',     en: 'Landing',        r: [5.1, 0, 3.4, 3],     tint: 0xbcc4c6 },
  { id: 'bridge',   f: 1, zh: '走廊',     en: 'Bridge',         r: [8.5, 0, 3.5, 1.1],   tint: 0xbcc4c6 },
  { id: 'stairtop', f: 1, zh: '樓梯',     en: 'Stairs',         r: [8.5, 1.1, 3.5, 1.9], tint: 0xffffff, open: true },
  { id: 'balcony',  f: 1, zh: '迴廊',     en: 'Open balcony',   r: [5.1, 3, 1.4, 9],     tint: 0xbcc4c6 },
  { id: 'private',  f: 1, zh: '你的客廳', en: 'Your living room', r: [12, 0, 6, 5.4],    tint: 0xb9c2a8 },
  { id: 'dressing', f: 1, zh: '衣帽間',   en: 'Dressing room',  r: [12, 5.4, 2.4, 2],    tint: 0xc9bfae },
  { id: 'ensuite',  f: 1, zh: '你的浴室', en: 'Your bathroom',  r: [14.4, 5.4, 3.6, 2],  tint: 0xb3c4c9 },
  { id: 'bedroom',  f: 1, zh: 'Wander 的臥室', en: "Wander's bedroom", r: [12, 7.4, 6, 4.6],    tint: 0xc3b8cb },
];

// Upstairs floor. Whatever is not covered here is open to below.
export const slabs = [[0, 0, 8.5, 3], [0, 3, 6.5, 9], [8.5, 0, 3.5, 1.1], [12, 0, 6, 12]];
// The entry reaches past the balcony, so that part has its own low ceiling.
export const ceilings = [{ r: [6.5, 10, 0.97, 2], y0: 2.66, y1: 2.8 }];

// Straight walls from a to b. Doors are [centre, width] and windows are
// [centre, width, sill, top], measured along the wall in house coordinates.
// Window heights count from that floor. A door marked 'open' has no door leaf.
const OUT = 0.24, IN = 0.14;
export const walls = [
  // downstairs, outside
  { f: 0, a: [0, 0], b: [18, 0], t: OUT, wins: [[2.5, 1.8, 0.9, 2.2], [5.9, 0.5, 1.4, 2.1], [14.8, 2.4, 1.1, 2.2]] },
  { f: 0, a: [0, 12], b: [18, 12], t: OUT, doors: [[6.2, 1]], wins: [[2.5, 1.8, 0.8, 2.2], [9.6, 3.8, 0.45, 2.7], [15, 3.2, 0.5, 2.3]] },
  { f: 0, a: [0, 0], b: [0, 12], t: OUT, doors: [[6.3, 1]], wins: [[2.4, 1.8, 0.9, 2.2], [7.35, 0.8, 0.5, 2.1], [10, 1.8, 0.8, 2.2]] },
  { f: 0, a: [18, 0], b: [18, 12], t: OUT, wins: [[1.8, 1.6, 1.1, 2.2], [7, 2.6, 0.8, 2.2]] },
  // downstairs, inside
  { f: 0, a: [5.1, 0], b: [5.1, 3], t: IN },
  { f: 0, a: [6.7, 0], b: [6.7, 3], t: IN, doors: [[2.375, 0.85]] },
  { f: 0, a: [8.5, 0], b: [8.5, 3], t: IN, doors: [[0.56, 0.86, 'open']] },
  { f: 0, a: [5.1, 3], b: [8.5, 3], t: IN, doors: [[7.9, 1, 'open']] },
  { f: 0, a: [6.7, 1.5], b: [8.5, 1.5], t: IN, doors: [[7.85, 0.86]] },
  { f: 0, a: [8.5, 1.1], b: [12, 1.1], t: IN },
  { f: 0, a: [12, 0], b: [12, 4.3], t: IN },
  { f: 0, a: [0, 5.3], b: [4, 5.3], t: IN },
  { f: 0, a: [0, 8.1], b: [5.1, 8.1], t: IN },
  { f: 0, a: [5.1, 10], b: [5.1, 12], t: IN },
  { f: 0, a: [5.1, 10], b: [7.4, 10], t: IN, doors: [[6, 1.3, 'open']] },
  { f: 0, a: [7.4, 10], b: [7.4, 12], t: IN, doors: [[10.9, 1.3, 'open']] },
  // upstairs, outside
  { f: 1, a: [0, 0], b: [18, 0], t: OUT, wins: [[2.5, 1.8, 0.9, 2.1], [9.4, 4.6, 0.9, 3.6], [15, 2.8, 0.7, 2.3]] },
  { f: 1, a: [0, 12], b: [18, 12], t: OUT, wins: [[2.5, 1.8, 0.7, 2.1], [9.3, 4.4, 0.3, 3.4], [15, 3.4, 0.5, 2.4]] },
  { f: 1, a: [0, 0], b: [0, 12], t: OUT, wins: [[1.8, 1.6, 0.9, 2], [4.5, 0.6, 1.4, 2], [6.85, 1.6, 0.9, 2], [10.1, 1.8, 0.7, 2]] },
  { f: 1, a: [18, 0], b: [18, 12], t: OUT, wins: [[2.7, 2.4, 0.7, 2.1], [6.4, 0.8, 1.2, 2], [9.7, 2, 0.7, 2.1]] },
  // upstairs, inside
  { f: 1, a: [5.1, 0], b: [5.1, 12], t: IN, doors: [[2.2, 0.9], [4.5, 0.9], [6.85, 0.9], [9.2, 0.9]] },
  { f: 1, a: [0, 3.6], b: [5.1, 3.6], t: IN },
  { f: 1, a: [0, 5.5], b: [5.1, 5.5], t: IN },
  { f: 1, a: [0, 8.2], b: [5.1, 8.2], t: IN },
  { f: 1, a: [12, 0], b: [12, 1.1], t: IN, doors: [[0.56, 0.86]] },
  { f: 1, a: [12, 5.4], b: [12, 12], t: IN, wins: [[9.7, 1.6, 0.9, 2]] },
  { f: 1, a: [12, 5.4], b: [18, 5.4], t: IN, doors: [[13.2, 0.9]] },
  { f: 1, a: [14.4, 5.4], b: [14.4, 7.4], t: IN, doors: [[6.4, 0.9]] },
  { f: 1, a: [12, 7.4], b: [18, 7.4], t: IN, doors: [[13.2, 0.9]] },
];

// Waist-high railings around everything open to below.
export const rails = [
  { f: 1, a: [6.5, 3], b: [6.5, 12] },
  { f: 1, a: [6.5, 3], b: [8.5, 3] },
  { f: 1, a: [8.5, 2.3], b: [8.5, 3] },
  { f: 1, a: [8.5, 1.1], b: [12, 1.1] },
  { f: 1, a: [12, 1.1], b: [12, 5.4] },
];

// An L: north from the living room, a landing, then west to the upper floor.
// yA is the height at the low-x or low-z end, yB at the other end.
export const stairs = {
  landing: { r: [10.8, 1.1, 1.2, 1.2], y: 1.41 },
  flights: [
    { r: [10.8, 2.3, 1.2, 1.96], axis: 'z', yA: 1.41, yB: 0, steps: 7 },
    { r: [8.5, 1.1, 2.3, 1.2], axis: 'x', yA: 3, yB: 1.41, steps: 8 },
  ],
  // Handrails on the open sides, 0.9 m above the steps. Same yA and yB.
  banisters: [
    { a: [10.8, 2.3], b: [10.8, 4.26], yA: 2.31, yB: 0.9 },
    { a: [8.5, 2.3], b: [10.8, 2.3], yA: 3.9, yB: 2.31 },
  ],
};

export const chimney = { r: [6.5, 6.6, 0.8, 2.2], hearth: [7.3, 6.8, 0.4, 1.8] };

// Furniture as plain blocks: r = [x, z, width, depth], h = height.
// y lifts a block off its floor; flat ones (h under 0.3) can be stepped on.
// back: the side a sofa or bed leans on. face: the side a shelf or chair opens to.
// 可以改：r 是 [西邊的 x, 北邊的 z, 寬, 深]，h 是高，f 是樓層（0 一樓，1 二樓）。搬沙發時，下面 seats 裏的座位也要一起搬。改完跑 npm run bake。
// This is how the house stands at Christmas. What stands there instead every day is in src/festive/everyday.js (instead).
export const furniture = [
  // living room and entry
  { f: 0, r: [7.9, 5.7, 3.8, 4.2], h: 0.02, k: 'rug' },
  { f: 0, r: [10.6, 6.4, 0.95, 2.6], h: 0.42, k: 'sofa', back: 'e' },
  { f: 0, r: [8.3, 5.6, 1.8, 0.85], h: 0.42, k: 'sofa', back: 'n' },
  { f: 0, r: [8.3, 8.95, 1.8, 0.85], h: 0.42, k: 'sofa', back: 's' },
  { f: 0, r: [8.8, 7.1, 0.8, 1.2], h: 0.4, k: 'table' },
  { f: 0, r: [5.17, 10.7, 0.4, 1.18], h: 0.45, k: 'bench' },
  { f: 0, r: [7.6, 11.07, 0.45, 0.45], h: 1.5, k: 'pine' },
  { f: 0, r: [5.25, 3.07, 1, 0.42], h: 0.62, k: 'record', back: 'n' },
  // pet corner and book room, and the low case between the pet corner and the game room
  // game room: see src/game, which has four looks
  { f: 0, r: [0.12, 5.15, 3.78, 0.3], h: 1.1, k: 'shelf', face: 'ns' },
  { f: 0, r: [3.3, 7.05, 1.3, 0.8], h: 0.14, k: 'petbed' },
  { f: 0, r: [0.12, 7.95, 4.88, 0.3], h: 2.3, k: 'shelf', face: 'ns', id: 'book-wall' },
  { f: 0, r: [0.12, 8.4, 0.35, 3.4], h: 0.75, k: 'shelf', face: 'e', id: 'low-case' },
  { f: 0, r: [2.4, 9.2, 0.9, 0.9], h: 0.42, k: 'sofa', back: 'n', wool: true },
  { f: 0, r: [3.5, 9.4, 0.45, 0.45], h: 0.55, k: 'table' },
  { f: 0, r: [2.1, 8.6, 2.5, 2.4], h: 0.02, k: 'rug' },
  // kitchen, island bar and dining
  // kitchen: true is drawn by src/kitchen, not src/house.js
  { f: 0, r: [12.22, 0.12, 0.68, 0.71], h: 1.78, k: 'fridge', kitchen: true },
  { f: 0, r: [12.96, 0.12, 4.92, 0.65], h: 0.92, k: 'counter', part: 'north', kitchen: true },
  { f: 0, r: [17.25, 0.77, 0.63, 2.18], h: 0.92, k: 'counter', part: 'east', kitchen: true },
  { f: 0, r: [13.3, 3.4, 3.4, 0.9], h: 1, k: 'counter', part: 'island', kitchen: true },
  ...[13.5, 14.4, 15.3, 16.2].map(x => ({ f: 0, r: [x, 4.4, 0.36, 0.36], h: 0.68, k: 'stool', kitchen: true })),
  { f: 0, r: [13.3, 6.5, 3.3, 1.1], h: 0.75, k: 'table', runner: true },
  ...[13.6, 14.7, 15.8].flatMap(x => [
    { f: 0, r: [x, 5.98, 0.45, 0.45], h: 0.45, k: 'chair', face: 's' },
    { f: 0, r: [x, 7.67, 0.45, 0.45], h: 0.45, k: 'chair', face: 'n' }]),
  { f: 0, r: [13.4, 11.28, 3.2, 0.6], h: 0.45, k: 'windowseat' },
  // toilet, storage and the space under the stairs
  { f: 0, r: [6, 0.12, 0.45, 0.65], h: 0.42, k: 'wc', back: 'n', low: true, id: 'toilet' },
  { f: 0, r: [5.17, 2.1, 0.4, 0.55], h: 0.85, k: 'basin', back: 'w', id: 'toilet' },
  { f: 0, r: [6.79, 0.14, 0.45, 1.25], h: 2, k: 'crates' },
  { f: 0, r: [9.4, 0.12, 2.4, 0.3], h: 1.6, k: 'crates' },
  // Metachan (the room called reserved): see src/meta, three looks as well
  // Daisy: see src/daisy, where her room has three looks
  // shared bath
  { f: 1, r: [0.15, 3.75, 0.8, 1.6], h: 0.6, k: 'tub', tap: 'n', id: 'bath' },
  { f: 1, r: [1.7, 3.7, 0.9, 0.45], h: 0.85, k: 'basin', back: 'n', id: 'bath' },
  { f: 1, r: [3.2, 3.7, 0.45, 0.65], h: 0.42, k: 'wc', back: 'n', low: true, id: 'bath' },
  // Lotus: see src/room, where her room has three looks
  // seat at the end of the balcony
  { f: 1, r: [5.25, 11.38, 1.1, 0.5], h: 0.42, k: 'windowseat' },
  // your rooms
  { f: 1, r: [13.4, 1.4, 3.2, 3.2], h: 0.02, k: 'rug' },
  { f: 1, r: [13.8, 3.6, 2.4, 0.9], h: 0.42, k: 'sofa', back: 's' },
  { f: 1, r: [14.4, 2.2, 1.2, 0.7], h: 0.4, k: 'table' },
  { f: 1, r: [17.3, 0.25, 0.45, 0.45], h: 1.3, k: 'pine' },
  { f: 1, r: [17.48, 4.2, 0.4, 1.1], h: 2.1, k: 'shelf', face: 'w' },
  { f: 1, r: [12.08, 5.5, 0.55, 1.8], h: 2, k: 'wardrobe', face: 'e' },
  { f: 1, r: [15.9, 6.53, 1.95, 0.78], h: 0.6, k: 'tub', tap: 'e', id: 'ensuite' },
  { f: 1, r: [15.4, 5.48, 1.2, 0.45], h: 0.85, k: 'basin', back: 'n', id: 'ensuite' },
  { f: 1, r: [17.2, 5.48, 0.45, 0.65], h: 0.42, k: 'wc', back: 'n', low: true, id: 'ensuite' },
  // Wander's bedroom: see src/bedroom, which has two looks
];

// Places to sit or lie down: at = [x, z] of your hips, or of your head when lying,
// h = height of the cushion, facing = where your body points, look = what you see first.
const S = 0, E = Math.PI / 2, N = Math.PI, W = -E, HEARTH = [7.3, 1.05, 7.7];
// 可以改：新的椅子、高腳凳、長凳加進上面的 furniture 就能坐，不用另外寫座位。forward 是坐得多靠前（公尺），免得背貼進椅背。
// A chair faces its table, a stool the island in front of it, a bench away from the wall it stands at.
function seatOn({ f, r: [x, z, w, d], h, k, face }) {
  const mid = [x + w / 2, z + d / 2], at = (forward, facing) => [mid[0] + Math.sin(facing) * forward, mid[1] + Math.cos(facing) * forward], sit = (at, facing, high, zh) => ({ f, at, h: high, facing, look: [at[0] + Math.sin(facing) * 2, f * 3 + 1, at[1] + Math.cos(facing) * 2], pose: 'sit', zh, on: k });
  if (k === 'chair') { const facing = face === 's' ? S : N; return [sit(at(0.03, facing), facing, h, '餐椅')]; }
  if (k === 'stool') return [{ ...sit([mid[0], mid[1] + 0.05], N, h + 0.01, '高腳凳'), tuck: 0.12 }];      // the front of the island is close: a little back, and the feet over the rungs
  if (k === 'bench') return [-0.27, 0.27].map(q => sit([mid[0] + 0.04, mid[1] + q], E, h, '玄關長凳'));
  return [];
}
// 可以改：soft 是坐下去有多軟，1 是沙發；沒寫就是硬的，不會彈。
export const seats = [
  ...[6.95, 7.7, 8.45].map(z => ({ f: 0, at: [11.02, z], h: 0.47, facing: W, look: HEARTH, pose: 'sit', soft: 1, zh: '沙發' })),
  ...[8.87, 9.53].map(x => ({ f: 0, at: [x, 6.14], h: 0.47, facing: S, look: HEARTH, pose: 'sit', soft: 1, zh: '沙發' })),
  ...[8.87, 9.53].map(x => ({ f: 0, at: [x, 9.26], h: 0.47, facing: N, look: HEARTH, pose: 'sit', soft: 1, zh: '沙發' })),
  { f: 0, at: [2.85, 9.72], h: 0.47, facing: S, look: [2.5, 1.35, 12], pose: 'sit', soft: 1, zh: '書房的沙發' },
  { f: 0, at: [13.95, 11.52], h: 0.48, facing: E, look: [15.4, 1.15, 13.4], pose: 'sit', zh: '窗邊' },
  { f: 0, at: [16.05, 11.52], h: 0.48, facing: W, look: [14.6, 1.15, 13.4], pose: 'sit', zh: '窗邊' },
  { f: 1, at: [5.8, 11.55], h: 0.45, facing: N, look: [10.5, 3.9, 6.8], pose: 'sit', zh: '迴廊窗邊' },
  ...[14.45, 15.55].map(x => ({ f: 1, at: [x, 3.98], h: 0.47, facing: N, look: [15, 4.3, 0], pose: 'sit', soft: 1, zh: '沙發' })),
  // on every chair, stool and bench of the list above, so that moving one there moves its seat too
  ...furniture.flatMap(seatOn),
  // in the bathtubs, with your back against the end away from the tap; along: your legs lie along the seat. tub: the id of the bathtub
  { f: 1, at: [0.55, 4.93], h: 0.1, facing: N, look: [0, 4.4, 3.9], pose: 'sit', along: true, tub: 'bath', zh: '浴缸' },
  { f: 1, at: [16.33, 6.92], h: 0.1, facing: E, look: [18.6, 4.35, 6.6], pose: 'sit', along: true, tub: 'ensuite', zh: '浴缸' },
  // on the toilets, once the lid is up. wc: the id of the toilet
  { f: 0, at: [6.225, 0.545], h: 0.45, facing: S, look: [6.2, 1.2, 3], pose: 'sit', wc: 'toilet', zh: '馬桶' },
  { f: 1, at: [3.425, 4.125], h: 0.45, facing: S, look: [3.4, 4.2, 5.5], pose: 'sit', wc: 'bath', zh: '馬桶' },
  { f: 1, at: [17.425, 5.905], h: 0.45, facing: S, look: [17.3, 4.2, 7.4], pose: 'sit', wc: 'ensuite', zh: '馬桶' },
];

// Timber posts under the balcony edges: [x, z].
export const posts = [[6.5, 3], [12, 5.3]];

// Lamps: where the light is, how strong, and what it looks like.
// s is what switches it, see switches below; without one it always burns.
// y counts from that floor. kinds: pendant, floor, table, sconce, lantern, paper, candle, pool, chandelier.
// 可以改：p 是亮度，at 是 [x, 離地高度, z]，s 是歸哪個開關管。改完跑 npm run bake，不然光不會變。
export const lamps = [
  { f: 0, at: [9.4, 4.3, 7.7], p: 9, k: 'chandelier', s: 'living' },
  { f: 0, at: [11.1, 1.45, 5.75], p: 2.6, k: 'floor', s: 'living-floor' },
  { f: 0, at: [9.2, 0.52, 7.7], p: 0.35, k: 'candle', s: 'tea-candles' },
  { f: 0, at: [6.62, 1.75, 3.12], p: 1.3, k: 'sconce', wall: 'n', s: 'living-wall' },
  { f: 0, at: [6.4, 2.25, 11], p: 1.9, k: 'pendant', s: 'entry' },
  { f: 0, at: [2.2, 2.1, 6.75], p: 2, k: 'pendant', s: 'pets' },
  { f: 0, at: [3.72, 0.95, 9.62], p: 1.9, k: 'table', s: 'books-table' },
  { f: 0, at: [1.6, 2.2, 10.7], p: 1.6, k: 'pendant', s: 'books' },
  { f: 0, at: [5.9, 2.25, 1.6], p: 1.4, k: 'pendant', s: 'toilet' },
  { f: 0, at: [7.6, 2.25, 2.25], p: 1.1, k: 'pendant', s: 'lobby' },
  { f: 0, at: [7.7, 2.25, 0.75], p: 0.9, k: 'pendant', s: 'storage' },
  { f: 0, at: [10.2, 2.25, 0.62], p: 0.8, k: 'pendant', s: 'closet' },
  { f: 0, at: [14.1, 1.85, 3.85], p: 2.4, k: 'pendant', s: 'kitchen' },
  { f: 0, at: [15.9, 1.85, 3.85], p: 2.4, k: 'pendant', s: 'kitchen' },
  { f: 0, at: [14.95, 1.75, 7.05], p: 3, k: 'pendant', s: 'dining' },
  { f: 0, at: [17.55, 1.68, 1.85], p: 0.7, k: 'none', s: 'kitchen' },          // under the hood
  { f: 0, at: [17.5, 1.3, 11.3], p: 1.5, k: 'floor', s: 'dining-floor' },
  { f: 1, at: [6.8, 2.1, 1.5], p: 2.2, k: 'pendant', s: 'landing' },
  { f: 1, at: [5.21, 1.75, 5.5], p: 1, k: 'sconce', wall: 'w', s: 'balcony' },
  { f: 1, at: [5.21, 1.75, 10.6], p: 1, k: 'sconce', wall: 'w', s: 'balcony' },
  { f: 1, at: [2.5, 2.2, 4.6], p: 1.7, k: 'pendant', s: 'bath' },
  { f: 1, at: [12.7, 1.45, 4.6], p: 2, k: 'floor', s: 'private-floor' },
  { f: 1, at: [15, 2.5, 2.4], p: 2.4, k: 'pendant', s: 'private' },
  { f: 1, at: [13.4, 2.2, 6.4], p: 1.3, k: 'pendant', s: 'dressing' },
  { f: 1, at: [16.2, 2.2, 6.3], p: 1.8, k: 'pendant', s: 'ensuite' },
  { f: 0, at: [5.35, 1.95, 12.26], p: 1.6, k: 'sconce', wall: 'n', out: true, s: 'porch' },
  { f: 0, at: [-0.26, 1.95, 5.5], p: 1.4, k: 'sconce', wall: 'e', out: true, s: 'yard' },
  { f: 0, at: [10.7, 0.12, 15.6], p: 0.9, k: 'lantern', out: true, s: 'lanterns' },
  { f: 0, at: [7.4, 0.12, 15.4], p: 0.9, k: 'lantern', out: true, s: 'lanterns' },
];
// Everything that can be switched on and off, by the s of its lamps. What hangs overhead has a plate on the wall by the door:
// plates = [x, y, z, the side of the wall it is on]. A lamp within reach is switched by its own chain (src/lamps/chain.js).
// 可以改：plates 是牆上燈掣的位置 [x, 離一樓地面的高度, z, 朝哪一面]。改完跑 npm run bake，tests/lamps.mjs 會查掣後面有沒有牆、有沒有被東西擋住。
export const switches = [
  { s: 'living', zh: '客廳吊燈', plates: [[6.92, 1.15, 9.93, 'n'], [7.12, 1.15, 3.07, 's']] }, { s: 'living-floor', zh: '立燈' }, { s: 'living-wall', zh: '壁燈' },
  { s: 'entry', zh: '玄關燈', plates: [[6.92, 1.15, 11.88, 'n'], [6.87, 1.15, 10.07, 's']] }, { s: 'pets', zh: '寵物角的燈', plates: [[4, 1.15, 5.31, 'e']] }, { s: 'books', zh: '書房吊燈', plates: [[5.03, 1.15, 10.3, 'w']] }, { s: 'books-table', zh: '桌燈' },
  { s: 'toilet', zh: '廁所燈', plates: [[6.3, 1.15, 2.93, 'n']] }, { s: 'lobby', zh: '小前室的燈', plates: [[7.22, 1.15, 2.93, 'n']] }, { s: 'storage', zh: '儲物間的燈', plates: [[8.43, 1.15, 1.15, 'w']] }, { s: 'closet', zh: '樓梯下的燈', plates: [[8.75, 1.15, 1.03, 'n']] },
  { s: 'kitchen', zh: '廚房燈', plates: [[12.02, 1.15, 4.3, 's']] }, { s: 'dining', zh: '餐桌吊燈', plates: [[12.11, 1.15, 5.3, 'e']] }, { s: 'dining-floor', zh: '立燈' },
  { s: 'landing', zh: '走廊燈', plates: [[5.17, 4.15, 2.87, 'e']] }, { s: 'balcony', zh: '迴廊壁燈', plates: [[5.17, 4.15, 7.55, 'e']] }, { s: 'bath', zh: '浴室燈', plates: [[5.03, 4.15, 5.15, 'w']] },
  { s: 'private', zh: '吊燈', plates: [[12.35, 4.15, 0.12, 's']] }, { s: 'private-floor', zh: '立燈' }, { s: 'dressing', zh: '衣帽間的燈', plates: [[13.87, 4.15, 5.47, 's'], [13.87, 4.15, 7.33, 'n']] }, { s: 'ensuite', zh: '浴室燈', plates: [[14.47, 4.15, 7.05, 'e']] },
  { s: 'porch', zh: '門口的燈' }, { s: 'yard', zh: '門口的燈' }, { s: 'lanterns', zh: '雪地提燈' },
  // Candles: lit and blown out where they stand, [x, y, z] each. They give little or no light of their own, and 全部關燈 leaves them alone.
  { s: 'mantel-candles', zh: '壁爐上的蠟燭', candles: [[7.38, 1.72, 7.0], [7.38, 1.72, 8.4]] }, { s: 'tea-candles', zh: '茶几上的蠟燭', candles: [[9.15, 0.54, 7.77]] }, { s: 'dining-candles', zh: '餐桌上的蠟燭', candles: [[14.5, 0.93, 7.05], [15.4, 0.93, 7.05]] },
];
// The plate of each room that changes its look (src/rooms.js), on a spot that stays free in every look.
export const roomPlates = { lotus: [5.03, 4.15, 9.87, 'w'], daisy: [5.03, 4.15, 2.81, 'w'], reserved: [5.03, 4.15, 7.5, 'w'], game: [3.75, 1.25, 5.23, 'n'], bedroom: [14.65, 4.15, 7.47, 's'] };
// 可以改：壁爐的位置和亮度 p。改完跑 npm run bake。
export const fire = { at: [7.55, 0.42, 7.7], p: 7, logs: [7.02, 0.35, 7.7], pile: [7.05, 0.35, 9.2] };      // at: where its light comes from. logs: where it burns. pile: the logs beside it

// Mirrors that reflect: the wall side they look to ('e' or 's'), where the glass is along that way (x or z),
// and the panes, [from, to, bottom, top], along the wall and up from that floor. A fifth number is how far behind the first pane this one hangs.
// frame: the glass has no frame of its own in src/house.js yet, so src/mirror.js makes one.
export const mirrors = [
  { id: 'dressing', f: 1, face: 'e', at: 12.6505, panes: [[5.58, 6.33, 0.18, 1.86], [6.49, 7.19, 0.18, 1.86, -0.019]] },   // on the wardrobe doors (src/closet)
  { id: 'ensuite', f: 1, face: 's', at: 5.504, panes: [[15.55, 16.45, 1.25, 1.9]] },
  { id: 'bath', f: 1, face: 's', at: 3.724, panes: [[1.85, 2.45, 1.25, 1.9]] },
  { id: 'toilet', f: 0, face: 'e', at: 5.196, panes: [[2.15, 2.6, 1.15, 1.85]], frame: true },
];

// Curtains that can be drawn, on the south wall; what the names mean is in src/curtains/cloth.js. Rooms that change their look bring their own.
// 可以改：open 是拉開時每片剩下多寬，y 是下擺和上緣的高度，at 是布離牆多遠。改完跑 npm run bake。
const south = { at: 11.755, room: -1, wall: 0.125, rod: 0xc79a4e };
export const curtains = [
  { id: 'living', f: 0, x: [7.45, 11.85], y: [0.04, 2.74], open: 0.32, ...south },
  // close to the wall and down to the seat only, so that its cushions stand before it
  { id: 'dining', f: 0, x: [13, 17], y: [0.5, 2.6], open: 0.36, ...south, at: 11.78, wall: 0.1, deep: 0.026, lean: 0.45 },
  { id: 'private', f: 1, x: [12.95, 17.05], y: [0.04, 2.55], open: 0.33, ...south, at: 11.784, wall: 0.096, deep: 0.026, lit: 0.85 },
];

export const outdoors = {
  bounds: [-31, -34, 49, 46],                   // the 80 x 80 m forest: x0, z0, x1, z1
  path: [[6.2, 12.6], [6.2, 15.5], [12, 18.5], [21, 17], [26, 8], [23, -4], [12, -11],
         [-1, -10], [-10, -3], [-11, 9], [-5, 17], [2, 19.5], [6.2, 15.5]],
  porches: [[5.2, 12.12, 2, 0.9], [-1, 5.6, 0.88, 1.4]],
  snowman: [9.6, 16.2],
  // Fenced on three sides, with the house as the fourth. The gate is on the
  // south side: [distance from the west corner, width].
  pets: { r: [-6.6, 3.6, 6.48, 5.4], gate: [2.4, 1.2] },
  start: { x: 10.7, z: 10.2, facing: -2.3 },   // looking northwest, like the living-room picture
};
