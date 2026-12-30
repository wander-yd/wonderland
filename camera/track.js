// What the tracker finds, turned into movement: a few numbers for the face, the turn of the head and the way each arm points.
// Nothing here touches the camera or the page, so the tests can use it. Everything is seen from the person: x to their left, y up, z ahead.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = 180 / Math.PI, r3 = v => Math.round(v * 1000) / 1000, ramp = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// MediaPipe's 52 values by name, less what they are while the person rests. The result has the names of REST in src/face/face.js.
export const named = shapes => Object.fromEntries((shapes?.categories ?? []).map(c => [c.categoryName, c.score]));
export function faceOf(now, rest = {}) {
  const v = n => Math.max(0, (now[n] ?? 0) - (rest[n] ?? 0)) / Math.max(0.3, 1 - (rest[n] ?? 0)), way = n => (now[n] ?? 0) - (rest[n] ?? 0), two = n => (v(n + 'Left') + v(n + 'Right')) / 2;
  const smile = two('mouthSmile'), frown = two('mouthFrown'), round = Math.max(v('mouthPucker'), v('mouthFunnel') * 1.3), open = clamp((v('jawOpen') - 0.03) * 1.35, 0, 1), inner = v('browInnerUp'), down = two('browDown'), smiling = 0.12 * smile;
  // Looking down closes the lids a little, and a smile narrows them; neither is a blink.
  const low = Math.max(0, way('eyeLookDownLeft') + way('eyeLookDownRight')) / 2, big = ramp(two('eyeWide'), 0.12, 0.5), lid = s => ramp(v('eyeBlink' + s) - 0.35 * low - smiling, 0.14, 0.5) - 0.6 * ramp(v('eyeWide' + s), 0.12, 0.5);
  // One corner of the mouth higher: small differences are the tracker's, not yours.
  const lean = (v('mouthSmileLeft') - v('mouthSmileRight')) * 0.8 + (v('mouthLeft') - v('mouthRight')) * 0.5, tilt = clamp(inner * 1.5 - two('browOuterUp') * 1.2 - down * 1.7, -1.8, 1.8), up = s => clamp(v('browOuterUp' + s) * 1.9 + inner * 0.7 - v('browDown' + s) * 1.6, -1.25, 2.1);
  const f = {
    shutL: lid('Left'), shutR: lid('Right'), squint: clamp(two('cheekSquint') + two('eyeSquint') * 0.5 + smile * 0.6, 0, 1.1),
    lookX: clamp((way('eyeLookOutLeft') - way('eyeLookInLeft') + way('eyeLookInRight') - way('eyeLookOutRight')) * 0.9, -1, 1), lookY: clamp((way('eyeLookUpLeft') + way('eyeLookUpRight') - way('eyeLookDownLeft') - way('eyeLookDownRight')) * 0.8, -1, 1),
    browL: up('Left'), browR: up('Right'), tilt,
    open, wide: clamp(1 + 0.35 * smile + 0.12 * two('mouthStretch') - 0.55 * round, 0.4, 1.35), round: clamp(round * 1.3, 0, 1), lift: clamp(smile * 1.8 - frown * 2, -1.35, 1.7), teeth: clamp(open > 0.08 ? two('mouthUpperUp') * 1.5 + smile * 0.7 : 0, 0, 1),
    happy: ramp(smile, 0.35, 0.7), iris: 1 - 0.18 * big, slant: clamp(-tilt * 0.65, -1.1, 1.3) * ramp(Math.abs(tilt), 0.2, 0.7), inn: clamp(down * 0.9, 0, 0.9), arch: clamp(two('browOuterUp') * 1.2 + smile * 0.5, 0, 1), uneven: 0,
    side: Math.sign(lean) * clamp((Math.abs(lean) - 0.12) * 1.4, 0, 0.9), wave: 0, blush: 0.4 * ramp(smile, 0.4, 0.9), shine: 0.7 * ramp(smile, 0.3, 0.8),
  };
  for (const k in f) f[k] = r3(f[k]); return f;
}

