// 樹影和人影：太陽出來時，屋外每樣東西都查同一張影子圖，所以影子會落在雪、草、石頭、水底和人身上，也跟着風動。
// Shade outside, a trial (?light=new). Whatever stands in the sun is drawn flat, the way the sun sees it, onto a picture that lies on the land; everything outside looks its own place up in it.
// The trees are drawn once for each place of the sun, people for every picture, as a few rounded rods along their bones. The shade of a crown swings with the same gust as the crown itself.
//
//   sunlit(fragment)      GLSL: float sunlit(vec3 p, float who), 0 in the shade to 1 in the sun. who: 0 leaves out the shade of people, so that nobody stands in their own. Needs WIND before it
//   shadeParts            the uniforms for it          HAZY, hazeParts   GLSL: vec3 hazy(vec3 haze), the haze in this direction: warm towards the sun and towards the last light
//   createShade(...)      { step(people, at, daylight), look(lens, air, size) }     at: whom the picture of the people lies around
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { SUNS } from '../sky/sun.js';

// A trial has an address of its own, so that old and new can be looked at side by side.
export const NEW = new URLSearchParams(globalThis.location?.search ?? '').get('light') === 'new';
// 可以改：SIZE 是樹影圖有多細；SOFT 是影子邊緣多柔（0 每處一樣清楚，1 像真的太陽）；SHIVER 是葉影在風裏抖多遠（公尺）。SPOT 是葉縫漏下來的光點多大（公尺），LET 是光點多亮（0 沒有，1 和太陽下一樣），GROUPS 是光點聚成多大的一群（公尺）。
const SIZE = 2048, SOFT = 0.5, SHIVER = 0.06, SPOT = 0.52, LET = 0.95, GROUPS = 2.6, ROUND = 0.0093;          // ROUND: how wide the sun is, seen from here (half a degree): one metre from the leaf the edge of its shade is 9 mm wide, ten metres away 9 cm
const BASE = GROUND_Y - 3, TALL = 24, SWING = 0.6, WHO = 512, AROUND = 14, MOST = 80, UP = 6;      // metres: the plane the pictures lie on, how high they reach, how far a crown swings at most, how wide the picture of the people is

const v2 = () => ({ value: new THREE.Vector2() }), v4 = () => ({ value: new THREE.Vector4() });
export const shadeParts = { shadeOf: { value: null }, shadeWho: { value: null }, shadeBox: v4(), whoBox: v4(), whoLow: { value: 0 }, slant: v2(), shadeOn: { value: 0 } };
export const sunlit = fragment => `uniform sampler2D shadeOf, shadeWho; uniform vec4 shadeBox, whoBox; uniform vec2 slant; uniform float shadeOn, whoLow;
  float sunlit(vec3 p, float who){
    if (shadeOn < 0.01) return 1.0;
    float mine = (p.y - ${BASE.toFixed(2)}) / ${TALL.toFixed(1)}; vec2 q = p.xz - (p.y - ${BASE.toFixed(2)}) * slant, u = (q - shadeBox.xy) * shadeBox.zw; float s = 0.0, blur = 0.0;${fragment ? ` vec2 ax = dFdx(u) * ${SIZE}.0, ay = dFdy(u) * ${SIZE}.0; blur = 0.25 * log2(dot(ax, ax) * dot(ay, ay) + 1e-6);` : ''}      // how small the picture has to be read, far away
    vec4 a = textureLod(shadeOf, u, 4.0);                                   // roughly: how high is what stands before the sun, and how far the wind carries it
    if (a.r > 0.002) {
      vec3 r = a.gba / a.r; vec2 c = p.xz + max(r.x - mine, 0.0) * ${TALL.toFixed(1)} * slant, go = r.y * ${SWING.toFixed(2)} * wind.xy * wind.z * (0.3 + gust(c));
      go += step(0.03, r.y) * ${SHIVER.toFixed(3)} * (0.4 + gust(c)) * wind.z * vec2(sin(time * 1.5 + c.y * 2.3 + c.x), cos(time * 1.2 + c.x * 2.7 - c.y));
      blur = max(blur, log2(1.0 + max(r.x - mine, 0.0) * ${(TALL * SOFT * ROUND * SIZE).toFixed(1)} * length(vec3(slant, 1.0)) * shadeBox.z)) + ${fragment ? '0.3' : '1.0'}; a = textureLod(shadeOf, u - go * shadeBox.zw, blur); s = a.r * smoothstep(0.0, 0.03, a.g / max(a.r, 0.02) - mine);
    }
    if (who > 0.5) { vec2 w = q - whoBox.xy; w = vec2(dot(w, whoBox.zw), dot(w, vec2(-whoBox.w, whoBox.z))) * ${(1 / AROUND).toFixed(5)} + 0.5; if (all(greaterThan(w, vec2(0.0))) && all(lessThan(w, vec2(1.0)))) { vec4 b = textureLod(shadeWho, w, 3.0); b = textureLod(shadeWho, w, 0.8 + 1.2 * clamp((b.g / max(b.r, 0.02) * ${UP.toFixed(1)} - (p.y - whoLow)) * 0.6, 0.0, 1.0)); s = max(s, b.r * smoothstep(0.0, 0.012, b.g / max(b.r, 0.02) - (p.y - whoLow) / ${UP.toFixed(1)})); } }
    return 1.0 - s * shadeOn; }`;

