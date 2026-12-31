// 切菜：爐子旁邊的砧板、刀和籃子，還有兩隻手怎麼拿刀、怎麼扶菜。
// Cutting vegetables by the stove: the board, the knife and the basket, and how both hands hold what they hold. The rules of the cut are in cut.js, what is seen in table.js and look.js.
// The knife leads and the right hand follows it, the left hand lies on the vegetable, so one movement fits everyone.
//   const cutting = createCutting({ scene, stone, player, rest, motion });   stone: the drawn worktop. motion(): your figure's
//   cutting.take(kind), cutting.put(), cutting.step(dt)      step: after you have moved, before your figure does
import * as THREE from 'three';
import { clamp, D } from '../maths.js';
import { actsOf } from '../life/acts.js';
import { fingersOf } from '../live/fingers.js';
import { createCutting as createRules } from './cut.js';
import { SETS } from './shapes.js';
import { BOARD, basket } from './look.js';
import { createTable } from './table.js';
import { createTableLight } from './light.js';
import { createShade } from './shade.js';
import { createSleeves } from './sleeves.js';

// 可以改：PLACE 砧板中間在哪裏（公尺）和斜幾度；WORK 菜和刀在砧板上的位置和斜度；BASKET 籃子在哪裏、斜幾度；STAND 人站在哪裏、面向哪裏。
export const PLACE = { x: 17.412, y: 0.942, z: 1.15, turn: 9 }, WORK = { x: 0, z: 0.022, turn: 37 }, BASKET = { x: 17.71, z: 1.13, turn: 78 }, STAND = { x: 17.095, z: 0.99, facing: Math.PI / 2 };
// How the right hand holds the knife, in the knife's own directions (to the point, to its back, to its right side), from recordings of real people cutting: TACO, Liu et al. 2024 (docs/assets.md), with the hand turned 15 degrees further across the handle: our fingers bend straight, and only so do they close round it.
// ALONG: where the fingers point, PALM: what the palm looks at. FROM: how far the wrist stays behind the middle of the handle, and OUT how far the handle stays below the palm, on a hand of 9.5 cm from wrist to middle knuckle.
export const HOLD = { along: [0.64, -0.09, 0.76], palm: [0.28, -0.85, -0.41], from: [0.092], out: 0.010, hand: 0.095, middle: [0, 0.0286, 0.158] };
// How the left hand lies on the vegetable, in the directions of the work: where the fingers point, what the palm looks at. BACK: how far the wrist stays behind it, on the same hand of 9.5 cm.
export const REST = { along: [0.78, -0.40, -0.47], palm: [0.1, -0.95, 0.25], back: 0.112, beside: 0.088, elbow: [0.85, -0.5, -0.3] }, TWIST = 130, ELBOW = [0.85, -0.5, -0.3];
// 可以改：REST.beside 左手離刀多遠（公尺）；ROLL 右手最多可以繞着刀柄轉多少，讓手腕直一點。
const ROLL = 0.5;

