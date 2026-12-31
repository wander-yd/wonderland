// 切菜時把太長的袖子拉高，手才露得出來；放下刀，袖子就回到原樣。
// Pushes sleeves that reach over the hands up the lower arm, so that they don't lie in the food. The clothes themselves are never changed: other shapes are lent to them meanwhile.
//   const sleeves = createSleeves(rig);   sleeves.up(), again each time you look (clothes may be changed meanwhile), sleeves.down()
import * as THREE from 'three';
import { clamp } from '../maths.js';

// 可以改：LONG 袖子長過手腕多少才要拉高（1 是手腕，0 是手肘）；END 拉高後到哪裏；FROM 從哪裏開始縮；SHOW 從哪裏開始露出手臂；WIDE 拉高後袖口最多多寬（公尺，數字越大越寬）。
const LONG = 0.98, END = 0.80, FROM = 0.28, WIDE = 0.034, SHOW = 0.55, SIDES = 32;
const DEEPER = { metres: 0.012, clip: 0.0016 };      // the two ways of src/people/figure.js
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, key = (P, i) => [0, 1, 2].map(c => Math.round(P.getComponent(i, c) * 20000)).join();

export function createSleeves({ group, bones, at, hand, scale = 1 }) {
  const skin = new Set(['skin', 'body', 'hands', ...(hand?.parts ?? [])]), lent = new Map(), known = new WeakMap(), shown = [], v = new THREE.Vector3();
  const arms = ['L', 'R'].map(e => { const o = at['lowerArm' + e], d = at['hand' + e].clone().sub(o), long = d.length(); return { o, d: d.normalize(), long, u: new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(), w: new THREE.Vector3(0, 1, 0).cross(d).normalize(), low: bones['lowerArm' + e], hand: bones['hand' + e] }; });
  const skins = () => group.children.filter(o => o.isSkinnedMesh);
  // How much of each point goes with the lower arm, the hand or what swings on them, and where along the arm it is: 0 at the elbow, 1 at the wrist.
  function along(mesh, arm) {
    const { position: P, skinIndex: J, skinWeight: W } = mesh.geometry.attributes, list = mesh.skeleton.bones, low = list.indexOf(arm.low), of = new Set(); arm.low.traverse(b => b !== arm.low && of.add(list.indexOf(b))); const out = [];
    for (let i = 0; i < P.count; i++) { let s = 0, h = 0; for (let c = 0; c < 4; c++) { const j = J.getComponent(i, c), w = W.getComponent(i, c); if (of.has(j)) h += w; else if (j === low) s += w; } if (s + h < 0.4) continue; v.fromBufferAttribute(P, i).sub(arm.o); const t = v.dot(arm.d); out.push({ i, t: t / arm.long, h, r: v.addScaledVector(arm.d, -t).length(), side: (Math.atan2(v.dot(arm.w), v.dot(arm.u)) / Math.PI / 2 + 1) % 1 * SIDES }); }
    return out;
  }
  // How far the sleeve reaches on each side of the arm: a wide one hangs further down below than above, and is pushed up all the same.
  function rim(points) { const far = new Array(SIDES).fill(0); for (const { t, side } of points) { const s = Math.floor(side) % SIDES; far[s] = Math.max(far[s], t); } const most = Math.max(...far); for (let n = 0; n < SIDES; n++) for (let s = 0; s < SIDES; s++) if (far[s] < 0.75) far[s] = Math.max(far[(s + 1) % SIDES], far[(s + SIDES - 1) % SIDES]); return side => { const s = Math.floor(side - 0.5 + SIDES), f = side - 0.5 + SIDES - s; return Math.min(most, far[s % SIDES] * (1 - f) + far[(s + 1) % SIDES] * f); }; }
  // The skin that long sleeves had hidden, but only from the middle of the lower arm on, with its outline: the outline finds its points by where they are.
  function bare(ink) {
    const add = []; let places; for (const m of skins()) if (skin.has(m.name) && !m.visible) {
      const out = new Set(arms.flatMap(a => along(m, a).filter(p => p.t > SHOW).map(p => p.i))), x = m.geometry.index, keep = []; for (let i = 0; i < x.count; i += 3) { const t = [0, 1, 2].map(c => x.getX(i + c)); if (t.every(p => out.has(p))) keep.push(...t); } if (!keep.length) continue;
      const g = same(m.geometry); g.setIndex(keep); lent.set(m, { from: m.geometry, to: g }); m.geometry = g; m.visible = true; shown.push(m); if (!ink) continue;
      places ??= new Map(Array.from({ length: ink.geometry.attributes.position.count }, (_, i) => [key(ink.geometry.attributes.position, i), i])); const tri = keep.map(i => places.get(key(g.attributes.position, i))); for (let i = 0; i < tri.length; i += 3) if ([0, 1, 2].every(c => tri[i + c] !== undefined)) add.push(tri[i], tri[i + 1], tri[i + 2]);
    }
    return add;
  }
  function same(from) { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(from.attributes)) g.setAttribute(n, a); g.setIndex(from.index); g.boundingBox = from.boundingBox; g.boundingSphere = from.boundingSphere; return g; }
  function pushed(mesh, ends, skip) {
    const from = mesh.geometry, g = same(from);
    const P = from.attributes.position.clone(), J = from.attributes.skinIndex.clone(), W = from.attributes.skinWeight.clone(), list = mesh.skeleton.bones, inner = /in$|lining/.test(mesh.name), outer = /gold|tape|trim|button/.test(mesh.name); let any = false;
    J.fitted = true; arms.forEach((arm, a) => { const { long, wide, rim, thick, end } = ends[a]; if (long < LONG || long < end) return; const low = list.indexOf(arm.low), less = Math.min(1, WIDE * scale / wide); any = true;
      for (const { i, t, side, r: own } of along(mesh, arm)) { if (skip?.has(key(from.attributes.position, i))) continue; const k = clamp((t - FROM) / (rim(side) - FROM));
        if (t > FROM) { v.fromBufferAttribute(P, i).sub(arm.o); let r = 1 + (less - 1) * smooth(0, 0.75, k); if (own > 1e-4) r = Math.hypot(r, (thick + 0.002 * scale) * smooth(0.05, 0.45, k) / own); if (outer) r *= 1 + 0.06 * smooth(0, 0.3, k); if (inner) r *= 1 - 0.12 * smooth(0, 0.2, k) * smooth(1, 0.85, k);      // over the skin on every side
          v.addScaledVector(arm.d, -t * arm.long).multiplyScalar(r).addScaledVector(arm.d, (FROM + (end - FROM) * k) * arm.long).add(arm.o); P.setXYZ(i, v.x, v.y, v.z); }
        let h = 0, to = -1; for (let c = 0; c < 4; c++) { const j = J.getComponent(i, c); if (j === low) to = c; } for (let c = 0; c < 4; c++) { const b = list[J.getComponent(i, c)]; for (let o = b; o; o = o.parent) if (o === arm.low && b !== arm.low) { h += W.getComponent(i, c); if (to < 0) { to = c; J.setComponent(i, c, low); } W.setComponent(i, c, 0); break; } } if (h) W.setComponent(i, to, Math.min(1, W.getComponent(i, to) + h)); } });
    // Two layers of skin overlap under a sleeve, and the outline of the lower one comes through as black specks: there it goes further back.
    const deep = DEEPER[from.userData.back]; if (skip && deep && any) { const B = from.attributes.back.clone(); for (const arm of arms) for (const { i, t } of along(mesh, arm)) if (t > SHOW && t < 1.02 && skip.has(key(from.attributes.position, i))) B.setX(i, B.getX(i) + deep); g.setAttribute('back', B); }
    g.setAttribute('position', P); g.setAttribute('skinIndex', J); g.setAttribute('skinWeight', W); return any ? g : null;
  }
  // Which shape somebody wears, ours put aside: a finer one can arrive on the same mesh meanwhile.
  const made = m => { const l = lent.get(m); return (l && m.geometry === l.to ? l.from : m.geometry).uuid; };
  const it = {
    up() {
      const all = skins(), ink = all.find(m => m.name === 'ink'), worn = all.filter(m => m.visible && m !== ink && !skin.has(m.name) && !m.userData.look?.hair).map(m => m.uuid + made(m)).join() + (ink ? made(ink) : ''); if (worn === it.worn && (!lent.size || lent.get(ink)?.from.index === it.index)) return; it.down(); it.worn = worn;
      const cloth = all.filter(m => m.visible && m !== ink && !skin.has(m.name)), ends = arms.map(a => { const p = cloth.flatMap(m => along(m, a)), long = p.reduce((s, q) => Math.max(s, q.t), 0); const from = all.filter(m => skin.has(m.name)).flatMap(m => along(m, a)).reduce((s, q) => q.t > 0 ? Math.min(s, q.t) : s, 1); return { long, end: Math.max(END, from + 0.07), rim: rim(p), thick: all.filter(m => skin.has(m.name)).flatMap(m => along(m, a)).reduce((s, q) => q.t > 0.5 && q.t < 0.9 ? Math.max(s, q.r) : s, 0.02), wide: p.reduce((s, q) => q.t > long * 0.85 ? Math.max(s, q.r) : s, 0.001) }; }); it.ends = ends; if (!ends.some(e => e.long >= Math.max(LONG, e.end))) return;
      const add = bare(ink), flesh = new Set(); for (const m of skins()) if (skin.has(m.name)) for (const a of arms) for (const { i } of along(m, a)) flesh.add(key(m.geometry.attributes.position, i));
      for (const m of [...cloth, ink]) { if (!m) continue; let g = known.get(m.geometry); if (g === undefined) known.set(m.geometry, g = pushed(m, ends, m === ink ? flesh : null)); if (!g) continue; if (m === ink) { it.index = m.geometry.index; g.setIndex(add.length ? new THREE.BufferAttribute(new Uint32Array([...it.index.array, ...add]), 1) : it.index); } lent.set(m, { from: m.geometry, to: g }); m.geometry = g; }
    },
    down() { for (const [m, { from, to }] of lent) if (m.geometry === to) m.geometry = from; lent.clear(); for (const m of shown.splice(0)) m.visible = false; it.worn = null; },
  };
  return it;
}
