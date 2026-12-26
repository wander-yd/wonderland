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

// The hand, from its 21 points in metres: how the palm lies [three numbers towards the fingers, three towards the index finger], seen like the arms, and how the fingers bend,
// as src/live/fingers.js takes it: for index to little finger [sideways, first, second, last joint] in degrees, and the way each piece of the thumb points, seen from the palm.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => a.map((x, i) => x - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], one = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const palm = (p, w, index, middle, little, left) => { const d = one(less(p(middle), p(w))), b0 = less(p(index), p(little)), b = one(b0.map((x, i) => x - dot(b0, d) * d[i])); return [d, b, cross(b, d).map(x => x * (left ? 1 : -1))]; };
export const yawOf = points => { if (!points) return 0; const l = points[11], r = points[12]; return Math.atan2(l.z - r.z, l.x - r.x) * 0.8; };       // how askew the body stands
const facing = yaw => { const c = Math.cos(yaw), s = Math.sin(yaw); return v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; };
export function fingersOf(points, left, yaw = 0) {
  if (!points) return null; const p = i => [points[i].x, -points[i].y, -points[i].z], [d, b, n] = palm(p, 0, 5, 9, 17, left), seen = v => [dot(v, d), dot(v, b), dot(v, n)], bent = (u, v) => Math.acos(clamp(dot(u, v), -1, 1)) * D, back = facing(yaw), way = (i, k) => one(less(p(k), p(i)));
  const bend = [5, 9, 13, 17].map(i => { const a = way(i, i + 1), m = way(i + 1, i + 2), t = way(i + 2, i + 3), v = seen(a); return [Math.asin(clamp(v[1], -1, 1)) * D, Math.atan2(-v[2], v[0]) * D, bent(a, m), bent(m, t)].map(Math.round); });
  return { palm: [...back(d), ...back(b)].map(r3), bend, thumb: [1, 2, 3].flatMap(i => seen(way(i, i + 1))).map(r3) };
}
// Without the hand tracker the body gives three points of the hand: enough for how the palm lies, roughly.
export function palmFrom(points, left) { if (!points) return null; const w = left ? 15 : 16, p = i => [points[i].x, -points[i].y, -points[i].z], back = facing(yawOf(points)), i = p(w + 4), l = p(w + 2), d = one(less(i.map((x, a) => (x + l[a]) / 2), p(w))), b0 = less(i, l), b = one(b0.map((x, a) => x - dot(b0, d) * d[a])); return [...back(d), ...back(b)].map(r3); }

// Where the face is in the picture: its middle, its half width, the way up and how high it is, all in heights of the picture. face: the chin, forehead and both sides from the face tracker; else the eyes, ears and mouth of the body.
export function placeOf(face, body, aspect) {
  const at = q => [q.x * aspect, q.y], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let chin, top, wide;
  if (face) { const [c, t, l, r] = face.map(([x, y]) => at({ x, y })); chin = c; top = t; wide = Math.hypot(l[0] - r[0], l[1] - r[1]) / 2; }
  else if (body && Math.min(body[2].visibility, body[5].visibility) > 0.5) { const eyes = mid(at(body[2]), at(body[5])), mouth = mid(at(body[9]), at(body[10])), v = [mouth[0] - eyes[0], mouth[1] - eyes[1]]; chin = [mouth[0] + v[0] * 0.75, mouth[1] + v[1] * 0.75]; top = [eyes[0] - v[0] * 1.05, eyes[1] - v[1] * 1.05]; wide = Math.hypot(at(body[7])[0] - at(body[8])[0], at(body[7])[1] - at(body[8])[1]) / 2; }
  else return null; const high = Math.hypot(top[0] - chin[0], top[1] - chin[1]); return high > 0.02 ? { middle: mid(chin, top), high, wide: Math.max(wide, high * 0.36) } : null;
}
// Where a hand is, seen from the face: x in half widths of the face to their left, y in its heights, 0 the chin and 1 the forehead. touch: 1 at the face, 0 away from it or well in front of it.
// points: of the hand in the picture. ahead: how much closer to the camera the hand is than the face, 1 for the same.
export function nearOf(place, points, ahead, aspect) {
  if (!place) return null; const at = points.map(q => [(q.x * aspect - place.middle[0]) / place.wide, (place.middle[1] - q.y) / place.high + 0.5]), far = Math.min(...at.map(([x, y]) => Math.hypot(x / 1.25, (y - 0.55) / 0.85))) - 1, touch = (1 - ramp(far, 0.15, 0.7)) * (1 - ramp(ahead, 1.35, 1.7));
  return touch > 0.02 ? { at: at.map(v => v.map(r3)), touch: r3(touch) } : null;
}
export const HAND = [0, 5, 9, 17, 4, 8, 12, 16, 20];       // wrist, index, middle and little knuckle, tips from the thumb on
// How much closer than the face, from how large each looks: a face is about 18 cm high, and the size of a hand comes in metres.
export function aheadOf(place, flat, solid, aspect) { let a = 0, b = 0; for (const [i, k] of [[0, 5], [0, 9], [0, 17], [5, 17]]) { a += Math.hypot((flat[i].x - flat[k].x) * aspect, flat[i].y - flat[k].y); b += Math.hypot(solid[i].x - solid[k].x, solid[i].y - solid[k].y); } return place && b > 0.02 ? a / b / (place.high / 0.18) : 9; }

