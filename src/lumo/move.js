// Lumo 的身體怎麼動。
// How Lumo moves: every joint eases towards the pose of the moment, and on top of that he swims, breathes, blinks, looks and flicks his gills.
import * as THREE from 'three';
import { POSES } from './lumo.js';
import { MID } from './mind.js';
import { turn, D, smoothstep } from '../maths.js';
const DUTY = 0.6, STRIDE = 0.215;                              // metres for one round of his four paws: what they reach on the floor, so that they do not slide
const TAIL = [1, 2, 3, 4, 5], limit = (v, m) => Math.max(-m, Math.min(m, v));

export function createMove({ bones, meshes, group }, calm = 1, random = Math.random) {
  const home = bones.hips.position.y, now = {}, names = Object.keys(bones); for (const n of names) now[n] = [0, 0, 0];
  let up = 0, squash = 1, wide = 1, slim = 0, wave = 0, beat = 0, lookY = 0, lookX = 0, tilt = 0, t = 0, flick = 9, nextFlick = 3, blink = 9, nextBlink = 2, bank = 0, pitch = 0, fast = 0, low = 0, swept = 0, gait = 0, stride = 0, going = 0, lead = 0;
  group.rotation.order = 'YXZ';

  function update(dt, me) {
    const p = POSES[me.pose], walks = me.pose === 'walk', still = me.pose === 'curl' || me.pose === 'lie' || me.pose === 'sit', ease = r => 1 - Math.exp(-dt * r); t += dt;
    fast += ((walks ? 0 : Math.min(1.4, me.speed / 0.6)) - fast) * ease(3); gait += ((walks ? 1 : 0) - gait) * ease(6); const pace = Math.hypot(me.vx, me.vz); going += (Math.min(1, pace / 0.25) - going) * ease(9); stride += pace * dt / STRIDE; low += ((still ? 1 : 0) - low) * ease(2);
    // The tail wave runs from his hips to the tip, like an eel's: quicker and wider the faster he goes.
    beat += dt * (1.5 + 3.4 * Math.min(1.3, fast)) * (0.6 + 0.4 * calm); wave = (0.75 + 0.55 * fast) * (1 - 0.82 * low) * (1 - 0.7 * gait) * calm;
    for (const n of names) {
      const goal = p[n], i = n.startsWith('tail') ? +n[4] : 0, k = ease(still ? 2.4 : 3.4 - i * 0.35), q = now[n];
      for (let a = 0; a < 3; a++) q[a] += ((goal?.[a] ?? 0) - q[a]) * k;
      bones[n].rotation.set(q[0] * D, q[1] * D, q[2] * D);
    }
    up += ((p.up ?? 0) - up) * ease(3); squash += ((p.squash ?? 1) - squash) * ease(3); slim += ((p.slim ? 1 : 0) - slim) * ease(2);
    for (const n of ['hindL', 'hindR']) bones[n].scale.set(1 + (1 - squash) * 1.32, squash, 1 + (1 - squash) * 0.74);
    wide += ((p.tuck ?? 1) - wide) * ease(3); for (const n of ['foreL', 'foreR']) bones[n].scale.set(1, wide, 1);
    bones.tail1.scale.set(1 - 0.24 * slim, 1 - 0.26 * slim, 1 + 0.1 * slim);

    const breath = Math.sin(t * (me.asleep ? 1.15 : 1.9)); bones.hips.position.y = home + up + (still ? 0.0015 * breath : 0.012 * calm * Math.sin(t * 1.05) * (1 - gait)); bones.chest.rotation.x -= (0.9 + 0.8 * low) * breath * D * calm;
    for (const i of TAIL) { bones['tail' + i].rotation.y += Math.sin(beat - i * 0.75) * (1.5 + i * 2.1) * wave * D; bones['tail' + i].rotation.x += Math.sin(beat * 0.5 - i * 0.5) * 1.8 * wave * D; }
    bones.chest.rotation.y += Math.sin(beat + 0.4) * 2.6 * wave * D; bones.head.rotation.y -= Math.sin(beat + 0.2) * 2.6 * wave * D;
    if (me.pose === 'sit' || me.pose === 'lie') { const lazy = Math.max(0, Math.sin(t * 0.55)) ** 2; bones.tail4.rotation.y += Math.sin(t * 2.2) * 9 * lazy * D * calm; bones.tail5.rotation.y += Math.sin(t * 2.2 - 0.7) * 14 * lazy * D * calm; }
    // Up or down: his nose goes first and his tail trails behind, before the rest of him moves. me.lead: 1 up, -1 down.
    lead += ((me.lead ?? 0) - lead) * ease(6); if (Math.abs(lead) > 0.001) { bones.chest.rotation.x -= lead * 9 * D; bones.neck.rotation.x -= lead * 7 * D; for (const i of TAIL) bones['tail' + i].rotation.x -= lead * 4.5 * D; }
    // Turning bends his whole body into the curve.
    const bend = limit(me.turn, 1.6) * (1 - low); bones.chest.rotation.y += bend * 7 * D; for (const i of TAIL) bones['tail' + i].rotation.y -= bend * 5 * D;
    for (const [n, q] of [['foreL', 0], ['foreR', 2.4], ['hindL', 1.2], ['hindR', 3.4]]) bones[n].rotation.x += Math.sin(t * 1.4 + q) * 5 * D * calm * (1 - low) * (1 - gait);
    if (gait > 0.01) paddle(gait * going);

    // Head: towards what interests him, with a tilt when he is curious.
    let y = 0, x = 0;
    if (me.look) { const dx = me.look[0] - me.x, dz = me.look[2] - me.z, dy = me.look[1] - me.y - 0.07; y = turn(Math.atan2(dx, dz) - me.facing); if (Math.abs(y) > 2.2) y = 0; y = limit(y, 0.95); x = limit(-Math.atan2(dy, Math.hypot(dx, dz) + 0.05), me.asleep ? 0.3 : 0.6); }
    if (!me.look && !me.asleep) y = Math.sin(t * 0.37) * Math.sin(t * 0.23) * 0.5 * (1 - Math.min(1, fast));
    if (me.asleep) { y *= 0.35; x *= 0.5; }
    lookY += (y - lookY) * ease(3); lookX += (x - lookX) * ease(3); tilt += ((me.curious ? 0.24 * Math.sign(Math.sin(t * 0.5) || 1) : 0) - tilt) * ease(2.2);
    bones.neck.rotation.y += lookY * 0.4; bones.head.rotation.y += lookY * 0.6; bones.neck.rotation.x += lookX * 0.4; bones.head.rotation.x += lookX * 0.6; bones.head.rotation.z += tilt;

    // Gills: a slow wave, swept back by speed, and now and then a quick flick.
    if (me.flick || (nextFlick -= dt) < 0) { nextFlick = (me.asleep ? 9 : 4) + random() * 7; flick = 0; } flick += dt; swept += (fast - swept) * ease(2);
    for (const [i, g] of [...'ABCD'].entries()) for (const [s, k] of [['L', 1], ['R', -1]]) {
      const f = Math.max(0, flick - i * 0.04), snap = f < 0.75 ? Math.sin(Math.min(1, f / 0.16) * Math.PI / 2) * (1 - smoothstep(0.16, 0.75, f)) : 0;
      const r = bones['gill' + g + s].rotation; r.x += Math.sin(t * 1.3 - i * 0.5) * 3.5 * D * calm; r.y += (Math.sin(t * 1.3 - i * 0.5 - 0.6) * 4.5 * calm + swept * 7 + snap * 20 * (0.5 + 0.5 * calm)) * D * k; r.z += (me.pose === 'curl' ? low * 16 : 0) * D * k;
    }
    // Eyes
    if ((nextBlink -= dt) < 0) { nextBlink = random() < 0.2 ? 0.28 : 2.6 + random() * 4; blink = 0; } blink += dt;
    const shut = blink < 0.13 || me.eyes < 0.4; for (const s of 'LR') { meshes['eye' + s].visible = !shut; meshes['lid' + s].visible = shut; }

    const level = Math.hypot(me.vx, me.vz); pitch += (limit(-Math.atan2(me.vy, level + 0.35) * 0.55, 0.5) * (1 - low) * (1 - gait) - (me.slope ?? 0) * gait - pitch) * ease(3); bank += (limit(-me.turn * 0.16 * Math.min(1, level * 2) * (1 - gait), 0.35) - bank) * ease(3);
    group.position.set(me.x, me.y - MID, me.z); group.rotation.set(pitch, me.facing, bank); give(dt); api.act?.apply(rig, dt); api.hold?.apply(rig, dt);
  }
  // paw: { side, to }: he holds this paw out to a real point, the hand that takes it (src/life/hands.js).
  const out = { L: 0, R: 0 }, aim = { L: new THREE.Quaternion(), R: new THREE.Quaternion() }, v = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  function give(dt) {
    for (const s of 'LR') {
      const p = api.paw?.side === s ? api.paw : null; out[s] += ((p ? 1 : 0) - out[s]) * (1 - Math.exp(-dt * 6)); if (out[s] < 0.005) { out[s] = 0; continue; } const b = bones['fore' + s];
      if (p) { group.updateMatrixWorld(true); b.parent.worldToLocal(v.copy(p.to)).sub(b.position).normalize(); aim[s].setFromUnitVectors(DOWN, v); } b.quaternion.slerp(aim[s], out[s]);
    }
  }
  // Walking like an axolotl: the paws go in crossed pairs, and the body bends from side to side to carry each one further. The bend runs on into the tail.
  function paddle(k) {
    const turn = stride * Math.PI * 2, bend = Math.cos(turn) * k;     // 1: left forepaw and right hind paw are furthest ahead
    bones.hips.rotation.y += bend * 11 * D; bones.chest.rotation.y -= bend * 21 * D; bones.neck.rotation.y += bend * 5 * D; bones.head.rotation.y += bend * 5 * D; bones.hips.rotation.z += Math.sin(turn) * 3 * D * k;
    for (const i of TAIL) bones['tail' + i].rotation.y += Math.cos(turn - i * 0.95) * (5 + i * 2.6) * D * k;
    for (const [n, q, s] of [['foreL', 0, 1], ['hindR', 0, -1], ['foreR', 0.5, -1], ['hindL', 0.5, 1]]) {
      const at = (stride + q) % 1, down = at < DUTY, u = down ? at / DUTY : (at - DUTY) / (1 - DUTY), swing = down ? 1 - 2 * u : -1 + 2 * smoothstep(0, 1, u), lift = down ? 0 : Math.sin(u * Math.PI);
      bones[n].rotation.x -= swing * (n[0] === 'f' ? 34 : 30) * D * k; bones[n].rotation.z += lift * 26 * s * D * k; bones[n].scale.y *= 1 - 0.22 * lift * k;
    }
  }
  // As in src/people/motion.js: act and hold may have the last word over the bones.
  const rig = { group, bones, at: jointsOf(bones) }, api = { update, rig, act: null, hold: null, paw: null, settle(me) { for (let i = 0; i < 90; i++) update(1 / 30, me); } };
  return api;
}
// Where every joint is in Lumo as he was modeled.
function jointsOf(bones) { const at = {}, find = n => at[n] ??= bones[n].parent?.isBone ? bones[n].position.clone().add(find(bones[n].parent.name)) : bones[n].position.clone(); for (const n in bones) find(n); return at; }
