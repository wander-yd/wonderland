// 鏡頭：跟在你後面，後面有牆就靠近，拉到最近就是第一人稱。
// Third-person camera that comes closer when something is behind you.
// Zoomed all the way in, it becomes first person.
import { lift } from './land.js';
import { roofY, SIZE } from './layout.js';

// PAD 是鏡頭和牆保持的距離，太小會看穿牆。EYE 是站着時眼睛高度的基準，公尺。
const PAD = 0.14;
export const EYE = 1.5;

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

export function createCamera(cam, world) {
  // 可以改：zoom 是一開始鏡頭離你多遠，公尺；pitch 是一開始從多高往下看，弧度。你上次的視角會被記住，記住的優先。
  const c = { yaw: 0, pitch: 0.18, zoom: 3.4, dist: 3.4, y: 0, eye: EYE, tall: EYE, up: 1, aside: [0, 0], low: 0, steep: 0 };   // eye: how high it looks from now; tall: when you stand; up: over a seat, 1 for Wander. aside: how far from you the middle of the picture is. low: how much lower you are now, crouching or lying, as a share
  c.least = 0;                                                       // how close it may come, 0 for first person
  c.look = (dx, dy) => { c.yaw -= dx; c.pitch = Math.max(-Math.max(0.9, c.steep), Math.min(1.25, c.pitch + dy)); };
  // 可以改：8 是鏡頭最遠可以拉到幾公尺。
  c.zoomBy = d => { c.zoom = Math.max(0, Math.min(8, c.zoom + d)); if (c.zoom < 0.7) c.zoom = d > 0 ? 0.8 : 0; c.zoom = Math.max(c.least, c.zoom); };
  // p: who is in the picture. It may say how high to look with an eye of its own.
  c.update = (dt, p) => {
    const feet = p.y + (p.flight?.over ?? 0);                        // Lumo flies higher or lower than the camera takes for granted
    const off = Math.abs(feet - c.y), swims = p.flight && !p.flight.land && !p.flight.rest;
    const rate = c.dist < 0.75 ? 14 : swims ? 4.5 : p.moves?.air ? 2 + 12 * Math.min(1, off * off) : 14;      // from outside it lags behind a jump, so that you see how high it goes, and a little behind Lumo going up and down
    c.y = off > 1.5 ? feet : c.y + (feet - c.y) * (1 - Math.exp(-dt * rate));   // smooth the stairs
    { const m = p.moves, want = m ? 0.3 * m.crouch + 0.42 * m.prone : 0; c.low += (want - c.low) * (1 - Math.exp(-dt * 10)); if (Math.abs(want - c.low) < 1e-4) c.low = want; }
    const side = p.eye === undefined ? c.aside : [0, 0], head = [p.x + side[0], c.y + (p.eye ?? c.eye * (1 - c.low)), p.z + side[1]], cp = Math.cos(c.pitch);
    const back = [Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp];
    let want = 0;
    if (c.zoom) {
      const to = head.map((v, i) => v + back[i] * c.zoom);
      to[1] = Math.max(to[1], 0.15 + lift(to[0], to[2]));
      want = c.zoom * clearShare(world, head, to);
    }
    c.dist = want < c.dist ? want : c.dist + (want - c.dist) * (1 - Math.exp(-dt * 5));      // in at once, out slowly
    if (c.dist < 0.01) c.dist = 0;
    { const x = head[0] + back[0] * c.dist, z = head[2] + back[2] * c.dist; cam.position.set(x, Math.max(0.1 + lift(x, z), head[1] + back[1] * c.dist), z); }
    cam.lookAt(cam.position.x - back[0], cam.position.y - back[1], cam.position.z - back[2]);
  };
  return c;
}
