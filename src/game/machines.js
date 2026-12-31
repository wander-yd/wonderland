// 電子遊樂場的機台：搖桿和按鈕、彈珠台、夾娃娃機。只有動作，沒有分數，也不會輸。
// What the hands do at the machines of the arcade, and what the machines do meanwhile. Nothing here can be won or lost: it is for the pleasure of doing it.
import { smooth, mix, clamp } from '../maths.js';

const line = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
// Along points [[t, ...values], ...]: between two of them it goes softly, or straight with even.
const along = (keys, t, even = false) => { let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1); return line(a.slice(1), b.slice(1), even ? k : smooth(k, 0, 1)); };

// 可以改：ROUND 是一局幾秒。
export const ROUND = 8.5;
// Cabinets with a stick and six buttons. place(u, y, d): a point of the cabinet in the room, u to the right, d out from the wall. play(i, t): told how far the round is, or null when nobody plays.
export function cabinet(THREE, kit, { id, i, place, stick: [stick, knob, dark], play }) {
  const { part, use, F } = kit, foot = place(-0.15, 0.934, 0.59), p = part(...foot, g => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.075, 10), dark), b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), knob); s.position.set(foot[0], F + foot[1] + 0.035, foot[2]); b.position.set(foot[0], F + foot[1] + 0.078, foot[2]); g.add(s, b); });
  // The stick goes to one side after the other, and rests in between.
  const lean = t => { const on = smooth(t, 1.2, 1.5) * (1 - smooth(t, ROUND - 1.3, ROUND - 1)), n = Math.floor(t * 1.7), way = [[1, 0], [-1, 0.2], [0, -1], [1, 0.4], [-0.7, 0.8], [0, 0]], a = way[(n + i) % 6], b = way[(n + 1 + i) % 6], k = smooth(t * 1.7 % 1, 0.55, 0.85); return [mix(a[0], b[0], k) * 0.24 * on, mix(a[1], b[1], k) * 0.24 * on]; };
  const taps = t => t < 1.2 ? 0 : [0, 1, 0, 3, 4, 1, 2, 0][Math.floor(t * 2.4 + i) % 8], down = t => t < 0.12 ? 1 - t / 0.12 : t < 1.2 || t > ROUND - 1.1 ? 0 : Math.max(0, Math.sin(t * 2.4 % 1 * Math.PI)) ** 4;
  const button = (j, press) => place((j % 3) * 0.06, 0.972 - (j > 2 ? 0.02 : 0) - 0.012 * press, 0.555 + (j > 2 ? 0.062 : 0));
  use({
    id, icon: 'stick', zh: () => '玩一局', at: place(0, 0.99, 0.57), size: [0.12, 0.14, 0.26], steps: 1, near: 1.0, long: ROUND, stay: ROUND - 0.6, side: 'R', grip: 0.25, sound: () => 'click', later: [[1.3, 'stick'], [4.3, 'stick']],
    hand(t) { const n = t * 2.4 % 1, a = taps(t), b = taps(t + 1 / 2.4); return line(button(a, down(t)), button(b, down(t)), t < 1.2 ? 0 : smooth(n, 0.7, 1)); }, palm: () => 'down',
    two(t) { if (t < 0.25 || t > ROUND - 0.7) return null; const [x, z] = lean(t), q = place(-0.15 + Math.sin(x) * 0.08, 1.03, 0.59 + Math.sin(z) * 0.08); return { at: q, grip: 0.7, palm: 'down' }; },
    stand: () => ({ at: place(-0.03, 0.97, 0.57), far: 0.42, eyes: place(0, 1.22, 0.4) }),
    run(t, n) { const [x, z] = n && t < ROUND ? lean(t) : [0, 0], a = place(0, 0, 0), u = place(1, 0, 0).map((v, k) => v - a[k]), d = place(0, 0, 1).map((v, k) => v - a[k]); p.rotation.set((u[2] * x + d[2] * z), 0, -(u[0] * x + d[0] * z)); play(i, n && t < ROUND ? t : null); },
  });
}

