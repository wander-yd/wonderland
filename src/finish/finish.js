// A richer surface for a finished figure: hair with a ring of light and strands, skin that warms where shade begins, cloth with a weave.
// It adds to the materials figure.js made, so the figures and their pictures stay as they are.
// Steps: 0 as it was, 1 light only, 2 light and grain, 3 also the baked folds (finish/<who>.json, made by tools/folds.sh).
import { readModel } from '../model.js';
import * as THREE from 'three';
import { fray } from '../fray.js';
import { bytes } from '../bytes.js';
import { TUFT } from '../lumo/fur.js';

// What each part is made of, by the name of the part on its own figure. A part that is not listed stays as it was.
const PERSON = { face: 'face', portrait: 'face', ear: 'face', neck: 'skin', skin: 'skin', hair: 'hair' };
const MADE = {
  wander: { ...PERSON, slit: 'hair', flow: 'locks', shirt: 'cotton', hood: 'cotton', jacket: 'canvas', sleeve: 'canvas', leg: 'canvas', bag: 'canvas', shoe: 'plain', trim: 'plain' },
  lotus: { ...PERSON, inner: 'hair', jacket: 'wool', skirt: 'wool', shirt: 'cotton', bow: 'satin', sock: 'knit', shoe: 'leather', lining: 'plain', cloth: 'silk', longskirt: 'silk', drape: 'silk', yoke: 'plain', wine: 'silk', satin: 'plain' },
  daisy: { ...PERSON, body: 'skin', scalp: 'skin', nape: 'skin', front: 'hair', under: 'hair', hairback: 'hair', braid: 'locks', coat: 'cotton', sleeve: 'cotton', hood: 'cotton', rib: 'cotton', top: 'cotton', shorts: 'cotton', coatin: 'plain', sleevein: 'plain', hoodin: 'plain', boot: 'plain', sole: 'plain', strap: 'plain', leather: 'leather', ribbon: 'silk' },
  metachan: { ...PERSON, hands: 'skin', inner: 'hair', cloth: 'silk', skirt: 'silk', lining: 'plain', gold: 'metal' },
  lumo: { body: 'velvet', gillAL: 'feather', gillAR: 'feather', gillBL: 'feather', gillBR: 'feather', gillCL: 'feather', gillCR: 'feather', gillDL: 'feather', gillDR: 'feather', padsflL: 'pad', padsflR: 'pad', padshlL: 'pad', padshlR: 'pad' },
};
// The outfits of the closet: whose parts they are made of, or their cloth when they were cut in code.
const FROM = { jacket: 'wander', hoodie: 'daisy', uniform: 'lotus', gown: 'lotus', dress: 'metachan' }, CLOTH = { knit: 'plain', coat: 'wool', yukata: 'cotton', pyjamas: 'silk', reading: 'cotton', apron: 'cotton' };

// One small repeating picture for everyone, painted when first needed: red strands, green twill, blue knit, alpha leather and mottling.
let grain = null;
function paintGrain() {
  if (grain) return grain;
  const S = 256, d = new Uint8Array(S * S * 4); let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, grid = Float32Array.from({ length: 4096 }, rnd);
  const noise = (x, y, a, b, k) => { x = x * a / S; y = y * b / S; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), at = (m, n) => grid[((m % a) * 57 + (n % b) * 131 + k * 709) & 4095]; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; };
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
    const strand = 0.5 * noise(x, y, 16, 2, 1) + 0.3 * noise(x, y, 48, 3, 2) + 0.2 * noise(x, y, 128, 4, 3), twill = 0.5 + 0.34 * Math.sin((x + y) / S * Math.PI * 2 * 32) + 0.3 * (noise(x, y, 64, 64, 4) - 0.5), knit = 0.5 + 0.5 * Math.cos(x / S * Math.PI * 2 * 16), skin = 0.6 * noise(x, y, 8, 8, 5) + 0.4 * noise(x, y, 64, 64, 6);
    d[i] = strand * 255; d[i + 1] = Math.min(1, Math.max(0, twill)) * 255; d[i + 2] = knit * 255; d[i + 3] = skin * 255;
  }
  grain = new THREE.DataTexture(d, S, S); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.needsUpdate = true; return grain;
}

