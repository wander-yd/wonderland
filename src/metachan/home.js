// Metachan at home: puts her at her place in each look of her room, in the light of that room.
// She looks at you when you come near. What else she does on her own, and when she gets up, comes from src/life.
import * as THREE from 'three';
import { glass } from '../mirror.js';
import { FLOOR_Y } from '../layout.js';
import { roomAt, furnish } from '../world.js';
import { upstairs } from '../room/shapes-of.js';
import { soak } from '../turns.js';
import { thin } from '../detail.js';
import { FIRE, sources, flame } from '../light.js';
import { groundOf } from '../wander/walker.js';
import { createSeating, createOwnSeat } from '../place.js';
import { createMetachan } from './metachan.js';
import { renewer, dressed, discard, hairBox } from '../maker/renew.js';

const SITS = 'wonderland:metachan-sits', WINGS = 'wonderland:metachan-wings', FLOOR = FLOOR_Y[1];
const kept = (key, first) => { try { return (localStorage.getItem(key) ?? first) === 'yes'; } catch { return first === 'yes'; } }, keep = (key, on) => { try { localStorage.setItem(key, on ? 'yes' : 'no'); } catch { /* storage is off */ } };

export async function createMetachanHome({ scene, lens, tracer, world, player, stepped = () => {}, calm = 1, look = null }) {
  let floor = FLOOR, place = null, sits = kept(SITS, 'yes'), wide = kept(WINGS, 'no'), wait = 0, lit = false, busy = 0, put = null, wanted = null, mine = false, risen = false, abroad = false; if (wide) sits = false;
  // At home she stands on the floor of her place. While you are her, she walks on the real one.
  const real = world && groundOf(world), seating = world && createSeating(world), ground = Object.assign((x, z, y) => mine || abroad ? real(x, z, y) : floor, { wall: (x, z, y) => (mine || abroad) && real.wall(x, z, y), tread: (x, z, y) => mine || abroad ? real.tread(x, z, y) : undefined, soft: (x, z, y) => mine || abroad ? real.soft(x, z, y) : 0 });
  const hers = createOwnSeat();
  const make = look => createMetachan(ground, calm, look), shining = [], take = l => {
    her = l; group = l.group; scene.add(group); group.visible = false; l.motion.onStep(() => { if (mine) stepped(); });
    shining.length = 0; group.traverse(o => { if (o.isSkinnedMesh && ['halo', 'glow'].includes(o.name)) shining.push(o.material); });
  };
  let her, group; take(await make(look));
  const sum = new THREE.Color(), light = new THREE.Color(), own = new THREE.Color(0.97, 0.98, 1), dir = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(), who = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.25);

  // What you bump into is where she is now. It waits until you have stepped out of it, so you never get stuck in her.
  function stop(r) { if (put) for (const k in put) for (const v of put[k]) world[k].splice(world[k].indexOf(v), 1); put = null; wanted = r && { r, h: 1.4, k: 'metachan' }; }
  function bump() { if (!wanted) return; const [x, z, w, d] = wanted.r, g = 0.3; if (player.y > 1.9 && player.x > x - g && player.x < x + w + g && player.z > z - g && player.z < z + d + g) return; put = furnish(upstairs([wanted])); for (const k in put) world[k].push(...put[k]); wanted = null; }

  const seatOf = () => ({ ...place, x: place.at[0], y: floor, z: place.at[1] });
  // Where she stands: a step in front of her seat, or a place of its own where a table is in the way of getting up.
  function stands() {
    if (!place.stand) { const { at: [x, z], facing, step } = place; return her.place(x + Math.sin(facing) * step, floor, z + Math.cos(facing) * step, facing); }
    const near = player.y > 1.9 && Math.hypot(player.x - place.stand.at[0], player.z - place.stand.at[1]) < 0.8, [x, z] = near ? place.stand.other : place.stand.at; her.place(x, floor, z, place.stand.facing); stop([x - 0.3, z - 0.3, 0.6, 0.6]);
  }
  const rest = n => soak(n * 60, () => her.update(1 / 60));
  // Her place in this look of the room, at once: used when the look changes.
  function settle(look) {
    place = look.metachan; hers(mine ? place : null); stop(null); if (mine || abroad) return;
    group.visible = false; lit = false; wait = 0; if (!place) return;
    floor = FLOOR + place.y; her.wings.set(wide, true); stop(place.block); stands(); if (sits && !risen) { stop(place.block); her.place(place.at[0] + Math.sin(place.facing) * (place.step ?? 0), floor, place.at[1] + Math.cos(place.facing) * (place.step ?? 0), place.facing); her.sit(seatOf()); } rest(2);
  }
  function seat(on) {
    if (on === sits) return; sits = on; keep(SITS, on); if (on && wide) { wide = false; keep(WINGS, false); her.wings.set(false); } if (!place || mine || risen) return; busy = 4;
    if (on) return;                                     // update() sits her down once her wings are in
    if (place.stand) { stands(); rest(1); } else her.stand();
  }
  // Open wings need room, so she gets up first.
  function wings(on) { if (on === wide) return; if (on) seat(false); wide = on; keep(WINGS, on); busy = 4; if (!on) her.wings.set(false); }
  // Where she gets up and sits down: in front of her seat, or beside it where a table is in the way.
  const door = () => { if (!place) return null; const { at: [x, z], facing, step } = place, y = FLOOR + place.y; return !place.stand ? { x: x + Math.sin(facing) * step, y, z: z + Math.cos(facing) * step, facing } : sits ? { x: x - 0.02, y, z: z - 0.51, facing } : { x: place.stand.at[0], y, z: place.stand.at[1], facing: place.stand.facing }; };
  // Getting up from her place and going about the house on her own (src/life). rise(): she stands up, or sits down again. roam(true): from here on drive() says where she is.
  function rise(on = true) { risen = on; busy = 4; if (on) { her.wings.set(false); her.stand(place.stand && sits ? door() : null); } else if (sits && place) her.sit(seatOf()) || her.again(); }
  function roam(on) { abroad = on; wait = Math.min(wait, 0.1); if (on) stop(null); else if (place) { floor = FLOOR + place.y; if (!place.stand || sits) stop(place.block); else stop([place.stand.at[0] - 0.3, place.stand.at[1] - 0.3, 0.6, 0.6]); rise(false); } return { ...her.body }; }
  function drive(dt, now) { if (now.seen) { play(dt, { ...now, folded: true }); } else { const { x, y, z, facing } = now.player; if (her.seated && !now.rest.seat) her.place(x, y, z, facing); Object.assign(her.body, { x, y, z, facing }); group.visible = false; } }      // up while nobody looks: they have to know, or they sit down on that seat again at home
  // You become her, or she goes back to her place.
  function away(on) { mine = on; risen = abroad = false; settle({ metachan: place }); if (on) { group.visible = false; lit = false; wait = 0; } }
  // You leave her where she is, sitting or standing, and she goes on by herself (src/life). From here on drive() says where she is.
  function stay() { mine = false; risen = abroad = true; hers(null); stop(null); }
  const spot = () => abroad ? { ...her.body } : ({ x: group.position.x + (sits ? Math.sin(place.facing) * (place.step || 0.36) : 0), y: FLOOR, z: group.position.z + (sits ? Math.cos(place.facing) * (place.step || 0.36) : 0), facing: place.facing });
  function play(dt, { player, rest, seen, who = null, folded = false }) {
    floor = player.y; wait = Math.min(wait, 0.12); her.wings.set(wide && !folded && !rest.seat); her.update(dt, who, { player, seating: seating(rest) }); group.visible = seen; if (seen) feel(dt);
  }
  // The lamps that reach her. Her colours skip the house's film look, like Wander's.
  function feel(dt) {
    if ((wait -= dt) <= 0) {
      wait = 0.5; const p = [group.position.x, floor + (her.seated ? 0.8 : 1.15), group.position.z]; sum.setRGB(0.05, 0.05, 0.06); dir.set(0, 0.05, 0);
      for (const [s, c] of [...sources.map(s => [s, s.c]), [flame, FIRE]]) { const e = tracer.lamp(p, null, s); if (!e) continue; sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.addScaledVector(way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(), e); }
      const grey = Math.max(0.02, sum.r * 0.3 + sum.g * 0.59 + sum.b * 0.11); sum.multiplyScalar(1 / grey).lerp(own, 0.72).multiplyScalar(Math.min(1, 0.56 + 0.5 * grey)); dir.normalize();
    }
    const k = lit ? 1 - Math.exp(-dt * 4) : 1; light.lerp(sum, k); her.setLight(light); for (const s of shining) s.color.setScalar(1); lit = true;
    to.copy(lens.position).sub(group.position).setY(0).normalize().multiplyScalar(0.5).add(dir); to.y = Math.max(to.y, 0.35); her.sun.value.lerp(to.normalize(), k).normalize();
  }
  function update(dt, camera, watch) {
    if (!place || abroad) return; busy -= dt; bump();
    if (sits && !risen && her.wings.open < 0.05 && (!her.seated || her.leaving)) { if (place.stand) { stop(place.block); her.place(place.at[0], floor, place.at[1], place.facing); her.sit(seatOf()); rest(2); } else her.sit(seatOf()) || her.again(); }
    if (wide && !risen && !her.seated) her.wings.set(true);
    // Drawn only when she could be seen: through the windows, or from upstairs close by.
    const spot = roomAt(player.x, player.y + 0.5, player.z), out = spot.id === 'forest' || spot.id === 'petyard';
    ball.center.set(group.position.x, floor + 0.85, group.position.z); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    group.visible = (out || player.y > 1.9 && Math.hypot(player.x - group.position.x, player.z - group.position.z) < 10) && (view.intersectsSphere(ball) || glass.sees(ball));
    if (!group.visible && busy < 0) return;
    her.update(dt, watch !== undefined ? watch : spot.id === 'reserved' ? who.set(player.x, player.y + camera.eye, player.z) : null); if (group.visible) feel(dt);
  }
  // 'low' also has lighter hair and wings.
  const shapes = new Map(), find = () => { shapes.clear(); group.traverse(o => { if (o.isSkinnedMesh && ['hair', 'wing', 'inner'].includes(o.name)) shapes.set(o.geometry, { full: o.geometry.index, light: null }); }); }; find(); let level = 'high';
  function detail(to) { level = to; her.detail(level); for (const [s, k] of shapes) s.setIndex(level === 'low' ? k.light ??= thin(s, 0.006) : k.full); }
  const remake = renewer(async l => dressed(await make(l), () => her), next => { discard(group); take(next); find(); detail(level); lit = false; wait = 0; her.wings.set(wide, true); if (!mine) settle({ metachan: place }); });
  return { rise, roam, drive, stay, get up() { return !her.seated && her.wings.open < 0.05; }, get door() { return door(); }, get motion() { return her.motion; }, remake, get tall() { return her.tall; }, hairBox: () => hairBox(her), settle, seat, wings, away, spot, play, update, detail, wear: v => her.wear(v), get wears() { return her.closet.wears; }, get seated() { return sits; }, get open() { return wide; }, get her() { return her; } };
}
