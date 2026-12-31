// 每個人的頭和頭髮外面包一層看不見的皮，摸頭的手貼着它走；不管是什麼髮型都量得到。
// A coarse skin wrapped round somebody's head and hair, for a hand that strokes them (src/life/pat.js). It is measured on whatever hair they have on, so a new one needs nothing here.
// Seen from the middle of the head every direction gets one point, the outermost one that is drawn there; under the head only where hair hangs. Each point hangs on the same bones as the hair under it, so it swings along.
// The way over it, and where a ray meets it, comes from src/lumo/hide.js.
//
//   const crown = createCrown(figure, springs)      figure: { group, bones, at } as src/people/figure.js makes it; springs: theirs, or null
//   crown.hide                                      as for Lumo
//   crown.path                                      { front, back, down: { L, R } }  spots on it as it was modelled: over the forehead, the back of the head, and where the hair on that side ends
//   crown.top                                       how high the head is, as modelled
import * as THREE from 'three';
import { createHide } from '../lumo/hide.js';
import { D } from '../maths.js';

// 可以改：ROUND 是繞頭一圈量幾個點，STEP 是垂下的頭髮每隔幾公尺量一次。
const ROUND = 32, STEP = 0.024, UP = [78, 66, 54, 42, 30, 18, 6];      // UP: degrees over the middle of the head
const SKIN = /^(face|portrait|ear|flat|neck|skin|body)$/, LINES = /(^ink|Line)$/;
// 可以改：FACE 是臉的兩邊各幾度，BROW 是臉上方幾度以下，手不會放上去。
const FACE = 58, BROW = 26;