const f = v => v.toFixed(3);
// `d` is how far the surface faces the light, `e0` where the figure's own shade begins, `away` 0 facing you to 1 at the edge, `lamp` the light of the room.
const HEAD = `float pale = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); vec3 E = normalize(vE); float d = dot(N, sun), away = 1.0 - abs(dot(N, E)); vec3 lamp = diffuse, c = diffuseColor.rgb;`;
const cloth = (edge, half, fuzz, rim) => `
  c *= mix(vec3(${half}), vec3(1.0), smoothstep(${f(edge + 0.24)}, ${f(edge + 0.42)}, d));
  c *= mix(mix(vec3(0.90, 0.90, 0.95), vec3(0.965, 0.955, 0.965), pale), vec3(1.02), smoothstep(-0.5, 0.6, N.y));
  c += (c + 0.02 * lamp) * ${fuzz} * away * away;
  c += lamp * vec3(${rim}) * smoothstep(0.66, 0.78, away) * smoothstep(0.0, 0.5, d + 0.3 * N.y);`;
const weave = (channel, metres, much) => `\n{ vec3 q = abs(vFlat); vec2 w = q.x > max(q.y, q.z) ? vRest.zy : q.y > q.z ? vRest.xz : vRest.xy; vec4 g = texture2D(grain, w / ${f(metres)}); c *= 1.0 + ${f(much)} * (g.${channel} - 0.5); }`;
const folds = (r, g, b, lo = 0.25, hi = 0.8) => `\n  c *= mix(mix(vec3(${r}, ${g}, ${b}), vec3(1.0), 0.65 * pale), vec3(1.0), smoothstep(${f(lo)}, ${f(hi)}, vOpen));`;
// Creases where a sleeve bends and a jacket is pulled in: long soft shapes with a drawn edge.
const CREASE = `
  { vec2 w = vec2(vRest.y + 0.45 * abs(vRest.x) + 0.25 * vRest.z, vRest.z - vRest.x * 0.8); float g = texture2D(grain, vec2(w.x / 0.70, w.y / 0.50), 2.5).r, k = 0.30 + 0.22 * vCrease;
    c *= mix(vec3(1.0), vec3(0.80, 0.79, 0.87), smoothstep(0.02, 0.10, vCrease) * (1.0 - smoothstep(k - 0.05, k + 0.03, g))); c *= 1.0 + 0.16 * vCrease * smoothstep(0.60, 0.70, g); }`;
