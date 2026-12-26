// Switches the lamps: the light in the room, the bulbs, and what falls on the people in it.
// Which lamps belong together is in src/layout.js (switches). A bedroom's own lamps go on and off together, as `look:<room>`.
import { switches, lamps as fixtures, FLOOR_Y } from '../layout.js';
import { roomAt } from '../world.js';
import { t } from '../words.js';
import { turn } from '../turns.js';

const KEY = 'wonderland:lamps-off', REACH = 1.15, known = new Set(switches.map(s => s.s)), LOOK = 'look:';
export function recall(store = globalThis.localStorage) { try { const list = JSON.parse(store.getItem(KEY)); return new Set(Array.isArray(list) ? list.filter(s => known.has(s) || /^look:\w+$/.test(s)) : []); } catch { return new Set(); } }
const keep = off => { try { localStorage.setItem(KEY, JSON.stringify([...off])); } catch { /* storage is off */ } };

// Where each switch can be reached from: { s, zh, room, points: [[x, y, z]] }, y in the house.
export function places() {
  return switches.map(({ s, zh, plates = [] }) => {
    const mine = fixtures.filter(l => l.s === s && l.k !== 'none'), spot = l => [l.at[0], FLOOR_Y[l.f], l.at[2]];
    return { s, zh, points: [...mine.map(spot), ...plates.map(([x, y, z, side]) => [x + ({ e: 0.1, w: -0.1 }[side] ?? 0), y > 3 ? 3 : 0, z + ({ s: 0.1, n: -0.1 }[side] ?? 0)])].map(p => ({ p, room: roomAt(p[0], p[1] + 1, p[2]).id })) };
  });
}

// parts: { house, fixed, small, cold, door, doorOpen, festive }, a mix (mix.js) each. bulbs(s, on) lights or darkens the lamps themselves.
export function createLamps({ parts, sources, rooms, bulbs, changed }) {
  const off = recall(), spots = places(); let loading = null;
  const load = () => loading ??= Promise.all([import('./house-light.js'), import('./kitchen-light.js'), import('./festive-light.js')]).then(async ([house, kitchen, festive]) => {
    for (const [part, light] of [['house', house.default], ['festive', festive.default], ...['fixed', 'small', 'cold', 'door', 'doorOpen'].map(k => [k, kitchen[k]])]) { await turn(); parts[part].learn(light); }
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
    load, set, on: s => !off.has(s), get anyOff() { return off.size > 0; }, get anyOn() { return known.size + rooms.length > off.size; },
    async start() { if ([...off].some(s => known.has(s))) await load().then(show, e => console.warn(e)); },
    // Every lamp in the house at once. The fire goes on burning.
    async all(on = true) {
      if (busy) return; busy = true;
      try {
        await load(); await Promise.all(rooms.map(async r => { if (off.has(LOOK + r.id) === on) await r.room.lamps(on); }));
        off.clear(); if (!on) for (const s of [...known, ...rooms.map(r => LOOK + r.id)]) off.add(s);
        show(); keep(off); changed?.();
      } catch (e) { console.warn('The lamps did not switch:', e); } finally { busy = false; }
    },
    // The nearest one within reach, in the room you are in.
    near(p) {
      const here = roomAt(p.x, p.y + 0.5, p.z).id; let best = REACH, hit = null; const look = (x, y, z, room, s, zh) => { const d = Math.hypot(p.x - x, p.z - z); if (room === here && d < best && Math.abs(p.y - y) < 0.7) { best = d; hit = { s, zh }; } };
      for (const { s, zh, points } of spots) for (const { p: [x, y, z], room } of points) look(x, y, z, room, s, zh);
      for (const r of rooms) { const l = r.room.look.lamps, seen = l.filter(v => v.k !== 'none' || v.near);   // near: you can switch them there, though nothing hangs there
        for (const v of seen.length ? seen : l) look(v.at[0], FLOOR_Y[r.room.look.floor ?? 1], v.at[2], r.id, LOOK + r.id, '房間的燈'); }
      return hit;
    },
    words: ({ s, zh }) => t(off.has(s) ? '開燈・{lamp}' : '關燈・{lamp}', { lamp: t(zh) }),
  };
}
