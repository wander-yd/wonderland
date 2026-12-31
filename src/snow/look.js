// 雪球和雪人長什麼樣子：雪球的凹凸、眼睛、胡蘿蔔、鈕扣、樹枝和圍巾。
// Snowballs and what a snowman wears, as shapes with the light of the snow they stand on.
//
//   const look = createLook({ light, material });  look.group goes into the scene
//   look.update(balls)       once a picture: makes, moves and takes away meshes. The light of a mesh is worked out again only when it moved or the light round it changed.
import * as THREE from 'three';
import { SNOW } from './light.js';
import { smooth } from '../maths.js';

// 可以改：雪人身上的東西是什麼顏色。
const COAL = 0x17181c, CARROT = 0xd9702a, STICK = 0x4a3323, SCARF = 0x8e2f33, STRIPE = 0xd8c7a6;
// 可以改：LUMPY 是雪球表面高低差多少（半徑的幾分之幾）。
const LUMPY = 0.045;
// 可以改：BRIGHT 是雪球和雪人比腳下的雪地亮多少倍。
const BRIGHT = 1.7;
const AGAIN = 0.4;                                                       // seconds between two looks at whether a lamp was switched

// One ball, radius 1, a little lumpy, shared by all.
let shape; function ballShape() {
  if (shape) return shape; const g = new THREE.IcosahedronGeometry(1, 13), p = g.attributes.position, at = new Map(), pos = [], idx = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map(c => Math.round(c * 1e4)).join(); if (!at.has(k)) { at.set(k, pos.length / 3); const w = Math.sin(v.x * 3.1 + 1.7 * Math.sin(v.y * 2.3)) + Math.sin(v.y * 3.7 + 2 * Math.sin(v.z * 1.9)) + Math.sin(v.z * 4.3 + 1.3 * Math.sin(v.x * 3.3)), f = Math.sin(v.x * 11 + 3 * v.z) * Math.sin(v.y * 9.5 + 2 * v.x) * Math.sin(v.z * 10.3); v.multiplyScalar(1 + LUMPY * (w / 3 + 0.45 * f)); pos.push(...v); } idx.push(at.get(k)); }
  shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shape.setIndex(idx); shape.computeVertexNormals(); const n = pos.length / 3;
  shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => SNOW.map(v => v * BRIGHT)).flat(), 3)); shape.setAttribute('grain', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1)); return shape;
}
// The surface of the lumpy ball in a direction, so that eyes lie on it and not in it.
const round = (r, x, y, z) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(r);

// Many small shapes as one: put(geometry, colour) with positions in the snowman's own frame.
export function joiner() {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  return { put(g, hex) { const base = pos.length / 3, p = g.attributes.position; if (!g.index) g.setIndex([...Array(p.count).keys()]); for (let i = 0; i < p.count; i++) { c.setHex(typeof hex === 'function' ? hex(i, g) : hex); col.push(c.r * BRIGHT, c.g * BRIGHT, c.b * BRIGHT); } pos.push(...p.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(base + i); },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('grain', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); return g; } };
}
const towards = (g, dir, at) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())).translate(...at);
const flatten = (r, dir, at) => towards(new THREE.SphereGeometry(r, 14, 10).scale(1, 0.75, 1), dir, at);
function stick(j, r, rand) {                                             // an arm: a bent branch with two or three twigs
  const start = round(r * 0.85, j, 0.18, 0.12), way = new THREE.Vector3(j * 0.86, 0.5 + rand() * 0.2, 0.16), long = 0.42 + r * 0.45, bend = start.clone().addScaledVector(way, long * 0.55).add(new THREE.Vector3(0, -0.035, 0.02)), end = start.clone().addScaledVector(way, long), out = [];
  const tube = (a, b, c, w) => { const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 5, w, 5), p = g.attributes.position, m = new THREE.Vector3(), v = new THREE.Vector3(), curve = g.parameters.path; for (let i = 0; i <= 5; i++) { curve.getPointAt(i / 5, m); for (let k = 0; k < 6; k++) { v.fromBufferAttribute(p, i * 6 + k).sub(m).multiplyScalar(1 - 0.55 * i / 5).add(m); p.setXYZ(i * 6 + k, ...v); } } out.push(g); };
  tube(start, bend, end, 0.013); for (const [at, up, side] of [[0.62, 0.9, 0.35], [0.78, -0.15, 0.6], [0.9, 0.75, -0.4]]) { const a = start.clone().lerp(bend, at).lerp(bend.clone().lerp(end, at), at), w = way.clone().add(new THREE.Vector3(j * -0.1, up * 0.6, side)).normalize(), b = a.clone().addScaledVector(w, 0.1 + rand() * 0.06); tube(a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0.008, 0)), b, 0.0065); }
  return out;
}
// What a snowman wears so far. The middle of the lowest ball is the origin, front is +z.
export function dressShape(man) {
  const { balls, worn } = man, j = joiner(), y0 = balls[0].y, up = b => b.y - y0, head = balls.at(-1), body = balls.at(-2), hy = up(head), by = up(body), r = head.r, k = r / 0.24; let s = man.id * 7919 + 13; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const on = (b, x, y, z, lift = 1.015) => { const v = round(b.r * lift, x, y, z); return [v, [v.x, v.y + up(b), v.z]]; };
  if (worn > 0) { for (const e of [-1, 1]) j.put(flatten(0.027 * k, ...on(head, e * 0.36, 0.30, 0.9)), COAL); for (let i = -2; i <= 2; i++) j.put(flatten(0.0145 * k, ...on(head, i * 0.17, -0.42 + 0.045 * i * i, 0.9)), COAL); }
  if (worn > 1) { const [d, at] = on(head, 0.02, 0.02, 1, 0.93), long = 0.22 * k, g = new THREE.CylinderGeometry(0.004 * k, 0.034 * k, long, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = 1 + 0.10 * Math.sin(y / k * 95 + p.getX(i) * 30); p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); } g.computeVertexNormals(); j.put(towards(g.translate(0, long / 2, 0), d.add(new THREE.Vector3(0.02, -0.02, 0)), at), CARROT); }
  if (worn > 2) for (const y of [0.42, 0.10, -0.24]) j.put(flatten(0.026 * body.r / 0.34, ...on(body, 0, y, 0.95)), COAL);
  if (worn > 3) for (const e of [-1, 1]) for (const g of stick(e, body.r, rand)) j.put(g.translate(0, by, 0), STICK);
  if (worn > 4) {                                                        // round the neck, with one end hanging down in front
    const gap = head.r + body.r, d = hy - by, t = (d * d + body.r ** 2 - r * r) / (2 * d), wide = Math.sqrt(Math.max(0.01, body.r ** 2 - t * t)), ny = by + t, thick = 0.052 * k ** 0.5, g = new THREE.TorusGeometry(wide + thick * 0.35, thick, 9, 40).rotateX(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) * 1.15 + 0.012 * Math.sin(a * 3 + 1) + ny); } g.computeVertexNormals(); const band = (i, g) => { const a = Math.atan2(g.attributes.position.getZ(i), g.attributes.position.getX(i)); return Math.sin(a * 9) > 0.72 ? STRIPE : SCARF; }; j.put(g, band);
    const rows = 9, long = body.r * 1.05 + 0.06, w = 0.058 * k ** 0.5, tail = new THREE.BoxGeometry(w * 2, long, 0.022, 3, rows, 1), q = tail.attributes.position, side = 0.42;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i) - long / 2, z = q.getZ(i), high = ny + y, dy = high - by, ring = Math.sqrt(Math.max(0, body.r ** 2 - dy * dy)), a = side + x / Math.max(0.1, body.r), out = (dy > 0 ? Math.max(ring, wide) : Math.max(ring, body.r * 0.97)) + 0.026 + z + (y > -0.05 ? 0.02 : 0); q.setXYZ(i, Math.sin(a) * out, high, Math.cos(a) * out); }
    const knot = new THREE.Vector3(Math.sin(side), 0, Math.cos(side)).multiplyScalar(wide + thick * 1.1); j.put(new THREE.SphereGeometry(thick * 1.05, 12, 9).scale(1.05, 1.2, 0.9).translate(knot.x, ny - 0.01, knot.z), SCARF);
    tail.computeVertexNormals(); j.put(tail, (i, g) => { const low = (ny - g.attributes.position.getY(i)) / long; return low > 0.72 && low < 0.86 || low > 0.93 ? STRIPE : SCARF; });
  }
  return j.done();
}

