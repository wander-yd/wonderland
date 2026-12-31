// 把每一位住在屋裏的角色請進來（有 visits 的只在扮演時才來，不在這裏）：先來同一層樓的，其他人慢慢來；也記住誰已經到了。
// Brings everyone who lives here into the house, and says who is there. main.js asks this, so it needs to know nobody by name.
//
//   const crew = createCrew({ env: { scene, lens, tracer, world, player, stepped }, cast, quality, menu, rooms, look, quick, still, me, about });
//   crew.list     one for each: { id, zh, person, ready (a promise of their home), home (or null), figure, motion, place, soon, out }
//                 soon: has to be there when the house opens. out: still on the way, and not to be seen.
//   crew.moved(room, look)    the room has another look: whoever lives there takes their place in it
//   crew.update(dt, { eyes, camera, seated, watch }), crew.open(), crew.arrived(one)
import { EVERYBODY } from './all.js';
import LUMO from '../lumo/person.js';
import { createPlace } from '../place.js';
import { FLOOR_Y } from '../layout.js';
import { floorOf } from '../land.js';
import { holdSoak, crawling } from '../turns.js';

// me: who you were last time. look(id): what the character creator made of them. about: () => whose page of the menu is open.
export function createCrew({ env, cast, quality, menu, rooms, look, quick, still, me, about }) {
  const { world, player } = env, upstairs = floorOf(player.x, player.y, player.z) === 1, known = EVERYBODY.filter(p => !p.visits), asked = known.some(p => p.id === me) ? me : known[0].id;
  // Every place is held before Lumo is made: he learns once what is in his way.
  const places = new Map(known.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)]));
  // 誰要在載入畫面結束前準備好：和你同一層樓的人。其他人之後才出現，這樣可以早點進屋。
  // Who has to be there when the house opens: you, and those you could see from where you start. The others come one after the other once it is open, so you get in sooner.
  let open, turn = new Promise(k => { open = k; });
  const coming = (one, come) => {
    if (one.soon) return come(); one.out = true;
    const p = Promise.race([turn, crawling]).then(() => { holdSoak(); return come(); }); turn = new Promise(k => { one.next = k; }); return p;
  };
  const list = known.map(person => ({
    id: person.id, zh: person.zh, person, place: places.get(person.id), home: null, out: false, soon: still || person.id === asked || !!(person.place || person.room) && !!person.room === upstairs,
    get figure() { return person === LUMO ? this.home : this.home?.her ?? null; }, get motion() { return person === LUMO ? this.home?.move : this.home?.motion; },
  }));
  const roomOf = one => rooms.find(r => r.id === one.person.room), npc = one => cast.who !== one.id;      // npc: at home, because you are someone else
  // Lumo comes first, then those upstairs.
  for (const one of [...list].sort((a, b) => rank(a) - rank(b))) {
    const { person } = one, their = { ...env, place: one.place, also: [...places.values()].map(p => p.block), calm: quick ? person.calm ?? 0.3 : 1, look: person === LUMO ? null : look(one.id) };
    one.ready = coming(one, () => person.home(their)).then(h => { one.home = h; const r = roomOf(one); if (r) h.settle(r.room.look); quality.follow(level => h.detail(level)); menu.refresh(); return h; });
    if (person === LUMO) continue; const when = () => npc(one) && about() === one.id;
    menu.add({ is: 'seated', kind: 'pick', quiet: true, zh: '現在', when, options: [[true, '坐著'], [false, '站著']], get: () => one.home?.seated ?? true, set: v => { one.home?.seat(v); menu.refresh(); } });
    for (const { get, set, first, ...row } of person.rows ?? []) menu.add({ when, ...row, get: () => one.home ? get(one.home) : first, set: v => { if (one.home) set(one.home, v); menu.refresh(); } });
  }
  function rank({ person }) { return person === LUMO ? 0 : person.room ? 1 : 2; }
  for (const one of list) cast.add({ id: one.id, zh: one.zh, eye: one.person.eye, up: one.person.up, flies: one.person.flies, home: one.ready, place: one.place });

  const by = id => list.find(o => o.id === id), lumo = by('lumo');
  const inTheWay = ({ place, home }) => { const seat = place?.seat ?? home?.chair; return !!seat && (!!seat.taken || Math.abs(player.y - FLOOR_Y[seat.f]) < 0.6 && Math.hypot(player.x - seat.at[0], player.z - seat.at[1]) < 0.35) || !!place && [player, ...world.people.filter(q => q.on)].some(({ x, y, z }) => y < place.block.y1 && x > place.block.x0 - 0.3 && x < place.block.x1 + 0.3 && z > place.block.z0 - 0.3 && z < place.block.z1 + 0.3); };
  return {
    list, by, open: () => open(), arrived(one) { one.out = false; one.next?.(); },
    // away: outside the house, on the desktop (src/desk). Nobody sees them here; meanwhile anybody may sit on their seat.
    // due: on the way in. They come when nobody stands or sits in their place.
    outside: id => !!by(id).away,
    away(id, on) {
      const one = by(id); one.due = !on && !!one.away; if (!on || one.away) return;
      one.away = true; if (npc(one)) one.place?.empty(true); one.ready.then(h => { if (one.away && npc(one)) h.away(true); }, () => {});
    },
    get lumo() { return npc(lumo) && !lumo.out ? lumo.home : null; },
    moved(room, look) { for (const one of list) if (one.person.room === room) one.home?.settle(look); },
    fly(dt, camera, seated) { if (npc(lumo)) lumo.home?.update(dt, player, camera, seated); },
    // watch(id): whom they look at instead of you.
    update(dt, eyes, watch) {
      for (const one of list) if (one.due && !(npc(one) && inTheWay(one))) { one.due = one.away = false; if (npc(one)) { one.place?.empty(false); one.ready.then(h => { if (!one.away && npc(one)) h.away(false); }, () => {}); } }
      for (const one of list) if (one !== lumo && npc(one) && !one.away) one.home?.update(dt, player, eyes, watch(one.id));
    },
  };
}
