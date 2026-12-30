// 馬桶會做的事：掀蓋、坐下、沖水、蓋上。
// What the toilets do: the lid goes up, somebody sits, the button flushes, the lid goes down. The shapes are in toilet.js.
//
//   const toilets = createToilets({ scene, moving, lit, heard })
//   next(q)          what comes next here: 'open', 'sit', 'flush' or 'shut'
//   lid(q, open), flush(q)
import * as THREE from 'three';
import { furniture, seats, FLOOR_Y } from '../layout.js';
import { partsOf, WATER } from './toilet.js';
import { egg } from './loft.js';
import { smooth } from '../maths.js';
import { readData, write } from '../kept.js';

// 可以改：FLUSH 是沖水幾秒，REFILL 是水再滿起來幾秒。
const FLUSH = 3.4, REFILL = 3, UP = -1.54, TOP = 0.03, FAR = 6;      // UP: how far the lid turns. TOP: the water stands this much above WATER
export const recall = store => { const o = readData('lids', store); return o && typeof o === 'object' ? o : {}; };
export const toiletList = () => furniture.filter(f => f.k === 'wc').map(f => { const y = FLOOR_Y[f.f], p = partsOf(f), at = v => [v[0], v[1] + y, v[2]]; return { id: f.id, f, y, bowl: at(p.bowl), button: at(p.button), edge: at(p.edge), raised: [p.hinge[0], y + 0.8, p.hinge[2] + 0.03], drain: at(p.drain), open: false, used: false, done: false, t: Infinity, seat: seats.find(s => s.wc === f.id) }; });

const water = `varying vec2 at; uniform float time, whirl; uniform vec3 light;
  void main(){ float l = length(at), a = atan(at.y, at.x), deep = smoothstep(0.085, 0.0, length(at - vec2(0.0, -0.015)));
    vec3 c = mix(vec3(0.66, 0.86, 0.92), vec3(0.30, 0.46, 0.52), deep);
    c += 0.06 * (sin(at.x * 90.0 + time * 1.4) * sin(at.y * 70.0 - time * 1.1));                                      // a slight shimmer
    float arms = sin(a * 3.0 + l * 70.0 + time * 13.0) * 0.5 + 0.5; c = mix(c, vec3(0.95, 1.03, 1.08), whirl * (0.25 + 0.6 * arms * arms) * smoothstep(0.0, 0.05, l)); c = mix(c, vec3(0.05), whirl * smoothstep(0.022, 0.0, l) * 0.8);
    gl_FragColor = vec4(c * light, 0.5 + 0.25 * whirl);\n#include <colorspace_fragment>\n}`;
export function createToilets({ scene, moving, lit, heard = () => {}, list = toiletList() }) {
  const kept = recall(), time = { value: 0 }, keep = q => { kept[q.id] = q.open; write('lids', kept); };
  for (const q of list) {
    const ring = egg(0, 0, 0.083, 0.076, 0.098, 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, ...ring.flatMap(([x, z]) => [x, 0, z])], 3)); g.setIndex(ring.flatMap((_, i) => [0, (i + 1) % ring.length + 1, i + 1]));
    q.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { time, whirl: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec2 at; void main(){ at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: water, transparent: true, depthWrite: false, toneMapped: false })); q.mesh.name = 'water-wc-' + q.id; q.mesh.position.set(q.bowl[0], q.y + WATER + TOP, q.bowl[2]); q.mesh.visible = false; scene.add(q.mesh);
    if (kept[q.id] === true) { q.open = true; moving?.get('lid:' + q.id).turn(UP, 0, 0); } q.seat.shut = !q.open;
  }
  const settle = q => { q.seat.shut = !q.open || q.used || q.done; };       // one sits down only on an open one, and F offers what comes next instead once it was used
  const all = {
    list, next: q => !q.open ? 'open' : q.used ? 'flush' : q.done ? 'shut' : 'sit',
    lid(q, open = !q.open) { if (open === q.open || q.seat.taken) return; q.open = open; q.used = q.done = false; settle(q); keep(q); moving?.go('lid:' + q.id, { turn: [open ? UP : 0, 0, 0] }, open ? 0.55 : 0.7, () => { if (!q.open) heard('lid', q.edge); }); },
    flush(q) { if (q.t < FLUSH) return; q.t = 0; q.used = false; q.done = q.open; settle(q); const b = 'button:' + q.id; moving?.go(b, { shift: [0, -0.008, 0] }, 0.08, () => moving.go(b, { shift: [0, 0, 0] }, 0.25)); },
    forget() { for (const q of list) q.known = false; }, reset() { for (const q of list) all.lid(q, false); },
    // rest: who sits, you or a resident; a list of them.
    update(dt, p, rests) {
      time.value += dt;
      for (const q of list) {
        for (const { seat, up } of rests) if (seat === q.seat && !up && !q.used) { q.used = true; settle(q); }
        q.t += dt; const u = q.mesh.material.uniforms, { t } = q, low = smooth(t, FLUSH * 0.45, FLUSH * 0.85) * (1 - smooth(t, FLUSH, FLUSH + REFILL)), k = 1 - 0.45 * low; u.whirl.value = smooth(t, 0.05, 0.5) * (1 - smooth(t, FLUSH * 0.8, FLUSH));
        q.mesh.visible = q.open && Math.abs(p.y - q.y) < 1 && Math.hypot(p.x - q.bowl[0], p.z - q.bowl[2]) < FAR; if (!q.mesh.visible) continue;
        if (!q.known) { u.light.value.copy(lit([q.bowl[0], q.y + 0.6, q.bowl[2]])); q.known = true; } q.mesh.scale.set(k, 1, k); q.mesh.position.y = q.y + WATER + TOP - 0.05 * low;
      }
    },
  };
  return all;
}
