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

// [x, z, width, depth]
export const rooms = [
  { id: 'storage',  f: 0, zh: '儲物間',   en: 'Storage',        r: [0, 0, 3, 3],        tint: 0xb9c0bf },
  { id: 'toilet',   f: 0, zh: '廁所',     en: 'Toilet',         r: [3, 0, 3, 3],        tint: 0xb3c4c9 },
  { id: 'passage',  f: 0, zh: '通道',     en: 'Passage',        r: [6, 0, 2.5, 3],      tint: 0xbcc4c6 },
  { id: 'stairs',   f: 0, zh: '樓梯',     en: 'Stairs',         r: [8.5, 0, 3.5, 3],    tint: 0xc2bdb4 },
  { id: 'kitchen',  f: 0, zh: '廚房',     en: 'Kitchen',        r: [12, 0, 6, 5],       tint: 0xcdb6a6 },
  { id: 'dining',   f: 0, zh: '餐廳',     en: 'Dining',         r: [12, 5, 6, 7],       tint: 0xcbc0a4 },
  { id: 'game',     f: 0, zh: '遊戲室',   en: 'Game room',      r: [0, 4.2, 5.1, 3.9],  tint: 0xb4bfaf },
  { id: 'books',    f: 0, zh: '書房',     en: 'Book room',      r: [0, 8.1, 5.1, 3.9],  tint: 0xc4b0a0 },
  { id: 'living',   f: 0, zh: '客廳',     en: 'Living room',    r: [0, 3, 12, 9],       tint: 0xccbfa9 },

  { id: 'reserved', f: 1, zh: '預留房間', en: 'Reserved room',  r: [0, 0, 5.1, 2],      tint: 0xc3bfca },
  { id: 'daisy',    f: 1, zh: 'Daisy 的臥室', en: "Daisy's room", r: [0, 2, 5.1, 3.4],  tint: 0xcbb5bc },
  { id: 'bath',     f: 1, zh: '公共浴室', en: 'Shared bath',    r: [0, 5.4, 5.1, 1.9],  tint: 0xb3c4c9 },
  { id: 'lotus',    f: 1, zh: 'Lotus 的臥室', en: "Lotus's room", r: [0, 7.3, 5.1, 4.7], tint: 0xbab3cb },
  { id: 'landing',  f: 1, zh: '北側走廊', en: 'Landing',        r: [5.1, 0, 6.9, 3],    tint: 0xbcc4c6 },
  { id: 'balcony',  f: 1, zh: '迴廊',     en: 'Open balcony',   r: [5.1, 3, 1.4, 9],    tint: 0xbcc4c6 },
  { id: 'easthall', f: 1, zh: '東側走廊', en: 'East hall',      r: [12, 0, 6, 2],       tint: 0xbcc4c6 },
  { id: 'ensuite',  f: 1, zh: '你的浴室', en: 'Your bathroom',  r: [12, 2, 2.1, 3],     tint: 0xb3c4c9 },
  { id: 'bedroom',  f: 1, zh: '你的臥室', en: 'Your bedroom',   r: [14.1, 2, 3.9, 3],   tint: 0xc3b8cb },
  { id: 'private',  f: 1, zh: '你的客廳', en: 'Your living room', r: [12, 5, 6, 7],     tint: 0xb9c2a8 },
];

// Upstairs floor. Whatever is not covered here is open to below.
export const slabs = [[0, 0, 8.5, 3], [0, 3, 6.5, 9], [8.5, 0, 3.5, 0.9], [12, 0, 6, 12]];

