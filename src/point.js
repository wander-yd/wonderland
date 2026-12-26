// Using things by pointing at them: the mouse on a lamp, a chair, a switch on the wall or somebody puts a soft frame round it and a word under it,
// a click uses it. On a touch screen a short tap does the same. A drag still turns the view.
// Anything can join: point.add(() => [{ id, zh, box: [x0, y0, z0, x1, y1, z1], use }]) gives what is within reach right now, in metres in the house.
// zh is what a click does; word: true shows only that, over the thing, without the frame. It is asked again five times a second, and the pointer is only held against those few boxes, so this costs next to nothing.
import * as THREE from 'three';
import { clearShare } from './camera.js';
import { t } from './words.js';

const AGAIN = 0.2, TAP = { far: 6, finger: 10, long: 350 }, SHOWN = 2.5;                    // seconds; pixels and milliseconds; seconds the frame stays after the pointer last moved

// How far along the ray from a in direction d the box is, or Infinity.
export function hitBox(a, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (a[i] < b[i] || a[i] > b[i + 3]) return Infinity; continue; }
    const p = (b[i] - a[i]) / d[i], q = (b[i + 3] - a[i]) / d[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
  }
  return t0 <= t1 ? t0 : Infinity;
}
// The closest thing under the ray that no wall hides.
export function aimAt(world, a, d, things) {
  let best = null, far = Infinity;
  for (const o of things) { const s = hitBox(a, d, o.box); if (s < far) { far = s; best = o; } }
  return best && clearShare(world, a, a.map((v, i) => v + d[i] * far)) * far > far - 0.3 ? best : null;      // the last bit is the thing itself, or the wall it hangs on
}

// free(): false while the picture is for something else (the menu, a photo, a pose).
export function createPoint({ view, lens, world, frame, free }) {
  const from = [], v = new THREE.Vector3(), o = new THREE.Vector3(), word = frame.firstElementChild; let things = [], late = 0, mouse = null, left = 0, aim = null, down = null;
  const gather = () => { things = from.flatMap(f => f()); late = AGAIN; };
  function under(x, y) { o.setFromMatrixPosition(lens.matrixWorld); v.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(lens).sub(o).normalize(); return aimAt(world, o.toArray(), v.toArray(), things); }
  // The frame lies round the eight corners as they are on the screen.
  function show() {
    const on = !!aim && left > 0; if (on) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const b = aim.box;
      for (let i = 0; i < 8; i++) { v.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).project(lens); if (v.z > 1) continue; const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      x0 = Math.max(6, x0 - 5); y0 = Math.max(6, y0 - 5); x1 = Math.min(innerWidth - 6, x1 + 5); y1 = Math.min(innerHeight - 40, y1 + 5);
      frame.style.cssText = `left:${x0}px;top:${y0}px;width:${Math.max(20, x1 - x0)}px;height:${Math.max(20, y1 - y0)}px`; const text = t(aim.zh); if (word.textContent !== text) word.textContent = text;
    }
    frame.classList.toggle('on', on); frame.classList.toggle('big', on && frame.offsetWidth * frame.offsetHeight > innerWidth * innerHeight * 0.4); frame.classList.toggle('word', on && !!aim.word);
  }
  view.addEventListener('pointermove', e => {
    if (down?.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) > (e.pointerType === 'mouse' ? TAP.far : TAP.finger)) down = null;
    if (e.pointerType === 'mouse') { mouse = e.buttons ? null : [e.clientX, e.clientY]; left = SHOWN; }
  });
  view.addEventListener('pointerleave', () => { mouse = null; });
  view.addEventListener('pointerdown', e => { down = !down && !(e.button > 0) && free() ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null; });      // a second finger is no tap
  view.addEventListener('pointercancel', () => { down = null; });
  view.addEventListener('pointerup', e => {
    const tap = down?.id === e.pointerId && e.timeStamp - down.at < TAP.long && free(); down = null; if (!tap) return;
    gather(); const it = under(e.clientX, e.clientY); for (const f of point.taps) f(it); if (!it) return;
    aim = it; left = e.pointerType === 'mouse' ? SHOWN : 0.7; show(); it.use(); late = 0;
  });
  const point = {
    taps: [],                                                          // told about every tap, with what it was on or null
    add: f => { from.push(f); }, get aim() { return aim; }, get things() { return things; }, under, gather,
    step(dt) {
      if (!free()) { aim = null; view.style.cursor = ''; return show(); }
      if ((late -= dt) < 0) gather(); left -= dt;
      if (mouse) { aim = under(...mouse); view.style.cursor = aim ? 'pointer' : ''; } else if (left <= 0) { aim = null; view.style.cursor = ''; }
      else if (aim) aim = things.find(q => q.id === aim.id) ?? null;
      show();
    },
  };
  return point;
}
