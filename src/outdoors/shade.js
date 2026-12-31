// 樹影和人影：太陽出來時，屋外每樣東西都查同一張影子圖，所以影子會落在雪、石頭、橋、冰和人身上，也跟着風動。
// Shade outside, a trial (?light=new). Whatever stands in the sun is drawn flat, the way the sun sees it, onto a picture that lies on the land; everything outside looks its own place up in it.
// The trees are drawn once for each place of the sun, people for every picture, in a tenth of the corners they have. The shade of a crown swings with the same gust as the crown itself.
// It has to be cheap: the corners of a surface work out where to look (SHADE_AT), a pixel only reads each picture once (SHADE). Between the corners of a flat piece the place runs straight, so nothing is lost by it.
//
//   SHADE                 GLSL: float kept(vec4 trees, vec4 people), how much of the sun is kept away: 0 to 1. keptTrees, keptPeople: only one of them
//                         keptOn(trees, people): for whatever is in the picture itself, such as stones, bridges and trunks: only what stands well above it counts
//   SHADE_AT              GLSL for corners, after WIND and SHADE. inTrees(p, soft): where a place looks, with the wind; inStill: the same without wind, cheaper; inPeople(p)
//   shadeParts            the uniforms for both
//   HAZE_AT, hazeParts    GLSL for corners: vec3 hazeAt(vec3 p), the haze in this direction as it is shown on the screen, for three.js's own materials
//   HAZY                  the same for a pixel of a material that lays its haze on before the colour curve: vec3 hazy(vec3 haze)
//   createShade(...)      { dress(season), step(people, at, daylight), look(lens, air, size), people(on) }
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { SUNS } from '../sky/sun.js';

// A trial has an address of its own, so that old and new can be looked at side by side.
export const NEW = new URLSearchParams(globalThis.location?.search ?? '').get('light') === 'new';
// 可以改：SIZE 是樹影圖有多細；SOFT 是影子邊緣多柔（0 每處一樣清楚，1 像真的太陽）；SHIVER 是葉影在風裏抖多遠（公尺）。SPOT 是葉縫漏下來的光點多大（公尺），LET 是光點多亮（0 沒有，1 和太陽下一樣），GROUPS 是光點聚成多大的一群（公尺）。
const SIZE = 2048, SOFT = 0.7, SHIVER = 0.06, SPOT = 0.52, LET = 0.95, GROUPS = 2.6, ROUND = 0.0093;          // ROUND: how wide the sun is, seen from here (half a degree): one metre from the leaf the edge of its shade is 9 mm wide, ten metres away 9 cm
const BASE = GROUND_Y - 3, TALL = 24, SWING = 0.6, WHO = 768, LONG = 22, WIDE = 14, UP = 6, CLOSE = 0.02, ROUGH = 128;      // metres: heights are told from BASE up to TALL above it; how far a crown swings at most; how far the picture of the people reaches along the light and across it; ROUGH: how many points the small picture for the corners has. The pictures themselves lie at the height of the ground round the house, or a low sun would push them sideways, off the land
const f = (v, n = 4) => v.toFixed(n);

const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() });
// whoAt: the feet of the one in the middle; y: two metres below them. fine: how many points of the tree picture fit into one point of the screen, one metre away
export const shadeParts = { shadeOf: { value: null }, shadeWho: { value: null }, shadeLow: { value: null }, shadeBox: v4(), whoBox: v4(), whoAt: v3(), slant: v2(), fine: { value: 0.03 }, shadeOn: { value: 0 } };
export const SHADE = `uniform sampler2D shadeOf, shadeWho; uniform float shadeOn;
  float keptTrees(vec4 t){ if (shadeOn < 0.01) return 0.0; vec4 a = textureLod(shadeOf, t.xy, t.z); return shadeOn * a.r * smoothstep(-0.010, 0.002, a.g / max(a.r, 0.02) - t.w); }      // the picture tells heights in steps of 9 cm, so what stands right on the ground has to count even if it seems to lie a little below. Things that are in the picture themselves look from half a metre higher up instead (off)
  float keptPeople(vec4 w){ if (shadeOn < 0.01 || w.w > 1.5) return 0.0; vec4 b = textureLod(shadeWho, w.xy, w.z); return shadeOn * b.r * smoothstep(-0.006, 0.002, b.g / max(b.r, 0.02) - w.w); }
  float kept(vec4 t, vec4 w){ return max(keptTrees(t), keptPeople(w)); }
  float keptOn(vec4 t, vec4 w){ if (shadeOn < 0.01) return 0.0; vec4 a = textureLod(shadeOf, t.xy, t.z); return max(shadeOn * a.a * clamp((a.g / max(a.r, 0.02) - t.w) * ${f(TALL, 1)}, 0.0, 1.0), keptPeople(w)); }`;
