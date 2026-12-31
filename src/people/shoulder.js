// 肩膀：抬起手臂時，袖子和身體像同一塊布一起動，鎖骨也跟着抬。
// Shoulders on which sleeve and body are one skin. The heavy part is worked out once by tools/shoulders.mjs and kept in a file beside the person's model (measures.js, joined):
// the same clothes with finer cloth round the joint and other shares of the bones, and how far each point has to move in the poses an arm can take, so that the shoulder keeps its volume.
// Only for the outfit it was made for. In anything else, on the lowest level and in a changed build, the clothes are the ones of the model.
//
//   const s = createShoulder(fig, motion, joined)      motion.shoulder
//   s.wear(on)          whether that outfit is on, s.detail(level); it loads itself the first time both allow it, s.ready
//   s.raise('L')        in a picture, once an arm is where it should be: the collar bone takes its share. The arm still points the same way, but the hand is a little higher, so an arm that reaches for something is solved once more
//   s.lower('L')        takes that back, for whoever reads the arm before moving it again
//   s.follow()          last of all: the helper bones, and what the cloth has to move
import * as THREE from 'three';
import { open } from '../model.js';
import { turn } from '../turns.js';
import { halves } from '../bytes.js';
import { clamp, D } from '../maths.js';

// 可以改：抬手時鎖骨分到幾成（SHARE），從幾度開始（FROM）。改了要重新執行 node tools/shoulders.mjs。
export const SHARE = 0.27, FROM = 30;
// A helper next to the joint lags behind the arm once it is over 60 degrees; two more take a tenth and about half of the arm's twist.
const LAG = { from: 60 * D, by: 0.6, soft: 9 * D }, ROLL = [0.1, 0.55], CAP = 0.02, HELPERS = ['_half', '_swing', '_mid'], ACROSS = 256, BEHIND = 0.002;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), smooth = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const lags = a => a < 1e-4 ? 1 : (a - LAG.by * LAG.soft * Math.log(1 + Math.exp((a - LAG.from) / LAG.soft))) / a, angle = q => 2 * Math.acos(Math.min(1, Math.abs(q.w)));

// How much of each set of numbers belongs to a direction of the arm: known in the poses it was worked out in, nothing at rest, by distance in between, so nothing shoots over.
function weigher(rest, dirs, C) {
  const zero = [rest], q = Q(); for (const a of [0, 90, 180, 270]) { const ax = V(Math.cos(a * D), 0, Math.sin(a * D)); ax.addScaledVector(rest, -ax.dot(rest)).normalize(); zero.push(rest.clone().applyQuaternion(q.setFromAxisAngle(ax, 18 * D))); }
  const pts = [...dirs.map(d => V(...d)), ...zero], n = pts.length, A = pts.map(a => [...pts.map(b => a.angleTo(b)), ...C.map(() => 0)]); dirs.forEach((_, k) => C.forEach((c, r) => { A[k][n + r] = c[k]; }));
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; for (let k = i; k < n + C.length; k++) A[i][k] /= d;
    for (let r = 0; r < n; r++) { const f = r !== i && A[r][i]; if (f) for (let k = i; k < n + C.length; k++) A[r][k] -= f * A[i][k]; }
  }
  return (d, out, at) => { for (let r = 0; r < C.length; r++) out[at + r] = 0; for (let k = 0; k < n; k++) { const w = pts[k].angleTo(d); for (let r = 0; r < C.length; r++) out[at + r] += w * A[k][n + r]; } };
}

