// A richer surface for a finished figure: hair with a ring of light and strands, skin that warms where shade begins, cloth with a weave.
// It adds to the materials figure.js made, so the figures and their pictures stay as they are.
// Steps: 0 as it was, 1 light only, 2 light and grain, 3 also the baked folds (finish/<who>.json).
import * as THREE from 'three';

// What each part is made of, by the name of the part.
const MADE = { face: 'face', ear: 'face', neck: 'skin', skin: 'skin', body: 'skin', hair: 'hair', inner: 'hair', jacket: 'wool', skirt: 'wool', shirt: 'cotton', bow: 'satin', sock: 'knit', shoe: 'leather', lining: 'plain' };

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
const HEAD = `vec3 E = normalize(vE); float d = dot(N, sun), away = 1.0 - abs(dot(N, E)); vec3 lamp = diffuse, c = diffuseColor.rgb;`;
const cloth = (edge, half, fuzz, rim) => `
  c *= mix(vec3(${half}), vec3(1.0), smoothstep(${f(edge + 0.24)}, ${f(edge + 0.42)}, d));
  c *= mix(vec3(0.90, 0.90, 0.97), vec3(1.03), smoothstep(-0.5, 0.6, N.y));
  c += (c + 0.02 * lamp) * ${fuzz} * away * away;
  c += lamp * vec3(${rim}) * smoothstep(0.66, 0.78, away) * smoothstep(0.0, 0.5, d + 0.3 * N.y);`;
const weave = (channel, metres, much) => `\n{ vec3 q = abs(vFlat); vec2 w = q.x > max(q.y, q.z) ? vRest.zy : q.y > q.z ? vRest.xz : vRest.xy; vec4 g = texture2D(grain, w / ${f(metres)}); c *= 1.0 + ${f(much)} * (g.${channel} - 0.5); }`;
const folds = (r, g, b, lo = 0.25, hi = 0.8) => `\n  c *= mix(vec3(${r}, ${g}, ${b}), vec3(1.0), smoothstep(${f(lo)}, ${f(hi)}, vOpen));`;
// Creases where a sleeve bends and a jacket is pulled in: long soft shapes with a drawn edge.
const CREASE = `
  { vec2 w = vec2(vRest.y + 0.45 * abs(vRest.x) + 0.25 * vRest.z, vRest.z - vRest.x * 0.8); float g = texture2D(grain, vec2(w.x / 0.70, w.y / 0.50), 2.5).r, k = 0.30 + 0.22 * vCrease;
    c *= mix(vec3(1.0), vec3(0.80, 0.79, 0.87), smoothstep(0.02, 0.10, vCrease) * (1.0 - smoothstep(k - 0.05, k + 0.03, g))); c *= 1.0 + 0.16 * vCrease * smoothstep(0.60, 0.70, g); }`;
const LOOK = {
  face: (e, s) => (s > 2 ? folds('0.80', '0.60', '0.60', 0.10, 0.95) : ''),
  skin: (e, s) => `
  c *= mix(vec3(0.955, 0.83, 0.805), vec3(1.0), smoothstep(${f(e)}, ${f(e + 1.0)}, d));
  { float b = (d - ${f(e + 0.04)}) / 0.13; c *= mix(vec3(1.0), vec3(1.0, 0.84, 0.80), 0.55 * exp(-b * b)); }
  c += lamp * vec3(0.10, 0.075, 0.07) * smoothstep(0.62, 0.80, away) * smoothstep(0.1, 0.6, d);` + (s > 2 ? folds('0.86', '0.66', '0.65', 0.25, 0.85) : ''),
  hair: (e, s) => `
  float strand = 0.5;` + (s > 1 ? `
  { float r2 = max(dot(vRest.xz, vRest.xz), 1e-4); vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec2 k = vec2(0.6366, 0.9);
    vec2 gx = vec2((vRest.z * rx.x - vRest.x * rx.z) / r2, rx.y) * k, gy = vec2((vRest.z * ry.x - vRest.x * ry.z) / r2, ry.y) * k;
    strand = textureGrad(grain, vec2(atan(vRest.x, vRest.z), vRest.y) * k, gx, gy).r; c *= 0.80 + 0.40 * strand; }` : '') + `
  { vec3 B = normalize(mix(normalize(vBall), N, 0.22)), T = normalize(B * B.y - vec3(0.0, 1.0, 0.0) + 1e-4), H = normalize(E + sun * 0.12 + vec3(0.0, 0.32, 0.0)); float th = dot(T, H) - 0.20 + (strand - 0.5) * ${s > 1 ? '0.62' : '0.0'};
    float ring = (1.0 - smoothstep(0.055, ${s > 1 ? '0.10' : '0.16'}, abs(th))) * smoothstep(0.30, 0.75, dot(B, E)) * smoothstep(-0.01, 0.05, vHigh);
    c += (c * 1.1 + lamp * vec3(0.030, 0.036, 0.060)) * ring * ${s > 1 ? '1.0' : '0.6'}; }
  c *= mix(vec3(0.84, 0.84, 0.92), vec3(1.0), smoothstep(-0.55, 0.45, d));
  c += lamp * vec3(0.045, 0.055, 0.095) * smoothstep(0.62, 0.80, away) * smoothstep(-0.1, 0.5, d + 0.4 * N.y);` + (s > 2 ? folds('0.55', '0.55', '0.64', 0.15, 0.8) : ''),
  wool: (e, s) => cloth(e, '0.86, 0.86, 0.91', '0.55', '0.050, 0.055, 0.085') + (s > 1 ? weave('g', 0.13, 0.27) : '') + (s > 2 ? folds('0.52', '0.50', '0.62', 0.2, 0.9) + CREASE : ''),
  cotton: (e, s) => cloth(e, '0.88, 0.88, 0.92', '0.30', '0.04, 0.04, 0.05') + (s > 1 ? weave('g', 0.07, 0.16) : '') + (s > 2 ? folds('0.50', '0.50', '0.60', 0.2, 0.9) : ''),
  knit: (e, s) => cloth(e, '0.86, 0.86, 0.90', '0.80', '0.05, 0.05, 0.06') + (s > 1 ? weave('b', 0.075, 0.30) : '') + (s > 2 ? folds('0.66', '0.66', '0.70') : ''),
  satin: (e, s) => cloth(e, '0.80, 0.82, 0.92', '0.25', '0.06, 0.08, 0.13') + `
  { float h = dot(N, normalize(sun + E)); c += (c * 0.8 + lamp * 0.02) * smoothstep(0.93, 0.97, h) * 0.55; }` + (s > 2 ? folds('0.55', '0.58', '0.74') : ''),
  leather: (e, s) => cloth(e, '0.84, 0.80, 0.80', '0.2', '0.07, 0.055, 0.05') + (s > 1 ? weave('a', 0.05, 0.22) : '') + `
  { float h = dot(N, normalize(sun + E)); c += (c * 0.9 + lamp * 0.03) * (0.30 * smoothstep(0.80, 0.90, h) + 0.75 * smoothstep(0.972, 0.982, h)); }` + (s > 2 ? folds('0.60', '0.54', '0.54') : ''),
  plain: (e, s) => s > 2 ? folds('0.60', '0.58', '0.68') : '',
};

