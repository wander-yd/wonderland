// 爐火、水壺和鍋：開火、燒滾、冒煙。
// The stove: small blue flames, a kettle that boils, whistles and steams, and a pot that steams.
//
//   const stove = createStove({ scene, moving, heard, stands })    stands(): whether the pots are there; a low setting leaves them out
//   stove.toggle(q)     lights or shuts one of stove.list: { id, at, hand, on, heat }
//   stove.step(dt, p)   p: where you are, or where you look from while observing
import * as THREE from 'three';
import { burners } from './kitchen.js';
import { smooth } from '../maths.js';

// 可以改：BOIL 是幾秒燒滾，COOL 是幾秒變涼，FORGOT 是沒人在旁邊時幾秒後自己關火，WHISTLE 是每隔幾秒響一次。
const BOIL = 24, COOL = 40, FORGOT = 90, WHISTLE = 11;
const FAR = 7, TONGUES = 22, PUFFS = 9;

const flameV = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const flameF = `varying vec2 u; uniform float time, power;
  void main(){ float a = u.x * ${TONGUES}.0, one = floor(a), x = (fract(a) - 0.5) * 2.0, wave = 0.82 + 0.13 * sin(time * 17.0 + one * 2.4) + 0.05 * sin(time * 41.0 + one * 5.1), y = u.y / wave;
    float s = smoothstep(0.0, 0.35, (1.0 - x * x) - y * 1.02) * power; vec3 c = mix(vec3(0.10, 0.28, 1.0), vec3(0.45, 0.62, 1.0), smoothstep(0.55, 0.1, y)); c = mix(c, vec3(1.0, 0.62, 0.3), smoothstep(0.72, 1.0, y) * 0.5);
    gl_FragColor = vec4(c * s * 0.9, s); }`;
const steamV = `attribute float one; varying vec2 u; varying float life; uniform float time, amount;
  void main(){ u = uv; life = fract(time * 0.34 + one * 0.618); float grow = 0.022 + 0.085 * life, turn = one * 2.4; vec3 at = vec3(sin(one * 5.0 + life * 3.0) * 0.03 * life + 0.02 * life, life * (0.2 + 0.2 * amount), cos(one * 3.7 + life * 2.6) * 0.03 * life);
    vec4 v = modelViewMatrix * vec4(at, 1.0); vec2 q = (uv - 0.5) * 2.0 * grow; v.xy += vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn)); gl_Position = projectionMatrix * v; }`;
const steamF = `varying vec2 u; varying float life; uniform float amount; uniform vec3 light;
  void main(){ float r = length(u - 0.5) * 2.0, a = smoothstep(1.0, 0.1, r) * smoothstep(0.0, 0.05, life) * (1.0 - life) * 0.32 * amount; if (a < 0.004) discard; gl_FragColor = vec4(light, a);\n#include <colorspace_fragment>\n}`;

export function createStove({ scene, moving, lit = () => null, heard = () => {}, stands = () => true, list = burners.map(q => ({ ...q })) }) {
  const time = { value: 0 }, ring = new THREE.CylinderGeometry(0.062, 0.04, 0.03, TONGUES * 2, 1, true).translate(0, 0.011, 0), sheet = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1);
  sheet.index = plane.index; for (const k of ['position', 'uv']) sheet.setAttribute(k, plane.attributes[k]); sheet.setAttribute('one', new THREE.InstancedBufferAttribute(Float32Array.from({ length: PUFFS }, (_, i) => i), 1)); sheet.instanceCount = PUFFS; sheet.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.4);
  for (const q of list) {
    Object.assign(q, { on: false, heat: 0, alone: 0, power: 0, next: 0 });
    q.flame = new THREE.Mesh(ring, new THREE.ShaderMaterial({ uniforms: { time, power: { value: 0 } }, vertexShader: flameV, fragmentShader: flameF, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); q.flame.position.set(...q.at); q.flame.renderOrder = 3; q.flame.visible = false; scene.add(q.flame);
    if (!q.steam) continue;
    q.cloud = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ uniforms: { time, amount: { value: 0 }, light: { value: new THREE.Color(0.8, 0.8, 0.8) } }, vertexShader: steamV, fragmentShader: steamF, transparent: true, depthWrite: false })); q.cloud.position.set(...q.steam); q.cloud.renderOrder = 3; q.cloud.visible = false; scene.add(q.cloud);
  }
  const shine = q => { const c = q.cloud && lit(q.steam); if (c) q.cloud.material.uniforms.light.value.copy(c).multiplyScalar(0.9); };
  const stove = {
    list,
    toggle(q, on = !q.on) { if (on === q.on) return; q.on = on; q.alone = 0; if (on) shine(q); moving?.go('knob:' + q.knob, { turn: [on ? -1.5 : 0, 0, 0] }, 0.25); },
    forget() { for (const q of list) shine(q); }, reset() { for (const q of list) stove.toggle(q, false); },
    step(dt, p) {
      time.value += dt;
      for (const q of list) {
        const far = Math.hypot(p.x - q.at[0], p.z - q.at[2]) + Math.abs(p.y) * 3; if (q.on && far > 5 && (q.alone += dt) > FORGOT) stove.toggle(q, false); else if (far <= 5) q.alone = 0;
        q.power = Math.max(0, Math.min(1, q.power + (q.on ? dt / 0.25 : -dt / 0.15))); q.flame.visible = q.power > 0 && far < FAR; q.flame.material.uniforms.power.value = q.power;
        q.heat = Math.max(0, Math.min(1, q.heat + (q.on ? dt / BOIL : -dt / COOL))); if (!q.cloud) continue;
        const amount = smooth(q.heat, 0.55, 1); q.cloud.material.uniforms.amount.value = amount; q.cloud.visible = amount > 0.02 && far < FAR && stands();
        if (q.carries === 'kettle' && q.on && q.heat === 1 && stands()) { if ((q.next -= dt) <= 0) { q.next = WHISTLE; heard('whistle', q.steam); } } else q.next = 0;
      }
    },
  };
  return stove;
}
