// Sitting and lying down. Decides when a seat is close enough, and moves you
// and your eyes there and back. No drawing here, so the tests can use it.
import { FLOOR_Y, seats } from './layout.js';
import { clearShare, EYE } from './camera.js';

const REACH = { sit: 1.15, lie: 1.7 }, UP = { sit: 0.74, lie: 0.42 };
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

export const eyeOf = s => [s.at[0], FLOOR_Y[s.f] + s.h + UP[s.pose], s.at[1]];
// The closest seat you could take from here, never one behind a wall.
export function seatNear(world, p) {
  let best = null, far = Infinity;
  for (const s of seats) {
    const d = Math.hypot(s.at[0] - p.x, s.at[1] - p.z);
    if (Math.abs(p.y - FLOOR_Y[s.f]) > 0.3 || d > REACH[s.pose] || d >= far) continue;
    if (clearShare(world, [p.x, p.y + EYE, p.z], eyeOf(s)) < 1) continue;
    best = s; far = d;
  }
  return best;
}

export function createRest(world, player, camera, seconds = 0.9) {
  const r = { seat: null, near: null, from: null, share: 0 };        // share: 0 standing, 1 settled
  let zoom = 0, turnBy = [0, 0], up = false, free = false;

  r.sit = (s = r.near) => {
    if (r.seat || !s) return false;
    const eye = eyeOf(s), [dx, dy, dz] = s.look.map((v, i) => v - eye[i]);
    r.from = { x: player.x, y: player.y, z: player.z, facing: player.facing }; r.seat = s; r.near = null;
    zoom = camera.zoom; up = free = false;
    turnBy = [turn(Math.atan2(dx, dz) + Math.PI - camera.yaw), -Math.atan2(dy, Math.hypot(dx, dz)) - camera.pitch];
    player.vx = player.vz = player.vy = player.speed = 0;
    return true;
  };
  r.stand = () => {
    if (!r.seat || up) return false;
    up = true; if (!camera.zoom) camera.zoom = zoom;
    return true;
  };
  // At once, for when you are put somewhere else.
  r.leave = () => { if (r.seat) { if (!camera.zoom) camera.zoom = zoom; Object.assign(player, r.from); } r.seat = null; r.share = 0; camera.eye = EYE; };
  // The spot to remember: where you stood, not the seat itself.
  r.spot = () => r.seat ? { ...r.from, zoom: camera.zoom || zoom } : { x: player.x, y: player.y, z: player.z, facing: player.facing, zoom: camera.zoom };

  // moving: whether you are pushing to walk. Returns true while seated.
  r.update = (dt, moving) => {
    if (!r.seat) { r.near = seatNear(world, player); return false; }
    if (!moving) free = true;                                        // the push that brought you here does not count
    else if (free && r.share === 1) r.stand();
    const smooth = t => t * t * (3 - 2 * t), was = smooth(r.share);
    r.share = Math.min(1, Math.max(0, r.share + (up ? -1.6 : 1) * dt / seconds));
    const k = smooth(r.share), s = r.seat, mix = (a, b) => a + (b - a) * k;
    player.x = mix(r.from.x, s.at[0]); player.z = mix(r.from.z, s.at[1]);
    player.facing = r.from.facing + turn(s.facing - r.from.facing) * k;
    camera.eye = mix(EYE, s.h + UP[s.pose]);
    if (!up) {
      camera.yaw += turnBy[0] * (k - was); camera.pitch += turnBy[1] * (k - was);
      if (was < 1) camera.zoom = zoom * (1 - k);
    } else if (r.share === 0) { r.seat = null; camera.eye = EYE; return false; }
    return true;
  };
  return r;
}
