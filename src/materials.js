// 屋子的材質：木頭、石頭、布料怎麼上色和受光。
// Every texture is painted here when the page opens, so there are no image files.
// Each one repeats seamlessly; SIZE says how many metres one repeat covers.
import * as THREE from 'three';
import { PAINT, fill, noise, rnd } from './paint.js';
import { later } from './painting.js';
import { FULL } from './sky/sun.js';
import { DUSK_SKY } from './sky/times.js';

const N = 256, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const show = (d, w, h) => { const c = canvas(w, h); c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); return c; };
function books() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#1c130d'; g.fillRect(0, 0, 1024, 256);
  const pal = ['#7a2e22', '#2e4637', '#2b3c55', '#8a6a34', '#5a3a28', '#c8b48c', '#6e2f3c', '#3c3a36', '#a4622f'];
  for (let x = 0; x < 1018;) {
    if (rnd() < 0.05) { x += 20 + rnd() * 30; continue; }
    const w = Math.min(1024 - x, 12 + rnd() * 20), h = 165 + rnd() * 80; g.fillStyle = pal[rnd() * pal.length | 0]; g.fillRect(x, 256 - h, w - 1, h);
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 1, 256 - h, 2, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w - 4, 256 - h, 3, h);
    g.fillStyle = 'rgba(226,190,110,.75)'; const y = 256 - h + 18 + rnd() * 20; g.fillRect(x + 3, y, w - 8, 3); g.fillRect(x + 3, y + 26, w - 8, 3); if (rnd() < 0.5) g.fillRect(x + 3, 232, w - 8, 3);
    x += w;
  }
  return c;
}
function picture() {                                  // hills, pines and a lake
  const c = document.createElement('canvas'); c.width = 512; c.height = 360; const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 220);
  s.addColorStop(0, '#8d9aa0'); s.addColorStop(1, '#e8cfa4'); g.fillStyle = s; g.fillRect(0, 0, 512, 360);
  [['#8b8f8e', 130, 60], ['#66706c', 165, 40], ['#46554c', 195, 26]].forEach(([k, y, a], i) => { g.fillStyle = k; g.beginPath(); g.moveTo(0, 360); for (let x = 0; x <= 512; x += 4) g.lineTo(x, y - a * Math.abs(Math.sin(x * 0.008 * (i + 1) + i * 2)) - noise(x / 512, 0.3, 24, 4, i) * 14); g.lineTo(512, 360); g.fill(); });
  g.fillStyle = '#a9b3ad'; g.beginPath(); g.ellipse(290, 290, 210, 46, 0, 0, 7); g.fill(); g.fillStyle = '#d9c7a0'; g.fillRect(200, 280, 170, 5); g.fillStyle = '#2f3f35';
  for (let i = 0; i < 26; i++) { const x = i < 15 ? rnd() * 170 : 380 + rnd() * 130, y = 265 + rnd() * 80, h = 60 + rnd() * 70; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x, y - h + j * h * 0.18); g.lineTo(x - h * (0.09 + j * 0.05), y - h + (j + 1.6) * h * 0.22); g.lineTo(x + h * (0.09 + j * 0.05), y - h + (j + 1.6) * h * 0.22); g.fill(); } }
  return c;
}
const DRAWN = { books, picture };                   // drawn at once, with a brush

export const clock = { flicker: { value: 1 }, dots: { value: 1 } };     // dots: how large soft points are drawn, for a picture of another size than the screen
// The time of day (src/sky/sky.js). sky, morning and noon: what the open sky and the sun add to the baked light, which is that of dusk. pane: how bright a window is.
export const daylight = { sky: { value: new THREE.Vector3() }, morning: { value: new THREE.Vector3() }, noon: { value: new THREE.Vector3() }, pane: { value: new THREE.Vector3(1, 1, 1) } };
export const DAY = { vertex: 'attribute vec4 day; varying vec3 vDay;', read: 'vDay = day.xyz;', fragment: 'varying vec3 vDay; uniform vec3 daySky, dayMorning, dayNoon, dayPane;',
  // What is darker than dusk takes light away: only as much as came straight from the sky, and never a greater share than the sky itself has lost, so lamplight keeps its colour.
  add: `{ vec3 d = vDay * vDay * ${FULL.toFixed(1)}, less = min(daySky, 0.0); e.rgb = max(e.rgb * (1.0 + less / vec3(${DUSK_SKY.join()})), e.rgb + less * min(d.x, d.x * d.x)) + d.x * max(daySky, 0.0) + d.y * dayMorning + d.z * dayNoon; }`,
  uniforms(s) { s.uniforms.daySky = daylight.sky; s.uniforms.dayMorning = daylight.morning; s.uniforms.dayNoon = daylight.noon; s.uniforms.dayPane = daylight.pane; } };
// Reads the baked light: three parts lamp and sky colour, one part fire. centroid: a surface seen nearly edge-on would otherwise get dark dots along its rim.
export function lit(material, range) {
  material.onBeforeCompile = s => {
    s.uniforms.flicker = clock.flicker; DAY.uniforms(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 light; centroid varying vec4 vLight; ' + DAY.vertex).replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light; ' + DAY.read);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\ncentroid varying vec4 vLight; uniform float flicker; ' + DAY.fragment)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 e = vLight * vLight * ${range.toFixed(1)}; ${DAY.add}\ndiffuseColor.rgb *= e.rgb + e.a * flicker * vec3(1.0, 0.45, 0.17);`);
  };
  return material;
}
export function createMaterial(name, range, sharp) {
  if (name === 'glass') return new THREE.MeshBasicMaterial({ color: 0x9fc3e6, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  if (name === 'contact') {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 0.62], [0.5, 0.5], [0.72, 0.22], [1, 0]]) r.addColorStop(at, `rgba(30,16,8,${a})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  if (name === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(4, 3.4, 2.6) });
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (name === 'shade') { m.color.setRGB(2.1, 1.6, 1.1); m.side = THREE.DoubleSide; return m; }
  if (name === 'metal') m.side = THREE.DoubleSide;
  const p = PAINT[name], drawn = DRAWN[name];
  if (p || drawn) {
    const t = new THREE.CanvasTexture(drawn ? drawn() : show(fill(name, 16, 16), 16, 16)), w = p?.[2] ?? N, h = p?.[3] ?? N;
    if (p) later({ from: 'house', name, w, h, put(d) { t.dispose(); t.image = show(d, w, h); t.needsUpdate = true; } });
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / (p?.[0] ?? 1)); t.anisotropy = sharp; m.map = t;
  }
  return lit(m, range);
}
