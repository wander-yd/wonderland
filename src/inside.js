// 第一人稱時看見自己的身體：頭不畫，其他照畫。鏡子裏的你還是完整的。
// Your own body through your own eyes: everything but the head, which would be all you see. A mirror shows the whole of you, because its picture comes first.
// The head is not removed: for this one picture its joints are drawn together into a point inside the neck, with the hair and whatever hangs on it. The next step puts them back by itself.
import * as THREE from 'three';

// 可以改：FAR 是頭離鏡頭多遠時（公尺）就不畫身體，免得從身體裏面看出去。
const FAR = 0.34, at = new THREE.Vector3(), dot = new THREE.Matrix4();
// here: who you are now (cast.now.here). Their head, or null when they have none that can be told apart.
// A model you brought has bones of its own, and those of the motion only lead them (src/guest/figure.js).
const led = here => here?.motion?.rig?.bones?.head ?? null;
export const headBone = here => { const own = here?.figure?.bones?.head; return own?.isObject3D ? own : led(here); };
// Whether your eyes are where the head is, so that you look out of it and not through the body.
export function fits(here, lens) { const h = headBone(here); return !!h && h.getWorldPosition(at).distanceTo(lens.position) < FAR; }
// Where the head is now, for the camera of the next picture: how far before the middle of you, towards where your body faces, how high, and how far the face looks up, 1 for somebody flat on their back. Null without a head.
export function skull(here, { x, z, facing }) { const h = headBone(here); if (!h) return null; h.getWorldPosition(at); const e = led(here)?.matrixWorld.elements ?? h.matrixWorld.elements, up = Math.max(0, e[9] / Math.hypot(e[8], e[9], e[10])); return { up, fore: (at.x - x) * Math.sin(facing) + (at.z - z) * Math.cos(facing), y: at.y }; }
// After scene.updateMatrixWorld() and before the picture.
export function withoutHead(here) { const h = headBone(here); if (!h) return; dot.makeScale(1e-4, 1e-4, 1e-4).setPosition(at.setFromMatrixPosition(h.matrixWorld)); h.traverse(o => o.matrixWorld.copy(dot)); }
