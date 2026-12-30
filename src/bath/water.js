// 浴缸裏的水：波紋、倒影和深淺。
// The water in the bathtubs: one flat piece each, with waves, rings, reflections and depth worked out while it is drawn. No flow is simulated.
// It mirrors a still picture of the empty bathroom, taken once and again when a lamp is switched. Its own light comes from that picture too,
// so the water gets dark with the room.
//
//   baths.near(player, seat)    the tub within reach, or the one you sit in
//   baths.tap(b, on), baths.plug(b, on)    the tap, and the plug in the drain
//   baths.next(b)               what comes next here: 'fill', 'shut', 'pull' or 'stop'
//   baths.toggle(b)             fills an empty one, empties a full one
//   baths.forget()              the room looks different now: take the picture again
//   baths.photograph(empty)     call it before the picture is drawn; empty(true) sends everybody out
import * as THREE from 'three';
import { furniture, rooms, roofY, FLOOR_Y } from '../layout.js';
import { insetAt, outline, spoutOf, basinOf } from './tub.js';
import { asScreen } from '../mirror.js';
import { readData, write } from '../kept.js';

// 可以改：SPILL 是水滿了以後水龍頭再流幾秒才自己關上。
const SPILL = 2.5;
const FILL = 9, DRAIN = 7, REACH = 0.75, BOTTOM = 0.092, SPACE = 0.13, RINGS = 6, SIDE = 128, NEAR = 7, STEAM = 18;
export const recall = store => { const o = readData('baths', store); return o && typeof o === 'object' ? o : {}; };

const vertex = 'varying vec3 at; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); at = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
// The picture is kept as the screen shows it, colours and brightness, so that no other shader has to be made for it.
const around = 'vec3 around(samplerCube room){ return pow(textureLod(room, vec3(0.0, 1.0, 0.0), 6.0).rgb * 0.6 + textureLod(room, vec3(0.3, -0.2, 0.3), 6.0).rgb * 0.4, vec3(2.2)); }';
const water = `${around} varying vec3 at; uniform float time, deep, known, pour, breath, whirl; uniform vec4 rings[${RINGS}]; uniform vec2 mouth, drain; uniform vec3 body, lo, hi, spot; uniform samplerCube room;
  // A slope for each wave, the way it runs. All in metres and seconds.
  vec2 wave(vec2 p, vec2 way, float k, float speed, float steep){ return way * steep * cos(dot(p, way) * k + time * speed); }
  vec2 slopes(vec2 p){
    vec2 s = wave(p, vec2(0.93, 0.37), 17.0, 1.3, 0.011) + wave(p, vec2(-0.45, 0.89), 23.0, 1.7, 0.010) + wave(p, vec2(0.30, -0.95), 39.0, 2.3, 0.006) + wave(p, vec2(-0.88, -0.47), 31.0, 2.0, 0.007);
    for (int i = 0; i < ${RINGS}; i++) { vec4 r = rings[i]; float age = time - r.z; if (r.w <= 0.0 || age < 0.0 || age > 4.0) continue;
      vec2 d = p - r.xy; float l = length(d) + 0.001, w = (l - age * 0.32) / (0.05 + age * 0.03); s += d / l * r.w * exp(-age * 1.1 - w * w) * cos((l - age * 0.32) * 75.0); }
    if (pour > 0.0) { vec2 d = p - mouth; float l = length(d) + 0.001; s += d / l * pour * 0.30 * exp(-l * 5.0) * cos(l * 70.0 - time * 17.0); }
    if (whirl > 0.0) { vec2 d = p - drain; float l = length(d) + 0.004, a = atan(d.y, d.x); s += whirl * (d / l * 1.5 * exp(-l * 17.0) + vec2(-d.y, d.x) / l * 0.35 * sin(a * 2.0 + l * 55.0 + time * 9.0) * exp(-l * 6.5)); }
    if (body.z > 0.0) { vec2 d = p - body.xy; float l = length(d) + 0.001; s += d / l * body.z * 0.035 * exp(-l * 3.0) * cos(l * 34.0 - time * 2.6) * breath; }
    return s;
  }
  vec3 seen(vec3 way){ vec3 far = max((lo - at) / way, (hi - at) / way); return pow(textureCube(room, at + way * min(far.x, min(far.y, far.z)) - spot).rgb, vec3(2.2)); }
  // The bright lines that small waves draw on the bottom.
  float net(vec2 p){ p += 0.045 * vec2(sin(p.y * 19.0 + time * 0.50), sin(p.x * 23.0 - time * 0.43)) + 0.03 * vec2(sin(p.y * 41.0 - time * 0.7), sin(p.x * 37.0 + time * 0.6));
    float a = sin(p.x * 15.0 + p.y * 11.0) + sin(p.y * 21.0 - p.x * 8.0), b = sin(p.x * 26.0 - p.y * 9.0 + 1.7) + sin(p.y * 17.0 + p.x * 14.0); return pow(1.0 - abs(a) * 0.5, 6.0) * 0.6 + pow(1.0 - abs(b) * 0.5, 6.0) * 0.6; }
  void main(){
    vec2 s = slopes(at.xz); vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), v = normalize(cameraPosition - at);
    if (v.y < 0.0) discard;
    float c = clamp(dot(n, v), 0.05, 1.0), mirror = 0.03 + 0.97 * pow(1.0 - c, 5.0), way = deep / sqrt(1.0 - (1.0 - c * c) * 0.565);
    vec3 ambient = mix(vec3(0.5, 0.4, 0.3), around(room), known), back = mix(ambient, seen(reflect(-v, n)), known);
    float veil = 1.0 - exp(-1.35 * way), web = net(at.xz * 1.0 + s * 1.6);
    vec3 tint = ambient * (vec3(0.11, 0.42, 0.90) + web * vec3(0.16, 0.24, 0.28));
    gl_FragColor = vec4((tint * veil * (1.0 - mirror) + back * mirror), 1.0 - (1.0 - veil) * (1.0 - mirror));
    #include <colorspace_fragment>
  }`;
