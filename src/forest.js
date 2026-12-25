// Snow, trees, path and snowman, still in plain shapes.
import * as THREE from 'three';
import { outdoors } from './layout.js';
import { GROUND_Y } from './world.js';

export function drawForest(world) {
  const group = new THREE.Group(), snow = 0xe9eef2;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: snow }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(9, GROUND_Y, 6); ground.receiveShadow = true;
  group.add(ground);

  // Path: a flat strip along the points in the layout.
  const path = new THREE.MeshLambertMaterial({ color: 0xc9cfd4 }), pts = outdoors.path;
  pts.forEach(([x, z], i) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.8, 20), path);
    disc.rotation.x = -Math.PI / 2; disc.position.set(x, GROUND_Y + 0.012, z); disc.receiveShadow = true; group.add(disc);
    if (!i) return;
    const [a, b] = pts[i - 1], len = Math.hypot(x - a, z - b);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.6, len), path);
    strip.rotation.set(-Math.PI / 2, 0, Math.atan2(x - a, z - b)); strip.position.set((x + a) / 2, GROUND_Y + 0.01, (z + b) / 2);
    strip.receiveShadow = true; group.add(strip);
  });

  // Every tree is the same three cones and a trunk, drawn together.
  const parts = [
    [new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6), 0.1, 0x8a7a6a],
    [new THREE.ConeGeometry(0.3, 0.45, 8), 0.36, 0xaebab8], [new THREE.ConeGeometry(0.23, 0.38, 8), 0.6, 0xc0cac9],
    [new THREE.ConeGeometry(0.15, 0.32, 8), 0.84, 0xd8dfe0]];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [g, y, color] of parts) {
    g.translate(0, y, 0);
    const trees = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color, flatShading: true }), world.trees.length);
    world.trees.forEach((t, i) => trees.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, GROUND_Y, t.z),
      q.setFromAxisAngle(up, t.turn), new THREE.Vector3(t.h * 0.75, t.h, t.h * 0.75))));
    trees.castShadow = true; group.add(trees);
  }

  const ball = (r, y, color, x = 0, z = 0) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshLambertMaterial({ color }));
    b.position.set(outdoors.snowman[0] + x, GROUND_Y + y, outdoors.snowman[1] + z); b.castShadow = true; group.add(b);
  };
  ball(0.52, 0.45, 0xf7f9fb); ball(0.38, 1.15, 0xf7f9fb); ball(0.27, 1.68, 0xf7f9fb);
  ball(0.035, 1.76, 0x333333, -0.09, -0.25); ball(0.035, 1.76, 0x333333, 0.09, -0.25);   // it looks at the house
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 8), new THREE.MeshLambertMaterial({ color: 0xd98a4a }));
  nose.rotation.x = -Math.PI / 2; nose.position.set(outdoors.snowman[0], GROUND_Y + 1.67, outdoors.snowman[1] - 0.36);
  group.add(nose);
  return group;
}
