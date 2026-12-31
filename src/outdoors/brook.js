// 小溪、水潭和池塘的水面：一條薄薄的水，會流、會反光、會結冰。
// The surface of all water outside, as one mesh. The bed is the ground itself (ground.js), seen through it; nothing is drawn a second time.
// How it flows: every corner knows how many seconds the water has been under way (T). The picture of the ripples is laid along T minus the time.
// So it runs exactly as fast as the water, stretches by itself where the brook is quick, and never tears.
// Reflections: the colours of the sky by the hour, below a line of tree tops. Ice grows from the banks: one number, `ice`.
//
//   water.lid(x, z)     whether ice or snow lies on the water there       water.tread(x, z)   how high it carries a foot there, or null where no lid is
//   water.flow(x, z)    { fx, fz, y } on the water, or null        water.way: the middle of the brook by seconds, for whatever swims on it
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { WIDE, DEEP, POOL, POND, LEVELS, TOP } from './map.js';
import { near, along } from './land.js';
import { ripple } from './ripple.js';
import { outside, FOG, haze, WIND } from './outside.js';
import { SHADE, SHADE_AT, shadeParts } from './shade.js';
import { clamp, mix, smoothstep } from '../maths.js';

const ACROSS = [-1.3, -0.95, -0.6, 0, 0.6, 0.95, 1.3], RINGS = 9, ROUND = 44;     // where the corners lie across, as shares of WIDE; the pool and the pond as rings
export const FOOT = [34, -25.75];                                          // where the waterfall lands

const vertex = `attribute vec4 flow; attribute vec4 more; varying vec3 at; varying vec4 f, g; varying float far; varying vec4 vTrees, vPeople; ${WIND} ${SHADE} ${SHADE_AT}
  void main(){ vec4 p = modelMatrix * vec4(position, 1.0), e = viewMatrix * p; at = p.xyz; vTrees = inTrees(at, 0.3); vPeople = inPeople(at); f = flow; g = more; far = -e.z; gl_Position = projectionMatrix * e; }`;
