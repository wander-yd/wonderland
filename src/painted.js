// 畫風：光怎麼落在屋子和角色上。平常是柔光，也可以換成油畫筆觸。
// The style of the picture. Light is laid on like paint, for the house and the people alike: how bright a place is goes in soft bands,
// the dark is violet, and where light turns to dark there is a rich orange. Only lamplight and firelight turn warm, and what is blue already, like snow at dusk, stays as it is.
//
//   painting.now, painting.choose(id)    'soft', or 'brush': everything painted with a brush, and a little light in the air round the fire and the lamps
//   painting.start(id)                    the same for this visit only, for an address with ?paint=brush
//   painting.follow(brush => ...)        called now and whenever it changes
//   painting.uniforms(shader)            what PAINTED needs
//   PAINTED                              for a shader: vec3 painted(vec3 light, float height), height: how high the paint lies, 0.5 where nothing is known
//   shades                               for the shader of a person (around.js), the same colours
//   unmixed(light), UNMIXED              on snow and on the ground outside: between blue sky and orange lamps lies grey, never purple
// It knows nothing of the house, so that a figure can be drawn without one. The light in the air is in air.js.
import * as THREE from 'three';
import { choice } from './kept.js';

export const styles = [{ id: 'soft', zh: '柔光' }, { id: 'brush', zh: '油畫筆觸' }];
const kept = choice('painting', styles.map(s => s.id), 'soft'), followers = new Set(); let now = kept.now;
export const painting = {
  get now() { return now; }, get brush() { return now === 'brush'; },
  start(id) { if (id === now || !styles.some(s => s.id === id)) return false; now = id; for (const f of followers) f(painting.brush); return true; },
  choose(id) { if (painting.start(id)) kept.choose(id); },
  uniforms(s) { s.uniforms.laid = laid; },
  follow(f) { followers.add(f); f(painting.brush); return () => followers.delete(f); },
};