// The camera seldom stands straight in front: a tablet beside the computer sees you askew, from below, and tilted. While you look at the computer at rest, your head shows the camera which way is ahead, up and left for you.
// Such a frame is three ways, [to your left, up, ahead], as the camera sees them. axesOf reads one from MediaPipe's 4 x 4 (columns first); seenFrom tells a way from that frame.
const STRAIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const axesOf = m => m ? [0, 1, 2].map(c => { const v = [m[c * 4], m[c * 4 + 1], m[c * 4 + 2]], l = Math.hypot(...v) || 1; return v.map(x => x / l); }) : STRAIGHT;
const seenFrom = (axes, v) => axes.map(a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]);

// The turn of the head: [to their left, down, towards their right shoulder], in degrees. rest: the same 4 x 4 while they looked straight ahead.
export function headOf(m, rest = null) {
  const N = axesOf(m).map(v => seenFrom(axesOf(rest), v));
  return [Math.atan2(N[2][0], N[2][2]) * D, -Math.asin(clamp(N[2][1], -1, 1)) * D, Math.atan2(N[0][1], N[1][1]) * D].map(x => Math.round(x * 10) / 10);
}

// MediaPipe's points in metres (y down, z away from the camera), as they would be from straight ahead. rest.turn: the head at rest, rest.yaw: how askew the shoulders looked then.
export function straighten(points, rest) {
  if (!points || !rest?.turn) return points; const axes = axesOf(rest.turn), c = Math.cos(rest.yaw ?? 0), s = Math.sin(rest.yaw ?? 0);
  return points.map(p => { const [x, y, z] = seenFrom(axes, [p.x, -p.y, -p.z]); return { ...p, x: x * c - z * s, y: -y, z: -(x * s + z * c) }; });
}
const turnOf = points => { const l = points[11], r = points[12]; return Math.atan2(l.z - r.z, l.x - r.x); };       // how far the shoulders are turned, to their left
// How the upper body leans and turns: [to their left, forward, to their right side], in degrees, next to how it was at rest. body: straightened points; spot: from spotOf, now and at rest.
const LONG = 0.55, HIGH = 0.72;       // metres from the waist to the shoulders and to the face, about: sideways the shoulders tell, ahead the size of the face
export const spotOf = (place, flat, aspect) => { if (!place || !flat || Math.min(flat[11].visibility ?? 1, flat[12].visibility ?? 1) < 0.5) return null; const far = 0.18 * LENS / place.high, x = ((flat[11].x + flat[12].x) / 2 - 0.5) * aspect / LENS, y = (0.5 - (flat[11].y + flat[12].y) / 2) / LENS; return [x * far, y * far, -far]; };       // the middle of the shoulders, in metres from the camera; a face is about 18 cm high
// How far something has moved since the rest, in metres, seen from the person: [to their left, up, ahead]. What the trackers call straight ahead is the line from the camera to you, not the middle of the picture.
function movedOf(spot, from, rest) { const one = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, z = one(rest.spot.map(x => -x)), x = one([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return seenFrom(axesOf(rest.turn), seenFrom([x, y, z], spot.map((v, i) => v - from[i]))); }
const TURNS = 1.5;       // the tracker sees less of a turn than there is, because it guesses how far away each shoulder is
const LENS = 0.9;        // how far the camera's lens sees: the distance at which the picture is as high as what it shows. Tablets are near this.
export function bodyOf(points, spot, rest) {
  if (!points || !rest?.turn || !rest.spot || !spot) return null;
  const [side, , ahead] = movedOf(spot, rest.spot, rest);
  const turn = turnOf(points) * D; if (Math.abs(turn) > 80) return null;       // taken for someone seen from behind
  return [Math.sign(turn) * Math.max(0, Math.abs(turn) - 2) * TURNS, Math.atan(ahead / HIGH) * D, -Math.atan(side / LONG) * D].map(x => Math.round(x * 10) / 10);
}

// The camera sees no waist and no hips. What they do is worked out from the head and the shoulders, with shares fitted once on 335 recorded pieces of movement of 24 people (CMU Graphics Lab Motion Capture Database, https://mocap.cs.cmu.edu), tested on people left out.
// One row for each thing that is seen, one column for each number that comes out: chest [turned to their left, forward, to their right side], hips the same, in degrees, and the hips moved [to their left, up, ahead] in cm.
const SHARES = [
  [0.18, 0, -0.02, 0.08, 0, -0.01, -0.02, 0, 0],       // the head turned
  [0, -0.02, 0, 0, -0.08, 0, 0, 0, -0.08],       // down
  [0.20, 0, 0.17, 0.07, 0, 0.03, 0.02, 0, 0],       // to the right shoulder
  [0.71, 0, -0.41, 0.40, 0, -0.16, -0.25, 0, 0],       // the head moved to their left
  [0, -0.34, 0, 0, -0.28, 0, 0, -0.07, -0.04],       // up
  [0, 0.78, 0, 0, 0.45, 0, 0, 0.08, 0.25],       // ahead
  [-0.73, 0, -0.17, -0.44, 0, 0.01, 0.82, 0, 0],       // the shoulders moved to their left
  [0, -0.74, 0, 0, -0.08, 0, 0, 0.31, 0.42],       // up
  [0.44, 0, -0.05, 0.24, 0, -0.03, -0.04, 0, 0],       // the turn the tracker sees
];
const SEEN_TURN = 0.5;       // 可以改：轉身有多少直接聽追蹤器的，0 到 1；大一點轉得多，但抖得多。  How much of the turn is the tracker's own; the rest comes from the shares, which are steadier but see less of a big turn.
const FACE = [0, 0.07, 0.08];       // metres from where the head sits on the neck to the middle of the face: nodding moves the face, not the neck
export const headSpotOf = (place, aspect) => { if (!place) return null; const far = 0.18 * LENS / place.high; return [(place.middle[0] - 0.5 * aspect) / LENS * far, (0.5 - place.middle[1]) / LENS * far, -far]; };
// body: from bodyOf; matrix: how the head stands to the camera; head: from headSpotOf. Gives those nine numbers, or body as it is when the face or its rest is not known.
export function wholeOf(body, matrix, spot, head, rest) {
  if (!body || !matrix || !head || !spot || !rest?.head || !rest.spot) return body; const cm = v => clamp(v * 100, -40, 40), ways = axesOf(matrix).map(v => seenFrom(axesOf(rest.turn), v)), nod = FACE.map((v, i) => ways[0][i] * FACE[0] + ways[1][i] * FACE[1] + ways[2][i] * FACE[2] - v);
  const seen = [...headOf(matrix, rest.turn), ...movedOf(head, rest.head, rest).map((v, i) => cm(v - nod[i])), ...movedOf(spot, rest.spot, rest).slice(0, 2).map(cm), body[0]], out = SHARES[0].map((_, c) => seen.reduce((sum, v, r) => sum + v * SHARES[r][c], 0));
  out[0] = SEEN_TURN * body[0] + (1 - SEEN_TURN) * out[0]; return out.map(v => Math.round(v * 10) / 10);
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
export const yawOf = points => points ? turnOf(points) * 0.8 : 0;       // how askew the body stands
const facing = yaw => { const c = Math.cos(yaw), s = Math.sin(yaw); return v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; };
export function fingersOf(points, left, yaw = 0) {
  if (!points) return null; const p = i => [points[i].x, -points[i].y, -points[i].z], [d, b, n] = palm(p, 0, 5, 9, 17, left), seen = v => [dot(v, d), dot(v, b), dot(v, n)], bent = (u, v) => Math.acos(clamp(dot(u, v), -1, 1)) * D, back = facing(yaw), way = (i, k) => one(less(p(k), p(i)));
  const bend = [5, 9, 13, 17].map(i => { const a = way(i, i + 1), m = way(i + 1, i + 2), t = way(i + 2, i + 3), v = seen(a); return [Math.asin(clamp(v[1], -1, 1)) * D, Math.atan2(-v[2], v[0]) * D, bent(a, m), bent(m, t)].map(Math.round); });
  return { palm: [...back(d), ...back(b)].map(r3), bend, thumb: [1, 2, 3].flatMap(i => seen(way(i, i + 1))).map(r3) };
}
// Without the hand tracker the body gives three points of the hand: enough for how the palm lies, roughly.
export function palmFrom(points, left) { if (!points) return null; const w = left ? 15 : 16, p = i => [points[i].x, -points[i].y, -points[i].z], back = facing(yawOf(points)), i = p(w + 4), l = p(w + 2), d = one(less(i.map((x, a) => (x + l[a]) / 2), p(w))), b0 = less(i, l), b = one(b0.map((x, a) => x - dot(b0, d) * d[a])); return [...back(d), ...back(b)].map(r3); }

// Where the face is in the picture: its middle, its half width, the way up and how high it is, all in heights of the picture. face: the chin, forehead and both sides from the face tracker; else the eyes, ears and mouth of the body.
// turn: how the head stands to the camera (4 x 4); then the sizes are those from straight in front.
export function placeOf(face, body, aspect, turn = null) {
  const at = q => [q.x * aspect, q.y], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let chin, top, wide;
  if (face) { const [c, t, l, r] = face.map(([x, y]) => at({ x, y })); chin = c; top = t; wide = Math.hypot(l[0] - r[0], l[1] - r[1]) / 2; }
  else if (body && Math.min(body[2].visibility, body[5].visibility) > 0.5) { const eyes = mid(at(body[2]), at(body[5])), mouth = mid(at(body[9]), at(body[10])), v = [mouth[0] - eyes[0], mouth[1] - eyes[1]]; chin = [mouth[0] + v[0] * 0.75, mouth[1] + v[1] * 0.75]; top = [eyes[0] - v[0] * 1.05, eyes[1] - v[1] * 1.05]; wide = Math.hypot(at(body[7])[0] - at(body[8])[0], at(body[7])[1] - at(body[8])[1]) / 2; }
  else return null; let high = Math.hypot(top[0] - chin[0], top[1] - chin[1]); if (high < 0.02) return null; const axes = face && turn ? axesOf(turn) : null;
  if (axes) { high /= Math.max(0.5, Math.hypot(axes[1][0], axes[1][1])); wide = Math.min(high * 0.5, wide / Math.max(0.5, Math.hypot(axes[0][0], axes[0][1]))); }
  return { middle: mid(chin, top), high, wide: Math.max(wide, high * 0.36), axes };
}
// Where a hand is, seen from the face: x in half widths of the face to their left, y in its heights, 0 the chin and 1 the forehead. touch: 1 at the face, 0 away from it or well in front of it.
// points: of the hand in the picture. ahead: how much closer to the camera the hand is than the face, 1 for the same.
// A camera at one side sees a hand on the cheek beside the face. So this looks where the line from the camera to that point meets the head, a rounded box HEAD of heights of the face, its middle behind the face.
const HEAD = [0, 0.62, 0.55];
function onFace({ high, wide, axes }, x, y) {
  const w = wide / high; if (!axes) return [x / w, y + 0.5]; const r = [w, HEAD[1], HEAD[2]], p = seenFrom(axes, [x, y, 0]), v = seenFrom(axes, [0, 0, 1]); p[2] += HEAD[2];
  let a = 0, b = 0, c = -1; for (let i = 0; i < 3; i++) { a += (v[i] / r[i]) ** 2; b += v[i] * p[i] / r[i] ** 2; c += (p[i] / r[i]) ** 2; } const t = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a; return [(p[0] + v[0] * t) / w, p[1] + v[1] * t + 0.5];
}
export function nearOf(place, points, ahead, aspect) {
  if (!place) return null; const at = points.map(q => onFace(place, (q.x * aspect - place.middle[0]) / place.high, (place.middle[1] - q.y) / place.high)), far = Math.min(...at.map(([x, y]) => Math.hypot(x / 1.25, (y - 0.55) / 0.85))) - 1, touch = (1 - ramp(far, 0.15, 0.7)) * (1 - ramp(ahead, 1.35, 1.7));
  return touch > 0.02 ? { at: at.map(v => v.map(r3)), touch: r3(touch) } : null;
}
export const HAND = [0, 5, 9, 17, 4, 8, 12, 16, 20];       // wrist, index, middle and little knuckle, tips from the thumb on
// How much closer than the face, from how large each looks: a face is about 18 cm high, and the size of a hand comes in metres.
export function aheadOf(place, flat, solid, aspect) { let a = 0, b = 0; for (const [i, k] of [[0, 5], [0, 9], [0, 17], [5, 17]]) { a += Math.hypot((flat[i].x - flat[k].x) * aspect, flat[i].y - flat[k].y); b += Math.hypot(solid[i].x - solid[k].x, solid[i].y - solid[k].y); } return place && b > 0.02 ? a / b / (place.high / 0.18) : 9; }

// All of it together: what the face, body and hand trackers saw last, to { L: { up, low, sure, hand, palm, near, bend, thumb }, R }.
// turn: the head now, rest: what the camera page measured at the start (restOf).
export function limbsOf({ box = null, pose = null, hands = null, turn = null, rest = null }, aspect) {
  const solid0 = pose && straighten(pose.solid, rest), arms = pose && armsOf(solid0.map((p, i) => ({ ...p, visibility: pose.flat[i]?.visibility ?? p.visibility }))), place = placeOf(box, pose?.flat, aspect, turn), yaw = yawOf(solid0), out = { L: arms?.L ?? null, R: arms?.R ?? null };
  for (const left of [true, false]) {
    const s = left ? 'L' : 'R', w = left ? 15 : 16, h = hands?.[s];
    if (h) { const f = fingersOf(straighten(h.solid, rest), left, yaw), near = nearOf(place, HAND.map(i => h.flat[i]), aheadOf(place, h.flat, h.solid, aspect), aspect); out[s] = { ...out[s], ...f, ...near && { near } }; if (out[s].up) { out[s].hand = Math.max(out[s].hand, 0.9); if (near) out[s].sure = Math.max(out[s].sure, 0.6); } }
    else if (out[s]?.hand > 0.5) { const { flat, solid } = pose, z = (solid[7].z + solid[8].z) / 2 - solid[w].z, mid = { x: (flat[w + 2].x + flat[w + 4].x) / 2, y: (flat[w + 2].y + flat[w + 4].y) / 2 }, near = nearOf(place, [flat[w], flat[w + 4], mid, flat[w + 2]], 1 + z * 1.3, aspect); if (near) out[s] = { ...out[s], near, palm: palmFrom(solid0, left) }; }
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
  let faces = [], turns = [], yaws = [], spots = [], heads = []; const mid = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)], each = list => list.length ? list[0].map((_, i) => mid(list.map(t => t[i]))) : null;
  return {
    add(shapes, matrix) { faces.push(shapes); turns.push(matrix); }, get n() { return faces.length; },
    body(points, spot, head = null) { yaws.push(points); if (spot) spots.push(spot); if (head) heads.push(head); }, get bodies() { return yaws.length; },
    take() {
      const turn = each(turns), rest = { face: Object.fromEntries(Object.keys(faces[0] ?? {}).map(k => [k, mid(faces.map(f => f[k]))])), turn };
      // Without the face the camera is taken to stand upright, and only at one side.
      if (yaws.length) { rest.turn ??= STRAIGHT.flatMap(v => [...v, 0]).concat(0, 0, 0, 1); rest.yaw = mid(yaws.map(p => turnOf(straighten(p, { turn: rest.turn })))); rest.spot = each(spots); rest.head = each(heads); } faces = []; turns = []; yaws = []; spots = []; heads = []; return rest;
    },
  };
}

// Which part holds still: none of its points has gone further than a little (in shares of the picture) from where it was for a while (in ms).
// A hand that is being moved by its arm is not still either, so arms and fingers wake each other.
export function createStill({ little = 0.014, long = 900 } = {}) {
  const parts = {}; return {
    see(name, points, now) { const p = parts[name] ??= { at: [], since: now }, was = p.at; if (points.length !== was.length || points.some((q, i) => (q.visibility ?? 1) > 0.5 && Math.hypot(q.x - was[i].x, q.y - was[i].y) > little)) { p.at = points.map(({ x, y }) => ({ x, y })); p.since = now; } },
    has(name, now) { return !!parts[name] && Object.values(parts).every(p => now - p.since > long); },
  };
}

// Which part of the picture a tracker gets: { x, y, s }, corner and size in shares of the picture. In a whole picture the tracker doesn't find a small face or hand at all, in a piece of it it does.
// place: from placeOf; much: how many heights of the face the piece is high. The piece stays where it is until the face leaves its middle, because the tracker has to find its bearings again in a new one.
export const WHOLE = { x: 0, y: 0, s: 1 };
export function pieceOf(place, aspect, much, old = WHOLE) {
  if (!place) return old; const cx = place.middle[0] / aspect, cy = place.middle[1], share = place.high * much / old.s, inside = (c, from) => c - from > old.s * 0.2 && c - from < old.s * 0.8 || from <= 0 && c < old.s * 0.8 || from + old.s >= 0.999 && c > from + old.s * 0.2;
  if (share > 0.62 && (old.s === 1 || share < 2 && inside(cx, old.x) && inside(cy, old.y))) return old;
  const s = clamp(place.high * much, 0.25, 1), y = cy + (much > 5 ? place.high * 1.6 : 0); return s > 0.8 ? WHOLE : { x: clamp(cx - s / 2, 0, 1 - s), y: clamp(y - s / 2, 0, 1 - s), s };
}
// Nobody seen at all: the whole picture and pieces of it in turn.
export const SEARCH = [WHOLE, ...[[0.225, 0.225], [0, 0.45], [0.45, 0.45], [0, 0], [0.45, 0]].map(([x, y]) => ({ x, y, s: 0.55 }))];
export const whole = (p, { x, y, s }) => ({ ...p, x: x + p.x * s, y: y + p.y * s });

// What to tell someone about how they sit, or null: worth a line only after it stays so.
export function adviceOf({ place, pose, arms, hands }, aspect) {
  if (!place) return '看不到你的臉。請把平板轉向你，或坐進畫面裏。'; const x = place.middle[0] / aspect, y = place.middle[1], out = i => pose && (pose[i].y > 0.98 || pose[i].x < 0.02 || pose[i].x > 0.98);
  if (place.high < 0.13) return '你在畫面裏太小。請把平板移近一點。'; if (x < 0.2 || x > 0.8) return `你太靠畫面旁邊。請把平板轉向你。`; if (y < 0.12) return '你的頭快出畫面了。請把平板往上斜一點。';
  if ((arms || hands) && out(15) && out(16)) return y > 0.45 ? '手不在畫面裏。請把平板往下斜一點，讓你的臉在畫面上半。' : '手不在畫面裏，所以手臂不會跟。要用手時舉高一點，或把平板移遠一點。'; return null;
}
