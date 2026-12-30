// 鏡頭：跟在你後面，後面有牆就靠近；放大時朝滑鼠指的地方看。
// Third-person camera that comes closer when something is behind you, or sees through your eyes (zoom 0).
// Zooming goes towards the pointer: first the camera comes nearer, and once it is as near as it may be, the lens narrows like binoculars.
import { lift } from './land.js';
import { roofY, SIZE } from './layout.js';
import { clamp } from './maths.js';

// PAD 是鏡頭和牆保持的距離，太小會看穿牆。EYE 是站着時眼睛高度的基準，公尺。
const PAD = 0.14;
export const EYE = 1.5;
// 可以改：NEAR 是鏡頭最近離你幾公尺，FAR 是最遠幾公尺，CLOSE 是到了最近之後還能再放大幾倍。
export const NEAR = 0.8, FAR = 16, CLOSE = 6;
// 可以改：FORE 是第一人稱時眼睛比脖子前面多少公尺；太小會看到自己的衣領或耳機。
// LYING 是躺着時眼睛再高多少公尺，太低會埋進衣服裏。
export const FORE = 0.12, LYING = 0.16;
const ASIDE = 1, OVER = 0.3;                                        // how far the middle of the picture may leave your head: to the side, and up. Down it goes to the floor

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
  c.skull = null;                                                     // where your head is, { fore, y, up } (src/inside.js)
  c.posed = false;                                                    // you hold a pose: then the middle of the picture goes down with your head, onto the floor too
  let lens = 1, eye = false, own = [FORE, 0];                                         // lens: how much it enlarges in this picture, on its way to `close`
  c.plain = () => { c.close = 1; c.aim = [0, 0, 0]; c.turned = [0, 0]; };
  c.taken = null;                                                     // whoever moves the lens instead, with { look, zoomBy } of their own (src/observe)
  c.look = (dx, dy) => { if (c.taken) return c.taken.look(dx, dy); c.yaw -= dx / c.close; c.pitch = Math.max(-Math.max(0.9, c.steep), Math.min(1.25, c.pitch + dy / c.close)); };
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
    if (!c.zoom) { if (d > 0) c.zoom = Math.max(near, NEAR); else enlarge(c.close / k); return; }      // through your own eyes
    const was = d < 0 ? Math.min(c.zoom, Math.max(near, c.dist)) : c.zoom; c.zoom = Math.max(near, Math.min(FAR, was * k));      // with a wall behind you, closer begins at where the camera really is
    if (d > 0) c.aim = c.aim.map(a => a / k / k);                      // going away, you are in the middle again
    else if (at && c.zoom < was) {
      const s = 1 - c.zoom / was, right = u * wide * c.dist * s, up = v * high * c.dist * s, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), sp = Math.sin(c.pitch), a = c.aim;
      a[0] += cy * right - sy * sp * up; a[1] += Math.cos(c.pitch) * up; a[2] += -sy * right - cy * sp * up;
      const far = Math.hypot(a[0], a[2]); if (far > ASIDE) { a[0] *= ASIDE / far; a[2] *= ASIDE / far; } a[1] = clamp(a[1], 0.05 - c.eye, OVER);
    }
    if (c.zoom === near && was * k < near) enlarge(c.close * near / (was * k));
  };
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
    // Through your own eyes the lens goes where the head goes, bending forward to crouch and down on a pillow, but it doesn't nod with every step.
    if (!c.dist && !p.flight && p.facing !== undefined) {
      const k = 1 - Math.exp(-dt * 9), { fore: f, y, up } = c.skull ?? { fore: 0, y: head[1], up: 0 }, lies = clamp(up * 1.6 - 0.4), fore = Math.max(0, f) + FORE * (1 - lies), down = Math.min(0, y + 0.1 + LYING * lies - head[1]); c.pitch = Math.min(c.pitch, 1.25 - 0.5 * lies); own[0] += (fore - own[0]) * k; own[1] += (down - own[1]) * k;
      const to = [head[0] + Math.sin(p.facing) * own[0], head[1] + own[1], head[2] + Math.cos(p.facing) * own[0]], share = clearShare(world, head, to); head.forEach((v, i) => { head[i] = v + (to[i] - v) * share; });
    } else own = [FORE, 0];
    { const x = head[0] + back[0] * c.dist, z = head[2] + back[2] * c.dist; cam.position.set(x, Math.max(0.1 + lift(x, z), head[1] + back[1] * c.dist), z); }
    if (c.turned.some(v => v)) { const yaw = c.yaw + c.turned[0], pitch = clamp(c.pitch + c.turned[1], -1.5, 1.5), cp = Math.cos(pitch); back[0] = Math.sin(yaw) * cp; back[1] = Math.sin(pitch); back[2] = Math.cos(yaw) * cp; }
    cam.lookAt(cam.position.x - back[0], cam.position.y - back[1], cam.position.z - back[2]);
  };
  return c;
}
