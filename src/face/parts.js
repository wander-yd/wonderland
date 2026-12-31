// 讓任何人的臉動起來：自己的臉圖拆成眼皮、眼珠、眉毛和嘴巴，由顯示卡邊移動邊拼回去。
// Moves the face of anybody. tools/face-parts.py takes the pieces out of the character's own picture; here the graphics card puts them together again, each a little moved.
// At rest the character wears their own picture, untouched. Nothing is painted and no picture is sent while a face moves, only some two hundred numbers, so it costs far less than a canvas.
//
//   const art = await loadParts('lotus')        null for someone who has no pieces
//   const own = createParts(fig, art)            own.show(s)   s: see REST in face.js
//   own.over(shader)                             turns the shader of the face into one that draws only brows and eyes, for the layer above the hair (through.js)
//
// Lengths in here are those of Wander's face, the first that could move: `unit` in the data says how many points of this picture make one of his.
import * as THREE from 'three';
import { loadPicture } from '../picture.js';
import { clamp, mix, smooth } from '../maths.js';

const N = 32, KINDS = ['lash', 'shut', 'fold', 'shutfold', 'low', 'brow', 'iris', 'light', 'white', 'lip'], NONE = [0, 0, 1, 1];
// 可以改：每個人動得多大，1 和 Wander 一樣。lid 上眼皮，squint 下眼皮，look 眼珠，brow 眉毛，mouth 嘴巴，hatch 臉很紅時頰上的斜線（0 是不畫，自己的臉圖已經有了）。
export const MUCH = { lotus: { squint: 0.25, look: 1.4 }, metachan: { squint: 0.25, look: 1.4, hatch: 0 }, daisy: { look: 1.4, brow: 0.8, mouth: 0.7 }, 'daisy-new': { look: 1.4, brow: 0.8, mouth: 0.7 }, coco: { lid: 0.75, squint: 0.4, look: 1.2, mouth: 0.8, hatch: 0 } };

// How much somebody moves, with the ones above for everything their line leaves out.
export const muchOf = who => ({ lid: 1, squint: 1, look: 1, brow: 1, mouth: 1, hatch: 1, ...MUCH[who] });

const cut = new Map();
export function loadParts(who) {
  if (!(who in MUCH)) return null; if (!cut.has(who)) cut.set(who, (async () => {
    const at = f => new URL(f, import.meta.url).href, [data, parts, skin] = await Promise.all([fetch(at(`./cut/${who}.json`)).then(r => r.json()), loadPicture(at(`./cut/${who}.webp`)), loadPicture(at(`../maker/faces/${who}/blank.webp`))]);
    for (const t of [parts, skin]) { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; } return { ...data, who, much: muchOf(who), parts, skin };
  })()); return cut.get(who);
}

