// 你的模型載入失敗時，代替你的簡單人偶。
// A plain figure stands in for you if your model does not load.
import * as THREE from 'three';

export function createStandIn() {
  const figure = new THREE.Group(), cloth = new THREE.MeshLambertMaterial({ color: 0xb5573a }), skin = new THREE.MeshLambertMaterial({ color: 0xe8ded2 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 14), cloth); body.position.y = 0.66;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), skin); head.position.y = 1.5;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), cloth); nose.position.set(0, 1.49, 0.16);
  figure.add(body, head, nose);
  // Sitting: a shorter body with the legs in front. Lying: the whole figure on its back.
  const legs = new THREE.Group(), leg = (x, y, z, l, tip) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, l, 4, 10), cloth); m.position.set(x, y, z); m.rotation.x = tip; legs.add(m); };
  for (const x of [-0.1, 0.1]) { leg(x, 0.08, 0.24, 0.34, Math.PI / 2); leg(x, -0.16, 0.45, 0.3, 0); }
  figure.add(legs); figure.rotation.order = 'YXZ';
  figure.pose = p => {
    const sit = p === 'sit' || p === 'lounge'; legs.visible = sit;
    body.scale.y = sit ? 0.55 : 1; body.position.y = sit ? 0.34 : 0.66; head.position.y = sit ? 0.82 : 1.5; nose.position.y = head.position.y - 0.01;
    figure.rotation.x = p === 'lie' ? -Math.PI / 2 : 0;
  };
  // Where you are and how. floor: the height your feet are drawn at. walked: metres so far, for the bob of the steps.
  figure.follow = (player, floor, walked, seat) => {
    figure.position.set(player.x, floor + Math.abs(Math.sin(walked * 3.2)) * 0.035 * Math.min(1, player.speed), player.z);
    const pose = seat?.pose ?? 'stand'; figure.pose(pose);
    if (pose === 'sit' || pose === 'lounge') figure.position.y += seat.h;
    if (pose === 'lie') { figure.position.y += seat.h + 0.22; figure.position.x += Math.sin(player.facing) * 1.5; figure.position.z += Math.cos(player.facing) * 1.5; }   // the head stays on the pillow
    figure.rotation.y = player.facing;
  };
  figure.pose('stand'); figure.visible = false; return figure;
}
