// 一個人有多濕、身上有多少雪：泡水會濕，淋雪會積雪，進屋雪化成水，再慢慢乾；火邊乾得快。
// How wet somebody is, and how much snow lies on them. No house in here: src/weathered.js says where they are.
//
//   const soak = createSoak(fig, soaked)      fig: bones and at. soaked: the numbers of src/finish/soaked.js
//     Somebody built another way (Lumo) says how a height in the room is a height on their body: reach(y); and between which heights water makes them heavy: from, to.
//   soak.update(dt, { water, snow, warm, cold })
//     water: how high the water stands around them, in the room, or null. snow: how hard it snows on them, 1 is 大雪. warm: 0 to 1 by a fire. cold: out in the open, where snow stays
import * as THREE from 'three';
import { clamp } from '../maths.js';

// 可以改：DRY 是衣服多久乾（秒），FIRE 是在火邊快幾倍，GATHER 是大雪多久積滿，MELT 是進屋後雪多久化掉，DRIP 是化掉的雪讓人多濕（0 到 1）。
export const DRY = 150, FIRE = 5, GATHER = 45, MELT = 22, DRIP = 0.75, SOAK = 1.2;
const DOWN = ['hips', 'spine', 'chest', 'neck', 'head'], LEG = ['foot', 'lowerLeg', 'upperLeg'];

export function createSoak({ bones, at, group, reach = null, from = at.hips.y, to = at.head.y }, soaked) {
  const n = soaked.value, p = new THREE.Vector3(), s = { wet: 0, line: 0, top: 0, snow: 0, update, heavy: 0 }, scale = new THREE.Vector3(), chain = DOWN.filter(b => bones[b]);
  const high = b => p.setFromMatrixPosition(bones[b].matrixWorld).y;
  // The height on the standing body that the water reaches now: along the leg while the hips are dry, then up the back.
  function legs(y) {
    let far = -1; const go = list => { for (let i = 0; i < list.length; i++) { const h = high(list[i]); if (y < h) { if (!i) return; const l = high(list[i - 1]), a = at[list[i - 1]].y; far = Math.max(far, a + (at[list[i]].y - a) * clamp((y - l) / Math.max(h - l, 0.02))); return; } far = Math.max(far, at[list[i]].y); } };
    if (y > high('hips')) go(chain); else for (const side of 'LR') if (bones['foot' + side]) { far = Math.max(far, Math.min(at['lowerLeg' + side].y, y - group.position.y)); go(LEG.map(b => b + side)); }
    return far;
  }
  function update(dt, { water = null, snow = 0, warm = 0, cold = false } = {}) {
    const dry = dt / DRY * (1 + (FIRE - 1) * warm) * (cold ? 0.4 : 1);
    if (water != null) { const to = (reach ?? legs)(water); if (to > 0) { s.line = s.wet > 0.05 ? Math.max(s.line, Math.min(to, s.line + dt * 0.6)) : to; s.wet = Math.min(1, s.wet + dt / SOAK); s.snow = Math.max(0, s.snow - dt / 6); } }
    else s.wet = Math.max(0, s.wet - dry);
    if (cold) s.snow = Math.min(1, s.snow + dt * snow / GATHER);
    else if (s.snow) { const gone = Math.min(s.snow, dt / MELT * (1 + 2 * warm)); s.snow -= gone; s.top = Math.min(1, s.top + gone * DRIP); }
    if (cold || !s.snow) s.top = Math.max(0, s.top - dry);
    n.set(s.wet, s.line, s.top, s.snow); s.heavy = Math.max(s.top, s.wet * clamp((s.line - from) / Math.max(to - from, 0.1)));
  }
  return s;
}
