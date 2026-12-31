// 算好肩膀：袖子和身體接成一塊，抬手時每一點要動多少，存成 src/<who>/shoulder.bin。
// Works out the joined shoulders of everybody whose measures.js has `joined`, and writes the file named there. src/people/shoulder.js draws them. Run it after their model, SHARE or FROM changes; about half a minute each.
//
//   node tools/shoulders.mjs [who ...]
//
// joints/skin.js joins sleeve and body and makes the cloth finer, joints/flesh.js bends the joint into the poses of joints/poses.js with a body of small blocks inside that keep their volume. joints/hips.js is only needed by these.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 可以改：FINE 是袖子接到身體那幾公分的布有多細，GRAIN 是肩膀附近其他布有多細（公尺）。越小越平滑，但是三角形越多，畫面越慢。
const FINE = 0.009, GRAIN = 0.016, LEAST = 0.0004, TURN = 0.03, HANDS = 2, HEM = 0.05, NEAR = 0.1, SINK = 0.03;      // LEAST, TURN: a point that never moves or turns further than this is left out

if (!isMainThread) { const { cook } = await import('./joints/flesh.js'); parentPort.postMessage(cook(workerData)); }
else {
  const { person } = await import('./clipping.mjs'), THREE = await import('three'), { PEOPLE } = await import('../src/people/all.js'), { bundle, markOf } = await import('./pack.mjs'), { softJoints9 } = await import('./joints/skin.js'), { gather } = await import('./joints/poses.js'), { SHARE, FROM } = await import('../src/people/shoulder.js');
  if (SHARE !== 0.27 || FROM !== 30) console.warn('joints/skin.js still takes 27 % from 30 degrees on: change it there too');
  const asked = process.argv.slice(2), bytes = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice();
  for (const { id, measures: { joined } } of PEOPLE) {
    if (!joined || asked.length && !asked.includes(id)) continue; const start = performance.now(), { her } = await person(id, joined.outfit), { group } = her;
    // the figure as the house makes it, without the shoulders it has now
    const meshes = () => group.children.filter(o => o.isSkinnedMesh); her.motion.shoulder.wear(false); her.detail('high'); await her.finish?.ready; group.updateMatrixWorld(true); const before = new Map(meshes().map(m => [m, m.geometry.clone()])), info = console.info; let jobs, seen, lined; console.info = () => {};
    softJoints9(her, { v9: 1, v11: 1, fine: FINE, grain: GRAIN, onSeen(list, groups, after) { seen = list; lined = new Map(list.map(m => [m, m.geometry.index.count])); jobs = gather(her, after, list, groups, ['shoulder'], { v11: 1 }); } }); console.info = info;
    const out = []; let next = 0; await Promise.all(Array.from({ length: HANDS }, async () => { while (next < jobs.length) { const i = next++; out[i] = await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: jobs[i] }); w.on('message', r => { ok(r); w.terminate(); }); w.on('error', no); }); console.log(id, out[i].tell); } }));

    // ---- the movements: what matters of them, each kind of number for itself
    const rank = Math.max(...out.map(r => r.rank)), slots = new Map(seen.map(m => [m, new Uint16Array(m.geometry.attributes.position.count * 2)])), rows = [], joints = []; let row = 0;
    out.forEach((r, i) => {
      const keep = []; for (let p = 0; p < r.sm.length; p++) { let far = 0, turned = 0; for (const c of r.C) { const a = [0, 0, 0], b = [0, 0, 0]; for (let q = 0; q < r.rank; q++) for (let x = 0; x < 3; x++) { a[x] += c[q] * r.sp[(p * r.rank + q) * 3 + x]; b[x] += c[q] * r.sn[(p * r.rank + q) * 3 + x]; } far = Math.max(far, Math.hypot(...a)); turned = Math.max(turned, Math.hypot(...b)); } if (far > LEAST || turned > TURN) keep.push(p); }
      const most = l => keep.reduce((s, p) => { for (let c = 0; c < 3 * r.rank; c++) s = Math.max(s, Math.abs(l[p * 3 * r.rank + c])); return s; }, 0) / 32767; joints.push({ side: r.side, dirs: jobs[i].dirs, C: r.C, many: keep.length, move: most(r.sp), dir: most(r.sn) });
      for (const p of keep) { const s = slots.get(seen[r.sm[p]]), v = r.sv[p] * 2; s[s[v] ? v + 1 : v] = ++row; rows.push([r, p, joints[i]]); }
    });
    if (row > 65535) throw new Error('too many points'); const move = new Int16Array(row * 3 * rank), dir = new Int16Array(row * 3 * rank), fold = new Uint8Array(row);
    rows.forEach(([r, p, j], i) => { for (let c = 0; c < 3 * r.rank; c++) { move[c * row + i] = Math.round(r.sp[p * 3 * r.rank + c] / j.move); dir[c * row + i] = Math.round(r.sn[p * 3 * r.rank + c] / j.dir); } fold[i] = Math.round(Math.min(1, Math.max(0, r.sh[p])) * 255); });

    // ---- the clothes: every part that is not what it was
    // ---- what lies under the back of a coat and never shows (measures.js, joined.under) goes: the two bend a little differently, and it came out through the coat when the arms went up
    for (const [name, over] of Object.entries(joined.under ?? {})) {
      const m = seen.find(o => o.name === name), c = seen.find(o => o.name === over).geometry, g = m.geometry, P = g.attributes.position, I = g.index.array, a = new THREE.Vector3(), way = new THREE.Vector3(), hit = new THREE.Vector3(), T = Array.from({ length: c.index.count / 3 }, (_, t) => [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(c.attributes.position, c.index.array[t * 3 + k]))), low = Math.min(...T.flat().map(v => v.y)) + HEM, top = her.motion.rig.at.neck.y - HEM, known = new Map(), ray = new THREE.Ray();
      const covered = v => { if (!known.has(v)) { a.fromBufferAttribute(P, v); const y = a.y; known.set(v, a.z < 0 && y > low && y < top && (way.fromBufferAttribute(g.attributes.normal, v).normalize(), ray.set(a.addScaledVector(way, -0.01), way), [0, 0.0007].some(off => { ray.origin.x = a.x + off; return T.some(t => ray.intersectTriangle(...t, false, hit) && hit.distanceTo(a) < NEAR); }))); } return known.get(v); };
      const stay = [], cut = lined.get(m); let ink = 0; for (let t = 0; t < I.length; t += 3) { if (covered(I[t]) && covered(I[t + 1]) && covered(I[t + 2])) continue; if (t < cut) ink += 3; stay.push(I[t], I[t + 1], I[t + 2]); } console.log(`${id}: ${(I.length - stay.length) / 3} triangles of ${name} under ${over} go`); g.setIndex(stay); lined.set(m, ink);
      for (const [v, yes] of known) if (yes) P.setXYZ(v, ...a.fromBufferAttribute(P, v).addScaledVector(way.fromBufferAttribute(g.attributes.normal, v).normalize(), -SINK));      // what is left reaches from the seen edge to below the coat
    }

    const { skeleton } = seen[0], parts = [], all = meshes(), far = (a, b, by) => { for (let v = 0; v < b.count; v++) for (let c = 0; c < b.itemSize; c++) if (Math.abs(a.getComponent(v, c) - b.getComponent(v, c)) > by) return true; return false; }; let triangles = 0;
    for (const m of seen) {
      const g = m.geometry, A = g.attributes, old = before.get(m), n = A.position.count, fix = slots.get(m); if (n === old.attributes.position.count && !fix.some(Boolean) && !far(A.position, old.attributes.position, 1e-6) && !far(A.skinWeight, old.attributes.skinWeight, 0.003)) continue;
      const lo = [9, 9, 9], hi = [-9, -9, -9], P = A.position.array; P.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); }); const { fresh, bare, shy } = g.userData, unit = (f, d) => Uint8Array.from({ length: n }, (_, v) => Math.round(Math.min(1, Math.max(0, f(v) ?? d)) * 255)), whole = (a, k) => a.array instanceof Uint16Array && a.normalized && k === 65535 ? a.array : Uint16Array.from({ length: n * a.itemSize }, (_, i) => Math.round(a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize) * k));
      parts.push({ name: m.name, which: all.filter(o => o.name === m.name).indexOf(m), was: old.attributes.position.count, lined: lined.get(m), lo, hi, pos: bytes(Uint16Array.from(P, (x, i) => Math.round((x - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) * 65535))), nor: bytes(Int16Array.from(A.normal.array, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767))), uv: bytes(whole(A.uv, 65535)), col: Uint8Array.from(A.color.array, x => Math.round(Math.sqrt(x) * 255)), joint: Uint8Array.from(A.skinIndex.array), weight: bytes(whole(A.skinWeight, 65535)), idx: bytes(Uint32Array.from(g.index.array)), fix: bytes(fix), thin: unit(v => bare?.get(v) ?? fresh?.get(v), 1), shy: unit(v => shy?.get(v), 0), ...(A.open && { open: unit(v => A.open.getX(v), 0) }), ...(A.crease && { crease: unit(v => A.crease.getX(v), 0) }) }); triangles += (g.index.count - old.index.count) / 3;
    }
    const names = skeleton.bones.map(b => b.name), file = bundle({ bones: names, parts: [...parts, { name: '', rank, joints, move: bytes(move), dir: bytes(dir), fold }] }, markOf(joined.from.map(f => readFileSync(new URL(f), 'utf8')).join(''))); writeFileSync(new URL(joined.file), file);
    console.log(`${id}: ${parts.map(p => p.name).join(', ')}; ${row} points move, ${Math.round(triangles)} triangles more, ${Math.round(file.length / 1024)} KB, ${((performance.now() - start) / 1000).toFixed(0)} s`);
  }
  process.exit(0);
}
