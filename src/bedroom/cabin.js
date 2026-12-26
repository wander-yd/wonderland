// Wander 臥室的佈置：木屋臥室。
// One way Wander's bedroom can look: the plain cabin bedroom it was at first, drawn with the furniture of the house.
import { furnitureShapes } from '../house.js';
export const id = 'cabin', zh = '木屋臥室';
export const blocks = [{ r: [14.9, 7.5, 2, 2], h: 0.5, k: 'bed', back: 'n' }, { r: [13.9, 9, 4, 2.2], h: 0.02, k: 'rug' }];
export const seats = [15.4, 16.4].map(x => ({ at: [x, 7.95], h: 0.6, facing: 0, look: [15.2, 4.55, 12], pose: 'lie', zh: '床' }));
const W = [1, 0.68, 0.4];
export const lamps = [{ at: [14.55, 0.95, 7.75], p: 1.3, c: W, k: 'table', stand: true }, { at: [17.25, 0.95, 7.75], p: 1.3, c: W, k: 'table', stand: true }];
export const fill = [0.22, 0.16, 0.11];
export function build(s) { for (const b of blocks) furnitureShapes(s, { f: 1, ...b }); }
export function props() {}