export function createCutting({ scene, stone, player, rest, motion }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), light = createTableLight(stone, [17.1, 0.75, 17.88, 1.44]), group = new THREE.Group(), desk = new THREE.Group(), low = (x, y) => 0.72 + 0.28 * clamp(y / 0.02);
  const fresh = m => { light.ready(m.geometry); m.userData.noHint = true; m.userData.lit = false; news.push(m); return m; }; let news = [];
  const table = createTable({ fresh }), shade = createShade(BOARD), willow = basket(); group.name = 'cutting'; desk.position.set(PLACE.x, PLACE.y, PLACE.z); desk.rotation.y = -Math.PI / 2 + PLACE.turn * D; table.work.position.set(WORK.x, 0, WORK.z); table.work.rotation.y = WORK.turn * D;
  willow.position.set(BASKET.x, PLACE.y - BOARD.t, BASKET.z); willow.rotation.y = BASKET.turn * D; desk.add(table.group, shade.mesh); group.add(desk, willow); scene.add(group); table.clear(); group.updateMatrixWorld(true);
  const still = []; for (const part of [table.wood, table.tool, willow]) part.traverse(m => { if (m.isMesh) { light.ready(m.geometry); still.push(m); } }); let lamps = '', wait = 0, cut = null, linked = null, bend = 0, round = 0;
  const inBasket = m => { for (let o = m; o; o = o.parent) if (o === willow) return true; return false; }, T = willow.userData.tall;
  function shine(m) { m.updateWorldMatrix(true, false); light.lay(m.geometry, m.matrixWorld, inBasket(m) ? (x, y) => m.parent.name === 'weave' ? 0.62 + 0.38 * clamp(y / T) : 0.80 : m.parent === table.wood ? () => 0.97 : m.parent === table.tool ? () => cut ? 2.2 : 1.3 : low, m.parent === table.tool && m.material.name === 'k-metal' ? 0.95 : 0); }

  const me = () => { const m = motion(); return m?.solve ? m : null; };
  function shoulders(m) { const k = m.rig.group.scale.x; return Object.fromEntries(['L', 'R'].map(e => [e, { at: m.rig.bones['upperArm' + e].getWorldPosition(V()), long: (m.arms[e].u.length() + m.arms[e].l.length()) * k, fore: m.rig.bones['hand' + e].getWorldPosition(V()).sub(m.rig.bones['lowerArm' + e].getWorldPosition(V())).normalize() }])); }
  // From the wrist to the middle knuckle, in metres.
  const palm = m => { const f = fingersOf(m)?.sides.R; return f ? f.joints[6].length() * m.rig.group.scale.x : 0.085; };
  const own = new THREE.Matrix4(), P = V(), U = V(), S = V(), away = V(), veg = new THREE.Matrix4();
  const put = ([a, b, c]) => V().addScaledVector(P, a).addScaledVector(U, b).addScaledVector(S, c).normalize();
  function hold(dt) {
    const m = me(), a = m && actsOf(m); if (!a) return; const arms = shoulders(m), hand = palm(m), k = hand / HOLD.hand; table.tool.updateWorldMatrix(true, false); own.copy(table.tool.matrixWorld);
    // the right hand: as real people hold it, and then a little round the handle until the wrist is straighter
    S.setFromMatrixColumn(own, 0); U.setFromMatrixColumn(own, 1); P.setFromMatrixColumn(own, 2).negate(); const along = put(HOLD.along), face = put(HOLD.palm); face.addScaledVector(along, -face.dot(along)).normalize();
    { const f = arms.R.fore, x = f.clone().addScaledVector(P, -f.dot(P)), y = along.clone().addScaledVector(P, -along.dot(P)); if (x.length() > 0.2 && y.length() > 0.2) { const to = Math.atan2(P.dot(away.crossVectors(y, x)), y.dot(x)); round += (clamp(to, -ROLL, ROLL) - round) * (1 - Math.exp(-dt * 6)); } along.applyAxisAngle(P, round); face.applyAxisAngle(P, round); }
    const mid = V(...HOLD.middle).applyMatrix4(own), R = { on: 'world', to: mid.addScaledVector(along, -HOLD.from[0] * k).addScaledVector(face, -0.0135 - HOLD.out * k), elbow: ELBOW, twist: TWIST, wrist: [0, 0, 0], face: face.toArray(), along: along.toArray(), holds: { shape: 'knife', at: table.tool.matrixWorld } };
    // the left hand: over the vegetable, the fingertips on its far side, away from the blade
    table.work.updateWorldMatrix(true, false); const w = table.work.matrixWorld, v = cut.vegs[cut.veg], x = cut.x - REST.beside, y = v.middle(clamp(x, v.a, v.b)); veg.copy(w).multiply(new THREE.Matrix4().makeTranslation(x, y, v.across?.() ?? 0)); const r = Math.max(v.radius(clamp(x, v.a, v.b)), v.radius(clamp(x - 0.035, v.a, v.b))); veg.scale(V(1, 1, 1).setScalar(r / 0.0195)); const to = (a, b, c) => V(a, b, c).transformDirection(w), l = to(...REST.along), n = to(...REST.palm); n.addScaledVector(l, -n.dot(l)).normalize();
    const L = { on: 'world', to: V().setFromMatrixPosition(veg).addScaledVector(l, -REST.back * k).addScaledVector(n, -(r + 0.0245 + 0.15 * hand)), elbow: REST.elbow, twist: TWIST, wrist: [0, 0, 0], face: n.toArray(), along: l.toArray(), holds: { shape: 'veg', at: veg } };
    // what an arm lacks, the back bends
    const lack = Math.max(...[['L', L], ['R', R]].map(([e, h]) => arms[e].at.distanceTo(h.to) - arms[e].long * 0.955)); bend = clamp(bend + clamp(lack, -0.03, 0.03) * dt * 260, 4, 34);
    linked = a; a.link = { L, R, chest: [bend, 0, 0], head: [clamp(32 - bend * 0.4, 12, 32), 0, 0] };
  }
  // Long arms stand further back, so that the elbows stay beside the body.
  function stand() { const m = me(), long = m ? (m.arms.R.u.length() + m.arms.R.l.length()) * m.rig.group.scale.x : 0.4; Object.assign(player, { x: STAND.x - clamp((long - 0.385) * 1.25, 0, 0.16), z: STAND.z, facing: STAND.facing, vx: 0, vz: 0 }); }
  // Whose sleeves are up. Clothes and people can be changed in the menu meanwhile.
  let sleeves = null, whose = null; const roll = m => { if (m && !fingersOf(m)) return; if (m) fingersOf(m).fit(); if (m?.rig !== whose) { sleeves?.down(); whose = m?.rig ?? null; sleeves = whose && createSleeves(whose); } sleeves?.up(); };
  const it = {
    group, table, light, get round() { return round; }, get cut() { return cut; }, get on() { return !!cut; },
    take(kind = 'carrot') { if (rest.seat) return; cut = createRules({ vegs: SETS[kind](), on: (what, e) => { if (what === 'touch') table.touched(); if (what === 'slice') table.fell(e); } }); table.lay(cut); bend = round = 0; stand(); },
    put() { cut = null; roll(null); if (linked) linked.link = null; linked = null; table.clear(); lamps = ''; wait = 0; },
    step(dt) {
      if (cut) { stand(); for (let left = dt; left > 1e-6; left -= 1 / 120) cut.step(Math.min(left, 1 / 120)); table.show(dt); }
      if ((wait -= dt) <= 0) { wait = cut ? 0.12 : 0.5; const now = light.key(); if (now !== lamps) { lamps = now; news = []; group.updateMatrixWorld(true); still.forEach(shine); table.work.traverse(m => m.isMesh && shine(m)); } else if (cut) table.tool.children.forEach(shine); }
      if (news.length) { for (const m of news) if (m.parent) shine(m); news = news.filter(m => !m.parent); }
      for (const { b, m } of table.pieces()) if (b.down && !m.userData.lit) { m.userData.lit = true; shine(m); }
      dark(); if (cut) { roll(me()); hold(dt); }
    },
  };
  // What throws a shadow on the wood: the knife, what is left of the vegetable, each slice, the basket and the board itself.
  const e = new THREE.Euler();
  function dark() {
    shade.begin(); shade.add({ x: 0.002, z: 0.004, a: BOARD.w / 2, b: BOARD.d / 2, high: 0.018, dark: 0.75, low: true }); { const q = desk.worldToLocal(V().copy(willow.position)); shade.add({ x: q.x, z: q.z, turn: willow.rotation.y - desk.rotation.y, a: willow.userData.rx * 0.95, b: willow.userData.rz * 0.95, high: 0.022, dark: 0.55, low: true }); }
    const c = Math.cos(table.work.rotation.y), s = Math.sin(table.work.rotation.y), on = (x, z) => ({ x: WORK.x + x * c + z * s, z: WORK.z + z * c - x * s }), t = table.work.rotation.y, tool = table.tool; e.setFromQuaternion(tool.quaternion, 'YXZ');
    if (cut) {
      for (const i of cut.vegs.keys()) if (i >= cut.veg && !(cut.last && i === cut.veg)) { const v = cut.vegs[i], b = i === cut.veg ? cut.end : v.b, r = v.radius((v.a + b) / 2); if (b - v.a > 0.002) shade.add({ ...on((v.a + b) / 2, v.across?.() ?? 0), turn: t, a: (b - v.a) / 2 * (v.across ? 0.8 : 1), b: r * (v.across ? 0.6 : 0.80), high: 0.004, dark: v.across ? 0.5 : 0.72 }); }
      for (const { b, m } of table.pieces()) { const v = cut.vegs[b.veg], r = v.radius((b.x0 + b.x1) / 2), wide = (b.x1 - b.x0) / 2 + r * Math.sin(Math.min(1.57, b.turn)) * 0.9; shade.add({ ...on(m.position.x + wide - (b.x1 - b.x0), v.across?.() ?? 0), turn: t, a: wide, b: r * (v.across ? 0.6 : 0.82), high: 0.003, dark: v.across ? 0.16 : 0.50 }); }
      if (linked) { const q = on(cut.x - REST.beside - 0.004, -0.014), h = desk.worldToLocal(V().copy(linked.link.R.to)); shade.add({ ...q, turn: t, a: 0.040, b: 0.040, high: 0.016, dark: 0.55 }); shade.add({ x: h.x, z: h.z, turn: t + Math.PI / 2, a: 0.055, b: 0.030, high: 0.05, dark: 0.35 }); }      // and the hands
      shade.add({ ...on(tool.position.x + 0.004, tool.position.z), turn: t + Math.PI / 2, a: 0.10, b: 0.002, high: Math.max(0.004, tool.position.y * 0.6 + 0.012), dark: 0.5 });
    } else { const mid = V(0, 0.026, 0).applyQuaternion(tool.quaternion).add(tool.position), far = V(0, 0.0286, 0.17).applyQuaternion(tool.quaternion).add(tool.position), turn = Math.atan2(-(far.z - mid.z), far.x - mid.x) + t; shade.add({ ...on(mid.x, mid.z), turn, a: 0.10, b: 0.021, high: 0.004, dark: 0.62 }); shade.add({ ...on(far.x, far.z), turn, a: 0.058, b: 0.012, high: 0.004, dark: 0.62 }); }
    shade.end();
  }
  return it;
}
