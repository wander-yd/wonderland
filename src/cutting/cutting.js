// 切菜：爐子旁邊的砧板、刀和籃子，還有兩隻手怎麼拿刀、怎麼扶菜。
// Cutting vegetables by the stove: the board, the knife and the basket, and how both hands hold what they hold. The rules of the cut are in cut.js, what is seen in table.js and look.js.
// The knife leads and the right hand follows it, the left hand lies on the vegetable, so one movement fits everyone.
//   const cutting = createCutting({ scene, stone, player, rest, motion, told });   stone: the drawn worktop. motion(): your figure's. told(what, e): what happens to the vegetable, from cut.js, and 'laid': the knife lies there
//   cutting.begin(kind), cutting.take(kind), cutting.put(quick, gone)      begin: somebody comes to the board and goes on with what lies there. take: a fresh vegetable out of the basket. put: the knife is laid down, what is cut stays there
//   cutting.on, cutting.ready, cutting.over      somebody is at it; the knife is in hand and the vegetable lies there; all of it is cut
//   cutting.step(dt)      after you have moved, before your figure does
import * as THREE from 'three';
import { clamp, turn, D } from '../maths.js';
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
export const PLACE = { x: 17.412, y: 0.942, z: 1.15, turn: 9 }, WORK = { x: 0, z: 0.022, turn: 37 }, BASKET = { x: 17.60, z: 0.87, turn: -10 }, STAND = { x: 17.095, z: 0.99, facing: Math.PI / 2 };
// Kept free for the vegetables: nothing that is carried about is put down on the board or in the basket (src/carry/tops.js).
export const WORKING = [PLACE, BASKET].map(({ x, z }) => ({ f: 0, h: PLACE.y, at: [x, z] }));
// How the right hand holds the knife, in the knife's own directions (to the point, to its back, to its right side), from recordings of real people cutting: TACO, Liu et al. 2024 (docs/assets.md), with the hand turned 15 degrees further across the handle: our fingers bend straight, and only so do they close round it.
// ALONG: where the fingers point, PALM: what the palm looks at. FROM: how far the wrist stays behind the middle of the handle, and OUT how far the handle stays below the palm, on a hand of 9.5 cm from wrist to middle knuckle.
export const HOLD = { along: [0.64, -0.09, 0.76], palm: [0.28, -0.85, -0.41], from: [0.092], out: 0.010, hand: 0.095, middle: [0, 0.0286, 0.158] };
// How the left hand lies on the vegetable, in the directions of the work: where the fingers point, what the palm looks at. BACK: how far the wrist stays behind it, on the same hand of 9.5 cm.
export const REST = { along: [0.78, -0.40, -0.47], palm: [0.1, -0.95, 0.25], back: 0.112, beside: 0.088, elbow: [0.85, -0.5, -0.3] }, TWIST = 130, ELBOW = [0.85, -0.5, -0.3];
// 可以改：REST.beside 左手離刀多遠（公尺）；ROLL 右手最多可以繞着刀柄轉多少，讓手腕直一點。
const ROLL = 0.5;
// 可以改：扶蘑菇時：TIPS.far 指尖在刀左邊多遠（公尺），least 蘑菇切到剩一點時，手最低放到多低；closer 比扶紅蘿蔔時近多少；side 往你這邊移多少。CLEAR 指尖離刀至少多遠（公尺），手指長的人會自己把手往後移。
const TIPS = { far: 0.022, least: 0.013, closer: 0.001, side: 0.014, up: -0.003 }, GAP = 0.03, CLEAR = 0.0190;
// 可以改：拿菜的時間（秒）：GRAB 手伸到籃子要多久，CARRY 拿到砧板上要多久；LIFT 拿過來時舉多高（公尺）；PICK 右手伸到刀上要多久；COME 走到砧板前要多久。
const GRAB = 0.5, CARRY = 0.7, LIFT = 0.055, PICK = 0.3, COME = 0.45;
// Where the hand comes to the basket, seen from its middle; how far beside what it takes it is, on your side; and how much lower than a palm over a knife that stands a knife lies.
const HAND = new THREE.Vector3(-0.06, 0.03, -0.075).applyAxisAngle(new THREE.Vector3(0, 1, 0), -BASKET.turn * D), NEAR = [-0.012, 0.015, -0.012], OVER = 0.022, REACH = [0.25, -1, 0.1];      // REACH: where the left elbow points on the way there: down, or the sleeve fills the picture