const HEAD = `
uniform sampler2D faceSkin, faceParts; uniform vec4 faceSize, faceOn, faceBox[10], faceAt[10], lashNow[${N + 1}], lashOwn[${N + 1}], lidNow[${N + 1}], lipsNow[${N + 1}], lashSpan[2], ownSpan, lidSpan, irisMove[2], glintMove[2], foldMove[2], browMove[2], faceEye, faceNear, lipsNear, faceMid, faceUnit, lipSpan, lipMore; uniform vec3 lipLine, faceThrown, faceWhite; uniform vec4 faceRim; uniform float faceSquint, faceOther, faceLaugh, lipOwn;
vec4 faceRow(vec4 a, vec4 b, float t) { return mix(a, b, t); }
#define ROW(c, t) faceRow(c[int(min((t) * ${N}.0, ${N - 1}.0))], c[int(min((t) * ${N}.0, ${N - 1}.0)) + 1], (t) * ${N}.0 - floor(min((t) * ${N}.0, ${N - 1}.0)))
vec4 facePiece(int n, vec2 q, vec2 dx, vec2 dy, bool all) { vec4 b = faceBox[n], a = faceAt[n]; vec2 t = (q - b.xy) / b.zw, c = clamp(t, 0.0, 1.0); if (all) c = clamp(t, 0.06, 0.94); else if (t != c) return vec4(0.0); vec2 k = a.zw / b.zw; return textureGrad(faceParts, a.xy + c * a.zw, dx * k, dy * k); }
vec4 faceLay(vec4 under, vec4 top, float k) { float a = top.a * k, o = a + under.a * (1.0 - a); return vec4(o > 0.0 ? (top.rgb * a + under.rgb * under.a * (1.0 - a)) / o : vec3(0.0), o); }
float faceBand(float v, float a, float b, float soft) { return smoothstep(a - soft, a + soft, v) * (1.0 - smoothstep(b - soft, b + soft, v)); }
vec4 faceBlush(vec2 P, vec4 c) {
  bool other = P.x > faceSize.z; vec2 at = (P - vec2(other ? 2.0 * faceSize.z - faceMid.x : faceMid.x, faceMid.y)) / faceUnit.xy; float r = length(at / vec2(1.45, 1.0)) / 92.0, much = faceOn.z;
  c = faceLay(c, vec4(0.807, 0.139, 0.117, 1.0), 1.33 * much * (r < 0.5 ? mix(0.4, 0.22, r * 2.0) : max(0.0, 0.44 * (1.0 - r))));
  if (much > 0.7 && r < 1.0 && faceThrown.z > 0.0) for (int i = 0; i < 4; i++) { vec2 a = vec2(float(i) * 28.0 - 50.0, -22.0), d = vec2(18.0, 36.0), p = vec2(other ? -at.x : at.x, at.y) - a; p -= d * clamp(dot(p, d) / dot(d, d), 0.0, 1.0); c = faceLay(c, vec4(0.515, 0.080, 0.072, 1.0), faceThrown.z * min(1.0, (much - 0.7) * 2.0) * (1.0 - smoothstep(1.4, 3.0, length(p)))); }
  return c;
}
vec4 faceBrow(vec2 P, vec4 c, vec2 dx, vec2 dy) {
  bool other = P.x > faceSize.z; vec2 q = other ? vec2(2.0 * faceSize.z - P.x, P.y) : P; vec4 b = browMove[other ? 1 : 0], box = faceBox[5]; vec2 pivot = box.xy + box.zw * 0.5, r = (q - pivot - b.xy) / faceUnit.xy;
  r = mat2(cos(b.z), sin(b.z), -sin(b.z), cos(b.z)) * r * faceUnit.xy + pivot; r.y += b.w * sin(3.14159 * clamp((r.x - box.x) / box.z, 0.0, 1.0)); return faceLay(c, facePiece(5, r, dx, dy, false), 1.0);
}
vec4 faceEyes(vec2 P, vec4 c, vec2 dx, vec2 dy) {
  bool other = P.x > faceSize.z; int e = other ? 1 : 0; vec2 q = other ? vec2(2.0 * faceSize.z - P.x, P.y) : P;
  vec4 span = lashSpan[e], fold = foldMove[e], iris = irisMove[e], glint = glintMove[e]; float soft = 0.7 * max(length(vec2(dx.y, dy.y)), 0.6);
  if (fold.z < 1.0) c = faceLay(c, facePiece(2, q - fold.xy, dx, dy, false), 1.0 - fold.z); if (fold.z > 0.0) c = faceLay(c, facePiece(3, q - fold.xy + faceMid.zw, dx, dy, false), fold.z);
  float s = (q.x - span.x) / (span.y - span.x), t = clamp(s, 0.0, 1.0), u = (q.x - lidSpan.x) / (lidSpan.y - lidSpan.x); vec4 now4 = ROW(lashNow, t), own = ROW(lashOwn, t); vec2 now = other ? now4.zw : now4.xy;
  if (span.w > 0.0 && u > 0.0 && u < 1.0 && s > 0.0 && s < 1.0) {
    vec4 l4 = ROW(lidNow, acos(1.0 - 2.0 * u) / 3.14159); float lid = other ? l4.y : l4.x, under = smoothstep(-soft, soft, q.y - (now.x + now.y) * 0.5), d = max(lidSpan.z * span.w, soft) * 0.5, edge = 1.0 - smoothstep(lid - d, lid + d, q.y), full = 1.0 - smoothstep(lid, lid + d, q.y); edge *= smoothstep(0.0, 2.0 * d, min(q.x - lidSpan.x, lidSpan.y - q.x));
    if (full * under > 0.0) {
      vec4 w = facePiece(8, vec2(q.x, q.y - now.y + own.y), dx, dy, true); w.a = 1.0; c = faceLay(c, w, under * edge);
      // The iris. Where the lower lid covers some of it, its rim goes along the lid.
      vec2 p = (q - iris.xy - faceEye.xy) / iris.z + faceEye.xy; vec4 i = facePiece(6, p, dx / iris.z, dy / iris.z, false); i.rgb *= 1.0 - faceThrown.x * (1.0 - smoothstep(0.0, faceThrown.y, q.y - now.y)); i.rgb = mix(i.rgb, faceRim.rgb, smoothstep(lid - faceRim.w - soft, lid - faceRim.w + soft, q.y)); c = faceLay(c, i, under * full);
      // The lights in it stay in it. The large one grows inwards.
      vec2 g = p - glint.xy; if (other) g.x = 2.0 * faceEye.x - g.x - faceOther; vec2 hold = faceEye.zw + normalize(faceEye.zw - faceEye.xy) * faceUnit.z, from = g - hold; float k = 1.0 + 0.4 * glint.z * (1.0 - smoothstep(1.2, 2.2, length(g - faceEye.zw) / faceUnit.z)); vec4 l = facePiece(7, hold + from / k, dx / iris.z / k, dy / iris.z / k, false); c = faceLay(c, l, under * full * i.a);
    }
  }
  if (fold.w > 0.0) c = faceLay(c, facePiece(4, q + vec2(0.0, faceSquint * sin(3.14159 * clamp(u, 0.0, 1.0))), dx, dy, false), fold.w);
  // The upper lash follows the lid; what stands out from it, wing and single hairs, lies down as the eye shuts.
  float y = q.y, thin = max(now.y - now.x, 0.5), lie = 1.0 + iris.w, in_ = (y - now.x) / thin, up = (y - now.x) * lie, down = (y - now.y) * lie, o1 = y < now.x ? own.x + up : y > now.y ? own.y + down : own.x + in_ * (own.y - own.x), o2 = y < now.x ? own.z + y - now.x : y > now.y ? own.w + y - now.y : own.z + in_ * (own.w - own.z);
  if (faceLaugh > 0.5) o2 = own.z + own.w - o2;
  if (span.z < 1.0) c = faceLay(c, facePiece(0, vec2(ownSpan.x + s * (ownSpan.y - ownSpan.x), o1), dx, dy * vec2(1.0, clamp((own.y - own.x) / thin, 1.0, 4.0)), false), 1.0 - smoothstep(0.5, 1.0, span.z)); if (span.z > 0.0) c = faceLay(c, facePiece(1, vec2(ownSpan.z + s * (ownSpan.w - ownSpan.z), o2), dx, dy, false), smoothstep(0.0, 0.5, span.z));
  return faceBrow(P, c, dx, dy);
}
vec4 faceSkinAt(vec2 P, vec2 dx, vec2 dy) { return vec4(textureGrad(faceSkin, P / faceSize.xy, dx / faceSize.xy, dy / faceSize.xy).rgb, 1.0); }
vec4 faceMouth(vec2 P, vec2 dx, vec2 dy) {
  float push = lipMore.x, reach = lipMore.y, from = lipSpan.z, long_ = lipSpan.y - lipSpan.x, beside = abs(P.x - lipMore.z) - 0.5 * long_; vec4 c = faceSkinAt(vec2(P.x, P.y - push * (1.0 - smoothstep(10.0 * faceUnit.x, 80.0 * faceUnit.x, beside)) * smoothstep(from - 12.0 * faceUnit.y, from, P.y) * (1.0 - smoothstep(from + push + reach * 0.4, from + push + reach + abs(push) * 1.5, P.y))), dx, dy);
  c = faceLay(c, facePiece(9, vec2((P.x - lipMore.z) / faceUnit.w + lipOwn, P.y - push), dx, dy, false), 1.0); float s = (P.x - lipSpan.x) / long_; if (s <= 0.0 || s >= 1.0) return c;
  float r = acos(1.0 - 2.0 * s) / 3.14159 * ${N}.0, n = min(floor(r), ${N - 1}.0); vec4 a = lipsNow[int(n)], b = lipsNow[int(n) + 1], l = mix(a, b, r - n); float run = 0.5 * long_ * (cos(n * 3.14159 / ${N}.0) - cos((n + 1.0) * 3.14159 / ${N}.0)), up = (b.x - a.x) / run, down = up + (b.z - a.z) / run, open = lipSpan.w, low = l.x + l.z;
  float su = 0.7 * max(length(vec2(dx.y - up * dx.x, dy.y - up * dy.x)), 0.6), sd = 0.7 * max(length(vec2(dx.y - down * dx.x, dy.y - down * dy.x)), 0.6), wu = l.y * min(sqrt(1.0 + up * up), 3.0), wd = l.w * min(sqrt(1.0 + down * down), 3.0);
  if (open > 0.02) {
    float in_ = smoothstep(-su, su, P.y - l.x) * (1.0 - smoothstep(-sd, sd, P.y - low)); c = faceLay(c, vec4(0.153, 0.042, 0.044, 1.0), in_); vec2 tongue = (P - vec2(lipMore.z, from + 0.95 * lipMore.w)) / vec2(0.63 * 0.5 * long_, 0.42 * lipMore.w); c = faceLay(c, vec4(0.484, 0.178, 0.165, 1.0), in_ * (1.0 - smoothstep(0.97, 1.03, length(tongue))));
    float teeth = faceOn.w; if (teeth > 0.02) c = faceLay(c, vec4(faceWhite, 1.0), in_ * min(1.0, teeth * 1.5) * (1.0 - smoothstep(-su, su, P.y - l.x - min(15.0 * faceUnit.y, lipMore.w * 0.55) * teeth * pow(sin(3.14159 * s), 0.35))));
    if (wd > 0.05) c = faceLay(c, vec4(0.205, 0.095, 0.074, 1.0), faceBand(P.y, low - wd, low + wd, sd) * smoothstep(0.0, 1.0, l.w));
  }
  return faceLay(c, vec4(lipLine, 1.0), faceBand(P.y, l.x - wu, l.x + wu, su) * smoothstep(0.0, 1.0, l.y));
}`;
// Most of a face is skin, and there the own picture stays. Only near the eyes and the mouth there is something to do, and where the cheeks blush.
const FACE = `
{ vec2 P = vMapUv * faceSize.xy, dx = dFdx(P), dy = dFdy(P); bool up = P.y < faceSize.w, blush = faceOn.z > 0.01; vec2 q = vec2(up && P.x > faceSize.z ? 2.0 * faceSize.z - P.x : P.x, P.y); vec4 zone = up ? faceNear : lipsNear; bool near = (up ? faceOn.x : faceOn.y) > 0.5 && q.x > zone.x && q.x < zone.z && q.y > zone.y && q.y < zone.w;
  if (near || blush) { vec4 c = !near ? vec4(sampledDiffuseColor.rgb, 1.0) : up ? faceSkinAt(P, dx, dy) : faceMouth(P, dx, dy); if (blush) c = faceBlush(P, c); if (near && up) c = faceEyes(P, c, dx, dy); diffuseColor = vec4(diffuse * c.rgb, opacity); } }`;
