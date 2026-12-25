// Draws the blocks from world.js as a plain clay model with thin edge lines.
import * as THREE from 'three';
import * as L from './layout.js';

const COLOR = {
  wall: 0xd9d6d0, slab: 0xc9c4ba, rail: 0x8c7f70, banister: 0x8c7f70, step: 0xb9ab98, stone: 0x98938c, fence: 0x8c7f70,
  sofa: 0x8f9aa6, wood: 0xa8937a, shelf: 0x9a8b78, counter: 0xb3a797, bed: 0xb7a9b8, bath: 0xe6eaec,
  game: 0x7f9a86, rug: 0xb79f93, tatami: 0xb9bf97, pet: 0xc99f7c,
};

// Collects boxes whose top may slope into one mesh.
class Boxes {
  pos = []; col = []; line = [];
  c = new THREE.Color();
  add(b, color) {
    const { x0, x1, z0, z1, y0, yA, yB, alongX } = b;
    const top = (x, z) => (alongX ? x : z) === (alongX ? x0 : z0) ? yA : yB;
    const v = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const lo = v.map(([x, z]) => [x, y0, z]), hi = v.map(([x, z]) => [x, top(x, z), z]);
    this.c.set(color);
    const quad = (a, b2, c, d) => { for (const p of [a, b2, c, a, c, d]) { this.pos.push(...p); this.col.push(this.c.r, this.c.g, this.c.b); } };
    quad(hi[3], hi[2], hi[1], hi[0]); quad(lo[0], lo[1], lo[2], lo[3]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(lo[j], lo[i], hi[i], hi[j]);
      this.line.push(...lo[i], ...lo[j], ...hi[i], ...hi[j], ...lo[i], ...hi[i]);
    }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  edges() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.line, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x4a4540, transparent: true, opacity: 0.28 }));
  }
}

export function drawHouse(world) {
  const group = new THREE.Group(), boxes = new Boxes(), glass = new Boxes(), quiet = new Boxes();
  for (const b of world.blocks) {
    if (b.kind === 'hidden') continue;
    if (b.kind === 'glass') { glass.add(b, 0xbcd6e6); continue; }
    if (b.kind === 'rail' || b.kind === 'fence') { drawRail(boxes, b); continue; }
    if (b.kind === 'banister') { drawBanister(boxes, b); continue; }
    boxes.add(b, b.kind === 'item' ? COLOR[b.k] ?? 0xb0a89c : COLOR[b.kind]);
  }

  // Ground slab and one tinted floor per room.
  boxes.add({ x0: -0.12, x1: 18.12, z0: -0.12, z1: 12.12, y0: -0.3, yA: 0, yB: 0, alongX: true }, COLOR.slab);
  boxes.add({ x0: 4.8, x1: 6.8, z0: 12.12, z1: 13, y0: -0.3, yA: -0.02, yB: -0.02, alongX: true }, COLOR.slab);
  for (const r of L.rooms) {
    if (r.id === 'stairs') continue;
    const y = L.FLOOR_Y[r.f] + 0.006 + (r.id === 'living' ? -0.003 : 0);
    const parts = r.id === 'landing' ? [[5.1, 0, 3.4, 3], [8.5, 0, 3.5, 0.9]] : [r.r];
    for (const [x, z, w, d] of parts) quiet.add({ x0: x, x1: x + w, z0: z, z1: z + d, y0: y - 0.004, yA: y, yB: y, alongX: true }, r.tint);
  }

  // Roof: two sloping sheets with an overhang, resting on the walls.
  const over = 0.7, t = 0.18;
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -over : 9, x1 = side < 0 ? 9 : 18 + over;
    const at = x => L.EAVE + (9 - Math.abs(x - 9)) * L.PITCH;
    const g = new THREE.BufferGeometry(), a = at(x0), b = at(x1), z0 = -over, z1 = 12 + over;
    const v = [[x0, a, z0], [x1, b, z0], [x1, b, z1], [x0, a, z1]], u = v.map(([x, y, z]) => [x, y + t, z]);
    const p = []; const quad = (...q) => { for (const i of [0, 1, 2, 0, 2, 3]) p.push(...q[i]); };
    quad(u[3], u[2], u[1], u[0]); quad(v[0], v[1], v[2], v[3]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(v[j], v[i], u[i], u[j]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xc4beb4 }));
    m.castShadow = true; group.add(m);
  }

  // The mouth of the fire, so the chimney has a front.
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.85), new THREE.MeshBasicMaterial({ color: 0x3a2a22 }));
  fire.position.set(7.306, 0.8, 7.7); fire.rotation.y = Math.PI / 2; group.add(fire);

  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const floor = quiet.mesh(lit); floor.castShadow = false;
  const pane = glass.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false }));
  pane.castShadow = pane.receiveShadow = false;
  group.add(boxes.mesh(lit), boxes.edges(), floor, glass.edges(), pane);
  return group;
}

function drawRail(out, b) {
  const x = b.x1 - b.x0 >= b.z1 - b.z0, from = x ? b.x0 : b.z0, to = x ? b.x1 : b.z1, n = Math.max(1, Math.round((to - from) / 0.5));
  const mid = x ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2, r = 0.03;
  const bar = (p, q, y0, y1, w) => out.add(x
    ? { x0: p, x1: q, z0: mid - w, z1: mid + w, y0, yA: y1, yB: y1, alongX: true }
    : { x0: mid - w, x1: mid + w, z0: p, z1: q, y0, yA: y1, yB: y1, alongX: false }, COLOR.rail);
  bar(from, to, b.y1 - 0.07, b.y1, 0.045);
  for (let i = 0; i <= n; i++) { const c = from + (to - from) * i / n; bar(c - r, c + r, b.y0, b.y1 - 0.07, r); }
}

function drawBanister(out, b) {
  const n = Math.max(1, Math.round((b.x1 - b.x0) / 0.35)), at = x => b.yA + (b.yB - b.yA) * (x - b.x0) / (b.x1 - b.x0);
  out.add({ ...b, y0: Math.min(b.yA, b.yB) - 0.07 < 0 ? 0 : Math.min(b.yA, b.yB) - 0.07, x0: b.x0, x1: b.x0 + 0.001 }, COLOR.rail);
  for (let i = 0; i < n; i++) {              // the handrail in short pieces, then posts
    const p = b.x0 + (b.x1 - b.x0) * i / n, q = b.x0 + (b.x1 - b.x0) * (i + 1) / n, z = (b.z0 + b.z1) / 2;
    const y = (at(p) + at(q)) / 2;
    out.add({ x0: p, x1: q, z0: z - 0.045, z1: z + 0.045, y0: Math.min(at(p), at(q)) - 0.05, yA: at(p), yB: at(q), alongX: true }, COLOR.rail);
    out.add({ x0: p, x1: p + 0.05, z0: z - 0.025, z1: z + 0.025, y0: Math.max(0, y - 1), yA: y - 0.05, yB: y - 0.05, alongX: true }, COLOR.rail);
  }
}
