// 雪地提燈的光：每一點雪都自己算離燈多遠，人和雪人站在燈旁邊會有影子，向燈的一面會變暖。
// The light of the lanterns that stand in the snow, worked out for every point of the picture instead of once for each corner of the ground (0.55 m apart), so that a pool of light is round and has a shape.
// Only the pieces of ground round the lanterns, the snowman and people pay for it. The old light stays the standard: `on` is false until somebody chooses the new one.
// Shade: a small picture of the ground round the lanterns, red for the first lantern and green for the second, says how much of its flame each place sees. People are a few rounded sticks, balls are balls.
// It is drawn again only when somebody near a lantern moves, and what it costs does not grow with the size of the screen.
//
//   const lanterns = createLanterns({ renderer, top, snowman, man })      top(x, z): how high the snow lies; man(): whether the snowman is there (not in autumn)
//   lanterns.near(x, z)        whether a place is close enough to get any light       lanterns.taken(x, y, z)    what the baked light holds of them there, before the colour
//   lanterns.ground(material)  makes a material of the ground use them                lanterns.thing(material)   the same for the snowman
//   lanterns.set(on), lanterns.step(dt, people, balls)
//   LAMPLIT, LAMPED            GLSL for a figure: vec3 lamplit(vec3 p, vec3 n, float calm); for the corners of plants: vec3 lamped(vec3 p). Both need lanternParts
import * as THREE from 'three';
import { lamps, outdoors, FLOOR_Y } from '../layout.js';
import { sources } from '../light.js';
import { outside } from './outside.js';

// 可以改：FLAME 是火苗看起來多大（公尺），越大影子邊緣越柔；BARS 是燈框的影子多明顯（0 沒有）；RELIEF 是雪的顆粒在斜光下多明顯；WRAP 是光繞到背面多少，雪是透光的；PEOPLE 是人身上變暖多少，SNOW 是雪地上多亮。
const FLAME = 0.05, BARS = 0.3, RELIEF = 1.0, WRAP = 0.10, PEOPLE = 3.2, SNOW = 1.35;
// 可以改：燈光的顏色。FAINT 是照得很弱的地方，要淡一點，不然藍色的雪會發紫。
const FAINT = [1, 0.80, 0.54], STRONG = [1, 0.64, 0.33];
const REACH = 5.5, FINE = 0.04, MOST = 16, v3 = a => `vec3(${a.map(v => v.toFixed(3)).join()})`, f = v => v.toFixed(4);

const list = lamps.filter(l => l.k === 'lantern' && l.out).slice(0, 2).map(l => new THREE.Vector3(l.at[0], l.at[1] + FLOOR_Y[l.f], l.at[2]));
const X0 = Math.min(...list.map(l => l.x)) - REACH, X1 = Math.max(...list.map(l => l.x)) + REACH, Z0 = Math.min(...list.map(l => l.z)) - REACH, Z1 = Math.max(...list.map(l => l.z)) + REACH;
export const lanternParts = { lanternAt: { value: list.map(l => l.clone()) }, lanternOn: { value: new THREE.Vector2() }, lanternSeen: { value: null } };

// How strong a lantern is at this distance: as in src/light.js, and nothing at all from REACH on.
const FALL = `float fall(float r2){ float k = max(0.0, 1.0 - r2 / ${f(REACH * REACH)}); return k * k / (r2 + 0.25); }`;
const HEAD = `uniform vec3 lanternAt[2]; uniform vec2 lanternOn; ${FALL} vec3 lampColour(float l){ return mix(${v3(FAINT)}, ${v3(STRONG)}, smoothstep(0.03, 0.5, l)); }`;
// On a figure the light is laid on in one step with a short edge, like everything on them. calm: 1 for faces, softer.
export const LAMPLIT = `${HEAD} vec3 lamplit(vec3 p, vec3 n, float calm){ if (lanternOn.x + lanternOn.y < 0.002) return vec3(0.0); float sum = 0.0;
  for (int i = 0; i < 2; i++) { vec3 d = lanternAt[i] - p; float r2 = dot(d, d), c = dot(n, d) * inversesqrt(r2 + 0.0001); sum += (i == 0 ? lanternOn.x : lanternOn.y) * fall(r2) * mix(smoothstep(0.02, 0.12, c) * (0.65 + 0.35 * smoothstep(0.5, 0.6, c)), 0.4 + 0.4 * c, calm); }
  return lampColour(sum) * sum * ${f(PEOPLE)}; }`;
// For the corners of something small and thin, such as grass, that is lit through and through.
export const LAMPED = `${HEAD} vec3 lamped(vec3 p){ if (lanternOn.x + lanternOn.y < 0.002) return vec3(0.0); vec3 d = lanternAt[0] - p, q = lanternAt[1] - p; float sum = 0.7 * (lanternOn.x * fall(dot(d, d)) + lanternOn.y * fall(dot(q, q))); return lampColour(sum) * sum; }`;

