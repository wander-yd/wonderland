// 衣服怎麼跟着身體慢一拍：裙擺、外套下擺和寬袖。
// Loose cloth lags behind. A hem hangs from the hips and a wide sleeve from the forearm; each has one lag, and the vertex shader bends everything that hangs from it,
// the more the lower a point hangs. All layers follow the same lag, so a skirt does not come through the coat over it. Cloth only leaves the body, it is never pressed into it,
// and where a leg reaches further out than the hem, the hem is laid around the leg.
// It costs no bones: what a point is part of is worked out once, when a piece is made, from its shape and its bones, so new and brought clothes need no numbers.
import * as THREE from 'three';
import { clamp, smoothstep } from '../maths.js';

// 可以改：SPRING 是布多快跟上來，SLOW 是多快停止擺動，AIR 是空氣拖住布多少（走路時往後飄），MOST 是下擺最多斜多少，TURN 是轉身時最多扭多少，SLEEVE 是寬袖最多擺多少（1 是碰到手臂為止）。
const SPRING = 70, SLOW = 5, AIR = 1.6, MOST = 0.34, TURN = 0.45, SLEEVE = 0.75;
// 可以改：HEAVY 是全濕的布少擺多少（0 是照樣擺，1 是完全不擺）。
const HEAVY = 0.55;
// 可以改：LEG 是小腿連鞋子算多粗（公尺），布會繞在外面。
const LEG = 0.075;
const STEP = 1 / 90, ARM = 0.062;                 // metres from the middle of a forearm where a sleeve begins to be wide

// pos: the points of a piece, names: the bone each follows most, at: where the joints are. legs: known to be trousers.
// Returns for each point how far it hangs below the hips, and how far off the left and the right forearm; or null when nothing is loose.
export function looseness(pos, names, at, { legs = false } = {}) {
  const n = pos.length / 3, out = new Float32Array(n * 3), top = at.hips.y - 0.01, split = at.upperLegL.y - 0.14, p = new THREE.Vector3(), line = new THREE.Vector3(); let some = false, low = false, middle = false;
  for (let i = 0; i < n; i++) if (pos[i * 3 + 1] < split) { low = true; if (Math.abs(pos[i * 3]) < 0.012) middle = true; }
  const hangs = !legs && (!low || middle);      // two legs have nothing in the middle
  for (let i = 0; i < n; i++) {
    p.fromArray(pos, i * 3); const b = names[i], arm = /^(lowerArm|hand|cuff)/.test(b) ? b.match(/[LR]/)?.[0] : null;
    if (arm) { const e = at['lowerArm' + arm], h = at['hand' + arm]; line.copy(h).sub(e); const t = p.sub(e).dot(line) / line.lengthSq(), off = p.addScaledVector(line, -t).length() - ARM; if (off > 0) { out[i * 3 + (arm === 'L' ? 1 : 2)] = off * smoothstep(0.1, 0.6, t); some = true; } }
    else if (hangs && p.y < top && !/^(shoulder|upperArm|elbow|finger|thumb)/.test(b)) { out[i * 3] = top - p.y; some = true; }
  }
  return some ? out : null;
}

