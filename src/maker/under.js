// 沒有上衣的素體，在這裏加上一件打底。
// A plain top for a base body that has none: the body's own surface, a little further out, in the colour of the shorts.
import { unpack, bytes, text, pack } from './body.js';
export function plainTop(data) {
  const skin = data.parts.find(p => p.name === 'skin'), shorts = data.parts.find(p => p.name === 'shorts'), P = unpack(skin), N = new Int8Array(bytes(skin.nor).buffer), n = P.length / 3, J = bytes(skin.joint), W = bytes(skin.weight), names = data.bones.map(b => b.name), I = n < 65536 ? new Uint16Array(bytes(skin.idx).buffer) : new Uint32Array(bytes(skin.idx).buffer);
  const arm = data.bones.find(b => b.name === 'upperArmL').at, hips = data.bones.find(b => b.name === 'hips').at[1], ok = new Uint8Array(n), colour = bytes(shorts.col).slice(0, 3), col = new Uint8Array(n * 3), keep = [];
  for (let i = 0; i < n; i++) { let on = 0; for (let c = 0; c < 4; c++) if (/^(upperArm|lowerArm|hand|head)/.test(names[J[i * 4 + c]])) on += W[i * 4 + c]; const [x, y] = [Math.abs(P[i * 3]), P[i * 3 + 1]]; ok[i] = on < 130 && x < arm[0] * 0.86 && y > hips - 0.02 && y < arm[1] + 0.03 - Math.max(0, 0.05 - x) * 0.6 ? 1 : 0; for (let a = 0; a < 3; a++) { P[i * 3 + a] += N[i * 3 + a] / 127 * 0.004; col[i * 3 + a] = colour[a]; } }
  for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) keep.push(I[i], I[i + 1], I[i + 2]);
  const top = { ...skin, name: 'top', look: { ...shorts.look }, col: text(col), idx: text(I.constructor.from(keep)) }; pack(top, P); data.parts.push(top); return data;
}
