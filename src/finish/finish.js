// 頭髮的光澤、皮膚和布料的質感。
// A richer surface for a finished figure: hair with a ring of light and strands, skin that warms where shade begins, cloth with a weave.
// It adds to the materials figure.js made, so the figures and their pictures stay as they are.
// Steps: 0 as it was, 1 light only, 2 light and grain, 3 also the baked folds (finish/<who>.json, made by tools/folds.sh).
import { readModel } from '../model.js';
import * as THREE from 'three';
import { fray } from '../fray.js';
import { bytes } from '../bytes.js';
import { numbers } from '../own.js';
import { OWN } from '../people/tone.js';
import { EVERYBODY } from '../people/all.js';
import { TUFT } from '../lumo/fur.js';
import { createSoaked, soak, SHARE, CLUMPS, HEAP } from './soaked.js';

// What each part is made of, by the name of the part on its own figure. A part that is not listed stays as it was.
const MADE = Object.fromEntries(EVERYBODY.map(p => [p.id, p.measures.finish]));
// The outfits of the closet: whose parts they are made of, or their cloth when they were cut in code.
const FROM = { jacket: 'wander', hoodie: 'daisy', uniform: 'lotus', gown: 'lotus', dress: 'metachan' }, CLOTH = { knit: 'plain', coat: 'wool', yukata: 'cotton', pyjamas: 'silk', reading: 'cotton', apron: 'cotton' };

// One small repeating picture for everyone, painted when first needed: red strands, green twill, blue knit, alpha leather and mottling.
let grain = null; const GRAINS = { get value() { return paintGrain(); } };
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

// How a part takes the light, on top of its flat tones (src/people/tone.js: N, sun, own). Cloth of every kind is one program, skin and faces are another, hair a third: wool and silk differ in numbers alone (MADE, src/own.js).
// `d` is how far the surface faces the light, `away` 0 facing you to 1 at the edge, `lamp` the light of the room, `c` the colour so far.
const HEAD = `float pale = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); vec3 E = normalize(vE); float d = dot(N, sun), away = 1.0 - abs(dot(N, E)); vec3 lamp = diffuse, c = diffuseColor.rgb;`;
const TOLD = numbers('made', { half: 3, fuzz: 1, edge: 3, cloth: 1, weave: 3, wide: 1, tint: 1, glow: 1, dark: 1, pale: 1, from: 1, to: 1, spot: 1, metal: 1, fold: 3, low: 1, high: 1, crease: 1, drinks: 1, skin: 1, ring: 1, strands: 1 }), I = TOLD.is, EDGE = OWN.is.edge;
// 可以改：half 是背光那一半的顏色，fuzz 是絨毛從側面看多亮，edge 是邊緣那道光，weave 是織紋（哪一種、幾公尺一格、多明顯），gleam 是亮光（本身的顏色、燈的顏色、深色布多亮、淺色布多亮、從哪裏到哪裏），spot 是中間再亮一點，folds 是皺摺裏的顏色和從哪裏到哪裏。dry 是不吸水。
const CLOTHS = {
  wool: { half: [0.86, 0.86, 0.91], fuzz: 0.55, edge: [0.050, 0.055, 0.085], weave: ['twill', 0.13, 0.27], folds: [[0.52, 0.50, 0.62], 0.2, 0.9] },
  cotton: { half: [0.93, 0.92, 0.94], fuzz: 0.22, edge: [0.04, 0.04, 0.045], weave: ['twill', 0.07, 0.16], folds: [[0.66, 0.64, 0.67], 0.1, 0.85] },
  knit: { half: [0.86, 0.86, 0.90], fuzz: 0.80, edge: [0.05, 0.05, 0.06], weave: ['knit', 0.075, 0.30], folds: [[0.66, 0.66, 0.70], 0.25, 0.8] },
  satin: { half: [0.80, 0.82, 0.92], fuzz: 0.25, edge: [0.06, 0.08, 0.13], gleam: [0.8, 0.02, 0.55, 0.55, 0.93, 0.97], folds: [[0.55, 0.58, 0.74], 0.25, 0.8] },
  leather: { half: [0.84, 0.80, 0.80], fuzz: 0.2, edge: [0.07, 0.055, 0.05], weave: ['leather', 0.05, 0.22], gleam: [0.9, 0.03, 0.30, 0.30, 0.80, 0.90], spot: 0.75, folds: [[0.60, 0.54, 0.54], 0.25, 0.8] },
  canvas: { half: [0.90, 0.89, 0.91], fuzz: 0.30, edge: [0.040, 0.036, 0.034], weave: ['twill', 0.10, 0.20], folds: [[0.72, 0.70, 0.71], 0.1, 0.8] },
  silk: { half: [0.93, 0.93, 0.97], fuzz: 0.16, edge: [0.03, 0.03, 0.04], gleam: [1, 0, 0.30, 0.03, 0.70, 0.98], folds: [[0.72, 0.72, 0.80], 0.1, 0.8] },
  metal: { metal: 1, gleam: [0.5, 0.10, 1, 1, 0.90, 0.95], folds: [[0.62, 0.52, 0.44], 0.25, 0.8], dry: true },
  plain: { folds: [[0.68, 0.65, 0.70], 0.25, 0.8] },
  bare: { dry: true },      // a part that nothing is said about stays as it was
};
const SKINS = { skin: { skin: 1, folds: [[0.86, 0.66, 0.65], 0.25, 0.85] }, face: { folds: [[0.80, 0.60, 0.60], 0.10, 0.95] } }, HAIRS = { hair: { ring: 1, folds: [[0.66, 0.65, 0.71], 0.05, 0.75] }, locks: { folds: [[0.66, 0.65, 0.71], 0.05, 0.75] } };
const GRAIN = { twill: [1, 0, 0], knit: [0, 1, 0], leather: [0, 0, 1] };      // green, blue and alpha of the picture above
const FOLDS = `
  if (${I.high} > 0.0) c *= mix(mix(${I.fold}, vec3(1.0), 0.65 * pale), vec3(1.0), smoothstep(${I.low}, ${I.high}, vOpen));`;
