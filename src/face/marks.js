// 畫面上哪裏是臉、哪裏是頭髮的記號，給要疊在上面的東西用。
// Marks in the stencil buffer that say what a point of the picture shows, for what is laid over it later (fringe.js, through.js). src/hint.js uses the bit 1.
import * as THREE from 'three';
export const HAIR = 0x40, FACE = 0x20;
// The material sets this mark where it is drawn, or takes it away. Other marks of the same material stay as they are.
export function mark(m, bit, on) {
  const mine = m.stencilWrite ? m.stencilWriteMask : 0;
  Object.assign(m, { stencilWrite: true, stencilWriteMask: mine | bit, stencilRef: m.stencilRef & ~bit | (on ? bit : 0), stencilZPass: THREE.ReplaceStencilOp });
}
// The material leaves this mark alone again.
export function unmark(m, bit) { m.stencilWriteMask &= ~bit; m.stencilRef &= ~bit; if (!m.stencilWriteMask) m.stencilWrite = false; }
