// 屋外的地面有多高。大家都問這裏，所以以後要有山坡和小溪，只要改這一個地方。
// How high the ground is outdoors, asked by everybody: feet, camera, trees, footprints, Lumo. Flat, unless the new outdoors is open (src/outdoors/land.js). No drawing here.
//   shape.up          the hills themselves; whoever changes them does it before the house is built
//   shape.top, shape.soft   for the outdoors (src/outdoors/outdoors.js): the snow as it is drawn there, and how deep it is; null: as in house.js
//   shape.wet         how high the water stands at a place, or null where it is dry; null: there is no water
//   shape.snowy       false in a season without snow: no snowballs, no prints
//   shape.lid         (x, z): whether ice or snow lies on water there: out of the water one climbs up on it, however deep it is
//   shape.slip        (x, z, y): whether one slides there, as on a frozen pond
//   shape.shaded      true where the ground has the shade of the trees in its own light, so that none is laid on it (src/shadows.js)
//   shape.under       what bridges, stones and leaves are to a foot, for the sound of a step: (x, y, z) => 'wood', 'stone', 'leaves', 'water' or null
//   landY(x, z)        what feet stand on out there; the soft snow comes on top (snowY in house.js)
//   lift(x, z)         how much higher that is than the ground round the house
//   floorOf(x, y, z)   1 upstairs, 0 anywhere else: being high up counts only inside the house, not on a hill
import { SIZE } from './layout.js';

export const GROUND_Y = -0.12;                                       // round the house, a little under the floor
export const shape = { up: () => 0, top: null, soft: null, wet: null, snowy: true, under: null, shaded: false, slip: null, lid: null };                                // the hills: metres above the ground round the house at x, z
// Whether a foot at this height stands in water. Dry is null, and null counts as 0 in a comparison: that once made every place lower than the house sound like wading.
export const wades = (x, y, z) => { const top = shape.wet?.(x, z) ?? null; return top !== null && top > y + 0.02; };
export const lift = (x, z) => shape.up(x, z);
export const landY = (x, z) => GROUND_Y + shape.up(x, z);
export const inHouse = (x, z) => x > 0 && x < SIZE.w && z > 0 && z < SIZE.d;
export const floorOf = (x, y, z) => y > 1.9 && inHouse(x, z) ? 1 : 0;
