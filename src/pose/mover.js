// 拉手、拉腳、轉手腕、踮腳：按着身體擺姿勢時，身體怎樣跟着走。
// The ways to move a body by pressing it, on top of person.js: a pulled hand or foot finds its own depth, a wrist turns on a ring, a hand bends by its fingertips, hips pulled up stand on the toes.
import * as THREE from 'three';
import { guess } from './places.js';
import { solve, POSES } from './presets.js';
import { clamp, D, smooth } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0);
export const ARM = c => ['shoulder' + c, 'upperArm' + c, 'lowerArm' + c, 'hand' + c], HEAD = ['neck', 'head'];
// 可以改：下面幾個數字，拉手的時候手有多容易跑到前面或後面。
// How far from the plane it was in a hand goes easily, beside the body, in metres. Real people who move would have it wide, poses made by hand narrow; this lies between (measured on both).
const LOOSE = 0.15;
// How much likelier another place has to be before a hand goes there in the middle of a pull, as a logarithm. After you chose the place yourself it takes more.
const SWITCH = 1.2, CHOSEN = 3.5;
// How much faster than the pointer a hand may come nearer or go away.
const NEARER = 1.6;
// What is seen in front of a hand can be a long way nearer than the hand is, a shoulder from above for instance: further than this, in metres, it is not simply passed in front of. And how fast a hand comes round to the front, in metres a second.
const FAR = 0.3, ROUND = 1.1;

