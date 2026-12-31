// 鏟子：堆雪、拍平、挖洞。手怎麼拿、每一鏟落在哪裏，都在這裏。
// The shovel: heaping, patting and digging the snow of src/snow/field.js. The shovel leads and both hands follow it, so one movement fits everyone.
// With F it works on what is in front of you, and evens out by itself: it digs where there is most left to dig, over the height of a person. A tap on the picture means exactly that spot.
//
//   const shovel = createShovel({ field, site, light, material, you, puff, heard, tip, others, balls });   you: see snow.js
//   shovel.held, shovel.way ('heap', 'pat' or 'dig'), shovel.choose(way), shovel.take(), shovel.put()
//   shovel.offers()     for F; shovel.tap(o, d) for a tap; shovel.step(dt, pressed)    pressed: F or its button is held down, so it goes on
import * as THREE from 'three';
import { snowTop } from '../house.js';
import { GROUND_Y } from '../world.js';
import { stepAside } from '../player.js';
import { clamp, smooth, turn } from '../maths.js';
import { joiner } from './look.js';
import { BITE } from './field.js';

// 可以改：每個動作：long 是一鏟幾秒，hit 是第幾秒雪才動，far 是最遠能碰到多遠（公尺）。
export const WAYS = { heap: { zh: '堆雪', icon: 'heap', long: 0.92, hit: 0.62, far: 3.2 }, pat: { zh: '拍平', icon: 'pat', long: 0.5, hit: 0.22, far: 1.75 }, dig: { zh: '挖', icon: 'dig', long: 0.74, hit: 0.32, far: 1.75 } };
// 可以改：HOME 是鏟子一開始插在哪裏（x、z、朝哪邊）。AHEAD 是按 F 時雪堆在前面多遠，LOOSE 是每一鏟會散開多少，越大堆出來的雪堆越圓。單位是公尺。
export const HOME = [11.0, 15.6, 0.5], AHEAD = 2.0, LOOSE = 0.75;
const LONG = 1.06, HIGH = [0.2, 0.6, 1.05, 1.5], ASIDE = [0, -0.17, 0.17, -0.34, 0.34], NEAR = 1.5, WOOD = 0xa8794a, IRON = 0x9fa9b4, GRIP = 0x2f2a28;      // LONG: from the tip of the blade to the hand at the end. HIGH, ASIDE: where F looks for snow: metres above the feet, and turned to the side

// The tip of the blade is the origin, the shaft goes up, the hollow side of the blade looks along +z.
export function shovelShape() {
  const j = joiner(), blade = new THREE.BoxGeometry(0.23, 0.30, 0.008, 8, 8, 1), p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.15, w = 1 - 0.16 * smooth(y, 0.12, 0) * (x / 0.115) ** 2; p.setXYZ(i, x * (y > 0.24 ? 1 - (y - 0.24) * 3 : 1), y + 0.03 * (1 - w) * 6 * (y < 0.12 ? 1 : 0) * (1 - y / 0.12), p.getZ(i) + 0.030 * (x / 0.115) ** 2 - 0.02 * smooth(y, 0.2, 0.3)); } blade.computeVertexNormals(); j.put(blade, IRON);
  j.put(new THREE.CylinderGeometry(0.019, 0.022, 0.12, 10).translate(0, 0.33, -0.018), IRON); j.put(new THREE.CylinderGeometry(0.0145, 0.0155, 0.66, 10).translate(0, 0.67, -0.018), WOOD);
  j.put(new THREE.TorusGeometry(0.045, 0.011, 7, 16, Math.PI).rotateZ(Math.PI).translate(0, 1.045, -0.018), GRIP); j.put(new THREE.CylinderGeometry(0.0135, 0.0135, 0.105, 9).rotateZ(Math.PI / 2).translate(0, 1.047, -0.018), WOOD); return j.done();
}

