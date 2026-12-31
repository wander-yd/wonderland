// 床和枕頭被身體壓下去多少，還有身體旁邊的淡影。
// How the bed gives way under somebody: how low and how high their body lies at every place of the grid (bed.js), how far the bed goes down there, soft all round, and the shade on it.
import { N, NX, NZ, X0, Z0, CELL, read, outside, paint } from './bed.js';
import { turnsOf, go } from './still.js';

// 可以改：DARK 是身體旁邊的影子多深（近的、遠的），0 是沒有影子。
const DARK = [0.34, 0.3], MOST = 0.62, GAP = 0.004, SOFT = 70, HEM = 0.04;      // HEM: metres from the edge of the mattress where cloth ends
const LOOSE = /^(ink|hem|underhem|hair|inner|slit|braid|halo|glow|wing|flow|flat|ribbon|strap8|pink8|toy)/, HANGS = /^(skirt|hem|cuff)/;

// place: { x, y, z, facing } of the bed in the world. mid: from the world into the frame of the bed, and back.
export function frameOf(place) {
  const s = Math.sin(place.facing), c = Math.cos(place.facing); return { x: (x, z) => (x - place.x) * c - (z - place.z) * s, z: (x, z) => (x - place.x) * s + (z - place.z) * c, y: place.y, sin: s, cos: c };
}
// Paints everything drawn of a figure into low and top. hangs: only what hangs loose (true), or only the rest (false).
export function* bodyOn(maps, group, still, frame, flat, hangs) {
  const list = []; group.traverse(m => { if (m.isSkinnedMesh && m.visible && m.geometry.index && !LOOSE.test(m.name)) list.push(m); }); const { low, top } = maps, x = [0, 0, 0], y = [0, 0, 0], z = [0, 0, 0], put = (k, h) => { if (h < low[k] && h > flat - 0.25) low[k] = h; if (h > top[k]) top[k] = h; };
  for (const m of list) {
    const loose = m.skeleton.bones.map(b => HANGS.test(b.name)), { position: P, skinIndex: I, skinWeight: W } = m.geometry.attributes, hung = m.geometry.attributes.loose, some = loose.includes(true) || !!hung; if (hangs && !some) continue;
    // A lining is drawn a little further off than it is (push in src/people/figure.js, sink, far in the closet), so the bed keeps that much more away from it, and more still because it is looked at aslant.
    const off = (m.userData.look?.push ?? 0) * 1.7, M = yield* turnsOf(m, still), q = new Float32Array(P.count * 3), hang = new Uint8Array(P.count), lies = still.lies.get(m); yield;
    for (let i = 0; i < P.count; i++) { if (i % 4000 === 3999) yield; if (lies) for (let k = i * 3; k < i * 3 + 3; k++) q[k] = lies[k]; else go(M, i, P.getX(i), P.getY(i), P.getZ(i), q, i * 3); const wx = q[i * 3], wz = q[i * 3 + 2]; q[i * 3] = frame.x(wx, wz); q[i * 3 + 1] -= frame.y + off; q[i * 3 + 2] = frame.z(wx, wz); if (some) { let w = hung?.getX(i) > 0.02 ? 1 : 0; for (let k = 0; k < 4; k++) if (loose[I.getComponent(i, k)]) w += W.getComponent(i, k); if (w > 0.3) hang[i] = 1; } } yield;
    const ix = m.geometry.index.array; for (let t = 0; t < ix.length; t += 3) {
      if (t % 9000 === 8997) yield; const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (some && !!(hang[a] || hang[b] || hang[c]) !== hangs) continue;
      x[0] = q[a * 3]; y[0] = q[a * 3 + 1]; z[0] = q[a * 3 + 2]; x[1] = q[b * 3]; y[1] = q[b * 3 + 1]; z[1] = q[b * 3 + 2]; x[2] = q[c * 3]; y[2] = q[c * 3 + 1]; z[2] = q[c * 3 + 2]; paint(x, y, z, put, 0.01);
    }
    yield;
  }
}
export const maps = () => ({ low: new Float32Array(N).fill(9), top: new Float32Array(N).fill(-9) });