// Straight walls from a to b. Doors are [centre, width] and windows are
// [centre, width, sill, top], measured along the wall in house coordinates.
// Window heights count from that floor.
const OUT = 0.24, IN = 0.14;
export const walls = [
  // downstairs, outside
  { f: 0, a: [0, 0], b: [18, 0], t: OUT, wins: [[4.5, 0.7, 1.4, 2.1], [7.25, 0.9, 1, 2.1], [15, 2.4, 1.1, 2.2]] },
  { f: 0, a: [0, 12], b: [18, 12], t: OUT, doors: [[5.8, 1]], wins: [[2.5, 1.8, 0.8, 2.2], [9.4, 4, 0.45, 2.7], [15, 3, 0.8, 2.2]] },
  { f: 0, a: [0, 0], b: [0, 12], t: OUT, wins: [[6.1, 1.6, 0.9, 2.1]] },
  { f: 0, a: [18, 0], b: [18, 12], t: OUT, wins: [[2.5, 1.6, 1.1, 2.2], [8.5, 2.6, 0.8, 2.2]] },
  // downstairs, inside
  { f: 0, a: [0, 3], b: [8.5, 3], t: IN, doors: [[1.5, 0.9], [4.5, 0.9], [7.25, 0.9]] },
  { f: 0, a: [3, 0], b: [3, 3], t: IN },
  { f: 0, a: [6, 0], b: [6, 3], t: IN },
  { f: 0, a: [8.5, 0], b: [8.5, 3], t: IN },
  { f: 0, a: [8.5, 0.9], b: [12, 0.9], t: IN },
  { f: 0, a: [12, 0], b: [12, 5], t: IN, doors: [[4.1, 1]] },
  // upstairs, outside
  { f: 1, a: [0, 0], b: [18, 0], t: OUT, wins: [[2.5, 1.2, 0.9, 2], [9.5, 4.4, 0.9, 3.6], [15, 1.6, 0.9, 2]] },
  { f: 1, a: [0, 12], b: [18, 12], t: OUT, wins: [[2.5, 1.8, 0.7, 2.1], [9.4, 4, 0.3, 3.4], [15, 3.2, 0.5, 2.4]] },
  { f: 1, a: [0, 0], b: [0, 12], t: OUT, wins: [[3.7, 1.4, 0.9, 2], [6.35, 0.6, 1.4, 2], [9.7, 1.6, 0.7, 2]] },
  { f: 1, a: [18, 0], b: [18, 12], t: OUT, wins: [[3.5, 1.2, 0.9, 2], [8.5, 2.4, 0.7, 2.1]] },
  // upstairs, inside
  { f: 1, a: [5.1, 0], b: [5.1, 12], t: IN, doors: [[1, 0.9], [3.8, 0.9], [6.35, 0.9], [9.2, 0.9]] },
  { f: 1, a: [0, 2], b: [5.1, 2], t: IN },
  { f: 1, a: [0, 5.4], b: [5.1, 5.4], t: IN },
  { f: 1, a: [0, 7.3], b: [5.1, 7.3], t: IN },
  { f: 1, a: [12, 2], b: [18, 2], t: IN, doors: [[13, 0.9], [14.8, 0.9]] },
  { f: 1, a: [12, 2], b: [12, 5], t: IN },
  { f: 1, a: [14.1, 2], b: [14.1, 5], t: IN },
  { f: 1, a: [12, 5], b: [18, 5], t: IN, doors: [[14.8, 0.9]] },
];

// Waist-high railings around everything open to below.
export const rails = [
  { f: 1, a: [6.5, 3], b: [6.5, 12] },
  { f: 1, a: [6.5, 3], b: [8.5, 3] },
  { f: 1, a: [8.5, 0.9], b: [8.5, 3] },
  { f: 1, a: [8.5, 0.9], b: [12, 0.9] },
  { f: 1, a: [12, 5], b: [12, 12] },
];

// Two flights with a turn: up to the west, then back to the east.
export const stairs = {
  landing: { r: [8.5, 0.9, 0.9, 2.1], y: 1.2 },
  flights: [
    { r: [9.4, 1.95, 1.7, 1.05], yWest: 1.2, yEast: 0, steps: 7 },
    { r: [9.4, 0.9, 2.6, 1.05], yWest: 1.2, yEast: 3, steps: 10 },
  ],
};

export const chimney = { r: [6.5, 6.6, 0.8, 2.2], hearth: [7.3, 6.8, 0.4, 1.8] };

