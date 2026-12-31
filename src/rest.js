// 坐下、躺下和起身。
// Sitting and lying down. Decides when a seat is close enough, and moves you
// and your eyes there and back. No drawing here, so the tests can use it.
import { FLOOR_Y, seats } from './layout.js';
import { clearShare, EYE } from './camera.js';
import { onPad, lieOn, rollOn, middle } from './roll.js';
import { turn, glide } from './maths.js';

// 可以改：REACH 是離座位幾公尺內可以坐下或躺下。UP 是坐下後，眼睛比座位高多少。
const REACH = { sit: 1.15, lie: 1.7, lounge: 1.75 }, UP = { sit: 0.74, lie: 0.42 };

// How high the eyes are over the seat. Half lying (lounge), the further back the lower.
const upOf = s => s.pose === 'lounge' ? 0.14 + 0.6 * Math.cos(s.lean * Math.PI / 180) : UP[s.pose];
export const eyeOf = s => [s.at[0], FLOOR_Y[s.f] + s.h + upOf(s), s.at[1]];
// The middle of the body, for looking at yourself from outside: how far from the seat, and how high.
const middleOf = s => s.pose === 'lie' ? { aside: [Math.sin(s.facing) * 0.7, Math.cos(s.facing) * 0.7], up: 0.25 } : s.pose === 'lounge' ? { aside: [Math.sin(s.facing) * 0.2, Math.cos(s.facing) * 0.2], up: 0.3 } : { aside: [Math.sin(s.facing) * 0.15, Math.cos(s.facing) * 0.15], up: 0.48 };

// Where to look from so that the whole of you shows: from the front and a little to the side,
// with no wall in the way, no furniture between, and the camera not inside a shelf.
export function outsideOf(world, s, zoom, yaw) {
  const { aside, up } = middleOf(s), y = FLOOR_Y[s.f] + s.h, mid = [s.at[0] + aside[0], y + up, s.at[1] + aside[1]], f = [Math.sin(s.facing), Math.cos(s.facing)];
  const body = s.pose === 'lie' ? [[s.at[0], y + 0.3, s.at[1]], mid, [s.at[0] + f[0] * 1.5, y + 0.25, s.at[1] + f[1] * 1.5]] : [[s.at[0], y + upOf(s), s.at[1]], mid, [s.at[0] + f[0] * 0.5, y + 0.1, s.at[1] + f[1] * 0.5]];
  const inside = (b, p, pad) => p[0] > b.x0 - pad && p[0] < b.x1 + pad && p[1] > b.y0 - pad && p[1] < b.y1 + pad && p[2] > b.z0 - pad && p[2] < b.z1 + pad;
  const things = world.blocks.filter(b => ['item', 'rail', 'banister'].includes(b.kind) && !body.some(p => inside(b, p, 0.15)));
  let best = null, most = -Infinity;
  for (let i = -11; i <= 12; i++) for (const pitch of [0.15, 0.3, 0.45, 0.65, 0.9]) {
    const a = s.facing + i * Math.PI / 12, dir = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)], at = d => mid.map((v, k) => v + dir[k] * d);
    const far = zoom * clearShare(world, mid, at(zoom)), eye = at(far);
    const hidden = body.filter(p => clearShare(world, p, eye, things) < 1).length, buried = things.some(b => inside(b, eye, 0.2));
    const good = Math.min(far, 3) * 1.2 - hidden * 1.2 - (buried ? 4 : 0) - Math.abs(Math.abs(i * 15) - 40) / 70 - Math.abs(pitch - 0.3) * 1.2 - Math.abs(turn(a - yaw)) * 0.15;
    if (good > most) { most = good; best = { yaw: a, pitch, far, hidden, buried }; }
  }
  return best;
}

// How far a bed is from you: from the nearest part of whoever would lie there, not from the pillow, or the chair at a desk next to it would always win.
const besideBed = ({ at: [x, z], facing }, p) => { const sin = Math.sin(facing), cos = Math.cos(facing), along = Math.max(0, Math.min(1.4, (p.x - x) * sin + (p.z - z) * cos)); return Math.hypot(x + sin * along - p.x, z + cos * along - p.z); };

