// 遊戲室的佈置：撞球室。
// One way the game room can look: the pool table under its long brass lamp.
import { down } from './kit.js';
import { pool } from './pool.js';
export { floor } from './kit.js';
export const id = 'billiards', zh = '撞球室';
export const blocks = down([{ r: [1.85, 1.3, 1.4, 2.5], h: 0.82, k: 'pool' }, { r: [2.35, 1.7, 0.4, 1.7], y: 1.7, h: 1.1 }]);   // the second is the lamp
export const seats = [];
export const lamps = down([{ at: [2.55, 1.75, 2.55], p: 4.2, k: 'pool' }]);
export const fill = [0.2, 0.15, 0.1];
export function build() {}                            // the table is drawn from its block; balls and cues move, so they are in pool.js
export function props(T, k) { pool(T, k, { table: blocks[0] }); }
