// 滿天星：真實的星星位置、銀河，偶爾一顆慢慢的流星。選單的「光和天氣」裏可以選。
// A second night sky, beside the usual one: the real stars over a house in the mountains, the milky way, and now and then a slow shooting star. Everything hangs on the dome of src/forest.js, which follows the camera.
//   const stars = createStars({ dome, air, px, season, still })      px: how many points the picture is high
//   stars.choose('real')      'usual' or 'real', kept as `stars`; ?stars=real in the address for one visit
//   stars.level(0.7)          from sky.js
//   stars.step(dt, lens)
import * as THREE from 'three';
import { choice } from '../kept.js';
import { loadPicture } from '../picture.js';

export const SKIES = [['usual', '平常'], ['real', '滿天星']];
// 可以改：NORTH 是房子在北緯幾度。HOUR 是每個季節頭上是哪一片星空（0 到 24）：冬天看到獵戶座，初秋看到銀河最亮的一段。
const NORTH = 46, HOUR = { winter: 5.2, autumn: 20.6 };
// 可以改：BRIGHT 是星星多亮，MILKY 是銀河多亮，TWINKLE 是星星閃得多明顯（0 是完全不閃）。DUST 是肉眼幾乎分不開的小星有多少顆，多半在銀河裏。
const BRIGHT = 1.7, MILKY = 0.19, DUST = 9000, TWINKLE = 0.12;
// 可以改：EVERY 是隔幾秒到幾秒會有一顆流星，LASTS 是它飛幾秒。
const EVERY = [50, 140], LASTS = 2.8;
const FAR = 118, D = Math.PI / 180, WIDE = 32 * D;

// From the fixed sky (x to the point of spring, z to its north pole) to the house: x east, y up, z south.
export function overhead(hour, north = NORTH) {
  const a = hour * 15 * D, [c, s, C, S] = [Math.cos(a), Math.sin(a), Math.cos(north * D), Math.sin(north * D)];
  return new THREE.Matrix4().set(-s, c, 0, 0, C * c, C * s, S, 0, S * c, S * s, -C, 0, 0, 0, 0, 1);
}
// Bytes of catalogue.js: where each star is, how bright, and what colour.
export function unpackStars(text) {
  const b = Uint8Array.from(atob(text), c => c.charCodeAt(0)), v = new DataView(b.buffer), n = b.length / 6, at = new Float32Array(n * 3), look = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const ra = v.getUint16(i * 6, true) / 65535 * 2 * Math.PI, dec = v.getInt16(i * 6 + 2, true) / 360 * D, faint = b[i * 6 + 4] / 32 - 1.5, hot = b[i * 6 + 5] / 255;
    at.set([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)], i * 3);
    // much paler than the numbers say: an eye hardly sees colour at night
    look.set([...(hot < 0.4 ? [1, 0.8 + 0.4 * hot, 0.62 + 0.8 * hot] : [1 - 0.3 * (hot - 0.4), 0.96, 1]), 1.15 * 10 ** (-0.17 * faint)], i * 4);
  }
  return { at, look, n };
}
// Galactic to the fixed sky.
const GALAXY = new THREE.Matrix4().set(-0.0548755604, 0.4941094279, -0.8676661490, 0, -0.8734370902, -0.4448296300, -0.1980763734, 0, -0.4838350155, 0.7469822445, 0.4559837762, 0, 0, 0, 0, 1);
const LAST = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Stars too faint to tell one from the next, most of them in the milky way: no real places, but the way they thicken towards it is.
export function dust(count, into) {
  let s = 77; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, v = new THREE.Vector3(), at = new Float32Array(count * 3), look = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const l = (rnd() * 2 - 1) * Math.PI, high = i % 3 ? (rnd() + rnd() + rnd() - 1.5) * 0.36 : Math.asin(rnd() * 2 - 1); v.set(Math.cos(high) * Math.cos(l), Math.cos(high) * Math.sin(l), Math.sin(high)).applyMatrix4(into); at.set([v.x, v.y, v.z], i * 3); look.set([0.86, 0.92, 1, 0.045 + 0.075 * rnd() ** 2], i * 4); }
  return { at, look };
}

