// 各人房裏的小東西：餵魚、倒茶、切蛋糕、轉星球儀、看望遠鏡、翻筆記本。會怎樣寫在那個佈置的 props() 裏。
// The small things of the rooms. A look says in its props(), beside the drawing, what can be done with them: kit.use({ ... }) (src/room/kit.js).
//
//   id, zh(n), icon    zh: what using it does, in Chinese. n: how often it was used, from 0 up to steps, then from 0 again
//   at: [x, y, z]      where it is, from this floor. size: half as wide as what can be pointed at
//   steps              how many times until it is as at first; kept in this browser. 1: it is always the same again, and nothing is kept
//   near               from how far one can use it, 0.95 metres unless it says so, or near(n)
//   long               how many seconds it goes on. run(t, n) puts its pieces where they belong t seconds after the touch; run(long, n) is how it rests
//   hand(t, n)         where the hand is meanwhile, and stay how many seconds (or stay(n)); without them it touches `at` and lets go
//   sound(n), later: [[t, name], ..] (or later(n))    what is heard at the touch, and t seconds after it. deep, grip, palm(t): see things.js
//   start(who, night)  what else happens at the touch
//   where(n)           instead of at, for what stands somewhere else after every step: [x, y, z]
//   aim(who)           told who is about to use it, before the hand goes
//   two(t, n), side, stand(t, n)    what the other hand does, which hand is the first, and where one stands meanwhile: see touch.js, with places from this floor
//   first(n)           where one goes before the touch, when that is not straight up to it; as stand
//   save(), load(v)    for what does not come to rest where it was at first (balls on a table): a small value that this browser keeps, and the way back from it; load() puts it as at first
//   keeps              another one whose value has changed when this one is done
//   busy()             true while it can't be used
import { within, box, FAR } from '../reach.js';
import { roomAt } from '../world.js';
import { readData, write } from '../kept.js';

const KEY = 'little', NEAR = 0.95;
export default ({ rooms, night = () => true }) => {
  const steps = readData(KEY) ?? {}, known = new WeakSet(), running = new Set();
  const lift = (q, [x, y, z]) => [x, q.F + y, z], put = (q, t) => { const p = q.hand?.(t, q.n); if (p) p.forEach((v, i) => { q.spot[i] = i === 1 ? v + q.F : v; }); };
  const stays = (q, n) => typeof q.stay === 'function' ? q.stay(n) : q.stay;
  const reachOf = q => (typeof q.near === 'function' ? q.near(q.n) : q.near) ?? NEAR;
  const rest = q => { q.t = q.long; q.run(q.long, q.n); };
  // The ones that stand in the house now. A look that was put on just now gets back how far its things were.
  const list = () => (rooms.list ?? []).flatMap(r => (r.room?.uses ?? []).map(q => { q.room = r.id; if (!known.has(q)) { known.add(q); q.n = q.steps > 1 ? Math.min(steps[q.id] ?? 0, q.steps) : 0; q.at = [...q.where?.(q.n) ?? q.at]; q.load?.(steps[q.id]); q.spot = lift(q, q.at); rest(q); } if (q.where && !running.has(q)) q.where(q.n).forEach((v, i) => { q.at[i] = v; }); return q; }));
  const free = who => list().filter(q => !running.has(q) && !q.busy?.() && Math.abs(who.body.y - q.F) < 0.5 && roomAt(who.body.x, who.body.y + 0.5, who.body.z).id === q.room)      // not through a wall
   ;
  return {
    id: 'little', icon: q => q.icon, text: q => q.zh(q.n >= (q.steps ?? 1) ? 0 : q.n), sound: q => q.sound?.(q.n), stay: q => stays(q, (q.n >= (q.steps ?? 1) ? 0 : q.n) + 1), deep: q => q.deep ?? 1.35, grip: q => q.grip ?? 0, palm: q => q.palm?.(running.has(q) ? q.t : 0, q.n), side: q => q.side, walk: q => reachOf(q) + 0.1,
    two: q => { const o = running.has(q) && q.two?.(q.t, q.n); return o ? { ...o, at: lift(q, o.at) } : null; }, stand: q => { const o = running.has(q) ? q.stand?.(q.t, q.n) : q.first?.(q.n); return o ? { ...o, at: lift(q, o.at), eyes: o.eyes && lift(q, o.eyes) } : null; },
    hand: (q, who) => { q.aim?.(who); q.n = q.n >= (q.steps ?? 1) ? 0 : q.n; put(q, 0); return q.spot; },
    use(q, who) { q.n++; q.t = 0; running.add(q); q.who = who; q.start?.(who, night()); q.run(0, q.n); if (q.steps > 1) { steps[q.id] = q.n >= q.steps ? 0 : q.n; write(KEY, steps); } },
    near: who => who.rest.seat ? [] : free(who).filter(q => Math.hypot(who.body.x - q.at[0], who.body.z - q.at[2]) < reachOf(q)).map(q => ({ it: q, at: lift(q, q.at) })),
    spots: who => free(who).filter(q => within(who.body, lift(q, q.at), who.rest.seat ? NEAR : FAR.sit)).map(q => ({ id: 'little:' + q.id, it: q, box: box(lift(q, q.at), ...[q.size ?? 0.08].flat()) })),
    step(dt, heard) { for (const q of running) { const was = q.t, left = q.t < (stays(q, q.n) ?? 0) && q.who?.you !== undefined && Math.hypot(q.who.body.wx ?? 0, q.who.body.wz ?? 0) > 0.5; q.t = Math.min(q.long, q.t + dt * (left ? 6 : 1)); for (const [t, name] of (typeof q.later === 'function' ? q.later(q.n) : q.later) ?? []) if (was < t && q.t >= t) heard?.(name, lift(q, q.at)); q.run(q.t, q.n); put(q, q.t); if (q.t >= q.long) { running.delete(q); const s = q.keeps ?? q; if (s.save) { steps[s.id] = s.save(); write(KEY, steps); } } } },
    reset() { running.clear(); for (const k in steps) delete steps[k]; write(KEY, null); for (const q of list()) { q.n = 0; q.load?.(); rest(q); } },
  };
};
