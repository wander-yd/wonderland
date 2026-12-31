// 你的手摸角色：手機在鏡頭畫面裏認出你的手，算出手在房間裏的哪裏，碰到角色的碰撞箱就算摸到。
// Your own hand, held before the camera. The phone finds 21 points of it (apps/ar/java/.../Hands.java), this tells where they are in the room, whether a finger is on the character, and rubs the character out where the hand is before them.
//
//   const hand = createHand(); scene.add(hand.mesh, hand.dot);      mesh: the hand's outline, drawn last. dot: shows where the finger will arrive
//   hand.learn(facts, camera)                    facts of a picture: now, and hand { late, flat, solid } when there is something new; and the camera that belongs to it
//   hand.update(camera, boxes, body)             once a picture. Gives 'on' with hand.hit when a finger arrives or goes to another part, 'off' when it leaves, or null
//
// How far away the hand is comes from its size: the bones of the palm keep their length, so a palm that looks half as long is twice as far. That is right to several centimetres, not better, so touching is forgiving.
import * as THREE from 'three';
import { clamp } from '../maths.js';

// 可以改：PALM 是你的手腕到中指根有多少公尺；手機總是覺得你的手太遠，就改小一點，太近就改大。
const PALM = 0.095;
// 可以改：手指離她多少公尺就算碰到（TOUCH），碰到後離開多少才算放開（LEAVE），伸過頭多少還算（DEEP）。量得不準，所以要寬鬆。
const TOUCH = 0.05, LEAVE = 0.11, DEEP = 0.28;
// 可以改：離她多近，小光點才開始出現（公尺）。
const SHOWS = 0.35;
// 可以改：手移動時往前猜多少（0 不猜，1 全猜）；大一點跟得緊，但容易過頭。
const GUESS = 0.8;
const REACH = 1.3;             // metres: further from the character than this, nobody's arm reaches, and the phone doesn't look for a hand
const LOST = 350, SURE = 2;    // milliseconds without news of the hand before it is gone (or two and a half looks, if they are slow); looks in a row that have to agree
// 可以改：手指要在她的另一個地方停多少毫秒，才算摸到那裏。太短，停在兩個地方的邊上時，她會一直換反應。
const MOVES = 450;
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]], FIST = [10, 9];      // the tip and the middle joint of each finger. Only a finger that is stretched touches; without one, the knuckles do
// How thick a hand is at each point, metres (half), and the pieces between two points. Point 21 is down the arm.
const THICK = [0.03, 0.018, 0.013, 0.011, 0.009, 0.016, 0.01, 0.009, 0.008, 0.017, 0.01, 0.009, 0.008, 0.016, 0.01, 0.009, 0.008, 0.015, 0.009, 0.008, 0.007, 0.036];
const PIECES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [0, 9], [9, 10], [10, 11], [11, 12], [0, 13], [13, 14], [14, 15], [15, 16], [0, 17], [17, 18], [18, 19], [19, 20], [5, 9], [9, 13], [13, 17], [2, 5], [2, 9], [0, 21]], N = THICK.length, ARM = 0.24, NEAREST = 0.1;

