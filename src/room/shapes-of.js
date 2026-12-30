// 把一種佈置變成形狀，給烘焙和測試用。
// One look as shapes. No three.js here, so the bake and the tests can use it.
import { Shapes } from '../shapes.js';
import { lampShapes, furnitureShapes } from '../house.js';

// Rooms that can change are upstairs, unless their things say otherwise with an f of their own.
export const upstairs = list => list.map(b => ({ f: 1, ...b }));
export function shapesOf(look) {
  const s = new Shapes(), glows = [];
  for (const b of upstairs(look.blocks)) if (b.k === 'tatami' || b.k === 'pool') furnitureShapes(s, b);
  look.build(s); lampShapes(s, glows, upstairs(look.lamps));
  return { groups: s.groups, occluders: s.occluders, parts: s.parts, glows, strings: look.strings ?? [], marks: s.marks, hung: s.hung, covers: s.covers, moves: s.moves };
}