// Steam: soft puffs that rise, spread and fade. Everything about them follows from their number and the time.
const steamVertex = `${around} attribute vec3 seed; uniform float tall, known; uniform samplerCube room; varying vec3 colour; uniform float time, amount, high; uniform vec2 half_; varying float a; void main(){ colour = 0.12 + 0.88 * mix(vec3(0.5, 0.45, 0.4), sqrt(around(room)), known);
    float t = fract(time * (0.10 + 0.05 * seed.z) + seed.x * 7.3), far; vec3 p = position + vec3((seed.x - 0.5) * 1.7 * half_.x + sin(time * 0.5 + seed.y * 40.0) * 0.07 * t, 0.04 + t * high, (seed.y - 0.5) * 1.7 * half_.y + cos(time * 0.4 + seed.x * 40.0) * 0.07 * t);
    vec4 e = modelViewMatrix * vec4(p, 1.0); far = -e.z; gl_Position = projectionMatrix * e; gl_PointSize = min(420.0, (0.16 + 0.34 * t) * projectionMatrix[1][1] * tall / max(0.2, far)); a = amount * sin(3.1416 * t) * (1.0 - t * 0.4) * smoothstep(0.35, 1.1, far); }`;
const steamPixel = `varying vec3 colour; varying float a; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - d * d); gl_FragColor = vec4(colour, a * k * k); 
    #include <colorspace_fragment>
  }`;

// The tub within reach of p, or the one p sits in.
export function nearTub(list, p, seat) {
  if (seat) return list.find(b => b.id === seat.tub) ?? null; let best = REACH, hit = null;
  for (const b of list) { const { r: [x, z, w, d] } = b.f, far = Math.hypot(Math.max(x - p.x, 0, p.x - x - w), Math.max(z - p.z, 0, p.z - z - d)); if (Math.abs(p.y - b.y) < 0.5 && far < best) { best = far; hit = b; } } return hit;
}