export function createShovel({ field, site, light, material, you, puff, heard = () => {}, tip = () => {}, others = function* () {}, balls }) {
  const { player, out, into, body, foot, here, hands, shoulders, closer, farther } = you, group = new THREE.Group(), tool = new THREE.Mesh(light.ready(shovelShape()), material), lump = new THREE.Mesh(light.ready(new THREE.IcosahedronGeometry(0.1, 3)), material); group.name = 'snow-shovel'; tool.userData.noHint = lump.userData.noHint = true;
  { const g = lump.geometry, n = g.attributes.position.count, c = [], p = g.attributes.position; for (let i = 0; i < n; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.10 * Math.sin(x * 45 + y * 30) * Math.sin(z * 40); p.setXYZ(i, x * k * 0.95, y * k * 1.15, (z < 0 ? z * 0.25 : z * k * 0.8)); c.push(1.2, 1.28, 1.38); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('grain', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1)); const N = g.attributes.normal; for (let i = 0; i < n; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(); N.setXYZ(i, v.x, v.y, v.z); } }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); ring.userData.noHint = true; ring.renderOrder = 2; ring.visible = false; group.add(tool, lump, ring); lump.visible = false;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), good = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite), at = good(site.more.shovel) && you.above(site.more.shovel[0], site.more.shovel[1]) ? site.more.shovel : HOME;
  let stuck = [...at], held = false, way = 'heap', now = null, told = {}, round = 0, ready = false, again = 0, lit = 0, look = null, late = 0; const once = (id, ...text) => { if (!told[id]) { told[id] = true; tip(...text); } };

  // ---- Where the next stroke goes.
  const facing = a => [Math.sin(player.facing + a), Math.cos(player.facing + a)], under = () => field.roofed(player.x, player.z, player.y), rays = (far) => HIGH.flatMap(h => ASIDE.map(a => { const [x, z] = facing(a), o = [player.x, player.y + h, player.z], m = field.value(...o) > 0 ? { at: [o[0] + x * 0.25, o[1], o[2] + z * 0.25], far: 0.25 } : field.meet(o, [x, 0, z], far); return m && { ...m, d: [x, 0, z] }; }).filter(Boolean));
  const deeper = (m, by = 0.14) => [m.at[0] + m.d[0] * by, m.at[1] + m.d[1] * by, m.at[2] + m.d[2] * by];
  function ahead(way) {
    if (!here()) return null; if (way === 'heap') { const [x, z] = facing(0), p = [player.x + x * AHEAD, 0, player.z + z * AHEAD]; return field.inside(p[0], p[2]) ? { at: ground(p[0], p[2]) } : null; }
    const all = rays(1.3).sort((a, b) => a.far - b.far); if (way === 'pat') { const low = [0.85, 1.05, 1.25].flatMap(d => [-0.3, 0, 0.3].map(a => { const [x, z] = facing(a), y = field.top(player.x + x * d, player.z + z * d, foot() + 1.5); return y > snowTop(player.x + x * d, player.z + z * d) + 0.05 ? { at: [player.x + x * d, y, player.z + z * d], d: [x, 0, z] } : null; }).filter(Boolean)), off = all.filter(m => m.far > 0.6), list = off.length > 3 ? off : [...off, ...low]; return list.length ? { at: list[round % list.length].at, d: list[round % list.length].d } : null; }
    for (const m of all) { const p = deeper(m), within = under() || m.d; if (field.dig(...p, within, BITE, true)) return { at: p, d: m.d, within }; } return all.length ? { shell: true } : null;
  }
  const ground = (x, z) => [x, Math.max(field.top(x, z), snowTop(x, z)), z];
  // What a tap on the picture means.
  function pointed(o, d) {
    let m = field.meet(o, d, 16); const s = d[1] < -0.01 ? (snowTop(player.x, player.z) - o[1]) / d[1] : Infinity; if (way !== 'heap' && !m) return null; if (!m || way === 'heap' && s < m.far) { if (s > 16) return null; m = { at: o.map((v, i) => v + d[i] * s) }; }
    const flat = Math.hypot(m.at[0] - player.x, m.at[2] - player.z); if (flat > WAYS[way].far || m.at[1] > foot() + 2.5) return { far: true }; if (way === 'heap') return field.inside(m.at[0], m.at[2]) ? { at: ground(m.at[0], m.at[2]) } : { out: true }; if (way === 'pat') return { at: m.at, d };
    const p = deeper({ ...m, d }), within = under() || d; return field.dig(...p, within, BITE, true) ? { at: p, d, within } : { at: p, d, within: false, r: 0.26 };      // where only the shell is left, it goes through: a window
  }
  // What a heap here would bury: it is as wide as it is high.
  const taken = p => { for (const q of others()) if (Math.hypot(q.body.x - p[0], q.body.z - p[2]) < 0.8) return '有人站在那裏'; const wide = field.wide(p[0], p[2]); return balls.list.some(b => Math.hypot(b.x - p[0], b.z - p[2]) < b.r * 0.8 + wide) ? '那裏有雪球，換個地方堆' : null; };
  // Which way the snow looks at a spot, in your own directions.
  const looks = p => { const e = 0.12, g = i => field.value(...p.map((v, k) => k === i ? v - e : v)) - field.value(...p.map((v, k) => k === i ? v + e : v)), [x, y, z] = [g(0), g(1), g(2)], l = Math.hypot(x, y, z) || 1, s = Math.sin(player.facing), c = Math.cos(player.facing); return [(x * c - z * s) / l, y / l, (x * s + z * c) / l]; };
  function begin(to, own = false) { if (way === 'pat' && to.at) to.n = looks(to.at); now = { way, t: 0, to, own, from: pose(null) }; round++; if (to.at) aim(to.at); }
  const aim = p => { look = { x: p[0], z: p[2], t: 0.6 }; };
  function stroke() {
    if (now) return; const to = ahead(way);
    if (!to) return tip(way === 'heap' ? '走到屋子前面的空地上堆雪' : '先堆一堆雪，再走近一點', way === 'heap' ? '走到屋子前面的空地上堆雪' : '先堆一堆雪，再走近一點');
    if (to.shell) return tip('這裏只剩一層牆了，點牆上任何一點就能開窗', '這裏只剩一層牆了，點牆上任何一點就能開窗'); const no = way === 'heap' && taken(to.at); if (no) return tip(no, no); begin(to);
  }
  function tap(o, d) { if (!held) return false; if (now || !here()) return true; const to = pointed(o, d); if (!to) return true; if (to.far) { tip('太遠了，走近一點', '太遠了，走近一點'); return true; } if (to.out) { tip('走到屋子前面的空地上堆雪', '走到屋子前面的空地上堆雪'); return true; } const no = way === 'heap' && taken(to.at); if (no) { tip(no, no); return true; } begin(to, true); return true; }

  // The moment the snow moves.
  function hit(q) {
    const [x, y, z] = q.to.at; let any;
    if (q.way === 'heap') { const a = Math.random() * 6.283, r = LOOSE * Math.sqrt(Math.random()), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, spot = field.inside(X, Z) && !taken([X, 0, Z]) ? [X, Z] : [x, z]; any = field.heap(...spot); if (!any) once('high', '已經堆到最高了，換旁邊一點', '已經堆到最高了，換旁邊一點'); const p = ground(...spot); puff.burst(p, 0.10); heard('splat', p); }
    else if (q.way === 'pat') { any = field.pat(x, y, z); heard('pat', q.to.at); }
    else { any = field.dig(x, y, z, q.to.within, q.to.r); puff.burst(q.to.at, 0.07, q.to.d.map(v => v * 9)); heard('crunch', q.to.at); }
    if (any) { site.step(0); if (q.way === 'heap') aside(); } return any;
  }
  // Whoever the heap has grown up to steps back.
  function aside() { for (const p of [player, ...[...others()].map(q => q.body)]) { const f = p?.flight; if (f && field.value(p.x, f.alt, p.z) > -1.6) f.alt = Math.max(f.alt, field.top(p.x, p.z) + 0.35); } for (const p of [player, ...[...others()].map(q => q.rest?.seat ? null : q.body)]) if (p?.solid && !p.flight && p.solid(p.x, p.z, p.y)) stepAside(p); }

  // ---- How it is held. H: the hand at the end of the shaft, A: where the blade points, in your own directions (x to the left). up: which way the hollow side looks.
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), blend = (a, b, k) => ({ H: mix(a.H, b.H, k), A: mix(a.A, b.A, k), up: mix(a.up, b.up, k), bend: a.bend + (b.bend - a.bend) * k });
  const carry = () => { const { size: s, high: h, deep: d } = body(); return { H: [-0.24 * s, h - 0.36 * s, d - 0.02 * s], A: [0.50 * s, h - 0.44 * s, d + 0.60 * s], up: [0, 1, 0], bend: 0 }; };
  function pose(q) {
    const { size: s, high: h, deep: d } = body(), rest = carry(); if (!q) return rest; const { t } = q, k = q.t / WAYS[q.way].long, p = into(q.to.at);
    if (q.way === 'heap') {
      const low = { H: [-0.22 * s, h - 0.42 * s, d + 0.12 * s], A: [0.06 * s, 0.0, d + 0.52 * s], up: [0, 1, 0.25], bend: 44 }, lift = { H: [-0.22 * s, h - 0.38 * s, d + 0.10 * s], A: [0.12 * s, h - 0.55 * s, d + 0.95 * s], up: [0, 1, 0], bend: 10 }, toss = { H: [-0.20 * s, h - 0.32 * s, d + 0.14 * s], A: [0.02, h + 0.25 * s, d + 1.0 * s], up: [0, 0.6, 0.8], bend: 4 };
      return t < 0.26 ? blend(q.from, low, smooth(t, 0, 0.26)) : t < 0.48 ? blend(low, lift, smooth(t, 0.26, 0.48)) : t < 0.64 ? blend(lift, toss, smooth(t, 0.46, 0.64)) : blend(toss, rest, smooth(t, 0.68, WAYS.heap.long));
    }
    // Pushing or patting: the tip ends at the spot, and the hands are as far behind as the shaft is long.
    const len = LONG * s * 0.98, high = clamp(p[1] * 0.5 + h * 0.42, h - 0.44 * s, h - 0.10 * s), dx = p[0] + 0.18 * s, dy = p[1] - high, gap = Math.sqrt(Math.max(0.05, len * len - dx * dx - dy * dy)), hit = { H: [-0.18 * s, high, clamp(p[2] - gap, d - 0.06 * s, d + 0.24 * s)], A: p, up: [0, 1, 0.1], bend: clamp((h - 0.45 * s - p[1]) * 45, 0, 38) };
    if (q.way === 'dig') { const back = { ...hit, H: [hit.H[0], hit.H[1], d - 0.08 * s], A: [p[0], p[1] + 0.05, p[2]] }, pull = { ...hit, H: [hit.H[0], hit.H[1] - 0.02, d - 0.04 * s], A: [p[0] + 0.1, p[1] + 0.12, p[2]] }; return t < 0.18 ? blend(q.from, back, smooth(t, 0, 0.18)) : t < 0.34 ? blend(back, hit, smooth(t, 0.18, 0.32)) : blend(hit, k < 0.8 ? pull : rest, k < 0.8 ? smooth(t, 0.36, 0.56) : 1); }
    const up = q.to.n ?? [0, 1, -0.3], raised = { ...hit, up, H: [hit.H[0], hit.H[1] + 0.03, hit.H[2]], A: [p[0], p[1] + 0.30, p[2] - 0.12] }, flat = { ...hit, up }; return t < 0.12 ? blend(q.from, raised, smooth(t, 0, 0.12)) : t < 0.24 ? blend(raised, flat, smooth(t, 0.12, 0.22)) : blend(flat, raised, smooth(t, 0.28, WAYS.pat.long));
  }
  const X = V(), Y = V(), Z = V(), H = V(), A = V(), M = new THREE.Matrix4(), way3 = ([x, y, z]) => { const s = Math.sin(player.facing), c = Math.cos(player.facing); return V(x * c + z * s, y, z * c - x * s); };
  let shown = null; const v3 = V(), round3 = { L: 0, R: 0 };      // how far each hand has gone round the shaft
  function hold(dt) {
    const want = pose(now); shown = shown && now?.way !== 'dig' ? blend(shown, want, 1 - Math.exp(-dt * 26)) : shown ? blend(shown, want, 1 - Math.exp(-dt * 34)) : want; const { size: s } = body();
    H.set(...out(...shown.H)); A.set(...out(...shown.A)); Y.copy(H).sub(A).normalize(); Z.copy(way3(shown.up)); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z); tool.quaternion.setFromRotationMatrix(M); tool.scale.setScalar(s); tool.position.copy(H).addScaledVector(Y, -LONG * s); tool.updateMatrixWorld(true);
    // The left hand carries from below, the right one holds the end from above. What an arm lacks, the whole shovel comes closer, so that no hand ever lets go.
    // A hand may go round the shaft: it does until its fingers point the way the forearm does, so that the wrist stays straight.
    const arms = shoulders(), grab = (e, y, face, along) => { const p = tool.localToWorld(V(0, y, -0.018)), n = way3(face), l = way3(along); n.addScaledVector(Y, -n.dot(Y)).normalize(); l.addScaledVector(Y, -l.dot(Y)); l.addScaledVector(n, -l.dot(n)).normalize(); const f = arms?.[e].fore; if (f) { const x = f.dot(l), y = f.dot(v3.crossVectors(Y, l)), to = Math.hypot(x, y) > 0.2 ? clamp(Math.atan2(y, x), -1.5, 1.5) : 0; round3[e] += (to - round3[e]) * (1 - Math.exp(-dt * 6)); n.applyAxisAngle(Y, round3[e]); l.applyAxisAngle(Y, round3[e]); } return { on: 'world', to: p.addScaledVector(n, -0.030 * s).addScaledVector(l, -0.078 * s), elbow: [0.8, -0.6, -0.25], twist: 0, wrist: [0, 0, 0], face: n.toArray(), along: l.toArray(), holds: { shape: 'shaft', at: tool.matrixWorld } }; };
    // The right hand lies over the piece across the end, its fingers the way the forearm goes.
    const across = () => { const f = arms?.R.fore ?? way3([0, -0.5, 0.8]), l = V().copy(f).addScaledVector(X, -f.dot(X)).normalize(), n = V().crossVectors(X, l), p = tool.localToWorld(V(0, 1.047, -0.018)); return { on: 'world', to: p.addScaledVector(n, -0.028 * s).addScaledVector(l, -0.080 * s), elbow: [0.8, -0.6, -0.25], twist: 0, wrist: [0, 0, 0], face: n.toArray(), along: l.toArray(), holds: { shape: 'bar', at: tool.matrixWorld } }; };
    const both = { L: grab('L', 0.73, [0.15, 1, 0.1], [-1, 0.05, 0.25]), R: across() }; if (arms) {
      const by = V(), v = V(); for (let i = 0; i < 6; i++) for (const e of ['L', 'R']) { v.copy(arms[e].at).sub(both[e].to).sub(by); const lack = v.length() - arms[e].long * 0.955; if (lack > 0) by.addScaledVector(v.normalize(), lack * (i < 5 ? 0.8 : 1)); }
      tool.position.add(by); tool.updateMatrixWorld(true); both.L.to.add(by); both.R.to.add(by);
    }
    hands(both, shown.bend);
    lump.visible = !!now && now.way === 'heap' && now.t > 0.22 && now.t < 0.60; if (lump.visible) { if (!lump.userData.lit) { lump.userData.lit = true; lit = 0; } lump.position.copy(tool.localToWorld(V(0, 0.15, 0.03))); lump.quaternion.copy(tool.quaternion); lump.scale.setScalar(s * smooth(now.t, 0.2, 0.3)); lump.updateMatrixWorld(true); }
  }
  function plant() { const [x, z, a] = stuck, y = Math.max(snowTop(x, z), field.top(x, z, 1)); tool.scale.setScalar(1); tool.position.set(x, y - 0.17, z); tool.rotation.set(0.10, a, 0.13); tool.updateMatrixWorld(true); lump.visible = ring.visible = false; lit = 0; }
  function shine(dt) { if ((lit -= dt) > 0) return; lit = held ? 0.12 : 0.6; const h = light.at(tool.position.x, tool.position.z), roof = held && under() ? 0.4 : 1; if (!held && h.key === tool.userData.key) return; tool.userData.key = h.key; light.lay(tool.geometry, tool.matrixWorld, h, () => roof); if (lump.visible) light.lay(lump.geometry, lump.matrixWorld, h, () => roof); else lump.userData.lit = false; }
  // The ring on the snow: where F would work now.
  const N = V(), UP = V(0, 0, 1); function mark(dt) {
    if (now && !you.bare()) { ring.material.opacity = 0.75; return; } if ((late -= dt) > 0) return; late = 0.12; const to = you.idle() && !you.bare() ? ahead(way) : null; ring.visible = !!to?.at; if (!to?.at) return; let p = to.at, r = way === 'heap' ? 0.62 : way === 'pat' ? 0.42 : 0.30, n = [0, 1, 0];
    if (way !== 'heap') { if (way === 'dig') p = p.map((v, i) => v - to.d[i] * 0.14); const e = 0.12, g = i => field.value(...p.map((v, k) => k === i ? v - e : v)) - field.value(...p.map((v, k) => k === i ? v + e : v)); n = [g(0), g(1), g(2)]; }
    N.set(...n).normalize(); ring.position.set(...p).addScaledVector(N, 0.05); ring.quaternion.setFromUnitVectors(UP, N); ring.scale.setScalar(r); ring.material.opacity = 0.42;
  }
  // Never under the snow or out of reach: where nobody could get at it, it stands at the nearest spot that is free, behind whoever put it there, so that it is not in front of what comes next.
  const free = (x, z) => you.above(x, z) && Math.max(field.top(x, z), snowTop(x, z)) < GROUND_Y + 0.3 && [0, 1, 2, 3, 4, 5, 6, 7].some(i => { const a = i * Math.PI / 4, p = x + Math.sin(a) * 0.8, q = z + Math.cos(a) * 0.8; return you.above(p, q) && !player.solid(p, q, GROUND_Y); });
  function rescue() { const [x, z, a] = stuck; for (let r = 0; r < 9; r += 0.4) for (let i = 0; i < (r ? 16 : 1); i++) { const b = a + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, p = x + Math.sin(b) * r, q = z + Math.cos(b) * r; if (free(p, q)) { stuck = [p, q, a]; return; } } stuck = [...HOME]; }
  rescue(); plant();

  const flat = () => Math.hypot(stuck[0] - player.x, stuck[1] - player.z);
  function put(back = false) {
    if (!held) return; held = false; now = null; shown = null; hands(null); const p = !back && here() ? out(-0.5, 0, 0.12) : null; if (p && you.above(p[0], p[2]) && !(field.value(p[0], foot() + 0.6, p[2]) > 0)) stuck = [p[0], p[2], player.facing]; rescue(); site.more.shovel = stuck.map(v => +v.toFixed(2)); site.save(); plant(); heard('crunch', [stuck[0], 0, stuck[1]]);
  }
  function take() { held = true; ready = false; shown = null; late = 0; heard('crunch', [stuck[0], 0, stuck[1]]); once('how', '按住 {use} 一直堆，按 {tool} 換動作：堆雪、拍平、挖', '按住右下角一直堆，下面可以換動作：堆雪、拍平、挖'); }
  const api = {
    group, take, put, tap, stroke, get held() { return held; }, get busy() { return !!now; }, get way() { return way; }, get stuck() { return stuck; },
    choose(to) { if (!WAYS[to]) return; way = to; late = 0; if (to === 'dig') once('dig', '先挖一個門走進去，在裏面挖不會挖破屋頂', '先挖一個門走進去，在裏面挖不會挖破屋頂'); }, next() { const all = Object.keys(WAYS); api.choose(all[(all.indexOf(way) + 1) % all.length]); },
    offers() {
      if (held) { const [x, z] = facing(0); return [{ id: 'stroke', hold: true, zh: WAYS[way].zh, icon: WAYS[way].icon, at: [player.x + x * 0.4, foot() + 0.8, player.z + z * 0.4], use: stroke }]; }
      return you.idle() && here() && flat() < NEAR ? [{ id: 'shovel', zh: '拿起鏟子', icon: 'dig', at: [stuck[0], 0.4, stuck[1]], use: take, touch: tool.localToWorld(V(0, 1.0, 0)).toArray() }] : [];
    },
    // pressed(): whether F is held.
    step(dt, pressed = false) {
      if (!held) { shine(dt); return; } if (look) { player.facing += turn(Math.atan2(look.x - player.x, look.z - player.z) - player.facing) * (1 - Math.exp(-dt * 12)); if ((look.t -= dt) < 0) look = null; }
      if (now) { now.t += dt; if (now.way !== 'heap' && now.t < WAYS[now.way].hit) closer(now.to.at, 1.02 * body().size + body().deep * 0.5, dt), farther(now.to.at, 0.84 * body().size, dt); if (!now.done && now.t >= WAYS[now.way].hit) { now.done = true; hit(now); } if (now.t >= WAYS[now.way].long) { const was = now; now = null; if (pressed && !was.own) { const same = was.way === 'heap' && way === 'heap' && Math.hypot(was.to.at[0] - player.x, was.to.at[2] - player.z) < WAYS.heap.far, to = same ? { at: ground(was.to.at[0], was.to.at[2]) } : ahead(way); if (to?.at && !(way === 'heap' && taken(to.at))) begin(to); } } }
      if (!pressed) { ready = true; again = 0.3; } else if (!now && ready && (again -= dt) < 0) { again = 0.3; const to = ahead(way); if (to?.at && !(way === 'heap' && taken(to.at))) begin(to); }      // still held: it goes on as soon as it can
      hold(dt); mark(dt); shine(dt);
    },
    home() { if (held) put(true); stuck = [...HOME]; delete site.more.shovel; plant(); },
  }; return api;
}
