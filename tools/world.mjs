// The world as the page has it: the layout, the looks of the rooms and what sticks out of what is drawn (src/bumps.js). For the checks, without drawing.
import { buildWorld, furnish } from '../src/world.js';
import { buildHouse } from '../src/house.js';
import { thicken } from '../src/bumps.js';
import { everydayShapes } from '../src/festive/everyday-shapes.js';
import { shapesOf, upstairs } from '../src/room/shapes-of.js';

// The house as shapes. The kitchen paints one small picture while it is built, so there is a page that does nothing.
export function houseOf(world) {
  const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : any(), set: () => true, apply: any }), had = globalThis.document; globalThis.document = { createElement: () => ({ style: {}, getContext: any }) };
  try { return buildHouse(world); } finally { if (had) globalThis.document = had; else delete globalThis.document; }
}
// Adds a look, or takes it away with what this gave back.
export function wear(world, look) { const put = furnish(upstairs(look.blocks)); for (const k in put) world[k].push(...put[k]); const more = thicken(world, shapesOf(look)); for (const k in more) put[k] = [...put[k], ...more[k]]; return put; }
export const takeOff = (world, put) => { for (const k in put) for (const v of put[k]) world[k].splice(world[k].indexOf(v), 1); };
// everyday: with the furniture of every day, which has to stand in the layout's list already. house: from before that.
export function wholeWorld(looks = [], { house, everyday = false } = {}) {
  const world = buildWorld(); world.house = house ??= houseOf(world); thicken(world, house, everyday ? house.swaps.filter(s => s.gone === true).map(s => s.line) : []); if (everyday) thicken(world, everydayShapes(house));
  for (const l of looks) wear(world, l);
  return world;
}
