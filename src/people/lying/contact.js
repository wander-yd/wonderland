// 身體表面會碰到床的點：從畫出來的身體和衣服挑出來，所以新衣服不用另外量。
// Points on the outside of a body with its clothes, where it can touch the bed. For each bone some, evenly spread, and each stands for a piece of surface. Read from what is drawn, so new clothes need nothing.
//
//   const body = yield* contactOf(skins, at)       at: where the joints are, standing
//   skins: skinsOf(group), or the same list from somewhere else: [{ name, pos, nor, idx, who }], everything standing. who: for each point the bone it follows, or null
import * as THREE from 'three';
import { NAMES, NEXT, plain, sideOf } from './tree.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// How many points at most, and how much surface there can be at most (for somebody 1.6 m tall): several layers of cloth count once.
const MOST = { hips: 34, spine: 26, chest: 44, neck: 8, head: 36, upperLeg: 26, lowerLeg: 20, foot: 12, toe: 5, upperArm: 16, lowerArm: 16, hand: 14, shoulder: 6 };
const LARGE = { hips: 0.16, spine: 0.13, chest: 0.24, neck: 0.03, head: 0.17, upperLeg: 0.17, lowerLeg: 0.11, foot: 0.05, toe: 0.02, upperArm: 0.075, lowerArm: 0.06, hand: 0.03, shoulder: 0.03 };
const THICK = { upperArm: 0.045, lowerArm: 0.035, upperLeg: 0.068, lowerLeg: 0.045 };      // limbs of whom nothing is drawn, as under a long skirt
const ENOUGH = 1200;                                 // points looked at for each bone
// What is no body: loose, thin or hard.
const SKIP = /^(ink|hair|inner|slit|braid|halo|glow|wing|flow|flat|toy|metal|gloss|trim|silver|lace|gold|button|badge|bow|ribbon|strap8|pink8|skirt|fold|lining|coatin|sleevein|hoodin|through|hood|net|tape|stroke|rib)/;
const LOOSE = /^(ink|hair|inner|braid|wing|flow|ribbon|halo|glow|flat|metal|trim|strap|jacket|coat)/;

const HEAD = /^(face|ear|skin|neck|scalp|head)/;       // what of a head is hard, if it has a face of its own: whatever else grows or sits there is soft, however it is called

// The visible parts of a figure of the house.
export function skinsOf(group) {
  const out = []; group.traverse(m => {
    if (!m.isSkinnedMesh || !m.visible || !m.geometry.attributes.normal || !m.geometry.index || m.name === 'ink' || m.userData.line) return;
    out.push({ name: m.name, get pos() { return m.geometry.attributes.position.array; }, get nor() { return m.geometry.attributes.normal.array; }, get idx() { return m.geometry.index.array; }, get who() { return m.userData.follows ??= follows(m); } });
  }); return out;
}
// How far a skirt or a coat from the closet covers the legs: 0 nothing, 1 down to the ankles.
export function skirtOf(group, at) {
  let long = 0; group.traverse(m => { const l = m.isSkinnedMesh && m.visible && m.geometry.attributes.loose?.array; if (l) for (let i = 0; i < l.length; i += 3) long = Math.max(long, l[i]); }); return long / (at.hips.y - at.footL.y);
}
// Which bone of ours each point follows: the one with the largest share, if it has at least two fifths. Small bones count for the one they hang from.
function follows(m) {
  const { skinIndex: I, skinWeight: W } = m.geometry.attributes, hangs = m.geometry.attributes.loose, own = m.skeleton.bones.map(b => { for (let x = b; x; x = x.parent) if (NAMES.includes(x.name)) return x.name; return null; }), sum = {};
  return Array.from({ length: I.count }, (_, v) => {
    if (hangs?.getX(v) > 0.02) return null;          // a skirt holds nobody up
    let best = null; for (const n in sum) delete sum[n]; for (let k = 0; k < 4; k++) { const n = own[I.getComponent(v, k)], w = W.getComponent(v, k); if (n && w > 0) { sum[n] = (sum[n] ?? 0) + w; if (!best || sum[n] > sum[best]) best = n; } }
    return best && sum[best] >= 0.4 ? best : null;
  });
}

