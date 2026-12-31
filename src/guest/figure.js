// 讓上傳的模型用屋子裏的方式走路和坐下。
// Puts somebody else's model into the house. A hidden skeleton with Wander's bone names moves with createMotion
// (src/people/motion.js), and every frame its turns are passed on to the bones of the model, whatever pose those were made in.
// Models that are not a person (animals, robots, objects) follow you as a whole and play their own animations if they have any.
import * as THREE from 'three';
import { FLOOR_Y } from '../layout.js';
import { createMotion } from '../people/motion.js';
import { createGuard } from '../people/guard.js';
import { groundOf } from '../people/ground.js';
import { createFit, resized } from '../people/resting.js';
import { resizedBed } from '../people/lying/bed.js';
import { createLying } from '../people/lying/lying.js';
import { createDressed } from '../people/lying/dressed.js';
import { momentOf } from '../people/lying/still.js';
import { glide } from '../maths.js';
import { materialsOf, dispose } from './load.js';
import { createLap, createPace } from './lap.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }, SIDES = ['L', 'R'];
for (const s of SIDES) Object.assign(PARENT, { ['shoulder' + s]: 'chest', ['upperArm' + s]: 'shoulder' + s, ['lowerArm' + s]: 'upperArm' + s, ['hand' + s]: 'lowerArm' + s, ['upperLeg' + s]: 'hips', ['lowerLeg' + s]: 'upperLeg' + s, ['foot' + s]: 'lowerLeg' + s, ['toe' + s]: 'foot' + s });
const LEG = 0.815;                                                    // Wander's leg. Steps, seats and stairs are tuned to it, so everyone is moved at his size and drawn at their own.
const HANG = { upperArm: V(0.23, -0.97, -0.03), lowerArm: V(-0.02, -0.99, 0.09) };   // how his arms hang, on the left

export const TALL = { min: 0.4, max: 2.2 };                           // metres
export const heightFor = natural => { for (const k of [1, 0.01]) if (natural * k >= 0.3 && natural * k <= 3) return Math.min(TALL.max, Math.max(TALL.min, natural * k)); return 1.6; };

// Every corner of the model as it stands, thinned out when there are very many.
function corners(scene) {
  const out = [], p = V(); scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; const n = o.geometry.attributes.position.count, step = Math.ceil(n / 20000); for (let i = 0; i < n; i += step) { o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); if (Number.isFinite(p.x + p.y + p.z)) out.push(p.clone()); } });
  return out;
}
// Turns the model upright and to the front (+z).
function straighten(holder, bones) {
  const at = n => bones[n].getWorldPosition(V()); holder.updateMatrixWorld(true);
  const up = at('head').sub(at('footL').add(at('footR')).multiplyScalar(0.5)).normalize(), left = at('upperLegL').sub(at('upperLegR')); left.addScaledVector(up, -left.dot(up)).normalize();
  if (up.y > 0.97) up.set(0, 1, 0), left.setY(0).normalize();          // it already stands: only turn it round
  const turn = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, V().crossVectors(left, up))).invert(); holder.quaternion.copy(turn); holder.updateMatrixWorld(true);
}

// Closing the eyes: a VRM says how, other models often have a shape for it.
function lids({ scene, vrm }) {
  if (vrm?.expressionManager) return v => vrm.expressionManager.setValue('blink', v);
  const hits = []; scene.traverse(o => { for (const [k, i] of Object.entries(o.morphTargetDictionary ?? {})) if (/^(.*\.)?(vrc\.)?(eyes?_?)?(blink|closed?)(_?(l|r|left|right|both))?$|^まばたき$/i.test(k)) hits.push([o, i, k]); });
  const both = hits.filter(h => !/(_?)(l|r|left|right)$/i.test(h[2])), use = both.length ? both.slice(0, 1).flatMap(b => hits.filter(h => h[2] === b[2])) : hits;
  return v => { for (const [o, i] of use) o.morphTargetInfluences[i] = v; };
}

