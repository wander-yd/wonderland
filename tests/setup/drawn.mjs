// Where a point of somebody is really drawn. Sleeves and palms are pressed flat where they lie on a lap (src/people/seated/pressed.js); the graphics card adds that before the bones move them, so a test has to add it, too.
//   drawnAt(mesh, i, v, flat)      flat: how much of it there is now, 0 to 1 (motion.palms.flat)
import './bare.mjs';
const THREE = await import('three'), { PRESSED } = await import('../../src/around.js'), by = new THREE.Vector3();
export { PRESSED };
export function drawnAt(mesh, i, v, flat) {
  const { position, pressed } = mesh.geometry.attributes; v.fromBufferAttribute(position, i); if (pressed && flat) v.addScaledVector(by.fromBufferAttribute(pressed, i), PRESSED * flat); mesh.applyBoneTransform(i, v); return v;
}
