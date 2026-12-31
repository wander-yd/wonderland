// 你現在是誰。換角色時，把原來的那位送回家，把新的那位交給你。
// Who you are. Everyone here can be played; whoever you are not is at home in the house, Wander too.
//
//   cast.add({ id, zh, eye, home, place })         someone who lives here. home: a promise of { away(on), spot(), play(dt, now) }
//   cast.add({ id, zh, load: async () => figure })  a guest, only here while played. figure: { group, motion, update(dt, player, rest, felt, eye), detail(level), eye }
//   cast.add({ id, zh, eye, come: async () => home })  a new person: only here while played too, but with a home like those who live here (src/maker/newcomers.js)
//   await cast.play(id), cast.remove(id), cast.rename(id, zh), cast.who
//   cast.add({ id, bodiless: true, load })         nobody: who you are while you only look on (src/observe). Never listed, never remembered
//   cast.house = { take(id), stay(id, was), holds }        who lives here by themselves (src/life): then nobody moves when you change over. holds: you hold somebody's hand
//
// flies: gets about like Lumo, through the air and on the floor (src/lumo/fly.js).
// eye: how high the eyes are, standing. up: how high they are over a seat, 1 for a person of Wander's size.
import { EYE, clearShare } from './camera.js';
import { seats } from './layout.js';
import { createFlight } from './lumo/fly.js';
import { read, write } from './kept.js';

