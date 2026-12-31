// 屋外石頭和樹皮的紋路：平平的手繪顏色，或用真實照片的裂紋和凹凸。照片只有深淺，顏色還是跟着季節。
// The grain of stone and bark outside. The pictures (tools/wood.py) hold only how much lighter or darker a spot is; the colour stays that of the season. They are fetched when somebody first wants them.
//   grain.on, grain.choose('photo')     'drawn' or 'photo', kept as `grain`; ?grain=photo in the address for one visit
//   GRAIN                                for a shader: float grained(vec3 p, vec3 n) round 1, at a place in the world with the way it faces
import * as THREE from 'three';
import { choice } from '../kept.js';
import { loadPicture } from '../picture.js';

export const GRAINS = [['drawn', '手繪'], ['photo', '真實']];
// 可以改：SIZE 是一張照片有幾公尺寬，越大紋路越粗。MUCH 是紋路多明顯，0 是沒有，1 是照片原本那樣。
const SIZE = { stone: 1.9, bark: 1.1 }, MUCH = { stone: 0.72, bark: 0.75 };
const plain = () => { const t = new THREE.DataTexture(new Uint8Array([188, 188, 188, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const kinds = Object.fromEntries(Object.keys(SIZE).map(k => [k, { picture: { value: null }, much: { value: 0 } }])), kept = choice('grain', GRAINS.map(([id]) => id), 'drawn'); let now = kept.now, asked = null, there = false;
function show() {
  if (now === 'photo') asked ??= Promise.all(Object.entries(kinds).map(async ([k, u]) => { const t = await loadPicture(new URL(`./pictures/${k}.webp`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; u.picture.value = t; })).then(() => { there = true; show(); }, e => { asked = null; console.warn('No grain outside:', e.message ?? e); });
  for (const [k, u] of Object.entries(kinds)) u.much.value = now === 'photo' && there ? MUCH[k] : 0;
}
export const grain = {
  get now() { return now; }, choose(id) { kept.choose(id); grain.start(id); }, start(id) { if (!GRAINS.some(([g]) => g === id)) return; now = id; show(); },
  uniforms(kind) { const u = kinds[kind]; u.picture.value ??= plain(); if (now === 'photo') show(); return { grainPicture: u.picture, grainMuch: u.much }; },
};
// On a flat side the picture lies as on a table that is tilted with it, so nothing is drawn out and one look into it is enough. A round trunk needs two, or a line would show where they meet.
export const GRAIN = kind => `uniform sampler2D grainPicture; uniform float grainMuch;
  float grained(vec3 p, vec3 n){ if (grainMuch == 0.0) return 1.0; p *= ${(1 / SIZE[kind]).toFixed(3)}; vec3 a = abs(n);
    ${kind === 'bark' ? 'float x = texture2D(grainPicture, p.zy).r, z = texture2D(grainPicture, p.xy + 0.37).r, g = mix(z, x, smoothstep(0.35, 0.65, a.x / (a.x + a.z + 0.001)));' : 'vec3 t = normalize(a.y > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(n.z, 0.0, -n.x)); float g = texture2D(grainPicture, vec2(dot(p, t), dot(p, cross(n, t)))).r;'}
    return max(0.0, 1.0 + grainMuch * (g * 2.0 - 1.0)); }`;