export function createLanterns({ renderer, top, snowman = outdoors.snowman, man = () => true }) {
  const P = lanternParts, level = [0, 0], W = Math.round((X1 - X0) / FINE), H = Math.round((Z1 - Z0) / FINE), seen = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); P.lanternSeen.value = seen.texture;
  const a = Array.from({ length: MOST }, () => new THREE.Vector4()), b = Array.from({ length: MOST }, () => new THREE.Vector4()), count = { value: 0 }, mine = lamps.filter(l => l.k === 'lantern' && l.out).map(l => sources.find(s => s.x === l.at[0] && s.z === l.at[2]));
  // For every place: the line to the flame, and how closely it passes each stick. The flame has a size, so far behind somebody the edge is softer.
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: a }, b: { value: b }, count, at: P.lanternAt, level: { value: level } },
    vertexShader: `varying vec2 at2; void main(){ at2 = mix(vec2(${f(X0)}, ${f(Z0)}), vec2(${f(X1)}, ${f(Z1)}), uv); gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 at2; uniform vec4 a[${MOST}], b[${MOST}]; uniform int count; uniform vec3 at[2]; uniform float level[2];
      float past(vec3 p, vec3 l, vec4 s, vec4 e){ vec3 u = l - p, v = e.xyz - s.xyz, w = p - s.xyz; float A = dot(u, u), B = dot(u, v), C = dot(v, v) + 0.000001, D = dot(u, w), E = dot(v, w), q = clamp((B * E - C * D) / max(A * C - B * B, 0.00001), 0.0, 1.0), t = clamp((B * q + E) / C, 0.0, 1.0); q = clamp((B * t - D) / A, 0.0, 1.0);
        return smoothstep(-1.0, 1.0, (distance(p + u * q, s.xyz + v * t) - mix(s.w, e.w, t)) / (${f(FLAME)} * q + ${f(FINE * 0.6)})); }
      float open(vec3 l, float y){ vec3 p = vec3(at2.x, y, at2.y); vec2 d = at2 - l.xz; float r = length(d); if (r > ${f(REACH)}) return 1.0; float k = 1.0; for (int i = 0; i < ${MOST}; i++) { if (i >= count) break; k = min(k, past(p, l, a[i], b[i])); }
        d = vec2(d.x + d.y, d.x - d.y) / (r * 1.41421 + 0.0001); float bar = min(abs(d.x), abs(d.y)) / 0.075; return k * (1.0 - ${f(BARS)} * exp(-bar * bar) * smoothstep(2.6, 0.3, r)) * smoothstep(0.05, 0.13, r); }
      void main(){ gl_FragColor = vec4(open(at[0], level[0]), open(at[1], level[1]), 0.0, 1.0); }` })), scene = new THREE.Scene(), lens = new THREE.Camera(); paper.frustumCulled = false; scene.add(paper);
  const draw = () => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(seen); renderer.render(scene, lens); renderer.setRenderTarget(was); };

  let on = false, was = '', n = 0; const v = new THREE.Vector3(), w = new THREE.Vector3();
  const put = (from, to, r, s = r) => { if (n < MOST) { a[n].set(from.x, from.y, from.z, r); b[n++].set(to.x, to.y, to.z, s); } }, close = (x, z) => list.some(l => Math.hypot(l.x - x, l.z - z) < REACH);
  function stand(people, balls) {
    n = 0; const [sx, sz] = snowman ?? []; if (snowman && man()) { const y = top(sx, sz); for (const [r, up] of [[0.52, 0.42], [0.38, 1.12]]) { v.set(sx, y + up, sz); put(v, v, r); } }
    for (const { group, bones } of people) {
      const o = group.position; if (!close(o.x, o.z)) continue; if (!bones?.hips || !bones.footL) { v.set(o.x, o.y + 0.15, o.z); put(v, v, 0.12); continue; }
      bones.hips.getWorldPosition(v); for (const s of ['L', 'R']) { const foot = bones['foot' + s], knee = foot.parent; foot.getWorldPosition(w); const low = w.clone(); low.y -= 0.05; if (knee && knee !== bones.hips) { const k = knee.getWorldPosition(new THREE.Vector3()); put(low, k, 0.055, 0.065); put(k, v, 0.065, 0.1); } else put(low, v, 0.055, 0.1); }
      bones.head.getWorldPosition(w); put(v, w, 0.15, 0.12);
    }
    for (const m of balls) if (close(m.position.x, m.position.z) && m.geometry.boundingSphere) { const r = m.geometry.boundingSphere.radius * m.scale.x; if (r > 0.03) put(m.position, m.position, r * 0.95); }
    count.value = n;
  }
  // What the shader of something lit adds: own is its colour without any light.
  const wrap = (m, key, change) => { const before = m.onBeforeCompile, old = m.customProgramCacheKey?.bind(m); m.onBeforeCompile = (s, r) => { before?.call(m, s, r); Object.assign(s.uniforms, P); change(s); }; m.customProgramCacheKey = () => key + (old ? old() : ''); return m; };
  const it = {
    get on() { return on; }, seen,
    near: (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1,
    // The sum of src/light.js for a flat place: what the bake put there. Nothing stands between.
    taken: (x, y, z) => list.reduce((sum, l, i) => { const h = l.y - y, r2 = (l.x - x) ** 2 + h * h + (l.z - z) ** 2, e = r2 < 144 && h > 0 ? mine[i].full ?? mine[i].p : 0, k = e * h / Math.sqrt(r2) / (r2 + 0.25) * (1 - r2 / 144); return sum + (k < 0.004 ? 0 : k); }, 0),
    ground: m => wrap(m, 'lanterns', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLamp; uniform sampler2D lanternSeen; ${HEAD}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 own = diffuseColor.rgb / max(diffuse, vec3(0.001));')
        .replace('#include <opaque_fragment>', `{ vec2 see = texture2D(lanternSeen, (vLamp.xz - vec2(${f(X0)}, ${f(Z0)})) * vec2(${f(1 / (X1 - X0))}, ${f(1 / (Z1 - Z0))})).rg * lanternOn; vec2 along = vec2(0.0), dx = dFdx(vMapUv), dy = dFdy(vMapUv); float sum = 0.0;
          for (int i = 0; i < 2; i++) { vec3 d = lanternAt[i] - vLamp; float r2 = dot(d, d), e = (i == 0 ? see.x : see.y) * fall(r2) * (max(d.y, 0.0) * inversesqrt(r2) + ${f(WRAP)}) / ${f(1 + WRAP)}; sum += e; along += e * d.xz * inversesqrt(r2); }
          sum = max(0.0, sum - 0.006); if (sum > 0.0) { float grain = dot(textureGrad(map, vMapUv, dx, dy).rgb - textureGrad(map, vMapUv + normalize(along + 0.00001) * 0.012, dx, dy).rgb, vec3(0.33)); outgoingLight += own * lampColour(sum) * sum * clamp(1.0 + ${f(RELIEF)} * 4.0 * grain, 0.4, 1.7) * ${f(SNOW)}; } }\n#include <opaque_fragment>`);
    }),
    // The snowman: its colour holds the light of dusk (skylight in src/forest.js), so that is taken out first. Snow lets light through, so the warm side runs on a little beyond the edge.
    thing: m => wrap(m, 'lanterns-thing', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = (modelMatrix * vec4(position, 1.0)).xyz; vFace = mat3(modelMatrix) * normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLamp, vFace; ${HEAD}`)
        .replace('#include <opaque_fragment>', `{ vec3 n = normalize(vFace), own = vColor.rgb / (vec3(0.1, 0.15, 0.25) + vec3(0.16, 0.22, 0.36) * (0.5 + 0.5 * n.y)); float sum = 0.0;
          for (int i = 0; i < 2; i++) { vec3 d = lanternAt[i] - vLamp; float r2 = dot(d, d), c = (dot(n, d) * inversesqrt(r2) + 0.25) / 1.25; sum += (i == 0 ? lanternOn.x : lanternOn.y) * fall(r2) * max(c, 0.0) * max(c, 0.0); }
          outgoingLight += own * lampColour(sum) * sum; }\n#include <opaque_fragment>`);
    }),
    // Who stands near a lantern gets its light from here, so src/felt.js leaves it out.
    set(yes) { on = yes; list.forEach((l, i) => { level[i] = top(l.x + 1, l.z + 1); }); for (const s of mine) s.near = yes; if (!yes) P.lanternOn.value.set(0, 0); was = ''; },
    // A lamp comes on and goes out softly. By day it is hardly seen beside the sun.
    step(dt, people, balls) {
      if (!on) return; const k = 1 - 0.75 * outside.sunny.value, o = P.lanternOn.value, near = Math.min(1, dt * 7); o.x += (mine[0].p * k - o.x) * near; o.y += ((mine[1]?.p ?? 0) * k - o.y) * near; if (o.x + o.y < 0.002) return;
      stand(people, balls); let now = ''; for (let i = 0; i < n; i++) for (const q of [a[i], b[i]]) now += Math.round(q.x * 200) + ',' + Math.round(q.y * 200) + ',' + Math.round(q.z * 200) + ';'; if (now !== was) { was = now; draw(); }
    },
  };
  return it;
}
