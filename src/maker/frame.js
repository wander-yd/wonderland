// 畫面上的變形框，拖角落改大小。
// A frame round something you wear, to pull it into shape on the picture, the way pictures are transformed: corners change its size, the sides its width,
// the lower edge its length, the scissors cut it off, the inside moves it and the knob on top turns it. The sliders in the menu do the same.
//
//   frame.show({ box: () => ({ matrix, min, max }), get(key), set({ key: value }), limits(key) })
//
// Keys: all, wide, long, crop, up, side, front, tilt, nod. One that has no limits has no handle.
import * as THREE from 'three';

const HANDLES = { nw: 'all', ne: 'all', sw: 'all', se: 'all', w: 'wide', e: 'wide', s: 'long', cut: 'crop', knob: 'tilt' };
export function createFrame({ lens, root = document.body }) {
  const el = document.createElement('div'); el.id = 'frame'; el.hidden = true; el.setAttribute('aria-hidden', 'true'); const parts = {};
  for (const k of ['move', ...Object.keys(HANDLES)]) { const h = parts[k] = document.createElement('i'); h.className = k; h.dataset.k = k; el.append(h); } root.append(el);
  let now = null, seen = null, pull = null; const v = new THREE.Vector3(), a = new THREE.Vector3(), side = new THREE.Vector3(), ahead = new THREE.Vector3(), right = new THREE.Vector3();

  // Where the eight corners of the thing are on the screen.
  function measure() {
    const b = now.box(); if (!b) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(b.matrix); if (a.copy(v).applyMatrix4(lens.matrixWorldInverse).z > -0.05) return null; v.project(lens); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    a.setFromMatrixPosition(b.matrix); right.setFromMatrixColumn(lens.matrixWorld, 0); side.setFromMatrixColumn(b.matrix, 0).normalize(); ahead.setFromMatrixColumn(b.matrix, 2).normalize();
    const p = v.copy(a).project(lens).x, q = v.copy(a).add(right).project(lens).x; return { x0, x1, y0, y1, metre: (q - p) / 2 * innerWidth, sx: right.dot(side), sz: right.dot(ahead) };
  }
  const place = () => { if (!now) return; if (!pull) seen = measure(); const s = seen; el.style.visibility = s ? '' : 'hidden'; if (s) Object.assign(el.style, { left: s.x0 + 'px', top: s.y0 + 'px', width: s.x1 - s.x0 + 'px', height: s.y1 - s.y0 + 'px' }); };
  const held = (k, v) => { const r = now.limits(k); return Math.min(r.max, Math.max(r.min, v)); };
  el.addEventListener('pointerdown', e => {
    if (!seen || !e.target.dataset.k) return; e.preventDefault(); e.stopPropagation(); e.target.setPointerCapture(e.pointerId); const keys = ['all', 'wide', 'long', 'crop', 'up', 'side', 'front', 'tilt', 'nod'].filter(k => now.limits(k));
    pull = { k: e.target.dataset.k, x: e.clientX, y: e.clientY, box: { ...seen }, was: Object.fromEntries(keys.map(k => [k, now.get(k)])) };
  });
  el.addEventListener('pointermove', e => {
    if (!pull) return; const { k, x, y, box: b, was } = pull, dx = e.clientX - x, dy = e.clientY - y, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = (b.x1 - b.x0) / 2, h = b.y1 - b.y0, out = {}; Object.assign(seen, b);
    if (k === 'move') { if ('up' in was) out.up = held('up', was.up - dy / b.metre * 100); const s = dx / b.metre * 100; if (Math.abs(b.sx) >= Math.abs(b.sz)) { if ('side' in was) out.side = held('side', was.side + s * Math.sign(b.sx)); } else if ('front' in was) out.front = held('front', was.front + s * Math.sign(b.sz)); seen.x0 += dx; seen.x1 += dx; seen.y0 += dy; seen.y1 += dy; }
    else if (HANDLES[k] === 'all') { out.all = held('all', was.all * Math.hypot(e.clientX - cx, e.clientY - cy) / Math.hypot(x - cx, y - cy)); const f = out.all / was.all; Object.assign(seen, { x0: cx - w * f, x1: cx + w * f, y0: cy - h / 2 * f, y1: cy + h / 2 * f }); }
    else if (HANDLES[k] === 'wide') { out.wide = held('wide', was.wide * Math.max(0.1, (Math.abs(e.clientX - cx)) / Math.max(1, Math.abs(x - cx)))); const f = out.wide / was.wide; Object.assign(seen, { x0: cx - w * f, x1: cx + w * f }); }
    else if (k === 's') { out.long = held('long', was.long * (1 + dy / h * 1.4)); seen.y1 = b.y0 + h * (1 + (out.long / was.long - 1) / 1.4); }
    else if (k === 'cut') { out.crop = held('crop', was.crop - dy / h * 1.4); seen.y1 = b.y1 - (out.crop - was.crop) / 1.4 * h; }
    else if (k === 'knob') { const turn = Math.atan2(e.clientX - cx, cy - e.clientY) * 180 / Math.PI, key = Math.abs(b.sx) >= Math.abs(b.sz) ? 'tilt' : 'nod', sign = key === 'tilt' ? -Math.sign(b.sx) : Math.sign(b.sz); if (key in was) out[key] = held(key, was[key] + turn * sign); el.style.rotate = turn + 'deg'; }
    if (Object.keys(out).length) now.set(out);
  });
  const drop = () => { if (!pull) return; pull = null; el.style.rotate = ''; }; el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
  return {
    show(thing) { now = thing; el.hidden = false; for (const k in HANDLES) parts[k].hidden = !thing.limits(HANDLES[k]) && !(k === 'knob' && thing.limits('nod')); place(); }, off() { now = null; pull = null; el.hidden = true; el.style.rotate = ''; }, on: thing => now === thing,
    // Call it for every picture that is drawn.
    update: place, fit() {}, get showing() { return !!now; },
  };
}
