// 桌面上的角色自己做什麼：站、走、坐、打瞌睡，被點、被拎起來、放下來。
// What a character on the desktop does. Nothing is drawn here and no window is touched, so a test can let hours go by.
// Places are in pixels of the screen, y grows downwards; `scale` is how many of them a metre is. x is the middle of the figure, y the soles of the feet.
//
//   const mind = createMind(); mind.screen({ left, right, floor, scale }); mind.step(dt)
//   mind.click(), mind.hold(px, py), mind.drop()      what the mouse does
//   mind.others = [x, …]                            who else is on the desktop: they keep a little apart
//   mind.x, y, facing, speed, air, doing, act         where they are and how; act is a gesture of src/life/acts.js to begin now, given once
//   mind.wait                                         milliseconds until the next picture is worth drawing
import { clamp } from '../maths.js';

// 可以改：PACE 是走路每秒幾公尺。STAY 是每件事做多久，[最少, 最多] 秒。
export const PACE = 0.75, STAY = { stand: [8, 22], sit: [40, 140], doze: [90, 300] };
// 可以改：站着時偶爾做的小動作，數字越大越常做。
const SMALL = [['look', 3], ['stretch', 2], ['yawn', 2], ['sway', 2], ['think', 1], ['hair', 1]];
// 可以改：隔多久畫一張，毫秒。moving 是走動和做動作時，still 是站着坐着，doze 是睡着時。越大越省電，也越不順。
export const WAIT = { moving: 30, still: 100, doze: 250 };
// 可以改：桌面上有兩位時，站着坐着至少隔開多少公尺。
const APART = 0.9;
const FALL = 9.8, HALF = 0.45;      // HALF: room kept to the edge of the screen, in metres

export function createMind({ random = Math.random } = {}) {
  let area = { left: 0, right: 1000, floor: 700, scale: 180 }, left = 0, to = null, vy = 0, grip = null, lively = 0, placed = false;
  const between = ([a, b]) => a + (b - a) * random(), chance = list => { let k = random() * list.reduce((s, [, w]) => s + w, 0); return list.find(([, w]) => (k -= w) < 0)?.[0] ?? list[0][0]; };
  const edge = v => { const room = Math.min(HALF * area.scale, (area.right - area.left) / 2); return clamp(v, area.left + room, area.right - room); };
  const begin = what => { mind.doing = what; left = between(STAY[what] ?? [1, 1]); lively = 1.2; };
  const close = x => mind.others.some(o => Math.abs(o - x) < APART * area.scale);
  const next = () => {
    if (close(mind.x) && mind.doing !== 'doze') return stroll();
    if (mind.doing === 'sit' && random() < 0.4) return begin('doze');
    if (mind.doing === 'doze') return begin('sit');
    const k = random(); if (mind.doing === 'stand' && k < 0.25) { begin('stand'); mind.act = chance(SMALL); lively = 8; return; }
    if (mind.doing === 'stand' && k < 0.5) return begin('sit');
    if (mind.doing !== 'stand') return begin('stand');
    stroll();
  };
  const stroll = () => {
    for (let i = 0; i < 8; i++) { to = edge(area.left + random() * (area.right - area.left)); if (!close(to) && Math.abs(to - mind.x) >= area.scale * 0.5) return begin('walk'); }
    to = null; begin('stand');
  };
  const mind = {
    x: 0, y: 0, facing: 0, speed: 0, air: false, doing: 'stand', act: null, others: [],
    get wait() { return mind.doing === 'walk' || mind.air || lively > 0 ? WAIT.moving : mind.doing === 'doze' ? WAIT.doze : WAIT.still; },
    // The part of the screen above the taskbar. It changes when the taskbar moves, or when they are carried to another screen.
    screen(now) { area = { ...now }; if (!placed) { placed = true; mind.x = edge(area.at ?? area.right - 1.2 * area.scale); mind.y = area.floor; begin('stand'); } else if (!mind.air) { mind.x = edge(mind.x); mind.y = area.floor; if (to !== null) to = edge(to); } },
    // They get up for it, and look at you.
    click() { if (mind.air) return; begin('stand'); to = null; mind.act = 'wave'; lively = 3.4; left = Math.max(left, 6); },
    hold(px, py) { grip ??= [mind.x - px, mind.y - py]; mind.doing = 'carried'; mind.air = true; to = null; vy = 0; mind.speed = 0; mind.x = px + grip[0]; mind.y = py + grip[1]; },
    drop() { if (!grip) return; grip = null; mind.doing = 'fall'; vy = 0; },
    step(dt) {
      lively -= dt; let face = 0; mind.speed = 0;
      if (mind.doing === 'fall') { vy += FALL * area.scale * dt; mind.y += vy * dt; mind.x = edge(mind.x); if (mind.y >= area.floor || vy <= 0) { mind.y = area.floor; mind.air = false; begin('stand'); } }
      else if (mind.doing === 'walk') {
        const way = Math.sign(to - mind.x), step = PACE * area.scale * dt; face = way * Math.PI / 2;
        if (Math.abs(to - mind.x) <= step) { mind.x = to; to = null; begin('stand'); } else if (Math.abs(face - mind.facing) < 0.6) { mind.x += way * step; mind.speed = PACE * way; }      // turns first, then goes
      } else if (mind.doing !== 'carried' && (left -= dt) < 0) next();
      mind.facing += (face - mind.facing) * (1 - Math.exp(-dt * 7));
    },
  };
  return mind;
}