// The light of the house on a model. As with Wander, colours skip the house's film look, which would bleach them, and
// never get brighter than drawn or darker than you can see. sum: the lamps that reach you, from main.js.
function lighting(scene) {
  const parts = [], own = new THREE.Color(1, 0.96, 0.92), want = new THREE.Color(), light = new THREE.Color(1, 1, 1); let lit = false;
  for (const m of materialsOf(scene)) { m.toneMapped = false; m.fog = false; const flat = m.isMeshBasicMaterial; for (const c of [m.color, m.shadeColorFactor]) if (c?.isColor) parts.push([c, c.clone(), flat]); }
  return (dt, { sum }) => {
    const grey = Math.max(0.02, sum.r * 0.3 + sum.g * 0.59 + sum.b * 0.11); want.copy(sum).multiplyScalar(1 / grey).lerp(own, 0.55).multiplyScalar(Math.min(1, 0.36 + 0.6 * grey));
    light.lerp(want, lit ? 1 - Math.exp(-dt * 4) : 1); lit = true;
    // Lit materials already get the lamps from the scene (about 1.25 times sum), so that part is taken out again.
    for (const [c, first, flat] of parts) c.setRGB(...['r', 'g', 'b'].map(k => first[k] * (flat ? light[k] : light[k] / Math.max(0.02, sum[k] * 1.25))));
  };
}

// The parts everyone shares: light, detail, blinking, going away.
function shared(model, group) {
  const shut = lids(model), shine = lighting(model.scene); let next = 2.5, blink = 0;
  return {
    group, shine, person: !!model.bones, dispose: () => { group.removeFromParent(); dispose(model.scene); },
    blink(dt, asleep) { if ((next -= dt) < 0) { blink = 0.16; next = 2.2 + Math.random() * 3.6; } blink -= dt; shut(asleep ? 1 : blink > 0 ? Math.sin(Math.PI * Math.min(1, blink / 0.16)) : 0); },
    ink(on) { for (const m of materialsOf(model.scene)) if (m.isOutline) m.visible = on; },
  };
}

export function createFigure(model, world, { height, turn = 0, calm = 1 } = {}) {
  return model.bones ? person(model, world, height, calm) : thing(model, height, turn);
}

// Their arms keep out of their own body and clothes: the model is looked at once, in the pose the hidden skeleton rests in (src/people/guard.js).
function guardOf(scene, body, rig, at, owner, pass) {
  pass(); body.updateMatrixWorld(true); const names = Object.keys(rig), into = body.matrixWorld.clone().invert(), pos = [], idx = [], p = V(); for (const n of names) rig[n].name = n;
  const home = new Map(), of = b => { if (!home.has(b)) { let o = b; while (o && !owner.has(o)) o = o.parent; home.set(b, o ? names.indexOf(owner.get(o)) : -1); } return home.get(b); };
  scene.traverse(o => { if (!o.isSkinnedMesh || !o.visible || !o.geometry.attributes.skinIndex) return; const { position, skinIndex: j, skinWeight: w } = o.geometry.attributes, step = Math.ceil(position.count / 20000);
    for (let i = 0; i < position.count; i += step) { let b = 0; for (let c = 1; c < 4; c++) if (w.getComponent(i, c) > w.getComponent(i, b)) b = c; const n = of(o.skeleton.bones[j.getComponent(i, b)]); if (n < 0) continue; o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld).applyMatrix4(into); if (Number.isFinite(p.x + p.y + p.z)) { pos.push(p.x, p.y, p.z); idx.push(n, 0, 0, 0); } } });
  const g = new THREE.BufferGeometry(), guard = createGuard({ group: body, bones: rig, at }); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(idx.map((_, i) => i % 4 ? 0 : 1), 4)); g.setIndex(pos.length ? [...Array(pos.length / 3).keys()] : []);
  guard.measure([{ isSkinnedMesh: true, name: '', geometry: g, material: {}, skeleton: { bones: names.map(n => rig[n]) } }]); return guard;
}

