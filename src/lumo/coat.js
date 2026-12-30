// 摸過 Lumo 之後，毛順着手倒下，再慢慢站起來；手心壓着的地方微微陷下去。
// Where a hand went over Lumo: his fur lies along the stroke for a while, and the skin under the palm gives way a little.
// Every point of his body remembers a direction and how pressed it is. Only the points near the hand are changed, and only while something is still lying down is anything sent to the graphics card.
// The painting of his fur is in src/finish and fur.js; this only makes it lighter or darker by which way it lies.
//
//   const coat = createCoat(lumo);       after finish and fur have had their say about his materials
//   coat.press(spot, way, dt, much, wide)      the palm is here (a spot from hide.js) and goes that way, as he was modelled; way null: it lies still. much: 0 to 1, how firmly
//   coat.step(dt)                        once a picture. Returns whether anything is still lying down
import * as THREE from 'three';
import { clamp, smooth } from '../maths.js';

// 可以改：WIDE 是手心壓到多寬（公尺），DEEP 是壓下去多深，BACK 是毛要幾秒才完全站起來。
const WIDE = 0.042, DEEP = 0.0055, BACK = 8;
// 可以改：毛順着光倒下時亮多少、逆着光時暗多少，還有一絲一絲的痕跡多明顯；TINT 是壓平的毛透出多少粉色。
const LIGHT = 0.42, STREAK = 0.36, TINT = 0.11;
const CELL = 0.02, LAYS = 0.03;                    // metres; how far a palm goes until the fur under it lies flat

export function createCoat({ meshes, lines }) {
  const g = meshes.body.geometry, P = g.attributes.position, N = g.attributes.normal, count = P.count, state = new Float32Array(count * 4), data = new Int8Array(count * 4), on = new Uint8Array(count), buffer = new THREE.BufferAttribute(data, 4, true);
  buffer.setUsage(THREE.DynamicDrawUsage); g.setAttribute('stroked', buffer); let list = [], cells = null, late = 0; const spare = { list: [] };
  for (const m of [meshes.body.material, lines.body.material]) {
    const first = m.onBeforeCompile, key = m.customProgramCacheKey(), skin = m === meshes.body.material, was = m.customProgramCacheKey;
    m.onBeforeCompile = (s, r) => {
      first.call(m, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 stroked;' + (skin ? ' varying vec4 vLies; varying vec3 vCoat3;' : ''))
        .replace('#include <skinning_vertex>', `transformed -= normal * stroked.w * ${DEEP.toFixed(5)};${skin ? '\nvCoat3 = position; vLies = vec4((modelMatrix * vec4((skinMatrix * vec4(stroked.xyz, 0.0)).xyz, 0.0)).xyz, length(stroked.xyz));' : ''}\n#include <skinning_vertex>`);
      if (!skin) return;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLies; varying vec3 vCoat3;').replace('#include <alphamap_fragment>', `if (vLies.w > 0.02) {
  // Fur that leans towards you or the light shows its dark depth, fur that leans away shows its pale backs. On his face it is short, and marks there would look like dirt.
  vec3 way = normalize(vLies.xyz + 1e-5), to = normalize(normalize(vE) + 0.8 * sun); float lies = min(vLies.w, 1.0) * (1.0 - 0.8 * smoothstep(0.12, 0.18, vCoat3.z)), back = -dot(way, to);
  float across = dot(vCoat3, vec3(1.0, 0.31, 0.17)) , hair = sin(across * 620.0 + 3.0 * sin(across * 250.0)) * 0.6 + sin(across * 1500.0) * 0.3;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 1.0 - ${TINT.toFixed(3)} * 1.3, 1.0 - ${TINT.toFixed(3)}), lies) * (1.0 + lies * (${LIGHT.toFixed(3)} * (back - 0.15) + ${STREAK.toFixed(3)} * hair * 0.5 * (1.0 - smoothstep(0.002, 0.006, fwidth(across))))); }
#include <alphamap_fragment>`);
    };
    m.customProgramCacheKey = () => was.call(m) + ' stroked';
  }
  const at = (x, y, z) => ((x + 40) * 128 + y + 40) * 128 + z + 40, into = v => Math.floor(v / CELL);
  function sort() { cells = new Map(); for (let i = 0; i < count; i++) { const c = at(into(P.getX(i)), into(P.getY(i)), into(P.getZ(i))); let l = cells.get(c); if (!l) cells.set(c, l = []); l.push(i); } }
  return {
    get many() { return list.length; }, state,
    press({ p, n }, way, dt, much = 1, wide = WIDE) {
      if (!cells) sort(); const r = Math.ceil(wide / CELL), X = into(p.x), Y = into(p.y), Z = into(p.z), far = wide * wide, push = 1 - Math.exp(-dt * 14), l = way ? way.length() : 0, lay = l > 1e-6 ? clamp(l / LAYS) : 0;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (const i of cells.get(at(X + a, Y + b, Z + c)) ?? []) {
        const x = P.getX(i) - p.x, y = P.getY(i) - p.y, z = P.getZ(i) - p.z, d = x * x + y * y + z * z; if (d > far) continue; const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); if (nx * n.x + ny * n.y + nz * n.z < 0.1) continue;      // the other side of him
        const k = smooth(1 - Math.sqrt(d) / wide, 0, 0.75) * much, q = i * 4; if (!on[i]) { on[i] = 1; list.push(i); } state[q + 3] += (Math.max(state[q + 3], k) - state[q + 3]) * push;
        if (lay) { const out = (way.x * nx + way.y * ny + way.z * nz) / l, e = Math.min(1, lay * k * 1.6); state[q] += (way.x / l - nx * out - state[q]) * e; state[q + 1] += (way.y / l - ny * out - state[q + 1]) * e; state[q + 2] += (way.z / l - nz * out - state[q + 2]) * e; }
      }
    },
    step(dt) {
      if (!list.length) return false; if ((late += dt) < 1 / 32) return true; dt = late; late = 0;       // about thirty times a second is often enough for fur
      const up = Math.exp(-dt * 7), next = spare.list; next.length = 0;
      for (const i of list) {
        const q = i * 4, lies = Math.sqrt(state[q] * state[q] + state[q + 1] * state[q + 1] + state[q + 2] * state[q + 2]), k = lies > 0 ? Math.max(0, lies - dt / BACK) / lies : 0; state[q] *= k; state[q + 1] *= k; state[q + 2] *= k; state[q + 3] *= up;
        if (lies * k < 0.004 && state[q + 3] < 0.004) { state[q] = state[q + 1] = state[q + 2] = state[q + 3] = 0; on[i] = 0; } else next.push(i);
        for (let c = q; c < q + 4; c++) { const v = state[c] * 127; data[c] = v > 127 ? 127 : v < -127 ? -127 : v; }
      }
      spare.list = list; list = next; buffer.needsUpdate = true; return true;
    },
  };
}
