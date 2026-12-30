// 大腿抬起多少。
// How far each thigh is raised, in radians: 0 hanging down, a quarter turn when sitting.
import * as THREE from 'three';
const down = new THREE.Vector3();
export const raised = (bones, s) => { down.set(0, -1, 0).applyQuaternion(bones['upperLeg' + s].quaternion); return Math.atan2(down.z, -down.y); };
