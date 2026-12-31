// 可換佈置的房間共用的家具和小物。
// Shared by every way the room can look: furniture helpers, small-prop helpers,
// and the light that falls on the props.
// F: the floor of the room, 3 upstairs and 0 downstairs.
import { LAMP } from '../light.js';
export const no = { shade: false };
export function shapeKit(s, F = 3) {
  const T = F + 0.12, box = (x0, y0, z0, x1, y1, z1, m, c, o) => s.box(x0, F + y0, z0, x1, F + y1, z1, m, c, o), puff = (x0, y0, z0, x1, y1, z1, m, c, k = 5, n = 12) => s.puff(x0, F + y0, z0, x1, F + y1, z1, m, c, k, n);
  const legs = (x, z, X, Z, y, h, t, c) => { for (const a of [x, X - t]) for (const b of [z, Z - t]) box(a, y, b, a + t, h, b + t, 'timber', c, no); };
  const wardrobe = (body, front, knob) => { box(3.4, 0, 11.3, 4.9, 1.85, 11.86, 'timber', body); for (const a of [3.44, 4.165]) box(a, 0.08, 11.285, a + 0.695, 1.79, 11.3, 'timber', front, no); for (const a of [4.09, 4.19]) box(a, 0.9, 11.265, a + 0.02, 1.08, 11.285, 'plain', knob, no); };
  const futon = (z, sheet, cover, pillow) => { puff(0.72, 0.12, z, 2.72, 0.29, z + 1.35, 'linen', sheet, 8); s.cover(F + 0.29, () => { puff(1.3, 0.17, z - 0.03, 2.75, 0.36, z + 1.38, 'wool', cover, 8, 14); puff(1.22, 0.24, z - 0.02, 1.5, 0.385, z + 1.37, 'linen', sheet, 6, 12); }); puff(0.8, 0.24, z + 0.36, 1.18, 0.4, z + 1, 'linen', pillow, 3.6); };
  const cushion = (x, z, c, y = 0.12, r = 0.27) => puff(x - r, y, z - r, x + r, y + 0.1, z + r, 'wool', c, 5);
  return { F, T, box, puff, legs, wardrobe, futon, cushion };
}

export function butterfly(size = 512, ground, ink = '#17151c') {                // a black swallowtail with teal and red crescents
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / 512, size / 512);
  if (ground) { g.fillStyle = ground; g.fillRect(0, 0, 512, 512); }
  for (const m of [1, -1]) {
    g.save(); g.translate(256, 250); g.scale(m, 1);
    g.fillStyle = ink; g.beginPath(); g.moveTo(4, -30); g.bezierCurveTo(50, -140, 150, -190, 215, -180); g.bezierCurveTo(222, -120, 190, -40, 130, 10); g.bezierCurveTo(90, 20, 40, 20, 4, 10); g.fill();
    g.beginPath(); g.moveTo(4, 0); g.bezierCurveTo(70, -5, 140, 10, 160, 60); g.bezierCurveTo(165, 100, 140, 120, 122, 130); g.bezierCurveTo(125, 160, 140, 185, 122, 200); g.bezierCurveTo(100, 200, 100, 160, 92, 138); g.bezierCurveTo(60, 130, 20, 90, 4, 40); g.fill();
    g.strokeStyle = 'rgba(120,130,160,.45)'; g.lineWidth = 2; for (const [x, y] of [[205, -170], [200, -120], [180, -70], [155, -25]]) { g.beginPath(); g.moveTo(20, -20); g.lineTo(x, y); g.stroke(); }
    for (const [x, y, k] of [[140, 62, '#4fb0b4'], [126, 92, '#4fb0b4'], [98, 112, '#c4473f'], [70, 104, '#4fb0b4']]) { g.fillStyle = k; g.beginPath(); g.ellipse(x, y, 11, 6, -0.7, 0, 7); g.fill(); }
    g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(3, -45); g.quadraticCurveTo(15, -90, 40, -112); g.stroke(); g.restore();
  }
  g.fillStyle = ink; g.beginPath(); g.ellipse(256, 255, 9, 58, 0, 0, 7); g.fill(); return c;
}


export function propKit(THREE, F = 3) {
  let into = null; const G = new THREE.Group(), tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }), add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, F + y, z); (into ?? G).add(q); return q; };
  // What fn makes, as one piece that can be moved, turned and hidden: around the point x, y, z. even: lit the same from all sides, for what turns round and round.
  const part = (x, y, z, fn, even = false) => { const p = into = new THREE.Group(); fn(p); into = null; p.position.set(x, F + y, z); for (const q of p.children) q.position.sub(p.position); p.userData.move = () => {}; p.userData.still = !even; G.add(p); return p; };
  // Something small that can be used (src/things/little.js). at, hand(t, n) and size count from this floor.
  const uses = [], use = q => { uses.push(q); q.F = F; return q; };
  const cyl = (x, y, z, r0, r1, h, m) => add(new THREE.CylinderGeometry(r1, r0, h, 28), m, x, y + h / 2, z), ball = (x, y, z, a, b, c, m) => { const q = add(new THREE.SphereGeometry(1, 24, 16), m, x, y, z); q.scale.set(a, b, c); return q; }, box = (x, y, z, w, h, d, m) => add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
  const pot = (x, y, z, m, k = 1) => { ball(x, y + 0.06 * k, z, 0.085 * k, 0.065 * k, 0.085 * k, m); cyl(x, y + 0.115 * k, z, 0.035 * k, 0.03 * k, 0.012 * k, m); ball(x, y + 0.14 * k, z, 0.013 * k, 0.013 * k, 0.013 * k, m); const sp = cyl(x + 0.1 * k, y + 0.03 * k, z, 0.018 * k, 0.01 * k, 0.09 * k, m); sp.rotation.z = -0.8; const h = add(new THREE.TorusGeometry(0.075 * k, 0.007 * k, 8, 24, Math.PI), m, x, y + 0.1 * k, z); h.rotation.y = 0; };
  const cup = (x, y, z, m) => { const q = add(new THREE.LatheGeometry([[0.02, 0], [0.036, 0.015], [0.042, 0.055], [0.036, 0.052], [0.02, 0.02], [0, 0.02]].map(p => new THREE.Vector2(...p)), 24), m, x, y, z); m.side = THREE.DoubleSide; return q; };
  return { F, G, tex, mat, add, cyl, ball, box, pot, cup, butterfly, part, use, uses };
}