// Ice and water have the shade of trees and people on them. What the light is here takes the place of what it is in the open. lumThere: the light in the open, for the far wood that the water mirrors; the water itself goes half the way, so that it stays one water.
const DIMMED = `varying vec4 vTrees, vPeople; ${SHADE} uniform vec3 shady; uniform float sunny; vec3 lumHere, sunHere, lumThere; void shadeIt(){ float on = 1.0 - kept(vTrees, vPeople); lumThere = lum; lumHere = mix(shady, lum, mix(1.0, on, sunny)); sunHere = sun * on; }
#define lum lumHere
#define sun sunHere
`;
// Cracks run straight, turn sharply and cross; each shows only in parts of its way.
const CRACKS = `float zig(float v){ return abs(fract(v) - 0.5); } float cracks(vec2 p, float n){ vec2 q = vec2(0.80 * p.x + 0.60 * p.y, 0.80 * p.y - 0.60 * p.x); float a = q.y + 0.9 * zig(q.x * 0.23) + 0.35 * zig(q.x * 0.61 + 0.3), b = q.x + 0.8 * zig(q.y * 0.31 + 0.2) + 0.3 * zig(q.y * 0.83), da = abs(fract(a / 3.1) - 0.5) * 3.1, db = abs(fract(b / 4.3 + 0.2) - 0.5) * 4.3; return max((1.0 - smoothstep(0.008, 0.034, da)) * smoothstep(0.40, 0.55, n), (1.0 - smoothstep(0.005, 0.022, db)) * smoothstep(0.60, 0.42, n)) * 0.6; }`;
const pixel = `varying vec3 at; varying vec4 f, g; varying float far; uniform float time, ice; uniform sampler2D ripple; uniform vec3 lum, sun, sunAt, deep, wood, snow, low, mid, high, glow; uniform vec2 way; ${FOG} ${DIMMED} ${CRACKS}
  void main(){ shadeIt();
    vec2 p = vec2(f.y, f.x - time); vec4 a = texture2D(ripple, p * vec2(0.62, 0.36)), b = texture2D(ripple, p * vec2(0.37, 0.61) + vec2(0.31, 0.04 * time));
    vec2 s = (a.xy + b.xy - 1.0) * g.y; vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), v = normalize(cameraPosition - at);
    float c = max(dot(n, v), 0.03), mirror = 0.02 + 0.98 * pow(1.0 - c, 5.0), veil = 1.0 - exp(-2.5 * max(f.z, 0.0) / max(v.y, 0.35));
    vec3 r = reflect(-v, n); r.y = abs(r.y); vec2 w = normalize(r.xz + 1e-4);
    float tops = 0.27 + 0.10 * sin(w.x * 9.0 + at.x * 0.6) + 0.07 * sin(w.y * 19.0 - at.z * 0.8);                                                        // how high the trees stand against the sky
    vec3 sky = mix(mix(low, mid, smoothstep(0.0, 0.35, r.y)), high, smoothstep(0.25, 0.95, r.y)) + glow * pow(max(dot(w, way), 0.0), 5.0) * exp(-r.y * 7.0);
    vec3 back = mix(wood * lumThere, sky, smoothstep(tops - 0.12, tops + 0.12, r.y)) + sun * 1.6 * pow(max(dot(r, sunAt), 0.0), 220.0);
    vec3 c0 = deep * mix(lum, lumThere, 0.5) * veil * (1.0 - mirror) + back * mirror + sun * 0.10 * a.a * b.a * (1.0 - veil) * smoothstep(0.0, 0.08, f.z); float alpha = 1.0 - (1.0 - veil) * (1.0 - mirror);
    float edge = min(g.x * (0.52 + 0.4 * smoothstep(0.06, 0.0, f.z)), 0.52), lace = 0.5 * texture2D(ripple, p * vec2(1.15, 0.34)).z + 0.5 * texture2D(ripple, p * vec2(2.3, 0.7) + 0.4).z, foam = 0.75 * smoothstep(0.93 - edge, 1.16 - edge, lace + 0.12 * a.w);
    // Where the waterfall comes down: white and torn close by, then rings that run outwards and break up.
    vec2 o = at.xz - vec2(${FOOT[0].toFixed(2)}, ${(FOOT[1] + 0.1).toFixed(2)}); o.x = max(abs(o.x) - 0.95, 0.0); float d = length(o); if (d < 4.0 && at.y > ${(GROUND_Y + LEVELS[0][1] - 0.02).toFixed(3)}) { float n1 = texture2D(ripple, at.xz * 0.33 + vec2(0.0, -0.05 * time)).z, n2 = texture2D(ripple, at.xz * 0.9 - vec2(0.03, 0.11) * time).z, r = d + 0.5 * (n1 - 0.5);
      float churn = smoothstep(0.0, 0.16, 0.62 * n2 + 0.38 * n1 - 0.20 - 0.42 * d), wave = 0.5 + 0.5 * sin(9.5 * (r - 0.42 * time)), ring = smoothstep(0.80, 0.93, wave - 0.30 * n2 + 0.12 - 0.05 * d) * smoothstep(3.6, 0.9, d) * 0.7; foam = max(foam, max(churn, ring)); }
    c0 = mix(c0, lum * 0.96, foam); alpha = mix(alpha, 1.0, foam);
    // Ice along the banks: its rim runs in long soft bays; first thin and clear, blue-green, then under snow. The water right before it is darker, so that the ice lies on top.
    if (ice > 0.0) { float bay = sin(at.x * 1.7 + 1.2 * sin(at.z * 1.1)) + sin(at.z * 2.1 + 1.4 * sin(at.x * 0.9 + 2.0)) + 0.45 * sin(at.x * 5.1 + at.z * 3.7), q = f.w + 0.055 * bay + 0.05 * (texture2D(ripple, at.xz * 0.11).z - 0.5) + 0.12 * g.x, px = fwidth(q) + 0.004, on = 1.0 - smoothstep(ice - px, ice + px, q), rim = smoothstep(ice - 0.13, ice - 0.07, q);
      c0 *= 1.0 - 0.35 * (1.0 - smoothstep(ice, ice + 0.10, q)) * (1.0 - on);
      vec3 lid = mix(snow * lum, mix(vec3(0.46, 0.68, 0.76), vec3(0.70, 0.86, 0.92), 1.0 - smoothstep(ice - 0.07, ice, q)) * lum, rim);
      if (g.w > 0.5) { float a1 = texture2D(ripple, at.xz * 0.045 + 0.2).z, a2 = texture2D(ripple, at.xz * 0.16).z, bare = 1.0 - smoothstep(0.44, 0.60, 0.65 * a1 + 0.35 * a2 + 0.10 * f.w), crack = cracks(at.xz, a2); vec3 up = vec3(0.0, 1.0, 0.0), rr = reflect(-v, up); float m = 0.05 + 0.6 * pow(1.0 - max(v.y, 0.03), 4.0);      // the frozen pond: clear ice with cracks, snow blown over parts of it
        vec3 glass = mix(vec3(0.42, 0.58, 0.66) * lum * (0.86 + 0.28 * a2), snow * lum, crack); lid = mix(lid, mix(glass, mix(low, high, clamp(rr.y, 0.0, 1.0)), m), bare); lid = mix(lid, vec3(0.24, 0.40, 0.46) * lum, 0.75 * smoothstep(ice - 0.24, ice, q)); }      // thin and dark towards the open water
      float lies = mix(smoothstep(0.0, 0.025, f.z), 1.0, g.w); c0 = mix(c0, lid * lies, on); alpha = mix(alpha, lies, on); }      // where it meets the bank it runs into the snow there
    gl_FragColor = vec4(mix(c0 / max(alpha, 0.001), fogColor, smoothstep(fogNear, fogFar, far)), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.a *= g.z; gl_FragColor.rgb *= gl_FragColor.a;
  }`;

