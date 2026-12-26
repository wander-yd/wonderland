// Daisy at home: her place on the sofa by the fire, in the light of the room.
// She looks at you when you come near. What else she does on her own, and when she gets up, comes from src/life.
import * as THREE from 'three';
import { glass } from '../mirror.js';
import { roomAt } from '../world.js';
import { soak } from '../turns.js';
import { thin } from '../detail.js';
import { FIRE, sources, flame } from '../light.js';
import { groundOf } from '../wander/walker.js';
import { createPlace, createSeating } from '../place.js';
import { createDaisy } from './daisy.js';
import { renewer, dressed, discard, hairBox } from '../maker/renew.js';

// The right-hand place on the sofa north of the fire: on the rug, clear of Lumo's spot by the hearth. STEP: where she stands, in front of it.
export const PLACE = { x: 9.53, y: 0.02, z: 6.2, facing: 0, h: 0.45, back: 0.36, wide: 0.6, front: 0.24 }, STEP = 0.5;
const KEY = 'wonderland:daisy-sits', SHUT = new Set(['toilet', 'storage', 'closet', 'bath', 'ensuite', 'dressing']);      // rooms she can't be seen from
const kept = () => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } };

// Keeps her place free of you and of Lumo. Call it before Lumo is made: he learns once what is in his way.
export const keepPlace = world => createPlace(world, PLACE, 'daisy');

export async function createHome({ scene, lens, tracer, world, stepped = () => {}, calm = 1, look = null }) {
  let sits = kept(), wait = 0, lit = false, busy = 0, mine = false, risen = false, abroad = false;
  // At home she stands on the floor of her place. While you are her, she walks on the real one.
  const real = world && groundOf(world), seating = world && createSeating(world), ground = Object.assign((x, z, y) => mine || abroad ? real(x, z, y) : PLACE.y, { wall: (x, z, y) => (mine || abroad) && real.wall(x, z, y), tread: (x, z, y) => mine || abroad ? real.tread(x, z, y) : undefined, soft: (x, z, y) => mine || abroad ? real.soft(x, z, y) : 0 });
  const make = look => createDaisy(ground, calm, look), take = l => { her = l; group = l.group; scene.add(group); group.visible = false; l.motion.onStep(() => { if (mine) stepped(); }); };
  let her, group; take(await make(look));
  const sum = new THREE.Color(), light = new THREE.Color(), own = new THREE.Color(1, 0.97, 0.95), dir = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(PLACE.x, 0.8, PLACE.z + 0.2), 1.05);

  const door = () => ({ x: PLACE.x + Math.sin(PLACE.facing) * STEP, y: PLACE.y, z: PLACE.z + Math.cos(PLACE.facing) * STEP, facing: PLACE.facing }), spot = () => abroad ? { ...her.body } : door();
  function settle() { const { x, y, z, facing } = door(); her.place(x, y, z, facing); if (sits && !risen) { her.sit(PLACE); soak(120, () => her.update(1 / 60)); } }
  settle();
  // You become her, or she goes back to her place.
  function away(on) { mine = on; risen = abroad = false; group.visible = false; lit = false; wait = 0; if (!on) settle(); }
  // You leave her where she is, sitting or standing, and she goes on by herself (src/life). From here on drive() says where she is.
  function stay() { mine = false; risen = abroad = true; }
  function play(dt, { player, rest, seen, who = null }) { wait = Math.min(wait, 0.12); her.update(dt, who, { player, seating: seating(rest) }); group.visible = seen; if (seen) feel(dt); }
  // Getting up from her place and going about the house on her own (src/life). rise(): she stands up, or sits down again. roam(true): from here on drive() says where she is.
  function rise(on = true) { risen = on; busy = 4; if (on) her.stand(); else if (sits) her.sit(PLACE) || her.again(); }
  function roam(on) { abroad = on; wait = Math.min(wait, 0.1); if (!on) rise(false); return { ...her.body }; }
  function drive(dt, now) { if (now.seen) play(dt, now); else { const { x, y, z, facing } = now.player; if (her.seated && !now.rest.seat) her.place(x, y, z, facing); Object.assign(her.body, { x, y, z, facing }); group.visible = false; } }      // up while nobody looks: they have to know, or they sit down on that seat again at home
  function seat(on) {
    if (on === sits) return; sits = on; try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* storage is off */ }
    if (mine || risen) return; busy = 2.5; if (on) her.sit(PLACE) || her.again(); else her.stand();
  }
  // The lamps and the fire that reach her. Her colours skip the house's film look, like Wander's.
  function feel(dt) {
    if ((wait -= dt) <= 0) {
      wait = 0.5; const p = [her.body.x, her.body.y + (her.seated ? 0.85 : 1.2), her.body.z + 0.1]; sum.setRGB(0.05, 0.05, 0.06); dir.set(0, 0.05, 0);
      for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) { const e = tracer.lamp(p, null, s); if (!e) continue; sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.addScaledVector(way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(), e); }
      const grey = Math.max(0.02, sum.r * 0.3 + sum.g * 0.59 + sum.b * 0.11); sum.multiplyScalar(1 / grey).lerp(own, 0.72).multiplyScalar(Math.min(1, 0.56 + 0.5 * grey)); dir.normalize();
    }
    const k = lit ? 1 - Math.exp(-dt * 4) : 1; light.lerp(sum, k); her.setLight(light); lit = true;
    to.copy(lens.position).sub(group.position).setY(0).normalize().multiplyScalar(0.5).add(dir); to.y = Math.max(to.y, 0.35); her.sun.value.lerp(to.normalize(), k).normalize();
  }
  // eyes: how high yours are above your feet.
  function update(dt, player, eyes, watch) {
    if (abroad) return;
    busy -= dt; const room = roomAt(player.x, player.y + 0.5, player.z).id;
    lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    group.visible = !SHUT.has(room) && (view.intersectsSphere(ball) || glass.sees(ball)); if (!group.visible && busy < 0) return;
    her.update(dt, watch !== undefined ? watch : player.y < 0.6 ? who.set(player.x, player.y + eyes, player.z) : null); if (group.visible) feel(dt);
  }
  // 'low' also has a lighter shape where that does not show.
  const shapes = new Map(), find = () => { shapes.clear(); group.traverse(o => { if (o.isSkinnedMesh && LIGHTER.has(o.name)) shapes.set(o.geometry, { full: o.geometry.index, light: null }); }); }; find(); let level = 'high';
  function detail(to) { level = to; her.detail(level); for (const [s, k] of shapes) s.setIndex(level === 'low' ? k.light ??= thin(s, 0.006) : k.full); }
  const remake = renewer(async l => dressed(await make(l), () => her), next => { discard(group); take(next); find(); detail(level); lit = false; wait = 0; if (!mine && !abroad) settle(); });
  return { rise, roam, drive, stay, get up() { return !her.seated; }, get door() { return door(); }, get motion() { return her.motion; }, remake, get tall() { return her.tall; }, hairBox: () => hairBox(her), seat, away, spot, play, update, detail, wear: v => her.wear(v), get wears() { return her.closet.wears; }, get seated() { return sits; }, get her() { return her; } };
}
const LIGHTER = new Set(['hair', 'boots']);