export function createCrown({ group, bones, at }, springs = null) {
  const hair = new Set((springs?.all ?? []).filter(b => b.c.hair || b.c.long).map(b => b.bone.name)), ours = new Set(['head', ...hair]), found = [], p = new THREE.Vector3(), q = new THREE.Vector3(); let top = -Infinity, back = Infinity, front = -Infinity;
  // Everything that is drawn and hangs on the head or in the hair: its corners and the middles of its triangles, so that long thin ones leave no gaps.
  group.traverse(o => {
    if (!o.isSkinnedMesh || !o.visible || LINES.test(o.name)) return; const { position: P, skinIndex: J, skinWeight: W } = o.geometry.attributes, names = o.skeleton.bones.map(b => b.name), index = o.geometry.index?.array, skin = SKIN.test(o.name), on = new Uint8Array(P.count);
    const add = (p, v) => { found.push({ x: p.x, y: p.y, z: p.z, v, J, W, skin }); };
    for (let v = 0; v < P.count; v++) { let k = 0; for (let e = 1; e < 4; e++) if (W.getComponent(v, e) > W.getComponent(v, k)) k = e; const name = names[J.getComponent(v, k)]; if (!ours.has(name)) continue; on[v] = 1; add(p.fromBufferAttribute(P, v), v); if (name === 'head' || !hair.has(name)) { top = Math.max(top, p.y); } if (p.y > at.head.y + 0.09) { back = Math.min(back, p.z); front = Math.max(front, p.z); } }
    if (index && !skin) for (let i = 0; i < index.length; i += 3) if (on[index[i]] && on[index[i + 1]] && on[index[i + 2]]) { p.fromBufferAttribute(P, index[i]); p.add(q.fromBufferAttribute(P, index[i + 1])).add(q.fromBufferAttribute(P, index[i + 2])).divideScalar(3); add(p, index[i]); }
  });
  if (top === -Infinity) for (const o of found) top = Math.max(top, o.y); const mid = new THREE.Vector3(at.head.x, at.head.y + 0.55 * (top - at.head.y), (back + front) / 2);
  // rows[r][a]: the outermost point there. r: first round the head from the top, then down the hair.
  const rows = [], put = (r, a, far, o) => { const row = rows[r] ??= Array(ROUND).fill(null); if (!row[a] || far > row[a].far) row[a] = { far, o }; };
  for (const o of found) {
    const x = o.x - mid.x, y = o.y - mid.y, z = o.z - mid.z, flat = Math.hypot(x, z), a = Math.round(Math.atan2(x, z) / (2 * Math.PI) * ROUND + ROUND) % ROUND;
    if (y >= 0) { const up = Math.atan2(y, flat) / D, r = UP.reduce((n, u, i) => Math.abs(u - up) < Math.abs(UP[n] - up) ? i : n, 0); if (up < 86) put(r, a, Math.hypot(flat, y), o); } else if (!o.skin && flat > 0.03) put(UP.length + Math.floor(-y / STEP), a, flat, o);
  }
  // Round the head there are no gaps; under it a gap of one point is closed.
  for (let r = 0; r < rows.length; r++) { const row = rows[r] ??= Array(ROUND).fill(null), was = row.slice(); for (let a = 0; a < ROUND; a++) if (!was[a]) for (let k = 1; k <= (r < UP.length ? ROUND / 2 : 1) && !row[a]; k++) { const l = was[(a - k + ROUND) % ROUND], m = was[(a + k) % ROUND]; if (r < UP.length ? l || m : l && m) row[a] = l && m ? { far: (l.far + m.far) / 2, o: l.o } : l ?? m; } }
  // Hair that belongs to one row only, or begins again further down, is left out: no hand gets there over the hair.
  for (let r = UP.length; r < rows.length; r++) for (let a = 0; a < ROUND; a++) if (rows[r][a] && ![0, 1, -1].some(k => rows[r - 1][(a + k + ROUND) % ROUND])) rows[r][a] = null;
  const even = rows.map((row, r) => row.map((c, a) => { if (!c) return 0; let sum = c.far * 4, n = 4; for (const [i, k] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const o = rows[r + i]?.[(a + k + ROUND) % ROUND]; if (o && Math.abs(o.far - c.far) < 0.05 && (r + i < UP.length) === (r < UP.length)) { sum += o.far; n++; } } return sum / n; }));
  const position = [], skinIndex = [], skinWeight = [], ids = [], add = (x, y, z, o) => { position.push(x, y, z); for (let k = 0; k < 4; k++) { skinIndex.push(o.J.getComponent(o.v, k)); skinWeight.push(o.W.getComponent(o.v, k)); } return position.length / 3 - 1; };
  let over = null; for (const o of found) if (Math.hypot(o.x - mid.x, o.z - mid.z) < 0.035 && (!over || o.y > over.y)) over = o; over ??= found.reduce((a, b) => b.y > a.y ? b : a);
  const pole = add(mid.x, over.y, mid.z, over);
  rows.forEach((row, r) => { ids[r] = row.map((c, a) => { if (!c) return -1; const w = a / ROUND * 2 * Math.PI, far = even[r][a], up = UP[r] * D, flat = r < UP.length ? Math.cos(up) * far : far; return add(mid.x + Math.sin(w) * flat, mid.y + (r < UP.length ? Math.sin(up) * far : -(r - UP.length + 0.5) * STEP), mid.z + Math.cos(w) * flat, c.o); }); });
  const index = [], tri = (a, b, c) => { if (a >= 0 && b >= 0 && c >= 0) index.push(a, b, c); };
  for (let a = 0; a < ROUND; a++) { const b = (a + 1) % ROUND; tri(pole, ids[0][a], ids[0][b]); for (let r = 1; r < rows.length; r++) { const [p, q, s, t] = [ids[r - 1][a], ids[r - 1][b], ids[r][a], ids[r][b]]; if (p >= 0 && t >= 0) { tri(p, s, t); tri(p, t, q); } else { tri(p, s, q); tri(q, s, t); } } }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4)); geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4)); geometry.setIndex(index); geometry.computeVertexNormals();
  let skeleton = null; group.traverse(o => { if (o.isSkinnedMesh) skeleton ??= o.skeleton; });
  const angle = p => Math.abs(Math.atan2(p.x - mid.x, p.z - mid.z)) / D, up = p => Math.atan2(p.y - mid.y, Math.hypot(p.x - mid.x, p.z - mid.z)) / D;
  const hide = createHide({ meshes: { body: { geometry, skeleton } } }, () => ({ no: p => angle(p) < FACE && up(p) < BROW, far: () => 1 }));
  // Where hair ends on one side of the back.
  const end = s => { const best = [mid.x + s * 0.03, mid.y, back]; for (let r = UP.length; r < rows.length; r++) for (const k of [4, 3, 5, 2]) { const i = ids[r][(ROUND / 2 - s * k + ROUND) % ROUND]; if (i >= 0) { best.splice(0, 3, ...position.slice(i * 3, i * 3 + 3)); break; } } return best; };
  const spot = (a, r) => { const i = ids[r][(a + ROUND) % ROUND]; return position.slice(i * 3, i * 3 + 3); };
  return { hide, geometry, mid, top, hair, path: { front: spot(0, 1), back: spot(ROUND / 2, 2), down: { L: end(1), R: end(-1) } } };
}