// Where a petal of a gill ends, ragged along its barbs.
const FRAY = barb => `float end = smoothstep(0.55, 0.97, u), keep = ${barb} * 1.35 + 0.18 + 2.5 * smoothstep(0.12, 0.35, fwidth(v)) - smoothstep(mix(0.44, 0.10, end), mix(0.97, 0.72, end), v) - 2.0 * smoothstep(mix(0.84, 0.50, end), mix(0.95, 0.70, end), v) - 2.0 * smoothstep(0.955, 0.98, u); diffuseColor.a = smoothstep(-0.06, 0.16, keep);`;
const BARB = `texture2D(grain, vec2(u * 2.6 - v * 0.75 + vPetal.z * 0.137, v * 0.16 + vPetal.z * 0.31)).r`;
const LOOK = {
  face: (e, s) => (s > 2 ? folds('0.80', '0.60', '0.60', 0.10, 0.95) : ''),
  skin: (e, s) => `
  c *= mix(vec3(0.955, 0.83, 0.805), vec3(1.0), smoothstep(${f(e)}, ${f(e + 1.0)}, d));
  { float b = (d - ${f(e + 0.04)}) / 0.13; c *= mix(vec3(1.0), vec3(1.0, 0.84, 0.80), 0.55 * exp(-b * b)); }
  c += c * vec3(0.13, 0.10, 0.09) * smoothstep(0.62, 0.80, away) * smoothstep(0.1, 0.6, d);` + (s > 2 ? folds('0.86', '0.66', '0.65', 0.25, 0.85) : ''),
  hair: (e, s, ring = true) => `
  float strand = 0.5;` + (s > 1 ? `
  { float r2 = max(dot(vRest.xz, vRest.xz), 1e-4); vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec2 k = vec2(0.6366, 0.9);
    vec2 gx = vec2((vRest.z * rx.x - vRest.x * rx.z) / r2, rx.y) * k, gy = vec2((vRest.z * ry.x - vRest.x * ry.z) / r2, ry.y) * k;
    strand = textureGrad(grain, vec2(atan(vRest.x, vRest.z), vRest.y) * k, gx, gy).r; c *= 1.0 + mix(0.40, 0.12, pale) * (strand - 0.5); }` : '') + (ring ? `
  { vec3 B = normalize(mix(normalize(vBall), N, 0.22)), T = normalize(B * B.y - vec3(0.0, 1.0, 0.0) + 1e-4), H = normalize(E + sun * 0.12 + vec3(0.0, 0.32, 0.0)); float th = dot(T, H) - 0.20 + (strand - 0.5) * ${s > 1 ? '0.62' : '0.0'};
    float ring = (1.0 - smoothstep(0.055, ${s > 1 ? '0.10' : '0.16'}, abs(th))) * smoothstep(0.30, 0.75, dot(B, E)) * smoothstep(-0.01, 0.05, vHigh);
    c += (c * mix(1.5, 0.16, sqrt(pale)) + lamp * vec3(0.026, 0.028, 0.038) * (1.0 - pale)) * ring * ${s > 1 ? '1.0' : '0.6'}; }` : '') + `
  c *= mix(vec3(0.84, 0.84, 0.92), vec3(1.0), smoothstep(-0.55, 0.45, d));
  c += (c * 0.5 + lamp * vec3(0.022, 0.026, 0.042) * (1.0 - pale)) * smoothstep(0.62, 0.80, away) * smoothstep(-0.1, 0.5, d + 0.4 * N.y);` + (s > 2 ? folds('0.66', '0.65', '0.71', 0.05, 0.75) : ''),
  locks: (e, s) => LOOK.hair(e, s, false),
  wool: (e, s, ring, bend) => cloth(e, '0.86, 0.86, 0.91', '0.55', '0.050, 0.055, 0.085') + (s > 1 ? weave('g', 0.13, 0.27) : '') + (s > 2 ? folds('0.52', '0.50', '0.62', 0.2, 0.9) + (bend ? CREASE : '') : ''),
  cotton: (e, s) => cloth(e, '0.93, 0.92, 0.94', '0.22', '0.04, 0.04, 0.045') + (s > 1 ? weave('g', 0.07, 0.16) : '') + (s > 2 ? folds('0.66', '0.64', '0.67', 0.1, 0.85) : ''),
  knit: (e, s) => cloth(e, '0.86, 0.86, 0.90', '0.80', '0.05, 0.05, 0.06') + (s > 1 ? weave('b', 0.075, 0.30) : '') + (s > 2 ? folds('0.66', '0.66', '0.70') : ''),
  satin: (e, s) => cloth(e, '0.80, 0.82, 0.92', '0.25', '0.06, 0.08, 0.13') + `
  { float h = dot(N, normalize(sun + E)); c += (c * 0.8 + lamp * 0.02) * smoothstep(0.93, 0.97, h) * 0.55; }` + (s > 2 ? folds('0.55', '0.58', '0.74') : ''),
  leather: (e, s) => cloth(e, '0.84, 0.80, 0.80', '0.2', '0.07, 0.055, 0.05') + (s > 1 ? weave('a', 0.05, 0.22) : '') + `
  { float h = dot(N, normalize(sun + E)); c += (c * 0.9 + lamp * 0.03) * (0.30 * smoothstep(0.80, 0.90, h) + 0.75 * smoothstep(0.972, 0.982, h)); }` + (s > 2 ? folds('0.60', '0.54', '0.54') : ''),
  canvas: (e, s) => cloth(e, '0.90, 0.89, 0.91', '0.30', '0.040, 0.036, 0.034') + (s > 1 ? weave('g', 0.10, 0.20) : '') + (s > 2 ? folds('0.72', '0.70', '0.71', 0.1, 0.8) : ''),
  silk: (e, s) => cloth(e, '0.93, 0.93, 0.97', '0.16', '0.03, 0.03, 0.04') + `
  { float h = dot(N, normalize(sun + E)); c += c * mix(0.30, 0.03, sqrt(pale)) * smoothstep(0.70, 0.98, h); }` + (s > 2 ? folds('0.72', '0.72', '0.80', 0.1, 0.8) : ''),
  metal: (e, s) => `
  { float h = dot(N, normalize(sun + E)), b = N.y * 0.5 + 0.5; c *= mix(vec3(0.72, 0.62, 0.52), vec3(1.06), smoothstep(0.25, 0.60, b)); c += (c * 0.5 + lamp * 0.10) * smoothstep(0.90, 0.95, h); }` + (s > 2 ? folds('0.62', '0.52', '0.44') : ''),
  // Lumo's short fur: matte, darker between the hairs, lit up softly round the edge, with strokes where a hand went against the nap.
  velvet: (e, s) => `
  c *= mix(vec3(0.88, 0.70, 0.78), vec3(1.0), smoothstep(-0.75, 0.45, d));` + (s > 1 ? `
  { vec3 q = abs(vFlat); float along = vRest.z - 0.5 * vRest.y, side = q.y > q.x ? vRest.x : vRest.y + 0.5 * vRest.z; vec4 g = texture2D(grain, vec2(side / 0.17, along / 0.085)), h = texture2D(grain, vec2(side, along) / 0.33);
    c *= 1.0 + 0.13 * (g.r - 0.5); c *= mix(vec3(0.985, 0.955, 0.965), vec3(1.01), smoothstep(0.25, 0.75, h.a)); }` : '') + (s > 2 ? `
  { ${TUFT('vRest')} c *= mix(1.0, 0.92 + 0.14 * smoothstep(0.15, 1.0, hair), smoothstep(1.0, 0.35, max(fwidth(q.x), max(fwidth(q.y), fwidth(q.z))))); }` : '') + `
  c += (c * 0.16 + lamp * vec3(0.03, 0.02, 0.025)) * away * away * smoothstep(-0.5, 0.5, d + 0.4 * N.y);`,
  // The hairs over it (src/lumo/fur.js): the same without the grain, because they are drawn several times over.
  pile: e => LOOK.velvet(e, 1),
  // Lumo's gills: a pale quill, fine barbs, and an edge that frays. vPetal: along the petal, across it, which one, and how far out on the gill.
  feather: (e, s) => `
  { float u = vPetal.x, v = abs(vPetal.y), barb = 0.5; c *= mix(vec3(0.80, 0.62, 0.74), vec3(1.0), smoothstep(0.0, 0.55, u));
    c = mix(c, c * vec3(1.03, 1.16, 1.36), 0.8 * smoothstep(0.45, 1.0, vPetal.w)); c *= mix(vec3(1.0), vec3(0.88, 0.70, 0.76), smoothstep(0.55, 1.0, v) * 0.65);` + (s > 1 ? `
    barb = ${BARB}; c *= 1.0 + 0.26 * (barb - 0.5);` : '') + `
    c = mix(c, c * vec3(1.05, 1.20, 1.18), 0.55 * smoothstep(0.10, 0.0, v)); c *= mix(vec3(0.93, 0.80, 0.86), vec3(1.0), smoothstep(-0.5, 0.3, d));
    ${FRAY('barb')} if (diffuseColor.a < 0.08) discard; }`,
  // Paw pads: smooth and springy, with one soft highlight.
  pad: () => `
  { float h = dot(N, normalize(sun + E)); c *= mix(vec3(0.86, 0.78, 0.82), vec3(1.04), smoothstep(-0.4, 0.6, d)); c += (c * 0.25 + lamp * 0.04) * smoothstep(0.80, 0.97, h); }`,
  plain: (e, s) => s > 2 ? folds('0.68', '0.65', '0.70') : '',
};