// Works out the lamp light on each corner of the props and joins them into a few meshes,
// so they need no lamps of their own and cost almost nothing to draw.
export function settle(THREE, G, lamps, fill, F = 3) {
  const out = new THREE.Group(), movers = [], bins = new Map(), p = new THREE.Vector3(), n = new THREE.Vector3(), N = new THREE.Matrix3();
  const shine = (mesh, m, moving) => {
    const g = mesh.geometry.clone(), P = g.attributes.position, Q = g.attributes.normal, col = new Float32Array(P.count * 3), M = mesh.matrixWorld, e = [0, 0, 0], own = [m.color.r, m.color.g, m.color.b], glow = [m.emissive.r, m.emissive.g, m.emissive.b]; N.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); const up = 0.75 + 0.25 * n.y; for (let k = 0; k < 3; k++) e[k] = fill[k] * up;
      if (!moving) for (const l of lamps) { const x = l.at[0] - p.x, y = l.at[1] + F - p.y, z = l.at[2] - p.z, r2 = x * x + y * y + z * z, c = (x * n.x + y * n.y + z * n.z) / Math.sqrt(r2 || 1); if (c > 0) for (let k = 0; k < 3; k++) e[k] += l.p * (l.c ?? LAMP)[k] * c / (r2 + 0.25); }
      else for (let k = 0; k < 3; k++) e[k] += 0.7;
      for (let k = 0; k < 3; k++) col[i * 3 + k] = own[k] * e[k] + glow[k] * m.emissiveIntensity;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  };
  const join = parts => {
    const g = new THREE.BufferGeometry(), corners = parts.reduce((a, q) => a + q.attributes.position.count, 0), many = q => q.index?.count ?? q.attributes.position.count, all = parts.reduce((a, q) => a + many(q), 0), pos = new Float32Array(corners * 3), col = new Float32Array(corners * 3), idx = new (corners > 65535 ? Uint32Array : Uint16Array)(all);
    let at = 0, to = 0; for (const q of parts) { const k = q.index?.array; pos.set(q.attributes.position.array, at * 3); col.set(q.attributes.color.array, at * 3); for (let i = 0, n = many(q); i < n; i++) idx[to++] = (k ? k[i] : i) + at; at += q.attributes.position.count; q.dispose(); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  };
  const plain = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const q of G.children.filter(q => q.userData.live)) out.add(q);      // what changes by itself, like a television, stays as it was made
  G.updateMatrixWorld(true);
  G.traverse(q => {
    if (!q.isMesh || q.parent.userData.move) return;
    const list = Array.isArray(q.material) ? q.material : [q.material];
    if (list.every(m => m.isMeshStandardMaterial && !m.map)) { const g = shine(q, list[0]); g.applyMatrix4(q.matrixWorld); bins.set(q, g); return; }
    let geo = q.geometry; const m = list.map(v => { if (!v.isMeshStandardMaterial) return v; geo = shine(q, list.find(k => k.map)); return new THREE.MeshBasicMaterial({ map: v.map, vertexColors: true, transparent: v.transparent, polygonOffset: v.polygonOffset, polygonOffsetFactor: v.polygonOffsetFactor, color: v.map ? 0xffffff : 0x2e1e15 }); });
    const k = new THREE.Mesh(geo, m.length > 1 ? m : m[0]); k.applyMatrix4(q.matrixWorld); k.renderOrder = q.renderOrder; out.add(k);
  });
  if (bins.size) out.add(new THREE.Mesh(join([...bins.values()]), plain));
  for (const f of G.children.filter(q => q.userData.move)) {
    const ready = q => { const k = shine(q, q.material, !f.userData.still); k.applyMatrix4(q.matrix); return k; }, k = new THREE.Mesh(join(f.children.filter(q => !q.material.map).map(ready)), plain);
    for (const q of f.children) if (q.material.map) k.add(new THREE.Mesh(ready(q), new THREE.MeshBasicMaterial({ map: q.material.map, vertexColors: true })));      // what has a picture on it stays by itself, and goes along
    movers.push(t => { f.userData.move(t); k.position.copy(f.position); k.rotation.copy(f.rotation); k.scale.copy(f.scale); k.visible = f.visible; }); out.add(k);
  }
  const move = t => { for (const f of movers) f(t); }; move(0);      // in their places at once, not only from the first picture on
  return { group: out, move };
}