// Where a pixel looks, from its place on the screen, so that no shader has to hand anything on. Towards the light the haze takes the colour the sky has just above the trees there (dome in src/forest.js), so that nothing far away is brighter than the sky behind it.
export const hazeParts = { lookOn: { value: new THREE.Vector3() }, lookX: { value: new THREE.Vector3() }, lookY: { value: new THREE.Vector3() }, hazeLow: { value: new THREE.Vector3() }, hazeGlow: { value: new THREE.Vector3() }, hazeAt: { value: new THREE.Vector3(0, 1, 0) }, hazeWay: v2() };
export const HAZY = `uniform vec3 lookOn, lookX, lookY, hazeLow, hazeGlow, hazeAt; uniform vec2 hazeWay;
  vec3 hazy(vec3 haze){ vec3 d = normalize(lookOn + lookX * gl_FragCoord.x + lookY * gl_FragCoord.y); float w = max(dot(normalize(d.xz + 1e-4), hazeWay), 0.0), q = w * w; return mix(haze, hazeLow + hazeGlow * 0.4 * q * q * w * exp(-7.0 * max(d.y, 0.0)), 0.8 * q * w); }`;

const quiet = (renderer, target, draw) => { const was = renderer.getRenderTarget(), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.autoClear = true; draw(); renderer.setRenderTarget(was); renderer.setClearColor(colour, alpha); renderer.autoClear = auto; };
// The light between the leaves. Each gap is a pinhole, so what it throws on the ground is a round picture of the sun, drawn out along its way; they come in groups (what people found calmest is uneven, in clusters).
const GAPS = `vec3 some(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  float cloud(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i).x, some(i + vec2(1.0, 0.0)).x, f.x), mix(some(i + vec2(0.0, 1.0)).x, some(i + 1.0).x, f.x), f.y); }
  float gaps(vec2 q, vec2 slant){ vec2 l = normalize(slant); float s = 0.0; q = vec2(dot(q, l) / sqrt(sqrt(1.0 + dot(slant, slant))), dot(q, vec2(-l.y, l.x)));
    for (int k = 0; k < 2; k++) { float cell = k == 0 ? ${(SPOT * 1.6).toFixed(3)} : ${(SPOT * 0.95).toFixed(3)}; vec2 g = (k == 0 ? q : vec2(0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y) + 17.3) / cell, i = floor(g);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(float(x), float(y)); vec3 a = some(c + 7.0 + 31.0 * float(k)), b = some(c + 113.0 - 17.0 * float(k)); float r = 0.25 + 0.3 * a.z * a.z, many = smoothstep(0.25, 0.8, cloud(c * cell * ${(1 / GROUPS).toFixed(3)} + 40.0));
        s = max(s, step(b.x, 0.12 + 0.78 * many) * (0.45 + 0.55 * b.y) * smoothstep(r * 1.2, r * 0.55, length(g - c - a.xy))); } }
    return s; }`;