const TEXT = {
  cloth: `
  if (${I.cloth} > 0.5) {
    c *= mix(${I.half}, vec3(1.0), smoothstep(${EDGE} + 0.24, ${EDGE} + 0.42, d));
    c *= mix(mix(vec3(0.90, 0.90, 0.95), vec3(0.965, 0.955, 0.965), pale), vec3(1.02), smoothstep(-0.5, 0.6, N.y));
    c += (c + 0.02 * lamp) * ${I.fuzz} * away * away;
    c += lamp * ${I.edge} * smoothstep(0.66, 0.78, away) * smoothstep(0.0, 0.5, d + 0.3 * N.y); }
  if (${I.wide} > 0.0) { vec3 q = abs(vFlat); vec2 w = q.x > max(q.y, q.z) ? vRest.zy : q.y > q.z ? vRest.xz : vRest.xy; c *= 1.0 + dot(texture2D(grain, w / ${I.wide}).gba - 0.5, ${I.weave}); }
  if (${I.metal} > 0.5) c *= mix(vec3(0.72, 0.62, 0.52), vec3(1.06), smoothstep(0.25, 0.60, N.y * 0.5 + 0.5));
  if (${I.to} > 0.0) { float h = dot(N, normalize(sun + E)); c += (c * ${I.tint} + lamp * ${I.glow}) * (mix(${I.dark}, ${I.pale}, sqrt(pale)) * smoothstep(${I.from}, ${I.to}, h) + ${I.spot} * smoothstep(0.972, 0.982, h)); }${FOLDS}
  // Creases where a sleeve bends and a jacket is pulled in: long soft shapes with a drawn edge.
  if (${I.crease} > 0.5) { vec2 w = vec2(vRest.y + 0.45 * abs(vRest.x) + 0.25 * vRest.z, vRest.z - vRest.x * 0.8); float g = texture2D(grain, vec2(w.x / 0.70, w.y / 0.50), 2.5).r, k = 0.30 + 0.22 * vCrease;
    c *= mix(vec3(1.0), vec3(0.80, 0.79, 0.87), smoothstep(0.02, 0.10, vCrease) * (1.0 - smoothstep(k - 0.05, k + 0.03, g))); c *= 1.0 + 0.16 * vCrease * smoothstep(0.60, 0.70, g); }`,
  skin: `
  if (${I.skin} > 0.5) {
    c *= mix(vec3(0.955, 0.83, 0.805), vec3(1.0), smoothstep(${EDGE}, ${EDGE} + 1.0, d));
    float b = (d - ${EDGE} - 0.04) / 0.13; c *= mix(vec3(1.0), vec3(1.0, 0.84, 0.80), 0.55 * exp(-b * b));
    c += c * vec3(0.13, 0.10, 0.09) * smoothstep(0.62, 0.80, away) * smoothstep(0.1, 0.6, d); }${FOLDS}`,
  // strands: 1 with the grain, 0 on the level that has only the light.
  hair: `
  float strand = 0.5; if (${I.strands} > 0.5) { float r2 = max(dot(vRest.xz, vRest.xz), 1e-4); vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec2 k = vec2(0.6366, 0.9);
    vec2 gx = vec2((vRest.z * rx.x - vRest.x * rx.z) / r2, rx.y) * k, gy = vec2((vRest.z * ry.x - vRest.x * ry.z) / r2, ry.y) * k;
    strand = textureGrad(grain, vec2(atan(vRest.x, vRest.z), vRest.y) * k, gx, gy).r; c *= 1.0 + mix(0.40, 0.12, pale) * (strand - 0.5); }
  if (${I.ring} > 0.5) { vec3 B = normalize(mix(normalize(vBall), N, 0.22)), T = normalize(B * B.y - vec3(0.0, 1.0, 0.0) + 1e-4), H = normalize(E + sun * 0.12 + vec3(0.0, 0.32, 0.0)); float th = dot(T, H) - 0.20 + (strand - 0.5) * 0.62;
    float ring = (1.0 - smoothstep(0.055, mix(0.16, 0.10, ${I.strands}), abs(th))) * smoothstep(0.30, 0.75, dot(B, E)) * smoothstep(-0.01, 0.05, vHigh);
    c += (c * mix(1.5, 0.16, sqrt(pale)) + lamp * vec3(0.026, 0.028, 0.038) * (1.0 - pale)) * ring * mix(0.6, 1.0, ${I.strands}); }
  c *= mix(vec3(0.84, 0.84, 0.92), vec3(1.0), smoothstep(-0.55, 0.45, d));
  c += (c * 0.5 + lamp * vec3(0.022, 0.026, 0.042) * (1.0 - pale)) * smoothstep(0.62, 0.80, away) * smoothstep(-0.1, 0.5, d + 0.4 * N.y);${FOLDS}`,
};
// The numbers of one part at a step. open: its folds are there. bend: it creases by itself.
const kindOf = made => SKINS[made] ? 'skin' : HAIRS[made] ? 'hair' : 'cloth', madeOf = made => SKINS[made] ?? HAIRS[made] ?? CLOTHS[made] ?? CLOTHS.bare;
export function told(made, step, open, bend) {
  const { half, fuzz = 0, edge = [0, 0, 0], weave, gleam = [0, 0, 0, 0, 0, 0], spot = 0, metal = 0, folds, dry, skin = 0, ring = 0 } = madeOf(made), w = step > 1 && weave, f = step > 2 && open && folds, [tint, glow, dark, pale, from, to] = gleam;
  return { half: half ?? [1, 1, 1], fuzz, edge, cloth: half ? 1 : 0, weave: w ? GRAIN[w[0]].map(v => v * w[2]) : [0, 0, 0], wide: w ? w[1] : 0, tint, glow, dark, pale, from, to, spot, metal,
    fold: f ? f[0] : [1, 1, 1], low: f ? f[1] : 0, high: f ? f[2] : 0, crease: f && bend ? 1 : 0, drinks: dry ? 0 : 1, skin, ring, strands: step > 1 ? 1 : 0 };
}