// body: createPerson(), other: a second one to work things out on, places: loadPlaces(), lens: the camera, group: the figure in the world, guard: what keeps their arms out of their clothes (src/people/guard.js), fingers: how far each hand reaches from the wrist, { L, R },
// palms: { L, R }, each palm as three ways: towards the fingers, towards the index finger, towards the back of the hand (src/live/fingers.js).
export function createMover({ body, other, places, lens, group, guard = null, palms, fingers = null }) {
  const { P, W, at, q } = body, size = at.hips.y / 0.92, inv = new THREE.Matrix4(), chosen = new Set(), lying = {}; let g = null;
  const long = { arm: at.lowerArmL.distanceTo(at.upperArmL) + at.handL.distanceTo(at.lowerArmL), leg: at.lowerLegL.distanceTo(at.upperLegL) + at.footL.distanceTo(at.lowerLegL) };
  // The line of sight through a point of the screen, seen from the figure.
  const sight = (x, y) => { inv.copy(group.matrixWorld).invert(); const eye = lens.position.clone(), far = V(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(lens); eye.applyMatrix4(inv); return { eye, way: far.applyMatrix4(inv).sub(eye).normalize() }; };
  const screen = p => { const v = p.clone().applyMatrix4(group.matrixWorld).project(lens); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  const limb = id => { const s = id.at(-1), arm = id.startsWith('hand'); return { root: P[(arm ? 'upperArm' : 'upperLeg') + s], turn: W[arm ? 'chest' : 'hips'], long: arm ? long.arm : long.leg, j: s === 'L' ? 1 : -1, how: arm ? places.arm : places.leg, arm }; };
  // How deep a ball lies in what is worn. The house measures the clothes for its guard, which moves an arm out of them afterwards, by the shortest way, often sideways: the hand is then not where it was pulled to. So a hand is put in front of them from the start.
  const ROWS = 9, WAYS = 16, wideAt = (T, row, a) => { const n = Math.floor(row), f = row - n, i = Math.floor(a), g = a - i, at = (n, i) => T[n * WAYS + i % WAYS]; return (at(n, i) * (1 - g) + at(n, i + 1) * g) * (1 - f) + (at(n + 1, i) * (1 - g) + at(n + 1, i + 1) * g) * f; }, back = Q(), axis = V(), v = V();
  function inClothes(p, r) { let most = 0; for (const t of guard?.tubes ?? []) { v.subVectors(p, P[t.name]).applyQuaternion(back.copy(W[t.name]).invert()); const k = v.dot(t.axis), row = (k / t.long + 0.2) / 1.4 * ROWS; if (row <= 0 || row >= ROWS) continue; v.addScaledVector(t.axis, -k); const lies = 1 - Math.abs(axis.copy(t.axis).applyQuaternion(W[t.name]).y) > 0.5, wide = wideAt(lies && t.bent ? t.bent : t.wide, row, (Math.atan2(v.x, v.z) / (2 * Math.PI) + 1) * WAYS); if (wide) most = Math.max(most, wide + r - v.length()); } return most; }
  // How deep the lower arm and the hand of one side lie in the clothes, in this pose: at the same places that the guard looks at.
  const ALONG = [[0.3, 0], [0.55, 0], [0.8, 0], [1, 0.02], [1, 0.08], [1, 0.15]], here = V(), ahead = V();
  function sunk(s) { const low = P['lowerArm' + s], end = P['hand' + s]; ahead.set(0, -1, 0).applyQuaternion(W['hand' + s]); let most = 0; for (const [k, on] of ALONG) most = Math.max(most, inClothes(here.copy(low).lerp(end, k).addScaledVector(ahead, on * size), k < 1 ? guard?.sleeve[s] ?? 0 : 0.013 * size)); return most; }
  const blocked = (id, limit = Infinity, least = -Infinity) => { const arm = id.startsWith('hand'), r = arm ? (guard?.sleeve.R ?? 0.035 * size) + 0.004 : 0.05 * size, own = mine(id); return (p, t) => p.y < 0.03 * size || t > limit || t < least || gap(p, own) < r; };
  const spots = (id, line, near = {}) => { const l = limb(id); return guess(l.how, { ...line, ...l, blocked: blocked(id, near.limit, near.least), ...near }); };
  // How far a place is from the body, in metres, less than nothing inside it: the trunk and the legs with their clothes, as the guard measured them, and the head as a ball. own: the limbs that are being pulled don't count, 'armR', 'legL' or 'armLR'; a hand can also lie on the other arm.
  const skull = V(), g1 = V(), g2 = Q(), ball = 0.105 * size;
  const g3 = V(), g4 = V(), rod = (p, a, b) => { g3.subVectors(b, a); return (k => g4.copy(a).addScaledVector(g3, k))(clamp(g3.dot(g4.subVectors(p, a)) / g3.lengthSq(), 0, 1)).distanceTo(p); };
  function gap(p, own = '', hit = null) {
    let least = p.distanceTo(skull.set(0, 0.1 * size, 0.01).applyQuaternion(W.head).add(P.head)) - ball; const see = (d, on) => { if (d < least) { least = d; if (hit) hit.on = on; } }; if (hit) hit.on = 'head'; const arm = own.startsWith('arm'), leg = own.startsWith('leg');
    see(rod(p, P.neck, P.head) - 0.055 * size, 'neck');
    if (arm) for (const c of 'LR') { const up = P['upperArm' + c], thick = (guard?.sleeve[c] ?? 0.035 * size); see(p.distanceTo(up) - thick - 0.025 * size, 'upperArm' + c); if (!own.includes(c, 3)) { see(rod(p, up, P['lowerArm' + c]) - thick - 0.015 * size, 'upperArm' + c); see(rod(p, P['lowerArm' + c], P['hand' + c]) - thick, 'lowerArm' + c); } }
    for (const t of guard?.tubes ?? []) {
      if (leg && own.includes(t.name.at(-1), 3)) continue; g1.subVectors(p, P[t.name]).applyQuaternion(g2.copy(W[t.name]).invert()); const k = g1.dot(t.axis), on = clamp(k, -0.2 * t.long, 1.2 * t.long), over = k - on; g1.addScaledVector(t.axis, -k);
      const lies = 1 - Math.abs(axis.copy(t.axis).applyQuaternion(W[t.name]).y) > 0.5, wide = wideAt(lies && t.bent ? t.bent : t.wide, clamp((on / t.long + 0.2) / 1.4 * ROWS, 0, ROWS - 1e-3), (Math.atan2(g1.x, g1.z) / (2 * Math.PI) + 1) * WAYS), d = g1.length() - wide;
      see(!over ? d : d > 0 ? Math.hypot(d, over) : Math.abs(over), t.name);
    } return least;
  }
  const mine = id => (id.startsWith('hand') ? 'arm' : 'leg') + (g?.both ? 'LR' : id.at(-1));
  // A line of sight and the body: { front, rear } where it goes in first and comes out last, or { near, off } the closest it comes and how far off that is.
  function meet(id, { eye, way }, thick = 0) {
    const own = mine(id), p = V(), at = t => gap(p.copy(eye).addScaledVector(way, t), own) - thick, mid = V().subVectors(P.spine, eye).dot(way), N = 84, one = 2.2 * size / N, from = mid - 1.1 * size; let front = null, rear = null, off = Infinity, near = mid, was = 1;
    const edge = (a, b, inB) => { for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (at(m) <= 0 === inB) b = m; else a = m; } return (a + b) / 2; };
    for (let i = 0; i <= N; i++) { const t = from + i * one, d = at(t); if (d < off) { off = d; near = t; } if (d <= 0 && was > 0) front ??= i ? edge(t - one, t, true) : t; if (d > 0 && was <= 0) rear = edge(t - one, t, false); was = d; }
    if (was <= 0) rear = from + N * one; return { hit: front !== null, front, rear, near, off };
  }
  // A hand lies fully down where this much of the body is under it (metres): towards an edge less, so that it comes up gently.
  // An arm is thinner than the trunk, and would never count. 可以改
  const THICK = 0.09, thickAt = (p, id) => { const hit = {}; gap(p, mine(id), hit); return /Arm/.test(hit.on) ? 0.045 : THICK; };
  // How far behind the edge of the body a limb may go beside it, for every metre away from it. On its own side it can swing back; what has been pulled across stays in front, because the arm would have to go through the body.
  const swing = (id, { eye, way }, m) => { const x = V().subVectors(eye.clone().addScaledVector(way, m.near), P.spine).applyQuaternion(W.hips.clone().invert()).x * (id.endsWith('L') ? 1 : -1), k = smooth(x, -0.06 * size, 0.08 * size); return 2.5 * k * m.off - 1.2 * (1 - k) * Math.min(m.off, 0.12 * size); };
  // The place on the body that is seen under a line of sight: { t, p, n }, n away from the body. Null beside it.
  function skin(id, line, m = meet(id, line)) {
    if (!m.hit) return null; const at = line.eye.clone().addScaledVector(line.way, m.front), e = 0.02 * size, n = V(...['x', 'y', 'z'].map(c => { const a = at.clone(), b = at.clone(); a[c] += e; b[c] -= e; return gap(a, mine(id)) - gap(b, mine(id)); })); if (n.lengthSq() < 1e-8 || n.dot(line.way) > 0) n.copy(line.way).negate(); return { t: m.front, p: at, n: n.normalize(), way: line.way };
  }
  // The palm lies on what is there: the back of the hand looks away from it, the fingers go on in the way of the forearm. Tilted a little, so that the fingers touch and not the sleeve.
  const basis = new THREE.Matrix4(), palmTurn = {}; for (const s of 'LR') if (palms) { const [d, b, k] = palms[s]; palmTurn[s] = Q().setFromRotationMatrix(basis.makeBasis(d, b, V().crossVectors(d, b))).invert(); palmTurn[s].back = Math.sign(V().crossVectors(d, b).dot(k)); }
  // way: where the fingers point, when that is not the way of the forearm.
  function layOn(s, n, way = null, flat = false) {
    const f = way ? way.clone().normalize() : V().subVectors(P['hand' + s], P['lowerArm' + s]).normalize(), d = f.clone().addScaledVector(n, -f.dot(n)); if (d.lengthSq() < 0.01) d.set(0, 1, 0).addScaledVector(n, -n.y); d.normalize(); if (!flat) d.multiplyScalar(0.96).addScaledVector(n, -0.28).normalize(); const up = n.clone().addScaledVector(d, -n.dot(d)).normalize().multiplyScalar(palmTurn[s].back), b = V().crossVectors(up, d);
    return Q().setFromRotationMatrix(basis.makeBasis(d, b, up)).multiply(palmTurn[s]);
  }
  const wrist = (s, world) => { const id = 'hand' + s; q[id].copy(W['lowerArm' + s]).invert().multiply(world); body.paste(body.copy()); const { x, y, z } = Object.fromEntries(body.sliders(id).map(a => [a.key, a.get()])); for (const a of body.sliders(id)) a.set({ x, y, z }[a.key]); };
  // Brings a hand onto the body. on: from skin(). spot: the place of the hand that touches, seen from the wrist. much: 0 to 1, how far it has got there from where it is now. was: what this returned a moment ago, so that it looks for the elbow only nearby.
  // Thick sleeves need room. The elbow goes out and up for them, as people do it, and what is left they get towards whoever looks, so that the hand stays at the same place in the picture.
  // EASY: metres that a degree of turning is worth, so that the elbow stays low when that is nearly as good.
  const OUT = [0, -15, -30, -45, -60, -75, -90], FREE_OF = 0.004, EASY = 0.0008;
  function touchBody(id, from, on, spot, much = 1, both = false, was = null, pulled = false) {
    const s = id.at(-1), free = P[id].clone(), own = q[id].clone(), elbow = body.sliders('elbow' + s)[1], turn0 = elbow.get(); let world = W[id].clone();
    const lay = (turn, off, n) => { for (let i = 0; i < n; i++) { const keep = q[id].clone(); body.drag(id, from, on.p.clone().addScaledVector(on.n, 0.012 * size).addScaledVector(on.way, -off).sub(V().copy(spot).applyQuaternion(world))); elbow.set(turn); q[id].copy(keep); body.paste(body.copy()); wrist(s, layOn(s, on.n, on.fingers, on.flat)); world = W[id].clone(); } return sunk(s); };
    const MOST = 0.2 * size, least = turn => { if (lay(turn, 0, 3) < FREE_OF) return 0; let lo = 0, hi = MOST; for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2; if (lay(turn, m, 2) < FREE_OF) hi = m; else lo = m; } return hi; };
    // In the middle of a pull: only a little more or less room than a moment ago.
    const track = (turn, off) => { let d = lay(turn, off, 2); if (d < FREE_OF) { const less = Math.max(0, off - 0.012 * size); return less < off && lay(turn, less, 2) < FREE_OF ? less : off; } for (let i = 0; i < 3 && d >= FREE_OF && off < MOST; i++) { off = Math.min(MOST, off + Math.max(0.006 * size, d * 0.9)); d = lay(turn, off, 2); } return off; };
    // Every elbow is looked at, but while somebody pulls only one in each picture, so that it stays quick. The elbow goes to the best of them, not faster than an arm would.
    const cost = i => least(clamp(OUT[i], elbow.min, 30)) + Math.abs(OUT[i]) * EASY, best = was ?? { cost: OUT.map((_, i) => !i || !pulled ? cost(i) : 9), next: 1 };
    if (!was) { best.to = best.cost.indexOf(Math.min(...best.cost)); best.turn = OUT[best.to]; best.off = least(best.turn); }
    else { best.cost[best.next] = cost(best.next); best.next = (best.next + 1) % OUT.length; const i = best.cost.indexOf(Math.min(...best.cost)); if (best.cost[i] < best.cost[best.to] - 0.012 * size) best.to = i; best.turn += clamp(OUT[best.to] - best.turn, -3, 3); best.off = track(best.turn, best.off); }
    lay(best.turn, best.off, was ? 2 : 4); if (much < 1) { const p = P[id].clone(), r = q[id].clone(); body.drag(id, from, p.lerp(free, 1 - much)); elbow.set(turn0 + (best.turn - turn0) * much); q[id].copy(own).slerp(r, much); body.paste(body.copy()); } if (both) { body.twin(s, id); body.paste(body.copy()); } return best;
  }
  const toeWay = {}; for (const s of 'LR') toeWay[s] = V().subVectors(at['toe' + s], at['foot' + s]).setY(0).normalize();
  const deep = id => /^(hand|foot)/.test(id), look = () => lens.getWorldDirection(V()).transformDirection(inv.copy(group.matrixWorld).invert());

  // Things are pulled in a plane that stands upright, so that up in the picture is up in the world, also when one looks down a little. From high above it lies flat, and in between it leans. Returns its normal.
  const plane = () => { const l = look(), flat = V(l.x, 0, l.z), down = Math.asin(clamp(-l.y, -1, 1)), side = Math.sign(down) || 1; if (flat.lengthSq() < 1e-6) return l; const a = smooth(Math.abs(down), 32 * D, 66 * D) * Math.PI / 2 * side; return flat.normalize().multiplyScalar(Math.cos(a)).setY(-Math.sin(a)); };

  // The toes stay flat when the heel is up and they are on the floor.
  function toes() { for (const s of 'LR') { const a = Math.asin(clamp(-V(0, 0, 1).applyQuaternion(W['foot' + s]).y, -1, 1)); q['toe' + s].setFromAxisAngle(X, P['toe' + s].y < at['toe' + s].y + 0.03 * size && a > 0 ? -Math.min(a, 55 * D) : 0); } body.paste(body.copy()); }
  // Pulled sideways, forwards or back further than the legs reach, the feet slide along on the floor, so nobody hangs in the air. Returns the pose it starts from, moved.
  function along(from, to) {
    body.paste(from); const feet = ['L', 'R'].filter(s => P['foot' + s].y < at['foot' + s].y + 0.06 * size).map(s => ({ foot: P['foot' + s].clone(), root: P['upperLeg' + s].clone().sub(body.hip) })); if (!feet.length) return from; const y = Math.min(to.y, at.hips.y), by = V();
    for (let i = 0; i < 4; i++) for (const { foot, root } of feet) { const v = V().subVectors(foot, root).add(by).sub(to).setY(0), up = foot.y - y - root.y, h = Math.sqrt(Math.max(0, (long.leg * 0.995) ** 2 - up * up)), d = v.length(); if (d > h) by.addScaledVector(v, -(d - h) / d); }
    return by.lengthSq() < 1e-8 ? from : { ...from, hip: from.hip.clone().add(by) };
  }
  // Hips pulled higher than the legs are long: up on the toes, and only with a good pull off the floor.
  function hips(from, to) {
    from = along(from, to); const over = to.y - at.hips.y; if (over <= 0) { body.drag('hips', from, to); toes(); return; }
    const k = at.footL.clone().sub(at.toeL), rise = a => k.y * Math.cos(a) - k.z * Math.sin(a) - k.y, most = 52 * D; let a = 0; for (let i = 0, s = most / 2; i < 12; i++, s /= 2) if (rise(a + s) < over) a += s;
    const off = Math.max(0, over - rise(most) - 0.07 * size), ahead = k.z * Math.cos(a) + k.y * Math.sin(a) - k.z, up = rise(a) + off, feet = ['L', 'R'].filter(s => from.hip && P['foot' + s].y < at['foot' + s].y + 0.3 * size); body.drag('hips', from, to.clone().setY(at.hips.y));
    const spot = Object.fromEntries(feet.map(s => [s, P['foot' + s].clone()])); body.hip.y += up; body.hip.z += ahead; body.paste(body.copy());
    for (const s of feet) { const was = body.copy(); body.drag('foot' + s, body.copy(), spot[s].add(V(0, up, ahead)), true); const now = body.copy(); for (const n in was.q) if (n.endsWith(s === 'L' ? 'R' : 'L')) now.q[n] = was.q[n]; body.paste(now); }
    for (const s of feet) body.sliders('foot' + s)[1].set(a / D); body.hip.y = at.hips.y + up; body.paste(body.copy()); if (!off) toes();
  }

  // A pulled elbow or knee. The hand or foot stays where it is as long as the lower arm reaches it, and trails behind when it does not.
  function joint(id, from, to, both) {
    const arm = id.startsWith('elbow'), s = id.at(-1), j = s === 'L' ? 1 : -1, end = (arm ? 'hand' : 'foot') + s, a = (arm ? 'upperArm' : 'upperLeg') + s, b = (arm ? 'lowerArm' : 'lowerLeg') + s; body.paste(from); const was = P[end].clone(), low = P[b].distanceTo(was);
    body.drag(id, from, to); const mid = P[b].clone(), next = was.sub(mid).setLength(low).add(mid); body.drag(end, from, next); const line = V().subVectors(P[end], P[a]).normalize(), flat = p => { const v = V().subVectors(p, P[a]); return v.addScaledVector(line, -v.dot(line)); }, u = flat(P[b]), v = flat(mid);
    if (u.length() > 0.01 && v.length() > 0.01) { const by = Math.atan2(V().crossVectors(u, v).dot(line), u.dot(v)), turn = body.sliders(id)[1]; turn.set(clamp(turn.get() - by / D * j, turn.min, turn.max)); } if (both) { body.twin(s, id); body.paste(body.copy()); } if (!arm) toes();
  }

  const remember = (id, on, lies, was) => { (lying[id] ??= []).unshift({ on, lies, was: was.clone(), now: q[id].clone() }); lying[id].length = Math.min(lying[id].length, 30); };
  // Whether an arm gets to a place on the body, the trunk leaning after it.
  const reaches = (id, on) => { const was = body.copy(), to = on.p.clone().addScaledVector(on.n, 0.05 * size); body.drag(id, was, to); const miss = P[id].distanceTo(to); body.paste(was); return miss < 0.05 * size; };
  // The spot of a hand or foot that is meant when somebody looks at it, seen from its joint.
  const heart = id => mover.tipOf(id).lerp(P[id], 0.5).sub(P[id]).applyQuaternion(W[id].clone().invert()), round = {};

  const mover = {
    inClothes, sunk, skin, gap, meet, layOn, wrist, palms: !!palms, long: s => fingers?.[s] ?? 0.17 * size, touch: touchBody, seek: spots, size, chosen, sight, screen, get held() { return g?.id ?? null; },
    // Takes hold of a part. x, y: the pointer. bone: the piece that was pressed (hand or lowerArm, foot or lowerLeg); the pressed spot of it stays under the pointer while the limb turns.
    grab(id, x, y, bone = id) {
      const laid = mover.lies(id), p = body.point(id), s = screen(p), line = sight(s.x, s.y), t = V().subVectors(p, line.eye).dot(line.way); g = { id, from: body.copy(), gx: s.x - x, gy: s.y - y, x1: x, y1: y, lx: x, ly: y, start: p, t, off: 0, over: null, far: 0, last: null, lies: null, rear: false, bone: deep(id) ? bone : null };
      if (g.bone) { const mid = bone === id ? mover.tipOf(id).lerp(P[id], 0.5) : P[id].clone().lerp(P[bone], 0.5), l = sight(x, y), at = l.eye.clone().addScaledVector(l.way, V().subVectors(mid, l.eye).dot(l.way)), off = at.sub(mid); if (off.length() > 0.07 * size) off.setLength(0.07 * size); g.spot = mid.add(off).sub(P[bone]).applyQuaternion(W[bone].clone().invert()); const n = screen(V().copy(g.spot).applyQuaternion(W[bone]).add(P[bone])); g.ex = n.x - x; g.ey = n.y - y; const m = meet(id, sight(n.x, n.y)); g.rear = m.hit && !laid && t > m.front + 0.1 * size; }
      if (laid) { Object.assign(g, { far: 1, last: laid.on, lies: laid.lies }); if (g.from.q) g.from.q[id] = laid.was.clone(); }
    },
    // While somebody else moves the rest of the body: what the pull starts from now.
    set base(pose) { if (g) g.from = pose; }, get g() { return g; },
    // Brings it under the pointer.
    // How deep it goes only changes while the pointer moves, and never faster than NEARER times as fast: so a slow pull is a slow movement, and nothing moves while a finger rests.
    pull(x, y, dt, { both = false } = {}) {
      g.both = both; const l = plane(), put = t => { const line = sight(x + g.gx, y + g.gy), to = line.eye.clone().addScaledVector(line.way, t ?? V().subVectors(g.start, line.eye).dot(l) / line.way.dot(l)); if (g.id === 'hips') hips(g.from, to); else if (/^(elbow|knee)/.test(g.id)) joint(g.id, g.from, to, both); else { body.drag(g.id, g.from, to, both); if (g.id.startsWith('foot')) toes(); } return to; };
      if (!deep(g.id)) return put();
      const arm = g.id.startsWith('hand'), s = g.id.at(-1), { long } = limb(g.id), hand = arm && g.bone === g.id && palms, line = sight(x + g.gx, y + g.gy), spot = hand ? sight(x + g.ex, y + g.ey) : line, plain = V().subVectors(g.start, line.eye).dot(l) / line.way.dot(l);
      const metre = innerHeight / 2 / Math.tan(lens.fov * Math.PI / 360) / V().subVectors(g.start, line.eye).dot(look()), moved = Math.hypot(x - g.lx, y - g.ly) / metre, most = moved * NEARER; g.lx = x; g.ly = y; if (g.eye) g.t -= V().subVectors(line.eye, g.eye).dot(line.way); g.eye = line.eye.clone();      // the picture may move back meanwhile, to make room: the hand doesn't come along
      g.far = Math.max(g.far, Math.hypot(x - g.x1, y - g.y1) / metre / long); const k = smooth(g.far, 0.03, 0.22);
      // Over the body it is in front of it, unless it was behind it from the start: only 前後 takes it through to the other side.
      body.paste(g.from); const m = meet(g.id, spot, (arm ? 0.03 : 0.055) * size); if (!m.hit && m.off > 0.1 * size) g.rear = false;
      let room = m.hit ? 0 : swing(g.id, spot, m), limit = g.rear ? Infinity : m.hit ? m.front : m.near + room, least = !g.rear ? -Infinity : m.hit ? m.rear : m.near - 2.5 * m.off;
      // Too far from it: a hand goes there only when the pointer is well over it and the arm reaches it. Otherwise it stays as near or far as it is, beside or behind.
      const seen = V().copy(line.eye).addScaledVector(line.way, limit); if (!g.rear && g.t - limit > (g.up ? 0.02 : FAR * size)) g.up = arm && m.hit && -m.off > (g.up ? 0.03 : 0.06) * size && limb(g.id).root.distanceTo(seen) < long * 1.02; else if (!g.up || g.t - limit <= 0.02) g.up = false;
      const under = !g.rear && !g.up && g.t - limit > FAR * size; if (under) limit = Infinity; g.over ??= [Math.max(0, g.t - limit), Math.max(0, least - g.t)]; limit += g.over[0] * (1 - k); least -= g.over[1] * (1 - k);
      let want = plain; if (under) want = g.t; else if (hand && m.hit && !g.rear) want = Math.min(plain, limit) + (limit - Math.min(plain, limit)) * k; else { const list = spots(g.id, line, { limit, least, ...arm ? { plain, loose: mover.loose * size } : {} }); if (list.length) { const mine = list.reduce((a, b) => Math.abs(b.t - g.t) < Math.abs(a.t - g.t) ? b : a), best = list[0], hard = chosen.has(g.id) && g.far < 0.4 ? CHOSEN : SWITCH, to = best.much - mine.much > hard ? best : mine; if (g.far > 0.4) chosen.delete(g.id); want = plain + (to.t - plain) * k; } }
      { const next = g.t + clamp(want - g.t, -most, most), pace = Math.max(most, ROUND * dt); g.t = next + clamp(clamp(next, least, Math.max(least, limit)) - next, -pace, pace); }
      // Still in the clothes with the forearm: a little nearer to whoever looks, or further away when it is behind the body.
      let to = put(g.t + g.off); const stuck = t => arm && P[g.id].distanceTo(t) > 0.05 * size && P['upperArm' + s].distanceTo(t) < long * 0.96; if (arm && guard) { const ahead = V(0, 0, 1).applyQuaternion(W.chest).dot(line.way), bad = ahead < 0.3 && stuck(to), deep = bad ? 0.1 * size : sunk(s), way = bad ? Math.sign(ahead) || -1 : g.rear ? 1 : -1, pace = most + (bad ? 0.03 : 0.004) * size; if (deep > 0.004) g.off += way * Math.min(deep * 0.9, pace); else if (g.off) { const less = Math.sign(g.off) * Math.max(0, Math.abs(g.off) - pace); const t = put(g.t + less); if (sunk(s) < 0.004 && (ahead >= 0.3 || !stuck(t))) g.off = less; } g.off = clamp(g.off, -0.2 * size, 0.2 * size); to = put(g.t + g.off); }
      // The hand turns with the forearm, so the pressed spot has slipped: twice put right, never further than the spot is from the joint.
      for (let i = 0; i < 2 && g.bone; i++) { const n = screen(V().copy(g.spot).applyQuaternion(W[g.bone]).add(P[g.bone])), c = screen(P[g.id]), far = Math.hypot(n.x - c.x, n.y - c.y) * 1.2 + 8; g.gx += (x + g.ex - n.x) * 0.8; g.gy += (y + g.ey - n.y) * 0.8; const d = Math.hypot(g.gx, g.gy); if (d > far) { g.gx *= far / d; g.gy *= far / d; } to = put(g.t + g.off); }
      // Close to the body the hand lies down on it, the more the further it is over it, as long as the arm gets there.
      let much = 0; g.onArm = false; if (hand && m.hit && !g.rear && !under) { const seen = meet(g.id, spot), on = skin(g.id, spot, seen); if (on) { g.last = on; const thick = thickAt(on.p, g.id); g.onArm = thick < THICK && k === 1 && seen.rear - seen.front > thick * size && g.t - limit < 0.02 * size && limit - g.t < 0.2 * size && limb(g.id).root.distanceTo(on.p) < long; much = k * smooth(seen.rear - seen.front, 0, thick * size) * (1 - smooth(limit - g.t, 0.03 * size, 0.13 * size)) * (1 - smooth(g.t - limit, 0.01 * size, 0.08 * size)) * (1 - smooth(limb(g.id).root.distanceTo(to) - long, 0, 0.08 * size)); } }
      { const was = g.much ?? much, soft = dt * 5; much = clamp(much, was - soft, was + soft); g.much = much; if (much > 0.01 && !g.last) much = 0; }      // it lies down and gets up little by little
      if (much > 0.01) g.lies = touchBody(g.id, g.from, g.last, g.spot, much, both, g.lies, true); else g.lies = null; g.sure = much > 0.9;
    },
    drop() { if (g?.id === 'hips') { const l = body.low(); if (l > 0.001 && l < 0.09 * size) body.ground(); }      // a jump is a jump, but nobody stands a few centimetres over the floor
      // Let go over the other arm, the hand goes onto it, though a resting finger never moved it that deep: it is too thin to come near to by chance.
      if (g && (g.sure && g.lies || g.onArm)) { for (let i = 0; i < 24; i++) g.lies = touchBody(g.id, g.from, g.last, g.spot, 1, g.both, g.lies, true);      // let go in the middle of it: the elbow still gets where it was going
        for (const s of g.both ? 'LR' : g.id.at(-1)) remember('hand' + s, g.last, g.lies, g.from.q['hand' + s]); } g = null; },
    // Lets go without keeping anything.
    quit() { g = null; },
    // Whether a hand still lies on the body as it was laid there: { on, lies, was }, was = how it was turned before.
    lies: id => lying[id]?.find(a => 1 - Math.abs(a.now.dot(q[id])) < 1e-5) ?? null,
    // The places a hand or foot may be at without moving in the picture, the nearest to you first, and which one it is in now. One of them is on the body itself, for a hand that is seen over it: { on }.
    spots(id) {
      if (!deep(id)) return { list: [], now: -1 }; const p = body.point(id), s = screen(p), line = sight(s.x, s.y), t = V().subVectors(p, line.eye).dot(line.way), spot = heart(id), at = screen(V().copy(spot).applyQuaternion(W[id]).add(p)); let list = spots(id, line);
      if (id.startsWith('hand') && palms) { const on = skin(id, sight(at.x, at.y)); if (on && (mover.lies(id) || reaches(id, on))) { const t1 = mover.lies(id) ? t : on.t - 0.05 * size; list = list.filter(a => Math.abs(a.t - t1) > 0.13 * size); list.push({ t: t1, on }); } }
      list.sort((a, b) => a.t - b.t); let now = -1, least = 0.09 * size; list.forEach((a, i) => { const d = Math.abs(a.t - t); if (d < least) { least = d; now = i; } }); return { list, now, spot, at };
    },
    // On to the next of them. The hand stays at the same spot of the picture, however often you go round. Says where it is now, or false.
    swap(id, both = false) {
      let r = round[id]; if (!r || r.after.distanceTo(P[id]) > 1e-4 || r.eye.distanceTo(lens.position) > 1e-3) { r = round[id] = mover.spots(id); r.own = (mover.lies(id)?.was ?? q[id]).clone(); r.eye = lens.position.clone(); } if (r.list.length < 2 && r.now === 0 || !r.list.length) { delete round[id]; return false; }
      r.now = (r.now + 1) % r.list.length; const next = r.list[r.now], from = body.copy(), s = id.at(-1); from.q[id] = r.own.clone(); if (both) from.q[(id.startsWith('hand') ? 'hand' : 'foot') + (s === 'L' ? 'R' : 'L')] = r.own.clone();
      if (next.on) { const lies = touchBody(id, from, next.on, r.spot, 1, both); for (const c of both ? 'LR' : s) remember('hand' + c, next.on, lies, r.own); }
      else { let x = r.at.x, y = r.at.y, t = next.t; const arm = id.startsWith('hand'), put = () => { const l = sight(x, y); body.drag(id, from, l.eye.clone().addScaledVector(l.way, t), both); if (arm) { body.sliders('elbow' + s)[1].set(0, both); } };
        const c = screen(P[id]); x = c.x; y = c.y; put(); const chest = sight(x, y), way = Math.sign(t - V().subVectors(P.spine, chest.eye).dot(chest.way)) || -1;
        for (let i = 0; i < 5; i++) { const n = screen(V().copy(r.spot).applyQuaternion(W[id]).add(P[id])), d = arm && guard ? sunk(s) : 0; if (Math.hypot(n.x - r.at.x, n.y - r.at.y) < 1 && d < 0.004) break; x += r.at.x - n.x; y += r.at.y - n.y; if (d > 0.004) t += way * Math.max(0.008, d * 0.9); put(); } }
      r.after = P[id].clone(); chosen.add(id); return next.on ? '貼著身體' : r.list.length > 2 ? ['前面', '中間', '後面'][Math.round(r.now / (r.list.length - 1) * 2)] : ['前面', '後面'][Math.min(1, r.now)];
    },
    // Nearer to you or further away, by metres.
    push(id, from, metres, both = false) { body.paste(from); const p = body.point(id), s = screen(p), line = sight(s.x, s.y); body.drag(id, from, p.addScaledVector(line.way, metres), both); chosen.add(id); },
    // Turns a hand or foot about the forearm or shin, in degrees from where it was.
    twist(id, was, by, both = false) { const s = body.sliders(id)[0]; s.set(clamp(was + by, s.min, s.max), both); if (id.startsWith('foot')) toes(); },
    turned: id => body.sliders(id)[0].get(),
    tipOf(id) { const s = id.at(-1); return id.startsWith('hand') ? (palms ? palms[s][0].clone() : V(0, -1, 0)).multiplyScalar(0.17 * size).applyQuaternion(W[id]).add(P[id]) : P['toe' + s].clone().add(toeWay[s].clone().multiplyScalar(0.055 * size).applyQuaternion(W[id])); },
    toeWay,
    // Points the fingers, or the toes, at a place under the pointer: on a ball round the wrist, on the side it was on.
    aim(id, from, x, y, both = false) {
      body.paste(from); const c = P[id], tip = mover.tipOf(id), r = tip.distanceTo(c), { eye, way } = sight(x, y), m = V().subVectors(c, eye).dot(way), foot = eye.clone().addScaledVector(way, m), d = foot.distanceTo(c), side = Math.sign(V().subVectors(tip, eye).dot(way) - V().subVectors(c, eye).dot(way)) || -1;
      const to = d >= r ? foot.sub(c) : foot.addScaledVector(way, side * Math.sqrt(r * r - d * d)).sub(c), world = Q().setFromUnitVectors(V().subVectors(tip, c).normalize(), to.normalize()).multiply(W[id]); q[id].copy(W[(id.startsWith('hand') ? 'lowerArm' : 'lowerLeg') + id.at(-1)]).invert().multiply(world); body.paste(body.copy());
      for (const s of body.sliders(id)) s.set(s.get(), false); if (both) body.twin(id.at(-1), id); if (id.startsWith('foot')) toes(); body.paste(body.copy());
    },
    toes, hips, loose: LOOSE,
    // An arm as somebody would describe it: a hand beside a joint (the same as k.hand in presets.js).
    arm(c, joint, [x, y, z], { elbow = 0, ...a } = {}) { const j = c === 'L' ? 1 : -1, n = joint in P ? joint : joint + c, set = (id, a) => { for (const s of body.sliders(id)) if (a[s.key]) s.set(a[s.key]); }; body.drag('hand' + c, body.copy(), V(x * j, y, z).multiplyScalar(size).applyQuaternion(W[n]).add(P[n])); if (elbow) set('elbow' + c, { turn: elbow }); set('hand' + c, a); },
    // A ready pose of the whole body, but for the joints named in keep.
    lay(id, keep = [], yaw = 0) { const p = solve(other, POSES.find(a => a.id === id)), was = body.pose; for (const n of keep) p.q[n] = was.q[n]; if (yaw) p.q.hips = Q().setFromAxisAngle(V(0, 1, 0), yaw).multiply(Q().fromArray(p.q.hips)).toArray(); body.pose = p; body.ground(); toes(); },
  };
  return mover;
}
