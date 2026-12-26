// Daisy at home: her place on the sofa by the fire, in the light of the room.
// She looks at you when you come near. She does nothing else on her own: habits are Andrew's to choose.
import * as THREE from 'three';
import { seats } from '../layout.js';
import { roomAt } from '../world.js';
import { thin } from '../detail.js';
import { FIRE, sources, flame } from '../light.js';
import { createDaisy } from './daisy.js';

// The right-hand place on the sofa north of the fire: on the rug, clear of Lumo's spot by the hearth. STEP: where she stands, in front of it.
export const PLACE = { x: 9.53, y: 0.02, z: 6.2, facing: 0, h: 0.45, back: 0.36, wide: 0.6, front: 0.24 }, STEP = 0.5;
const KEY = 'wonderland:daisy-sits', SHUT = new Set(['toilet', 'storage', 'closet', 'bath', 'ensuite', 'dressing']);      // rooms she can't be seen from
const kept = () => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } };

// Keeps her place free of you and of Lumo. Call it before Lumo is made: he learns once what is in his way. Returns a way to give it back.
export function keepPlace(world) {
  const b = { kind: 'someone', k: 'daisy', x0: PLACE.x - 0.27, x1: PLACE.x + 0.27, z0: PLACE.z - 0.3, z1: PLACE.z + 0.62, y0: 0, y1: 1.65, yA: 1.65, yB: 1.65, solid: true, cam: false, alongX: false };
  const i = seats.findIndex(s => s.f === 0 && Math.hypot(s.at[0] - PLACE.x, s.at[1] - PLACE.z) < 0.3), [seat] = i < 0 ? [] : seats.splice(i, 1);
  world.blocks.push(b); world.solids.push(b);
  return () => { for (const l of [world.blocks, world.solids]) { const n = l.indexOf(b); if (n >= 0) l.splice(n, 1); } if (seat && !seats.includes(seat)) seats.splice(i, 0, seat); };
}

export async function createHome({ scene, lens, tracer, calm = 1 }) {
  let sits = kept(), wait = 0, lit = false, busy = 0;
  const her = await createDaisy(() => PLACE.y, calm), { group } = her; scene.add(group); group.visible = false;
  const sum = new THREE.Color(), light = new THREE.Color(), own = new THREE.Color(1, 0.97, 0.95), dir = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(PLACE.x, 0.8, PLACE.z + 0.2), 1.05);

  her.place(PLACE.x + Math.sin(PLACE.facing) * STEP, PLACE.y, PLACE.z + Math.cos(PLACE.facing) * STEP, PLACE.facing);
  if (sits) { her.sit(PLACE); for (let i = 0; i < 120; i++) her.update(1 / 60); }
  function seat(on) {
    if (on === sits) return; sits = on; try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* storage is off */ }
    busy = 2.5; if (on) her.sit(PLACE) || her.again(); else her.stand();
  }
  // The lamps and the fire that reach her. Her colours skip the house's film look, like Wander's.
  function feel(dt) {
    if ((wait -= dt) <= 0) {
      wait = 0.5; const p = [her.body.x, PLACE.y + (sits ? 0.85 : 1.2), her.body.z + 0.1]; sum.setRGB(0.05, 0.05, 0.06); dir.set(0, 0.05, 0);
      for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) { const e = tracer.lamp(p, null, s); if (!e) continue; sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.addScaledVector(way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(), e); }
      const grey = Math.max(0.02, sum.r * 0.3 + sum.g * 0.59 + sum.b * 0.11); sum.multiplyScalar(1 / grey).lerp(own, 0.72).multiplyScalar(Math.min(1, 0.56 + 0.5 * grey)); dir.normalize();
    }
    const k = lit ? 1 - Math.exp(-dt * 4) : 1; light.lerp(sum, k); her.setLight(light); lit = true;
    to.copy(lens.position).sub(group.position).setY(0).normalize().multiplyScalar(0.5).add(dir); to.y = Math.max(to.y, 0.35); her.sun.value.lerp(to.normalize(), k).normalize();
  }
  // eyes: how high yours are above your feet.
  function update(dt, player, eyes) {
    busy -= dt; const room = roomAt(player.x, player.y + 0.5, player.z).id;
    lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    group.visible = !SHUT.has(room) && view.intersectsSphere(ball); if (!group.visible && busy < 0) return;
    her.update(dt, player.y < 0.6 ? who.set(player.x, player.y + eyes, player.z) : null); if (group.visible) feel(dt);
  }
  // 'low' also has a lighter shape where that does not show.
  const shapes = new Map(); group.traverse(o => { if (o.isSkinnedMesh && LIGHTER.has(o.name)) shapes.set(o.geometry, { full: o.geometry.index, light: null }); });
  function detail(level) { her.detail(level); for (const [s, k] of shapes) s.setIndex(level === 'low' ? k.light ??= thin(s, 0.006) : k.full); }
  return { seat, update, detail, get seated() { return sits; }, her };
}
const LIGHTER = new Set(['hair', 'boots']);
