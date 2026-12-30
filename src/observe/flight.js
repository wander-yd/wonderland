// 觀察時的鏡頭：自由飛，可以從上面看全屋，也可以飛進去。
// The lens while you observe: it belongs to nobody, goes through walls, and looks into the house from above, where everything over the chosen floor is cut away.
// The cut costs nothing: the near side of the picture (the near plane) is laid flat at that height, so no material knows about it.
import * as THREE from 'three';
import { outdoors, SIZE, roofY } from '../layout.js';
import { clamp, glide, mix, smooth, turn } from '../maths.js';

// 可以改：CUT 是看一樓、二樓時從幾公尺高切開。SPEED 是在屋裏飛得多快（每秒公尺），RUN 是飛快時的幾倍，GLIDE 是飛到上面要幾秒，LONG 是從高處看時的鏡頭角度，越小越像平面圖。
export const CUT = [2.6, 5.0, Infinity];
const SPEED = 2.6, RUN = 2.4, GLIDE = 1.1, LONG = 42, LEVEL = [0, 3, 3], TOP = [2, 4.8, 7], LOW = 0.2, HIGH = 40, MARGIN = 0.1;
const DOWN = 1.5, UP = 0.9, MIDDLE = [SIZE.w / 2, SIZE.d / 2 + 0.3], HOUSE = [SIZE.w / 2 + 1.6, SIZE.d / 2 + 1.4];      // how far the lens turns down and up; half of what has to be in the picture. TOP: how high that reaches on each floor

// Lays the near plane of the lens flat at this height, so that nothing above it is drawn. The lens has to be above it, and updateProjectionMatrix() undoes it.
const plane = new THREE.Plane(), c = new THREE.Vector4(), q = new THREE.Vector4();
export function cutAt(lens, height) {
  lens.updateMatrixWorld(); plane.normal.set(0, -1, 0); plane.constant = height; plane.applyMatrix4(lens.matrixWorldInverse); const e = lens.projectionMatrix.elements;
  c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q));
  e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
}

