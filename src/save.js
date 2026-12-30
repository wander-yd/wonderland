// 記住你上次站在哪裏、看哪個方向。
// Remembers where you were, in this browser only.
import { outdoors } from './layout.js';
import { FAR } from './camera.js';
import { readData, write } from './kept.js';

const FIELDS = ['x', 'y', 'z', 'facing', 'yaw', 'pitch', 'zoom'];

// A saved spot is used only if you can still stand there, since the house may have changed.
export function usable(s, player) {
  if (!s || !FIELDS.every(k => Number.isFinite(s[k]))) return false;
  const [x0, z0, x1, z1] = outdoors.bounds;
  return s.x >= x0 && s.x <= x1 && s.z >= z0 && s.z <= z1 && s.zoom >= 0 && s.zoom <= FAR && Math.abs(s.pitch) <= 1.3 &&
    Math.abs(player.floorAt(s.x, s.z, s.y) - s.y) < 0.36 && !player.blocked(s.x, s.z, s.y);
}
export function load(player, store) { const s = readData('v1', store); return usable(s, player) ? s : null; }
export const save = (s, store) => write('v1', s, store);      // false when storage is switched off
