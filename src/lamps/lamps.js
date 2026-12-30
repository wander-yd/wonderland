// 開關燈：在門邊的燈掣或燈的拉鏈前按 F，並記住哪些關了。
// Switches the lamps: the light in the room, the bulbs, and what falls on the people in it.
// Which lamps belong together is in src/layout.js (switches). A bedroom's own lamps go on and off together, as `look:<room>`.
import { switches, roomPlates, lamps as fixtures, FLOOR_Y } from '../layout.js';
import { chainOf } from './chain.js';
import { roomAt } from '../world.js';
import { turn } from '../turns.js';
import { readData, write } from '../kept.js';

const REACH = 1.15, known = new Set(switches.map(s => s.s)), candles = new Set(switches.filter(s => s.candles).map(s => s.s)), LOOK = 'look:';
export function recall(store) { const list = readData('lamps-off', store); return new Set(Array.isArray(list) ? list.filter(s => known.has(s) || /^look:\w+$/.test(s)) : []); }
const keep = off => write('lamps-off', [...off]);

// Where one stands at a plate on the wall, y of the floor, and where the hand goes.
const atPlate = ([x, y, z, side]) => ({ p: [x + ({ e: 0.1, w: -0.1 }[side] ?? 0), y > 3 ? 3 : 0, z + ({ s: 0.1, n: -0.1 }[side] ?? 0)], hand: [x + ({ e: 0.03, w: -0.03 }[side] ?? 0), y, z + ({ s: 0.03, n: -0.03 }[side] ?? 0)], how: 'plate' });
// The lamps one can switch at the lamp itself.
const atLamp = (l, f = l.f) => { const hand = chainOf({ ...l, f }); return hand ? [{ p: [l.at[0], FLOOR_Y[f], l.at[2]], hand, how: l.k === 'floor' || l.k === 'table' ? 'chain' : 'touch' }] : []; };

// Where each switch can be reached from: { s, zh, points: [{ p: [x, y, z], room, hand, how }] }. p is on the floor. hand: what the hand touches. how: 'plate', 'chain' or 'touch'.
export function places() {
  return switches.filter(s => !s.candles).map(({ s, zh, plates = [] }) => {
    const mine = fixtures.filter(l => l.s === s && l.k !== 'none').flatMap(l => atLamp(l));
    return { s, zh, points: [...mine, ...plates.map(atPlate)].map(o => ({ ...o, room: roomAt(o.p[0], o.p[1] + 1, o.p[2]).id })) };
  });
}

// parts: { house, fixed, small, cold, door, doorOpen, festive }, a mix (mix.js) each, or something that learns and switches like one. bulbs(s, on) lights or darkens the lamps themselves.
export function createLamps({ parts, sources, rooms, bulbs, changed }) {
  const off = recall(), spots = places(); let loading = null;
  const load = () => loading ??= Promise.all([import('./house-light.js'), import('./kitchen-light.js'), import('./festive-light.js')]).then(async ([house, kitchen, festive]) => {
    for (const [part, light] of [['house', house.default], ['festive', festive.default], ...['fixed', 'small', 'cold', 'door', 'doorOpen'].map(k => [k, kitchen[k]])]) { await turn(); await parts[part].learn(light); }
  })
    .catch(e => { loading = null; throw e; });
  const show = () => { for (const p of Object.values(parts)) p.switch(off); for (const s of sources) if (s.s) { s.full ??= s.p; s.p = off.has(s.s) ? 0 : s.full; } for (const { s } of switches) bulbs(s, !off.has(s)); };
  const own = s => s.startsWith(LOOK) && rooms.find(r => r.id === s.slice(LOOK.length));
  let busy = false;
  const set = async (s, on) => {
    if (busy || on === !off.has(s)) return; busy = true;
    try {
      const r = own(s); if (r) await r.room.lamps(on); else await load();
      if (on) off.delete(s); else off.add(s); if (!r) show(); keep(off); changed?.();
    } catch (e) { console.warn('The lamp did not switch:', e); } finally { busy = false; }
  };
  return {
    load, set, on: s => !off.has(s), get anyOff() { return [...off].some(s => !candles.has(s)); }, get anyOn() { return known.size + rooms.length > off.size + [...candles].filter(s => !off.has(s)).length; },
    async start() { if ([...off].some(s => known.has(s))) await load().then(show, e => console.warn(e)); },
    // Every lamp in the house at once. The fire goes on burning, and the candles too, unless too says that these are meant as well.
    async all(on = true, too = false) {
      if (busy) return; busy = true;
      try {
        await load(); await Promise.all(rooms.map(async r => { if (off.has(LOOK + r.id) === on) await r.room.lamps(on); }));
        for (const s of [...off]) if (too || !candles.has(s)) off.delete(s); if (!on) for (const s of [...known].filter(s => !candles.has(s)).concat(rooms.map(r => LOOK + r.id))) off.add(s);
        show(); keep(off); changed?.();
      } catch (e) { console.warn('The lamps did not switch:', e); } finally { busy = false; }
    },
    // All within reach of whoever stands at p, in the room they are in: [{ s, zh, at, hand, how }].
    reach(p) {
      const here = roomAt(p.x, p.y + 0.5, p.z).id, hits = [], look = ({ p: at, hand, how }, room, s, zh) => { const [x, y, z] = at; if (room === here && Math.hypot(p.x - x, p.z - z) < REACH && Math.abs(p.y - y) < 0.7) hits.push({ s, zh, at, hand, how }); };
      for (const { s, zh, points } of spots) for (const o of points) look(o, o.room, s, zh);
      for (const r of rooms) if (r.id === here) for (const o of [atPlate(roomPlates[r.id]), ...r.room.look.lamps.flatMap(l => atLamp(l, r.room.look.floor ?? 1))]) look(o, r.id, LOOK + r.id, '房間的燈');
      return hits;
    },
  };
}
