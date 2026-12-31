// 摸別人的頭、玩頭髮：手怎麼摸、被摸的人怎麼反應。
// Patting somebody's head and playing with their hair. The hand is the one that strokes Lumo (petting.js, stroke.js, palm.js); this file gives it a person instead of him.
// Press on the head and drag: the palm goes over the hair, and on down where it is long. Press on hair that hangs: a lock lies in your fingers, comes along, and slides through them when you go further than it is long.
// Nobody's name is asked for, and everybody answers in the same calm way (createCalm). Nothing is counted.
//
//   const who = createPatted(her)      her: their figure (src/people/body.js), with motion and springs
//   who.fits(her)                      whether this was made for that figure, dressed as it is now
//   who.step(dt, stroke)                       once a picture, before the hand
//   who.answers                        what they do about it; acts.play('patted', { with: () => who.now })
//   who.low                            how far they have to bow for your arm, 0 to 1. who.need: how far at least, known before the hand sets off, or it would land beside the crown
import * as THREE from 'three';
import { createCrown } from './crown.js';
import { clamp, smooth } from '../maths.js';

// 可以改：AFTER 是手碰到後幾秒對方才有反應，LEAN 是頭往手那邊靠幾度，BOW 是頭低下來幾度，CALM 是慢慢摸幾秒後開始閉眼，SHUT 和 OPEN 是每次閉眼、睜眼幾秒。大家都一樣，因為每個人喜不喜歡、怎麼反應還沒問過 Andrew。
const AFTER = 0.37, LEAN = 4, BOW = 5, CALM = 2.5, SHUT = 1.8, OPEN = 3.6;
// 可以改：HANGS 是一束頭髮至少要多長才拈得起來，ROOT 是離髮根多遠以內不拈（公尺），LET 是滑到離髮尾多遠就從手裏滑走。
const HANGS = 0.16, ROOT = 0.05, LET = 0.03;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createCalm(random = Math.random) {
  const a = { bow: 0, lean: 0, shut: false, joy: 0, sink: 0, follow: false, gone: 9, FOLLOW: 0 }; let since = 0, time = random() * 2;
  // touch: as in src/lumo/petted.js. a.side: on which side of the head the hand is, -1 to 1, told by whoever is patted.
  a.side = 0; a.step = (dt, touch) => {
    const ease = r => 1 - Math.exp(-dt * r); since = touch ? since + dt : 0; const on = since > AFTER; a.joy = clamp(a.joy + (on ? dt / CALM : -dt / 2)); a.bow += ((on ? BOW : 0) - a.bow) * ease(3); a.lean += ((on ? -a.side * LEAN : 0) - a.lean) * ease(3);
    time = a.joy === 1 ? time + dt : 0; a.shut = a.joy === 1 && time % (SHUT + OPEN) < SHUT; return a;
  };
  return a;
}

