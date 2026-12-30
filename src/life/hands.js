// 牽手走路，也包括牽着或抱着 Lumo。
// Hand in hand: where the one you hold walks, where the two hands meet, and Lumo by his paw or in your arms.
// life.js brings somebody to you and calls this file every picture. Nothing is recorded: both arms reach for one point between the two shoulders, so it fits any two heights.
// No drawing here, so the tests can use it.
//
//   const hands = createHands({ ... });
//   hands.tie              null, or { kind: 'hand', r }, { kind: 'paw' } or { kind: 'carry' }
//   hands.pace(run)        how fast you may go, so that nobody is dragged along; undefined as fast as you like
//   hands.after(dt)        when all figures have moved: puts Lumo into your arms
import * as THREE from 'three';
import { actsOf, offClothes } from './acts.js';
import { SPEED } from '../moves.js';
import { MID } from '../lumo/mind.js';
import { clamp, glide } from '../maths.js';

const SHOW = [0.2, 0.42, 0.22];
const AHEAD = 0.55, ROOM = [0.35, 1.95], LOOSE = 0.16;
const PALM = 0.075, WIDE = 0.32, CLOSE = 0.52, RUN = 3.4, PAW = [0, -0.078, 0.006];      // metres: from the wrist to the middle of the palm; room between two shoulders; the closest two go; how fast a run is hand in hand; the paw from its joint
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const into = (b, x, z) => { const s = Math.sin(b.facing), c = Math.cos(b.facing); return [x * c - z * s, x * s + z * c]; }, out = (b, x, z) => { const s = Math.sin(b.facing), c = Math.cos(b.facing); return [x * c + z * s, z * c - x * s]; };      // world to body and back: x to the left, z ahead

