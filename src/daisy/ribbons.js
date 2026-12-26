// 門邊的紅絲帶，用來換佈置。
// Three red ribbons, each with a small four-pointed star, both from Daisy's hoodie.
// The star that shines is how the room looks now.
import * as THREE from 'three';
import { styles, RIBBONS } from './styles.js';

export function hangRibbons() {
  const group = new THREE.Group(), [x, y, z] = RIBBONS.at, plain = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  const wood = plain(0x2a1a14), brass = plain(0x8a6530), bar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.024), wood); bar.position.z = 0.012; group.add(bar);
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,150,.9)'); r.addColorStop(0.35, 'rgba(255,190,120,.3)'); r.addColorStop(1, 'rgba(255,180,110,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); group.add(halo);
  const shape = new THREE.Shape(), q = 0.062; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 2, d = i % 2 ? q * 0.27 : i % 4 ? q * 0.62 : q; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
  const cut = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  const strip = (l, w, sway) => { const p = new THREE.PlaneGeometry(w, l, 1, 14), v = p.attributes.position; for (let i = 0; i < v.count; i++) { const t = 0.5 - v.getY(i) / l; v.setX(i, v.getX(i) + Math.sin(t * 5) * sway); v.setZ(i, 0.012 * Math.sin(t * 9) + (v.getX(i) > 0 ? 0.004 : 0)); } p.translate(0, -l / 2, 0); return p; };
  const stars = styles.map(({ id }, i) => {
    const X = (i - 1) * 0.19, l = [0.4, 0.5, 0.36][i], peg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 12), brass); peg.rotation.x = Math.PI / 2; peg.position.set(X, 0, 0.045); group.add(peg);
    for (const [w, d, s, k] of [[0.026, 0.12, 0.012, 0x7d1838], [0.03, 0, -0.01, 0xa01c46]]) { const m = new THREE.Mesh(strip(l + d, w, s), plain(k)); m.position.set(X + (d ? 0.018 : 0), 0, d ? 0.034 : 0.046); group.add(m); }
    const star = new THREE.Mesh(cut, plain(0xffffff)); star.position.set(X - 0.01, -l - 0.045, 0.05); group.add(star); return { id, star };
  });
  group.position.set(x, 3 + y, z);
  function show(look) {
    for (const { id, star } of stars) { const mine = id === look.id; star.material.color.set(mine ? 0xffd89a : 0x6d5a50); star.scale.setScalar(mine ? 1.2 : 0.9); if (mine) halo.position.set(star.position.x, star.position.y, 0.075); }
  }
  return { group, show, tiles: styles.map(({ id }, i) => ({ id, at: [x + (i - 1) * 0.19, 3 + y - 0.25, z], w: 0.085, h: 0.3 })) };
}
