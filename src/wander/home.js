// Wander at home, while you are someone else: his place on the sofa across from Daisy, in the light of the fire.
// He looks at you when you come near. What else he does on his own, and when he gets up, comes from src/life.
import { feel as feelSky } from '../sky/sky.js';
import * as THREE from 'three';
import { glass } from '../mirror.js';
import { roomAt } from '../world.js';
import { soak } from '../turns.js';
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
  let sits = kept(), mine = true, wait = 0, busy = 0, risen = false, abroad = false; const listen = () => motion.onStep(() => { if (mine) stepped(); }); listen();
  const felt = { sum: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0) }, way = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3((PLACE.x + front.x) / 2, 0.8, (PLACE.z + front.z) / 2), 1.1);

  function move(dt, eyes = null) {
    const down = sits && !risen; if (down && !rest.seat) Object.assign(rest, { seat: place.seat, share: 0, up: false, from: { ...body } }); rest.up = !down;
    if (rest.seat) {
      rest.share = Math.min(1, Math.max(0, rest.share + (rest.up ? -dt : dt) / SIT)); const k = rest.share * rest.share * (3 - 2 * rest.share);
      const f = rest.from; body.x = f.x + (PLACE.x - f.x) * k; body.z = f.z + (PLACE.z - f.z) * k; body.facing = f.facing + Math.atan2(Math.sin(PLACE.facing - f.facing), Math.cos(PLACE.facing - f.facing)) * k; if (rest.up && !rest.share) rest.seat = null;
    }
    him.update(dt, body, rest, felt, lens.position, eyes);
  }
  function settle() { Object.assign(body, front); Object.assign(rest, { seat: null, share: 0, up: false }); wait = 0; light(0); motion.stand(body); him.springs.reset(); soak(120, () => move(1 / 60)); group.visible = false; }
  function light(dt) {                                       // the lamps and the fire that reach him
    if ((wait -= dt) > 0) return; wait = 0.5; const p = [body.x, body.y + (rest.seat ? 0.85 : 1.2), body.z]; felt.sum.setRGB(0.05, 0.05, 0.06); felt.dir.set(0, 0.05, 0);
    for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) { const e = tracer.lamp(p, null, s); if (!e) continue; felt.sum.r += e * c[0]; felt.sum.g += e * c[1]; felt.sum.b += e * c[2]; felt.dir.addScaledVector(way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(), e); }
    feelSky(tracer, p, felt.sum, felt.dir);
    felt.dir.normalize();
  }
  const remake = renewer(async l => dressed(await createWander(world, calm, l), () => him), next => { if (him.face) { if (next.face) next.face.feel = him.face.feel; him.face.dispose(); } discard(group); him = next; ({ group, motion } = him); scene.add(group); group.visible = false; listen(); him.detail(level); if (!mine && !abroad) settle(); });
  // Getting up from his place and going about the house on his own (src/life). rise(): he stands up, or sits down again. roam(true): from here on drive() says where he is.
  function rise(on = true) { risen = on; busy = 4; }
  function roam(on) { abroad = on; wait = Math.min(wait, 0.1); if (!on) { Object.assign(rest, { seat: null, share: 0, up: false }); body.speed = 0; rise(false); } return { x: body.x, y: body.y, z: body.z, facing: body.facing }; }
  function drive(dt, { player, rest: its, seen, who = null }) { Object.assign(body, { x: player.x, y: player.y, z: player.z, facing: player.facing }); group.visible = seen; if (!seen) return; wait = Math.min(wait, 0.12); light(dt); him.update(dt, player, its, felt, lens.position, who); }
  return {
    rise, roam, drive, get up() { return !rest.seat; }, get door() { return { ...front }; }, get motion() { return motion; },
    get him() { return him; }, remake, get tall() { return him.tall; }, hairBox: () => hairBox(him), detail(to) { level = to; him.detail(to); }, wear: v => him.wear(v), get wears() { return him.closet.wears; }, get seated() { return sits; }, get share() { return rest.share; },
    seat(on) { if (on === sits) return; sits = on; busy = 2.5; try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* storage is off */ } },
    away(on) { mine = on; if (!on && him.face) him.face.feel = null; risen = abroad = false; group.visible = false; if (!on) settle(); },
    spot: () => abroad ? { x: body.x, y: body.y, z: body.z, facing: body.facing } : { ...front },
    play(dt, { player, rest, seen, felt, eye, who = null }) { him.update(dt, player, rest, felt, eye, who); group.visible = seen; },
    // eyes: how high yours are above your feet.
    update(dt, player, eyes, watch) {
      if (abroad) return; busy -= dt; const room = roomAt(player.x, player.y + 0.5, player.z).id;
      lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
      group.visible = !SHUT.has(room) && (view.intersectsSphere(ball) || glass.sees(ball)); if (!group.visible && busy < 0) return;
      light(dt); move(dt, watch !== undefined ? watch : player.y < 0.6 ? who.set(player.x, player.y + eyes, player.z) : null);
    },
  };
}