// player, rest, nav: as in life.js. mine: () => your figure's motion, or null. pet: () => Lumo at home, or null. you: () => you as Lumo, or null.
export function createHands({ player, rest, nav, mine, pet, you = () => null, eyes1 = () => false }) {
  let tie = null; const linked = new Set(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const unlink = () => { for (const a of linked) a.link = null; linked.clear(); }, link = (motion, l) => { const a = actsOf(motion); if (a) { a.link = l; linked.add(a); } };

  // A point of a figure, from its bones as they were a picture ago and its body as it is now.
  function place({ group, bones }, bone, body, v) {
    for (let b = bones[bone]; b && b !== group; b = b.parent) { b.updateMatrix(); v.applyMatrix4(b.matrix); } v.multiply(group.scale); const [x, z] = out(body, v.x, v.z); return v.set(body.x + x, group.position.y + v.y, body.z + z);
  }
  const armOf = motion => motion.arms.L.u.length() + motion.arms.L.l.length() + PALM * motion.size, half = motion => Math.abs(motion.rig.at.upperArmL.x);
  const paw = (pet, side, body) => place(pet.move.rig, side > 0 ? 'foreL' : 'foreR', body, V(...PAW));
  // The wrist that brings the middle of the palm to p, going by how the hand pointed a picture ago.
  const wrist = (p, motion, side, body) => p.clone().sub(place(motion.rig, 'hand' + side, body, V(0, -PALM * motion.size, 0.012 * motion.size)).sub(place(motion.rig, 'hand' + side, body, V())));
  const spec = (p, side, body, motion, ahead) => ({ on: 'world', to: wrist(p, motion, side, body), elbow: [0.3, -0.15, -1], twist: ahead ? -80 : 80, wrist: [0, 0, 0] });      // one palm faces back, the other forward, so that they lie in each other

  // Whether somebody of this breadth can go beside you there: no wall between, and no drop.
  function open(body, x, z, half) {
    const y = player.floorAt(x, z, player.y + 0.1); if (Math.abs(y - player.y) > 0.75 || body.solid(x, z, y, 0.35, 1.6, half)) return false;
    return !player.solid((x + player.x) / 2, (z + player.z) / 2, Math.max(y, player.y), 0.35, 1.6, 0.05);
  }
  // Beside you on t's side, or as far behind as a door or the stairs ask for. Gives the spot in your own directions.
  function slot(t, dt, wide, half, close = CLOSE) {
    const at = (back, near, side = t.side) => { const a = Math.PI / 2 + back; return [side * Math.sin(a) * near, Math.cos(a) * near]; }, lead = eyes1() ? AHEAD : 0;
    const free = (back, near, side) => [0, 0.12, 0.28].every(s => { const [x, z] = out(player, ...at(back, near, side)); return open(t.body, player.x + player.vx * s + x, player.z + player.vz * s + z, half); });
    let back = 1.45, near = close + 0.12; find: for (let i = -Math.round(lead / 0.18); i <= 8; i++) for (const n of [wide, (wide + close) / 2, close]) if (free(i * 0.18, Math.max(n, i > 4 ? close + 0.08 : close))) { back = i * 0.18; near = Math.max(n, i > 4 ? close + 0.08 : close); break find; }
    t.other = back > 0.7 && free(0, wide, -t.side) ? t.other + dt : 0; if (t.other > 0.7) { t.side *= -1; t.other = 0; back = 0; }      // no room on this side for a while, but on the other
    t.back += (back - t.back) * (1 - Math.exp(-dt * (back > t.back ? 8 : 2.5))); t.near += (near - t.near) * (1 - Math.exp(-dt * 5)); return at(t.back, t.near);
  }
  // You turned round: whoever was on your left is on your right now, so the other hand takes over.
  function sides(t, dt, x, wide, half) {
    if (!t.side) { const can = s => { const [a, b] = out(player, s * wide, 0); return open(t.body, player.x + a, player.z + b, half); }; t.side = x >= 0 ? 1 : -1; if (!can(t.side) && can(-t.side)) t.side *= -1; return; }
    t.wrong = Math.sign(x) !== t.side && Math.abs(x) > 0.2 && t.back < 0.7 ? t.wrong + dt : 0; if (t.wrong > 0.12) { t.side *= -1; t.wrong = 0; t.back = 0; }
  }

  const hands = {
    get tie() { return tie; },
    begin(kind, r = null) { hands.end(); tie = { kind, r, body: r?.body ?? player, side: 0, back: 0, near: 0.6, wrong: 0, other: 0, late: 0, on: false, hold: 0, swing: 0, me: mine() }; if (r) { r.body.mate = 'you'; player.mate = r.id; } return tie; },
    end() {
      if (!tie) return; const { r } = tie; if (r) { r.body.mate = player.mate = null; r.held = null; r.go.x = r.go.z = 0; if (r.body.moves.stance !== 'stand') r.body.moves.take('stand'); }
      else { const l = pet(); if (l) { l.move.paw = null; l.mind.led = null; } } unlink(); tie = null;
    },
    pace(run) {
      if (!tie?.on || rest.seat || tie.kind === 'carry') return tie?.on && run ? 4 : undefined;
      const top = run ? RUN : SPEED.walk; return tie.kind === 'paw' ? top : top * clamp(1.3 - tie.off * 1.5, 0.25, 1);
    },

    // ---- Somebody of your own kind. Once a picture, while they are close: where they go.
    walk(r, dt) {
      const t = tie, { body } = r, figure = r.home().motion, me = mine(), wide = (me ? half(me) : 0.05) + half(figure) + (me ? WIDE : 0.2), [x] = into(player, body.x - player.x, body.z - player.z);
      sides(t, dt, x, wide, 0.24); const spot = slot(t, dt, wide, 0.24);
      if (player.speed < 0.15 && !player.moves.air) {      // you stand: whoever stands within reach of your arm stays there, and otherwise comes no further than needed
        const [bx, bz] = into(player, body.x - player.x, body.z - player.z), a = Math.atan2(t.side * bx, bz), d = Math.hypot(bx, bz), a1 = a < -1.6 ? ROOM[1] : clamp(a, ...ROOM), d1 = clamp(d, CLOSE, wide + LOOSE); t.calm = Math.min(1, (t.calm ?? 0) + dt * 4);
        spot[0] = t.side * Math.sin(a1) * d1; spot[1] = Math.cos(a1) * d1;
      } else t.calm = 0;
      const [sx, sz] = out(player, ...spot), dx = player.x + sx - body.x, dz = player.z + sz - body.z, off = t.off = Math.hypot(dx, dz);
      let vx = player.vx + dx * 6, vz = player.vz + dz * 6; const v = Math.hypot(vx, vz), top = Math.max(1.4, player.speed * 1.25 + 0.6), go = Math.min(v, top); if (go < 0.06 || off < 0.03 && player.speed < 0.1) vx = vz = 0;
      r.go.x = v && vx / v; r.go.z = v && vz / v; if (!vx && !vz) r.go.x = r.go.z = 0; r.go.pace = go; r.held = t.calm ? null : player.facing; t.late = off > 0.6 ? t.late + dt : Math.max(0, t.late - dt); t.swing += dt * Math.min(player.speed, 2.6) * 2.4;
      const { stance, wind } = player.moves, its = body.moves; if (stance !== 'prone' && its.stance !== stance && !its.air) its.take(stance === 'stand' ? its.stance : stance); its.held = player.moves.held; if (wind && !t.jumped) its.jump(); t.jumped = !!wind;
      t.on = off < 0.45;
    },
    // Where the hands meet. Called when both bodies stand where they are in this picture.
    join(r) {
      const t = tie, figure = r.home()?.motion, me = mine(), lumo = you(); if (!t || t.r !== r || !figure) return; if (!t.on || !(me || lumo) || me?.hold || figure.hold) { unlink(); return; }      // a pose set by hand has both arms
      const [x, z] = into(player, r.body.x - player.x, r.body.z - player.z); if (rest.seat) t.side = x >= 0 ? 1 : -1; const mySide = t.side > 0 ? 'L' : 'R', [ix] = into(r.body, player.x - r.body.x, player.z - r.body.z), itsSide = rest.seat ? ix >= 0 ? 'L' : 'R' : t.side > 0 ? 'R' : 'L', B = place(figure.rig, 'upperArm' + itsSide, r.body, V()), b = armOf(figure);
      if (!me) { const p = paw(lumo, t.side, player), d = p.distanceTo(B); lumo.move.paw = { side: mySide, to: B }; if (d > b * 1.05) { unlink(); return; } link(figure, { [itsSide]: spec(p, itsSide, r.body, figure, true) }); return; }
      const A = place(me.rig, 'upperArm' + mySide, player, V()), a = armOf(me), p = A.clone().add(B).multiplyScalar(0.5); if (Math.hypot(A.x - B.x, A.z - B.z) > (a + b) * 0.93) { unlink(); return; }
      const [fx, fz] = out(player, 0, rest.seat ? 0.2 : 0.05 + 0.1 * Math.sin(t.swing) * clamp(player.speed / 1.5, 0, 1)); p.x += fx; p.z += fz; p.y = Math.max(A.y - 0.93 * a, B.y - 0.93 * b); t.show = clamp((t.show ?? 0) + (eyes1() && !rest.seat ? 0.03 : -0.03)); if (t.show) { const k = glide(t.show), [hx, hz] = out(player, t.side * SHOW[0], SHOW[1]); p.x += (player.x + hx - p.x) * k; p.z += (player.z + hz - p.z) * k; p.y += (Math.min(A.y, B.y) - SHOW[2] - p.y) * k; } if (rest.seat) p.y = Math.max(p.y, Math.min(A.y, B.y) - 0.33);      // the taller arm hangs, the shorter one is lifted a little; sitting, they lie between the two
      for (let i = 0; i < 8; i++) for (const [s, long] of [[A, a], [B, b]]) { const d = p.distanceTo(s); if (d > long * 0.96) p.sub(s).multiplyScalar(long * 0.96 / d).add(s); }
      const first = me.size >= figure.size === !rest.seat; link(me, { [mySide]: spec(p, mySide, player, me, first) }); link(figure, { [itsSide]: spec(p, itsSide, r.body, figure, !first) }); t.at = p;
    },

    // ---- Lumo. Where he is while you hold him; his mind asks this once a picture (src/lumo/mind.js).
    lead(dt, me) {
      const t = tie, motion = mine(); if (!t || t.r || !motion) return null; const k = motion.size, seat = rest.seat, low = 0.5 * player.moves.crouch * k, A = seat ? 0 : place(motion.rig, 'upperArm' + (t.side < 0 ? 'R' : 'L'), player, V()).y - player.y; t.rel ??= [me.x - player.x, me.y - player.y, me.z - player.z];
      let to; if (t.kind === 'carry') { const [x, z] = out(player, 0, 0.36 * k); to = [x, (seat ? seat.h + 0.42 * k : 1.16 * k - low), z]; }
      else { const wide = half(motion) + 0.45 * armOf(motion), [x] = into(player, t.rel[0], t.rel[2]); sides(t, dt, x, wide, 0.14); const [a, b] = seat ? [t.side * wide, 0.18] : slot(t, dt, wide, 0.14, wide), [x1, z1] = out(player, a, b + 0.1); to = [x1, seat ? seat.h + 0.34 : Math.max(0.45, A - 0.67 * armOf(motion)) + 0.02 * Math.sin(t.swing), z1]; }
      const d = to.map((v, i) => v - t.rel[i]), far = Math.hypot(...d), step = Math.min(far, Math.max(far * (1 - Math.exp(-dt * 9)), 0), (t.on ? 3.2 : 1.8) * dt); if (far > 1e-4) d.forEach((v, i) => { t.rel[i] += v / far * step; });
      t.off = far; t.on = t.on ? far < 0.4 : far < 0.14; t.swing += dt * 1.6; const aim = t.kind === 'carry' ? player.facing + Math.PI / 2 : far > 0.6 ? Math.atan2(d[0], d[2]) : player.facing;
      return { x: player.x + t.rel[0], y: player.y + t.rel[1], z: player.z + t.rel[2], facing: aim, pose: t.kind === 'carry' && t.on ? 'held' : player.speed > 1.7 ? 'glide' : 'hover' };
    },
    // Your side of it, before your figure moves.
    hold(dt) {
      const t = tie, motion = mine(), l = pet(); if (!t || t.r) return; if (!motion || !l) return hands.end();
      if (t.kind === 'paw') {
        const s = t.side > 0 ? 'L' : 'R', A = place(motion.rig, 'upperArm' + s, player, V()), near = t.side > 0 ? -1 : 1; l.group.updateMatrixWorld(true); const p = l.move.rig.bones[near > 0 ? 'foreL' : 'foreR'].localToWorld(V(...PAW)); if (!t.on) { unlink(); l.move.paw = null; return; }
        l.move.paw = { side: near > 0 ? 'L' : 'R', to: A.clone().setY(p.y + 0.02) }; if (p.distanceTo(A) > armOf(motion) * 1.15) { unlink(); return; }
        const palm = place(motion.rig, 'hand' + s, player, V(0, -PALM * motion.size, 0.012 * motion.size)); t.miss ??= V(); if (linked.size) t.miss.addScaledVector(p.clone().sub(palm), 0.12).clampLength(0, 0.08); else t.miss.set(0, 0, 0); p.add(t.miss);      // what was missing a picture ago
        link(motion, { [s]: { ...spec(p, s, player, motion, false), elbow: [0.5, -0.8, -0.5], twist: -70 } });
      } else if (t.on) link(motion, { L: { on: 'chest', to: [0.075, -0.185, 0.235], elbow: [0.7, -0.75, -0.3], twist: -95, wrist: [-38, 0, 10] }, R: { on: 'chest', to: [0.095, -0.175, 0.215], elbow: [0.7, -0.75, -0.3], twist: -95, wrist: [-38, 0, 10] } }); else unlink();
    },
    // In your arms he goes where your chest goes, breath and steps and all.
    after(dt) {
      const t = tie, motion = mine(), l = pet(); if (!t || t.kind !== 'carry' || !motion || !l) return; t.hold = clamp(t.hold + (t.on ? dt : -dt) / 0.5, 0, 1); if (!t.hold) return;
      const { chest } = motion.rig.bones, g = l.group, k = glide(t.hold), s = motion.size, [up, ahead] = offClothes(motion); chest.updateWorldMatrix(true, false); const at = V(-0.015 * s, -0.225 * s + up, 0.235 * s + ahead).applyMatrix4(chest.matrixWorld); q.setFromRotationMatrix(m.extractRotation(chest.matrixWorld)).multiply(new THREE.Quaternion().setFromEuler(e.set(0, Math.PI / 2 - 0.18, 0, 'YXZ')));
      g.position.lerp(at, k); g.quaternion.slerp(q, k); if (t.hold === 1) { t.rel = [g.position.x - player.x, g.position.y + MID - player.y, g.position.z - player.z]; t.off = 0; }
    },
  };
  return hands;
}
