// 撞球：拿起球桿，俯身，打白球，球會滾、會碰、會入袋；旁邊的三角框把球擺回原位。
// The balls, the cues and the triangle of the pool table. A shot goes the way the player stands to the white ball. How the balls roll is worked out at once when the
// cue is taken, with plain sums and nothing left to chance, and then only played.
import { smooth, clamp } from '../maths.js';

// 可以改：SPEED 是白球出桿時每秒幾公尺，SLOW 是球每秒慢下來多少，DRAG 是越快的球慢得越多，BOUNCE 是碰到邊之後剩下多少速度。
const SPEED = 6.4, SLOW = 0.2, BOUNCE = 0.72;
// 可以改：NEARLY 是差多少弧度以內就幫忙對準最近的球，0 是完全不幫。
const NEARLY = 0.2;
const DRAG = 0.34, R = 0.0286, HIT = 0.97, POCKET = 0.062, STEP = 1 / 240, EVERY = 4, MOST = 11;       // metres and seconds. EVERY: how many steps to one picture that is kept
const COLOURS = [0xf4efe2, 0xd9a52e, 0x2f4f8f, 0xc9382c, 0x6b3f86, 0xc96a2c, 0x2f7a4a, 0x7a2430, 0x1f1f1f, 0xe0b84a, 0x3f6fae];

// The field between the cushions: x0, z0, x1, z1. The pockets are at its corners and half way along its long sides.
export const pocketsOf = ([x0, z0, x1, z1]) => [z0, (z0 + z1) / 2, z1].flatMap((z, i) => [[x0 - (i === 1 ? 0.028 : 0.012), z + (1 - i) * -0.012], [x1 + (i === 1 ? 0.028 : 0.012), z + (1 - i) * -0.012]]);
// Where the balls lie at first: the white one near the south end, the others in a triangle that points at it.
export function rackOf([x0, z0, x1, z1]) {
  const x = (x0 + x1) / 2, foot = z0 + (z1 - z0) * 0.18, out = [[x, z1 - (z1 - z0) / 4 + 0.12]];
  for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) out.push([x + (i - row / 2) * R * 2.03 + 0.0006 * Math.sin(row * 7 + i * 3), foot - row * R * 1.765]);
  return out;
}
// Plays one shot. balls: [[x, z] or null, ...], the white one first; way: [x, z]. Gives { frames, seconds, hits: [[t, how hard, 'ball' | 'side' | 'pocket']], after }.
export function shoot(field, balls, way, speed = SPEED) {
  const [x0, z0, x1, z1] = field, pockets = pocketsOf(field), b = balls.map(p => p && { x: p[0], z: p[1], u: 0, w: 0, in: false }), hits = [], frames = []; Object.assign(b[0], { u: way[0] * speed, w: way[1] * speed });
  for (let n = 0; n * STEP < MOST; n++) {
    const t = n * STEP; if (n % EVERY === 0) frames.push(b.map(p => p && !p.in ? [p.x, p.z] : null)); let moving = false;
    for (const p of b) {
      if (!p || p.in) continue; const v = Math.hypot(p.u, p.w); if (!v) continue; moving = true; const k = Math.max(0, 1 - (SLOW / v + DRAG) * STEP); p.u *= k; p.w *= k; p.x += p.u * STEP; p.z += p.w * STEP;
      if (pockets.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < POCKET)) { p.in = true; hits.push([t, v, 'pocket']); continue; }
      if (p.x < x0 + R && p.u < 0 || p.x > x1 - R && p.u > 0) { hits.push([t, Math.abs(p.u), 'side']); p.x = clamp(p.x, x0 + R, x1 - R); p.u *= -BOUNCE; } if (p.z < z0 + R && p.w < 0 || p.z > z1 - R && p.w > 0) { hits.push([t, Math.abs(p.w), 'side']); p.z = clamp(p.z, z0 + R, z1 - R); p.w *= -BOUNCE; }
    }
    if (!moving) break;
    for (let again = 0; again < 5; again++) for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {      // several times, so that a push goes right through a heap of balls
      const p = b[i], q = b[j]; if (!p || !q || p.in || q.in) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d >= 2 * R || !d) continue;
      const nx = dx / d, nz = dz / d, over = (2 * R - d) / 2, v = (p.u - q.u) * nx + (p.w - q.w) * nz; p.x -= nx * over; p.z -= nz * over; q.x += nx * over; q.z += nz * over; if (v <= 0) continue;
      const k = v * (1 + HIT) / 2; p.u -= k * nx; p.w -= k * nz; q.u += k * nx; q.w += k * nz; if (v > 0.2) hits.push([t, v, 'ball']);
    }
  }
  const after = b.map(p => p && !p.in ? [p.x, p.z] : null); frames.push(after); return { frames, seconds: (frames.length - 1) * STEP * EVERY, hits, after };
}
// The white ball that fell in comes back to its place, or beside it when something lies there.
const back = (field, balls) => { if (balls[0]) return balls; const [x, z] = rackOf(field)[0]; for (let i = 0; i < 12; i++) { const p = [x + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.09, z]; if (balls.every(q => !q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.2 * R)) { balls[0] = p; break; } } return balls; };

