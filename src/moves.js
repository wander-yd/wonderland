// 走路、跑步、跳、蹲、趴的規則和速度。
// Jumping, crouching and lying face down: when each is possible, and how fast it goes. No drawing here, so the tests can use it.
// player.moves is what the figures read: crouch and prone run 0 to 1, air is true while the feet are off the floor, wind while the knees bend for a jump.
import { roofY, SIZE } from './layout.js';
import { hanging, BEAM } from './lumo/fly.js';

// 可以改：JUMP 是離地時往上的速度，越大跳越高（3.9 約 0.63 公尺，5 約 1 公尺）。FALL 是往下拉的力，越小越像在月球上。
// 跳得比現在高很多時，tests/moves.mjs 會說 jumped to …，那是測試的範圍，本來就想跳高的話要一起改。
export const JUMP = 3.9, FALL = 12, WIND = 0.08;                       // metres per second up, metres per second squared down, seconds the knees bend first: 0.63 m high
export const HOLD = 7.2;                                               // what pulls you down on the way up while you hold the key, instead of FALL: 1.05 m high
// 可以改：每秒走幾公尺。walk 走、run 跑、crouch 蹲着走、prone 趴着爬、stairs 上下樓梯。
export const SPEED = { walk: 2.3, run: 5, crouch: 1.1, crouchRun: 1.9, prone: 0.55, stairs: 1.05, stairsRun: 2.15 };
// 各種姿勢要多高的空間，用來決定會不會撞到頭。改小了，頭可能會穿進東西裏。
export const TALL = { stand: 1.7, crouch: 1.15, prone: 0.5 };
const HAIR = 0.06;                                                     // room for the hair over a head
const TAKES = { crouch: 0.28, prone: 0.6 }, LONG = [-0.75, -0.4, 0, 0.4, 0.7], THIN = 0.13;      // seconds; where a lying body needs room, behind and ahead of its middle

export function createMoves(p, world) {
  const m = { stance: 'stand', crouch: 0, low: 0, narrow: false, prone: 0, air: false, wind: 0, vy: 0, held: false, high: false };      // low: how much deeper than usual a crouch goes, 0 to 1, for hands that have to reach the ground; the knees part for the arms, unless narrow. held: the jump key is down. high: it has been since this jump began
  let asked = 0;
  m.tall = () => m.prone > 0.5 ? TALL.prone : m.stance === 'prone' ? TALL.crouch : TALL[m.stance];
  const room = tall => !p.solid(p.x, p.z, p.y, 0.35, tall);
  // Whether a body lies free here, on one level.
  m.lies = (x, z, y, facing) => LONG.every(d => { const a = x + Math.sin(facing) * d, b = z + Math.cos(facing) * d; return !p.solid(a, b, y, 0.12, TALL.prone, THIN) && Math.abs(p.floorAt(a, b, y) - y) < 0.06; });
  // The nearest way to lie down from here: the same spot turned a little, or a small shift.
  function lay() {
    for (const far of [0, 0.15, 0.3, 0.45, 0.6, 0.75]) for (let i = 0; i < 24; i++) {
      const f = p.facing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 12;
      for (const [s, c] of far ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[0, 0]]) {
        const x = p.x + (Math.sin(f) * c + Math.cos(f) * s) * far, z = p.z + (Math.cos(f) * c - Math.sin(f) * s) * far;
        let open = true; for (let k = Math.ceil(far / 0.02); open && k >= 0; k--) { const u = far ? Math.min(1, k * 0.02 / far) : 0, a = p.x + (x - p.x) * u, b = p.z + (z - p.z) * u; open = !p.solid(a, b, p.y, 0.35, TALL.crouch) && Math.abs(p.floorAt(a, b, p.y) - p.y) < 0.03; }      // all the way there: room to get up again, and no edge to fall over
        if (open && m.lies(x, z, p.floorAt(x, z, p.y), f)) return { x, z, facing: f };
      }
    }
    return null;
  }
  let to = null;                                                       // where the body shifts to while it goes down
  // Asks for a stance. The same one again stands up. Returns whether it happens.
  m.take = stance => {
    if (stance === m.stance) stance = 'stand';
    if (m.air || m.wind) return false;
    if (stance === 'prone') { to = lay(); if (!to) return false; p.vx = p.vz = 0; }
    if (stance === 'stand' && !room(TALL.stand) || stance === 'crouch' && !room(TALL.crouch)) return false;
    m.stance = stance; return true;
  };
  // From lying or crouching the jump key gets you up first.
  m.jump = () => {
    if (m.stance !== 'stand') return m.take('stand');
    if (m.air || m.wind || m.crouch > 0.5) { asked = m.air ? 0.12 : 0; return false; }      // pressed just before landing still counts
    m.wind = WIND; return true;
  };
  m.reset = () => { Object.assign(m, { stance: 'stand', crouch: 0, low: 0, prone: 0, air: false, wind: 0, vy: 0, high: false }); to = null; asked = 0; p.flight?.reset(); };
  const slide = (v, goal, by) => v < goal ? Math.min(goal, v + by) : Math.max(goal, v - by);
  m.ease = dt => {
    const low = m.stance !== 'stand' || m.prone > 0.35; m.crouch = slide(m.crouch, low ? 1 : 0, dt / TAKES.crouch);
    m.prone = slide(m.prone, m.stance === 'prone' && m.crouch > 0.6 ? 1 : 0, dt / TAKES.prone);
    if (to) {
      const k = 1 - Math.exp(-dt * 9), d = Math.atan2(Math.sin(to.facing - p.facing), Math.cos(to.facing - p.facing)), nx = p.x + (to.x - p.x) * k, nz = p.z + (to.z - p.z) * k; p.facing += d * k;
      if (!p.solid(nx, p.z, p.y, 0.35, TALL.crouch)) p.x = nx; if (!p.solid(p.x, nz, p.y, 0.35, TALL.crouch)) p.z = nz;      // one axis at a time, past corners
      if (m.stance !== 'prone') to = null; else if (m.prone === 1) { Object.assign(p, to); to = null; }
    }
    if ((asked -= dt) > 0 && !m.air) { asked = 0; m.jump(); }
  };
  // What pulls you down now. Letting go of the key ends the higher jump for good.
  m.pull = () => { if (!m.held || p.vy <= 0) m.high = false; return m.high ? HOLD : FALL; };
  // The highest the feet may be here, before the head touches a ceiling, a beam or a lamp.
  m.ceiling = () => {
    let top = p.x > 0 && p.x < SIZE.w && p.z > 0 && p.z < SIZE.d ? roofY(p.x) - 0.25 : Infinity;
    for (const b of world.solids) { const low = b.kind === 'slab' ? b.y0 - BEAM : b.y0; if (b.y0 >= p.y + TALL.stand - 0.05 && low < top && p.over(b, p.x, p.z)) top = low; }
    for (const b of hanging) if (b.y0 >= p.y + TALL.stand - 0.05 && b.y0 < top && p.over(b, p.x, p.z, 0)) top = b.y0;
    return top - TALL.stand - HAIR;
  };
  Object.defineProperty(m, 'busy', { get: () => !!to || m.stance === 'prone' && m.prone < 1 || m.stance !== 'prone' && m.prone > 0 });
  return m;
}
