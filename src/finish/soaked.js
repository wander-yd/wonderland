// 濕了和積了雪的樣子：布和頭髮變深、發亮，朝上的地方變白。
// What wet and snowed on people look like. finish.js lays this over every part; how wet somebody is comes from src/people/soak.js.
// It sits behind one question, so that whoever is dry pays next to nothing for it.
import * as THREE from 'three';
import { TUFT, FUR } from '../lumo/fur.js';

// 可以改：DARK 是濕布剩下多少亮度（深色布、淺色布），HAIR 是濕頭髮剩下多少亮度，GLOSS 是濕了多亮，GAP 是 Lumo 毛束之間再深多少，SNOW 是雪的顏色（暗的一面、亮的一面），LIP 是 Lumo 身上雪邊的顏色。
const DARK = [0.46, 0.87], HAIR = [0.66, 0.93], GLOSS = 1, GAP = [0.80, 0.68, 0.74], SNOW = [[0.74, 0.82, 0.95], [1.0, 1.0, 1.02]], LIP = [0.60, 0.62, 0.86];

// soaked: how wet up to `line`, line: a height on the standing body in metres, top: how damp from above, by melted snow, snow: how much lies on them, all but the line 0 to 1.
// They begin dry: the fourth number of a new Vector4 is 1, which is thick snow on whoever has no soak.js to take it away.
// crown: the top of the head at rest, and how far forward the head is. lampOn: the light they stand in.
export const createSoaked = (high, ahead) => ({ soaked: { value: new THREE.Vector4(0, 0, 0, 0) }, crown: { value: new THREE.Vector2(high, ahead) }, lampOn: { value: new THREE.Color(1, 1, 1) } });
// Snow on fur has a thickness: where it lies, the skin and the drawn line round him stand this much further out, in metres.
// 可以改：THICK 是 Lumo 身上的雪多厚（公尺）。
const THICK = 0.0045;
export const HEAP = `transformed += normal * ${THICK.toFixed(4)} * soaked.w * smoothstep(0.30, 0.75, normal.y) * smoothstep(0.072, 0.110, length(position - vec3(0.0, crown.x - 0.095, crown.y + 0.10)));`;
export const SHARE = 'uniform vec4 soaked; uniform vec2 crown; uniform vec3 lampOn;';
// How many tufts go round him.
const ROUND = 22;
// Wet fur, round him and along the hair (vHairs, from src/lumo/hairs.js): staggered rows of pointed tufts of all sizes. The tips point the way the hair runs, to the tail and down the legs: p.y grows that way, and a tip is drawn at its lowest y, so it is turned round here. Gives how far a point lies in the soft shade under the tip of a tuft.
export const CLUMPS = `
float clumps(vec2 p) {
  p /= vec2(0.017, -0.030); p.x += 0.15 * sin(p.y * 1.7); float row = floor(p.y); p.x += 0.5 * mod(row, 2.0) + 0.21 * sin(row * 2.4); vec2 cell = vec2(mod(floor(p.x), ${ROUND}.0), row); p = fract(p);
  float a = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), b = fract(a * 57.31), x = abs(p.x - 0.5 - 0.2 * (b - 0.5)), under = 0.42 + 0.22 * b + (0.7 + 0.5 * a) * x - p.y, soft = 0.03 + min(fwidth(p.y), 0.3);
  return (0.35 + 0.65 * a) * smoothstep(-soft, soft, under) * (1.0 - smoothstep(0.0, 0.42, under)) * (1.0 - smoothstep(0.22, 0.44, x));
}`;

