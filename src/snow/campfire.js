// 雪屋裡的小火堆：一圈石頭、幾根樹枝、火焰，還有把雪牆照成暖黃色的光。
// The small fire in a snow house. It is laid where there is snow overhead, one at a time, and is kept with the snow (src/snow/site.js).
// Its light on the snow goes through thin walls: every corner of the snow asks how much snow lies between it and the flame. On people it shines through `camp` in src/light.js.
//
//   const fire = createCampfire({ field, site, light, material, world, you, heard });
//   fire.on, fire.at       whether it burns, and where: [x, y, z] of the flame, or null
//   fire.offers()          lighting it, putting it out
//   fire.glow(x, y, z, n)  how much of its light a corner of the snow gets
//   fire.stamp             changes when that light has to be worked out again
import * as THREE from 'three';
import { drawFire } from '../draw.js';
import { camp } from '../light.js';
import { stepAside } from '../player.js';
import { joiner } from './look.js';

// 可以改：GLOW 是火光照在雪上多亮，THROUGH 是光能穿過多厚的雪（公尺），SHINE 是照在人身上多亮，TALL 是火焰多大。
const GLOW = 1.05, THROUGH = 0.17, SHINE = 2.0, TALL = 0.62;
const FAR = 5, NEAR = 1.35, HIGH = 0.34;                                // metres: how far the light goes, from where one reaches it, how high the middle of the flame is

export function woodShape() {
  const j = joiner(), V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 0.045 + 0.018 * Math.sin(i * 5.1), g = new THREE.SphereGeometry(r, 12, 9).scale(1.25, 0.85, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const w = 1 + 0.10 * Math.sin(p.getX(k) * 70 + i) * Math.sin(p.getZ(k) * 60 + i); p.setXYZ(k, p.getX(k) * w, p.getY(k) * w, p.getZ(k) * w); } g.computeVertexNormals(); j.put(g.rotateY(-a).translate(Math.cos(a) * 0.22, 0.02, Math.sin(a) * 0.22), i % 2 ? 0x6a6d74 : 0x555860); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.4, from = V(Math.cos(a) * 0.16, 0.0, Math.sin(a) * 0.16), to = V(-Math.cos(a) * 0.05, 0.21 + 0.03 * Math.sin(i * 3), -Math.sin(a) * 0.05), way = to.clone().sub(from), g = new THREE.CylinderGeometry(0.010, 0.016, way.length(), 7); j.put(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize())).translate(...from.add(to).multiplyScalar(0.5)), i % 2 ? 0x5a3f2a : 0x4a3323); }
  return j.done();
}

