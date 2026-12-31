// 人碰到地面、椅子或床時，底下那圈柔影。
// The soft shadows that people cast where they touch something: under each foot, under the body, and on the seat or bed they are on.
// Away from the light they reach further. One mesh draws them all.
import * as THREE from 'three';
import { groundOf } from './people/ground.js';

const MOST = 60, HIP = 0.09, RUG = 0.03;      // HIP: from the hip bone down to what one sits on
const spot = new THREE.Vector3(), hip = new THREE.Vector3(), ahead = new THREE.Vector3(), m = new THREE.Matrix4(), box = new THREE.Vector3(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

// The colour of the shadows and how strong they are, 0 to 1. Outdoors the sun makes them blue (src/outdoors/outdoors.js).
// here: GLSL, how strong they are at the place vec3 p, with the code (head) and the uniforms (parts) it needs.
export const contact = { ink: { value: new THREE.Vector3(0.012, 0.006, 0.004) }, much: { value: 1 }, head: '', here: '1.0', parts: {} };

export function createGrounded(world) {
  const g = new THREE.InstancedBufferGeometry(), sheet = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), dark = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1), real = groundOf(world), ground = (x, z, y) => { const at = real(x, z, y); return at + real.soft(x, z, at); };
  g.index = sheet.index; g.attributes.position = sheet.attributes.position; g.setAttribute('dark', dark);
  const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { ink: contact.ink, share: contact.much, ...contact.parts },
    vertexShader: `attribute float dark; varying vec2 at; varying float much; ${contact.head} void main(){ at = position.xz; vec3 p = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; much = dark * ${contact.here}; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying vec2 at; varying float much; uniform vec3 ink; uniform float share; void main(){ float k = max(0.0, 1.0 - dot(at, at)); gl_FragColor = vec4(ink, share * much * k * k); }' }), MOST);
  mesh.name = 'grounded'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0;
  let n = 0;
  const lay = (x, y, z, wide, long, facing, much) => { if (n >= MOST || much < 0.02) return; mesh.setMatrixAt(n, m.compose(spot.set(x, y, z), turn.setFromAxisAngle(UP, facing), box.set(wide, 1, long))); dark.array[n++] = Math.min(0.9, much); };
  // people: the figures in the picture, or { group, small: true } for one who floats, or { spot: [x, y, z], wide, dark } for something round on the ground. Whether they stand, sit or lie shows in their bones.
  function update(people) {
    n = 0;
    for (const { group, bones, sun: from, small = false, spot: on, wide, dark: much } of people) {
      if (on) { lay(on[0], on[1] + RUG * 0.5, on[2], wide, wide, 0, much); continue; }
      const at = group.position, sun = from?.value, dx = sun ? -sun.x * 0.16 : 0, dz = sun ? -sun.z * 0.16 : 0;
      if (small) { const y = ground(at.x, at.z, at.y), up = Math.max(0, at.y - y); lay(at.x + dx * up, y + RUG, at.z + dz * up, 0.15 + 0.10 * up, 0.24 + 0.10 * up, group.rotation.y, 0.6 / (1 + 2.2 * up)); continue; }
      if (!bones?.hips || !bones.footL) { lay(at.x + dx, ground(at.x, at.z, at.y) + RUG, at.z + dz, 0.34, 0.34, 0, 0.5); continue; }
      bones.hips.getWorldPosition(hip); bones.head.getWorldPosition(ahead).sub(hip); const lies = ahead.y < 0.32, facing = Math.atan2(ahead.x, ahead.z), y = ground(hip.x, hip.z, at.y + 0.05), high = hip.y - y;
      const down = Math.min(1, Math.max(0, (0.80 - high) / 0.22));                 // 0 standing, 1 sitting
      if (down < 1) lay(hip.x + dx, y + RUG, hip.z + dz, 0.36, 0.36, 0, 0.55 * (1 - down) / (1 + 3 * Math.max(0, high - 1.05)));
      if (down > 0) lay(hip.x + dx * 0.5, Math.max(y + RUG, group.userData.seatTop ?? -9, hip.y - HIP - (group.userData.sunk ?? 0)), hip.z + dz * 0.5, lies ? 0.34 : 0.30, lies ? 0.8 : 0.34, lies ? facing : 0, 0.75 * down);
      if (!lies) for (const s of ['L', 'R']) {
        const foot = bones['foot' + s], toe = bones['toe' + s] ?? foot; foot.getWorldPosition(spot); toe.getWorldPosition(ahead); const x = (spot.x + ahead.x) / 2, z = (spot.z + ahead.z) / 2, low = Math.min(spot.y - 0.11, ahead.y - 0.05), under = ground(x, z, low + 0.05), up = Math.max(0, low - under);
        lay(x + dx * 0.3, under + RUG, z + dz * 0.3, 0.095 + 0.15 * up, 0.19 + 0.15 * up, Math.atan2(ahead.x - spot.x, ahead.z - spot.z), 0.8 / (1 + 14 * up));
      }
    }
    mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = dark.needsUpdate = true;
  }
  return { mesh, update };
}
