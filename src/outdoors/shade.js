// 樹影和人影：太陽出來時，屋外每樣東西都查同一張影子圖，所以影子會落在雪、石頭、橋、冰和人身上，也跟着風動。
// Shade outside, a trial (?light=new). Whatever stands in the sun is drawn flat, the way the sun sees it, onto a picture that lies on the land; everything outside looks its own place up in it.
// The trees are drawn once for each place of the sun, people for every picture, as a few rounded rods along their bones. The shade of a crown swings with the same gust as the crown itself.
// It has to be cheap: the corners of a surface work out where to look (SHADE_AT), a pixel only reads each picture once (SHADE). Between the corners of a flat piece the place runs straight, so nothing is lost by it.
//
//   SHADE                 GLSL: float kept(vec4 trees, vec4 people), how much of the sun is kept away: 0 to 1. keptTrees, keptPeople: only one of them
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
const SIZE = 2048, SOFT = 0.5, SHIVER = 0.06, SPOT = 0.52, LET = 0.95, GROUPS = 2.6, ROUND = 0.0093;          // ROUND: how wide the sun is, seen from here (half a degree): one metre from the leaf the edge of its shade is 9 mm wide, ten metres away 9 cm
const BASE = GROUND_Y - 3, TALL = 24, SWING = 0.6, WHO = 512, AROUND = 14, MOST = 80, UP = 6;      // metres: the plane the pictures lie on, how high they reach, how far a crown swings at most, how wide the picture of the people is
const f = (v, n = 4) => v.toFixed(n);

const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() });
// whoAt: the feet of the one in the middle; y: two metres below them. fine: how many points of the tree picture fit into one point of the screen, one metre away
export const shadeParts = { shadeOf: { value: null }, shadeWho: { value: null }, shadeBox: v4(), whoBox: v4(), whoAt: v3(), slant: v2(), fine: { value: 0.03 }, shadeOn: { value: 0 } };
export const SHADE = `uniform sampler2D shadeOf, shadeWho; uniform float shadeOn;
  float keptTrees(vec4 t){ if (shadeOn < 0.01) return 0.0; vec4 a = textureLod(shadeOf, t.xy, t.z); return shadeOn * a.r * smoothstep(0.0, 0.03, a.g / max(a.r, 0.02) - t.w); }
  float keptPeople(vec4 w){ if (shadeOn < 0.01) return 0.0; vec4 b = textureLod(shadeWho, w.xy, w.z); return shadeOn * b.r * smoothstep(-0.02, 0.0, b.g / max(b.r, 0.02) - w.w); }
  float kept(vec4 t, vec4 w){ return max(keptTrees(t), keptPeople(w)); }`;
// Each answer: x, y the place in the picture; z how soft; w how high the place itself lies, far above everything where the picture ends.
export const SHADE_AT = `uniform vec4 shadeBox, whoBox; uniform vec3 whoAt; uniform vec2 slant; uniform float fine;
  vec4 inStill(vec3 p, float soft){ vec2 u = (p.xz - (p.y - ${f(BASE)}) * slant - shadeBox.xy) * shadeBox.zw, o = abs(u - 0.5); return vec4(u, soft, (p.y - ${f(BASE)}) / ${f(TALL)} + 9.0 * step(0.497, max(o.x, o.y))); }
  vec4 inTrees(vec3 p, float soft){
    vec4 t = inStill(p, soft), a = textureLod(shadeOf, t.xy, 4.0); float r = max(a.r, 0.02), above = max(a.g / r - t.w, 0.0) * ${f(TALL)}, swing = a.b / r, d = distance(cameraPosition, p);      // roughly: how high is what stands before the sun, and how far the wind carries it
    vec2 c = p.xz + above * slant; float g = 0.3 + gust(c);
    t.xy -= shadeBox.zw * wind.z * (swing * ${f(SWING)} * g * wind.xy + step(0.03, swing) * ${f(SHIVER)} * (0.1 + g) * vec2(sin(time * 1.5 + c.y * 2.3 + c.x), cos(time * 1.2 + c.x * 2.7 - c.y)));
    t.z = max(soft + log2(1.0 + above * ${f(SOFT * ROUND * SIZE)} * length(vec3(slant, 1.0)) * shadeBox.z), log2(1e-4 + d * fine * sqrt(d / (abs(cameraPosition.y - p.y) + 0.3))));      // soft where what throws it is far, and small pictures for far away
    return t; }
  vec4 inPeople(vec3 p){ vec2 q = p.xz - (p.y - ${f(BASE)}) * slant - whoBox.xy, w = vec2(dot(q, whoBox.zw), dot(q, vec2(-whoBox.w, whoBox.z))) * ${f(1 / AROUND, 6)} + 0.5, o = abs(w - 0.5);
    return vec4(w, 0.25 + 0.8 * clamp(dot(whoAt.xz - p.xz, slant) / max(dot(slant, slant), 0.01), 0.0, 1.8), (p.y - whoAt.y) / ${f(UP)} + 9.0 * step(0.49, max(o.x, o.y))); }`;

