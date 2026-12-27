// 畫風：光怎麼落在屋子和角色上。平常是柔光，也可以換成油畫筆觸。
// The style of the picture. Light is laid on like paint, for the house and the people alike: how bright a place is goes in soft bands,
// the dark is violet, and where light turns to dark there is a rich orange. Only lamplight and firelight turn warm, and what is blue already, like snow at dusk, stays as it is.
//
//   painting.now, painting.choose(id)    'soft', or 'brush': everything painted with a brush, and a little light in the air round the fire and the lamps
//   painting.start(id)                    the same for this visit only, for an address with ?paint=brush
//   painting.follow(brush => ...)        called now and whenever it changes
//   PAINTED                              for a shader: vec3 painted(vec3 light, float height), height: how high the paint lies, 0.5 where nothing is known
//   shades                               for the shader of a person (around.js), the same colours
// It knows nothing of the house, so that a figure can be drawn without one. The light in the air is in air.js.
import { choice } from './kept.js';

export const styles = [{ id: 'soft', zh: '柔光' }, { id: 'brush', zh: '油畫筆觸' }];
const kept = choice('painting', styles.map(s => s.id), 'soft'), followers = new Set(); let now = kept.now;
export const painting = {
  get now() { return now; }, get brush() { return now === 'brush'; },
  start(id) { if (id === now || !styles.some(s => s.id === id)) return false; now = id; for (const f of followers) f(painting.brush); return true; },
  choose(id) { if (painting.start(id)) kept.choose(id); },
  follow(f) { followers.add(f); f(painting.brush); return () => followers.delete(f); },
};

// 可以改：光的顏色（紅、綠、藍，1 是不變）。dark 是暗部，turn 是明暗交界，warm 是燈光亮的地方；mix 是分層有多明顯，0 到 1。
const LOOK = {
  soft: { dark: [0.82, 0.74, 1.22], turn: [1.24, 0.86, 0.68], warm: [1.18, 1, 0.76], mix: 0.6, hue: 0.7, rough: 0 },
  brush: { dark: [0.78, 0.66, 1.22], turn: [1.38, 0.8, 0.56], warm: [1.32, 0.99, 0.62], mix: 0.72, hue: 0.6, rough: 0.14 },
};
const vec = c => `vec3(${c.map(v => v.toFixed(3)).join(', ')})`;
const paint = ({ dark, turn, warm, mix, hue, rough }) => `
  float l = dot(c, vec3(0.3, 0.59, 0.11)), x = l * (1.0 + ${rough.toFixed(3)} * (h - 0.5)), way = (c.r - c.b) / max(l, 0.001), lamp = smoothstep(-0.1, 0.5, way);
  float v = mix(l, 0.05 + 0.13 * smoothstep(0.08, 0.27, x) + 0.40 * smoothstep(0.32, 0.71, x) + 0.72 * smoothstep(0.7, 1.65, x) + max(0.0, x - 1.65), ${mix.toFixed(3)});
  vec3 t = mix(mix(vec3(1.0), ${vec(turn)}, lamp), mix(vec3(1.0), ${vec(warm)}, lamp), smoothstep(0.38, 0.88, x)); t = mix(mix(vec3(1.0), ${vec(dark)}, smoothstep(-0.95, -0.5, way)), t, smoothstep(0.08, 0.33, x));
  return v * mix(vec3(1.0), c / max(l, 0.001), ${hue.toFixed(3)}) * t;`;
export const PAINTED = `vec3 painted(vec3 c, float h) {
#ifdef BRUSH${paint(LOOK.brush)}
#else${paint(LOOK.soft)}
#endif
}
`;
// l: from which side the light comes, below 0 the dark side. calm: 1 for a face, which changes less than half as much.
// 可以改：角色暗部和明暗交界的顏色。
export const shades = (l, calm) => `mix(vec3(1.0), mix(vec3(1.0), vec3(0.88, 0.80, 1.16), 1.0 - smoothstep(-0.30, 0.12, ${l})) * mix(vec3(1.0), vec3(1.14, 0.96, 0.86), exp(-pow((${l} - 0.16) / 0.13, 2.0))), mix(1.0, 0.45, ${calm}))`;