// What is drawn of them, standing as the hidden skeleton rests, for lying down (src/people/lying/contact.js). Hair and skirts with bones of their own are loose and left out.
function skinsOfGuest(scene, body, owner) {
  body.updateMatrixWorld(true); const into = body.matrixWorld.clone().invert(), out = [], p = V(), a = V(), b = V();
  scene.traverse(o => {
    if (!o.isSkinnedMesh || !o.visible || !o.geometry.attributes.skinIndex) return; const { position, skinIndex: j, skinWeight: w } = o.geometry.attributes, pos = new Float32Array(position.count * 3), nor = new Float32Array(position.count * 3), idx = o.geometry.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i), who = new Array(position.count).fill(null);
    for (let i = 0; i < position.count; i++) { let c = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, c)) c = k; who[i] = owner.get(o.skeleton.bones[j.getComponent(i, c)]) ?? null; o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld).applyMatrix4(into).toArray(pos, i * 3); }
    for (let i = 0; i + 2 < idx.length; i += 3) { const x = idx[i] * 3, y = idx[i + 1] * 3, z = idx[i + 2] * 3; p.fromArray(pos, x); a.fromArray(pos, y).sub(p); b.fromArray(pos, z).sub(p); a.cross(b); for (const k of [x, y, z]) { nor[k] += a.x; nor[k + 1] += a.y; nor[k + 2] += a.z; } }
    if (pos.every(Number.isFinite)) out.push({ name: 'body', pos, nor, idx, who });
  }); return out;
}