// moving: the handles, the plug and its chain (src/moving.js). lit(p): the light at a point. heard(name, at): a small sound.
export function createBaths({ scene, renderer, moving = null, lit = null, heard = () => {}, jet: jetColour = 0x9fd0d6 }) {
  const kept = recall(), tall = { value: 800 }, time = { value: 0 }, eye = new THREE.CubeCamera(0.03, 30, null), side = new THREE.PerspectiveCamera(90, 1, 0.03, 30); let queue = null, level = 'high';
  const list = furniture.filter(f => f.k === 'tub').map(f => {
    const { r: [x, z, w, d], h, id } = f, y = FLOOR_Y[f.f], mid = [x + w / 2, z + d / 2], ring = outline(-w / 2, -d / 2, w / 2, d / 2, 0), g = new THREE.BufferGeometry(), at = spoutOf(f), room = rooms.find(r => r.id === id).r;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, ...ring.flatMap(p => [p.x, 0, p.z])], 3)); g.setIndex(ring.flatMap((_, i) => [0, (i + 1) % ring.length + 1, i + 1]));
    const u = { time, deep: { value: 0 }, known: { value: 0 }, pour: { value: 0 }, whirl: { value: 0 }, drain: { value: new THREE.Vector2(at.drain[0], at.drain[2]) }, breath: { value: 1 }, rings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) }, mouth: { value: new THREE.Vector2(at.mouth[0], at.mouth[2]) }, body: { value: new THREE.Vector3() }, room: { value: null },
      spot: { value: new THREE.Vector3(mid[0], y + h + 0.35, mid[1]) }, lo: { value: new THREE.Vector3(room[0] + 0.07, y, room[1] + 0.07) }, hi: { value: new THREE.Vector3(room[0] + room[2] - 0.07, roofY(mid[0]), room[1] + room[3] - 0.07) } };
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vertex, fragmentShader: water, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false })); mesh.name = 'water-' + id; mesh.position.set(mid[0], y, mid[1]); mesh.renderOrder = 1;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 1, 8, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: jetColour, transparent: true, opacity: 0.55, depthWrite: false })); jet.name = 'jet-' + id; jet.position.set(at.mouth[0], y + at.mouth[1], at.mouth[2]); jet.visible = false; jet.renderOrder = 2;
    const p = new THREE.BufferGeometry(), su = { time, tall, amount: { value: 0 }, high: { value: 0.75 }, half_: { value: new THREE.Vector2(w / 2 - 0.1, d / 2 - 0.1) } , room: u.room, known: u.known }, rnd = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
    p.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(STEAM * 3), 3)); p.setAttribute('seed', new THREE.Float32BufferAttribute(Array.from({ length: STEAM * 3 }, (_, i) => rnd(i)), 3)); p.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.6);
    const steam = new THREE.Points(p, new THREE.ShaderMaterial({ uniforms: su, vertexShader: steamVertex, fragmentShader: steamPixel, transparent: true, depthWrite: false, toneMapped: false })); steam.name = 'steam-' + id; steam.position.copy(mesh.position); steam.renderOrder = 4;
    scene.add(mesh, jet, steam);
    const level = kept[id] === false ? 0 : typeof kept[id] === 'number' ? kept[id] : 1, lift = ([a, b, c]) => [a, b + y, c]; return { f, id, y, h, mid, mesh, jet, steam, u, su, on: false, in_: level > 0, level, hand: lift([at.at[0], h + 0.06, at.at[1]]), chain: lift(at.chain), drain: lift(at.drain), rise: 0, still: null, face: 0, next: 0, ring: 0, in: 0 };
  });
  const splash = (b, x, z, strength) => { b.u.rings.value[b.ring++ % RINGS].set(x, z, time.value, strength); };
  // Puts the surface at its height, as wide as the tub is there.
  const lay = b => {
    const { f: { r: [, , w, d] }, h } = b, up = BOTTOM + b.level * (h - SPACE - BOTTOM) + b.rise, in_ = insetAt(h, up) - 0.008; b.up = up;
    b.mesh.visible = b.level > 0.003; b.mesh.position.y = b.y + up; b.mesh.scale.set(1 - in_ * 2 / w, 1, 1 - in_ * 2 / d); b.u.deep.value = up - BOTTOM + 0.01; b.steam.position.y = b.y + up;
    b.steam.visible = b.level > 0.05 && level !== 'low'; b.su.amount.value = 0.17 * Math.min(1, b.level * 1.6);
  };
  for (const b of list) lay(b);
  const keep = b => { kept[b.id] = !b.in_ ? false : b.on || b.level > 0.99 ? true : Math.round(b.level * 100) / 100; write('baths', kept); }, glow = b => { if (lit) b.jet.material.color.setRGB(0.7, 0.85, 0.9).multiply(lit([b.mid[0], b.y + b.h + 0.3, b.mid[1]])); };
  const show = b => { moving?.get('plug-in:' + b.id).show(b.in_); moving?.get('plug-out:' + b.id).show(!b.in_); }; list.forEach(show);
  const all = {
    list, get busy() { return list.some(b => b.on || !b.in_ && b.level > 0); },
    detail(to) { level = to; list.forEach(lay); },
    forget() { for (const b of list) { b.face = 0; if (b.on) glow(b); } },
    near: (p, seat) => nearTub(list, p, seat),
    tap(b, on = !b.on) { if (on === b.on) return; b.on = on; if (on) glow(b); moving?.go('warm:tub-' + b.id, { turn: [0, on ? -1.35 : 0, 0] }, 0.28); keep(b); },
    plug(b, on = !b.in_) {
      if (on === b.in_) return; b.in_ = on; keep(b); if (!moving) return; const now = 'plug-in:' + b.id, up = { shift: [0, 0.16, 0] }, down = { shift: [0, 0, 0] };
      if (on) { show(b); moving.get(now).shift(0, 0.16, 0); moving.go(now, down, 0.3); } else moving.go(now, up, 0.22, () => { moving.get(now).shift(0, 0, 0); show(b); });
    },
    next: b => b.on ? 'shut' : b.in_ ? b.level > 0.02 ? 'pull' : 'fill' : b.level > 0.02 ? 'stop' : 'fill',
    toggle(b) { const fill = !(b.on || b.in_ && b.level > 0.02); all.plug(b, fill); all.tap(b, fill); }, reset() { for (const b of list) { all.plug(b, true); all.tap(b, b.level < 1); } },
    // rest: whether somebody (you) sits in one. Returns how loud running water is where you are, 0 to 1.
    update(dt, p, rest, high) {
      time.value += dt; tall.value = high; let loud = 0;
      for (const b of list) {
        const far = Math.hypot(p.x - b.mid[0], p.z - b.mid[1]) + Math.abs(p.y - b.y) * 3; b.close = far < NEAR;
        const was = b.level, out = b.in_ ? 0 : dt / DRAIN * Math.min(1, 0.35 + b.level * 1.5); b.level = Math.max(b.on && !b.in_ ? 0.03 : 0, Math.min(1, b.level + (b.on ? b.in_ ? dt / FILL : 0 : 0) - out)); if (b.on && b.level === 1 && (b.full = (b.full ?? 0) + dt) > SPILL) all.tap(b, false); if (!b.on || b.level < 1) b.full = 0; const run = b.on, sinks = !b.in_ && b.level > 0;
        if (sinks && was > 0.13 && b.level <= 0.13 && !b.on) heard('gurgle', b.drain); b.u.whirl.value += ((sinks ? 0.35 + 0.65 * Math.max(0, 1 - b.level * 2.2) : 0) - b.u.whirl.value) * Math.min(1, dt * 3); b.u.pour.value += ((run ? 1 : 0) - b.u.pour.value) * Math.min(1, dt * 5);
        b.jet.visible = !!run; if (run) b.jet.scale.y = Math.max(0.01, b.jet.position.y - b.y - b.up);
        if (run || was !== b.level) loud = Math.max(loud, (run ? 1 : 0.4) / (1 + (far / 1.6) ** 2));
        // Somebody climbs in: rings spread from their legs, the water comes up a little, and it keeps moving with their breath.
        const s = rest.seat?.tub === b.id ? rest.seat : null, share = s ? rest.share : 0, wet = b.level > 0.15;
        if (s && wet) for (const [k, a, strength] of [[0.35, 0.55, 0.16], [0.6, 0.2, 0.22], [0.85, 0, 0.26]]) if ((b.in < k) !== (share < k)) splash(b, s.at[0] + Math.sin(s.facing) * a, s.at[1] + Math.cos(s.facing) * a, strength);
        if (share === 1 && wet && (b.next -= dt) < 0) { b.next = 2.5 + Math.random() * 4; const a = 0.15 + Math.random() * 0.5, o = (Math.random() - 0.5) * 0.3; splash(b, s.at[0] + Math.sin(s.facing) * a + Math.cos(s.facing) * o, s.at[1] + Math.cos(s.facing) * a - Math.sin(s.facing) * o, 0.05); }
        // Somebody stands in it: a splash when they come in or out, and small rings from their legs as they wade.
        const c = basinOf(b.f), stands = !s && wet && !p.flight && p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1 && p.y < b.y + b.up;
        if (stands !== !!b.stands && !s) { if (stands || wet) splash(b, p.x, p.z, 0.3); b.stands = stands; b.walk = 0; }
        if (stands && (b.walk += p.speed * dt) > 0.22) { b.walk = 0; splash(b, p.x, p.z, 0.16); }
        b.in = share; b.rise = 0.035 * share * b.level; if (s) b.u.body.value.set(s.at[0], s.at[1], share); else b.u.body.value.z = 0;
        lay(b); b.mesh.visible &&= b.close; b.steam.visible &&= b.close;
      }
      queue = list.find(b => b.close && b.mesh.visible && b.face < 6) ?? null; return loud;
    },
    // One side of the room in each frame.
    photograph(empty, before = () => {}, after = () => {}) {
      const b = queue; if (!b || b.face > 5) return; const t = b.still ??= asScreen(new THREE.WebGLCubeRenderTarget(SIDE, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
      if (eye.coordinateSystem !== renderer.coordinateSystem) { eye.coordinateSystem = renderer.coordinateSystem; eye.updateCoordinateSystem(); }
      eye.position.copy(b.u.spot.value); eye.updateMatrixWorld(); const from = eye.children[b.face]; side.projectionMatrix.copy(from.projectionMatrix); side.projectionMatrixInverse.copy(from.projectionMatrixInverse); from.matrixWorld.decompose(side.position, side.quaternion, side.scale); side.updateMatrixWorld();
      const shown = [b.mesh, b.steam, b.jet].filter(o => o.visible); empty(true); for (const o of shown) o.visible = false; before(side); t.texture.generateMipmaps = b.face === 5;
      renderer.setRenderTarget(t, b.face); renderer.render(scene, side); renderer.setRenderTarget(null);
      for (const o of shown) o.visible = true; empty(false); after();
      if (++b.face === 6) { b.u.room.value = t.texture; b.u.known.value = 1; }
    },
  };
  return all;
}
