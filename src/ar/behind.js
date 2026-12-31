// 家具擋住角色：手機量到比角色近的東西，就把那裡的角色擦掉。
// What stands before the character hides them: where the phone measured something nearer than the character, their picture is rubbed out, and the camera's own picture shows there.
//
//   const behind = createBehind(); scene.add(behind.mesh);      drawn last, over the finished character
//   behind.learn(facts, camera)                                 facts of a picture: now, cut, wide, far, late (apps/ar/java/.../Eyes.java, deep), and the camera that belongs to it
//   behind.update(camera, dt, x, z)                             where they stand, in the scene, on a floor at height 0
//
// How far the character is comes from an upright sheet through where they stand, that faces the camera, and from the floor in front of it. Measured distances are off by several centimetres, so the body's own shape would add nothing.
// Distances arrive later than the picture. So every point of the character is looked up in the place where the camera was when they were measured, and a quick turn of the phone doesn't move the edge of a table.
import * as THREE from 'three';
import { raw } from '../bytes.js';

// 可以改：東西要比角色近多少公尺才擋得住（MARGIN），離得越遠量得越不準，每公尺再多加 LOOSE。太小，她會一塊一塊不見；太大，緊貼着她的家具擋不住。
const MARGIN = 0.16, LOOSE = 0.035;
// 可以改：離地不到 LOW 公尺的東西不擋，因為地板常常量得太近，鞋子會破洞。
const LOW = 0.25;
// 可以改：SOFT 是邊緣多柔和（256 級裏的幾級，一級約 1.6%），BLUR 是邊緣糊開幾格。
const SOFT = 3, BLUR = 1.4;
// 可以改：同一點前後差不到 STILL 級算是量不準，只跟 EASE 這麼多，邊緣才不會抖。差更多的，要連續 SURE 次才算；忽然量不到的，等 GONE 次。
const STILL = 7, EASE = 0.35, SURE = 2, GONE = 5;
const LOST = 1;                    // seconds without any distances before nothing hides any more
const WIDE = 0.75, TALL = 1.95;    // how much room a character and their shadow take, metres: only there it looks at the distances
const NIGH = 0.2, REACH = 12;      // as in Eyes.java
const STEPS = 254 / Math.log(REACH / NIGH), byteOf = m => STEPS * Math.log(m / NIGH), metresOf = b => NIGH * Math.exp(b / STEPS);

