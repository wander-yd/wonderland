// 雪球的規則：多大、滾多遠長多少、能不能抱起來、能不能疊、丟出去飛多遠。
// Snowballs as numbers: rolling, growing, lifting, stacking, throwing, and what is kept. No drawing here, so the tests can use it.
//
//   const balls = createBalls({ world, told, store });
//   balls.list           the balls: { id, x, y, z, r, turned: [x, y, z, w], man }. man: the snowman it belongs to, or null
//   balls.men            the snowmen: { id, balls: [from the ground up], facing, worn }. worn: how many of DRESS they have on
//   balls.push(ball, body, dt)    rolls it on in front of somebody. Says whether it could move
//   balls.step(dt)       those that fly
// told(what, ball, at): 'grown' while rolling, 'splat' where one bursts, 'moved' when something stands somewhere else.
import { roomAt } from '../world.js';
import { landY, shape } from '../land.js';
import { snowTop } from '../house.js';
import { outdoors } from '../layout.js';
import { readData, write } from '../kept.js';
import { clamp, turn } from '../maths.js';

// 可以改：SMALL 是剛捏好的雪球多大（半徑，公尺），FIRM 是放到地上時再拍一層雪之後多大。GROWS 是每滾一公尺半徑長多少。BIG 是最大能滾到多大。LIFT 是最大能抱起多大的。TOSS 是多小才丟得出去。
export const SMALL = 0.072, FIRM = 0.15, GROWS = 0.03, BIG = 0.56, LIFT = 0.36, TOSS = 0.16;
// 可以改：最多有幾個雪球、幾個雪人。超過時，最小的那個小雪球會不見。SPEED 是丟雪球每秒飛幾公尺。
export const MOST = 24, SPEED = 10;
// 雪人的裝扮，一樣一樣加上去的順序。
export const DRESS = ['裝上眼睛和嘴巴', '插上胡蘿蔔鼻子', '按上鈕扣', '插上樹枝手', '圍上圍巾'];
const PULL = 9.8, STEER = 2.6, SINK = 0.82, ROUND = [[0.70, 0.27], [0.47, 0.47], [0.27, 0.70]];      // STEER: how fast a ball comes round when one turns. SINK: how much of two radii lies between two stacked balls. ROUND: three blocks that make a round one, in shares of the radius: a square one would shut in whoever stands at its corner
export const deep = r => 0.02 + 0.09 * r;                                // how far a ball sinks into the snow
export const onSnow = (x, z) => ['forest', 'petyard'].includes(roomAt(x, 0, z).id) && !outdoors.porches.some(([a, b, w, d]) => x > a - 0.15 && x < a + w + 0.15 && z > b - 0.15 && z < b + d + 0.15) && (x < -0.6 || x > 18.6 || z < -0.6 || z > 12.6) && shape.snowy && shape.wet?.(x, z) == null;
export const lies = (x, z, r) => snowTop(x, z) + r - deep(r);

