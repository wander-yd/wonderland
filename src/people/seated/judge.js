// 坐下以後看結果：手有沒有真的放好；沒有就換下一個姿勢。
// Whether the arms of a posture work on this body, in these clothes, on this very seat. Judged by what came out, not by its name: the same posture lies well on one lap and hovers over another.
//   const judge = createJudge(motion, { meshes, names })
//   const { why, worst } = judge(out, fell)       from hands.js. why: what is wrong, empty when it may stay. worst: how much altogether, for the case that nothing passes and the least bad one is taken
import * as THREE from 'three';
import { D } from '../../maths.js';

// 可以改：SLID 是手放下以後最多再滑多遠，FALLS 是放開手以後最多再掉多少，ELBOW 是手肘最多再掉多少，DEEP 是手臂最多陷進靠背多少（公尺）。
const SLID = 0.07, FALLS = 0.012, ELBOW = 0.015, DEEP = 0.045;
// 可以改：FLAT 是手背要朝上多少（1 是正朝上），HELD 是兩隻手握着的時候。BENT 是手腕最多彎幾度，SLEEVED 是袖口蓋住手背的衣服（再多手指會從袖口側面穿出來）。
const FLAT = 0.4, HELD = 0, BENT = 72, SLEEVED = 40;
// 可以改：BESIDE 是手離身體中線多遠就算放在旁邊的椅面上（公尺），那裏滑開一點看不出來，放寬成 WIDER 倍。
const BESIDE = 0.19, WIDER = 1.45;
const ARM = /^(hand|lowerArm|elbow|finger|thumb)/, BODY = /^(ink|skin|hands|body|nail|hair)/, V = () => new THREE.Vector3();

export function createJudge(motion, { meshes, names }) {
  const { rig: { at }, size } = motion, known = new WeakMap(), a = V(), b = V();
  // Does a narrow sleeve reach over the hand? Then the hand can't bend in it. Only cloth that moves with the arm counts: a skirt hangs beside the hand, too.
  function sleeved(s) {
    const way = a.copy(at['hand' + s]).sub(at['lowerArm' + s]).normalize(); let n = 0;
    for (const m of meshes()) {
      if (!m.visible || BODY.test(m.name)) continue; let had = known.get(m.geometry); if (!had) known.set(m.geometry, had = {});
      if (had[s] === undefined) { const { position: P, skinIndex: J, skinWeight: W } = m.geometry.attributes, called = names(m); let c = 0; for (let i = 0; i < P.count; i++) { const t = b.fromBufferAttribute(P, i).sub(at['hand' + s]).dot(way); if (!(t > 0.05 * size && t < 0.13 * size && b.addScaledVector(way, -t).length() < 0.06 * size)) continue; let w = 0; for (let j = 0; j < 4; j++) if (ARM.test(called[J.getComponent(i, j)] ?? '')) w += W.getComponent(i, j); if (w > 0.5) c++; } had[s] = c; } n += had[s];
    } return n > 30;
  }
  return (out, fell) => {
    const why = []; let worst = 0;
    for (const s of 'LR') {
      const o = out[s], palm = motion.rig.fingers?.sides[s].palm[2], wide = Math.abs(o.wrist.x) > BESIDE * size ? WIDER : 1, over = (what, by) => { if (by > 0) { why.push(`${s} ${what}`); worst += by; } };      // by: how far over its limit, in limits. 0.2 is a fifth too much
      over('slid', o.slid / (SLID * wide) - 1); over('falls', fell[s].wrist / (FALLS * wide) - 1); over('elbow', fell[s].elbow / ELBOW - 1); over('deep', o.deep / DEEP - 1); over('palm up', (out.holding ? HELD : FLAT) - (palm ? a.copy(palm).applyQuaternion(o.turn).y : 1));
      const strict = sleeved(s) ? SLEEVED : BENT; a.copy(at['hand' + s]).sub(at['lowerArm' + s]).normalize(); over('wrist', a.angleTo(b.copy(a).applyQuaternion(o.local.hand)) / D / strict - 1);
    } return { why, worst };
  };
}
