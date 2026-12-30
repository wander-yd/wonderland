// 測試觀察時的鏡頭：全屋都在畫面裏、切開的高度剛好、滾輪朝滑鼠指的地方、看不見的人點不到。
// The lens while you observe: the whole house fits on any screen, the cut takes away what is above it and nothing else, the wheel goes to the pointer, and whoever is cut away or under the roof counts as out of sight.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three'), { createCamera, clearShare } = await import('../src/camera.js'), { createFlightView, CUT } = await import('../src/observe/flight.js'), { buildWorld } = await import('../src/world.js');
const world = buildWorld(), v = new THREE.Vector3(), still = { x: 0, z: 0, rise: 0 };
const make = (w, h) => { globalThis.innerWidth = w; globalThis.innerHeight = h; const lens = new THREE.PerspectiveCamera(62, w / h, 0.06, 150), camera = createCamera(lens, world); camera.fov = w < h ? 76 : 62; lens.position.set(10, 1.6, 9); lens.lookAt(9, 1.2, 6); lens.updateMatrixWorld(); const f = createFlightView(lens, camera); f.begin(); camera.taken = f; return { lens, camera, f, run: (n = 90, go = still) => { for (let i = 0; i < n; i++) f.step(1 / 60, go); lens.updateMatrixWorld(); } }; };
const drawn = (lens, ...p) => { const q = new THREE.Vector4(...p, 1).applyMatrix4(lens.matrixWorldInverse).applyMatrix4(lens.projectionMatrix); return q.z > -q.w && q.z < q.w; }, page = (lens, ...p) => { v.set(...p).project(lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };

// It begins exactly where the lens was.
{ const { lens, f } = make(1200, 800), at = lens.position.clone(), way = lens.getWorldDirection(new THREE.Vector3()); f.step(0, null); assert(lens.position.distanceTo(at) < 1e-6 && lens.getWorldDirection(v).distanceTo(way) < 1e-6, 'a jump at the start'); }
for (const [w, h] of [[1280, 800], [1920, 1080], [844, 390], [390, 844], [360, 640], [768, 1024]]) for (const floor of [0, 1, 2]) {
  const { lens, f, run } = make(w, h); f.overview(floor); run(); const y = [0, 3, 5.6][floor];
  for (const x of [0, 18]) for (const z of [0, 12]) { const [a, b] = page(lens, x, y, z); assert(a > 0 && a < w && b > 0 && b < h, `${w} x ${h}: a corner of floor ${floor} is outside, ${a.toFixed()} ${b.toFixed()}`); }
  assert.equal(f.cut, floor < 2 ? CUT[floor] : null);
  for (let x = 0; x <= 18; x += 3) for (let z = 0; z <= 12; z += 3) for (const high of [-0.1, 0.4, 1.5, 2.5, 2.7, 3.5, 4.9, 5.1, 7]) assert.equal(drawn(lens, x, high, z), f.cut === null || high < f.cut, `${high} m on floor ${floor}`);
  // Turned and tilted as far as it goes, it still cuts at the same height.
  if (floor < 2) for (let i = 0; i < 40; i++) { f.look(0.3, i % 7 ? 0.05 : -0.5); run(1); const far = f.p.distanceTo(v.set(9, 0, 6)); assert(far < 60); for (const high of [CUT[floor] - 0.1, CUT[floor] + 0.1]) { v.set(9, high, 6).applyMatrix4(lens.matrixWorldInverse); if (v.z < 0) assert.equal(drawn(lens, 9, high, 6), high < CUT[floor]); } }
}
// The wheel goes to the pointer, through the cut and on into the room; once under the ceiling nothing is cut any more.
{ const { lens, camera, f, run } = make(1280, 800); f.overview(0); run(); const spot = [9.6, 0.02, 7], at = page(lens, ...spot); for (let i = 0; i < 20; i++) { camera.zoomBy(-0.4, at); run(60); } const now = page(lens, ...spot); assert(Math.hypot(now[0] - at[0], now[1] - at[1]) < 40, `it left the pointer: ${at} ${now}`); assert(f.p.y < CUT[0] && f.cut === null && f.p.distanceTo(v.set(...spot)) < 5);
  for (let i = 0; i < 60; i++) camera.zoomBy(0.4, null); run(); assert(f.p.y > 20 && f.p.y <= 40); for (let i = 0; i < 90; i++) camera.zoomBy(-0.4, null); run(); assert(f.p.y >= 0.2, 'into the ground'); }
// The keys fly; from above the house turns under the lens.
{ const { lens, f, run } = make(1280, 800); f.overview(1); run(); const middle = page(lens, 9, 4.8, 6.3), far = f.p.clone(); f.look(0.8, 0); run(1); assert(far.distanceTo(f.p) > 5); assert(Math.abs(page(lens, 9, 3, 6.3)[0] - innerWidth / 2) < 90, 'the house slides away'); run(60, { x: 1, z: 0, rise: 0 }); assert(!f.whole); run(600, { x: 0, z: 0, rise: -1 }); assert(f.p.y < 1); assert.equal(middle.length, 2); }
// Out of sight: over the cut, and under the roof.
{ const { f, run } = make(1280, 800); f.overview(0); run(); assert.equal(f.from(9, 4, 6), null); const a = f.from(9, 1, 6); assert(a && a[1] < CUT[0] && a[1] > CUT[0] - 0.1); f.overview(2); run(); assert.equal(f.from(9, 1, 5), null, 'through the roof'); assert(f.from(9, 1, 16), 'in the snow'); }
// Who is left out of the picture because nobody could see them: nobody the lens does see, whatever is cut away, and from above with the roof on nobody who is outdoors.
{ const { inSight } = await import('../src/unseen.js'), m = new THREE.Matrix4(), view = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), 0.9), left = [0, 0, 0], all = [0, 0, 0];
  for (const floor of [0, 1, 2]) for (const turn of [0, 0.8, 2.4]) {
    const { lens, f, run } = make(1280, 800); f.overview(floor); run(); if (turn) { f.look(turn, 0); run(1); } lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    for (const up of [0, 1]) for (let x = -3; x <= 21; x += 0.8) for (let z = -3; z <= 15; z += 0.8) {
      const inside = x > 0.6 && x < 17.4 && z > 0.6 && z < 11.4; if (up && !inside) continue; const y = up * 3 + 0.85, seen = inSight(world, lens, view, null, (ball.center.set(x, y, z), ball));
      const from = f.from(x, y, z), clear = from && clearShare(world, from, [x, y, z], undefined, 0) >= 0.99 && drawn(lens, x, y, z) && page(lens, x, y, z).every((v, i) => v > 0 && v < [1280, 800][i]);
      if (clear && (inside || x < -0.8 || x > 18.8 || z < -0.8 || z > 12.8)) assert(seen, `floor ${floor}: somebody at ${x.toFixed(1)}, ${y}, ${z.toFixed(1)} is left out`); if (inside && !(up && floor === 0)) { all[floor]++; if (!seen) left[floor]++; }
    }
  }
  assert.equal(left[0], 0); assert(left[1] > all[1] * 0.1 && left[2] > all[2] * 0.6, left.join() + ' of ' + all.join()); console.log(`left out because the floor or the roof hides them: ${left.map((n, i) => Math.round(n / all[i] * 100) + '%').join(', ')} of the places indoors`); }
console.log('observing: the house fits on six screens, cut at 2.6 and 5 m, the wheel goes to the pointer');
