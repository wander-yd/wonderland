// 百褶長裙怎麼擺動。
// Her long pleated skirt: a net of columns with knots down each, hung from the hips.
// It hangs round a line that runs down the middle of both legs. When she sits, that line bends at the hips and the knees,
// and the cloth goes with it: flat over the lap, on the seat below, down in front of the seat. A small lag makes it sway.
import * as THREE from 'three';
import { createStride } from '../stride.js';
import { clamp, mix } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, N = 64, FROM = -0.2;

// size: how much larger she is than she was modeled.
export function createSkirt({ bones, at }, waist, ROWS, size = 1) {
  const C = waist.length, hips = at.hips, mid = n => at[n + 'L'].clone().add(at[n + 'R']).multiplyScalar(0.5).sub(hips), hip = mid('upperLeg'), knee = mid('lowerLeg'), foot = mid('foot'), thigh = hip.distanceTo(knee), shin = knee.distanceTo(foot), LONG = thigh + shin + 0.05;
  const top = waist.map(p => V(...p).sub(hips)), rest = top.map((t, c) => [t, ...Array.from({ length: ROWS }, (_, i) => at[`skirt${c}_${i + 1}`].clone().sub(hips))]), now = rest.map(c => c.map(p => p.clone()));
  const m = new THREE.Matrix4(), basis = (col, c, i) => { const down = col[c][Math.min(i + 1, ROWS)].clone().sub(col[c][i - 1]).normalize(), side = col[(c + 1) % C][i].clone().sub(col[(c + C - 1) % C][i]), out = V().crossVectors(down, side).normalize(); side.crossVectors(out, down).normalize(); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(side, out, down)); };
  const flat = rest.map((col, c) => col.map((_, i) => i ? basis(rest, c, i).invert() : null));
  const line = Array.from({ length: N + 1 }, () => ({ y: 0, z: 0, a: 0 })), step = (LONG - FROM) / N, q = new THREE.Quaternion(), qk = new THREE.Quaternion(), d = V(), lag = V(), was = V(), speed = V(), here = V(), push = V(); let fresh = true, time = 0;
  const stride = createStride({ bones }, now, [0.085, 0.07, 0.1, 0.1].map(v => v * size)), along = quat => { d.set(0, -1, 0).applyQuaternion(quat); return Math.atan2(d.z, -d.y); };
  // k: 0 standing, 1 sitting. sway: how lively the cloth is. under: height of the seat over the hips' frame, edge: how far forward it reaches; both in the hips' own axes, or null.
  // walk: how far into a stride she is, 0 standing still.
  function update(dt, k, sway = 1, seat = null, walk = 0) {
    let a1 = 0, a2 = 0; for (const s of ['L', 'R']) { q.copy(bones['upperLeg' + s].quaternion); a1 += along(q) / 2; qk.copy(q).multiply(bones['lowerLeg' + s].quaternion); a2 += along(qk) / 2; }
    a1 *= sm(k, 0, 0.12); a2 *= sm(k, 0, 0.12);           // small steps under the skirt do not move it
    let y = hip.y, z = hip.z; for (let i = 0; i <= N; i++) { const s = FROM + i * step, L = line[i]; L.a = a1 * sm(s, -0.10, 0.12) + (a2 - a1) * sm(s, thigh - 0.09, thigh + 0.11); }
    const i0 = Math.round(-FROM / step); for (const dir of [1, -1]) { let y1 = y, z1 = z; for (let i = i0; i >= 0 && i <= N; i += dir) { const L = line[i]; L.y = y1; L.z = z1; y1 -= Math.cos(L.a) * step * dir; z1 += Math.sin(L.a) * step * dir; } }
    time += dt; bones.hips.updateWorldMatrix(true, false); here.setFromMatrixPosition(bones.hips.matrixWorld);
    if (fresh || here.distanceTo(was) > 0.5) { was.copy(here); lag.set(0, 0, 0); speed.set(0, 0, 0); fresh = false; }
    if (dt > 0) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; lag.sub(push.subVectors(here, was).multiplyScalar(0.5)); was.copy(here); for (let i = 0; i < n; i++) { speed.addScaledVector(lag, -45 * h).multiplyScalar(Math.exp(-5 * h)); lag.addScaledVector(speed, h); } if (lag.length() > 0.05) lag.setLength(0.05); }
    push.copy(lag).applyQuaternion(q.setFromRotationMatrix(m.extractRotation(bones.hips.matrixWorld)).invert());
    for (let c = 0; c < C; c++) {
      const a = c / C * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a);
      for (let i = 1; i <= ROWS; i++) {
        const p0 = rest[c][i], s = hip.y - p0.y, f = clamp((s - FROM) / step, 0, N - 0.001), j = Math.floor(f), u = f - j, A = line[j], B = line[j + 1], ang = mix(A.a, B.a, u); let x = p0.x, n = p0.z - hip.z;
        const g = clamp(s / thigh, 0, 1), h = clamp((s - thigh) / shin, 0, 1), e = k * sm(s, -0.06, 0.10);      // sitting: a flat, rounded section round both thighs, opening again below the knees
        const wide = mix(mix(0.165, 0.150, g), 0.225, h) * size, front = mix(mix(0.095, 0.070, g), 0.150, h) * size, back = mix(0.085, 0.10, h) * size; x = mix(x, wide * pw(sn, 0.75), e); n = mix(n, cs > 0 ? front * cs ** 0.45 : -back * (-cs) ** 0.6, e);
        const p = now[c][i]; p.set(x, mix(A.y, B.y, u) + Math.sin(ang) * n, mix(A.z, B.z, u) + Math.cos(ang) * n);
        const free = sway * (i / ROWS) ** 1.6 * (1 - 0.85 * k), breeze = 0.006 * Math.sin(time * 0.9 - a - i * 0.4) * free; p.addScaledVector(push, free); p.x += sn * breeze; p.z += cs * breeze;
        if (seat) { const over = p.y - seat.y, ahead = p.z - seat.z; if (over < 0 && ahead < 0 && Math.abs(p.x) < seat.wide) { if (-over < -ahead || s < thigh * 0.75) p.y = seat.y; else p.z = seat.z; } }
      }
    }
    // Between a knot on the seat and one that hangs in front of it the cloth goes round the edge, not through it.
    if (seat) for (const col of now) for (let i = ROWS - 1; i; i--) { const p = col[i], next = col[i + 1]; if (Math.abs(p.y - seat.y) < 1e-6 && next.y < seat.y - 0.01 && next.z >= seat.z - 1e-6 && Math.abs(p.x) < seat.wide) p.z = Math.max(p.z, seat.z); }
    stride(walk);
    for (let c = 0; c < C; c++) for (let i = 1; i <= ROWS; i++) { const b = bones[`skirt${c}_${i}`]; b.position.copy(now[c][i]); b.quaternion.copy(basis(now, c, i)).multiply(flat[c][i]); }
  }
  return { update, reset() { fresh = true; }, now, thigh, shin };
}
