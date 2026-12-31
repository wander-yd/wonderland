// 怎麼用手擺人的姿勢，和每個關節能轉多少。
// A person's body as something to pose by hand: pull a hand, a foot, the head or a joint, and the rest follows as far as a body can.
// No drawing and no bones of the figure in here, only joints and turns, so the tests can use it. Everything is measured in the figure's own
// frame: x to their left, y up from the floor they are on, z ahead. at: where the joints are in the figure as it was modeled.
//
// A pose is { hip: [x, y, z] as shares of the height of the hips, q: { joint: [x, y, z, w] } }, so it fits other people too.
import * as THREE from 'three';
import { anglesOf, createKept } from './angles.js';
import { clamp, D, smooth } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();

export const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' };
for (const s of 'LR') Object.assign(PARENT, { ['shoulder' + s]: 'chest', ['upperArm' + s]: 'shoulder' + s, ['lowerArm' + s]: 'upperArm' + s, ['hand' + s]: 'lowerArm' + s, ['upperLeg' + s]: 'hips', ['lowerLeg' + s]: 'upperLeg' + s, ['foot' + s]: 'lowerLeg' + s, ['toe' + s]: 'foot' + s });
export const JOINTS = Object.keys(PARENT), other = n => /[LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n;

// What you can take hold of.
export const PARTS = [['head', '頭'], ['chest', '上身'], ['hips', '全身'], ['handL', '左手'], ['handR', '右手'], ['elbowL', '左手肘'], ['elbowR', '右手肘'], ['footL', '左腳'], ['footR', '右腳'], ['kneeL', '左膝'], ['kneeR', '右膝']];
// How far joints go, in degrees: bend (x), turn (y), tilt (z). bones: who shares the movement, and how much of it.
// 可以改：下面每個關節最多能轉幾度，[往一邊, 往另一邊]。放得太寬，擺出來會像折斷。
const FREE = [-180, 180], TURNS = {
  head: { bones: { neck: 0.4, head: 0.6 }, x: [-50, 50], y: [-80, 80], z: [-40, 40] }, chest: { bones: { spine: 0.5, chest: 0.5 }, x: [-40, 75], y: [-60, 60], z: [-40, 40] }, hips: { bones: { hips: 1 }, x: FREE, y: FREE, z: FREE },
  hand: { x: [-75, 75], y: [-90, 90], z: [-35, 35] }, foot: { x: [-45, 60], y: [-35, 35], z: [-25, 25] },
};
const NAMES = { x: '前後', y: '轉向', z: '側傾' }, ELBOW = 150, KNEE = 155, SWING = [-110, 110];

export function createPerson(at) {
  const H = at.hips.y, size = H / 0.92, off = {}, q = {}, kept = createKept(q), P = {}, W = {}, hip = V(), m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  for (const n of JOINTS) { off[n] = PARENT[n] ? at[n].clone().sub(at[PARENT[n]]) : V(); q[n] = Q(); P[n] = V(); W[n] = Q(); }
  hip.copy(at.hips);
  // Limbs turn about their own length, so their angles are read in a frame that hangs along them.
  const along = {}; for (const s of 'LR') along['hand' + s] = Q().setFromUnitVectors(V(0, -1, 0), off['hand' + s].clone().normalize());
  const limits = {}; for (const [id, t] of Object.entries(TURNS)) for (const s of t.bones ? [''] : ['L', 'R']) for (const [n, share] of Object.entries(t.bones ?? { [id + s]: 1 })) limits[n] = { x: t.x.map(v => v * share), y: t.y.map(v => v * share), z: t.z.map(v => v * share) };

  function follow() { for (const n of JOINTS) { const p = PARENT[n]; if (p) { P[n].copy(off[n]).applyQuaternion(W[p]).add(P[p]); W[n].multiplyQuaternions(W[p], q[n]); } else { P[n].copy(hip); W[n].copy(q[n]); } } }
  const local = (n, world) => q[n].copy(W[PARENT[n]]).invert().multiply(world);

  // Angles of one joint, in degrees.
  function read(n) { const a = along[n], r = q[n].clone(); if (a) r.premultiply(a.clone().invert()).multiply(a); return anglesOf(e.setFromQuaternion(r)); }
  function write(n, a) { const l = limits[n], k = i => (l[i][1] - l[i][0] >= 360 ? a[i] : clamp(a[i], ...l[i])) * D, f = along[n]; e.set(k('x'), k('y'), k('z')); q[n].setFromEuler(e); if (f) q[n].premultiply(f).multiply(f.clone().invert()); }
  const hold = n => write(n, read(n));

  // Arms and legs: two bones and a hinge between them. bend: the side the elbow or knee points to in the model.
  const LIMB = {}; for (const [s, j] of [['L', 1], ['R', -1]]) { LIMB['arm' + s] = { a: 'upperArm' + s, b: 'lowerArm' + s, c: 'hand' + s, j, arm: true, bend: V(0, 0, -1), most: ELBOW }; LIMB['leg' + s] = { a: 'upperLeg' + s, b: 'lowerLeg' + s, c: 'foot' + s, j, bend: V(0, 0, 1), most: KNEE }; }
  for (const l of Object.values(LIMB)) { l.u = off[l.b].length(); l.l = off[l.c].length(); l.restU = frame(off[l.b], V().crossVectors(l.bend, off[l.b])).invert(); l.restL = frame(off[l.c], V().crossVectors(l.bend, off[l.c])).invert(); }
  function frame(dir, hinge) { const y = dir.clone().normalize(), x = hinge.clone().addScaledVector(y, -hinge.dot(y)).normalize(); return Q().setFromRotationMatrix(m.makeBasis(x, y, V().crossVectors(x, y))); }
  // The side an elbow or knee points to when nobody asks for another: elbows down, back and out; knees ahead, up when the leg is raised.
  function easy(l, line) {
    const c = l.arm ? V(0.6 * l.j, -0.6 * (1 - Math.max(0, line.y) * 0.6), -1.1 * Math.max(0, -line.y)) : V(0.12 * l.j, 1.3 * line.z, 1);
    c.addScaledVector(line, -c.dot(line)); return c.lengthSq() < 1e-6 ? l.bend.clone() : c.normalize();
  }
  const seat = l => W[PARENT[l.a]].clone().multiply(l.arm ? q[PARENT[l.a]].clone().invert() : Q());      // the chest or the hips, without the shoulder's own shrug
  function look(l) {                                                 // how the limb is now: its line, its two bones and the side the joint points to, seen from the body
    const back = seat(l).invert(), root = P[l.a], d = V().subVectors(P[l.b], root).normalize().applyQuaternion(back), f = V().subVectors(P[l.c], P[l.b]).normalize().applyQuaternion(back), line = V().subVectors(P[l.c], root).applyQuaternion(back), flex = d.angleTo(f);
    const pole = l.bend.clone().applyQuaternion(back.clone().multiply(W[l.a])); return { d, f, line, flex, pole };
  }
  const swivel = (l, now) => { const n = now.line.clone().normalize(), a = easy(l, n), p = now.pole.clone().addScaledVector(n, -now.pole.dot(n)); return p.lengthSq() < 1e-6 ? 0 : Math.atan2(V().crossVectors(a, p).dot(n), a.dot(p)); };
  function lay(l, d, f, pole) {                                      // turns both bones, seen from the body
    const body = seat(l), hinge = V().crossVectors(pole, d); if (hinge.lengthSq() < 1e-8) return; hinge.normalize().applyQuaternion(body);
    const up = frame(d.clone().applyQuaternion(body), hinge).multiply(l.restU), low = frame(f.clone().applyQuaternion(body), hinge).multiply(l.restL); local(l.a, up); q[l.b].copy(up.invert()).multiply(low); follow();
  }
  // As far as a shoulder or a hip joint lets the upper bone go.
  function within(l, d) {
    // The nearest way that is allowed. What is over a limit goes to that limit and the other two share the rest, so the elbow never jumps from above to below.
    if (l.arm) { let x = d.x * l.j, { y, z } = d; for (let i = 0; i < 3; i++) { const least = z < 0 ? -0.2 + 0.1 * z : -0.62 + 0.42 * Math.max(0, 1 - z / 0.15); if (x < least) { const k = Math.sqrt((1 - least * least) / Math.max(1e-9, y * y + z * z)); x = least; y *= k; z *= k; } const back = -0.86 + 0.3 * Math.max(0, y); if (z < back) { const k = Math.sqrt((1 - back * back) / Math.max(1e-9, x * x + y * y)); z = back; x *= k; y *= k; } } return V(x * l.j, y, z).normalize(); }
    const side = clamp(Math.asin(clamp(d.x * l.j, -1, 1)), -28 * D, 80 * D); let lift = Math.atan2(d.z, -d.y); if (lift < -140 * D) lift += 2 * Math.PI; lift = clamp(lift, -40 * D, 135 * D); return V(Math.sin(side) * l.j, -Math.cos(side) * Math.cos(lift), Math.cos(side) * Math.sin(lift));
  }
  // Brings the end of a limb to a point. turn: how far the elbow or knee is turned from its easy side.
  function bring(l, to, turn) {
    if (l.arm) shrug(l, to);
    const root = P[l.a], line = V().subVectors(to, root).applyQuaternion(seat(l).invert()), far = clamp(line.length(), Math.sqrt(l.u ** 2 + l.l ** 2 + 2 * l.u * l.l * Math.cos(l.most * D)), (l.u + l.l) * 0.9995), aim = line.clone().setLength(far); line.normalize();
    const pole = easy(l, line).applyAxisAngle(line, turn), k = (l.u ** 2 + far ** 2 - l.l ** 2) / (2 * l.u * far), d = within(l, line.clone().multiplyScalar(k).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - k * k)))), f = aim.addScaledVector(d, -l.u).normalize();
    set(l, d, f, k < 0 ? line.clone().negate() : pole);              // folded so far that the knee lies behind the hip, seen along the line: there the pole would point the wrong way (a shin longer than the thigh)
  }
  function set(l, d, f, pole) {                                      // a joint never bends the wrong way, nor too far
    const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), out = f.clone().addScaledVector(d, -f.dot(d)); let flex = Math.min(d.angleTo(f), l.most * D);
    if (out.lengthSq() > 1e-6) { out.normalize().negate(); if (out.dot(side) > 0.05) side.copy(out); else flex = 0; }
    lay(l, d, d.clone().multiplyScalar(Math.cos(flex)).addScaledVector(side, -Math.sin(flex)), side);
  }
  // Turns a bent limb about the line from its root to its end, from one direction to another in degrees, as far as the joint lets it. The end stays where it is. Returns how far it got.
  function spin(l, from, to) {
    const { d, f, line, pole } = look(l), foot = W[l.c].clone(), axis = line.normalize(), way = Math.sign(to - from), past = v => within(l, v).angleTo(v), turn = (v, a) => v.clone().applyAxisAngle(axis, -l.j * (a - from) * D); let at = from, most = past(d) + 1e-3;
    while (at !== to) { const next = Math.abs(to - at) < 1 ? to : at + way, p = past(turn(d, next)); if (p > most) break; at = next; most = Math.max(1e-3, Math.min(most, p + 1e-3)); }
    lay(l, turn(d, at), turn(f, at), turn(pole, at)); if (!l.arm) { local(l.c, foot); hold(l.c); follow(); } return at;
  }
  function shrug(l, to) { const s = 'shoulder' + l.a.at(-1), dir = V().subVectors(to, P[l.a]).applyQuaternion(W.chest.clone().invert()).normalize(), up = smooth(dir.y, -0.2, 0.95); e.set(0, -l.j * 10 * D * smooth(dir.z, 0.3, 1), l.j * 24 * D * up); q[s].setFromEuler(e); follow(); }
  const reach = l => l.u + l.l;

  // The lowest part of the body over the floor, and the foot's own sole.
  const sole = V(), low = () => { let y = Infinity; const see = (n, r) => { y = Math.min(y, P[n].y - r * size); }; for (const s of 'LR') { for (const z of [-0.045 * size, at['toe' + s].z - at['foot' + s].z]) y = Math.min(y, sole.set(0, -at['foot' + s].y, z).applyQuaternion(W['foot' + s]).add(P['foot' + s]).y); see('lowerLeg' + s, 0.05); see('hand' + s, 0.03); see('lowerArm' + s, 0.035); } see('hips', 0.09); see('chest', 0.09); see('head', 0.08); y = Math.min(y, sole.set(0, 0.16 * size, 0).applyQuaternion(W.head).add(P.head).y - 0.05 * size); return y; };
  // Nothing goes into the floor: hands move up along it first, and what still doesn't fit lifts the whole body.
  const lift = () => { for (const s of 'LR') { const l = LIMB['arm' + s], y = 0.036 * size; if (P[l.c].y < y && P[l.a].y > y) bring(l, P[l.c].clone().setY(y), swivel(l, look(l))); } const y = low(); if (y < 0) { hip.y -= y; follow(); } };
  // Out of the trunk and the head: a hand lies on the body, not in it.
  function outside(to) {
    const a = P.hips, b = P.neck, ab = V().subVectors(b, a), t = clamp(V().subVectors(to, a).dot(ab) / ab.lengthSq(), 0, 1), r = 0.1 * size, near = a.clone().addScaledVector(ab, t), way = V().subVectors(to, near), d = way.length();
    if (d < r) { if (d < 1e-3) way.set(0, 0, 1).applyQuaternion(W.chest); to.copy(near).addScaledVector(way.normalize(), r); }
    const c = V(0, 0.1 * size, 0.01).applyQuaternion(W.head).add(P.head), h = V().subVectors(to, c); if (h.length() < 0.115 * size) to.copy(c).addScaledVector(h.normalize(), 0.115 * size); return to;
  }
  // Several bones turn a little each until the point they carry looks where it should.
  function lean(names, from, now, to, share) { for (const n of names) { const a = V().subVectors(now(), P[from ?? n]), b = V().subVectors(to, P[from ?? n]); if (a.lengthSq() < 1e-6 || b.lengthSq() < 1e-6) continue; const r = Q().setFromUnitVectors(a.normalize(), b.normalize()); local(n, Q().slerp(r, share[n]).multiply(W[n])); hold(n); follow(); } }

  const face = () => V(0, 0.135 * size, 0.1 * size).applyQuaternion(W.head).add(P.head), bosom = () => V(0, 0.1 * size, 0.1 * size).applyQuaternion(W.chest).add(P.chest), limbOf = id => LIMB[(/^(hand|elbow)/.test(id) ? 'arm' : 'leg') + id.at(-1)];
  const planted = s => P['foot' + s].y < at['foot' + s].y + 0.05 * size;
  const copy = () => ({ hip: hip.clone(), q: Object.fromEntries(JOINTS.map(n => [n, q[n].clone()])) }), paste = s => { hip.copy(s.hip); for (const n of JOINTS) q[n].copy(s.q[n]); follow(); };
  const stand = (l, to, turn, foot) => { bring(l, to, turn); local(l.c, foot); hold(l.c); follow(); };      // the foot stays as it was on the floor

  const body = {
    parts: PARTS, joints: JOINTS, q, hip, P, W, at, copy, paste, low,
    point: id => id === 'head' ? face() : id === 'chest' ? bosom() : P[id.replace('elbow', 'lowerArm').replace('knee', 'lowerLeg')].clone(),
    get pose() { return { hip: hip.toArray().map(v => v / H), q: Object.fromEntries(JOINTS.map(n => [n, q[n].toArray()])) }; },
    set pose(p) { hip.fromArray(p.hip).multiplyScalar(H); for (const n of JOINTS) { if (p.q[n]) q[n].fromArray(p.q[n]).normalize(); else q[n].identity(); } follow(); },

    // from: copy() as it was when the drag began, so that going back undoes it. to: where the part should be now.
    drag(id, from, to, both = false) {
      paste(from); to = to.clone(); const s = id.at(-1);
      if (id === 'head') { for (let i = 0; i < 4; i++) lean(['neck', 'head'], 'head', face, to, { neck: 0.4, head: 1 }); }
      else if (id === 'chest') { for (let i = 0; i < 4; i++) lean(['spine', 'chest'], null, bosom, to, { spine: 0.5, chest: 1 }); }
      else if (id === 'hips') {
        const legs = ['L', 'R'].filter(planted).map(s => { const l = LIMB['leg' + s]; return { l, to: P[l.c].clone(), foot: W[l.c].clone(), turn: swivel(l, look(l)) }; }); hip.copy(to); hip.y = Math.max(hip.y, 0.1 * size); follow();
        const ahead = V(0, 0, 1).applyQuaternion(W.hips).setY(0); if (ahead.lengthSq() < 0.05) ahead.set(0, 0, 1); ahead.normalize();
        for (const { l, to, foot, turn } of legs) {                  // too low for the knees: the feet slide forward, and you end up sitting on the floor
          const root = P[l.a], up = smooth(hip.y / H, 0.1, 0.42), near = Math.sqrt(l.u ** 2 + l.l ** 2 + 2 * l.u * l.l * Math.cos(l.most * D)) * 1.15 * up + reach(l) * 0.76 * (1 - up), d = V().subVectors(to, root), b = d.dot(ahead), c = d.lengthSq() - near * near; { const w = 1 - smooth(d.length() / near, 1, 1.6), ahead2 = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c))) * w; to.addScaledVector(ahead, ahead2); }      // little by little, so that feet behind the hips don't jump ahead of them
          stand(l, to, turn, foot);
        }
      } else if (/^(elbow|knee)/.test(id)) {
        const l = limbOf(id), now = look(l), old = W[l.a].clone(), body = seat(l); to.y = Math.max(to.y, 0.04 * size); const d = within(l, V().subVectors(to, P[l.a]).normalize().applyQuaternion(body.clone().invert())); local(l.a, Q().setFromUnitVectors(now.d.clone().applyQuaternion(body), d.applyQuaternion(body)).multiply(old)); follow();
      } else if (id.startsWith('hand')) {
        const l = limbOf(id), now = look(l), start = P[l.c].clone(), turn = swivel(l, now) * Math.exp(-to.distanceTo(start) / 0.3); to.y = Math.max(to.y, 0.035 * size); outside(to); bring(l, to, turn);
        for (let i = 0; i < 8 && P[l.a].distanceTo(to) > reach(l) * 0.99; i++) { lean(['chest', 'spine'], null, () => P[l.c], to, { chest: 0.35, spine: 0.35 }); bring(l, to, turn); }      // out of reach: the trunk leans after it
        if (both) outside(P[l.c]);
      } else {
        const l = limbOf(id), foot = W[l.c].clone(), turn = swivel(l, look(l)) * Math.exp(-to.distanceTo(P[l.c]) / 0.4), o = s === 'L' ? 'R' : 'L', k = LIMB['leg' + o], keep = { to: P[k.c].clone(), foot: W[k.c].clone(), turn: swivel(k, look(k)) }, up = hip.y > 0.5 * H && planted(o); to.y = Math.max(to.y, at[l.c].y * 0.9);
        if (up && !both) for (let i = 0; i < 24; i++) { const a = V().subVectors(to, P[l.a]), b = V().subVectors(keep.to, P[k.a]), ra = a.length() - reach(l) * 0.995, rb = b.length() - reach(k) * 0.995; if (ra < 1e-3 && rb < 1e-3) break; if (ra > 0) hip.addScaledVector(a.normalize(), ra * 0.5); if (rb > 0) hip.addScaledVector(b.normalize(), rb * 0.8); follow(); }      // a wide step takes the hips along
        stand(l, to, turn, foot); if (up && !both) stand(k, keep.to, keep.turn, keep.foot);
      }
      if (both) body.twin(s, body.apart ? id : ''); lift();
    },
    // The wrist to a place with the arm alone: the trunk stays, and the place may be right on the body (src/pose/stick.js).
    reach(s, to) { const l = LIMB['arm' + s]; bring(l, to.clone(), swivel(l, look(l))); lift(); },
    // The other side does the same, mirrored. side: the one that was moved.
    // limb: only this one, 'handR' or 'kneeL' say which; without it the whole side.
    twin(side, limb = '') { if (!/[LR]/.test(side)) return; const which = !limb ? /./ : /^(hand|elbow)/.test(limb) ? /^(shoulder|upperArm|lowerArm|hand)/ : /^(upperLeg|lowerLeg|foot|toe)/; for (const n of JOINTS) if (n.endsWith(side) && n !== side && which.test(n)) { const r = q[n]; q[other(n)].set(r.x, -r.y, -r.z, r.w); } follow(); },
    flip() { const s = copy(); hip.x = -s.hip.x; for (const n of JOINTS) { const r = s.q[other(n)]; q[n].set(r.x, -r.y, -r.z, r.w); } follow(); },
    ground() { hip.y -= low(); follow(); },

    // The sliders of a part, in degrees: { key, zh, min, max, get, set }.
    sliders(id) {
      const s = id.at(-1), done = (f, both) => { f(); if (both) body.twin(s, body.apart ? id : ''); if (id !== 'hips') lift(); };      // the whole body turns as one piece, and stays as high over the floor as it was
      if (/^(elbow|knee)/.test(id)) {
        // Bending moves the hand, and with it what counts as the easy side. So the direction shown is kept, and set by how much it changes.
        const l = limbOf(id), joints = [l.a, l.b], turned = () => kept.get(id) ?? clamp(-l.j * swivel(l, look(l)) / D, ...SWING);
        return [{ key: 'bend', zh: '彎曲', min: 0, max: l.most, get: () => look(l).flex / D, set: (v, both) => done(() => { const shown = turned(), { d, pole } = look(l), side = pole.addScaledVector(d, -pole.dot(d)).normalize(); lay(l, d, d.clone().multiplyScalar(Math.cos(v * D)).addScaledVector(side, -Math.sin(v * D)), side); kept.set(id, joints, shown); }, both) },
          { key: 'turn', zh: l.arm ? '手肘方向' : '膝蓋方向', min: SWING[0], max: SWING[1], get: turned, set: (v, both) => done(() => kept.set(id, joints, spin(l, turned(), clamp(v, ...SWING))), both) }];
      }
      const kind = /^(hand|foot)/.test(id) ? id.slice(0, 4) : id, t = TURNS[kind], bones = t.bones ?? { [id]: 1 }, names = Object.keys(bones), sign = i => i !== 'x' && s === 'R' && kind !== id ? -1 : 1;
      const angles = () => kept.get(id) ?? Object.fromEntries(names.map(n => [n, read(n)])), sum = (a, i) => names.reduce((v, n) => v + a[n][i], 0), room = (n, i, v) => id === 'hips' ? v : clamp(v, ...limits[n][i]);
      return ['y', 'x', 'z'].map(i => ({ key: i, zh: NAMES[i], min: t[i][0], max: t[i][1], get: () => clamp(sum(angles(), i) * sign(i), ...t[i]), set: (v, both) => done(() => {
        const before = low(), now = angles(), a = Object.fromEntries(names.map(n => [n, { ...now[n] }])); for (let k = 0; k < 2; k++) { const more = v * sign(i) - sum(a, i); for (const n of names) a[n][i] = room(n, i, a[n][i] + more * (k ? 1 / names.length : bones[n])); }      // what one joint has no room for, the next one takes
        for (const n of names) write(n, a[n]); follow(); kept.set(id, names, a); if (id === 'hips') { hip.y += before - low(); follow(); } }, both) }));
    },
  };
  follow(); return body;
}