// Each answer: x, y the place in the picture; z how soft; w how high the place itself lies. Beyond the land the picture of the trees goes on as in a mirror, so its shade never ends in a line; where that of the people ends, w is far above everything.
const ACROSS = `vec2(${f(1 / LONG, 6)}, ${f(1 / WIDE, 6)})`;
export const SHADE_AT = `uniform sampler2D shadeLow; uniform vec4 shadeBox, whoBox; uniform vec3 whoAt; uniform vec2 slant; uniform float fine;
  vec4 inStill(vec3 p, float soft){ return vec4((p.xz - (p.y - ${f(GROUND_Y)}) * slant - shadeBox.xy) * shadeBox.zw, soft, (p.y - ${f(BASE)}) / ${f(TALL)}); }
  vec4 inTrees(vec3 p, float soft){
    vec4 t = inStill(p, soft), a = textureLod(shadeLow, t.xy, 0.0); float above = max(a.g - t.w, 0.0) * ${f(TALL)}, swing = a.b, d = distance(cameraPosition, p);      // roughly: how high is what stands before the sun, and how far the wind carries it
    vec2 c = p.xz + above * slant; float g = 0.3 + gust(c);
    t.xy -= shadeBox.zw * wind.z * (swing * ${f(SWING)} * g * wind.xy + step(0.03, swing) * ${f(SHIVER)} * (0.1 + g) * vec2(sin(time * 1.5 + c.y * 2.3 + c.x), cos(time * 1.2 + c.x * 2.7 - c.y)));
    t.z = max(soft + log2(1.0 + above * ${f(SOFT * ROUND * SIZE)} * length(vec3(slant, 1.0)) * shadeBox.z), log2(1e-4 + d * fine * sqrt(d / (abs(cameraPosition.y - p.y) + 0.3))));      // soft where what throws it is far, and small pictures for far away
    return t; }
  vec4 inPeople(vec3 p){ vec2 q = p.xz - (p.y - ${f(GROUND_Y)}) * slant - whoBox.xy, w = vec2(dot(q, whoBox.zw), dot(q, vec2(-whoBox.w, whoBox.z))) * ${ACROSS} + 0.5, o = abs(w - 0.5);
    return vec4(w, 0.3 + 0.7 * clamp(dot(whoAt.xz - p.xz, slant) / max(dot(slant, slant), 0.01), 0.0, 1.8), (p.y - whoAt.y) / ${f(UP)} + 9.0 * step(0.49, max(o.x, o.y))); }`;

// Towards the light the haze takes the colour the sky has just above the trees there (dome in src/forest.js), so that nothing far away is brighter than the sky behind it.
export const hazeParts = { lookOn: v3(), lookX: v3(), lookY: v3(), hazeLow: v3(), hazeGlow: v3(), hazeWay: v2() };
const TOWARDS = `uniform vec3 hazeLow, hazeGlow; uniform vec2 hazeWay;
  vec4 towards(vec3 d){ float w = max(dot(normalize(d.xz + 1e-4), hazeWay), 0.0), q = w * w; return vec4(hazeLow + hazeGlow * 0.4 * q * q * w * exp(-7.0 * max(d.y, 0.0)), 0.8 * q * w); }`;