export function createCutting({ scene, stone, player, rest, motion, springs = () => null, told = () => {} }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), light = createTableLight(stone, [17.1, 0.75, 17.88, 1.44]), group = new THREE.Group(), desk = new THREE.Group(), deeper = (x, y) => 0.72 + 0.28 * clamp(y / 0.02);
  const fresh = m => { light.ready(m.geometry); m.userData.noHint = true; m.userData.lit = false; news.push(m); return m; }; let news = [];
  const table = createTable({ fresh, laid: () => told('laid') }), shade = createShade(BOARD), willow = basket(); group.name = 'cutting'; desk.position.set(PLACE.x, PLACE.y, PLACE.z); desk.rotation.y = -Math.PI / 2 + PLACE.turn * D; table.work.position.set(WORK.x, 0, WORK.z); table.work.rotation.y = WORK.turn * D;
  willow.position.set(BASKET.x, PLACE.y - BOARD.t, BASKET.z); willow.rotation.y = BASKET.turn * D; desk.add(table.group, shade.mesh); group.add(desk, willow); scene.add(group); table.clear(); group.updateMatrixWorld(true);
  const still = []; for (const part of [table.wood, table.tool, willow]) part.traverse(m => { if (m.isMesh) { light.ready(m.geometry); still.push(m); } }); let lamps = '', wait = 0, cut = null, linked = null, bend = 0, round = 0, on = false, fetch = null, grab = 0, came = null, kind = 'carrot';
  const inBasket = m => { for (let o = m; o; o = o.parent) if (o === willow) return true; return false; }, T = willow.userData.tall;
  function shine(m) { m.updateWorldMatrix(true, false); light.lay(m.geometry, m.matrixWorld, inBasket(m) ? (x, y) => m.parent.name === 'weave' ? 0.62 + 0.38 * clamp(y / T) : 0.80 : m.parent === table.wood ? () => 0.97 : m.parent === table.tool ? () => 1.3 + 0.9 * (1 - table.down) : deeper, m.parent === table.tool && m.material.name === 'k-metal' ? 0.95 : 0); }

  const me = () => { const m = motion(); return m?.solve ? m : null; };
  function shoulders(m) { const k = m.rig.group.scale.x; return Object.fromEntries(['L', 'R'].map(e => [e, { at: m.rig.bones['upperArm' + e].getWorldPosition(V()), long: (m.arms[e].u.length() + m.arms[e].l.length()) * k, fore: m.rig.bones['hand' + e].getWorldPosition(V()).sub(m.rig.bones['lowerArm' + e].getWorldPosition(V())).normalize() }])); }
  // From the wrist to the middle knuckle, in metres.
  const smoothly = k => k * k * (3 - 2 * k);
  const palm = m => { const f = fingersOf(m)?.sides.R; return f ? f.joints[6].length() * m.rig.group.scale.x : 0.085; };
  const own = new THREE.Matrix4(), turned = new THREE.Matrix4(), P = V(), U = V(), S = V(), away = V(), veg = new THREE.Matrix4(), shift = new THREE.Matrix4();
  const put = ([a, b, c]) => V().addScaledVector(P, a).addScaledVector(U, b).addScaledVector(S, c).normalize();
  // On something short: how high what is left of it is under the hand.
  const over = (v, x) => { let r = 0.018, y = 0.018; for (const d of [-0.035, 0, 0.03, 0.055]) { const at = clamp(x + d, v.a, v.b); if (v.radius(at) > r) { r = v.radius(at); y = v.middle(at); } } return [r, y]; };      // the thickest place under the hand
  let tips = 1, shy = 0, low = 0.022; const tall = x => { const v = cut.vegs.find((v, i) => i >= cut.veg && x > v.a && x < v.b); if (!v) return 0; const o = v.outline(x, 24); let h = 0; for (let i = 0; i < o.length; i += 2) h = Math.max(h, o[i]); return h; };
  function hold(dt) {
    const m = me(), a = m && actsOf(m); if (!a) return; const arms = shoulders(m), hand = palm(m), k = hand / HOLD.hand, right = on && (table.held || grab > 0) || table.down < 0.97, left = fetch || on && cut?.at !== 'done'; if (!right && !left) return free();
    // the hand stays as it is while the knife turns onto its side: fingers roll a handle, they don't go under it
    table.tool.updateWorldMatrix(true, false); { const mid = V(...HOLD.middle).applyMatrix4(table.tool.matrixWorld); table.work.updateWorldMatrix(true, false); own.makeRotationFromQuaternion(table.upright).premultiply(turned.extractRotation(table.work.matrixWorld)); own.setPosition(mid.sub(V(...HOLD.middle).applyMatrix4(own))); own.elements[13] += OVER * smoothly(table.down); }
    // the right hand: as real people hold it, and then a little round the handle until the wrist is straighter
    S.setFromMatrixColumn(own, 0); U.setFromMatrixColumn(own, 1); P.setFromMatrixColumn(own, 2).negate(); const along = put(HOLD.along), face = put(HOLD.palm); face.addScaledVector(along, -face.dot(along)).normalize();
    { const f = arms.R.fore, x = f.clone().addScaledVector(P, -f.dot(P)), y = along.clone().addScaledVector(P, -along.dot(P)); if (x.length() > 0.2 && y.length() > 0.2) { const to = Math.atan2(P.dot(away.crossVectors(y, x)), y.dot(x)); round += (clamp(to, -ROLL, ROLL) - round) * (1 - Math.exp(-dt * 6)); } along.applyAxisAngle(P, round); face.applyAxisAngle(P, round); }
    const mid = V(...HOLD.middle).applyMatrix4(own), R = { on: 'world', to: mid.addScaledVector(along, -HOLD.from[0] * k).addScaledVector(face, -0.0135 - HOLD.out * k), elbow: ELBOW, twist: TWIST, wrist: [0, 0, 0], face: face.toArray(), along: along.toArray(), ...table.down < 0.6 ? { holds: { shape: 'knife', at: own } } : { grip: 0.35 } };
    // the left hand: over the vegetable, the fingertips on its far side, away from the blade
    const w = table.work.matrixWorld, v = cut.vegs[cut.veg], gap = Math.min(REST.beside, 0.088 + (k - 1) * GAP) - (v.across ? TIPS.closer : 0) + shy, x = cut.x - gap; if (v.across) low += (Math.max(TIPS.least, Math.max(...[0, 1, 2, 3].map(i => tall(x + (gap - TIPS.far) * i / 3))) / 2 + TIPS.up) - low) * (1 - Math.exp(-dt * 10)); const y = v.across ? low : over(v, x)[1]; veg.copy(w).multiply(new THREE.Matrix4().makeTranslation(x, y, (v.across?.() ?? 0))); if (fetch) veg.premultiply(shift.makeTranslation(...V(...fetch.by).transformDirection(w).multiplyScalar(Math.hypot(...fetch.by)).toArray())); const r = v.across ? low : over(v, x)[0]; veg.scale(V(1, 1, 1).setScalar(r / 0.0195)); const to = (a, b, c) => V(a, b, c).transformDirection(w), l = to(...REST.along), n = to(...REST.palm); n.addScaledVector(l, -n.dot(l)).normalize();
    const far = fetch ? 1 - smoothly(clamp((fetch.t - GRAB) / CARRY)) : 0, L = { on: 'world', to: V().setFromMatrixPosition(veg).add(V(0, 0, 1).transformDirection(w).multiplyScalar(v.across ? TIPS.side : 0)).addScaledVector(l, -REST.back * k).addScaledVector(n, -(r + 0.0245 + 0.15 * hand)), elbow: REST.elbow.map((v, i) => v + (REACH[i] - v) * far), twist: TWIST, wrist: [0, 0, 0], face: n.toArray(), along: l.toArray(), holds: { shape: 'veg', at: veg } };
    // what an arm lacks, the back bends
    const both = { ...left && { L }, ...right && { R } }, lack = Math.max(...Object.entries(both).map(([e, h]) => arms[e].at.distanceTo(h.to) - arms[e].long * 0.955)); bend = clamp(bend + clamp(lack, -0.03, 0.03) * dt * 800, 4, 34);
    if (left && !fetch) { const hand = m.rig.bones.handL, fingers = fingersOf(m); if (fingers) { shift.copy(w).invert().multiply(hand.matrixWorld); tips = Math.min(...fingers.points('L').slice(4).map(q => cut.x - q.applyMatrix4(shift).x)); shy = clamp(shy + (tips < CLEAR ? CLEAR - tips : tips > CLEAR + 0.004 ? -0.002 : 0) * dt * 12, 0, 0.015); } }      // whose fingers reach nearer to the blade keeps the hand further back
    if (linked && linked !== a) linked.link = null; linked = a; a.link = { ...both, chest: [bend, 0, 0], head: [clamp(32 - bend * 0.4, 12, 32), 0, 0] };
  }
  const free = () => { if (linked) linked.link = null; linked = null; };
  // The vegetable comes out of the basket in the left hand. by: how far from its place it still is, in the directions of the work.
  function bring(dt) {
    if (!fetch) return; fetch.t += dt * (on ? 1 : hurry ? 4 : 1.6); const s = clamp((fetch.t - GRAB) / CARRY), k = smoothly(s); if (!fetch.took && fetch.t >= GRAB) { fetch.took = true; out(kind); news.push(...meshes(table.all)); }
    fetch.by = fetch.from.map((v, i) => v * (1 - k) + (i === 1 ? LIFT * Math.sin(Math.PI * k ** 0.6) : 0)); table.come({ by: fetch.by, seen: fetch.took, size: 0.78 + 0.22 * clamp(s * 2.5) }); if (s === 1) { fetch = null; table.come(null); lamps = ''; wait = 0; }
  }
  const meshes = o => { const l = []; o?.traverse(m => m.isMesh && l.push(m)); return l; };
  // One of them less in the basket, two of the mushrooms. When there are not enough, it has been filled again.
  const TAKES = { carrot: 1, mushroom: 2 }; const stock = k => willow.children.filter(o => o.name === k), there = k => stock(k).filter(o => o.visible);
  // The ones that are taken next: those nearest to the hand.
  const next = k => there(k).sort((a, b) => a.position.distanceTo(HAND) - b.position.distanceTo(HAND)).slice(0, TAKES[k]);
  function fill(k) { if (there(k).length < TAKES[k]) for (const o of stock(k)) o.visible = true; } function out(k) { next(k).forEach(o => { o.visible = false; }); }
  // Long arms stand further back, so that the elbows stay beside the body.
  function place() { const m = me(), long = m ? (m.arms.R.u.length() + m.arms.R.l.length()) * m.rig.group.scale.x : 0.4; return { x: STAND.x - clamp((long - 0.385) * 1.25, 0, 0.16), z: STAND.z }; }
  function stand(dt) { const to = place(); came.t += dt; const k = smoothly(clamp(came.t / COME)), off = turn(came.facing - STAND.facing); Object.assign(player, { x: came.x + (to.x - came.x) * k, z: came.z + (to.z - came.z) * k, facing: STAND.facing + off * (1 - k), vx: 0, vz: 0 }); }
  // Whose sleeves are up. Clothes and people can be changed in the menu meanwhile.
  let hurry = false, sleeves = null, whose = null, bag = null; const roll = m => { if (m && !fingersOf(m)) return; if (m) fingersOf(m).fit(); if (m?.rig !== whose) { sleeves?.down(); bag?.tuck(null); whose = m?.rig ?? null; bag = whose && springs(); sleeves = whose && createSleeves(whose); } sleeves?.up(); bag?.tuck(() => false); };      // tuck: a bag on the shoulder would hang in front of the hands
  const it = {
    // Slices for the pot: how many lie there, and taking them. What is not cut yet stays and can be cut later.
    get slices() { return cut && !on && !fetch ? table.pieces().filter(({ b }) => !b.last || kind !== 'carrot').length : 0; }, give: n => { lamps = ''; return table.give(n); }, back: list => { lamps = ''; table.back(list); },
    group, table, light, basket: willow, get round() { return round; }, get cut() { return cut; }, get on() { return on; }, get kind() { return kind; }, get fetching() { return !!fetch; }, place,
    get ready() { return on && !!cut && !fetch && table.held && table.down === 0; }, get over() { return !!cut && !!cut.last && (cut.at === 'done' || cut.at === 'rising'); }, get idle() { return on && !fetch && cut?.at === 'done' && table.down === 1; },
    begin(what = kind) { if (on || rest.seat) return false; on = true; hurry = table.quick = false; came = { t: 0, x: player.x, z: player.z, facing: player.facing }; bend = round = grab = 0; if (!cut || it.over) it.take(what); return true; },
    take(what = kind) {
      kind = what; if (!SETS[kind]) return; fill(kind); if (cut) cut.hold(false); table.held = false; grab = 0; cut = createRules({ vegs: SETS[kind](), on: (what, e) => { if (what === 'touch') table.touched(); if (what === 'slice') table.fell(e); told(what, e); } }); table.lay(cut); group.updateMatrixWorld(true);
      const v = cut.vegs[0], x = clamp(cut.x - REST.beside, v.a, v.b), q = next(kind)[0]?.getWorldPosition(V()) ?? willow.position.clone(), at = table.work.worldToLocal(q.add(V(...NEAR))); fetch = { t: 0, took: false, from: [at.x - x, at.y - v.middle(x), at.z - (v.across?.() ?? 0)] }; bring(0); lamps = ''; wait = 0;
    },
    // What was begun is finished: a vegetable on its way still comes to the board, the knife is laid down. quick: somebody walks off. gone: whoever it was isn't there any more, and lets go of everything.
    put(quick = false, gone = false) { on = false; hurry = quick; table.quick = quick; table.held = false; grab = 0; cut?.hold(false); if (cut) cut.taps = 0; if (gone) { free(); roll(null); } lamps = ''; wait = 0; },
    step(dt) {
      bring(dt); if (on) { stand(dt); if (!table.held && !(cut.at === 'done') && (!fetch || fetch.t > GRAB + CARRY * 0.45)) { grab += dt; if (grab > PICK && (!fetch || fetch.t > GRAB + CARRY * 0.8)) table.held = true; } if (cut.at === 'done' && table.held && table.down === 1) { table.held = false; grab = 0; } }
      if (cut) { if (it.ready || !on || cut.at === 'done') for (let left = dt; left > 1e-6; left -= 1 / 120) cut.step(Math.min(left, 1 / 120)); table.show(dt); }
      if ((wait -= dt) <= 0) { wait = on ? 0.12 : 0.5; const now = light.key(); if (now !== lamps) { lamps = now; news = news.filter(m => !m.parent); group.updateMatrixWorld(true); still.forEach(shine); table.work.traverse(m => m.isMesh && shine(m)); } else if (on) table.tool.children.forEach(shine); }
      if (news.length) { for (const m of news) if (m.parent) shine(m); news = news.filter(m => !m.parent); }
      for (const { b, m } of table.pieces()) if (b.down && !m.userData.lit) { m.userData.lit = true; shine(m); }
      dark(); if (on || linked) { if (on) roll(me()); if (cut) hold(dt); if (!on && !linked) roll(null); }
    },
  };
  // What throws a shadow on the wood: the knife, what is left of the vegetable, each slice, the basket and the board itself.
  const e = new THREE.Euler();
  function dark() {
    shade.begin(); shade.add({ x: 0.002, z: 0.004, a: BOARD.w / 2, b: BOARD.d / 2, high: 0.018, dark: 0.75, low: true }); { const q = desk.worldToLocal(V().copy(willow.position)); shade.add({ x: q.x, z: q.z, turn: willow.rotation.y - desk.rotation.y, a: willow.userData.rx * 0.95, b: willow.userData.rz * 0.95, high: 0.022, dark: 0.55, low: true }); }
    const c = Math.cos(table.work.rotation.y), s = Math.sin(table.work.rotation.y), put = (x, z) => ({ x: WORK.x + x * c + z * s, z: WORK.z + z * c - x * s }), t = table.work.rotation.y, tool = table.tool; e.setFromQuaternion(tool.quaternion, 'YXZ');
    if (cut) { const here = fetch ? clamp((fetch.t - GRAB) / CARRY - 0.6) * 2.5 : 1;
      for (const i of cut.vegs.keys()) if (i >= cut.veg && !(cut.last && i === cut.veg)) { const v = cut.vegs[i], b = i === cut.veg ? cut.end : v.b, r = v.radius((v.a + b) / 2); if (b - v.a > 0.002) shade.add({ ...put((v.a + b) / 2, v.across?.() ?? 0), turn: t, a: (b - v.a) / 2 * (v.across ? 0.8 : 1), b: r * (v.across ? 0.6 : 0.80), high: 0.004, dark: (v.across ? 0.5 : 0.72) * here }); }
      for (const { b, m } of table.pieces()) { const v = cut.vegs[b.veg], r = v.radius((b.x0 + b.x1) / 2), wide = (b.x1 - b.x0) / 2 + r * Math.sin(Math.min(1.57, b.turn)) * 0.9; shade.add({ ...put(m.position.x + wide - (b.x1 - b.x0), v.across?.() ?? 0), turn: t, a: wide, b: r * (v.across ? 0.6 : 0.82), high: 0.003, dark: v.across ? 0.16 : 0.50 }); }
      if (linked?.link?.L && !fetch) { const q = put(cut.x - REST.beside - 0.004, -0.014); shade.add({ ...q, turn: t, a: 0.040, b: 0.040, high: 0.016, dark: 0.55 }); } if (linked?.link?.R) { const h = desk.worldToLocal(V().copy(linked.link.R.to)); shade.add({ x: h.x, z: h.z, turn: t + Math.PI / 2, a: 0.055, b: 0.030, high: 0.05, dark: 0.35 }); }      // and the hands
      if (table.down < 0.5) shade.add({ ...put(tool.position.x + 0.004, tool.position.z), turn: t + Math.PI / 2, a: 0.10, b: 0.002, high: Math.max(0.004, tool.position.y * 0.6 + 0.012), dark: 0.5 });
    } if (!cut || table.down >= 0.5) { const mid = V(0, 0.026, 0).applyQuaternion(tool.quaternion).add(tool.position), far = V(0, 0.0286, 0.17).applyQuaternion(tool.quaternion).add(tool.position), turn = Math.atan2(-(far.z - mid.z), far.x - mid.x) + t; const up = Math.max(0, mid.y - 0.02), high = 0.004 + up * 0.6, dark = 0.62 / (1 + up * 25); shade.add({ ...put(mid.x, mid.z), turn, a: 0.10, b: 0.021, high, dark }); shade.add({ ...put(far.x, far.z), turn, a: 0.058, b: 0.012, high, dark }); }
    shade.end();
  }
  return it;
}