// 可以改：光的顏色（紅、綠、藍，1 是不變）。dark 是暗部，turn 是明暗交界，warm 是燈光亮的地方；mix 是分層有多明顯，0 到 1。
const LOOK = {
  soft: { dark: [0.82, 0.74, 1.22], turn: [1.24, 0.86, 0.68], warm: [1.18, 1, 0.76], mix: 0.6, hue: 0.7, rough: 0 },
  brush: { dark: [0.78, 0.66, 1.22], turn: [1.38, 0.8, 0.56], warm: [1.32, 0.99, 0.62], mix: 0.72, hue: 0.6, rough: 0.14 },
};
// How light is laid on: across how bright it is, 0 to LIT, and down how warm, COLD to WARM. It is worked out once for a style and looked up
// for every point of the picture: working it out there each time took a weak graphics chip more than a millisecond.
const WIDE = 128, HIGH = 32, LIT = 2, COLD = -1.25, WARM = 0.75, mix = (a, b, k) => a + (b - a) * k, laid = { value: null }, tables = {};
function table({ dark, turn, warm, mix: bands }) {
  const data = new Uint16Array(WIDE * HIGH * 4), { smoothstep } = THREE.MathUtils, step = (a, b, x) => smoothstep(x, a, b);
  for (let row = 0; row < HIGH; row++) for (let col = 0; col < WIDE; col++) {
    const l = col / (WIDE - 1) * LIT, way = mix(COLD, WARM, row / (HIGH - 1)), lamp = step(-0.1, 0.5, way), v = mix(l, 0.05 + 0.13 * step(0.08, 0.27, l) + 0.40 * step(0.32, 0.71, l) + 0.72 * step(0.7, 1.65, l) + Math.max(0, l - 1.65), bands);
    for (let k = 0; k < 3; k++) { const light = mix(mix(1, turn[k], lamp), mix(1, warm[k], lamp), step(0.38, 0.88, l)); data[(row * WIDE + col) * 4 + k] = THREE.DataUtils.toHalfFloat(v * mix(mix(1, dark[k], step(-0.95, -0.5, way)), light, step(0.08, 0.33, l))); }
  }
  const t = new THREE.DataTexture(data, WIDE, HIGH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// The same for one colour of light, worked out here instead of by the graphics chip: for water, spray and leaves, whose light is one number for the whole picture.
export function lay([r, g, b]) {
  const { dark, turn, warm, mix: bands, hue } = LOOK[now], { smoothstep } = THREE.MathUtils, step = (a, b, x) => smoothstep(x, a, b), l = Math.max(0.001, r * 0.3 + g * 0.59 + b * 0.11), way = Math.min(WARM, Math.max(COLD, (r - b) / l)), lamp = step(-0.1, 0.5, way), m = Math.min(l, LIT);
  const v = mix(m, 0.05 + 0.13 * step(0.08, 0.27, m) + 0.40 * step(0.32, 0.71, m) + 0.72 * step(0.7, 1.65, m) + Math.max(0, m - 1.65), bands) * Math.max(1, l / LIT);
  return [r, g, b].map((c, k) => v * mix(mix(1, dark[k], step(-0.95, -0.5, way)), mix(mix(1, turn[k], lamp), mix(1, warm[k], lamp), step(0.38, 0.88, m)), step(0.08, 0.33, m)) * (1 - hue + hue * c / l));
}
// Blue sky and orange lamplight added up are purple, and the violet dark above makes it stronger. On a wall that is hardly seen, on white snow it is a purple ring round every lamp at dusk and at night.
// So green keeps up with the two: the more alike red and blue are, the closer it comes to their middle. Blue goes to orange by way of grey. Pure sky and pure lamplight stay as they are.
// 可以改：LEAN 越大，越不容易發紫；太大時藍天的顏色也會變綠。
const LEAN = 0.68;
export const unmixed = ([r, g, b]) => [r, Math.max(g, (r + b) / 2 * mix(LEAN, 1, Math.min(r, b) / Math.max(r, b, 0.0001))), b];
export const UNMIXED = `vec3 unmixed(vec3 c) { return vec3(c.r, max(c.g, 0.5 * (c.r + c.b) * mix(${LEAN.toFixed(2)}, 1.0, min(c.r, c.b) / max(max(c.r, c.b), 0.0001))), c.b); }\n`;
painting.follow(() => { laid.value = tables[now] ??= table(LOOK[now]); });
const across = (n, from, to) => [(n - 1) / n / (to - from), 0.5 / n - from * (n - 1) / n / (to - from)].map(v => v.toFixed(6)), [ax, bx] = across(WIDE, 0, LIT), [ay, by] = across(HIGH, COLD, WARM);
const paint = ({ hue, rough }) => `
  float l = dot(c, vec3(0.3, 0.59, 0.11)), x = l * (1.0 + ${rough.toFixed(3)} * (h - 0.5)), one = 1.0 / max(l, 0.001);
  return texture2D(laid, vec2(x * ${ax} + ${bx}, (c.r - c.b) * one * ${ay} + ${by})).rgb * max(1.0, x * ${(1 / LIT).toFixed(3)}) * (${(1 - hue).toFixed(3)} + ${hue.toFixed(3)} * one * c);`;
export const PAINTED = `uniform sampler2D laid;
vec3 painted(vec3 c, float h) {
#ifdef BRUSH${paint(LOOK.brush)}
#else${paint(LOOK.soft)}
#endif
}
`;
// l: from which side the light comes, below 0 the dark side. calm: 1 for a face, which changes less than half as much.
// 可以改：角色暗部和明暗交界的顏色。
export const shades = (l, calm) => `mix(vec3(1.0), mix(vec3(1.0), vec3(0.88, 0.80, 1.16), 1.0 - smoothstep(-0.30, 0.12, ${l})) * mix(vec3(1.0), vec3(1.14, 0.96, 0.86), exp(-59.2 * (${l} - 0.16) * (${l} - 0.16))), mix(1.0, 0.45, ${calm}))`;