export function createLook({ light, material }) {
  const group = new THREE.Group(), meshes = new Map(), clothes = new Map(), m = new THREE.Matrix4(); group.name = 'snow-made'; let late = 0;
  const kin = b => (b.man?.balls ?? []).filter(o => o !== b);
  // What the ground and the balls above and below leave of the sky.
  const shade = (b, low) => { const others = kin(b); return (x, y, z) => { let k = 0.35 + 0.65 * smooth(y - low, -0.02, Math.min(0.22, b.r)); for (const o of others) k *= 0.45 + 0.55 * smooth(Math.hypot(x - o.x, y - o.y, z - o.z) - o.r, 0, 0.13); return k; }; };
  function mesh(g) { const o = new THREE.Mesh(light.ready(g), material); o.userData.noHint = true; group.add(o); return o; }
  function ballMesh() { const g = new THREE.BufferGeometry(), s = ballShape(); for (const n of ['position', 'normal', 'color', 'grain']) g.setAttribute(n, s.attributes[n]); g.setIndex(s.index); return mesh(g); }
  return {
    group,
    update(balls, dt, low = () => -9) {
      const check = (late -= dt) < 0; if (check) late = AGAIN;
      for (const [b, o] of meshes) if (!balls.list.includes(b)) { group.remove(o); o.geometry.dispose(); meshes.delete(b); }
      for (const [man, o] of clothes) if (!balls.men.includes(man) || o.userData.worn !== man.worn + '/' + man.balls.length) { group.remove(o); o.geometry.dispose(); clothes.delete(man); }
      for (const b of balls.list) {
        let o = meshes.get(b); if (!o) meshes.set(b, o = ballMesh()); const where = `${b.x.toFixed(3)},${b.y.toFixed(3)},${b.z.toFixed(3)},${b.r.toFixed(4)},${b.turned[3].toFixed(3)},${kin(b).length}`, moved = where !== o.userData.where; if (!moved && !check) continue;
        const here = light.at(b.x, b.z); if (!moved && here.key === o.userData.key) continue; o.userData.where = where; o.userData.key = here.key; o.position.set(b.x, b.y, b.z); o.quaternion.set(...b.turned); o.scale.setScalar(b.r); o.updateMatrixWorld(true); light.lay(o.geometry, o.matrixWorld, here, shade(b, low(b)));
      }
      for (const man of balls.men) if (man.worn) {
        let o = clothes.get(man); if (!o) { clothes.set(man, o = mesh(dressShape(man))); o.userData.worn = man.worn + '/' + man.balls.length; } else if (!check) continue; const [b] = man.balls, here = light.at(b.x, b.z); if (here.key === o.userData.key) continue;
        o.userData.key = here.key; o.position.set(b.x, b.y, b.z); o.rotation.y = man.facing; o.updateMatrixWorld(true); light.lay(o.geometry, o.matrixWorld, here);
      }
    },
  };
}