// All of it together: what the face, body and hand trackers saw last, to { L: { up, low, sure, hand, palm, near, bend, thumb }, R }.
export function limbsOf({ box = null, pose = null, hands = null }, aspect) {
  const arms = pose && armsOf(pose.solid.map((p, i) => ({ ...p, visibility: pose.flat[i]?.visibility ?? p.visibility }))), place = placeOf(box, pose?.flat, aspect), yaw = yawOf(pose?.solid), out = { L: arms?.L ?? null, R: arms?.R ?? null };
  for (const left of [true, false]) {
    const s = left ? 'L' : 'R', w = left ? 15 : 16, h = hands?.[s];
    if (h) { const f = fingersOf(h.solid, left, yaw), near = nearOf(place, HAND.map(i => h.flat[i]), aheadOf(place, h.flat, h.solid, aspect), aspect); out[s] = { ...out[s], ...f, ...near && { near } }; if (out[s].up) { out[s].hand = Math.max(out[s].hand, 0.9); if (near) out[s].sure = Math.max(out[s].sure, 0.6); } }
    else if (out[s]?.hand > 0.5) { const { flat, solid } = pose, z = (solid[7].z + solid[8].z) / 2 - solid[w].z, mid = { x: (flat[w + 2].x + flat[w + 4].x) / 2, y: (flat[w + 2].y + flat[w + 4].y) / 2 }, near = nearOf(place, [flat[w], flat[w + 4], mid, flat[w + 2]], 1 + z * 1.3, aspect); if (near) out[s] = { ...out[s], near, palm: palmFrom(solid, left) }; }
  }
  return out.L || out.R ? out : null;
}
// Which hand is which: the tracker says, and if it says the same of both, the wrists of the body decide.
export function sidesOf(list, body, aspect) {
  const out = { L: null, R: null }, far = (h, w) => body ? Math.hypot((h.flat[0].x - body[w].x) * aspect, h.flat[0].y - body[w].y) : 0; if (!list?.length) return null;
  if (list.length === 2 && list[0].left === list[1].left) { const [a, b] = list, straight = body ? far(a, 15) + far(b, 16) <= far(a, 16) + far(b, 15) : a.flat[0].x > b.flat[0].x; return straight ? { L: a, R: b } : { L: b, R: a }; }
  for (const h of list) out[h.left ? 'L' : 'R'] = h; return out;
}

// The rest that everything is measured from: the middle of what was seen for about a second.
export function createCenter() {
  let faces = [], turns = []; const mid = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  return { add(shapes, matrix) { faces.push(shapes); turns.push(matrix); }, get n() { return faces.length; }, take() { const all = { face: Object.fromEntries(Object.keys(faces[0] ?? {}).map(k => [k, mid(faces.map(f => f[k]))])), turn: turns.length ? turns[0].map((_, i) => mid(turns.map(t => t[i]))) : null }; faces = []; turns = []; return all; } };
}
