// 鏡頭看不到的角色先不畫，讓畫面順暢。
// Leaves out the characters that can't be in the picture: outside its edges, or completely behind one wall, floor or chimney.
// They go on living, they are only not drawn. When in doubt they are drawn. Of somebody very far away the outline is left out, which is hardly to be seen there.
//
//   unseen.hide(lens)   before a picture. behind = false for a camera whose view starts at a mirror: then only the edges count
//   unseen.back()       after it
import * as THREE from 'three';
import { SIZE, EAVE, PITCH } from './layout.js';

// 可以改：LINE 是離多遠就不畫描邊（一般鏡頭約 12 公尺，放大時跟着變遠）。那時人很小，描邊幾乎看不出來，但少畫很多。
export const LINE = 7.5;
// Metres that hair, skirts, ears and tails reach past the bones, and what a body moves within one frame.
const ROUND = 0.35, SOLID = new Set(['wall', 'slab', 'stone']), TRIM = 0.02;

// Walls as plain boxes that are surely full: a sloping top counts as its lower end.
export const covers = blocks => blocks.filter(b => SOLID.has(b.kind)).map(b => ({ x0: b.x0 + TRIM, x1: b.x1 - TRIM, y0: b.y0, y1: Math.min(b.yA, b.yB), z0: b.z0 + TRIM, z1: b.z1 - TRIM }));

// Whether the line from a to b meets the box o.
function meets(o, ax, ay, az, bx, by, bz) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? ax : i === 1 ? ay : az, d = (i === 0 ? bx : i === 1 ? by : bz) - a, lo = i === 0 ? o.x0 : i === 1 ? o.y0 : o.z0, hi = i === 0 ? o.x1 : i === 1 ? o.y1 : o.z1;
    if (Math.abs(d) < 1e-9) { if (a <= lo || a >= hi) return false; continue; }
    const p = (lo - a) / d, q = (hi - a) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 >= t1) return false;
  }
  return true;
}
// Whether one single wall hides all of a box from the eye. Eight corners are enough: the shadow of a wall has no dents,
// so what lies between hidden corners is hidden as well. That is also why two walls together never count.
export function covered(walls, eye, box) {
  const { min: a, max: b } = box;
  return walls.some(o => {
    if (eye.x > o.x0 - 0.05 && eye.x < o.x1 + 0.05 && eye.y > o.y0 - 0.05 && eye.y < o.y1 + 0.05 && eye.z > o.z0 - 0.05 && eye.z < o.z1 + 0.05) return false;
    for (let i = 0; i < 8; i++) if (!meets(o, eye.x, eye.y, eye.z, i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z)) return false;
    return true;
  });
}
// What still hides anybody from this lens. Seen from above (src/observe) everything over lens.userData.cut is cut away and hides nobody.
const standing = (walls, lens) => { const cut = lens.userData.cut ?? Infinity; return cut === Infinity ? walls : walls.filter(o => o.y1 <= cut); };
// Whether one side of the roof hides all of a box from an eye above it. The lines to all eight corners have to go through that same side.
export function roofed(lens, eye, box) {
  if (lens.userData.cut !== undefined) return false; const { min: a, max: b } = box, mid = SIZE.w / 2;
  return [1, -1].some(side => {
    const over = (x, y) => y - (side > 0 ? EAVE + x * PITCH : EAVE + (SIZE.w - x) * PITCH), e = over(eye.x, eye.y); if (e <= 0) return false;
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? a.x : b.x, y = i & 2 ? a.y : b.y, z = i & 4 ? a.z : b.z, c = over(x, y); if (c >= 0) return false;
      const t = e / (e - c), px = eye.x + (x - eye.x) * t, pz = eye.z + (z - eye.z) * t; if (pz < 0 || pz > SIZE.d || (side > 0 ? px < 0 || px > mid : px < mid || px > SIZE.w)) return false;
    }
    return true;
  });
}
// For whoever moves the figures: may somebody in this ball (THREE.Sphere) be in the picture? view: the camera's frustum. glass: the mirrors.
// Only the picture itself decides, never the room you are in: through an open door you see into the next one.
const lists = new WeakMap(), round = new THREE.Box3(), from = new THREE.Vector3();
export function inSight(world, lens, view, glass, ball) {
  if (glass?.sees(ball)) return true; if (!view.intersectsSphere(ball)) return false;
  let walls = lists.get(world); if (!walls) lists.set(world, walls = covers(world.blocks));
  from.setFromMatrixPosition(lens.matrixWorld); ball.getBoundingBox(round); return !covered(standing(walls, lens), from, round) && !roofed(lens, from, round);
}
// The space a body may take up, from its bones. False when it has none.
const at = new THREE.Vector3();
export function space(skeletons, box) {
  box.makeEmpty(); for (const s of skeletons) for (const b of s.bones) box.expandByPoint(at.setFromMatrixPosition(b.matrixWorld));
  if (box.isEmpty()) return false; box.expandByScalar(ROUND); return true;
}

// bodies(): what is drawn of each character. The bones must be in place: scene.updateMatrixWorld() comes first.
export function createUnseen({ world, bodies }) {
  const walls = covers(world.blocks), known = new WeakMap(), gone = [], box = new THREE.Box3(), view = new THREE.Frustum(), m = new THREE.Matrix4();
  const bones = body => {
    let k = known.get(body); if (k && k.n === body.children.length) return k.list;
    const list = new Set(), lines = []; body.traverse(o => { if (o.isSkinnedMesh) list.add(o.skeleton); if (o.name === 'ink') lines.push(o); }); known.set(body, k = { n: body.children.length, list: [...list], lines }); return k.list;
  };
  return {
    get gone() { return gone; },
    hide(lens, behind = true) {
      view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)); at.setFromMatrixPosition(lens.matrixWorld); const eye = at.clone(), up = standing(walls, lens);
      for (const body of bodies()) if (body?.visible && space(bones(body), box) && (!view.intersectsBox(box) || behind && (covered(up, eye, box) || roofed(lens, eye, box)))) { body.visible = false; gone.push(body); }
        else if (body?.visible && !box.isEmpty() && box.distanceToPoint(eye) > LINE * lens.projectionMatrix.elements[5]) for (const o of known.get(body)?.lines ?? []) if (o.visible) { o.visible = false; gone.push(o); }
    },
    back() { for (const body of gone) body.visible = true; gone.length = 0; },
  };
}
