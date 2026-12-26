// What the tracker finds, turned into movement: a few numbers for the face, the turn of the head and the way each arm points.
// Nothing here touches the camera or the page, so the tests can use it. Everything is seen from the person: x to their left, y up, z ahead.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = 180 / Math.PI, r3 = v => Math.round(v * 1000) / 1000, ramp = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// MediaPipe's 52 values by name, less what they are while the person rests. The result has the names of REST in src/face/face.js.
export const named = shapes => Object.fromEntries((shapes?.categories ?? []).map(c => [c.categoryName, c.score]));
export function faceOf(now, rest = {}) {
  const v = n => Math.max(0, (now[n] ?? 0) - (rest[n] ?? 0)) / Math.max(0.3, 1 - (rest[n] ?? 0)), way = n => (now[n] ?? 0) - (rest[n] ?? 0), two = n => (v(n + 'Left') + v(n + 'Right')) / 2;
  const smile = two('mouthSmile'), frown = two('mouthFrown'), round = Math.max(v('mouthPucker'), v('mouthFunnel') * 1.3), open = clamp((v('jawOpen') - 0.03) * 1.35, 0, 1), inner = v('browInnerUp'), down = two('browDown'), smiling = 0.12 * smile;
  // Looking down closes the lids a little, and a smile narrows them; neither is a blink.
  const low = Math.max(0, way('eyeLookDownLeft') + way('eyeLookDownRight')) / 2, lid = s => ramp(v('eyeBlink' + s) - 0.35 * low - smiling, 0.14, 0.5) - 0.35 * ramp(v('eyeWide' + s), 0.12, 0.5);
  const f = {
    shutL: lid('Left'), shutR: lid('Right'), squint: clamp(two('cheekSquint') + two('eyeSquint') * 0.5 + smile * 0.35, 0, 0.8),
    lookX: clamp((way('eyeLookOutLeft') - way('eyeLookInLeft') + way('eyeLookInRight') - way('eyeLookOutRight')) * 0.9, -1, 1), lookY: clamp((way('eyeLookUpLeft') + way('eyeLookUpRight') - way('eyeLookDownLeft') - way('eyeLookDownRight')) * 0.8, -1, 1),
    browL: clamp(v('browOuterUpLeft') * 1.2 + inner * 0.5 - v('browDownLeft') * 1.3, -1, 1), browR: clamp(v('browOuterUpRight') * 1.2 + inner * 0.5 - v('browDownRight') * 1.3, -1, 1), tilt: clamp(inner * 1.1 - two('browOuterUp') * 0.9 - down * 1.2, -1, 1),
    open, wide: clamp(1 + 0.14 * smile + 0.12 * two('mouthStretch') - 0.55 * round, 0.4, 1.15), round: clamp(round * 1.3, 0, 1), lift: clamp(smile * 1.25 - frown * 1.7, -1, 1), teeth: clamp(open > 0.08 ? two('mouthUpperUp') * 1.5 + smile * 0.7 : 0, 0, 1),
  };
  for (const k in f) f[k] = r3(f[k]); return f;
}

// The turn of the head from MediaPipe's 4 x 4 (columns first): [to their left, down, towards their right shoulder], in degrees. rest: the same 4 x 4 while they looked straight ahead.
export function headOf(m, rest = null) {
  const R = [0, 1, 2].map(c => [0, 1, 2].map(r => m[c * 4 + r])).map(c => { const l = Math.hypot(...c) || 1; return c.map(x => x / l); });                  // R[column][row]
  let N = R; if (rest) { const Z = [0, 1, 2].map(c => [0, 1, 2].map(r => rest[c * 4 + r])).map(c => { const l = Math.hypot(...c) || 1; return c.map(x => x / l); }); N = [0, 1, 2].map(c => [0, 1, 2].map(r => R[0][r] * Z[0][c] + R[1][r] * Z[1][c] + R[2][r] * Z[2][c])); }
  return [Math.atan2(N[2][0], N[2][2]) * D, -Math.asin(clamp(N[2][1], -1, 1)) * D, Math.atan2(N[0][1], N[1][1]) * D].map(x => Math.round(x * 10) / 10);
}

// Which way the upper and the lower arms point, from MediaPipe's points in metres. The body may stand askew to the camera; the arms are told from the chest.
const LEFT = [11, 13, 15], RIGHT = [12, 14, 16];
export function armsOf(points) {
  if (!points) return null; const p = i => [points[i].x, -points[i].y, -points[i].z], sub = (a, b) => a.map((x, i) => x - b[i]), unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => r3(x / l)); };
  const across = sub(p(11), p(12)), yaw = Math.atan2(-across[2], across[0]) * 0.8, c = Math.cos(yaw), s = Math.sin(yaw), back = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  const arm = ([a, b, h]) => { const sure = i => points[i].visibility ?? 1; return { up: unit(back(sub(p(b), p(a)))), low: unit(back(sub(p(h), p(b)))), sure: r3(Math.min(sure(a), sure(b))), hand: r3(sure(h)) }; };
  return { L: arm(LEFT), R: arm(RIGHT) };
}

// The rest that everything is measured from: the middle of what was seen for about a second.
export function createCenter() {
  let faces = [], turns = []; const mid = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  return { add(shapes, matrix) { faces.push(shapes); turns.push(matrix); }, get n() { return faces.length; }, take() { const all = { face: Object.fromEntries(Object.keys(faces[0] ?? {}).map(k => [k, mid(faces.map(f => f[k]))])), turn: turns.length ? turns[0].map((_, i) => mid(turns.map(t => t[i]))) : null }; faces = []; turns = []; return all; } };
}
