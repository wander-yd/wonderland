// 把 Lumo 的想法、動作和畫面接在一起。
// Lumo at home: his mind (mind.js) says where he is and what he does, move.js moves his body, and this file lights and draws him.
import { createFelt, tone, lean } from '../around.js';
import { measure } from '../felt.js';
import { readModel } from '../model.js';
import * as THREE from 'three';
import { turn } from '../turns.js';
import { glass } from '../mirror.js';
import { buildLumo } from './lumo.js';
import { createMind, MID } from './mind.js';
import { FLOOR_Y } from '../layout.js';
import { createMove } from './move.js';
import { thin } from '../detail.js';
import { dressLumo } from '../wardrobe/lumo.js';
import { createFinish } from '../finish/finish.js';
import { createFur } from './fur.js';
import { createCoat } from './coat.js';
import { createHide } from './hide.js';
import { soakOf } from './soak.js';

const LONG = 0.68 / 0.585;                         // 68 cm from nose to tail, from the 58.5 cm he was modeled at

// also: places that are someone's, even while they are out.
export async function createVisit(scene, lens, tracer, world, also = []) {
  const base = new URL('./', import.meta.url).href;
  const lumo = await buildLumo(await readModel(base + 'lumo.json'), base), g = lumo.group, light = new THREE.Color(), sum = new THREE.Color(), felt = createFelt(), PINK = new THREE.Color(1, 0.91, 0.91), way = new THREE.Vector3(), eye = new THREE.Vector3(), view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.5);
  g.scale.setScalar(LONG); g.visible = false; scene.add(g); let wait = 0, first = true;
  const finish = createFinish(lumo, 'lumo'), closet = dressLumo(lumo, 'own', finish.wets), fur = createFur(lumo, finish.wets), coat = createCoat(lumo), soak = soakOf(lumo, finish.soaked); lumo.tufts.grow(finish.wets.soaked);
  await turn(); const hide = createHide(lumo); await turn();
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.35 : 1, mind = createMind(world, { calm, also }), move = createMove(lumo, calm), your = {}, cam = { at: [0, 0, 0], way: [0, 0, 0], own: false };
  move.settle(mind.me); await turn();

  function feel(dt, x, y, z) {                    // the lamps and the fire that reach him
    if ((wait -= dt) <= 0 || first) {
      wait = 0.15; const p = [x, y, z]; measure(tracer, p, felt, { base: [0.10, 0.10, 0.12], up: 0.35 });
      tone(felt.sum, PINK, 0.35, 0.20, 0.38, 0.64, sum);     // warm, but still his own pink
    }
    const k = first ? 1 : 1 - Math.exp(-dt * 3); light.lerp(sum, k); lumo.sun.value.lerp(felt.dir, k).normalize(); lean(lumo.sun, felt, k); lumo.setLight(light); first = false;
  }

  // 'medium' draws his thin outline only from close by, 'low' leaves it out and has a lighter body too.
  const shapes = new Map(), outlines = []; let inked = Infinity, furry = 0;      // furry: from how near his fur is drawn, in metres
  g.traverse(o => { if (o.isSkinnedMesh && !o.material.transparent && !o.name.startsWith('tufts')) o.name.endsWith('Line') ? outlines.push(o) : shapes.set(o.geometry, { full: o.geometry.index, light: null }); });
  function detail(level) {
    inked = { high: Infinity, medium: 3.5, low: 0 }[level]; closet.detail(level); finish.detail(level); furry = level === 'high' ? 2.4 : 0; if (furry) fur.make(); else fur.show(0);
    for (const [s, k] of shapes) s.setIndex(level === 'low' ? k.light ??= thin(s, 0.006) : k.full);
  }

  const fluff = far => Math.max(0, Math.min(1, (furry - far) / 0.6));      // it grows in as you come closer
  // With a finish, his gills draw their own edge.
  function draw(line, near) { for (const o of outlines) o.visible = line && !(finish.step && o.name.startsWith('gill')); fur.show(near); lumo.tufts.show(near > 0 && soak.heavy + soak.wet > 0.15, closet.wears !== 'own'); }

  function update(dt, player, camera, seated) {
    lens.updateMatrixWorld(); lens.getWorldDirection(way);
    Object.assign(your, { x: player.x, y: player.y, z: player.z, facing: player.facing, speed: seated ? 0 : player.speed, seated }); cam.at[0] = lens.position.x; cam.at[1] = lens.position.y; cam.at[2] = lens.position.z; cam.way[0] = way.x; cam.way[1] = way.y; cam.way[2] = way.z; cam.own = camera.dist < 0.75;
    const me = move.hold ? mind.me : mind.update(dt, your, cam); move.update(dt, me); lumo.gills.heavy = soak.heavy; lumo.gills.update(dt, calm * (1 - 0.55 * (me.joy ?? 0)), mind.petted?.hand ?? mind.held); coat.step(dt);      // posed by hand, he waits where he is
    ball.center.set(me.x, me.y, me.z); eye.copy(lens.position);
    view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    g.visible = eye.distanceTo(ball.center) > (me.pose === 'held' ? 0.16 : 0.45) && (view.intersectsSphere(ball) || glass.sees(ball));
    if (g.visible) { const far = eye.distanceTo(ball.center); draw(far < inked, fluff(far)); feel(dt, me.x, me.y + 0.05, me.z); }
  }
  // While you are him: he flies where you go, walks once he is on the floor (fly.js), settles on seats, and curls up on a bed.
  // shift: from where he was to where you stand, on the first moments as him.
  const own = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, facing: 0, turn: 0, speed: 0, slope: 0, pose: 'hover', look: null, asleep: false, curious: false, eyes: 1 }, shift = { x: 0, z: 0, t: 0 }; let begun = false;
  function play(dt, { player, rest, seen }) {
    if (!begun) { const { me } = mind, x = shift.x - player.x, z = shift.z - player.z; if (Math.hypot(x, z) < 1.5 && Math.abs(own.y - player.y) < 9) { begun = true; Object.assign(shift, { x, z, t: 1.5 }); Object.assign(own, { x: player.x, z: player.z, facing: me.facing, turn: 0, vy: 0 }); } else shift.x = shift.z = 0; }
    const ease = Math.exp(-dt * 3); shift.x *= ease; shift.z *= ease;
    const s = rest.seat, k = s ? rest.share * rest.share * (3 - 2 * rest.share) : 0, seatY = s ? FLOOR_Y[s.f] + s.h + MID : 0, f = player.flight, up = f.alt + MID, y = up + (seatY - up) * k, walks = !s && (f.walking || f.hop), far = !begun || Math.hypot(player.x - own.x, player.z - own.z) > 0.9 || Math.abs(y - own.y) > 1.5, was = own.y, turned = Math.atan2(Math.sin(player.facing - own.facing), Math.cos(player.facing - own.facing));
    { const by = (y - own.y) * (1 - Math.exp(-dt * (walks ? 16 : 7))), top = (shift.t -= dt) > 0 ? 2.4 * dt : Infinity; own.y = far ? y : own.y + Math.max(-top, Math.min(top, by)); } own.x = player.x; own.z = player.z; own.facing = player.facing; begun = true;
    const e = 1 - Math.exp(-dt * 8); own.vx = s ? 0 : player.vx; own.vz = s ? 0 : player.vz; own.vy += ((far || !dt ? 0 : (own.y - was) / dt) - own.vy) * e; own.turn += ((far || !dt ? 0 : Math.max(-2.6, Math.min(2.6, turned / dt))) - own.turn) * e; own.speed = s ? 0 : player.speed;
    own.pose = k > 0.35 ? (s.pose === 'lie' ? 'curl' : 'sit') : walks ? (f.lying ? 'lie' : 'walk') : own.speed > 0.4 ? 'glide' : 'hover'; own.slope = walks ? f.slope : 0; own.lead = s || f.land ? 0 : f.rise; own.asleep = s?.pose === 'lie' && rest.share === 1; own.eyes += ((own.asleep ? 0 : 1) - own.eyes) * (1 - Math.exp(-dt * 2.2));
    own.x += shift.x; own.z += shift.z; move.update(dt, own); own.x = player.x; own.z = player.z; lumo.gills.heavy = soak.heavy; lumo.gills.update(dt, calm); coat.step(dt); g.visible = seen; if (seen) { const far = lens.getWorldPosition(eye).distanceTo(g.position); draw(inked > 0, fluff(far)); feel(dt, own.x, own.y + 0.05, own.z); }
  }
  // You become him, or he goes back to doing as he likes, from where you left him if that is somewhere he goes.
  // stay: you leave him where he is, and life.js shows him the way if he does not fly there by himself.
  function away(on, stay = false) {
    const { me, air } = mind; if (on) { shift.x = me.x; shift.z = me.z; own.y = me.y; } g.visible = false; begun = false; first = true; if (on) return;
    if (stay) { Object.assign(me, { x: own.x, y: own.y, z: own.z, facing: own.facing, turn: 0, vx: 0, vy: 0, vz: 0, down: 0 }); mind.start('hover'); return; }
    if (own.x || own.z) { const at = air.free(own.x, own.y, own.z) ? own : { x: 9.3, y: 1.3, z: 7.6 }; Object.assign(me, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, down: 0 }); mind.start('hover'); }
    move.settle(me);
  }
  const spot = () => ({ x: mind.me.x, y: 0, z: mind.me.z, facing: mind.me.facing });      // the floor below him; alt, from life.js, is how high he is himself
  return { wear: closet.wear, get wears() { return closet.wears; }, update, detail, away, spot, play, group: g, mind, move, fur, coat, hide, soak, finish };
}