export function createBehind() {
  let map = null, waits = null, known = 0, age = 0; const p = new THREE.Vector3(), q = new THREE.Vector3(), then = new THREE.Matrix4(), from = new THREE.Vector3(), been = [];
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { map: { value: null }, texel: { value: new THREE.Vector2() }, u0: { value: new THREE.Vector2() }, ux: { value: new THREE.Vector2() }, uy: { value: new THREE.Vector2() }, part: { value: new THREE.Vector4() }, back: { value: new THREE.Matrix4() }, turn: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() }, spot: { value: new THREE.Vector2() }, then: { value: then }, from: { value: from }, skip: { value: -1 } },
    vertexShader: 'varying vec2 at; uniform vec4 part; void main() { at = mix(part.xy, part.zw, position.xy); gl_Position = vec4(at, 0.0, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 at; uniform sampler2D map; uniform float skip; uniform vec2 texel, u0, ux, uy, spot; uniform mat4 back, then; uniform mat3 turn; uniform vec3 eye, from;
      void main() {
        vec4 v = back * vec4(at, 1.0, 1.0); vec3 way = turn * (v.xyz / -v.z);      // one metre along the axis of the camera, as the phone measures
        vec2 to = spot - eye.xz; float flat2 = length(to), t = 1000.0, along = dot(way.xz, to / max(flat2, 0.001)); if (along > 0.001) t = flat2 / along; if (way.y < -0.001) t = min(t, -eye.y / way.y);
        if (t > 999.0) discard; vec3 spot3 = eye + way * t; vec4 old = then * vec4(spot3, 1.0); if (old.w < 0.1) discard; vec2 o = old.xy / old.w; if (max(abs(o.x), abs(o.y)) > 1.0) discard;
        float edge = ${STEPS.toFixed(4)} * log(max(0.01, old.w - ${MARGIN.toFixed(3)} - ${LOOSE.toFixed(4)} * old.w) / ${NIGH.toFixed(3)}); vec2 uv = u0 + ux * (o.x * 0.5 + 0.5) + uy * (o.y * 0.5 + 0.5); float hid = 0.0, near = 255.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float b = texture2D(map, uv + vec2(float(x), float(y)) * texel * ${BLUR.toFixed(2)}).r * 255.0; if (b < skip) b = 255.0; near = min(near, b); hid += (1.0 - smoothstep(edge - ${SOFT.toFixed(1)}, edge, b)) * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0) / 16.0; }
        if (hid < 0.02) discard; float high = mix(from.y, spot3.y, ${NIGH.toFixed(3)} * exp(near / ${STEPS.toFixed(4)}) / old.w);      // how high that thing is over the floor
        gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.15, 0.85, hid) * smoothstep(${(LOW * 0.6).toFixed(3)}, ${LOW.toFixed(3)}, high));
      }`,
  });
  const g = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), mesh = new THREE.Mesh(g, m), u = m.uniforms; mesh.frustumCulled = false; mesh.renderOrder = 999; mesh.visible = false;
  const behind = {
    mesh, on: true,
    // Nothing nearer than this hides, metres: your own hand is not furniture, and hand.js cuts it out much finer.
    ignore(m) { u.skip.value = m > NIGH ? byteOf(m) : -1; },
    get ready() { return !!map; }, get known() { return known; },      // known: how much of the picture has a distance, 0 to 1
    learn({ now: time = 0, cut, wide, far, late = 0 }, camera) {
      // The cameras of the last half second: distances that are late belong to one of them.
      const c = been.length > 15 ? been.shift() : { see: new THREE.Matrix4(), from: new THREE.Vector3(), time: 0 }; c.time = time; c.see.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); c.from.setFromMatrixPosition(camera.matrixWorld); been.push(c);
      if (cut) { age = 0; u.u0.value.set(cut[0], cut[1]); u.ux.value.set(cut[2] - cut[0], cut[3] - cut[1]); u.uy.value.set(cut[4] - cut[0], cut[5] - cut[1]); }
      if (!far) return; const now = new Uint8Array(raw(far)), high = now.length / wide; let n = 0; const old = been.reduce((a, b) => Math.abs(b.time - time + late) < Math.abs(a.time - time + late) ? b : a, c); then.copy(old.see); from.copy(old.from);
      if (!map || map.image.width !== wide || map.image.height !== high) { map?.dispose(); waits = new Uint8Array(now.length); map = u.map.value = new THREE.DataTexture(now, wide, high, THREE.RedFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.unpackAlignment = 1; u.texel.value.set(1 / wide, 1 / high); for (const v of now) n += v < 255; }
      else {
        const was = map.image.data;
        for (let i = 0; i < now.length; i++) {
          const a = now[i], b = was[i], d = a - b; if (a < 255) n++; if (a < 255 && b < 255 && d <= STILL && d >= -STILL) { was[i] = b + Math.sign(d) * Math.ceil(Math.abs(d) * EASE); waits[i] = 0; } else if (d === 0) waits[i] = 0; else if (++waits[i] >= (a === 255 ? GONE : SURE)) { was[i] = a; waits[i] = 0; }
        }
      }
      map.needsUpdate = true; known = n / now.length;
    },
    update(camera, dt = 0, x = 0, z = 0) {
      age += dt; mesh.visible = false; if (!behind.on || !map || age > LOST) return; let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
      for (let i = 0; i < 8; i++) { p.set(x + (i & 1 ? WIDE : -WIDE), i & 2 ? TALL : 0, z + (i & 4 ? WIDE : -WIDE)).applyMatrix4(camera.matrixWorldInverse); if (p.z > -0.1) { x0 = y0 = -1; x1 = y1 = 1; break; } p.applyMatrix4(camera.projectionMatrix); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
      u.part.value.set(Math.max(-1, x0), Math.max(-1, y0), Math.min(1, x1), Math.min(1, y1)); if (x1 <= -1 || y1 <= -1 || x0 >= 1 || y0 >= 1) return;
      mesh.visible = true; u.back.value.copy(camera.projectionMatrixInverse); u.turn.value.setFromMatrix4(camera.matrixWorld); u.eye.value.setFromMatrixPosition(camera.matrixWorld); u.spot.value.set(x, z);
    },
    // Whether something stands before a point of the room, so that a finger on a table doesn't touch the leg behind it.
    hides(point) {
      if (!mesh.visible) return false; const e = then.elements, t = e[3] * point.x + e[7] * point.y + e[11] * point.z + e[15]; p.copy(point).applyMatrix4(then); if (t < 0.1 || Math.max(Math.abs(p.x), Math.abs(p.y)) > 1) return false;
      const { u0, ux, uy } = u, a = p.x * 0.5 + 0.5, b = p.y * 0.5 + 0.5, at = (k, n) => Math.min(n - 1, Math.max(0, Math.floor((u0.value[k] + ux.value[k] * a + uy.value[k] * b) * n))), { width, height, data } = map.image, v = data[at('y', height) * width + at('x', width)], d = metresOf(v);
      return v < 255 && v >= u.skip.value && v < byteOf(t - MARGIN - LOOSE * t) && q.copy(from).lerp(point, d / t).y > LOW;
    },
    forget() { map?.dispose(); map = u.map.value = null; age = been.length = 0; mesh.visible = false; },
  };
  return behind;
}