// Beside a leg the cloth lies around it. The legs of a walker go apart to the front and the back, and the cloth between them would hang straight through the shins.
// So the cloth at somebody's sides moves sideways, as far as each leg reaches at that height, in a soft bulge that is wider than the leg.
// Which cloth is at the side changes with every step: the front of a skirt turns to the side of the leg that is behind. `rest` is where a point is modelled, seen from the hips; the stride turns that,
// but only between the legs; what hangs on a leg goes with it.
// It stays a sideways push: away from the middle it would pull the folds apart.
// Every point of a skirt asks this in every picture, so both legs are worked out at once and without a choice between them: where a leg is at some height is its hip plus so much for each metre down the thigh and the shin.
// legTop: x and z of the left and the right hip; legThigh, legShin: x and z for each metre down; legHigh: heights of both hips and both knees; legLong: how far down thighs and shins go.
const AROUND = `float aroundLegs(vec3 p, vec2 rest, float under) {
  vec4 down = clamp(legHigh - p.y, vec4(0.0), legLong), leg = legTop + legThigh * down.xxyy + legShin * down.zzww;
  float side = rest.x + rest.y * clamp((leg.w - leg.y) / max(leg.x - leg.z, 0.08), -1.5, 1.5) * (1.0 - smoothstep(0.04, 0.1, abs(rest.x))); side *= inversesqrt(max(side * side + rest.y * rest.y, 0.0004)); float way = sign(side);
  vec2 off = (p.z - leg.yw) * ${(1 / (LEG * 2.1)).toFixed(3)}, bulge = max(1.0 - off * off, 0.0), need = (leg.xz - p.x) * way + ${LEG.toFixed(3)} - under, foot = legHigh.zw - legLong.zw;
  need = 0.5 * (need + sqrt(need * need + 0.0004)); need = 0.13 - 0.13 * exp(need * ${(-1 / 0.13).toFixed(3)});      // never very far: what is on the other side of a leg hangs in front of it or behind it. Layers keep their order
  need *= bulge * bulge * (3.0 - 2.0 * bulge) * smoothstep(foot - 0.12, foot, p.yy); return way * max(need.x, need.y) * smoothstep(0.15, 0.7, abs(side));
}`;

