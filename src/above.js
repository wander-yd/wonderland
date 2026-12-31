// 從正上方看房子：把房子真正的形狀畫成平面圖，給小地圖用。
// The house from straight above, one picture for each floor, made from the very shapes that stand in it. So the plan in the corner shows the furniture that is there now, in every look of a room and of the house, and nothing has to be drawn for it by hand.
// It works a little at a time, and only again when something else stands there. No page is needed for painting(), so the tests can use it.
//
//   const above = createAbove(() => [groups of the house])      above.step(ms) works on it and gives the newest pictures, or null while there are none
//   for (const _ of painting(pieces, floor, area, scale)) ...    returns { w, h, data }: red, green, blue, alpha
import { FLOOR_Y } from './layout.js';

// 可以改：CUT 是從地板算起多高的地方把房子切開往下看，再高的東西（吊燈、天花板）不畫。BRIGHT 是深色的地方亮幾倍（白色不變）、PALE 是再淡一點（0 是原色，1 是全白），太深的木頭上看不清楚自己的箭頭。DOWN 是從樓上看到樓下時再淡多少。
export const CUT = 1.9, BRIGHT = 2.2, PALE = 0.14, DOWN = 0.6;
const PART = 3000, THIN = 0.12;                                      // how much is drawn between two chances to pause, and how big a step in height gets a line

// The pieces that can be seen from above: [{ pos, col, idx, tone, at }]. tone: the colour of the material with its texture. at: where it stands, 16 numbers, or null.
export function* painting(pieces, floor, [x0, z0, x1, z1], K) {
  const w = Math.round((x1 - x0) * K), h = Math.round((z1 - z0) * K), top = new Float32Array(w * h).fill(-9), rgb = new Float32Array(w * h * 3), low = floor ? FLOOR_Y[0] - 0.05 : FLOOR_Y[0] - 0.12, high = FLOOR_Y[floor] + CUT, q = new Float64Array(12); let did = 0;
  for (const { pos, col, idx, tone, at } of pieces) for (let t = 0, end = idx ? idx.length : pos.length / 3; t < end; t += 3) {
    if (++did > PART) { did = 0; yield; }
    for (let i = 0; i < 3; i++) { const n = (idx ? idx[t + i] : t + i) * 3, x = pos[n], y = pos[n + 1], z = pos[n + 2]; q[i * 4] = ((at ? at[0] * x + at[4] * y + at[8] * z + at[12] : x) - x0) * K; q[i * 4 + 1] = at ? at[1] * x + at[5] * y + at[9] * z + at[13] : y; q[i * 4 + 2] = ((at ? at[2] * x + at[6] * y + at[10] * z + at[14] : z) - z0) * K; }
    const [ax, ay, az, , bx, by, bz, , cx, cy, cz] = q; if (Math.max(ay, by, cy) > high || Math.min(ay, by, cy) < low) continue;
    const D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-6) continue;
    const i1 = Math.min(w - 1, Math.max(ax, bx, cx)), k1 = Math.min(h - 1, Math.max(az, bz, cz)), n = (idx ? idx[t] : t) * 3, flat = Math.abs(D) / K / K, light = 0.6 + 0.4 * flat / Math.hypot(flat, ((by - ay) * (cz - az) - (bz - az) * (cy - ay)) / K, ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / K);      // what lies flat is lighter than what leans
    for (let k = Math.max(0, Math.floor(Math.min(az, bz, cz))); k <= k1; k++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx))); i <= i1; i++) {
      const u = ((i + 0.5 - ax) * (cz - az) - (cx - ax) * (k + 0.5 - az)) / D, v = ((bx - ax) * (k + 0.5 - az) - (i + 0.5 - ax) * (bz - az)) / D; did += 0.05; if (u < 0 || v < 0 || u + v > 1) continue;
      const y = ay + (by - ay) * u + (cy - ay) * v, p = k * w + i; if (y <= top[p]) continue; top[p] = y; for (let c = 0; c < 3; c++) rgb[p * 3 + c] = (col ? col[n + c] : 1) * tone[c] * light;
    }
  }
  // A line where one thing stands higher than what is beside it, then the colours as a screen wants them.
  const data = new Uint8ClampedArray(w * h * 4), under = FLOOR_Y[floor] - 0.4;
  for (let p = 0; p < w * h; p++) {
    if (p % 20000 === 0) yield; if (top[p] === -9) continue; const deep = floor > 0 && top[p] < under, x = p % w; let line = 1;
    if (!deep) for (const s of [p - 1, p + 1, p - w, p + w]) if (s >= 0 && s < w * h && Math.abs(s % w - x) < 2 && top[s] - top[p] > THIN) line = 0.68;
    for (let c = 0; c < 3; c++) { const l = Math.min(1, Math.max(0, rgb[p * 3 + c])); let v = (l * BRIGHT / (1 + l * (BRIGHT - 1))) ** (1 / 2.2) * line; v += (1 - v) * PALE; if (deep) v += (1 - v) * DOWN; data[p * 4 + c] = v * 255; } data[p * 4 + 3] = 255;
  }
  return { w, h, data };
}