export function createShoulder(fig, motion, { file }) {
  const { group, bones, at } = fig, first = group.children.find(o => o.isSkinnedMesh), { skeleton } = first, helpers = {}, on = { value: 0 }; let worn = false, allowed = false, asked = null, sewn = null, given = false;
  for (const s of 'LR') {
    const up = bones['upperArm' + s], inverse = skeleton.boneInverses[skeleton.bones.indexOf(up)];
    helpers[s] = HELPERS.map(n => { const b = new THREE.Bone(); b.name = up.name + n; b.position.copy(up.position); up.parent.add(b); skeleton.bones.push(b); skeleton.boneInverses.push(inverse.clone()); return b; });
  }
  skeleton.dispose(); skeleton.init(); group.updateMatrixWorld(true);

  // ---- in every picture
  const u = V(), k = V(), ax = V(), q = Q(), t = Q(), one = Q(), was = Q(), DOWN = V(0, -1, 0), moved = { L: null, R: null };
  const pointing = s => u.copy(bones['lowerArm' + s].position).normalize().applyQuaternion(bones['upperArm' + s].quaternion).applyQuaternion(bones['shoulder' + s].quaternion);
  const turnCollar = (s, by) => { const sh = bones['shoulder' + s], up = bones['upperArm' + s]; was.copy(sh.quaternion); sh.quaternion.premultiply(by); up.quaternion.premultiply(one.copy(sh.quaternion).invert().multiply(was)); };
  // Returns the turn that keeps an arm pointing where it did, or null if the collar bone stays.
  function raise(s) {
    lower(s); if (!given) return null; pointing(s); k.copy(bones['upperArm' + s].position).normalize().applyQuaternion(bones['shoulder' + s].quaternion);
    const el = u.angleTo(DOWN), want = Math.max(0, (el - FROM * D) * SHARE) * smooth(el, 25 * D, 55 * D); ax.crossVectors(k, u); if (want < 1e-4 || ax.lengthSq() < 1e-6) return null;
    turnCollar(s, moved[s] = Q().setFromAxisAngle(ax.normalize(), Math.min(want, k.angleTo(u) * 0.8))); return one;
  }
  function lower(s) { if (moved[s]) turnCollar(s, moved[s].invert()); moved[s] = null; }
  function follow() {
    moved.L = moved.R = null; if (!given) return;
    for (const s of 'LR') {
      const up = bones['upperArm' + s], [half, ...rolls] = helpers[s], el = pointing(s).angleTo(DOWN); sewn.weigh(s, u);
      ax.copy(bones['lowerArm' + s].position).normalize(); q.setFromUnitVectors(ax, k.copy(ax).applyQuaternion(up.quaternion)); t.copy(q).invert().multiply(up.quaternion); let twist = 2 * Math.atan2(t.x * ax.x + t.y * ax.y + t.z * ax.z, t.w); if (twist > Math.PI) twist -= 2 * Math.PI; if (twist < -Math.PI) twist += 2 * Math.PI;
      rolls.forEach((b, i) => b.quaternion.copy(q).multiply(one.setFromAxisAngle(ax, twist * ROLL[i])));
      half.quaternion.identity().slerp(q, lags(angle(q))); half.position.copy(up.position).addScaledVector(k.set(s === 'L' ? -1 : 1, 0, 0).applyQuaternion(half.quaternion), CAP * smooth(el, 70 * D, 140 * D));
    }
  }

  // ---- the other clothes
  async function load() {
    await fig.finish?.ready; const answer = await fetch(file); if (!answer.ok) throw new Error(`${file.split('/').pop()} ${answer.status}`);
    const data = await open(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), meshes = group.children.filter(o => o.isSkinnedMesh), ink = meshes.find(m => m.name === 'ink'), number = Uint8Array.from(data.bones, n => skeleton.bones.findIndex(b => b.name === n)), swaps = new Map(), extra = new Map();
    for (const p of data.parts) {
      if (p.name === '') continue; await turn(); const m = meshes.filter(o => o.name === p.name)[p.which], old = m?.geometry; if (old?.attributes.position.count !== p.was) throw new Error(`${file}: made for another ${p.name}, run node tools/shoulders.mjs`);
      const g = new THREE.BufferGeometry(), as = (T, k) => new T(p[k].buffer), n = p.pos.length / 6, pos = as(Uint16Array, 'pos'), nor = as(Int16Array, 'nor'), P = new Float32Array(n * 3), N = new Float32Array(n * 3), col = new Float32Array(n * 3), set = (name, a, w, unit) => g.setAttribute(name, new THREE.BufferAttribute(a, w, unit));
      for (let i = 0; i < n * 3; i++) { P[i] = p.lo[i % 3] + pos[i] / 65535 * (p.hi[i % 3] - p.lo[i % 3]); N[i] = nor[i] / 32767; col[i] = (p.col[i] / 255) ** 2; }
      set('position', P, 3); set('normal', N, 3); set('uv', as(Uint16Array, 'uv'), 2, true); set('color', col, 3); set('skinIndex', halves(p.joint.map(j => number[j])), 4); set('skinWeight', as(Uint16Array, 'weight'), 4, true); set('fix', halves(as(Uint16Array, 'fix'), 65535), 2);
      for (const k of ['open', 'crease']) if (p[k] && (k === 'open' || old.attributes.crease)) set(k, p[k], 1, true);
      g.setIndex(new THREE.BufferAttribute(as(Uint32Array, 'idx'), 1)); swaps.set(m, [old, g]); extra.set(m, p);
    }
    await turn(); if (ink) swaps.set(ink, [ink.geometry, outline(meshes, ink, swaps, extra)]);
    const flesh = data.parts.find(p => p.name === ''), w = flow(flesh); for (const m of swaps.keys()) shade(m, w, m === ink);
    return { swaps, weigh: w.weigh, added: w.added };
  }
  // The outline is one mesh with a copy of every part, in their order (figure.js). It is made anew from the finer cloth, so that both have the same points and move alike.
  // thin: how wide the line is there, of its usual width. shy: cloth that folds when the arm goes up; the line keeps further behind it.
  function outline(meshes, ink, swaps, extra) {
    const A = ink.geometry.attributes, list = []; let from = 0, n = 0; for (const m of meshes) if (m !== ink && m.userData.look?.line) { const [old, g] = swaps.get(m) ?? [m.geometry, m.geometry]; list.push({ m, g, from, o: n, p: extra.get(m) }); from += old.attributes.position.count; n += g.attributes.position.count; }
    const F = w => new Float32Array(n * w), to = { position: [F(3), 3], normal: [F(3), 3], color: [F(3), 3], width: [F(1), 1], shy: [F(1), 1], skinIndex: [halves(n * 4), 4], skinWeight: [new Uint16Array(n * 4), 4, true], fix: [halves(n * 2, 65535), 2], ...(A.back && { back: [F(1), 1] }) }, idx = [];
    for (const { g, from, o, p } of list) {
      const B = g.attributes, c = B.position.count, W = B.skinWeight, full = 65535 / (W.array instanceof Uint8Array ? 255 : 65535); to.position[0].set(B.position.array, o * 3); to.normal[0].set(B.normal.array, o * 3); to.skinIndex[0].set(B.skinIndex.array, o * 4); if (B.fix) to.fix[0].set(B.fix.array, o * 2); for (let i = 0; i < c * 4; i++) to.skinWeight[0][o * 4 + i] = W.array[i] * full;
      for (let v = 0; v < c; v++) { for (let i = 0; i < 3; i++) to.color[0][(o + v) * 3 + i] = A.color.array[from * 3 + i]; to.width[0][o + v] = A.width.array[from] * (p ? p.thin[v] / 255 : 1); if (A.back) to.back[0][o + v] = A.back.array[from]; if (p) to.shy[0][o + v] = p.shy[v] / 255; }
      const I = g.index.array, end = p ? p.lined : I.length; for (let i = 0; i < end; i += 3) if (!p || p.thin[I[i]] > 5 || p.thin[I[i + 1]] > 5 || p.thin[I[i + 2]] > 5) idx.push(I[i] + o, I[i + 1] + o, I[i + 2] + o);
    }
    const g = new THREE.BufferGeometry(); for (const n in to) g.setAttribute(n, new THREE.BufferAttribute(...to[n])); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
  }
  // The movements, one small picture of numbers: a row for each point (fix, counted from 1) with `rank` movements, as many turns of its direction, which shoulder it is, and how folded the cloth is there.
  function flow({ rank, joints, move, dir, fold }) {
    const a = new Int16Array(move.buffer), b = new Int16Array(dir.buffer), total = fold.length, wide = Math.ceil((6 * rank + 2) / 4), tex = new Float32Array(ACROSS * wide * Math.ceil(total / ACROSS) * 4), bent = { value: new Float32Array(joints.length * rank) }; let row = 0;
    // The numbers stand one kind after the other: all x of the first movement, then all y.
    joints.forEach((j, i) => { for (let v = 0; v < j.many; v++, row++) { const o = row * wide * 4; for (let c = 0; c < 3 * rank; c++) { tex[o + c] = a[c * total + row] * j.move; tex[o + 3 * rank + c] = b[c * total + row] * j.dir; } tex[o + 6 * rank] = i; tex[o + 6 * rank + 1] = fold[row] / 255; } });
    const map = new THREE.DataTexture(tex, ACROSS * wide, tex.length / 4 / (ACROSS * wide), THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
    const mirror = (s, d) => { d.x *= Math.sign(at['upperArm' + s].x); return d; }, ways = joints.map(({ side, dirs, C }) => weigher(mirror(side, bones['lowerArm' + side].position.clone().normalize()), dirs, C)), d = V();
    return { map, bent, rank, wide, count: joints.length, weigh(s, way) { joints.forEach((j, i) => { if (j.side === s) ways[i](mirror(s, d.copy(way)), bent.value, i * rank); }); },
      // For checks: how far a point is moved, as the graphics card does it.
      added(fix, v, out) { out.set(0, 0, 0); for (let c = 0; c < 2; c++) { const f = fix.getComponent(v, c); if (!f) continue; const o = (f - 1) * wide * 4, j = tex[o + 6 * rank] * rank; for (let r = 0; r < rank; r++) for (let i = 0; i < 3; i++) out.setComponent(i, out.getComponent(i) + tex[o + r * 3 + i] * bent.value[j + r]); } return out; } };
  }
  // What is known for those poses is added before the bones turn a point. In a fold the outline keeps behind the cloth.
  function shade(mesh, { map, bent, rank, wide, count }, ink) {
    const m = mesh.material, before = m.onBeforeCompile, key = m.customProgramCacheKey, at = i => `t${i >> 2}.${'xyzw'[i & 3]}`, list = n => Array.from({ length: n }, (_, i) => i), sum = from => list(rank).map(r => `b${r} * vec3(${at(from + r * 3)}, ${at(from + r * 3 + 1)}, ${at(from + r * 3 + 2)})`).join(' + ');
    const code = `attribute vec2 fix; uniform highp sampler2D flesh; uniform float bent[${count * rank}], sewn;${ink ? ' attribute float shy;' : ''}
void swell(float f, inout vec3 p, inout vec3 d, inout float h) { if (f < 0.5) return; int i = int(f - 0.5); ivec2 a = ivec2((i % ${ACROSS}) * ${wide}, i / ${ACROSS}); ${list(wide).map(i => `vec4 t${i} = texelFetch(flesh, a + ivec2(${i}, 0), 0);`).join(' ')}
  int j = int(${at(6 * rank)} + 0.5) * ${rank}; float ${list(rank).map(r => `b${r} = bent[j + ${r}]`).join(', ')}; h = max(h, ${at(6 * rank + 1)}); p += ${sum(0)}; d += ${sum(3 * rank)}; }`;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r); Object.assign(s.uniforms, { flesh: { value: map }, bent, sewn: on });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + code).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 fleshP = vec3(0.0); float fold = 0.0; if (sewn > 0.5) { vec3 d = vec3(0.0); swell(fix.x, fleshP, d, fold); swell(fix.y, fleshP, d, fold); objectNormal += d; fold *= smoothstep(0.004, 0.012, length(fleshP)); }').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += fleshP;');
      // The outline is a second, slightly larger skin of which only the far side is drawn. Where cloth folds over, such a face can lie in front of the cloth, as a dark spot: so where the cloth's own direction looks at the viewer it is set back.
      if (ink) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
