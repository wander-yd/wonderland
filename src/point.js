// 用滑鼠指着或點一下來使用東西。
// Using things by pointing at them: the mouse on a lamp, a chair, a switch on the wall or somebody lights up what a click would use (hint.js) and puts a word
// beside the pointer; a click uses it. On a touch screen a short tap does the same. A drag still turns the view.
// Anything can join: point.add(() => [{ id, zh, box: [x0, y0, z0, x1, y1, z1], use }]) gives what is within reach right now, in metres in the house.
// zh is what a click does. The light is worked out from the box, or from lit, a box of its own; seat: a line of seats lights up the place on it, spot(x, z) gives that line for where the
// pointer is, flat: true is for something painted on a board, word: true shows only the word. use(seat) gets the seat that was lit.
// It is asked again five times a second, and the pointer is only held against those few boxes, so this costs next to nothing.
import * as THREE from 'three';
import { clearShare } from './camera.js';
import { t } from './words.js';

const AGAIN = 0.2, TAP = { far: 6, finger: 10, long: 350 }, SHOWN = 2.5;                    // seconds; pixels and milliseconds; seconds the light stays after the pointer last moved

// How far along the ray from a in direction d the box is, or Infinity.
export function hitBox(a, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (a[i] < b[i] || a[i] > b[i + 3]) return Infinity; continue; }
    const p = (b[i] - a[i]) / d[i], q = (b[i + 3] - a[i]) / d[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
  }
  return t0 <= t1 ? t0 : Infinity;
}
const within = (a, b) => [0, 1, 2].every(i => a[i] >= b[i] && a[i + 3] <= b[i + 3]);
// The closest thing under the ray that no wall hides. A small thing inside the box of a bigger one goes first, like the chain of a plug beside its tap: nobody could ever point at it otherwise.
export function aimAt(world, a, d, things) {
  let best = null, far = Infinity;
  for (const o of things) { const s = hitBox(a, d, o.box); if (s === Infinity) continue; const inner = !!best && within(o.box, best.box) && !within(best.box, o.box); if (inner || s < far && !(best && within(best.box, o.box))) { far = s; best = o; } }
  return best && clearShare(world, a, a.map((v, i) => v + d[i] * far), undefined, 0) * far > far - 0.3 ? best : null;      // the last bit is the thing itself, or the wall it hangs on
}

// free(): false while the picture is for something else (the menu, a photo, a pose). label: the word beside the pointer.
export function createPoint({ view, lens, world, label, hint, free }) {
  const from = [], v = new THREE.Vector3(), o = new THREE.Vector3(); let things = [], late = 0, mouse = null, finger = null, left = 0, aim = null, down = null, wide = 0;
  const gather = () => { things = from.flatMap(f => f()); late = AGAIN; };
  function under(x, y) {
    o.setFromMatrixPosition(lens.matrixWorld); v.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(lens).sub(o).normalize(); const it = aimAt(world, o.toArray(), v.toArray(), things);
    if (it?.spot) { const far = Math.max(0, (it.top - o.y) / v.y); it.seat = it.spot(o.x + v.x * far, o.z + v.z * far); }
    return it;
  }
  // The word: to the lower right of the mouse, over a finger, and always whole on the screen.
  function show(dt = 0) {
    const on = !!aim && left > 0; hint?.show(on ? aim : null, dt, lens.position.toArray(), innerWidth, innerHeight); label.classList.toggle('on', on); if (!on) return;
    const text = t(aim.zh), [x, y] = mouse ?? finger ?? [innerWidth / 2, innerHeight / 2]; if (label.textContent !== text) { label.textContent = text; wide = label.offsetWidth; }
    label.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - wide - 8, mouse ? x + 16 : x - wide / 2)))}px,${Math.round(Math.max(8, Math.min(innerHeight - 36, mouse ? y + 18 : y - 64)))}px)`;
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
    finger = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; if (finger) mouse = null; gather(); const it = under(e.clientX, e.clientY); if (point.first.some(f => f(o.toArray(), v.toArray(), it))) { aim = null; return; } for (const f of point.taps) f(it); if (!it) return;
    aim = it; left = e.pointerType === 'mouse' ? SHOWN : 0.7; show(); it.use(it.seat); late = 0;
  });
  const point = {
    first: [],                                                         // asked before anything else about a tap, with where the look starts and which way it goes, and what it is on; true takes the tap (a snowball is thrown)
    taps: [],                                                          // told about every tap, with what it was on or null
    add: f => { from.push(f); }, get aim() { return aim; }, get things() { return things; }, under, gather,
    step(dt) {
      if (!free()) { aim = null; view.style.cursor = ''; return show(dt); }
      if ((late -= dt) < 0) { gather(); hint?.prepare(); } left -= dt;
      if (mouse) { aim = under(...mouse); view.style.cursor = aim ? 'pointer' : ''; } else if (left <= 0) { aim = null; view.style.cursor = ''; }
      // a finger is gone again: what it used stays lit for a moment, as it was
      show(dt);
    },
  };
  return point;
}
