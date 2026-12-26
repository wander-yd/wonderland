// 遊戲室五種佈置共用的零件。
// Shared by the looks of the game room. Inside: x 0.12 to 5.03, z 0.12 to 5.23, ceiling at 2.8.
// Windows: north x 1.6 to 3.4, west z 1.5 to 3.3, both from 0.9 to 2.2. Open to the living room (east, from z 3) and to the pet corner (south, from x 4).
import { shapeKit } from '../room/kit.js';
export const no = { shade: false };
export const floor = 0;                               // every look says so: this room is downstairs
export const down = list => list.map(b => ({ f: 0, ...b }));

const TOP = 2.8, E = 0.006;
export function gameKit(s) {
  const k = shapeKit(s, 0), { box, puff } = k;
  // One colour over the plaster from y0 up to y1, with the windows left out.
  const paint = (col, y0 = 0, y1 = TOP, mat = 'plaster') => {
    const q = (a, b, c, d) => s.face(a, b, c, d, mat, col, { cell: 0.2 });
    const strip = (put, a, b, hole) => {
      if (!hole) return put(a, b, y0, y1); const [p, r] = hole; put(a, p, y0, y1); put(r, b, y0, y1);
      if (y0 < 0.9) put(p, r, y0, Math.min(0.9, y1)); if (y1 > 2.2) put(p, r, Math.max(2.2, y0), y1);
    };
    strip((a, b, u, v) => { const z = 0.12 + E; q([a, u, z], [b, u, z], [b, v, z], [a, v, z]); }, 0.12, 5.03, [1.6, 3.4]);
    strip((a, b, u, v) => { const x = 0.12 + E; q([x, u, b], [x, u, a], [x, v, a], [x, v, b]); }, 0.12, 5.23, [1.5, 3.3]);
    strip((a, b, u, v) => { const x = 5.03 - E; q([x, u, a], [x, u, b], [x, v, b], [x, v, a]); }, 0.12, 3);
    strip((a, b, u, v) => { const z = 5.23 - E; q([b, u, z], [a, u, z], [a, v, z], [b, v, z]); }, 0.12, 4);
  };
  // The ceiling and its four beams, and the floor with an edge where the room opens, in their own colours.
  const ceiling = (col, beam) => {
    s.face([0.12, TOP - 0.008, 0.12], [5.05, TOP - 0.008, 0.12], [5.05, TOP - 0.008, 5.23], [0.12, TOP - 0.008, 5.23], 'ceiling', col, { cell: 0.24 });
    for (const z of [0.67, 1.82, 2.97, 4.12]) box(0.12, 2.662, z - 0.078, 5.04, 2.795, z + 0.078, 'timber', beam, no);
  };
  const ground = (col, mat, edge) => {
    s.face([0.12, 0.012, 5.27], [5.06, 0.012, 5.27], [5.06, 0.012, 0.12], [0.12, 0.012, 0.12], mat, col, { cell: 0.22 });
    box(5.03, 0, 3.07, 5.1, 0.018, 5.3, 'timber', edge, no); box(4.0, 0, 5.24, 5.1, 0.018, 5.31, 'timber', edge, no);
  };
  // Hides the books of the low case on this side.
  const panel = (col, mat = 'plain') => { box(0.12, 0, 5.115, 3.93, 1.13, 5.16, mat, col, no); box(0.12, 1.1, 5.115, 3.93, 1.135, 5.23, mat, col, no); };
  // Things that stand against a wall are described from the front: u to the right, y up, d out from the wall.
  // turn: the way the front faces, in quarter turns from south: 0 south, 1 east, 2 north, -1 west.
  const stand = (x, z, turn) => {
    const c = [1, 0, -1, 0][turn & 3], n = [0, 1, 0, -1][turn & 3], at = (u, y, d) => [x + u * c + d * n, y, z - u * n + d * c];
    const span = (u0, d0, u1, d1) => { const a = at(u0, 0, d0), b = at(u1, 0, d1); return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])]; };
    // a side profile of four corners [d, y]: back below, front below, front above, back above
    const wedge = (u0, u1, [bl, fl, fu, bu], mat, col) => s.hexa([at(u0, bl[1], bl[0]), at(u1, bl[1], bl[0]), at(u1, fl[1], fl[0]), at(u0, fl[1], fl[0]), at(u0, bu[1], bu[0]), at(u1, bu[1], bu[0]), at(u1, fu[1], fu[0]), at(u0, fu[1], fu[0])], mat, col);
    return { at, wedge,
      box: (u0, y0, d0, u1, y1, d1, mat, col, o) => { const [a, b, e, f] = span(u0, d0, u1, d1); s.box(a, y0, b, e, y1, f, mat, col, o); },
      puff: (u0, y0, d0, u1, y1, d1, mat, col, r, n) => { const [a, b, e, f] = span(u0, d0, u1, d1); s.puff(a, y0, b, e, y1, f, mat, col, r, n); } };
  };
  return { ...k, paint, ceiling, ground, panel, stand };
}

