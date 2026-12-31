// 拿起來的東西：杯子、書、水果，拿在手上走，放到別的桌上，放在哪裏會記住。
// Loose things: taken up, carried about in one hand, and put down somewhere else. Where they stand is kept in this browser.
// The kitchen says itself what in it is loose (loose() in src/kitchen/crockery.js); what stands in other rooms is in BOOKS below. In its first place such a thing is a part of the house,
// with its baked light. Away from there it is drawn by itself, lit by the room it is in.
//
//   const carry = createCarry({ scene, moving, sets, tops, lit, me, store, tip })      sets: the shapes with moving pieces; lit(p): how light it is there; me(): { motion, acts, free } of you; seen(): whether the loose things of the kitchen are drawn
//   carry.list            [{ id, kind, at: [x, y, z, ry], ... }]     at: the middle of its foot, and how it is turned
//   carry.held            what you have in your hand, or null
//   carry.within(body)    what you could take now, carry.place(body) where you could put down what you hold: { at, home }
//   carry.take(it), carry.put(place), carry.ready()     ready(): the hand is about to put it down
//   carry.shadows()       for src/grounded.js
//   carry.step(dt) before the figures move, carry.after(dt) when they have
import * as THREE from 'three';
import { Shapes } from '../shapes.js';
import { createKit } from '../kitchen/kit.js';
import { tome, LOOSE } from '../kitchen/crockery.js';
import { readData, write } from '../kept.js';
import { actsOf } from '../life/acts.js';
import { fingersOf } from '../live/fingers.js';
import { clamp, smooth } from '../maths.js';

// 可以改：廚房以外的書：放在哪裏 [x, y, z, 轉多少]，[厚、高、深]（公尺），封面顏色。y 是桌面的高度。
export const BOOKS = {
  tale: { at: [9.28, 0.4, 7.98, 0.5], size: [0.03, 0.215, 0.15], colour: 0x6e2a33 }, stars: { at: [9.02, 0.4, 7.4, -0.25], size: [0.036, 0.23, 0.16], colour: 0x2b3c55 },
  letters: { at: [3.62, 0.55, 9.52, 0.35], size: [0.024, 0.2, 0.14], colour: 0x3d4f3c },
};
// 可以改：NEAR 是離多遠（公尺）可以拿，SOFT 是東西從桌上到手裏要幾秒，DOWN 是從手裏到桌上。
// BRIGHT 是離開原位後有多亮，和屋裏旁邊的東西差不多。
const BRIGHT = 1.3, NEAR = 0.95, SOFT = 0.42, DOWN = 0.18, TOP = 1.98;
// How each kind lies in the hand and where the arm keeps it. shape: a line of FAR in src/live/grip.js. high: of its foot under its middle.
export const KINDS = {
  mug: { zh: ['拿起杯子', '放下杯子'], icon: 'tea', shape: 'mug', sound: 'cup', wide: 0.1, arm: { on: 'chest', to: [0.12, -0.05, 0.25], sat: [0.05, 0.03], elbow: [0.6, -0.8, -0.25], twist: -42, wrist: [-6, 0, 0] } },
  fruit: { zh: ['拿起水果', '放下水果'], icon: 'fruit', shape: 'fruit', sound: 'apple', wide: 0.085, arm: { on: 'chest', to: [0.13, -0.08, 0.26], sat: [0.05, 0.03], elbow: [0.6, -0.8, -0.25], twist: -70, wrist: [-6, 0, 0] } },
  book: { zh: ['拿起書', '放下書'], icon: 'book', shape: 'tome', sound: 'book', arm: { on: 'arm', to: [0.14, -0.84, 0.2], elbow: [0.4, -0.3, -1], twist: 10, wrist: [0, 0, 0] } },
};
const KEY = 'carry', UP = new THREE.Vector3(0, 1, 0), LYING = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

