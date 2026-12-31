// 鏡頭：跟在你後面，後面有牆就靠近；放大時朝滑鼠指的地方看。
// Third-person camera that comes closer when something is behind you, or sees through your eyes (zoom 0).
// Zooming goes towards the pointer: first the camera comes nearer, and once it is as near as it may be, the lens narrows like binoculars.
import { lift } from './land.js';
import { roofY, SIZE } from './layout.js';
import { clamp, turn, D } from './maths.js';

// PAD 是鏡頭和牆保持的距離，太小會看穿牆。EYE 是站着時眼睛高度的基準，公尺。
const PAD = 0.14;
export const EYE = 1.5;
// 可以改：NEAR 是鏡頭最近離你幾公尺，FAR 是最遠幾公尺，CLOSE 是到了最近之後還能再放大幾倍。
export const NEAR = 0.8, FAR = 16, CLOSE = 6;
// 可以改：FORE 是第一人稱時眼睛比頭的關節前面多少公尺，RISE 是高多少；只在不知道頭在哪裏時用（知道時看 src/inside.js 的 EYES）。
// NOD 是低頭時眼睛跟着往下移多少（1 是整個頭往下轉，會埋進衣領）。SEATED 是坐着躺着時，頭最多往左右轉幾弧度。
// NECK 是站着時頭可以轉多遠，身體才跟着轉。
// HEAD 是眼睛離別人頭部中心至少多少公尺，太小會看進對方的頭裏。
// LIFT 是躺着看自己的腳時，頭抬高多少公尺，太低會埋進衣服裏。
export const FORE = 0.09, RISE = 0.065, NOD = 0.5, SEATED = 2.1, LIFT = 0.14, HEAD = 0.29, NECK = 60 * D;
const ASIDE = 1, OVER = 0.3;                                        // how far the middle of the picture may leave your head: to the side, and up. Down it goes to the floor

// Which way your body faces while you stand and look through your own eyes: it stays as it is until you look further round than a neck goes, then it comes along, no more than it has to. Walking, it faces where you look.
export function heading(facing, look, walking, dt) { const off = turn(look - facing), by = walking ? off : off - clamp(off, -NECK, NECK); return facing + by * (1 - Math.exp(-dt * 8)); }
// The view when something else turns your body, from was to facing: it goes with it, and ends up looking ahead. While nothing turns you, you look where you like.
export function along(yaw, was, facing, dt) { const by = turn(facing - was); return Math.abs(by) < 1e-3 ? yaw : yaw + by + turn(facing + Math.PI - yaw - by) * (1 - Math.exp(-dt * 6)); }
// How far along from -> to (0..1) the way is clear. pad: how much room it needs to every side.
export function clearShare(world, a, b, blocks = world.camBlocks, pad = PAD) {
  let best = 1;
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  for (const o of blocks) {
    const lo = [o.x0 - pad, o.y0 - pad, o.z0 - pad], hi = [o.x1 + pad, o.y1 + pad, o.z1 + pad];
    let t0 = 0, t1 = best;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (a[i] < lo[i] || a[i] > hi[i]) t0 = 2; continue; }
      const p = (lo[i] - a[i]) / d[i], q = (hi[i] - a[i]) / d[i];
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 <= t1) best = t0;
  }
  const inHouse = a[0] > 0 && a[0] < SIZE.w && a[2] > 0 && a[2] < SIZE.d;
  if (inHouse) for (let i = 1; i <= 24; i++) {
    const t = best * i / 24;
    if (a[1] + d[1] * t > roofY(a[0] + d[0] * t) - 0.3) { best = best * (i - 1) / 24; break; }
  }
  else for (const t of world.trees) {                       // stay out of the branches
    if (Math.abs(t.x - a[0]) > 12 || Math.abs(t.z - a[2]) > 12) continue;
    const near = s => { const y = a[1] + d[1] * s; return y > 0.1 * t.h && Math.hypot(a[0] + d[0] * s - t.x, a[2] + d[2] * s - t.z) < 0.25 * t.h * Math.min(1, 1.12 - y / t.h / 1.1) + 0.25; };
    if (near(0)) continue;
    for (let i = 1; i <= 24; i++) if (near(best * i / 24)) { best = best * (i - 1) / 24; break; }
  }
  return best;
}