function person(model, world, height, calm) {
  const { scene, vrm, bones: its } = model, group = new THREE.Group(), body = new THREE.Group(), holder = new THREE.Group();   // group: the size. body: where you are. holder: upright, facing front.
  holder.add(scene); straighten(holder, its); body.add(holder); group.add(body);
  const spot = n => its[n]?.getWorldPosition(V()), points = corners(holder), head = spot('head'), hips = spot('hips'), tall = head.y - Math.min(spot('footL').y, spot('footR').y), ankle = Math.min(spot('footL').y, spot('footR').y);
  // The floor is under the soles, not under a tail or a long coat; the top is the head, not a wing.
  const near = (a, r) => points.filter(p => Math.hypot(p.x - a.x, p.z - a.z) < r * tall), low = near(spot('footL'), 0.16).concat(near(spot('footR'), 0.16)).filter(p => p.y > ankle - 0.14 * tall).reduce((y, p) => Math.min(y, p.y), ankle), top = near(head, 0.12).filter(p => p.y < head.y + 0.4 * tall).reduce((y, p) => Math.max(y, p.y), head.y);
  const natural = top - low, leg = SIDES.reduce((n, s) => n + spot('upperLeg' + s).distanceTo(spot('lowerLeg' + s)) + spot('lowerLeg' + s).distanceTo(spot('foot' + s)), 0) / 2;
  holder.scale.setScalar(LEG / leg); holder.position.set(-(spot('upperLegL').x + spot('upperLegR').x) / 2, -low, -(spot('upperLegL').z + spot('upperLegR').z) / 2).multiplyScalar(LEG / leg); group.updateMatrixWorld(true);

  // The hidden skeleton: joints where the model has them, arms hanging down.
  const at = {}, lerp = (a, b, k) => a.clone().lerp(b, k); for (const n in its) at[n] = spot(n);
  at.chest ??= lerp(at.hips, at.head, 0.55); at.spine ??= lerp(at.hips, at.chest, 0.4); at.neck ??= lerp(at.chest, at.head, 0.75);
  const lean = {};                                                    // how far each of the model's bones is from the hidden one at rest
  for (const [s, j] of [['L', 1], ['R', -1]]) {
    const up = at['upperArm' + s], a = at['lowerArm' + s].clone().sub(up), b = (at['hand' + s] ?? at['lowerArm' + s].clone().addScaledVector(a, 0.95)).clone().sub(at['lowerArm' + s]), hang = n => HANG[n].clone().setX(HANG[n].x * j).normalize();
    lean['upperArm' + s] = Q().setFromUnitVectors(a.clone().normalize(), hang('upperArm')); lean['lowerArm' + s] = lean['hand' + s] = Q().setFromUnitVectors(b.clone().normalize(), hang('lowerArm'));
    at['shoulder' + s] ??= lerp(at.chest, up, 0.4).setY(up.y); at['lowerArm' + s] = up.clone().addScaledVector(hang('upperArm'), a.length()); at['hand' + s] = at['lowerArm' + s].clone().addScaledVector(hang('lowerArm'), b.length());
    const foot = at['foot' + s], toe = at['toe' + s]; if (!toe || toe.z - foot.z < 0.05) at['toe' + s] = V(foot.x, Math.min(0.025, foot.y), foot.z + 0.12);
  }
  const rig = {}; for (const n in PARENT) { const o = rig[n] = new THREE.Bone(), p = PARENT[n]; o.position.copy(at[n]).sub(p ? at[p] : V()); if (p) rig[p].add(o); }

  // Each bone of the model: which hidden bone it follows, and how it hangs from the one before it.
  const facing = o => o.getWorldQuaternion(Q()), owner = new Map(Object.entries(its).map(([n, o]) => [o, n])), links = [], depth = o => { let d = 0; for (let p = o; p; p = p.parent) d++; return d; };
  for (const [n, o] of Object.entries(its).sort((a, b) => depth(a[1]) - depth(b[1]))) {
    let p = o.parent; while (p && !owner.has(p)) p = p.parent; const rest = facing(o.parent);
    links.push({ n, o, before: p ? owner.get(p) : null, gap: p ? facing(p).invert().multiply(rest) : rest, own: (lean[n]?.clone() ?? Q()).multiply(facing(o)) });
  }
  const hipsIn = its.hips.parent.matrixWorld.clone().invert(), turned = {}, now = {}; for (const n in PARENT) turned[n] = Q(); for (const l of links) now[l.n] = Q();
  const pass = () => {
    for (const n in PARENT) { const p = PARENT[n]; if (p) turned[n].multiplyQuaternions(turned[p], rig[n].quaternion); else turned[n].copy(rig[n].quaternion); }
    for (const { n, o, before, gap, own } of links) { now[n].multiplyQuaternions(turned[n], own); o.quaternion.copy(before ? now[before] : gap.clone().identity()).multiply(gap).invert().multiply(now[n]); }
    its.hips.position.copy(rig.hips.position).applyMatrix4(hipsIn);
  };

  const real = groundOf(world); let k = 1;                            // k: how much bigger or smaller than Wander they are
  const ground = (x, z, y) => real(x * k, z * k, y * k) / k; ground.wall = (x, z, y) => real.wall(x * k, z * k, y * k); ground.soft = (x, z, y) => real.soft(x * k, z * k, y * k) / k;
  const scaled = t => t && { ...t, y: t.y / k, mid: t.mid / k, deep: t.deep / k, next: by => scaled(t.next(by)) }; ground.tread = (x, z, y) => scaled(real.tread(x * k, z * k, y * k));
  ground.near = (x, z, y) => real.near(x * k, z * k, y * k).map(b => k === 1 ? b : { x0: b.x0 / k, x1: b.x1 / k, y0: b.y0 / k, y1: b.y1 / k, z0: b.z0 / k, z1: b.z1 / k });
  // What is drawn under a seat, seen from their size. The same list for the same seat, so that it is worked out once.
  let seen = new Map(), seenAt = 0; ground.under = s => { if (seenAt !== k) { seen = new Map(); seenAt = k; } const there = { ...s, x: s.x * k, z: s.z * k, y: s.y * k, h: s.h * k }, all = real.under(there); if (!seen.has(all)) { if (seen.size > 40) seen.clear(); seen.set(all, resized(all, there, k)); } return seen.get(all); };
  const beds = new Map(); ground.bed = s => { const all = real.bed({ ...s, x: s.x * k, z: s.z * k, y: s.y * k, h: s.h * k }), had = beds.get(all); if (!all) return null; if (had?.k === k) return had; if (beds.size > 40) beds.clear(); const own = resizedBed(all, k); beds.set(all, own); return own; };
  const lap = createLap({ scene, vrm, its, at, rig, body, owner }), pace = createPace(vrm), spread = Math.min(0.2, Math.max(0.06, at.upperLegL.x + 0.01));
  // 可以改：穿裙子的模型坐下時，兩腳分開多少（seatOut）和膝蓋靠得多近（kneeOut，越小越近）。
  const neat = { seatOut: Math.min(0.1, 0.75 * spread), kneeOut: -0.14, lapOut: 1.15 * spread, lapAhead: 0.2, casual: false };
  const motion = createMotion({ group: body, bones: rig, at }, ground, { spread, ...(lap.skirt && neat) });
  motion.guard = guardOf(scene, body, rig, at, owner, pass); motion.manner.below = motion.guard.below;
  // Lying: a real person's pose, let down by weight, and the bed gives way (src/people/lying/). Read once, now that they stand as the skeleton rests.
  const skins = skinsOfGuest(scene, body, owner), laid = createDressed({ group, bones: rig, at, tips: {} }, { moment: () => momentOf(group, () => { motion.lie.strike(); pass(); }), swings: () => [], hair: false }); motion.lie = createLying(motion, { skins: () => skins }); motion.laid = laid;
  // Their head, which may be much bigger than Wander's: how high it is over its joint, and how far it reaches behind it, hair and all, but not a ponytail.
  const crown = Math.max(0.05 * tall, top - head.y), behind = near(head, 0.2).filter(p => p.y > head.y + 0.3 * crown && p.y < head.y + 0.7 * crown && Math.abs(p.x - head.x) < 0.3 * crown && p.z < head.z).map(p => head.z - p.z).sort((a, b) => a - b), skull = { top: crown * LEG / leg, back: Math.min(0.8 * crown, behind[Math.floor(behind.length * 0.9)] ?? 0.5 * crown) * LEG / leg };
  const fitted = createFit(motion, () => ({ ...skull, size: k }));
  const own = { eye: 1.5, height: 0, natural, get girth() { const { side, deep } = motion.guard.girth; return { side: side * k, deep: deep * k }; }, resize(h) { own.height = h; k = h / natural * leg / LEG; group.scale.setScalar(k); own.eye = Math.max(0.2, (head.y - low + Math.min(top - head.y, 0.13 * tall) * 0.5) * h / natural); motion.state.fresh = true; }, get eyes() { const up = Math.min(top - head.y, 0.13 * tall) * own.height / natural; return [0.33 * up, 0.45 * up]; } };      // eyes: for first person (src/inside.js), as high and as far before the joint of the head as a face usually has them
  own.resize(height ?? heightFor(natural));
  const small = p => p && { ...p, x: p.x / k, y: p.y / k, z: p.z / k };
  const benches = new Map(), bench = s => { if (!benches.has(s)) { const x = s.at[0] + Math.sin(s.facing) * 0.6, z = s.at[1] + Math.cos(s.facing) * 0.6, on = FLOOR_Y[s.f] + s.h; benches.set(s, s.pose === 'sit' && s.h >= 0.35 && world.blocks.some(b => b.kind === 'item' && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && Math.abs(b.y1 - on) < 0.12)); } return benches.get(s); };

  const base = shared(model, group); let high = true, x0 = null, z0 = null, lying = 0;
  function update(dt, player, rest, feel) {
    const s = rest?.seat, seat = s ? { ...s, along: s.pose === 'lounge' ? !s.floor : s.along || bench(s), x: s.at[0] / k, z: s.at[1] / k, y: FLOOR_Y[s.f] / k, h: s.h < 0.35 ? s.h / k : Math.max(0.351, s.h / k), share: rest.share, up: rest.up, from: small(rest.from) } : null, on = seat && fitted(seat, dt), e = seat ? glide(rest.share) : 0, spot = small(player); if (on) { spot.x += (on.x - seat.x) * e; spot.z += (on.z - seat.z) * e; }      // where they really lie: src/people/resting.js
    const speed = n => player[n] === undefined ? undefined : player[n] / k, far = x0 !== null && Math.hypot(player.x - x0, player.z - z0) > 0.9; x0 = player.x; z0 = player.z;
    motion.update(dt, { ...spot, facing: player.facing, vx: speed('vx'), vz: speed('vz'), wx: speed('wx'), wz: speed('wz'), led: player.led && player.led.map(v => v / k) }, on, calm); motion.lie.fingers(dt); pass(); lap.before(); group.updateMatrixWorld(true);
    const { lie } = motion; laid.update(dt, lie.now?.bed.real ?? lie.now?.bed, lie.key && `${lie.key} ${k}`, lie.w, !!rest?.up);
    lying = s?.pose === 'lie' && !s.tv && rest.share === 1 ? lying + dt : 0; base.blink(dt, lying > 2.5 || !!motion.act?.shut); if (feel) base.shine(dt, feel);
    if (vrm) { if (far) pace.reset(); pace.update(dt, player); if (far) vrm.springBoneManager?.reset(); vrm.lookAt?.update(dt); vrm.expressionManager?.update(); vrm.nodeConstraintManager?.update(); if (high) vrm.springBoneManager?.update(Math.min(dt, 0.05)); for (const m of vrm.materials ?? []) m.update?.(dt); }
    lap.after();
  }
  return Object.defineProperties({ ...base, motion, update, detail(level) { if (level === 'low' && high) vrm?.springBoneManager?.reset(); high = level !== 'low'; base.ink(high); }, bones: its, rig, at }, Object.getOwnPropertyDescriptors(live(own)));
}
// Reads eye and height afresh, since the size can change while you play.
const live = own => ({ get eye() { return own.eye; }, get eyes() { return own.eyes; }, get height() { return own.height; }, get natural() { return own.natural; }, get girth() { return own.girth; }, resize: h => own.resize(h) });

