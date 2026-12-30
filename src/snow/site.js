// 堆起來的雪和屋外其他東西的關係：會擋路、擋鏡頭、能踏上去，下次來還在。
// What the heaped snow of src/snow/field.js is to the rest of the world: it stands in the way of people and the camera, carries feet, and is kept.
//
//   const site = createSite({ field, world, store });
//   site.step(dt)       once a picture: after a stroke the blocks are made again, and a little later all is kept
//   site.more           what else is kept with it: { shovel: [x, z, way], fire }
//   site.save(), site.clear()
import { readData, write } from '../kept.js';

const LATE = 1.5;                                                        // seconds after the last stroke until it is kept

export function createSite({ field, world, store }) {
  let mine = [], seen = field.stamp, late = 0; const LISTS = [world.solids, world.camBlocks ??= []], more = {};
  function stand() {
    const old = new Set(mine); mine = field.empty ? [] : field.blocks(); for (const list of LISTS) { let n = 0; for (const b of list) if (!old.has(b)) list[n++] = b; list.length = n; list.push(...mine); }
    world.stamp = (world.stamp ?? 0) + 1; seen = field.stamp;
  }
  // One record: the snow as text, and the things that belong to it.
  function save() { late = 0; const snow = field.keep(), rest = Object.fromEntries(Object.entries(more).filter(([, v]) => v != null)); write('hills', snow || Object.keys(rest).length ? { ...(snow && { snow }), ...rest } : null, store); }
  const was = readData('hills', store); if (was && typeof was === 'object') { if (typeof was.snow === 'string') field.put(was.snow); for (const k of ['shovel', 'fire']) if (was[k] != null) more[k] = was[k]; } if (field.stamp !== seen) stand();
  world.hill = field.floor; globalThis.addEventListener?.('pagehide', () => { if (late > 0) save(); });
  return {
    more, save, stand, get blocks() { return mine; },
    step(dt) { if (field.stamp !== seen) { stand(); late = LATE; } if (late > 0 && (late -= dt) <= 0) save(); },
    clear() { field.clear(); for (const k in more) delete more[k]; stand(); save(); },
  };
}
