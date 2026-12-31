// 爐子上的紅鍋：鍋裏面、湯、浮在湯上的菜和湯勺。這裏只管它們怎麼動、怎麼畫，手在 cook.js。
// The red pot from inside: its wall, the soup that turns with the ladle and comes to rest again, what floats in it, and the ladle. The hands are in cook.js.
//   const pot = createPot({ scene, light, lit })      light: src/cutting/light.js. lit(p): how bright it is at a place
//   pot.lift(k)                  how far the lid is off, 0 to 1: only then is there an inside to be seen
//   pot.add(pieces)              slices fall in: [{ mesh, veg }], each where it is now
//   pot.stir(x, z, on, dt, handle)      where the ladle is, metres from the middle, whether it is in the soup, and where its handle comes out of it
//   pot.step(dt, { heat, near })      pot.empty()      pot.spin: how fast the soup turns, radians a second
import * as THREE from 'three';
import { clamp } from '../maths.js';
import { burners } from '../kitchen/kitchen.js';
import { built, vegetable } from '../cutting/look.js';

const { at: [BX, BY, BZ] } = burners[0];
// 可以改：DEEP 湯面離鍋底多高（公尺）。
export const POT = { x: BX + 0.02, y: BY + 0.018, z: BZ, high: 0.124, wide: 0.118 }, DEEP = 0.078;
// 可以改：DRAG 湯多快跟上湯勺，CALM 停手後幾秒慢下來；MOST 最多浮着幾片，再多的會沉下去；FALL 菜掉進湯裏要幾秒。
const DRAG = 1.6, CALM = 1.5, MOST = 24, FALL = 0.32;
// 可以改：BROTH 清湯的顏色，加了菜以後慢慢變成 CARROT 或 MUSHROOM 的顏色（紅、綠、藍，0 到 1）。
const BROTH = [0.62, 0.40, 0.14], COLOURS = { carrot: [0.80, 0.34, 0.06], mushroom: [0.52, 0.36, 0.20] };

const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const VERTEX = 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// The soup: streaks and drops of fat that turn with it, small bubbles when it is warm, a darker rim. Seen from above, so its own shape is a flat disc.
const SOUP = `varying vec3 p; uniform vec3 light, colour; uniform float turned, spin, time, heat, wide; uniform vec3 ladle; ${NOISE}
  void main(){
    float r = length(p.xz) / wide, a = -turned - spin * 0.10 * (1.0 - r), c = cos(a), s = sin(a); vec2 q = mat2(c, s, -s, c) * p.xz;
    float cloud = noise(q * 42.0) * 0.6 + noise(q * 95.0 + 7.0) * 0.4; vec3 col = colour * (0.86 + 0.30 * cloud);
    vec2 cell = q * 72.0, i = floor(cell), f = fract(cell) - 0.5; float big = hash(i + 3.0), d = length(f - (vec2(hash(i), hash(i + 9.0)) - 0.5) * 0.4), size = 0.05 + 0.26 * hash(i + 13.0), drop = step(0.72, big) * (0.35 + 0.65 * hash(i + 21.0));
    col = mix(col, colour * 1.35 + 0.05, drop * smoothstep(size, size - 0.05, d) * 0.40); col += drop * smoothstep(0.05, 0.0, abs(d - size)) * 0.10;
    float t = time * 1.4, b = 0.0; for (int k = 0; k < 2; k++) { vec2 g = p.xz * (60.0 + 34.0 * float(k)) + float(k) * 5.0, j = floor(g), h = fract(g) - 0.5; float one = hash(j + float(k) * 17.0), age = fract(t * (0.5 + one) + one * 9.0); b += step(1.0 - 0.45 * heat, hash(j + floor(t * (0.5 + one) + one * 9.0) * 3.1)) * smoothstep(0.07, 0.0, abs(length(h) - 0.34 * age)) * (1.0 - age); }
    col += b * heat * 0.22;
    float wake = length(p.xz - ladle.xy); col *= 1.0 - 0.35 * ladle.z * smoothstep(0.055, 0.02, wake); col += ladle.z * 0.07 * min(1.0, abs(spin) * 0.5) * smoothstep(0.010, 0.0, abs(wake - 0.045));
    float shine = smoothstep(0.55, 0.95, noise(q * 26.0 + 20.0)) * smoothstep(0.10, 0.0, length(p.xz - vec2(0.045, 0.0))) * 0.20;
    gl_FragColor = vec4((col * smoothstep(1.02, 0.80, r) * 0.55 + col * 0.45 + shine) * light, 1.0);
    #include <colorspace_fragment>
  }`;
