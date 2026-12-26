// node tests/mirror.mjs : where the mirrors hang, and that the camera behind the glass shows what a mirror would.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), { mirrors, FLOOR_Y } = await import('../src/layout.js'), { buildWorld, roomAt } = await import('../src/world.js'), { plan, clip, hides, behind, LEVELS } = await import('../src/mirror.js'), { createPlayer } = await import('../src/player.js');

const world = buildWorld(), player = createPlayer(world), near = (a, b, why) => assert(Math.abs(a - b) < 1e-4, `${why}: ${a}, not ${b}`), v = new THREE.Vector3();
assert.equal(LEVELS.low, null, 'no reflections while saving power');
for (const o of mirrors) {
  const p = plan(o), i = p.out[0] ? 0 : 2, side = 2 - i, mid = p.panes.flat().reduce((s, c) => s.map((q, j) => q + c[j] / p.panes.length / 4), [0, 0, 0]);
  assert.equal(roomAt(mid[0] + p.out[0] * 0.3, mid[1], mid[2] + p.out[2] * 0.3).id, o.id, `${o.id} hangs in its room`);
  // Close behind the glass there is something that holds it, and nothing stands in front of it.
  for (const c of p.panes.flat()) {
    const inside = d => world.blocks.some(b => { const q = c.map((w, j) => w + p.out[j] * d); return q[0] > b.x0 && q[0] < b.x1 && q[1] > b.y0 && q[1] < b.y1 && q[2] > b.z0 && q[2] < b.z1; });
    assert(inside(-0.06), `${o.id} hangs in the air`); assert(!inside(0.002), `${o.id} is behind something`);
  }
  for (const c of p.panes) { const a = v.fromArray(c[1]).sub(new THREE.Vector3(...c[0])).clone(), b = v.fromArray(c[3]).sub(new THREE.Vector3(...c[0])).clone(); assert(a.cross(b).normalize().getComponent(i) > 0.99, `${o.id}: a pane shows its back`); }
  // Somebody can stand where they see themselves.
  let spots = 0; for (let d = 0.4; d < 2; d += 0.1) for (let s = -0.6; s <= 0.6; s += 0.1) { const q = [...mid]; q[i] += d; q[side] += s; if (!player.blocked(q[0], q[2], FLOOR_Y[o.f]) && !hides(world.camBlocks, [q[0], FLOOR_Y[o.f] + 1.5, q[2]], mid)) spots++; } assert(spots > 5, `${o.id}: no place in front`);

  // A thing in the room shows at the very point of the glass where a ray from the eye bounces off to it.
  const eye = [...mid]; eye[i] += 1.3; eye[side] += 0.25; eye[1] += 0.1; const part = [p.u(p.panes[0][0]), p.u(p.panes.at(-1)[1]), 0, 0]; const us = p.panes.flat().map(p.u), ys = p.panes.flat().map(c => c[1]); part.splice(0, 4, Math.min(...us), Math.max(...us), Math.min(...ys), Math.max(...ys));
  const cam = new THREE.PerspectiveCamera(); behind(cam, p, eye, part);
  for (const thing of [[0.9, 0.2, -0.3], [2.2, -0.4, 0.5], [0.1, 0, 0]]) {
    const t = [...mid]; t[i] += thing[0]; t[1] += thing[1]; t[side] += thing[2];
    const a = eye[i] - o.at, b = t[i] - o.at, hit = eye.map((e, j) => e + (t[j] - e) * a / (a + b)); v.set(...t).project(cam);
    near(part[0] + (v.x + 1) / 2 * (part[1] - part[0]), p.u(hit), `${o.id} across`); near(part[2] + (v.y + 1) / 2 * (part[3] - part[2]), hit[1], `${o.id} up`); assert(Math.abs(v.z) < 1, 'in front of the glass');
  }
  const wall = [...mid]; wall[i] -= 0.05; assert(v.set(...wall).project(cam).z < -1, `${o.id}: the wall behind the glass is left out`);
}
// Clipping keeps the visible part only, and a wall in between hides a mirror.
const half = clip([[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]], [{ normal: { x: 1, y: 0, z: 0 }, constant: -0.5 }]); near(Math.min(...half.map(p => p[0])), 0.5, 'clip'); assert.equal(clip(half, [{ normal: { x: -1, y: 0, z: 0 }, constant: 0 }]).length, 0);
assert(hides(world.camBlocks, [16, 4.5, 9], [16, 4.5, 5.5]), 'the bathroom mirror is not seen from the bedroom'); assert(!hides(world.camBlocks, [16, 4.5, 7], [16, 4.5, 5.51]));
console.log(`mirrors: ${mirrors.length} hang well and show what they should`);