// camera: src/camera.js, for the angle of its lens and for turning a point of the page into one of the picture.
export function createFlightView(lens, camera) {
  const p = new THREE.Vector3(), ray = new THREE.Vector3(), v = new THREE.Vector3(), [x0, z0, x1, z1] = outdoors.bounds; let to = null, fov = camera.fov, held = null;      // held: the spot under the pointer, while the lens still widens after a zoom
  const f = { p, yaw: 0, pitch: 0, floor: 1, whole: false };      // whole: nobody has moved the lens since it showed the whole house
  const ahead = (out, yaw = f.yaw, pitch = f.pitch) => out.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const level = () => LEVEL[f.floor], hold = () => { p.set(clamp(p.x, x0, x1), clamp(p.y, LOW, HIGH), clamp(p.z, z0, z1)); };
  // How far along a direction the floor is that you look at, or a few metres when there is none.
  const reach = d => d.y < -0.05 ? clamp((level() - p.y) / d.y, 1, 45) : 6;
  return Object.defineProperties(f, Object.getOwnPropertyDescriptors({
    get cut() { return p.y > CUT[f.floor] + MARGIN ? CUT[f.floor] : null; },
    get above() { return p.y > CUT[f.floor === 2 ? 1 : f.floor] + MARGIN; },
    // From where the lens is now, so that nothing jumps.
    begin() { p.copy(lens.position); lens.getWorldDirection(ray); f.pitch = clamp(-Math.asin(clamp(ray.y, -1, 1)), -UP, DOWN); f.yaw = Math.atan2(-ray.x, -ray.z); fov = lens.fov; to = null; },
    // Over the whole house, as near as it fits: from the south as on the plan, on an upright phone from the east.
    overview(floor, now = false) {
      f.floor = floor; f.whole = true; held = null; const upright = lens.aspect < 1, high = Math.tan(LONG * Math.PI / 360), wide = high * lens.aspect, [a, b] = upright ? [HOUSE[1], HOUSE[0]] : HOUSE, pitch = 0.98, far = Math.max(a / wide + b * Math.cos(pitch), 1.12 * b * Math.sin(pitch) / high + b * Math.cos(pitch) * 0.6), yaw = upright ? Math.PI / 2 : 0;
      ahead(ray, yaw, pitch); const at = new THREE.Vector3(MIDDLE[0], TOP[floor], MIDDLE[1]).addScaledVector(ray, -Math.min(far, (HIGH - TOP[floor]) / Math.sin(pitch))); to = { t: now ? 1 : 0, from: p.clone(), at, yaw: [f.yaw, f.yaw + turn(yaw - f.yaw)], pitch: [f.pitch, pitch] }; if (now) f.step(0, null);
    },
    look(dx, dy) {
      if (!dx && !dy) return;                                        // the keys ask every picture
      to = held = null; f.whole = false; const above = f.above && f.pitch > 0.3; ahead(ray); const far = reach(ray); if (above) v.copy(p).addScaledVector(ray, far);
      f.yaw -= dx; f.pitch = clamp(f.pitch + dy, above ? 0.35 : -UP, DOWN); if (above) { ahead(ray); p.copy(v).addScaledVector(ray, -far); hold(); }      // from above the house turns under you, inside you look round
    },
    // at: [x, y] on the page, which the lens moves towards. d as in camera.zoomBy.
    zoomBy(d, at = null) {
      to = null; f.whole = false; const [u, w] = camera.place(at), high = Math.tan(lens.fov * Math.PI / 360); ray.set(u * high * lens.aspect, w * high, -1).applyQuaternion(lens.quaternion).normalize();
      const far = reach(ray); held = ray.y < -0.2 ? { u, w, at: p.clone().addScaledVector(ray, far) } : null; p.addScaledVector(ray, far * (1 - Math.exp(d * 0.3))); hold();
    },
    // go: as input.read gives it.
    step(dt, go) {
      if (go && (go.x || go.z || go.rise)) { to = held = null; f.whole = false; const v = (f.above ? Math.max(SPEED, (p.y - level()) * 0.7) : SPEED) * (go.run ? RUN : 1) * dt; p.x += go.x * v; p.z += go.z * v; p.y += go.rise * v; hold(); }
      if (to) { to.t = Math.min(1, to.t + dt / GLIDE); const k = glide(to.t); p.lerpVectors(to.from, to.at, k); f.yaw = mix(...to.yaw, k); f.pitch = mix(...to.pitch, k); if (to.t === 1) to = null; }
      const want = mix(camera.fov, LONG, smooth(p.y, 5, 11)); fov = dt ? want + (fov - want) * Math.exp(-dt * 6) : want; lens.fov = fov; lens.position.copy(p); ahead(ray); lens.lookAt(v.copy(p).add(ray));
      if (held) { const high = Math.tan(fov * Math.PI / 360); ray.set(held.u * high * lens.aspect, held.w * high, -1).applyQuaternion(lens.quaternion); if (ray.y < -0.1) { const k = (held.at.y - p.y) / ray.y; p.x = held.at.x - ray.x * k; p.z = held.at.z - ray.z * k; hold(); lens.position.copy(p); } if (Math.abs(want - fov) < 0.05) held = null; }
      lens.updateProjectionMatrix(); delete lens.userData.cut; if (f.cut !== null) cutAt(lens, lens.userData.cut = f.cut);
    },
    // From where the lens can see this point: itself, or where the way down passes the cut. Null when the point is cut away, or under the roof while that is on.
    from(x, y, z) {
      const h = f.cut; if (h === null) { if (p.y > roofY(p.x) && y < roofY(x)) { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const k = (a + b) / 2; if (mix(p.y, y, k) > roofY(mix(p.x, x, k))) a = k; else b = k; } const X = mix(p.x, x, a), Z = mix(p.z, z, a); if (X > -0.6 && X < SIZE.w + 0.6 && Z > -0.6 && Z < SIZE.d + 0.6) return null; } return [p.x, p.y, p.z]; }
      if (y > h) return null; const k = (p.y - h) / (p.y - y) + 0.001; return [mix(p.x, x, k), mix(p.y, y, k), mix(p.z, z, k)];
    },
  }));
}