if (sewn > 0.5) { vec3 eye = projectionMatrix[3][3] == 1.0 ? vec3(0.0, 0.0, 1.0) : normalize(-mvPosition.xyz); float k = -dot(normalize(transformedNormal), eye), off = k > 0.0 ? k * width * 2.0 + (${BEHIND} + shy * 0.02) * smoothstep(0.0, 0.2, k) : shy * 0.02 * smoothstep(0.2, 0.6, -k);
  off = max(off, fold * 0.02); if (off > 0.0) { vec4 far = projectionMatrix * vec4(mvPosition.xyz - eye * off, 1.0); gl_Position.z = far.z / far.w * gl_Position.w; } }`);
    };
    m.customProgramCacheKey = () => key.call(m) + ', joined'; m.needsUpdate = true;
  }
  function show() {
    const want = worn && allowed; if (want && !asked) asked = load().then(s => { sewn = s; show(); }, e => { console.warn('no joined shoulders:', e); });
    if (!sewn || want === given) return; given = want; on.value = want ? 1 : 0; for (const [m, [old, g]] of sewn.swaps) m.geometry = want ? g : old;
  }
  return { raise, lower, follow, helpers, wear(is) { worn = is; show(); }, detail(level) { allowed = level !== 'low'; show(); }, get ready() { return asked; }, get on() { return given; }, added: (...a) => sewn.added(...a) };
}
