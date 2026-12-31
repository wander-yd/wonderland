// 第一人稱時看見自己的身體：頭不畫，其他照畫。鏡子裏的你還是完整的。
// Your own body through your own eyes: everything but the head, which would be all you see. A mirror shows the whole of you, because its picture comes first.
// The head is not removed: for this one picture its joints are drawn together into a point inside the neck, with the hair and whatever hangs on it. The next step puts them back by itself.
import * as THREE from 'three';
import { clamp } from './maths.js';

// 可以改：FAR 是頭離鏡頭多遠時（公尺）就不畫身體，免得從身體裏面看出去。
const FAR = 0.34;
// 可以改：EYES 是眼睛比頭的關節（下巴的高度）高多少、往前多少公尺，量自四位的臉。
const EYES = [0.065, 0.09];
const at = new THREE.Vector3(), dot3 = new THREE.Vector3(), seen = new THREE.Vector3(), dot = new THREE.Matrix4();
// here: who you are now (cast.now.here). Their head, or null when they have none that can be told apart.
// A model you brought has bones of its own, and those of the motion only lead them (src/guest/figure.js).
const led = here => here?.motion?.rig?.bones?.head ?? null;
export const headBone = here => { const own = here?.figure?.bones?.head; return own?.isObject3D ? own : led(here); };
// Whether your eyes are where the head is, so that you look out of it and not through the body.
export function fits(here, lens) { const h = headBone(here); return !!h && h.getWorldPosition(at).distanceTo(lens.position) < FAR; }
// Where the head's joint is now, for the camera of the next picture: how far to the side of you and before you, seen from where your body faces, how high, and how flat on your back you lie, 0 to 1. Null without a head.
// eyes: how far the eyes are above that joint and before it, in metres. A model you brought says it itself.
export function skull(here, { x, z, facing }) {
  const h = headBone(here); if (!h) return null; const own = here.figure?.eyes, k = own ? 1 : (led(here) ?? h).getWorldScale(dot3).y, s = Math.sin(facing), c = Math.cos(facing); h.getWorldPosition(at);
  const e = (here.motion?.rig?.bones?.chest ?? h).matrixWorld.elements, up = clamp(e[9] / Math.hypot(e[8], e[9], e[10]) * 2 - 1);      // the chest, since the head turns with your look
  return { up, side: (at.x - x) * c - (at.z - z) * s, fore: (at.x - x) * s + (at.z - z) * c, y: at.y, eyes: own ?? EYES.map(v => v * k) };
}
// What you look at, for your head to turn to: a mirror and the others see where you look. far: whatever the distance.
export const lookedAt = lens => Object.assign(lens.getWorldDirection(seen).multiplyScalar(4).add(lens.position), { far: 99 });
// The middle of everybody else's head, [[x, y, z]], for the camera to stay out of. figures: those who are drawn.
export function heads(figures) { const out = []; for (const f of figures) { const h = f?.group.visible && f.bones?.head; if (h?.isObject3D) out.push(h.getWorldPosition(at).toArray().map((v, i) => i === 1 ? v + 0.09 * h.getWorldScale(dot3).y : v)); } return out; }
// After scene.updateMatrixWorld() and before the picture.
export function withoutHead(here) { const h = headBone(here); if (!h) return; dot.makeScale(1e-4, 1e-4, 1e-4).setPosition(at.setFromMatrixPosition(h.matrixWorld)); h.traverse(o => o.matrixWorld.copy(dot)); }
