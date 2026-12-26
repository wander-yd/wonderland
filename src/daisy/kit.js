// Daisy 房間三種佈置共用的零件。
// Shared by the three looks of Daisy's room. Inside: x 0.12 to 5.03, z 0.12 to 3.53.
// Windows: north x 1.6 to 3.4, west z 1.0 to 2.6. Door: east, z 1.75 to 2.65.
import { shapeKit, no } from '../room/kit.js';
export { no };
const F = 3, roof = x => 2.6 + x * 0.36;
export const WINE = 0x6b1f36, CRIMSON = 0xb01f4c, CHAR = 0x37303a, WALNUT = 0x4a3427, WALNUT2 = 0x61452f, BRASS = 0xc79a4e;

export function daisyKit(s) {
  const k = shapeKit(s), { box, puff } = k;
  // One colour over the plaster, with the windows and the door left out.
  const paint = (col, mat = 'plaster') => {
    const e = 0.006, q = (a, b, c, d) => s.face(a, b, c, d, mat, col, { cell: 0.22 });
    const N = (x0, x1, y0, y1) => { const z = 0.12 + e, t = y1 ?? null; q([x0, F + y0, z], [x1, F + y0, z], [x1, F + (t ?? roof(x1)), z], [x0, F + (t ?? roof(x0)), z]); };
    N(0.12, 1.6, 0); N(3.4, 5.03, 0); N(1.6, 3.4, 0, 0.9); N(1.6, 3.4, 2.1);
    const S = (x0, x1) => { const z = 3.53 - e; q([x1, F, z], [x0, F, z], [x0, F + roof(x0), z], [x1, F + roof(x1), z]); }; S(0.12, 2.6); S(2.6, 5.03);
    const W = (z0, z1, y0, y1) => { const x = 0.12 + e; q([x, F + y0, z1], [x, F + y0, z0], [x, F + y1, z0], [x, F + y1, z1]); }, h = roof(0.12); W(0.12, 1, 0, h); W(2.6, 3.53, 0, h); W(1, 2.6, 0, 0.9); W(1, 2.6, 2, h);
    const E = (z0, z1, y0, y1) => { const x = 5.03 - e; q([x, F + y0, z0], [x, F + y0, z1], [x, F + y1, z1], [x, F + y1, z0]); }, g = roof(5.03); E(0.12, 1.75, 0, g); E(2.65, 3.53, 0, g); E(1.75, 2.65, 2.1, g);
  };
  // The boards overhead and underfoot in their own colour. The beams stay as they are.
  const boards = (up, down) => { const e = 0.014; if (up) s.face([0.12, F + roof(0.12) - e, 0.12], [5.03, F + roof(5.03) - e, 0.12], [5.03, F + roof(5.03) - e, 3.53], [0.12, F + roof(0.12) - e, 3.53], 'ceiling', up, { cell: 0.24 }); if (down) s.face([0.12, F + 0.011, 3.53], [5.03, F + 0.011, 3.53], [5.03, F + 0.011, 0.12], [0.12, F + 0.011, 0.12], 'floor', down, { cell: 0.24 }); };
  // Pleated cloth. along 'z' hangs in the plane x = at, along 'x' in the plane z = at.
  const curtain = (along, at, a, b, y0, y1, col, dark) => { const n = Math.round((b - a) / 0.045); for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n + 0.004, d = 0.028 * Math.sin(i * 1.9), c = i % 3 === 1 ? dark : col; along === 'z' ? box(at - 0.03 + d, y0, u, at + 0.03 + d, y1, v, 'wool', c, { shade: false, cell: 0.5 }) : box(u, y0, at - 0.03 + d, v, y1, at + 0.03 + d, 'wool', c, { shade: false, cell: 0.5 }); } };
  // A row of book spines facing 'e' or 's'.
  const books = (face, at, a, b, y0, y1) => { const u = s.rnd(), l = (b - a) / 1.6, uv = [[u, 0], [u + l, 0], [u + l, 1], [u, 1]], p = face === 'e' ? [[at, F + y0, b], [at, F + y0, a], [at, F + y1, a], [at, F + y1, b]] : [[a, F + y0, at], [b, F + y0, at], [b, F + y1, at], [a, F + y1, at]]; s.face(...p, 'books', 0xffffff, { uv }); };
  // An open bookcase against the north wall.
  const caseN = (x0, x1, depth, h, body, edge, rows) => { box(x0 + 0.012, 0, 0.13, x1 - 0.012, h - 0.004, depth - 0.1, 'timber', body); const st = (h - 0.03) / rows; for (let i = 0; i <= rows; i++) box(x0 + 0.01, i * st, 0.13, x1 - 0.01, i * st + 0.03, depth - 0.004, 'timber', edge, no); for (const x of [x0, x1 - 0.03]) box(x, 0, 0.13, x + 0.03, h, depth, 'timber', edge, no); for (let i = 0; i < rows; i++) books('s', depth - 0.07, x0 + 0.03, x1 - 0.03, i * st + 0.03, (i + 1) * st - 0.03); };
  // The same against the west wall.
  const caseW = (z0, z1, depth, h, body, edge, rows) => { box(0.13, 0, z0 + 0.012, depth - 0.1, h - 0.004, z1 - 0.012, 'timber', body); const st = (h - 0.03) / rows; for (let i = 0; i <= rows; i++) box(0.13, i * st, z0 + 0.01, depth - 0.004, i * st + 0.03, z1 - 0.01, 'timber', edge, no); for (const z of [z0, z1 - 0.03]) box(0.13, 0, z, depth, h, z + 0.03, 'timber', edge, no); for (let i = 0; i < rows; i++) books('e', depth - 0.07, z0 + 0.03, z1 - 0.03, i * st + 0.03, (i + 1) * st - 0.03); };
  const wainscot = (h, body, trim) => { box(0.13, 0, 0.126, 5.02, h, 0.142, 'timber', body, no); box(0.13, 0, 3.508, 5.02, h, 3.524, 'timber', body, no); box(0.126, 0, 0.13, 0.142, h, 3.52, 'timber', body, no); box(5.008, 0, 0.13, 5.024, h, 1.64, 'timber', body, no); box(5.008, 0, 2.76, 5.024, h, 3.52, 'timber', body, no); box(0.13, h, 0.126, 5.02, h + 0.04, 0.165, 'timber', trim, no); box(0.13, h, 3.485, 5.02, h + 0.04, 3.524, 'timber', trim, no); for (let x = 0.5; x < 5; x += 0.42) { box(x, 0, 0.142, x + 0.04, h, 0.152, 'timber', trim, no); box(x, 0, 3.498, x + 0.04, h, 3.508, 'timber', trim, no); } };
  const rug = (x0, z0, x1, z1, base, tint) => { box(x0, 0, z0, x1, 0.015, z1, 'wool', base, no); s.face([x0, F + 0.02, z1], [x1, F + 0.02, z1], [x1, F + 0.02, z0], [x0, F + 0.02, z0], 'rug', tint, { uv: [[0, 0], [1.4, 0], [1.4, 1], [0, 1]], cell: 0.2 }); };
  const chair = (x, z, w, d, col, seat, turn = 'n') => { k.legs(x, z, x + w, z + d, 0, 0.44, 0.04, col); puff(x - 0.01, 0.42, z - 0.01, x + w + 0.01, 0.51, z + d + 0.01, 'wool', seat, 6); const b = { n: [x, z, x + w, z + 0.04], s: [x, z + d - 0.04, x + w, z + d], e: [x + w - 0.04, z, x + w, z + d] }[turn]; box(b[0], 0.5, b[1], b[2], 0.98, b[3], 'timber', col, no); };
  return { ...k, paint, boards, curtain, books, caseN, caseW, wainscot, rug, chair };
}

