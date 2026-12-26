// Lumo at home: his mind (mind.js) says where he is and what he does, move.js moves his body, and this file lights and draws him.
import * as THREE from 'three';
import { buildLumo } from './lumo.js';
import { createMind } from './mind.js';
import { createMove } from './move.js';
import { thin } from '../detail.js';
import { FIRE, sources, flame } from '../light.js';

export async function createVisit(scene, lens, tracer, world) {
  const base = new URL('./', import.meta.url).href, res = await fetch(base + 'lumo.json'); if (!res.ok) throw new Error('lumo.json ' + res.status);
  const lumo = await buildLumo(await res.json(), base), g = lumo.group, light = new THREE.Color(), sum = new THREE.Color(), dir = new THREE.Vector3(), way = new THREE.Vector3(), eye = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.5);
  scene.add(g); let wait = 0, first = true;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.35 : 1, mind = createMind(world, { calm }), move = createMove(lumo, calm), your = {}, cam = { at: [0, 0, 0], way: [0, 0, 0], own: false };
  move.settle(mind.me);

  function feel(dt, x, y, z) {                    // the lamps and the fire that reach him
    if ((wait -= dt) <= 0 || first) {
      wait = 0.15; sum.setRGB(0.10, 0.10, 0.12); dir.set(0, 0.35, 0);
      for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) {
        const e = tracer.lamp([x, y, z], null, s); if (!e) continue;
        sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; way.set(s.x - x, s.y - y, s.z - z).normalize(); dir.addScaledVector(way, e);
      }
      const grey = sum.r * 0.3 + sum.g * 0.59 + sum.b * 0.11, bright = Math.min(0.62, 0.22 + 0.36 * grey);     // warm, but still his own pink
      sum.multiplyScalar(1 / grey).lerp(new THREE.Color(1, 0.91, 0.91), 0.62).multiplyScalar(bright); dir.normalize();
    }
    const k = first ? 1 : 1 - Math.exp(-dt * 3); light.lerp(sum, k); lumo.sun.value.lerp(dir, k).normalize(); lumo.setLight(light); first = false;
  }

  // 'medium' draws his thin outline only from close by, 'low' leaves it out and has a lighter body too.
  const shapes = new Map(), outlines = []; let inked = Infinity;
  g.traverse(o => { if (o.isSkinnedMesh && !o.material.transparent) o.name.endsWith('Line') ? outlines.push(o) : shapes.set(o.geometry, { full: o.geometry.index, light: null }); });
  function detail(level) {
    inked = { high: Infinity, medium: 3.5, low: 0 }[level];
    for (const [s, k] of shapes) s.setIndex(level === 'low' ? k.light ??= thin(s, 0.006) : k.full);
  }

  function update(dt, player, camera, seated) {
    lens.updateMatrixWorld(); lens.getWorldDirection(way);
    Object.assign(your, { x: player.x, y: player.y, z: player.z, facing: player.facing, speed: seated ? 0 : player.speed, seated }); cam.at[0] = lens.position.x; cam.at[1] = lens.position.y; cam.at[2] = lens.position.z; cam.way[0] = way.x; cam.way[1] = way.y; cam.way[2] = way.z; cam.own = camera.dist < 0.75;
    const me = mind.update(dt, your, cam); move.update(dt, me);
    ball.center.set(me.x, me.y, me.z); eye.copy(lens.position);
    view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    g.visible = eye.distanceTo(ball.center) > 0.45 && view.intersectsSphere(ball);
    if (g.visible) { const near = eye.distanceTo(ball.center) < inked; for (const o of outlines) o.visible = near; feel(dt, me.x, me.y + 0.05, me.z); }
  }
  return { update, detail, group: g, mind, move };
}
