// 踩水：一圈圈的水紋和濺起的水珠。
// Stepping into water: rings and drops. Every step is kept once, as a place and a time; the shaders work out all the rest. No drop is moved by the computer's own work.
//
//   splash.hit(x, z, y, hard)      somebody steps, jumps or throws something in here. y: height of the water, hard: 0.2 a careful step, 1 a jump
//   splash.walk(people, water)     looks at everybody's feet, as src/tracks.js does for the snow. Who is in deeper than KNEE has the feet too far down to throw anything up: a ring lies round the body, and others run out from it as they walk
import * as THREE from 'three';
import { outside, FOG, haze } from './outside.js';

const EVENTS = 12, DROPS = 12, LEGS = 4;                                  // LEGS: thin rings round legs that stand in the water
// 可以改：KNEE 是水深過幾公尺就不再濺水花，只剩身體周圍的水紋；WAIST 是那圈水紋的大小；EVERY 是走多遠（公尺）多一圈。
export const KNEE = 0.42; const WAIST = 2.3, EVERY = 0.55;
const flat = `vec4 e = ev[i], h = how[i]; float age = time - e.w;`;

export function createSplash({ scene }) {
  const ev = { value: Array.from({ length: EVENTS + LEGS }, () => new THREE.Vector4(0, -99, 0, -99)) }, how = { value: Array.from({ length: EVENTS + LEGS }, () => new THREE.Vector4()) }; let next = 0, busy = -99;
  const u = { time: outside.time, lum: outside.lum, ev, how, ...haze(scene) }, given = `uniform vec4 ev[${EVENTS + LEGS}], how[${EVENTS + LEGS}]; uniform float time;`;
  const numbered = (g, n, f) => { g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => f(i)).flat()), 4)); g.instanceCount = n; return g; };
  const sheet = new THREE.InstancedBufferGeometry(); sheet.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); sheet.setIndex([0, 2, 1, 0, 3, 2]); numbered(sheet, EVENTS + LEGS, i => [i, 0, 0, 0]);
  const rings = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    vertexShader: `attribute vec4 who; ${given} varying vec2 at; varying vec3 k; varying float far;
      void main(){ int i = int(who.x + 0.5); ${flat} bool leg = i >= ${EVENTS}; float wide = leg ? 0.17 * h.w : 0.12 + 0.55 * age * (0.6 + 0.4 * h.x); bool on = h.x > 0.0 && (leg || age < 2.6);
        at = position.xz * wide; k = vec3(leg ? -1.0 : age, h.x, wide); vec4 p = viewMatrix * vec4(e.x + at.x + h.y * age * (leg ? 0.0 : 0.7), e.y + 0.004, e.z + at.y + h.z * age * (leg ? 0.0 : 0.7), 1.0); far = -p.z; gl_Position = on ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec2 at; varying vec3 k; varying float far; uniform vec3 lum; uniform float time; ${FOG}
      void main(){ float r = length(at), a, b;
        if (k.x < 0.0) { a = 0.6 * smoothstep(0.035, 0.0, abs(r - 0.56 * k.z - 0.012 * sin(atan(at.y, at.x) * 5.0 + time * 3.0))); b = 1.0; }
        else { float w = (k.z * 0.88 - r) / (0.05 + 0.035 * k.x), q = cos(w * 2.6) * exp(-0.28 * w * w); a = abs(q) * (0.30 + 0.45 * k.y) * exp(-1.3 * k.x) * step(r, k.z) * smoothstep(0.0, 0.1, r); b = step(0.0, q); }
        if (a < 0.01) discard; gl_FragColor = vec4(lum * 1.05 * b, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        a *= 1.0 - smoothstep(fogNear, fogFar, far); gl_FragColor = vec4(gl_FragColor.rgb * a, a * mix(0.55, 1.0, b)); }` }));
  // Drops: small solid lumps, thrown up, falling by themselves, gone where they meet the water again.
  const s = 1, lump = new THREE.InstancedBufferGeometry(); lump.setAttribute('position', new THREE.Float32BufferAttribute([0, s, 0, 0.8, 0, 0, 0, 0, 0.8, -0.8, 0, 0, 0, 0, -0.8, 0, -s, 0], 3)); lump.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1]);
  let q = 7; const rnd = () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296; numbered(lump, EVENTS * DROPS, i => [Math.floor(i / DROPS), rnd(), rnd(), rnd()]);
  const drops = new THREE.Mesh(lump, new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: `attribute vec4 who; ${given} varying float up; varying float far;
      void main(){ int i = int(who.x + 0.5); ${flat} float t = who.y * 6.283, out1 = (0.35 + 0.9 * who.z) * (0.5 + 0.8 * h.x), rise = (1.0 + 1.5 * who.w) * (0.45 + 0.9 * h.x), big = (0.008 + 0.014 * who.z * who.w) * (0.7 + 0.6 * h.x);
        vec3 v = vec3(cos(t) * out1 + h.y, rise - 9.81 * age, sin(t) * out1 + h.z), c = e.xyz + vec3(cos(t) * out1, rise, sin(t) * out1) * age + vec3(h.y, -4.905 * age, h.z) * age; bool on = h.x > 0.0 && age > 0.0 && c.y > e.y - 0.01 && h.w < 0.5 && who.w < 0.35 + h.x;
        vec3 y = normalize(v + 1e-4), x = normalize(cross(y, vec3(0.31, 0.2, 0.93))), z = cross(x, y); vec4 p = viewMatrix * vec4(c + (x * position.x + y * position.y * (1.0 + 0.35 * length(v)) + z * position.z) * big, 1.0); up = 0.75 + 0.25 * position.y; far = -p.z; gl_Position = on ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying float up; varying float far; uniform vec3 lum; ${FOG} void main(){ gl_FragColor = vec4(mix(lum * vec3(0.92, 1.0, 1.06) * up, fogColor, smoothstep(fogNear, fogFar, far)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const group = new THREE.Group(); rings.renderOrder = 1.1; for (const m of [rings, drops]) { m.frustumCulled = false; group.add(m); } drops.renderOrder = 0.9; group.name = 'outdoor-splash';
  // calm: rings only, no drops.
  function hit(x, z, y, hard = 0.4, fx = 0, fz = 0, calm = false) { ev.value[next].set(x, y, z, outside.time.value); how.value[next].set(hard, fx, fz, calm ? 1 : 0); next = (next + 1) % EVENTS; busy = outside.time.value; }
  const was = new WeakMap();
  function walk(people, water) {
    let leg = 0; const round = (x, y, z, wide) => { if (leg >= LEGS) return; ev.value[EVENTS + leg].set(x, y, z, 0); how.value[EVENTS + leg].set(1, 0, 0, wide); leg++; };
    for (const { motion, group, speed = 0 } of people) {
      const feet = motion?.feet; if (!feet) continue; let up = was.get(motion); if (!up) was.set(motion, up = { foot: {}, at: null }); const { foot } = up;
      const b = group?.position, in1 = b && water.flow(b.x, b.z), deep = !!in1 && in1.y - b.y > KNEE;
      if (deep) { round(b.x, in1.y, b.z, WAIST); if (!up.at) up.at = [b.x, b.z]; else if (Math.hypot(b.x - up.at[0], b.z - up.at[1]) > EVERY) { up.at = [b.x, b.z]; hit(b.x, b.z, in1.y, Math.min(0.6, 0.15 + 0.15 * speed), in1.fx, in1.fz, true); } } else up.at = null;
      for (const s in feet) { const F = feet[s], w = water.flow(F.p.x, F.p.z), in0 = !!w && F.p.y < w.y - 0.02, trod = F.trod ?? 0, down = foot[s] !== undefined && trod !== foot[s], at = F.at, v = down && at && water.flow(at.x, at.z); foot[s] = trod;      // counted, as in src/tracks.js: in a run a foot is down and up again within one picture
        if (deep) continue; if (v && at.y < v.y - 0.02 && at.y > v.y - KNEE) { const hard = Math.min(1, 0.18 + 0.22 * speed); hit(at.x, at.z, v.y, hard, v.fx, v.fz); }
        if (in0 && F.p.y > w.y - KNEE) round(F.p.x, w.y, F.p.z, 1); }
    }
    for (; leg < LEGS; leg++) how.value[EVENTS + leg].x = 0; const on = outside.time.value - busy < 3; drops.visible = on; rings.visible = on || how.value[EVENTS].x > 0;
  }
  return { group, hit, walk };
}
