// Lumo 柔軟的鰓怎麼飄動。
// Soft gills. Each gill hangs from one bone; here its tip lags behind that bone like a feather in slow water, and the vertex shader bends everything between.
import * as THREE from 'three';

const PETAL = 130, RING = 10;                      // lumo.json lists a gill petal by petal, each 13 rings of 10 points from its root to its tip
// Safe to change. SPRING: how fast a tip comes back. AIR: how much the air holds it, so it trails. OWN: how soon it stops swinging. MOST: how far it can bend, in metres. SAG: how much it hangs. WET: how much more when it is soaked.
const SPRING = 62, AIR = 6.5, OWN = 3.0, MOST = 0.15, SAG = 0.016, WET = 0.022;
// GIVE: how far a gill gives way to a hand or an arm, 1: just out of it.
const GIVE = 1.25;

// Call before anything else changes the materials. Returns update(dt), to be called once Lumo's bones are in place.
export function createGills({ group, bones, meshes }, lines) {
  const all = [], clock = { value: 0 }, way = new THREE.Vector3(), goal = new THREE.Vector3(), turn = new THREE.Matrix3(), size = new THREE.Vector3(), push = new THREE.Vector3(), root = new THREE.Vector3(), off = new THREE.Vector3(), near = new THREE.Vector3();
  for (const name in meshes) if (name.startsWith('gill')) {
    const mesh = meshes[name], g = mesh.geometry, P = g.attributes.position, n = P.count, i = mesh.skeleton.bones.indexOf(bones[name]), root = new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()), tip = new THREE.Vector3(), p = new THREE.Vector3(); let far = 0;
    for (let v = 0; v < n; v++) { const d = p.fromBufferAttribute(P, v).distanceTo(root); if (d > far) { far = d; tip.copy(p); } }
    // petal: along it 0..1, across it -1..1, which one it is, and how far from the root of the gill, 0..1.
    const petal = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) petal.set([(Math.floor(v % PETAL / RING) / 12) ** 0.9, Math.cos(v % RING / RING * Math.PI * 2), Math.floor(v / PETAL) + (name.charCodeAt(4) - 65) * 9, Math.min(1, p.fromBufferAttribute(P, v).distanceTo(root) / far)], v * 4);
    // breadth: from the middle of its ring to each point, so that a petal can be drawn broader and frayed (src/finish).
    const breadth = new Float32Array(n * 3), mid = new THREE.Vector3();
    for (let v = 0; v < n; v += RING) { mid.set(0, 0, 0); for (let k = 0; k < RING; k++) mid.add(p.fromBufferAttribute(P, v + k)); mid.divideScalar(RING); for (let k = 0; k < RING; k++) p.fromBufferAttribute(P, v + k).sub(mid).toArray(breadth, (v + k) * 3); }
    // lift: which way the flat of the petal looks, the same on both its sides, so that a ripple moves it without making it thicker or turning it inside out.
    const lift = new Float32Array(n * 3), along = new THREE.Vector3(), across = new THREE.Vector3(), middle = v => { const c = new THREE.Vector3(); for (let k = 0; k < RING; k++) c.add(p.fromBufferAttribute(P, v + k)); return c.divideScalar(RING); };
    for (let v = 0; v < n; v += RING) { const last = v % PETAL === PETAL - RING, a = last ? v - RING : v; along.copy(middle(a + RING)).sub(middle(a)); across.fromBufferAttribute(P, a + (a % PETAL ? 0 : RING)).sub(p.fromBufferAttribute(P, a + (a % PETAL ? 0 : RING) + RING / 2)); along.cross(across).normalize(); for (let k = 0; k < RING; k++) along.toArray(lift, (v + k) * 3); }
    g.setAttribute('lift', new THREE.BufferAttribute(lift, 3)); g.setAttribute('petal', new THREE.BufferAttribute(petal, 4)); g.setAttribute('breadth', new THREE.BufferAttribute(breadth, 3));
    const one = { bone: bones[name], tip: tip.sub(root), at: new THREE.Vector3(), speed: new THREE.Vector3(), bend: { value: new THREE.Vector3() }, fresh: true }; all.push(one);
    for (const m of [mesh.material, lines[name].material]) {
      const first = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => {
        first.call(m, s, r); s.uniforms.bend = one.bend; s.uniforms.clock = clock;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 petal; attribute vec3 lift; uniform vec3 bend; uniform float clock;')
          .replace('#include <skinning_vertex>', `{ float far = petal.w, w = clock * 1.9 - far * 3.4 + petal.z * 0.9;
  transformed += bend * far * sqrt(far) * (0.75 + 0.5 * fract(petal.z * 0.618)) + lift * (0.0085 * far * sin(w) + 0.0035 * petal.x * petal.y * sin(w * 1.7 + 1.0)); }\n#include <skinning_vertex>`);
      };
      m.customProgramCacheKey = () => key + ' soft';
    }
  }
  // round: balls { x, y, z, r } they give way to while somebody strokes him: the hand, the arm and the face above him.
  function update(dt, calm = 1, round = null) {
    if (!(dt > 0)) return; clock.value = (clock.value + dt * calm) % 1000; group.updateMatrixWorld(true); const steps = Math.min(6, Math.ceil(dt * 90)), h = Math.min(dt, 0.066) / steps; size.setFromMatrixScale(group.matrixWorld); const sag = SAG + WET * api.heavy;
    for (const o of all) {
      goal.copy(o.tip).applyMatrix4(o.bone.matrixWorld); goal.y -= sag * size.y;
      if (o.fresh || goal.distanceTo(o.at) > 0.6) { o.at.copy(goal); o.last = (o.last ?? new THREE.Vector3()).copy(goal); o.speed.set(0, 0, 0); o.fresh = false; }      // just arrived, or moved to another place at once
      way.copy(goal).sub(o.last).divideScalar(dt); push.set(0, 0, 0);
      if (round) {
        root.setFromMatrixPosition(o.bone.matrixWorld); off.copy(o.at).sub(root); const l = off.lengthSq() || 1;
        for (const b of round) { const k = Math.max(0.35, Math.min(1, near.copy(b).sub(root).dot(off) / l)); near.copy(root).addScaledVector(off, k).sub(b); const d = near.length(); if (d < b.r) push.addScaledVector(near, SPRING * GIVE * (b.r - d) / (d + 0.01) / k ** 1.5); }
        push.clampLength(0, SPRING * MOST * 1.5 * size.y);
      }
      for (let i = 0; i < steps; i++) { const k = (i + 1) / steps; for (const a of ['x', 'y', 'z']) { const to = o.last[a] + (goal[a] - o.last[a]) * k; o.speed[a] += ((to - o.at[a]) * SPRING - o.speed[a] * AIR - (o.speed[a] - way[a]) * OWN + push[a]) * h; o.at[a] += o.speed[a] * h; } }
      o.last.copy(goal); goal.y += sag * size.y; const b = o.bend.value.copy(o.at).sub(goal).divideScalar(size.y); b.multiplyScalar(MOST / (MOST + b.length()));
      b.applyMatrix3(turn.setFromMatrix4(o.bone.matrixWorld).invert()).multiplyScalar(size.y);
    }
  }
  const api = { update, heavy: 0, bends: all.map(o => o.bend.value) }; return api;      // heavy: how soaked, 0 to 1
}
