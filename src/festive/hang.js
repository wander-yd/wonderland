// 平時和聖誕：掛上或拿下裝飾，換掉大家共用的房間的木頭顏色和家具。
// How the shared rooms are dressed. Christmas is the house as it was built, with a garland and string lights that have baked light of their own.
// Every day the wood is dark walnut and other furniture stands there (everyday.js). That is fetched the first time it is wanted.
//
//   const festive = hangFestive({ scene, world, house, drawn, kitchen, tracer, sharp, wish });
//   await festive.open()         puts the house the way it was left
//   festive.now, festive.set(id)
//   festive.lamps                what lamps.js switches
//   festive.daylit(dress)        dress(group, name, part) is called for what needs daylight, also for what comes later
import { BufferAttribute } from 'three';
import { drawShapes, drawGlows } from '../draw.js';
import { drawShadows, houseShadows } from '../shadows.js';
import { chosen, choose, known } from './styles.js';
import { thicken } from '../bumps.js';
import { everydayColours } from './everyday.js';
import { mixInto } from '../lamps/mix.js';
import { furniture } from '../layout.js';
import { furnish } from '../world.js';
import { stops } from '../room/room.js';
import { bytes } from '../bytes.js';
import { paintAll } from '../painting.js';
import { turn, breathe } from '../turns.js';
import light from './light.js';

const LISTS = ['blocks', 'solids', 'camBlocks', 'surfaces', 'flats', 'drawn'];
export function hangFestive({ scene, world, house, drawn, kitchen, tracer, sharp, wish }) {
  const group = drawShapes(house.festive, sharp, light, 'festive'), mix = mixInto(group.userData.lights, bytes(light.data)); group.add(drawGlows({ glows: [], strings: house.strings })); scene.add(group);
  const replaced = house.swaps.flatMap(s => s.parts);                // what is not drawn every day
  const lines = [...furniture];                                       // before the rooms bring theirs
  let daily = null, asked = null, plain = false, off = new Set(), learned = false, dress = null, floor = null;
  const lay = () => { if (floor) { scene.remove(floor); floor.geometry.dispose(); } const gone = new Set(plain ? daily.gone : []); floor = drawShadows(houseShadows(world.blocks, [...lines.filter(f => !gone.has(f)), ...plain ? daily.lines : []]), world.trees); scene.add(floor); };

  // Everything that is different every day: other furniture, and for every mesh of the house its colours and which of its corners are drawn.
  async function fetchDaily() {
    const [{ everydayShapes, everydayStops }, light] = await Promise.all([import('./everyday-shapes.js'), import('./everyday-light.js')]);
    await turn(); const shapes = everydayShapes(house); await turn(); const its = drawShapes(shapes, sharp, light.own, 'festive/everyday'), swaps = house.swaps.filter(s => s.gone === true), meshes = [];
    const parts = [[drawn.group, house.groups, false, house.swaps.flatMap(s => s.parts)], ...Object.entries(kitchen.meshes).map(([k, g]) => [g, house.kitchen[k].groups, true, []])];
    for (const [g, groups, inKitchen, away] of parts) for (const m of g.children) {
      await turn(); const colours = everydayColours({ [m.name]: groups[m.name] }, inKitchen);
      const gone = away.filter(p => p.mat === m.name).map(p => p.corners), list = colours.get(m.name); if (!gone.length && !list) continue;
      const { index, attributes: { color } } = m.geometry, one = { m, index: { christmas: index, plain: index }, colour: list && { christmas: color.array.slice(), plain: list } }; meshes.push(one);
      if (gone.length) one.index.plain = new BufferAttribute(index.array.constructor.from(groups[m.name].idx.filter((_, i) => !gone.some(([a, b]) => i >= a && i < b))), 1);
    }
    const now = swaps.flatMap(s => s.now), gone = swaps.map(s => s.line), put = furnish(now), here = Object.fromEntries(LISTS.map(k => [k, [...world[k].filter(b => !gone.includes(b.line)), ...put[k]]])), more = thicken(here, shapes); for (const k in more) put[k].push(...more[k]);
    its.visible = false; scene.add(its); for (const m of its.children) m.renderOrder = -3;      // before the walls and floors, which it covers
    return { group: its, mix: mixInto(its.userData.lights, bytes(light.own.data)), rest: light.rest, lamps: null, meshes, gone, lines: now, put, stops: everydayStops(house, shapes) };
  }
  const christmas = house.occluders, need = () => asked ??= fetchDaily().then(d => { daily = d; dress?.(d.group, 'festive-everyday', 'own'); }).catch(e => { asked = null; throw e; });
  const needLamps = async () => { if (!learned || daily.lamps) return; const its = await import('../lamps/everyday-light.js'); daily.lamps = its; daily.mix.learn(its.own); };
  const swap = (list, old, now) => { for (const v of old) { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); } list.push(...now); };

  // All of it at once, between two pictures.
  function wear(want) {
    group.visible = !want; if (want === plain) return; plain = want; const which = plain ? 'plain' : 'christmas', gone = new Set(daily.gone);
    for (const { m, index, colour } of daily.meshes) { const { color } = m.geometry.attributes; m.geometry.setIndex(index[which]); m.visible = index[which].count > 0; if (colour) { color.array.set(colour[which]); color.needsUpdate = true; } }
    daily.group.visible = plain; relight();
    daily.old ??= Object.fromEntries(LISTS.map(k => [k, world[k].filter(b => gone.has(b.line))]));
    for (const k of LISTS) swap(world[k], ...plain ? [daily.old[k], daily.put[k]] : [daily.put[k], daily.old[k]]);
    for (const d of world.drawn) if (d.groups === house.groups) d.without = d.gone = plain ? replaced : null;
    swap(furniture, ...plain ? [daily.gone, daily.lines] : [daily.lines, daily.gone]);
    house.occluders = plain ? daily.stops : christmas; stops(tracer, house); lay();
  }
  function relight() { drawn.mix.dress(plain ? daily.rest : null, daily.lamps?.rest); if (daily.lamps) daily.mix.switch(off); }

  const f = {
    now: known(wish) ? wish : chosen(), group, get shown() { return daily ? [group, daily.group] : [group]; },
    async open() { lay(); if (f.now === 'plain') await need().then(() => wear(true), e => { console.warn('The everyday look did not load:', e); f.now = 'christmas'; }); else wear(false); },
    // Resolves once the house has changed.
    async set(id) { if (!known(id)) return; if (id === 'plain') { const first = !daily; await need(); await needLamps(); if (first) await paintAll(breathe, 1); } f.now = id; choose(id); wear(id === 'plain'); },
    lamps: {
      async learn(packed) { mix.learn(packed); learned = true; if (daily) { await needLamps(); if (plain) relight(); } },
      switch(names) { off = new Set(names); mix.switch(off); if (daily?.lamps) daily.mix.switch(off); },
    },
    daylit(how) { dress = how; dress(group, 'festive', 'festive'); if (daily) dress(daily.group, 'festive-everyday', 'own'); },
  };
  return f;
}
