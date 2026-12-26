// 怎麼用手擺 Lumo 的姿勢。
// Lumo as something to pose by hand. Same shape as person.js; he has no arms or knees, so every part simply turns towards where you pull it.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const PARTS = [['head', '頭'], ['chest', '上身'], ['hips', '全身'], ['foreL', '左前腳'], ['foreR', '右前腳'], ['hindL', '左後腳'], ['hindR', '右後腳'], ['tail2', '尾巴中段'], ['tail5', '尾巴尖']];
const CHAIN = { head: ['neck', 'head'], chest: ['chest'], foreL: ['foreL'], foreR: ['foreR'], hindL: ['hindL'], hindR: ['hindR'], tail2: ['tail1', 'tail2'], tail5: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'] };
const MOST = { neck: 45, head: 50, chest: 45, fore: 95, hind: 95, tail: 60 }, NAMES = { x: '前後', y: '轉向', z: '側傾' }, bare = n => n.replace(/[LR\d]$/, '');

export function createLumoBody(at, parents) {
  const names = Object.keys(at).filter(n => !n.startsWith('gill')), H = at.hips.y, q = {}, P = {}, W = {}, off = {}, hip = at.hips.clone(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const tips = { head: V(0, 0.02, 0.09), chest: V(0, 0.03, 0.03), tail2: V(0, 0, -0.05), tail5: V(0, -0.005, -0.07) }; for (const n of ['foreL', 'foreR', 'hindL', 'hindR']) tips[n] = V(0, -0.075, 0.01);
  for (const n of names) { const p = parents[n]; q[n] = Q(); P[n] = V(); W[n] = Q(); off[n] = p ? at[n].clone().sub(at[p]) : V(); }
  const order = names.sort((a, b) => depth(a) - depth(b)); function depth(n) { let d = 0; while (n = parents[n]) d++; return d; }
  function follow() { for (const n of order) { const p = parents[n]; if (p) { P[n].copy(off[n]).applyQuaternion(W[p]).add(P[p]); W[n].multiplyQuaternions(W[p], q[n]); } else { P[n].copy(hip); W[n].copy(q[n]); } } }
  const hold = n => { const m = MOST[bare(n)] * D, a = 2 * Math.acos(clamp(Math.abs(q[n].w), 0, 1)); if (a > m) q[n].slerp(Q(), 1 - m / a); };
  const point = id => id === 'hips' ? P.hips.clone() : tips[id].clone().applyQuaternion(W[id]).add(P[id]), other = n => /[LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n;
  const copy = () => ({ hip: hip.clone(), q: Object.fromEntries(names.map(n => [n, q[n].clone()])) }), read = n => { e.setFromQuaternion(q[n]); return { x: e.x / D, y: e.y / D, z: e.z / D }; };
  const body = {
    parts: PARTS, joints: names, q, hip, P, W, at, copy, point, low: () => 0,
    paste(s) { hip.copy(s.hip); for (const n of names) q[n].copy(s.q[n]); follow(); },
    get pose() { return { hip: hip.toArray().map(v => v / H), q: Object.fromEntries(names.map(n => [n, q[n].toArray()])) }; },
    set pose(p) { hip.fromArray(p.hip).multiplyScalar(H); for (const n of names) { if (p.q[n]) q[n].fromArray(p.q[n]).normalize(); else q[n].identity(); } follow(); },
    drag(id, from, to, both = false) {
      body.paste(from); if (id === 'hips') { hip.copy(to); hip.clampLength(0, 0.5); return follow(); }
      for (let i = 0; i < 10; i++) for (const n of [...CHAIN[id]].reverse()) { const a = point(id).sub(P[n]), b = to.clone().sub(P[n]); if (a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) continue; const w = Q().slerp(Q().setFromUnitVectors(a.normalize(), b.normalize()), 0.5).multiply(W[n]); q[n].copy(W[parents[n]]).invert().multiply(w); hold(n); follow(); }
      if (both) body.twin(id.at(-1));
    },
    twin(side) { if (!/[LR]/.test(side)) return; for (const n of names) if (n.endsWith(side)) { const r = q[n]; q[other(n)].set(r.x, -r.y, -r.z, r.w); } follow(); },
    flip() { const s = copy(); hip.x *= -1; for (const n of names) { const r = s.q[other(n)]; q[n].set(r.x, -r.y, -r.z, r.w); } follow(); },
    ground: null,
    sliders(id) {
      const chain = id === 'hips' ? ['hips'] : CHAIN[id], most = id === 'hips' ? 180 : Math.min(180, chain.reduce((s, n) => s + MOST[bare(n)], 0));
      return ['y', 'x', 'z'].map(i => ({ key: i, zh: NAMES[i], min: -most, max: most, get: () => clamp(chain.reduce((s, n) => s + read(n)[i], 0), -most, most), set(v, both) { const more = (v - chain.reduce((s, n) => s + read(n)[i], 0)) / chain.length; for (const n of chain) { const a = read(n); a[i] += more; e.set(a.x * D, a.y * D, a.z * D); q[n].setFromEuler(e); if (n !== 'hips') hold(n); } follow(); if (both) body.twin(id.at(-1)); } }));
    },
  };
  follow(); return body;
}