export function createBalls({ world, told = () => {}, store }) {
  const list = [], men = [], flying = []; let serial = 0, held = null;
  const drop = (a, o) => { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); };
  // What is big enough stands in the way. A ball or a whole snowman.
  function block(o, on) {
    if (o.block) { for (const b of o.block) drop(world.solids, b); o.block = null; world.stamp = (world.stamp ?? 0) + 1; } const low = o.balls ? o.balls[0] : o, top = o.balls ? o.balls.at(-1) : o; if (!on || low.r < 0.15) return;
    o.block = ROUND.map(([a, b]) => ({ kind: 'snow', x0: low.x - low.r * a, x1: low.x + low.r * a, z0: low.z - low.r * b, z1: low.z + low.r * b, y0: landY(low.x, low.z) - 0.1, y1: top.y + top.r * 0.9, solid: true, cam: !!o.balls })); world.solids.push(...o.block); world.stamp = (world.stamp ?? 0) + 1;
  }
  const ball = (x, z, r) => ({ id: ++serial, x, y: lies(x, z, r), z, r, turned: [0, 0, 0, 1], man: null, block: null });
  // Whether a ball fits here: on the snow, nothing in it, nobody in it. me: whose hands it is in.
  function free(x, z, r, not = null, me = null) {
    const [a, b, c, d] = outdoors.bounds; if (x < a + r || x > c - r || z < b + r || z > d - r || !onSnow(x, z)) return false; const w = r * 0.8, y = snowTop(x, z);
    if (world.solids.some(o => !not?.block?.includes(o) && x + w > o.x0 && x - w < o.x1 && z + w > o.z0 && z - w < o.z1 && o.y1 > y + 0.03 && o.y0 < y + 2 * r)) return false;
    if (list.some(o => o !== not && o !== held && Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.9)) return false;
    return !world.people?.some(q => q.on && q.id !== me && Math.abs(q.y - landY(q.x, q.z)) < 1 && Math.hypot(q.x - x, q.z - z) < r + 0.18);
  }
  const rolls = (b, dx, dz) => {                                         // turns it as the way it went asks for
    const far = Math.hypot(dx, dz); if (far < 1e-6) return; const a = far / b.r / 2, s = Math.sin(a) / far, [x, y, z, w] = [dz * s, 0, -dx * s, Math.cos(a)], [X, Y, Z, W] = b.turned;
    const q = [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z], l = Math.hypot(...q); b.turned = q.map(v => v / l);
  };
  // One in your arms is kept where you took it up, so that nothing is lost when the page is shut meanwhile.
  const save = () => write('snow', !list.length && !men.length ? null : { balls: list.filter(b => !b.man && !flying.includes(b) && (b !== held || b.home)).map(b => [...(b === held ? b.home : [b.x, b.z]), b.r].map(v => +v.toFixed(3))), men: men.map(m => ({ at: [m.balls[0].x, m.balls[0].z].map(v => +v.toFixed(3)), r: m.balls.map(b => +b.r.toFixed(3)), facing: +m.facing.toFixed(2), worn: m.worn })) }, store);
  function pile(m) { m.balls.forEach((b, i) => { const under = m.balls[i - 1]; if (under) { b.x = under.x; b.z = under.z; b.y = under.y + (under.r + b.r) * SINK; } b.man = m; block(b, false); }); block(m, true); }
  const number = v => typeof v === 'number' && Number.isFinite(v);
  const good = (x, z, r) => number(x) && number(z) && number(r) && r >= 0.04 && r <= BIG + 0.01 && onSnow(x, z);
  function load() {
    const was = readData('snow', store); if (!was) return;
    for (const [x, z, r] of (Array.isArray(was.balls) ? was.balls : []).filter(Array.isArray).slice(0, MOST)) if (good(x, z, r)) { const b = ball(x, z, r); list.push(b); block(b, true); }
    for (const m of (Array.isArray(was.men) ? was.men : []).slice(0, MOST)) if (Array.isArray(m?.at) && Array.isArray(m.r) && m.r.length > 1 && m.r.length < 4 && m.r.every(r => good(...m.at, r))) { const man = { id: ++serial, balls: m.r.map(r => ball(...m.at, r)), facing: number(m.facing) ? m.facing : 0, worn: clamp(Math.round(m.worn) || 0, 0, DRESS.length), block: null }; list.push(...man.balls); men.push(man); pile(man); }
  }
  const small = () => list.filter(b => !b.man && b !== held && !flying.includes(b) && b.r <= FIRM + 0.02).sort((a, b) => a.r - b.r || a.id - b.id);
  const it = {
    list, men, flying, save, free, get held() { return held; },
    // Whether there may be one more. Only a small one ever makes way for it.
    room: () => list.filter(b => !b.man).length < MOST || small().length > 0,
    make(x, y, z) { if (!it.room()) return null; const loose = small(); if (loose.length && list.filter(b => !b.man).length >= MOST) it.gone(loose[0]); const b = ball(x, z, SMALL); b.y = y; list.push(b); held = b; return b; },
    gone(b) { block(b, false); drop(list, b); if (held === b) held = null; told('moved', b); },
    // Up into the arms: a loose ball that is not too heavy.
    canLift: b => !b.man && b.r <= LIFT, lift(b) { block(b, false); held = b; b.home = [b.x, b.z]; told('moved', b); save(); },
    down(x, z) { const b = held; held = null; b.home = null; b.r = Math.max(b.r, FIRM); Object.assign(b, { x, z, y: lies(x, z, b.r) }); block(b, true); told('moved', b); save(); return b; },
    // On top of another one, or of a snowman of two.
    canStack: (b, on) => { const top = on.man ? on.man.balls.at(-1) : on; return (on.man?.balls.length ?? 1) < 3 && b.r <= top.r * 1.05 && b.r >= top.r * 0.3; },
    stack(on, facing) { const b = held; held = null; b.home = null; let m = on.man; if (!m) men.push(m = { id: ++serial, balls: [on], facing, worn: 0, block: null }); m.balls.push(b); m.facing = facing; pile(m); told('moved', b); save(); return m; },
    dress(m, facing) { if (!m.worn) m.facing = facing; m.worn = Math.min(DRESS.length, m.worn + 1); save(); },
    // Falls apart: the lowest ball stays, the others burst.
    fell(m) { block(m, false); drop(men, m); m.balls.forEach((b, i) => { b.man = null; if (i) { told('splat', b, [b.x, b.y, b.z]); drop(list, b); } }); block(m.balls[0], true); told('moved', m.balls[0]); save(); },
    clear() { for (const m of men.splice(0)) block(m, false); for (const b of list.splice(0)) block(b, false); held = null; flying.length = 0; told('moved', null); save(); },
    // Rolling. body: { x, z, facing }, gap: how far in front of them its middle is. It comes round slowly, a big one slower.
    grab(b) { block(b, false); told('moved', b); }, release(b) { block(b, true); told('moved', b); save(); },
    push(b, body, gap, dt, me) {
      const at = Math.atan2(b.x - body.x, b.z - body.z), by = turn(body.facing - at), a = at + clamp(by, -1, 1) * Math.min(1, dt * STEER / (0.6 + b.r)); let x = body.x + Math.sin(a) * gap, z = body.z + Math.cos(a) * gap, dx = x - b.x, dz = z - b.z, far = Math.hypot(dx, dz);
      if (far < 1e-5) return true;
      if (!free(x, z, b.r, b, me)) {                                     // along the wall, when it comes at one at a slant
        const along = [[x, b.z, Math.abs(dx)], [b.x, z, Math.abs(dz)]].find(([X, Z, way]) => way > far * 0.35 && free(X, Z, b.r, b, me) && Math.hypot(X - body.x, Z - body.z) > gap - 0.1); if (!along) return false; [x, z, far] = along; dx = x - b.x; dz = z - b.z;
      } rolls(b, dx, dz); b.r = Math.min(BIG, b.r + far * GROWS); Object.assign(b, { x, z, y: lies(x, z, b.r) }); told('grown', b, far); return true;
    },
    // From a hand towards a point, in the arc that gets it there.
    toss(from, to) {
      const b = held, d = to.map((v, i) => v - from[i]), t = clamp(Math.hypot(...d) / SPEED, 0.12, 2.2); held = null; Object.assign(b, { x: from[0], y: from[1], z: from[2], v: [d[0] / t, d[1] / t + PULL * t / 2, d[2] / t], left: 6 }); flying.push(b); save();
    },
    step(dt) {
      for (const b of [...flying]) {
        const n = Math.max(1, Math.ceil(Math.hypot(...b.v) * dt / 0.12)), h = dt / n; let hit = null;
        for (let i = 0; i < n && !hit; i++) {
          b.v[1] -= PULL * h; b.x += b.v[0] * h; b.y += b.v[1] * h; b.z += b.v[2] * h; const { x, y, z } = b, r = b.r * 0.7;
          const who = world.people?.find(q => q.on && q.id !== 'you' && y > q.y - 0.1 && y < q.y + 1.75 && Math.hypot(x - q.x, z - q.z) < 0.24 + r); if (who) hit = who.id;
          else if (world.solids.some(o => x + r > o.x0 && x - r < o.x1 && z + r > o.z0 && z - r < o.z1 && y + r > o.y0 && y - r < o.y1) || y - r < (onSnow(x, z) ? snowTop(x, z) : world.surfaces.some(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y - r < s.y && y > s.y - 0.4) ? 99 : landY(x, z))) hit = 'thing';
        }
        rolls(b, b.v[0] * dt * 0.4, b.v[2] * dt * 0.4); if (hit || (b.left -= dt) < 0) { drop(flying, b); drop(list, b); told('splat', b, [b.x, b.y, b.z], hit); }
      }
    },
  };
  load(); return it;
}