function thing(model, height, turn) {
  const { scene, clips } = model, group = new THREE.Group(), holder = new THREE.Group(), mixer = clips.length ? new THREE.AnimationMixer(scene) : null, find = re => clips.find(c => re.test(c.name)), steps = new Set();
  const clip = { idle: find(/idle|survey|stand(?!ing.?up)|breath/i), walk: find(/walk/i), run: find(/run|gallop|sprint/i), sit: find(/sit/i), lie: find(/sleep|lie|lying/i) }, act = {};
  clip.run ??= clip.walk; clip.walk ??= clip.run; clip.idle ??= clip.walk || clip.sit ? null : clips[0];
  if (mixer) for (const k in clip) if (clip[k]) act[k] = mixer.clipAction(clip[k]);
  if (act.idle) { act.idle.play(); mixer.update(0); }
  holder.add(scene); group.add(holder); group.updateMatrixWorld(true); const box = new THREE.Box3().setFromPoints(corners(holder)), natural = box.max.y - box.min.y || 1, mid = box.getCenter(V());
  scene.position.x -= mid.x; scene.position.z -= mid.z; scene.position.y -= box.min.y;
  const own = { eye: 1, height: 0, natural, resize(h) { own.height = h; own.eye = Math.max(0.2, h * 0.85); holder.scale.setScalar(h / natural); } }; own.resize(height ?? heightFor(natural));
  const base = shared(model, group); let on = null, walked = 0, foot = 0, x0 = null, z0 = 0; holder.rotation.y = turn;
  const play = (n, speed = 1) => { const a = act[n]; if (a) a.timeScale = speed; if (a === on) return; if (a) a.reset().fadeIn(0.25).play(); on?.fadeOut(0.25); on = a ?? null; if (n === 'sit' || n === 'lie') { a.clampWhenFinished = true; a.setLoop(THREE.LoopOnce); } };
  if (act.idle) on = act.idle;
  function update(dt, player, rest, feel) {
    const went = x0 === null ? 0 : Math.hypot(player.x - x0, player.z - z0), v = dt > 0 && went < 1 ? went / dt : 0; x0 = player.x; z0 = player.z; const s = rest?.seat, up = s ? THREE.MathUtils.smoothstep(rest.share, 0, 1) : 0, go = !s && v > 0.15;
    if (go) { walked += went; const n = Math.floor(walked / 0.7); if (n !== foot) { foot = n; for (const f of steps) f(); } }
    group.position.set(player.x, player.y + (s ? (FLOOR_Y[s.f] + s.h - player.y) * up : 0) + (mixer || !go ? 0 : Math.abs(Math.sin(walked * 4.5)) * 0.04), player.z); group.rotation.y = player.facing;
    if (mixer) { const pace = Math.min(2, Math.max(0.6, 1.4 / Math.max(0.5, own.height))); play(s && act[s.pose] ? s.pose : go ? v > 3.2 ? 'run' : 'walk' : 'idle', go ? pace : 1); mixer.update(dt); }
    base.blink(dt, false); if (feel) base.shine(dt, feel);
  }
  return Object.defineProperties({ ...base, motion: { onStep: f => steps.add(f), stand() {}, state: {} }, update, detail(level) { base.ink(level !== 'low'); }, turn(a) { holder.rotation.y = a; } }, Object.getOwnPropertyDescriptors(live(own)));
}
