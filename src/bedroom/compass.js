// 門邊的黃銅羅盤，用來換佈置。
// A brass compass by the door. Around it is one small sign for each look, and the needle points to the one in use.
import * as THREE from 'three';
import { styles, COMPASS } from './styles.js';

const SIGNS = {                                                      // drawn in a square of 2 by 2 around the middle
  maps: g => { g.beginPath(); for (const [x, y] of [[-0.9, -0.5], [-0.3, -0.75], [0.3, -0.5], [0.9, -0.75], [0.9, 0.5], [0.3, 0.75], [-0.3, 0.5], [-0.9, 0.75]]) g.lineTo(x, y); g.closePath(); g.moveTo(-0.3, -0.75); g.lineTo(-0.3, 0.5); g.moveTo(0.3, -0.5); g.lineTo(0.3, 0.75); g.stroke(); },
  cabin: g => { g.beginPath(); g.moveTo(-0.95, 0); g.lineTo(0, -0.85); g.lineTo(0.95, 0); g.moveTo(-0.65, -0.2); g.lineTo(-0.65, 0.75); g.lineTo(0.65, 0.75); g.lineTo(0.65, -0.2); g.stroke(); },
};
export function hangCompass() {
  const { at, r } = COMPASS, group = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 256; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const brass = new THREE.MeshBasicMaterial(), face = new THREE.MeshBasicMaterial({ map }), dark = new THREE.MeshBasicMaterial(), purple = new THREE.MeshBasicMaterial();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 12, 48), brass), back = new THREE.Mesh(new THREE.CircleGeometry(r, 48), face), needle = new THREE.Group();
  const half = (m, s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0, s * r * 0.55, 0], 3)); g.setIndex(s > 0 ? [0, 1, 2] : [1, 0, 2]); needle.add(new THREE.Mesh(g, m)); };
  half(purple, 1); half(dark, -1); needle.position.z = 0.012; back.position.z = 0.004; rim.position.z = 0.008; group.add(back, rim, needle);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), brass); pin.position.z = 0.014; group.add(pin);
  group.position.set(at[0], 3 + at[1], at[2]); group.rotation.y = Math.PI / 2;
  const angle = i => i / styles.length * Math.PI * 2 + 0.6;           // clockwise from the top
  function show(look) {
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e9e1d2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#8d8290'; g.lineWidth = 2;
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, q = i % 4 ? 112 : 104; g.beginPath(); g.moveTo(128 + Math.sin(a) * 119, 128 - Math.cos(a) * 119); g.lineTo(128 + Math.sin(a) * q, 128 - Math.cos(a) * q); g.stroke(); }
    styles.forEach(({ id }, i) => { const a = angle(i), mine = id === look.id; g.setTransform(17, 0, 0, 17, 128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82); g.lineWidth = mine ? 0.24 : 0.15; g.lineJoin = 'round'; g.strokeStyle = mine ? '#5b4a6e' : '#aaa0a4'; SIGNS[id](g); });
    map.needsUpdate = true; needle.rotation.z = -angle(styles.findIndex(s => s.id === look.id));
    const f = look.fill.map(v => 0.45 + v); face.color.setRGB(...f); brass.color.setRGB(0.42 * f[0], 0.27 * f[1], 0.1 * f[2]); dark.color.setRGB(0.06, 0.05, 0.05); purple.color.setRGB(0.2 * f[0], 0.12 * f[1], 0.3 * f[2]);
  }
  return { group, show, tiles: styles.map(({ id }, i) => ({ id, at: [at[0], 3 + at[1] + Math.cos(angle(i)) * r * 0.64, at[2] - Math.sin(angle(i)) * r * 0.64], w: 0.04, h: 0.04 })) };
}
