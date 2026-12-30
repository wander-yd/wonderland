// 濕了和積了雪的樣子：布和頭髮變深、發亮，朝上的地方變白。
// What wet and snowed on people look like. finish.js lays this over every part; how wet somebody is comes from src/people/soak.js.
// It sits behind one question, so that whoever is dry pays next to nothing for it.
import * as THREE from 'three';

// 可以改：DARK 是濕布剩下多少亮度（深色布、淺色布），HAIR 是濕頭髮剩下多少亮度，GLOSS 是濕了多亮，SNOW 是雪的顏色（暗的一面、亮的一面）。
const DARK = [0.46, 0.87], HAIR = [0.66, 0.93], GLOSS = 1, SNOW = [[0.74, 0.82, 0.95], [1.0, 1.0, 1.02]];

// soaked: how wet up to `line`, line: a height on the standing body in metres, top: how damp from above, by melted snow, snow: how much lies on them, all but the line 0 to 1.
// crown: the top of the head at rest, and how far forward the head is. lampOn: the light they stand in.
export const createSoaked = (high, ahead) => ({ soaked: { value: new THREE.Vector4() }, crown: { value: new THREE.Vector2(high, ahead) }, lampOn: { value: new THREE.Color(1, 1, 1) } });
export const SHARE = 'uniform vec4 soaked; uniform vec2 crown; uniform vec3 lampOn;';

const v = n => n.toFixed(3), rgb = c => `vec3(${c.map(v).join(', ')})`;
const KIND = made => /^(hair|locks)$/.test(made) ? 'hair' : /^(skin|face)$/.test(made) ? 'skin' : /^(metal|velvet|feather|pad)$/.test(made) ? null : 'cloth';
// Goes after what the finish does, where c is the colour so far, d how far the surface faces the light, pale how light the material is, E the way to the eye.
export function soak(made) {
  const kind = KIND(made); if (!kind) return '';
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
