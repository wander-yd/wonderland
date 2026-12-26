// 記住你上次站在哪裏、看哪個方向。
// Remembers where you were, in this browser only.
import { outdoors } from './layout.js';

const KEY = 'wonderland:v1', FIELDS = ['x', 'y', 'z', 'facing', 'yaw', 'pitch', 'zoom'];

// A saved spot is used only if you can still stand there, since the house may have changed.
export function usable(s, player) {
  if (!s || !FIELDS.every(k => Number.isFinite(s[k]))) return false;
  const [x0, z0, x1, z1] = outdoors.bounds;
  return s.x >= x0 && s.x <= x1 && s.z >= z0 && s.z <= z1 && s.zoom >= 0 && s.zoom <= 8 && Math.abs(s.pitch) <= 1.3 &&
    Math.abs(player.floorAt(s.x, s.z, s.y) - s.y) < 0.36 && !player.blocked(s.x, s.z, s.y);
}
export function load(player, store = globalThis.localStorage) {
  try { const s = JSON.parse(store.getItem(KEY)); return usable(s, player) ? s : null; } catch { return null; }
}
export function save(s, store = globalThis.localStorage) {
  try { store.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }   // storage can be switched off
}
