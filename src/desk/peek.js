// 手機上的角色怎麼出現：平常從螢幕旁邊探頭，點一下就從底部露出上半身，過一會兒自己回去。
// How a character is on a phone: they look round the edge of the screen, come up from the bottom when they are touched, and go back by themselves.
// Nothing is drawn here, as in mind.js, whose place this takes for src/desk/pet.js. Places are in pixels of the screen, y grows downwards; `scale` is how many of them a metre is.
//
//   const mind = createPeek(); mind.screen({ left, right, floor, bottom, scale, at }); mind.step(dt)      at: a place on the side they begin at
//   mind.click(), mind.hold(px, py), mind.drop()      what the finger does: out and back again, or along the edge and over to the other side
//   mind.corner(w, h), mind.tilt                      where the left upper corner of the picture goes, and how far they lean, in degrees
import { clamp } from '../maths.js';

// 可以改：LEAN 是探頭時歪多少度。SHOWN 是身體中間離螢幕邊多遠（公尺），負數是在螢幕外面。HIGH 是一開始在螢幕多高，0 是頂，1 是底。
export const LEAN = 24, SHOWN = -0.04, HIGH = 0.55;
// 可以改：出來以後站多久才回去（秒）。
export const STAYS = 14;
// 可以改：出來時從多高的地方開始看得到（公尺），0.86 大約是腰下面一點。
const WAIST = 0.86;
// 可以改：偶爾做的小動作和隔多久做一次（秒）。只放手不會伸出畫面的。
const SMALL = { peek: ['look', 'sway', 'nod'], out: ['look', 'hair', 'think', 'sway'] }, EVERY = [15, 45];
// 可以改：隔多久畫一張，毫秒。越大越省電，也越不順。
const WAIT = { moving: 30, out: 60, peek: 160 };
// PIVOT: what they lean about, metres above the soles. LONG: seconds that each way takes.
export const PIVOT = 1.1;
const LONG = { duck: 0.22, rise: 0.45, sink: 0.35, back: 0.4 }, THEN = { duck: 'rise', rise: 'out', sink: 'back', back: 'peek' };

export function createPeek({ random = Math.random, base = 0, tall = 1.8 } = {}) {
  let area = { left: 0, right: 1000, floor: 2000, bottom: 2100, scale: 700 }, placed = false, t = 0, lively = 0, next = 6, grip = null, dragged = 0, side = 1, y = 0;
  const go = what => { mind.state = what; t = 0; }, soon = () => EVERY[0] + (EVERY[1] - EVERY[0]) * random();
  // The shoulders stay between the top and the bottom of the screen.
  const keep = v => clamp(v, area.floor * 0.12 + 0.6 * area.scale, area.floor - 0.35 * area.scale), out = () => ['duck', 'rise', 'out'].includes(mind.state);
  const mind = {
    state: 'peek', doing: 'stand', speed: 0, air: false, facing: 0, act: null, others: [],
    get x() { return side > 0 ? area.right : area.left; },
    get wait() { return LONG[mind.state] || grip || lively > 0 ? WAIT.moving : WAIT[mind.state]; },
    get tilt() { return ['peek', 'duck', 'back'].includes(mind.state) ? side * LEAN : 0; },
    // 0: all of them that is to be seen is on the screen, 1: nothing is.
    get gone() { const k = t / (LONG[mind.state] ?? 1); return { duck: k * k, rise: (1 - k) ** 2, sink: k * k, back: (1 - k) ** 2 }[mind.state] ?? 0; },
    screen(now) { area = { bottom: now.floor, ...now }; if (!placed) { placed = true; if (now.at != null) side = now.at > (now.left + now.right) / 2 ? 1 : -1; y = area.floor * HIGH; } y = keep(y); },
    click() { if (LONG[mind.state] || grip) return; if (out()) return go('sink'); go('duck'); },
    // Along the edge, and to the other edge when the finger is past the middle.
    hold(px, py) { if (out() || mind.state === 'sink') { grip = null; if (mind.state === 'out') go('sink'); return; } grip ??= [px, py - y]; y = keep(py - grip[1]); dragged = px; const to = dragged > (area.left + area.right) / 2 ? 1 : -1; if (to !== side) { side = to; go('back'); } },
    drop() { grip = null; lively = 0.6; },
    step(dt) {
      t += dt; lively -= dt; const long = LONG[mind.state];
      if (long && t >= long) { go(THEN[mind.state]); if (mind.state === 'out') { mind.act = 'wave'; lively = 3.4; next = soon(); } }
      if (mind.state === 'out' && t > STAYS) go('sink');
      if (!long && (next -= dt) < 0) { next = soon(); if (!mind.act && !grip) { const list = SMALL[mind.state]; mind.act = list?.[Math.floor(random() * list.length)] ?? null; lively = 8; } }
      const face = mind.tilt ? -side * 0.35 : -side * 0.12; mind.facing += (face - mind.facing) * (1 - Math.exp(-dt * 7));
    },
    corner(w, h) {
      const s = area.scale;
      if (mind.tilt) { const inside = SHOWN - mind.gone * 0.5; return [Math.round((side > 0 ? area.right - inside * s : area.left + inside * s) - w / 2), Math.round(y + (PIVOT - base) * s - h)]; }
      const half = 0.42 * s, x = side > 0 ? area.right - half : area.left + half; return [Math.round(x - w / 2), Math.round(area.bottom + (WAIST - base) * s - h + mind.gone * (tall - WAIST) * s)];
    },
  };
  return mind;
}