export function createCampfire({ field, site, light, material, world, you, heard = () => {} }) {
  const { player, out } = you, group = new THREE.Group(), wood = new THREE.Mesh(light.ready(woodShape()), material), flame = drawFire([0, 0, 0]), good = f => Array.isArray(f) && f.length === 3 && Number.isFinite(f[0]) && Number.isFinite(f[1]) && field.inside(f[0], f[1]);
  let at = null, on = false, power = 0, time = 0, block = null, stamp = 0, seen = -1, key = ''; group.name = 'snow-fire'; wood.userData.noHint = true; group.add(wood, flame.group); wood.visible = flame.group.visible = false; flame.group.scale.set(TALL, TALL, TALL);
  function lay() {
    for (const o of block ? [block] : []) { const i = world.solids.indexOf(o); if (i >= 0) world.solids.splice(i, 1); } block = null; world.stamp = (world.stamp ?? 0) + 1; stamp++; key = ''; wood.visible = !!at; if (!at) return;
    const [x, y, z] = at; wood.position.set(x, y - HIGH, z); wood.updateMatrixWorld(true); flame.group.position.set(x, y - HIGH + 0.03, z); world.solids.push(block = { kind: 'snow', x0: x - 0.17, x1: x + 0.17, z0: z - 0.17, z1: z + 0.17, y0: y - HIGH - 0.1, y1: y + 0.16, solid: true, cam: false });
  }
  const height = (x, z) => field.top(x, z, player.y + 0.9), keep = () => { site.more.fire = at ? [+at[0].toFixed(2), +at[2].toFixed(2), on ? 1 : 0] : null; site.save(); };
  function set(x, z, lit) { at = [x, Math.max(field.top(x, z, 0.8), -0.12) + HIGH, z]; on = lit; lay(); }
  // A free spot under the roof, a step ahead.
  function spot() { for (const d of [0.75, 0.6, 0.9]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 3.1]) { const [x, , z] = out(Math.sin(a) * d, 0, Math.cos(a) * d), y = height(x, z); if (field.inside(x, z) && y > -1 && y < player.y + 0.25 && field.roofed(x, z, player.y) && [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].every(([p, q]) => field.value(x + p, y + 0.25, z + q) < 0)) return [x, z]; } return null; }
  const flat = () => at ? Math.hypot(at[0] - player.x, at[2] - player.z) : Infinity;
  if (good(site.more.fire) && field.roofed(site.more.fire[0], site.more.fire[1], 0)) { set(site.more.fire[0], site.more.fire[1], !!site.more.fire[2]); seen = field.stamp; } power = on ? 1 : 0;
  return {
    group, get on() { return on; }, get at() { return at; }, get stamp() { return stamp; },
    // How much snow the light has to go through on its way decides how much arrives.
    glow(x, y, z, [nx, ny, nz]) {
      if (!on) return 0; const dx = at[0] - x, dy = at[1] - y, dz = at[2] - z, r = Math.hypot(dx, dy, dz); if (r > FAR) return 0; const n = Math.max(4, Math.ceil(r / 0.09)); let thick = 0; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; if (k * r < 0.08) continue; thick += Math.min(1, Math.max(0, field.value(x + dx * k, y + dy * k, z + dz * k) + 0.2)) * r / n; if (thick > THROUGH * 5) return 0; }
      const face = Math.max(0, (dx * nx + dy * ny + dz * nz) / r), clear = Math.exp(-thick / THROUGH); return GLOW * clear * (0.42 + 0.58 * (thick > 0.05 ? Math.max(face, 0.45) : face)) / (r * r + 0.55) * (1 - r / FAR);
    },
    offers() {
      if (!you.idle()) return []; const item = (id, zh, p, use) => { const dx = player.x - p[0], dz = player.z - p[2], l = Math.hypot(dx, dz) || 1; return { id, zh, icon: 'fire', at: p, use, touch: [p[0] + dx / l * 0.24, player.y + 0.26, p[2] + dz / l * 0.24] }; };      // touch: where the hand goes
      if (flat() < NEAR) return [item('fire', on ? '把火熄掉' : '把火點起來', [at[0], 0.3, at[2]], () => { on = !on; stamp++; heard(on ? 'strike' : 'hiss', at); keep(); })];
      if (!field.roofed(player.x, player.z, player.y)) return []; const p = spot(); return p ? [item('camp', '生火', [p[0], 0.3, p[1]], () => { set(...p, true); if (player.blocked?.(player.x, player.z, player.y)) stepAside(player); heard('strike', at); keep(); })] : [];
    },
    // flicker: how the flames waver now, about 1.
    step(dt) {
      if (at && field.stamp !== seen) { seen = field.stamp; const [x, , z] = at, y = field.top(x, z, 0.8); if (y < -1 || field.value(x, y + 0.3, z) > 0) { at = null; on = false; lay(); keep(); } else { at[1] = y + HIGH; lay(); } }      // snow that fell on it puts it out. Not the snow that was kept with it: that is a little rounder than it was, and could reach the flame
      time += dt; power += ((on ? 1 : 0) - power) * (1 - Math.exp(-dt * 3)); if (!at) power = 0; const flicker = 0.90 + 0.12 * Math.sin(time * 9.7) * Math.sin(time * 5.9) + 0.07 * Math.sin(time * 16.3);
      flame.group.visible = power > 0.02; flame.time.value = time + 40; flame.power.value = power; flame.group.scale.set(TALL, TALL * (0.4 + 0.6 * power), TALL); light.fire.value = power * flicker;
      if (at) Object.assign(camp, { x: at[0], y: at[1] + 0.1, z: at[2] }); camp.p = power * SHINE; if (!at) return; const h = light.at(at[0], at[2]), now = h.key + on; if (now === key) return; key = now; light.lay(wood.geometry, wood.matrixWorld, h, () => 0.35);
      const { position: p, normal: n } = wood.geometry.attributes, g = wood.geometry.attributes.glow ?? wood.geometry.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(p.count), 1)).attributes.glow; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z) || 1; g.array[i] = on ? 0.25 + 1.1 * Math.max(0, -(n.getX(i) * x + n.getZ(i) * z) / l * 0.8 + n.getY(i) * 0.5) : 0; } g.needsUpdate = true;
    },
    clear() { at = null; on = false; lay(); },
  };
}
// Whether the fire is seen from here: nothing of the snow in between.
export const sees = (field, p) => { const dx = camp.x - p[0], dy = camp.y - p[1], dz = camp.z - p[2], r = Math.hypot(dx, dy, dz); if (r > FAR) return false; for (let s = 0.3; s < r - 0.15; s += 0.1) if (field.value(p[0] + dx * s / r, p[1] + dy * s / r, p[2] + dz * s / r) > 0.2) return false; return true; };
