// 不讓手和前臂穿進身體、衣服、牆和旁邊的家具裏。
// Keeps hands and forearms out of whatever somebody wears and of walls and furniture beside them, in any gesture, pose or stance.
//
// The body with its clothes on is described by simple shapes: round every bone of the trunk and the legs a tube that is as wide, in each direction and at each
// height, as the cloth there. They are measured from what is worn, once at every change of clothes, so new and brought clothes need no numbers of their own.
// Each frame a few points of each arm are looked up in those tubes, and the arm gives way as far as they lie inside. Where nothing touches, nothing changes.
import * as THREE from 'three';
import { clamp } from '../maths.js';
export const WAYS = 16;
export const SLICES = 9, LOW = -0.2, HIGH = 1.2;                                     // how the tubes round the bones are measured: so many rings, from where to where along the bone (1 is its whole length), WAYS points in each
const PARTS = 5, TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TUBES = [['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['upperLegL', 'lowerLegL'], ['lowerLegL', 'footL'], ['upperLegR', 'lowerLegR'], ['lowerLegR', 'footR']], ARM = /^(shoulder|upperArm|lowerArm|elbow|hand|finger|thumb|cuff)/;
export const FREE = /^(neck|head|wing|tail|ext|hair|back|lock|wisp|bob|braid|ribbon|foot|toe)/;
const LINES = /^(ink|hem|underhem|halo|glow|wing)$/;                               // outlines and wings are not something to lean on
const MANE = /^(hair|back|lock|wisp|bob|braid)/, ROWS = 10, TIPPED = -1.6, STEPS = 16;      // long hair behind the back, in so many rows from the hips to the neck. A foot from level to standing on its heel, in so many steps

// skins: the meshes that are worn now, modelled in a frame where joint n stands at at[n].
export function createGuard({ group, bones, at }, size = at.hips.y / 0.92) {
  const tubes = TUBES.filter(([a, b]) => at[a] && at[b]).map(([name, next]) => { const axis = at[next].clone().sub(at[name]), long = axis.length(); return { name, bone: bones[name], axis: axis.normalize(), long, wide: new Float32Array((SLICES + 1) * WAYS), bent: name.startsWith('upperLeg') ? new Float32Array((SLICES + 1) * WAYS) : null, widest: 0, along: row => (row / SLICES * (HIGH - LOW) + LOW) * long, m: new THREE.Matrix4(), inv: new THREE.Matrix4() }; });
  const of = Object.fromEntries(tubes.map(t => [t.name, t])), v = V(), w = V(), out = V(), sleeve = { L: 0.035 * size, R: 0.035 * size }, upper = { ...sleeve }, bell = { ...sleeve }, cover = { L: [0, 0], R: [0, 0] }, along = { L: [], R: [] }, girth = { side: 0, deep: 0 }, skull = { back: 0.1 * size }, mane = new Float32Array(ROWS), soles = new Float32Array(STEPS + 1), flap = { long: 0 }; let ready = false, thick = false, sat = false;      // sat: long hair keeps a little further from sleeves and lap, where cloth stands off
  const parent = { spine: of.hips, chest: of.spine, upperLegL: of.hips, upperLegR: of.hips, lowerLegL: of.upperLegL, lowerLegR: of.upperLegR };

  // A wide skirt lies lower on a lap than it stands round a leg. So the thighs have a second shape, measured with every corner where it goes when both legs bend to sit.
  const BEND = -1.4, X = V(1), moved = V(), knee = {}; for (const l of 'LR') knee[l] = of['upperLeg' + l].axis.clone().multiplyScalar(of['upperLeg' + l].long).applyAxisAngle(X, BEND).add(at['upperLeg' + l]);
  const seated = (name, p, into) => { if (name.startsWith('skirt')) name = (p.y > at.lowerLegL.y ? 'upperLeg' : 'lowerLeg') + (p.x > 0 ? 'L' : 'R'); const l = name.at(-1); if (/^upperLeg[LR]$/.test(name)) return into.copy(p).sub(at[name]).applyAxisAngle(X, BEND).add(at[name]); if (/^(lowerLeg|foot|toe)[LR]$/.test(name)) return into.copy(p).sub(at['lowerLeg' + l]).add(knee[l]); if (/^knee[LR]$/.test(name)) return into.copy(p).sub(at['lowerLeg' + l]).applyAxisAngle(X, BEND / 2).add(knee[l]); return into.copy(p); };
  // Notes a corner at v, seen from the joint, in the table of a tube.
  function note(t, W, v) { const k = v.dot(t.axis); v.addScaledVector(t.axis, -k); const row = ((k / t.long - LOW) / (HIGH - LOW)) * SLICES; if (row < 0 || row > SLICES) return; const way = Math.round((Math.atan2(v.x, v.z) / TAU + 1) * WAYS) % WAYS, r = v.length(); for (const n of [Math.floor(row), Math.ceil(row)]) { const q = n * WAYS + way; if (r > W[q]) W[q] = r; } }

  function measure(skins) {
    for (const t of tubes) { t.wide.fill(0); t.bent?.fill(0); } const arms = { L: [], R: [] }, uppers = { L: [], R: [] }, elbows = { L: [], R: [] }, behind = [], rings = { L: [], R: [] }, strands = Array.from(mane, () => []); let skirt = 0; soles.fill(0); flap.long = 0;
    for (const mesh of skins) {
      if (!mesh.isSkinnedMesh || LINES.test(mesh.name) || mesh.material.side === THREE.BackSide || mesh.material.transparent) continue; const g = mesh.geometry, { position: p, skinIndex: j, skinWeight: s } = g.attributes, seen = new Uint8Array(p.count), names = mesh.skeleton.bones.map(b => b.name), home = mesh.skeleton.bones.map(b => {
        for (let o = b; o?.isBone; o = o.parent) { if (o === b && o.name === 'head') return 'skull'; if (ARM.test(o.name)) return /^(lowerArm|upperArm)[LR]$/.test(o.name) ? 'arm ' + o.name : null; if (FREE.test(o.name)) return MANE.test(o.name) ? 'mane' : /^(foot|toe)[LR]/.exec(o.name)?.[0] ?? null; if (of[o.name]) return o.name; } return null; });
      for (const i of g.index.array) {
        if (seen[i]) continue; seen[i] = 1; let b = 0; for (let c = 1; c < 4; c++) if (s.getComponent(i, c) > s.getComponent(i, b)) b = c; let name = home[j.getComponent(i, b)]; if (!name) continue; v.fromBufferAttribute(p, i); const own = names[j.getComponent(i, b)]; if (own.startsWith('hem') && v.z < at.hips.z) flap.long = Math.max(flap.long, at[own].y - v.y);
        if (name === 'skull') { v.sub(at.head); if (v.y > 0.05 * size && v.y < 0.16 * size && Math.abs(v.x) < 0.06 * size && v.z < 0) behind.push(-v.z); continue; }
        if (name === 'mane') { const row = Math.floor((v.y - at.hips.y) / (at.neck.y - at.hips.y) * ROWS); if (row >= 0 && row < ROWS && Math.abs(v.x) < 0.15 * size) strands[row].push(-v.z); continue; }
        if (/^(foot|toe)/.test(name)) { v.sub(at['foot' + name.at(-1)]); for (let i = 0; i <= STEPS; i++) { const a = TIPPED * i / STEPS; soles[i] = Math.max(soles[i], v.z * Math.sin(a) - v.y * Math.cos(a)); } continue; }
        if (name.startsWith('arm')) { const l = name.at(-1), low = name[4] === 'l', a = at[name.slice(4)], e = w.copy(at[(low ? 'hand' : 'lowerArm') + l]).sub(a), long = e.length(), k = v.sub(a).dot(e.divideScalar(long)); if (k > 0 && k < long) { const r = v.addScaledVector(e, -k).length(); (low ? arms : uppers)[l].push(r); if (low) (rings[l][Math.min(PARTS - 1, Math.floor(k / long * PARTS))] ??= []).push(r); if (!low && k > 0.7 * long) elbows[l].push(r); } continue; }
        if (/^(hips|spine)$/.test(name) && v.y < at.upperLegL.y - 0.08 * size) name = 'upperLeg' + (v.x > 0 ? 'L' : 'R');      // a skirt goes with the legs
        if (name.startsWith('upperLeg') && v.y < at['lowerLeg' + name.at(-1)].y) name = 'lowerLeg' + name.at(-1);
        // Where it would be on a lap, for the thigh of its side.
        const l = v.x > 0 ? 'L' : 'R', thigh = of['upperLeg' + l]; if (v.y < at.spine.y) { moved.set(0, 0, 0); for (let c = 0; c < 4; c++) { const g = s.getComponent(i, c); if (g) moved.addScaledVector(seated(names[j.getComponent(i, c)], v, w), g); } if (/^skirt/.test(names[j.getComponent(i, b)])) skirt = 0.045 * size; else if (moved.sub(at[thigh.name]).applyAxisAngle(X, -BEND).z > -0.01) note(thigh, thigh.bent, moved); }      // only its upper half: nothing rests under a thigh
        note(of[name], of[name].wide, v.sub(at[name]));
      }
    }
    // Where no corner lies in a direction, its neighbours tell.
    for (const t of tubes) for (const W of [t.wide, t.bent]) if (W) for (let n = 0; n <= SLICES; n++) { const row = W.subarray(n * WAYS, (n + 1) * WAYS), was = row.slice(); for (let i = 0; i < WAYS; i++) if (!was[i]) row[i] = Math.min(was[(i + 1) % WAYS] || was[(i + 2) % WAYS], was[(i + WAYS - 1) % WAYS] || was[(i + WAYS - 2) % WAYS]); }
    // A skirt with bones of its own lies flat over both thighs, close to them (src/lotus/longskirt.js, src/lotus/skirt.js).
    if (skirt) for (const l of 'LR') { const W = of['upperLeg' + l].bent; for (let n = 0; n <= SLICES; n++) { const high = W[n * WAYS]; if (high) for (let i = -4; i <= 4; i++) W[n * WAYS + (i + WAYS) % WAYS] = Math.min((high + skirt) / Math.max(0.01, Math.cos(i / WAYS * TAU)), 0.2 * size); } }
    const usual = l => l.sort((a, b) => a - b)[Math.floor(l.length * 0.6)] ?? 0.035 * size; for (const l of 'LR') { sleeve[l] = Math.min(0.06 * size, usual(arms[l])); upper[l] = Math.min(0.09 * size, usual(uppers[l])); cover[l] = [[uppers[l], upper[l]], [arms[l], sleeve[l]]].map(([a, least]) => Math.max(least, Math.min(0.08 * size, a[Math.floor(a.length * 0.8)] ?? 0))); along[l] = Array.from({ length: PARTS }, (_, i) => { const a = (rings[l][i] ?? []).sort((a, b) => a - b); return clamp(a[Math.floor(a.length * 0.85)] ?? 0, sleeve[l] * 0.9, 0.085 * size); }); elbows[l].sort((a, b) => a - b); bell[l] = elbows[l][Math.floor(elbows[l].length * 0.9)] ?? upper[l]; }      // bell: how far a wide sleeve hangs from the elbow. cover: a thick sleeve as hair meets it, on its outside. Only with room: elsewhere, as in a crouch, arm and chest leave the hair no way out. along: how thick the sleeve is in each part of the forearm, from the elbow down, for one that lies on a lap
    for (const t of tubes) t.widest = Math.max(...t.wide, ...t.bent ?? []);
    // How much room they take in all, standing: half their width and half their depth. The arms count close to the body, since they give way.
    girth.side = at.upperArmL.x + 2 * upper.L; girth.deep = 0; for (const t of tubes) for (let i = 0; i < t.wide.length; i++) { const a = (i % WAYS) / WAYS * TAU, r = t.wide[i]; girth.side = Math.max(girth.side, Math.abs(at[t.name].x + r * Math.sin(a))); girth.deep = Math.max(girth.deep, Math.abs(at[t.name].z + r * Math.cos(a))); }
    strands.forEach((l, i) => { l.sort((a, b) => a - b); mane[i] = l.length > 40 ? l[Math.floor(l.length * 0.9)] : -9; });
    behind.sort((a, b) => a - b); skull.back = Math.min(0.16 * size, behind[Math.floor(behind.length * 0.9)] ?? 0.1 * size);
    ready = true;
  }
  // How wide a tube is at a height (in rows) and a direction (in ways round).
  function widthAt(W, row, a) { const n = Math.floor(row), fn = row - n, i = Math.floor(a), fi = a - i, at = (n, i) => W[n * WAYS + i % WAYS]; return (at(n, i) * (1 - fi) + at(n, i + 1) * fi) * (1 - fn) + (at(n + 1, i) * (1 - fi) + at(n + 1, i + 1) * fi) * fn; }
  const round = (x, z) => (Math.atan2(x, z) / TAU + 1) * WAYS;
  // How far a ball at p has to move to be out of one tube. Into: the way, in the figure's frame. It is the shortest way, or up from a lap when lift is on and that is not much further.
  let lift = true;
  function push(t, p, thick, into) {
    v.copy(p).applyMatrix4(t.inv); const k = v.dot(t.axis), row = ((k / t.long - LOW) / (HIGH - LOW)) * SLICES; if (row <= 0 || row >= SLICES || parent[t.name]?.lies > 0.5 && (k < 0 || v.z < 0 || parent[t.name].hit)) return 0;      // over a lap only the thigh counts
    v.addScaledVector(t.axis, -k); const far = t.widest + thick; if (v.lengthSq() >= far * far) return 0; const r = v.length(), W = t.lies > 0.5 ? t.bent : t.wide, wide = widthAt(W, row, round(v.x, v.z)); if (!wide) return 0; const d = wide + thick - r; if (d <= 0) return 0;
    if (lift && t.lies > 0.5) { const { x, z } = v; let front = widthAt(W, row, round(x, Math.max(z, Math.abs(x)))); for (let n = 0; n < 2; n++) front = widthAt(W, row, round(x, Math.sqrt(Math.max(1e-4, front * front - x * x)))); const up = Math.sqrt(Math.max(0, (front + thick) ** 2 - x * x)) - z; if (up > 0 && (up < 3 * d || up < 0.14 * size)) { into.set(0, 0, 1).addScaledVector(t.axis, -t.axis.z).normalize().transformDirection(t.m); return up; } }
    into.copy(v).divideScalar(r || 1).transformDirection(t.m); return d;
  }
  // The same for a box of the room. It moves away towards the side the body is on, or over or under an edge that is close. The boxes are in the room, p is in the figure's frame.
  const place = { x: 0, y: 0, z: 0, s: 0, c: 1 }, EDGE = 0.12;
  function clear(b, p, thick, into) {
    const { s, c } = place, x = place.x + p.x * c + p.z * s, y = place.y + p.y, z = place.z - p.x * s + p.z * c, x0 = b.x0 - thick, x1 = b.x1 + thick, y0 = b.y0 - thick, y1 = b.y1 + thick, z0 = b.z0 - thick, z1 = b.z1 + thick;
    if (x <= x0 || x >= x1 || y <= y0 || y >= y1 || z <= z0 || z >= z1) return 0; let least = Infinity, dx = 0, dy = 0, dz = 0;
    if (place.x <= b.x0) { least = x - x0; dx = -1; } else if (place.x >= b.x1) { least = x1 - x; dx = 1; }
    const d = place.z <= b.z0 ? z - z0 : place.z >= b.z1 ? z1 - z : Infinity; if (d < least) { least = d; dx = 0; dz = place.z <= b.z0 ? -1 : 1; }
    if (y1 - y < Math.min(least, EDGE * size)) { least = y1 - y; dx = dz = 0; dy = 1; } if (y - y0 < Math.min(least, EDGE * size)) { least = y - y0; dx = dz = 0; dy = -1; }
    if (least === Infinity) return 0; into.set(dx * c - dz * s, dy, dx * s + dz * c); return least;
  }
  // The two bones of an arm as lengths: puts the elbow back on its circle after either end was moved.
  const line = V(), pole = V();
  function joint(S, E, H, l1, l2) {
    line.copy(H).sub(S); const far = clamp(line.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.9995); line.normalize(); H.copy(S).addScaledVector(line, far);
    pole.copy(E).sub(S); pole.addScaledVector(line, -pole.dot(line)); if (pole.lengthSq() < 1e-10) pole.set(0, 0, -1); pole.normalize(); const k = (l1 * l1 + far * far - l2 * l2) / (2 * l1 * far); E.copy(S).addScaledVector(line, l1 * k).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - k * k)));
  }
  // The points looked at: a share of the way from elbow to wrist, or beyond it along the hand.
  const POINTS = [[0.05, 0], [0.3, 0], [0.55, 0], [0.8, 0], [1, 0.02], [1, 0.08], [1, 0.15]], ROUNDS = 7;
  const arm = () => ({ hand: V(), elbow: V(), toHand: V(), toElbow: V(), lift: true }), state = { L: arm(), R: arm() }, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), hq = new THREE.Quaternion(), sm = new THREE.Matrix4(), um = new THREE.Matrix4(), lm = new THREE.Matrix4(), hm = new THREE.Matrix4(), S = V(), E = V(), H = V(), one = V(), E2 = V(), H2 = V(), p = V(), way = V(), best = V(), s3 = V();
  const turn = (bone, above, from, to) => { above.decompose(s3, q, w); q2.setFromUnitVectors(from.normalize(), to.normalize()).multiply(q).premultiply(q.invert()); bone.quaternion.premultiply(q2); bone.updateMatrix(); };
  // Once a frame, when everything else has had its say. Returns whether an arm was moved.
  // laid(s): for a hand that lies on the lap already (seated/seated.js), how far a point is from what is under it. That hand stays there, only the elbow gives way.
  // going: somebody sits down or gets up. sitting.js takes the hands over the thighs then, and a skirt spreads too wide to push elbows by it.
  // rests(s): how far this arm has come to rest by its own weight (seated/seated.js), 0 to 1. Then it lies on what is really there, and nothing here moves it.
  // room: how much further than touching the arms keep off, in metres.
  // seated: hands lie on the lap, so up is the only way there. near: the boxes beside them in the room, or nothing; of somebody seated only the elbow of a laid arm keeps out of them. on(s): whether that arm may be moved, not one whose hand somebody holds. Hair wants to know where they are in any case (hair).
  function apply(dt, on = () => true, seated = false, near = null, room = 0, laid = () => null, going = false, rests = () => 0) {
    thick = room > 0 || seated; sat = seated; if (!ready) return false; stale = true; for (const t of tubes) { t.bone.updateMatrix(); if (parent[t.name]) t.m.multiplyMatrices(parent[t.name].m, t.bone.matrix); else t.m.copy(t.bone.matrix); t.inv.copy(t.m).invert(); t.lies = t.name.startsWith('upperLeg') ? 1 - Math.abs(v.copy(t.axis).transformDirection(t.m).y) : 0; }
    if (near?.length) { const { position: g, rotation: r } = group; place.x = g.x; place.y = g.y; place.z = g.z; place.s = Math.sin(r.y); place.c = Math.cos(r.y); } else near = null;
    const ease = 1 - Math.exp(-dt * 16); let any = false;
    for (const s of 'LR') {
      const sh = bones['shoulder' + s], up = bones['upperArm' + s], lo = bones['lowerArm' + s], ha = bones['hand' + s], now = state[s]; if (!sh || !ha) continue; for (const b of [sh, up, lo, ha]) b.updateMatrix();
      sm.multiplyMatrices(of.chest.m, sh.matrix); um.multiplyMatrices(sm, up.matrix); lm.multiplyMatrices(um, lo.matrix); hm.multiplyMatrices(lm, ha.matrix); S.setFromMatrixPosition(um); E.setFromMatrixPosition(lm); H.setFromMatrixPosition(hm); one.copy(at['hand' + s]).sub(at['lowerArm' + s]).normalize().transformDirection(hm);
      const line3 = limbs[s]; line3[0].copy(S); line3[1].copy(E); line3[2].copy(H); if (!on(s)) continue;
      // Two tries when something is touched: up from the lap, and the shortest way out. The one that changes the pose less counts, and the last choice is kept unless the other is clearly better.
      const under = laid(s), l1 = S.distanceTo(E), l2 = E.distanceTo(H); let least = Infinity, chosen = now.lift; now.toHand.set(0, 0, 0); now.toElbow.set(0, 0, 0);
      const free = 1 - rests(s); if (free) for (const up of seated ? [true] : [now.lift, !now.lift]) {
        lift = up; E2.copy(E); H2.copy(H); let moved = false, left = 0;
        for (let r = 0; r <= ROUNDS; r++) {
          let most = 0.001, u = 0; for (const [k, on] of POINTS) {
            p.copy(E2).lerp(H2, k).addScaledVector(one, on * size);
            for (const t of tubes) { if (under && (k >= 1 || t.lies > 0.5) || going && (t.lies > 0.2 || t.name === 'hips' && of.upperLegL?.lies > 0.2)) { t.hit = false; continue; } const d = push(t, p, (k < 1 ? sleeve[s] : 0.013 * size) + room, way); t.hit = d > 0; if (d > most) { most = d; u = k; best.copy(way); } }
            if (under && k < 0.9) { const d = along[s][Math.min(PARTS - 1, Math.floor(k * PARTS))] - under(p.x, p.y, p.z); if (d > most) { most = d; u = k; best.set(0, 1, 0); } }
            if (near && (seated ? under && k < 0.6 : true)) for (const b of near) { const d = clear(b, p, under ? Math.max(sleeve[s], along[s][Math.floor(k * PARTS)]) : k < 1 ? sleeve[s] : 0.03 * size, way); if (d > most) { most = d; u = k; best.copy(way); } }
          } left = most; if (most <= 0.001 || r === ROUNDS) break; moved = true;
          const g = under ? most / (1 - Math.min(0.6, u)) ** 2 : most / (u * u + (1 - u) * (1 - u)); E2.addScaledVector(best, g * (1 - u)); if (!under) H2.addScaledVector(best, g * u); joint(S, E2, H2, l1, l2);
        }
        if (!moved) break; E2.sub(E).clampLength(0, 0.25 * size); H2.sub(H).clampLength(0, 0.25 * size); const cost = E2.length() + H2.length() + 8 * left + (up === now.lift ? 0 : 0.05 * size); if (cost < least) { least = cost; chosen = up; now.toHand.copy(H2); now.toElbow.copy(E2); }
      }
      now.lift = chosen; lift = true; H2.copy(now.toHand).multiplyScalar(free); E2.copy(now.toElbow).multiplyScalar(free);
      now.hand.lerp(H2, ease); now.elbow.lerp(E2, ease); if (now.hand.lengthSq() + now.elbow.lengthSq() < 1e-7) continue; any = true;
      E2.copy(E).add(now.elbow); H2.copy(H).add(now.hand); joint(S, E2, H2, l1, l2); line3[1].copy(E2); line3[2].copy(H2); hm.decompose(s3, hq, w);      // the hand itself keeps the way it points
      turn(up, sm, v.copy(E).sub(S), out.copy(E2).sub(S)); um.multiplyMatrices(sm, up.matrix); lm.multiplyMatrices(um, lo.matrix); hm.multiplyMatrices(lm, ha.matrix); H.setFromMatrixPosition(hm); turn(lo, um, v.copy(H).sub(E2), out.copy(H2).sub(E2)); lm.multiplyMatrices(um, lo.matrix); lm.decompose(s3, q, w); ha.quaternion.copy(q.invert().multiply(hq));
    }
    return any;
  }
  // For what swings (src/people/springs.js): moves a point of the room out of the arms and the legs. Long hair falls beside an arm or over a lap then, not through it.
  const limbs = { L: [V(), V(), V()], R: [V(), V(), V()] }, home = new THREE.Matrix4(), back = new THREE.Matrix4(), h = V(), f = V(), legs = tubes.filter(t => /Leg|hips/.test(t.name)); let stale = true;
  // Returns whether it had to move.
  function hair(point) {
    if (!ready) return false; if (stale) { stale = false; home.copy(group.matrixWorld); back.copy(home).invert(); } h.copy(point).applyMatrix4(back); let hit = false;
    for (const s of 'LR') { const [a, b, c] = limbs[s]; for (const [p, q, r] of [[a, b, thick ? cover[s][0] : upper[s]], [b, c, thick ? cover[s][1] : sleeve[s]]]) { const x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, k = clamp(((h.x - p.x) * x + (h.y - p.y) * y + (h.z - p.z) * z) / (x * x + y * y + z * z), 0, 1); f.set(h.x - p.x - x * k, h.y - p.y - y * k, h.z - p.z - z * k); const R = r + (sat ? 0.026 : 0.012) * size, d2 = f.lengthSq(); if (d2 < R * R && d2 > 1e-12) { h.addScaledVector(f, R / Math.sqrt(d2) - 1); hit = true; } } }
    for (const t of legs) { const d = push(t, h, (sat ? 0.024 : 0.01) * size, f); t.hit = d > 0; if (d > 0) { h.addScaledVector(f, d); hit = true; } }
    if (hit) point.copy(h).applyMatrix4(home); return hit;
  }
  // skull.back: how far the head with its hair reaches behind its joint. rear: the same for a bone of the trunk, this share of the way along it.
  const rear = (bone, share) => { const t = of[bone]; return t && ready ? widthAt(t.wide, clamp((share - LOW) / (HIGH - LOW) * SLICES, 0, SLICES - 0.001), WAYS / 2) : 0.1 * size; };
  // Where the arms are now, for the hair, when something has moved them once more after apply().
  function look() { for (const s of 'LR') { const sh = bones['shoulder' + s], l = limbs[s]; if (!sh) continue; sm.copy(of.chest.m); for (const [n, b] of [sh, bones['upperArm' + s], bones['lowerArm' + s], bones['hand' + s]].entries()) { b.updateMatrix(); sm.multiply(b.matrix); if (n) l[n - 1].setFromMatrixPosition(sm); } } }
  // flap.long: how long the hem of a coat hangs behind, 0 without one. trail: how far long hair reaches behind the middle of somebody who stands, at this height; -9 without any. below: how far the shoe reaches under the ankle once the foot is tipped so far (in radians, less than 0: toes up); null as long as nothing was measured.
  const trail = y => { const row = (y - at.hips.y) / (at.neck.y - at.hips.y) * ROWS; return ready && row >= 0 && row < ROWS ? mane[Math.floor(row)] : -9; };
  const below = a => { if (!ready || !soles[0]) return null; const i = clamp(a / TIPPED * STEPS, 0, STEPS - 0.001), n = Math.floor(i); return soles[n] + (soles[n + 1] - soles[n]) * (i - n); };
  return { measure, apply, look, hair, tubes, sleeve, bell, girth, skull, rear, trail, flap, below };
}
