// 把形狀變成真正的 3D 物件，並加上事先算好的燈光。
// Turns the shapes into meshes and gives them their baked light.
import * as THREE from 'three';
import { clock, createMaterial } from './materials.js';
import { isSkin, skin } from './kitchen/surface.js';
import { RANGE } from './light.js';
import { bytes as unpack } from './bytes.js';
import { mixInto } from './lamps/mix.js';
import data, { count } from './light-data.js';
import { MOST } from './veil.js';
import { layered, spread, veil } from './layers.js';
import LAYERS from './layers-data.js';

const DARK = new Set(['glass', 'glow', 'contact']), made = new Map();
const material = (name, sharp) => made.get(name) ?? made.set(name, layered(isSkin(name) ? skin(name, sharp) : createMaterial(name, RANGE, sharp))).get(name);   // one of each, shared

// light: { data, count }, four bytes for each vertex. layers: a name in src/layers-data.js, for which surface lies on which.
export function drawShapes({ groups, hung = [] }, sharp, { data, count }, layers) {
  const group = new THREE.Group(), bytes = unpack(data), lights = [];
  const total = Object.entries(groups).reduce((n, [k, g]) => n + (DARK.has(k) ? 0 : g.pos.length / 3), 0), fits = total === count;
  if (!fits) console.warn('The light is out of date. Run "npm run bake".');
  let at = 0;
  for (const [name, g] of Object.entries(groups)) {
    const n = g.pos.length / 3, b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
    b.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
    b.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 3));
    if (isSkin(name)) b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
    if (!DARK.has(name)) {
      const a = new THREE.BufferAttribute(fits ? bytes.slice(at * 4, (at + n) * 4) : new Uint8Array(n * 4).fill(90), 4, true);
      b.setAttribute('light', a); lights.push({ a, from: at, to: at + n }); at += n;
    }
    b.setAttribute('layer', new THREE.BufferAttribute(spread(LAYERS[layers]?.[name] ?? [], g.nor, hung.filter(h => h.mat === name)), 4));
    b.setIndex(g.idx);
    const m = new THREE.Mesh(b, material(name, sharp)); m.name = name; m.userData.shared = true;
    if (name === 'glass') m.renderOrder = 2;
    group.add(m);
  }
  group.userData.lights = lights; return group;
}

const BIG = new Set(['plaster', 'ceiling', 'floor']);      // drawn first, because they cover the most
// The house, and a way to change its light: relight for a room's look, mix.switch for the lamps.
export function drawHouse(house, sharp) {
  const group = drawShapes(house, sharp, { data, count }, 'house'), mix = mixInto(group.userData.lights, unpack(data));
  for (const m of group.children) if (BIG.has(m.name)) m.renderOrder = -2;
  return { group, mix, relight: mix.relight };
}

// The lamps themselves, lit or dark: bulbs and shades have no baked light, so their colour is turned down. marks: see lampShapes in src/house.js.
const DIM = { glow: 0.01, shade: 0.022 };
export function dimmer(group, groups, marks) {
  return (s, on) => { for (const { s: mine, mat, from, to } of marks) if (mine === s) { const a = group.children.find(m => m.name === mat).geometry.attributes.color, k = on ? 1 : DIM[mat]; for (let i = from * 3; i < to * 3; i++) a.array[i] = groups[mat].col[i] * k; a.needsUpdate = true; } };
}

// Soft light around each lamp, and the tiny string lights.
export function drawGlows(house) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.42)'); r.addColorStop(0.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c), group = new THREE.Group();
  const points = (list, size, k) => {
    if (!list.length) return;
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(p => p.slice(0, 3)), 3)); b.setAttribute('size', new THREE.Float32BufferAttribute(list.map(p => p[3] ?? size), 1));
    const m = new THREE.PointsMaterial({ map, size: 1, color: new THREE.Color(1 * k, 0.6 * k, 0.26 * k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    m.onBeforeCompile = s => { s.uniforms.dots = clock.dots; s.uniforms.veil = veil; s.vertexShader = s.vertexShader.replace('uniform float size;', `attribute float size; uniform float dots; uniform vec3 veil[${MOST}];`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz *= 1.0 - min(0.5, (0.12 + size * 0.2) / max(0.3, -mvPosition.z)); gl_Position = projectionMatrix * mvPosition;').replace('#include <logdepthbuf_vertex>', `gl_PointSize *= dots; for (int i = 0; i < ${MOST}; i++) if (distance(position.xz, veil[i].xy) < 0.1) gl_PointSize *= 1.0 - veil[i].z;\n#include <logdepthbuf_vertex>`); };
    const p = new THREE.Points(b, m); p.renderOrder = 3; group.add(p);
  };
  // Each glow knows its lamp. One that is off waits far below.
  points(house.glows, 1, 1.5); const lit = house.glows.length ? group.children[0].geometry.attributes.position : null;
  group.userData.lamp = (s, on) => { house.glows.forEach((g, i) => { if (g[4] === s) lit.setY(i, on ? g[1] : -999); }); if (lit) lit.needsUpdate = true; };
  points(house.strings, 0.17, 2.2);
  return group;
}

// Flames: three crossed sheets whose shape moves upward.
export function drawFire(at) {
  const time = { value: 0 }, m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 u; uniform float time;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float x = (u.x - 0.5) * 2.0, y = u.y;
        float a = n(vec2(u.x * 5.0, y * 2.6 - time * 1.9)) * 0.65 + n(vec2(u.x * 11.0, y * 5.0 - time * 3.1)) * 0.35;
        float s = smoothstep(0.0, 0.5, (1.0 - x * x) * (0.55 + 0.7 * a) - y * 1.05);
        vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.22), smoothstep(0.15, 0.95, s * (1.15 - y * 0.6)));
        gl_FragColor = vec4(c * s * 1.7, s);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const g = new THREE.Group();
  for (const [dx, w, h] of [[-0.06, 0.95, 0.6], [0.06, 0.75, 0.5]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.rotation.y = Math.PI / 2; p.position.set(dx, h / 2, 0); g.add(p); }
  for (const e of [-0.2, 0.2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.45), m); p.position.set(0, 0.22, e); g.add(p); }
  g.position.set(...at); g.renderOrder = 3; return { group: g, time };
}