// 可以改：每個季節水的顏色和結冰多少。ice 0 是沒有冰，1 是全部結冰。
export const WATER = {
  winter: { ice: 0.42, deep: [0.075, 0.13, 0.135], wood: [0.30, 0.34, 0.37], snow: [0.75, 0.80, 0.87] },
  autumn: { ice: 0, deep: [0.085, 0.135, 0.095], wood: [0.15, 0.135, 0.055], snow: [0.8, 0.86, 0.93] },
};

export function createWater({ land, scene, air }) {
  const pos = [], flow = [], more = [], idx = [], pools = [], way = [];
  const put = (x, z, level, T, side, share, white, rough, here = 1, lake = 0) => { pos.push(x, GROUND_Y + level, z); flow.push(T, side, level - land.y(x, z), share); more.push(white, rough, here, lake); return pos.length / 3 - 1; };
  // Where the brook comes into still water both are drawn, one fading into the other, and the ice keeps to the banks of both together.
  const round = ([x0, z0, a, b], x, z) => Math.hypot((x - x0) / a, (z - z0) / b), mouth = (x, z) => clamp(1 - Math.min(near(land.brook, x, z, 9).d, near(land.out, x, z, 9).d) / WIDE), still = (x, z) => clamp(1 - Math.min(round(POOL, x, z), round(POND, x, z))) * 2.2;
  // Still water: pool and pond. T counts from where the water comes in, so everything drifts away from there.
  for (const [[x0, z0, a, b], level, from, pace, rough, white, lake = 0] of [[POOL, LEVELS[0][1], FOOT, r => r / (0.75 / (1 + r * 0.35)), r => mix(1.5, 0.35, smoothstep(0.5, 3.5, r)), r => 0.95 - r * 0.75], [POND, LEVELS.at(-1)[1], [33, 30.2], r => r / 0.16, () => 0.22, () => 0, 1]]) {
    const first = pos.length / 3; for (let j = 0; j <= RINGS; j++) for (let i = 0; i < ROUND; i++) {
      const k = j / RINGS * 1.12, t = i / ROUND * 2 * Math.PI, x = x0 + a * k * Math.cos(t), z = z0 + b * k * Math.sin(t), dx = x - from[0], dz = z - from[1], r = Math.hypot(dx, dz); put(x, z, level, pace(r), Math.atan2(dx, dz) * Math.max(r, 0.4), Math.max(clamp(1 - k) * (lake ? 0.12 : 2.2), mouth(x, z)), Math.max(0, white(r)), rough(r), 1 - smoothstep(0.98, 1.11, k) * smoothstep(0, 0.1, mouth(x, z)), lake);
    }
    for (let j = 0; j < RINGS; j++) for (let i = 0; i < ROUND; i++) { const p = first + j * ROUND + i, q = first + j * ROUND + (i + 1) % ROUND; pools.push(p, q, p + ROUND, q, q + ROUND, p + ROUND); }
  }
  // Then what runs: a strip along each line, 5 mm lower, so that where they meet only the first is seen.
  const high = [[0, TOP - 0.1], [99, TOP - 0.1]], low = [[0, LEVELS.at(-1)[1]], [99, LEVELS.at(-1)[1]]];
  for (const [line, list, main] of [[land.brook, LEVELS, true], [land.top, high], [land.out, low]]) {
    let T = 0, last = -1, s = 0, trail = 0; const rows = [];
    while (s <= line.long) { rows.push(s); s += Math.abs(along(list, s + 0.35) - along(list, s - 0.35)) > 0.01 ? 0.13 : 0.45; }
    for (const [r, s] of rows.entries()) {
      let i = 1; while (i < line.length - 1 && line[i][2] < s) i++; const [ax, az, as] = line[i - 1], [bx, bz, bs] = line[i], t = clamp((s - as) / (bs - as || 1)), x = mix(ax, bx, t), z = mix(az, bz, t); let dx = line[Math.min(line.length - 1, i + 1)][0] - line[Math.max(0, i - 2)][0], dz = line[Math.min(line.length - 1, i + 1)][1] - line[Math.max(0, i - 2)][1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      const v = land.speed(list, s), fall = clamp((v - 0.35) / 0.55), foamy = trail = Math.max(fall, trail * Math.exp(-(r ? s - rows[r - 1] : 0) / 0.7)), level = along(list, s) - 0.005; if (r) T += (s - rows[r - 1]) / v; if (main) way.push([T, x, z, GROUND_Y + level, dx, dz, s]);
      if (round(POOL, x, z) < 0.8 || round(POND, x, z) < 0.8) { last = -1; continue; }
      const now = pos.length / 3; for (const k of ACROSS) { const a = x - dz * k * WIDE, b = z + dx * k * WIDE; put(a, b, level, T, k * WIDE, Math.max(clamp(1 - Math.abs(k)), still(a, b)), foamy * (1 - 0.35 * Math.abs(k)), 0.55 + 0.25 * fall, smoothstep(0.84, 0.97, Math.min(round(POOL, a, b), round(POND, a, b)))); }
      if (last >= 0) for (let c = 0; c + 1 < ACROSS.length; c++) idx.push(last + c, last + c + 1, now + c, last + c + 1, now + c + 1, now + c); last = now;
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, list, n] of [['position', pos, 3], ['flow', flow, 4], ['more', more, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, n)); g.setIndex([...idx, ...pools]);
  const three = () => ({ value: new THREE.Vector3() }), u = { time: outside.time, lum: outside.lum, sun: outside.sun, sunAt: outside.sunAt, ripple: { value: ripple() }, ice: { value: 0 }, deep: three(), wood: three(), snow: three(), low: air.low, mid: air.mid, high: air.high, glow: air.glow, way: air.way, ...shadeParts, wind: outside.wind, shady: outside.shady, sunny: outside.sunny, ...haze(scene) };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vertex, fragmentShader: pixel, transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 0 })); mesh.name = 'outdoor-water'; mesh.renderOrder = 1;
  // Where the ice of the pond bears somebody: all of it but where the brook runs in and out.
  const bears = (x, z) => u.ice.value > 0 && round(POND, x, z) < 1.02 && mouth(x, z) < 0.3;
  // Whether the picture shows ice or snow at this place instead of water. The same sum as in the shader above, so what looks like snow is snow to a foot too: no wading, no splashes, no wet clothes.
  const spots = u.ripple.value.image, blue = (a, b) => { const n = spots.width, at = v => { const p = (v - Math.floor(v)) * n - 0.5, i = Math.floor(p); return [(i + n) % n, (i + 1) % n, p - i]; }, [i, i2, s] = at(a), [j, j2, t] = at(b), get = (i, j) => spots.data[(j * n + i) * 4 + 2] / 255; return mix(mix(get(i, j), get(i2, j), s), mix(get(i, j2), get(i2, j2), s), t); };
  // How far inside the ice a place is, in the measure of `share`; 0 or less in open water.
  const inIce = (x, z) => {
    const w = u.ice.value > 0 && land.water(x, z); if (!w) return 0; const r = Math.hypot(x - FOOT[0], z - FOOT[1]), quick = w.what === 'brook' ? clamp((land.speed(LEVELS, w.s) - 0.35) / 0.55) * (1 - 0.35 * (1 - w.share)) : 0;
    const share = w.what === 'pool' ? Math.max(clamp(w.share) * 2.2, mouth(x, z)) : w.what === 'pond' ? Math.max(w.share * 0.12, mouth(x, z)) : Math.max(w.share, still(x, z)), white = w.what === 'pool' ? Math.max(0, 0.95 - r * 0.75) : quick;
    const bay = Math.sin(x * 1.7 + 1.2 * Math.sin(z * 1.1)) + Math.sin(z * 2.1 + 1.4 * Math.sin(x * 0.9 + 2)) + 0.45 * Math.sin(x * 5.1 + z * 3.7);
    return u.ice.value - (share + 0.055 * bay + 0.05 * (blue(x * 0.11, z * 0.11) - 0.5) + 0.12 * white);
  };
  const lid = (x, z) => bears(x, z) || inIce(x, z) > 0;
  // What a foot stands on there: the ice, not the bed below it. At its rim it slopes down into the water within a hand's breadth or two, so that one wades out of deep water instead of jumping up on the ice.
  // 可以改：RIM 是冰的邊緣有多寬的斜坡，越大越緩。
  const RIM = 0.14, tread = (x, z) => { const w = u.ice.value > 0 && land.water(x, z); if (!w) return null; if (bears(x, z)) return GROUND_Y + w.level + 0.01; const k = inIce(x, z); return k > 0 ? GROUND_Y + w.level + 0.01 - w.deep * (1 - smoothstep(0, RIM, k)) : null; };
  return {
    mesh, way, u, bears, lid, tread,
    dress(name) { const w = WATER[name]; u.ice.value = w.ice; for (const k of ['deep', 'wood', 'snow']) u[k].value.set(...w[k]); },
    flow(x, z) { const w = lid(x, z) ? null : land.water(x, z); return w && { fx: w.fx, fz: w.fz, y: GROUND_Y + w.level, deep: w.deep, share: w.share, what: w.what }; },
  };
}
