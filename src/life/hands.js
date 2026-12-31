// 牽手走路，也包括牽着或抱着 Lumo。
// Hand in hand: where the one you hold walks, where the two hands meet, and Lumo by his paw or in your arms.
// life.js brings somebody to you and calls this file every picture. Nothing is recorded: both arms reach for one point between the two shoulders, so it fits any two heights.
// No drawing here, so the tests can use it.
//
//   const hands = createHands({ ... });
//   hands.tie              null, or { kind: 'hand', r }, { kind: 'paw' } or { kind: 'carry' }
//   hands.pace(run)        how fast you may go, so that nobody is dragged along; undefined as fast as you like
//   hands.by(r)            r leads instead of you, a resident: while you only look on, whoever you were goes on holding the hand. null: you again
//   hands.first            whoever leads: { body, rest }
//   hands.after(dt)        when all figures have moved: puts Lumo into your arms
import * as THREE from 'three';
import { actsOf, offClothes } from './acts.js';
import { SPEED } from '../moves.js';
import { createHold } from './hold.js';
import { MID } from '../lumo/mind.js';
import { clamp, glide, mix, smooth, turn } from '../maths.js';

// 可以改：第一人稱走路時，對方走在你旁邊偏前多少（弧度，0 是並肩）；牽着的手離你多遠：旁邊、前面、比肩膀低多少（公尺）。
const AHEAD = 0.75, SHOW = [0.16, 0.45, 0.17];
// 可以改：你站着的時候，對方離你比平常遠多少公尺，手才算拉直、對方才跟過來。
const LOOSE = 0.16;
// 可以改：牽着的手換邊時，每秒最多移動多少公尺。
const SWING = 1.8;
// 可以改：兩個人的身體最多離多少公尺還牽得到，再遠手才放開。
const REACH = 1.02;
// 可以改：面對面躺着時，牽着的手比胸前再靠近臉多少公尺。
const FACES = 0.12;
const LEAST = 0.55;      // an arm does not fold up further than this part of its length: on the stairs the one below would have the hand at the shoulder
const PALM = 0.075, WIDE = 0.32, CLOSE = 0.52, RUN = 3.4, PAW = [0, -0.078, 0.006];      // metres: from the wrist to the middle of the palm; room between two shoulders; the closest two go; how fast a run is hand in hand; the paw from its joint
// 可以改：Lumo 還有幾公尺到你懷裏時，手就開始伸出去（SOON）；放手時他幾秒轉出去（FREE）。
const SOON = 0.7, FREE = 0.7, AWAY = 0.6;      // AWAY: how fast he sets off from you then, metres a second
const UP = new THREE.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const into = (b, x, z) => { const s = Math.sin(b.facing), c = Math.cos(b.facing); return [x * c - z * s, x * s + z * c]; }, out = (b, x, z) => { const s = Math.sin(b.facing), c = Math.cos(b.facing); return [x * c + z * s, z * c - x * s]; };      // world to body and back: x to the left, z ahead