// How far inside the ragged end of a gill's petal a point is, above 0 inside. u: along the petal, v: across it.
const FRAY = (u, v) => `(barb * 1.35 + 0.18 + thin - smoothstep(mix(0.44, 0.10, end), mix(0.97, 0.72, end), ${v}) - 2.0 * smoothstep(mix(0.84, 0.50, end), mix(0.95, 0.70, end), ${v}) - 2.0 * smoothstep(0.955, 0.98, ${u}))`;
// Lumo is the only one of his kind: each part of him is a program of its own. s: the step.
const FUR = {
  // Lumo's short fur: matte, darker between the hairs, lit up softly round the edge, with strokes where a hand went against the nap.
  velvet: s => `
  c *= mix(vec3(0.88, 0.70, 0.78), vec3(1.0), smoothstep(-0.75, 0.45, d));` + (s > 1 ? `
  { vec3 q = abs(vFlat); float along = vRest.z - 0.5 * vRest.y, side = q.y > q.x ? vRest.x : vRest.y + 0.5 * vRest.z; vec4 g = texture2D(grain, vec2(side / 0.17, along / 0.085)), h = texture2D(grain, vec2(side, along) / 0.33);
    c *= 1.0 + 0.07 * (g.r - 0.5); c *= mix(vec3(0.985, 0.955, 0.965), vec3(1.01), smoothstep(0.25, 0.75, h.a)); }` : '') + (s > 1 ? `
  { ${TUFT('vRest')} c *= mix(1.0, 0.98 + 0.06 * smoothstep(0.35, 0.95, hair), 1.0 - smoothstep(0.6, 1.3, max(fwidth(q.x), max(fwidth(q.y), fwidth(q.z))))); }` : '') + `
  c += (c * 0.16 + lamp * vec3(0.03, 0.02, 0.025)) * away * away * smoothstep(-0.5, 0.5, d + 0.4 * N.y);`,
  // Lumo's gills: a pale quill, fine barbs, and an edge that frays. vPetal: along the petal, across it, which one, and how far out on the gill.
  feather: s => `
  { float u = vPetal.x, v = abs(vPetal.y), barb = 0.5; c *= mix(vec3(0.80, 0.62, 0.74), vec3(1.0), smoothstep(0.0, 0.55, u));
    c = mix(c, c * vec3(1.03, 1.16, 1.36), 0.8 * smoothstep(0.45, 1.0, vPetal.w)); c *= mix(vec3(1.0), vec3(0.88, 0.70, 0.76), smoothstep(0.55, 1.0, v) * 0.65);` + (s > 1 ? `
    barb = texture2D(grain, vec2(u * 2.6 - v * 0.75 + vPetal.z * 0.137, v * 0.16 + vPetal.z * 0.31)).r; c *= 1.0 + 0.26 * (barb - 0.5);` : '') + `
    c = mix(c, c * vec3(1.05, 1.20, 1.18), 0.55 * (1.0 - smoothstep(0.0, 0.10, v))); c *= mix(vec3(0.93, 0.80, 0.86), vec3(1.0), smoothstep(-0.5, 0.3, d));
    float end = smoothstep(0.55, 0.97, u), thin = 2.5 * smoothstep(0.12, 0.35, fwidth(v)); diffuseColor.a = smoothstep(-0.06, 0.16, ${FRAY('u', 'v')}); if (diffuseColor.a < 0.08) discard;
    c = mix(lamp * mix(vec3(0.45, 0.115, 0.205), vec3(0.43, 0.13, 0.33), smoothstep(0.45, 1.0, vPetal.w)), c, smoothstep(-0.10, 0.12, ${FRAY('(u + 0.018)', '(v + 0.075)')})); }`,
  // Paw pads: smooth and springy, with one soft highlight.
  pad: () => `
  { float h = dot(N, normalize(sun + E)); c *= mix(vec3(0.86, 0.78, 0.82), vec3(1.04), smoothstep(-0.4, 0.6, d)); c += (c * 0.25 + lamp * 0.04) * smoothstep(0.80, 0.97, h); }`,
};