// Furniture as plain blocks: r = [x, z, width, depth], h = height.
// y lifts a block off its floor; flat ones (h under 0.3) can be stepped on.
export const furniture = [
  // living room
  { f: 0, r: [8, 5.5, 3.7, 4.4], h: 0.02, k: 'rug' },
  { f: 0, r: [10.7, 6.4, 0.95, 2.6], h: 0.42, k: 'sofa', back: 'e' },
  { f: 0, r: [8.4, 5.6, 1.8, 0.9], h: 0.42, k: 'sofa', back: 'n' },
  { f: 0, r: [8.4, 8.9, 1.8, 0.9], h: 0.42, k: 'sofa', back: 's' },
  { f: 0, r: [8.9, 7.1, 0.8, 1.2], h: 0.4, k: 'wood' },
  // game room and book room
  { f: 0, r: [1.3, 5.45, 2.5, 1.4], h: 0.82, k: 'game' },
  { f: 0, r: [0.12, 7.93, 4.5, 0.35], h: 2.3, k: 'shelf' },
  { f: 0, r: [0.12, 8.6, 0.35, 3], h: 2.3, k: 'shelf' },
  { f: 0, r: [2.2, 9.5, 0.9, 0.9], h: 0.42, k: 'sofa', back: 's' },
  { f: 0, r: [3.3, 9.7, 0.45, 0.45], h: 0.55, k: 'wood' },
  // kitchen, bar and dining
  { f: 0, r: [12.2, 0.12, 5.68, 0.65], h: 0.92, k: 'counter' },
  { f: 0, r: [17.23, 0.77, 0.65, 3.2], h: 0.92, k: 'counter' },
  { f: 0, r: [13.1, 5.1, 4.5, 0.45], h: 1.08, k: 'counter' },
  { f: 0, r: [13.6, 5.75, 0.36, 0.36], h: 0.72, k: 'wood' },
  { f: 0, r: [14.7, 5.75, 0.36, 0.36], h: 0.72, k: 'wood' },
  { f: 0, r: [15.8, 5.75, 0.36, 0.36], h: 0.72, k: 'wood' },
  { f: 0, r: [16.9, 5.75, 0.36, 0.36], h: 0.72, k: 'wood' },
  { f: 0, r: [13.5, 7.5, 3.3, 1.1], h: 0.75, k: 'wood' },
  ...[13.8, 14.9, 16].flatMap(x => [
    { f: 0, r: [x, 6.95, 0.45, 0.45], h: 0.45, k: 'wood' },
    { f: 0, r: [x, 8.7, 0.45, 0.45], h: 0.45, k: 'wood' }]),
  // pet corner
  { f: 0, r: [15.9, 10.3, 1.7, 1.4], h: 0.14, k: 'pet' },
  // storage and toilet
  { f: 0, r: [0.12, 0.12, 0.5, 2.6], h: 2, k: 'shelf' },
  { f: 0, r: [2.1, 0.2, 0.7, 0.7], h: 0.7, k: 'wood' },
  { f: 0, r: [3.2, 0.2, 0.45, 0.65], h: 0.42, k: 'bath' },
  { f: 0, r: [5.4, 0.4, 0.5, 0.7], h: 0.85, k: 'bath' },
  // Daisy
  { f: 1, r: [0.2, 2.15, 2.05, 1.5], h: 0.5, k: 'bed', back: 'w' },
  { f: 1, r: [0.2, 4.6, 1.5, 0.65], h: 0.74, k: 'wood' },
  { f: 1, r: [3, 4.75, 1.4, 0.55], h: 2, k: 'shelf' },
  // Lotus: tatami, futon and a low table
  { f: 1, r: [0.12, 8.6, 3.2, 3.28], h: 0.12, k: 'tatami' },
  { f: 1, y: 0.12, r: [0.3, 9.9, 2, 1.4], h: 0.16, k: 'bed' },
  { f: 1, r: [2, 8.9, 0.9, 0.7], h: 0.42, k: 'wood' },
  { f: 1, r: [3.4, 11.3, 1.5, 0.55], h: 1.8, k: 'shelf' },
  // shared bath
  { f: 1, r: [0.15, 5.55, 0.8, 1.6], h: 0.55, k: 'bath' },
  { f: 1, r: [1.7, 5.5, 0.9, 0.45], h: 0.85, k: 'bath' },
  { f: 1, r: [3.2, 5.5, 0.45, 0.65], h: 0.42, k: 'bath' },
  // your rooms
  { f: 1, r: [15.85, 2.6, 2, 1.9], h: 0.5, k: 'bed', back: 'e' },
  { f: 1, r: [12.1, 4.1, 1.9, 0.8], h: 0.55, k: 'bath' },
  { f: 1, r: [13.45, 3, 0.5, 0.7], h: 0.85, k: 'bath' },
  { f: 1, r: [12.1, 2.9, 0.65, 0.45], h: 0.42, k: 'bath' },
  { f: 1, r: [13.2, 7, 3.2, 3.2], h: 0.02, k: 'rug' },
  { f: 1, r: [13.6, 9.3, 2.4, 0.95], h: 0.42, k: 'sofa', back: 's' },
  { f: 1, r: [14.2, 7.9, 1.2, 0.7], h: 0.4, k: 'wood' },
  { f: 1, r: [17.3, 5.2, 0.55, 2.4], h: 2.1, k: 'shelf' },
  { f: 1, r: [17.15, 9, 0.7, 1.6], h: 0.74, k: 'wood' },
];

export const outdoors = {
  bounds: [-31, -34, 49, 46],                   // the 80 x 80 m forest: x0, z0, x1, z1
  path: [[5.8, 12.6], [5.8, 15.5], [12, 18.5], [21, 17], [26, 8], [23, -4], [12, -11],
         [-1, -10], [-9, -2], [-10, 9], [-5, 17], [2, 19.5], [5.8, 15.5]],
  snowman: [9.6, 16.2],
  pets: { r: [-3.4, 13.2, 6, 4.2], gate: [1.4, 1.2] }, // gate on the east side: [distance from the north corner, width]
  start: { x: 11.3, z: 10.4, facing: -2.3 },   // looking northwest, like the living-room picture
};