export const HAZE_AT = `#include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  uniform vec3 fogColor; ${TOWARDS}
  vec3 hazeAt(vec3 p){ vec4 h = towards(normalize(p - cameraPosition)); return mix(fogColor, sRGBTransferOETF(vec4(ACESFilmicToneMapping(h.rgb), 1.0)).rgb, h.a); }`;
// Where a pixel looks, from its place on the screen, so that no shader has to hand anything on.
export const HAZY = `uniform vec3 lookOn, lookX, lookY; ${TOWARDS}
  vec3 hazy(vec3 haze){ vec4 h = towards(normalize(lookOn + lookX * gl_FragCoord.x + lookY * gl_FragCoord.y)); return mix(haze, h.rgb, h.a); }`;

const quiet = (renderer, target, draw) => { const was = renderer.getRenderTarget(), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.autoClear = true; draw(); renderer.setRenderTarget(was); renderer.setClearColor(colour, alpha); renderer.autoClear = auto; };
// The light between the leaves. Each gap is a pinhole, so what it throws on the ground is a round picture of the sun, drawn out along its way; they come in groups (what people found calmest is uneven, in clusters).
const GAPS = `vec3 some(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  float cloud(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i).x, some(i + vec2(1.0, 0.0)).x, f.x), mix(some(i + vec2(0.0, 1.0)).x, some(i + 1.0).x, f.x), f.y); }
  float gaps(vec2 q, vec2 slant){ vec2 l = normalize(slant); float s = 0.0; q = vec2(dot(q, l) / sqrt(sqrt(1.0 + dot(slant, slant))), dot(q, vec2(-l.y, l.x)));
    for (int k = 0; k < 2; k++) { float cell = k == 0 ? ${f(SPOT * 1.6)} : ${f(SPOT * 0.95)}; vec2 g = (k == 0 ? q : vec2(0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y) + 17.3) / cell, i = floor(g);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(float(x), float(y)); vec3 a = some(c + 7.0 + 31.0 * float(k)), b = some(c + 113.0 - 17.0 * float(k)); float r = 0.25 + 0.3 * a.z * a.z, many = smoothstep(0.25, 0.8, cloud(c * cell * ${f(1 / GROUPS)} + 40.0));
        s = max(s, step(b.x, 0.12 + 0.78 * many) * (0.45 + 0.55 * b.y) * smoothstep(r * 1.2, r * 0.55, length(g - c - a.xy))); } }
    return s; }`;
const flatly = `vec2 q = p.xz - (p.y - ${f(GROUND_Y)}) * slant;`, HIGHEST = { side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };      // of all that lies over one place the highest counts, so no depth is needed

// Several shapes on the same bones as one, in fewer corners: those closer together than CLOSE become one, if the same bone carries them. Without that the two legs would grow together, and a web would be drawn out between them at every step.
function few(list) {
  const seen = new Map(), P = [], J = [], W = [], I = [], had = new Set(), part = v => Math.round(v / CLOSE) + 512, held = (j, w, v) => { let c = 0; for (let i = 1; i < 4; i++) if (w.getComponent(v, i) > w.getComponent(v, c)) c = i; return j.getComponent(v, c); };
  for (const g of list) {
    const { position: p, skinIndex: j, skinWeight: w } = g.attributes, to = new Int32Array(p.count).fill(-1), n = g.index?.count ?? p.count;
    const at = i => { const v = g.index ? g.index.getX(i) : i; if (to[v] >= 0) return to[v]; const x = p.getX(v), y = p.getY(v), z = p.getZ(v), k = ((part(x) * 1024 + part(y)) * 1024 + part(z)) * 512 + held(j, w, v); let o = seen.get(k); if (o === undefined) { seen.set(k, o = P.length / 3); P.push(x, y, z); for (let c = 0; c < 4; c++) { J.push(j.getComponent(v, c)); W.push(w.getComponent(v, c)); } } return to[v] = o; };
    for (let i = 0; i < n; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)].sort((x, y) => x - y), k = (a * 65536 + b) * 65536 + c; if (a === b || b === c || had.has(k)) continue; had.add(k); I.push(a, b, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
}

// Low things, such as stones and bridges, as one shape in the world. What of them lies in the ground or under water is lifted to where the ground is seen: otherwise the ground before them would count as covered as well, and the soft edge of a tree's shade would turn hard there.
function lifted(mesh, floor) {
  mesh.updateWorldMatrix(true, false);
  const { attributes: { position: p }, index } = mesh.geometry, many = mesh.isInstancedMesh ? mesh.count : 1, P = new Float32Array(p.count * many * 3), I = [], m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (let k = 0; k < many; k++) {
    if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, m); m.premultiply(mesh.matrixWorld); } else m.copy(mesh.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); v.y = Math.max(v.y, floor(v.x, v.z)); v.toArray(P, (k * p.count + i) * 3); }
    for (let i = 0, n = index?.count ?? p.count; i < n; i++) I.push(k * p.count + (index ? index.getX(i) : i));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); return g;
}

