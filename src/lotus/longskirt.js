// 禮服的落地長裙怎麼擺動。
// A skirt down to the floor: a net of 12 columns round her with a knot at every row, all hanging on the hips.
// Standing, every knot is where it was modeled. Sitting, the cloth is a closed tube along both thighs and down over the shins to the floor.
// Kneeling, it goes over the lap and round her feet, and what is left lies on the floor around her. So her legs are covered in every pose.
// Everything is worked out in her own upright frame: x to her left, y up from the floor she is on, z ahead.
import * as THREE from 'three';
import { createStride } from '../stride.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, LOW = 0.014, POOL = 0.045;

export function createLongSkirt({ bones, at, group }, waist, rows, { across = 1 } = {}) {
  const N = waist.length, n = rows.length - 1, hips = at.hips, A = waist.map((_, c) => c / N * Math.PI * 2), rest = waist.map((p, c) => [V(...p).sub(hips), ...Array.from({ length: n }, (_, i) => at[`skirt${c}_${i + 1}`].clone().sub(hips))]);
  const long = rest.map(col => col.map((_, i) => col.slice(1, i + 1).reduce((s, p, j) => s + p.distanceTo(col[j]), 0)));      // how much cloth hangs above each knot
  const m = new THREE.Matrix4(), basis = (col, c, i, out) => {
    const down = V().subVectors(col[c][Math.min(i + 1, n)], col[c][i - 1]).normalize(), side = V().subVectors(col[(c + 1) % N][i], col[(c + N - 1) % N][i]), up = V().crossVectors(down, side); if (up.lengthSq() < 1e-10) up.set(Math.sin(A[c]), 0, Math.cos(A[c])); up.normalize(); side.crossVectors(up, down).normalize(); return out.setFromRotationMatrix(m.makeBasis(side, up, down));
  };
  const flat = rest.map((col, c) => col.map((_, i) => i ? basis(rest, c, i, new THREE.Quaternion()).invert() : null)), now = rest.map(c => c.map(p => p.clone())), goal = rest.map(c => c.map(() => V()));
  const inv = new THREE.Matrix4(), J = {}, read = name => (J[name] ??= V()).setFromMatrixPosition(bones[name].matrixWorld).applyMatrix4(inv), mid = (n, out) => out.addVectors(read(n + 'L'), read(n + 'R')).multiplyScalar(0.5);
  const H = V(), K = V(), F = V(), T = V(), t = V(), u = V(), d = V(), f = V(), hipQ = new THREE.Quaternion(), hipP = V();
  const walk = (pts, col, c, slack) => {                    // lays the column's cloth along a line of points
    let j = 0, gone = 0, seg = pts[0].distanceTo(pts[1]); goal[c][0].copy(pts[0]);
    for (let i = 1; i <= n; i++) { const want = long[c][i] * slack; while (gone + seg < want && j < pts.length - 2) { gone += seg; j++; seg = pts[j].distanceTo(pts[j + 1]); } goal[c][i].lerpVectors(pts[j], pts[j + 1], clamp((want - gone) / Math.max(seg, 1e-6), 0, 1)); }
  };
  function sitting(c, seat) {
    const sn = Math.sin(A[c]), cs = Math.cos(A[c]), x = pw(sn, 0.7), top = cs > 0, w = top ? cs ** 0.4 : -((-cs) ** 0.6), LT = H.distanceTo(K), LS = K.distanceTo(F);
    const thigh = g => { const p = V().copy(H).addScaledVector(t, LT * g).addScaledVector(u, w * (top ? mix(0.125, 0.10, g) : mix(0.075, 0.09, g)) * across); p.x = x * mix(0.178, 0.16, g) * across; p.y = Math.max(p.y, seat.h + 0.012); return p; };
    const shin = g => { const p = V().copy(K).addScaledVector(d, LS * g).addScaledVector(f, w * (top ? mix(0.09, 0.19, g ** 1.5) : mix(0.10, 0.13, g)) * across); p.x = x * mix(0.165, 0.27, g ** 1.3) * across; p.y = Math.max(p.y, LOW); return p; };
    const pts = [now[c][0]];
    if (cs < -0.3) { const b = (-cs) ** 0.6; pts.push(V(x * 0.185 * across, H.y + 0.05, H.z - 0.155 * b * across), V(x * 0.185 * across, Math.max(H.y - 0.035, seat.h + 0.012), H.z - 0.14 * b * across), thigh(0)); }      // round behind her before it goes under
    pts.push(thigh(0.3), thigh(0.6), thigh(0.9));
    if (top) pts.push(V().copy(K).addScaledVector(u, 0.085 * w * across).addScaledVector(f, 0.07 * w * across).setX(x * 0.165 * across));
    pts.push(shin(0.2), shin(0.45), shin(0.7), shin(1)); const e = pts[pts.length - 1], floor = V(e.x * 1.06, LOW, e.z + 0.02 * w), far = top ? 0.4 : 0.05; pts.push(floor, V(floor.x + sn * far, LOW, floor.z + Math.max(cs, 0) * far)); walk(pts, c, c, 1);
  }
  function kneeling(c) {
    const sn = Math.sin(A[c]), cs = Math.cos(A[c]), ahead = K.z + 0.125 * across, behind = Math.min(T.z, F.z, H.z - 0.17) - 0.06, z0 = mix(behind, ahead, 0.5), hw = 0.20 * across, half = (ahead - behind) / 2, ex = hw * pw(sn, 0.6), ez = z0 + half * pw(cs, 0.6), LT = H.distanceTo(K);
    const high = cs > 0 ? mix(0.15, K.y + 0.105 * across, cs) : mix(0.15, Math.max(0.13, T.y + 0.075), -cs), pts = [now[c][0]];
    if (cs > 0.3) for (const g of [0.35, 0.7]) pts.push(V().copy(H).addScaledVector(t, LT * g).addScaledVector(u, mix(0.125, 0.105, g) * cs ** 0.4 * across).setX(pw(sn, 0.7) * mix(0.18, 0.19, g) * across));
    else if (cs > -0.3) pts.push(V(ex * 0.95, H.y + 0.01, mix(H.z, ez, 0.4)));
    else pts.push(V(ex * 0.9, H.y + 0.02, H.z - 0.18 * -cs * across), V(ex * 0.95, mix(high, H.y, 0.35), mix(H.z - 0.19, ez, 0.45)));
    pts.push(V(ex, high, ez), V(ex + sn * 0.035, POOL + 0.03, ez + cs * 0.035), V(ex + sn * 0.09, POOL, ez + cs * 0.09), V(ex + sn * 0.5, POOL, ez + cs * 0.5)); walk(pts, c, c, 1);
    for (let i = 1; i <= n; i++) { const p = goal[c][i]; if (p.y < POOL + 0.005) { p.y -= 0.022 * (i / n) ** 4; p.x = ex + (p.x - ex) * 0.5; p.z = ez + (p.z - ez) * 0.5; } }      // on the floor the cloth lies in folds
  }
  // While she goes down or gets up the legs push the cloth out ahead of them.
  const E = V();
  function hold(lap, knee, shin = 0.09, foot = 0.075, back = 0, own = false) {      // back: the cloth behind and under her legs instead of in front of them. own: a thigh only lifts the cloth that lies on it, never the hem that hangs below; for legs that go different ways, as in a crouching step
    for (const s of ['L', 'R']) for (const [a, b, r0, r1] of [['upperLeg' + s, 'lowerLeg' + s, lap, knee], ['lowerLeg' + s, 'foot' + s, shin, foot]]) {
      const p0 = J[a], p1 = J[b], ax = V().subVectors(p1, p0), len = ax.length(); ax.divideScalar(len); const out = V(0, ax.z, -ax.y); if (a[0] === 'l' && (out.z < -0.2 || out.y < -0.35)) continue; if (own && a[0] === 'l') out.y = 0; out.normalize(); if (back) out.negate();
      for (let pass = 0; pass < 2; pass++) for (let q = back ? 3.5 : -3; q < (back ? 9 : 3); q += 0.5) for (let i = 1; i < n; i += 0.5) {
        const c0 = (Math.floor(q) + N) % N, c1 = (c0 + 1) % N, fc = q - Math.floor(q), i0 = Math.floor(i), fi = i - i0; if (own && a[0] === 'u' && mix(long[c0][i0], long[c0][i0 + 1], fi) > len + 0.04) break; const k = [[c0, i0, (1 - fc) * (1 - fi)], [c1, i0, fc * (1 - fi)], [c0, i0 + 1, (1 - fc) * fi], [c1, i0 + 1, fc * fi]]; E.set(0, 0, 0); let sum = 0; for (const [c, j, w] of k) { E.addScaledVector(now[c][j], w); sum += w * w; }
        E.sub(p0); const g = E.dot(ax) / len, side = E.x, r = mix(r0, r1, clamp(g, 0, 1)) * across; if (g < 0.05 || g > 1.08 || Math.abs(side) > r) continue; const lack = r * Math.sqrt(1 - (side / r) ** 2) - E.dot(out); if (lack > 0 && lack < (own ? 0.2 : 0.35)) for (const [c, j, w] of k) now[c][j].addScaledVector(out, lack * w / sum);
      }
    }
  }
  const stride = createStride({ bones }, now, [0.11, 0.12, 0.13, 0.12].map(v => v * across));
  const lag = V(), was = V(), speed = V(), here = V(), push = V(), r = V(), g = V(), q = new THREE.Quaternion(), turned = new THREE.Quaternion(), back = new THREE.Quaternion(); let fresh = true, time = 0;
  // k: 0 standing, 1 seated. seat: { h, pose } or null. walk: how far into a stride she is, 0 standing still.
  function update(dt, k, sway = 1, seat = null, walk = 0) {
    const hang = seat?.pose === 'lie' ? 0 : 0.75;                // lying down, the cloth lies along her legs instead of hanging
    time += dt; inv.copy(group.matrixWorld).invert(); here.setFromMatrixPosition(bones.hips.matrixWorld); hipP.copy(bones.hips.position); hipQ.copy(bones.hips.quaternion); back.copy(hipQ).invert();
    if (fresh || here.distanceTo(was) > 0.5) { was.copy(here); lag.set(0, 0, 0); speed.set(0, 0, 0); fresh = false; }
    if (dt > 0) { const m = Math.max(1, Math.ceil(dt * 120)), h = dt / m; lag.sub(g.subVectors(here, was).multiplyScalar(0.7)); was.copy(here); for (let i = 0; i < m; i++) { speed.addScaledVector(lag, -60 * h).multiplyScalar(Math.exp(-6 * h)); lag.addScaledVector(speed, h); } if (lag.length() > 0.05) lag.setLength(0.05); }
    push.copy(lag).applyQuaternion(q.copy(group.quaternion).invert());
    for (let c = 0; c < N; c++) now[c][0].copy(rest[c][0]).applyQuaternion(hipQ).add(hipP);
    const on = seat && k > 0.001; if (on) {
      mid('upperLeg', H); mid('lowerLeg', K); mid('foot', F); mid('toe', T); t.subVectors(K, H).setX(0).normalize(); u.set(0, t.z, -t.y); d.subVectors(F, K).setX(0).normalize(); f.set(0, -d.y > 0 ? d.z : 0, -d.y).normalize(); f.set(0, d.z, -d.y);
      for (let c = 0; c < N; c++) seat.pose === 'kneel' ? kneeling(c) : sitting(c, seat);
    }
    for (let c = 0; c < N; c++) {
      const sn = Math.sin(A[c]), cs = Math.cos(A[c]);
      for (let i = 1; i <= n; i++) {
        const p = now[c][i], free = sway * (i / n) ** 1.5 * (1 - 0.95 * k), breeze = 0.005 * Math.sin(time * 1.1 - c * 0.52 - i * 0.4) * free; r.copy(rest[c][i]).applyQuaternion(q.copy(hipQ).slerp(turned.identity(), hang * i / n)).add(hipP);
        if (on) { r.sub(now[c][0]); g.copy(goal[c][i]).sub(now[c][0]); const la = r.length(), lb = Math.max(g.length(), 1e-4); r.divideScalar(la); g.divideScalar(lb); const w = Math.acos(clamp(r.dot(g), -1, 1)), s = Math.sin(w); if (s < 1e-3) p.copy(k > 0.5 ? g : r); else p.copy(r).multiplyScalar(Math.sin((1 - k) * w) / s).addScaledVector(g, Math.sin(k * w) / s); p.multiplyScalar(mix(la, lb, k)).add(now[c][0]); } else p.copy(r);
        p.x += push.x * free + sn * breeze; p.z += push.z * free + cs * breeze;
        const least = seat?.pose === 'kneel' ? mix(LOW, POOL + 0.02 * Math.max(0, Math.cos(A[c])) ** 2 - 0.024 * (i / n) ** 4, k) : LOW; if (p.y < least) { const lack = least - p.y; p.y = least; p.x += sn * lack * 0.5; p.z += cs * lack * 0.5; }
      }
    }
    if (on) { seat.pose === 'kneel' ? hold(0.12, 0.12) : (hold(0.115, 0.095, 0.09, 0.075, 0, seat.own), hold(0.075, 0.09, 0.09, 0.06, 1)); if (seat.pose === 'kneel') for (let c = 0; c < N; c++) for (let i = 1; i <= n; i++) now[c][i].y = Math.max(now[c][i].y, mix(LOW, POOL + 0.02 * Math.max(0, Math.cos(A[c])) ** 2 - 0.024 * (i / n) ** 4, k)); }
    for (const col of now) for (const p of col) p.sub(hipP).applyQuaternion(back);
    stride(walk);
    for (let c = 0; c < N; c++) for (let i = 1; i <= n; i++) { const b = bones[`skirt${c}_${i}`]; b.position.copy(now[c][i]); basis(now, c, i, b.quaternion).multiply(flat[c][i]); }
  }
  return { update, reset() { fresh = true; }, now, rest };
}