export function createSway({ group, bones, at }) {
  const hem = { value: new THREE.Vector4() }, mid = { value: new THREE.Vector3() }, legs = Object.fromEntries(['legTop', 'legThigh', 'legShin', 'legHigh', 'legLong'].map(n => [n, { value: new THREE.Vector4() }])), where = Array.from({ length: 6 }, () => new THREE.Vector3()), around = { value: 0 }, rest = { value: new THREE.Vector2(at.hips.x, at.hips.z) }, sleeve = { L: { value: new THREE.Vector3() }, R: { value: new THREE.Vector3() } };
  // One thing that follows a point: where it is, how fast, and where the point was.
  const follower = () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), last: new THREE.Vector3() }), hips = follower(), arms = { L: follower(), R: follower() }, goal = new THREE.Vector3(), way = new THREE.Vector3(), back = new THREE.Matrix3(), size = new THREE.Vector3(); let wet = 0, fresh = true, yaw = 0, turned = 0, spin = 0;
  function follow(o, dt, steps, air = AIR) {
    const h = dt / steps; way.copy(goal).sub(o.last).divideScalar(dt);
    for (let i = 1; i <= steps; i++) for (const a of ['x', 'y', 'z']) { const to = o.last[a] + (goal[a] - o.last[a]) * i / steps; o.v[a] += ((to - o.at[a]) * SPRING - o.v[a] * air - (o.v[a] - way[a]) * SLOW) * h; o.at[a] += o.v[a] * h; }
    o.last.copy(goal); return way.copy(o.at).sub(goal);
  }
  const soft = (v, most) => v.multiplyScalar(most / (most + v.length())), start = o => { o.at.copy(goal); o.last.copy(goal); o.v.set(0, 0, 0); };
  const arm = s => goal.setFromMatrixPosition(bones['lowerArm' + s].matrixWorld).lerp(way.setFromMatrixPosition(bones['hand' + s].matrixWorld), 0.7), facing = () => Math.atan2(group.matrixWorld.elements[8], group.matrixWorld.elements[10]);
  // Call once a picture. still: 1 while they sit, crouch or lie, where cloth lies on something.
  function update(dt, still = 0) {
    if (!(dt > 0)) return; const steps = Math.min(6, Math.ceil(dt / STEP)), h = Math.min(dt, 0.066); goal.setFromMatrixPosition(bones.hips.matrixWorld);
    if (fresh || goal.distanceTo(hips.last) > 0.6) { start(hips); for (const s of 'LR') { arm(s); start(arms[s]); } yaw = facing(); turned = spin = 0; fresh = false; around.value = 0; hem.value.set(0, 0, 0, 0); for (const s of 'LR') sleeve[s].value.set(0, 0, 0); return; }
    back.setFromMatrix4(group.matrixWorld).invert(); size.setFromMatrixScale(group.matrixWorld); mid.value.copy(goal).applyMatrix4(inside.copy(group.matrixWorld).invert());
    const loose = 1 - still, light = 1 - HEAVY * wet; around.value = loose; for (let i = 0; i < 6; i++) where[i].setFromMatrixPosition(joints[i].matrixWorld).applyMatrix4(inside); laid();
    follow(hips, h, steps); way.y = 0; soft(way.multiplyScalar(3), MOST).applyMatrix3(back).multiplyScalar(loose * light * size.x);
    const f = facing(), step = Math.atan2(Math.sin(f - yaw), Math.cos(f - yaw)); yaw = f; turned -= step; spin += (-turned * SPRING - spin * SLOW * 1.2) * h; turned += spin * h; const t = turned * TURN / (TURN + Math.abs(turned));
    hem.value.set(way.x, Math.min(0.16, Math.abs(spin) * 0.03) * loose * light, way.z, t * loose * light);
    for (const s of 'LR') { arm(s); follow(arms[s], h, steps); soft(way.multiplyScalar(14), SLEEVE).applyMatrix3(back).multiplyScalar(size.x * light); sleeve[s].value.copy(way); }
  }
  function laid() {
    const [a, b, c, d, e, f] = where, long = legs.legLong.value.set(a.y - b.y, d.y - e.y, b.y - c.y, e.y - f.y).max(least); legs.legTop.value.set(a.x, a.z, d.x, d.z); legs.legHigh.value.set(a.y, d.y, b.y, e.y);
    legs.legThigh.value.set((b.x - a.x) / long.x, (b.z - a.z) / long.x, (e.x - d.x) / long.y, (e.z - d.z) / long.y); legs.legShin.value.set((c.x - b.x) / long.z, (c.z - b.z) / long.z, (f.x - e.x) / long.w, (f.z - e.z) / long.w);
  }
  const least = new THREE.Vector4(0.05, 0.05, 0.05, 0.05), inside = new THREE.Matrix4(), joints = ['L', 'R'].flatMap(s => ['upperLeg', 'lowerLeg', 'foot'].map(b => bones[b + s]));
  // Adds the bend to a material. The mesh needs the attribute `loose` (looseness above).
  // under: how far it lies below other layers (the lining of a skirt), so that it stays below.
  function add(m, under = 0) {
    const first = m.onBeforeCompile, key = m.customProgramCacheKey(), below = { value: new THREE.Vector2(under, under > 0.02 && m.side === THREE.DoubleSide ? 0.05 : 0) };
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r); s.uniforms.swayUnder = below; s.vertexShader = s.vertexShader.replace('+ deep;', '+ deep + swayUnder.y * min(1.0, loose.x * 4.0);');      // a lining has fewer points than the skirt over it and bends in other places
      s.uniforms.swayHem = hem; s.uniforms.swayMid = mid; Object.assign(s.uniforms, legs); s.uniforms.swayAround = around; s.uniforms.swayRest = rest; s.uniforms.swayL = sleeve.L; s.uniforms.swayR = sleeve.R;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 loose; uniform vec4 swayHem; uniform vec3 swayMid, swayL, swayR; uniform vec4 legTop, legThigh, legShin, legHigh, legLong; uniform vec2 swayRest, swayUnder; uniform float swayAround;\n${AROUND}`)
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>\nif (loose.x > 0.0) { vec2 out2 = transformed.xz - swayMid.xz; out2 *= inversesqrt(max(dot(out2, out2), 0.0004)); float low = loose.x * (0.8 + 0.5 * loose.x); vec2 go = swayHem.xz * low;
  go += out2 * (swayHem.y * low - min(dot(go, out2), 0.0) * 0.92); transformed.xz += go + vec2(out2.y, -out2.x) * (swayHem.w * low * 0.35);
  if (swayAround > 0.0) transformed.x += aroundLegs(transformed, position.xz - swayRest, swayUnder.x) * smoothstep(0.03, 0.25, loose.x) * swayAround;
} else transformed += swayL * loose.y + swayR * loose.z;`);
    };
    m.customProgramCacheKey = () => key + ' sway';
  }
  return { update, add, set wet(k) { wet = k; }, hem: hem.value, sleeve, still() { fresh = true; around.value = 0; hem.value.set(0, 0, 0, 0); for (const s of 'LR') sleeve[s].value.set(0, 0, 0); } };
}
export const stillness = (share, thighs) => clamp(Math.max(share, smoothstep(0.5, 1.1, thighs)));