// Small things from her sheet: the tall black boots and the hoodie with the crimson lining.
export function herThings(THREE, k) {
  const { mat, add, box, cyl, ball, tex, F, G } = k;
  const boots = (x, z, turn = 0) => { const g = new THREE.Group(), m = mat(0x1d1a1f), sole = mat(0x100f12), st = mat(0xb9b5b5); const put = (geo, mm, a, b, c, r) => { const q = new THREE.Mesh(geo, mm); q.position.set(a, b, c); if (r) q.rotation.set(...r); g.add(q); };
    for (const s of [-0.085, 0.085]) { put(new THREE.BoxGeometry(0.1, 0.06, 0.27), sole, s, 0.03, 0.03); const toe = new THREE.SphereGeometry(1, 16, 12); toe.scale(0.052, 0.055, 0.12); put(toe, m, s, 0.09, 0.05); put(new THREE.CylinderGeometry(0.058, 0.048, 0.33, 18), m, s, 0.24, -0.04); for (const y of [0.16, 0.25, 0.34]) { put(new THREE.CylinderGeometry(0.06, 0.06, 0.022, 18), sole, s, y, -0.04); put(new THREE.BoxGeometry(0.02, 0.028, 0.008), st, s + 0.03, y, 0.012); } }
    g.position.set(x, F, z); g.rotation.y = turn; G.add(g); };
  // The long hoodie on a hook, seen from the front. (x, y, z) is the hook; turn is the way it faces, in radians.
  const hoodie = (x, y, z, turn = 0) => {
    const g = new THREE.Group(), m = mat(0x3d343b), fold = mat(0x2f272e), rib = mat(0x2a2329), r = mat(0xb01f4c), dim = mat(0x7d1838), zip = mat(0xcfcaca);
    const cloth = (pts, mm, d, z0, bevel = 0.02) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new THREE.Vector2(...p))); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 5 }), mm); o.position.z = z0; g.add(o); return o; };
    const flat = (pts, mm, z0) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }), mm); o.position.z = z0; g.add(o); };
    for (const e of [-1, 1]) { const f = p => p.map(([a, b]) => [a * e, b]);
      cloth(f([[0.17, -0.1], [0.24, -0.13], [0.3, -0.3], [0.37, -0.56], [0.36, -0.7], [0.29, -0.74], [0.22, -0.6], [0.2, -0.35]]), m, 0.05, 0.0, 0.026);
      cloth(f([[0.355, -0.74], [0.295, -0.77], [0.3, -0.83], [0.355, -0.815]]), rib, 0.03, 0.01, 0.014); flat(f([[0.365, -0.815], [0.295, -0.835], [0.295, -0.85], [0.365, -0.83]]), r, 0.055);
      flat(f([[0.262, -0.17], [0.274, -0.17], [0.352, -0.56], [0.345, -0.7], [0.33, -0.7], [0.336, -0.56]]), r, 0.077);
      flat(f([[0.13, -0.5], [0.145, -0.505], [0.1, -0.65], [0.085, -0.645]]), r, 0.095); flat(f([[0.2, -0.25], [0.205, -0.25], [0.16, -0.42], [0.15, -0.42]]), fold, 0.095); flat(f([[0.21, -0.6], [0.215, -0.61], [0.13, -0.72], [0.12, -0.715]]), fold, 0.095);
      flat(f([[0.2, -0.78], [0.232, -0.78], [0.262, -1.32], [0.236, -1.35], [0.222, -1.3]]), e > 0 ? r : dim, 0.03); }
    cloth([[-0.06, -0.06], [0.06, -0.06], [0.2, -0.1], [0.22, -0.3], [0.26, -0.6], [0.24, -0.74], [0, -0.76], [-0.24, -0.74], [-0.26, -0.6], [-0.22, -0.3], [-0.2, -0.1]], m, 0.05, 0.02, 0.024);
    flat([[-0.24, -0.735], [0.24, -0.735], [0.225, -0.82], [-0.225, -0.82]], rib, 0.07); flat([[-0.225, -0.735], [0.225, -0.735], [0.22, -0.82], [-0.22, -0.82]], rib, 0.04);
    cloth([[0, 0.05], [0.1, 0.0], [0.15, -0.1], [0.1, -0.2], [0, -0.25], [-0.1, -0.2], [-0.15, -0.1], [-0.1, 0.0]], m, 0.05, 0.045, 0.026); cloth([[0, 0.02], [0.07, -0.02], [0.105, -0.1], [0.06, -0.17], [0, -0.215], [-0.06, -0.17], [-0.105, -0.1], [-0.07, -0.02]], r, 0.012, 0.113, 0.006); cloth([[0, -0.01], [0.045, -0.035], [0.07, -0.1], [0.04, -0.15], [0, -0.18], [-0.04, -0.15], [-0.07, -0.1], [-0.045, -0.035]], dim, 0.006, 0.131, 0.002);
    flat([[-0.005, -0.25], [0.005, -0.25], [0.005, -0.82], [-0.005, -0.82]], zip, 0.095); for (const e of [-1, 1]) flat([[e * 0.045 - 0.003, -0.22], [e * 0.045 + 0.003, -0.22], [e * 0.05 + 0.003, -0.36], [e * 0.05 - 0.003, -0.36]], zip, 0.128);
    const star = (cx, cy, q) => flat([[cx, cy + q], [cx + q * 0.16, cy + q * 0.2], [cx + q * 0.5, cy], [cx + q * 0.16, cy - q * 0.2], [cx, cy - q], [cx - q * 0.16, cy - q * 0.2], [cx - q * 0.5, cy], [cx - q * 0.16, cy + q * 0.2]], mat(0x8d7f88), 0.095); star(-0.1, -0.42, 0.045);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16), mat(0x9a9498)); hook.position.set(0, 0.075, 0.05); g.add(hook);
    g.position.set(x, F + y - 0.08, z); g.rotation.y = turn; G.add(g);
  };
  return { boots, hoodie };
}
