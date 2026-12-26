// 木牌上的三個圓環，用來換佈置。
// Three rings on a small walnut board. The one that glows is how the room looks now.
import * as THREE from 'three';
import { styles, PICTURE } from './styles.js';

export function hangRings() {
  const group = new THREE.Group(), { at, w, h } = PICTURE, board = new THREE.MeshBasicMaterial({ color: 0xffffff }), base = new THREE.Color(0x5a3f2a);
  group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.022), board)); group.position.set(at[0], 3 + at[1], at[2]);
  const rings = styles.map((s, i) => {
    const m = new THREE.MeshBasicMaterial(), r = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0085, 10, 48), m); r.position.set((i - 1) * 0.165, 0, 0.022); group.add(r); return m;
  }), lit = { halo: [2.6, 2.1, 1.25], orbit: [1.1, 1.75, 2.9], maple: [2.8, 1.25, 0.5] };
  const show = look => { const f = look.fill.map(v => 0.5 + v * 0.9); board.color.copy(base); board.color.r *= f[0]; board.color.g *= f[1]; board.color.b *= f[2]; styles.forEach((s, i) => s.id === look.id ? rings[i].color.setRGB(...lit[s.id]) : rings[i].color.setRGB(0.42 * f[0], 0.31 * f[1], 0.14 * f[2])); };
  return { group, show, tiles: styles.map(({ id }, i) => ({ id, at: [at[0] + (i - 1) * 0.165, 3 + at[1], at[2]], w: 0.08, h: 0.1 })) };
}
