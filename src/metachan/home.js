// Metachan 在家時：在房間哪裏、光照在身上多亮，和收起、張開翅膀。
// Metachan at home: her place in each look of her room, and room for her wings: open ones make her stand up first. The rest is src/people/home.js.
import { FLOOR_Y } from '../layout.js';
import { furnish } from '../world.js';
import { upstairs } from '../room/shapes-of.js';
import { soak } from '../turns.js';
import { createHome as homeOf, kept, keep } from '../people/home.js';
import person from './person.js';

const WINGS = 'wonderland:metachan-wings';
export const createHome = env => homeOf({
  ...person, placeIn: look => look.metachan,
  light: { own: [0.97, 0.98, 1], sit: 0.8, stand: 1.15 }, ball: { r: 1.25, up: 0.85 }, lighter: ['hair', 'wing', 'inner'], sees: room => room.id === 'reserved', own,
}, env);

function own(h, { player }) {
  const { add, play, feel, rise } = h, { world } = h; let wide = kept(WINGS, false), put = null, wanted = null; if (wide) h.sits = false;
  const shining = new WeakMap(), soon = n => soak(n * 60, () => h.her.update(1 / 60)), box = ([x, z]) => [x - 0.3, z - 0.3, 0.6, 0.6];
  // What you bump into is where she is now. It waits until you have stepped out of it, so you never get stuck in her.
  function stop(r) { if (put) for (const k in put) for (const v of put[k]) world[k].splice(world[k].indexOf(v), 1); put = null; wanted = r && { r, h: 1.4, k: 'metachan' }; }
  function bump() { if (!wanted) return; const [x, z, w, d] = wanted.r, g = 0.3; if (player.y > 1.9 && player.x > x - g && player.x < x + w + g && player.z > z - g && player.z < z + d + g) return; put = furnish(upstairs([wanted])); for (const k in put) world[k].push(...put[k]); wanted = null; }
  // Where she stands: a step in front of her seat, or a place of its own where a table is in the way of getting up.
  function stands() {
    const { stand, step, x, z, facing } = h.place; if (!stand) return h.her.place(x + Math.sin(facing) * step, h.floor, z + Math.cos(facing) * step, facing);
    const near = player.y > 1.9 && Math.hypot(player.x - stand.at[0], player.z - stand.at[1]) < 0.8, at = near ? stand.other : stand.at; h.her.place(at[0], h.floor, at[1], stand.facing); stop(box(at));
  }
  return {
    add(her) { const list = []; add(her).group.traverse(o => { if (o.isSkinnedMesh && ['halo', 'glow'].includes(o.name)) list.push(o.material); }); shining.set(her, list); her.wings.set(wide, true); return her; },
    feel(...a) { feel(...a); for (const s of shining.get(h.her)) s.color.setScalar(1); },
    get up() { return !h.her.seated && h.her.wings.open < 0.05; }, get open() { return wide; },
    // Where she gets up and sits down: in front of her seat, or beside it where a table is in the way.
    get door() { if (!h.place) return null; const { x, y, z, facing, step, stand } = h.place; return !stand ? { x: x + Math.sin(facing) * step, y, z: z + Math.cos(facing) * step, facing } : h.sits ? { x: x - 0.02, y, z: z - 0.51, facing } : { x: stand.at[0], y, z: stand.at[1], facing: stand.facing }; },
    spot() { if (h.abroad) return { ...h.her.body }; const { x, z } = h.her.body, { facing, step } = h.place, d = h.sits ? step || 0.36 : 0; return { x: x + Math.sin(facing) * d, y: FLOOR_Y[1], z: z + Math.cos(facing) * d, facing }; },
    free(on) { stop(on || !h.place ? null : !h.place.stand || h.sits ? h.place.block : box(h.place.stand.at)); },
    arrange() {
      h.her.wings.set(wide, true); stop(h.place.block); stands(); if (!h.sits || h.risen) return;
      const { x, z, facing, step = 0 } = h.place; stop(h.place.block); h.her.place(x + Math.sin(facing) * step, h.floor, z + Math.cos(facing) * step, facing); h.sitDown();
    },
    seat(on) {
      if (on === h.sits) return; h.sits = on; keep('wonderland:metachan-sits', on); if (on && wide) { wide = false; keep(WINGS, false); h.her.wings.set(false); } if (!h.place || h.mine || h.risen) return; h.busy = 4;
      if (on) return;                                   // before() sits her down once her wings are in
      if (h.place.stand) { stands(); soon(1); } else h.her.stand();
    },
    // Open wings need room, so she gets up first.
    wings(on) { if (on === wide) return; if (on) h.seat(false); wide = on; keep(WINGS, on); h.busy = 4; if (!on) h.her.wings.set(false); },
    rise(on = true) { if (!on) return rise(false); h.risen = true; h.busy = 4; h.her.wings.set(false); h.her.stand(h.place.stand && h.sits ? h.door : null); },
    play(dt, now) { h.her.wings.set(wide && !now.alone && !now.rest.seat); play(dt, now); },
    before() {
      const { her, place, sits, risen } = h; bump();
      if (sits && !risen && her.wings.open < 0.05 && (!her.seated || her.leaving)) { if (place.stand) { stop(place.block); her.place(place.x, h.floor, place.z, place.facing); h.sitDown(); soon(2); } else h.sitDown() || her.again(); }
      if (wide && !risen && !her.seated) her.wings.set(true);
    },
  };
}