// player, rest, nav: as in life.js. mine: () => your figure's motion, or null. pet: () => Lumo at home, or null. you: () => you as Lumo, or null.
export function createHands({ player: self, rest: own, nav, mine: figure, pet, you = () => null }) {
  let player = self, rest = own, mine = figure, leader = null;      // whoever leads: you, or the one you were
  let tie = null, loose = 0; const was = { p: V(), q: new THREE.Quaternion() }, look = V(), spot = V(), linked = new Set(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const unlink = () => { if (tie) tie.at = null; for (const a of linked) a.unhold(); linked.clear(); }, link = (motion, l) => { const a = actsOf(motion); if (a) { a.link = l; linked.add(a); } };

  const seatOf = body => body === player ? rest.seat : tie?.r?.body === body ? tie.r.rest.seat : null;
  // A point of a figure, from its bones as they were a picture ago and its body as it is now.
  function place({ group, bones }, bone, body, v) {
    for (let b = bones[bone]; b && b !== group; b = b.parent) { b.updateMatrix(); v.applyMatrix4(b.matrix); } v.multiply(group.scale); const on = seatOf(body) ? { x: group.position.x, z: group.position.z, facing: group.rotation.y } : body, [x, z] = out(on, v.x, v.z); return v.set(on.x + x, group.position.y + v.y, on.z + z);      // on a bed they lie where the pillow is, not where the seat says
  }
  const armOf = motion => motion.arms.L.u.length() + motion.arms.L.l.length() + PALM * motion.size, half = motion => Math.abs(motion.rig.at.upperArmL.x);
  const paw = (pet, side, body) => place(pet.move.rig, side > 0 ? 'foreL' : 'foreR', body, V(...PAW));
  // The wrist that brings the middle of the palm to p, going by how the hand pointed a picture ago.
  const wrist = (p, motion, side, body) => p.clone().sub(place(motion.rig, 'hand' + side, body, V(0, -PALM * motion.size, 0.012 * motion.size)).sub(place(motion.rig, 'hand' + side, body, V())));
  const spec = (p, side, body, motion, ahead) => ({ on: 'world', to: wrist(p, motion, side, body), elbow: [0.3, -0.15, -1], twist: ahead ? -80 : 80, wrist: [0, 0, 0] });      // one palm faces back, the other forward, so that they lie in each other

  // How two palms look at each other at p, and where the fingers point: [yours, theirs]. Two right hands shake hands; a right one and a left one lie in each other, one palm up when the two are face to face, else one back and one forward.
  function clasp(A, B, p, same, left, mineTo, itsTo, under = 0) {
    const u = V(B.x - A.x, 0, B.z - A.z); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const side = V().crossVectors(u, UP), front = side.clone(); if (front.x * (Math.sin(mineTo) + Math.sin(itsTo)) + front.z * (Math.cos(mineTo) + Math.cos(itsTo)) < 0) front.negate();
    const met = Math.cos(mineTo - itsTo) < 0.4, k = same || met ? 0.25 : 0.6, ways = [A, B].map((s, i) => { const way = p.clone().sub(s).setY(0); if (way.lengthSq() < 1e-3) way.copy(u).multiplyScalar(i ? -1 : 1); return way.normalize().addScaledVector(UP, -k).normalize(); });
    let n = same ? side.multiplyScalar(left ? 1 : -1) : met ? V(0, -1, 0) : front.negate(); if (!same && !met) { const c = V().crossVectors(...ways), l = c.length(); if (l > 1e-3) n.lerp(c.multiplyScalar((c.y > 0 ? -1 : 1) / l), smooth(l, 0.35, 0.75)).normalize(); }      // arms that cross: the palms lie in the plane of both
    if (under > 0) n.lerp(UP, under * 0.85).normalize();      // through your own eyes your palm is below and theirs lies on it, or your sleeve hides their hand
    return ways.map((way, i) => ({ face: n.clone().multiplyScalar(i ? -1 : 1).toArray(), along: way.toArray(), grip: 1.5 }));
  }

  // Whether somebody of this breadth can go beside you there: no wall between, and no drop.
  function open(body, x, z, half) {
    const y = player.floorAt(x, z, player.y + 0.1); if (Math.abs(y - player.y) > 0.75 || body.solid(x, z, y, 0.35, 1.6, half)) return false;
    return !player.solid((x + player.x) / 2, (z + player.z) / 2, Math.max(y, player.y), 0.35, 1.6, 0.05);
  }
  // Whether somebody can go straight there from where they are.
  function clear(body, x, z) { const dx = x - body.x, dz = z - body.z, n = Math.ceil(Math.hypot(dx, dz) / 0.12); for (let i = 1; i <= n; i++) { const a = body.x + dx * i / n, b = body.z + dz * i / n; if (body.solid(a, b, body.floorAt(a, b, body.y + 0.1))) return false; } return true; }
  // Beside you on t's side, or as far behind as a door or the stairs ask for. Gives the spot in your own directions.
  function slot(t, dt, wide, half, close = CLOSE) {
    const at = (back, near, side = t.side) => { const a = Math.PI / 2 + back; return [side * Math.sin(a) * near, Math.cos(a) * near]; }, first = !t.r || player.looks === undefined ? 0 : -Math.round(AHEAD / 0.18);      // through your own eyes they walk half a step ahead, so that you see them
    const free = (back, near, side) => [0, 0.12, 0.28].every(s => { const [x, z] = out(player, ...at(back, near, side)); return open(t.body, player.x + player.vx * s + x, player.z + player.vz * s + z, half); });
    let back = 1.45, near = close + 0.12; find: for (let i = first; i <= 8; i++) for (const n of [wide, (wide + close) / 2, close]) if (free(i * 0.18, Math.max(n, i > 4 ? close + 0.08 : close))) { back = i * 0.18; near = Math.max(n, i > 4 ? close + 0.08 : close); break find; }
    t.other = back > 0.7 && free(0, wide, -t.side) ? t.other + dt : 0; if (t.other > 0.7) { t.side *= -1; t.other = 0; back = 0; }      // no room on this side for a while, but on the other
    t.back += (back - t.back) * (1 - Math.exp(-dt * (back > t.back ? 8 : 2.5))); const apart = close === CLOSE && Math.abs(t.body?.y - player.y) > 0.1 ? 0.14 : 0; t.near += (near + apart - t.near) * (1 - Math.exp(-dt * 5)); return at(t.back, t.near);      // one above the other on the stairs: a little further, or the lower one's arm is folded up
  }
  // You turned round, or walked off another way: whoever was on your left is on your right now, so the other hand takes over.
  function sides(t, dt, x, wide, half) {
    if (!t.side) { const can = s => { const [a, b] = out(player, s * wide, 0); return open(t.body, player.x + a, player.z + b, half); }; t.side = x >= 0 ? 1 : -1; if (!can(t.side) && can(-t.side)) t.side *= -1; return; }
    t.wrong = Math.sign(x) !== t.side && Math.abs(x) > 0.2 && t.back < 0.7 ? t.wrong + dt : 0; if (t.wrong > 0.12) { t.side *= -1; t.wrong = 0; t.back = 0; }
  }

  const hands = {
    get tie() { return tie; }, get first() { return { body: player, rest, you: !leader }; },
    by(r) { player.mate = null; leader = r; player = r?.body ?? self; rest = r?.rest ?? own; mine = r ? () => r.home()?.motion ?? null : figure; if (tie?.r) { player.mate = tie.r.id; tie.r.body.mate = r?.id ?? 'you'; } },
    begin(kind, r = null) { hands.end(); tie = { kind, r, body: r?.body ?? player, side: 0, its: null, back: 0, near: 0.6, show: 0, wrong: 0, other: 0, late: 0, held: false, hid: 0, trail: [], on: false, hold: 0, swing: 0, me: mine() }; if (r) { r.body.mate = 'you'; player.mate = r.id; } return tie; },
    end() {
      if (!tie) return; const { r } = tie; if (r) { r.body.mate = player.mate = null; r.held = null; r.go.x = r.go.z = 0; if (r.body.moves.stance !== 'stand') r.body.moves.take('stand'); }
      else { const l = pet(); if (l) { if (tie.kind === 'carry') { loose = tie.hold; if (loose) { const [x, z] = out(player, 0, AWAY); l.mind.me.vx += x; l.mind.me.vz += z; } } l.move.paw = l.mind.held = l.mind.led = null; } } unlink(); tie = null; if (leader) hands.by(null);
    },
    pace(run) {
      if (!(tie?.on || tie?.r && tie.held && tie.late < 1.5) || rest.seat || tie.kind === 'carry') return tie?.on && run ? 4 : undefined;
      const steps = tie.r && Math.abs(tie.body.y - player.y) > 0.1, top = steps ? run ? SPEED.stairsRun : SPEED.stairs : run ? RUN : SPEED.walk; if (tie.kind === 'paw') return top; const { body } = tie, dx = body.x - player.x, dz = body.z - player.z, d = Math.hypot(dx, dz), v = Math.hypot(player.wx, player.wz) || 1, away = -(dx * player.wx + dz * player.wz) / (d * v || 1); return top * mix(1, clamp((REACH - 0.07 - d) / 0.24, 0.25, 1), clamp(away * 2));      // the arm is straight and you go on: you are held back a little until they are there
    },

    // ---- Somebody of your own kind. Once a picture, while they are close: where they go.
    walk(r, dt) {
      const t = tie, { body } = r, figure = r.home().motion, me = mine(), wide = (me ? half(me) : 0.05) + half(figure) + (me ? WIDE : 0.2), [x] = into(player, body.x - player.x, body.z - player.z);
      sides(t, dt, x, wide, 0.24); const stands = t.stands = player.speed < 0.15 && !player.moves.air && !player.wx && !player.wz && Math.abs(body.y - player.y) < 0.1; let spot = null;
      // You stand: turn as you like, they stay where they are. Only a straight arm makes them come after you.
      if (stands) { const [bx, bz] = into(player, body.x - player.x, body.z - player.z), d = Math.hypot(bx, bz), to = clamp(d, CLOSE - 0.06, wide + LOOSE); spot = d > 0.01 ? [bx / d * to, bz / d * to] : null; t.back = 0; }
      // You walk: they come round to their place beside you from where they are, instead of being sent straight there whenever you turn.
      if (!spot) { const [a, b] = slot(t, dt, wide, 0.24), [bx, bz] = into(player, body.x - player.x, body.z - player.z), is = Math.atan2(bx, bz), to = is + clamp(turn(Math.atan2(a, b) - is), -0.6, 0.6), far = Math.hypot(a, b); spot = [Math.sin(to) * far, Math.cos(to) * far]; }
      let [sx, sz] = out(player, ...spot), dx = player.x + sx - body.x, dz = player.z + sz - body.z; const { trail } = t, last = trail[0], apart = Math.hypot(body.x - player.x, body.z - player.z); let behind = false;
      if (!last || Math.hypot(player.x - last.x, player.z - last.z) > 0.12) { trail.unshift({ x: player.x, y: player.y, z: player.z }); trail.length = Math.min(trail.length, 24); }
      // Round a corner or through a door: along the way you went yourself, to the furthest point of it that lies open before them.
      if (!stands && !clear(body, body.x + dx, body.z + dz)) { const p = trail.find(p => Math.hypot(p.x - player.x, p.z - player.z) > CLOSE - 0.06 && clear(body, p.x, p.z)); if (p) { dx = p.x - body.x; dz = p.z - body.z; behind = true; } }
      const off = t.off = Math.hypot(dx, dz);
      // Behind you they go where the way goes, not where you go.
      const own = behind ? 0 : 1, pull = behind ? 6 + player.speed / Math.max(off, 0.1) : 6; let vx = player.vx * own + dx * pull, vz = player.vz * own + dz * pull; const v = Math.hypot(vx, vz), top = Math.max(1.4, player.speed * 1.25 + 1.1), go = Math.min(v, top); if (go < 0.06 || off < 0.03 && player.speed < 0.1) vx = vz = 0;
      r.go.x = v && vx / v; r.go.z = v && vz / v; if (!vx && !vz) r.go.x = r.go.z = 0; r.go.pace = go; r.held = stands ? null : player.facing; t.late = apart > REACH + 0.1 ? t.late + dt : Math.max(0, t.late - dt); t.swing += dt * Math.min(player.speed, 2.6) * 2.4;
      const { stance, wind } = player.moves, its = body.moves; if (stance !== 'prone' && its.stance !== stance && !its.air) its.take(stance === 'stand' ? its.stance : stance); its.held = player.moves.held; if (wind && !t.jumped) its.jump(); t.jumped = !!wind;
      t.on = Math.abs(body.y - player.y) < 0.8 && (t.on ? apart < REACH + 0.1 : apart < REACH - 0.1 && (off < 0.45 || t.held)); if (t.on) t.held = true;
    },
    // Where the hands meet. Called when both bodies stand where they are in this picture.
    join(r) {
      const t = tie, figure = r.home()?.motion, me = mine(), lumo = you(); if (!t || t.r !== r || !figure) return; if (!t.on || !(me || lumo) || me?.hold || figure.hold) { unlink(); return; }      // a pose set by hand has both arms
      const [x, z] = into(player, r.body.x - player.x, r.body.z - player.z), [ix, iz] = into(r.body, player.x - r.body.x, player.z - r.body.z), sits = !!rest.seat, lies = sits && (rest.seat.pose === 'lie' || r.rest.seat?.pose === 'lie' || r.rest.seat?.flat);
      // Which hands: the ones that are nearer. While you turn about, a hand is kept until the other one is clearly nearer.
      if (sits || t.stands && Math.abs(x) > 0.15) t.side = x >= 0 ? 1 : -1; const mirror = t.side > 0 ? 'R' : 'L'; t.its = sits || t.stands && Math.abs(ix) > 0.15 ? ix >= 0 ? 'L' : 'R' : t.stands ? t.its ?? mirror : mirror;
      if (rest.seat?.beside && r.rest.seat === rest.seat.pair) { t.side = -rest.seat.beside; t.its = t.side > 0 ? 'R' : 'L'; }
      const mySide = t.side > 0 ? 'L' : 'R', itsSide = t.its, B = place(figure.rig, 'upperArm' + itsSide, r.body, V()), b = armOf(figure);
      if (!me) { const p = paw(lumo, t.side, player), d = p.distanceTo(B); lumo.move.paw = { side: mySide, to: B }; if (d > b * 1.05) { unlink(); return; } link(figure, { [itsSide]: spec(p, itsSide, r.body, figure, true) }); return; }
      const A = place(me.rig, 'upperArm' + mySide, player, V()), a = armOf(me), p = A.clone().add(B).multiplyScalar(0.5); if (A.distanceTo(B) > (a + b) * (t.at ? 1.25 : 0.93)) { unlink(); return; }      // once held, two straight arms still point to each other while they come nearer
      const [fx, fz] = out(player, 0, lies ? 0.38 : sits ? 0.2 : 0.05 + 0.1 * Math.sin(t.swing) * clamp(player.speed / 1.5, 0, 1)); p.x += fx; p.z += fz; if (lies) p.y = rest.seat.h + player.y + 0.1; else p.y = Math.max(A.y - 0.93 * a, B.y - 0.93 * b);
      // Face to face in one bed: the lower hands, which lie before the faces already, palm to palm halfway between the two.
      const two = lies && rest.seat.beside && r.rest.seat === rest.seat.pair ? rest.seat : null; if (two) { const [hx, hz] = out(player, 0, -FACES); p.set(two.hands.x + hx, two.hands.y, two.hands.z + hz); }
      if (lies && r.rest.seat?.pose === 'sit') { const [ox, oz] = out(r.body, (itsSide === 'L' ? 1 : -1) * 0.27, -0.04); p.x = r.body.x + ox; p.z = r.body.z + oz; }      // whoever sits on your bed puts a hand down beside them, and yours comes to it
      // Back to back, or with your back to them, the hands meet beside the hip and not in it.
      if (t.stands) for (const [body, side, ahead] of [[player, t.side, z], [r.body, itsSide === 'L' ? 1 : -1, iz]]) { const [ox, oz] = out(body, side * 0.06 * smooth(-ahead / (Math.hypot(x, z) || 1), 0.3, 0.9), 0); p.x += ox; p.z += oz; }
      // Through your own eyes the two hands come up before you, as far as the other one is not behind you.
      const far = Math.hypot(x, z) || 1; t.show += clamp((player.looks !== undefined && !sits ? smooth(z / far, -0.45, 0.2) : 0) - t.show, -1.2 * r.dt, 1.2 * r.dt);
      if (t.show > 0.001) { const k = glide(t.show), [hx, hz] = out(player, t.side * SHOW[0], SHOW[1]); p.x += (player.x + hx - p.x) * k; p.z += (player.z + hz - p.z) * k; p.y += (Math.min(A.y, B.y) - SHOW[2] - p.y) * k; }
      if (sits && !lies) p.y = Math.max(p.y, Math.min(A.y, B.y) - 0.33);      // the taller arm hangs, the shorter one is lifted a little; sitting, they lie between the two
      // When the hands change sides the place where they meet jumps: they go there, at an arm's own speed.
      if (t.pair !== mySide + itsSide) { if (t.pair && !t.stands && mySide !== t.pair[0] && itsSide !== t.pair[1]) t.at = null; t.pair = mySide + itsSide; }      // both take the other hand on the way: those hang there already
      if (t.at) { t.at.x += (player.vx + r.body.vx) / 2 * r.dt; t.at.z += (player.vz + r.body.vz) / 2 * r.dt; const d = p.distanceTo(t.at), most = SWING * r.dt; if (d > most && d < 1.5) p.lerpVectors(t.at, p, most / d); }
      // No further than either palm gets, nor either wrist with the hand turned as it is.
      const none = V(), bent = [[me, mySide, player], [figure, itsSide, r.body]].map(([m, s, body]) => wrist(none, m, s, body));
      for (let i = 0; i < 8; i++) [[A, a, me, bent[0]], [B, b, figure, bent[1]]].forEach(([s, long, m, w]) => { let d = p.distanceTo(s); if (d > long * 0.96) p.sub(s).multiplyScalar(long * 0.96 / d).add(s); else if (d < long * LEAST) p.sub(s).multiplyScalar(long * LEAST / (d || 1)).add(s); p.add(w); d = p.distanceTo(s); const most = (long - PALM * m.size) * 0.985; if (d > most) p.sub(s).multiplyScalar(most / d).add(s); p.sub(w); });
      const first = me.size >= figure.size === !sits, mineNow = spec(p, mySide, player, me, first), itsNow = spec(p, itsSide, r.body, figure, !first);
      // Side by side the arms hang and the palms look back and forward. In any other way they stand, the palms are turned to each other by where the two are.
      if (lies || !sits && (t.show > 0.25 || t.stands && Math.cos(player.facing - r.body.facing) < 0.8)) { const c = clasp(A, B, p, mySide === itsSide, mySide === 'L', player.facing, r.body.facing, smooth(t.show, 0.3, 0.8)); Object.assign(mineNow, c[0]); Object.assign(itsNow, c[1]); }
      // Lying, an arm has its elbow on the bed: your hand lies there open, and theirs in it, both slanting towards the faces.
      if (two) { const [ux, uz] = out(player, t.side, 0), [hx, hz] = out(player, 0, -1); [mineNow, itsNow].forEach((h, i) => { const s = i ? -1 : 1; h.face = [ux * 0.5 * s, 0.8 * s, uz * 0.5 * s]; h.along = V(hx * 0.7 + ux * s, 0.25, hz * 0.7 + uz * s).normalize().toArray(); h.grip = 1.5; }); }
      const ease = t.stands || sits ? 0 : 20; link(me, { [mySide]: mineNow, ease }); link(figure, { [itsSide]: itsNow, ease }); t.at = p;      // on the way the other hand takes over quickly
    },

    // ---- Lumo. Where he is while you hold him; his mind asks this once a picture (src/lumo/mind.js).
    lead(dt, me) {
      const t = tie, motion = mine(), l = pet(); if (!t || t.r || !motion || !l) return null; const seat = rest.seat, A = seat ? 0 : place(motion.rig, 'upperArm' + (t.side < 0 ? 'R' : 'L'), player, V()).y - player.y; t.rel ??= [me.x - player.x, me.y - player.y, me.z - player.z];
      let to; if (t.kind === 'carry') { createHold.place(motion, l, spot, q); to = [spot.x - player.x, spot.y + MID - player.y, spot.z - player.z]; }      // to where he will lie, wherever a step or a chair has brought your chest
      else { const wide = half(motion) + 0.45 * armOf(motion), [x] = into(player, t.rel[0], t.rel[2]); sides(t, dt, x, wide, 0.14); const [a, b] = seat ? [t.side * wide, 0.18] : slot(t, dt, wide, 0.14, wide), [x1, z1] = out(player, a, b + 0.1); to = [x1, seat ? seat.h + 0.34 : Math.max(0.45, A - 0.67 * armOf(motion)) + 0.02 * Math.sin(t.swing), z1]; }
      const d = to.map((v, i) => v - t.rel[i]), far = Math.hypot(...d), step = Math.min(far, Math.max(far * (1 - Math.exp(-dt * 9)), 0), (t.on ? 3.2 : 1.8) * dt); if (far > 1e-4) d.forEach((v, i) => { t.rel[i] += v / far * step; });
      t.off = far; t.on = t.on ? far < 0.4 : far < 0.14; t.swing += dt * 1.6; const aim = t.kind === 'carry' ? player.facing + Math.PI / 2 : far > 0.6 ? Math.atan2(d[0], d[2]) : player.facing;
      return { x: player.x + t.rel[0], y: player.y + t.rel[1], z: player.z + t.rel[2], facing: aim, pose: t.kind === 'carry' && t.on ? 'held' : player.speed > 1.7 ? 'glide' : 'hover' };
    },
    // Now and then you look down at him in your arms, less while you walk.
    get eyes() { const l = tie?.kind === 'carry' && tie.on && pet(); return l && Math.sin(tie.swing * 0.55) > (player.speed > 0.3 ? 0.85 : -0.1) ? l.move.rig.bones.head.getWorldPosition(look) : null; },
    // Your side of it, before your figure moves.
    hold(dt) {
      const t = tie, motion = mine(), l = pet(); if (!t || t.r) return; if (!motion || !l) return hands.end();
      if (t.kind === 'paw') {
        const s = t.side > 0 ? 'L' : 'R', A = place(motion.rig, 'upperArm' + s, player, V()), near = t.side > 0 ? -1 : 1; l.group.updateMatrixWorld(true); const p = l.move.rig.bones[near > 0 ? 'foreL' : 'foreR'].localToWorld(V(...PAW)); if (!t.on) { unlink(); l.move.paw = null; return; }
        l.move.paw = { side: near > 0 ? 'L' : 'R', to: A.clone().setY(p.y + 0.02) }; if (p.distanceTo(A) > armOf(motion) * 1.15) { unlink(); return; }
        const palm = place(motion.rig, 'hand' + s, player, V(0, -PALM * motion.size, 0.012 * motion.size)); t.miss ??= V(); if (linked.size) t.miss.addScaledVector(p.clone().sub(palm), 0.12).clampLength(0, 0.08); else t.miss.set(0, 0, 0); p.add(t.miss);      // what was missing a picture ago
        link(motion, { [s]: { ...spec(p, s, player, motion, false), elbow: [0.5, -0.8, -0.5], twist: -70 } });
      } else if (t.on || t.off < SOON) { if (t.lap?.motion !== motion || !linked.size) { const by = t.lap = createHold(motion, l); link(motion, { L: by, R: by, by }); } } else unlink();
    },
    // In your arms he goes where your chest goes, breath and steps and all.
    after(dt) {
      const t = tie, motion = mine(), l = pet(); if (!t && l && loose > 0) { loose -= dt / FREE; l.group.position.lerp(was.p, glide(Math.max(0, loose))); l.group.quaternion.slerp(was.q, glide(Math.max(0, loose))); }      // let go, he turns out of your arms and not in one jump
      if (!t || t.kind !== 'carry' || !motion || !l) return; t.hold = clamp(t.hold + (t.on ? dt : -dt) / 0.5, 0, 1); if (!t.hold) return;
      const g = l.group, k = glide(t.hold), at = V(); createHold.place(motion, l, at, q);
      g.position.lerp(at, k); g.quaternion.slerp(q, k); was.p.copy(g.position); was.q.copy(g.quaternion); if (t.hold === 1) { t.rel = [g.position.x - player.x, g.position.y + MID - player.y, g.position.z - player.z]; t.off = 0; }
    },
  };
  return hands;
}