// How much lighter than their own plum the drawn lines of Lumo get, so that they stay soft. (His gills draw theirs themselves, in `feather`.)
const INK = { velvet: '2.31, 3.17, 2.27', pad: '2.31, 3.17, 2.27' };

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
  let step = 0; const mine = [], centre = new THREE.Vector3(), own = MADE[who] ?? {}, bends = EVERYBODY.find(p => p.id === who)?.measures.bends; if (fig.at?.head?.isVector3) centre.set(0, fig.at.head.y + 0.085, fig.at.head.z + 0.01);
  const soaked = createSoaked(...fig.crown ?? (fig.at?.head?.isVector3 ? [fig.at.head.y + 0.2, fig.at.head.z + 0.03] : [1, 0])), lit = fig.setLight; if (lit) fig.setLight = c => { soaked.lampOn.value.copy(c); lit(c); };
  const middle = { value: centre }, take = ({ m, frays, tell }, to) => { step = to; if (frays) fray(m, to > 0); tell?.(); m.needsUpdate = true; };
  // Each part can ask for its program at another level while it goes on being drawn with its own: src/ready.js, prepare(). ask(): three.js asks for it.
  const early = one => { mine.push(one); one.m.userData.early = { ready: level => STEP[level] > 2 ? folds() : null, take(level, ask) { const was = step; take(one, STEP[level] ?? 3); try { ask(); } finally { take(one, was); } } }; };
  // Every step hands over the same, also what it doesn't use itself: three.js keeps what it got last, and draws with that when it goes back to a program it already has.
  function put(mesh, made, bend = false) {
    const m = mesh.material, g = mesh.geometry, first = m.onBeforeCompile, key = m.customProgramCacheKey(), kind = kindOf(made), hair = kind === 'hair', cloth = kind === 'cloth', numbers = TOLD.of({}), one = { m, mesh, open: false, tell: () => TOLD.set(numbers, told(made, step, one.open, bend)) }; early(one); one.tell();
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r); Object.assign(s.uniforms, soaked, { made: numbers, grain: GRAINS }); if (hair) s.uniforms.centre = middle; if (!step) return;
      const share = `varying vec3 vRest${cloth ? ', vFlat' : ''}; varying float vOpen${cloth ? ', vCrease' : ''};` + (hair ? ' varying vec3 vBall; varying float vHigh;' : '');
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${share} attribute float open${cloth ? ', crease' : ''};` + (hair ? ' uniform vec3 centre;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vOpen = open;' + (cloth ? ' vFlat = normal; vCrease = crease;' : ''));
      if (hair) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvHigh = position.y - centre.y; vBall = inverseTransformDirection(normalMatrix * (skinMatrix * vec4(position - centre, 0.0)).xyz, viewMatrix);');
      // The questions about the numbers stand on their own, never within one about the point itself: a picture that is looked up in there is looked up for every point.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${share} uniform sampler2D grain; ${TOLD.head} ${SHARE}`).replace('#include <alphamap_fragment>', `{ ${HEAD}${TEXT[kind]}${soak(kind, I.drinks)}\n if (!inside) diffuseColor.rgb = max(c, 0.0); }\n#include <alphamap_fragment>`);
    };
    m.customProgramCacheKey = () => step ? `${key} ${kind}` : key;
    if (bend) g.setAttribute('crease', new THREE.BufferAttribute(creases(g.attributes.position, fig.at), 1));
  }
  // The same for Lumo.
  function brush(mesh, made) {
    const m = mesh.material, first = m.onBeforeCompile, key = m.customProgramCacheKey(), velvet = made === 'velvet', feather = made === 'feather', at = () => Math.min(step, 2); early({ m, mesh, frays: feather });
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r); Object.assign(s.uniforms, soaked, { grain: GRAINS }); if (!step) return; const share = 'varying vec3 vRest, vFlat;' + (feather ? ' varying vec4 vPetal;' : '') + (velvet ? ' varying vec3 vHairs;' : '');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + share + (feather ? ' attribute vec3 breadth;' : '') + (velvet ? ' uniform vec4 soaked; uniform vec2 crown; attribute vec3 hairs;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vFlat = normal;' + (feather ? ' vPetal = petal; transformed += breadth * 0.32;' : '') + (velvet ? ' vHairs = hairs;\n' + HEAP : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${share} uniform sampler2D grain; ${SHARE}${velvet ? CLUMPS : ''}`).replace('#include <alphamap_fragment>', `{ ${HEAD}${FUR[made](at())}${soak(made)}\n diffuseColor.rgb = max(c, 0.0); }\n#include <alphamap_fragment>`);
    };
    m.customProgramCacheKey = () => step ? `${key} ${made} ${at()}` : key;
  }
  const give = (mesh, made, bend) => { if (FUR[made]) brush(mesh, made); else if (mesh.material.userData.own) put(mesh, made, bend); };
  function ink(o, made) {
    const m = o.material, first = m.onBeforeCompile, key = m.customProgramCacheKey(); early({ m, mesh: o, open: false });
    m.onBeforeCompile = (s, r) => { first.call(m, s, r); if (step) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= vec3(${INK[made]});`); };
    m.customProgramCacheKey = () => step ? `${key} ${made}` : key;
  }
  for (const n in fig.lines) if (INK[own[n]]) ink(fig.lines[n], own[n]);
  fig.group.traverse(o => { const look = o.userData.look; if (o.isSkinnedMesh && look && !look.alpha) give(o, look.made ?? own[o.name], o.name === bends); });
  // The folds arrive a little later, so nobody waits for them. A part whose points have changed since goes without.
  let ready = null; const folds = () => { if (who !== 'lumo') ready ??= Promise.all([who, ...fig.folds ?? []].map(read)).then(list => Object.assign({}, ...list)).then(all => { for (const one of mine) { const { geometry: g, name } = one.mesh, open = one.mesh.userData.look && all[`${name} ${g.attributes.position.count}`]; if (!open) continue; g.setAttribute('open', new THREE.BufferAttribute(open, 1, true)); one.open = true; one.tell?.(); } }); return ready; };
  function set(to) { if (to === step) return; step = to; if (step > 2) folds(); for (const one of mine) take(one, to); }
  return { soaked: soaked.soaked, wets: soaked, get step() { return step; }, get ready() { return ready; }, set, detail: level => set(STEP[level] ?? 3),
    // Clothes from the closet. part: the piece as the outfit describes it, id: the outfit.
    add(mesh, part, id) { if (!part.look?.alpha) give(mesh, part.made ?? (part.skin ? 'skin' : part.look ? MADE[FROM[id]]?.[part.name] : CLOTH[id])); },
    // Lets go of a piece that is thrown away.
    drop(mesh) { const i = mine.findIndex(one => one.mesh === mesh); if (i >= 0) mine.splice(i, 1); } };
}
const baked = new Map();
function read(who) {
  if (!baked.has(who)) baked.set(who, readModel(`${base}${who}.json`).catch(() => ({ parts: [] })).then(d => Object.fromEntries(d.parts.filter(p => p.open).map(p => { const open = bytes(p.open); return [`${p.name} ${open.length}`, open]; }))).catch(() => ({})));
  return baked.get(who);
}