const WALL = `varying vec3 p; uniform vec3 light; uniform float deep, high; ${NOISE}
  void main(){ float k = clamp((p.y - deep) / (high - deep), 0.0, 1.0), a = atan(p.z, p.x); vec3 col = mix(vec3(0.56, 0.50, 0.40), vec3(0.84, 0.80, 0.70), k) * (0.80 + 0.20 * cos(a)); col *= 0.94 + 0.06 * noise(vec2(a * 9.0, p.y * 200.0)); gl_FragColor = vec4(col * light, 1.0);
    #include <colorspace_fragment>
  }`;

// Its own numbers: 0 is the bottom of the bowl, the handle goes up along y beside it, at x = SIDE.
export const LADLE = { side: 0.034, long: 0.285 };
function ladle() { return built(k => { k.turn(0, 0, 0, [[0, 0], [0.017, 0.003], [0.029, 0.013], [0.034, 0.027], [0.0305, 0.027], [0.026, 0.016], [0.015, 0.007], [0, 0.005]], 'k-wood', 0xa87b4e, 22); k.rod([[0.030, 0.018, 0], [0.0335, 0.045, 0], [LADLE.side, 0.09, 0], [LADLE.side, 0.20, 0], [LADLE.side, LADLE.long, 0]], 0.0085, 'k-wood', 0xa87b4e, { n: 10, smooth: 4 }); k.ball(LADLE.side, LADLE.long, 0, 0.0105, 'k-wood', 0xa87b4e, 0.9); }); }

