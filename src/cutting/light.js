// 砧板上受多少光：直接讀那一塊桌面算好的光，所以開關燈、早上晚上，菜和刀都和廚房一樣亮。
// The light on what lies by the stove. It is read from the baked light of the worktop there and then shaped: towards the lamps and the window a side gets more, underneath less.
// So nothing here has to be baked, and it still matches at any hour and with any lamp off.
//   const light = createTableLight(mesh, [x0, z0, x1, z1])     mesh: the drawn stone of the worktop
//   light.ready(geometry); light.lay(geometry, matrix, open)   open(x, y, z, i): how much of the room this corner sees, 0 to 1, in the numbers of the geometry
//   light.key()                                                changes when a lamp was switched
import * as THREE from 'three';
import { RANGE } from '../light.js';
import { SUNS, FULL } from '../sky/sun.js';
import { spots } from '../kitchen/surface.js';
import { clamp } from '../maths.js';

// 可以改：ROOM 是光有多少來自整個房間（其餘直接來自燈），UNDER 是朝下的一面還剩多少。WINDOW 是爐子旁邊那扇窗的中間。
const ROOM = 0.5, UNDER = 0.42, WINDOW = [18, 1.65, 1.8], TOP = 0.92;

export function createTableLight(mesh, [x0, z0, x1, z1]) {
  const { position: P, normal: N, light: L } = mesh.geometry.attributes, near = [];
  for (let i = 0; i < P.count; i++) if (N.getY(i) > 0.9 && Math.abs(P.getY(i) - TOP) < 0.01 && P.getX(i) > x0 - 0.1 && P.getX(i) < x1 + 0.1 && P.getZ(i) > z0 - 0.1 && P.getZ(i) < z1 + 0.1) near.push(i);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), turned = new THREE.Matrix3(), root = v => Math.round(255 * Math.sqrt(clamp(v))), sum = new Float32Array(7);
  // What the stone gets at one place: red, green, blue and fire, and then sky, morning and noon.
  function at(x, z) { const S = mesh.geometry.attributes.day; sum.fill(0); let all = 0; for (const i of near) { const w = 1 / ((P.getX(i) - x) ** 2 + (P.getZ(i) - z) ** 2 + 0.004); all += w; for (let k = 0; k < 4; k++) sum[k] += w * L.getComponent(i, k) ** 2; if (S) for (let k = 0; k < 3; k++) sum[4 + k] += w * S.getComponent(i, k) ** 2; } for (let k = 0; k < 7; k++) sum[k] /= all || 1; return sum; }
  const towards = (q, up) => { let one = 0, flat = 0; for (const s of spots) { const x = s.x - q.x, y = s.y - q.y, z = s.z - q.z, r = Math.sqrt(x * x + y * y + z * z), w = s.w / (r * r + 0.25) / r; one += w * Math.max(0, x * n.x + y * n.y + z * n.z); flat += w * y; } return flat > 1e-4 ? Math.min(2, one / flat) : up; };
  return {
    near: near.length,
    key: () => near.length ? near.slice(0, 6).map(i => [0, 1, 2, 3].map(k => L.getComponent(i, k)).join()).join(';') : '',
    ready(g) { for (const name of ['light', 'day']) g.setAttribute(name, new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 4), 4, true)); return g; },
    lay(g, matrix, open = () => 1, least = 0) {      // least: steel mirrors the room, so its far side is never dark
      const { position, normal, light, day } = g.attributes; turned.getNormalMatrix(matrix); p.setFromMatrixPosition(matrix); if (g.boundingSphere === null) g.computeBoundingSphere(); p.copy(g.boundingSphere.center).applyMatrix4(matrix); const base = at(p.x, p.z), w = new THREE.Vector3(...WINDOW).sub(p).normalize();
      for (let i = 0; i < position.count; i++) {
        const lx = position.getX(i), ly = position.getY(i), lz = position.getZ(i); p.set(lx, ly, lz).applyMatrix4(matrix); n.fromBufferAttribute(normal, i).applyMatrix3(turned).normalize();
        const see = open(lx, ly, lz, i), up = UNDER + (1 - UNDER) * (0.5 + 0.5 * n.y), k = see * Math.max(least, ROOM * up + (1 - ROOM) * towards(p, up));
        for (let c = 0; c < 3; c++) light.array[i * 4 + c] = root(base[c] * k); light.array[i * 4 + 3] = root(base[3] * see * up);
        day.array[i * 4] = root(base[4] * see * (0.55 * up + 0.45 * clamp((n.x * w.x + n.y * w.y + n.z * w.z) / w.y, 0, 1.6)));
        ['morning', 'noon'].forEach((t, c) => { const s = SUNS[t]; day.array[i * 4 + 1 + c] = root(base[5 + c] * see * clamp((n.x * s[0] + n.y * s[1] + n.z * s[2]) / s[1], 0, 1.7)); });
      }
      light.needsUpdate = day.needsUpdate = true;
    },
  };
}