// Towards the temples it fades: the face bends away there, and from the side the ends would look long.
const OVER = `
{ vec2 P = vMapUv * faceSize.xy; vec4 c = faceBrow(P, vec4(0.0), dFdx(P), dFdy(P)); float x = P.x / faceSize.x; diffuseColor = vec4(diffuse * c.rgb, opacity * c.a * smoothstep(0.1, 0.2, x) * (1.0 - smoothstep(0.8, 0.9, x))); }`;

// In some models the lips are two edges with a hair's breadth between them, which would show as a line across an open mouth: while the mouth moves, the lower edge reaches half a millimetre further up, and its place in the picture with it.
function lipsOf(face, art) {
  const { position: P, uv } = face.geometry.attributes, ix = face.geometry.index, n = ix ? ix.count : P.count, at = i => ix ? ix.getX(i) : i, [W, H] = art.size, m = art.mouth, sides = new Map(), spot = i => [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(5)).join(), y = i => uv.getY(i) * H;
  const near = i => Math.abs(y(i) - m.y) < 0.03 * H && Math.abs(uv.getX(i) * W - art.mid) < m.x[1] - m.x[0];
  for (let t = 0; t < n; t += 3) { const v = [at(t), at(t + 1), at(t + 2)]; if (v.every(near)) for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], key = [spot(a), spot(b)].sort().join('|'); if (!sides.has(key)) sides.set(key, []); sides.get(key).push([a, b, v[(k + 2) % 3]]); } }
  const lower = new Set(); for (const l of sides.values()) if (l.length === 1) { const [a, b, c] = l[0]; if ([a, b].every(i => Math.abs(y(i) - m.y) < 0.006 * H) && P.getY(c) < Math.min(P.getY(a), P.getY(b))) lower.add(spot(a)).add(spot(b)); }
  const edge = []; for (let i = 0; i < P.count; i++) if (lower.has(spot(i))) edge.push(i); let joined = false;
  return on => { if (on === joined || !edge.length) return; joined = on; for (const i of edge) { P.setY(i, P.getY(i) + (on ? 0.0005 : -0.0005)); uv.setY(i, uv.getY(i) - (on ? 1 : -1) * 3.463 * art.unit[1] / H); } P.needsUpdate = uv.needsUpdate = true; };
}