export function createPot({ scene, light, lit = () => null }) {
  const group = new THREE.Group(), seen = { value: new THREE.Color(0.8, 0.8, 0.8) }, u = { light: seen, colour: { value: new THREE.Vector3(...BROTH) }, turned: { value: 0 }, spin: { value: 0 }, time: { value: 0 }, heat: { value: 0 }, wide: { value: POT.wide }, ladle: { value: new THREE.Vector3() } };
  group.name = 'pot'; group.position.set(POT.x, POT.y, POT.z); scene.add(group);
  const wall = new THREE.Mesh(new THREE.LatheGeometry([[0.104, 0.010], [0.115, 0.022], [POT.wide, POT.high - 0.004], [0.1225, POT.high + 0.0008], [0.130, POT.high]].map(p => new THREE.Vector2(...p)), 40), new THREE.ShaderMaterial({ uniforms: { light: seen, deep: { value: DEEP }, high: { value: POT.high } }, vertexShader: VERTEX, fragmentShader: WALL, side: THREE.DoubleSide }));
  const soup = new THREE.Mesh(new THREE.CircleGeometry(POT.wide, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTEX, fragmentShader: SOUP })); soup.position.y = DEEP; group.add(wall, soup); wall.visible = soup.visible = false;
  const tool = ladle(), inside = new THREE.Group(); group.add(inside); scene.add(tool); tool.name = 'ladle'; for (const m of tool.children) light.ready(m.geometry);
  const pieces = [], colour = new THREE.Vector3(...BROTH), to = new THREE.Vector3(), v = new THREE.Vector3(), flat = new THREE.Quaternion(), q = new THREE.Quaternion(), e = new THREE.Euler(), before = new THREE.Vector2(); let wait = 0, was = '', many = 0, dipped = false, spin = 0, turned = 0, open = 0, hand = null;
  const drop = p => { p.m.removeFromParent(); p.m.geometry.dispose(); if (!pieces.some(o => o !== p && o.m.material === p.m.material)) { p.m.material.userData.off?.(); p.m.material.dispose(); } };
  function shine() { tool.updateWorldMatrix(true, true); for (const m of tool.children) light.lay(m.geometry, m.matrixWorld, () => 0.95); for (const p of pieces) { p.m.updateWorldMatrix(true, false); light.lay(p.m.geometry, p.m.matrixWorld, () => 0.62); } }
  const pot = {
    group, tool, pieces, get spin() { return spin; }, get turned() { return turned; }, shine,
    show(yes) { group.visible = tool.visible = yes; },
    lift(k) { open = k; wall.visible = soup.visible = inside.visible = k > 0; },
    add(list) {
      const mats = new Map(); for (const { mesh: m, veg } of list) {
        if (!mats.has(veg)) mats.set(veg, vegetable(veg)); m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center.clone(); m.geometry.translate(-c.x, -c.y, -c.z); m.geometry.computeBoundingSphere(); m.material = mats.get(veg); m.updateWorldMatrix(true, false); c.applyMatrix4(m.matrixWorld);
        inside.updateWorldMatrix(true, false); inside.attach(m); m.position.copy(inside.worldToLocal(c)); const i = many++; pieces.push({ m, i, kind: veg.kind, t: 0, from: m.position.clone(), way: m.quaternion.clone(), r: 0.088 * Math.sqrt((i % MOST + 0.5) / MOST), a: i * 2.39996 - turned, push: new THREE.Vector2(), sunk: 0, wait: i % 9 * 0.045, size: m.geometry.boundingSphere.radius, tilt: [(i * 7 % 5 - 2) * 0.05, (i * 3 % 7 - 3) * 0.04] });
      }
      const kinds = pieces.map(p => COLOURS[p.kind]), k = Math.min(0.75, kinds.length / 24); colour.set(...BROTH); if (kinds.length) { to.set(0, 0, 0); for (const c of kinds) to.add(v.set(...c)); colour.lerp(to.divideScalar(kinds.length), k); }
      pieces.slice(0, Math.max(0, pieces.length - MOST)).forEach(p => { p.sunk ||= 1e-6; }); shine();
    },
    // The ladle draws the soup round with it.
    stir(x, z, on, dt, handle) { hand = on ? handle : null; if (on && dipped && dt > 0) { const r2 = x * x + z * z, w = (before.x * z - before.y * x) / dt; spin += (clamp(w / Math.max(r2, 0.0016), -7, 7) - spin) * (1 - Math.exp(-dt * DRAG * clamp(r2 / 0.0020))); spin *= Math.exp(-dt / CALM * (1 - clamp(r2 / 0.0020))); } before.set(x, z); dipped = on; u.ladle.value.set(x, z, on ? 1 : 0); },
    empty() { pieces.splice(0).forEach(drop); many = 0; spin = 0; colour.set(...BROTH); u.colour.value.copy(colour); },
    step(dt, { heat = 0, near = true } = {}) {
      if ((wait -= dt) <= 0 && near) { wait = 0.5; const c = lit([POT.x, POT.y + 0.15, POT.z]); if (c) seen.value.copy(c); const now = light.key(); if (now !== was) { was = now; shine(); } }
      if (!open && !pieces.length || !near) { spin = 0; return; } u.time.value += dt; if (!dipped) spin *= Math.exp(-dt / CALM); if (Math.abs(spin) < 0.01) spin = 0; turned += spin * dt; u.turned.value = turned; u.spin.value = spin; u.heat.value = heat; u.colour.value.lerp(colour, 1 - Math.exp(-dt / 6));
      const { x, y: z, z: on } = u.ladle.value; let landed = false;
      for (const p of [...pieces]) {
        if (p.wait > 0) { p.wait -= dt; p.m.position.copy(p.from); continue; } if (p.t < 1) { p.t = Math.min(1, p.t + dt / FALL); landed ||= p.t === 1; if (p.t === 1) pot.plop?.(p); }
        if (p.sunk && p.t === 1) { p.sunk += dt / 1.5; if (p.sunk >= 1) { pieces.splice(pieces.indexOf(p), 1); drop(p); continue; } }
        const a = p.a + turned, px = Math.cos(a) * p.r, pz = Math.sin(a) * p.r, dx = px - x, dz = pz - z, d = Math.hypot(dx, dz) || 1e-3, shove = on && p.t === 1 ? Math.max(0, 0.050 - d) : 0, hx = hand ? px - hand.x : 1, hz = hand ? pz - hand.z : 0, h = Math.hypot(hx, hz) || 1e-3, away = hand && p.t === 1 ? Math.max(0, p.size + 0.011 - h) : 0; p.push.x += (dx / d * shove + hx / h * away - p.push.x) * (1 - Math.exp(-dt * 9)); p.push.y += (dz / d * shove + hz / h * away - p.push.y) * (1 - Math.exp(-dt * 9));
        v.set(px + p.push.x, DEEP + 0.0015 + p.i % 3 * 0.0022 + 0.0012 * heat * Math.sin(u.time.value * 3 + p.i) - 0.03 * p.sunk, pz + p.push.y); const r = Math.hypot(v.x, v.z), most = 0.113 - p.size; if (r > most) { v.x *= most / r; v.z *= most / r; }
        q.setFromEuler(e.set(p.tilt[0], -a, Math.PI / 2 + p.tilt[1], 'YXZ')); const k = p.t; if (k < 1) { p.m.position.set(p.from.x + (v.x - p.from.x) * k, p.from.y + (v.y - p.from.y) * k * k, p.from.z + (v.z - p.from.z) * k); p.m.quaternion.copy(p.way).slerp(q, k); } else { p.m.position.copy(v); p.m.quaternion.copy(q); }
      }
      if (landed) shine();
    },
  };
  return pot;
}
