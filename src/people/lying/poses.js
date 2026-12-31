// 每個人用哪一種真人躺姿開始。
// The pose a body begins to settle from: the turns of all bones in the frame of the bed (facing 0, the head end at -z), from recordings of real people.
//
//   const turns = poseOf(lies, at)      lies: { pose: 'b1', legs: ['b9', 0.75], arms: { L: 'b7', R: 'b3' } }, names from recordings.js; at: where the joints of this figure are, standing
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