export function* contactOf(skins, at) {
  const size = at.head.y / 1.45, pts = Object.fromEntries(NAMES.map(n => [n, []])), a = V(), b = V(), c = V();
  const faced = skins.some(s => s.name === 'face');
  for (const { name, pos, nor, idx, who } of skins) {
    if (SKIP.test(name)) continue; const area = new Float32Array(pos.length / 3);
    for (let i = 0; i < idx.length; i += 3) { a.fromArray(pos, idx[i] * 3); b.fromArray(pos, idx[i + 1] * 3).sub(a); c.fromArray(pos, idx[i + 2] * 3).sub(a); const s = b.cross(c).length() / 6; for (let k = 0; k < 3; k++) area[idx[i + k]] += s; }
    for (let v = 0; v < area.length; v++) if (who[v] && area[v] && !(faced && who[v] === 'head' && !HEAD.test(name))) pts[who[v]].push([pos, nor, v, area[v]]);
    yield;
  }
  const rad = {}, samples = [];
  for (const n of NAMES) {
    const kind = plain(n), s = sideOf(n), step = Math.max(1, Math.ceil(pts[n].length / ENOUGH)), all = []; for (let i = 0; i < pts[n].length; i += step) { const [pos, nor, v, area] = pts[n][i]; all.push({ p: V().fromArray(pos, v * 3), n: V().fromArray(nor, v * 3).normalize(), a: area * step }); }
    if (NEXT[kind]) limb(n, kind, s, all); if (kind === 'hips') pelvis(all); if (!all.length) continue;
    // Evenly spread: always the one that is furthest from all that were taken, beginning with the one furthest back.
    const many = Math.min(MOST[kind], all.length), pick = [all.reduce((x, y) => y.p.z < x.p.z ? y : x)], far = all.map(q => q.p.distanceTo(pick[0].p));
    while (pick.length < many) { let f = 0; for (let i = 1; i < all.length; i++) if (far[i] > far[f]) f = i; if (far[f] < 0.006) break; const q = all[f]; pick.push(q); for (let i = 0; i < all.length; i++) far[i] = Math.min(far[i], all[i].p.distanceTo(q.p)); }
    const own = pick.map(q => ({ bone: n, p: q.p.clone().sub(at[n]), n: q.n, a: 0, stay: false, x: 0, z: 0, deep: 0 }));
    if (kind === 'chest' || kind === 'spine') for (const o of own) o.p.z = Math.max(o.p.z, -0.118 * size);      // a cape or a hood is pressed flat by who lies on it
    for (const q of all) { let k = 0, d = 9; a.copy(q.p).sub(at[n]); for (let i = 0; i < own.length; i++) { const e = own[i].p.distanceTo(a) + (own[i].n.dot(q.n) < 0 ? 0.05 : 0); if (e < d) { d = e; k = i; } } own[k].a += q.a; }
    const sum = own.reduce((x, q) => x + q.a, 0), most = LARGE[kind] * size * size; for (const q of own) { q.a *= Math.min(1, most / sum); samples.push(q); }
    yield;
  }

  function limb(n, kind, s, all) {
    const A = at[n], d = at[NEXT[kind] + s].clone().sub(A), long = d.length(); d.normalize();
    const off = all.map(q => { a.copy(q.p).sub(A); const t = a.dot(d); return t > 0.1 * long && t < 0.9 * long ? a.addScaledVector(d, -t).length() : -1; }).filter(x => x >= 0).sort((x, y) => x - y); rad[n] = off.length > 20 ? off[Math.floor(off.length * 0.6)] : THICK[kind] * size;
    if (all.length >= 24) return; const u = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), w = V().crossVectors(d, u);      // a round stick
    for (let i = 0; i < 8; i++) for (let k = 0; k < 10; k++) { const f = k / 10 * Math.PI * 2, m = u.clone().multiplyScalar(Math.cos(f)).addScaledVector(w, Math.sin(f)), r = rad[n] * (kind === 'upperLeg' ? 1.12 - 0.3 * i / 8 : 1.1 - 0.35 * i / 8); all.push({ p: A.clone().addScaledVector(d, long * (i + 0.5) / 8).addScaledVector(m, r), n: m, a: 2 * Math.PI * r / 10 * long / 8 }); }
  }
  // A skirt with nothing under it: the pelvis is a rounded box, as wide as the hip joints and as deep as the innermost piece of clothing there. A wide skirt alone counts seven tenths.
  function pelvis(all) {
    let deep = 9; for (const { name, pos } of skins) { if (LOOSE.test(name)) continue; let z = 9, n = 0; for (let i = 0; i < pos.length; i += 3) if (Math.abs(pos[i]) < 0.12 * size && pos[i + 1] < at.hips.y && pos[i + 1] > at.hips.y - 0.12 * size) { z = Math.min(z, pos[i + 2]); n++; } const d = (at.hips.z - z) * (/^(skirt|fold)/.test(name) ? 0.7 : 1); if (n > 20 && d > 0.05 * size) deep = Math.min(deep, d); }
    if (deep > 1) deep = 0.09 * size; const X = Math.abs(at.upperLegL.x - at.hips.x) + 0.075 * size, Y = 0.1 * size; if (all.filter(q => q.p.z - at.hips.z < -0.6 * deep && Math.abs(q.p.x) < X * 0.8 && q.p.y < at.hips.y + 0.03).length >= 20) return;
    for (let i = 0; i < 16; i++) for (let k = 1; k < 9; k++) { const f = i / 16 * Math.PI * 2, t = k / 9 * Math.PI, m = V(Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)), e = (Math.abs(m.x) ** 3 + Math.abs(m.y) ** 3 + Math.abs(m.z) ** 3) ** (-1 / 3); all.push({ p: V(m.x * e * X, m.y * e * Y - 0.03 * size, m.z * e * deep).add(at.hips), n: V(m.x / X, m.y / Y, m.z / deep).normalize(), a: 0.0016 * size * size }); }
  }
  // Where the weight of each part sits, seen from its joint.
  const to = { hips: 'spine', spine: 'chest', chest: 'neck', neck: 'head', ...NEXT, foot: 'toe', shoulder: 'upperArm' }, mid = {};
  for (const n of NAMES) { const kind = plain(n), s = sideOf(n); mid[n] = to[kind] ? at[to[kind] + s].clone().sub(at[n]).multiplyScalar(kind === 'upperLeg' ? 0.43 : 0.5) : kind === 'head' ? V(0, 0.09 * size, 0) : kind === 'hand' ? at[n].clone().sub(at['lowerArm' + s]).normalize().multiplyScalar(0.07 * size) : V(0, 0, 0.02); }
  const trunk = samples.filter(q => /^(chest|spine|hips)$/.test(q.bone)).map(q => q.p.z);
  return { at, samples, rad, mid, size, kilos: 52 * size ** 3, front: Math.max(...trunk), back: -Math.min(...trunk) };
}