// The 21 points in metres before the camera (x right, y up, z towards you), or null. lens: the camera's projection matrix. flat and solid as in Hands.java.
export function placeHand({ flat, solid }, lens) {
  const s = i => [solid[i * 3], -solid[i * 3 + 1], solid[i * 3 + 2]].map(v => v / 1e4), a = s(0), b = s(9), scale = PALM / Math.max(0.03, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  // A point (X, Y, Z) of the hand, moved by (x, y, far), lies on the line that the picture shows it on: X + x = u (Z + far), Y + y = v (Z + far). far is the slope of X - u Z over u, and of Y - v Z over v.
  const rows = Array.from({ length: 21 }, (_, i) => { const [X, Y, Z] = s(i).map(v => v * scale), u = (flat[i * 2] / 5e3 - 1 + lens[8]) / lens[0], v = (1 - flat[i * 2 + 1] / 5e3 + lens[9]) / lens[5]; return { u, v, z: Z, p: X - u * Z, q: Y - v * Z }; });
  const mean = k => rows.reduce((n, r) => n + r[k], 0) / 21, U = mean('u'), V = mean('v'), P = mean('p'), Q = mean('q'); let up = 0, down = 0; for (const r of rows) { up += (r.u - U) * (r.p - P) + (r.v - V) * (r.q - Q); down += (r.u - U) ** 2 + (r.v - V) ** 2; }
  const far = up / down; if (!(far > 0.12 && far < 1.5)) return null;
  return rows.map(r => { const d = Math.max(0.08, far + r.z); return new THREE.Vector3(r.u * d, r.v * d, -d); });      // on its line in the picture, so that the outline fits
}

export function createHand() {
  const spots = Array.from({ length: N }, () => new THREE.Vector3()), at = Array.from({ length: N }, () => new THREE.Vector3()), speed = Array.from({ length: N }, () => new THREE.Vector3()), been = [], ray = new THREE.Raycaster().ray, eye = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), arm = new THREE.Vector3();
  let known = false, taken = 0, now = 0, on = null, want = '', times = 0, gone = 0, fresh = false, heard = 0, every = 100, useless = 0, since = 0, lead = FIST[0];
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { wide: { value: 1 }, a: { value: PIECES.map(() => new THREE.Vector3()) }, b: { value: PIECES.map(() => new THREE.Vector3()) } },
    vertexShader: `varying vec2 at; varying vec3 A, B; uniform float wide; uniform vec3 a[${PIECES.length}], b[${PIECES.length}];
      void main() { int i = int(position.z + 0.5); A = a[i]; B = b[i]; vec2 way = B.xy - A.xy; float l = length(way); way = l > 1e-5 ? way / l : vec2(1.0, 0.0); float r = max(A.z, B.z); at = mix(A.xy - way * r, B.xy + way * r, position.x) + vec2(-way.y, way.x) * r * position.y; gl_Position = vec4(at.x / wide, at.y, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 at; varying vec3 A, B;
      void main() { vec2 way = B.xy - A.xy; float k = clamp(dot(at - A.xy, way) / max(dot(way, way), 1e-6), 0.0, 1.0), d = distance(at, A.xy + way * k) - mix(A.z, B.z, k);
        if (d > 0.0) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.0, 0.012, -d)); }`,
  });
  // One small sheet for each piece: x along it, y across it, z which one.
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(PIECES.flatMap((_, i) => [0, -1, i, 1, -1, i, 1, 1, i, 0, -1, i, 1, 1, i, 0, 1, i]), 3)), mesh = new THREE.Mesh(g, m), u = m.uniforms; mesh.frustumCulled = false; mesh.renderOrder = 998; mesh.visible = false;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 24), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); dot.renderOrder = 1000; dot.visible = false;

  const hand = {
    mesh, dot, hit: null, looks: 0, finds: 0, spent: 0,
    // far: how far away the hand is, 0 without one. lost: it follows a hand that can't be yours, so another one should be looked for.
    get touching() { return !!on; }, get far() { return known ? at[9].distanceTo(eye) : 0; }, get lost() { if (useless < 4) return false; useless = 0; return true; }, get spots() { return known ? at : null; },
    // Whether they are near enough for an arm.
    near: (camera, body) => Math.hypot(camera.position.x - body.x, camera.position.z - body.z) < REACH,
    learn({ now: time = 0, hand: h }, camera) {
      const c = been.length > 15 ? been.shift() : { see: new THREE.Matrix4(), time: 0 }; c.time = now = time; c.see.copy(camera.matrixWorld); been.push(c); if (!h) return; hand.looks++; hand.spent += h.ms ?? 0;
      const found = h.flat && placeHand(h, camera.projectionMatrix.elements), when = time - h.late; if (!found) { gone++; if (h.flat) useless++; return; } gone = useless = 0; if (known) every += (clamp(time - heard, 0, 600) - every) * 0.3; heard = time; hand.finds++; fresh = true;
      const old = been.reduce((a, b) => Math.abs(b.time - when) < Math.abs(a.time - when) ? b : a, c), gap = when - taken, follows = known && gap > 0 && gap < LOST;
      // The arm goes on from the palm, a little towards the lower edge of the picture, where people's arms come from, and never up to the lens.
      arm.copy(found[0]).sub(found[9]).normalize(); arm.y -= 0.3; arm.setLength(ARM); if (found[0].z + arm.z > -NEAREST) arm.multiplyScalar(clamp((-NEAREST - found[0].z) / arm.z)); found.push(arm.clone().add(found[0]));
      found.forEach((v, i) => { v.applyMatrix4(old.see); if (follows) { p.copy(v).sub(spots[i]).divideScalar(gap); speed[i].lerp(p, 0.6); } else speed[i].set(0, 0, 0); spots[i].copy(v); }); known = true; taken = when;
    },
    update(camera, boxes, body) {
      mesh.visible = dot.visible = false; hand.hit = null; if (known && (now - heard > Math.max(LOST, every * 2.5) || gone >= SURE)) known = false; if (!known) { if (!on) return null; on = null; times = 0; return 'off'; }
      const ahead = clamp(now - taken, 0, 220) * GUESS; spots.forEach((s, i) => at[i].copy(speed[i]).multiplyScalar(ahead).add(s)); eye.setFromMatrixPosition(camera.matrixWorld);
      // A finger is on them when it is seen before them and about as far away. The one that goes deepest counts.
      const out = FINGERS.filter(([tip, mid]) => spots[tip].distanceTo(spots[0]) > spots[mid].distanceTo(spots[0]) * 1.12).map(f => f[0]); let best = null, much = -Infinity; for (const i of !fresh ? [lead] : out.length ? out : FIST) { const far = at[i].distanceTo(eye); ray.origin.copy(eye); ray.direction.copy(at[i]).sub(eye).divideScalar(far); const hit = boxes.hit(ray); if (!hit) continue; const past = far - hit.point.distanceTo(eye); if (past > DEEP || past <= much) continue; much = past; best = hit; lead = i; }
      if (best && much > -SHOWS) { dot.visible = true; dot.position.copy(best.point); dot.quaternion.copy(camera.quaternion); dot.scale.setScalar(on ? 0.95 : 1 - 0.5 * clamp(-much / SHOWS)); dot.material.opacity = on ? 0.95 : 0.15 + 0.6 * (1 - clamp((-much - TOUCH) / SHOWS)); }
      const sheet = Math.hypot(eye.x - body.x, eye.z - body.z), mine = Math.hypot(at[9].x - eye.x, at[9].z - eye.z); if (on || mine < sheet + 0.05) outline(camera);
      if (!fresh) return null; fresh = false; const name = best && much > -(on ? LEAVE : TOUCH) ? best.part + (best.side ?? '') : ''; if (name === (on ?? '')) { times = 0; want = name; return null; }
      if (name !== want || !times) { times = 0; since = now; } times++; want = name; if (times < SURE || on && name && now - since < MOVES) return null; times = 0; on = name || null; hand.hit = name ? best : null; return name ? 'on' : 'off';
    },
    forget() { known = false; on = null; been.length = times = gone = useless = 0; mesh.visible = dot.visible = false; },
  };
  function outline(camera) {
    const wide = u.wide.value = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0], see = at.map((v, i) => { q.copy(v).applyMatrix4(camera.matrixWorldInverse); const d = Math.max(0.05, -q.z); q.applyMatrix4(camera.projectionMatrix); return [q.x * wide, q.y, THICK[i] * camera.projectionMatrix.elements[5] / d]; });
    PIECES.forEach(([a, b], i) => { u.a.value[i].fromArray(see[a]); u.b.value[i].fromArray(see[b]); });
    mesh.visible = true;
  }
  return hand;
}
