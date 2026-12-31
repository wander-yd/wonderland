// 照在你身上的光：看得到你的每一盞燈加起來。
// What light falls on whoever walks: every lamp that can see them. The house carries its own baked light; the two lights here only light the stand-in and uploaded models.
import * as THREE from 'three';
import { createFelt } from './around.js';
import { measure } from './felt.js';

// you(): { x, y, z }. still: at once, instead of a few times a second and softly.
// Made right after the house: a program is written for the lights there are, so all of them would be translated again if these came later.
export function createYourLight({ scene, tracer, you, still = false }) {
  const around = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 1), felt = createFelt(), fresh = createFelt(); let wait = 0;
  scene.add(around, key, key.target);
  return {
    felt,
    update(dt) {
      if ((wait -= dt) > 0 && !still) return; wait = 0.12;
      const player = you(), p = [player.x, player.y + 1.1, player.z]; measure(tracer, p, fresh);
      const k = still ? 1 : 0.35; felt.sum.lerp(fresh.sum, k); felt.dir.lerp(fresh.dir, k); felt.side.forEach((s, i) => s.lerp(fresh.side[i], k));
      around.color.copy(felt.sum); around.groundColor.copy(felt.sum).multiplyScalar(0.45); around.intensity = 2.4;
      key.color.copy(felt.sum); key.intensity = 2.2; key.target.position.set(...p); key.position.copy(felt.dir).multiplyScalar(4).add(key.target.position);
    },
  };
}