// A pinball table: the plunger is pulled and let go, the ball runs its way over the field, the fingers work the flippers.
// The field is a picture of 256 by 640 dots; the ball goes from dot to dot: [seconds, across, down].
const BALL = [[0, 238, 600], [0.75, 238, 600], [1.0, 238, 210], [1.12, 226, 108], [1.26, 172, 34], [1.4, 110, 26], [1.6, 46, 74], [1.8, 58, 128], [1.93, 118, 196], [2.05, 148, 166], [2.17, 100, 150], [2.32, 128, 190], [2.5, 196, 240], [2.85, 206, 420], [3.1, 178, 575], [3.3, 120, 330], [3.45, 84, 184], [3.57, 140, 158], [3.7, 104, 190], [3.9, 40, 300], [4.2, 52, 460], [4.45, 82, 578], [4.7, 160, 300], [4.85, 170, 172], [5.0, 126, 190], [5.3, 104, 330], [5.7, 134, 500], [6.0, 128, 612], [6.12, 128, 640]];
const FLIP = [[2.95, 3.25, 1], [4.3, 4.6, -1], [5.75, 6.05, 1], [5.8, 6.1, -1]], PINLONG = 6.9;      // when, and which: 1 right, -1 left
export function pinball(THREE, kit, { id, place, knob, dark, white, steel }) {
  const { part, use, F } = kit, slope = 0.102, on = (x, y, up = 0.012) => { const v = (y / 640 - 0.5) * 1.05; return place((x / 256 - 0.5) * 0.5, 0.957 - Math.sin(slope) * v + up, 0.75 + Math.cos(slope) * v); };
  const rod0 = place(0.2, 0.775, 1.33), rod = part(...rod0, g => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10).rotateX(Math.PI / 2), steel), b = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 10), knob); a.position.set(rod0[0], F + rod0[1], rod0[2]); b.position.set(rod0[0], F + rod0[1], rod0[2] + 0.05); g.add(a, b); });
  const ball = part(...on(...BALL[0].slice(1)), g => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 16, 12), steel); b.position.set(...on(...BALL[0].slice(1))).setY(F + on(...BALL[0].slice(1))[1]); g.add(b); });
  const flips = [-1, 1].map(s => { const at = on(s < 0 ? 62 : 194, 580), end = on(s < 0 ? 112 : 144, 606), d = new THREE.Vector3(end[0] - at[0], end[1] - at[1], end[2] - at[2]), f = part(...at, g => { const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, d.length(), 4, 10), white); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); q.position.set((at[0] + end[0]) / 2, F + (at[1] + end[1]) / 2, (at[2] + end[2]) / 2); g.add(q); }); return { s, f }; });
  const pull = t => t < 0.75 ? 0.05 * smooth(t, 0.05, 0.6) : 0.05 * Math.max(0, 1 - (t - 0.75) / 0.05), side = s => place(s * 0.31, 0.865, 1.27), up = (t, s) => FLIP.reduce((k, [a, b, q]) => q === s ? Math.max(k, smooth(t, a, a + 0.05) * (1 - smooth(t, b - 0.08, b))) : k, 0);
  use({
    id, icon: 'stick', zh: () => '發一球', at: place(0.1, 0.86, 1.3), size: [0.2, 0.1, 0.1], steps: 1, near: 1.0, long: PINLONG, stay: PINLONG - 0.5, side: 'R', grip: 0.6, sound: () => 'latch', later: [[0.75, 'plunger']],
    hand(t) { const q = rod0.slice(); q[2] += 0.055 + pull(t); return line(q, side(1), smooth(t, 0.95, 1.5)); }, palm: t => t < 1.1 ? 'down' : 'in',
    two: t => t > 0.4 && t < PINLONG - 0.5 ? { at: side(-1), grip: 0.4, palm: 'in' } : null, stand: () => ({ at: place(0, 0.9, 1.3), far: 0.36, eyes: on(128, 330) }),
    run(t, n) {
      const live = n && t < PINLONG, k = live ? t : 0; rod.position.set(rod0[0], F + rod0[1], rod0[2] + (live ? pull(t) : 0)); for (const { s, f } of flips) f.rotation.y = live ? s * -0.95 * up(t, s) : 0;
      const [x, y] = k > 6.12 ? [238, 600] : along(BALL, k, true), p = on(x, y); ball.position.set(p[0], F + p[1], p[2]); ball.visible = !(k > 6.08 && k < 6.5);
    },
  });
}