// The picture holds four things: r, how much of a place is covered; g, how high what covers it is; b, how far that swings; a, how much of it is covered by something high. The last one is for stones and bridges: they cover every place on themselves, so r says nothing there, and a height alone gives hard steps instead of a soft edge.
// trees: [{ mesh, loose, low, high }], whatever throws shade and stands still: InstancedMeshes with every tree or stone in them, or single meshes, such as the bridges. Not the cliff: whatever is in the picture only gets hard edges from the shade of others, and on a wall that shows. loose: true for a crown, which lets a little light through and swings. low: true for what lies partly in the ground; floor(x, z): how high the ground, or the water, is seen there. high: false for what throws no shade on stones and bridges, which is usual for low things. snowy: true for what is only there in winter. box: [x0, z0, x1, z1]
export function createShade({ renderer, trees, box, floor }) {
  const [x0, z0, x1, z1] = box, lens = new THREE.Camera(), P = shadeParts, pictures = {}, lay = new THREE.Scene(), tile = { value: new THREE.Vector3() }; P.shadeBox.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  const stuff = (loose, high, least = -99) => new THREE.ShaderMaterial({ ...HIGHEST, uniforms: { slant: P.slant, shadeBox: P.shadeBox, tile }, vertexShader: `uniform vec2 slant; uniform vec3 tile; uniform vec4 shadeBox; varying vec3 v; varying vec2 at; void main(){ mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
      m = m * instanceMatrix;
      #endif
      vec3 p = (m * vec4(position, 1.0)).xyz; float h = p.y - (m * vec4(0.0, 0.0, 0.0, 1.0)).y; ${flatly}
      v = vec3((p.y - ${f(BASE)}) / ${f(TALL)}, ${loose ? `min(1.0, 0.006 * h * h / ${f(SWING)})` : '0.0'}, p.y - ${f(least)}); at = q; gl_Position = vec4(((q - shadeBox.xy) * shadeBox.zw * tile.z - tile.xy) * 2.0 - 1.0, 0.0, 1.0); }`,
    fragmentShader: `varying vec3 v; varying vec2 at; uniform vec2 slant; ${loose ? GAPS : ''} void main(){ if (v.z < 0.0) discard; gl_FragColor = vec4(1.0, v.xy, ${high ? '1.0' : '0.0'})${loose ? ` * (1.0 - ${f(LET)} * gaps(at, slant))` : ''}; }` });
  for (const { mesh, loose, low, high = !low, snowy } of trees) {
    const m = new THREE.InstancedMesh(low ? lifted(mesh, floor) : mesh.geometry, stuff(loose, high), low ? 1 : mesh.count);
    if (low) m.setMatrixAt(0, new THREE.Matrix4()); else m.instanceMatrix = new THREE.InstancedBufferAttribute(mesh.instanceMatrix.array.slice(), 16); m.frustumCulled = false; m.name = loose ? 'loose' : snowy ? 'snowy' : 'firm'; lay.add(m);
    if (!low) { mesh.geometry.computeBoundingSphere(); const { center, radius } = mesh.geometry.boundingSphere, one = new THREE.Matrix4(); m.userData.all = Array.from({ length: mesh.count }, (_, i) => { one.fromArray(mesh.instanceMatrix.array, i * 16); return { at: center.clone().applyMatrix4(one), r: radius * one.getMaxScaleOnAxis(), i, from: mesh.instanceMatrix.array }; }); }
  }
  // A twig is thinner than a point of the picture. Drawn straight away its shade would fall apart into dots, so each part of the land is drawn sixteen times as fine and then made smaller.
  const PARTS = 4, copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tile, fineOne: { value: null } }, vertexShader: `uniform vec3 tile; varying vec2 u; void main(){ u = uv; gl_Position = vec4((uv + tile.xy) / tile.z * 2.0 - 1.0, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D fineOne; varying vec2 u; void main(){ vec2 o = vec2(${f(PARTS / SIZE / 2, 8)}); gl_FragColor = 0.25 * (texture2D(fineOne, u + o) + texture2D(fineOne, u - o) + texture2D(fineOne, u + vec2(o.x, -o.y)) + texture2D(fineOne, u + vec2(-o.x, o.y))); }` })); copy.frustumCulled = false; const small = new THREE.Scene(); small.add(copy);
  // The smaller copies, for soft edges. The graphics card makes its own from two by two points, and then a soft edge has teeth: along it the shade goes up and down by a fifth. Four by four leaves a thirtieth.
  const half = new THREE.Mesh(copy.geometry, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { from: { value: null }, one: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D from; uniform float one; varying vec2 u; void main(){ gl_FragColor = 0.25 * (textureLod(from, u + one, 0.0) + textureLod(from, u - one, 0.0) + textureLod(from, u + vec2(one, -one), 0.0) + textureLod(from, u + vec2(-one, one), 0.0)); }` })), halves = new THREE.Scene(); half.frustumCulled = false; halves.add(half);
  function smaller(all) {
    const made = [all]; for (let k = 1, n = SIZE; k < 7; k++) { const { uniforms: u } = half.material, to = new THREE.WebGLRenderTarget(n / 2, n / 2, { depthBuffer: false }); u.from.value = made.at(-1).texture; u.one.value = 1 / n; n /= 2; made.push(to); quiet(renderer, to, () => { renderer.render(halves, lens); renderer.copyFramebufferToTexture(all.texture, null, k); }); }
    for (const t of made.slice(1)) t.dispose();
  }
  // For the corners: how high, on the whole, what throws the shade round here is, and how far it swings. The middle over about two metres, weighed by how much is covered, high things before low ones. Read straight from the picture it jumped from corner to corner, and the shade of a thin trunk was striped.
  const rough = new THREE.Mesh(copy.geometry, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { all: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D all; varying vec2 u; void main(){ vec3 s = vec3(0.0); for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) { vec2 o = vec2(float(x), float(y)); vec4 a = textureLod(all, u + o * ${f(1 / ROUGH, 6)}, ${f(Math.log2(SIZE / ROUGH), 1)}); s += exp(-dot(o, o) * 0.16) * (a.a + 0.02 * a.r) * vec3(1.0, a.gb / max(a.r, 0.004)); } gl_FragColor = vec4(1.0, s.gb / max(s.r, 0.00001), 1.0); }` })), lows = new THREE.Scene(); rough.frustumCulled = false; lows.add(rough);
  // Only what falls into this part of the land is drawn: four times quicker, and the fine pines have many corners.
  const choose = (x, y, { x: sx, y: sz }) => { const w = (x1 - x0) / PARTS, d = (z1 - z0) / PARTS, gx = Math.hypot(1, sx), gz = Math.hypot(1, sz); for (const m of lay.children) if (m.userData.all) { const mine = m.userData.all.filter(({ at, r }) => Math.abs(at.x - (at.y - GROUND_Y) * sx - x0 - (x + 0.5) * w) < w / 2 + r * gx && Math.abs(at.z - (at.y - GROUND_Y) * sz - z0 - (y + 0.5) * d) < d / 2 + r * gz); mine.forEach(({ from, i }, k) => m.instanceMatrix.array.set(from.subarray(i * 16, i * 16 + 16), k * 16)); m.count = mine.length; m.instanceMatrix.needsUpdate = true; } };
  // A picture is made part by part: the first one at once, before the house is seen, the others while somebody walks. todo: the parts that are still to be drawn, or to be drawn again.
  const begin = name => { const o = { wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, depthBuffer: false }, p = { name, all: new THREE.WebGLRenderTarget(SIZE, SIZE, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), low: new THREE.WebGLRenderTarget(ROUGH, ROUGH, o), fine: null, whole: false, todo: Array.from({ length: PARTS * PARTS }, (_, i) => i) }; p.all.texture.generateMipmaps = false; quiet(renderer, p.all, () => renderer.clear()); return p; };
  function carry(p) {
    const i = p.todo.shift(), last = !p.todo.length, s = SUNS[p.name]; P.slant.value.set(s[0] / s[1], s[2] / s[1]); tile.value.set(i % PARTS, Math.floor(i / PARTS), PARTS); choose(tile.value.x, tile.value.y, P.slant.value);
    p.fine ??= new THREE.WebGLRenderTarget(SIZE / PARTS * 2, SIZE / PARTS * 2, { samples: 4, depthBuffer: false }); copy.material.uniforms.fineOne.value = p.fine.texture; quiet(renderer, p.fine, () => renderer.render(lay, lens)); p.all.texture.generateMipmaps = last; quiet(renderer, p.all, () => { renderer.autoClear = false; renderer.render(small, lens); });
    if (last) { smaller(p.all); rough.material.uniforms.all.value = p.all.texture; quiet(renderer, p.low, () => renderer.render(lows, lens)); p.fine.dispose(); p.fine = null; p.whole = true; }
  }
  // Snow that is heaped up, such as a snow house, stands still but changes under the shovel. When it does, the parts of each picture that its shade reaches are drawn again. What of it lies lower than the ground (LEAST) is left out: round a heap its shape goes on as a flat sheet under the snow.
  const LEAST = floor(15, 16), heap = stuff(false, true, LEAST + 0.06); let heaped = [], reach = new THREE.Box3();
  function heaps(group) {
    const now = group?.children ?? []; if (now.length === heaped.length && now.every((o, i) => o.geometry === heaped[i].geometry)) return; const whole = new THREE.Box3().copy(reach); reach.makeEmpty(); lay.remove(...heaped);
    heaped = now.map(o => { const m = new THREE.Mesh(o.geometry, heap); m.frustumCulled = false; m.name = 'firm'; o.geometry.computeBoundingBox(); reach.union(o.geometry.boundingBox); return m; }); if (heaped.length) lay.add(...heaped); whole.union(reach); const { min, max } = whole;
    for (const p of Object.values(pictures)) { const s = SUNS[p.name], X = [min.y, max.y].map(y => (Math.max(y, LEAST) - GROUND_Y) * s[0] / s[1]), Z = [min.y, max.y].map(y => (Math.max(y, LEAST) - GROUND_Y) * s[2] / s[1]), part = (v, a, b) => THREE.MathUtils.clamp(Math.floor((v - a) / (b - a) * PARTS), 0, PARTS - 1);
      for (let j = part(min.z - Math.max(...Z) - 1, z0, z1); j <= part(max.z - Math.min(...Z) + 1, z0, z1); j++) for (let i = part(min.x - Math.max(...X) - 1, x0, x1); i <= part(max.x - Math.min(...X) + 1, x0, x1); i++) if (!p.todo.includes(j * PARTS + i)) p.todo.push(j * PARTS + i); }
  }

  // People: their own shape, with hair, clothes and wings, so that nobody's shade has to be made up. Corners closer together than CLOSE become one, which leaves about a tenth. Put together again when somebody changes clothes. Snowballs and snowmen are drawn with them. much: whoever is far from the middle of the picture has a weaker shade, and none at its edge, so that it never ends in a line or goes out at once.
  const flat = new THREE.ShaderMaterial({ ...HIGHEST, uniforms: { slant: P.slant, whoBox: P.whoBox, whoAt: P.whoAt, much: { value: 1 } }, vertexShader: `uniform vec2 slant; uniform vec4 whoBox; uniform vec3 whoAt; varying float v;
    #include <skinning_pars_vertex>
    void main(){
      #include <skinbase_vertex>
      #ifdef USE_SKINNING
      vec4 o = bindMatrix * vec4(position, 1.0); vec3 p = (boneMatX * o * skinWeight.x + boneMatY * o * skinWeight.y + boneMatZ * o * skinWeight.z + boneMatW * o * skinWeight.w).xyz;
      #else
      vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
      #endif
      ${flatly} v = (p.y - whoAt.y) / ${f(UP)}; q -= whoBox.xy; gl_Position = vec4(vec2(dot(q, whoBox.zw), dot(q, vec2(-whoBox.w, whoBox.z))) * 2.0 * ${ACROSS}, 0.0, 1.0); }`, fragmentShader: 'uniform float much; varying float v; void main(){ gl_FragColor = vec4(1.0, v, 0.0, 1.0) * much; }' }), weaker = function () { flat.uniforms.much.value = this.userData.much; flat.uniformsNeedUpdate = true; };
  const them = new THREE.Scene(), who = new THREE.WebGLRenderTarget(WHO, WHO, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), known = new Map(); let made = false; P.shadeWho.value = who.texture;
  function shapeOf(group) {
    const k = known.get(group) ?? { was: [], meshes: [], wait: 0 }; known.set(group, k); if (k.wait-- > 0) return k.meshes; k.wait = 20;      // looked at three times a second is often enough
    const now = []; group.traverse(o => { if (o.isSkinnedMesh && o.visible && !o.material.transparent && o.material.side !== THREE.BackSide) now.push(o, o.geometry.index); }); if (now.length === k.was.length && now.every((o, i) => o === k.was[i])) return k.meshes; if (made) { k.wait = 0; return k.meshes; } made = true; k.was = now;      // one body for each picture: it takes about 20 ms
    for (const [g, { meshes }] of known) if (g === group || !g.parent) { for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); } if (g !== group) known.delete(g); }
    const by = new Map(); for (let i = 0; i < now.length; i += 2) by.set(now[i].skeleton, [...by.get(now[i].skeleton) ?? [], now[i]]);
    k.meshes = [...by].map(([skeleton, list]) => { const m = new THREE.SkinnedMesh(few(list.map(o => o.geometry)), flat); m.bind(skeleton, list[0].bindMatrix); m.frustumCulled = false; m.onBeforeRender = weaker; them.add(m); return m; }); return k.meshes;
  }
  // How strong the shade of somebody is whose middle is here: 1 near the middle of the picture, 0 where their shade would run over its edge.
  const much = (x, y, z) => { const { x: ox, y: oz, z: c, w: s } = P.whoBox.value, k = P.slant.value, u = x - (y - GROUND_Y) * k.x - ox, v = z - (y - GROUND_Y) * k.y - oz, in1 = (d, most) => 1 - THREE.MathUtils.smoothstep(Math.abs(d), most - 2, most); return in1(u * c + v * s, LONG / 2 - 2.6) * in1(v * c - u * s, WIDE / 2 - 0.9); };
  const rolled = new Map();
  function stand(people, things) {
    let any = made = false; for (const m of them.children) m.visible = false;
    for (const { group } of people) {
      const o = group.position, k = much(o.x, o.y + 0.85, o.z); if (!k) continue;
      group.updateWorldMatrix(true, true); for (const m of shapeOf(group)) { m.visible = any = true; m.userData.much = k; }      // the bones as they are now: seen through somebody's own eyes the head was left out of the last picture
    }
    for (const [o, m] of rolled) if (!things.includes(o) || m.geometry !== o.geometry) { m.removeFromParent(); rolled.delete(o); }
    for (const o of things) {
      const k = much(o.position.x, o.position.y, o.position.z); if (!k) continue; let m = rolled.get(o);
      if (!m) { rolled.set(o, m = new THREE.Mesh(o.geometry, flat)); m.frustumCulled = m.matrixAutoUpdate = false; m.onBeforeRender = weaker; them.add(m); } m.matrix.copy(o.matrixWorld); m.matrixWorldNeedsUpdate = m.visible = any = true; m.userData.much = k;
    }
    return any;
  }
  let shown = null, bare = false, wanted = true, empty = false, ready = 0; const right = new THREE.Vector3(), up = new THREE.Vector3();
  return {
    pictures, renderer,
    // In winter the crowns are bare, and so is their shade.
    dress(season) { bare = season === 'winter'; for (const m of lay.children) m.visible = m.name === 'firm' || (m.name === 'loose') !== bare; shown = null; },
    people(on) { wanted = on; },
    // at: who is in the middle. daylight: the two lights of the sun (src/materials.js). balls, hills: the groups of src/snow: what is rolled about, and what is heaped up
    step(people, at, daylight, { balls, hills } = {}) {
      heaps(hills);
      const m = daylight.morning.value.length(), n = daylight.noon.value.length(), all = m + n, name = n >= m ? 'noon' : 'morning', key = name + bare, on = all < 0.01 ? 0 : Math.min(1, all * 8) * THREE.MathUtils.smoothstep(Math.abs(n - m) / all, 0.1, 0.4); P.shadeOn.value = 0; if (all < 0.01) return;      // while the sun goes from one place to the other there is no shade for a moment
      const p = pictures[key] ??= begin(name); if (p.todo.length) do carry(p); while (!shown && p.todo.length); if (!p.whole) return; if (key !== shown) { P.shadeOf.value = p.all.texture; P.shadeLow.value = p.low.texture; ready = shown ? 0 : 1; shown = key; } P.shadeOn.value = on * (ready = Math.min(1, ready + 0.04)); const s = SUNS[name]; P.slant.value.set(s[0] / s[1], s[2] / s[1]);
      P.whoAt.value.set(at.x, at.y - 2, at.z); const k = P.slant.value, l = Math.hypot(k.x, k.y) || 1; P.whoBox.value.set(at.x - (at.y + 0.85 - GROUND_Y) * k.x, at.z - (at.y + 0.85 - GROUND_Y) * k.y, k.x / l, k.y / l);
      const any = stand(wanted ? people : [], wanted && balls ? balls.children : []); if (any || !empty) quiet(renderer, who, () => renderer.render(them, lens)); empty = !any;
    },
    // The haze takes the colour of the sky behind it. air: the colours of the sky (src/forest.js)
    look(lens, air, size) {
      const H = hazeParts, t = Math.tan(lens.fov * Math.PI / 360) / lens.zoom, x = right.setFromMatrixColumn(lens.matrixWorld, 0).multiplyScalar(2 * t * lens.aspect / size.x), y = up.setFromMatrixColumn(lens.matrixWorld, 1).multiplyScalar(2 * t / size.y);
      H.lookX.value.copy(x); H.lookY.value.copy(y); H.lookOn.value.setFromMatrixColumn(lens.matrixWorld, 2).negate().addScaledVector(x, -size.x / 2).addScaledVector(y, -size.y / 2); P.fine.value = 2 * t / size.y * SIZE * P.shadeBox.value.z;
      H.hazeLow.value.lerpVectors(air.low.value, air.mid.value, 0.3); H.hazeGlow.value.copy(air.glow.value); H.hazeWay.value.copy(air.way.value).normalize().multiplyScalar(0.8 + 0.2 * P.shadeOn.value);      // shorter, and so half as strong, while there is no sun: at dusk the far wood stays dark against the sky
    },
  };
}