// Every seat you could take from here, never one behind a wall: [{ s, far }].
export function seatsBy(world, p) {
  const out = [];
  for (const s of seats) {
    if (s.taken || s.flat || s.shut || Math.abs(p.y - FLOOR_Y[s.f]) > 0.3) continue;      // somebody sits there, only the others lie there, or its lid is down
    if (s.pad) { if (onPad(s, p)) out.push({ s, far: 0.6 }); continue; }        // anywhere on it, unless a real seat is right here
    const far = Math.hypot(s.at[0] - p.x, s.at[1] - p.z); if (far <= (s.reach ?? REACH[s.pose]) && clearShare(world, [p.x, p.y + EYE, p.z], eyeOf(s)) === 1) out.push({ s, far: s.pose === 'lie' ? besideBed(s, p) : far });
  }
  return out;
}
// The closest of them.
export function seatNear(world, p) { let best = null; for (const o of seatsBy(world, p)) if (!best || o.far < best.far) best = o; return best?.s ?? null; }

export function createRest(world, player, camera, seconds = 0.9) {
  const can = () => !r.seat && !player.moves?.air && !player.moves?.prone && !(player.flight?.lift > 1.7);
  // share: 0 standing, 1 settled. near: the closest seat, seats(): all you could take from here.
  const r = { seat: null, from: null, share: 0, get near() { return can() ? seatNear(world, player) : null; }, seats: () => can() ? seatsBy(world, player) : [] };
  // lasts(rest): how many seconds whoever you are takes to sit down or get up here, 0 if it is up to us.
  r.lasts = null;
  // Up from a chair the way you sat: to the place in front of it if that is free, else back to where you came from.
  const ahead = s => { for (const far of [0.42, 0.5, 0.6, 0.7, 0.8]) for (const side of [0, 0.35, -0.35]) { const a = s.facing + side, x = s.at[0] + Math.sin(a) * far, z = s.at[1] + Math.cos(a) * far, y = player.floorAt(x, z, FLOOR_Y[s.f] + 0.05); if (Math.abs(y - FLOOR_Y[s.f]) < 0.1 && !player.blocked(x, z, y)) return { x, y, z, facing: s.facing }; } return null; };
  // Where there is only the sky to look at, you see it through your own eyes. lent: how far away the camera was, to give back; null once you have changed it yourself.
  let lent = null, level = null; const eyes = s => { level = null; if (!s.sky) return; level = camera.pitch; if (camera.zoom) { lent = camera.zoom; camera.zoom = 0; } }, back = () => { if (lent && !camera.zoom) camera.zoom = lent; if (level !== null) camera.pitch = level; lent = level = null; };
  let turnBy = [0, 0], turned = 1, out = true, up = false, free = false, next = null;
  // Turn the view: to all of you from outside, or to what the seat looks at through your own eyes.
  const aim = () => {
    const s = r.seat, eye = eyeOf(s), [dx, dy, dz] = (s.above?.() ?? s.look).map((v, i) => v - eye[i]); out = camera.zoom > 0; turned = 0;
    const to = out ? outsideOf(world, s, Math.max(camera.zoom, 2.6), camera.yaw) : { yaw: Math.atan2(dx, dz) + Math.PI, pitch: -Math.atan2(dy, Math.hypot(dx, dz)) };
    turnBy = [turn(to.yaw - camera.yaw), to.pitch - camera.pitch];
  };

  r.sit = (s = r.near) => {
    if (r.seat || !s || player.moves?.air || player.moves?.prone) return false;
    player.moves?.reset();
    r.from = { x: player.x, y: player.y, z: player.z, facing: player.facing }; r.seat = s.pad && s.roll === undefined ? lieOn(s, player) : s;      // roll: the place on it was chosen already
    up = free = false; camera.steep = s.above ? 1.3 : 0; eyes(s); aim();
    player.vx = player.vz = player.vy = player.speed = 0;
    return true;
  };
  r.stand = () => {
    if (!r.seat || up) return false;
    up = true; camera.steep = 0; if (r.share === 1 && seconds > 0.1 && r.lasts?.(r)) Object.assign(r.from, ahead(r.seat) ?? { facing: r.seat.facing });
    return true;
  };
  // Out of this seat and into another one in one go: from the edge of a bed into it.
  r.then = s => { if (r.stand()) next = s; return !!next; };
  // You become somebody who sits or lies here already: s and from as in sit(), share how far down they are, rising whether they are getting up.
  r.take = (s, from, share = 1, rising = false) => {
    player.moves?.reset(); r.from = { ...from }; r.seat = s; r.share = share; up = rising; free = false; next = null; camera.steep = s.above && !rising ? 1.3 : 0; if (!rising) eyes(s); aim(); camera.yaw += turnBy[0]; camera.pitch += turnBy[1]; turned = 1;
    player.y = from.y; player.vx = player.vz = player.vy = player.speed = 0; r.update(0, false);
  };
  // At once, for when you are put somewhere else.
  r.leave = () => { camera.steep = 0; back(); next = null; if (r.seat) Object.assign(player, r.from); r.seat = null; r.share = 0; if (player.flight) player.flight.rest = 0; camera.eye = camera.tall; camera.aside = [0, 0]; };
  // The spot to remember: where you stood, not the seat itself.
  r.spot = () => r.seat ? { ...r.from, zoom: camera.zoom || lent || 0 } : { x: player.x, y: player.y, z: player.z, facing: player.facing, zoom: camera.zoom };

  Object.defineProperty(r, 'up', { get: () => up });                  // on the way back to standing

  // moving: whether you are pushing to walk, go: where to. Returns true while seated.
  r.update = (dt, moving, go = { x: 0, z: 0 }) => {
    if (!r.seat) return false;
    if (!moving) free = true;                                        // the push that brought you here does not count
    else if (free && r.share === 1 && !r.seat.pad) r.stand();
    if (r.seat.pad) {                                                // here a push rolls you over instead of getting you up
      const s = r.seat; if (up) s.roll = turn(s.roll) * Math.exp(-dt * 9); else if (r.share === 1 && (rollOn(s, free ? go : { x: 0, z: 0 }, dt, seats) || s.rolling)) { const [x, z] = middle(s); Object.assign(r.from, { x, z, facing: s.facing }); }
    }
    const long = seconds > 0.1 && r.lasts?.(r) || 0; r.share = Math.min(1, Math.max(0, r.share + (long ? (up ? -dt : dt) / long : (up ? -1.6 : 1) * dt / seconds)));
    if (player.flight) player.flight.rest = r.share;
    const k = glide(r.share), s = r.seat, mix = (a, b) => a + (b - a) * k;
    player.x = mix(r.from.x, s.at[0]); player.z = mix(r.from.z, s.at[1]);
    player.facing = r.from.facing + turn(s.facing - r.from.facing) * k;
    if (!up && camera.zoom > 0 !== out) aim();                       // the view was switched in the seat
    const was = glide(turned), m = middleOf(s), away = camera.zoom ? k : 0; turned = Math.min(1, turned + dt / seconds);
    if (!up) { camera.yaw += turnBy[0] * (glide(turned) - was); camera.pitch += turnBy[1] * (glide(turned) - was); }
    camera.eye = mix(camera.tall, s.h + (camera.zoom ? m.up : upOf(s)) * camera.up); camera.aside = m.aside.map(v => v * away);
    if (camera.zoom) lent = null; if (up && level !== null) camera.pitch += (level - camera.pitch) * (1 - Math.exp(-dt * 5));      // out of the sky before you stand
    if (up && r.share === 0) { back(); r.seat = null; camera.eye = camera.tall; camera.aside = [0, 0]; const s = next; next = null; return !!s && !s.taken && r.sit(s); }
    return true;
  };
  return r;
}
