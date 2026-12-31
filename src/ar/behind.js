// 家具擋住角色：手機量到比角色近的東西，就把那裡的角色擦掉。
// What stands before the character hides them: where the phone measured something nearer than the character, their picture is rubbed out, and the camera's own picture shows there.
//
//   const behind = createBehind(); scene.add(behind.mesh);      drawn last, over the finished character
//   behind.learn(facts)                                         facts of a picture: cut, wide, far (apps/ar/java/.../Eyes.java, deep)
//   behind.update(camera, x, z)                                 where they stand, in the scene, on a floor at height 0
//
// How far the character is comes from an upright sheet through where they stand, that faces the camera, and from the floor in front of it. Measured distances are off by several centimetres, so the body's own shape would add nothing.
import * as THREE from 'three';
import { raw } from '../bytes.js';
import { clamp } from '../maths.js';

// 可以改：東西要比角色近多少公尺才擋得住（MARGIN），離得越遠量得越不準，每公尺再多加 LOOSE。太小，她會一塊一塊不見；太大，緊貼着她的家具擋不住。
const MARGIN = 0.16, LOOSE = 0.035;
// 可以改：SOFT 是邊緣多柔和（公尺），BLUR 是邊緣糊開幾格。
const SOFT = 0.08, BLUR = 1.4;
// 可以改：同一點前後差不到 STILL（256 級裏的幾級，一級約 1.6%）算是量不準，只跟 EASE 這麼多，邊緣才不會抖。
const STILL = 7, EASE = 0.35;
const NIGH = 0.2, REACH = 12;      // as in Eyes.java

export function createBehind() {
  let map = null, known = 0; const p = new THREE.Vector3();
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { map: { value: null }, texel: { value: new THREE.Vector2() }, u0: { value: new THREE.Vector2() }, ux: { value: new THREE.Vector2() }, uy: { value: new THREE.Vector2() }, back: { value: new THREE.Matrix4() }, turn: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() }, spot: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 at; uniform sampler2D map; uniform vec2 texel, u0, ux, uy, spot; uniform mat4 back; uniform mat3 turn; uniform vec3 eye;
      float metres(vec2 uv) { float b = texture2D(map, uv).r * 255.0; return b > 254.5 ? 1000.0 : ${NIGH.toFixed(3)} * exp(b / 254.0 * ${Math.log(REACH / NIGH).toFixed(6)}); }
      void main() {
        vec4 v = back * vec4(at, 1.0, 1.0); vec3 way = turn * (v.xyz / -v.z);      // one metre along the axis of the camera, as the phone measures
        vec2 to = spot - eye.xz; float flat2 = length(to), t = 1000.0, along = dot(way.xz, to / max(flat2, 0.001)); if (along > 0.001) t = flat2 / along; if (way.y < -0.001) t = min(t, -eye.y / way.y);
        if (t > 999.0) discard; float edge = t - ${MARGIN.toFixed(3)} - ${LOOSE.toFixed(4)} * t; vec2 uv = u0 + ux * (at.x * 0.5 + 0.5) + uy * (at.y * 0.5 + 0.5); float hid = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) hid += (1.0 - smoothstep(edge - ${SOFT.toFixed(3)}, edge, metres(uv + vec2(float(x), float(y)) * texel * ${BLUR.toFixed(2)}))) * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0) / 16.0;
        if (hid < 0.02) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.15, 0.85, hid));
      }`,
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const mesh = new THREE.Mesh(g, m), u = m.uniforms; mesh.frustumCulled = false; mesh.renderOrder = 999; mesh.visible = false;
  const behind = {
    mesh, on: true,
    get ready() { return !!map; }, get known() { return known; },      // known: how much of the picture has a distance, 0 to 1
    learn({ cut, wide, far }) {
      if (cut) { u.u0.value.set(cut[0], cut[1]); u.ux.value.set(cut[2] - cut[0], cut[3] - cut[1]); u.uy.value.set(cut[4] - cut[0], cut[5] - cut[1]); }
      if (!far) return; const now = new Uint8Array(raw(far)), high = now.length / wide; let n = 0;
      if (!map || map.image.width !== wide || map.image.height !== high) { map?.dispose(); map = u.map.value = new THREE.DataTexture(now, wide, high, THREE.RedFormat); map.minFilter = map.magFilter = THREE.NearestFilter; map.unpackAlignment = 1; u.texel.value.set(1 / wide, 1 / high); for (const v of now) n += v < 255; }
      else { const old = map.image.data; for (let i = 0; i < now.length; i++) { const a = now[i], d = a - old[i]; if (a < 255) n++; old[i] = a < 255 && old[i] < 255 && d <= STILL && d >= -STILL ? old[i] + Math.sign(d) * Math.ceil(Math.abs(d) * EASE) : a; } }
      map.needsUpdate = true; known = n / now.length;
    },
    update(camera, x = 0, z = 0) { mesh.visible = behind.on && !!map; if (!mesh.visible) return; u.back.value.copy(camera.projectionMatrixInverse); u.turn.value.setFromMatrix4(camera.matrixWorld); u.eye.value.setFromMatrixPosition(camera.matrixWorld); u.spot.value.set(x, z); },
    // Whether something stands before a point of the room, so that a finger on a table doesn't touch the leg behind it.
    hides(point, camera) {
      if (!mesh.visible) return false; p.copy(point).applyMatrix4(camera.matrixWorldInverse); const t = -p.z; p.applyMatrix4(camera.projectionMatrix); const a = p.x * 0.5 + 0.5, b = p.y * 0.5 + 0.5, { u0, ux, uy } = u, at = (k, n) => clamp(Math.floor((u0.value[k] + ux.value[k] * a + uy.value[k] * b) * n), 0, n - 1), { width, height, data } = map.image, v = data[at('y', height) * width + at('x', width)];
      return v < 255 && NIGH * (REACH / NIGH) ** (v / 254) < t - MARGIN - LOOSE * t;
    },
    forget() { map?.dispose(); map = u.map.value = null; known = 0; mesh.visible = false; },
  };
  return behind;
}
