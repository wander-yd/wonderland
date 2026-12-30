// Lumo 想做什麼：睡覺、趴着、飛來飛去、來找你。
// What Lumo feels like doing, and where that takes him. Like a pet: he has his own places and habits, notices you, and never speaks.
// No drawing here, so the tests can let him live for hours.
import { createAir, inHome, TIGHT } from './air.js';
import { mix, turn } from '../maths.js';

export const MID = 0.2;                           // his middle above his feet
// 可以改：平常飛多快、讓路時多快、追你時多快。KEEP_UP 比你走路慢的話，就跟不上你。
const CRUISE = 0.5, BRISK = 1.15, KEEP_UP = 3; // metres per second

// His places. land: he settles there. curl: how he turns to sleep, with his face towards the room. look: what he looks at from there.
// 可以改：at 是 [x, 高度, z]，ways 是在那裏會做什麼。位置要離家具夠遠，改完跑 node tests/lumo.mjs。
export const SPOTS = [
  { id: 'fire',   zh: '壁爐前',   at: [8.26, 0.02, 7.3],  land: true, facing: -Math.PI / 2 + 0.5, curl: 3.05, ways: ['sleep', 'sit', 'lie'], look: [7.5, 0.5, 7.7] },
  { id: 'bed',    zh: '寵物窩',   at: [3.95, 0.25, 7.45], land: true, facing: 2.2,            curl: -2.5, ways: ['sleep', 'lie'], look: null },
  { id: 'rug',    zh: '書房地毯', at: [3.95, 0.02, 10.55], land: true, facing: -2.2,          ways: ['sit', 'lie'], look: [2.5, 1.4, 12] },
  { id: 'window', zh: '落地窗',   at: [9.9, 1.35, 11.15], facing: 0,            ways: ['hover'], look: [9.6, 1.5, 15] },
  { id: 'dining', zh: '餐廳窗邊', at: [15, 1.4, 10.4],    facing: 0,            ways: ['hover'], look: [15, 1.3, 15] },
  { id: 'high',   zh: '客廳高處', at: [10.4, 3.5, 9.6],   facing: -2.3,         ways: ['hover'], look: [8.8, 0.6, 7.6] },
  { id: 'table',  zh: '茶几上方', at: [9.3, 1.3, 7.6],    facing: -Math.PI / 2, ways: ['hover'], look: [7.5, 0.6, 7.7] },
  { id: 'pool',   zh: '遊戲室',   at: [4.1, 1.35, 3.4],   facing: -1.9,         ways: ['hover'], look: [2.5, 0.85, 2.6] },
];
// 可以改：每件事做多久，秒，[最短, 最長]。
const TIME = { sleep: [45, 80], lie: [18, 32], sit: [14, 26], hover: [8, 15], stroll: [40, 60] }, AMBLE = 0.3;      // AMBLE: how fast he walks on the floor, in metres per second

