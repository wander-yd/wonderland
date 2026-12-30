// 每隔兩秒記住你站在哪裏，下次從那裏開始。
// Puts you back where you were, and keeps remembering where you are. What is a spot you can still use is in save.js.
import { load, save } from './save.js';

// away(): you only look on from somewhere else. map: the floor plan, which is hidden or not together with it. still: a test places the walker itself.
export function createSpot({ player, camera, rest, map, still, away = () => false }) {
  const saved = still ? null : load(player); let kept = '';
  if (saved) {
    for (const k of ['x', 'y', 'z', 'facing']) player[k] = saved[k];
    Object.assign(camera, { yaw: saved.yaw, pitch: saved.pitch, zoom: saved.zoom, dist: saved.zoom, y: saved.y });
    if (saved.map === false) map.hidden = true;
  }
  function keep() {
    const r = v => Math.round(v * 1000) / 1000, at = rest.spot(), s = { x: r(at.x), y: r(at.y), z: r(at.z), facing: r(at.facing), yaw: r(camera.yaw), pitch: r(camera.pitch), zoom: r(at.zoom), map: !map.hidden }, text = JSON.stringify(s);
    if (still || away() || text === kept || !rest.seat && player.blocked(player.x, player.z, player.y)) return; kept = text;      // not over a table, where nobody could stand when you come back
    save(s);
  }
  setInterval(keep, 2000); addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
}