// One mesh of what was drawn, its middle in the origin.
function meshOf(groups, parts, [cx, cy, cz]) {
  const pos = [], col = [];
  for (const { mat, idx } of parts) { if (mat === 'contact') continue; const { pos: p, nor, col: c } = groups[mat]; for (const i of idx) { pos.push(p[i * 3] - cx, p[i * 3 + 1] - cy, p[i * 3 + 2] - cz); const s = 0.72 + 0.28 * nor[i * 3 + 1] + 0.06 * nor[i * 3]; col.push(c[i * 3] * s, c[i * 3 + 1] * s, c[i * 3 + 2] * s); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingBox(); return g;
}

export function createCarry({ scene, moving, sets, tops, lit, me, store, seen = () => true, tip = () => {} }) {
  const list = [], group = new THREE.Group(), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), hand = new THREE.Matrix4(), v = new THREE.Vector3(), axis = [0, 1, 2].map(() => new THREE.Vector3()); group.name = 'loose'; scene?.add(group);
  const add = (id, kind, groups, parts, mid, piece) => {
    const g = meshOf(groups, parts, mid), { min, max } = g.boundingBox, size = max.clone().sub(min), high = kind === 'book' ? size.y : kind === 'mug' ? 0.085 : 0.072, mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); mesh.userData.loose = true; mesh.name = 'loose:' + id; group.add(mesh);
    const it = { id, kind, mesh, piece, thick: size.x, high, wide: KINDS[kind].wide, long: kind === 'book' ? size.y : KINDS[kind].wide, deep: kind === 'book' ? size.z : KINDS[kind].wide, home: [mid[0], mid[1] - high / 2, mid[2], 0], flat: false, blend: 1, from: new THREE.Matrix4() }; it.at = [...it.home]; list.push(it); return it;
  };
  for (const { groups, moves } of sets) for (const { id, hinge, parts } of moves) if (id.startsWith(LOOSE)) { const [, kind, name] = id.split(':'); add(name, kind, groups, parts, hinge, id); }
  for (const [id, { at: [x, y, z, ry], size: [w, h, d], colour }] of Object.entries(BOOKS)) {
    const s = new Shapes(), k = createKit(s, true); tome(k, -w / 2, -h / 2, -d / 2, w, h, d, colour); const it = add(id, 'book', s.groups, Object.entries(s.groups).map(([mat, g]) => ({ mat, idx: g.idx })), [0, 0, 0], null); it.home = [x, y, z, ry]; it.at = [...it.home]; it.flat = true;
  }
  for (const it of list) { it.homeFlat = it.flat; it.lies = () => it.kind === 'book' && it.flat ? it.thick : it.high; }
  const saved = readData(KEY, store) ?? {}; for (const it of list) { const a = saved[it.id]; if (Array.isArray(a) && a.length === 4 && a.every(Number.isFinite)) { it.at = [...a]; it.flat = it.kind === 'book'; } }
  const first = it => it.at.every((c, i) => c === it.home[i]), isHome = it => it !== held && first(it), save = () => write(KEY, list.every(first) ? null : Object.fromEntries(list.filter(o => !first(o)).map(o => [o.id, o.at.map(c => Math.round(c * 1000) / 1000)])), store);
  const goHome = it => { it.at = [...it.home]; it.flat = it.homeFlat; it.blend = 1; };

  let held = null, before = null, giving = false, mine = null, count = -1, motion = null, tick = 0;
  // Where it is when it stands somewhere.
  function rest(it, out) { const [x, y, z, ry] = it.at; q.setFromAxisAngle(UP, ry); if (it.flat && it.kind === 'book') q.multiply(LYING); return out.compose(p.set(x, y + it.lies() / 2, z), q, v.set(1, 1, 1)); }
  // Where it is in the hand: in the palm with the fingers round it, or, a book, along the palm, its lower edge in the bent fingers.
  function inHand(it, out) {
    const { rig, size } = motion, b = rig.bones.handR; b.updateWorldMatrix(true, false); hand.copy(b.matrixWorld); const f = fingersOf(motion), s = f && (f.fit(), f.sides.R), facing = rig.group.rotation.y;
    if (!s) { p.set(0, -0.09 * size, 0.03 * size).applyMatrix4(hand); q.setFromAxisAngle(UP, facing); return out.compose(p, q, v.set(1, 1, 1)); }
    const [d, across, n] = s.palm;
    if (it.kind === 'mug') { p.copy(s.joints[6]).multiplyScalar(0.9).addScaledVector(n, -(0.038 + 0.013 * size)).applyMatrix4(hand); v.copy(n).negate().transformDirection(hand).setY(0).normalize(); q.setFromAxisAngle(UP, Math.atan2(v.x, v.z) - Math.PI / 2); return out.compose(p, q, v.set(1, 1, 1)); }
    if (it.kind === 'fruit') { p.copy(s.joints[6]).multiplyScalar(0.78).addScaledVector(n, -(0.038 + 0.014 * size)).applyMatrix4(hand); q.setFromAxisAngle(UP, facing); return out.compose(p, q, v.set(1, 1, 1)); }
    // Its thickness goes away from the palm, its depth along the fingers.
    axis[0].copy(n).transformDirection(hand); axis[2].copy(d).transformDirection(hand).negate(); axis[1].crossVectors(axis[2], axis[0]).normalize(); axis[2].crossVectors(axis[0], axis[1]); q.setFromRotationMatrix(m.makeBasis(...axis)); const edge = s.joints[7].dot(d) - s.thick[7] * 1.6 - 0.006; p.set(0, 0, 0).addScaledVector(d, edge - it.deep / 2).addScaledVector(across, s.joints[6].dot(across)).addScaledVector(n, Math.min(0, ...[3, 6, 9, 12, 7, 10].map(j => s.joints[j].dot(n) - s.thick[j])) - it.thick / 2 - 0.003).applyMatrix4(hand); return out.compose(p, q, v.set(1, 1, 1));
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), s1 = new THREE.Vector3();
  const between = (from, to, k, out) => { from.decompose(a, qa, s1); to.decompose(b, qb, s1); return out.compose(a.lerp(b, k), qa.slerp(qb, k), s1.set(1, 1, 1)); };
  // On its way down with the hand it is already set right for the place it goes to, more and more the closer it comes.
  const going = new THREE.Matrix4(), goal = new THREE.Vector3();
  function lowered(it, out) { inHand(it, out); if (!giving?.at) return out; const { at, home } = giving; goal.set(at[0], at[1] + (it.kind === 'book' && !(home && !it.homeFlat) ? it.thick : it.high) / 2, at[2]); p.setFromMatrixPosition(out); const k = smooth(clamp(1 - (p.distanceTo(goal) - 0.03) / 0.12, 0, 1)); if (!k) return out; v.setFromMatrixColumn(out, 2); q.setFromAxisAngle(UP, home ? at[3] : Math.atan2(v.x, v.z)); if (it.kind === 'book' && !(home && !it.homeFlat)) q.multiply(LYING); return between(going.copy(out), m.compose(goal, q, v.set(1, 1, 1)), k, out); }
  const where = (it, out) => it.blend < 1 ? between(it.from, it === held ? lowered(it, out) : rest(it, out), smooth(it.blend), out) : it === held ? lowered(it, out) : rest(it, out);
  const round = it => { const at = new THREE.Matrix4(), size = new THREE.Vector3(); return { shape: KINDS[it.kind].shape, get at() { return where(it, at).scale(size.setScalar(motion.size)); } }; };
  const link = () => ({ R: { ...KINDS[held.kind].arm, holds: held.round ??= round(held) } });
  const unlink = acts => { if (mine && acts?.link === mine) acts.link = null; mine = null; };
  // Two things at one place: near each other, and not one over the other.
  const over = (it, o) => { const d = Math.hypot(it.at[0] - o.at[0], it.at[2] - o.at[2]); return d < 0.125 && o.at[1] - it.at[1] > 0.025 && o.at[1] - it.at[1] < 0.1; }, covered = it => list.some(o => o !== it && o !== held && over(it, o));
  const radius = it => it.kind === 'book' ? 0.13 : 0.055, taken = (x, y, z) => list.some(o => o !== held && Math.abs(o.at[1] - y) < 0.12 && Math.hypot(o.at[0] - x, o.at[2] - z) < radius(o) + radius(held));
  const faces = (body, [x, , z], wide) => { const d = Math.hypot(x - body.x, z - body.z); return (Math.sin(body.facing) * (x - body.x) + Math.cos(body.facing) * (z - body.z)) / (d || 1) > wide; };
  const can = () => { const you = me(); return !!(you?.motion?.solve && you.free); };

  const carry = {
    list, group, get held() { return held; }, get giving() { return !!giving; }, get round() { return held && (held.round ??= round(held)); },
    // The soft shadow under what stands somewhere else (src/grounded.js).
    *shadows() { for (const it of list) if (it !== held && it.mesh.visible && it.blend > 0) yield { spot: [it.at[0], it.at[1] - 0.013, it.at[2]], wide: it.kind === 'book' ? 0.15 : 0.075, dark: 0.42 * it.blend }; },
    middle: it => [it.at[0], it.at[1] + it.lies() / 2, it.at[2]],
    within: body => held || !can() || me().acts?.link ? [] : list.filter(it => Math.hypot(it.at[0] - body.x, it.at[2] - body.z) < NEAR && it.at[1] > body.y + 0.2 && it.at[1] < body.y + TOP && (!it.piece || !isHome(it) || seen()) && !covered(it)),
    place(body) {
      if (!held || giving || !can()) return null; const [x, y, z] = held.home, d = Math.hypot(x - body.x, z - body.z);
      if (d < NEAR && Math.abs(y - body.y - 1) < 1 && faces(body, held.home, 0.7) && !list.some(o => o !== held && (over({ at: held.home }, o) || Math.hypot(o.at[0] - x, o.at[2] - z) < 0.05 && Math.abs(o.at[1] - y) < 0.03)) && stands(held)) return { at: held.home, home: true };
      const at = tops.find(body, held.kind === 'book' ? { long: held.long, wide: held.deep, high: held.thick } : { long: held.wide, wide: held.wide, high: held.high }, taken); return at && { at: [...at], home: false };
    },
    take(it) { if (held) return; const you = me(); motion = you.motion; where(it, it.from); before = { at: [...it.at], flat: it.flat }; held = it; it.blend = 0; giving = false; light(it); },
    ready(to) { giving = to ?? true; unlink(me()?.acts); },
    put({ at, home }) { const it = held; if (!it) return; where(it, it.from); if (!home) { v.setFromMatrixColumn(it.from, 2); at = [at[0], at[1], at[2], Math.atan2(v.x, v.z)]; } held = null; giving = false; unlink(me()?.acts); it.at = [...at]; it.flat = home ? it.homeFlat : it.kind === 'book'; it.blend = 0; save(); light(it); },
    // Out of your hands at once, back to where you took it from.
    drop() { const it = held; if (!it) return; held = null; giving = false; unlink(me()?.acts); mine = null; Object.assign(it, before, { blend: 1 }); save(); },
    reset() { carry.drop(); for (const it of list) goHome(it); save(); },
    step(dt, busy = false) {
      const n = tops.version(); if (n !== count) { count = n; let away = false; for (const it of list) if (it !== held && !isHome(it) && !tops.holds(it.at[0], it.at[1], it.at[2])) { goHome(it); away = true; } if (away) save(); }      // what it stood on has gone
      for (const it of list) if (it.blend < 1) it.blend = Math.min(1, it.blend + dt / (it === held ? SOFT : DOWN)); if (!held) return; const you = me();
      if (!can() || you.motion !== motion || you.acts?.link && you.acts.link !== mine) { carry.drop(); tip('手上的東西放回去了', '手上的東西放回去了'); return; }
      if (!giving && !busy && you.acts && !you.acts.link) you.acts.link = mine = link();
    },
    // When the figures have moved.
    after(dt) {
      tick += dt; const all = tick > 0.4; if (all) tick = 0;
      for (const it of list) {
        const home = !!it.piece && isHome(it) && it.blend >= 1; if (it.piece && it.house !== home) moving.get(it.piece).show(it.house = home); if (!(it.mesh.visible = !home)) continue;
        where(it, it.mesh.matrix); it.mesh.matrixAutoUpdate = false; it.mesh.matrixWorldNeedsUpdate = true; if (all || it.lit !== true) light(it);
      }
    },
  };
  // The one on top of the fruit bowl needs others under it.
  const stands = it => it.kind !== 'fruit' || list.every(o => o === it || o.kind !== 'fruit' || o.home[1] > it.home[1] - 0.03 || o !== held && isHome(o));
  function light(it) { if (!lit) return; where(it, m); const e = m.elements, c = lit([e[12], e[13] + 0.05, e[14]]); it.mesh.material.color.copy(c).multiplyScalar(BRIGHT); it.lit = true; }
  for (const it of list) { rest(it, it.mesh.matrix); it.mesh.matrixAutoUpdate = false; it.mesh.visible = !it.piece || !isHome(it); }      // there before the first step
  return carry;
}