const v = n => n.toFixed(3), rgb = c => `vec3(${c.map(v).join(', ')})`;
const KIND = made => /^(hair|locks)$/.test(made) ? 'hair' : /^(skin|face)$/.test(made) ? 'skin' : /^(velvet|feather)$/.test(made) ? made : made === 'pad' ? 'skin' : made === 'metal' ? null : 'cloth';
// Goes after what the finish does, where c is the colour so far, d how far the surface faces the light, pale how light the material is, E the way to the eye.
export function soak(made) {
  const kind = KIND(made); if (!kind) return ''; if (kind === 'velvet' || kind === 'feather') return fur(kind);
  return `
  if (soaked.x + soaked.z + soaked.w > 0.004) {
    vec2 sw = vec2(0.8 * vRest.x + 0.6 * vRest.z, vRest.y + 0.5 * vRest.z - 0.35 * vRest.x);      // one flat picture right through the body: no seams where a strand or a fold turns
    float bit = texture2D(grain, mat2(0.8, 0.6, -0.6, 0.8) * sw / 0.13).a, blot = 0.55 * texture2D(grain, mat2(0.6, 0.8, -0.8, 0.6) * sw / 0.9).a + 0.45 * texture2D(grain, mat2(0.92, -0.39, 0.39, 0.92) * sw / 0.41).a;
    float low = soaked.x * (1.0 - smoothstep(soaked.y - 0.03, soaked.y + 0.05, vRest.y + 0.10 * (blot - 0.5))), high = soaked.z * (1.0 - smoothstep(0.10, 0.55, crown.x - vRest.y + 0.3 * (blot - 0.5)));
    float much = max(low, high), wet = smoothstep(0.5 * blot, 0.5 * blot + 0.45, much);      // it dries in patches
    float shine = dot(N, normalize(sun + E));` + (kind === 'cloth' ? `
    c = mix(c, max(vec3(0.0), mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, mix(1.22, 1.0, pale))) * mix(${v(DARK[0])}, ${v(DARK[1])}, pale), wet);
    float run = texture2D(grain, (sw + vec2(0.10 * blot, 0.0)) / vec2(0.30, 0.95)).r;      // the shine runs down in streaks
    c += (c * 0.7 + lampOn * 0.012) * wet * ${v(GLOSS)} * (1.0 - 0.75 * pale) * smoothstep(0.88, 0.99, shine + 0.20 * (run - 0.55));` : kind === 'hair' ? `
    c = mix(c, c * mix(${v(HAIR[0])}, ${v(HAIR[1])}, pale) * (1.0 - mix(0.40, 0.12, pale) * smoothstep(0.52, 0.36, strand)) * mix(vec3(1.0), vec3(0.95, 0.98, 1.04), pale), wet);      // it hangs together in strands
    c += (c * 0.7 + lampOn * 0.05) * wet * ${v(GLOSS)} * (1.0 - 0.8 * pale) * smoothstep(0.91, 0.96, shine + 0.34 * (strand - 0.55));` : `
    c += lampOn * vec3(0.10, 0.10, 0.11) * wet * smoothstep(0.955, 0.975, shine + 0.05 * (bit - 0.5));`) + (kind === 'skin' ? '' : `
    float edge = mix(1.25, ${kind === 'hair' ? '0.50' : '0.68'}, sqrt(soaked.w)), up = N.y + 0.9 * (blot - 0.5) + 0.6 * (bit - 0.5), lies = smoothstep(edge - 0.04, edge + 0.07, up) * step(0.004, soaked.w) * ${kind === 'hair'
      ? 'smoothstep(0.25, 0.45, N.y) * (1.0 - smoothstep(0.07, 0.13, crown.x - vRest.y))' : 'smoothstep(0.42, 0.60, N.y) * max(smoothstep(0.09, 0.14, length(vec2(vRest.x, vRest.z - crown.y))), step(vRest.y, crown.x - 0.8))'};      // on hair only the top of the head, on cloth nothing under the chin
    c = mix(c, lampOn * mix(${rgb(SNOW[0])}, ${rgb(SNOW[1])}, smoothstep(edge - 0.02, edge + 0.34, up) * smoothstep(-0.35, 0.45, d)), lies);      // thin and bluish at its edge, white where it is thick`) + `
  }`;
}