// How much each point of a jacket creases: at the elbows, under the arms and at the sides of the waist.
function creases(pos, at, name) {
  const out = new Float32Array(pos.count); if (name !== 'jacket') return out; const p = new THREE.Vector3(), spots = [];
  for (const s of ['L', 'R']) { const e = at['lowerArm' + s], u = at['upperArm' + s]; if (e) spots.push([e, 0.075, 1]); if (u) spots.push([new THREE.Vector3(u.x * 0.92, u.y - 0.07, u.z), 0.055, 0.8], [new THREE.Vector3(u.x * 0.75, at.hips ? at.hips.y + 0.13 : u.y - 0.3, u.z + 0.03), 0.07, 0.6]); }
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); for (const [q, r, k] of spots) out[i] = Math.max(out[i], k * Math.exp(-p.distanceToSquared(q) / (r * r))); }
  return out;
}

// Gives a figure its finish. files: the baked folds, { part: bytes in the order of its points }.
export function createFinish(fig, bake = null) {
  let step = 0; const mine = [], centre = new THREE.Vector3();
  fig.group.traverse(o => {
    const look = o.userData.look, made = o.isSkinnedMesh && look && MADE[o.name]; if (!made) return;
    const m = o.material, first = m.onBeforeCompile, key = m.customProgramCacheKey(), n = o.geometry.attributes.position.count, open = bake?.[o.name];
    if (open?.length === n) o.geometry.setAttribute('open', new THREE.BufferAttribute(open, 1, true));
    if (made === 'hair') { const head = fig.at.head; centre.set(0, head.y + 0.085, head.z + 0.01); }
    if (made === 'wool' && open?.length === n) o.geometry.setAttribute('crease', new THREE.BufferAttribute(creases(o.geometry.attributes.position, fig.at, o.name), 1));
    const top = open?.length === n ? 3 : 2; mine.push(m);
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r); if (!step) return; const at = Math.min(step, top), hair = made === 'hair', bend = at > 2 && made === 'wool'; if (hair) s.uniforms.centre = { value: centre }; if (at > 1) s.uniforms.grain = { value: paintGrain() };
      const share = 'varying vec3 vRest, vFlat;' + (at > 2 ? ' varying float vOpen;' : '') + (hair ? ' varying vec3 vBall; varying float vHigh;' : '') + (bend ? ' varying float vCrease;' : '');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + share + (at > 2 ? ' attribute float open;' : '') + (hair ? ' uniform vec3 centre;' : '') + (bend ? ' attribute float crease;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vFlat = normal;' + (at > 2 ? ' vOpen = open;' : '') + (bend ? ' vCrease = crease;' : ''));
      if (hair) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvHigh = position.y - centre.y; vBall = inverseTransformDirection(normalMatrix * (skinMatrix * vec4(position - centre, 0.0)).xyz, viewMatrix);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + share + (at > 1 ? ' uniform sampler2D grain;' : '')).replace('#include <alphamap_fragment>', `{ ${HEAD}${LOOK[made](look.edge ?? 0, at)}\n diffuseColor.rgb = max(c, 0.0); }\n#include <alphamap_fragment>`);
    };
    m.customProgramCacheKey = () => step ? `${key} ${made} ${Math.min(step, top)}` : key;
  });
  return { get step() { return step; }, set(to) { if (to === step) return; step = to; for (const m of mine) m.needsUpdate = true; } };
}
// The baked folds of a figure. Without them it only stops at step 2.
export async function loadFolds(url) {
  try { const res = await fetch(url); if (!res.ok) return null; return Object.fromEntries((await res.json()).parts.map(p => [p.name, Uint8Array.from(atob(p.open), c => c.charCodeAt(0))])); } catch { return null; }
}
