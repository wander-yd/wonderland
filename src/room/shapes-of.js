// One look as shapes. No three.js here, so the bake and the tests can use it.
import { Shapes } from '../shapes.js';
import { lampShapes, furnitureShapes } from '../house.js';

export const upstairs = list => list.map(b => ({ f: 1, ...b }));
export function shapesOf(look) {
  const s = new Shapes(), glows = [];
  for (const b of upstairs(look.blocks)) if (b.k === 'tatami') furnitureShapes(s, b);
  look.build(s); lampShapes(s, glows, upstairs(look.lamps));
  return { groups: s.groups, occluders: s.occluders, glows, strings: look.strings ?? [], marks: s.marks };
}
