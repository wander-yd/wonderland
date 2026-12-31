// 臉在畫面上有多大、從正面看不看得見：看不見就不用畫，遠的時候畫小張就夠。
// How large a face is in the picture, and whether anybody sees its front, so that no more of it is painted than can be seen.
// The camera walks behind you, so most of the time nobody sees your face at all; in the middle of a phone screen it is about eighty points high.
//
//   const seen = createSeen(fig)      fig: what buildFigure returns. It listens while its face is drawn, on the screen or in a mirror
//   seen.take()                       points of the picture from top to bottom of the painted face, the most since it was asked last; 0 when no picture showed it
//                    When nothing was drawn at all since then, as in a test that only lets time pass, nobody can tell, and it counts as close by
//   pictures.n         goes up with every picture of the house (src/main.js)
//   sheetFor(tall, whole, now)        which share of the whole painting is enough for that. now: the share in use, so that it doesn't jump to and fro at a border
import * as THREE from 'three';

// 可以改：臉可以畫成幾種大小，1 是原本的大小（1024 x 1223 點）。
export const SHARES = [0.125, 0.25, 0.5, 1];
export const pictures = { n: 0 };
const SIDE = -0.25, EDGE = 1.25, ROOM = 0.8;       // how far behind the cheeks one still sees something of a face; how far outside the picture its middle may be; when a smaller one is taken again

export const sheetFor = (tall, whole, now = 0) => { const enough = SHARES.find(k => whole * k >= tall) ?? 1; return enough < now && whole * enough * ROOM < tall ? now : enough; };

const eye = new THREE.Vector3(), front = new THREE.Vector3(), at = new THREE.Vector3(), view = new THREE.Vector4();
// The height of the face in points of the picture, 0 when it looks away or is outside it. metres: how high the painted face is. points: how high the picture is.
export function tallIn(head, camera, metres, points) {
  at.setFromMatrixPosition(head); eye.setFromMatrixPosition(camera.matrixWorld).sub(at); front.setFromMatrixColumn(head, 2); if (front.dot(eye) < SIDE * eye.length() * front.length()) return 0;
  at.applyMatrix4(camera.matrixWorldInverse); const far = -at.z; if (far < 0.02) return 0; const e = camera.projectionMatrix.elements, x = (e[0] * at.x + e[8] * at.z) / far, y = (e[5] * at.y + e[9] * at.z) / far, wide = metres * Math.abs(e[5]) / far;
  return Math.abs(x) > EDGE + wide || Math.abs(y) > EDGE + wide ? 0 : wide * points / 2;
}

export function createSeen(fig) {
  const face = fig.group.children.find(o => o.isSkinnedMesh && o.name === 'face'), { position: p, uv } = face.geometry.attributes, first = face.onBeforeRender; let tall = 0, since = pictures.n, lo = Infinity, hi = -Infinity, top = Infinity, low = -Infinity;
  for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); top = Math.min(top, uv.getY(i)); low = Math.max(low, uv.getY(i)); }
  const metres = (hi - lo) / Math.max(0.01, low - top);
  face.onBeforeRender = function (renderer, scene, camera, ...more) { first.call(this, renderer, scene, camera, ...more); tall = Math.max(tall, tallIn(fig.bones.head.matrixWorld, camera, metres, renderer.getCurrentViewport(view).w)); };
  return { metres, take() { const t = tall || (since === pictures.n ? Infinity : 0); tall = 0; since = pictures.n; return t; } };
}