// 可以改：你坐在或躺在地上時，鏡頭最多跟着放低多少，0 是不放低，1 是貼到地面。
const DEEP = 0.65;
export function createCamera(cam, world) {
  // 可以改：zoom 是一開始鏡頭離你多遠，公尺；pitch 是一開始從多高往下看，弧度。你上次的視角會被記住，記住的優先。
  const c = { yaw: 0, pitch: 0.18, zoom: 3.4, dist: 3.4, y: 0, eye: EYE, tall: EYE, up: 1, aside: [0, 0], low: 0, steep: 0 };   // eye: how high it looks from now; tall: when you stand; up: over a seat, 1 for Wander. aside: how far from you the middle of the picture is. low: how much lower you are now, crouching or lying, as a share
  c.least = 0;                                                       // how close it may come, 0 for first person
  c.fov = cam.fov; c.close = 1; c.aim = [0, 0, 0]; c.turned = [0, 0];     // fov: of the lens when nothing is enlarged. close: how many times it enlarges. aim: how far the middle of the picture is from your head. turned: how far a narrow lens looks to the side and down, in radians
  c.skull = null;                                                     // where your head is, { side, fore, y, up, eyes } (src/inside.js)
  c.neck = null;                                                      // while you sit and look through your own eyes: which way your body faces. You can't look right round behind you then
  c.posed = false;                                                    // you hold a pose: then the middle of the picture goes down with your head, onto the floor too
  let lens = 1, eye = false, own = null, push = 0;                              // own: where the joint of the head is, from the middle of you: to the side, up and ahead. lens: how much it enlarges in this picture, on its way to `close`
  c.plain = () => { c.close = 1; c.aim = [0, 0, 0]; c.turned = [0, 0]; };
  c.taken = null;                                                     // whoever moves the lens instead, with { look, zoomBy } of their own (src/observe)
  c.heads = [];                                                       // the middle of everybody else's head: in a hug yours goes beside theirs, not into it
  const beyond = () => { if (c.neck === null || c.zoom) return 0; const off = turn(c.yaw + Math.PI - c.neck); return off - clamp(off, -SEATED, SEATED); };
  c.look = (dx, dy) => { if (c.taken) return c.taken.look(dx, dy); const over = beyond(); c.yaw -= dx / c.close; if (Math.abs(beyond()) > Math.abs(over)) c.yaw -= beyond() - over; c.pitch = Math.max(-Math.max(0.9, c.steep), Math.min(1.25, c.pitch + dy / c.close)); };
  // Where on the picture a point of the page is, from the middle to the edge -1 to 1. With the menu open the middle is higher up.
  function place(at) {
    if (!at) return [0, 0]; const v = cam.view?.enabled ? cam.view : { fullWidth: innerWidth, fullHeight: innerHeight, offsetX: 0, offsetY: 0 };
    return [(at[0] + v.offsetX) / v.fullWidth * 2 - 1, 1 - (at[1] + v.offsetY) / v.fullHeight * 2];
  }
  // d: how far, below 0 is closer; one notch of a wheel is 0.4. at: [x, y] on the page, which stays where it is on the picture.
  c.zoomBy = (d, at = null) => {
    if (c.taken) return c.taken.zoomBy(d, at);
    const [u, v] = place(at), high = Math.tan(c.fov * Math.PI / 360), wide = high * cam.aspect, near = c.least || NEAR, k = Math.exp(d * 0.3);
    const enlarge = to => {
      const was = c.close; c.close = clamp(to, 1, CLOSE); if (c.close < was) { const share = was > 1 ? (c.close - 1) / (was - 1) : 0; c.turned = c.turned.map(a => a * share); return; }
      c.turned[0] -= Math.atan(u * wide / was) - Math.atan(u * wide / c.close); c.turned[1] -= Math.atan(v * high / was) - Math.atan(v * high / c.close);
    };
    if (d > 0 && c.close > 1) return enlarge(c.close / k);
    if (!c.zoom) { if (d < 0) enlarge(c.close / k); return; }      // through your own eyes: only V and the eye button lead out again, or one would leave by accident
    const was = d < 0 ? Math.min(c.zoom, Math.max(near, c.dist)) : c.zoom; c.zoom = Math.max(near, Math.min(FAR, was * k));      // with a wall behind you, closer begins at where the camera really is
    if (d > 0) c.aim = c.aim.map(a => a / k / k);                      // going away, you are in the middle again
    else if (at && c.zoom < was) {
      const s = 1 - c.zoom / was, right = u * wide * c.dist * s, up = v * high * c.dist * s, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), sp = Math.sin(c.pitch), a = c.aim;
      a[0] += cy * right - sy * sp * up; a[1] += Math.cos(c.pitch) * up; a[2] += -sy * right - cy * sp * up;
      const far = Math.hypot(a[0], a[2]); if (far > ASIDE) { a[0] *= ASIDE / far; a[2] *= ASIDE / far; } a[1] = clamp(a[1], 0.05 - c.eye, OVER);
    }
    if (c.zoom === near && was * k < near) enlarge(c.close * near / (was * k));
  };
  // How far to your right an eye at `at` has to go, looking along sy, cy, to be clear of every head; below 0 is left.
  function aside(at, sy, cy) {
    let most = 0; for (const h of c.heads) {
      const x = at[0] - h[0], y = at[1] - h[1], z = at[2] - h[2], side = z * sy - x * cy, ahead = x * sy + z * cy, room = HEAD * HEAD - y * y - ahead * ahead; if (room <= side * side) continue;
      const by = Math.sqrt(room) * (side < 0 ? -1 : 1) - side; if (Math.abs(by) > Math.abs(most)) most = by;
    } return most;
  }
  // p: who is in the picture. It may say how high to look with an eye of its own.
  c.place = place;
  c.update = (dt, p) => {
    if (c.taken) return;
    // Whoever walks off looks ahead again, and so does the picture when it is about something else.
    if (eye !== (p.eye !== undefined)) { eye = !eye; c.plain(); }
    if (p.speed > 0.3 && !eye) { const k = Math.exp(-dt * 5); c.close = 1 + (c.close - 1) * k; if (c.close < 1.01) c.close = 1; for (const l of [c.aim, c.turned]) l.forEach((v, i) => { l[i] = Math.abs(v) < 1e-3 ? 0 : v * k; }); }
    lens += (c.close - lens) * (1 - Math.exp(-dt * 14)); if (Math.abs(lens - c.close) < 1e-3) lens = c.close;
    const fov = lens === 1 ? c.fov : Math.atan(Math.tan(c.fov * Math.PI / 360) / lens) * 360 / Math.PI; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const feet = p.y + (p.flight?.over ?? 0);                        // Lumo flies higher or lower than the camera takes for granted
    const off = Math.abs(feet - c.y), swims = p.flight && !p.flight.land && !p.flight.rest;
    const rate = c.dist < 0.75 ? 14 : swims ? 4.5 : p.moves?.air ? 2 + 12 * Math.min(1, off * off) : 14;      // from outside it lags behind a jump, so that you see how high it goes, and a little behind Lumo going up and down
    c.y = off > 1.5 ? feet : c.y + (feet - c.y) * (1 - Math.exp(-dt * rate));   // smooth the stairs
    { const m = p.moves, sunk = c.posed && c.skull ? 1 - (c.skull.y + 0.1 - feet) / c.eye : 0, want = Math.max(m ? 0.3 * m.crouch + 0.42 * m.prone : 0, sunk > 0.08 ? Math.min(DEEP, sunk) : 0); c.low += (want - c.low) * (1 - Math.exp(-dt * 10)); if (Math.abs(want - c.low) < 1e-4) c.low = want; }
    const side = p.eye === undefined ? c.aside : [0, 0], head = [p.x + side[0], c.y + (p.eye ?? c.eye * (1 - c.low)), p.z + side[1]], cp = Math.cos(c.pitch);
    const back = [Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp];
    let want = 0;
    if (c.zoom && c.aim.some(v => v)) { const share = clearShare(world, head, head.map((v, i) => v + c.aim[i])); c.aim.forEach((v, i) => { head[i] += v * share; }); }
    if (c.zoom) {
      const to = head.map((v, i) => v + back[i] * c.zoom);
      to[1] = Math.max(to[1], 0.15 + lift(to[0], to[2]));
      want = c.zoom * clearShare(world, head, to);
    }
    c.dist = want < c.dist ? want : c.dist + (want - c.dist) * (1 - Math.exp(-dt * 5));      // in at once, out slowly
    if (c.dist < 0.01) c.dist = 0;
    // Through your own eyes the lens is where your eyes are: the head's joint, wherever the body carries it, softened so that it doesn't nod with every step, and the eyes before it, which go round as you look round.
    if (!c.dist && !p.flight && p.facing !== undefined) {
      c.yaw -= beyond() * (1 - Math.exp(-dt * 8)); if (c.neck !== null) c.pitch = Math.min(c.pitch, 1.25 - 0.95 * Math.max(c.skull?.up ?? 0, clamp((Math.abs(turn(c.yaw + Math.PI - c.neck)) - 1) / (SEATED - 1))));      // over your shoulder you don't see down your own back, and lying down not into your own chest
      const s = Math.sin(p.facing), t = Math.cos(p.facing), h = c.skull, [rise, fore] = h?.eyes ?? [RISE, FORE], to = h ? [h.side, h.y - p.y, h.fore] : [0, head[1] - c.y - rise, 0];
      if (!own || !h) own = to; else own = own.map((v, i) => v + (to[i] - v) * (1 - Math.exp(-dt * (p.speed > 0.3 && i === 1 ? 4 : 9))));
      const low = c.pitch > 0 ? c.pitch * NOD : c.pitch, ahead = Math.cos(low) * fore + Math.sin(low) * rise, sy = -Math.sin(c.yaw), cy = -Math.cos(c.yaw);
      const at = [p.x + t * own[0] + s * own[2] + sy * ahead, c.y + own[1] + Math.cos(low) * rise - Math.sin(low) * fore + (h?.up ?? 0) * LIFT * clamp(1 + c.pitch / 1.2), p.z - s * own[0] + t * own[2] + cy * ahead], go = aside(at, sy, cy); push += (go - push) * (1 - Math.exp(-dt * 20)); at[0] -= cy * push; at[2] += sy * push; const share = clearShare(world, head, at); head.forEach((v, i) => { head[i] = v + (at[i] - v) * share; });
    } else { own = null; push = 0; }
    { const x = head[0] + back[0] * c.dist, z = head[2] + back[2] * c.dist; cam.position.set(x, Math.max(0.1 + lift(x, z), head[1] + back[1] * c.dist), z); }
    if (c.turned.some(v => v)) { const yaw = c.yaw + c.turned[0], pitch = clamp(c.pitch + c.turned[1], -1.5, 1.5), cp = Math.cos(pitch); back[0] = Math.sin(yaw) * cp; back[1] = Math.sin(pitch); back[2] = Math.cos(yaw) * cp; }
    cam.lookAt(cam.position.x - back[0], cam.position.y - back[1], cam.position.z - back[2]);
  };
  return c;
}
