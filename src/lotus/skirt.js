// 制服的裙子和外套下擺怎麼擺動。
// Her skirt and the hem of her jacket: a net of 12 columns with 3 knots each, hung from the hips.
// Standing, every knot is where it was modeled. When she sits, the front lies over the lap, the sides come down round the thighs
// and the back goes under her, so nothing opens. In between, each column turns about the waist. A small lag makes it sway.
import * as THREE from 'three';
import { createStride } from '../stride.js';
import { clamp, mix } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PX = 0.00235;

// rump, lap: how much further back and up the cloth goes round someone whose waist is slim beside her seat and thighs, in metres.
export function createSkirt({ bones, at, group }, waist, { across = 1, along = 1, rump = 0, lap = 0 } = {}) {
  const ACROSS = V(1, 0, 0), N = waist.length, hips = at.hips, top = waist.map(p => V(...p).sub(hips)), rest = [], sit = [], joint = at.upperLegL.clone().add(at.upperLegR).multiplyScalar(0.5).sub(hips);
  const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let c = 0; c < N; c++) {
    const a = c / N * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a); rest.push([top[c], ...[1, 2, 3].map(i => at[`skirt${c}_${i}`].clone().sub(hips))]);
    // The lap: a rounded ring round both thighs, seen along them. x across, up, and how far along.
    const ringAt = (g, high = lap * (1 - g) ** 3 / PX) => V(mix(74, 56, g) * pw(sn, 0.7), cs > 0 ? (cs > 0.99 ? mix(48, 17, g) + high : (mix(48, 27, g) + high) * cs ** 0.35) : -33 * (-cs) ** 0.6, 0).multiplyScalar(PX * across), from = top[c].clone().sub(joint), len = 34 * PX * along * (cs > 0 ? mix(1.1, 0.88, cs) : mix(1.1, 1, -cs) + 0.5 * Math.max(0, -cs) * sn * sn); let x = from.x, y = from.y, z = from.z - rump * Math.max(0, -cs); const path = [top[c]];
    for (const [j, g] of [0.7, 1, 1].entries()) { const ring = ringAt(j / 2), nx = mix(from.x, ring.x, g), ny = mix(from.y, ring.y, g), d = Math.hypot(nx - x, ny - y); z += Math.sqrt(Math.max(len * len - d * d, (6 * PX) ** 2)); x = nx; y = ny; path.push(V(x, y, z).add(joint)); }
    sit.push(path);
  }
  const m = new THREE.Matrix4(), basis = (col, c, i) => {     // the way the cloth faces at a knot: down its column, and across to its neighbours
    const down = col[c][Math.min(i + 1, 3)].clone().sub(col[c][i - 1]).normalize(), side = col[(c + 1) % N][i].clone().sub(col[(c + N - 1) % N][i]), out = V().crossVectors(down, side).normalize(); side.crossVectors(out, down).normalize(); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(side, out, down));
  };
  const flat = rest.map((col, c) => [null, 1, 2, 3].map((_, i) => i ? basis(rest, c, i).invert() : null)), now = rest.map(c => c.map(p => p.clone()));
  // The thighs hold the cloth up. Points between the knots count too, or a knee comes through between two columns.
  const AT = [], legs = ['L', 'R'].map(s => ({ bone: bones['upperLeg' + s], root: at['upperLeg' + s].clone().sub(hips), rest: at['lowerLeg' + s].clone().sub(at['upperLeg' + s]), axis: V(), up: V(), side: V() })), P = V(), E = V();
  for (const u of [1, 1.5, 2, 2.5, 3]) for (let t = -3; t < 3; t += 0.25) { const c = Math.floor(t), f = t - c, i = Math.floor(u), g = u - i, k = [[c, i, (1 - f) * (1 - g)], [c + 1, i, f * (1 - g)], [c, i + 1, (1 - f) * g], [c + 1, i + 1, f * g]].filter(w => w[2] > 0).map(([a, b, w]) => [(a + N) % N, b, w]); AT.push([k, k.reduce((q, w) => q + w[2] ** 2, 0)]); }
  function hold() {
    for (const l of legs) { l.axis.copy(l.rest).applyQuaternion(l.bone.quaternion).normalize(); l.up.crossVectors(l.axis, ACROSS).normalize(); l.side.crossVectors(l.up, l.axis); }
    for (let pass = 0; pass < 3; pass++) for (const [k, sum] of AT) for (const l of legs) {
      P.set(0, 0, 0); for (const [c, i, w] of k) P.addScaledVector(now[c][i], w); E.subVectors(P, l.root); const s = E.dot(l.axis), x = E.dot(l.side), f = clamp((s / along - 0.08) / 0.22, 0, 1), wide = mix(0.072, 0.054, f) * across; if (s < -0.05 || s > 0.36 * along || Math.abs(x) > wide) continue;
      const lack = (mix(0.082, 0.062, f) + 0.02 * clamp(1 - s / 0.2, 0, 1)) * across * Math.sqrt(1 - (x / wide) ** 2) - E.dot(l.up); if (lack > 0) for (const [c, i, w] of k) now[c][i].addScaledVector(l.up, lack * w / sum);
    }
  }
  const stride = createStride({ bones }, now, [0.108, 0.090, 0.06, 0.05].map(v => v * across));
  const lag = V(), was = V(), speed = V(), q = new THREE.Quaternion(), dir0 = V(), dir1 = V(), here = V(); const turned = new THREE.Quaternion(); let fresh = true, time = 0;
  // k: 0 standing, 1 sitting. sway: how lively the cloth is, 0 for still. floor: height of the seat in the world, or null.
  // lap: which way the thighs run, 0 straight ahead, positive when the knees are lower than the hips.
  // walk: how far into a stride she is, 0 standing still or sitting. 1 also when she is posed, so that the cloth follows any leg.
  // legs: { w, L: { k, lap }, R: { k, lap } } when one thigh is up and the other isn't, as in a jump or a crouching step: each side of the front goes with its own leg, the back with the lower one. w: how much of this counts. back: 0 when a seat holds up the back. rear: { k, lap } for the back, if not that of the lower leg.
  function update(dt, k, sway = 1, lap = 0, walk = 0, legs = null) {
    turned.setFromAxisAngle(ACROSS, lap); const low = legs && (legs.L.k < legs.R.k ? legs.L : legs.R), all = k, held = legs ? Math.max(legs.L.k, legs.R.k) * legs.w : k;
    time += dt; bones.hips.updateWorldMatrix(true, false); here.setFromMatrixPosition(bones.hips.matrixWorld);
    if (fresh || here.distanceTo(was) > 0.5) { was.copy(here); lag.set(0, 0, 0); speed.set(0, 0, 0); fresh = false; }
    if (dt > 0) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; lag.sub(V().subVectors(here, was).multiplyScalar(0.7)); was.copy(here); for (let i = 0; i < n; i++) { speed.addScaledVector(lag, -70 * h).multiplyScalar(Math.exp(-7 * h)); lag.addScaledVector(speed, h); } if (lag.length() > 0.035) lag.setLength(0.035); }
    q.setFromRotationMatrix(m.extractRotation(bones.hips.matrixWorld)).invert(); const push = lag.clone().applyQuaternion(q);
    for (let c = 0; c < N; c++) { let k = all; if (legs) {
      const o = c / N * Math.PI * 2, front = clamp((Math.cos(o) + 0.25) / 0.5, 0, 1), left = clamp(0.5 + Math.sin(o) * 1.2, 0, 1), own = n => mix((legs.rear ?? low)[n], mix(legs.R[n], legs.L[n], left), front); k = mix(all, own('k'), legs.w); turned.setFromAxisAngle(ACROSS, mix(lap, own('lap'), legs.w));
    } for (let i = 1; i < 4; i++) {
      const a = dir0.copy(rest[c][i]).sub(top[c]), b = dir1.copy(sit[c][i]).sub(joint).applyQuaternion(turned).add(joint).sub(top[c]), la = a.length(), lb = b.length(); a.divideScalar(la); b.divideScalar(lb);
      const w = Math.acos(clamp(a.dot(b), -1, 1)), s = Math.sin(w), p = now[c][i]; if (s < 1e-4) p.copy(a); else p.copy(a).multiplyScalar(Math.sin((1 - k) * w) / s).addScaledVector(b, Math.sin(k * w) / s);
      p.multiplyScalar(mix(la, lb, k)).add(top[c]);
      const free = sway * (i / 3) ** 1.5 * (1 - 0.92 * k), breeze = 0.0035 * Math.sin(time * 1.1 - c * 0.52 - i * 0.5) * free, out = c / N * Math.PI * 2; p.addScaledVector(push, free); p.x += Math.sin(out) * breeze; p.z += Math.cos(out) * breeze;
    } }
    if (Math.max(all, held) > 0.02) hold(); stride(walk, legs ? legs.back ?? 1 : walk);
    for (let c = 0; c < N; c++) for (let i = 1; i < 4; i++) { const b = bones[`skirt${c}_${i}`]; b.position.copy(now[c][i]); b.quaternion.copy(basis(now, c, i)).multiply(flat[c][i]); }
  }
  return { update, reset() { fresh = true; }, now, sit, rest };
}