// The drawn lines of Lumo, in the colours of what they go round: gills, and the rest of him.
const PLUM = '#7a4256', INK = Object.fromEntries(Object.entries({ feather: '#b4607e', velvet: '#b3707f', pad: '#b3707f' }).map(([k, to]) => { const a = new THREE.Color(to), b = new THREE.Color(PLUM); return [k, [a.r / b.r, a.g / b.g, a.b / b.b].map(v => v.toFixed(3)).join()]; }));

// How much each point of a jacket creases: at the elbows, under the arms and at the sides of the waist.
function creases(pos, at) {
  const out = new Float32Array(pos.count), p = new THREE.Vector3(), spots = [];
  for (const s of ['L', 'R']) { const e = at['lowerArm' + s], u = at['upperArm' + s]; if (e) spots.push([e, 0.075, 1]); if (u) spots.push([new THREE.Vector3(u.x * 0.92, u.y - 0.07, u.z), 0.055, 0.8], [new THREE.Vector3(u.x * 0.75, at.hips ? at.hips.y + 0.13 : u.y - 0.3, u.z + 0.03), 0.07, 0.6]); }
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); for (const [q, r, k] of spots) out[i] = Math.max(out[i], k * Math.exp(-p.distanceToSquared(q) / (r * r))); }
  return out;
}