export function createParts(fig, art) {
  const [W, H] = art.size, [U, V] = art.unit, much = art.much, v4 = (...a) => ({ value: new THREE.Vector4(...a) }), rows = () => ({ value: Array.from({ length: N + 1 }, () => new THREE.Vector4()) }), two = () => ({ value: [new THREE.Vector4(), new THREE.Vector4()] });
  const { open, shut } = art.lash, brow = art.pieces.brow?.box ?? art.pieces.fold.box, lid = art.lid, m = art.mouth, box = k => art.pieces[k]?.box ?? NONE, light = art.light ?? [art.iris[0], art.iris[1], 10], lowest = Math.max(...lid.y), middle = m.mid[N / 2], split = Math.min(lowest + 175 * V, m.y - 62 * V);
  const light_ = ([r, g, b]) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).toArray(), weight = [...m.half].sort((p, q) => p - q)[Math.round(N * 0.8)];      // weight: how thick the own line of the lips is
  const u = {
    faceSkin: { value: art.skin }, faceParts: { value: art.parts }, faceSize: v4(W, H, art.mid, split), faceOn: v4(0, 0, 0, 0), faceUnit: v4(U, V, light[2], 1), faceMid: v4(art.iris[0] - 42 * U, lowest + 76 * V, ...art.fold),
    faceBox: { value: KINDS.map(k => new THREE.Vector4(...box(k))) }, faceAt: { value: KINDS.map(k => { const p = art.pieces[k]; return p ? new THREE.Vector4(p.at[0] / art.atlas[0], p.at[1] / art.atlas[1], p.at[2] / art.atlas[0], p.at[3] / art.atlas[1]) : new THREE.Vector4(0, 0, 0, 0); }) },
    lashNow: rows(), lashOwn: rows(), lidNow: rows(), lipsNow: rows(), lashSpan: two(), ownSpan: v4(...open.x, ...shut.x), lidSpan: v4(...lid.x, lid.soft, 0), irisMove: two(), glintMove: two(), foldMove: two(), browMove: two(), faceEye: v4(...art.iris, light[0], light[1]), faceSquint: { value: 0 }, faceThrown: { value: new THREE.Vector3(...(art.under ?? [0, 1]), much.hatch) }, faceOther: { value: art.other ?? 0 }, faceLaugh: { value: 0 }, faceWhite: { value: new THREE.Vector3(...light_(art.white)) }, faceRim: v4(...light_(art.rim), art.rim[3]), lipOwn: { value: (m.x[0] + m.x[1]) / 2 }, faceNear: v4(Math.min(open.x[0], shut.x[0], brow[0], box('lash')[0], box('shut')[0]) - 40 * U, brow[1] - 75 * V, Math.max(open.x[1], shut.x[1], brow[0] + brow[2], box('lash')[0] + box('lash')[2]) + 45 * U, Math.max(lowest, box('low')[1] + box('low')[3], box('shut')[1] + box('shut')[3]) + 30 * V), lipsNear: v4(m.x[0] - 130 * U, split, m.x[1] + 130 * U, m.y + 290 * V), lipSpan: v4(0, 1, 0, 0), lipMore: v4(0, 1, 0, 0), lipLine: { value: new THREE.Color().setRGB(...m.line.map(v => v / 255), THREE.SRGBColorSpace) },
  };
  for (let i = 0; i <= N; i++) u.lashOwn.value[i].set(open.top[i], open.low[i], shut.top[i], shut.low[i]);
  // Eyes shut by laughing: the same lash as an arch instead of a bow.
  const about = ((shut.top[0] + shut.top[N]) / 2 + (shut.top[N / 2] + shut.low[N / 2]) / 2), laugh = { top: shut.low.map(y => about - y), low: shut.top.map(y => about - y) }, bow = i => Math.sin(Math.PI * i / N), at = (list, t) => { const x = clamp(t) * N, i = Math.min(N - 1, Math.floor(x)); return mix(list[i], list[i + 1], x - i); };

  // Towards the nose there is less room: the iris stops before the corner cuts it.
  const inwards = art.pieces.iris ? Math.min(much.look, 0.67 * (lid.x[1] - box('iris')[0] - box('iris')[2]) / (26 * U)) : much.look;
  function eye(e, s) {
    const dir = e ? -1 : 1, side = e ? 'L' : 'R', shutBy = s['shut' + side], k = clamp(shutBy), happy = s.happy, wide = Math.min(0, shutBy) * 46 * V * much.lid, x0 = mix(open.x[0], shut.x[0], k), x1 = mix(open.x[1], shut.x[1], k), top = [], low = [], part = e ? 'zw' : 'xy';
    for (let i = 0; i <= N; i++) {
      const more = wide * bow(i) ** 1.4 + s.slant * (1 - k) * 34 * V * much.lid * (i / N - 0.42), one = (a, b, c) => mix(a[i], mix(b[i], c[i], happy), k) + more; top[i] = one(open.top, shut.top, laugh.top); low[i] = one(open.low, shut.low, laugh.low); if (part === 'xy') { u.lashNow.value[i].x = top[i]; u.lashNow.value[i].y = low[i]; } else { u.lashNow.value[i].z = top[i]; u.lashNow.value[i].w = low[i]; }
    }
    // The lower lid: up with a squint, and up to the lash in the last moment before the eye shuts.
    const close = smooth(k, 0.6, 1); for (let i = 0; i <= N; i++) { const along = (1 - Math.cos(Math.PI * i / N)) / 2, x = mix(...lid.x, along), y = lid.y[i] - s.squint * 15 * V * much.squint * Math.sin(Math.PI * along), to = at(low, (x - x0) / (x1 - x0)) - 1; u.lidNow.value[i][e ? 'y' : 'x'] = mix(y, Math.min(y, to), close); }
    const aside = dir * s.lookX, x = aside * 26 * U * (aside > 0 ? inwards : much.look), y = -s.lookY * 15 * V * much.look, gx = dir * (s.glintX ?? 0) * 10 * U, gy = (s.glintY ?? 0) * 10 * V, f = smooth(k);
    u.lashSpan.value[e].set(x0, x1, smooth(k, 0.72, 0.98), k < 0.985 ? 1 - smooth(k, 0.7, 1) * 0.9 : 0); u.irisMove.value[e].set(x, y, s.iris, k); u.glintMove.value[e].set(gx - x * 0.3, gy - y * 0.3, s.shine, 0);
    u.foldMove.value[e].set(art.fold[0] * f, art.fold[1] * f + wide * 0.5, smooth(k, 0.45, 0.85), 1 - smooth(k, 0.55, 0.97)); u.faceSquint.value = s.squint * 15 * V * much.squint; u.faceLaugh.value = happy > 0.5 ? 1 : 0;
    const uneven = dir > 0 ? -0.6 * s.uneven : 0; u.browMove.value[e].set(s.inn * 22 * U * much.brow, -s['brow' + side] * 26 * V * much.brow, (s.tilt + uneven) * 0.17 * much.brow + clamp(s.tilt) * Math.max(0, art.slope), (s.arch + (dir < 0 ? s.uneven : 0)) * 16 * V * much.brow);
  }
  function mouth(s) {
    const opened = Math.min(1, s.open * 4), own = (m.x[1] - m.x[0]) / 2, half = mix(own, mix(own, Math.max(own, 73 * U), 0.75), Math.min(1, s.open * 3)) * s.wide * mix(1, 0.85, s.round * opened), x = (m.x[0] + m.x[1]) / 2 + s.side * 11 * U, tall = 104 * V * s.open * much.mouth, plain = 1 - opened, power = mix(0.85, 0.5, s.round), L = u.lipsNow.value;
    // A round mouth is an oval, and its line gets thin at the sides, or it would look cut off there.
    const thin = t => mix(1, Math.max(0, 1 - t * t) ** 0.7, s.round * opened), drawn = clamp((Math.abs(s.lift) + Math.abs(s.side) + s.wave) * 1.6), stroke = t => 1.1 * weight * (1 - Math.abs(t) ** 2.5) ** 0.7, bend = t => (-(s.lift + s.side * Math.sin(1.5708 * clamp(t * 1.6, -1, 1))) * (24 * Math.abs(t) ** 1.7 - 7) + s.wave * 6 * Math.sin(t * 9.4)) * V * Math.min(1, own / (60 * U)) ** 0.5;
    for (let i = 0; i <= N; i++) { const along = (1 - Math.cos(Math.PI * i / N)) / 2, t = along * 2 - 1, full = Math.max(0, 1 - t * t) ** power; L[i].set(m.y + (at(m.mid, along) - m.y) * plain * (1 - drawn) + bend(t) - tall * mix(0.2, 0.5, s.round) * full, mix(mix(at(m.half, along), stroke(t), drawn), weight, (1 - plain) * 0.8) * thin(t), tall * full, 0.55 * weight * Math.min(1, s.open * 8) * thin(t)); }
    const down = L[N / 2].z * mix(0.8, 0.5, s.round) + bend(0); u.lipSpan.value.set(x - half, x + half, m.y, s.open); u.lipMore.value.set(down, 66 * V, x, Math.max(tall, 1)); u.faceUnit.value.w = half / own;
  }
  const face = fig.group.children.find(o => o.name === 'face'), join = face ? lipsOf(face, art) : () => {};
  for (const mat of fig.skins) {
    const first = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (s, r) => { first.call(mat, s, r); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <map_fragment>', '#include <map_fragment>' + FACE); }; mat.customProgramCacheKey = () => key() + ' moving'; mat.needsUpdate = true;
  }
  return {
    uniforms: u, SIZE: art.size, BAND: [brow[1] - 60 * V, lowest + 70 * V], over(s) { s.fragmentShader = s.fragmentShader.replace(FACE, OVER); },
    // eyes, lips: whether that half of the face differs from the own picture
    show(s, eyes, lips) { u.faceOn.value.set(eyes ? 1 : 0, lips ? 1 : 0, s.blush, s.teeth * much.mouth); join(lips); if (eyes) { eye(0, s); eye(1, s); } if (lips) mouth(s); },
  };
}
