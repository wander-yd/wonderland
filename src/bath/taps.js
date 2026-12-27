// 洗手盆和廚房的水龍頭：開水、關水，水柱和盆底的水。
// The taps of the washbasins and the kitchen: the jet, the thin water in the bowl, and the handle that turns. The tubs have their own (water.js).
//
//   const taps = createTaps({ scene, moving, lit })    lit(p): the light at a point, as a colour
//   taps.toggle(q)           opens or shuts one of taps.list: { id, f, y, on, hand, mouth }
//   taps.update(dt, p)       says how loud the water is where you are, 0 to 1
import * as THREE from 'three';
import { furniture, FLOOR_Y } from '../layout.js';
import { tapOf } from './basin.js';
import { tap as kitchen } from '../kitchen/kitchen.js';

// 可以改：JET 是水柱多粗（公尺），FORGOT 是沒人在旁邊時多少秒後自己關上。
const JET = 0.0075, FORGOT = 40, FAR = 6;
const lift = ([a, b, c], y) => [a, b + y, c];
export const tapList = () => [...furniture.filter(f => f.k === 'basin').map(f => ({ ...tapOf(f), id: f.id, y: FLOOR_Y[f.f] })), { ...kitchen, id: 'kitchen', y: 0 }]
  .map(({ id, y, mouth, drain, hand }) => ({ id, y, mouth: lift(mouth, y), drain: lift(drain, y), hand: lift(hand, y), on: false }));

const film = 'varying vec2 at; uniform float time, amount; uniform vec3 light; void main(){ float l = length(at), a = atan(at.y, at.x); float w = sin(l * 190.0 - time * 26.0 + sin(a * 5.0 + time * 7.0) * 0.8) * exp(-l * 26.0) + 0.35 * sin(l * 90.0 - time * 11.0 + a * 3.0); float edge = smoothstep(0.1, 0.055, l + 0.008 * sin(a * 4.0 + time * 3.0)); gl_FragColor = vec4(light * (vec3(0.72, 0.9, 0.96) + max(w, 0.0) * 0.6), edge * amount * (0.1 + 0.42 * max(w, 0.0)));\n#include <colorspace_fragment>\n}';
export function createTaps({ scene, moving, lit, list = tapList() }) {
  const time = { value: 0 };
  for (const q of list) {
    q.jet = new THREE.Mesh(new THREE.CylinderGeometry(JET, JET * 0.72, 1, 8, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false })); q.jet.position.set(...q.mouth); q.jet.name = 'jet-' + q.id; q.jet.renderOrder = 2;
    q.film = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { time, amount: { value: 0 }, light: { value: new THREE.Color() } }, vertexShader: 'varying vec2 at; void main(){ at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: film, transparent: true, depthWrite: false, toneMapped: false }));
    q.film.position.set(q.drain[0], q.drain[1] + 0.006, q.drain[2]); q.film.renderOrder = 1; q.jet.visible = q.film.visible = false; q.run = 0; q.alone = 0; scene.add(q.jet, q.film);
  }
  const shine = q => { const c = lit([q.mouth[0], q.mouth[1] + 0.1, q.mouth[2]]); q.jet.material.color.setRGB(0.7, 0.85, 0.9).multiply(c); q.film.material.uniforms.light.value.copy(c); };
  const taps = {
    list,
    toggle(q, on = !q.on) { if (on === q.on) return; q.on = on; q.alone = 0; if (on) shine(q); moving?.go('warm:' + q.id, { turn: [0, on ? -1.35 : 0, 0] }, 0.28); },
    forget() { for (const q of list) if (q.on) shine(q); }, reset() { for (const q of list) taps.toggle(q, false); },
    update(dt, p) {
      time.value += dt; let loud = 0;
      for (const q of list) {
        q.run = Math.max(0, Math.min(1, q.run + (q.on ? dt / 0.18 : -dt / 0.12))); if (!q.run) { q.jet.visible = q.film.visible = false; continue; }
        const far = Math.hypot(p.x - q.mouth[0], p.z - q.mouth[2]) + Math.abs(p.y - q.y) * 3; if (q.on && far > 4 && (q.alone += dt) > FORGOT) taps.toggle(q, false); else if (far <= 4) q.alone = 0;
        const tall = q.mouth[1] - q.drain[1]; q.jet.visible = q.film.visible = far < FAR; q.jet.scale.set(q.run, tall * (q.on ? q.run : 1), q.run); if (!q.on) q.jet.position.y = q.mouth[1] - tall * (1 - q.run) * 0.5; else q.jet.position.y = q.mouth[1]; q.film.material.uniforms.amount.value = q.run;
        loud = Math.max(loud, 0.55 * q.run / (1 + (far / 1.3) ** 2));
      }
      return loud;
    },
  };
  return taps;
}
