// Who you are. Everyone here can be played; whoever you are not is at home in the house, Wander too.
//
//   cast.add({ id, zh, eye, home, place })         someone who lives here. home: a promise of { away(on), spot(), play(dt, now) }
//   cast.add({ id, zh, load: async () => figure })  a guest, only here while played. figure: { group, motion, update(dt, player, rest, felt, eye), detail(level), eye }
//   await cast.play(id), cast.remove(id), cast.who
//
// flies: gets about like Lumo, through the air and on the floor (src/lumo/fly.js).
// eye: how high the eyes are, standing. up: how high they are over a seat, 1 for a person of Wander's size.
import { EYE, clearShare } from './camera.js';
import { createFlight } from './lumo/fly.js';

const KEY = 'wonderland:who', FIRST = 'wander';
export function createCast({ world, player, camera, rest, scene, quality, wish = null, fade = async f => f(), stepped = () => {}, changed = () => {} }) {
  const people = new Map(); let who = FIRST, asked = wish, busy = false;
  try { asked ??= localStorage.getItem(KEY); } catch { /* storage is off */ }
  const keep = id => { try { localStorage.setItem(KEY, id); } catch { /* storage is off */ } };

  function stand(p) { const eye = (p.eye ?? EYE) * (p.tall ?? 1); camera.tall = eye; camera.up = p.up ?? eye / EYE; if (!rest.seat) camera.eye = eye; if (!p.flies) player.flight = null; else player.flight ??= createFlight(player, world); }
  // The nearest spot to this one where you can stand, with no wall in between.
  function roomFor({ x, y, z, facing }) {
    for (let r = 0; r < 2.5; r += 0.1) for (let i = 0; i < (r ? 24 : 1); i++) {
      const a = facing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 12, p = { x: x + Math.sin(a) * r, y, z: z + Math.cos(a) * r, facing }, floor = player.floorAt(p.x, p.z, y + 0.05);
      if (!player.blocked(p.x, p.z, floor) && Math.abs(floor - y) < 0.3 && clearShare(world, [x, y + 1.2, z], [p.x, y + 1.2, p.z]) === 1) return { ...p, y: floor };
    }
    return null;
  }
  const put = at => { player.moves.reset(); Object.assign(player, at, { vx: 0, vz: 0, vy: 0, speed: 0 }); };
  // Takes someone out of their home, or lets them go back.
  const leave = p => { p.place?.free(); p.here?.away(true); }, back = p => { p.place?.keep(); p.here?.away(false); };

  function guest(p, figure) {
    if (figure.eye) p.eye = figure.eye;
    figure.group.visible = false; scene.add(figure.group); figure.motion?.onStep?.(() => stepped()); quality.follow(level => figure.detail?.(level));
    return { figure, get motion() { return figure.motion; }, away() { figure.group.visible = false; }, spot: () => null, play(dt, { seen, felt, eye }) { figure.update(dt, player, rest, felt, eye); figure.group.visible = seen; }, gone() { scene.remove(figure.group); } };
  }
  const arrive = p => p.ready ??= (p.load ? p.load().then(f => guest(p, f)) : p.home).then(h => { p.here = h; p.id === who ? h.away(true) : h.away(false); changed(); return h; });

  const cast = {
    get who() { return who; }, get now() { return people.get(who); }, list: () => [...people.values()],
    add(p) {
      people.set(p.id, p = { ...p, get body() { const h = this.here; return h?.figure?.group ?? h?.group ?? (h?.him ?? h?.her)?.group ?? null; } });   // body: what is drawn of them
      if (p.id === asked && !p.load) { const was = people.get(who); who = p.id; asked = null; if (was && was !== p) back(was); stand(p); }
      if (p.id === who) p.place?.free();
      if (!p.load) arrive(p).catch(e => { console.warn(`${p.id} stayed away:`, e); p.lost = true; p.place?.free(); if (who === p.id && who !== FIRST) cast.play(FIRST); });
      changed(); return p;
    },
    async remove(id) { const p = people.get(id); if (!p || !p.load) return; if (who === id) await cast.play(FIRST); people.delete(id); p.here?.gone?.(); changed(); },
    // Become someone else, where they are now. The one you were goes home.
    async play(id) {
      const p = people.get(id); if (!p || busy || id === who) return false; busy = true;
      try {
        await arrive(p).catch(e => { if (p.load) p.ready = null; throw e; });
        await fade(() => {
          rest.leave(); const was = people.get(who), spot = p.here.spot(); who = id; leave(p);
          if (was) back(was);
          const at = roomFor(spot ?? player); if (at) { put(at); if (spot) { camera.yaw = at.facing + Math.PI; camera.pitch = 0.12; } }
          stand(p); keep(id);
        });
        return true;
      } finally { busy = false; changed(); }
    },
    // tall: how tall they are now, as a share of their own height.
    size(id, tall) { const p = people.get(id); if (!p || p.tall === tall) return; p.tall = tall; if (id === who) stand(p); },
    // Once everyone is in: nobody starts inside somebody else.
    settle() { if (player.blocked(player.x, player.z, player.y)) { const at = roomFor(player); if (at) put(at); } },
    // now: { seen, felt, eye }: whether you see yourself, the light on you, and where the camera is.
    update(dt, now) { cast.now?.here?.play(dt, { player, rest, ...now }); },
  };
  return cast;
}
