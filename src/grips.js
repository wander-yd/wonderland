// 3D 畫面上可以拖曳的圓點，擺姿勢和調衣服時用。
// Round handles over the 3D picture that you drag with a mouse or a finger. Dragging anywhere else still turns the camera.
//
//   const grips = createGrips({ view, lens });
//   grips.show([{ id, at: () => Vector3, start() {}, move(point) {}, end() {} }]);    at: where it is in the world
//   grips.update() every frame, grips.show([]) to take them away.
//
// move gets the point in the world under the finger, at the depth the handle had when you took it.
import * as THREE from 'three';
const REACH = { mouse: 16, touch: 30 };                               // pixels from the middle of a handle that still take it

export function createGrips({ view, lens, layer = document.body }) {
  const box = Object.assign(document.createElement('div'), { className: 'grips', hidden: true }); box.setAttribute('aria-hidden', 'true'); layer.append(box);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), way = new THREE.Vector3(), spot = new THREE.Vector3(), hit = new THREE.Vector3(), gap = new THREE.Vector3();
  let list = [], held = null, picked = null;
  const toScreen = g => { spot.copy(g.at()).project(lens); g.x = (spot.x + 1) / 2 * innerWidth; g.y = (1 - spot.y) / 2 * innerHeight; g.shown = spot.z < 1; };
  const under = (x, y, touch) => { let best = null, far = touch ? REACH.touch : REACH.mouse; for (const g of list) { const d = g.shown ? Math.hypot(g.x - x, g.y - y) : Infinity; if (d < far) { far = d; best = g; } } return best; };
  const point = e => { ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, lens); return ray.ray.intersectPlane(plane, hit); };

  // Heard before the view hears it, so that taking a handle does not turn the camera or start walking.
  addEventListener('pointerdown', e => {
    if (!list.length || document.body.classList.contains('photo') || e.target !== view || held || e.button > 0) return; const g = under(e.clientX, e.clientY, e.pointerType !== 'mouse'); if (!g) return;
    e.stopPropagation(); e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ }
    lens.getWorldDirection(way); plane.setFromNormalAndCoplanarPoint(way, g.at()); if (!point(e)) return;
    gap.copy(g.at()).sub(hit); held = { g, id: e.pointerId }; grips.pick(g.id); g.start?.();
  }, true);
  addEventListener('pointermove', e => {
    if (!held) { if (list.length && e.pointerType === 'mouse' && !e.buttons) view.classList.toggle('grip', e.target === view && !!under(e.clientX, e.clientY)); return; }
    if (e.pointerId !== held.id) return; e.stopPropagation(); if (point(e)) held.g.move(hit.clone().add(gap));
  }, true);
  const drop = e => { if (!held || e && e.pointerId !== held.id) return; const { g } = held; held = null; g.end?.(); };
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, drop, true); addEventListener('blur', () => drop());

  const grips = {
    get held() { return held?.g.id ?? null; }, get picked() { return picked; },
    pick(id) { picked = id; for (const g of list) g.dot.classList.toggle('picked', g.id === id); },
    show(next) { drop(); list = next.map(g => ({ ...g, x: 0, y: 0, shown: false, dot: document.createElement('i') })); box.replaceChildren(...list.map(g => g.dot)); box.hidden = !list.length; view.classList.remove('grip'); grips.pick(picked); },
    update() { if (!list.length) return; lens.updateMatrixWorld(); for (const g of list) { toScreen(g); g.dot.hidden = !g.shown; g.dot.style.transform = `translate(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px)`; } },
  };
  return grips;
}