// Towards the light the haze takes the colour the sky has just above the trees there (dome in src/forest.js), so that nothing far away is brighter than the sky behind it.
export const hazeParts = { lookOn: v3(), lookX: v3(), lookY: v3(), hazeLow: v3(), hazeGlow: v3(), hazeWay: v2(), west: v3() };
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
const flatly = `vec2 q = p.xz - (p.y - ${f(BASE)}) * slant;`, HIGHEST = { side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };      // of all that lies over one place the highest counts, so no depth is needed

// trees: [{ mesh, loose }], InstancedMeshes with every tree in them. loose: true for a crown, which lets a little light through and swings. box: [x0, z0, x1, z1]
export function createShade({ renderer, trees, box }) {
  const [x0, z0, x1, z1] = box, lens = new THREE.Camera(), P = shadeParts, pictures = {}, lay = new THREE.Scene(), tile = { value: new THREE.Vector3() }; P.shadeBox.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  for (const { mesh, loose } of trees) {
    const m = new THREE.InstancedMesh(mesh.geometry, new THREE.ShaderMaterial({ ...HIGHEST, uniforms: { slant: P.slant, shadeBox: P.shadeBox, tile },
      vertexShader: `uniform vec2 slant; uniform vec3 tile; uniform vec4 shadeBox; varying vec3 v; varying vec2 at; void main(){ mat4 m = modelMatrix * instanceMatrix; vec3 p = (m * vec4(position, 1.0)).xyz; float h = p.y - (m * vec4(0.0, 0.0, 0.0, 1.0)).y; ${flatly}
        v = vec3((p.y - ${f(BASE)}) / ${f(TALL)}, ${loose ? `min(1.0, 0.006 * h * h / ${f(SWING)})` : '0.0'}, 0.0); at = q; gl_Position = vec4(((q - shadeBox.xy) * shadeBox.zw * tile.z - tile.xy) * 2.0 - 1.0, 0.0, 1.0); }`,
      fragmentShader: `varying vec3 v; varying vec2 at; uniform vec2 slant; ${loose ? GAPS : ''} void main(){ gl_FragColor = vec4(1.0, v.xy, 0.0)${loose ? ` * (1.0 - ${f(LET)} * gaps(at, slant))` : ''}; }` }), mesh.count);
    m.instanceMatrix = new THREE.InstancedBufferAttribute(mesh.instanceMatrix.array.slice(), 16); m.frustumCulled = false; m.name = loose ? 'loose' : 'firm'; lay.add(m);
  }
  // A twig is thinner than a point of the picture. Drawn straight away its shade would fall apart into dots, so each part of the land is drawn sixteen times as fine and then made smaller.
  const PARTS = 4, copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tile, fineOne: { value: null } }, vertexShader: `uniform vec3 tile; varying vec2 u; void main(){ u = uv; gl_Position = vec4((uv + tile.xy) / tile.z * 2.0 - 1.0, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D fineOne; varying vec2 u; void main(){ vec2 o = vec2(${f(PARTS / SIZE / 2, 8)}); gl_FragColor = 0.25 * (texture2D(fineOne, u + o) + texture2D(fineOne, u - o) + texture2D(fineOne, u + vec2(o.x, -o.y)) + texture2D(fineOne, u + vec2(-o.x, o.y))); }` })); copy.frustumCulled = false; const small = new THREE.Scene(); small.add(copy);
  const draw = name => {
    const t = new THREE.WebGLRenderTarget(SIZE, SIZE, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), part = new THREE.WebGLRenderTarget(SIZE / PARTS * 2, SIZE / PARTS * 2, { samples: 4, depthBuffer: false }), s = SUNS[name]; P.slant.value.set(s[0] / s[1], s[2] / s[1]); copy.material.uniforms.fineOne.value = part.texture; quiet(renderer, t, () => renderer.clear());
    for (let i = 0; i < PARTS * PARTS; i++) { tile.value.set(i % PARTS, Math.floor(i / PARTS), PARTS); quiet(renderer, part, () => renderer.render(lay, lens)); quiet(renderer, t, () => { renderer.autoClear = false; renderer.render(small, lens); }); }
    part.dispose(); return t.texture;
  };

  // People: rods with round ends. a, b: the ends and how thick it is there.
  const rod = new THREE.CapsuleGeometry(1, 2, 3, 8), g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  g.setAttribute('position', rod.attributes.position); g.setIndex(rod.index); for (const [k, v] of [['a', a], ['b', b]]) { v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, v); }
  const rods = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...HIGHEST, uniforms: { slant: P.slant, whoBox: P.whoBox, whoAt: P.whoAt },
    vertexShader: `attribute vec4 a, b; uniform vec2 slant; uniform vec4 whoBox; uniform vec3 whoAt; varying float v; void main(){ float end = step(0.0, position.y); vec3 o = position; o.y -= end * 2.0 - 1.0; vec3 y = b.xyz - a.xyz; y = length(y) > 1e-4 ? normalize(y) : vec3(0.0, 1.0, 0.0); vec3 x = normalize(cross(y, abs(y.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), z = cross(x, y);
      vec3 p = mix(a.xyz, b.xyz, end) + (x * o.x + y * o.y + z * o.z) * mix(a.w, b.w, end); ${flatly} v = (p.y - whoAt.y) / ${f(UP)}; q -= whoBox.xy; gl_Position = vec4(vec2(dot(q, whoBox.zw), dot(q, vec2(-whoBox.w, whoBox.z))) * ${f(2 / AROUND, 6)}, 0.0, 1.0); }`,
    fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(1.0, v, 0.0, 1.0); }' })); rods.frustumCulled = false;
  const them = new THREE.Scene(), who = new THREE.WebGLRenderTarget(WHO, WHO, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); them.add(rods); P.shadeWho.value = who.texture;
  // 可以改：人影每一段多粗（公尺），從哪根骨頭到哪根骨頭。
  const RODS = [['hips', 'chest', 0.16, 0.17], ['chest', 'head', 0.09, 0.07], ['upperArmL', 'upperArmR', 0.085, 0.085], ...['L', 'R'].flatMap(s => [['upperArm' + s, 'lowerArm' + s, 0.08, 0.075], ['lowerArm' + s, 'hand' + s, 0.07, 0.05], ['upperLeg' + s, 'lowerLeg' + s, 0.115, 0.1], ['lowerLeg' + s, 'foot' + s, 0.095, 0.065]])];
  const p = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3();
  function stand(people) {
    let n = 0; const put = (p, r, q, s) => { if (n >= MOST) return; a.setXYZW(n, p.x, p.y, p.z, r); b.setXYZW(n++, q.x, q.y, q.z, s); }, { x: ox, y: oz, z: c, w: s } = P.whoBox.value, k = P.slant.value;
    for (const { group, bones, small } of people) {
      { const o = group.position, u = o.x - (o.y + 0.85 - BASE) * k.x - ox, v = o.z - (o.y + 0.85 - BASE) * k.y - oz; if (Math.abs(u * c + v * s) > AROUND / 2 - 2.6 || Math.abs(v * c - u * s) > AROUND / 2 - 0.7) continue; }      // their shade would run over the edge of the picture
      if (small || !bones?.hips) { const t = group.rotation.y; p.copy(group.position); q.set(Math.sin(t), 0, Math.cos(t)); put(up.copy(p).addScaledVector(q, -0.2), 0.09, p.clone().addScaledVector(q, 0.12), 0.13); continue; }
      for (const [from, to, r, s] of RODS) if (bones[from] && bones[to]) put(p.setFromMatrixPosition(bones[from].matrixWorld), r, q.setFromMatrixPosition(bones[to].matrixWorld), s);
      for (const s of ['L', 'R']) if (bones['foot' + s] && bones['toe' + s]) { p.setFromMatrixPosition(bones['foot' + s].matrixWorld); q.setFromMatrixPosition(bones['toe' + s].matrixWorld); up.subVectors(q, p); put(up.clone().multiplyScalar(0.35).add(q), 0.045, up.set(p.x - up.x * 0.35, Math.min(p.y, q.y + 0.03), p.z - up.z * 0.35), 0.045); }      // the whole shoe, from the heel behind the ankle to the tip, or its shade would begin beside it
      p.setFromMatrixPosition(bones.head.matrixWorld); up.setFromMatrixColumn(bones.head.matrixWorld, 1).normalize(); put(up.clone().multiplyScalar(0.05).add(p), 0.125, q.copy(p).addScaledVector(up, 0.13), 0.14);
    }
    g.instanceCount = n; a.needsUpdate = b.needsUpdate = true; return n;
  }
  let shown = null, bare = false, wanted = true, empty = false;
  return {
    pictures, renderer,
    // In winter the crowns are bare, and so is their shade.
    dress(season) { bare = season === 'winter'; for (const m of lay.children) m.visible = m.name === 'firm' || !bare; shown = null; },
    people(on) { wanted = on; },
    // at: who is in the middle. daylight: the two lights of the sun (src/materials.js)
    step(people, at, daylight) {
      const m = daylight.morning.value.length(), n = daylight.noon.value.length(), all = m + n, name = n >= m ? 'noon' : 'morning', key = name + bare; P.shadeOn.value = all < 0.01 ? 0 : Math.min(1, all * 8) * THREE.MathUtils.smoothstep(Math.abs(n - m) / all, 0.1, 0.4); if (all < 0.01) return;      // while the sun goes from one place to the other there is no shade for a moment
      if (key !== shown) { P.shadeOf.value = pictures[key] ??= draw(name); shown = key; } const s = SUNS[name]; P.slant.value.set(s[0] / s[1], s[2] / s[1]);
      P.whoAt.value.set(at.x, at.y - 2, at.z); const k = P.slant.value, l = Math.hypot(k.x, k.y) || 1; P.whoBox.value.set(at.x - (at.y + 0.85 - BASE) * k.x, at.z - (at.y + 0.85 - BASE) * k.y, k.x / l, k.y / l);
      const any = stand(wanted ? people : []); if (any || !empty) quiet(renderer, who, () => renderer.render(them, lens)); empty = !any;
    },
    // The haze takes the colour of the sky behind it. air: the colours of the sky (src/forest.js)
    look(lens, air, size) {
      const H = hazeParts, t = Math.tan(lens.fov * Math.PI / 360) / lens.zoom, x = p.setFromMatrixColumn(lens.matrixWorld, 0).multiplyScalar(2 * t * lens.aspect / size.x), y = q.setFromMatrixColumn(lens.matrixWorld, 1).multiplyScalar(2 * t / size.y);
      H.lookX.value.copy(x); H.lookY.value.copy(y); H.lookOn.value.setFromMatrixColumn(lens.matrixWorld, 2).negate().addScaledVector(x, -size.x / 2).addScaledVector(y, -size.y / 2); P.fine.value = 2 * t / size.y * SIZE * P.shadeBox.value.z;
      H.hazeLow.value.lerpVectors(air.low.value, air.mid.value, 0.3); H.hazeGlow.value.copy(air.glow.value); H.hazeWay.value.copy(air.way.value).normalize(); H.west.value.copy(air.glow.value).multiplyScalar(2 * (1 - P.shadeOn.value));
    },
  };
}