const flatly = `vec2 q = p.xz - (p.y - ${BASE.toFixed(2)}) * slant;`;

// trees: [{ mesh, loose }], InstancedMeshes with every tree in them. loose: true for a crown, which lets a little light through and swings. box: [x0, z0, x1, z1]
export function createShade({ renderer, trees, box }) {
  const [x0, z0, x1, z1] = box, lens = new THREE.Camera(), P = shadeParts, pictures = {}, lay = new THREE.Scene(); P.shadeBox.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  for (const { mesh, loose } of trees) {
    const m = new THREE.InstancedMesh(mesh.geometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { slant: P.slant, shadeBox: P.shadeBox },
      vertexShader: `uniform vec2 slant; uniform vec4 shadeBox; varying vec3 v; varying vec2 at; void main(){ mat4 m = modelMatrix * instanceMatrix; vec3 p = (m * vec4(position, 1.0)).xyz; float h = p.y - (m * vec4(0.0, 0.0, 0.0, 1.0)).y; ${flatly}
        v = vec3((p.y - ${BASE.toFixed(2)}) / ${TALL.toFixed(1)}, ${loose ? `min(1.0, 0.006 * h * h / ${SWING.toFixed(2)})` : '0.0'}, 0.0); at = q; gl_Position = vec4((q - shadeBox.xy) * shadeBox.zw * 2.0 - 1.0, 1.0 - 2.0 * v.x, 1.0); }`,
      fragmentShader: `varying vec3 v; varying vec2 at; uniform vec2 slant; ${loose ? GAPS : ''} void main(){ gl_FragColor = vec4(1.0, v.xy, 0.0)${loose ? ` * (1.0 - ${LET.toFixed(2)} * gaps(at, slant))` : ''}; }` }), mesh.count);
    m.instanceMatrix = new THREE.InstancedBufferAttribute(mesh.instanceMatrix.array.slice(), 16); m.frustumCulled = false; m.name = loose ? 'loose' : 'firm'; lay.add(m);
  }
  const draw = name => { const t = new THREE.WebGLRenderTarget(SIZE, SIZE, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), s = SUNS[name]; P.slant.value.set(s[0] / s[1], s[2] / s[1]); quiet(renderer, t, () => renderer.render(lay, lens)); return t.texture; };

  // People: rods with round ends. a, b: the ends and how thick it is there.
  const rod = new THREE.CapsuleGeometry(1, 2, 3, 8), g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  g.setAttribute('position', rod.attributes.position); g.setIndex(rod.index); for (const [k, v] of [['a', a], ['b', b]]) { v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, v); }
  const rods = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { slant: P.slant, whoBox: P.whoBox, whoLow: P.whoLow },
    vertexShader: `attribute vec4 a, b; uniform vec2 slant; uniform vec4 whoBox; uniform float whoLow; varying float v; void main(){ float end = step(0.0, position.y); vec3 o = position; o.y -= end * 2.0 - 1.0; vec3 y = b.xyz - a.xyz; y = length(y) > 1e-4 ? normalize(y) : vec3(0.0, 1.0, 0.0); vec3 x = normalize(cross(y, abs(y.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), z = cross(x, y);
      vec3 p = mix(a.xyz, b.xyz, end) + (x * o.x + y * o.y + z * o.z) * mix(a.w, b.w, end); ${flatly} v = (p.y - whoLow) / ${UP.toFixed(1)}; q -= whoBox.xy; gl_Position = vec4(vec2(dot(q, whoBox.zw), dot(q, vec2(-whoBox.w, whoBox.z))) * ${(2 / AROUND).toFixed(5)}, 1.0 - 2.0 * v, 1.0); }`,
    fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(1.0, v, 0.0, 1.0); }' })); rods.frustumCulled = false;
  const them = new THREE.Scene(), who = new THREE.WebGLRenderTarget(WHO, WHO, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); them.add(rods); P.shadeWho.value = who.texture;
  // 可以改：人影每一段多粗（公尺），從哪根骨頭到哪根骨頭。
  const RODS = [['hips', 'chest', 0.16, 0.17], ['chest', 'head', 0.09, 0.07], ['upperArmL', 'upperArmR', 0.085, 0.085], ...['L', 'R'].flatMap(s => [['upperArm' + s, 'lowerArm' + s, 0.08, 0.075], ['lowerArm' + s, 'hand' + s, 0.07, 0.05], ['upperLeg' + s, 'lowerLeg' + s, 0.115, 0.1], ['lowerLeg' + s, 'foot' + s, 0.095, 0.07], ['foot' + s, 'toe' + s, 0.055, 0.05]])];
  const p = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3();
  function stand(people) {
    let n = 0; const put = (p, r, q, s) => { if (n >= MOST) return; a.setXYZW(n, p.x, p.y, p.z, r); b.setXYZW(n++, q.x, q.y, q.z, s); };
    for (const { group, bones, small } of people) {
      if (small || !bones?.hips) { const t = group.rotation.y; p.copy(group.position); q.set(Math.sin(t), 0, Math.cos(t)); put(up.copy(p).addScaledVector(q, -0.2), 0.09, p.clone().addScaledVector(q, 0.12), 0.13); continue; }
      for (const [from, to, r, s] of RODS) if (bones[from] && bones[to]) put(p.setFromMatrixPosition(bones[from].matrixWorld), r, q.setFromMatrixPosition(bones[to].matrixWorld), s);
      p.setFromMatrixPosition(bones.head.matrixWorld); up.setFromMatrixColumn(bones.head.matrixWorld, 1).normalize(); put(up.clone().multiplyScalar(0.05).add(p), 0.125, q.copy(p).addScaledVector(up, 0.13), 0.14);
    }
    g.instanceCount = n; a.needsUpdate = b.needsUpdate = true; return n;
  }
  let shown = null, bare = false;
  return {
    pictures, renderer,
    // In winter the crowns are bare, and so is their shade.
    dress(season) { bare = season === 'winter'; for (const m of lay.children) m.visible = m.name === 'firm' || !bare; shown = null; },
    // sun: the two lights of the sun (src/materials.js). at: who is in the middle
    step(people, at, daylight) {
      const m = daylight.morning.value.length(), n = daylight.noon.value.length(), name = n >= m ? 'noon' : 'morning', key = name + bare; P.shadeOn.value = Math.min(1, (m + n) * 8); if (m + n < 0.01) return;
      if (key !== shown) { P.shadeOf.value = pictures[key] ??= draw(name); shown = key; } const s = SUNS[name]; P.slant.value.set(s[0] / s[1], s[2] / s[1]);
      P.whoLow.value = at.y - 2; const k = P.slant.value, cx = at.x - (at.y + 0.85 - BASE) * k.x, cz = at.z - (at.y + 0.85 - BASE) * k.y, l = Math.hypot(k.x, k.y) || 1; P.whoBox.value.set(cx, cz, k.x / l, k.y / l);
      if (stand(people)) quiet(renderer, who, () => renderer.render(them, lens));
    },
    // The haze takes the colour of the sky behind it. air: the colours of the sky (src/forest.js)
    look(lens, air, size) {
      const H = hazeParts, t = Math.tan(lens.fov * Math.PI / 360) / lens.zoom, x = p.setFromMatrixColumn(lens.matrixWorld, 0).multiplyScalar(2 * t * lens.aspect / size.x), y = q.setFromMatrixColumn(lens.matrixWorld, 1).multiplyScalar(2 * t / size.y);
      H.lookX.value.copy(x); H.lookY.value.copy(y); H.lookOn.value.setFromMatrixColumn(lens.matrixWorld, 2).negate().addScaledVector(x, -size.x / 2).addScaledVector(y, -size.y / 2);
      H.hazeLow.value.lerpVectors(air.low.value, air.mid.value, 0.3); H.hazeGlow.value.copy(air.glow.value); H.hazeWay.value.copy(air.way.value).normalize(); H.hazeAt.value.copy(air.at.value).normalize();
    },
  };
}