// Lumo. Wet fur lies down and hangs together in pointed tufts, with the darker skin showing between them; snow is caught by the tips of the hair, so its edge is a ragged one. His gills only get darker, glossier and a little white.
const fur = kind => `
  if (soaked.x + soaked.z + soaked.w > 0.004) {
    float blot = texture2D(grain, ${kind === 'feather' ? 'vec2(vPetal.y * 0.10, vPetal.x * 0.30) + vPetal.z * vec2(0.31, 0.137)' : 'vec2(0.8 * vRest.x + 0.6 * vRest.z, vRest.y + 0.5 * vRest.z - 0.35 * vRest.x) / 0.40'}).a, shine = dot(N, normalize(sun + E));
    float drunk = max(soaked.x * (1.0 - smoothstep(soaked.y - 0.030, soaked.y + 0.030, vRest.y + 0.03 * (blot - 0.5))), soaked.z * (1.0 - smoothstep(0.10, 0.34, crown.x - vRest.y + 0.12 * (blot - 0.5)))), wet = smoothstep(0.5 * blot, 0.5 * blot + 0.45, drunk);` + (kind === 'velvet' ? `
    vec2 way = vec2(atan(vHairs.y, vHairs.z) * ${(ROUND * 0.017 / 2 / Math.PI).toFixed(6)}, vHairs.x); vec3 face = vRest - vec3(0.0, crown.x - 0.095, crown.y + 0.10); float front = smoothstep(0.50, 0.85, vFlat.z), clear = smoothstep(0.072, 0.095, length(face)), tuft = clumps(way) * smoothstep(0.095, 0.13, length(face)) * (1.0 - front);
    float fine = mix(0.5, texture2D(grain, way / vec2(${(ROUND * 0.017 / 4).toFixed(5)}, 0.12)).r, 1.0 - 0.9 * front);
    c = mix(c, c * ${rgb(FUR)} * mix(vec3(1.03), ${rgb(GAP)}, tuft) * (1.0 + 0.30 * (fine - 0.5)), wet);
    c += lampOn * vec3(0.17, 0.15, 0.15) * wet * (1.0 - tuft) * clear * smoothstep(0.02, 0.06, vRest.y) * (1.0 - 0.7 * front) * smoothstep(0.86, 1.02, shine + 0.34 * (fine - 0.5));
    ${TUFT('vRest')} float edge = mix(1.20, 0.30, sqrt(soaked.w)), level = 0.5 * N.y + 0.6 * vFlat.y, rise = level + 0.7 * (blot - 0.5), up = rise + 0.22 * (hair - 0.5), there = step(0.004, soaked.w) * clear * smoothstep(0.035, 0.065, vRest.y), lies = smoothstep(edge - 0.05, edge + 0.06, up) * there * smoothstep(0.32, 0.50, level);      // none on his face. He often floats upright: what is his back at rest counts too
    c *= 1.0 - 0.30 * there * smoothstep(edge - 0.24, edge - 0.02, rise) * smoothstep(0.22, 0.42, level) * (1.0 - lies);      // the soft shade it throws on the fur below it` : `
    c = mix(c, c * ${rgb(FUR)}, wet * 0.8); c += lampOn * 0.22 * wet * smoothstep(0.90, 0.97, shine + 0.3 * (texture2D(grain, vPetal.yx * vec2(0.22, 0.35) + vPetal.z * 0.31).r - 0.5));
    float edge = mix(1.35, 0.62, sqrt(soaked.w)), up = abs(N.y) + 0.7 * (blot - 0.5) + 0.25 * (vPetal.x - 0.5), lies = 0.85 * smoothstep(edge - 0.08, edge + 0.22, up) * step(0.004, soaked.w);`) + `
    c = mix(c, lampOn * mix(${rgb(LIP)}, mix(${rgb(SNOW[0])}, ${rgb(SNOW[1])}, smoothstep(edge - 0.02, edge + 0.30, up) * ${kind === 'velvet' ? 'smoothstep(-0.10, 0.80, d + 0.9 * (blot - 0.5))' : 'smoothstep(-0.35, 0.45, d)'}), smoothstep(edge - 0.01, edge + ${kind === 'velvet' ? '0.13' : '0.05'}, up)), lies);
  }`;

// For cloth that is one flat colour, without a grain (src/wardrobe/lumo.js): vP is the point at rest.
export const soakFlat = `
  if (soaked.x + soaked.z + soaked.w > 0.004) {
    float wave = sin(vP.x * 150.0 + 2.0 * sin(vP.z * 110.0)) * sin(vP.z * 140.0 + 2.0 * sin(vP.x * 95.0)) + 0.5 * sin(vP.x * 390.0 + 2.0 * sin(vP.z * 310.0)) * sin(vP.z * 360.0);
    float wet = max(soaked.x * (1.0 - smoothstep(soaked.y - 0.030, soaked.y + 0.030, vP.y)), soaked.z * smoothstep(-0.02, 0.18, vP.y)), pale = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
    diffuseColor.rgb *= 1.0 - wet * mix(0.45, 0.15, pale);
    float edge = mix(1.20, 0.50, sqrt(soaked.w));
    diffuseColor.rgb = mix(diffuseColor.rgb, lampOn * mix(${rgb(SNOW[0])}, ${rgb(SNOW[1])}, smoothstep(edge, edge + 0.3, N.y)), smoothstep(edge - 0.08, edge + 0.08, N.y + 0.16 * wave) * step(0.004, soaked.w) * smoothstep(0.25, 0.45, N.y));
  }`;