// The bed as it lies now: never above the body, and soft round it. Only what belongs to the mattress and the pillows goes down.
export function* press({ H: H0, flat }, low, soft = SOFT) {
  const H = H0.slice(), on = new Uint8Array(N), next = new Float32Array(N), least = flat - 0.1; let a0 = NX, a1 = 0, b0 = NZ, b1 = 0;
  for (let k = 0; k < N; k++) if (H0[k] > least) { on[k] = 1; if (low[k] < H0[k]) { H[k] = Math.min(H[k], low[k] - GAP); const i = k % NX, j = (k - i) / NX; a0 = Math.min(a0, i); a1 = Math.max(a1, i); b0 = Math.min(b0, j); b1 = Math.max(b1, j); } }
  a0 = Math.max(1, a0 - 40); a1 = Math.min(NX - 2, a1 + 40); b0 = Math.max(1, b0 - 40); b1 = Math.min(NZ - 2, b1 + 40);
  for (let r = 0; r < soft; r++) {
    next.set(H); if (r % 2) yield;
    for (let j = b0; j <= b1; j++) for (let i = a0, k = j * NX + a0; i <= a1; i++, k++) { if (!on[k]) continue; const h = H0[k]; const s = (on[k - 1] ? next[k - 1] - H0[k - 1] : 0) + (on[k + 1] ? next[k + 1] - H0[k + 1] : 0) + (on[k - NX] ? next[k - NX] - H0[k - NX] : 0) + (on[k + NX] ? next[k + NX] - H0[k + NX] : 0), d = h + s * 0.2325, l = low[k] - GAP; H[k] = d < l ? d < h ? d : h : l < h ? l : h; }
  }
  return H;
}
export function* shadeOf({ H: H0, flat }, H, low) {
  let S = new Float32Array(N); for (let k = 0; k < N; k++) if (low[k] < 8 && H0[k] > flat - 0.1) S[k] = Math.exp(-Math.max(0, low[k] - H[k] - GAP) / 0.045);
  const blur = (S, r) => {
    const T = new Float32Array(N), U = new Float32Array(N), n = 2 * r + 1;
    for (let j = 0; j < NZ; j++) { let a = 0; for (let i = -r; i < NX; i++) { a += (i + r < NX ? S[j * NX + i + r] : 0) - (i - r - 1 >= 0 ? S[j * NX + i - r - 1] : 0); if (i >= 0) T[j * NX + i] = a / n; } }
    for (let i = 0; i < NX; i++) { let a = 0; for (let j = -r; j < NZ; j++) { a += (j + r < NZ ? T[(j + r) * NX + i] : 0) - (j - r - 1 >= 0 ? T[(j - r - 1) * NX + i] : 0); if (j >= 0) U[j * NX + i] = a / n; } } return U;
  };
  const near = blur(blur(S, 2), 2); yield; const wide = blur(blur(S, 6), 6); yield; for (let k = 0; k < N; k++) S[k] = 1 - Math.min(MOST, DARK[0] * near[k] + DARK[1] * wide[k]); return S;
}

// Heights of the pressed bed for what lies down on it, in the world. low: where the body is, for hair that lies beside it and under it.
// edges: from bed.js. cloth.inside(p) keeps a skirt on the bed, so that it does not hang out under the blanket.
export function floorsOf(frame, H, low, edges = []) {
  const under = (u, v) => { const i = Math.floor((u - X0) / CELL), j = Math.floor((v - Z0) / CELL); if (i < 0 || j < 0 || i > NX - 2 || j > NZ - 2) return null; const k = j * NX + i; return low[k] > 8 || low[k + 1] > 8 || low[k + NX] > 8 || low[k + NX + 1] > 8 ? null : read(low, u, v); };
  // Under the body cloth may go a little deeper: it lies between them and the bed, which gives way to it afterwards.
  const cloth = (x, z) => { const u = frame.x(x, z), v = frame.z(x, z); return frame.y + (outside(u, v) ? 0 : Math.max(0, read(H, u, v) - (under(u, v) === null ? 0 : 0.03))); };
  cloth.inside = p => { for (const o of edges) { const over = ((o.x ?? o.z) - (o.x !== undefined ? frame.x(p.x, p.z) : frame.z(p.x, p.z))) * o.side + HEM; if (over <= 0) continue; const l = Math.min(over, 0.03) * o.side, [x, z] = o.x !== undefined ? [frame.cos, -frame.sin] : [frame.sin, frame.cos]; p.x += x * l; p.z += z * l; } };
  return { cloth,
    hair: (x, z, y) => { const u = frame.x(x, z), v = frame.z(x, z); if (outside(u, v)) return frame.y; const l = under(u, v), s = Math.max(0, read(H, u, v)); return frame.y + (l === null ? s : y - frame.y > l + 0.02 ? -9 : Math.min(l - 0.03, s - 0.01)); },
    pinned: (x, y, z) => { const l = under(frame.x(x, z), frame.z(x, z)); return l !== null && y - frame.y < l + 0.035; } };
}