// The middle colour of a texture, once for each picture. willReadFrequently keeps the small copy out of the graphics card: reading it back from there waits until the card has done all it was asked for, and right after the start that is seconds.
const tones = new WeakMap();
function toneOf(m) {
  const c = m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1], im = m.map?.image; if (!im) return c; let t = tones.get(im);
  if (!t) {
    let d = im.data; if (!d) { if (!im.width) return c; const s = document.createElement('canvas'), g = s.getContext('2d', { willReadFrequently: true }); s.width = s.height = 16; g.drawImage(im, 0, 0, 16, 16); d = g.getImageData(0, 0, 16, 16).data; }
    t = [0, 0, 0]; let n = 0; const jump = Math.max(1, Math.floor(d.length / 4 / 1024)) * 4; for (let i = 0; i < d.length; i += jump, n++) for (let k = 0; k < 3; k++) t[k] += (d[i + k] / 255) ** 2.2; t = t.map(v => v / n); tones.set(im, t);
  }
  return c.map((v, i) => v * t[i]);
}

const solid = o => o.isMesh && o.name !== 'snow' && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !(o.material.transparent && o.material.opacity < 0.5) && o.material.depthWrite && !o.material.isShaderMaterial;
// roots: () => the groups to draw. area: which piece of ground, [x0, z0, x1, z1] in metres. K: points for a metre.
export function createAbove(roots, area, K) {
  let work = null, key = '', done = null, next = 0;
  const shown = () => { const list = [], see = o => { if (!o.visible) return; if (solid(o)) list.push(o); o.children.forEach(see); }; roots().forEach(see); return list; };
  function* paint(list) {
    const pieces = list.map(o => { o.updateWorldMatrix(true, false); const { position, color } = o.geometry.attributes, plain = o.matrixWorld.elements.every((v, i) => v === (i % 5 ? 0 : 1)); return { pos: position.array, col: o.material.vertexColors && color?.itemSize === 3 && color.array, idx: o.geometry.index?.array, tone: toneOf(o.material), at: plain ? null : o.matrixWorld.elements }; });
    const out = [];                                                 // the two floors of the house: FLOOR_Y also has one for every trunk outdoors that can be sat on
    for (const f of [0, 1]) out.push(yield* painting(pieces, f, area, K)); return out;
  }
  return { step(ms) {
    const now = performance.now();
    if (now > next) { next = now + 1000; const list = shown(), k = list.map(o => `${o.id} ${o.geometry.index?.count} ${o.geometry.attributes.color?.version}`).join(); if (k !== key) { key = k; work = paint(list); } }
    while (work) { const r = work.next(); if (r.done) { done = r.value; work = null; } else if (performance.now() - now > ms) break; }
    return done;
  } };
}