const FIRST = 'wander', visits = p => !!(p.load || p.come);
export function createCast({ world, player, camera, rest, scene, quality, wish = null, fade = async f => f(), stepped = () => {}, changed = () => {} }) {
  const people = new Map(); let who = FIRST, asked = wish, busy = false, aside = null;
  asked ??= read('who');
  let own = FIRST; const keep = id => { if (!people.get(id)?.bodiless) { own = id; write('who', id); } };

  function stand(p) { const eye = (p.eye ?? EYE) * (p.tall ?? 1); camera.tall = eye; camera.up = p.up ?? eye / EYE; if (!rest.seat) camera.eye = eye; if (!p.flies) player.flight = null; else player.flight ??= createFlight(player, world); }
  // The nearest spot to this one where you can stand, with no wall in between.
  // least: how far from it at least, when somebody stands there.
  function roomFor({ x, y, z, facing }, least = 0) {
    for (let r = least; r < 2.5; r += 0.1) for (let i = 0; i < (r ? 24 : 1); i++) {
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
    figure.group.visible = false; scene.add(figure.group); figure.motion?.onStep?.(at => stepped(at)); quality.follow(level => figure.detail?.(level));
    return { figure, get motion() { return figure.motion; }, away() { figure.group.visible = false; }, spot: () => null, play(dt, { player, rest, seen, felt, eye }) { figure.update(dt, player, rest, felt, eye); figure.group.visible = seen; }, gone() { scene.remove(figure.group); } };
  }
  const arrive = p => p.ready ??= (p.load ? p.load().then(f => guest(p, f)) : p.come ? p.come() : p.home).then(h => { p.here = h; p.id === who ? h.away(true) : h.away(false); changed(); return h; });

  const cast = {
    get who() { return who; }, get now() { return people.get(who); }, list: () => [...people.values()].filter(p => !p.bodiless),
    // Whose life is yours: who you are, or were before you only looked on.
    get own() { return !people.get(who)?.bodiless ? who : people.has(own) ? own : FIRST; },
    add(p) {
      people.set(p.id, p = { ...p, get body() { const h = this.here; return h?.figure?.group ?? h?.group ?? null; } });   // body: what is drawn of them
      if (p.id === asked && !visits(p)) { const was = people.get(who); who = p.id; asked = null; if (was && was !== p) back(was); stand(p); }
      if (p.id === who) p.place?.free();
      if (!visits(p)) arrive(p).catch(e => { console.warn(`${p.id} stayed away:`, e); p.lost = true; p.place?.free(); if (who === p.id && who !== FIRST) cast.play(FIRST); });
      changed(); return p;
    },
    async remove(id) { const p = people.get(id); if (!p || !visits(p)) return; if (who === id) await cast.play(FIRST); if (who === id) return; people.delete(id); p.here?.gone?.(); changed(); },
    rename(id, zh) { const p = people.get(id); if (p) { p.zh = zh; changed(); } },
    house: null,
    // Become someone else, where they are now, sitting or lying if they are. The one you were stays where you leave them, and goes on by themselves.
    // quiet: without the dark veil, when nothing on the picture jumps.
    async play(id, quiet = false) {
      const p = people.get(id); if (!p || busy || id === who) return false; busy = true;
      try {
        await arrive(p).catch(e => { if (visits(p)) p.ready = null; throw e; });
        await (quiet ? async f => f() : fade)(() => {
          // How you leave the one you were: in a seat, or on their feet. In their own seat they are at home.
          const was = people.get(who), { house } = cast, { seat, share, from } = rest, up = rest.up, { stance, crouch, prone } = player.moves, left = { x: player.x, y: player.y, z: player.z, facing: player.facing, stance, crouch, prone, rest: seat && { seat, share, from: { ...from }, up } };
          const home = !!seat && !up && !(p.bodiless && house?.holds) && !!was && seat.whose === was.id, waited = p.waits, now = house?.take(id) ?? waited ?? null, spot = now ?? p.here.spot(); rest.leave(); const start = { x: player.x, y: player.y, z: player.z, facing: player.facing };
          if (was && !was.bodiless) own = was.id;
          for (const q of people.values()) if (q.waits) { q.waits = null; if (q !== p) back(q); }
          who = id; leave(p); const stays = !!was && !home && !visits(was) && !!was.here && !!house?.stay(was.id, left); if (was) { if (stays) { was.place?.keep(); was.place?.empty(true); } else if (p.bodiless && visits(was) && was.here) was.waits = left; else back(was); }      // an uploaded model or a new person has no life of their own: they stay as you leave them
          // And where the new one is.
          const seated = now?.rest ?? (now?.own ? { seat: p.place?.seat ?? seats.find(s => s.whose === id), ...now.own, from: roomFor(spot) ?? spot } : null);
          if (seated?.seat) { stand(p); rest.take(seated.seat, seated.from, seated.share, seated.up); keep(id); return; }
          // Lumo stays in the air just where he is, over a table too.
          if (now?.alt !== undefined && p.flies) { stand(p); put({ x: now.x, y: now.y, z: now.z, facing: now.facing }); if (player.flight.start(now.alt)) { camera.yaw = now.facing + Math.PI; camera.pitch = 0.12; keep(id); return; } }
          const at = roomFor(spot ?? start, stays && !spot ? 0.7 : 0) ?? roomFor(spot ?? start); if (at) { put(at); if (now && id !== 'lumo' && Math.hypot(at.x - now.x, at.z - now.z) > 0.02) { aside = { x: at.x, z: at.z }; Object.assign(player, { x: now.x, z: now.z }); }      // too close to a table for you: they step aside
            if (now?.stance === 'crouch') Object.assign(player.moves, { stance: 'crouch', crouch: now.crouch }); if (spot) { camera.yaw = at.facing + Math.PI; camera.pitch = 0.12; } }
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
    update(dt, now) {
      if (aside) { const dx = aside.x - player.x, dz = aside.z - player.z, d = Math.hypot(dx, dz), v = Math.min(d, 1.2 * dt); if (d < 0.01 || rest.seat || d > 2.6) aside = null; else { player.x += dx / d * v; player.z += dz / d * v; } }
      const here = cast.now?.here; player.girth = here?.figure?.girth ?? here?.motion?.guard?.girth ?? null;      // how wide you are now
      here?.play(dt, { player, rest, ...now });
      for (const { waits: w, here: h } of people.values()) if (w && h) h.play(dt, { ...now, seen: true, player: { x: w.x, y: w.y, z: w.z, facing: w.facing, speed: 0, vx: 0, vz: 0, vy: 0, moves: { stance: w.stance, crouch: w.crouch, prone: w.prone, air: false } }, rest: w.rest ?? { seat: null, share: 0, up: false } });
    },
  };
  return cast;
}
