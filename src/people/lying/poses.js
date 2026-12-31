// 每個人用哪一種真人躺姿開始。
// The pose a body begins to settle from: the turns of all bones in the frame of the bed (facing 0, the head end at -z), from recordings of real people.
//
//   const turns = poseOf(lies, at)      lies: { pose: 'b1', legs: ['b9', 0.75], arms: { L: 'b7', R: 'b3' } }, names from recordings.js, also: [...] other ways of the same form, for turning over; at: where the joints of this figure are, standing
import * as THREE from 'three';
import recorded from './recordings.js';
import { JOINTS } from '../sitting.js';
import { NAMES, NEXT, plain, sideOf } from './tree.js';

// 可以改：上傳的模型和沒寫 lies 的人怎麼躺。
export const USUAL = { pose: 'b7' };
const Q = () => new THREE.Quaternion(), OF = { hips: 'Hips', spine: 'Spine2', chest: 'Chest', neck: 'Neck2', head: 'Head', shoulder: 'Shoulder', upperArm: 'Arm', lowerArm: 'ForeArm', hand: 'Hand', upperLeg: 'Leg', lowerLeg: 'Shin', foot: 'Foot', toe: 'ToeBase' };
const joint = n => ({ L: 'Left', R: 'Right' })[sideOf(n)]?.concat(OF[plain(n)]) ?? OF[n];

// One recording on this figure. The recorded person stood in a T-pose and this figure's arms hang, so each limb is first brought to where theirs was.
function one(name, at) {
  const { turns, rest } = recorded[name], own = {}, W = {}, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const n of NAMES) { const s = sideOf(n), next = NEXT[plain(n)]; own[n] = Q(); if (next) own[n].setFromUnitVectors(a.copy(at[next + s]).sub(at[n]).normalize(), b.fromArray(rest[joint(next + s)]).sub(new THREE.Vector3(...rest[joint(n)])).normalize()); }
  for (const s of 'LR') own['hand' + s].copy(own['lowerArm' + s]);
  for (const n of NAMES) W[n] = Q().fromArray(turns[JOINTS.indexOf(joint(n))]).normalize().multiply(own[n]);
  return W;
}
// narrow: how much of the bend of the legs a long skirt takes away, 0 to 1.
export function poseOf({ pose, legs = null, arms = null }, at, narrow = 0) {
  const W = one(pose, at);
  for (const s of arms ? 'LR' : '') { if (!arms[s]) continue; const other = one(arms[s], at), into = W.chest.clone().multiply(other.chest.clone().invert()); for (const n of NAMES) if (/^(shoulder|upperArm|lowerArm|hand)/.test(n) && sideOf(n) === s) W[n] = into.clone().multiply(other[n]); }
  if (legs) { const other = one(legs[0], at), mine = W.hips.clone().invert(), its = other.hips.clone().invert(); for (const n of NAMES) if (/^(upperLeg|lowerLeg|foot|toe)/.test(n)) W[n] = W.hips.clone().multiply(mine.clone().multiply(W[n]).slerp(its.clone().multiply(other[n]), legs[1])); }
  if (narrow) { const mine = W.hips.clone().invert(); for (const n of NAMES) if (/^(upperLeg|lowerLeg|foot|toe)/.test(n)) W[n] = W.hips.clone().multiply(mine.clone().multiply(W[n]).slerp(Q(), narrow)); }
  return W;
}
// The same, lying the other way round: left and right change places.
export function mirrored(W) { const out = {}; for (const n of NAMES) { const s = sideOf(n), q = W[n]; out[plain(n) + (s && (s === 'L' ? 'R' : 'L'))] = new THREE.Quaternion(q.x, -q.y, -q.z, q.w); } return out; }
// On the side, looking towards the middle of a bed that two share: beside 1 looks to -x, -1 to +x. They don't lie the same way.
// 可以改：ARMS 是兩隻手臂的方向 [往對方, 往上, 往腳]，先上臂再前臂；under 是壓在下面的那隻。
const ARMS = { under: [[0.35, 0, 0.9], [0.3, 0, -0.95]], over: [[-0.1, -0.25, 0.95], [0.6, -0.7, -0.3]] };
const FACING = { 1: { pose: 's4' }, [-1]: { pose: 's1' } };
export function facing(at, beside, narrow = 0) {
  const own = poseOf(FACING[beside], at, Math.max(narrow, 0.7)), to = new THREE.Vector3(0, 0, 1).applyQuaternion(own.chest).x, W = to * beside > 0 ? mirrored(own) : own;
  // Squarely on the side: the whole body rolls until the hips and the chest together look level across the bed.
  const see = new THREE.Vector3(0, 0, 1).applyQuaternion(W.chest).add(new THREE.Vector3(0, 0, 1).applyQuaternion(W.hips)), roll = Q().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(see.y, -beside * see.x) * beside); for (const n of NAMES) W[n] = roll.clone().multiply(W[n]);
  // The face straight towards the other one, the crown towards the head end; the neck and the chest come along a little, so that nobody looks out of the corner of the eye.
  const front = new THREE.Vector3(-beside, 0, 0), up = new THREE.Vector3(0, 0, -1), look = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(front), up, front));
  for (const [n, k] of [['chest', 0.55], ['neck', 0.85], ['head', 1]]) W[n] = W[n].clone().slerp(look, k);
  // The arms stay below the faces, or nobody sees anybody: the hand of the lower one under the chin, the other one in the middle between the two.
  // The elbow says how the upper arm is turned about itself, as in a real one; only a part of what the recorded shoulder did stays.
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), frame = (d, side) => { const n = d.clone().cross(side).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, n, d.clone().cross(n))); }, along = (n, next) => at[next].clone().sub(at[n]).normalize(), way = ([x, y, z]) => V(-beside * x, y, z).normalize();
  for (const s of 'LR') {
    const [u, f] = (V().copy(at['upperArm' + s]).sub(at.chest).applyQuaternion(W.chest).y < 0 ? ARMS.under : ARMS.over).map(way), d = along('upperArm' + s, 'lowerArm' + s); W['shoulder' + s] = W['shoulder' + s].clone().slerp(W.chest, 0.7);
    const arm = W['upperArm' + s] = frame(u, f).multiply(frame(d, V(0, 0, 1)).invert()); W['lowerArm' + s] = Q().setFromUnitVectors(along('lowerArm' + s, 'hand' + s).applyQuaternion(arm), f).multiply(arm); W['hand' + s] = W['lowerArm' + s].clone();
  }
  return W;
}