// 可以改：每一步在第幾秒。TAKES 手握好、開始拿起來，LINE 球桿擺好，AIM 開始前後試兩下，PULL 往後拉，SHOT 打到球，LAY 把球桿放回去，DONE 放好。
const TAKES = 0.25, LINE = 1.15, AIM = 1.3, PULL = 2.15, SHOT = 2.55, LAY = 3.2, DONE = 4.15;
const CUE = 1.42, TIP = 0.05, BRIDGE = 0.24, ARM = 0.41, RIGHT = 0.17;              // metres: how long a cue is, from its tip to the ball, from the ball to the front hand, or more where that would be further from the body than ARM, and how far beside the middle of the body it goes
// table: { r: [x, z, w, d], h } as in the look's blocks, rail: how wide its wooden edge is, felt: how high the cloth lies.
export function pool(THREE, kit, { table: { r: [X, Z, W, D], h }, rail = 0.13, felt = 0.785 }) {
  const { G, mat, part, use, F } = kit, field = [X + rail, Z + rail, X + W - rail, Z + D - rail], first = rackOf(field), V = (...p) => new THREE.Vector3(...p), UP = V(0, 1, 0);
  let balls = first.map(p => [...p]), shot = null, racking = null;
  // The holes, black, and their shadow on the inner side of the edge.
  const black = mat(0x060505), brass = mat(0x9c7a42);
  for (const [x, z] of pocketsOf(field)) { for (const y of [felt + 0.0015, h + 0.0012]) { const q = new THREE.Mesh(new THREE.CircleGeometry(0.056, 28), black); q.rotation.x = -Math.PI / 2; q.position.set(x, F + y, z); G.add(q); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.004, 6, 28), brass); ring.rotation.x = -Math.PI / 2; ring.position.set(x, F + h + 0.001, z); G.add(ring); }
  for (const [x, z] of pocketsOf(field)) { const wall = (px, pz, w, turn) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h - felt), black); q.position.set(px, F + (h + felt) / 2, pz); q.rotation.y = turn; G.add(q); }, side = x < X + W / 2 ? field[0] + 0.0012 : field[2] - 0.0012, turn = x < X + W / 2 ? Math.PI / 2 : -Math.PI / 2, mid = Math.abs(z - Z - D / 2) < 0.1;
    if (mid) wall(side, z, 0.1, turn); else { const s = z < Z + D / 2 ? 1 : -1, e = x < X + W / 2 ? 1 : -1, end = s > 0 ? field[1] : field[3]; wall(side, end + s * 0.02, 0.055, turn); wall((e > 0 ? field[0] : field[2]) + e * 0.02, end + s * 0.0012, 0.055, s > 0 ? 0 : Math.PI); } }
  // The balls and the shade under them, each drawn in one go. The lamp hangs right above, so they are light on top.
  const round = new THREE.SphereGeometry(R, 20, 14), n = round.attributes.normal, shade = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const y = n.getY(i), s = n.getX(i) * 0.35 + n.getZ(i) * 0.25, k = 0.34 + 0.62 * Math.max(0, y) + 0.16 * (y + 1) / 2, shine = Math.max(0, y * 0.93 + s) > 0.985 ? 1.1 : 0; shade.set([k + shine, k * 0.96 + shine, k * 0.88 + shine], i * 3); }
  round.setAttribute('color', new THREE.BufferAttribute(shade, 3)); const all = new THREE.InstancedMesh(round, new THREE.MeshBasicMaterial({ vertexColors: true }), COLOURS.length), under = new THREE.InstancedMesh(new THREE.CircleGeometry(R * 1.25, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0c1f16, transparent: true, opacity: 0.45, depthWrite: false }), COLOURS.length);
  COLOURS.forEach((c, i) => all.setColorAt(i, new THREE.Color(c))); for (const q of [all, under]) { q.userData.live = true; q.frustumCulled = false; G.add(q); } under.renderOrder = 1; all.userData.each = true;
  const m = new THREE.Matrix4(), draw = (list, sink = () => 0) => { for (let i = 0; i < COLOURS.length; i++) { const p = list[i], s = sink(i); m.makeScale(p ? 1 : 0, p ? 1 : 0, p ? 1 : 0); if (p) m.setPosition(p[0], F + felt + R - s, p[1]); all.setMatrixAt(i, m); if (p) m.setPosition(p[0], F + felt + 0.0022, p[1]); if (s) m.makeScale(0, 0, 0); under.setMatrixAt(i, m); } all.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = true; };
  // Two cues, lying on the long edges with their thick ends to the south, where the first shot is played from. Each is made along y with its tip at the top, and turned from there.
  const wood = mat(0xd0a56a), dark = mat(0x3b2118), white = mat(0xf2ede0), blue = mat(0x4a7fa8), stick = (r0, r1, a, b, q) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, b - a, 12), q); s.position.y = (a + b) / 2; return s; };
  const cues = [X + 0.04, X + W - 0.04].map(x => { const p = part(0, 0, 0, g => g.add(stick(0.0145, 0.0115, 0, 0.5, dark), stick(0.0115, 0.0065, 0.5, CUE - 0.03, wood), stick(0.0065, 0.0062, CUE - 0.03, CUE - 0.008, white), stick(0.0062, 0.0058, CUE - 0.008, CUE, blue))); for (const q of p.children) q.position.y += F; return { p, butt: V(x, h + 0.015, Z + D - 0.18), way: V(0, 0, -1) }; });      // part() counts from the floor, and this one is moved as a whole
  const lay = ({ p }, butt, way) => { p.position.set(butt.x, F + butt.y, butt.z); p.quaternion.setFromUnitVectors(UP, way); }; for (const c of cues) lay(c, c.butt, c.way);

  // The shot as it stands now: the line through the white ball, from where the player was before they fetched the cue.
  function line(who) {
    const [bx, bz] = shot.ball, [hx, hz] = shot.home; let a = Math.atan2(bx - hx, bz - hz), T; for (let i = 0; i < 4; i++) { T = [bx + Math.cos(a) * RIGHT, bz - Math.sin(a) * RIGHT]; a = Math.atan2(T[0] - hx, T[1] - hz); }
    // Nearly at a ball counts as at it, as anybody would aim.
    const off = balls.slice(1).filter(Boolean).map(p => { const d = Math.atan2(p[0] - bx, p[1] - bz) - a; return Math.atan2(Math.sin(d), Math.cos(d)); }).sort((p, q) => Math.abs(p) - Math.abs(q))[0]; if (Math.abs(off ?? 9) < NEARLY) { a += off; T = [bx + Math.cos(a) * RIGHT, bz - Math.sin(a) * RIGHT]; }
    const dx = Math.sin(a), dz = Math.cos(a), reach = Math.min(...[dx > 0 ? (bx - field[0]) / dx : dx < 0 ? (bx - field[2]) / dx : 9, dz > 0 ? (bz - field[1]) / dz : dz < 0 ? (bz - field[3]) / dz : 9]), rise = clamp(Math.atan2(h - felt - R + 0.024, Math.max(0.05, reach)), 0.045, 0.32);
    return { x: dx, z: dz, rise, at: [T[0], felt + R, T[1]], away: Math.hypot(T[0] - who.body.x, T[1] - who.body.z) };
  }
  const way = V(), point = V(), from = V(), to = V(), draws = t => { const saw = 0.05 * Math.sin((t - AIM) * 7) * smooth(t, AIM, AIM + 0.15) * (1 - smooth(t, PULL - 0.15, PULL)); return TIP + 0.02 + saw + 0.13 * smooth(t, PULL, SHOT - 0.12) - (0.21 + 0.03) * clamp((t - SHOT + 0.12) / 0.13, 0, 1) ** 2 + 0.04 * smooth(t, SHOT + 0.3, LAY); };
  // Where the cue is t seconds after the hand took it: its butt in point, its way in way.
  function cueAt(t) {
    const { cue, l } = shot, c = Math.cos(l.rise), gap = R + draws(t), k = smooth(t, TAKES, LINE) * (1 - smooth(t, LAY, DONE)); way.set(l.x * c, -Math.sin(l.rise), l.z * c);
    to.set(shot.ball[0], felt + R, shot.ball[1]).addScaledVector(way, -gap - CUE); from.copy(cue.butt); const flip = Math.sin(k * Math.PI);
    // by the place where the hand holds it, so that it turns in the hand
    const h0 = from.clone().addScaledVector(cue.way, shot.grip), h1 = to.clone().addScaledVector(way, shot.hold()); h0.lerp(h1, k); h0.y += flip * 0.1; const g = shot.grip + (shot.hold() - shot.grip) * k;
    const a = Math.atan2(cue.way.x, cue.way.z), b = Math.atan2(way.x, way.z), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), y = Math.asin(way.y) * k + 0.12 * flip, q = a + d * k; way.set(Math.sin(q) * Math.cos(y), Math.sin(y), Math.cos(q) * Math.cos(y)); return point.copy(h0).addScaledVector(way, -g);
  }
  const spot = d => { const p = point.clone().addScaledVector(way, d); return [p.x, p.y, p.z]; };
  const game = use({
    id: 'pool', icon: 'cue', zh: () => '打一球', at: [first[0][0], felt + R, first[0][1]], size: [0.09, 0.09, 0.09], steps: 1, near: 1.2, long: SHOT + 1, stay: DONE - 0.05, grip: 0.8, side: 'R', deep: 1.95, sound: () => 'latch',
    where: () => [balls[0][0], felt + R, balls[0][1]], busy: () => !!racking,
    aim(who) { const near = cues.map(c => { const s = clamp((who.body.z - c.butt.z) * c.way.z, 0.12, 1.0); return { c, s, far: Math.hypot(who.body.x - c.butt.x, who.body.z - c.butt.z - c.way.z * s) }; }).sort((a, b) => a.far - b.far)[0]; shot = { who, cue: near.c, grip: near.s, ball: [...balls[0]], home: [who.body.x, who.body.z], played: null, hold: () => clamp(CUE + TIP - shot.l.away + 0.02, 0.1, 0.72) }; shot.l = line(who); const { x, z } = shot.l, [hx, hz] = shot.home; let far = shot.l.away; while (far > 0.72 && !who.body.blocked(hx + x * (shot.l.away - far + 0.02), hz + z * (shot.l.away - far + 0.02), who.body.y)) far -= 0.02; shot.spot = [hx + x * (shot.l.away - far), hz + z * (shot.l.away - far)]; },      // spot: as near as the table lets them, on the line they had chosen
    start() { shot.on = true; },
    hand(t) { if (!shot) return [first[0][0], h, first[0][1]]; cueAt(t); const k = smooth(t, TAKES, LINE) * (1 - smooth(t, LAY, DONE)); return spot(shot.grip + (shot.hold() - shot.grip) * k); },
    palm: t => t > 0.35 && t < LAY + 0.15 ? 'in' : 'down',
    two(t) { if (t < 0.45 || t > LAY + 0.1) return null; cueAt(Math.max(t, LINE)); let d = Math.max(BRIDGE, shot.l.away - ARM * (shot.who.acts?.()?.motion?.size ?? 1)); const at = d => [shot.ball[0] - shot.l.x * d, 0, shot.ball[1] - shot.l.z * d], out = (p, by) => p[0] < field[0] - by || p[0] > field[2] + by || p[2] < field[1] - by || p[2] > field[3] + by; if (out(at(d + 0.1), 0)) for (let i = 0; i < 9 && !out(at(d), 0.04); i++) d += 0.02; const p = at(d), over = out(p, 0);      // where the edge would be in the way of the arm, the hand lies on the edge
      p[1] = (over ? h : felt) + 0.012; return { at: p, grip: 0.15, palm: 'down' }; },
    first: () => shot && { at: [shot.cue.butt.x, h, shot.cue.butt.z + shot.cue.way.z * shot.grip], far: 0.4 },
    stand: t => t < LAY ? { at: shot.l.at, far: 0.72, on: shot.spot, eyes: [shot.ball[0] + shot.l.x * 0.5, felt, shot.ball[1] + shot.l.z * 0.5] } : { at: [shot.cue.butt.x, h, shot.cue.butt.z + shot.cue.way.z * shot.grip], far: 0.45 },
    run(t, n) {
      if (!shot || !n) { draw(balls); for (const c of cues) lay(c, c.butt, c.way); return; }
      if (t < PULL) shot.l = line(shot.who); if (t >= SHOT && !shot.played) { shot.played = shoot(field, balls, [shot.l.x, shot.l.z]); game.long = SHOT + Math.max(DONE - SHOT, shot.played.seconds) + 0.05; game.later = heard(shot.played.hits); }
      cueAt(t); lay(shot.cue, point, way); if (t >= DONE) lay(shot.cue, shot.cue.butt, shot.cue.way);
      if (!shot.played) return draw(balls); const { frames, after } = shot.played, i = Math.min(frames.length - 1, Math.floor((t - SHOT) / (STEP * EVERY)));
      if (t >= game.long) { balls = back(field, after.map(p => p && [...p])); shot = null; return draw(balls); }
      // what has just fallen in goes down into the hole
      const old = frames[Math.max(0, i - 8)], now = frames[i].map((p, k) => p ?? old[k]); draw(now, k => { if (frames[i][k] || !old[k]) return 0; let j = i; while (j > 0 && !frames[j][k]) j--; now[k] = nearest(frames[j][k]); return (i - j) / 8 * 0.07; });
    },
    save: () => balls.map(p => p && p.map(v => Math.round(v * 1000) / 1000)), load(v) { shot = null; game.long = SHOT + 1; balls = Array.isArray(v) && v.length === first.length && v[0] ? v.map(p => p && [...p]) : first.map(p => [...p]); },
  });
  const nearest = p => pocketsOf(field).sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]))[0];
  // The loudest of what is to be heard, not closer together than the ear can tell apart.
  function heard(hits) { const out = [[SHOT + 0.02, 'cue']]; for (const [t, v, what] of hits) { const name = what === 'pocket' ? 'pocket' : what === 'side' ? null : v > 1.1 ? 'balls' : v > 0.22 ? 'ball' : null; if (name && t + SHOT - (out.findLast(o => what === 'pocket' ? o[1] === name : true)?.[0] ?? 0) > 0.07) out.push([SHOT + t, name]); } return out; }

  // The triangle hangs at the north end, under the edge. It gathers the balls and goes back.
  const a = 0.155, corner = [0, 1, 2].map(i => [Math.sin(i * 2.0944 + Math.PI) * -a * 1.02, Math.cos(i * 2.0944) * a * 1.02]), frame = part(0, 0, 0, g => { for (let i = 0; i < 3; i++) { const [p, q] = [corner[i], corner[(i + 1) % 3]], s = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, Math.hypot(q[0] - p[0], q[1] - p[1]), 4, 8), dark); s.position.set((p[0] + q[0]) / 2, F, (p[1] + q[1]) / 2); s.quaternion.setFromUnitVectors(UP, V(q[0] - p[0], 0, q[1] - p[1]).normalize()); g.add(s); } });
  const hung = [X + W / 2, 0.6, Z - 0.014], mid = first.slice(1).reduce((s, p) => [s[0] + p[0] / 10, s[1] + p[1] / 10], [0, 0]), over = [mid[0], felt + 0.014, mid[1]], OVER = 1.6, DOWN = 2.0, SNUG = 2.8, LIFT = 3.15, HOME = 4.7, HIGH = 0.13, BAR = 0.079; let were = null;
  // It comes over them from above, is let down round them, goes to and fro once so that they lie close, and is lifted straight up again: slides is that to and fro, for the balls too.
  const slides = t => 0.035 * Math.sin((t - DOWN) / (SNUG - DOWN) * Math.PI * 2) * (t > DOWN && t < SNUG ? 1 : 0) * 0.8;
  const goes = t => { const k = smooth(t, 0.1, OVER) * (1 - smooth(t, LIFT, HOME)), up = HIGH * (1 - smooth(t, OVER, DOWN) * (1 - smooth(t, SNUG, LIFT))) * smooth(k, 0, 0.45) + 0.11 * Math.sin(Math.PI * smooth(k, 0.15, 0.95)), turn = (1 - smooth(k, 0.4, 0.95)) * Math.PI / 2, p = hung.map((v, i) => v + (over[i] - v) * (i === 1 ? smooth(k, 0, 0.45) : smooth(k, 0.4, 1)) + (i === 1 ? up : 0)); p[2] += slides(t); return { k, turn, p }; };
  const bar = (t, side) => { const { p, turn } = goes(t); return [p[0] + side * 0.055, p[1] + BAR * Math.sin(turn) + 0.006, p[2] - BAR * Math.cos(turn)]; };
  use({
    id: 'rack', icon: 'cue', zh: () => '把球擺好', at: [hung[0], hung[1], hung[2]], size: [0.17, 0.16, 0.05], steps: 1, near: 0.95, long: HOME, stay: HOME - 0.05, grip: 0.7, deep: 1.95, sound: () => 'latch', later: [[1.3, 'ball'], [DOWN - 0.05, 'latch'], [DOWN + 0.2, 'ball'], [HOME - 0.05, 'latch']],
    keeps: game, busy: () => !!shot?.on, start() { were = balls.map(p => p && [...p]); racking = true; },
    hand: t => bar(t, -1), palm: () => 'down', two: t => t > 0.1 ? { at: bar(t, 1), grip: 0.7, palm: 'down' } : null,
    stand: () => ({ at: [hung[0], h, hung[2]], far: 0.2 }),
    run(t, n) {
      const { p, turn } = n ? goes(t) : { p: hung, turn: Math.PI / 2 }; frame.position.set(p[0], F + p[1], p[2]); frame.rotation.set(turn, 0, 0);
      if (!n || !were) return; const g = smooth(t, 0.25, OVER), s = slides(t); draw(first.map((q, i) => { const w = were[i] ?? nearest(q); return [w[0] + (q[0] - w[0]) * g, w[1] + (q[1] - w[1]) * g + (i ? s : 0)]; }), i => were[i] ? 0 : 0.07 * (1 - smooth(t, 0.25, 0.5)));
      if (t >= HOME) { balls = first.map(p => [...p]); were = racking = null; draw(balls); }
    },
  });
  draw(balls);
}
