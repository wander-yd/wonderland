// 看不到的樹就不畫，遠的東西畫簡單一點，讓畫面順暢。
// Draws less where it hardly shows: trees out of sight, and lighter shapes for characters.
import * as THREE from 'three';

// 可以改：霧從幾公尺開始、到幾公尺完全看不見。far、middle、near 是選單裏的看多遠。天氣也有自己的霧（src/sky/times.js），兩邊取比較近的。
export const FOG = { far: [16, 62], middle: [16, 50], near: [14, 38] };

// Trees outside the picture are never sent to be drawn. With a shorter view, far ones shrink away inside the haze.
export function createTrees(meshes, fog) {
  const all = meshes.map(mesh => {
    mesh.geometry.computeBoundingSphere(); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.Matrix4(), ball = mesh.geometry.boundingSphere;
    return { mesh, list: Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return { m: m.clone(), x: m.elements[12], y: m.elements[13], z: m.elements[14], ball: ball.clone().applyMatrix4(m) }; }) };
  });
  let reach = FOG.far, near = 16, end = 62, out = 1, high = 0; const haze = () => { fog.near = Math.min(reach[0], near + (1 - out) * (Math.max(near, 11) - near)); fog.far = Math.max(fog.near + 4, Math.min(reach[1], end)); fog.near += high; fog.far += high; };
  const view = new THREE.Frustum(), m = new THREE.Matrix4(), was = new THREE.Matrix4(), size = new THREE.Vector3(); let far = Infinity, fresh = true;
  return {
    reach(name) { reach = FOG[name]; haze(); far = name === 'far' ? Infinity : reach[1]; fresh = true; },
    // The weather: from where to where things fade away. Inside the house the haze keeps to the other side of the windows.
    haze(a, b) { near = a; end = b; haze(); }, outside(on) { const v = on ? 1 : 0; if (v === out) return; out += Math.sign(v - out) * Math.min(Math.abs(v - out), 0.04); haze(); },
    // Seen from high above, the haze begins that much further away, or the house would be lost in it.
    lift(by) { if (Math.abs(by - high) > 0.05) { high = by; haze(); } },
    // glass: the mirror that is on, if any (src/mirror.js). What it shows is drawn as well.
    update(lens, glass = null) {
      lens.updateMatrixWorld(); m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse);
      if (!fresh && !glass?.on && m.equals(was)) return; was.copy(m); fresh = !!glass?.on; view.setFromProjectionMatrix(m);
      for (const { mesh, list } of all) {
        let n = 0; const span = mesh.userData.span;                      // span: only those from here to there, metres, where another mesh has the same trees finer or plainer. One that stands above the camera shows its underside, so it counts as nearer
        for (const t of list) {
          if (span) { const a = t.x - lens.position.x, b = t.z - lens.position.z, d = Math.sqrt(a * a + b * b) - 4 * Math.max(0, t.y - lens.position.y); if (d < span[0] || d >= span[1]) continue; }
          const k = far === Infinity ? 1 : Math.min(1, (far - Math.hypot(t.x - lens.position.x, t.z - lens.position.z)) / 6);
          if (k <= 0.02 || !view.intersectsSphere(t.ball) && !glass?.sees(t.ball)) continue;
          mesh.setMatrixAt(n++, k === 1 ? t.m : m.copy(t.m).scale(size.setScalar(k)));
        }
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

// Plants of one geometry, each with its place in `at` (x, y, z, turn): only those in the picture are drawn. wide: metres round the foot that belong to one of them. lists: the attributes that go with them. span: only those from here to there, metres from the camera.
export function createSparse(geometry, lists, wide, span = null) {
  const full = lists.map(k => { const a = geometry.attributes[k]; a.setUsage(THREE.DynamicDrawUsage); return [a, a.array.slice()]; }), at = full[lists.indexOf('at')][1], many = at.length / 4, ball = new THREE.Sphere(new THREE.Vector3(), wide), view = new THREE.Frustum(), m = new THREE.Matrix4(), was = new THREE.Matrix4(); let fresh = true;
  return {
    set(k, i, c, v) { full[lists.indexOf(k)][1][i * 4 + c] = v; fresh = true; },
    update(lens, glass = null) {
      m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse); if (!fresh && !glass?.on && m.equals(was)) return; was.copy(m); fresh = !!glass?.on; view.setFromProjectionMatrix(m); let n = 0;
      for (let i = 0; i < many; i++) { const o = i * 4; ball.center.set(at[o], at[o + 1] + wide / 2, at[o + 2]); if (span) { const a = at[o] - lens.position.x, b = at[o + 2] - lens.position.z, d = a * a + b * b; if (d < span[0] ** 2 || d >= span[1] ** 2) continue; } if (!view.intersectsSphere(ball) && !glass?.sees(ball)) continue; for (const [a, all] of full) for (let c = 0; c < 4; c++) a.array[n * 4 + c] = all[o + c]; n++; }
      geometry.instanceCount = n; for (const [a] of full) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
  };
}

// A lighter triangle list for the same points: points within one `cell` (metres) become one.
// Bones, colours and pictures stay as they are, so geometry.setIndex() can switch back and forth.
export function thin(geometry, cell) {
  const p = geometry.attributes.position, nor = geometry.attributes.normal, idx = geometry.index, seen = new Map(), to = new Uint32Array(p.count), out = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v / cell)).join() + (nor ? [nor.getX(i), nor.getY(i), nor.getZ(i)].map(v => Math.round(v)).join() : '');   // the two sides of a thin fin stay apart
    if (!seen.has(k)) seen.set(k, i); to[i] = seen.get(k);
  }
  for (let i = 0; i < idx.count; i += 3) { const a = to[idx.getX(i)], b = to[idx.getX(i + 1)], c = to[idx.getX(i + 2)]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return new THREE.BufferAttribute(new Uint32Array(out), 1);
}
