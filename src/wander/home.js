// Wander at home, while you are someone else: his place on the sofa across from Daisy, in the light of the fire.
// He looks at you when you come near. He does nothing else on his own: habits are Andrew's to choose.
import * as THREE from 'three';
import { glass } from '../mirror.js';
import { roomAt } from '../world.js';
import { FIRE, sources, flame } from '../light.js';
import { createPlace } from '../place.js';
import { createWander } from './walker.js';
import { renewer, dressed, discard, hairBox } from '../maker/renew.js';

export const PLACE = { x: 9.53, y: 0, z: 9.26, facing: Math.PI }, STEP = 0.55;
const KEY = 'wonderland:wander-sits', SIT = 1.1, SHUT = new Set(['toilet', 'storage', 'closet', 'bath', 'ensuite', 'dressing']);      // rooms he can't be seen from
const kept = () => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } };
export const keepPlace = world => createPlace(world, PLACE, 'wander');

export async function createHome({ scene, lens, tracer, world, place, stepped = () => {}, calm = 1, look = null }) {
  let him = await createWander(world, calm, look), { group, motion } = him, level = 'high'; scene.add(group); group.visible = false;
  const front = { x: PLACE.x + Math.sin(PLACE.facing) * STEP, y: PLACE.y, z: PLACE.z + Math.cos(PLACE.facing) * STEP, facing: PLACE.facing }, body = { ...front, speed: 0 }, rest = { seat: null, share: 0, up: false, from: front };
  let sits = kept(), mine = true, wait = 0, busy = 0; const listen = () => motion.onStep(() => { if (mine) stepped(); }); listen();
  const felt = { sum: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0) }, way = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3((PLACE.x + front.x) / 2, 0.8, (PLACE.z + front.z) / 2), 1.1);

  function move(dt, eyes = null) {
    if (sits && !rest.seat) Object.assign(rest, { seat: place.seat, share: 0, up: false }); rest.up = !sits;
    if (rest.seat) {
      rest.share = Math.min(1, Math.max(0, rest.share + (rest.up ? -dt : dt) / SIT)); const k = rest.share * rest.share * (3 - 2 * rest.share);
      body.x = front.x + (PLACE.x - front.x) * k; body.z = front.z + (PLACE.z - front.z) * k; if (rest.up && !rest.share) rest.seat = null;
    }
    him.update(dt, body, rest, felt, lens.position, eyes);
  }
  function settle() { Object.assign(body, front); Object.assign(rest, { seat: null, share: 0, up: false }); wait = 0; light(0); motion.stand(body); him.springs.reset(); for (let i = 0; i < 120; i++) move(1 / 60); group.visible = false; }
  function light(dt) {                                       // the lamps and the fire that reach him
    if ((wait -= dt) > 0) return; wait = 0.5; const p = [body.x, PLACE.y + (sits ? 0.85 : 1.2), body.z]; felt.sum.setRGB(0.05, 0.05, 0.06); felt.dir.set(0, 0.05, 0);
    for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) { const e = tracer.lamp(p, null, s); if (!e) continue; felt.sum.r += e * c[0]; felt.sum.g += e * c[1]; felt.sum.b += e * c[2]; felt.dir.addScaledVector(way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(), e); }
    felt.dir.normalize();
  }
  const remake = renewer(async l => dressed(await createWander(world, calm, l), () => him), next => { discard(group); him = next; ({ group, motion } = him); scene.add(group); group.visible = false; listen(); him.detail(level); if (!mine) settle(); });
  return {
    get him() { return him; }, remake, get tall() { return him.tall; }, hairBox: () => hairBox(him), detail(to) { level = to; him.detail(to); }, wear: v => him.wear(v), get wears() { return him.closet.wears; }, get seated() { return sits; }, get share() { return rest.share; },
    seat(on) { if (on === sits) return; sits = on; busy = 2.5; try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* storage is off */ } },
    away(on) { mine = on; group.visible = false; if (!on) settle(); },
    spot: () => ({ ...front }),
    play(dt, { player, rest, seen, felt, eye }) { him.update(dt, player, rest, felt, eye); group.visible = seen; },
    // eyes: how high yours are above your feet.
    update(dt, player, eyes) {
      busy -= dt; const room = roomAt(player.x, player.y + 0.5, player.z).id;
      lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
      group.visible = !SHUT.has(room) && (view.intersectsSphere(ball) || glass.sees(ball)); if (!group.visible && busy < 0) return;
      light(dt); move(dt, player.y < 0.6 ? who.set(player.x, player.y + eyes, player.z) : null);
    },
  };
}
