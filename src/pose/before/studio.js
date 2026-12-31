// 誰正在擺姿勢，還有復原和重做。
// The old way of posing, as it was before 新的擺法 (src/pose/way.js): the one in use while that switch is off. It is not kept up any further.
// Who is being posed, and what they hold. A figure is posed through motion.hold (src/people/motion.js), so clothes, hair and skirts follow as always.
//
//   studio.take(id)       takes hold of someone as they are now        studio.release(id)   lets them move by themselves again
//   studio.play(id, m)    plays a motion on them                       studio.step(dt)      once a frame, before the figures move
//
// people: () => [{ id, zh, motion }], everyone who is here now. The figure behind a name may be another one after a change of clothes or looks.
import * as THREE from 'three';
import { createPerson } from './person.js';
import { createLumoBody } from '../lumo.js';
import { createPlayer } from '../library.js';
import { clamp } from '../../maths.js';
const MOST = 60;

export function createStudio({ people, changed = () => {} }) {
  const held = new Map(), find = id => people().find(p => p.id === id)?.motion ?? null;
  const bodyFor = rig => rig.bones.upperArmL ? createPerson(rig.at) : createLumoBody(rig.at, Object.fromEntries(Object.entries(rig.bones).map(([n, b]) => [n, b.parent?.isBone ? b.parent.name : null])));

  function seize(id, motion) {
    const { rig } = motion, body = bodyFor(rig), shown = Object.fromEntries(body.joints.map(n => [n, new THREE.Quaternion()])), was = Object.fromEntries(body.joints.map(n => [n, new THREE.Quaternion()])), hip = new THREE.Vector3(), hipWas = new THREE.Vector3(); let first = true;
    const h = {
      id, motion, body, rig, k: 1, leaving: false, quick: false, player: null, back: [], ahead: [], note: 0, legs: true,
      // Takes the figure as it stands: what the bones say now.
      grab() { for (const n of body.joints) { body.q[n].copy(rig.bones[n].quaternion); shown[n].copy(body.q[n]); } body.hip.copy(rig.bones.hips.position); hip.copy(body.hip); body.paste(body.copy()); first = false; },
      // A new figure in the pose the last one had.
      pass(old) { body.pose = old.body.pose; for (const n of body.joints) shown[n].copy(body.q[n]); hip.copy(body.hip); first = false; Object.assign(h, { back: old.back, ahead: old.ahead, player: old.player }); return h; },
      apply(_, dt) {
        const { bones } = rig; h.k = clamp(h.k - (h.leaving ? dt / 0.35 : 0), 0, 1); const e = 1 - Math.exp(-dt * (h.quick ? 45 : 11)), k = h.k * h.k * (3 - 2 * h.k);
        for (const n of body.joints) was[n].copy(bones[n].quaternion); hipWas.copy(bones.hips.position); h.nature = { was, hipWas };
        if (h.player) { h.player.apply(rig, dt); const s = 1 - Math.exp(-dt * 28); for (const n of body.joints) shown[n].slerp(bones[n].quaternion, s); hip.lerp(bones.hips.position, s); }
        else { if (first) h.grab(); for (const n of body.joints) shown[n].slerp(body.q[n], e); hip.lerp(body.hip, e); }
        for (const n of body.joints) bones[n].quaternion.copy(was[n]).slerp(shown[n], k); bones.hips.position.lerpVectors(hipWas, hip, k);
        if (h.leaving && !h.k) { if (motion.hold === h) motion.hold = null; if (held.get(id) === h) { held.delete(id); changed(); } }
      },
    };
    return h;
  }
  const studio = {
    bodyFor, held: id => { const h = held.get(id); return h && !h.leaving ? h : null; }, get any() { return held.size > 0; },
    take(id) {
      const now = studio.held(id), motion = find(id); if (now?.motion === motion) return now; if (!motion?.rig) return null;
      const old = held.get(id); if (old) old.motion.hold = null; const h = seize(id, motion); h.grab(); motion.hold = h; held.set(id, h); return h;
    },
    // at once: they are being moved somewhere else.
    release(id, atOnce = false) { const h = held.get(id); if (!h) return; h.player = null; h.leaving = true; if (atOnce) { h.k = 0; if (h.motion.hold === h) h.motion.hold = null; held.delete(id); } changed(); },
    // Remembers how it is before a change. Changes of the same kind right after each other count as one.
    note(h, kind = null) { const now = performance.now(); if (kind && kind === h.kind && now - h.note < 900) { h.note = now; return; } h.kind = kind; h.note = now; h.back.push(h.body.pose); if (h.back.length > MOST) h.back.shift(); h.ahead.length = 0; },
    undo(h) { if (!h.back.length) return false; h.ahead.push(h.body.pose); h.body.pose = h.back.pop(); h.kind = null; return true; },
    redo(h) { if (!h.ahead.length) return false; h.back.push(h.body.pose); h.body.pose = h.ahead.pop(); h.kind = null; return true; },
    // Back to how they would be without your hand on them.
    reset(h) { studio.note(h); const { was, hipWas } = h.nature ?? {}; if (!was) return; for (const n of h.body.joints) h.body.q[n].copy(was[n]); h.body.hip.copy(hipWas); h.body.paste(h.body.copy()); },
    // Lays a saved pose on them. Sitting and standing don't mix, so then only the upper body takes it.
    lay(h, pose, seated = false) { studio.note(h); const was = h.body.pose, whole = h.body.joints.includes('tail1') || !!pose.sit === seated, next = whole ? { hip: seated ? was.hip : pose.hip, q: pose.q } : { hip: was.hip, q: { ...pose.q, ...Object.fromEntries(Object.entries(was.q).filter(([n]) => /^(hips|upperLeg|lowerLeg|foot|toe)/.test(n))) } }; h.body.pose = next; if (whole && !seated && h.body.ground && h.body.low() < 0) h.body.ground(); },
    play(id, m) { const h = studio.take(id); if (!h) return null; h.player = createPlayer(m, { ease: 0.2 }); return h.player; },
    stop(id) { const h = studio.held(id); if (h?.player) { h.player = null; changed(); } },
    step() {
      for (const h of [...held.values()]) {
        const motion = find(h.id); if (motion && motion !== h.motion && motion.rig && !h.leaving) { const next = seize(h.id, motion).pass(h); if (h.motion.hold === h) h.motion.hold = null; motion.hold = next; held.set(h.id, next); changed(); }      // new clothes or a new look: the same pose on the new figure
        if (h.player?.done) { h.player = null; changed(); }
      }
    },
  };
  return studio;
}