export function createStars({ dome, air, px, season = 'winter', still = false }) {
  const kept = choice('stars', SKIES.map(([id]) => id), 'usual'), u = { light: { value: 0 }, px, at: air.at, time: { value: 0 }, milky: { value: null } }, group = new THREE.Group(); group.visible = false; group.name = 'stars'; dome.add(group);
  const add = (o, order) => { o.frustumCulled = false; o.renderOrder = dome.renderOrder + order; group.add(o); return o; }, plain = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending };
  const { light } = u; let much = 0, dots = null, fine = true;
  let now = 'usual', asked = null, trail = null, wait = 20 + Math.random() * 30, since = 0; const share = { value: 0 };
  // The stars near the ground drown in the haze, and none stands before the moon.
  const fade = `uniform vec3 at; float clear(vec3 v){ return smoothstep(0.02, 0.28, v.y) * smoothstep(0.9985, 0.994, dot(v, normalize(at))); }`;
  async function build() {
    const [{ STARS }, milky] = await Promise.all([import('./catalogue.js'), loadPicture(new URL('./pictures/milky.webp', import.meta.url).href)]), seen = unpackStars(STARS), more = dust(DUST, GALAXY), both = k => { const a = new Float32Array(seen[k].length + more[k].length); a.set(seen[k]); a.set(more[k], seen[k].length); return a; }, turn = overhead(HOUR[season] ?? HOUR.winter), g = new THREE.BufferGeometry();
    milky.wrapS = THREE.RepeatWrapping; milky.colorSpace = THREE.NoColorSpace; milky.generateMipmaps = false; milky.minFilter = THREE.LinearFilter; u.milky.value = milky;
    g.setAttribute('position', new THREE.BufferAttribute(both('at'), 3)); g.setAttribute('look', new THREE.BufferAttribute(both('look'), 4)); g.applyMatrix4(turn); dots = g; api.detail(fine);
    add(new THREE.Points(g, new THREE.ShaderMaterial({ ...plain, uniforms: u, vertexShader: `attribute vec4 look; uniform float light, px, time; varying vec4 c; ${fade}
      void main(){ vec3 v = normalize(position); float a = look.a * light * light * clear(v) * ${BRIGHT.toFixed(2)}; a *= 1.0 - ${TWINKLE.toFixed(2)} * (0.5 + 0.5 * sin(time * (0.5 + fract(look.a * 91.7)) + position.x * 80.0)) * smoothstep(1.0, 0.2, v.y);
        c = vec4(look.rgb, min(a, 1.6)); gl_Position = a < 0.012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(v * ${FAR}.0, 1.0); gl_PointSize = max(1.8, px * (0.0021 + 0.0038 * min(look.a, 1.7))); }`,
    fragmentShader: `varying vec4 c; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, s = smoothstep(1.0, 0.1, r); gl_FragColor = vec4(c.rgb * c.a * s * s, 1.0);${LAST}}` })), 0.02);
    // The milky way as a belt round the dome, no wider than its picture, so that the rest of the sky costs nothing.
    const belt = [], uv = [], idx = [], N = 64, M = 6; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const l = (i / N * 2 - 0.5) * Math.PI, b = WIDE * (1 - 2 * j / M); belt.push(Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)); uv.push(i / N, j / M); if (i < N && j < M) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
    const way = new THREE.BufferGeometry(); way.setAttribute('position', new THREE.Float32BufferAttribute(belt, 3)); way.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); way.setIndex(idx); way.applyMatrix4(turn.clone().multiply(GALAXY));
    add(new THREE.Mesh(way, new THREE.ShaderMaterial({ ...plain, side: THREE.DoubleSide, uniforms: u, vertexShader: `varying vec2 q; varying vec3 d; void main(){ q = uv; d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * ${FAR + 1}.0, 1.0); }`,
      fragmentShader: `uniform sampler2D milky; uniform float light; varying vec2 q; varying vec3 d; ${fade} void main(){ float k = texture2D(milky, q).r; gl_FragColor = vec4(mix(vec3(0.62, 0.74, 1.0), vec3(1.0, 0.9, 0.78), k) * k * ${MILKY.toFixed(3)} * light * light * clear(normalize(d)) * smoothstep(0.04, 0.6, normalize(d).y) * (1.0 - smoothstep(0.94, 0.999, dot(normalize(d), normalize(at)))), 1.0);${LAST}}` })), 0.01);
    // One long thin sheet from the head to the end of the tail, always turned to whoever looks.
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2)); t.setIndex([0, 1, 2, 2, 1, 3]);
    trail = add(new THREE.Mesh(t, new THREE.ShaderMaterial({ ...plain, side: THREE.DoubleSide, uniforms: { share, light, at: air.at }, vertexShader: 'varying vec2 q; varying vec3 d; void main(){ q = uv; d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float share, light; varying vec2 q; varying vec3 d; ${fade} void main(){ float side = 1.0 - abs(q.y * 2.0 - 1.0); gl_FragColor = vec4(vec3(0.86, 0.93, 1.0) * share * light * side * side * pow(q.x, 2.2) * smoothstep(1.0, 0.985, q.x) * clear(normalize(d)), 1.0);${LAST}}` })), 0.03); trail.visible = false;
  }
  const show = () => { const real = group.visible = now === 'real' && !!trail; light.value = much; air.stars.value = real ? 0 : much; };
  // Where a shooting star comes from and goes to: high enough to be over the trees, and mostly on the side one looks to.
  const from = new THREE.Vector3(), to = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), out = new THREE.Vector3();
  function begin(lens) {
    lens.getWorldDirection(out); const way = Math.atan2(out.x, out.z) + (Math.random() - 0.5) * 1.5, up = 0.65 + Math.random() * 0.45, side = Math.random() < 0.5 ? -1 : 1, set = (v, w, h) => v.set(Math.sin(w) * Math.cos(h), Math.sin(h), Math.cos(w) * Math.cos(h));
    set(from, way, up); set(to, way + side * (0.35 + Math.random() * 0.3), up - 0.12 - Math.random() * 0.2); since = 0; trail.visible = true;
  }
  function fly(dt) {
    const k = (since += dt) / LASTS; if (k >= 1) { trail.visible = false; wait = EVERY[0] + Math.random() * (EVERY[1] - EVERY[0]); return; }
    share.value = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 1.5; b.lerpVectors(from, to, k).normalize(); a.lerpVectors(from, to, Math.max(0, k - 0.3)).normalize(); out.crossVectors(a, b).normalize().multiplyScalar(0.0028);
    const p = trail.geometry.attributes.position; [[a, 1], [a, -1], [b, 1], [b, -1]].forEach(([v, s], i) => p.setXYZ(i, (v.x + out.x * s) * FAR, (v.y + out.y * s) * FAR, (v.z + out.z * s) * FAR)); p.needsUpdate = true;
  }
  const api = {
    // How much of the stars there is: none by day, all of them at night.
    level(v) { much = v; show(); },
    get now() { return now; }, get real() { return group.visible; }, start(id) { if (SKIES.some(([k]) => k === id)) now = id; else now = kept.now; if (now === 'real') asked ??= build().catch(e => { asked = null; console.warn('The stars did not load:', e); }); return Promise.resolve(asked).then(show); },
    choose(id) { kept.choose(id); return this.start(id); },
    step(dt, lens) { if (!group.visible || light.value <= 0) return; if (still) return; u.time.value += dt; if (trail.visible) fly(dt); else if ((wait -= dt) < 0 && light.value > 0.8) begin(lens); },
    // detail(false): without the dust of the faintest stars, for machines that need it.
    detail(on) { fine = on; dots?.setDrawRange(0, on ? Infinity : dots.attributes.position.count - DUST); },
    // One at once, k of the way along: for pictures and the check.
    fall(lens, k) { begin(lens); fly(k * LASTS); },
  };
  return api;
}
