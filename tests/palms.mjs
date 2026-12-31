// node tests/palms.mjs [who,..] : whoever sits has their hands on their lap, in everything they can wear, and not in the air above it.
// Measured against what is drawn, not against the map that src/people/seated/ makes: how far it is from the skin of each hand straight down to the nearest cloth or leg.
import assert from 'node:assert/strict';
import { person, outfitsOf, MAKE } from '../tools/clipping.mjs';
const THREE = await import('three'), { drawnAt } = await import('./setup/drawn.mjs');
const NEAR = 0.025, FLAT = 0.055, STILL = 0.005;                   // metres: the closest part of a hand, most of it (a wide cuff may hold it up a little), how far it may drift
const LINES = /^(ink|hem|underhem|halo|glow|wing)$/, SKIN = /^(body|hands?|skin|gloves?)$/, v = new THREE.Vector3(), at = b => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);

function gaps(her) {
  her.group.updateMatrixWorld(true); const hand = { L: [], R: [] }, tris = [];
  her.group.traverse(m => {
    if (!m.isSkinnedMesh || !m.visible || LINES.test(m.name) || m.material.side === THREE.BackSide || m.material.transparent || !m.geometry.index) return;
    const { skinIndex: J, skinWeight: W, position } = m.geometry.attributes, names = m.skeleton.bones.map(b => { for (let o = b; o?.isBone; o = o.parent) { const n = /^(hand|finger|thumb|lowerArm|upperArm|shoulder|cuff|head|neck)/.exec(o.name); if (n) return n[1] + o.name.replace(/\d+$/, '').at(-1); } return ''; }), P = Array(position.count), main = [];
    const ix = m.geometry.index.array; for (const i of ix) if (!P[i]) { let b = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, b)) b = c; main[i] = names[J.getComponent(i, b)]; P[i] = drawnAt(m, i, v, her.motion.palms.flat).applyMatrix4(m.matrixWorld).toArray(); if (SKIN.test(m.name) && /^(hand|finger|thumb)/.test(main[i])) hand[main[i].at(-1)].push(P[i]); }
    for (let i = 0; i < ix.length; i += 3) tris.push([ix[i], ix[i + 1], ix[i + 2]].map(k => P[k]).concat([ix[i], ix[i + 1], ix[i + 2]].map(k => main[k]).find(Boolean) ?? ''));
  });
  const out = {}; for (const s of 'LR') {
    const pts = hand[s].filter((_, i) => i % Math.ceil(hand[s].length / 120) === 0), low = pts.map(() => -9); assert(pts.length > 50, `hand ${s} is missing`);
    // What may be under a hand: the body and its clothes, and the other hand.
    for (const [a, b, c, who] of tris) { if (who && !(/^(hand|finger|thumb)/.test(who) && who.at(-1) !== s)) continue; const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), z0 = Math.min(a[2], b[2], c[2]), z1 = Math.max(a[2], b[2], c[2]), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-12) continue;
      for (const [i, [x, y, z]] of pts.entries()) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, w = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < 0 || w < 0 || u + w > 1) continue; const h = u * a[1] + w * b[1] + (1 - u - w) * c[1]; if (h > low[i] && h < y + 0.02) low[i] = h; } }
    const all = pts.map((p, i) => p[1] - low[i]).filter(g => g < 1).sort((a, b) => a - b); out[s] = [all[Math.floor(all.length * 0.03)] ?? 9, all[Math.floor(all.length * 0.3)] ?? 9];
  } return out;
}

const bad = []; let n = 0; const most = [0, 0];
for (const who of (process.argv[2] ?? Object.keys(MAKE).join()).split(',')) {
  const p = await person(who), { her } = p, { bones } = her.motion.rig;
  for (const id of outfitsOf(her)) {
    if (!await her.wear(id)) continue; p.pose('stand'); await new Promise(ok => setTimeout(ok)); const last = {}; let jump = 0;
    p.pose('sit'); assert(her.motion.palms.settled, `${who} in ${id}: the hands never come to rest`); const g = gaps(her); n++;
    for (const s of 'LR') { g[s].forEach((d, i) => { most[i] = Math.max(most[i], d); }); if (g[s][0] > NEAR || g[s][1] > FLAT) bad.push(`${who} in ${id}: hand ${s} is ${g[s].map(d => (d * 100).toFixed(1)).join(' and ')} cm above the lap`); last[s] = at(bones['hand' + s]); }
    const were = { L: last.L.clone(), R: last.R.clone() }; for (let i = 0; i < 90; i++) { p.run(1); for (const s of 'LR') { const now = at(bones['hand' + s]); jump = Math.max(jump, now.distanceTo(last[s])); last[s] = now; } }
    for (const s of 'LR') if (last[s].distanceTo(were[s]) > STILL) bad.push(`${who} in ${id}: hand ${s} slides ${(last[s].distanceTo(were[s]) * 1000).toFixed(0)} mm on the lap`); if (jump > STILL) bad.push(`${who} in ${id}: a hand jumps ${(jump * 1000).toFixed(0)} mm`);
  }
}
assert(!bad.length, bad.join('\n'));
console.log(`${n} times somebody sits, the hands lie on the lap: the closest part at most ${(most[0] * 100).toFixed(1)} cm above it, nearly a third of the hand within ${(most[1] * 100).toFixed(1)} cm`);
process.exit(0);