const base = new URL('./', import.meta.url).href, STEP = { low: 0, medium: 1, high: 3 };

// Gives a figure its finish. fig: what a figure.js returns, who: its row in MADE. It starts at step 0; detail(level) follows the performance mode.
export function createFinish(fig, who) {
  let step = 0; const mine = [], centre = new THREE.Vector3(), own = MADE[who] ?? {}; if (fig.at?.head?.isVector3) centre.set(0, fig.at.head.y + 0.085, fig.at.head.z + 0.01);
  function put(mesh, made, edge = 0, bend = false) {
    if (!LOOK[made]) return; const m = mesh.material, g = mesh.geometry, first = m.onBeforeCompile, key = m.customProgramCacheKey(), hair = made === 'hair', feather = made === 'feather', one = { m, open: false, mesh, frays: made === 'feather' };
    const at = () => Math.min(step, one.open ? 3 : 2); mine.push(one);
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r); const k = at(); if (!k) return; const fold = bend && k > 2; if (hair) s.uniforms.centre = { value: centre }; if (k > 1) s.uniforms.grain = { value: paintGrain() };
      const share = 'varying vec3 vRest, vFlat;' + (k > 2 ? ' varying float vOpen;' : '') + (hair ? ' varying vec3 vBall; varying float vHigh;' : '') + (fold ? ' varying float vCrease;' : '') + (feather ? ' varying vec4 vPetal;' : '');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + share + (k > 2 ? ' attribute float open;' : '') + (hair ? ' uniform vec3 centre;' : '') + (fold ? ' attribute float crease;' : '') + (feather ? ' attribute vec3 breadth;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vFlat = normal;' + (k > 2 ? ' vOpen = open;' : '') + (fold ? ' vCrease = crease;' : '') + (feather ? ' vPetal = petal; transformed += breadth * 0.32;' : ''));
      if (hair) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvHigh = position.y - centre.y; vBall = inverseTransformDirection(normalMatrix * (skinMatrix * vec4(position - centre, 0.0)).xyz, viewMatrix);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + share + (k > 1 ? ' uniform sampler2D grain;' : '')).replace('#include <alphamap_fragment>', `${mesh.userData.look ? '' : 'if (gl_FrontFacing) '}{ ${HEAD}${LOOK[made](edge, k, true, fold)}\n diffuseColor.rgb = max(c, 0.0); }\n#include <alphamap_fragment>`);
    };
    m.customProgramCacheKey = () => step ? `${key} ${made} ${edge} ${at()} ${bend} ${!!mesh.userData.look}` : key;
    if (bend) g.setAttribute('crease', new THREE.BufferAttribute(creases(g.attributes.position, fig.at), 1));
  }
  // Lumo's drawn lines take the colour of what they go round, and follow the ragged edge of his gills.
  function ink(o, made) {
    const m = o.material, first = m.onBeforeCompile, key = m.customProgramCacheKey(), feather = made === 'feather'; mine.push({ m, mesh: o, open: false, frays: feather });
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r); if (!step) return; if (!feather) { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= vec3(${INK[made]});`); return; } if (step > 1) s.uniforms.grain = { value: paintGrain() };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vPetal; attribute vec3 breadth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPetal = petal; transformed += breadth * 0.34;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPetal; uniform sampler2D grain;').replace('#include <alphamap_fragment>', `{ float u = vPetal.x, v = abs(vPetal.y), barb = ${step > 1 ? `mix(0.5, ${BARB}, 0.7)` : "0.5"}; u *= 0.985; v = max(0.0, v - 0.05); ${FRAY('barb')} if (diffuseColor.a < 0.08) discard; diffuseColor.rgb *= vec3(${INK.feather}); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.95, 1.05, 1.45), smoothstep(0.45, 1.0, vPetal.w)); }\n#include <alphamap_fragment>`);
    };
    m.customProgramCacheKey = () => step ? `${key} ${made} ${step > 1}` : key;
  }
  for (const n in fig.lines) if (INK[own[n]]) ink(fig.lines[n], own[n]);
  fig.group.traverse(o => { const look = o.userData.look; if (o.isSkinnedMesh && look && !look.alpha) put(o, own[o.name], look.edge ?? 0, who === 'lotus' && o.name === 'jacket'); });
  // The folds arrive a little later, so nobody waits for them. A part whose points have changed since goes without.
  let asked = false, ready = null; const folds = () => { if (asked || who === 'lumo') return; asked = true; ready = read(who).then(all => { for (const one of mine) { const { geometry: g, name } = one.mesh, open = one.mesh.userData.look && all[`${name} ${g.attributes.position.count}`]; if (!open) continue; g.setAttribute('open', new THREE.BufferAttribute(open, 1, true)); one.open = true; if (step > 2) one.m.needsUpdate = true; } }); };
  function set(to) { if (to === step) return; step = to; if (step > 2) folds(); for (const { m, frays } of mine) { if (frays) fray(m, step > 0); m.needsUpdate = true; } }
  return { get step() { return step; }, get ready() { return ready; }, set, detail: level => set(STEP[level] ?? 3),
    // Clothes from the closet. part: the piece as the outfit describes it, id: the outfit.
    add(mesh, part, id) { put(mesh, part.made ?? (part.skin ? 'skin' : part.look ? part.look.alpha ? null : MADE[FROM[id]]?.[part.name] : CLOTH[id]), part.look ? part.look.edge ?? 0 : part.edge ?? -0.12); },
    // Lets go of a piece that is thrown away.
    drop(mesh) { const i = mine.findIndex(one => one.mesh === mesh); if (i >= 0) mine.splice(i, 1); } };
}
const baked = new Map();
function read(who) {
  if (!baked.has(who)) baked.set(who, readModel(`${base}${who}.json`).catch(() => ({ parts: [] })).then(d => Object.fromEntries(d.parts.filter(p => p.open).map(p => { const open = bytes(p.open); return [`${p.name} ${open.length}`, open]; }))).catch(() => ({})));
  return baked.get(who);
}