// 可以改：夾娃娃每一步在第幾秒。OVER 夾子到娃娃上面，PRESS 按下按鈕，LOW 降到底，SHUT 夾緊，HIGH 升回去，THERE 到出口上面，OPEN 放開，END 結束。
const OVER = 2.6, PRESS = 2.8, LOW = 4.1, SHUT = 4.5, HIGH = 5.8, THERE = 7.2, OPEN = 7.35, OUT = 7.9, END = 9.2, SLIP = 5.15, TAKE = 4.3, RETURN = 4.6;
// The claw machine: once the toy slips, once it is caught and falls into the tray, then it is taken out and set down, and at last put back.
// spare: [x, y, z] where a toy can stand outside. toy(g, at): draws one.
export function clawMachine(THREE, kit, { place, spare, toy, chrome, knob, dark }) {
  const { part, use, F } = kit, V = (u, y, d) => place(u, y, d), HANG = 1.3, bar = 1.64, prize = [0.1, 0.945, 0.46], hole = [-0.25, 0, 0.7], tray = V(-0.18, 0.225, 0.925), world = ([u, y, d]) => V(u, y, d);
  const piece = (at, draw) => part(at[0], at[1], at[2], g => { draw(g, (geo, m, x, y, z, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(at[0] + x, F + at[1] + y, at[2] + z); q.rotation.z = rz; g.add(q); return q; }); }, true), home = world([0, HANG, 0.42]);
  const car = piece(home, (g, put) => put(new THREE.BoxGeometry(0.1, 0.04, 0.1), chrome, 0, 0.35, 0)), rope = piece(home, (g, put) => put(new THREE.CylinderGeometry(0.004, 0.004, 1, 8), chrome, 0, 0.5, 0)), head = piece(home, (g, put) => put(new THREE.CylinderGeometry(0.03, 0.042, 0.06, 16), chrome, 0, 0, 0));
  const fingers = [0, 1, 2].map(i => piece(home, (g, put) => { put(new THREE.CapsuleGeometry(0.005, 0.07, 4, 8), chrome, 0.03, -0.035, 0, 0.75); put(new THREE.CapsuleGeometry(0.005, 0.06, 4, 8), chrome, 0.045, -0.09, 0, -0.35); })), won = part(...world(prize), g => toy(g, world(prize)));
  const joy = V(0, 0.75, 0.89), stick = part(...joy, g => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 10), dark), b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), knob); a.position.set(joy[0], F + joy[1] + 0.035, joy[2]); b.position.set(joy[0], F + joy[1] + 0.078, joy[2]); g.add(a, b); });
  const beside = [spare[0] + 0.62, spare[2] + 0.05]; let who = null, now = 0, t0 = END, n0 = 0; const roams = t => [0.22 * Math.sin(t * 0.29 + 1), 0.42 + 0.2 * Math.sin(t * 0.37)];
  // Where the claw hangs: by itself it wanders; in a round it goes over the toy, down, up and to the hole.
  function claw() {
    const t = t0, on = (n0 === 1 || n0 === 2) && t < END, k = on ? smooth(t, 0.15, 0.7) * (1 - smooth(t, OUT, END)) : 0, [ru, rd] = roams(now), [u, d] = t < PRESS ? along([[0, 0, 0.42], [0.9, -0.12, 0.3], [1.7, 0.14, 0.4], [OVER, prize[0], prize[2]]], t) : line([prize[0], prize[2]], [hole[0], hole[2]], smooth(t, HIGH, THERE));
    const deep = on ? smooth(t, PRESS + 0.15, LOW) * (1 - smooth(t, SHUT + 0.1, HIGH)) : 0, y = HANG - deep * (HANG - prize[1] - 0.1), shut = on ? smooth(t, LOW, SHUT) * (1 - smooth(t, OPEN, OPEN + 0.2)) - 0.25 * smooth(t, PRESS, LOW) * (1 - smooth(t, LOW, SHUT)) : 0;
    const at = V(mix(ru, u, k), y, mix(rd, d, k)), sway = on ? 0.05 * Math.sin((t - HIGH) * 7) * Math.exp(-Math.max(0, t - HIGH)) * smooth(t, HIGH, HIGH + 0.2) : 0;
    car.position.set(at[0], F + HANG, at[2]); head.position.set(at[0], F + y, at[2]); rope.position.set(at[0], F + y, at[2]); rope.scale.y = bar - y; fingers.forEach((f, i) => { f.position.set(at[0], F + y, at[2]); f.rotation.set(0, i * 2.094 + 0.5, 0.42 - 0.5 * shut, 'YXZ'); }); head.rotation.z = sway; return at;
  }
  car.userData.move = t => { now = t; claw(); };
  function toyAt(t, n, at) {
    const rest = world(prize), held = [at[0], at[1] - 0.1, at[2]]; if (n === 1 || !n) { if (!n || t < SHUT) return rest; if (t < SLIP) return held; return [rest[0], Math.max(rest[1], drop(SLIP) - 4.9 * (t - SLIP) ** 2), rest[2]]; }
    if (n === 2) { if (t < SHUT) return rest; if (t < OPEN + 0.08) return held; const y = held[1] - 4.9 * (t - OPEN - 0.08) ** 2; if (y > 0.64 && t < OUT) return [held[0], y, held[2]]; return line(V(-0.18, 0.25, 0.76), tray, smooth(t, OUT, OUT + 0.18)); }
    if (n === 3) return t < TAKE ? carries(t, tray, spare) : spare;
    return t < RETURN - 0.7 ? carries(t, spare, tray) : line(tray, V(-0.18, 0.22, 0.72), smooth(t, RETURN - 0.7, RETURN - 0.4)); }
  const drop = t => HANG - (1 - smooth(t, SHUT + 0.1, HIGH)) * (HANG - prize[1] - 0.1) - 0.1, carries = (t, a, b) => { const end = a === spare ? RETURN - 0.7 : TAKE, c = who?.body, f = c?.facing ?? 0, chest = c ? [c.x + Math.sin(f) * 0.36 - Math.cos(f) * 0.1, 0.98, c.z + Math.cos(f) * 0.36 + Math.sin(f) * 0.1] : line(a, b, 0.5); const p = line(line(a, chest, a === tray ? smooth(t, 0.3, 1.3) : smooth(t, 0.1, 0.8)), b, smooth(t, end - (a === spare ? 1.5 : 1.1), end - 0.1)); const out = (a === tray ? 0.24 * Math.sin(Math.PI * smooth(t, 0.05, 1.25)) : 0) + (b === tray ? 0.24 * Math.sin(Math.PI * smooth(t, end - 1.3, end - 0.05)) : 0), o = V(0, 0, 0), d = V(0, 0, 1), u = V(1, 0, 0); for (const i of [0, 2]) p[i] += (d[i] - o[i]) * out + (u[i] - o[i]) * out * 0.9;      // out from under the panel, and past the head beside it
    if (a === spare) p[1] += 0.14 * Math.sin(Math.PI * smooth(t, 0.1, 0.8)); if (b === spare) p[1] += 0.14 * Math.sin(Math.PI * smooth(t, end - 1, end - 0.1)); return p; };
  const lean = t => t < PRESS ? [0.22 * Math.sin(t * 2.6) * smooth(t, 0.2, 0.4) * (1 - smooth(t, OVER - 0.2, OVER)), 0.2 * Math.cos(t * 1.9) * smooth(t, 0.2, 0.4) * (1 - smooth(t, OVER - 0.2, OVER))] : [0, 0], key = V(0.2, 0.79, 0.895);
  use({
    id: 'claw', icon: 'claw', zh: n => n < 2 ? '夾娃娃' : n === 2 ? '拿出娃娃' : '把娃娃放回去', at: V(0.08, 0.82, 0.9), where: n => n === 2 ? tray : n === 3 ? spare : V(0.08, 0.82, 0.9), size: [0.12, 0.12, 0.22], steps: 4, aim(w) { who = w; }, near: n => n === 3 ? 1.35 : 1.05, long: END, stay: n => n < 3 ? OUT : n === 3 ? TAKE : RETURN - 0.6, grip: 0.6, side: 'R', palm: () => null,
    sound: n => n < 3 ? 'click' : null, later: n => n < 3 ? [[0.3, 'claw'], [PRESS, 'click'], [SHUT + 0.2, 'claw'], ...n === 2 ? [[OUT, 'chute']] : []] : [],
    hand(t, n) { if (n === 4 || n === 3 && !t) return t < RETURN - 0.7 ? carries(t, spare, tray) : tray; if (n === 3 || n === 2 && !t) return carries(t, tray, spare); const y = 0.012 * (t < 0.12 ? 1 - t / 0.12 : Math.max(0, 1 - Math.abs(t - PRESS) / 0.12)), over = 0.03 * smooth(t, 0.15, 0.3) * (1 - smooth(t, PRESS - 0.3, PRESS - 0.1)); return [key[0], key[1] - y + over, key[2]]; },
    two(t, n) { if (n > 2 || t < 0.1 || t > OUT - 0.3) return null; const [x, z] = lean(t); return { at: V(Math.sin(x) * 0.08, 0.85, 0.89 + Math.sin(z) * 0.08), grip: 0.7, palm: 'down' }; },
    first: n => n === 3 ? { at: spare, far: 0.5, on: beside } : n === 2 ? { at: tray, far: 0.55, on: [V(0, 0, 1.5)[0], V(-0.08, 0, 0)[2]] } : null,
    stand: (t, n) => n < 3 ? { at: V(0.08, 0.8, 0.88), far: 0.5, eyes: [head.position.x, head.position.y - F, head.position.z] } : (n === 3) === (t > (n === 3 ? 1.45 : 0.55)) ? { at: spare, far: 0.5, on: beside } : { at: tray, far: 0.55, on: [V(0, 0, 1.5)[0], V(-0.08, 0, 0)[2]] },
    run(t, n) {
      t0 = t; n0 = n; const at = claw(), p = toyAt(t, n % 4 === 0 && t >= END ? 0 : n, at), k = n === 4 ? t < RETURN - 0.4 ? 1 : smooth(t, RETURN, RETURN + 0.5) : 1, q = n === 4 && t >= RETURN - 0.4 ? world(prize) : p; won.position.set(q[0], F + q[1], q[2]); won.scale.setScalar(Math.max(0.001, k));
      const [x, z] = n && n < 3 ? lean(t) : [0, 0], a = V(0, 0, 0), u = V(1, 0, 0).map((v, i) => v - a[i]), d = V(0, 0, 1).map((v, i) => v - a[i]); stick.rotation.set(u[2] * x + d[2] * z, 0, -(u[0] * x + d[0] * z));
    },
  });
}