// moods: how much he feels like each thing, 1 is his own way. follow: he stays with you whenever he can. src/life changes them.
export const MOODS = { sleep: 1, lie: 1, hover: 1, visit: 1, follow: 0 };
export function createMind(world, { random = Math.random, calm = 1, also = [], moods = { ...MOODS } } = {}) {
  let air = createAir(world, also); const between = ([a, b]) => a + (b - a) * random();
  const me = { x: 9.3, y: 1.3, z: 7.6, vx: 0, vy: 0, vz: 0, facing: -Math.PI / 2, turn: 0, speed: 0, doing: 'hover', where: 'table', pose: 'hover', look: null, asleep: false, curious: false, down: 0, eyes: 1 };
  let path = [], left = 5, energy = 0.75, wonder = 0.8, spot = SPOTS[6], nest = spot, way = 'hover', goal = null, replan = 0, been = 0, bothered = 0, still = 0, pause = 0, top = CRUISE, fresh = [], home = true, after0 = ['hover', 0], glance = 2, swing = 0;
  const here = () => [me.x, me.y, me.z];
  // Now and then he comes down somewhere open and walks a few metres on his paws. A stroll is a place of its own, with the points he walks to.
  const bare = (x, z) => { let gap = 9; for (const b of air.things) if (b.y0 < 0.45 && b.y1 > 0.05) gap = Math.min(gap, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))); return gap; };
  const rugY = (x, z) => world.surfaces.reduce((y, s) => s.y > y && s.y < 0.06 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 ? s.y : y, 0);
  const level = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12); for (let i = 1; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (bare(x, z) < 0.36 || !air.free(x, MID + 0.62, z)) return false; } return true; };
  function stroll() {
    for (let i = 0; i < 14; i++) {
      const a = random() * Math.PI * 2, d = random() * 3.5, from = [me.x + Math.sin(a) * d, me.z + Math.cos(a) * d]; if (bare(...from) < 0.36 || !air.free(from[0], MID + 0.62, from[1])) continue;
      const route = []; let at = from, way = random() * Math.PI * 2, long = 0;
      for (let k = 0; k < 24 && route.length < 6; k++) { const w = way + (random() - 0.5) * (route.length ? 2 : 6.2), l = 0.7 + random() * 1.3, to = [at[0] + Math.sin(w) * l, at[1] + Math.cos(w) * l]; if (!level(at, to)) continue; route.push(to); at = to; way = w; long += l; }
      if (long > 2.2) return { id: 'floor', zh: '地板', at: [from[0], rugY(...from), from[1]], land: true, facing: Math.atan2(route[0][0] - from[0], route[0][1] - from[1]), ways: ['stroll'], look: null, route };
    }
    return null;
  }

  // Is this spot between the camera and you, or right in front of your eyes?
  const eye = [0, 0, 0], head = [0, 0, 0], ahead = [0, 0, 0]; let own = false;
  const off = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, k = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l)) : 0; return Math.hypot(p[0] - a[0] - d[0] * k, p[1] - a[1] - d[1] * k, p[2] - a[2] - d[2] * k); };
  const inTheWay = (p, more = 0) => (own ? off(p, eye, ahead) < 0.5 + more : off(p, eye, head) < 0.55 + more) || Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) < 0.95 + more;
  let you = null;
  const tooClose = (p, more = 0) => you && Math.hypot(p[0] - you.x, p[2] - you.z) < 0.68 + more && p[1] > you.y - 0.1 && p[1] < you.y + (you.seated ? 1.35 : 2.05) + more;
  const fine = p => air.free(...p) && !inTheWay(p, 0.12) && !tooClose(p, 0.12);

  function go(to, speed = CRUISE) { const w = air.way(here(), to, p => inTheWay(p, 0.1) || tooClose(p, 0.1)); if (!w) return false; path = w; top = speed; goal = to; return true; }
  // A place to look at you from: a little to the side, where he hides nothing.
  function beside() {
    let best = null, most = -Infinity;
    for (let i = 0; i < 16; i++) for (const d of [1.15, 1.5]) for (const h of you.seated ? [0.95, 1.3] : [1.25, 1.6]) {
      const a = you.facing + i * Math.PI / 8, p = [you.x + Math.sin(a) * d, you.y + h, you.z + Math.cos(a) * d]; if (!fine(p)) continue;
      const good = -Math.abs(Math.abs(turn(a - you.facing)) - 0.8) - Math.hypot(p[0] - me.x, p[2] - me.z) * 0.15 - (d - 1.15); if (good > most) { most = good; best = p; }
    }
    return best;
  }

  const near = () => [you.x + Math.sin(you.facing) * 0.5, you.y + (you.seated ? 0.85 : 1.1), you.z + Math.cos(you.facing) * 0.5];
  function start(what, s = null, w = null) {
    me.doing = what; me.curious = false; left = 1; replan = 0;
    if (what === 'travel') { spot = s; way = w; me.where = s.id; fresh = [s.id, ...fresh].slice(0, 3); pause = 0.7 + random() * 0.6; path = []; }   // he looks there first, then goes
    if (what === 'visit') { left = 6 + random() * 5; me.where = 'you'; wonder = 0; }
    if (what === 'near') { left = 3.6; been = 0; path = []; me.where = 'you'; }
    if (what === 'along') { left = 16 + random() * 16; still = 0; me.where = 'you'; }
  }
  function choose() {
    const list = [];
    for (const s of SPOTS) for (const w of s.ways) {
      if (me.down && s === nest) continue;
      const p = [s.at[0], s.at[1] + (s.land ? MID + 0.62 : 0), s.at[2]]; if (!fine(p) || you && s.land && Math.hypot(you.x - s.at[0], you.z - s.at[2]) < 1) continue;
      const want = (moods[w === 'sit' ? 'lie' : w] + 0.02) * (w === 'sleep' ? 1.7 * (1 - energy) ** 2 : w === 'hover' ? 0.3 + 0.25 * energy : 0.6);
      list.push([want * (fresh.includes(s.id) ? 0.35 : 1) * (0.55 + 0.9 * random()) - 0.012 * Math.hypot(p[0] - me.x, p[2] - me.z), s, w]);
    }
    if (!me.down) { const s = stroll(); if (s && fine([s.at[0], MID + 0.62, s.at[2]])) list.push([(moods.hover + 0.02) * 0.6 * (fresh.includes('floor') ? 0.3 : 1) * (0.55 + 0.9 * random()), s, 'stroll']); }
    list.sort((a, b) => b[0] - a[0]); if (list[0]) start('travel', list[0][1], list[0][2]); else { me.doing = 'hover'; left = 3; }
  }
  const reach = () => you && home && Math.hypot(you.x - me.x, you.z - me.z) < 7;

  // Somebody holds him, or shows him the way: he is where they say, and only his body is his own.
  function along(dt, at) {
    const e = 1 - Math.exp(-dt * 8); for (const k of ['x', 'y', 'z']) { me['v' + k] += ((at[k] - me[k]) / dt - me['v' + k]) * e; me[k] = at[k]; } me.speed = Math.hypot(me.vx, me.vy, me.vz);
    const want = Math.max(-5, Math.min(5, turn(at.facing - me.facing) * 7)); me.turn += (want - me.turn) * e; me.facing = turn(me.facing + me.turn * dt);
    me.doing = 'led'; me.where = 'you'; me.down = 0; me.asleep = me.curious = false; me.touched = at.pose === 'held'; me.pose = at.pose; me.eyes += (1 - me.eyes) * e; path = []; left = 3; been += dt; bothered = 0; if (at.pose === 'held') me.vy = 0;
    if ((glance -= dt) < -2.5) glance = 3 + random() * 6; me.look = glance < 0 && you ? [you.x, you.y + (you.seated ? 1.05 : 1.45), you.z] : null; return me;
  }

  // Along by his own speed: he slides past things, never into them.
  function drift(dt) {
    const n = Math.max(1, Math.ceil(Math.hypot(me.vx, me.vy, me.vz) * dt / 0.05));
    for (let i = 0; i < n; i++) for (const [p, v] of [['x', 'vx'], ['z', 'vz'], ['y', 'vy']]) {          // he slides along things, never into them
      const q = { x: me.x, y: me.y, z: me.z }; q[p] += me[v] * dt / n;
      const now = air.astray(me.x, me.y, me.z), then = air.astray(q.x, q.y, q.z), gap = air.gap(q.x, q.y, q.z);
      if (air.free(q.x, q.y, q.z, TIGHT) || then <= now && gap > air.gap(me.x, me.y, me.z) || then < now && gap > 0.15) me[p] = q[p]; else me[v] = 0;      // too close to something he may come away from it, and outside his rooms only back in
    }
  }
  // Under somebody's hand (src/life/stroke.js) he stays where he is, or floats where they can reach him, and leaves whatever he was about to do for afterwards.
  // p: at, where he floats, facing, lean, how far he moves towards the hand, and look, eyes, turn, joy, purr and flick from petted.js.
  function stroked(dt, p) {
    been += dt; bothered = 0; path = []; goal = null; me.touched = true; if (me.down) api.trust = true; me.curious = false; me.look = p.look; me.flick = p.flick; me.joy = p.joy; me.purr = p.purr; me.eyes += (p.eyes - me.eyes) * (1 - Math.exp(-dt * 12)); energy = Math.max(0, energy - dt / 400); wonder = 0;
    if (me.down > 0) { const [x, y, z] = nest.at, k = me.down * me.down * (3 - 2 * me.down), e = 1 - Math.exp(-dt * 6); me.down = Math.min(1, me.down + dt / 1.6); me.x = mix(me.x, x + p.lean[0], e); me.z = mix(me.z, z + p.lean[2], e); me.y = y + MID + 0.62 * (1 - k); me.vx = me.vy = me.vz = 0; me.turn = p.turn; if (p.play > 0.6 && me.doing === 'sleep') { me.doing = 'lie'; me.pose = 'lie'; left = 12; } me.asleep = me.doing === 'sleep' && me.down === 1; me.speed = 0; return me; }
    me.asleep = false; const e = 1 - Math.exp(-dt * 6); for (const [k, v, i] of [['x', 'vx', 0], ['y', 'vy', 1], ['z', 'vz', 2]]) me[v] += (Math.max(-0.7, Math.min(0.7, (p.at[i] + p.lean[i] - me[k]) * 3.2)) - me[v]) * e; drift(dt);
    const want = Math.max(-1.8, Math.min(1.8, turn(p.facing - me.facing) * 2.6)); swing += (want - swing) * e; me.facing = turn(me.facing + swing * dt); me.turn = swing * 0.6 + p.turn; me.speed = Math.hypot(me.vx, me.vy, me.vz); me.pose = 'stroked'; return me;
  }

  // your: x, y, z, facing, speed, seated. cam: eye position, the way it looks, and whether you look through your own eyes.
  function update(dt, your, cam) {
    if (!(dt > 0)) return me; dt = Math.min(dt, 0.1); you = your; const at = api.led?.(dt, me); if (at) return along(dt, at); if (api.petted) { me.where = 'you'; return stroked(dt, api.petted); } swing = 0; me.joy = 0; me.purr = undefined; me.flick = false; home = !!you && inHome(you.x, you.y, you.z) && you.y < 0.5;
    if (you && cam) { own = cam.own; for (let i = 0; i < 3; i++) { eye[i] = cam.at[i]; ahead[i] = cam.at[i] + cam.way[i] * 2.4; } head[0] = you.x; head[1] = you.y + (you.seated ? 1.05 : 1.4); head[2] = you.z; }
    const flying = me.down === 0, dist = you ? Math.hypot(you.x - me.x, you.z - me.z) : 99;
    energy = Math.max(0, Math.min(1, energy + dt * (me.asleep ? 1 / 70 : me.down ? 1 / 400 : -1 / 170))); wonder = Math.min(1, wonder + dt / 70 * moods.visit);
    let to = null, fast = CRUISE, settle = 0; me.look = null; me.touched = false; left -= dt; been += dt;

    // Out of the way first: of your eyes, and of your feet.
    const hiding = you && flying && (inTheWay(here()) || tooClose(here())); bothered = hiding ? bothered + dt : 0;
    if (me.doing !== 'dodge' && me.doing !== 'near' && bothered > (me.doing === 'along' ? (you.speed > 0.6 ? 1.2 : 0.3) : 0.12)) {
      let best = null, far = 9;
      for (let i = 0; i < 16; i++) for (const d of [0.5, 0.85, 1.3, 1.9]) for (const h of [0, 0.45, -0.35, 0.9]) { const a = i * Math.PI / 8, p = [me.x + Math.sin(a) * d, me.y + h, me.z + Math.cos(a) * d], l = Math.hypot(d, h); if (l < far && fine(p) && air.clear(here(), p, TIGHT)) { far = l; best = p; } }
      if (best) { const after = me.doing; me.doing = 'dodge'; path = [best]; goal = best; after0 = [after, left]; left = 4; } bothered = 0;
    }

    if (me.doing === 'near') {                    // right in front of you, to be stroked
      if (!you || left < 0 || dist > 3.5) { me.doing = 'hover'; left = 3; path = []; }
      else {
        const p = near(), d = Math.hypot(p[0] - me.x, p[1] - me.y, p[2] - me.z); me.look = d < 0.3 ? null : p; if ((replan -= dt) <= 0) { replan = 0.25; if (d < 1.1 || !go(p, BRISK)) path = [p]; } if (d < 0.2) { path = d < 0.06 ? [] : [p]; me.touched = true; me.look = [you.x, you.y + 1.3, you.z]; } else left = Math.max(left, 1.5); top = BRISK; if (been > 12) left = -1;
      }
    }
    else if (me.doing === 'dodge') { fast = BRISK; to = path[0]; if (!to || Math.hypot(to[0] - me.x, to[1] - me.y, to[2] - me.z) < 0.12 || left < 0) { const [a, rest] = after0; if (a === 'along' && home) { me.doing = a; left = rest; replan = 0; } else if (a === 'visit' && home && rest > 2) { me.doing = a; left = rest; replan = 0; goal = null; } else if (a === 'travel') start('travel', spot, way); else { me.doing = 'hover'; left = 3 + random() * 3; } if (you) me.look = [you.x, you.y + 1.4, you.z]; } }
    else if (me.doing === 'travel') {
      const [x, y, z] = spot.at, above = [x, y + (spot.land ? MID + 0.62 : 0), z];
      if (pause > 0) { pause -= dt; me.look = above; settle = me.down && pause > 0.25 ? 1 : 0; if (pause <= 0 && !go(above)) choose(); }
      else if (!path.length) { me.doing = way; left = between(TIME[way]); been = 0; }
      else if (!fine(above) && Math.hypot(above[0] - me.x, above[2] - me.z) < 2.5) choose();     // someone is there now
    }
    else if (me.doing === 'visit') {
      if (!home || !you) choose();
      else {
        me.look = [you.x, you.y + (you.seated ? 1.05 : 1.45), you.z];
        if ((replan -= dt) <= 0 && (!goal || !fine(goal) || Math.hypot(goal[0] - you.x, goal[2] - you.z) > 1.9)) { replan = 0.6; const p = beside(); if (!p || !go(p, 0.95)) { if (left < 3) choose(); } }
        if (path.length) left = Math.max(left, 4); else me.curious = true;
        if (left < 0) moods.follow || random() < 0.65 && !you.seated ? start('along') : choose();
        if (me.doing === 'visit' && you.speed > 0.6 && !path.length) start('along');              // you walk on, he comes too
      }
    }
    else if (me.doing === 'along') {
      still = you && you.speed < 0.2 ? still + dt : 0;
      if (!home || !you || you.speed > 3.2 && dist > 3 || dist > 7) { me.doing = 'hover'; left = 4; path = []; }
      else {
        me.look = still > 1 ? [you.x, you.y + 1.45, you.z] : null;
        if ((replan -= dt) <= 0) {
          replan = 0.2; let p = null, least = Infinity;     // beside you or a little ahead, whichever is nearest and not across your view
          const on = you.speed * 0.45, cx = you.x + Math.sin(you.facing) * on, cz = you.z + Math.cos(you.facing) * on;
          for (const a of [-1.5, -1.1, -0.7, 0.7, 1.1, 1.5]) {
            const q = [cx + Math.sin(you.facing + a) * 1.05, you.y + 1.45, cz + Math.cos(you.facing + a) * 1.05]; if (!fine(q)) continue;
            const way = Math.hypot(q[0] - me.x, q[2] - me.z) + (1.5 - Math.abs(a)) * 0.5 + (inTheWay([(q[0] + me.x) / 2, me.y, (q[2] + me.z) / 2]) ? 1 : 0); if (way < least) { least = way; p = q; }
          }
          if (p && Math.hypot(p[0] - me.x, p[1] - me.y, p[2] - me.z) > 0.3) go(p, KEEP_UP); else path = [];
        }
        fast = KEEP_UP; if (moods.follow ? you.seated && still > 6 : left < 0 || still > 6) choose();
      }
    }
    else {                                        // at one of his places
      const lands = spot.land && me.doing !== 'hover'; settle = lands ? 1 : 0; if (lands && !me.down) nest = spot; me.look = spot.look;
      if (you && dist < 2.6 && me.doing !== 'sleep') me.look = [you.x, you.y + (you.seated ? 1.05 : 1.45), you.z];   // he notices you
      if (dist > 1.2) api.trust = false; if (lands && you && !you.seated && dist < 0.62 && !api.trust) { settle = 0; if (!me.down) { me.doing = 'hover'; left = 1; } else left = -1; }
      else if (moods.follow && reach() && !you.seated && been > 1 && (dist > 2 || me.doing !== 'hover')) start('along');
      else if (home && wonder > 0.75 && reach() && me.doing !== 'sleep' && been > 6) start('visit');
      if (me.doing === 'stroll' && !spot.route.length) left = -1;
      if (left < 0 && ['sleep', 'lie', 'sit', 'hover', 'stroll'].includes(me.doing)) { if (reach() && wonder > 0.55) start('visit'); else choose(); }
    }

    // Down onto his place, and up again. Until he is up he stays above it.
    const was = me.down; me.down = Math.max(0, Math.min(1, me.down + (settle ? dt / 1.6 : -dt / 1.1)));
    if (me.down > 0 || settle) {
      let step = 0; if (me.doing === 'stroll' && me.down === 1 && nest.route?.length) {            // on to the next point, slower while he turns
        const [tx, tz] = nest.route[0], dx = tx - nest.at[0], dz = tz - nest.at[2], far = Math.hypot(dx, dz); nest.facing = Math.atan2(dx, dz); step = Math.min(far, AMBLE * (0.6 + 0.4 * calm) * Math.max(0, Math.cos(turn(nest.facing - me.facing))) * dt);
        if (far < 0.04) nest.route.shift(); else { nest.at[0] += dx / far * step; nest.at[2] += dz / far * step; nest.at[1] = rugY(nest.at[0], nest.at[2]); }
      }
      const k = me.down * me.down * (3 - 2 * me.down), [x, y, z] = nest.at, ease = 1 - Math.exp(-dt * 5);
      me.x = mix(me.x, x, ease); me.z = mix(me.z, z, ease); me.y = y + MID + 0.62 * (1 - k); me.vy = (me.down - was) / dt * -0.62; me.vx = Math.sin(nest.facing) * step / dt; me.vz = Math.cos(nest.facing) * step / dt;
      const d = turn((me.doing === 'sleep' ? nest.curl : nest.facing) - me.facing); me.turn = settle ? Math.max(-1.4, Math.min(1.4, d * 2.5)) : 0; me.facing += me.turn * dt; if (!settle && me.down === 0) me.vy = 0.25;
    } else {
      // Along the way: one point after another, gently round the corners.
      if (path.length) { to = path[0]; if (Math.hypot(to[0] - me.x, to[1] - me.y, to[2] - me.z) < (path.length > 1 ? 0.22 : 0.07)) { path.shift(); to = path[0]; } }
      let wx = 0, wy = 0, wz = 0;
      if (to) {
        const dx = to[0] - me.x, dy = to[1] - me.y, dz = to[2] - me.z, d = Math.hypot(dx, dy, dz) || 1; let all = d; for (let i = 0; i + 1 < path.length; i++) all += Math.hypot(...path[i + 1].map((v, k) => v - path[i][k]));
        const lost = Math.max(0, Math.cos(turn(Math.atan2(dx, dz) - me.facing))), v = Math.min(me.doing === 'dodge' ? fast : Math.max(top, 0), all * 1.3 + 0.04) * (me.doing === 'dodge' ? 1 : top > 1.5 ? 0.6 + 0.4 * lost : 0.3 + 0.7 * lost) * (0.7 + 0.3 * calm);
        wx = dx / d * v; wy = dy / d * v; wz = dz / d * v;
      }
      if (me.doing === 'along' && dist < 0.85) { const push = (0.85 - dist) * 6; wx += (me.x - you.x) / (dist || 1) * push; wz += (me.z - you.z) / (dist || 1) * push; }     // you turned towards him: he gives way
      const e = 1 - Math.exp(-dt * (me.doing === 'dodge' || top > 1.5 ? 5 : 2.4)); me.vx += (wx - me.vx) * e; me.vy += (wy - me.vy) * e; me.vz += (wz - me.vz) * e;
      drift(dt);
      const level = Math.hypot(me.vx, me.vz), aim = level > 0.12 ? Math.atan2(me.vx, me.vz) : to && Math.hypot(to[0] - me.x, to[2] - me.z) > 0.3 ? Math.atan2(to[0] - me.x, to[2] - me.z) : me.look ? Math.atan2(me.look[0] - me.x, me.look[2] - me.z) : me.where === spot.id ? spot.facing : me.facing;
      const want = Math.max(-2.6, Math.min(2.6, turn(aim - me.facing) * 3)); me.turn += (want - me.turn) * (1 - Math.exp(-dt * 6)); me.facing = turn(me.facing + me.turn * dt);
    }
    me.speed = Math.hypot(me.vx, me.vy, me.vz);
    me.pose = me.down > 0.35 && settle ? { sleep: 'curl', lie: 'lie', sit: 'sit', stroll: 'walk' }[me.doing] ?? me.pose : me.down > 0.35 ? (pause > 0 ? me.pose : 'hover') : me.speed > 0.28 ? 'glide' : me.speed < 0.18 || me.pose !== 'glide' ? 'hover' : 'glide';
    me.asleep = me.doing === 'sleep' && me.down === 1;
    // Asleep his eyes are shut. If you come close he opens them, looks, and goes back to sleep.
    const peek = me.asleep && you && !you.seated && dist < 1.7; if (peek) me.look = [you.x, you.y + 1.2, you.z];
    me.eyes = mix(me.eyes, me.asleep && !peek ? 0 : me.touched ? 0.25 : peek ? 0.75 : 1, 1 - Math.exp(-dt * 2.2));
    return me;
  }
  // After a room he visits has changed: he learns the new way round, and gets out of anything that now stands where he was.
  function learn() {
    air = createAir(world, also); path = []; goal = null; replan = 0;
    if (me.down === 0 && !air.free(me.x, me.y, me.z, TIGHT)) { Object.assign(me, { x: 9.3, y: 1.3, z: 7.6, vx: 0, vy: 0, vz: 0 }); start('hover'); left = 3; }
  }
  // led: (dt, me) => { x, y, z, facing, pose }, or null while he does as he likes (src/life/hands.js).
  // petted: what stroked() needs, or null while no hand is on him.
  // held: balls his gills give way to while somebody carries him (src/life/hold.js), or null.
  const api = { led: null, held: null, petted: null, trust: false,      // trust: whoever stands right beside him has just stroked him, so he stays lying
    me, moods, update, learn, get air() { return air; }, inTheWay, tooClose, start, choose, get energy() { return energy; }, set energy(v) { energy = v; }, set wonder(v) { wonder = v; } }; return api;
}