// For props(): things that give light themselves, and moving screens.
export function lights(THREE, { G, tex }) {
  const pos = [], col = [], idx = [], soft = { pos: [], col: [], uv: [], idx: [] };
  const v = new THREE.Vector3(), whole = new THREE.Matrix4();
  // a glowing bar; c is its colour, above 1 is brighter than paint can be
  const bar = (x, y, z, w, h, d, c, m = whole) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), at = pos.length / 3, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(...c); } for (const i of g.index.array) idx.push(i + at); g.dispose();
  };
  // the soft light around it: a flat glow, w by h, turned about y
  const halo = (x, y, z, w, h, turn, c, m = whole) => {
    const at = soft.pos.length / 3, a = Math.cos(turn), b = -Math.sin(turn);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x + i * a * w / 2, y + j * h / 2, z + i * b * w / 2).applyMatrix4(m); soft.pos.push(v.x, v.y, v.z); soft.col.push(...c); soft.uv.push((i + 1) / 2, (j + 1) / 2); }
    soft.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const shape = (p, c, i, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(i); return g; };
  function done() {
    if (idx.length) G.add(new THREE.Mesh(shape(pos, col, idx), new THREE.MeshBasicMaterial({ vertexColors: true })));
    if (!soft.idx.length) return;
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createImageData(64, 64);
    for (let i = 0; i < 4096; i++) { const x = (i % 64 - 31.5) / 32, y = ((i >> 6) - 31.5) / 32, a = Math.max(0, 1 - x * x) ** 2 * Math.max(0, 1 - y * y) ** 2; d.data.set([a * 255, a * 255, a * 255, 255], i * 4); } g.putImageData(d, 0, 0);
    const m = new THREE.Mesh(shape(soft.pos, soft.col, soft.idx, soft.uv), new THREE.MeshBasicMaterial({ map: tex(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 3; G.add(m);
  }
  return { bar, halo, done };
}

// One picture that holds several screens. draw(g, i, t) paints screen i, w by h, at time t; at(i) is a flat piece showing it.
export function screens(THREE, { tex }, { w, h, across, count, draw, fps = 8 }) {
  const c = document.createElement('canvas'), rows = Math.ceil(count / across); c.width = w * across; c.height = h * rows; const g = c.getContext('2d'), map = tex(c), m = new THREE.MeshBasicMaterial({ map }); m.userData.own = true; let last = -9;   // own: it stays bright when the lamps go out
  const paint = t => { for (let i = 0; i < count; i++) { g.save(); g.translate(i % across * w, Math.floor(i / across) * h); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, i, t); g.restore(); } map.needsUpdate = true; last = t; };
  const piece = (i, W, H) => { const p = new THREE.PlaneGeometry(W, H), uv = p.attributes.uv, x = i % across, y = Math.floor(i / across); for (let k = 0; k < 4; k++) uv.setXY(k, (x + uv.getX(k)) / across, 1 - (y + 1 - uv.getY(k)) / rows); return new THREE.Mesh(p, m); };
  paint(0); return { piece, tick: t => { if (t - last >= 1 / fps || t < last) paint(t); } };
}
// A group turned like stand(): add things to it with x to the right, y up and z out from the wall.
export function corner(THREE, G, x, z, turn) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn * Math.PI / 2; G.add(g); g.updateMatrix(); return g; }