export function createPatted(her) {
  const { group, bones, springs } = her, crown = createCrown(her, springs), { hide, path } = crown, wears = JSON.stringify(her.closet?.wears), at = V(), eyes = V(), pos = V(), root = V(), v = V(), w = V(), inv = new THREE.Matrix4(), me = { x: 0, y: 0, z: 0, facing: 0, down: 0, doing: 'near' }; let calm = null;
  // The locks that can be taken: their bones from the root down, and how far each begins from it.
  const locks = new Map(); for (const b of springs?.all ?? []) if (crown.hair.has(b.bone.name)) { let l = locks.get(b.c); if (!l) locks.set(b.c, l = { list: [], long: 0 }); l.list.push(b); l.long += b.long; }
  let lock = null; const plane = new THREE.Plane(), line = new THREE.Ray();
  function follow(from, way) {
    line.set(from, way); if (!line.intersectPlane(plane, v)) return; root.setFromMatrixPosition(lock.list[0].bone.matrixWorld); v.sub(root); if (v.length() > lock.long) v.setLength(lock.long);
    // Never up over the root of it, nor into the head or the back: from the middle of the head it goes outward only.
    v.y = Math.min(v.y, lock.long * 0.25); v.add(root); w.set(v.x - me.x, 0, v.z - me.z); const off = w.dot(lock.out); if (off < lock.off) v.addScaledVector(lock.out, lock.off - off); lock.to.copy(v);
  }
  const hand = Object.assign(Object.create(hide), {
    hit(from, way, o) { if (!lock) return hide.hit(from, way, o); follow(from, way); return o ?? hide.copy(hide.spot(), lock.spot); },
    // A lock is taken where the press is, if hair hangs there.
    take(o, from, way) {
      const name = hide.bone(o), b = springs?.all.find(b => b.bone.name === name), l = b && locks.get(b.c); if (!l || l.long < HANGS) return false; hide.at(o, v, w); root.setFromMatrixPosition(b.bone.matrixWorld); const far = b.from + clamp(v.distanceTo(root), 0, b.long); root.setFromMatrixPosition(l.list[0].bone.matrixWorld); if (far < ROOT || v.y > root.y - 0.02 || !springs.take(name, far, v)) return false;
      const out = V(v.x - me.x, 0, v.z - me.z), off = out.length(); lock = { ...l, name, far, spot: hide.copy(hide.spot(), o), to: v.clone(), now: v.clone(), out: out.normalize(), off, palm: V() }; plane.setFromNormalAndCoplanarPoint(way.clone().negate(), v); return true;
    },
    free() { if (lock) { lock = null; springs.take(null); } },
    palm(o, wide, p, n) {
      if (!lock) return hide.palm(o, wide, p, n); p.copy(lock.now); return n.copy(lock.out).multiplyScalar(0.55).setY(-0.8).normalize() && p;      // the hand is under the hair, its palm looks up and to the head
    },
    slide: (o, to, far) => lock ? o : hide.slide(o, to, far), near: (o, ok) => lock ? o : hide.near(o, ok),
    // Over a lock the fingers close gently, as over something thin.
    out: (p, o) => lock ? 0.02 : hide.out(p, o),
  });
  // Pats on the head, then once down over the hair on the side of your right hand, no further than an arm goes.
  const down = path.down.L, low = crown.mid.y - 0.3, k = down[1] < low ? (crown.mid.y - low) / (crown.mid.y - down[1]) : 1, end = [crown.mid.x + (down[0] - crown.mid.x) * k, crown.mid.y + (down[1] - crown.mid.y) * k, crown.mid.z + (down[2] - crown.mid.z) * k], { front, back } = path;
  const who = {
    hide: hand, coat: { press() {}, many: 0 }, group: { position: pos, scale: { y: 1 } }, move: { rig: { bones: { tail2: bones.chest, chest: bones.neck, head: bones.head } } }, eyes, crown,
    // 可以改：zoom 是鏡頭多遠，side 是從你面對的方向轉過去多少（弧度），down 是從多高往下看。own 是手自己怎麼摸：[幾秒, 去哪裏, 每秒幾公尺]。times 是摸幾輪。
    how: { zoom: 1.15, side: 1.85, down: 0.3, hand: 'R', times: 1, own: [[0.8, front], [0.55, back, 0.2], [0.5, front, 0.2], [0.55, back, 0.2], [0.5, front, 0.2], [0.55, back, 0.2], [2.4, end, 0.24], [0.8, null]] },
    mind: { me, petted: null, start() {}, air: { free: () => true } }, answers: random => calm = createCalm(random), low: 0, need: 0,
    get lock() { return lock; }, get now() { return { bow: (calm?.bow ?? 0), lean: calm?.lean ?? 0, shut: !!calm?.shut, low: who.low }; },
    fits: h => h === her && JSON.stringify(h.closet?.wears) === wears,
    step(dt = 0, stroke = null) {
      group.updateMatrixWorld(true); at.setFromMatrixPosition(bones.head.matrixWorld); v.copy(crown.mid).sub(her.at.head).applyMatrix4(bones.head.matrixWorld); Object.assign(me, { x: v.x, y: v.y, z: v.z, facing: group.rotation.y }); pos.copy(v).setY(v.y - 0.25); eyes.copy(v); eyes.y -= 0.02;
      if (lock) { const e = 1 - Math.exp(-dt * 12); lock.now.lerp(lock.to, e); root.setFromMatrixPosition(lock.list[0].bone.matrixWorld); const far = lock.now.distanceTo(root); if (far > lock.far) lock.far = far; if (lock.far > lock.long - LET) hand.free(); else springs.take(lock.name, Math.min(lock.far, Math.max(far, 0.02)), lock.now); }
      const palm = stroke?.hand; if (calm && palm) { v.copy(stroke.at).applyMatrix4(inv.copy(bones.head.matrixWorld).invert()); calm.side = smooth(Math.abs(v.x), 0.01, 0.08) * Math.sign(v.x); }
      // Too high for your arm: they come down to it, and up again when it is gone.
      const wants = stroke?.on && !palm?.leaving && (who.low < who.need || palm?.short > 0.004 && stroke.pressed && stroke.at.y > me.y); who.low = clamp(who.low + (wants ? 0.9 : stroke?.on && stroke.pressed ? 0 : -0.7) * dt);
    },
    end() { hand.free(); calm = null; },
  };
  return who;
}
